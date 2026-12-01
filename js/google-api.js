import { store, toDateKey, minutesToTime, inferTimeOfDay } from './store.js';

const SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

const COURSE_PALETTE = ['#4E86F7', '#2E8B57', '#D97706', '#8B5CF6', '#E11D48', '#0D9488'];
const SESSION_TOKEN_KEY = 'dayflow_gtoken_v1';

let gsiPromise = null;
let accessToken = null;
let tokenExpiresAt = 0;

// Restore short-lived session token (survives mobile tab reload within 1h window)
try {
  const saved = sessionStorage.getItem(SESSION_TOKEN_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (parsed.token && parsed.expiresAt > Date.now() + 60_000) {
      accessToken = parsed.token;
      tokenExpiresAt = parsed.expiresAt;
      store.ui.tokenReady = true;
    }
  }
} catch {}

export function hasValidToken() {
  return Boolean(accessToken && Date.now() < tokenExpiresAt - 30_000);
}

export function loadGsiScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gsiPromise) return gsiPromise;

  gsiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiPromise = null;
      reject(new Error('Failed to load Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return gsiPromise;
}

export async function requestGoogleToken(clientId, promptMode = 'consent') {
  if (!clientId || !clientId.includes('.apps.googleusercontent.com')) {
    throw new Error('INVALID_CLIENT_ID');
  }

  await loadGsiScript();

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        accessToken = resp.access_token;
        const expiresInSec = Number(resp.expires_in) || 3500;
        tokenExpiresAt = Date.now() + expiresInSec * 1000;
        store.ui.tokenReady = true;
        try {
          sessionStorage.setItem(
            SESSION_TOKEN_KEY,
            JSON.stringify({ token: accessToken, expiresAt: tokenExpiresAt })
          );
        } catch {}
        resolve(accessToken);
      },
    });

    tokenClient.requestAccessToken({ prompt: promptMode });
  });
}

export function disconnectGoogle() {
  if (accessToken && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    } catch {}
  }
  accessToken = null;
  tokenExpiresAt = 0;
  store.ui.tokenReady = false;
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {}
  store.data.settings.userEmail = null;
  store.data.settings.userName = null;
  store.saveImmediate();
  store.notify();
}

async function apiGet(url) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    accessToken = null;
    tokenExpiresAt = 0;
    store.ui.tokenReady = false;
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`HTTP ${res.status}: ${errText}`);
  }
  return res.json();
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function run() {
    while (idx < items.length) {
      const current = idx++;
      try {
        results[current] = await worker(items[current], current);
      } catch (err) {
        results[current] = null;
        console.warn('Worker skipped item:', err);
      }
    }
  }
  const runners = Array.from({ length: Math.min(limit, items.length) }, run);
  await Promise.all(runners);
  return results;
}

function classroomDueToLocal(dueDate, dueTime) {
  if (!dueDate?.year || !dueDate?.month || !dueDate?.day) {
    return { dateKey: '', dueTimeStr: '', dueIso: null };
  }
  const hours = dueTime?.hours ?? 23;
  const minutes = dueTime?.minutes ?? 59;
  const utcMs = Date.UTC(dueDate.year, dueDate.month - 1, dueDate.day, hours, minutes);
  const localDt = new Date(utcMs);
  return {
    dateKey: toDateKey(localDt),
    dueTimeStr: `${String(localDt.getHours()).padStart(2, '0')}:${String(localDt.getMinutes()).padStart(2, '0')}`,
    dueIso: localDt.toISOString(),
  };
}

export async function syncAllGoogleData() {
  if (!hasValidToken()) {
    const cid = store.data.settings.googleClientId;
    if (!cid) throw new Error('NO_CLIENT_ID');
    await requestGoogleToken(cid, '');
  }

  store.ui.syncing = true;
  store.notify();

  try {
    // 1. Parallel top-level fetches (User profile, Active Courses, Calendar List)
    const [userRes, coursesRes, calListRes] = await Promise.allSettled([
      apiGet('https://www.googleapis.com/oauth2/v3/userinfo'),
      apiGet('https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=25'),
      apiGet('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=15'),
    ]);

    const userInfo = userRes.status === 'fulfilled'
      ? { email: userRes.value.email, name: userRes.value.name }
      : null;

    // 2. Process Classroom Courses & Fetch CourseWork + Submissions (pool concurrency 4)
    const rawCourses = coursesRes.status === 'fulfilled' ? (coursesRes.value.courses || []) : [];
    const courses = rawCourses.map((c, idx) => ({
      id: c.id,
      name: c.name,
      section: c.section || '',
      color: COURSE_PALETTE[idx % COURSE_PALETTE.length],
      enabled: true,
    }));

    const courseBatches = await mapWithConcurrency(courses, 4, async (course) => {
      const [cwData, subData] = await Promise.all([
        apiGet(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/courseWork?courseWorkStates=PUBLISHED&pageSize=30`),
        apiGet(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/courseWork/-/studentSubmissions?userId=me&pageSize=60`)
          .catch(() => ({ studentSubmissions: [] })),
      ]);

      const subByWorkId = new Map();
      for (const s of subData.studentSubmissions || []) {
        subByWorkId.set(s.courseWorkId, s);
      }

      return (cwData.courseWork || []).map((cw) => {
        const sub = subByWorkId.get(cw.id);
        const state = sub?.state || 'CREATED';
        const turnedIn = state === 'TURNED_IN' || state === 'RETURNED';
        const { dateKey, dueTimeStr, dueIso } = classroomDueToLocal(cw.dueDate, cw.dueTime);

        return {
          id: `gc_${course.id}_${cw.id}`,
          title: cw.title,
          notes: cw.description || '',
          date: dateKey,
          startTime: '',
          durationMin: 45,
          timeOfDay: dueTimeStr ? inferTimeOfDay(dueTimeStr) : 'morning',
          done: turnedIn,
          completedAt: turnedIn ? (sub?.updateTime || new Date().toISOString()) : null,
          source: 'classroom',
          category: course.name,
          color: course.color,
          classroom: {
            courseId: course.id,
            courseWorkId: cw.id,
            courseName: course.name,
            alternateLink: cw.alternateLink || 'https://classroom.google.com',
            state,
            maxPoints: cw.maxPoints || null,
            dueDateKey: dateKey,
            dueTime: dueTimeStr,
            dueIso,
          },
          calendarEventId: null,
        };
      });
    });

    const classroomTasks = courseBatches.flat().filter(Boolean);

    // 3. Process Calendars & Events (-14 days to +30 days window for fast mobile payload)
    const rawCals = calListRes.status === 'fulfilled' ? (calListRes.value.items || []) : [];
    const calendars = rawCals.map((cal) => ({
      id: cal.id,
      summary: cal.summaryOverride || cal.summary || 'Calendar',
      backgroundColor: cal.backgroundColor || '#6C74DC',
      primary: !!cal.primary,
      enabled: true,
    }));

    const timeMin = new Date(Date.now() - 14 * 86400_000).toISOString();
    const timeMax = new Date(Date.now() + 30 * 86400_000).toISOString();

    const eventBatches = await mapWithConcurrency(calendars.slice(0, 8), 4, async (cal) => {
      const params = new URLSearchParams({
        timeMin,
        timeMax,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '150',
      });
      const evData = await apiGet(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?${params.toString()}`
      );
      return (evData.items || [])
        .filter((ev) => ev.status !== 'cancelled')
        .map((ev) => normalizeCalendarEvent(ev, cal));
    });

    const calendarEvents = eventBatches.flat().filter(Boolean);

    store.applyGoogleSync({
      courses,
      classroomTasks,
      calendars,
      calendarEvents,
      userInfo,
    });

    return {
      classroomCount: classroomTasks.length,
      eventsCount: calendarEvents.length,
    };
  } finally {
    store.ui.syncing = false;
    store.notify();
  }
}

function normalizeCalendarEvent(ev, cal) {
  const isAllDay = Boolean(ev.start?.date && !ev.start?.dateTime);
  if (isAllDay) {
    return {
      id: ev.id,
      calendarId: cal.id,
      calendarName: cal.summary,
      title: ev.summary || '(Untitled event)',
      date: ev.start.date,
      startTime: '00:00',
      endTime: '23:59',
      durationMin: 1440,
      allDay: true,
      color: cal.backgroundColor || '#6C74DC',
      htmlLink: ev.htmlLink || '',
      source: 'calendar',
    };
  }

  const startDt = new Date(ev.start.dateTime);
  const endDt = new Date(ev.end?.dateTime || startDt.getTime() + 30 * 60_000);
  const startMin = startDt.getHours() * 60 + startDt.getMinutes();
  const durMin = Math.max(15, Math.round((endDt - startDt) / 60_000));

  return {
    id: ev.id,
    calendarId: cal.id,
    calendarName: cal.summary,
    title: ev.summary || '(Untitled event)',
    date: toDateKey(startDt),
    startTime: minutesToTime(startMin),
    endTime: minutesToTime(startMin + durMin),
    durationMin: durMin,
    allDay: false,
    color: cal.backgroundColor || '#6C74DC',
    htmlLink: ev.htmlLink || '',
    source: 'calendar',
  };
}

export async function createCalendarTimeblock(task) {
  if (!task.date || !task.startTime) {
    throw new Error('Date and start time are required');
  }
  if (!hasValidToken()) {
    const cid = store.data.settings.googleClientId;
    if (!cid) throw new Error('NO_CLIENT_ID');
    await requestGoogleToken(cid, '');
  }

  const [y, m, d] = task.date.split('-').map(Number);
  const [hh, mm] = task.startTime.split(':').map(Number);
  const startDt = new Date(y, m - 1, d, hh, mm, 0);
  const endDt = new Date(startDt.getTime() + (task.durationMin || 30) * 60_000);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';

  const descParts = [];
  if (task.notes) descParts.push(task.notes);
  if (task.classroom?.alternateLink) {
    descParts.push(`Google Classroom: ${task.classroom.alternateLink}`);
  }
  descParts.push('Planned with Dayflow');

  const body = {
    summary: task.title,
    description: descParts.join('\n\n'),
    start: { dateTime: startDt.toISOString(), timeZone },
    end: { dateTime: endDt.toISOString(), timeZone },
  };

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Calendar API ${res.status}`);
  }

  const created = await res.json();
  const normalized = normalizeCalendarEvent(created, {
    id: 'primary',
    summary: 'Primary Calendar',
    backgroundColor: '#6C74DC',
  });

  // Update task & calendar list cleanly without double-counting
  store.data.calendarEvents.push(normalized);
  store.upsertTask({ id: task.id, calendarEventId: created.id });
  return created;
}

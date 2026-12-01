const STORAGE_KEY = 'dayflow_state_v1';

// ── Date & Time Helpers (Strictly Local Timezone Safe) ─────────────────────
export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysKey(key, delta) {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

export function getWeekStartKey(dateKey) {
  const dt = parseDateKey(dateKey);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  return toDateKey(dt);
}

export function timeToMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMin) {
  const clamped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function inferTimeOfDay(hhmm) {
  const min = timeToMinutes(hhmm);
  if (min === null) return 'anytime';
  if (min < 12 * 60) return 'morning';
  if (min < 17 * 60) return 'afternoon';
  return 'evening';
}

export function formatDuration(min, lang = 'en') {
  const m = Math.max(0, Math.round(min || 0));
  if (lang === 'id') {
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const rem = m % 60;
      return rem ? `${h} jam ${rem} mnt` : `${h} jam`;
    }
    return `${m} mnt`;
  }
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h} h ${rem} min` : `${h} h`;
  }
  return `${m} min`;
}

export function formatShortDate(dateKey, lang = 'en') {
  const dt = parseDateKey(dateKey);
  const loc = lang === 'id' ? 'id-ID' : 'en-GB';
  return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(dt);
}

export function formatFullDate(dateKey, lang = 'en') {
  const dt = parseDateKey(dateKey);
  const loc = lang === 'id' ? 'id-ID' : 'en-GB';
  return new Intl.DateTimeFormat(loc, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(dt);
}

export function formatMonthName(dateKey, lang = 'en') {
  const dt = parseDateKey(dateKey);
  const loc = lang === 'id' ? 'id-ID' : 'en-US';
  return new Intl.DateTimeFormat(loc, { month: 'long' }).format(dt);
}

// ── Demo Data Generator (Relative to Current Time & Date) ──────────────────
export function buildDemoSeed() {
  const today = toDateKey();
  const yesterday = addDaysKey(today, -1);
  const twoDaysAgo = addDaysKey(today, -2);
  const tomorrow = addDaysKey(today, 1);
  const inTwoDays = addDaysKey(today, 2);
  const inThreeDays = addDaysKey(today, 3);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const blockStartMin = Math.max(8 * 60, Math.floor(nowMin / 30) * 30 - 30);
  const blockEndMin = Math.min(22 * 60, blockStartMin + 90);
  const nextMin1 = Math.min(22 * 60, blockEndMin + 30);
  const nextMin2 = Math.min(22 * 60 + 30, nextMin1 + 60);

  const courses = [
    { id: 'demo_c1', name: 'Algoritma & Pemrograman', section: 'Kelas A', color: '#4E86F7', enabled: true },
    { id: 'demo_c2', name: 'Basis Data', section: 'Lab 02', color: '#2E8B57', enabled: true },
    { id: 'demo_c3', name: 'Kalkulus Lanjut', section: 'Semester 3', color: '#D97706', enabled: true },
  ];

  const calendars = [
    { id: 'primary', summary: 'Primary Calendar', backgroundColor: '#6C74DC', primary: true, enabled: true },
    { id: 'demo_study', summary: 'Jadwal Kuliah', backgroundColor: '#2E8B57', primary: false, enabled: true },
  ];

  const tasks = [
    {
      id: 'demo_t1',
      title: 'Tugas Binary Tree & Traversal',
      notes: 'Implementasi inorder/preorder di Classroom sebelum jam 21:00.',
      date: yesterday,
      startTime: '09:00',
      durationMin: 45,
      timeOfDay: 'morning',
      done: false,
      completedAt: null,
      source: 'classroom',
      category: 'Algoritma & Pemrograman',
      color: '#4E86F7',
      classroom: {
        courseId: 'demo_c1',
        courseWorkId: 'cw_101',
        courseName: 'Algoritma & Pemrograman',
        alternateLink: 'https://classroom.google.com',
        state: 'CREATED',
        maxPoints: 100,
        dueDateKey: yesterday,
        dueTime: '23:59',
      },
      calendarEventId: null,
    },
    {
      id: 'demo_t2',
      title: 'Kirim revisi ERD Basis Data',
      notes: 'Pastikan relasi many-to-many sudah dinormalisasi.',
      date: twoDaysAgo,
      startTime: '10:00',
      durationMin: 30,
      timeOfDay: 'morning',
      done: false,
      completedAt: null,
      source: 'classroom',
      category: 'Basis Data',
      color: '#2E8B57',
      classroom: {
        courseId: 'demo_c2',
        courseWorkId: 'cw_102',
        courseName: 'Basis Data',
        alternateLink: 'https://classroom.google.com',
        state: 'CREATED',
        maxPoints: 100,
        dueDateKey: twoDaysAgo,
        dueTime: '21:00',
      },
      calendarEventId: null,
    },
    {
      id: 'demo_t3',
      title: 'Review catatan & siapkan daftar prioritas',
      notes: '',
      date: today,
      startTime: '07:30',
      durationMin: 15,
      timeOfDay: 'morning',
      done: true,
      completedAt: new Date().toISOString(),
      source: 'personal',
      category: 'Personal',
      color: '#6C74DC',
      calendarEventId: null,
    },
    {
      id: 'demo_t4',
      title: 'Latihan soal Integral Lipat Dua',
      notes: 'Kerjakan nomor 1–6 untuk persiapan kuis minggu depan.',
      date: today,
      startTime: '09:30',
      durationMin: 45,
      timeOfDay: 'morning',
      done: false,
      completedAt: null,
      source: 'classroom',
      category: 'Kalkulus Lanjut',
      color: '#D97706',
      classroom: {
        courseId: 'demo_c3',
        courseWorkId: 'cw_103',
        courseName: 'Kalkulus Lanjut',
        alternateLink: 'https://classroom.google.com',
        state: 'CREATED',
        maxPoints: 50,
        dueDateKey: tomorrow,
        dueTime: '18:00',
      },
      calendarEventId: null,
    },
    {
      id: 'demo_t5',
      title: 'Balas email dosen pembimbing',
      notes: 'Konfirmasi jadwal bimbingan minggu ini.',
      date: today,
      startTime: '13:30',
      durationMin: 15,
      timeOfDay: 'afternoon',
      done: false,
      completedAt: null,
      source: 'personal',
      category: 'Campus',
      color: '#4E86F7',
      calendarEventId: null,
    },
    {
      id: 'demo_t6',
      title: 'Rapikan ringkasan materi SQL Join',
      notes: 'Upload PDF ke folder kelompok.',
      date: today,
      startTime: '',
      durationMin: 25,
      timeOfDay: 'evening',
      done: false,
      completedAt: null,
      source: 'personal',
      category: 'Basis Data',
      color: '#2E8B57',
      calendarEventId: null,
    },
    {
      id: 'demo_t7',
      title: 'Laporan Praktikum Query Index',
      notes: 'Sertakan screenshot hasil EXPLAIN ANALYZE.',
      date: inTwoDays,
      startTime: '16:00',
      durationMin: 60,
      timeOfDay: 'afternoon',
      done: false,
      completedAt: null,
      source: 'classroom',
      category: 'Basis Data',
      color: '#2E8B57',
      classroom: {
        courseId: 'demo_c2',
        courseWorkId: 'cw_104',
        courseName: 'Basis Data',
        alternateLink: 'https://classroom.google.com',
        state: 'CREATED',
        maxPoints: 100,
        dueDateKey: inThreeDays,
        dueTime: '23:59',
      },
      calendarEventId: null,
    },
    {
      id: 'demo_t8',
      title: 'Kuis Pengantar Graf (Sudah Dikumpulkan)',
      notes: '',
      date: yesterday,
      startTime: '14:00',
      durationMin: 30,
      timeOfDay: 'afternoon',
      done: true,
      completedAt: new Date(Date.now() - 86400000).toISOString(),
      source: 'classroom',
      category: 'Algoritma & Pemrograman',
      color: '#4E86F7',
      classroom: {
        courseId: 'demo_c1',
        courseWorkId: 'cw_105',
        courseName: 'Algoritma & Pemrograman',
        alternateLink: 'https://classroom.google.com',
        state: 'TURNED_IN',
        maxPoints: 100,
        dueDateKey: yesterday,
        dueTime: '17:00',
      },
      calendarEventId: null,
    },
  ];

  const calendarEvents = [
    {
      id: 'demo_ev1',
      calendarId: 'demo_study',
      calendarName: 'Jadwal Kuliah',
      title: 'Kuliah Algoritma & Pemrograman',
      date: today,
      startTime: minutesToTime(blockStartMin),
      endTime: minutesToTime(blockEndMin),
      durationMin: blockEndMin - blockStartMin,
      allDay: false,
      color: '#6C74DC',
      htmlLink: 'https://calendar.google.com',
      source: 'calendar',
    },
    {
      id: 'demo_ev2',
      calendarId: 'primary',
      calendarName: 'Primary Calendar',
      title: 'Diskusi Kelompok Proyek Web',
      date: today,
      startTime: minutesToTime(nextMin1),
      endTime: minutesToTime(nextMin1 + 45),
      durationMin: 45,
      allDay: false,
      color: '#2E8B57',
      htmlLink: 'https://calendar.google.com',
      source: 'calendar',
    },
    {
      id: 'demo_ev3',
      calendarId: 'primary',
      calendarName: 'Primary Calendar',
      title: 'Sesi Review Mandiri',
      date: today,
      startTime: minutesToTime(nextMin1 + 20), // Intentional mild overlap demo!
      endTime: minutesToTime(nextMin2 + 20),
      durationMin: 60,
      allDay: false,
      color: '#D97706',
      htmlLink: 'https://calendar.google.com',
      source: 'calendar',
    },
    {
      id: 'demo_ev4',
      calendarId: 'demo_study',
      calendarName: 'Jadwal Kuliah',
      title: 'Praktikum Basis Data',
      date: tomorrow,
      startTime: '10:00',
      endTime: '12:00',
      durationMin: 120,
      allDay: false,
      color: '#2E8B57',
      htmlLink: 'https://calendar.google.com',
      source: 'calendar',
    },
  ];

  return { courses, calendars, tasks, calendarEvents };
}

// ── State Store ────────────────────────────────────────────────────────────
function createInitialState() {
  const defaultLang = (typeof navigator !== 'undefined' && navigator.language?.startsWith('id')) ? 'id' : 'en';
  const seed = buildDemoSeed();

  const defaults = {
    tasks: seed.tasks,
    calendarEvents: seed.calendarEvents,
    courses: seed.courses,
    calendars: seed.calendars,
    settings: {
      lang: defaultLang,
      googleClientId: '',
      autoImportClassroom: true,
      syncCalendarEvents: true,
      pushTasksToCalendar: false,
      demoMode: true,
      lastSyncedAt: null,
      userEmail: null,
      userName: null,
    },
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
      };
    }
  } catch {
    // Corrupted storage falls back cleanly
  }
  return defaults;
}

class Store {
  constructor() {
    this.data = createInitialState();
    this.ui = {
      activeTab: 'today',
      scheduleMode: 'schedule',
      selectedDate: toDateKey(),
      classroomFilter: 'pending',
      courseFilter: 'all',
      skippedHeroIds: new Set(),
      syncing: false,
      tokenReady: false,
      focus: {
        active: false,
        taskId: null,
        title: '',
        totalSec: 1500,
        remainingSec: 1500,
        endAtMs: null,
        paused: false,
      },
    };
    this._listeners = new Set();
    this._saveTimer = null;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  notify() {
    for (const fn of this._listeners) fn(this.data, this.ui);
  }

  save() {
    // Debounce localStorage serialization slightly to keep scrolling/taps ultra-snappy
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch {
        // Ignore storage quota errors gracefully
      }
    }, 60);
  }

  saveImmediate() {
    clearTimeout(this._saveTimer);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  getStorageFootprintKB() {
    try {
      const len = (localStorage.getItem(STORAGE_KEY) || JSON.stringify(this.data)).length;
      return (len / 1024).toFixed(1);
    } catch {
      return '0.0';
    }
  }

  // ── Task Mutations ──
  toggleTaskDone(taskId) {
    const task = this.data.tasks.find((t) => t.id === taskId);
    if (!task) return null;
    task.done = !task.done;
    task.completedAt = task.done ? new Date().toISOString() : null;
    if (task.done && this.ui.focus.active && this.ui.focus.taskId === taskId) {
      this.stopFocus();
    }
    this.save();
    this.notify();
    return task;
  }

  upsertTask(payload) {
    const startTime = payload.startTime || '';
    const timeOfDay = startTime ? inferTimeOfDay(startTime) : (payload.timeOfDay || 'anytime');

    if (payload.id) {
      const idx = this.data.tasks.findIndex((t) => t.id === payload.id);
      if (idx !== -1) {
        this.data.tasks[idx] = {
          ...this.data.tasks[idx],
          ...payload,
          startTime,
          timeOfDay,
        };
        this.save();
        this.notify();
        return this.data.tasks[idx];
      }
    }

    const newTask = {
      id: `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: payload.title.trim(),
      notes: (payload.notes || '').trim(),
      date: payload.date || toDateKey(),
      startTime,
      durationMin: Number(payload.durationMin) || 30,
      timeOfDay,
      done: false,
      completedAt: null,
      source: payload.source || 'personal',
      category: payload.category || 'Personal',
      color: payload.color || '#4E86F7',
      classroom: payload.classroom || null,
      calendarEventId: payload.calendarEventId || null,
    };
    this.data.tasks.unshift(newTask);
    this.save();
    this.notify();
    return newTask;
  }

  deleteTask(taskId) {
    this.data.tasks = this.data.tasks.filter((t) => t.id !== taskId);
    this.save();
    this.notify();
  }

  moveOverdueToToday() {
    const today = toDateKey();
    let count = 0;
    for (const task of this.data.tasks) {
      if (!task.done && task.date && task.date < today) {
        task.date = today;
        count++;
      }
    }
    if (count > 0) {
      this.save();
      this.notify();
    }
    return count;
  }

  planTaskForToday(taskId) {
    const task = this.data.tasks.find((t) => t.id === taskId);
    if (!task) return null;
    task.date = toDateKey();
    if (!task.startTime) {
      task.timeOfDay = 'morning';
    }
    this.save();
    this.notify();
    return task;
  }

  clearCompleted() {
    this.data.tasks = this.data.tasks.filter((t) => !t.done || t.source === 'classroom');
    this.save();
    this.notify();
  }

  restoreDemoData() {
    const seed = buildDemoSeed();
    this.data.tasks = seed.tasks;
    this.data.calendarEvents = seed.calendarEvents;
    this.data.courses = seed.courses;
    this.data.calendars = seed.calendars;
    this.data.settings.demoMode = true;
    this.data.settings.lastSyncedAt = null;
    this.saveImmediate();
    this.notify();
  }

  // ── Focus Engine (Timestamp-Based, Zero Idle CPU Drain) ──
  startFocus(taskId, title, durationMin = 25) {
    const totalSec = Math.max(60, Math.round((durationMin || 25) * 60));
    this.ui.focus = {
      active: true,
      taskId,
      title,
      totalSec,
      remainingSec: totalSec,
      endAtMs: Date.now() + totalSec * 1000,
      paused: false,
    };
    this.notify();
  }

  togglePauseFocus() {
    const f = this.ui.focus;
    if (!f.active) return;
    if (f.paused) {
      f.endAtMs = Date.now() + f.remainingSec * 1000;
      f.paused = false;
    } else {
      f.remainingSec = Math.max(0, Math.ceil((f.endAtMs - Date.now()) / 1000));
      f.endAtMs = null;
      f.paused = true;
    }
    this.notify();
  }

  extendFocus(extraMinutes = 5) {
    const f = this.ui.focus;
    if (!f.active) return;
    const addSec = extraMinutes * 60;
    f.totalSec += addSec;
    f.remainingSec += addSec;
    if (!f.paused && f.endAtMs) {
      f.endAtMs += addSec * 1000;
    }
    this.notify();
  }

  stopFocus() {
    this.ui.focus = {
      active: false,
      taskId: null,
      title: '',
      totalSec: 1500,
      remainingSec: 1500,
      endAtMs: null,
      paused: false,
    };
    this.notify();
  }

  // ── Derived Selectors ──
  getEnabledCourseIds() {
    return new Set(this.data.courses.filter((c) => c.enabled !== false).map((c) => c.id));
  }

  getEnabledCalendarIds() {
    return new Set(this.data.calendars.filter((c) => c.enabled !== false).map((c) => c.id));
  }

  getVisibleTasks() {
    const enabledCourses = this.getEnabledCourseIds();
    return this.data.tasks.filter((task) => {
      if (task.source === 'classroom' && task.classroom?.courseId) {
        if (enabledCourses.size > 0 && !enabledCourses.has(task.classroom.courseId)) {
          return false;
        }
      }
      return true;
    });
  }

  getTodayData() {
    const today = toDateKey();
    const visible = this.getVisibleTasks();

    const overdue = visible
      .filter((t) => !t.done && t.date && t.date < today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));

    const todayList = visible
      .filter((t) => t.date === today)
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });

    const groups = {
      morning: todayList.filter((t) => (t.startTime ? inferTimeOfDay(t.startTime) : t.timeOfDay) === 'morning'),
      afternoon: todayList.filter((t) => (t.startTime ? inferTimeOfDay(t.startTime) : t.timeOfDay) === 'afternoon'),
      evening: todayList.filter((t) => (t.startTime ? inferTimeOfDay(t.startTime) : t.timeOfDay) === 'evening'),
      anytime: todayList.filter((t) => {
        const tod = t.startTime ? inferTimeOfDay(t.startTime) : (t.timeOfDay || 'anytime');
        return tod === 'anytime' || !['morning', 'afternoon', 'evening'].includes(tod);
      }),
    };

    const doneCount = todayList.filter((t) => t.done).length;
    const totalRelevant = todayList.length + overdue.length;

    // Pick Hero Priority Item (excluding temporarily skipped ones unless all skipped)
    const candidates = [...overdue, ...todayList.filter((t) => !t.done)];
    let heroTask = candidates.find((t) => !this.ui.skippedHeroIds.has(t.id));
    if (!heroTask && candidates.length > 0) {
      this.ui.skippedHeroIds.clear();
      heroTask = candidates[0];
    }

    return {
      today,
      overdue,
      todayList,
      groups,
      doneCount,
      totalRelevant,
      heroTask,
    };
  }

  getDaySchedule(dateKey) {
    const enabledCal = this.getEnabledCalendarIds();
    const visibleTasks = this.getVisibleTasks().filter((t) => t.date === dateKey);
    const linkedEventIds = new Set(visibleTasks.map((t) => t.calendarEventId).filter(Boolean));

    const items = [];

    if (this.data.settings.syncCalendarEvents) {
      for (const ev of this.data.calendarEvents) {
        if (ev.date !== dateKey) continue;
        if (ev.calendarId && enabledCal.size > 0 && !enabledCal.has(ev.calendarId)) continue;
        if (linkedEventIds.has(ev.id)) continue;
        const startMin = ev.allDay ? 0 : (timeToMinutes(ev.startTime) ?? 0);
        const endMin = ev.allDay ? 1440 : Math.max(startMin + 15, timeToMinutes(ev.endTime) ?? (startMin + (ev.durationMin || 60)));
        items.push({
          kind: 'event',
          id: ev.id,
          title: ev.title,
          startTime: ev.allDay ? 'All day' : ev.startTime,
          endTime: ev.allDay ? '' : ev.endTime,
          startMin,
          endMin,
          durationMin: ev.durationMin || (endMin - startMin),
          allDay: !!ev.allDay,
          color: ev.color || '#6C74DC',
          sourceLabel: ev.calendarName || 'Google Calendar',
          htmlLink: ev.htmlLink || '',
          hasOverlap: false,
        });
      }
    }

    const unscheduledTasks = [];
    for (const task of visibleTasks) {
      const startMin = timeToMinutes(task.startTime);
      if (startMin === null) {
        unscheduledTasks.push(task);
        continue;
      }
      const dur = task.durationMin || 30;
      const endMin = startMin + dur;
      items.push({
        kind: 'task',
        id: task.id,
        task,
        title: task.title,
        startTime: task.startTime,
        endTime: minutesToTime(endMin),
        startMin,
        endMin,
        durationMin: dur,
        allDay: false,
        color: task.color || '#4E86F7',
        sourceLabel: task.category || (task.source === 'classroom' ? 'Classroom' : 'Task'),
        done: task.done,
        hasOverlap: false,
      });
    }

    items.sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return a.startMin - b.startMin;
    });

    // Sweep-line overlap calculation
    let overlapCount = 0;
    let activeMaxEnd = -1;
    let activeItem = null;
    let bookedMin = 0;

    for (const item of items) {
      if (item.allDay) continue;
      bookedMin += item.durationMin;
      if (item.startMin < activeMaxEnd) {
        item.hasOverlap = true;
        if (activeItem) activeItem.hasOverlap = true;
        overlapCount++;
      }
      if (item.endMin > activeMaxEnd) {
        activeMaxEnd = item.endMin;
        activeItem = item;
      }
    }

    // Current NOW item if viewing today
    const isToday = dateKey === toDateKey();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const nowItem = isToday
      ? items.find((i) => !i.allDay && i.startMin <= nowMin && nowMin < i.endMin && !i.done) || null
      : null;

    return {
      items,
      unscheduledTasks,
      plannedCount: items.length + unscheduledTasks.length,
      bookedMin,
      overlapCount,
      nowItem,
      nowMin,
      isToday,
    };
  }

  getDayDotsMap(dateKeys) {
    const map = {};
    for (const k of dateKeys) map[k] = [];
    const enabledCal = this.getEnabledCalendarIds();

    for (const task of this.getVisibleTasks()) {
      if (map[task.date] && map[task.date].length < 3) {
        map[task.date].push(task.color || '#4E86F7');
      }
    }
    if (this.data.settings.syncCalendarEvents) {
      for (const ev of this.data.calendarEvents) {
        if (ev.calendarId && enabledCal.size > 0 && !enabledCal.has(ev.calendarId)) continue;
        if (map[ev.date] && map[ev.date].length < 3) {
          map[ev.date].push(ev.color || '#6C74DC');
        }
      }
    }
    return map;
  }

  // ── Google Sync Merge Helpers ──
  applyGoogleSync({ courses, classroomTasks, calendars, calendarEvents, userInfo }) {
    if (courses) {
      const existingMap = new Map(this.data.courses.map((c) => [c.id, c]));
      this.data.courses = courses.map((c) => ({
        ...c,
        enabled: existingMap.has(c.id) ? existingMap.get(c.id).enabled : true,
      }));
    }

    if (calendars) {
      const existingCalMap = new Map(this.data.calendars.map((c) => [c.id, c]));
      this.data.calendars = calendars.map((c) => ({
        ...c,
        enabled: existingCalMap.has(c.id) ? existingCalMap.get(c.id).enabled : true,
      }));
    }

    if (classroomTasks && this.data.settings.autoImportClassroom) {
      // Preserve local scheduling adjustments (date, startTime, durationMin, calendarEventId, local done)
      const localMap = new Map(this.data.tasks.map((t) => [t.id, t]));
      const personalTasks = this.data.tasks.filter((t) => t.source !== 'classroom');

      const mergedClassroom = classroomTasks.map((incoming) => {
        const prev = localMap.get(incoming.id);
        if (!prev) return incoming;
        const turnedInRemote = incoming.classroom?.state === 'TURNED_IN' || incoming.classroom?.state === 'RETURNED';
        return {
          ...incoming,
          date: prev.date || incoming.date,
          startTime: prev.startTime || incoming.startTime,
          durationMin: prev.durationMin || incoming.durationMin,
          timeOfDay: prev.timeOfDay || incoming.timeOfDay,
          calendarEventId: prev.calendarEventId || null,
          done: turnedInRemote ? true : prev.done,
          completedAt: (turnedInRemote || prev.done) ? (prev.completedAt || new Date().toISOString()) : null,
        };
      });

      this.data.tasks = [...mergedClassroom, ...personalTasks];
    }

    if (calendarEvents) {
      this.data.calendarEvents = calendarEvents;
    }

    if (userInfo) {
      this.data.settings.userEmail = userInfo.email || this.data.settings.userEmail;
      this.data.settings.userName = userInfo.name || this.data.settings.userName;
    }

    this.data.settings.demoMode = false;
    this.data.settings.lastSyncedAt = new Date().toISOString();
    this.saveImmediate();
    this.notify();
  }
}

export const store = new Store();

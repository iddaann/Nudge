import { t } from './i18n.js';
import {
  store,
  toDateKey,
  parseDateKey,
  addDaysKey,
  getISOWeek,
  getWeekStartKey,
  minutesToTime,
  formatDuration,
  formatShortDate,
  formatFullDate,
  formatMonthName,
} from './store.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSyncPill(data, ui, L) {
  const isLive = !data.settings.demoMode;
  const label = ui.syncing ? L.syncing : (isLive ? L.liveLabel : L.demoLabel);
  return `
    <button class="sync-pill ${ui.syncing ? 'is-syncing' : ''}" data-action="quick-sync" type="button" aria-label="${esc(label)}">
      <span class="sync-dot ${isLive ? 'is-live' : ''}"></span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>${esc(label)}</span>
    </button>
  `;
}

// ── 1. TODAY VIEW (Screen 1 Reference) ─────────────────────────────────────
export function renderTodayView(data, ui) {
  const L = t(data.settings.lang);
  const { today, overdue, groups, doneCount, totalRelevant, heroTask } = store.getTodayData();
  const nowDate = new Date();
  const weekNum = getISOWeek(nowDate);
  const fullDateStr = formatFullDate(today, data.settings.lang);

  let heroHtml = '';
  if (heroTask) {
    const isOverdue = heroTask.date && heroTask.date < today;
    const kickerClass = isOverdue ? 'kicker-badge--overdue' : 'kicker-badge--next';
    const kickerColor = isOverdue ? '#D8534E' : '#4E86F7';
    const kickerText = isOverdue ? L.overdueLabel : L.upNextLabel;
    const timeBadge = heroTask.startTime ? `<span class="hero-time tabular">${esc(heroTask.startTime)}</span>` : '';
    const durBadge = `<span class="hero-dur">${esc(formatDuration(heroTask.durationMin, data.settings.lang))}</span>`;

    let subText = '';
    if (isOverdue) {
      const extraOverdue = Math.max(0, overdue.length - 1);
      subText = L.overdueSince(formatShortDate(heroTask.date, data.settings.lang), extraOverdue);
      if (heroTask.source === 'classroom' && heroTask.category) {
        subText += ` · ${heroTask.category}`;
      }
    } else {
      subText = `${heroTask.source === 'classroom' ? 'Google Classroom · ' : ''}${heroTask.category || 'Personal'}`;
    }

    heroHtml = `
      <section class="hero-card" aria-label="Priority task">
        <div class="hero-top">
          <div class="hero-kicker">
            <span class="kicker-badge ${kickerClass}">
              <span class="dot" style="background:${kickerColor}"></span>
              ${esc(kickerText)}
            </span>
            ${timeBadge}
            ${durBadge}
          </div>
          <button class="skip-btn" type="button" data-action="skip-hero" data-id="${esc(heroTask.id)}">${esc(L.skip)}</button>
        </div>
        <h2 class="hero-title" data-action="open-task" data-id="${esc(heroTask.id)}">${esc(heroTask.title)}</h2>
        <p class="hero-sub">${esc(subText)}</p>
        <div class="hero-actions">
          <button class="btn-pill btn-pill--dark" type="button" data-action="start-focus" data-id="${esc(heroTask.id)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.8"/>
              <circle cx="12" cy="12" r="3" fill="currentColor"/>
            </svg>
            <span>${esc(L.startFocus)}</span>
          </button>
          <button class="btn-pill btn-pill--frosted" type="button" data-action="toggle-done" data-id="${esc(heroTask.id)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>${esc(L.doneBtn)}</span>
          </button>
        </div>
      </section>
    `;
  } else {
    heroHtml = `
      <section class="hero-card hero-card--clear">
        <h2 class="hero-title">${esc(L.allClearTitle)}</h2>
        <p class="hero-sub">${esc(L.allClearSub)}</p>
        <div class="hero-actions">
          <button class="btn-pill btn-pill--dark" type="button" data-action="go-tab" data-tab="classroom">${esc(L.planFromClassroom)}</button>
          <button class="btn-pill btn-pill--frosted" type="button" data-action="open-add">${esc(L.addTaskBtn)}</button>
        </div>
      </section>
    `;
  }

  const heroId = heroTask?.id || null;
  const overdueBelow = overdue.filter((item) => item.id !== heroId);

  const overdueSection = overdueBelow.length
    ? `
      <section class="section-block">
        <div class="section-header">
          <div class="section-title section-title--overdue">
            <span>${esc(L.overdueLabel)}</span>
            <span class="section-count tabular">${overdueBelow.length}</span>
          </div>
          <button class="pill-action-sm" type="button" data-action="move-overdue">${esc(L.moveToToday)}</button>
        </div>
        <div class="task-list">
          ${overdueBelow.map((task) => renderTaskRow(task, today, data.settings.lang, L, true)).join('')}
        </div>
      </section>
    `
    : '';

  const timeSections = [
    { key: 'morning', label: L.morning, list: groups.morning.filter((item) => item.id !== heroId) },
    { key: 'afternoon', label: L.afternoon, list: groups.afternoon.filter((item) => item.id !== heroId) },
    { key: 'evening', label: L.evening, list: groups.evening.filter((item) => item.id !== heroId) },
    { key: 'anytime', label: L.anytime, list: groups.anytime.filter((item) => item.id !== heroId) },
  ]
    .filter((s) => s.list.length > 0)
    .map(
      (s) => `
      <section class="section-block">
        <div class="section-header">
          <div class="section-title">
            <span>${esc(s.label)}</span>
            <span class="section-count tabular">${s.list.length}</span>
          </div>
        </div>
        <div class="task-list">
          ${s.list.map((task) => renderTaskRow(task, today, data.settings.lang, L, false)).join('')}
        </div>
      </section>
    `
    )
    .join('');

  return `
    <header class="page-header">
      <div class="header-brand">
        <span class="app-badge app-badge--today" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
            <path d="M4.5 10.5L12 4.5L19.5 10.5V19C19.5 19.83 18.83 20.5 18 20.5H14.5V14.8C14.5 14.14 13.96 13.6 13.3 13.6H10.7C10.04 13.6 9.5 14.14 9.5 14.8V20.5H6C5.17 20.5 4.5 19.83 4.5 19V10.5Z"/>
          </svg>
        </span>
        <h1 class="page-title">${esc(L.today)}</h1>
      </div>
      <div class="header-actions">${renderSyncPill(data, ui, L)}</div>
    </header>

    <p class="meta-subtitle">${esc(fullDateStr)} · ${esc(L.week)} ${weekNum}</p>
    <div class="progress-summary tabular">
      <span>${esc(L.doneOf(doneCount, totalRelevant))}</span>
      ${overdue.length ? `<span class="text-overdue">· ${esc(L.overdueCount(overdue.length))}</span>` : ''}
    </div>

    ${heroHtml}
    ${overdueSection}
    ${timeSections}
  `;
}

function renderTaskRow(task, today, lang, L, isOverdue) {
  const durStr = formatDuration(task.durationMin, lang);
  const metaParts = [];

  if (isOverdue) {
    metaParts.push(
      `<span class="task-meta-overdue"><span class="dot" style="background:#D8534E"></span> ${esc(L.since(formatShortDate(task.date, lang)))}</span>`
    );
  }
  metaParts.push(`<span>${esc(durStr)}</span>`);
  metaParts.push(
    `<span class="source-tag"><span class="dot" style="background:${esc(task.color || '#4E86F7')}"></span> ${esc(task.category || 'Personal')}</span>`
  );
  if (task.source === 'classroom') {
    metaParts.push(`<span class="text-muted">Classroom</span>`);
  }
  if (task.calendarEventId) {
    metaParts.push(`<span class="text-muted">· Cal</span>`);
  }

  return `
    <div class="task-row ${isOverdue ? 'is-overdue' : ''} ${task.done ? 'is-done' : ''}">
      <button class="task-check-btn" type="button" data-action="toggle-done" data-id="${esc(task.id)}" aria-label="${esc(task.title)}">
        <span class="check-circle">
          ${task.done ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ''}
        </span>
      </button>
      <button class="task-body" type="button" data-action="open-task" data-id="${esc(task.id)}">
        <div class="task-title">${esc(task.title)}</div>
        <div class="task-meta">${metaParts.join('<span>·</span>')}</div>
      </button>
      ${task.startTime ? `<div class="task-time-col tabular">${esc(task.startTime)}</div>` : ''}
    </div>
  `;
}

// ── 2. SCHEDULE / MONTH VIEW (Screen 2 Reference) ──────────────────────────
export function renderScheduleView(data, ui) {
  const L = t(data.settings.lang);
  const selectedKey = ui.selectedDate || toDateKey();
  const selectedDate = parseDateKey(selectedKey);
  const todayKey = toDateKey();
  const weekNum = getISOWeek(selectedDate);
  const monthLabel = formatMonthName(selectedKey, data.settings.lang);

  const weekStartKey = getWeekStartKey(selectedKey);
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i));
  const weekRangeStr = `${formatShortDate(weekKeys[0], data.settings.lang)} – ${formatShortDate(weekKeys[6], data.settings.lang)}`;

  const calDayNum = selectedDate.getDate();

  let calendarNavHtml = '';
  if (ui.scheduleMode === 'schedule') {
    const dotsMap = store.getDayDotsMap(weekKeys);
    calendarNavHtml = `
      <div class="week-subrow">
        <span class="meta-subtitle" style="margin:0">${esc(L.weekCap)} ${weekNum} · ${esc(weekRangeStr)}</span>
        <div class="week-nav">
          ${selectedKey !== todayKey ? `<button class="pill-action-sm" type="button" data-action="select-date" data-date="${todayKey}">${esc(L.today)}</button>` : ''}
          <button class="icon-btn-sm" type="button" data-action="shift-week" data-delta="-7" aria-label="Previous week">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M15 6L9 12L15 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="icon-btn-sm" type="button" data-action="shift-week" data-delta="7" aria-label="Next week">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>

      <div class="week-strip" role="listbox" aria-label="Week days">
        ${weekKeys
          .map((dk, i) => {
            const dt = parseDateKey(dk);
            const dots = (dotsMap[dk] || []).map(() => `<span></span>`).join('');
            return `
              <button class="day-pill ${dk === selectedKey ? 'is-selected' : ''} ${dk === todayKey ? 'is-today' : ''}" type="button" data-action="select-date" data-date="${dk}">
                <span class="day-pill-letter">${esc(L.weekdaysShort[i])}</span>
                <span class="day-pill-num tabular">${dt.getDate()}</span>
                <span class="day-pill-dots">${dots}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    // Month View Grid
    const firstOfMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    const gridStartKey = getWeekStartKey(toDateKey(firstOfMonth));
    const gridKeys = Array.from({ length: 42 }, (_, i) => addDaysKey(gridStartKey, i));
    const dotsMap = store.getDayDotsMap(gridKeys);

    calendarNavHtml = `
      <div class="week-subrow">
        <span class="meta-subtitle" style="margin:0">${selectedDate.getFullYear()}</span>
        <div class="week-nav">
          ${selectedKey !== todayKey ? `<button class="pill-action-sm" type="button" data-action="select-date" data-date="${todayKey}">${esc(L.today)}</button>` : ''}
          <button class="icon-btn-sm" type="button" data-action="shift-month" data-delta="-1" aria-label="Previous month">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M15 6L9 12L15 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="icon-btn-sm" type="button" data-action="shift-month" data-delta="1" aria-label="Next month">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>

      <div class="month-weekdays">
        ${L.weekdaysShort.map((w) => `<span>${esc(w)}</span>`).join('')}
      </div>
      <div class="month-grid">
        ${gridKeys
          .map((dk) => {
            const dt = parseDateKey(dk);
            const outside = dt.getMonth() !== selectedDate.getMonth();
            const dots = (dotsMap[dk] || [])
              .map((col) => `<span style="background:${dk === selectedKey ? '#FFFFFF' : esc(col)}"></span>`)
              .join('');
            return `
              <button class="month-cell ${outside ? 'is-outside' : ''} ${dk === todayKey ? 'is-today' : ''} ${dk === selectedKey ? 'is-selected' : ''}" type="button" data-action="select-date" data-date="${dk}">
                <span class="tabular">${dt.getDate()}</span>
                <span class="month-dots">${dots}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  // Day Schedule Breakdown
  const sched = store.getDaySchedule(selectedKey);
  const dayTitle = selectedKey === todayKey
    ? L.today
    : (selectedKey === addDaysKey(todayKey, 1) ? L.tomorrow : formatShortDate(selectedKey, data.settings.lang));

  let nowHeroHtml = '';
  if (sched.nowItem) {
    const item = sched.nowItem;
    const total = Math.max(1, item.endMin - item.startMin);
    const elapsed = Math.max(0, Math.min(total, sched.nowMin - item.startMin));
    const pct = Math.max(4, Math.min(100, Math.round((elapsed / total) * 100)));

    nowHeroHtml = `
      <section class="hero-card" aria-label="Ongoing block">
        <div class="hero-top">
          <div class="hero-kicker">
            <span class="kicker-badge kicker-badge--now">
              <span class="dot" style="background:#5C64C9"></span>
              ${esc(L.nowLabel)}
            </span>
            <span class="hero-dur">${esc(L.until(item.endTime))}</span>
          </div>
        </div>
        <h2 class="hero-title">${esc(item.title)}</h2>
        <p class="hero-sub tabular" style="margin-bottom:0">${esc(item.startTime)}–${esc(item.endTime)} · ${esc(formatDuration(item.durationMin, data.settings.lang))} · ${esc(item.sourceLabel)}</p>
        <div class="now-progress-track">
          <div class="now-progress-fill" style="width:${pct}%"></div>
        </div>
      </section>
    `;
  }

  // Render chronological timeline + live "now HH:MM" divider line
  const timelineHtmlParts = [];
  let nowLineInserted = false;
  const nowStr = minutesToTime(sched.nowMin);

  const renderNowLine = () => `
    <div class="now-line-row">
      <span class="now-pill-label tabular">
        <span class="dot" style="background:#6C74DC"></span>
        ${esc(L.nowBadge)} ${esc(nowStr)}
      </span>
      <span class="now-rule"></span>
    </div>
  `;

  const remainingItems = sched.nowItem
    ? sched.items.filter((i) => i.id !== sched.nowItem.id)
    : sched.items;

  for (const item of remainingItems) {
    if (sched.isToday && !nowLineInserted && !item.allDay && item.startMin >= sched.nowMin) {
      timelineHtmlParts.push(renderNowLine());
      nowLineInserted = true;
    }

    const rowAction = item.kind === 'task'
      ? `data-action="open-task" data-id="${esc(item.id)}"`
      : (item.htmlLink ? `data-action="open-url" data-url="${esc(item.htmlLink)}"` : '');

    timelineHtmlParts.push(`
      <div class="timeline-row">
        <div class="timeline-time-col tabular">
          <span class="tl-start">${esc(item.startTime)}</span>
          ${item.endTime ? `<span class="tl-end">${esc(item.endTime)}</span>` : ''}
        </div>
        <button class="timeline-content" type="button" ${rowAction}>
          <div class="task-title" style="${item.done ? 'text-decoration:line-through;color:var(--ink-muted)' : ''}">${esc(item.title)}</div>
          <div class="task-meta">
            <span class="source-tag"><span class="dot" style="background:${esc(item.color)}"></span> ${esc(formatDuration(item.durationMin, data.settings.lang))}</span>
            <span>·</span>
            <span>${esc(item.sourceLabel)}</span>
            ${item.hasOverlap ? `<span class="overlap-chip">${esc(L.overlap(1))}</span>` : ''}
          </div>
        </button>
      </div>
    `);
  }

  if (sched.isToday && !nowLineInserted) {
    timelineHtmlParts.push(renderNowLine());
  }

  const unscheduledHtml = sched.unscheduledTasks.length
    ? `
      <section class="section-block" style="margin-top:18px">
        <div class="section-header">
          <div class="section-title">
            <span>${esc(L.unscheduledToday)}</span>
            <span class="section-count tabular">${sched.unscheduledTasks.length}</span>
          </div>
        </div>
        <div class="task-list">
          ${sched.unscheduledTasks.map((task) => renderTaskRow(task, todayKey, data.settings.lang, L, false)).join('')}
        </div>
      </section>
    `
    : '';

  return `
    <header class="page-header">
      <div class="header-brand">
        <span class="app-badge app-badge--calendar" aria-hidden="true">
          <span class="cal-badge-top"></span>
          <span class="cal-badge-day tabular">${calDayNum}</span>
        </span>
      </div>
      <div class="segmented" role="tablist">
        <button class="seg-btn ${ui.scheduleMode === 'schedule' ? 'is-active' : ''}" type="button" data-action="set-schedule-mode" data-mode="schedule">${esc(L.schedule)}</button>
        <button class="seg-btn ${ui.scheduleMode === 'month' ? 'is-active' : ''}" type="button" data-action="set-schedule-mode" data-mode="month">${esc(L.month)}</button>
      </div>
    </header>

    <h1 class="page-title" style="margin-bottom:4px">${esc(monthLabel)}</h1>
    ${calendarNavHtml}

    <div class="schedule-summary-row tabular">
      <span class="schedule-summary-title">${esc(dayTitle)}</span>
      <span class="schedule-summary-meta">
        ${sched.plannedCount} ${esc(L.planned)} · ${esc(formatDuration(sched.bookedMin, data.settings.lang))} ${esc(L.booked)}
        ${sched.overlapCount > 0 ? `<span class="text-overdue"> · ${esc(L.overlap(sched.overlapCount))}</span>` : ''}
      </span>
    </div>

    ${nowHeroHtml}

    <div class="timeline-list">
      ${timelineHtmlParts.length ? timelineHtmlParts.join('') : `<div class="empty-state">${esc(L.noScheduleDay)}</div>`}
    </div>

    ${unscheduledHtml}
  `;
}

// ── 3. CLASSROOM & TASKS VIEW ──────────────────────────────────────────────
export function renderClassroomView(data, ui) {
  const L = t(data.settings.lang);
  const today = toDateKey();
  const weekEnd = addDaysKey(today, 7);
  const visibleTasks = store.getVisibleTasks();

  const classroomTasks = visibleTasks.filter((t) => t.source === 'classroom');
  const pendingCount = classroomTasks.filter((t) => !t.done).length;

  let filtered = [];
  if (ui.classroomFilter === 'backlog') {
    filtered = visibleTasks.filter((t) => t.source !== 'classroom' && !t.done);
  } else {
    filtered = classroomTasks.filter((t) => {
      if (ui.courseFilter !== 'all' && t.classroom?.courseId !== ui.courseFilter) return false;
      if (ui.classroomFilter === 'pending') return !t.done;
      if (ui.classroomFilter === 'week') return !t.done && t.date && t.date <= weekEnd;
      if (ui.classroomFilter === 'missing') return !t.done && t.date && t.date < today;
      if (ui.classroomFilter === 'turned') return t.done;
      return true;
    });
  }

  filtered.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));

  const filterTabs = [
    { id: 'pending', label: L.filterPending },
    { id: 'week', label: L.filterWeek },
    { id: 'missing', label: L.filterMissing },
    { id: 'turned', label: L.filterTurned },
    { id: 'backlog', label: L.filterBacklog },
  ];

  return `
    <header class="page-header">
      <div class="header-brand">
        <span class="app-badge app-badge--classroom" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="5.5" width="16" height="13" rx="2.5" stroke="currentColor" stroke-width="2"/>
            <path d="M8 10.5H16M8 14.5H13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </span>
        <h1 class="page-title">${esc(L.classroomTitle)}</h1>
      </div>
      <div class="header-actions">${renderSyncPill(data, ui, L)}</div>
    </header>

    <p class="meta-subtitle">${esc(L.classroomSub(data.courses.length, pendingCount))}</p>
    ${data.settings.demoMode ? `<p class="meta-subtitle" style="font-size:12px;margin-bottom:12px">${esc(L.demoCourseNote)}</p>` : ''}

    <div class="chips-scroll" role="tablist">
      ${filterTabs
        .map(
          (ft) => `
          <button class="filter-chip ${ui.classroomFilter === ft.id ? 'is-active' : ''}" type="button" data-action="set-gc-filter" data-filter="${ft.id}">
            ${esc(ft.label)}
          </button>`
        )
        .join('')}
    </div>

    ${
      ui.classroomFilter !== 'backlog' && data.courses.length
        ? `<div class="chips-scroll">
            <button class="filter-chip ${ui.courseFilter === 'all' ? 'is-active' : ''}" type="button" data-action="set-course-filter" data-course="all">${esc(L.allCourses)}</button>
            ${data.courses
              .filter((c) => c.enabled !== false)
              .map(
                (c) => `
                <button class="filter-chip ${ui.courseFilter === c.id ? 'is-active' : ''}" type="button" data-action="set-course-filter" data-course="${esc(c.id)}">
                  <span class="dot" style="background:${esc(c.color)}"></span>
                  ${esc(c.name)}
                </button>`
              )
              .join('')}
          </div>`
        : ''
    }

    <div>
      ${
        filtered.length
          ? filtered.map((item) => renderClassroomCard(item, today, data.settings.lang, L)).join('')
          : `<div class="empty-state">No items matching this filter.</div>`
      }
    </div>
  `;
}

function renderClassroomCard(item, today, lang, L) {
  const isTurned = item.done;
  const dueKey = item.classroom?.dueDateKey || item.date;
  const dueTime = item.classroom?.dueTime || '';
  const isMissing = !isTurned && dueKey && dueKey < today;

  let badgeClass = 'status-chip--assigned';
  let badgeText = L.statusAssigned;
  if (isTurned) {
    badgeClass = 'status-chip--turned';
    badgeText = L.statusTurned;
  } else if (isMissing) {
    badgeClass = 'status-chip--missing';
    badgeText = L.statusMissing;
  }

  const dueStr = dueKey
    ? `${L.due}: ${formatShortDate(dueKey, lang)}${dueTime ? ` · ${dueTime}` : ''}`
    : L.noDue;

  const isPlannedToday = item.date === today;

  return `
    <article class="classroom-card">
      <div class="classroom-card-top">
        <span class="course-pill">
          <span class="dot" style="background:${esc(item.color || '#4E86F7')}"></span>
          <span>${esc(item.category || 'Personal')}</span>
        </span>
        <span class="status-chip ${badgeClass}">${esc(badgeText)}</span>
      </div>
      <h3 class="classroom-title" data-action="open-task" data-id="${esc(item.id)}">${esc(item.title)}</h3>
      <div class="classroom-due tabular">${esc(dueStr)}${item.classroom?.maxPoints ? ` · ${item.classroom.maxPoints} pts` : ''}</div>
      <div class="classroom-actions">
        ${
          !isTurned
            ? `<button class="pill-action-sm" type="button" data-action="plan-today" data-id="${esc(item.id)}" ${isPlannedToday ? 'style="border-color:#18181B"' : ''}>
                ${isPlannedToday ? `✓ ${esc(L.plannedToday)}` : esc(L.planToday)}
              </button>`
            : ''
        }
        ${
          !item.calendarEventId && !isTurned
            ? `<button class="pill-action-sm" type="button" data-action="push-calendar" data-id="${esc(item.id)}">${esc(L.addToCal)}</button>`
            : (item.calendarEventId ? `<span class="text-muted" style="font-size:12px">✓ ${esc(L.inCal)}</span>` : '')
        }
        ${
          item.classroom?.alternateLink
            ? `<a class="pill-action-sm" style="display:inline-flex;align-items:center;text-decoration:none" href="${esc(item.classroom.alternateLink)}" target="_blank" rel="noopener noreferrer">${esc(L.openClassroom)} ↗</a>`
            : ''
        }
      </div>
    </article>
  `;
}

// ── 4. SETTINGS & INTEGRATIONS VIEW ────────────────────────────────────────
export function renderSettingsView(data, ui, canInstallPwa) {
  const L = t(data.settings.lang);
  const s = data.settings;
  const lastSyncStr = s.lastSyncedAt
    ? new Intl.DateTimeFormat(L.monthLocale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s.lastSyncedAt))
    : null;

  const isConnected = !s.demoMode && (ui.tokenReady || Boolean(s.userEmail));

  return `
    <header class="page-header">
      <div class="header-brand">
        <span class="app-badge app-badge--settings" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="7" cy="8" r="2.1"/>
            <circle cx="17" cy="8" r="2.1"/>
            <circle cx="7" cy="16" r="2.1"/>
            <circle cx="17" cy="16" r="2.1"/>
          </svg>
        </span>
        <h1 class="page-title">${esc(L.settingsTitle)}</h1>
      </div>
    </header>

    <p class="meta-subtitle" style="margin-bottom:14px">${esc(L.settingsSub)}</p>

    <section class="settings-card">
      <h2 class="settings-card-title">${esc(L.googleCardTitle)}</h2>
      <p class="settings-card-desc">${esc(L.googleCardDesc)}</p>

      ${
        s.userEmail
          ? `<p class="setting-sub" style="color:var(--green);font-weight:600;margin-bottom:8px">● ${esc(s.userName || s.userEmail)} (${esc(s.userEmail)})</p>`
          : ''
      }
      <p class="setting-sub" style="margin-bottom:12px">${esc(L.lastSynced(lastSyncStr))}</p>

      <div class="field-group">
        <label class="field-label" for="client-id-input">${esc(L.clientIdLabel)}</label>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="client-id-input" class="input" style="flex:1;min-width:0" type="text" value="${esc(s.googleClientId)}" placeholder="123456-abc.apps.googleusercontent.com" autocomplete="off" spellcheck="false" />
          <button class="btn-outline" style="flex-shrink:0" type="button" data-action="save-client-id">${esc(L.saveClientId)}</button>
        </div>
        <p class="setting-sub" style="margin:6px 0 0">${esc(L.clientIdHint)}</p>
      </div>

      <div class="btn-row" style="margin-top:10px">
        <button class="btn-solid" type="button" data-action="connect-google">
          ${esc(isConnected ? L.reconnectGoogle : L.connectGoogle)}
        </button>
        ${
          s.googleClientId
            ? `<button class="btn-outline" type="button" data-action="quick-sync">${esc(ui.syncing ? L.syncing : L.syncNow)}</button>`
            : ''
        }
        ${
          isConnected
            ? `<button class="btn-outline" type="button" data-action="disconnect-google">${esc(L.disconnectGoogle)}</button>`
            : ''
        }
      </div>

      <div style="margin-top:10px">
        <button class="pill-action-sm" type="button" data-action="open-setup-guide">${esc(L.howToSetup)} →</button>
      </div>
    </section>

    <section class="settings-card">
      <h2 class="settings-card-title" style="margin-bottom:8px">${esc(L.prefTitle)}</h2>

      <div class="setting-row">
        <div>
          <div class="setting-label">${esc(L.prefAutoClassroom)}</div>
          <div class="setting-sub">${esc(L.prefAutoClassroomSub)}</div>
        </div>
        <button class="switch" type="button" role="switch" aria-checked="${s.autoImportClassroom}" data-action="toggle-setting" data-key="autoImportClassroom"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-label">${esc(L.prefSyncCalendar)}</div>
          <div class="setting-sub">${esc(L.prefSyncCalendarSub)}</div>
        </div>
        <button class="switch" type="button" role="switch" aria-checked="${s.syncCalendarEvents}" data-action="toggle-setting" data-key="syncCalendarEvents"></button>
      </div>

      <div class="setting-row">
        <div>
          <div class="setting-label">${esc(L.prefPushCalendar)}</div>
          <div class="setting-sub">${esc(L.prefPushCalendarSub)}</div>
        </div>
        <button class="switch" type="button" role="switch" aria-checked="${s.pushTasksToCalendar}" data-action="toggle-setting" data-key="pushTasksToCalendar"></button>
      </div>
    </section>

    <section class="settings-card">
      <h2 class="settings-card-title" style="margin-bottom:8px">${esc(L.coursesFilterTitle)}</h2>
      ${data.courses
        .map(
          (c) => `
        <div class="setting-row">
          <div class="course-pill">
            <span class="dot" style="background:${esc(c.color)}"></span>
            <span>${esc(c.name)}</span>
          </div>
          <button class="switch" type="button" role="switch" aria-checked="${c.enabled !== false}" data-action="toggle-course" data-id="${esc(c.id)}"></button>
        </div>`
        )
        .join('')}
      ${data.calendars
        .map(
          (cal) => `
        <div class="setting-row">
          <div class="course-pill">
            <span class="dot" style="background:${esc(cal.backgroundColor || '#6C74DC')}"></span>
            <span>${esc(cal.summary)} (Cal)</span>
          </div>
          <button class="switch" type="button" role="switch" aria-checked="${cal.enabled !== false}" data-action="toggle-calendar" data-id="${esc(cal.id)}"></button>
        </div>`
        )
        .join('')}
    </section>

    <section class="settings-card">
      <h2 class="settings-card-title" style="margin-bottom:8px">${esc(L.appPerfTitle)}</h2>
      <div class="setting-row">
        <div>
          <div class="setting-label">${esc(L.langLabel)}</div>
          <div class="setting-sub">${esc(L.langSub)}</div>
        </div>
        <div class="segmented">
          <button class="seg-btn ${s.lang === 'en' ? 'is-active' : ''}" type="button" data-action="set-lang" data-lang="en">EN</button>
          <button class="seg-btn ${s.lang === 'id' ? 'is-active' : ''}" type="button" data-action="set-lang" data-lang="id">ID</button>
        </div>
      </div>

      ${
        canInstallPwa
          ? `<div class="setting-row">
              <div>
                <div class="setting-label">${esc(L.installPwaTitle)}</div>
                <div class="setting-sub">${esc(L.installPwaSub)}</div>
              </div>
              <button class="btn-solid" type="button" data-action="install-pwa">${esc(L.installBtn)}</button>
            </div>`
          : ''
      }
    </section>

    <section class="settings-card">
      <h2 class="settings-card-title" style="margin-bottom:10px">${esc(L.backupTitle)}</h2>
      <div class="btn-row">
        <button class="btn-outline" type="button" data-action="export-json">${esc(L.exportJson)}</button>
        <label class="btn-outline" style="cursor:pointer">
          ${esc(L.importJson)}
          <input type="file" accept="application/json" id="import-json-input" hidden />
        </label>
        <button class="btn-outline" type="button" data-action="clear-done">${esc(L.clearDone)}</button>
        <button class="btn-outline" type="button" data-action="restore-demo">${esc(L.loadDemo)}</button>
      </div>
      <p class="setting-sub" style="margin-top:12px">
        ${esc(L.perfFoot(store.getStorageFootprintKB(), data.tasks.length + data.calendarEvents.length))}
      </p>
    </section>
  `;
}

// ── Bottom Sheets ──────────────────────────────────────────────────────────
export function renderTaskFormSheet(task, data) {
  const L = t(data.settings.lang);
  const isEdit = Boolean(task?.id);
  const today = toDateKey();
  const dateVal = task?.date || store.ui.selectedDate || today;
  const durVal = task?.durationMin || 30;
  const tagOptions = [
    'Personal',
    'Study',
    'Work',
    ...data.courses.map((c) => c.name),
  ].filter((v, idx, arr) => arr.indexOf(v) === idx);

  const selectedTag = task?.category || 'Personal';
  const pushCalDefault = isEdit ? Boolean(task?.calendarEventId) : data.settings.pushTasksToCalendar;

  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2 id="sheet-title" class="sheet-title">${esc(isEdit ? L.editTaskSheetTitle : L.addTaskSheetTitle)}</h2>
      <button class="pill-action-sm" type="button" data-action="close-sheet">${esc(L.cancelBtn)}</button>
    </div>

    <form id="task-form" data-edit-id="${esc(task?.id || '')}">
      <div class="field-group">
        <label class="field-label" for="tf-title">${esc(L.titleLabel)}</label>
        <input id="tf-title" class="input" name="title" type="text" required value="${esc(task?.title || '')}" placeholder="${esc(L.titlePlaceholder)}" />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="field-group">
          <label class="field-label" for="tf-date">${esc(L.dateLabel)}</label>
          <input id="tf-date" class="input" name="date" type="date" value="${esc(dateVal)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="tf-time">${esc(L.startTimeLabel)}</label>
          <input id="tf-time" class="input" name="startTime" type="time" value="${esc(task?.startTime || '')}" />
        </div>
      </div>

      <div class="field-group">
        <span class="field-label">${esc(L.durationLabel)}</span>
        <div class="duration-chips">
          ${[15, 30, 45, 60, 90, 120]
            .map(
              (m) => `
            <button class="filter-chip ${durVal === m ? 'is-active' : ''}" type="button" data-action="pick-duration" data-min="${m}">
              ${esc(formatDuration(m, data.settings.lang))}
            </button>`
            )
            .join('')}
        </div>
        <input type="hidden" name="durationMin" id="tf-duration" value="${durVal}" />
      </div>

      <div class="field-group">
        <label class="field-label" for="tf-category">${esc(L.categoryLabel)}</label>
        <select id="tf-category" class="input" name="category">
          ${tagOptions.map((tag) => `<option value="${esc(tag)}" ${tag === selectedTag ? 'selected' : ''}>${esc(tag)}</option>`).join('')}
        </select>
      </div>

      <div class="field-group">
        <label class="field-label" for="tf-notes">${esc(L.notesLabel)}</label>
        <textarea id="tf-notes" class="input" name="notes" style="height:74px;padding:10px 13px;resize:none">${esc(task?.notes || '')}</textarea>
      </div>

      ${
        !task?.calendarEventId
          ? `<div class="setting-row" style="border-top:none;padding:4px 0 14px">
              <span class="setting-label" style="font-size:13.5px">${esc(L.pushCalToggle)}</span>
              <input type="checkbox" id="tf-push-cal" name="pushCal" ${pushCalDefault ? 'checked' : ''} style="width:20px;height:20px;accent-color:#18181B" />
            </div>`
          : ''
      }

      <div class="btn-row" style="justify-content:space-between">
        ${isEdit ? `<button class="btn-outline" style="color:var(--coral)" type="button" data-action="delete-task" data-id="${esc(task.id)}">${esc(L.deleteBtn)}</button>` : '<span></span>'}
        <button class="btn-solid" type="submit">${esc(L.saveBtn)}</button>
      </div>
    </form>
  `;
}

export function renderTaskDetailSheet(task, data) {
  const L = t(data.settings.lang);
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <span class="course-pill">
        <span class="dot" style="background:${esc(task.color || '#4E86F7')}"></span>
        <span>${esc(task.category || 'Personal')}</span>
      </span>
      <button class="pill-action-sm" type="button" data-action="close-sheet">${esc(L.cancelBtn)}</button>
    </div>

    <h2 id="sheet-title" class="sheet-title" style="margin-bottom:6px">${esc(task.title)}</h2>
    <p class="meta-subtitle tabular" style="margin-bottom:10px">
      ${task.date ? esc(formatShortDate(task.date, data.settings.lang)) : esc(L.noDue)}
      ${task.startTime ? ` · ${esc(task.startTime)}` : ''}
      · ${esc(formatDuration(task.durationMin, data.settings.lang))}
    </p>
    ${task.notes ? `<p style="font-size:13.5px;color:var(--ink-secondary);margin:0 0 16px;white-space:pre-wrap">${esc(task.notes)}</p>` : ''}

    <div class="btn-row">
      <button class="btn-solid" type="button" data-action="start-focus" data-id="${esc(task.id)}">${esc(L.startFocus)}</button>
      <button class="btn-outline" type="button" data-action="toggle-done" data-id="${esc(task.id)}">${task.done ? 'Undo' : esc(L.doneBtn)}</button>
      <button class="btn-outline" type="button" data-action="edit-task" data-id="${esc(task.id)}">Edit</button>
      ${
        !task.calendarEventId
          ? `<button class="btn-outline" type="button" data-action="push-calendar" data-id="${esc(task.id)}">${esc(L.addToCal)}</button>`
          : ''
      }
      ${
        task.classroom?.alternateLink
          ? `<a class="btn-outline" href="${esc(task.classroom.alternateLink)}" target="_blank" rel="noopener noreferrer">${esc(L.openClassroom)} ↗</a>`
          : ''
      }
    </div>
  `;
}

export function renderSetupGuideSheet(lang) {
  const isId = lang === 'id';
  const origin = window.location.origin;
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <h2 id="sheet-title" class="sheet-title">${isId ? 'Panduan Google Cloud OAuth' : 'Google Cloud OAuth Setup'}</h2>
      <button class="pill-action-sm" type="button" data-action="close-sheet">OK</button>
    </div>
    <ol style="padding-left:18px;margin:0;font-size:13.5px;color:var(--ink-secondary);display:flex;flex-direction:column;gap:9px">
      <li>${isId ? 'Buka' : 'Open'} <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud Console</a> ${isId ? 'dan buat project baru.' : 'and create a new project.'}</li>
      <li>${isId ? 'Aktifkan' : 'Enable'} <strong>Google Classroom API</strong> ${isId ? 'dan' : 'and'} <strong>Google Calendar API</strong> ${isId ? 'di menu APIs & Services → Library.' : 'in APIs & Services → Library.'}</li>
      <li>${isId ? 'Atur <strong>OAuth Consent Screen</strong> (External) lalu tambahkan email Google Anda ke <strong>Test Users</strong>.' : 'Configure <strong>OAuth Consent Screen</strong> (External) and add your Gmail address to <strong>Test Users</strong>.'}</li>
      <li>${isId ? 'Buat <strong>OAuth 2.0 Client ID</strong> bertipe <strong>Web application</strong>, lalu tambahkan URL aplikasi ini ke <em>Authorized JavaScript origins</em>:' : 'Create a <strong>Web application OAuth 2.0 Client ID</strong> and add this origin to <em>Authorized JavaScript origins</em>:'}
        <div style="margin-top:5px;padding:7px 10px;background:#F4F3F0;border-radius:10px;font-family:monospace;font-size:12px;color:#151517;word-break:break-all">${esc(origin)}</div>
      </li>
      <li>${isId ? 'Salin Client ID (.apps.googleusercontent.com), tempel di tab Sinkronisasi, lalu tekan Hubungkan Google.' : 'Copy the Client ID (.apps.googleusercontent.com), paste it in Sync & App, and tap Connect Google.'}</li>
    </ol>
  `;
}

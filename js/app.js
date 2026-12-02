import { t } from './i18n.js';
import { renderClassesView, renderNotificationsView, addClass, deleteClass, saveReminderSettings, markAlertsRead, checkReminders } from './academic.js';
import { store, toDateKey, addDaysKey, parseDateKey } from './store.js';
import {
  requestGoogleToken,
  syncAllGoogleData,
  disconnectGoogle,
  createCalendarTimeblock,
} from './google-api.js';
import {
  esc,
  renderTodayView,
  renderScheduleView,
  renderClassroomView,
  renderSettingsView,
  renderTaskFormSheet,
  renderTaskDetailSheet,
  renderSetupGuideSheet,
} from './ui-components.js';

const mainEl = document.getElementById('main-view');
const statusBannerEl = document.getElementById('status-banner');
const focusMiniBarEl = document.getElementById('focus-mini-bar');
const sheetBackdropEl = document.getElementById('sheet-backdrop');
const sheetPanelEl = document.getElementById('sheet-panel');
const toastEl = document.getElementById('toast');
const dockBtns = Array.from(document.querySelectorAll('.dock-btn'));
const fabAddBtn = document.getElementById('fab-add');

let toastTimer = null;
let focusTickTimer = null;
let deferredInstallPrompt = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function updateNetworkBanner() {
  const L = t(store.data.settings.lang);
  if (!navigator.onLine) {
    statusBannerEl.textContent = L.toastOffline;
    statusBannerEl.hidden = false;
  } else {
    statusBannerEl.hidden = true;
  }
}

function renderDockState() {
  for (const btn of dockBtns) {
    const active = btn.dataset.tab === store.ui.activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
}

let lastRenderedTab = null;

function renderActiveView() {
  const data = store.data;
  const ui = store.ui;
  const sameTab = lastRenderedTab === ui.activeTab;
  const prevScroll = sameTab ? window.scrollY : 0;
  lastRenderedTab = ui.activeTab;
  renderDockState();

  if (ui.activeTab === 'today') {
    mainEl.innerHTML = renderTodayView(data, ui);
  } else if (ui.activeTab === 'schedule') {
    mainEl.innerHTML = renderScheduleView(data, ui);
  } else if (ui.activeTab === 'classroom') {
    mainEl.innerHTML = renderClassroomView(data, ui);
  } else if (ui.activeTab === 'classes') {
    mainEl.innerHTML = renderClassesView();
  } else if (ui.activeTab === 'notifications') {
    mainEl.innerHTML = renderNotificationsView();
  } else if (ui.activeTab === 'settings') {
    mainEl.innerHTML = renderSettingsView(data, ui, Boolean(deferredInstallPrompt));
  }

  if (sameTab && prevScroll > 0) {
    window.scrollTo(0, prevScroll);
  }
}

// ── Lightweight Focus Timer Bar (updates ONLY the timer text node) ─────────
function formatClock(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function syncFocusTimerEngine() {
  const f = store.ui.focus;
  if (!f.active) {
    focusMiniBarEl.hidden = true;
    clearInterval(focusTickTimer);
    focusTickTimer = null;
    return;
  }

  const L = t(store.data.settings.lang);
  focusMiniBarEl.hidden = false;

  if (!f.paused && f.endAtMs) {
    f.remainingSec = Math.max(0, Math.ceil((f.endAtMs - Date.now()) / 1000));
  }

  focusMiniBarEl.innerHTML = `
    <div style="min-width:0;flex:1">
      <div style="font-size:11px;color:#A1A1AA;font-weight:600">${esc(L.focusActive)}</div>
      <div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(f.title)}</div>
    </div>
    <span id="focus-clock" class="tabular" style="font-size:16px;font-weight:700;margin-right:4px">${formatClock(f.remainingSec)}</span>
    <div style="display:flex;gap:6px;flex-shrink:0">
      <button class="skip-btn" style="color:#FFF;border-color:rgba(255,255,255,0.22);background:rgba(255,255,255,0.1)" type="button" data-action="focus-pause">${esc(f.paused ? L.resume : L.pause)}</button>
      <button class="skip-btn" style="color:#FFF;border-color:rgba(255,255,255,0.22);background:rgba(255,255,255,0.1)" type="button" data-action="focus-plus5">${esc(L.plus5m)}</button>
      <button class="skip-btn" style="color:#18181B;background:#FFF;border-color:#FFF" type="button" data-action="focus-done">${esc(L.doneBtn)}</button>
      <button class="skip-btn" style="color:#A1A1AA;border-color:transparent;background:transparent;padding:5px 7px" type="button" data-action="focus-stop" aria-label="Stop">✕</button>
    </div>
  `;

  clearInterval(focusTickTimer);
  if (!f.paused && !document.hidden) {
    focusTickTimer = setInterval(() => {
      const clockEl = document.getElementById('focus-clock');
      if (!store.ui.focus.active || store.ui.focus.paused || !clockEl) {
        clearInterval(focusTickTimer);
        return;
      }
      const rem = Math.max(0, Math.ceil((store.ui.focus.endAtMs - Date.now()) / 1000));
      store.ui.focus.remainingSec = rem;
      clockEl.textContent = formatClock(rem);
      if (rem === 0) {
        clearInterval(focusTickTimer);
        showToast('Focus session complete!');
      }
    }, 1000);
  }
}

// ── Bottom Sheet Helpers ───────────────────────────────────────────────────
function openSheet(html) {
  sheetPanelEl.innerHTML = html;
  sheetBackdropEl.hidden = false;
  const firstInput = sheetPanelEl.querySelector('input[type="text"]');
  if (firstInput) setTimeout(() => firstInput.focus(), 60);
}

function closeSheet() {
  sheetBackdropEl.hidden = true;
  sheetPanelEl.innerHTML = '';
}

// ── Google Sync Actions ────────────────────────────────────────────────────
async function handleConnectOrSync(interactive = true) {
  const L = t(store.data.settings.lang);
  const cid = store.data.settings.googleClientId;
  if (!cid) {
    showToast(L.toastNeedClient);
    store.ui.activeTab = 'settings';
    renderActiveView();
    return;
  }
  try {
    if (interactive) {
      await requestGoogleToken(cid, 'consent');
    }
    const res = await syncAllGoogleData();
    showToast(L.toastSynced(res.classroomCount, res.eventsCount));
  } catch (err) {
    console.error(err);
    showToast(err.message === 'NO_CLIENT_ID' ? L.toastNeedClient : `Sync: ${err.message}`);
  }
}

async function handlePushCalendar(task) {
  const L = t(store.data.settings.lang);
  const prepared = {
    ...task,
    date: task.date || toDateKey(),
    startTime: task.startTime || '09:00',
  };

  if (store.data.settings.demoMode || !store.data.settings.googleClientId) {
    // Demo mode creates a realistic local Calendar event immediately
    const evId = `demo_cal_${Date.now().toString(36)}`;
    const [hh, mm] = prepared.startTime.split(':').map(Number);
    const startMin = hh * 60 + mm;
    const endMin = startMin + (prepared.durationMin || 30);
    store.data.calendarEvents.push({
      id: evId,
      calendarId: 'primary',
      calendarName: 'Primary Calendar',
      title: prepared.title,
      date: prepared.date,
      startTime: prepared.startTime,
      endTime: `${String(Math.floor(endMin / 60) % 24).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`,
      durationMin: prepared.durationMin || 30,
      allDay: false,
      color: '#6C74DC',
      htmlLink: 'https://calendar.google.com',
      source: 'calendar',
    });
    store.upsertTask({
      id: task.id,
      date: prepared.date,
      startTime: prepared.startTime,
      calendarEventId: evId,
    });
    showToast(L.toastCalAdded);
    return;
  }

  try {
    store.upsertTask({ id: task.id, date: prepared.date, startTime: prepared.startTime });
    await createCalendarTimeblock(prepared);
    showToast(L.toastCalAdded);
  } catch (err) {
    showToast(`Calendar error: ${err.message}`);
  }
}

// ── Single Delegated Action Dispatcher (Zero per-row listener bloat!) ──────
async function dispatchAction(actionEl) {
  const action = actionEl.dataset.action;
  const L = t(store.data.settings.lang);

  switch (action) {
    case 'go-tab':
      store.ui.activeTab = actionEl.dataset.tab;
      renderActiveView();
      mainEl.scrollTop = 0;
      window.scrollTo({ top: 0 });
      break;

    case 'open-notifications':
      store.ui.activeTab = 'notifications';
      renderActiveView();
      break;

    case 'delete-class':
      deleteClass(actionEl.dataset.id);
      renderActiveView();
      showToast('Jadwal kuliah dihapus');
      break;

    case 'save-reminder-settings': {
      const classMinutes = document.getElementById('class-reminder')?.value || 15;
      const taskMinutes = document.getElementById('task-reminder')?.value || 60;
      saveReminderSettings(classMinutes, taskMinutes);
      showToast('Pengaturan pengingat disimpan');
      break;
    }

    case 'enable-notifications':
      if ('Notification' in window) {
        const permission = await Notification.requestPermission();
        showToast(permission === 'granted' ? 'Notifikasi berhasil diaktifkan' : 'Izin notifikasi belum diberikan');
        renderActiveView();
      } else showToast('Browser tidak mendukung notifikasi');
      break;

    case 'mark-alerts-read':
      markAlertsRead();
      renderActiveView();
      break;

    case 'open-add':
      openSheet(renderTaskFormSheet(null, store.data));
      break;

    case 'close-sheet':
      closeSheet();
      break;

    case 'open-task': {
      const task = store.data.tasks.find((item) => item.id === actionEl.dataset.id);
      if (task) openSheet(renderTaskDetailSheet(task, store.data));
      break;
    }

    case 'edit-task': {
      const task = store.data.tasks.find((item) => item.id === actionEl.dataset.id);
      if (task) openSheet(renderTaskFormSheet(task, store.data));
      break;
    }

    case 'toggle-done': {
      const updated = store.toggleTaskDone(actionEl.dataset.id);
      if (updated?.done) showToast(L.toastDone);
      if (!sheetBackdropEl.hidden) closeSheet();
      break;
    }

    case 'skip-hero':
      store.ui.skippedHeroIds.add(actionEl.dataset.id);
      showToast(L.toastSkipped);
      renderActiveView();
      break;

    case 'move-overdue': {
      const moved = store.moveOverdueToToday();
      if (moved > 0) showToast(L.toastMovedToday(moved));
      break;
    }

    case 'start-focus': {
      const task = store.data.tasks.find((item) => item.id === actionEl.dataset.id);
      if (task) {
        store.startFocus(task.id, task.title, task.durationMin || 25);
        closeSheet();
      }
      break;
    }

    case 'focus-pause':
      store.togglePauseFocus();
      break;

    case 'focus-plus5':
      store.extendFocus(5);
      break;

    case 'focus-done': {
      const f = store.ui.focus;
      if (f.taskId) {
        const task = store.data.tasks.find((item) => item.id === f.taskId);
        if (task && !task.done) store.toggleTaskDone(task.id);
      }
      store.stopFocus();
      showToast(L.toastDone);
      break;
    }

    case 'focus-stop':
      store.stopFocus();
      break;

    case 'set-schedule-mode':
      store.ui.scheduleMode = actionEl.dataset.mode;
      renderActiveView();
      break;

    case 'select-date':
      store.ui.selectedDate = actionEl.dataset.date;
      renderActiveView();
      break;

    case 'shift-week': {
      const delta = Number(actionEl.dataset.delta) || 0;
      store.ui.selectedDate = addDaysKey(store.ui.selectedDate, delta);
      renderActiveView();
      break;
    }

    case 'shift-month': {
      const delta = Number(actionEl.dataset.delta) || 0;
      const dt = parseDateKey(store.ui.selectedDate);
      dt.setMonth(dt.getMonth() + delta);
      store.ui.selectedDate = toDateKey(dt);
      renderActiveView();
      break;
    }

    case 'set-gc-filter':
      store.ui.classroomFilter = actionEl.dataset.filter;
      renderActiveView();
      break;

    case 'set-course-filter':
      store.ui.courseFilter = actionEl.dataset.course;
      renderActiveView();
      break;

    case 'plan-today':
      store.planTaskForToday(actionEl.dataset.id);
      showToast(L.toastSaved);
      break;

    case 'push-calendar': {
      const task = store.data.tasks.find((item) => item.id === actionEl.dataset.id);
      if (task) await handlePushCalendar(task);
      break;
    }

    case 'open-url':
      if (actionEl.dataset.url) {
        window.open(actionEl.dataset.url, '_blank', 'noopener,noreferrer');
      }
      break;

    case 'pick-duration': {
      const hiddenInput = document.getElementById('tf-duration');
      if (hiddenInput) hiddenInput.value = actionEl.dataset.min;
      const siblings = actionEl.parentElement.querySelectorAll('.filter-chip');
      siblings.forEach((b) => b.classList.toggle('is-active', b === actionEl));
      break;
    }

    case 'delete-task':
      store.deleteTask(actionEl.dataset.id);
      closeSheet();
      showToast(L.toastDeleted);
      break;

    case 'save-client-id': {
      const input = document.getElementById('client-id-input');
      if (input) {
        store.data.settings.googleClientId = input.value.trim();
        store.saveImmediate();
        showToast(L.toastSaved);
        renderActiveView();
      }
      break;
    }

    case 'connect-google': {
      const input = document.getElementById('client-id-input');
      if (input && input.value.trim()) {
        store.data.settings.googleClientId = input.value.trim();
        store.saveImmediate();
      }
      await handleConnectOrSync(true);
      break;
    }

    case 'quick-sync':
      await handleConnectOrSync(!store.ui.tokenReady);
      break;

    case 'disconnect-google':
      disconnectGoogle();
      showToast('Disconnected');
      break;

    case 'open-setup-guide':
      openSheet(renderSetupGuideSheet(store.data.settings.lang));
      break;

    case 'toggle-setting': {
      const key = actionEl.dataset.key;
      store.data.settings[key] = !store.data.settings[key];
      store.save();
      store.notify();
      break;
    }

    case 'toggle-course': {
      const c = store.data.courses.find((item) => item.id === actionEl.dataset.id);
      if (c) {
        c.enabled = c.enabled === false;
        store.save();
        store.notify();
      }
      break;
    }

    case 'toggle-calendar': {
      const cal = store.data.calendars.find((item) => item.id === actionEl.dataset.id);
      if (cal) {
        cal.enabled = cal.enabled === false;
        store.save();
        store.notify();
      }
      break;
    }

    case 'set-lang':
      store.data.settings.lang = actionEl.dataset.lang;
      store.saveImmediate();
      store.notify();
      break;

    case 'install-pwa':
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        renderActiveView();
      }
      break;

    case 'export-json': {
      const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dayflow-backup-${toDateKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      break;
    }

    case 'clear-done':
      store.clearCompleted();
      showToast(L.toastDeleted);
      break;

    case 'restore-demo':
      store.restoreDemoData();
      showToast(L.toastSaved);
      break;
  }
}

// Global Click Delegation
document.addEventListener('click', (e) => {
  const dockBtn = e.target.closest('.dock-btn');
  if (dockBtn) {
    store.ui.activeTab = dockBtn.dataset.tab;
    if (window.location.hash !== `#${store.ui.activeTab}`) {
      history.replaceState(null, '', `#${store.ui.activeTab}`);
    }
    renderActiveView();
    window.scrollTo({ top: 0 });
    return;
  }

  if (e.target === sheetBackdropEl) {
    closeSheet();
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    dispatchAction(actionEl);
  }
});

fabAddBtn.addEventListener('click', () => {
  openSheet(renderTaskFormSheet(null, store.data));
});

// Delegated Form & File Input Handlers
document.addEventListener('submit', async (e) => {
  const classForm = e.target.closest('#class-form');
  if (classForm) {
    e.preventDefault();
    const fd = new FormData(classForm);
    try {
      addClass({ name: String(fd.get('name') || '').trim(), day: Number(fd.get('day')), room: String(fd.get('room') || '').trim(), start: String(fd.get('start') || ''), end: String(fd.get('end') || ''), lecturer: String(fd.get('lecturer') || '').trim() });
      showToast('Jadwal kuliah berhasil disimpan');
      renderActiveView();
    } catch (err) { showToast(err.message); }
    return;
  }
  const form = e.target.closest('#task-form');
  if (!form) return;
  e.preventDefault();

  const fd = new FormData(form);
  const title = String(fd.get('title') || '').trim();
  if (!title) return;

  const category = String(fd.get('category') || 'Personal');
  const matchedCourse = store.data.courses.find((c) => c.name === category);
  const editId = form.dataset.editId || '';

  const saved = store.upsertTask({
    id: editId || undefined,
    title,
    date: String(fd.get('date') || toDateKey()),
    startTime: String(fd.get('startTime') || ''),
    durationMin: Number(fd.get('durationMin')) || 30,
    category,
    color: matchedCourse ? matchedCourse.color : '#4E86F7',
    notes: String(fd.get('notes') || ''),
  });

  const pushCal = Boolean(fd.get('pushCal'));
  closeSheet();
  showToast(t(store.data.settings.lang).toastSaved);

  if (pushCal) {
    await handlePushCalendar(saved);
  }
});

document.addEventListener('change', (e) => {
  const fileInput = e.target.closest('#import-json-input');
  if (!fileInput || !fileInput.files?.[0]) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (Array.isArray(parsed.tasks)) {
        store.data = {
          ...store.data,
          ...parsed,
          settings: { ...store.data.settings, ...(parsed.settings || {}) },
        };
        store.saveImmediate();
        store.notify();
        showToast(t(store.data.settings.lang).toastSaved);
      }
    } catch {
      showToast('Invalid JSON file');
    }
  };
  reader.readAsText(fileInput.files[0]);
});

// Pause DOM tick loop when mobile browser goes to background (zero battery drain)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && store.ui.focus.active) {
    syncFocusTimerEngine();
  } else if (document.hidden && focusTickTimer) {
    clearInterval(focusTickTimer);
    focusTickTimer = null;
  }
});

window.addEventListener('online', updateNetworkBanner);
window.addEventListener('offline', updateNetworkBanner);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (store.ui.activeTab === 'settings') renderActiveView();
});

const VALID_TABS = new Set(['today', 'classroom', 'schedule', 'classes', 'notifications', 'settings']);
const initialHash = window.location.hash.replace('#', '').toLowerCase();
if (VALID_TABS.has(initialHash)) {
  store.ui.activeTab = initialHash;
}

window.addEventListener('hashchange', () => {
  const nextTab = window.location.hash.replace('#', '').toLowerCase();
  if (VALID_TABS.has(nextTab) && store.ui.activeTab !== nextTab) {
    store.ui.activeTab = nextTab;
    renderActiveView();
  }
});

// Subscribe & Initial Boot
store.subscribe(() => {
  renderActiveView();
  syncFocusTimerEngine();
});

updateNetworkBanner();
renderActiveView();
checkReminders();
setInterval(checkReminders, 15000);
window.addEventListener('nudge-alert', () => { if (store.ui.activeTab === 'notifications') renderActiveView(); else showToast('Ada pengingat baru'); });
syncFocusTimerEngine();

// Register lightweight Service Worker for mobile offline app-shell caching
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

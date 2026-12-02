import { store, toDateKey } from './store.js';

const KEY = 'nudge_academic_v1';
const ALERT_KEY = 'nudge_alerts_v1';
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const COLORS = ['#6C74DC', '#4E86F7', '#2E8B57', '#D97706', '#D977A6'];

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
  catch { return fallback; }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const getAcademicData = () => read(KEY, { classes: [], reminderMinutes: 15, taskReminderMinutes: 60 });
export const getAlerts = () => read(ALERT_KEY, []);
const saveAcademic = (data) => write(KEY, data);

export function renderClassesView() {
  const data = getAcademicData();
  const today = new Date().getDay();
  const dayClasses = data.classes.filter((item) => Number(item.day) === today).sort((a,b) => a.start.localeCompare(b.start));
  const next = dayClasses.find((item) => item.end > new Date().toTimeString().slice(0,5));
  return `
    <header class="page-header"><div class="header-brand"><span class="app-badge app-badge--schedule">✦</span><h1 class="page-title">Jadwal Kuliah</h1></div>
    <button class="pill-action-sm" data-action="open-notifications" type="button">♧ Notifikasi ${getAlerts().filter(a=>!a.read).length ? `· ${getAlerts().filter(a=>!a.read).length}` : ''}</button></header>
    <p class="meta-subtitle">Atur jadwal mingguan dan dapatkan pengingat sebelum kelas dimulai.</p>
    ${next ? `<section class="hero-card"><div class="hero-kicker"><span class="kicker-badge kicker-badge--next">KULIAH BERIKUTNYA</span><span class="hero-time">${esc(next.start)} – ${esc(next.end)}</span></div><h2 class="hero-title">${esc(next.name)}</h2><p class="hero-sub">${esc(next.room || 'Ruang belum diatur')} · ${esc(next.lecturer || 'Dosen belum diatur')}</p></section>` : ''}
    <section class="settings-card">
      <div class="section-header"><h2 class="settings-card-title">Tambah jadwal</h2><span class="setting-sub">Berulang setiap minggu</span></div>
      <form id="class-form">
        <div class="field-group"><label class="field-label" for="class-name">Nama mata kuliah</label><input class="input" id="class-name" name="name" required maxlength="80" placeholder="Contoh: Basis Data"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="field-group"><label class="field-label" for="class-day">Hari</label><select class="input" id="class-day" name="day">${DAYS.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select></div>
          <div class="field-group"><label class="field-label" for="class-room">Ruang</label><input class="input" id="class-room" name="room" maxlength="40" placeholder="R. 204"></div>
          <div class="field-group"><label class="field-label" for="class-start">Mulai</label><input class="input" id="class-start" name="start" type="time" required></div>
          <div class="field-group"><label class="field-label" for="class-end">Selesai</label><input class="input" id="class-end" name="end" type="time" required></div>
        </div>
        <div class="field-group"><label class="field-label" for="class-lecturer">Dosen (opsional)</label><input class="input" id="class-lecturer" name="lecturer" maxlength="80" placeholder="Nama dosen"></div>
        <div class="btn-row"><button class="btn-solid" type="submit">Simpan jadwal</button></div>
      </form>
    </section>
    <section class="settings-card">
      <h2 class="settings-card-title">Jadwal mingguan</h2>
      ${DAYS.slice(1).concat(DAYS[0]).map((day) => {
        const dayIndex = DAYS.indexOf(day);
        const items = data.classes.filter(c=>Number(c.day)===dayIndex).sort((a,b)=>a.start.localeCompare(b.start));
        return `<div class="class-day-group"><div class="section-title">${day}</div>${items.length ? items.map(c=>`<article class="class-schedule-row"><span class="class-color" style="background:${esc(c.color)}"></span><div class="class-schedule-main"><strong>${esc(c.name)}</strong><span>${esc(c.start)}–${esc(c.end)} · ${esc(c.room || 'Ruang belum diatur')}</span><small>${esc(c.lecturer || 'Dosen belum diatur')}</small></div><button class="icon-btn-sm" type="button" data-action="delete-class" data-id="${esc(c.id)}" aria-label="Hapus jadwal">×</button></article>`).join('') : '<p class="setting-sub class-empty">Belum ada jadwal.</p>'}</div>`;
      }).join('')}
    </section>
  `;
}

export function renderNotificationsView() {
  const alerts = getAlerts();
  return `
    <header class="page-header"><div class="header-brand"><h1 class="page-title">Notifikasi</h1></div><button class="pill-action-sm" data-action="mark-alerts-read" type="button">Tandai dibaca</button></header>
    <p class="meta-subtitle">Pengingat jadwal kuliah dan tenggat tugas.</p>
    <section class="settings-card">
      <h2 class="settings-card-title">Pengaturan pengingat</h2>
      <div class="field-group"><label class="field-label" for="class-reminder">Ingatkan sebelum kuliah</label><select class="input" id="class-reminder"><option value="5" ${getAcademicData().reminderMinutes===5?'selected':''}>5 menit</option><option value="10" ${getAcademicData().reminderMinutes===10?'selected':''}>10 menit</option><option value="15" ${getAcademicData().reminderMinutes===15?'selected':''}>15 menit</option><option value="30" ${getAcademicData().reminderMinutes===30?'selected':''}>30 menit</option><option value="60" ${getAcademicData().reminderMinutes===60?'selected':''}>1 jam</option></select></div>
      <div class="field-group"><label class="field-label" for="task-reminder">Ingatkan sebelum tenggat tugas</label><select class="input" id="task-reminder"><option value="15" ${getAcademicData().taskReminderMinutes===15?'selected':''}>15 menit</option><option value="30" ${getAcademicData().taskReminderMinutes===30?'selected':''}>30 menit</option><option value="60" ${getAcademicData().taskReminderMinutes===60?'selected':''}>1 jam</option><option value="1440" ${getAcademicData().taskReminderMinutes===1440?'selected':''}>1 hari</option></select></div>
      <button class="btn-solid" type="button" data-action="save-reminder-settings">Simpan pengaturan</button>
      <button class="btn-outline" type="button" data-action="enable-notifications">Aktifkan notifikasi browser</button>
      <p class="setting-sub" style="margin-top:8px">${('Notification' in window) ? (Notification.permission === 'granted' ? 'Notifikasi browser sudah diizinkan.' : Notification.permission === 'denied' ? 'Izin diblokir browser. Ubah melalui pengaturan situs.' : 'Izin browser diperlukan agar pengingat dapat muncul.') : 'Browser ini belum mendukung notifikasi.'}</p>
    </section>
    <section class="settings-card"><h2 class="settings-card-title">Aktivitas terbaru</h2>
      ${alerts.length ? alerts.slice().reverse().map(a=>`<article class="alert-row ${a.read?'is-read':''}"><span class="alert-symbol">${a.type==='class'?'◷':'✓'}</span><div><strong>${esc(a.title)}</strong><p>${esc(a.message)}</p><small>${new Date(a.createdAt).toLocaleString('id-ID')}</small></div></article>`).join('') : '<div class="empty-state">Belum ada notifikasi. Pengingat akan muncul di sini.</div>'}
    </section>
  `;
}

function pushAlert(type, title, message, key) {
  const alerts = getAlerts();
  if (alerts.some(a => a.key === key)) return;
  const alert = { id: `alert_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, key, type, title, message, createdAt: new Date().toISOString(), read: false };
  alerts.push(alert);
  write(ALERT_KEY, alerts.slice(-80));
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message, tag: key, icon: './assets/icon-192.png' }); } catch {}
  }
  window.dispatchEvent(new CustomEvent('nudge-alert'));
}

let lastScanMinute = '';
export function checkReminders() {
  const now = new Date();
  const minuteKey = now.toISOString().slice(0,16);
  if (minuteKey === lastScanMinute) return;
  lastScanMinute = minuteKey;
  const academic = getAcademicData();
  const weekday = now.getDay();
  const clock = now.toTimeString().slice(0,5);
  for (const c of academic.classes) {
    if (Number(c.day) !== weekday) continue;
    const [h,m] = c.start.split(':').map(Number);
    const start = new Date(now); start.setHours(h,m,0,0);
    const diff = Math.round((start-now)/60000);
    if (diff <= Number(academic.reminderMinutes) && diff > Number(academic.reminderMinutes) - 1) pushAlert('class', 'Kuliah sebentar lagi', `${c.name} dimulai pukul ${c.start} · ${c.room || 'Ruang belum diatur'}`, `class:${toDateKey()}/${c.id}/${c.start}`);
  }
  for (const task of store.data.tasks) {
    if (task.done) continue;
    const dueDate = task.classroom?.dueDateKey || task.date;
    const dueTime = task.classroom?.dueTime || task.startTime;
    if (!dueDate || !dueTime) continue;
    const [y,mo,d] = dueDate.split('-').map(Number);
    const [h,m] = dueTime.split(':').map(Number);
    const due = new Date(y,mo-1,d,h,m,0,0);
    const diff = Math.round((due-now)/60000);
    if (diff <= Number(academic.taskReminderMinutes) && diff > Number(academic.taskReminderMinutes) - 1) pushAlert('task', 'Tenggat tugas mendekat', `${task.title} · tenggat pukul ${dueTime}`, `task:${task.id}:${dueDate}:${dueTime}`);
  }
}

export function addClass(payload) {
  if (payload.end <= payload.start) throw new Error('Waktu selesai harus setelah waktu mulai.');
  const data = getAcademicData();
  const conflict = data.classes.find(c => Number(c.day)===Number(payload.day) && payload.start < c.end && payload.end > c.start);
  if (conflict) throw new Error(`Jadwal bertabrakan dengan ${conflict.name}.`);
  data.classes.push({ ...payload, id: `class_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, color: COLORS[data.classes.length % COLORS.length] });
  saveAcademic(data);
}
export function deleteClass(id) { const data=getAcademicData(); data.classes=data.classes.filter(c=>c.id!==id); saveAcademic(data); }
export function saveReminderSettings(classMinutes, taskMinutes) {
  const data=getAcademicData(); data.reminderMinutes=Number(classMinutes); data.taskReminderMinutes=Number(taskMinutes); saveAcademic(data);
}
export function markAlertsRead() { const alerts=getAlerts().map(a=>({...a,read:true})); write(ALERT_KEY,alerts); }

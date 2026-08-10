'use strict';

const TOTAL_DAYS = 75;
const GALLON_OZ = 128;
const CUP_OZ = 8;
const LS_KEY = 'seventyFiveHard.v1';

const TASKS = [
  { id: 'diet',      emoji: '🥗', label: 'Follow your diet',        sub: 'No cheat meals, no alcohol' },
  { id: 'workout1',  emoji: '🏋️', label: 'Workout #1 — 45 min',     sub: 'Any workout counts' },
  { id: 'workout2',  emoji: '🌳', label: 'Workout #2 — 45 min',     sub: 'Must be outdoors' },
  { id: 'water',     emoji: '💧', label: 'Drink 1 gallon of water', sub: '128 oz of plain water' },
  { id: 'read',      emoji: '📖', label: 'Read 10 pages',           sub: 'Nonfiction or self-improvement' },
  { id: 'photoDone', emoji: '📸', label: 'Progress photo',          sub: 'Snap one every single day' },
];

/* ---------------- state ---------------- */

function defaultState() {
  return { startDate: null, softMode: false, days: {} };
}

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object' || typeof s.days !== 'object' || s.days === null) return defaultState();
    return Object.assign(defaultState(), s);
  } catch {
    return defaultState();
  }
}

function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

let state = load();

/* ---------------- dates ---------------- */

function toKey(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function todayKey() { return toKey(new Date()); }

function keyForDayNum(n) {
  const [y, m, d] = state.startDate.split('-').map(Number);
  return toKey(new Date(y, m - 1, d + (n - 1)));
}

function dayNumToday() {
  const [y, m, d] = state.startDate.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - start) / 86400000) + 1;
}

function prettyDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

/* ---------------- challenge logic ---------------- */

function getDay(key) { return state.days[key] || {}; }

function isComplete(rec) {
  return !!(rec.diet && rec.workout1 && rec.workout2 && rec.read && rec.photoDone &&
    (rec.waterOz | 0) >= GALLON_OZ);
}

function firstMissedDay() {
  const upto = Math.min(dayNumToday() - 1, TOTAL_DAYS);
  for (let n = 1; n <= upto; n++) {
    if (!isComplete(getDay(keyForDayNum(n)))) return n;
  }
  return null;
}

function completedCount() {
  const upto = Math.min(dayNumToday(), TOTAL_DAYS);
  let c = 0;
  for (let n = 1; n <= upto; n++) {
    if (isComplete(getDay(keyForDayNum(n)))) c++;
  }
  return c;
}

function streak() {
  let s = 0;
  const today = Math.min(dayNumToday(), TOTAL_DAYS);
  for (let n = today; n >= 1; n--) {
    if (isComplete(getDay(keyForDayNum(n)))) s++;
    else if (n === today) continue; // today still in progress — doesn't break the streak
    else break;
  }
  return s;
}

/* ---------------- rendering ---------------- */

const app = document.getElementById('app');

function logoHtml() {
  return `
    <div class="logo">
      <h1>75 <span>HARD</span></h1>
      <p>Mental toughness tracker</p>
    </div>`;
}

function introHtml() {
  return `
    ${logoHtml()}
    <div class="card">
      <h2>The rules — every day, for 75 days</h2>
      <ul class="rules">
        ${TASKS.map(t => `
          <li><span class="emoji">${t.emoji}</span>
            <div>${t.label}<small>${t.sub}</small></div>
          </li>`).join('')}
      </ul>
      <p class="fineprint">Miss <b>any</b> task on <b>any</b> day and you go back to <b>Day 1</b>.
      No substitutions. No excuses. Progress is saved on this device — use
      Export/Import to move it between laptops.</p>
      <button class="btn block" data-action="start">Start Day 1 — Today</button>
      <div class="toolbar">
        <label class="btn ghost small" for="import-input">Import a backup</label>
      </div>
    </div>
    ${hiddenInputsHtml()}`;
}

function taskRowHtml(rec, t) {
  if (t.id === 'water') {
    const oz = rec.waterOz | 0;
    const done = oz >= GALLON_OZ;
    return `
      <li class="task ${done ? 'done' : ''}" data-task="water">
        <span class="box">${done ? '✓' : ''}</span>
        <span class="label">${t.emoji} ${t.label}<small>${t.sub}</small></span>
        <span class="side">
          <button class="water-btn" data-action="water-minus" aria-label="Remove a cup">−</button>
          <span class="water-count">${oz} / ${GALLON_OZ} oz</span>
          <button class="water-btn" data-action="water-plus" aria-label="Add a cup">+</button>
        </span>
      </li>`;
  }
  const done = !!rec[t.id];
  const photoExtra = t.id === 'photoDone'
    ? `<span class="side">
         ${rec.photo ? `<img class="thumb" src="${rec.photo}" alt="Today's progress photo">` : ''}
         <label class="photo-btn" for="photo-input" data-stop>📷 Add</label>
       </span>`
    : '';
  return `
    <li class="task ${done ? 'done' : ''}" data-action="toggle" data-task="${t.id}">
      <span class="box">${done ? '✓' : ''}</span>
      <span class="label">${t.emoji} ${t.label}<small>${t.sub}</small></span>
      ${photoExtra}
    </li>`;
}

function bannerHtml() {
  const missed = firstMissedDay();
  const finished = dayNumToday() > TOTAL_DAYS;

  if (finished && missed === null) {
    return `
      <div class="banner banner-good">
        <h3>🏆 YOU DID IT.</h3>
        75 days. Zero misses. That's mental toughness — welcome to the club.
        <div class="actions"><button class="btn small" data-action="restart">Start a new round</button></div>
      </div>`;
  }
  if (finished) {
    return `
      <div class="banner banner-soft">
        <h3>Round over</h3>
        You finished the 75 days with ${completedCount()}/${TOTAL_DAYS} complete.
        <div class="actions"><button class="btn small" data-action="restart">Start a fresh round</button></div>
      </div>`;
  }
  if (missed !== null && !state.softMode) {
    return `
      <div class="banner banner-bad">
        <h3>Day ${missed} was incomplete.</h3>
        75 Hard rules are brutal: miss anything and you start over at Day 1.
        <div class="actions">
          <button class="btn small" data-action="restart">Restart at Day 1</button>
          <button class="btn ghost small" data-action="soft-mode">Keep going anyway (soft mode)</button>
        </div>
      </div>`;
  }
  if (state.softMode) {
    return `
      <div class="banner banner-soft">
        <b>Soft mode is on</b> — missed days show in red but won't reset you to Day 1.
      </div>`;
  }
  return '';
}

function gridHtml() {
  const today = dayNumToday();
  let cells = '';
  for (let n = 1; n <= TOTAL_DAYS; n++) {
    const key = keyForDayNum(n);
    const complete = isComplete(getDay(key));
    let cls = '';
    if (complete) cls = 'complete';
    else if (n < today) cls = 'missed';
    if (n === today) cls += ' today';
    cells += `<div class="cell ${cls}" title="Day ${n} — ${prettyDate(key)}"></div>`;
  }
  return `
    <div class="card">
      <h2>The 75</h2>
      <div class="grid">${cells}</div>
      <div class="legend">
        <span><i style="background:var(--good)"></i>Complete</span>
        <span><i style="background:var(--bad)"></i>Missed</span>
        <span><i style="border:2px solid var(--accent)"></i>Today</span>
      </div>
    </div>`;
}

function photosHtml() {
  const upto = Math.min(dayNumToday(), TOTAL_DAYS);
  let figs = '';
  for (let n = 1; n <= upto; n++) {
    const rec = getDay(keyForDayNum(n));
    if (rec.photo) {
      figs += `<figure><img src="${rec.photo}" alt="Day ${n} progress photo"><figcaption>Day ${n}</figcaption></figure>`;
    }
  }
  if (!figs) return '';
  return `
    <div class="card">
      <h2>Progress photos</h2>
      <div class="strip">${figs}</div>
    </div>`;
}

function hiddenInputsHtml() {
  return `
    <input type="file" id="photo-input" accept="image/*" capture="environment" hidden>
    <input type="file" id="import-input" accept="application/json,.json" hidden>`;
}

function trackerHtml() {
  const day = Math.min(dayNumToday(), TOTAL_DAYS);
  const key = todayKey();
  const rec = getDay(key);
  const done = completedCount();
  const finished = dayNumToday() > TOTAL_DAYS;

  const todayCard = finished ? '' : `
    <div class="card">
      <h2>Today — ${prettyDate(key)}</h2>
      <ul class="tasks">${TASKS.map(t => taskRowHtml(rec, t)).join('')}</ul>
      ${isComplete(rec) ? `<div class="day-complete">🔥 DAY ${day} COMPLETE — SEE YOU TOMORROW</div>` : ''}
    </div>`;

  return `
    ${logoHtml()}
    <div class="card">
      <div class="status">
        <div class="day-pill">DAY <span>${Math.min(dayNumToday(), TOTAL_DAYS)}</span> / ${TOTAL_DAYS}</div>
        <div class="streak">🔥 ${streak()}-day streak</div>
      </div>
      <div class="bar"><i style="width:${(done / TOTAL_DAYS * 100).toFixed(1)}%"></i></div>
      <div class="bar-label"><span>${done} / ${TOTAL_DAYS} days completed</span><span>${Math.round(done / TOTAL_DAYS * 100)}%</span></div>
    </div>
    ${bannerHtml()}
    ${todayCard}
    ${gridHtml()}
    ${photosHtml()}
    <div class="toolbar">
      <button class="btn ghost small" data-action="export">Export backup</button>
      <label class="btn ghost small" for="import-input">Import backup</label>
      <button class="btn ghost small" data-action="restart">Restart challenge</button>
    </div>
    <p class="foot-note">Started ${prettyDate(state.startDate)} · Data lives in this browser —
    export a backup to carry your progress to another laptop.</p>
    ${hiddenInputsHtml()}`;
}

function render() {
  app.innerHTML = state.startDate ? trackerHtml() : introHtml();
}

/* ---------------- actions ---------------- */

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}

function patchToday(patch) {
  const key = todayKey();
  state.days[key] = Object.assign({}, getDay(key), patch);
  if (!save()) toast('Storage is full — remove some photos and try again.');
  render();
}

function handlePhotoFile(file) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const max = 320;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    let data = null;
    try { data = canvas.toDataURL('image/jpeg', 0.7); } catch { /* tainted or unsupported */ }
    const key = todayKey();
    state.days[key] = Object.assign({}, getDay(key), { photo: data, photoDone: true });
    if (!save()) {
      state.days[key].photo = null;
      save();
      toast('Photo marked done, but storage was too full to keep the image.');
    }
    render();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    toast('Could not read that image.');
  };
  img.src = url;
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '75hard-backup-' + todayKey() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const s = JSON.parse(reader.result);
      if (!s || typeof s !== 'object' || typeof s.days !== 'object' || s.days === null ||
          (s.startDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(s.startDate)))) {
        throw new Error('bad shape');
      }
      state = Object.assign(defaultState(), s);
      save();
      render();
      toast('Backup imported — welcome back.');
    } catch {
      toast("That file doesn't look like a 75 Hard backup.");
    }
  };
  reader.readAsText(file);
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-stop]')) return; // photo button opens the file picker, not the toggle
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  if (action === 'start') {
    state.startDate = todayKey();
    state.days = {};
    save();
    render();
  } else if (action === 'toggle') {
    const id = el.dataset.task;
    patchToday({ [id]: !getDay(todayKey())[id] });
  } else if (action === 'water-plus' || action === 'water-minus') {
    const oz = getDay(todayKey()).waterOz | 0;
    const delta = action === 'water-plus' ? CUP_OZ : -CUP_OZ;
    patchToday({ waterOz: Math.min(GALLON_OZ, Math.max(0, oz + delta)) });
  } else if (action === 'export') {
    exportData();
  } else if (action === 'restart') {
    if (confirm('Restart at Day 1? Today becomes your new Day 1 and the old log is cleared.')) {
      state = Object.assign(defaultState(), { softMode: state.softMode, startDate: todayKey() });
      save();
      render();
    }
  } else if (action === 'soft-mode') {
    state.softMode = true;
    save();
    render();
    toast('Soft mode on. The purists are shaking their heads.');
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'photo-input' && e.target.files[0]) {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  } else if (e.target.id === 'import-input' && e.target.files[0]) {
    importData(e.target.files[0]);
    e.target.value = '';
  }
});

// Re-render when the app regains focus so the day rolls over at midnight.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});

render();

const $ = (id) => document.getElementById(id);
const tasks = [
  ["Workout", "45 minutes"],
  ["Outdoor workout", "45 minutes"],
  ["Follow my diet", "My chosen food commitments"],
  ["Drink water", "128 oz"],
  ["Progress photo", "Daily photo"],
  ["Read The Long Trail", "10 pages"],
];
const key = "summit-finish-review-v2";
const seed = () => ({
  done: [true, true, true, true, true, false],
  shown: false,
  optional: false,
});
let state = seed();
try {
  const s = JSON.parse(sessionStorage.getItem(key));
  if (s?.done?.length === 6 && s.done.every((v) => typeof v === "boolean"))
    state = s;
} catch {}
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
  } catch {}
}
let frame;
let past = false,
  timer;
function stop() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  $("race").classList.remove("on");
  $("hero").classList.remove("playing");
  $("dismiss").hidden = true;
}
function view() {
  return $("challenge").value === "75 Hard";
}
function row(label, detail, on, attributes) {
  return (
    '<button class="row ' +
    (on ? "checked" : "") +
    '" ' +
    attributes +
    ' aria-pressed="' +
    on +
    '"><span class="tick" aria-hidden="true">' +
    (on ? "✓" : "") +
    "</span><span><b>" +
    label +
    "</b><small>" +
    detail +
    "</small></span></button>"
  );
}
function render() {
  const hard = view(),
    entries = hard ? tasks : [["Take a walk", "30 minutes · Weekly target"]],
    flags = hard ? (past ? tasks.map(() => true) : state.done) : [false];
  const n = flags.filter(Boolean).length,
    all = n === entries.length;
  $("date").textContent = past ? "Friday · January 1" : "Saturday · January 2";
  $("view").textContent = past ? "History" : "Today";
  $("browse").textContent = past ? "Back to today" : "View yesterday";
  $("hero").classList.toggle("finished", all);
  $("eyeline").textContent = all
    ? "Daily finish"
    : hard
      ? "Today’s priorities"
      : "Weekly challenge";
  $("heroTitle").innerHTML = all
    ? "Reached today’s summit!"
    : hard
      ? n === 5
        ? "One more<br>to the top."
        : "Your next<br>steps."
      : "Walk 28";
  $("remain").innerHTML =
    hard && !past
      ? entries
          .map(([name, detail], i) =>
            flags[i]
              ? ""
              : '<button class="row action" data-do="' +
                i +
                '"><span class="tick">✓</span><span><b>' +
                name +
                "</b><small>" +
                detail +
                " · Mark complete</small></span></button>",
          )
          .join("")
      : "";
  $("summary").innerHTML = hard
    ? "<b>" +
      n +
      " of 6 required tasks</b><strong>" +
      Math.round((100 * n) / 6) +
      "%</strong>"
    : "Weekly scoring preview only";
  $("fill").style.width = (hard ? (100 * n) / 6 : 0) + "%";
  $("fraction").textContent = hard ? n + " / 6" : "Weekly";
  $("list").innerHTML = entries
    .map(([title, detail], i) =>
      row(
        title,
        detail,
        flags[i],
        past || !hard ? "disabled" : 'data-do="' + i + '"',
      ),
    )
    .join("");
  $("extra").innerHTML =
    '<span class="tick">' +
    (state.optional ? "✓" : "") +
    "</span>Stretch after breakfast";
  $("extra").setAttribute("aria-pressed", state.optional);
  $("extra").disabled = past || !hard;
}
// Two side cannons fire as the runner crosses the illustrated tape.
function startFinish() {
  const stage = $("race");
  stage.classList.add("on");
  const canvas = stage.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const width = stage.clientWidth,
    height = stage.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);
  const palette = ["#c1fa49", "#fcffe6", "#95ce32", "#ffd582", "#89d2bf"];
  const flecks = Array.from({ length: 180 }, (_, i) => {
    const side = i % 2;
    return {
      x: side ? width + 8 : -8,
      y: height * (0.42 + Math.random() * 0.18),
      vx: (side ? -1 : 1) * width * (0.16 + Math.random() * 0.65),
      vy: -height * (0.32 + Math.random() * 0.5),
      delay: 0.9 + Math.random() * 0.64,
      phase: Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 9,
      size: 3 + Math.random() * 4,
      color: palette[i % palette.length],
    };
  });
  const begin = performance.now();
  function draw(now) {
    const elapsed = (now - begin) / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const f of flecks) {
      const age = elapsed - f.delay;
      if (age < 0) continue;
      const x =
        f.x + f.vx * (1 - Math.exp(-age)) + 13 * Math.sin(age * 4 + f.phase);
      const y = f.y + f.vy * age + height * 0.26 * age * age;
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, (3.7 - elapsed) * 2));
      ctx.translate(x, y);
      ctx.rotate(f.phase + age * f.spin);
      ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(f.phase + age * 4)));
      ctx.fillStyle = f.color;
      ctx.fillRect(-f.size, -2, f.size * 2, 4);
      ctx.restore();
    }
    if (elapsed < 3.8) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}
function celebrate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  $("hero").classList.add("playing");
  $("dismiss").hidden = false;
  startFinish();
  timer = setTimeout(stop, 3800);
}
for (let i = 0; i < 22; i++) {
  const a = i * 2.4,
    r = 28 + (i % 5) * 12,
    p = document.createElement("i");
  p.style.setProperty("--x", Math.cos(a) * r + "px");
  p.style.setProperty("--y", Math.sin(a) * r - 14 + "px");
  p.style.setProperty("--r", i * 27 + "deg");
  $("sparks").append(p);
}
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.do !== undefined && !past && view()) {
    const i = Number(b.dataset.do);
    stop();
    state.done[i] = !state.done[i];
    const first = state.done.every(Boolean) && !state.shown;
    if (first) state.shown = true;
    save();
    render();
    if (first) {
      $("announce").textContent =
        "Reached today’s summit! All six required tasks complete.";
      celebrate();
    } else
      $("announce").textContent =
        state.done.filter(Boolean).length + " of six required tasks complete.";
    const next =
      $("remain").querySelector("button") ||
      $("list").querySelector('[data-do="' + i + '"]');
    if (e.detail === 0) next?.focus({ preventScroll: true });
  } else if (b.id === "extra") {
    state.optional = !state.optional;
    save();
    render();
  } else if (b.id === "browse") {
    stop();
    past = !past;
    render();
  } else if (b.id === "reset") {
    stop();
    past = false;
    $("challenge").value = "75 Hard";
    state = seed();
    save();
    render();
    $("announce").textContent = "Demo reset. One task remaining.";
    scrollTo(0, 0);
  } else if (b.id === "dismiss") {
    stop();
    $("browse").focus({ preventScroll: true });
  }
};
$("challenge").onchange = () => {
  stop();
  render();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("dismiss").hidden) {
    stop();
    $("browse").focus({ preventScroll: true });
  }
});
render();

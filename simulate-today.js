#!/usr/bin/env node
/* ============================================================================
   simulate-today.js  —  run a simulation on "today's" World Cup games.

   Loads the prediction engine straight out of index.html (single source of
   truth), figures out which date's matches to simulate, prints per-match
   predictions plus a Monte Carlo title snapshot, and writes the report to
   today-simulation.txt next to this script.

   Run manually:   node simulate-today.js [DATE]   e.g.  node simulate-today.js "23 JUN"
   Run on exit:    wired as a SessionEnd hook in .claude/settings.json

   Result source (in priority order):
     1) results.json next to this script  (e.g. an Export from the app)
     2) the official preloaded results baked into index.html

   Never throws on the happy path; on any error it still writes the report and
   exits 0 so it can't disrupt a session ending.
============================================================================ */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const DIR = __dirname;
const OUT = path.join(DIR, "today-simulation.txt");
const MES = ["ENE","FEB","MAR","ABR","MAY","JUN","JUL","AGO","SEP","OCT","NOV","DIC"];

function main() {
  const htmlPath = path.join(DIR, "index.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error("No <script> block found in index.html");

  // ---- load the engine in a sandbox (no DOM needed for the math) ----
  const sandbox = {
    console, Math, Date, JSON, Object, Array, String, Number,
    parseInt, parseFloat, isNaN, isFinite,
    setTimeout: (fn) => { fn(); return 0; }, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: { addEventListener: () => {}, querySelector: () => null, createElement: () => ({}) },
    window: {}, Blob: function () {}, URL: { createObjectURL: () => "", revokeObjectURL: () => {} },
    FileReader: function () { this.readAsText = () => {}; }
  };
  sandbox.globalThis = sandbox;
  const shim = "\n;globalThis.__ENGINE={get STATE(){return STATE},TEAMS,GROUPS,GFIX,VENUES,KO,PRELOAD," +
    "DATEORD,predictMatch,matchesOnDate,buildDateList,resolveKnockout,runMonteCarlo,recomputeLearning};\n";
  vm.createContext(sandbox);
  vm.runInContext(m[1] + shim, sandbox);
  const E = sandbox.__ENGINE;

  // ---- choose the result set (exported json if present, else preloaded) ----
  let source = "resultados oficiales precargados";
  E.STATE.results = {};
  let count = 0;
  const rj = path.join(DIR, "results.json");
  if (fs.existsSync(rj)) {
    try {
      const data = JSON.parse(fs.readFileSync(rj, "utf8"));
      const r = data.results || data;
      for (const id in r) { E.STATE.results[id] = r[id].slice(); count++; }
      source = "results.json (" + count + " resultados)";
    } catch (e) { /* fall through to preloaded */ }
  }
  if (count === 0) {
    for (const id in E.PRELOAD) { E.STATE.results[id] = E.PRELOAD[id].slice(); count++; }
    source = "resultados oficiales precargados (" + count + ")";
  }
  E.STATE.engine = "prob";
  E.STATE.learn = true;
  E.recomputeLearning();

  // ---- pick the date to simulate ----
  const dates = E.buildDateList();
  const arg = process.argv.slice(2).join(" ").trim().toUpperCase();
  const now = new Date();
  // ancla el "día de hoy" al horario del este de EE. UU. (referencia de la jornada),
  // para que no salte de día por el desfase con UTC al final de la noche.
  let day, mon0;
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", day: "numeric", month: "numeric" }).formatToParts(now);
    day = +p.find((x) => x.type === "day").value;
    mon0 = (+p.find((x) => x.type === "month").value) - 1;
  } catch (e) { day = now.getUTCDate(); mon0 = now.getUTCMonth(); }
  const sysLabel = day + " " + MES[mon0];
  let date;
  if (arg && dates.indexOf(arg) >= 0) date = arg;
  else if (dates.indexOf(sysLabel) >= 0) date = sysLabel;
  else if (dates.indexOf("23 JUN") >= 0) date = "23 JUN";   // user's target day
  else date = dates[0];

  // ---- per-match predictions ----
  const list = E.matchesOnDate(date);
  let rk = null;
  const lines = [];
  list.forEach((mt) => {
    const ven = E.VENUES[mt.ven];
    let home, away, label;
    if (mt.type === "g") { home = mt.home; away = mt.away; label = mt.g + "·J" + mt.md; }
    else {
      rk = rk || E.resolveKnockout(E.STATE.results);
      const nd = rk.nodes[mt.n]; label = "M" + mt.n;
      if (!nd.a.key || !nd.b.key) { lines.push("  [" + label + "] equipos por definir — " + ven.n + ", " + ven.city); return; }
      home = nd.a.key; away = nd.b.key;
    }
    const pr = E.predictMatch(home, away, ven.co);
    const o = pr.o, n = (k) => E.TEAMS[k].n;
    const r = E.STATE.results[mt.id];
    const tag = r ? "  ✓ resultado: " + r[0] + "-" + r[1] : "";
    lines.push(
      "  [" + label + "] " + pad(n(home), 16) + " " + pr.ml[0] + "-" + pr.ml[1] + " " + padl(n(away), 16) +
      " | 1·X·2 " + pct(o.h) + "/" + pct(o.d) + "/" + pct(o.a) +
      " | xG " + pr.xg[0].toFixed(2) + "-" + pr.xg[1].toFixed(2) +
      " | " + ven.n + ", " + ven.city + tag
    );
  });

  // ---- Monte Carlo title snapshot ----
  let rows = [];
  E.runMonteCarlo(4000, (r) => { rows = r; });
  const mcLines = rows.slice(0, 12).map((r, i) =>
    "  " + String(i + 1).padStart(2) + ". " + pad(E.TEAMS[r.key].n, 16) +
    " campeón " + pct(r.ch, 1) + "  final " + pct(r.fin, 1) + "  semis " + pct(r.sf, 1));

  // ---- compose report ----
  const out = [
    "============================================================",
    " COPA MUNDIAL 2026 — SIMULACIÓN AUTOMÁTICA (fin de sesión)",
    "============================================================",
    " Generado : " + now.toISOString(),
    " Fecha    : " + date + "  (" + list.length + " partido(s))",
    " Fuente   : " + source,
    " Motor    : Poisson + localía · aprendizaje: ON · Monte Carlo ×4000",
    "",
    "PARTIDOS DEL DÍA — pronóstico del modelo",
    list.length ? lines.join("\n") : "  (sin partidos esa fecha)",
    "",
    "PROBABILIDAD DE TÍTULO (condicionada a los resultados confirmados)",
    mcLines.join("\n"),
    "============================================================",
    ""
  ].join("\n");

  fs.writeFileSync(OUT, out);
  process.stdout.write(out);
}

function pct(x, dp) { dp = dp || 0; if (x >= 0.005 || dp) return (x * 100).toFixed(dp) + "%"; return x > 0 ? "<1%" : "0%"; }
function pad(s, n) { s = String(s); return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length); }
function padl(s, n) { s = String(s); return s.length >= n ? s.slice(0, n) : " ".repeat(n - s.length) + s; }

try { main(); }
catch (e) {
  try { fs.writeFileSync(OUT, "Simulación falló: " + (e && e.stack ? e.stack : e) + "\n"); } catch (_) {}
  process.stderr.write("simulate-today.js error: " + (e && e.message ? e.message : e) + "\n");
}
process.exit(0);

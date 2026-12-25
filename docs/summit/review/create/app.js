const app = document.querySelector("#app");
const paths = {
  stretch: "M4 17l6-8 4 4 6-9 M14 4h6v6",
  water: "M12 3s-7 8-7 12a7 7 0 0014 0c0-4-7-12-7-12z",
  books: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z M12 6v14",
  days: "M4 6h16v14H4z M8 3v6 M16 3v6 M8 14l3 3 5-6",
};
const examples = [
  [
    "Stretch after breakfast",
    "Check off a daily stretch",
    "stretch",
    "",
    "check",
  ],
  ["Drink more water", "80 oz each day", "water", "blue", "daily"],
  ["Finish my reading list", "12 books this year", "books", "gold", "total"],
  [
    "Make time for reading",
    "One check-in per reading day",
    "days",
    "purple",
    "check",
  ],
];
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const defaults = () => ({
  name: "",
  mode: "check",
  target: 80,
  unit: "oz",
  step: 8,
  linked: false,
  days: 30,
  period: "This year",
  amount: 0,
  day: 1,
  checked: false,
});
let d = defaults(),
  page = 0;
const icon = (key, color) =>
  '<span class="ico ' +
  color +
  '"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[key] +
  '"/></svg></span>';
function hero(k, title) {
  return (
    '<div class="hero"><div class="kicker">' +
    k +
    '</div><h1 tabindex="-1">' +
    title +
    "</h1></div>"
  );
}
function number(key, label) {
  return (
    "<label>" +
    label +
    '<input id="' +
    key +
    '" type="number" min="1" max="1000000" step="1" required value="' +
    esc(d[key]) +
    '"></label>'
  );
}
function render(focus = true) {
  const nav =
    page > 0 && page < 3
      ? '<div class="top"><button class="back" data-act="back">‹ Back</button><span>' +
        ["", "Tracking", "Review"][page] +
        "</span></div>"
      : "";
  let content = "";
  if (!page)
    content =
      hero("Personal plan", "What do you want<br>to work on?") +
      '<form class="body" id="start"><label>Your own words<input id="name" maxlength="80" placeholder="e.g. Walk after lunch" value="' +
      esc(d.name) +
      '" required></label><button class="primary" ' +
      (!d.name.trim() ? "disabled" : "") +
      '>Continue →</button><div class="rule">Or start with an example</div><div class="list">' +
      examples
        .map(
          ([title, sub, key, color], i) =>
            '<button class="row" type="button" data-example="' +
            i +
            '">' +
            icon(key, color) +
            "<span><b>" +
            title +
            "</b><small>" +
            sub +
            '</small></span><span class="chev">›</span></button>',
        )
        .join("") +
      "</div></form>";
  if (page === 1)
    content =
      hero("Your plan", esc(d.name)) +
      '<form id="track" class="body"><h2>How do you want to track it?</h2><div class="list">' +
      [
        ["check", "Check it off", "Once on a day you do it"],
        ["daily", "Add up an amount", "Work toward a daily target"],
        ["total", "Reach a total", "Build on your progress over time"],
      ]
        .map(
          ([id, title, sub]) =>
            '<button type="button" data-mode="' +
            id +
            '" aria-pressed="' +
            (id === d.mode) +
            '" class="row choice"><span><b>' +
            title +
            "</b><small>" +
            sub +
            '</small></span><span class="chev">' +
            (id === d.mode ? "✓" : "○") +
            "</span></button>",
        )
        .join("") +
      '</div><div class="fields">' +
      (d.mode === "check"
        ? '<button class="text" type="button" data-act="link" aria-pressed="' +
          d.linked +
          '">' +
          (d.linked
            ? "✓ Count days toward a target"
            : "+ Count days toward a target") +
          "</button>" +
          (d.linked ? number("days", "Days to aim for") : "")
        : '<div class="pair">' +
          number(
            "target",
            d.mode === "total" ? "Total target" : "Daily target",
          ) +
          '<label>Unit<input id="unit" maxlength="20" required value="' +
          esc(d.unit) +
          '"></label></div>' +
          number("step", "Amount per tap") +
          (d.mode === "total"
            ? '<label>Time frame<select id="period">' +
              ["This year", "Open-ended"]
                .map(
                  (v) =>
                    "<option " +
                    (d.period === v ? "selected" : "") +
                    ">" +
                    v +
                    "</option>",
                )
                .join("") +
              "</select></label>"
            : "")) +
      '</div><button class="primary">Review plan →</button></form>';
  const summary =
    d.mode === "check"
      ? d.linked
        ? "Check off " + esc(d.days) + " distinct days"
        : "Check off once per day"
      : esc(d.target) +
        " " +
        esc(d.unit) +
        " " +
        (d.mode === "daily" ? "per day" : d.period.toLowerCase());
  if (page === 2)
    content =
      hero("Review plan", esc(d.name)) +
      '<div class="body"><div class="box"><div class="kicker">How it counts</div><h2>' +
      summary +
      '</h2><p class="sub">' +
      (d.mode === "check"
        ? d.linked
          ? "Each daily check-in also adds one day to your overall progress."
          : "One tap records today’s action."
        : "Each tap adds " +
          esc(d.step) +
          " " +
          esc(Number(d.step) === 1 && d.unit === "books" ? "book" : d.unit) +
          ".") +
      '</p></div><button class="text" data-act="edit">Edit tracking</button><button class="primary" data-act="confirm">Confirm plan</button><p class="hint center footer">For this preview session only.</p></div>';
  if (page === 3) {
    const goal =
      d.mode === "check" ? (d.linked ? Number(d.days) : 1) : Number(d.target);
    content =
      hero("Today · Demo day " + d.day, esc(d.name)) +
      '<div class="body"><div class="box"><div class="kicker">' +
      (d.mode === "total"
        ? "Overall progress"
        : d.mode === "check" && d.linked
          ? "Completed days"
          : "Today’s progress") +
      '</div><div class="number" role="status">' +
      d.amount +
      " / " +
      esc(goal) +
      '</div><div class="bar"><i style="width:' +
      Math.min(100, (d.amount / goal) * 100) +
      '%"></i></div><p class="sub">' +
      summary +
      '</p><button class="primary" data-act="log" ' +
      (d.mode === "check" && d.checked ? "disabled" : "") +
      ">" +
      (d.mode === "check"
        ? d.checked
          ? "✓ Checked off today"
          : "Check off today"
        : "+ " +
          esc(d.step) +
          " " +
          esc(Number(d.step) === 1 && d.unit === "books" ? "book" : d.unit)) +
      '</button></div><button class="text" data-act="day">Try the next demo day →</button><div><button class="text" data-act="reset">Start another preview</button></div></div>';
  }
  app.innerHTML = nav + content;
  if (focus) {
    app.querySelector("h1").focus();
    window.scrollTo(0, 0);
  }
}
function mode(m) {
  d.mode = m;
  if (m !== "check") {
    d.target = m === "daily" ? 80 : 12;
    d.unit = m === "daily" ? "oz" : "books";
    d.step = m === "daily" ? 8 : 1;
  }
}
app.oninput = (e) => {
  if (e.target.id in d) d[e.target.id] = e.target.value;
  if (e.target.id === "name")
    app.querySelector(".primary").disabled = !d.name.trim();
};
app.onsubmit = (e) => {
  e.preventDefault();
  if (page === 1 && d.mode !== "check" && !d.unit.trim()) {
    document.querySelector("#unit").focus();
    return;
  }
  d.name = d.name.trim();
  page++;
  render();
};
app.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { example, mode: m, act } = b.dataset;
  if (example !== undefined) {
    const i = Number(example);
    d = defaults();
    d.name = examples[i][0];
    mode(examples[i][4]);
    d.linked = i === 3;
    page = 1;
  } else if (m) {
    if (m !== d.mode) mode(m);
    render(false);
    app.querySelector('[data-mode="' + m + '"]').focus();
    return;
  } else if (act === "link") {
    d.linked = !d.linked;
    render(false);
    app.querySelector('[data-act="link"]').focus();
    return;
  } else if (act === "back") page--;
  else if (act === "edit") page = 1;
  else if (act === "confirm") page = 3;
  else if (act === "log") {
    d.amount += d.mode === "check" ? 1 : Number(d.step);
    d.checked = true;
  } else if (act === "day") {
    d.day++;
    d.checked = false;
    if (d.mode === "daily" || (d.mode === "check" && !d.linked)) d.amount = 0;
  } else if (act === "reset") {
    d = defaults();
    page = 0;
  } else return;
  render();
};
render(false);

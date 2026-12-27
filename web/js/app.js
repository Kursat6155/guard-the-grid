import {
  LEVELS, cheapest, cost, daily, estimate, hiddenAttack, isSafe, level, limit, meters,
} from "./grid.js";

const $ = (id) => document.getElementById(id);
const PAGE = "https://kursat6155.github.io/guard-the-grid/";
const NS = "http://www.w3.org/2000/svg";
const svg = $("map");
const UNIT = 130;
const PAD = 62;

const today = new Date();
const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
let now;

const el = (name, attributes, parent) => {
  const e = document.createElementNS(NS, name);
  Object.entries(attributes).forEach(([k, v]) => e.setAttribute(k, v));
  parent?.append(e);
  return e;
};
const spot = (p) => [PAD + p.x * UNIT, PAD + p.y * UNIT];

function open(id) {
  const grid = id === "daily" ? daily(date) : level(id);
  const all = meters(grid);
  now = { id, grid, all, locked: new Set(), tries: 0, lie: null, state: "open", ...estimate(grid, grid.readings) };
  document.querySelectorAll("#levels button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === String(id))));
  $("goal").textContent = id === 0
    ? "Lock meters so that no lie can pass. Pay as little as possible."
    : id === 2
      ? "New: square meters read everything that leaves a town. One of them can be worth more than several lines."
      : id === "daily" ? `The same grid for everyone on ${date}.` : "Lock meters so that no lie can pass. Pay as little as possible.";
  $("next").hidden = true;
  $("copy").hidden = true;
  $("show").hidden = true;
  $("share").hidden = true;
  $("say").textContent = "Tap a price to lock that meter. Then let the attacker try.";
  draw();
}

function draw() {
  const { grid, all, locked, lie } = now;
  svg.replaceChildren();
  const xs = grid.nodes.map((p) => spot(p)[0]);
  const ys = grid.nodes.map((p) => spot(p)[1]);
  svg.setAttribute("viewBox", `0 0 ${Math.max(...xs) + PAD} ${Math.max(...ys) + PAD}`);
  grid.lines.forEach((l) => {
    const [x1, y1] = spot(grid.nodes[l.a]);
    const [x2, y2] = spot(grid.nodes[l.b]);
    el("line", { x1, y1, x2, y2, class: "wire" }, svg);
  });
  grid.nodes.forEach((p) => { if (!p.meter) { const [cx, cy] = spot(p); el("circle", { cx, cy, r: 9, class: "town" }, svg); } });
  all.forEach((m, k) => {
    const node = m.kind === "node";
    const line = grid.lines[m.index];
    const [x, y] = node ? spot(grid.nodes[m.index]) : [0, 1].map((i) => (spot(grid.nodes[line.a])[i] + spot(grid.nodes[line.b])[i]) / 2);
    const on = locked.has(m.id);
    const change = lie?.change[k] ?? 0;
    const g = el("g", {
      class: `meter ${m.kind}${on ? " locked" : ""}${change ? " lying" : ""}`, transform: `translate(${x} ${y})`, tabindex: 0, role: "button", "aria-pressed": on,
      "aria-label": `${node ? "Town" : "Line"} meter ${m.index + 1}, price ${m.price}${change ? ", its reading is false" : ""}`,
    }, svg);
    el("circle", { r: 26, class: "touch" }, g);
    if (node) el("rect", { x: -20, y: -20, width: 40, height: 40, rx: 5, class: "body" }, g);
    else el("circle", { r: 16, class: "body" }, g);
    el("text", { class: "price", dy: "0.36em" }, g).textContent = m.price;
    if (on) el("path", { d: "M8 -17v-3a5 5 0 0 1 10 0v3M6 -17h14v10h-14z", class: "lock", transform: node ? "translate(3 -5)" : "" }, g);
    if (change) {
      const real = Math.round(grid.readings[k]);
      const label = el("g", { class: "label", transform: `translate(0 ${node ? -32 : 28})` }, g);
      el("rect", { x: -43, y: -10, width: 86, height: 20, rx: 4 }, label);
      el("text", { dy: "0.35em" }, label).textContent = `${real} → ${Math.round(grid.readings[k] + change)}`;
    }
    const toggle = () => {
      if (now.state === "done") return;
      if (on) locked.delete(m.id); else locked.add(m.id);
      now.lie = null;
      draw();
      $("map").querySelectorAll(".meter")[k].focus({ preventScroll: true });
    };
    g.onclick = toggle;
    g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } };
  });
  $("test").hidden = now.state === "done";
  $("cost").textContent = `Price ${cost(all.filter((m) => locked.has(m.id)))}`;
  $("tries").textContent = `Tests ${now.tries}`;
  const attacked = lie ? estimate(grid, grid.readings.map((r, k) => r + lie.change[k])).alarm : now.alarm;
  const max = limit(now.freedom);
  $("needle").style.width = `${Math.min(100, (100 * attacked) / max)}%`;
  $("alarm").textContent = `Alarm level ${attacked.toFixed(1)}. It rings at ${max.toFixed(1)}.`;
}

$("test").onclick = () => {
  if (now.state === "done") return;
  now.tries += 1;
  const list = now.all.filter((m) => now.locked.has(m.id));
  now.lie = hiddenAttack(now.grid, list);
  const price = cost(list);
  if (now.lie) {
    $("say").textContent = `Fooled. ${now.lie.touched} readings are false and the alarm level has not moved.`;
    $("show").hidden = now.tries < 3;
  } else if (price > now.grid.best) {
    $("say").textContent = `Safe, no hidden lie is possible. But you paid ${price}, and it can be done for ${now.grid.best}.`;
    $("show").hidden = now.tries < 3;
  } else {
    now.state = "done";
    $("say").textContent = `Safe for ${price}. No cheaper defence exists, and that is proven. You needed ${now.tries} ${now.tries === 1 ? "test" : "tests"}.`;
    $("show").hidden = true;
    $("copy").hidden = false;
    $("next").hidden = now.id === "daily";
    $("next").textContent = now.id === LEVELS.length - 1 ? "Play today's grid" : "Next grid";
  }
  draw();
};
$("show").onclick = () => {
  now.locked = new Set(cheapest(now.grid).map((m) => m.id));
  now.lie = null;
  now.state = "done";
  $("show").hidden = true;
  $("next").hidden = now.id === "daily";
  $("next").textContent = now.id === LEVELS.length - 1 ? "Play today's grid" : "Next grid";
  $("say").textContent = `One cheapest defence, for ${now.grid.best}. Rule: take the cheapest meter that still tells you something new.`;
  draw();
};
$("next").onclick = () => open(now.id === LEVELS.length - 1 ? "daily" : now.id + 1);
$("reset").onclick = () => open(now.id);
$("copy").onclick = async () => {
  const name = now.id === "daily" ? `the grid of ${date}` : `grid ${now.id + 1}`;
  const text = `I secured ${name} at the lowest possible price (${now.grid.best}) after ${now.tries} ${now.tries === 1 ? "test" : "tests"}. Can you?\n${PAGE}`;
  try {
    await navigator.clipboard.writeText(text);
    $("copy").textContent = "Copied";
    setTimeout(() => { $("copy").textContent = "Copy my result"; }, 1500);
  } catch {
    $("share").hidden = false;
    $("share").value = text;
    $("share").select();
  }
};

[...LEVELS.keys(), "daily"].forEach((id) => {
  const b = document.createElement("button");
  b.dataset.id = id;
  b.textContent = id === "daily" ? "Today" : id + 1;
  b.setAttribute("aria-label", id === "daily" ? "Today's grid" : `Grid ${id + 1}`);
  b.onclick = () => open(id);
  $("levels").append(b);
});
open(0);

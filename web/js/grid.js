// A power grid, its meters, the control room's estimator and the alarm.
// Security questions are answered with exact fractions, so rounding cannot decide a level.

// ---------- exact linear algebra ----------
const gcd = (a, b) => { let [x, y] = [a < 0n ? -a : a, b < 0n ? -b : b]; while (y) [x, y] = [y, x % y]; return x; };
const shrink = (row) => {
  const g = row.reduce((s, x) => gcd(s, x), 0n);
  return g > 1n ? row.map((x) => x / g) : row;
};

// Keeps a list of independent rows. add() says whether a new row brings new information.
export class Basis {
  constructor(width) { this.width = width; this.rows = []; this.pivots = []; }

  add(input) {
    let row = input.map(BigInt);
    this.rows.forEach((r, k) => {
      const p = this.pivots[k];
      if (row[p]) { const f = row[p]; row = shrink(row.map((x, i) => x * r[p] - r[i] * f)); }
    });
    const pivot = row.findIndex((x) => x !== 0n);
    if (pivot < 0) return false;
    this.rows = this.rows.map((r) => {
      if (!r[pivot]) return r;
      const f = r[pivot];
      return shrink(r.map((x, i) => x * row[pivot] - row[i] * f));
    });
    this.rows.push(row);
    this.pivots.push(pivot);
    return true;
  }

  // Vectors that every row maps to zero, one for each free column.
  nullspace() {
    const free = Array.from({ length: this.width }, (_, i) => i).filter((i) => !this.pivots.includes(i));
    return free.map((f) => {
      const v = new Array(this.width).fill(0);
      v[f] = 1;
      this.rows.forEach((r, k) => { v[this.pivots[k]] = -Number(r[f]) / Number(r[this.pivots[k]]); });
      return v;
    });
  }
}

// ---------- the grid ----------
// grid = { nodes: [{x, y, meter: price | 0}], lines: [{a, b, s, price}] }
// Each line has a flow meter. A node meter reads the total flow out of the node.
export function meters(grid) {
  const n = grid.nodes.length;
  const flow = grid.lines.map((l, i) => {
    const row = new Array(n).fill(0);
    row[l.a] = l.s;
    row[l.b] = -l.s;
    return { id: `L${i}`, kind: "line", index: i, price: l.price, row };
  });
  const node = grid.nodes.flatMap((p, i) => {
    if (!p.meter) return [];
    const row = new Array(n).fill(0);
    grid.lines.forEach((l) => {
      if (l.a !== i && l.b !== i) return;
      row[i] += l.s;
      row[l.a === i ? l.b : l.a] -= l.s;
    });
    return [{ id: `N${i}`, kind: "node", index: i, price: p.meter, row }];
  });
  return [...flow, ...node];
}

const basisOf = (grid, list) => {
  const basis = new Basis(grid.nodes.length);
  list.forEach((m) => basis.add(m.row));
  return basis;
};
export const cost = (list) => list.reduce((s, m) => s + m.price, 0);

// No hidden attack exists if and only if the locked meters alone determine the whole state.
export const isSafe = (grid, locked) => basisOf(grid, locked).rows.length === grid.nodes.length - 1;

// Cheapest first, and only if the meter adds information. Optimal, see docs/PROOF.md.
export function cheapest(grid, list = meters(grid)) {
  const basis = new Basis(grid.nodes.length);
  return [...list].sort((p, q) => p.price - q.price).filter((m) => basis.add(m.row));
}

// The hidden attack that changes the fewest meters among the simple ones, or null.
// "change" gives the lie for every meter in MW.
export function hiddenAttack(grid, locked, size = 60) {
  if (isSafe(grid, locked)) return null;
  const all = meters(grid);
  const n = grid.nodes.length;
  let best = null;
  basisOf(grid, locked).nullspace().forEach((c) => {
    const change = all.map((m) => m.row.reduce((s, x, i) => s + x * c[i], 0));
    const top = Math.max(...change.map(Math.abs));
    if (top < 1e-9) return; // the same shift everywhere changes nothing
    const touched = change.filter((x) => Math.abs(x) > 1e-9 * top).length;
    if (!best || touched < best.touched) {
      const f = size / top;
      best = {
        touched,
        change: change.map((x) => (Math.abs(x) > 1e-9 * top ? x * f : 0)),
        state: Array.from({ length: n }, (_, i) => c[i] * f),
      };
    }
  });
  return best;
}

// ---------- the control room ----------
export const SIGMA = 2; // meter noise in MW

// Weighted least squares, all meters equally good. Returns the alarm value: the sum of squared
// differences between readings and the best fitting state, in units of the noise.
export function estimate(grid, readings) {
  const all = meters(grid);
  const n = grid.nodes.length - 1; // the last node is the reference
  const M = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  all.forEach((m, k) => {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) M[i][j] += m.row[i] * m.row[j];
      M[i][n] += m.row[i] * readings[k];
    }
  });
  for (let c = 0; c < n; c += 1) {
    let p = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r += 1) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let j = c; j <= n; j += 1) M[r][j] -= f * M[c][j];
    }
  }
  const state = [...M.map((r, i) => r[n] / r[i]), 0];
  const alarm = all.reduce((s, m, k) => s + ((readings[k] - m.row.reduce((t, x, i) => t + x * state[i], 0)) / SIGMA) ** 2, 0);
  return { state, alarm, freedom: all.length - n };
}

// 99% point of the chi-square distribution for 1 to 20 degrees of freedom.
const CHI99 = [6.63, 9.21, 11.34, 13.28, 15.09, 16.81, 18.48, 20.09, 21.67, 23.21, 24.72, 26.22, 27.69, 29.14, 30.58, 32.0, 33.41, 34.81, 36.19, 37.57];
export const limit = (freedom) => CHI99[freedom - 1];

// ---------- levels ----------
export function generator(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draft(random, cols, rows, nodeMeters) {
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const nodes = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) nodes.push({ x: c + 0.36 * (random() - 0.5), y: r + 0.36 * (random() - 0.5), meter: 0 });
  }
  const at = (c, r) => r * cols + c;
  const lines = [];
  const add = (a, b) => lines.push({ a, b, s: int(1, 4), price: int(1, 9) });
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (c + 1 < cols && random() < 0.86) add(at(c, r), at(c + 1, r));
      if (r + 1 < rows && random() < 0.86) add(at(c, r), at(c, r + 1));
      if (c + 1 < cols && r + 1 < rows && random() < 0.45) {
        if (random() < 0.5) add(at(c, r), at(c + 1, r + 1)); else add(at(c + 1, r), at(c, r + 1));
      }
    }
  }
  const order = nodes.map((_, i) => [random(), i]).sort((p, q) => p[0] - q[0]);
  order.slice(0, nodeMeters).forEach(([, i]) => { nodes[i].meter = int(1, 6); });
  // True flows and readings with noise, for the control room.
  const angle = nodes.map(() => int(-30, 30));
  const grid = { nodes, lines };
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  grid.readings = meters(grid).map((m) => m.row.reduce((s, x, i) => s + x * angle[i], 0) + SIGMA * normal());
  return grid;
}

// Draws grids until one is a fair puzzle: connected, every node on at least two lines, quiet
// alarm, one cheapest price that differs from the obvious answers.
export function puzzle(seed, cols, rows, nodeMeters) {
  const random = generator(seed);
  for (;;) {
    const grid = draft(random, cols, rows, nodeMeters);
    const all = meters(grid);
    const lines = all.filter((m) => m.kind === "line");
    const degree = grid.nodes.map((_, i) => grid.lines.filter((l) => l.a === i || l.b === i).length);
    if (Math.min(...degree) < 2 || !isSafe(grid, lines)) continue;
    const best = cheapest(grid);
    const { alarm, freedom } = estimate(grid, grid.readings);
    if (alarm > 0.8 * limit(freedom)) continue;
    // The n - 1 cheapest meters must not already be safe.
    const naive = [...all].sort((p, q) => p.price - q.price).slice(0, grid.nodes.length - 1);
    if (isSafe(grid, naive)) continue;
    // With node meters: they must be worth using, and not all of them.
    const used = best.filter((m) => m.kind === "node").length;
    if (nodeMeters && (cost(cheapest(grid, lines)) <= cost(best) || used === nodeMeters)) continue;
    grid.best = cost(best);
    return grid;
  }
}

export const LEVELS = [
  { seed: 11, cols: 2, rows: 2, nodeMeters: 0 },
  { seed: 12, cols: 3, rows: 2, nodeMeters: 0 },
  { seed: 13, cols: 3, rows: 2, nodeMeters: 3 },
  { seed: 14, cols: 4, rows: 2, nodeMeters: 4 },
  { seed: 15, cols: 3, rows: 3, nodeMeters: 5 },
];
export const level = (k) => { const l = LEVELS[k]; return puzzle(l.seed, l.cols, l.rows, l.nodeMeters); };
// The same grid for everyone on one date, given as "2026-12-27".
export const daily = (date) => puzzle(Number(date.replaceAll("-", "")), 3, 3, 5);

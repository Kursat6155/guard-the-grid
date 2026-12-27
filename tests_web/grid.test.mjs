import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  LEVELS, Basis, cheapest, cost, daily, estimate, generator, hiddenAttack, isSafe, level, limit, meters, puzzle,
} from "../web/js/grid.js";
import { compare } from "../tools/table.mjs";

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const grids = [...LEVELS.keys()].map(level);

// An independent check in floating point that never sorts by price greedily: search all sets.
function bruteForce(grid) {
  const all = meters(grid);
  const need = grid.nodes.length - 1;
  let best = Infinity;
  const reduce = (row, rows) => {
    const v = [...row];
    for (const { r, p } of rows) { const f = v[p] / r[p]; for (let i = 0; i < v.length; i += 1) v[i] -= f * r[i]; }
    let p = 0;
    v.forEach((x, i) => { if (Math.abs(x) > Math.abs(v[p])) p = i; });
    return Math.abs(v[p]) > 1e-8 ? { r: v, p } : null;
  };
  const go = (k, rows, price) => {
    if (rows.length === need) { best = Math.min(best, price); return; }
    if (all.length - k < need - rows.length || price >= best) return;
    const next = reduce(all[k].row, rows);
    if (next) go(k + 1, [...rows, next], price + all[k].price);
    go(k + 1, rows, price);
  };
  go(0, [], 0);
  return best;
}

test("the greedy price is the true minimum in every level and in 60 random grids", () => {
  grids.forEach((g) => assert.equal(bruteForce(g), g.best));
  for (let s = 0; s < 60; s += 1) {
    const g = puzzle(9000 + s, 3, 2, s % 2 ? 3 : 0);
    assert.equal(bruteForce(g), cost(cheapest(g)));
  }
});

test("a cheapest defence has n - 1 meters, is safe, and fails without any one of them", () => {
  grids.forEach((g) => {
    const best = cheapest(g);
    assert.equal(best.length, g.nodes.length - 1);
    assert.ok(isSafe(g, best));
    best.forEach((m) => assert.ok(!isSafe(g, best.filter((x) => x !== m))));
  });
});

test("with line meters only, safe means that the locked lines connect all towns", () => {
  const random = generator(3);
  const connected = (g, lines) => {
    const seen = new Set([0]);
    for (let grew = true; grew;) {
      grew = false;
      for (const { index } of lines) {
        const { a, b } = g.lines[index];
        if (seen.has(a) !== seen.has(b)) { seen.add(a).add(b); grew = true; }
      }
    }
    return seen.size === g.nodes.length;
  };
  let safe = 0;
  for (let k = 0; k < 400; k += 1) {
    const g = grids[k % grids.length];
    const pick = meters(g).filter((m) => m.kind === "line" && random() < 0.7);
    assert.equal(isSafe(g, pick), connected(g, pick));
    safe += isSafe(g, pick);
  }
  assert.ok(safe > 50 && safe < 350);
});

test("a hidden attack exists exactly when the lock is not safe, spares locked meters and leaves the alarm", () => {
  const random = generator(8);
  for (let k = 0; k < 400; k += 1) {
    const g = grids[k % grids.length];
    const all = meters(g);
    const locked = all.filter(() => random() < 0.5);
    const lie = hiddenAttack(g, locked);
    assert.equal(lie === null, isSafe(g, locked));
    if (!lie) continue;
    all.forEach((m, i) => { if (locked.includes(m)) assert.equal(lie.change[i], 0); });
    near(Math.max(...lie.change.map(Math.abs)), 60, 1e-9);
    const before = estimate(g, g.readings);
    const after = estimate(g, g.readings.map((r, i) => r + lie.change[i]));
    near(after.alarm, before.alarm, 1e-6);
  }
});

test("a single lie rings the alarm in every level", () => {
  [0, 1, 2, 3, 4].forEach((k) => {
    const r = compare(k);
    assert.ok(r.honest < r.limit && r.single[0] > r.limit, JSON.stringify(r));
  });
});

test("exact rank: dependent rows are refused even with awkward numbers", () => {
  const b = new Basis(3);
  assert.ok(b.add([3, -3, 0]));
  assert.ok(b.add([0, 7, -7]));
  assert.ok(!b.add([1000003, 0, -1000003]));
});

test("daily grids are the same for everyone, differ by day, and are fast for two years", () => {
  assert.deepEqual(daily("2027-01-01"), daily("2027-01-01"));
  const seen = new Set();
  for (let d = 0; d < 730; d += 1) {
    const g = daily(new Date(Date.UTC(2026, 11, 27 + d)).toISOString().slice(0, 10));
    const all = meters(g);
    assert.ok(all.length - g.nodes.length + 1 <= 20 && limit(all.length - g.nodes.length + 1));
    seen.add(JSON.stringify(g));
  }
  assert.equal(seen.size, 730);
});

test("the numbers in the proof are current", () => {
  const text = readFileSync("docs/PROOF.md", "utf8");
  const r = compare();
  assert.ok(text.includes(`| ${r.honest.toFixed(1)} |`) && text.includes(`| ${r.limit.toFixed(1)}`));
  assert.ok(text.includes(`${r.single[0].toFixed(0)} to ${r.single[1].toFixed(0)}`));
});

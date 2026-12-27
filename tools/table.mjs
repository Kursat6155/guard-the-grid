// The alarm table in docs/PROOF.md: one false meter against a hidden attack.   node tools/table.mjs
import { estimate, hiddenAttack, level, limit, meters } from "../web/js/grid.js";

export function compare(k = 4, size = 60) {
  const grid = level(k);
  const base = estimate(grid, grid.readings);
  const single = meters(grid).map((_, i) => estimate(grid, grid.readings.map((r, j) => r + (i === j ? size : 0))).alarm);
  const { change, touched } = hiddenAttack(grid, [], size);
  const hidden = estimate(grid, grid.readings.map((r, i) => r + change[i])).alarm;
  return { limit: limit(base.freedom), honest: base.alarm, single: [Math.min(...single), Math.max(...single)], hidden, touched };
}
if (process.argv[1]?.endsWith("table.mjs")) console.log(compare());

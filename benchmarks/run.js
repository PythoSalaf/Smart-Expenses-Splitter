import { performance } from 'node:perf_hooks';
import { datasets } from './datasets.js';
import { STRATEGIES, isValidSettlement } from '../src/settlement/index.js';

// Strategies to benchmark. Add 'exact' here (or set BENCH_STRATEGIES=greedy,exact)
// once the exact algorithm exists.
const selected = (process.env.BENCH_STRATEGIES || 'greedy,exact,adaptive').split(',').map((s) => s.trim());
const RUNS = Number(process.env.BENCH_RUNS) || 5;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function measure(strategyKey, balances) {
  const { run } = STRATEGIES[strategyKey];
  const timings = [];
  let transfers;
  for (let i = 0; i < RUNS; i += 1) {
    const start = performance.now();
    transfers = run(balances);
    timings.push(performance.now() - start);
  }
  return { transfers, ms: median(timings) };
}

const rows = [];
for (const ds of datasets()) {
  for (const key of selected) {
    if (!STRATEGIES[key]) throw new Error(`Unknown strategy: ${key}`);
    try {
      const { transfers, ms } = measure(key, ds.balances);
      const validity = isValidSettlement(ds.balances, transfers);
      rows.push({
        dataset: ds.name,
        category: ds.category,
        members: ds.size,
        strategy: key,
        transfers: transfers.length,
        'time (ms)': Number(ms.toFixed(4)),
        valid: validity.valid,
      });
    } catch (error) {
      rows.push({
        dataset: ds.name,
        category: ds.category,
        members: ds.size,
        strategy: key,
        transfers: '-',
        'time (ms)': '-',
        valid: `error: ${error.name}`,
      });
    }
  }
}

console.log(`Median of ${RUNS} runs per dataset. Strategies: ${selected.join(', ')}`);
console.table(rows);

import { settleGreedy, greedyMetadata } from './greedy.js';
import { settleExact, exactMetadata } from './exact.js';
import { settleAdaptive, adaptiveMetadata } from './adaptive.js';

export const STRATEGIES = {
  greedy: { ...greedyMetadata, run: settleGreedy },
  exact: { ...exactMetadata, run: settleExact },
  adaptive: { ...adaptiveMetadata, run: settleAdaptive },
};

export function settle(balances, strategy = 'greedy') {
  const entry = STRATEGIES[strategy];
  if (!entry) throw new Error(`Unknown settlement strategy: ${strategy}`);
  return { strategy: entry, transfers: entry.run(balances) };
}

/**
 * Checks that transfers are well-formed and bring every balance to ~zero.
 * Returns { valid, errors }.
 */
export function isValidSettlement(balances, transfers, tolerance = 0.01) {
  const errors = [];
  const residual = new Map(balances.map((b) => [b.memberId, b.net]));
  for (const t of transfers) {
    if (t.from === t.to) errors.push(`Self-payment by ${t.from}`);
    if (!(t.amount > 0)) errors.push(`Non-positive transfer ${t.from} -> ${t.to}: ${t.amount}`);
    residual.set(t.from, (residual.get(t.from) ?? 0) + t.amount);
    residual.set(t.to, (residual.get(t.to) ?? 0) - t.amount);
  }
  for (const [id, value] of residual) {
    if (Math.abs(value) > tolerance) errors.push(`Unsettled balance for ${id}: ${value}`);
  }
  return { valid: errors.length === 0, errors };
}

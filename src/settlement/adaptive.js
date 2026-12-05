import { settleGreedy } from './greedy.js';
import { settleExact } from './exact.js';

export const ADAPTIVE_EXACT_LIMIT = 16;

export function chooseAlgorithm(balances, limit = ADAPTIVE_EXACT_LIMIT) {
  const active = balances.filter((b) => Math.round(b.net * 100) !== 0).length;
  return active <= limit ? 'exact' : 'greedy';
}

export function settleAdaptive(balances, limit = ADAPTIVE_EXACT_LIMIT) {
  return chooseAlgorithm(balances, limit) === 'exact' ? settleExact(balances) : settleGreedy(balances);
}

export const adaptiveMetadata = {
  name: 'adaptive',
  label: 'Adaptive (exact for small groups, greedy for large)',
  guaranteesMinimum: false,
};

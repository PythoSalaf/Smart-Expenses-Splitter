/**
 * exact.js - exact minimum-transaction settlement.
 *
 * SPECIFICATION
 * -------------
 * Input:  balances - array of { memberId, net } where net is the member's
 *         position in Naira (positive = owed, negative = owes). Balances are
 *         expected to sum to zero.
 * Output: array of { from, to, amount } transfers such that
 *         1. Applying every transfer brings every member's balance to zero.
 *         2. No transfer is a self-payment, and every amount is > 0.
 *         3. The number of transfers is the minimum possible for the input.
 *            (Equivalent to maximising the number of disjoint zero-sum groups
 *            of non-zero balances; a group of k members needs k - 1 transfers.)
 *         4. The result is deterministic for identical input.
 * Expectations:
 *         - Must be practical for small and medium groups; document the
 *           largest group size it supports and how larger inputs are handled.
 *         - Must never return fewer transfers than are required for validity.
 *
 * HOW THIS FILE IS ORGANISED
 * --------------------------
 * People are numbered 0..n-1. A "mask" is a number whose binary digits say who is in a
 * subset (bit i = 1 means person i is included). There are 2^n possible masks.
 *   Step 1 toPeople         - keep non-zero balances, in whole kobo.
 *   Step 2 buildSubsetSums  - sums[mask] = total balance of everyone in that mask.
 *   Step 3 buildDp          - dp[mask] = most separate zero-sum groups inside that mask.
 *   Step 4 recoverGroups    - walks back through dp to find which groups were chosen.
 *   Step 5 settleExact      - settles each group with the fewest transfers.
 */
import { settleGreedy } from './greedy.js';

export class NotImplementedError extends Error {
  constructor(message = 'Exact settlement algorithm is not implemented yet') {
    super(message);
    this.name = 'NotImplemented';
  }
}

export const exactMetadata = {
  name: 'exact',
  label: 'Exact minimum transfers',
  guaranteesMinimum: true,
};

export const MAX_EXACT_SIZE = 20; // 2^20 masks is the most we compute quickly

/** Step 1 (provided): drop settled people and work in whole kobo. */
function toPeople(balances) {
  return balances
    .map((b) => ({ memberId: b.memberId, kobo: Math.round(b.net * 100) }))
    .filter((p) => p.kobo !== 0);
}

/** Step 2 (provided): sums[mask] = balance total of the people in mask. */
function buildSubsetSums(people) {
  const sums = new Float64Array(1 << people.length);
  for (let mask = 1; mask < sums.length; mask++) {
    const lowest = 31 - Math.clz32(mask & -mask); // index of the lowest person in mask
    sums[mask] = sums[mask & (mask - 1)] + people[lowest].kobo; // smaller mask + that person
  }
  return sums;
}

/**
 * Step 3 (YOU WRITE): dp[mask] = the most disjoint zero-sum groups that fit inside mask.
 *
 * KNOWN ERROR (Bug 6 - exact algorithm incomplete):
 *   This function throws, so settleExact cannot return anything.
 * CAUSE: the dp table was never written.
 *
 * Rule for each mask m (from 1 up to 2^n - 1):
 *   best = the biggest dp[m without person i], over every person i inside m
 *   dp[m] = best + 1 if sums[m] is exactly 0, otherwise best
 */
function buildDp(sums, n) {
  // >>> FIX 4 START (replace everything between START and END)
  throw new NotImplementedError('buildDp is not written yet (see the comment above).');
  // >>> FIX 4 END
}

/**
 * Step 4 (provided): start with everyone and remove one person at a time, always keeping
 * the best dp score. Every time the remaining mask sums to zero, it marks the end of a group.
 * Returns masks like [everyone, some, fewer, 0]; the gap between neighbours is one group.
 */
function recoverGroups(sums, dp, n) {
  const chain = [];
  let m = (1 << n) - 1;
  while (m) {
    const isZero = sums[m] === 0;
    if (isZero) chain.push(m);
    const target = dp[m] - (isZero ? 1 : 0);
    for (let i = 0; i < n; i++) {
      if (m & (1 << i) && dp[m ^ (1 << i)] === target) {
        m ^= 1 << i;
        break;
      }
    }
  }
  chain.push(0);
  return chain;
}

/** Step 5 (provided): settle each zero-sum group; a group of k people needs k - 1 transfers. */
export function settleExact(balances) {
  const people = toPeople(balances);
  const n = people.length;
  if (n === 0) return [];
  if (n > MAX_EXACT_SIZE) {
    throw new RangeError(`Exact settlement supports at most ${MAX_EXACT_SIZE} non-zero balances`);
  }

  const sums = buildSubsetSums(people);
  const dp = buildDp(sums, n); // throws until Step 3 is written
  const chain = recoverGroups(sums, dp, n);

  const transfers = [];
  for (let k = 0; k < chain.length - 1; k++) {
    const groupMask = chain[k] & ~chain[k + 1]; // people in this group only
    const group = people
      .filter((_, i) => groupMask & (1 << i))
      .map((p) => ({ memberId: p.memberId, net: p.kobo / 100 }));
    transfers.push(...settleGreedy(group)); // inside a group greedy is already minimal
  }
  return transfers;
}

/**
 * greedy.js - fast settlement: repeatedly match the largest debtor with the largest
 * creditor and transfer the smaller of the two amounts.
 *
 * It always gives a VALID settlement, but makes NO claim of using the fewest transfers.
 *
 * KNOWN LIMITATION (Bug 5 - greedy is not optimal):
 *   Balances 1, -9, 4, 5, -7, 6 (thousands) need only 4 transfers, because they split into
 *   two groups that settle among themselves: {4, 5, -9} and {1, 6, -7}. Greedy uses 5.
 * CAUSE:
 *   It only ever looks at the single biggest debtor and creditor. It never searches for
 *   groups of people whose balances add up to zero, which is what saves transfers.
 *   Finding those groups needs the exact algorithm in exact.js.
 */
export const greedyMetadata = {
  name: 'greedy',
  label: 'Greedy (largest debtor to largest creditor)',
  guaranteesMinimum: false,
};

const EPSILON = 0.005;

export function settleGreedy(balances) {
  const creditors = balances
    .filter((b) => b.net > EPSILON)
    .map((b) => ({ id: b.memberId, amount: b.net }));
  const debtors = balances
    .filter((b) => b.net < -EPSILON)
    .map((b) => ({ id: b.memberId, amount: -b.net }));
  const transfers = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);

    transfers.push({ from: debtor.id, to: creditor.id, amount: Math.round(amount * 100) / 100 });

    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount <= EPSILON) creditors.shift();
    if (debtor.amount <= EPSILON) debtors.shift();
  }

  return transfers;
}

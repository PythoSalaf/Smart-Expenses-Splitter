/**
 * balances.js - works out what each member paid, owes and is owed.
 * net = paid - share. Positive means "is owed money". Negative means "owes money".
 *
 * KNOWN ERROR (Bug 3 - balance reconciliation drift):
 *   The net balances should add up to exactly 0 (what people paid = what people owe).
 *   For 100 naira across 3 people they add up to 0.01 instead.
 * CAUSE:
 *   toStored below keeps money as decimal naira (33.33, 66.67 ...). Decimals cannot be
 *   stored exactly in binary, so tiny errors build up with every `+=`. The shares also come
 *   from allocateShares, which already lost a kobo (Bugs 1 and 2).
 */
import { allocateShares } from './expenses.js';

// How money is held while adding it up (toStored) and shown afterwards (fromStored).
// >>> FIX 3 START (rewrite the two function bodies between START and END)
const toStored = (naira) => naira;
const fromStored = (stored) => stored;
// >>> FIX 3 END

/** computeBalances(members, expenses) -> { rows, totalExpenses, balanceSum } */
export function computeBalances(members, expenses) {
  // One row per member: how much they paid, their share, and the difference.
  const rows = new Map(
    members.map((m) => [m.id, { memberId: m.id, name: m.name, paid: 0, share: 0, net: 0 }]),
  );
  let totalExpenses = 0;

  for (const expense of expenses) {
    totalExpenses += toStored(expense.amount);

    // Credit the people who paid.
    for (const payment of expense.paidBy) {
      const row = rows.get(payment.memberId);
      if (row) row.paid += toStored(payment.amount);
    }

    // Charge the people who shared the expense.
    for (const allocation of allocateShares(expense.amount, expense.participants)) {
      const row = rows.get(allocation.memberId);
      if (row) row.share += toStored(allocation.amount);
    }
  }

  const list = [...rows.values()];
  for (const row of list) row.net = row.paid - row.share;
  const balanceSum = list.reduce((total, row) => total + row.net, 0); // should be 0

  return {
    rows: list.map((r) => ({
      ...r,
      paid: fromStored(r.paid),
      share: fromStored(r.share),
      net: fromStored(r.net),
    })),
    totalExpenses: fromStored(totalExpenses),
    balanceSum: fromStored(balanceSum),
  };
}

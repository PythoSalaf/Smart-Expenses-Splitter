import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBalances } from '../src/balances.js';

const members = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Chidi' },
  { id: 'c', name: 'Emeka' },
];
const expense = (amount, participants, payer = 'a') => ({
  id: `e-${amount}`,
  description: 'Test',
  amount,
  paidBy: [{ memberId: payer, amount }],
  participants,
});
const byId = (rows, id) => rows.find((r) => r.memberId === id);

test('balances: even split produces expected nets', () => {
  const { rows, totalExpenses } = computeBalances(members, [expense(12000, ['a', 'b', 'c'])]);
  assert.equal(totalExpenses, 12000);
  assert.equal(byId(rows, 'a').paid, 12000);
  assert.equal(byId(rows, 'a').share, 4000);
  assert.equal(byId(rows, 'a').net, 8000);
  assert.equal(byId(rows, 'b').net, -4000);
});

test('balances: multiple payers are credited separately', () => {
  const e = {
    ...expense(9000, ['a', 'b', 'c']),
    paidBy: [{ memberId: 'a', amount: 6000 }, { memberId: 'b', amount: 3000 }],
  };
  const { rows } = computeBalances(members, [e]);
  assert.equal(byId(rows, 'a').net, 3000);
  assert.equal(byId(rows, 'b').net, 0);
  assert.equal(byId(rows, 'c').net, -3000);
});

test('balances: no expenses gives all-zero balances', () => {
  const { rows, balanceSum } = computeBalances(members, []);
  assert.ok(rows.every((r) => r.net === 0));
  assert.equal(balanceSum, 0);
});

test('INVARIANT balances sum to exactly zero kobo (N100 across 3)', () => {
  const { balanceSum } = computeBalances(members, [expense(100, ['a', 'b', 'c'])]);
  assert.equal(Math.round(balanceSum * 100), 0, `balances drifted by ${balanceSum} Naira`);
});

test('INVARIANT total paid equals total of shares after reconciliation', () => {
  const { rows } = computeBalances(members, [expense(1000, ['a', 'b', 'c'])]);
  const paid = rows.reduce((t, r) => t + r.paid, 0);
  const share = rows.reduce((t, r) => t + r.share, 0);
  assert.equal(Math.round(paid * 100), Math.round(share * 100), `paid ${paid} vs shares ${share}`);
});

test('INVARIANT a participant listed twice is charged one share only', () => {
  const { rows } = computeBalances(members, [expense(9000, ['a', 'b', 'b'])]);
  assert.equal(byId(rows, 'b').share, 4500, `b was charged ${byId(rows, 'b').share}`);
});

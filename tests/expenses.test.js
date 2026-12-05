import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateExpense, sumPaid, allocateShares, createExpense } from '../src/expenses.js';

const kobo = (n) => Math.round(n * 100);
const base = () => ({
  id: 'e1',
  description: 'Dinner',
  amount: 12000,
  paidBy: [{ memberId: 'a', amount: 12000 }],
  participants: ['a', 'b', 'c'],
});
const totalOf = (shares) => shares.reduce((t, s) => t + s.amount, 0);

test('validation: accepts a well-formed expense', () => {
  assert.equal(validateExpense(base()).valid, true);
});

test('validation: rejects empty description', () => {
  assert.equal(validateExpense({ ...base(), description: '  ' }).valid, false);
});

test('validation: rejects zero, negative and non-numeric amounts', () => {
  for (const amount of [0, -5, NaN, '100']) {
    assert.equal(validateExpense({ ...base(), amount }).valid, false, `amount ${amount}`);
  }
});

test('validation: rejects missing payer and mismatched payer total', () => {
  assert.equal(validateExpense({ ...base(), paidBy: [] }).valid, false);
  assert.equal(validateExpense({ ...base(), paidBy: [{ memberId: 'a', amount: 100 }] }).valid, false);
});

test('validation: rejects empty participant list', () => {
  assert.equal(validateExpense({ ...base(), participants: [] }).valid, false);
});

test('createExpense: throws ValidationError for invalid input', () => {
  assert.throws(() => createExpense({ ...base(), description: '' }), { name: 'ValidationError' });
});

test('payer totals: sumPaid adds multiple payers', () => {
  const e = { ...base(), paidBy: [{ memberId: 'a', amount: 5000 }, { memberId: 'b', amount: 7000 }] };
  assert.equal(sumPaid(e), 12000);
  assert.equal(validateExpense(e).valid, true);
});

test('allocation: evenly divisible amount is split exactly', () => {
  const shares = allocateShares(12000, ['a', 'b', 'c']);
  assert.deepEqual(shares.map((s) => s.amount), [4000, 4000, 4000]);
});

test('INVARIANT allocation total equals expense amount (N100 across 3)', () => {
  const total = totalOf(allocateShares(100, ['a', 'b', 'c']));
  assert.equal(kobo(total), kobo(100), `allocated ${total} kobo-rounded ${kobo(total)} but expense is 10000 kobo`);
});

test('INVARIANT uneven division keeps every kobo (N1000 across 7)', () => {
  const total = totalOf(allocateShares(1000, ['a', 'b', 'c', 'd', 'e', 'f', 'g']));
  assert.equal(kobo(total), 100000, `allocated ${total}, expected 1000`);
});

test('INVARIANT evenly divisible decimal amounts are not lost to floating point (N0.58 across 2)', () => {
  const shares = allocateShares(0.58, ['a', 'b']);
  assert.deepEqual(shares.map((s) => s.amount), [0.29, 0.29]);
});

test('INVARIANT duplicate participant ids are rejected', () => {
  const result = validateExpense({ ...base(), participants: ['a', 'a', 'b'] });
  assert.equal(result.valid, false, 'a participant listed twice must not pass validation');
});

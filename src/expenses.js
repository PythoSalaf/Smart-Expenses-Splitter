/**
 * expenses.js - creates, validates and splits expenses.
 * All amounts are Nigerian Naira (decimal numbers such as 12000.5).
 */

let counter = 0;

/** Makes a unique id such as "expense-lx3k9-1". */
export function newId(prefix) {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

/** Adds up what the payers of one expense paid. */
export function sumPaid(expense) {
  return expense.paidBy.reduce((total, p) => total + p.amount, 0);
}

/**
 * validateExpense(expense) -> { valid, errors }
 * Checks description, amount, payers and participants before an expense is saved.

 * KNOWN ERROR (Bug 4 - duplicate participants):
 *   The participants check only asks "is the list empty?". It never asks
 *   "is anyone listed twice?", so ['a', 'a', 'b'] is accepted.
 * CAUSE: no uniqueness check. allocateShares (below) later gives a share to every
 *   entry in the list, so 'a' is charged two shares.
 */
export function validateExpense(expense) {
  const errors = [];
  if (!expense || typeof expense !== 'object') {
    return { valid: false, errors: ['Expense must be an object'] };
  }
  if (typeof expense.description !== 'string' || !expense.description.trim()) {
    errors.push('Description is required');
  }
  if (typeof expense.amount !== 'number' || !Number.isFinite(expense.amount) || expense.amount <= 0) {
    errors.push('Amount must be a positive number');
  }
  if (!Array.isArray(expense.paidBy) || expense.paidBy.length === 0) {
    errors.push('At least one payer is required');
  } else {
    const badPayer = expense.paidBy.some(
      (p) => !p || typeof p.memberId !== 'string' || !p.memberId || typeof p.amount !== 'number' || !(p.amount > 0),
    );
    if (badPayer) {
      errors.push('Each payer needs a member id and a positive amount');
    } else if (Math.abs(sumPaid(expense) - expense.amount) > 0.001) {
      errors.push('Payer amounts must add up to the expense amount');
    }
  }
  // >>> FIX 2 START (replace everything between START and END)
  if (!Array.isArray(expense.participants) || expense.participants.length === 0) {
    errors.push('At least one participant is required');
  }
  // >>> FIX 2 END
  return { valid: errors.length === 0, errors };
}

/**
 * allocateShares(amount, participants) -> [{ memberId, amount }]
 * Splits one expense evenly: one share per person in the list.
 *
 * KNOWN ERRORS (Bugs 1 and 2 - floating point and lost remainder):
 *   100 across 3 people gives 33.33 + 33.33 + 33.33 = 99.99 (one kobo is lost).
 *   0.58 across 2 people gives 0.28 each instead of 0.29.
 * CAUSE:
 *   1. `amount / count` is floating-point division. 100 / 3 is 33.3333..., and
 *      decimals such as 0.29 * 100 become 28.999999999999996 in binary.
 *   2. `Math.floor(... * 100) / 100` cuts everything after two decimals and throws it
 *      away. Nobody receives the leftover kobo, so shares add up to less than the amount.
 *   3. It maps every entry in `participants`, so a duplicate id gets a second share (Bug 4).
 */
export function allocateShares(amount, participants) {
  // >>> FIX 1 START (replace everything between START and END)
  const count = participants.length;
  const each = Math.floor((amount / count) * 100) / 100;
  return participants.map((memberId) => ({ memberId, amount: each }));
  // >>> FIX 1 END
}

/** Builds an expense object and throws a ValidationError if it is invalid. */
export function createExpense({ description, amount, paidBy, participants }) {
  const expense = {
    id: newId('expense'),
    description: typeof description === 'string' ? description.trim() : description,
    amount,
    paidBy,
    participants,
  };
  const { valid, errors } = validateExpense(expense);
  if (!valid) {
    const error = new Error(errors.join('; '));
    error.name = 'ValidationError';
    error.errors = errors;
    throw error;
  }
  return expense;
}

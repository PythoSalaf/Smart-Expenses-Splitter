# Smart Expense Splitter (brownfield starter)

A group expense-sharing app: add members, record expenses, see balances, and get settlement suggestions. This is the **initial starter version** and it **intentionally contains defects** (listed below). They are not fixed here.

Requirements: Node.js 20+. No runtime dependencies.

## Install, run, test, benchmark

```
npm install
npm start        # http://localhost:3000 (set PORT to change)
npm test         # expected to FAIL: failing tests expose the seeded defects
npm run bench    # runs the greedy algorithm over deterministic datasets
```

Benchmark options: `BENCH_RUNS=10 npm run bench`, `BENCH_STRATEGIES=greedy,exact npm run bench` (exact currently reports `error: NotImplemented`). Timings are measured on your machine; none are recorded in this repo.

## Architecture

- `server.js` – static file server (Node `http`) for `public/` and `src/`.
- `public/` – dashboard UI (vanilla JS ES modules). State is kept in the browser (`localStorage`). The UI's "Load demo data" button seeds scenarios that reproduce several defects.
- `src/expenses.js` – expense validation and share allocation.
- `src/balances.js` – per-member paid / share / net balances.
- `src/settlement/` – `greedy.js` (working, non-optimal), `exact.js` (unfinished, with specification), `index.js` (strategy registry and `isValidSettlement`).
- `tests/` – `node:test` suites. `benchmarks/` – datasets and runner.

## Financial calculation rules currently used

- Amounts are Naira as JavaScript numbers.
- An expense is split evenly across the listed participants; each share is the per-person amount truncated to two decimals.
- Balance = amount paid − sum of shares. Positive means owed money; negative means owes money.
- Settlement transfers are produced by matching the largest debtor with the largest creditor repeatedly.

## Known limitations and seeded defects

1. **Floating-point money** – `src/expenses.js` divides decimal Naira with floats; fractional kobo and precision errors occur.
2. **Remainder allocation** – shares do not always add up to the expense amount.
3. **Reconciliation drift** – `src/balances.js` sums floats; balances may not sum to exactly zero.
4. **Duplicate participants** – the same member id can be listed more than once and is charged multiple shares.
5. **Greedy limitations** – `src/settlement/greedy.js` is valid for ordinary cases but can use more transfers than the minimum (see `small-adversarial-*` datasets). It does not claim optimality.
6. **Exact algorithm incomplete** – `src/settlement/exact.js` throws `NotImplemented`; its specification is documented in the file.

The UI also supports a single payer per expense only, although the data model allows several.

## Expected engineering improvement tasks

- Diagnose the failing tests and identify which financial invariants each one violates.
- Make expense allocation and balance reconciliation exact and conserve every kobo.
- Reject invalid participant lists.
- Implement the exact minimum-transaction settlement per its specification.
- Extend the benchmark to compare greedy and exact for transfer count, time and validity, and document the group sizes where exact remains practical.
- Update the tests so every invariant passes without weakening it.

## Where each defect lives and what causes it

| Bug | File and function | Cause |
|---|---|---|
| 1 and 2 | `src/expenses.js` `allocateShares` | Floating-point division, then `Math.floor` throws away the leftover kobo |
| 3 | `src/balances.js` `toStored` / `fromStored` | Money is held as decimal naira instead of whole kobo, on top of the lost kobo |
| 4 | `src/expenses.js` `validateExpense` | No check that a participant appears only once |
| 5 | `src/settlement/greedy.js` | Only matches the biggest debtor and creditor; never looks for zero-sum groups |
| 6 | `src/settlement/exact.js` `buildDp` | The dp step is not written; the other steps are provided |

Each function has a comment explaining what it does and, where relevant, the cause of its error.

## Already provided in this starter

The adaptive strategy (`src/settlement/adaptive.js`), its registration in `src/settlement/index.js`, the settlement tests and the three-strategy benchmark are already written. They depend on the exact algorithm, so they fail or report `NotImplemented` until Bug 6 is fixed. The UI uses the greedy strategy until it is switched to `adaptive`.

Every place to change is marked with `>>> FIX n START` and `>>> FIX n END` comments (or `FIX 5a` / `FIX 5b` in `public/app.js`), so no line numbers are needed.

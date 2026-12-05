import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, isValidSettlement } from '../src/settlement/index.js';
import { settleGreedy, greedyMetadata } from '../src/settlement/greedy.js';
import { settleExact } from '../src/settlement/exact.js';
import { chooseAlgorithm, settleAdaptive } from '../src/settlement/adaptive.js';
import { datasets } from '../benchmarks/datasets.js';

const fromNets = (nets) => nets.map((net, i) => ({ memberId: `m${i + 1}`, name: `M${i + 1}`, net }));
const adversarial = fromNets([1000, -9000, 4000, 5000, -7000, 6000]); // known minimum: 4 transfers

test('greedy: settles a simple two-party debt', () => {
  const balances = fromNets([4000, -4000]);
  assert.deepEqual(settleGreedy(balances), [{ from: 'm2', to: 'm1', amount: 4000 }]);
});

test('greedy: already settled group needs no transfers', () => {
  assert.deepEqual(settleGreedy(fromNets([0, 0, 0])), []);
});

test('settlement correctness: greedy output zeroes every balance (all datasets)', () => {
  for (const ds of datasets()) {
    const transfers = settleGreedy(ds.balances);
    const result = isValidSettlement(ds.balances, transfers);
    assert.equal(result.valid, true, `${ds.name}: ${result.errors.join('; ')}`);
  }
});

test('no self-payments and no zero or negative transfers (all datasets)', () => {
  for (const ds of datasets()) {
    for (const t of settleGreedy(ds.balances)) {
      assert.notEqual(t.from, t.to, `${ds.name}: self-payment`);
      assert.ok(t.amount > 0, `${ds.name}: non-positive amount ${t.amount}`);
    }
  }
});

test('greedy: does not claim to guarantee the minimum number of transfers', () => {
  assert.equal(greedyMetadata.guaranteesMinimum, false);
});

test('settle: rejects unknown strategies', () => {
  assert.throws(() => settle([], 'magic'));
});

test('greedy is valid but may exceed the exact minimum (adversarial 6-member group)', () => {
  const greedy = settleGreedy(adversarial);
  assert.equal(isValidSettlement(adversarial, greedy).valid, true);
  assert.ok(greedy.length >= settleExact(adversarial).length);
});

test('adaptive: uses exact for small groups and greedy for large ones', () => {
  assert.equal(chooseAlgorithm(adversarial), 'exact');
  const large = datasets().find((d) => d.name === 'large-grouped-60');
  assert.equal(chooseAlgorithm(large.balances), 'greedy');
  assert.equal(isValidSettlement(large.balances, settleAdaptive(large.balances)).valid, true);
});

test('exact: never uses more transfers than greedy and is always valid (small datasets)', () => {
  for (const ds of datasets().filter((d) => d.size <= 20)) {
    const exact = settleExact(ds.balances);
    assert.equal(isValidSettlement(ds.balances, exact).valid, true, ds.name);
    assert.ok(exact.length <= settleGreedy(ds.balances).length, ds.name);
  }
});

test('exact: returns a valid settlement', () => {
  const transfers = settleExact(adversarial);
  assert.equal(isValidSettlement(adversarial, transfers).valid, true);
});

test('exact: achieves the minimum transfer count (4) on the adversarial group', () => {
  assert.equal(settleExact(adversarial).length, 4);
});

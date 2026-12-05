/**
 * Deterministic benchmark datasets. Balances are generated in integer kobo and
 * converted to Naira, so every dataset sums to zero by construction.
 */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const toBalances = (koboNets) =>
  koboNets.map((k, i) => ({ memberId: `m${i + 1}`, name: `Member ${i + 1}`, net: k / 100 }));

const fromThousands = (nets) => toBalances(nets.map((n) => n * 100000));

/** `groups` independent clusters: one creditor owed the sum of `debtorsPerGroup` debtors. */
function groupedNets(seed, groups, debtorsPerGroup, maxKobo = 2000000) {
  const rnd = mulberry32(seed);
  const nets = [];
  for (let g = 0; g < groups; g += 1) {
    const debts = Array.from({ length: debtorsPerGroup }, () => 1 + Math.floor(rnd() * maxKobo));
    nets.push(...debts.map((d) => -d), debts.reduce((a, b) => a + b, 0));
  }
  return nets;
}

function splitTotal(rnd, total, parts) {
  const cuts = Array.from({ length: parts - 1 }, () => Math.floor(rnd() * total)).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const cut of [...cuts, total]) {
    out.push(cut - prev);
    prev = cut;
  }
  return out.map((v) => Math.max(v, 1));
}

/** `creditors` creditors and `debtors` debtors whose totals match. */
function skewedNets(seed, creditors, debtors, totalKobo) {
  const rnd = mulberry32(seed);
  const credits = splitTotal(rnd, totalKobo, creditors);
  const creditTotal = credits.reduce((a, b) => a + b, 0);
  const debts = splitTotal(rnd, creditTotal, debtors);
  const debtTotal = debts.reduce((a, b) => a + b, 0);
  debts[0] += creditTotal - debtTotal;
  return [...credits, ...debts.map((d) => -d)];
}

export function datasets() {
  const list = [
    { name: 'small-simple-4', category: 'small', balances: fromThousands([8, -3, -5, 0]) },
    { name: 'small-adversarial-6', category: 'small', balances: fromThousands([1, -9, 4, 5, -7, 6]) },
    { name: 'small-adversarial-7', category: 'small', balances: fromThousands([5, 7, 6, -6, 4, -8, -8]) },
    { name: 'medium-grouped-12', category: 'medium', balances: toBalances(groupedNets(11, 3, 3)) },
    { name: 'medium-one-creditor-15', category: 'medium (uneven)', balances: toBalances(skewedNets(21, 1, 14, 5000000)) },
    { name: 'medium-many-debtors-20', category: 'medium (uneven)', balances: toBalances(skewedNets(31, 4, 16, 8000000)) },
    { name: 'large-grouped-60', category: 'large', balances: toBalances(groupedNets(41, 10, 5)) },
    { name: 'large-skewed-100', category: 'large (uneven)', balances: toBalances(skewedNets(51, 90, 10, 90000000)) },
    { name: 'large-grouped-200', category: 'large', balances: toBalances(groupedNets(61, 20, 9)) },
  ];
  return list.map((d) => ({ ...d, size: d.balances.length }));
}

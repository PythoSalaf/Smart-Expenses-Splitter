import { createExpense } from '/src/expenses.js';
import { computeBalances } from '/src/balances.js';
import { settle } from '/src/settlement/index.js';

const STORE_KEY = 'smart-expense-splitter:v1';
const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' });
const money = (n) => naira.format(n);
const $ = (id) => document.getElementById(id);

let state = loadState();
let memberCounter = 0;
const renderedIds = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.members) && Array.isArray(parsed.expenses)) return parsed;
    }
  } catch { /* storage unavailable or corrupt: start empty */ }
  return { members: [], expenses: [] };
}

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

const nameOf = (id) => state.members.find((m) => m.id === id)?.name ?? 'Unknown';
const isUsed = (id) =>
  state.expenses.some((e) => e.participants.includes(id) || e.paidBy.some((p) => p.memberId === id));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function emptyState(title, hint) {
  return el('div', { class: 'empty' }, el('strong', {}, title), hint);
}

function showError(id, message) {
  const node = $(id);
  node.hidden = !message;
  node.textContent = message || '';
}

function renderMembers() {
  const list = $('member-list');
  list.replaceChildren();
  if (state.members.length === 0) {
    list.append(el('li', { style: 'background:none;padding:0' }, emptyState('No members yet', 'Add the people sharing costs to get started.')));
    return;
  }
  for (const m of state.members) {
    const used = isUsed(m.id);
    list.append(el('li', {},
      m.name,
      el('button', {
        type: 'button', class: 'btn btn-small', disabled: used,
        title: used ? 'Already used in an expense' : `Remove ${m.name}`,
        'aria-label': `Remove ${m.name}`,
        onclick: () => { state.members = state.members.filter((x) => x.id !== m.id); update(); },
      }, 'Remove')));
  }
}

function renderExpenseForm() {
  const payer = $('exp-payer');
  const previous = payer.value;
  payer.replaceChildren(...state.members.map((m) => el('option', { value: m.id }, m.name)));
  if (state.members.some((m) => m.id === previous)) payer.value = previous;

  const checked = new Set([...document.querySelectorAll('#exp-participants input:checked')].map((i) => i.value));
  const box = $('exp-participants');
  box.replaceChildren();
  if (state.members.length === 0) {
    box.append(el('span', { class: 'muted' }, 'Add members first.'));
    return;
  }
  for (const m of state.members) {
    const input = el('input', { type: 'checkbox', value: m.id, checked: checked.has(m.id) || !renderedIds.has(m.id) });
    box.append(el('label', {}, input, m.name));
    renderedIds.add(m.id);
  }
}

function renderExpenses() {
  const box = $('expense-list');
  box.replaceChildren();
  if (state.expenses.length === 0) {
    box.append(emptyState('No expenses recorded', 'Add your first shared cost above.'));
    return;
  }
  const rows = [...state.expenses].reverse().map((e) => el('tr', {},
    el('td', {}, e.description),
    el('td', { class: 'num' }, money(e.amount)),
    el('td', {}, e.paidBy.map((p) => nameOf(p.memberId)).join(', ')),
    el('td', {}, e.participants.map(nameOf).join(', ')),
    el('td', {}, el('button', {
      type: 'button', class: 'btn btn-small', 'aria-label': `Delete ${e.description}`,
      onclick: () => { state.expenses = state.expenses.filter((x) => x.id !== e.id); update(); },
    }, 'Delete'))));
  box.append(el('div', { class: 'table-scroll' }, el('table', {},
    el('thead', {}, el('tr', {},
      el('th', {}, 'Description'), el('th', { class: 'num' }, 'Amount'),
      el('th', {}, 'Paid by'), el('th', {}, 'Shared between'), el('th', {}, ''))),
    el('tbody', {}, ...rows))));
}

function renderBalances() {
  const { rows, totalExpenses } = computeBalances(state.members, state.expenses);
  const summary = $('summary');
  const table = $('balance-table');
  summary.replaceChildren();
  table.replaceChildren();
  summary.append(el('div', { class: 'stat' }, el('b', {}, money(totalExpenses)), el('span', {}, 'Total group expenses')));
  if (rows.length === 0) {
    table.append(emptyState('No balances yet', 'Balances appear once members and expenses exist.'));
    return rows;
  }
  const body = rows.map((r) => el('tr', {},
    el('td', {}, r.name),
    el('td', { class: 'num' }, money(r.paid)),
    el('td', { class: 'num' }, money(r.share)),
    el('td', { class: `num ${r.net > 0.005 ? 'owed' : r.net < -0.005 ? 'owes' : ''}` }, money(r.net)),
    el('td', {}, r.net > 0.005 ? 'Is owed money' : r.net < -0.005 ? 'Owes money' : 'Settled')));
  table.append(el('div', { class: 'table-scroll' }, el('table', {},
    el('thead', {}, el('tr', {},
      el('th', {}, 'Member'), el('th', { class: 'num' }, 'Paid'), el('th', { class: 'num' }, 'Fair share'),
      el('th', { class: 'num' }, 'Net balance'), el('th', {}, 'Status'))),
    el('tbody', {}, ...body))));
  return rows;
}

function renderSettlement(rows) {
  const box = $('settlement');
  box.replaceChildren();
  const { strategy, transfers } = settle(rows, 'greedy'); // FIX 5b: change 'greedy' to 'adaptive'
  if (transfers.length === 0) {
    box.append(emptyState('Nothing to settle', 'Everyone is square, or no expenses have been added.'));
    return;
  }
  const total = transfers.reduce((t, x) => t + x.amount, 0);
  box.append(el('div', { class: 'stats' },
    el('div', { class: 'stat' }, el('b', {}, String(transfers.length)), el('span', {}, 'Suggested transfers')),
    el('div', { class: 'stat' }, el('b', {}, money(total)), el('span', {}, 'Total settled amount')),
    el('div', { class: 'stat' }, el('b', {}, strategy.name), el('span', {}, strategy.label))));
  box.append(el('ul', { class: 'transfers' },
    ...transfers.map((t) => el('li', {}, `${nameOf(t.from)} pays ${nameOf(t.to)} ${money(t.amount)}`))));
  box.append(el('p', { class: 'muted' }, 'Shown for the strategy above; only the exact algorithm guarantees the fewest transfers.'));
}

function update() {
  saveState();
  renderMembers();
  renderExpenseForm();
  renderExpenses();
  renderSettlement(renderBalances());
}

$('member-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('member-name');
  const name = input.value.trim();
  if (!name) return showError('member-error', 'Enter a name before adding a member.');
  showError('member-error', '');
  memberCounter += 1;
  state.members.push({ id: `member-${Date.now().toString(36)}-${memberCounter}`, name });
  input.value = '';
  update();
  input.focus();
});

$('expense-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const amount = Number($('exp-amount').value);
  const payerId = $('exp-payer').value;
  const participants = [...document.querySelectorAll('#exp-participants input:checked')].map((i) => i.value);
  try {
    state.expenses.push(createExpense({
      description: $('exp-desc').value,
      amount,
      paidBy: payerId ? [{ memberId: payerId, amount }] : [],
      participants,
    }));
    showError('expense-error', '');
    $('exp-desc').value = '';
    $('exp-amount').value = '';
    update();
  } catch (error) {
    showError('expense-error', error.message);
  }
});

$('load-demo').addEventListener('click', () => {
  const [ada, chidi, emeka] = ['Ada', 'Chidi', 'Emeka'].map((name, i) => ({ id: `demo-${i + 1}`, name }));
  state = {
    members: [ada, chidi, emeka],
    expenses: [
      createExpense({ description: 'Dinner', amount: 12000, paidBy: [{ memberId: ada.id, amount: 12000 }], participants: [ada.id, chidi.id, emeka.id] }),
      createExpense({ description: 'Airtime top-up (uneven split)', amount: 100, paidBy: [{ memberId: ada.id, amount: 100 }], participants: [ada.id, chidi.id, emeka.id] }),
      // FIX 5a: the Taxi expense lists Chidi twice; make the last id emeka.id
      createExpense({ description: 'Taxi', amount: 9000, paidBy: [{ memberId: chidi.id, amount: 9000 }], participants: [ada.id, chidi.id, chidi.id] }),
    ],
  };
  update();
});

$('reset').addEventListener('click', () => { state = { members: [], expenses: [] }; update(); });

update();

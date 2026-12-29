// Checks the rules behind the team's timeline with a small made-up plan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const rules = readFileSync(process.argv[2] ?? new URL('timeline.html', import.meta.url), 'utf8').match(/<script id="rules">([\s\S]*?)<\/script>/)[1];
const { plan, cardsIn, promptFor } = new Function(`${rules}; return { plan, cardsIn, promptFor };`)();

const card = (id, label, more = {}) => ({ id, title: id, labels: [label], stage: 'M1', closed: null, waiting: 0, ...more });
const read = (issues, links = {}, more = {}) => {
  const closed = new Set(issues.filter((i) => i.closed).map((i) => i.id));
  for (const i of issues) i.waiting ||= (links[i.id] ?? []).filter((id) => !closed.has(id)).length; // GitHub counts the open ones
  return Object.fromEntries(plan({ issues, links, pulls: [], working: [], ...more }).map((c) => [c.id, c]));
};
const ids = (cards) => [...cards].map((c) => c.id).sort();

test('a card can start when everything before it is done', () => {
  const c = read([card('user-service#1', 'back-end', { closed: '2026-12-28T10:00:00Z' }), card('user-service#2', 'back-end')], { 'user-service#2': ['user-service#1'] });
  assert.equal(c['user-service#1'].state, 'done');
  assert.equal(c['user-service#2'].state, 'ready');
});
test('waiting for my own card is not the same as waiting for a teammate', () => {
  const c = read([card('user-service#2', 'back-end'), card('user-service#3', 'back-end'), card('web-app#1', 'web')], { 'user-service#3': ['user-service#2'], 'web-app#1': ['user-service#3'] });
  assert.equal(c['user-service#3'].state, 'later');
  assert.equal(c['web-app#1'].state, 'blocked');
  assert.deepEqual(ids(c['web-app#1'].heldBy), ['user-service#3']);
});
test('a card behind my own blocked card is blocked by the same teammate', () => {
  const c = read([card('user-service#3', 'back-end'), card('web-app#1', 'web'), card('web-app#2', 'web')], { 'web-app#1': ['user-service#3'], 'web-app#2': ['web-app#1'] });
  assert.equal(c['web-app#2'].state, 'blocked');
  assert.deepEqual(ids(c['web-app#2'].heldBy), ['user-service#3']);
  assert.deepEqual(ids(c['user-service#3'].frees), ['web-app#1', 'web-app#2']);
});
test('an open pull request or a column on the board shows that someone works on it', () => {
  const issues = [card('web-app#3', 'web'), card('web-app#4', 'web'), card('web-app#5', 'web'), card('user-service#3', 'back-end')], links = { 'web-app#5': ['user-service#3'] };
  const c = read(issues, links, { pulls: [{ cards: ['web-app#3'] }], working: ['web-app#4', 'web-app#5'] });
  assert.equal(c['web-app#3'].state, 'now');
  assert.equal(c['web-app#4'].state, 'now');
  assert.equal(c['web-app#5'].state, 'blocked', 'started, but it still waits for a teammate');
});
test('a pull request names its cards, also in another repo', () => {
  assert.deepEqual(cardsIn('Closes #5', 'web-app'), ['web-app#5']);
  assert.deepEqual(cardsIn('Part of abderrahmen-org/horizon-infra#34\nfixes #7, see #9', 'feed-service'), ['infra#34', 'feed-service#7']);
  assert.deepEqual(cardsIn(null, 'web-app'), []);
});
test('the person on the card comes first, then the part it belongs to', () => {
  const c = read([card('infra#1', 'web', { login: 'mohamedalizorgui' }), card('mobile-app#1', 'mobile', { login: 'someone-new' }), card('infra#2', 'team'), card('infra#3', 'bug')]);
  assert.deepEqual(['infra#1', 'mobile-app#1', 'infra#2', 'infra#3'].map((id) => c[id].owner), ['Mohamed Z.', 'Mohamed', 'Everyone', 'Nobody yet']);
});
test('two cards that wait for each other do not stop the page', () => {
  const c = read([card('web-app#1', 'web'), card('user-service#1', 'back-end')], { 'web-app#1': ['user-service#1'], 'user-service#1': ['web-app#1'] });
  assert.equal(c['web-app#1'].state, 'blocked');
});
test('GitHub says it waits, but the page does not know for what yet', () => {
  assert.equal(read([card('web-app#1', 'web', { waiting: 1 })])['web-app#1'].state, 'later');
});
test('the prompt of an open card names the card, its picture and the open cards before it', () => {
  const c = read([card('user-service#11', 'back-end', { url: 'https://github.com/x/11' }), card('web-app#6', 'web', { url: 'https://github.com/x/6' })], { 'web-app#6': ['user-service#11'] });
  const text = promptFor(c['web-app#6']);
  for (const part of ['"web-app#6"\nhttps://github.com/x/6', 'Closes #6', 'web-sign-up.png', '- "user-service#11" (Mohamed Z.): https://github.com/x/11']) assert.ok(text.includes(part), part);
  assert.ok(!promptFor(c['user-service#11']).includes('It waits for'));
});
test('the prompt of a finished card only explains it', () => {
  const text = promptFor(read([card('infra#1', 'devops', { closed: '2026-12-28T10:00:00Z' })])['infra#1']);
  assert.match(text, /^Explain a finished card/);
  assert.doesNotMatch(text, /gh issue edit|Closes/);
});

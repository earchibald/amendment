import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, passwordProblems } from '../server/auth.js';
import { extractJson } from '../server/agents.js';

test('a password hash verifies only its own password', async () => {
  const h = await hashPassword('Correct-horse-42!');
  assert.match(h, /^scrypt\$/);
  assert.equal(await verifyPassword('Correct-horse-42!', h), true);
  assert.equal(await verifyPassword('correct-horse-42!', h), false);
  assert.notEqual(h, await hashPassword('Correct-horse-42!'));
});

test('the password policy refuses weak passwords', () => {
  assert.deepEqual(passwordProblems('earchibald', 'Correct-horse-42!', 'earchibald'), []);
  assert.ok(passwordProblems('earchibald', 'short1!').length);
  assert.ok(passwordProblems('earchibald', 'Earchibald-2026').length);
  assert.ok(passwordProblems('earchibald', 'onlylettershere').length);
  assert.ok(passwordProblems('earchibald', '123456789012345').length);
  assert.ok(passwordProblems('earchibald', 'password1234').length);
  assert.ok(passwordProblems('earchibald', 'aaaaaaaaaaa1').length);
  assert.ok(passwordProblems('earchibald', 'Correct-horse-42!', 'Correct-horse-42!').length);
});

test('extractJson finds the first JSON object in agent text', () => {
  assert.deepEqual(extractJson('Here: {"move": 2, "why": "a {brace} in text"} done'), { move: 2, why: 'a {brace} in text' });
  assert.deepEqual(extractJson('```json\n{"a":{"b":1}}\n```'), { a: { b: 1 } });
  assert.equal(extractJson('no json here'), null);
});

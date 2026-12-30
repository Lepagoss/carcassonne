import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { clampLegacySessions } from './clamp-legacy-sessions.mjs';

const db = new DatabaseSync(':memory:');
const now = Date.now(), day = 86400_000, auth = now - 40 * day;
db.exec('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);');
const add = db.prepare('INSERT INTO sessions VALUES (?, ?)');
add.run('legacy', now + day);
assert.deepEqual(clampLegacySessions(db, { apply: true }), { extended: 0, changed: 0 });
db.exec('CREATE TABLE session_issued(token_hash TEXT PRIMARY KEY, authenticated_at INTEGER NOT NULL);');
const issued = db.prepare('INSERT INTO session_issued VALUES (?, ?)');
for (const [id, expires, time] of [
  ['extended', now + 20 * day, auth],
  ['fresh', now + 30 * day, now],
  ['shorter', now - day, now - 2 * day],
  ['alreadyExpired', now - 5 * day, auth],
]) {
  add.run(id, expires); issued.run(id, time);
}
const expiry = id => db.prepare('SELECT expires FROM sessions WHERE token_hash=?').get(id).expires;
assert.deepEqual(clampLegacySessions(db), { extended: 2, changed: 0 });
assert.equal(expiry('extended'), now + 20 * day);
assert.deepEqual(clampLegacySessions(db, { apply: true }), { extended: 2, changed: 2 });
assert.equal(expiry('extended'), auth + 30 * day);
assert.equal(expiry('alreadyExpired'), auth + 30 * day);
assert.equal(expiry('fresh'), now + 30 * day);
assert.equal(expiry('shorter'), now - day);
assert.equal(expiry('legacy'), now + day);
assert.deepEqual(clampLegacySessions(db, { apply: true }), { extended: 0, changed: 0 });
add.run('invalid', now + 1); issued.run('invalid', now + day);
assert.throws(() => clampLegacySessions(db, { apply: true }), /Invalid authentication timestamps/);
assert.equal(expiry('invalid'), now + 1);
db.close();
console.log('Legacy session downgrade guard OK: dry run, clamp only, idempotency, invalid timestamps, no expiry extension.');

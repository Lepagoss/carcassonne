import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// Fail even if someone used git add -f to commit runtime state.
// Never print sensitive paths or their contents to public CI logs.
const ignoredTracked = execFileSync(
  'git', ['ls-files', '-ci', '--exclude-from=.gitignore', '-z'], { cwd: root }
);
assert.equal(ignoredTracked.length, 0,
  'Tracked files violate .gitignore: inspect locally and remove/rotate as needed.');

const isIgnored = path => {
  const { status, error } = spawnSync(
    'git', ['check-ignore', '--no-index', '-q', '--', path], { cwd: root }
  );
  if (error || (status !== 0 && status !== 1)) throw new Error('git check-ignore failed');
  return status === 0;
};
for (const name of [
  '.env', '.env.local', 'online-auth.env', 'online/.env.production',
  'secrets/private.pem', 'id_ed25519', '.rooms/accounts.sqlite',
  'online/.rooms/accounts.sqlite-wal', '.rooms/aaaa.json',
  'rooms/room.json', 'backups/export.json', 'local.db-shm',
  'online/outbox.json', 'node_modules/package/index.js', 'test-results/log.txt'
]) assert.ok(isIgnored(name), 'A synthetic sensitive path is not ignored: ' + name);
for (const name of [
  '.env.example', 'online/.env.example', 'online/compose.yml',
  'online/server.mjs', 'data/tiles-base.js', 'game.html'
]) assert.ok(!isIgnored(name), 'A public project file is unexpectedly ignored: ' + name);

console.log('Repository file guard passed.');

// Run only against an offline, backed-up account database before a downgrade
// to the pre-renewal server. No account IDs, tokens, or emails are printed.
import { DatabaseSync } from 'node:sqlite';
import { statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LEGACY_SESSION_MS = 30 * 86400_000;
export function clampLegacySessions(db, { apply = false } = {}) {
  const hasTable = name => !!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name);
  if (!hasTable('sessions')) throw new Error('Invalid accounts database');
  if (!hasTable('session_issued')) return { extended: 0, changed: 0 };
  db.exec(apply ? 'BEGIN IMMEDIATE' : 'BEGIN');
  try {
    const integrity = db.prepare('PRAGMA quick_check').all();
    if (integrity.length !== 1 || Object.values(integrity[0])[0] !== 'ok') throw new Error('Database integrity check failed');
    const invalid = db.prepare("SELECT COUNT(*) AS n FROM session_issued WHERE typeof(authenticated_at) <> 'integer' OR authenticated_at < 0 OR authenticated_at > ?").get(Date.now()).n;
    if (invalid) throw new Error('Invalid authentication timestamps');
    const extended = db.prepare('SELECT COUNT(*) AS n FROM sessions s JOIN session_issued i USING(token_hash) WHERE s.expires > i.authenticated_at + ?').get(LEGACY_SESSION_MS).n;
    const changed = apply ? db.prepare('UPDATE sessions SET expires = (SELECT authenticated_at + ? FROM session_issued WHERE token_hash = sessions.token_hash) WHERE EXISTS (SELECT 1 FROM session_issued WHERE token_hash = sessions.token_hash AND sessions.expires > authenticated_at + ?)').run(LEGACY_SESSION_MS, LEGACY_SESSION_MS).changes : 0;
    if (apply && changed !== extended) throw new Error('Unexpected updated row count');
    db.exec(apply ? 'COMMIT' : 'ROLLBACK');
    return { extended, changed };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, file, ...rest] = process.argv.slice(2);
  if (!['--check', '--apply'].includes(mode) || !file || rest.length) {
    console.error('Usage: node clamp-legacy-sessions.mjs --check|--apply /path/to/accounts.sqlite');
    process.exitCode = 2;
  } else {
    let db;
    try {
      if (!statSync(file).isFile()) throw new Error('Database file required');
      db = new DatabaseSync(file, { readOnly: mode === '--check' });
      console.log(JSON.stringify(clampLegacySessions(db, { apply: mode === '--apply' })));
    } catch {
      console.error('Session downgrade guard failed; do not start legacy server.');
      process.exitCode = 1;
    } finally { db?.close(); }
  }
}

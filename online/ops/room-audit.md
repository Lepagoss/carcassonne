# Offline room storage (Node 24)

Use a frozen snapshot or a stopped server. Run one operator process with
private, trusted directories. Keep the output parent outside the source and
outside web roots. Room JSON is sensitive. No network or account DB access.

1. Run `node online/ops/room-audit.mjs ROOMS`. This is the default read-only
   report. Review invalid files and skipped nonregular entries before copying.
   The report checks basic metadata only. Remaining file slots use the 500
   limit. Creation bytes use 256 MiB minus 32 MiB reserve. Zero remaining
   creation bytes can also mean exact equality at the admission threshold.
   These are application counters, not filesystem free space.
2. Run `node online/ops/room-audit.mjs ROOMS --archive PRIVATE_PARENT`.
   Only room JSON at least 14 days past updated is copied. Save directory and
   manifestSha256 separately in a trusted record. No candidates means no archive
   and a nonzero exit. Keep the original snapshot and a separate SQLite backup.
3. Run `node online/ops/room-audit.mjs ARCHIVE --verify SHA256` after transfer.
4. Run `node online/ops/room-audit.mjs ARCHIVE --restore ISOLATED_PARENT SHA256`.
   Compare returned count and recovered files with the snapshot. The drill
   restores bytes only. Expired matches remain expired. Never point a live
   server at drill output or merge it over current rooms.

Copies are flushed and reread before a same-parent directory rename. Ignore
.partial-* directories after interruption. Verify again after a power loss.
A failed drill needs no server rollback. Retain originals and retry from a
known-good snapshot. No command frees quota or removes files. Moving originals
out of service would require separate approval and a persistent room ID index
to prevent old rematch references from recreating rooms.

Run `node online/smoke.mjs` for a local 71-turn fixture and corruption drill.

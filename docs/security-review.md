# Private beta threat model and release gates

The game uses a small single-node VPS shared with other services. Treat every browser, client command, invitation link and network connection as untrusted. Do not expose the upstream container port directly. Production deployment requires a separate approval after reviewing this branch.

| Threat | Current control | Remaining work |
|---|---|---|
| Forged Telegram identity | Authorization code + PKCE, one-use random state bound to a Secure HttpOnly cookie; only fixed Telegram endpoints; RS256, JWKS, issuer, audience, expiry and subject checked | Real-provider acceptance with BotFather; monitor provider errors/key changes |
| Stolen or reused email link | Random 256-bit token, hash persisted, 15-minute expiration, single successful consumption; user-visible confirmation, rate limits, no query-string email token | Verify actual mail delivery and domain; sender SPF/DKIM/DMARC; phishing protections and account recovery policy |
| Account linking abuse | Recent sign-in required, exact initiating session binding, no automatic account merging, no overwriting an existing identity | Reviewed identity replacement/recovery after BOTH providers lost; do not allow support to bypass verification |
| Stolen session | HttpOnly/Secure/host-only cookie, SameSite=Lax, hashed token, 30-day idle expiry, daily rolling renewal, 180-day absolute expiry, cap eight sessions, rotation after linking, logout on all devices | Shorter idle timeout if needed; device list, suspicious sign-in notifications; independent security review |
| Stealing a room invite | Random token, hash at rest; account-bound seats also require the owner's authenticated session; rotating token for rejoin | Guest links remain bearer credentials until claimed; educate users not to share personal invitations |
| Client cheating | Server-authoritative tile placement, ownership, revision/collision checks, replay protection, hidden future deck, capped XP; casual rooms do not affect Elo | Ranked matchmaking, collusion detection, server-enforced clocks and disconnect rules before competitive mode |
| Admin compromise | Verified allowlisted identity + independent high-entropy secret, per-account and IP rate limits, read-only aggregate metrics | Dedicated admin MFA, audit log and least-privilege operational console; no destructive admin actions in beta |
| Injection (SQL/XSS/CSRF) | Prepared SQLite statements, strict types/body limits, DOM textContent for untrusted names, CSP, exact configured origin on state-changing auth operations | Independent dynamic review; maintain regression tests |
| Spam/cost/resource exhaustion | In-process global, IP and account quotas, bounded concurrent requests, public room quotas, 10k-account beta ceiling, provider timeouts, container CPU/RAM limits | Persistent rate limits / edge throttling, email provider budget limits, upstream anti-DDoS protection; application limits alone cannot stop network-level DDoS |
| Secret or database leak | Runtime-only bot/mail/admin secrets; hashed session/seat/link tokens; SQLite file restricted to service user; no public records or private names in admin dashboard | Encrypted off-host backups and restore drill; documented secret rotation, retention and deletion, privacy notice |
| Broken deploy / VPN collateral | Separate game containers and reverse proxy, no changes to VPN, stage branch and tests before release | Snapshot database, canary, backup restore and rollback checks; never restart shared host for routine game deployments |

## Before real registrations
1. Agree on stable HTTPS origin/domain; configure BotFather Login Widget and sender domain with TLS. Store secrets outside GitHub; never paste credentials into public issues.
2. Run real Telegram login and verify email delivery; link both to one account and recover from a clean browser. Test invalid link, expired link, wrong session, account conflict, all-device logout, unauthorized seat access, and admin permissions.
3. Keep signup limited to trusted testers until privacy/retention, support and incident procedures, backups, monitoring and upstream protection are ready. Verify restore and rollback without affecting unrelated VPS services.
4. Never treat passing unit/browser tests as proof against all security flaws. These are engineering controls for a private beta, not a penetration-test certification.

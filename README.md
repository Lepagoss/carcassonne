# Digital Carcassonne

Browser-based Carcassonne for 2–5 players. Venu is index.html the original catalogue is `tile-preview.html`; local pass-and-play is `game.html`. Online mode is served by the included Node server, opening the lobby at `/`.

## Run locally
Requires Node 24 (no application package installation).

```sh
node online/server.mjs
```

Open http://127.0.0.1:8080. See [online README](online/README.md), [system design](docs/system-design.md), [security](docs/online-security.md), and [product shell](docs/product-beta.md).

Private rooms work without registration. Account registration, open lobbies, and admin metrics require explicit mail/account configuration; do not enable production auth with test mode. Never commit credentials or stored room files.

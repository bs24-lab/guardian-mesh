# Guardian Mesh Preview Guide

This note answers one practical question:

How do I see the current Guardian Mesh version right now?

## Recommended Path

Use the production-like local preview path:

```bash
npm install
npm run demo:preview
```

Open:

- [http://127.0.0.1:4174](http://127.0.0.1:4174)

This path:

- prepares the canonical sample runs
- builds the dashboard
- starts a local preview server with the replay API enabled

It is the simplest current way to inspect the MVP without relying on the live
dev workflow.

## Developer Path

If you want the Vite dev server instead:

```bash
npm install
npm run demo:prepare
npm run demo:dashboard
```

Open:

- [http://127.0.0.1:4173](http://127.0.0.1:4173)

Use this path when you want the faster edit-refresh workflow.

## System Ready Signals

The system is ready when:

- the browser opens the dashboard shell
- `Sample Runs` shows `allow`, `quarantine`, and `block`
- the God View appears for a selected run
- the replay timeline loads without an API error

## If Localhost Fails

If `http://localhost:4173` or `http://localhost:4174` does not open reliably,
use the explicit loopback URLs instead:

- [http://127.0.0.1:4173](http://127.0.0.1:4173)
- [http://127.0.0.1:4174](http://127.0.0.1:4174)

Guardian Mesh now binds the dashboard explicitly to `127.0.0.1`.

## If The Port Is Busy

The dashboard now uses strict ports so it fails loudly instead of silently
moving to another URL.

Current ports:

- dev server: `4173`
- preview server: `4174`

If start-up fails because the port is already in use:

1. close any older Guardian Mesh dashboard window or terminal still serving the dashboard
2. rerun the same command

## What This Preview Is

The preview is still local and prototype-level:

- it reads local replay files from `runtime/replay`
- it is not a hosted deployment
- it is not a public live environment
- it does not require live OpenClaw integration

## Optional Next Step

After the dashboard is open, you can create a fresh host-runtime style run with:

```bash
npm run openclaw:local-example
```

Then refresh the dashboard and inspect the newest host-runtime wedge replay.

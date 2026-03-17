# Dashboard App

This app will become the local Guardian Mesh operator UI.

For the current MVP, it already renders replayable runs, the God View, and the
current boundary-inspection surface.

Useful local commands:

- `npm run demo:dashboard`
  Opens the Vite dev server at [http://127.0.0.1:4173](http://127.0.0.1:4173)
- `npm run demo:preview`
  Builds and serves the production-like local preview at
  [http://127.0.0.1:4174](http://127.0.0.1:4174)

The preview server keeps the local replay API enabled, so the built dashboard
can still read runs from `runtime/replay`.

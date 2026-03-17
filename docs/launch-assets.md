# Guardian Mesh Launch Assets

This note is for preparing screenshots and other lightweight launch assets from
the current MVP.

It focuses on what is strongest to capture today.

## Best Runs For Launch Assets

Use these runs first:

1. canonical `quarantine`
2. canonical `block`
3. host-runtime `forwarded`
4. host-runtime `withheld`
5. finding-detail view with `Origin Trace`

The canonical `allow` run is still useful, but it works best as a comparison
state rather than the main hero.

## Best Screenshot States

If you only capture four states, use these:

1. canonical `quarantine` as the main repo screenshot
2. host-runtime `withheld` as the main guarded-boundary screenshot
3. host-runtime `forwarded` as the passthrough comparison screenshot
4. a finding detail panel with `Origin Trace`

## Commands To Produce The Best Assets

Canonical sample set:

```bash
npm run demo:prepare
npm run demo:dashboard
```

Host-runtime forwarded:

```bash
npm run openclaw:local-example -- --scenario allow --mode fast
```

Host-runtime withheld:

```bash
npm run openclaw:local-example -- --scenario quarantine --mode balanced
```

Optional denied host-runtime variant:

```bash
npm run openclaw:local-example -- --scenario block --mode fast
```

## Strongest UI States To Capture

### Hero screenshot

The strongest current hero shot should contain:

- the dashboard header
- the `Sample Runs` section
- the `Boundary Run Summary`
- the top of the `God View Boundary Map`
- one selected run that is either canonical `quarantine` or host-runtime
  `withheld`

Why:

- it makes the product look visual and real
- it shows Guardian Mesh as a boundary, not just a log table
- it surfaces both the product story and the MVP seriousness

### Strongest God View moments

Best playback moments:

1. `Policy Decision`
2. `Boundary Decision Prepared`
3. `Boundary Response Returned`

Best selected nodes:

1. execution node on a host-runtime `withheld` run
2. execution node on a host-runtime `forwarded` run
3. finding node with `Origin Trace`

### Best host-runtime screenshot

Use the newest host-runtime `withheld` run after:

```bash
npm run openclaw:local-example -- --scenario quarantine --mode balanced
```

Best composition:

- `Boundary Run Summary`
- `Boundary Outcome`
- the top of the `God View Boundary Map`
- visible `withheld` / `guarded_local` semantics

### Best God View screenshot

Use canonical `quarantine` or host-runtime `withheld`, paused on:

- `Boundary Decision Prepared`
- or `Boundary Response Returned`

Best composition:

- playback controls visible
- current event visible
- main path highlighted through policy and execution

### Best Origin Trace screenshot

Use a suspicious run with one finding selected and keep these visible together:

- finding card with `Origin Trace`
- God View detail panel
- source or segment context where visible

### Best forwarded vs withheld comparison

Capture two adjacent states:

1. host-runtime `forwarded` after `--scenario allow --mode fast`
2. host-runtime `withheld` after `--scenario quarantine --mode balanced`

Best comparison points:

- `request disposition`
- `response mode`
- `forwarding`
- `returned response kind`

### Strongest side-panel states

Use the detail panel or outcome area when it shows:

- request disposition
- response mode
- forwarding behavior
- returned response kind
- Origin Trace

## Recommended Screenshot Sequence

1. dashboard overview with canonical sample set visible
2. canonical `quarantine` run with God View visible
3. canonical `block` run with findings and boundary outcome visible
4. host-runtime `forwarded` run showing passthrough behavior
5. host-runtime `withheld` run showing guarded local response behavior
6. finding detail panel showing `Origin Trace`

## Asset Guidance

Prefer screenshots that show:

- the system deciding
- the system returning something different because of the boundary
- the source of harm being visible
- host-runtime wedge behavior, not only fixture demos

Avoid screenshots that only show:

- empty runs
- raw replay tables without the God View
- isolated cards without the boundary context

## Honest Caption Guidance

Good caption framing:

- "Visual boundary inspection for AI Context Security"
- "Replayable allow, quarantine, and block paths"
- "Host-runtime wedge showing forwarded vs withheld behavior"
- "Origin Trace for immediate source-of-harm context"

Avoid captions that imply:

- full production proxying
- complete OpenClaw integration
- complete AI security coverage

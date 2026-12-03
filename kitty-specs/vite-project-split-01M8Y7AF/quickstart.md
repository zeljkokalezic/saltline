# Quickstart: Saltline Vite project

## One-time setup

```bash
# Node via nvm (per-user), version pinned in .nvmrc
nvm install          # reads .nvmrc
nvm use

npm ci --ignore-scripts
npx playwright install chromium
```

## Daily use

```bash
npm run dev          # play at the printed localhost URL
npm run build        # static site in dist/
npm run preview      # serve dist/
```

## Before handing off any change (charter SALT-001)

```bash
npm run check        # build + fidelity tests + headless boot check
```

Then playtest (SALT-002). Handy URLs:

- `?autostart=1` — skip the title screen
- `?seed=4207` — fixed world seed
- `?noaudio=1` — mute
- `?q=<preset>` — force a quality preset
- `?bench=1` (or `#bench`) — built-in benchmark overlay; a bare `?bench` does not enable it

## Frame-rate comparison against the original (owner, real GPU)

```bash
npm run bench        # capture (c27501f) vs. build, 3 runs each, PASS/FAIL
```

## The original capture

```bash
git show c27501f:index.html > /tmp/saltline-original.html
```

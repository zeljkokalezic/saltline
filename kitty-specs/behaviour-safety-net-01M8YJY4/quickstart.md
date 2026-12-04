# Quickstart: behaviour safety net

```bash
nvm use
npm ci --ignore-scripts
npx playwright install chromium
```

There is no commit hook to install: commits run no checks. After committing,
run the comparison checks as a suggested step (no CI, nothing automatic):

```bash
npm run check                # build + lint + unit + boot + screenshots + replays
```

Faster loops while working:

```bash
npm run check:visual         # look only
npm run check:replay         # play only
npm run format               # fix formatting
```

When a change is MEANT to alter the look or play (reviewed first):

```bash
npm run test:refresh         # rewrites reference images and replay expectations
git diff tests/replays tests/visual   # review before committing
```

Reading failures: screenshot failures leave actual/expected/diff images in
`test-results/`; replay failures list `path: expected X, got Y`.

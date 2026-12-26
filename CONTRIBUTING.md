# Contributing

1. `npm install`, then `npm run dev` and open the printed localhost address.
2. Physics goes in `src/physics` and game rules in `src/game`, both pure and covered by tests in `tests/`. Canvas and DOM code stays thin.
3. Every new number needs a source or a `model` label, in the code comment and in the level's notes. Explain it in `docs/PHYSICS.md` or `docs/HISTORY.md`.
4. If you change a physics constant or a level, run `npm test`: the level tests re-solve every level and tell you which star thresholds moved.
5. Before pushing, run `npm run check` (types, lint, formatting, unit tests with coverage thresholds) and `npm run test:e2e` (builds and runs the browser tests).
6. Write in plain words, in comments and in the interface. Never state a theory as fact.

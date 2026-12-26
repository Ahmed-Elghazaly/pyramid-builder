# Architecture

Seked is a static web app: TypeScript, Canvas 2D and plain DOM, no framework and no runtime dependencies. It builds to about 60 kB of JavaScript.

```
src/
  physics/   pure simulation: friction, haulers, paths, sledge dynamics, ramps, levers, capstan
  game/      levels, evaluation, scoring, solver, text, progress, playback
  render/    canvas drawing: haul scene, lever scene, force chart, figures, camera
  ui/        DOM wiring: App, small DOM helpers
  main.ts
```

The layers only depend downwards: `ui → render → game → physics`. Everything in `physics/` and `game/` is pure and runs in Node, which is how the unit tests and the level solver use it.

## A haul, from button to animation

1. **Design.** The panel edits a `HaulDesign` (crew, surface, water, ramp run, where the crew walks). Controls a level does not offer fall back to that level's fixed values (`designSurface`, `designRun` and friends).
2. **Evaluate.** `evaluateHaul` builds the route (`rampPath`), checks the budgets (`haulProblems`), and runs `simulateHaul` once, in full, at a fixed 1/60 s step. It returns samples every 0.25 s, the outcome, the score and stars, and, for a failure, a `Diagnosis`: the pull needed where it stopped against the pull the crew had there.
3. **Explain.** `describeHaul` turns that into plain sentences with the numbers.
4. **Play back.** The animation does not simulate anything: it interpolates the recorded samples (`sampleAt`) at a playback rate chosen so a long haul fits about 12 seconds. With reduced motion it jumps to the end.
5. **Chart.** `forceProfile` works out, directly from the physics with no simulation, the pull needed to start and to keep sliding at every point, and the crew's standstill pull; the chart draws the haul's actual rope tension over it.

Because playback is a recording, the picture, the numbers in the result card and the score always agree.

## Levers

`analyzeLever` is static: moments, stress, lift per stroke and strokes are closed-form. `evaluateLever` adds the level's stroke limit. The lever scene animates strokes from those numbers: which end, how far it lifts, the shim stacks, and a snapping lever if the timber would fail.

## Stars come from a solver

Star thresholds are numbers in `levels.ts`, but they are not guesses. `game/solver.ts` searches every allowed design (every surface, water step, ramp step, crew position and, by binary search, crew size; for levers, every combination of the five controls). The tests require that three stars sit exactly at the best possible crew, or within 2% of the best hauler-minutes, and that the best design really earns three stars in play. Change a physics constant and the tests say which levels need new thresholds.

## Drawing

- **True scale.** `fitView` and `followView` use the same scale on both axes, so a 20% slope looks like one. Before a haul the camera shows the whole route; during and after it follows the sledge, at most 34 m across.
- **World units.** Scenes draw in metres with y up (a flipped canvas transform); text and the free-body diagram are drawn afterwards in screen pixels, so they are never upside down.
- **The free-body diagram** draws weight, normal force, friction and rope tension from the current sample, all to one scale, labelled in kN.

## Running in a sandboxed frame

The demo page runs inside a host's sandboxed iframe. Two things matter there, and the browser tests check both:

- **No `<form>`.** A frame without `allow-forms` blocks form submission, so a submit button silently does nothing. The Run button is a plain button, and Enter in a number box is handled by a key listener.
- **Storage may throw.** `browserStore()` returns `null` when touching `localStorage` throws, and progress is then simply not kept.

`npm run build:artifact` also drops the page's own Content-Security-Policy, since the host applies its own, and leaves the code unminified so it can be read.

## Accessibility

- Every control is a native input with a label; sliders have a matching number box for exact values and typing.
- The scene canvas has a live text description, results go to a polite live region, and the result card repeats everything the animation shows.
- Free-body arrows carry text labels, not just colours; evidence, theory and model badges carry words.
- Touch targets are at least 40 px; the layout stacks on narrow screens and scrolls the scene into view when you press the button.
- `prefers-reduced-motion` skips the animation and shows the result at once.

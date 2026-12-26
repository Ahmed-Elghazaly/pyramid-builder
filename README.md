# Seked

**A physics puzzle about raising the stones of a pyramid the way ancient Egyptian builders might have.** Drag a 2.5-tonne block across sand, wet the sand like the man in Djehutihotep's tomb painting, build a ramp within a budget of rubble, put your crew on the Hatnub staircases, lever a block up a course as Herodotus described, and haul a 39-tonne granite beam for the King's Chamber.

![Hauling a block up a ramp: 36 haulers on the slope, a free-body diagram on the sledge and a chart of the forces along the route](docs/images/hero.jpg)

The physics is real and the history is honest. Friction comes from laboratory measurements, haulers have muscles and feet that slip, levers bend and snap, and a rope round a post obeys the capstan equation. Every fact in the game is labelled **evidence**, **theory** or **model**, with its source.

|                                                                                  |                                                                                                |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ![Wetted sand: 26 haulers manage the block at 4.5% water](docs/images/water.jpg) | ![Levering a block up a course with shims, partway through 16 strokes](docs/images/levers.jpg) |
| ![The Hatnub ramp with the crew on the staircases](docs/images/hatnub.jpg)       | ![A 39-tonne granite beam on a long ramp, with 256 haulers](docs/images/granite.jpg)           |

**Try it:** [live site](https://ahmed-elghazaly.github.io/pyramid-builder/) · run it locally (below) · or deploy your own copy to GitHub Pages with the included workflow.

---

## Contents

- [The levels](#the-levels)
- [How to play](#how-to-play)
- [Quick start](#quick-start)
- [How the physics works, in one minute](#how-the-physics-works-in-one-minute)
- [Accuracy: what is known, and what is a guess](#accuracy-what-is-known-and-what-is-a-guess)
- [Engineering highlights](#engineering-highlights)
- [Tech stack and why](#tech-stack-and-why)
- [Project layout](#project-layout)
- [Scripts](#scripts)
- [Testing](#testing)
- [Browser support](#browser-support)
- [Accessibility](#accessibility)
- [Limitations and ideas](#limitations-and-ideas)
- [Licence](#licence)

Deep dives: [Physics](docs/PHYSICS.md) · [History and sources](docs/HISTORY.md) · [Architecture](docs/ARCHITECTURE.md)

---

## The levels

| #   | Level                          | Based on                                         | What you learn                                                            |
| --- | ------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------- |
| 1   | Breaking ground                | Core blocks quarried on the Giza plateau         | Starting a sledge takes far more force than keeping it moving             |
| 2   | The water pourer               | Djehutihotep's tomb painting; Fall et al. (2014) | A little water makes sand stiffer and slipperier; too much undoes it      |
| 3   | From the harbour               | Merer's logbook: Tura limestone shipped to Giza  | The smallest crew is not the cheapest: haulers × minutes has an optimum   |
| 4   | Up the ramp                    | Construction ramps of rubble and mudbrick        | Fill grows with length, force with slope: find the window                 |
| 5   | The Hatnub stairs              | The staircase ramp at the Hatnub quarry (2018)   | Firm footing beats loose fill; a fixed post loses more than half the pull |
| 6   | Step by step                   | Herodotus, Histories 2.125                       | Levers trade force for distance, until the timber snaps                   |
| 7   | Granite for the King's Chamber | The 25–80 tonne granite beams                    | Everything at once                                                        |
| ∞   | Workshop                       | Your own ideas                                   | Every control open, nothing scored                                        |

Each level has a story, a goal, a hint after two failed tries, and a lesson once you succeed. Stars reward the most efficient answer, and the thresholds are set by a solver that searched every possible design, so three stars is always reachable and always the best there is.

## How to play

1. Read the goal and set the controls: haulers, the surface under the runners, water in the sand, the ramp's length, where the crew walks, or the levers.
2. Press **Haul** (or **Lever it up**) and watch. The camera follows the sledge; the free-body diagram shows weight, normal force, friction and rope tension to scale.
3. If it fails, the result says exactly why, with the numbers: "To start it needs 22.9 kN; your 40 haulers can give 14.1 kN standing still."
4. The chart under the scene shows, along the route, the pull needed to start, the pull needed to keep sliding, what your crew can give, and what the rope actually did.

![A failed haul: "It won't budge", with the forces that decided it](docs/images/stuck.jpg)

## Quick start

```sh
npm install
npm run dev
```

Then open the printed localhost address. There are no runtime dependencies and nothing is fetched from anywhere else.

## How the physics works, in one minute

- **The sledge** moves along a route of straight segments under Newton's second law: rope tension, the weight's component along the slope, and Coulomb friction with separate **starting** and **sliding** coefficients. A stuck sledge stays stuck until the pull beats static friction; a sliding one never gets pushed backwards by friction. Fixed step of 1/60 s, checked against energy conservation and closed-form speeds.
- **Friction** on sand follows the measurements of Fall et al. (_Phys. Rev. Lett._ 112, 175502, 2014): sliding friction falls about 40% to a best of 0.30 near 5% water, then rises again. Timber trackways use handbook wood-on-wood values.
- **Haulers** have a force–velocity line (500 N standing still, nothing at 2 m/s) and feet that slip on loose ground. Walking uphill they spend part of their push lifting themselves. On a staircase their feet cannot slip.
- **A rope round a fixed post** follows the capstan equation: e^(μφ) between the two sides, so pulling through half a turn loses 61%.
- **Levers** balance moments about the fulcrum, including the beam's own weight; the timber's bending stress is 6M/(bd²); each stroke lifts the tip by the men's stroke times the arm ratio.
- **Gravity** is 9.793 m/s², the WGS 84 value at Giza's latitude.

Every number and its source: [docs/PHYSICS.md](docs/PHYSICS.md).

## Accuracy: what is known, and what is a guess

Nobody knows exactly how the Great Pyramid was built, and the game never pretends to. Under **What we know** each level lists its facts with a label:

- **Evidence:** Hatnub's staircase ramp, 20% or steeper, dated to Khufu; Merer's logbook of Tura limestone shipped to Giza; the 172 haulers and the water pourer in Djehutihotep's painting; the Great Pyramid's 280 × 440 cubits and seked of 5½ palms.
- **Theory:** why the man pours water; how the Hatnub posts were used; the shape of the Great Pyramid's ramps; whether Herodotus' levers were real.
- **Model:** the numbers the game had to choose, such as a hauler's strength or a cedar beam's safe stress.

The physics also gives honest answers to popular claims. A rope turned round a fixed post cannot multiply pulling force, only holding force. And with this model's haulers, 172 men could not keep a 58-tonne statue moving on a wet timber track; either friction was lower, they pulled harder in short bursts, or the painting does not show an exact head count. See [docs/HISTORY.md](docs/HISTORY.md).

## Engineering highlights

- **Solver-checked levels.** `src/game/solver.ts` searches every allowed design for each level (every surface, water step, ramp step, crew position and, by binary search, crew size; for levers every combination of five controls). Tests require three stars to sit exactly at that optimum, and fail if a physics change moves it.
- **Physics tests against closed forms.** The smallest crew equals ⌈μ_s m g / per-man pull⌉ exactly; steady speed matches v = v_max(1 − R/(nF₀)) to three decimals; rope work equals potential energy + friction heat + kinetic energy within 1%.
- **A friction curve that cannot lie.** Monotone cubic interpolation (Fritsch–Carlson) passes through the measured points without ever dipping below the measured minimum.
- **One simulation, many views.** A haul is simulated once; the animation, the free-body diagram, the chart and the result card all read the same recording, so they can never disagree.
- **Built for sandboxed frames.** The browser tests caught that a frame without `allow-forms` silently blocks a form's submit button, so the app uses no form. Storage that throws is handled, and the host's live-reload hook keeps your settings across a republish.
- **True scale.** No vertical exaggeration: a 20% slope looks like one.

## Tech stack and why

| Choice                        | Why                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| TypeScript, strict            | The physics has many units and edge cases; `noUncheckedIndexedAccess` catches a lot |
| No framework                  | The interface is one panel and two canvases; about 60 kB of JavaScript in all       |
| Canvas 2D                     | Side-view drawing at true scale, crisp at any pixel ratio                           |
| Vite                          | Fast dev server, and a second build mode for the sandboxed preview                  |
| Vitest + Playwright           | Pure physics in Node; the real app in Chromium, including on a phone and in a frame |
| ESLint (strict, type-checked) | Consistency and fewer bugs                                                          |

## Project layout

```
src/physics/   friction, haulers, capstan, paths, sledge dynamics, ramps, levers, constants
src/game/      levels, evaluation, solver, scoring, text, progress, playback, saved settings
src/render/    haul scene, lever scene, force chart, figures, camera
src/ui/        App and DOM helpers
tests/         unit tests (physics, levels, game, render helpers)
e2e/           Playwright browser tests
docs/          physics, history, architecture, screenshots
scripts/       screenshot script for this README
```

## Scripts

| Command                  | What it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `npm run dev`            | Dev server                                                                   |
| `npm run build`          | Production build in `dist/`                                                  |
| `npm run build:artifact` | Readable build in `dist-artifact/` for a sandboxed host frame                |
| `npm run check`          | Types, lint, formatting and unit tests with coverage thresholds (CI runs it) |
| `npm test`               | Unit tests                                                                   |
| `npm run test:e2e`       | Builds the app and runs the Playwright tests                                 |

## Testing

- **90 unit tests**, 99% line coverage of the physics and game code (thresholds enforced: 95% lines, 90% branches).
- **12 browser tests** in Chromium: every level loads and runs with no console errors and no outside requests; levels 1, 2, 4, 5 and 6 are won and lost on purpose and the explanations checked; progress survives a reload; the keyboard alone can play; hints appear; help opens; the app works in a sandboxed frame with storage blocked; the animation and replay work; and on a phone-sized touch screen the layout fits and a level can be won by tapping.

Set `CHROMIUM_PATH` to use an installed Chromium instead of Playwright's download.

## Browser support

Any current browser with Canvas 2D and ES2022 modules. It was tested in Chromium (desktop and phone emulation). Safari and Firefox were not tested by hand.

## Accessibility

Native, labelled controls with number boxes beside every slider; a live text description of the scene; results in a polite live region; text labels on every force arrow and badge; 40 px touch targets; and `prefers-reduced-motion` skips the animation. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#accessibility).

## Limitations and ideas

- Haulers are the least certain inputs. The game uses one simple, moderate model; a "strength" setting in the workshop would let you test other assumptions.
- Ropes never break and any number of men can share one. A rope-strength limit would make the granite level harder and more realistic.
- Only straight ramps. A spiral or zigzag ramp mode, and a full-pyramid "scale it up" estimate of crews and years, are natural next steps.
- No sound yet.

## Licence

MIT, see [LICENSE](LICENSE). Third-party facts and quotations are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

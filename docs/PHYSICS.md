# The physics

Seked's rule is simple: every number is either measured, with a source, or a model assumption, labelled as one. This page lists all of them and shows how the game uses them. The code is in [`src/physics`](../src/physics); every formula here has a unit test in [`tests/`](../tests).

## Contents

- [Units and gravity](#units-and-gravity)
- [The sledge: Newton's second law along a route](#the-sledge-newtons-second-law-along-a-route)
- [Friction](#friction)
- [The haulers](#the-haulers)
- [How fast a haul goes, and the cheapest crew](#how-fast-a-haul-goes-and-the-cheapest-crew)
- [Ramps and the seked](#ramps-and-the-seked)
- [Staircases and posts (Hatnub)](#staircases-and-posts-hatnub)
- [Levers and shims (Herodotus)](#levers-and-shims-herodotus)
- [Stones and timber](#stones-and-timber)
- [What the model leaves out](#what-the-model-leaves-out)
- [How the tests check it](#how-the-tests-check-it)

## Units and gravity

SI units throughout: metres, kilograms, seconds, newtons. Forces are shown in kilonewtons (1 kN is roughly the weight of 102 kg).

Gravity is not the textbook 9.81 m/s². It is the WGS 84 normal gravity at the latitude of Giza (29.98° N), from Somigliana's formula:

g(φ) = 9.7803253359 × (1 + 0.00193185265241 sin²φ) / √(1 − 0.00669437999013 sin²φ) ≈ **9.793 m/s²**

The difference is 0.2%, smaller than any other uncertainty here, but there is no reason to use the wrong value.

## The sledge: Newton's second law along a route

A route is a chain of straight segments: a flat approach, a ramp, a level platform at the top. The sledge's position is its distance s along the route. Along the route, with θ the slope at s, m the block plus sledge, and T the rope tension:

- weight along the slope, pulling back: m g sin θ
- normal force: N = m g cos θ
- friction: at most μ_s N while stuck; exactly μ_k N against the motion while sliding

So m a = T − m g sin θ − friction.

**Sticking is handled properly.** A sledge at rest stays at rest while |T − m g sin θ| ≤ μ_s N. Once moving it slides with μ_k. If a step would carry the speed through zero, the sledge stops there instead and becomes stuck again, so friction never pushes a sledge backwards. Because the crew's pull at a standstill depends only on where the sledge is, a sledge that sticks and cannot restart will never move again; the simulation ends there with _cannot start_ (it never moved) or _stalled_.

**Integration** is semi-implicit Euler with a fixed step of 1/60 s, the same in play and in the solver that sets the star thresholds, so a result can never differ between the two. The tests check that the rope's work equals potential energy gained plus heat lost to friction plus kinetic energy to within 1%, and that the steady speed matches the closed-form value below.

**The crew walks ahead.** The middle of the crew is taken to be 8 m ahead of the sledge, and their pull depends on the slope _they_ stand on. So a crew reaches the foot of a ramp, and loses pull, before the sledge does. That is real, and it is why a crew that can drag a block on the flat sometimes stalls it just short of the ramp.

## Friction

Wooden sledge runners on each surface:

| Surface                 | Start (μ_s) | Sliding (μ_k) | Status                 | Source                                                                                                                                                                                                           |
| ----------------------- | ----------- | ------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dry sand                | 0.85        | 0.50          | measured trend, fitted | Fall et al. 2014 (below)                                                                                                                                                                                         |
| Sand at 5% water        | 0.33        | 0.30          | measured trend, fitted | Fall et al. 2014                                                                                                                                                                                                 |
| Timber trackway, dry    | 0.45        | 0.35          | handbook               | wood on wood, typically 0.25–0.5                                                                                                                                                                                 |
| Timber trackway, wetted | 0.25        | 0.20          | handbook               | wet wood on wood about 0.2; a test at Karnak (three men, one tonne, wetted stone) implies about 0.2 too ([Edwards 2003](https://bpb-us-w2.wpmucdn.com/people.smu.edu/dist/4/562/files/2023/08/Edwards_2003.pdf)) |

### Wet sand

A. Fall et al., "Sliding friction on wet and dry sand", _Physical Review Letters_ **112**, 175502 (2014), [doi:10.1103/PhysRevLett.112.175502](https://doi.org/10.1103/PhysRevLett.112.175502). They pulled a small sled over sand mixed with water and found:

- on their polydisperse standard sand the sliding friction coefficient fell by about 40%, to an optimum of about 0.3 near 5% water (other sands fell by 26% and 10%);
- the force to start the sled fell by up to 70%, because dry sand heaps up in front of it;
- above about 5% the capillary bridges between grains merge, the sand softens and friction rises again.

The game's curve passes through those numbers. Between them it uses monotone cubic interpolation (Fritsch–Carlson), which cannot overshoot, so it never invents a minimum lower than the measured one:

| Water, % by volume | 0    | 1    | 2    | 3    | 4    | **5**    | 6    | 8    | 10   | 12   |
| ------------------ | ---- | ---- | ---- | ---- | ---- | -------- | ---- | ---- | ---- | ---- |
| μ_k                | 0.50 | 0.43 | 0.37 | 0.33 | 0.31 | **0.30** | 0.31 | 0.35 | 0.40 | 0.45 |

Static friction is μ_k times a ratio that falls from 1.7 (dry, heaping) to 1.1 at 3% water and stays there. That makes the start force fall by 61% from dry to 5%, inside the paper's "up to 70%".

**Honest limits.** The paper's sled was small and light (about 2,500 Pa on the sand; the authors estimate Egyptian loads at about 10,000 Pa, the same order). The values above 5% water only keep the paper's trend; they are not a fit to data. A real hauling track would also be compacted by use.

## The haulers

The least certain inputs in the game, so they are deliberately simple and moderate.

- **Mass:** 60 kg.
- **Muscle:** a force–velocity line, 500 N standing still (a hard lean into the rope), falling to zero at 2 m/s. At a steady 0.5 m/s that is 375 N.
- **Grip:** bare feet slip when the push along the ground exceeds μ_foot × body weight × cos α. μ_foot = 0.6 on loose sand or ramp fill, 0.7 on firm ground. On a staircase the steps take the push, so there is no grip limit.
- **Slope:** walking uphill, m g sin α of the push only lifts the man himself; walking downhill gravity adds that much.

Rope tension per man is min(muscle, grip) − m g sin α, never below zero. On flat sand that is min(500, 353) = 353 N at a standstill: on sand, grip is the limit, which is why haulers in the game pull harder on firm ground and on stairs.

**Cross-checks, and why they are weak.** Edwards (2003) assumed 68 kgf (667 N) per man, close to body weight, and used it to infer μ ≈ 0.2 from the Karnak test, so that test cannot also check the force. The Djehutihotep painting shows 172 men hauling a statue estimated at about 58 tonnes; at μ_k = 0.2 that needs 114 kN, or 660 N per man, more than this model gives a hauler. Either the friction was lower, the men pulled harder for short spells, or, as Nosonovsky points out, the painting does not show an exact head count. Seked does not try to settle this.

## How fast a haul goes, and the cheapest crew

On a uniform stretch where the muscle limit applies, n haulers pulling against a resistance R = m g (sin θ + μ_k cos θ) settle at the speed where n F₀ (1 − v/v_max) = R + n m_h g sin α:

v = v_max (1 − (R/n + m_h g sin α) / F₀)

The tests check that the simulation settles at exactly this speed.

The total work of a haul, in hauler-minutes, is n × L / v. On the flat that is n² F₀ / (v_max (n F₀ − R)) per metre, which is smallest at **n = 2R / F₀**: twice the crew that could only just keep it moving. Where grip limits the pull at low speed the optimum moves, but it is still well above the smallest crew. That is the lesson of level 3, _From the harbour_: the solver finds 53 haulers cheapest where 39 is the fewest that can move the block.

## Ramps and the seked

A straight ramp with upright brick side walls, rise h, run r and width w, holds ½ h r w of fill. The pull needed grows with the slope; the fill grows with the run. Level 4 sets a crew limit and a fill limit, and the answer lies in the window between them.

A useful identity: the heat lost to friction on a ramp is μ_k m g cos θ × (r / cos θ) = **μ_k m g r**, so the _total_ work to raise a block is m g h + μ_k m g r. A gentler ramp needs less pull at any moment, but more work in all.

Egyptian builders gave a slope as a **seked**: the palms you go across for each cubit you go up (seven palms to the royal cubit of about 52.36 cm), as in problems 56–60 of the Rhind Mathematical Papyrus. The Great Pyramid's faces have a seked of 5½ palms: tan θ = 7 / 5.5, θ ≈ 51.84°, the same as 280 cubits of height over a half-base of 220 cubits. The game shows every ramp's slope as a percentage, in degrees and as a seked.

## Staircases and posts (Hatnub)

The Hatnub quarry ramp has a slope of 20% or more, with a staircase on each side lined with postholes. Level 5 lets the crew pull:

- **On the ramp:** grip on loose fill, μ = 0.6: per man 0.6 × 588 × cos 11.3° − 588 × sin 11.3° ≈ 230 N.
- **On the stairs:** no grip limit: 500 − 115 ≈ 385 N.
- **Down the stairs, round a post at the top:** the men walk downhill, so each gives 500 + 115 = 615 N, but the rope rubs half a turn round a fixed post.

The rope round the post follows the **capstan (Euler–Eytelwein) equation**: tensions on the two sides differ by a factor e^(μφ). With rope on wood μ = 0.3 (an assumption at the low end) and φ = π, that factor is 2.57, so only 39% of the pull reaches the sledge: about 240 N per man. A fixed post multiplies _holding_ force (one man can hold back 2.6 men's worth of pull), never _pulling_ force. So the staircases win, by firm footing.

How the Hatnub posts were really used is not known. The excavators suggested a basic pulley system; the game tests the simplest readings of that, and labels them as such.

## Levers and shims (Herodotus)

Herodotus (Histories 2.125) describes stones raised from tier to tier by levers of short timbers. Level 6 models the simplest version: lift one end of the block, slip a shim under it, lift the other end, shim it, repeat.

- **Lifting one edge** of a uniform block that pivots on its opposite bottom edge, tilted by θ, needs F = (m g / 2)(1 − (h / L) tan θ). At the start of each stroke θ ≈ 0, so the game uses exactly half the block's weight, a slightly cautious value. Several levers side by side share it equally.
- **Moments** about the fulcrum: the block gives F × a (a is the load arm). The men give 550 N each, standing 0.5 m apart from the end, so the k-th man's arm is (L − a) − 0.5 k. The beam's own weight, ρ b d L g at its middle, adds or subtracts m_beam g (L/2 − a). It lifts when the men's moment plus the beam's reaches the block's.
- **Strength:** the bending moment at the fulcrum is F × a, and the stress in a b × d section is σ = 6 M / (b d²). Cedar, 8 × 10 cm, is taken to fail above 40 MPa (an assumption well below the 50–90 MPa that small clear softwood samples reach, because a working beam has knots and cracks).
- **Throw:** each man brings his end down 1 m, so the tip rises 1 m × a / (L − a). A shim must fit with 1 cm to spare.
- **Strokes:** 2 × ⌈rise / shim⌉, one per end per layer, 20 s each. The score is men × strokes × 20 s.

Force and distance trade exactly: moving the fulcrum away from the block raises the lift per stroke but raises the force, the number of men needed and the stress, until the lever snaps.

## Stones and timber

| Material                         | Density, kg/m³ | Typical range | Notes                                               |
| -------------------------------- | -------------- | ------------- | --------------------------------------------------- |
| Giza nummulitic limestone (core) | 2,400          | 2,300–2,700   | porous, quarried on the plateau                     |
| Tura limestone (casing)          | 2,550          | 2,300–2,700   | fine white limestone, shipped by boat               |
| Aswan granite                    | 2,650          | 2,630–2,750   | King's Chamber                                      |
| Hatnub travertine ("alabaster")  | 2,600          | calcite 2,710 | banded calcite                                      |
| Cedar (levers)                   | 450            | SG about 0.45 | MFA CAMEO; imported from Lebanon in the Old Kingdom |

Sledge masses are assumptions: 0.25 t under a 2.5 t block, 0.28–0.4 t under the 3–6 t blocks, 2 t under the 39 t granite beam.

## What the model leaves out

- Rope stretch, rope strength, and how many men can share one rope.
- Sinking of runners into soft sand, and ploughing; the friction values average these.
- Rollers, which no level uses.
- The crew's own inertia, fatigue, rests and rhythm.
- The bend where a ramp meets the flat: the sledge takes the slope at its middle.
- Evaporation: wetted sand stays at the chosen water content.
- Any lifting, levering or turning at the top of a ramp.

## How the tests check it

- Gravity against the WGS 84 values at the equator and the poles.
- The friction curve: its minimum, the 40% and 50–70% drops, monotone on each side, never below its points.
- Hauler force limits, slope terms and capstan factors, against the formulas.
- The minimum crew to start a block equals ⌈μ_s m g / per-man pull⌉ exactly; one fewer cannot start it.
- A crew able to keep a block sliding, but not to start it, cannot start it.
- Steady speed against the closed form, to three decimal places.
- Energy: rope work = potential energy + friction heat + kinetic energy, within 1%.
- Lever moments, stress, throw and stroke counts against hand calculations.
- Every level: an exhaustive search over its controls finds the best answer, and three stars are set exactly there (for crew counts) or within 2% (for minutes).

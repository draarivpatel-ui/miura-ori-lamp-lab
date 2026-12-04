# MiuraOriLampLab

**Parametric rigid-foldable origami pleated LED diffuser & auxetic kinematics lab** — a complete, zero-dependency, local-only design and verification project for a printable Miura-ori-inspired cylindrical/prism LED tea-light shade.

> **Safety:** this project is for battery-powered LED tea lights only. Never use candles, fuel cells, or any open flame in or near the shade.

## What is included

- `src/miura.js` — exact symmetry-reduced Miura-ori rigid-folding kinematics:
  - Kawasaki degree-4 vertex flat-foldability check
  - one-degree-of-freedom dimensions `L(theta)`, `S(theta)`, `H(theta)`, `V(theta)`
  - expansion ratios `L_x(theta)` and `L_y(theta)`
  - negative in-plane Poisson ratio `nu(theta) = -cos^2(theta) tan^2(alpha)`
  - exact rigid parallelogram facet isometry checks
- `src/geometry.js` + `src/stl.js` — pure-JavaScript indexed mesh and binary STL generator for:
  - pleated cylindrical/prism diffuser shell
  - friction-fit top/bottom retaining ring geometry
  - anti-glare LED collar
- `openscad/miura_lamp.scad` — parametric OpenSCAD source with dimensional assertions.
- `web/index.html` — offline HTML5/canvas folding and backlit-luminance studio with no CDN and no runtime package dependency.
- `tests/` — deterministic `node --test` suite covering flat-foldability, auxetic sign, rigid face invariance, manifold STL topology, print bounds, and byte-stable SVG export.
- `INSTRUCTABLES_GUIDE.md` — contest-entry draft written with strict CAD-render-only honesty.

## Requirements

- Node.js 18 or newer for tests and artifact generation.
- OpenSCAD 2021.01 or newer if you want to inspect or modify the `.scad` source.
- A modern browser for the local studio. No network access is needed.

No npm packages are required.

## Generate artifacts

```sh
npm run generate
```

Outputs are written to `dist/`:

- `miura-pleated-shade.stl`
- `bottom-retaining-ring.stl`
- `top-retaining-ring.stl`
- `anti-glare-led-collar.stl`
- `miura-crease-pattern.svg`

## Run tests

```sh
node --test
```

The suite is deterministic and currently contains 19 tests.

## Use the offline studio

Open `web/index.html` directly in a browser. The studio can:

1. animate the folding sequence from a flat sheet toward a pleated state,
2. visualize idealized backlight transmission through alternating facets,
3. plot Poisson's ratio versus fold angle,
4. export the default binary STL shade,
5. export an SVG mountain/valley laser-scoring crease pattern.

Everything runs locally in the page.

## Print-oriented design constraints

The generator enforces these defaults and test bounds:

- structural wall thickness: **2.7 mm nominal**, never below **2.0 mm**
- FDM ring-mouth clearance: **0.4 mm nominal**, never below **0.35 mm**
- maximum generated part footprint: **104.8 x 104.8 mm**, within the required **180 x 180 mm**
- indexed triangle meshes are closed, consistently oriented, watertight manifolds with positive volume


The retaining rings are nominal friction-fit geometry: each ring mouth opens with 0.4 mm clearance, while a central grip band is 0.15 mm smaller in radius than the pleat crests and overlaps each shell end by 4.0 mm in the CAD assembly. This is a design-intent fit model, not a physically verified snap or press-fit claim. The anti-glare collar is loose and rests on the same reference surface as the bottom ring.

These are geometric/design checks only. They are not claims about the performance of any particular printer, material, slicer, or LED product.

## Mathematical model

For a unit parallelogram facet with edge lengths `a`, `b`, acute sector angle `alpha`, and folding angle `theta`:

```text
r(theta) = sqrt(1 - sin^2(theta) sin^2(alpha))
H = a sin(theta) sin(alpha)
L = a r(theta)
S = b cos(theta) sin(alpha) / r(theta)
V = b cos(alpha) / r(theta)
nu = -cos^2(theta) tan^2(alpha)
```

The facet edge vectors `(0,L,H)` and `(S,V,0)` retain lengths `a` and `b` and included angle `alpha` for every admissible fold angle. A periodic rigid sheet is generated directly as

```text
P(i,j) = (i S, j L + (i mod 2) V, (j mod 2) H)
```

for integer vertex indices `(i,j)`. The test suite verifies both crease lengths and quadrilateral-facet planarity across the folding interval.

## License

MIT. See `LICENSE`.

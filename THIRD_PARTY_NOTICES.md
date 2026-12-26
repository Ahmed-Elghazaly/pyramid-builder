# Third-party notices

Seked's own code is MIT-licensed (see [LICENSE](LICENSE)). It has no runtime dependencies: nothing from anyone else is shipped in the build.

## Facts, measurements and quotations

- **Friction on wet sand** in `src/physics/friction.ts` follows published measurements by Fall et al., _Physical Review Letters_ 112, 175502 (2014). Numbers, not copied text.
- **Herodotus, Histories 2.125**, quoted briefly in the game and the docs, is from A. D. Godley's translation (1920), which is in the public domain.
- **Historical facts** (Hatnub, Merer's logbook, the Djehutihotep painting, Great Pyramid dimensions) are summarised in the game's own words, with sources listed in [docs/HISTORY.md](docs/HISTORY.md).
- **Gravity** uses the published WGS 84 constants (Somigliana's formula).
- **Monotone cubic interpolation** in `src/physics/interp.ts` is an original implementation of the method of Fritsch and Carlson (1980).

All artwork (figures, sledges, ramps, the logo) is drawn in code for this project.

## Development tools

Vite, TypeScript, Vitest, Playwright, ESLint, typescript-eslint, Prettier and their dependencies are used to build and test the project and are not shipped. Their licences are in their packages under `node_modules`.

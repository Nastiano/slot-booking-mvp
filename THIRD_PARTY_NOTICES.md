# Third-party notices

This repository's own code is under the MIT licence (see `LICENSE`). The production build also contains the following third-party packages, each under its own licence. Their copyright stays with their authors.

| Package | Licence |
| --- | --- |
| `@fontsource-variable/archivo` | OFL-1.1 |
| `@fontsource-variable/figtree` | OFL-1.1 |
| `@fontsource-variable/fraunces` | OFL-1.1 |
| `@supabase/supabase-js` | MIT |
| `@tanstack/react-query` | MIT |
| `lucide-react` | ISC |
| `react` | MIT |
| `react-dom` | MIT |
| `react-router` | MIT |

- **Fonts** (`@fontsource*` packages) are distributed under the [SIL Open Font License 1.1](https://openfontlicense.org). The font files are bundled into the build unmodified; the licence and copyright notices ship inside each package in `node_modules`.
- **Icons** come from [Lucide](https://lucide.dev) (ISC licence).
- Counting the packages these depend on, the production dependency tree has 28 packages, all under these licences: 0BSD, ISC, MIT, OFL-1.1 (checked with `npm ls --omit=dev --all` on 2026-12-15).
- Development-only tools (Vite, TypeScript, Vitest, Playwright, oxlint, Tailwind CSS) are not part of the published site.

No code, images or data were copied from other projects. Demo data and illustrations were created for this project and are invented.

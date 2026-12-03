# Learn Code Web

The deployable application for the Learn Code bilingual computer science and
AI knowledge base.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm build
```

- `pnpm dev` starts the localized Nextra site.
- `pnpm content:audit` checks the content corpus without rewriting it.
- `pnpm content:audit:strict` turns every editorial warning into a failure; use
  it when preparing a section for publication, not as the default legacy-corpus
  gate.
- `pnpm typecheck` generates fresh Next.js route types, then runs strict
  TypeScript validation; it also works before the first development run.
- `pnpm test` verifies shared content-transformation and atomic-write helpers.
- `pnpm build` creates the production site and a fresh Pagefind index.
- `pnpm tokens:appendix` and `pnpm tokens:appendix:avl` verify that bilingual
  appendix samples and their declared token counts remain synchronized.

## Content and routes

Content lives in:

```text
content/en/<section>/<page>.mdx  → /en/<section>/<page>
content/zh/<section>/<page>.mdx  → /zh/<section>/<page>
```

The catch-all route in `app/[lang]/[[...mdxPath]]` loads those documents
directly through Nextra. Files in `docs` and `spec` are maintainer references
and are not included in the public route tree.

The two locale trees may temporarily differ while translations are in
progress. The language switch only offers a locale when the matching route
actually exists; untranslated pages are never silently redirected to a
different article.

## Interactive documentation

Interactive components are imported only by the MDX pages that use them:

```mdx
import Timeline from '@/components/ais/Timeline'

<Timeline locale="en" />

import HardwareRoadmap from '@/components/hardware/HardwareRoadmap'

<HardwareRoadmap locale="zh" />
```

- Keep component behavior in `components`, structured display data in the
  adjacent `*-data.ts` module, and explanatory prose in MDX.
- Pass the page locale explicitly. Interface copy must be localized while
  product names, model names, APIs, and other proper nouns may remain in their
  canonical language.
- Motion is progressive enhancement: every transition must remain usable with
  `prefers-reduced-motion: reduce`, keyboard focus, and touch input.
- The hardware roadmap stores checked progress in browser-local storage only;
  it has no server-side user state or deployment dependency.
- Do not embed remote fonts, inline application scripts, or generated images
  in individual MDX files.

## Runtime architecture

- `app/[lang]/layout.tsx` owns the document shell and locale-level metadata.
- `site-config.mjs` is the shared source of truth for supported locales, the
  default locale, site identity, and deployment-prefix validation.
- The catch-all page imports the matching Markdown or MDX document, then wraps
  it with the shared Nextra docs layout.
- All known content routes are generated statically and unknown routes are
  rejected instead of being rendered dynamically on demand.
- `lib/scope-page-map.ts` sends the current two-level section to the sidebar
  and collapses unrelated branches to navigation entries. This keeps routes
  and content unchanged without serializing the complete site tree into every
  generated page.
- Search is loaded on demand from `public/_pagefind`. The index is generated
  from production HTML after each build and is not committed.
- Pagefind reads each page's `<html lang>` value and serves results from the
  active language index, so content does not need search-only metadata.
- `robots.ts` and `sitemap.ts` derive public URLs from
  `NEXT_PUBLIC_SITE_URL`.

## Deployment

When importing the repository into Vercel, set **Root Directory** to `web`.
Configure `NEXT_PUBLIC_SITE_URL` with the production origin. No database,
server credentials, or external content directory is required.

For a deployment below an origin-level prefix, set
`NEXT_PUBLIC_BASE_PATH=/your-prefix` at build time. Next.js routes, locale
switching, Pagefind assets and results, canonical URLs, icons, robots, and the
sitemap all use the same normalized prefix.

See the repository-level README for architecture and editorial conventions.

## Editorial quality gates

The normal audit treats legacy content gaps as warnings while still failing on
broken frontmatter, duplicate routes, unresolved internal links, and other
publishing errors. Its report also tracks:

- English/Chinese route parity by normalized route, regardless of `.md` or
  `.mdx` extension;
- section-level article counts for each locale;
- short drafts, repeated templates, and pages that merely point to the other
  language;
- substantial leaf articles without a source link;
- relative links that should be converted to locale-prefixed public routes;
- invalid fenced JSON and descriptions that are too long for useful metadata.

This separation lets contributors improve one section at a time without
making the existing corpus undeployable.

Normalization scripts default to a read-only preview. Their package commands
opt into `--write`; writes use same-directory atomic replacement and skip YAML
frontmatter, fenced code, indented code, HTML code blocks, and inline code.
The link normalizer resolves `./` and `../` from the source article before
removing Markdown extensions and adding the current locale.

For example, `pnpm content:audit:strict -- --section=ais` applies strict mode
only to the AI-model section while still resolving its links against the full
site route tree.

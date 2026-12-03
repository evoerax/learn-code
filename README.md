# Learn Code

Learn Code is a bilingual computer science and AI knowledge base. It combines
programming-language history with AI models, AGI foundations, core computer
science, hardware, datasets, software, Web3, and technology-company references.

The public site is built from Markdown and MDX with Next.js, Nextra, and
Pagefind. There is no database or application backend: the content under
`web/content` is compiled into localized documentation pages.

## Repository structure

```text
learn-code/
├── web/                  # Deployable Next.js application
│   ├── app/              # Localized routes, metadata, robots and sitemap
│   ├── components/       # Interactive React components
│   ├── content/
│   │   ├── en/           # English content
│   │   └── zh/           # Simplified Chinese content
│   ├── scripts/          # Content and search-index tooling
│   └── public/           # Static assets
├── docs/                 # Editorial references; not loaded at runtime
├── code-guide.md         # Original programming-language source reference
└── .fttm/                # Local iteration state; ignored by Git
```

Only `web/content`, the application source, and `web/public` are required at
runtime. Files under `docs`, `web/docs`, and `web/spec` support editing and
batch-maintenance workflows.

## Local development

Requirements:

- Node.js 22
- pnpm 10

```bash
cd web
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open <http://localhost:3000>. The locale proxy redirects `/` to `/en` or
`/zh`.

Useful checks:

```bash
pnpm content:audit
pnpm typecheck
pnpm build
```

`pnpm build` creates the production Next.js output and then rebuilds the
Pagefind search index from the generated HTML.

The docs layout only expands the active two-level content section. Other
sections remain available as navigation entries, so generated pages do not
embed the full 1,900-page content tree.

## Content conventions

- Keep public content in `web/content/{en,zh}`.
- Preserve matching relative paths when both locales contain the same page.
- New pages should include `title` and `description` frontmatter.
- Use locale-prefixed internal links (`/en/...` or `/zh/...`).
- Keep interactive behavior in reusable components rather than embedding
  large scripts in individual MDX files.

Run `pnpm content:audit` before committing. It reports locale parity,
frontmatter coverage, short drafts, TODO markers, and unresolved internal
links.

## Vercel deployment

Set the Vercel project **Root Directory** to `web`. The repository root is an
editorial workspace and intentionally does not contain the application package.

Set:

```text
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

The build and install commands can use the defaults (`pnpm build` and
`pnpm install`). `web/vercel.json` pins the framework and build command.

## License

MIT

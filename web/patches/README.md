# Dependency patches

`nextra@4.6.1.patch` keeps each top-level documentation module scoped to its
own sidebar tree and preserves separator metadata when Nextra normalizes the
page map.

The package is pinned to exactly `4.6.1` because the patch targets compiled
Nextra internals. Before upgrading Nextra:

1. remove or refresh the patch;
2. verify the sidebar on `/en/ais`, `/zh/ais`, and another top-level section;
3. confirm that `.nextra-skip-nav` still identifies the theme's built-in skip
   link, which is hidden in favor of the localized project link;
4. run `pnpm check && pnpm build`.

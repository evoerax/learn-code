import { useMDXComponents as getThemeComponents } from 'nextra-theme-docs'
import type { MDXComponents } from 'nextra/mdx-components'

const themeComponents = getThemeComponents()

/**
 * Merge Nextra defaults with components supplied by an individual MDX
 * evaluation. Heavy interactive components are imported only by the pages
 * that render them so ordinary articles do not inherit their client bundles.
 */
export function useMDXComponents(
    components: MDXComponents = {},
): MDXComponents {
    return {
        ...themeComponents,
        ...components,
    }
}

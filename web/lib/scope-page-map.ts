import type { PageMapItem } from 'nextra'
import {
    isPageMapFolder,
    isPageMapMdx,
} from '@/lib/page-map-items'

function firstPageRoute(items: PageMapItem[]): string | undefined {
    const pages = items.filter(isPageMapMdx)
    const preferred = pages.find(
        (item) => item.name === 'index' || item.name === 'overview',
    )
    if (preferred) return preferred.route
    if (pages[0]) return pages[0].route

    for (const item of items) {
        if (!isPageMapFolder(item)) continue
        const route = firstPageRoute(item.children)
        if (route) return route
    }
}

function compactFolderToPage(item: PageMapItem): PageMapItem {
    if (!isPageMapFolder(item)) return item

    // Nextra omits a childless `type: page` folder from its top navigation
    // unless it looks like an MDX page. The empty frontmatter marker keeps a
    // compact entry visible. Some folders have no index route, so link them to
    // their overview or first real descendant instead of a potential 404.
    return {
        name: item.name,
        route: firstPageRoute(item.children) ?? item.route,
        frontMatter: {},
    }
}

function scopeBranch(
    pageMap: PageMapItem[],
    segments: readonly string[],
): PageMapItem[] {
    if (segments.length === 0) return pageMap

    const [activeSegment, ...remainingSegments] = segments
    return pageMap.map((item) => {
        if (!isPageMapFolder(item)) return item
        if (item.name !== activeSegment) return compactFolderToPage(item)

        return {
            ...item,
            children: scopeBranch(item.children, remainingSegments),
        }
    })
}

/**
 * Keep the active two-level documentation branch expanded and reduce unrelated
 * folders to lightweight navigation entries. Routes remain available while
 * generated pages avoid serializing the complete content tree.
 */
export function scopePageMap(
    pageMap: PageMapItem[],
    pathSegments: readonly string[] = [],
): PageMapItem[] {
    if (pathSegments.length === 0) return pageMap.map(compactFolderToPage)
    return scopeBranch(pageMap, pathSegments.slice(0, 2))
}

import type { Folder, MdxFile, PageMapItem } from 'nextra'
import {
    isPageMapFolder,
    isPageMapMdx,
    isPageMapMeta,
} from '@/lib/page-map-items'

type NamedPageMapItem = Folder | MdxFile

function isNamedItem(item: PageMapItem): item is NamedPageMapItem {
    return isPageMapFolder(item) || isPageMapMdx(item)
}

function reorderAisFolderChildren(children: PageMapItem[]): PageMapItem[] {
    const metaFiles = children.filter(isPageMapMeta)
    const namedItems = children.filter(isNamedItem)
    if (!namedItems.some((item) => item.name === 'overview')) return children

    const overview = namedItems.filter((item) => item.name === 'overview')
    const years = namedItems
        .filter((item) => /^\d{4}$/.test(item.name))
        .sort((left, right) => Number(right.name) - Number(left.name))
    const placedNames = new Set(
        [...overview, ...years].map((item) => item.name),
    )
    const remaining = namedItems.filter((item) => !placedNames.has(item.name))

    return [...metaFiles, ...overview, ...years, ...remaining]
}

function transformItem(item: PageMapItem): PageMapItem {
    if (!isPageMapFolder(item)) return item

    const children = item.children.map(transformItem)
    return {
        ...item,
        children:
            item.name === 'ais'
                ? reorderAisFolderChildren(children)
                : children,
    }
}

/** Keep the AI overview first and sort its year folders newest-first. */
export function reorderAisPageMap(pageMap: PageMapItem[]): PageMapItem[] {
    return pageMap.map(transformItem)
}

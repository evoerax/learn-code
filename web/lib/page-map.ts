import 'server-only'

import type { PageMapItem } from 'nextra'
import { getPageMap } from 'nextra/page-map'
import { reorderAisPageMap } from '@/lib/reorderAisPageMap'
import { scopePageMap } from '@/lib/scope-page-map'
import type { Locale } from '@/lib/site'

const productionPageMaps = new Map<Locale, Promise<PageMapItem[]>>()

async function loadPageMap(locale: Locale): Promise<PageMapItem[]> {
    return reorderAisPageMap(await getPageMap(`/${locale}`))
}

async function getReorderedPageMap(locale: Locale): Promise<PageMapItem[]> {
    if (process.env.NODE_ENV !== 'production') return loadPageMap(locale)

    const cached = productionPageMaps.get(locale)
    if (cached) return cached

    const pageMapPromise = loadPageMap(locale).catch((error) => {
        productionPageMaps.delete(locale)
        throw error
    })
    productionPageMaps.set(locale, pageMapPromise)
    return pageMapPromise
}

/**
 * Load the locale page map once during a production build, then derive a
 * lightweight sidebar tree for the current content branch.
 */
export async function getScopedPageMap(
    locale: Locale,
    pathSegments?: readonly string[],
): Promise<PageMapItem[]> {
    const pageMap = await getReorderedPageMap(locale)
    return scopePageMap(pageMap, pathSegments)
}

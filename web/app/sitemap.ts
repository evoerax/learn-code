import type { MetadataRoute } from 'next'
import type { Meta, PageMapItem } from 'nextra'
import { getPageMap } from 'nextra/page-map'
import {
    isPageMapFolder,
    isPageMapMdx,
    isPageMapMeta,
} from '@/lib/page-map-items'
import {
    DEFAULT_LOCALE,
    getPublicPath,
    getSiteOrigin,
    LOCALES,
    stripLocalePrefix,
    type Locale,
} from '@/lib/site'

export const dynamic = 'force-static'

interface SitemapEntry {
    route: string
    lastModified?: Date
}

function isPageHidden(name: string, metaData: Record<string, Meta>): boolean {
    const metaEntry = metaData[name]
    if (
        typeof metaEntry === 'object' &&
        metaEntry !== null &&
        'display' in metaEntry
    ) {
        return metaEntry.display === 'hidden'
    }

    const wildcardEntry = metaData['*']
    return (
        typeof wildcardEntry === 'object' &&
        wildcardEntry !== null &&
        'display' in wildcardEntry &&
        wildcardEntry.display === 'hidden'
    )
}

function parseLastModified(value: unknown): Date | undefined {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? undefined : value
    }
    if (typeof value !== 'string' && typeof value !== 'number') {
        return undefined
    }

    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? undefined : date
}

function toSitemapEntries(
    pageMapEntry: PageMapItem,
    metaData: Record<string, Meta> = {},
): SitemapEntry[] {
    if (isPageMapFolder(pageMapEntry)) {
        if (isPageHidden(pageMapEntry.name, metaData)) return []
        return parsePageMapItems(pageMapEntry.children)
    }

    if (!isPageMapMdx(pageMapEntry)) {
        return []
    }

    const routeWithoutLocale = stripLocalePrefix(pageMapEntry.route)
    const isLocaleHomepage =
        routeWithoutLocale === '' || routeWithoutLocale === '/'
    if (!isLocaleHomepage && isPageHidden(pageMapEntry.name, metaData)) return []

    return [
        {
            route: pageMapEntry.route,
            lastModified: parseLastModified(pageMapEntry.frontMatter?.timestamp),
        },
    ]
}

function parsePageMapItems(items: PageMapItem[]): SitemapEntry[] {
    const metaFile = items.find(isPageMapMeta)
    const metaData = metaFile?.data ?? {}

    return items
        .filter((item) => !isPageMapMeta(item))
        .flatMap((item) => toSitemapEntries(item, metaData))
}

function withoutLocale(route: string): string {
    const path = stripLocalePrefix(route)
    return path === '/' ? '' : path.replace(/\/$/, '')
}

function localizedRoute(locale: Locale, path: string): string {
    return `/${locale}${path}`
}

function routePriority(route: string): number {
    const depth = route.split('/').filter(Boolean).length
    if (depth === 1) return 1
    if (depth === 2) return 0.8
    return 0.6
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const origin = getSiteOrigin()
    const entriesByLocale = new Map<Locale, SitemapEntry[]>(
        await Promise.all(
            LOCALES.map(async (locale) => {
                const pageMap = await getPageMap(`/${locale}`)
                return [locale, parsePageMapItems(pageMap)] as const
            }),
        ),
    )

    const allRoutes = new Set(
        [...entriesByLocale.entries()].flatMap(([locale, entries]) =>
            entries.map((entry) =>
                localizedRoute(locale, withoutLocale(entry.route)),
            ),
        ),
    )

    return [...entriesByLocale.entries()].flatMap(([currentLocale, entries]) =>
        entries.map((entry) => {
            const path = withoutLocale(entry.route)
            const route = localizedRoute(currentLocale, path)
            const languageEntries = LOCALES.flatMap((locale) => {
                const alternateRoute = localizedRoute(locale, path)
                if (!allRoutes.has(alternateRoute)) return []
                return [
                    [
                        locale,
                        new URL(getPublicPath(alternateRoute), origin).toString(),
                    ] as const,
                ]
            })
            const alternateLanguages = Object.fromEntries(languageEntries)
            const defaultRoute = localizedRoute(DEFAULT_LOCALE, path)
            if (allRoutes.has(defaultRoute)) {
                alternateLanguages['x-default'] = new URL(
                    getPublicPath(defaultRoute),
                    origin,
                ).toString()
            }

            return {
                url: new URL(getPublicPath(route), origin).toString(),
                ...(entry.lastModified
                    ? { lastModified: entry.lastModified }
                    : {}),
                changeFrequency: 'weekly' as const,
                priority: routePriority(route),
                ...(languageEntries.length > 1
                    ? {
                          alternates: {
                              languages: alternateLanguages,
                          },
                      }
                    : {}),
            }
        }),
    )
}

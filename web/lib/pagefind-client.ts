'use client'

import { getBasePath } from '@/lib/site'

export type PagefindResult = {
    excerpt: string
    meta: {
        title: string
    }
    raw_url: string
    sub_results: Array<{
        excerpt: string
        title: string
        url: string
    }>
    url: string
}

type PagefindApi = {
    debouncedSearch: <T>(
        query: string,
    ) => Promise<
        | {
              results: Array<{
                  data: () => Promise<T>
              }>
          }
        | null
    >
    options: (options: { basePath: string; baseUrl: string }) => Promise<void>
}

declare global {
    interface Window {
        pagefind?: PagefindApi
    }
}

let pagefindPromise: Promise<PagefindApi> | null = null
const PAGEFIND_LOAD_TIMEOUT_MS = 12_000
const PAGEFIND_SEARCH_TIMEOUT_MS = 12_000
const PAGEFIND_RESULT_TIMEOUT_MS = 8_000

async function withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
    message: string,
): Promise<T> {
    let timeoutId: ReturnType<typeof setTimeout> | undefined

    try {
        const timeout = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
                () => reject(new Error(message)),
                timeoutMs,
            )
        })
        return await Promise.race([operation, timeout])
    } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId)
    }
}

function normalizeLimit(value: number): number {
    return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0
}

function isPagefindApi(value: unknown): value is PagefindApi {
    return (
        typeof value === 'object' &&
        value !== null &&
        'debouncedSearch' in value &&
        typeof value.debouncedSearch === 'function' &&
        'options' in value &&
        typeof value.options === 'function'
    )
}

function hasUnsafePathSegment(pathname: string): boolean {
    if (/%(?:0[0-9a-f]|1[0-9a-f]|2f|5c|7f)/i.test(pathname)) return true

    return pathname.split('/').some((segment) => {
        try {
            const decoded = decodeURIComponent(segment)
            return decoded === '.' || decoded === '..'
        } catch {
            return true
        }
    })
}

function normalizeResultUrl(url: string): string | null {
    if (/[\\\u0000-\u001f]/.test(url)) return null

    const suffixIndex = url.search(/[?#]/)
    const pathname = suffixIndex >= 0 ? url.slice(0, suffixIndex) : url
    const suffix = suffixIndex >= 0 ? url.slice(suffixIndex) : ''
    if (
        !pathname.startsWith('/') ||
        pathname.startsWith('//') ||
        hasUnsafePathSegment(pathname)
    ) {
        return null
    }

    const normalizedPath =
        pathname
            .replace(/\/index\.html$/, '')
            .replace(/\.html$/, '') || '/'
    const basePath = getBasePath()

    if (
        basePath &&
        (normalizedPath === basePath ||
            normalizedPath.startsWith(`${basePath}/`))
    ) {
        return `${normalizedPath.slice(basePath.length) || '/'}${suffix}`
    }

    return `${normalizedPath}${suffix}`
}

function normalizePagefindResult(value: unknown): PagefindResult | null {
    if (typeof value !== 'object' || value === null) return null

    const result = value as Record<string, unknown>
    const url =
        typeof result.url === 'string'
            ? normalizeResultUrl(result.url)
            : null
    if (!url) return null

    const metadata =
        typeof result.meta === 'object' && result.meta !== null
            ? (result.meta as Record<string, unknown>)
            : {}
    const title =
        typeof metadata.title === 'string' && metadata.title.trim()
            ? metadata.title.trim()
            : url
    const seenSubResultUrls = new Set<string>()
    const subResults = Array.isArray(result.sub_results)
        ? result.sub_results.flatMap((value) => {
              if (typeof value !== 'object' || value === null) return []
              const subResult = value as Record<string, unknown>
              const subUrl =
                  typeof subResult.url === 'string'
                      ? normalizeResultUrl(subResult.url)
                      : null
              if (!subUrl || seenSubResultUrls.has(subUrl)) return []
              seenSubResultUrls.add(subUrl)

              return [
                  {
                      excerpt:
                          typeof subResult.excerpt === 'string'
                              ? subResult.excerpt
                              : '',
                      title:
                          typeof subResult.title === 'string'
                              ? subResult.title
                              : title,
                      url: subUrl,
                  },
              ]
          })
        : []

    return {
        excerpt:
            typeof result.excerpt === 'string' ? result.excerpt : '',
        meta: { title },
        raw_url:
            typeof result.raw_url === 'string'
                ? normalizeResultUrl(result.raw_url) ?? url
                : url,
        sub_results: subResults,
        url,
    }
}

async function importPagefind(): Promise<PagefindApi> {
    const existingPagefind: unknown = window.pagefind
    if (isPagefindApi(existingPagefind)) return existingPagefind
    if (existingPagefind !== undefined) window.pagefind = undefined
    if (pagefindPromise) return pagefindPromise

    pagefindPromise = (async () => {
        const basePath = getBasePath()
        const url = `${basePath}/_pagefind/pagefind.js`

        try {
            const loaded: unknown = await withTimeout(
                import(/* webpackIgnore: true */ url),
                PAGEFIND_LOAD_TIMEOUT_MS,
                'Search index unavailable',
            )
            if (!isPagefindApi(loaded)) {
                throw new Error('Search index returned an invalid module')
            }

            await withTimeout(
                loaded.options({
                    basePath: `${basePath}/_pagefind/`,
                    baseUrl: basePath ? `${basePath}/` : '/',
                }),
                PAGEFIND_LOAD_TIMEOUT_MS,
                'Search index unavailable',
            )
            window.pagefind = loaded
            return loaded
        } catch {
            pagefindPromise = null
            throw new Error('Search index unavailable')
        }
    })()

    return pagefindPromise
}

export async function searchPagefind(
    query: string,
    resultLimit = 20,
    sectionLimit = 8,
): Promise<PagefindResult[]> {
    const normalizedQuery = query.trim()
    const normalizedResultLimit = normalizeLimit(resultLimit)
    const normalizedSectionLimit = normalizeLimit(sectionLimit)
    if (!normalizedQuery || normalizedResultLimit === 0) return []

    const pagefind = await importPagefind()
    const response = await withTimeout(
        pagefind.debouncedSearch<unknown>(normalizedQuery),
        PAGEFIND_SEARCH_TIMEOUT_MS,
        'Search request timed out',
    )
    if (!response) return []

    const settledData = await Promise.allSettled(
        response.results
            .slice(0, normalizedResultLimit)
            .map((result) =>
                withTimeout(
                    result.data(),
                    PAGEFIND_RESULT_TIMEOUT_MS,
                    'Search result timed out',
                ),
            ),
    )

    const seenResultUrls = new Set<string>()
    return settledData.flatMap((result) => {
        if (result.status === 'rejected') return []

        const normalized = normalizePagefindResult(result.value)
        if (!normalized || seenResultUrls.has(normalized.url)) return []
        seenResultUrls.add(normalized.url)
        return [
            {
                ...normalized,
                sub_results: normalized.sub_results.slice(
                    0,
                    normalizedSectionLimit,
                ),
            },
        ]
    })
}

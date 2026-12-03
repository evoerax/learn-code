import 'server-only'

import { existsSync } from 'node:fs'
import path from 'node:path'
import { LOCALES, type Locale } from '@/lib/site'

const CONTENT_ROOT = path.resolve(process.cwd(), 'content')
const contentExistenceCache = new Map<string, boolean>()

export function localizedContentExists(
    locale: Locale,
    segments?: readonly string[],
): boolean {
    const contentRoot = path.join(CONTENT_ROOT, locale)
    const safeSegments = segments ?? []
    if (
        safeSegments.some(
            (segment) =>
                !segment ||
                segment === '.' ||
                segment === '..' ||
                segment.includes('/') ||
                segment.includes('\\') ||
                /[\u0000-\u001f\u007f]/.test(segment),
        )
    ) {
        return false
    }

    const relativePath = safeSegments.join('/') || 'index'
    const cacheKey = `${locale}:${relativePath}`
    if (process.env.NODE_ENV === 'production') {
        const cached = contentExistenceCache.get(cacheKey)
        if (cached !== undefined) return cached
    }

    const candidates = [
        path.join(contentRoot, `${relativePath}.mdx`),
        path.join(contentRoot, `${relativePath}.md`),
        path.join(contentRoot, relativePath, 'index.mdx'),
        path.join(contentRoot, relativePath, 'index.md'),
    ]

    const exists = candidates.some(
        (candidate) =>
            candidate.startsWith(`${contentRoot}${path.sep}`) &&
            existsSync(candidate),
    )
    if (process.env.NODE_ENV === 'production') {
        contentExistenceCache.set(cacheKey, exists)
    }
    return exists
}

export function getAvailableContentLocales(
    segments?: readonly string[],
): Locale[] {
    return LOCALES.filter((locale) =>
        localizedContentExists(locale, segments),
    )
}

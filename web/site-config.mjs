export const SITE_NAME = 'Learn Code'
export const DEFAULT_SITE_URL = 'https://learn-code.evoerax.com'
export const LOCALES = Object.freeze(['en', 'zh'])
export const DEFAULT_LOCALE = 'en'

if (
    new Set(LOCALES).size !== LOCALES.length ||
    !LOCALES.includes(DEFAULT_LOCALE) ||
    LOCALES.some((locale) => !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))
) {
    throw new Error('Site locales must be unique URL-safe language tags.')
}

/**
 * Normalize the optional deployment prefix once, using the same rules in the
 * Next.js config, server metadata, client navigation, and build tooling.
 *
 * @param {string | undefined} value
 */
export function normalizeBasePath(value = '') {
    const configured = value.trim()
    if (!configured || configured === '/') return ''

    const normalized = `/${configured.replace(/^\/+|\/+$/g, '')}`
    const segments = normalized.split('/').slice(1)
    const hasInvalidSegment = segments.some((segment) => {
        try {
            const decoded = decodeURIComponent(segment)
            return (
                decoded === '.' ||
                decoded === '..' ||
                /[\/\\\u0000-\u001f\u007f]/.test(decoded)
            )
        } catch {
            return true
        }
    })

    if (
        /[\s?#\\]/.test(normalized) ||
        normalized.includes('//') ||
        hasInvalidSegment
    ) {
        throw new Error('NEXT_PUBLIC_BASE_PATH must be a URL pathname.')
    }
    return normalized
}

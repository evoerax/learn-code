import type { MetadataRoute } from 'next'
import { getPublicPath, getSiteOrigin } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
    const baseUrl = getSiteOrigin()

    return {
        rules: {
            userAgent: '*',
            allow: getPublicPath('/'),
            disallow: getPublicPath('/private/'),
        },
        sitemap: new URL(getPublicPath('/sitemap.xml'), baseUrl).toString(),
        host: baseUrl,
    }
}

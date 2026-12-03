// @ts-check

import nextra from 'nextra'
import {
    DEFAULT_LOCALE,
    LOCALES,
    normalizeBasePath,
} from './site-config.mjs'

const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH)

const withNextra = nextra({
    defaultShowCopyCode: true,
    latex: true,
})

const securityHeaders = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
    basePath,
    poweredByHeader: false,
    i18n: {
        locales: [...LOCALES],
        defaultLocale: DEFAULT_LOCALE,
    },
    async headers() {
        return [
            {
                source: '/:path*',
                headers: securityHeaders,
            },
        ]
    },
}

export default withNextra(nextConfig)

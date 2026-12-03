import { Head } from 'nextra/components'
import 'katex/dist/katex.min.css'
import '../globals.css'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import {
    DEFAULT_LOCALE,
    getLocalizedPath,
    getPublicPath,
    getSiteOrigin,
    isLocale,
    LOCALES,
    SITE_COPY,
    SITE_NAME,
} from '@/lib/site'

export function generateStaticParams() {
    return LOCALES.map((lang) => ({ lang }))
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ lang: string }>
}): Promise<Metadata> {
    const { lang } = await params
    if (!isLocale(lang)) return {}

    const copy = SITE_COPY[lang]
    return {
        metadataBase: new URL(getSiteOrigin()),
        applicationName: SITE_NAME,
        title: {
            default: copy.title,
            template: `%s — ${SITE_NAME}`,
        },
        description: copy.description,
        icons: {
            icon: getPublicPath('/images/general/icon.svg'),
        },
        alternates: {
            canonical: getLocalizedPath(lang),
            languages: {
                ...Object.fromEntries(
                    LOCALES.map((locale) => [
                        locale,
                        getLocalizedPath(locale),
                    ]),
                ),
                'x-default': getLocalizedPath(DEFAULT_LOCALE),
            },
        },
        openGraph: {
            type: 'website',
            siteName: SITE_NAME,
            locale: lang === 'zh' ? 'zh_CN' : 'en_US',
            title: copy.title,
            description: copy.description,
            url: getLocalizedPath(lang),
        },
        twitter: {
            card: 'summary',
            title: copy.title,
            description: copy.description,
        },
    }
}

export default async function RootLayout({
    children,
    params,
}: {
    children: ReactNode
    params: Promise<{ lang: string }>
}) {
    const { lang } = await params
    if (!isLocale(lang)) notFound()

    return (
        <html lang={lang} dir="ltr" suppressHydrationWarning>
            <Head />
            <body>
                <a href="#main-content" className="skip-link">
                    {SITE_COPY[lang].skipToContent}
                </a>
                {children}
            </body>
        </html>
    )
}

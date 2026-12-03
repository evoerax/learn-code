import { generateStaticParamsFor, importPage } from 'nextra/pages'
import { useMDXComponents as getMDXComponents } from '../../../mdx-components'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocsLayout } from '@/components/docs-layout'
import { getAvailableContentLocales } from '@/lib/content-files'
import { getScopedPageMap } from '@/lib/page-map'
import {
    DEFAULT_LOCALE,
    getLocalizedPath,
    isLocale,
    SITE_NAME,
} from '@/lib/site'

export const generateStaticParams = generateStaticParamsFor('mdxPath')
export const dynamicParams = false

type RouteParams = {
    lang: string
    mdxPath?: string[]
}

type PageProps = {
    params: Promise<RouteParams>
}

function pathFromSegments(segments?: string[]): string {
    return segments?.join('/') ?? ''
}

export async function generateMetadata({
    params: paramsPromise,
}: PageProps): Promise<Metadata> {
    const params = await paramsPromise
    if (!isLocale(params.lang)) return {}

    const availableLocales = getAvailableContentLocales(params.mdxPath)
    if (!availableLocales.includes(params.lang)) return {}

    const { metadata } = await importPage(params.mdxPath, params.lang)
    const path = pathFromSegments(params.mdxPath)
    const pageMetadata = metadata
    const languageEntries = availableLocales.map(
        (locale) => [locale, getLocalizedPath(locale, path)] as const,
    )
    const defaultLocale = availableLocales.includes(DEFAULT_LOCALE)
        ? DEFAULT_LOCALE
        : params.lang
    const canonical = getLocalizedPath(params.lang, path)
    const pageTitle =
        typeof pageMetadata.title === 'string' ? pageMetadata.title : undefined
    const pageDescription =
        typeof pageMetadata.description === 'string'
            ? pageMetadata.description
            : undefined
    const openGraph = pageMetadata.openGraph ?? {}
    const twitter = pageMetadata.twitter ?? {}
    const openGraphType =
        'type' in openGraph ? openGraph.type : undefined
    const alternateOpenGraphLocales = availableLocales
        .filter((locale) => locale !== params.lang)
        .map((locale) => (locale === 'zh' ? 'zh_CN' : 'en_US'))

    return {
        ...pageMetadata,
        alternates: {
            ...(pageMetadata.alternates ?? {}),
            canonical,
            languages: {
                ...Object.fromEntries(languageEntries),
                'x-default': getLocalizedPath(defaultLocale, path),
            },
        },
        openGraph: {
            ...openGraph,
            type: openGraphType ?? (path ? 'article' : 'website'),
            url: canonical,
            siteName: openGraph.siteName ?? SITE_NAME,
            locale:
                openGraph.locale ??
                (params.lang === 'zh' ? 'zh_CN' : 'en_US'),
            ...(openGraph.alternateLocale == null &&
            alternateOpenGraphLocales.length > 0
                ? { alternateLocale: alternateOpenGraphLocales }
                : {}),
            ...(openGraph.title == null && pageTitle
                ? { title: pageTitle }
                : {}),
            ...(openGraph.description == null && pageDescription
                ? { description: pageDescription }
                : {}),
        },
        twitter: {
            ...twitter,
            card: twitter.card ?? 'summary',
            ...(twitter.title == null && pageTitle
                ? { title: pageTitle }
                : {}),
            ...(twitter.description == null && pageDescription
                ? { description: pageDescription }
                : {}),
        },
    }
}

const Wrapper = getMDXComponents().wrapper

export default async function Page(props: PageProps) {
    const params = await props.params
    if (!isLocale(params.lang)) notFound()

    const availableLocales = getAvailableContentLocales(params.mdxPath)
    if (!availableLocales.includes(params.lang)) notFound()

    const result = await importPage(params.mdxPath, params.lang)
    const { default: MDXContent, toc, metadata, sourceCode } = result
    const pageMap = await getScopedPageMap(params.lang, params.mdxPath)

    return (
        <DocsLayout
            lang={params.lang}
            pageMap={pageMap}
            availableLocales={availableLocales}
        >
            <Wrapper toc={toc} metadata={metadata} sourceCode={sourceCode}>
                <MDXContent {...props} params={params} />
            </Wrapper>
        </DocsLayout>
    )
}

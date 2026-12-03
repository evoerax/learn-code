import { Footer, LastUpdated, Layout, Navbar } from 'nextra-theme-docs'
import type { PageMapItem } from 'nextra'
import type { ReactNode } from 'react'
import { NextraSearchDialog } from '@/components/nextra-search-dialog'
import { LocaleSwitch } from '@/components/locale-switch'
import { SITE_COPY, SITE_NAME, type Locale } from '@/lib/site'

type DocsLayoutProps = {
    children: ReactNode
    lang: Locale
    pageMap: PageMapItem[]
    availableLocales: readonly Locale[]
}

export function DocsLayout({
    children,
    lang,
    pageMap,
    availableLocales,
}: DocsLayoutProps) {
    const copy = SITE_COPY[lang]
    const navbar = (
        <Navbar
            projectLink="https://github.com/evoerax/learn-code"
            logo={<b>{SITE_NAME}</b>}
        >
            <LocaleSwitch
                currentLocale={lang}
                availableLocales={availableLocales}
            />
        </Navbar>
    )
    const footer = (
        <Footer>
            {new Date().getFullYear()} © {SITE_NAME} · {copy.license}
        </Footer>
    )

    return (
        <Layout
            navbar={navbar}
            footer={footer}
            pageMap={pageMap}
            docsRepositoryBase="https://github.com/evoerax/learn-code/tree/main/web"
            editLink={copy.editPage}
            feedback={{ content: copy.feedback, labels: 'feedback' }}
            lastUpdated={
                <LastUpdated locale={lang === 'zh' ? 'zh-CN' : 'en-US'}>
                    {copy.lastUpdated}
                </LastUpdated>
            }
            search={
                <NextraSearchDialog
                    lang={lang}
                    placeholder={copy.searchPlaceholder}
                />
            }
            sidebar={{ defaultMenuCollapseLevel: 1 }}
            themeSwitch={copy.theme}
            toc={{ title: copy.tocTitle, backToTop: copy.backToTop }}
        >
            <div id="main-content" tabIndex={-1}>
                {children}
            </div>
        </Layout>
    )
}

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { DEFAULT_LOCALE } from '@/lib/site'

export default function NotFound() {
    const params = useParams<{ lang?: string }>()
    const lang = params?.lang === 'zh' ? 'zh' : DEFAULT_LOCALE
    const isZh = lang === 'zh'

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex min-h-[80dvh] items-center justify-center px-4"
        >
            <div className="text-center">
                <h1 className="text-6xl font-bold mb-4">404</h1>
                <p className="text-xl mb-8">
                    {isZh ? '没有找到这个页面' : 'Page not found'}
                </p>
                <Link
                    href={`/${lang}`}
                    className="inline-flex min-h-11 touch-manipulation items-center rounded-md px-4 text-blue-700 underline-offset-4 transition-colors hover:bg-blue-50 hover:underline active:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-blue-300 dark:hover:bg-blue-950/40 dark:active:bg-blue-950/70"
                >
                    {isZh ? '返回首页' : 'Go back home'}
                </Link>
            </div>
        </main>
    )
}

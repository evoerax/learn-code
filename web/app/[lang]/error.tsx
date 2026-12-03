'use client'

import { useParams } from 'next/navigation'

type ErrorPageProps = {
    error: Error & { digest?: string }
    reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
    const params = useParams<{ lang?: string }>()
    const isZh = params?.lang === 'zh'

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex min-h-[70dvh] items-center justify-center px-4"
        >
            <div className="max-w-lg text-center" role="alert">
                <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-red-700 dark:text-red-300">
                    {isZh ? '页面加载失败' : 'Page failed to load'}
                </p>
                <h1 className="mb-4 text-3xl font-bold">
                    {isZh ? '暂时无法显示此内容' : 'This content is temporarily unavailable'}
                </h1>
                <p className="mb-7 text-gray-600 dark:text-gray-300">
                    {isZh
                        ? '你可以重新尝试加载；如果问题持续存在，请稍后再访问。'
                        : 'Try loading the page again. If the problem continues, come back later.'}
                </p>
                <button
                    type="button"
                    onClick={reset}
                    className="inline-flex min-h-11 touch-manipulation items-center rounded-md border border-current px-5 py-2 font-medium text-blue-700 outline-none transition-colors hover:bg-blue-50 active:bg-blue-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 dark:text-blue-300 dark:hover:bg-blue-950/40 dark:active:bg-blue-950/70"
                >
                    {isZh ? '重新加载' : 'Try again'}
                </button>
                {error.digest && (
                    <p className="mt-5 text-xs text-gray-500">
                        {isZh ? '错误编号' : 'Error reference'}: {error.digest}
                    </p>
                )}
            </div>
        </main>
    )
}

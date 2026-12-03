'use client'

import { usePathname } from 'next/navigation'
import type { ChangeEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import {
    getBasePath,
    isLocale,
    LOCALES,
    stripLocalePrefix,
    type Locale,
} from '@/lib/site'

const LABELS: Record<Locale, string> = {
    en: 'English',
    zh: '简体中文',
}

const COPY: Record<
    Locale,
    { label: string; unavailable: string }
> = {
    en: {
        label: 'Change language',
        unavailable: 'translation unavailable',
    },
    zh: {
        label: '切换语言',
        unavailable: '暂无译文',
    },
}

type Props = {
    currentLocale: Locale
    availableLocales: readonly Locale[]
}

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

export function LocaleSwitch({ currentLocale, availableLocales }: Props) {
    const pathname = usePathname()
    const copy = COPY[currentLocale]

    const onChange = (event: ChangeEvent<HTMLSelectElement>) => {
        const nextLocale = event.target.value
        if (
            !isLocale(nextLocale) ||
            nextLocale === currentLocale ||
            !availableLocales.includes(nextLocale)
        ) {
            return
        }

        const basePath = getBasePath()
        const pathnameWithoutBase =
            basePath &&
            (pathname === basePath || pathname.startsWith(`${basePath}/`))
                ? pathname.slice(basePath.length) || '/'
                : pathname
        const suffix = stripLocalePrefix(pathnameWithoutBase)
        const secureAttribute =
            window.location.protocol === 'https:' ? '; Secure' : ''
        document.cookie = `NEXT_LOCALE=${nextLocale}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax${secureAttribute}`
        window.location.assign(
            `${basePath}/${nextLocale}${suffix}${window.location.search}${window.location.hash}`,
        )
    }

    return (
        <label className="relative inline-flex min-h-11 items-center">
            <span className="sr-only">{copy.label}</span>
            <select
                aria-label={copy.label}
                value={currentLocale}
                onChange={onChange}
                className="min-h-11 cursor-pointer touch-manipulation appearance-none rounded-md border border-transparent bg-transparent py-2 pl-3 pr-8 text-base font-medium outline-none transition-colors hover:bg-black/5 active:bg-black/10 focus-visible:border-current focus-visible:ring-2 focus-visible:ring-current/30 dark:hover:bg-white/10 dark:active:bg-white/15 sm:text-sm"
            >
                {LOCALES.map((locale) => {
                    const isAvailable = availableLocales.includes(locale)
                    return (
                        <option
                            key={locale}
                            value={locale}
                            disabled={!isAvailable}
                        >
                            {LABELS[locale]}
                            {!isAvailable ? ` · ${copy.unavailable}` : ''}
                        </option>
                    )
                })}
            </select>
            <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2 size-4 opacity-60"
            />
        </label>
    )
}

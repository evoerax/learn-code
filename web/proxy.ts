import type { NextRequest, ProxyConfig } from 'next/server'
import { NextResponse } from 'next/server'
import { proxy as nextraLocaleProxy } from 'nextra/locales'
import { isLocale } from '@/lib/site'

const LOCALE_COOKIE = 'NEXT_LOCALE'
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

/**
 * Nextra 的 locales proxy 在「路径已带语言且与 Cookie 一致」时会返回 `undefined`，
 * Next.js 16 的 proxy 需要明确继续链路，否则少数环境下会出现文档一直 Loading。
 */
export function proxy(request: NextRequest) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value
    const hasInvalidLocaleCookie = Boolean(
        cookieLocale && !isLocale(cookieLocale),
    )
    if (hasInvalidLocaleCookie) request.cookies.delete(LOCALE_COOKIE)

    const response = nextraLocaleProxy(request) ?? NextResponse.next()
    const responseLocale = response.cookies.get(LOCALE_COOKIE)?.value

    if (responseLocale && isLocale(responseLocale)) {
        response.cookies.set(LOCALE_COOKIE, responseLocale, {
            maxAge: ONE_YEAR_SECONDS,
            path: '/',
            sameSite: 'lax',
            secure: request.nextUrl.protocol === 'https:',
        })
    } else if (hasInvalidLocaleCookie) {
        response.cookies.delete(LOCALE_COOKIE)
    }

    return response
}

export const config = {
    matcher: [
        '/((?!api|_next/static|_next/image|_pagefind|images|favicon.ico|icon.svg|apple-icon.png|manifest|robots.txt|sitemap.xml).*)',
    ],
} satisfies ProxyConfig

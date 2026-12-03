// @ts-check

import path from 'node:path'
import { LOCALES } from '../../site-config.mjs'

const RESERVED_ROOT_PATTERN =
    /^\/(?:_next|_pagefind|images|api)(?:\/|$)/
const LOCALE_ROUTE_PATTERN = new RegExp(
    `^/(?:${LOCALES.join('|')})(?:/|$)`,
)
const STATIC_ASSET_PATTERN =
    /\.(?:png|jpe?g|gif|svg|webp|avif|ico|pdf|zip|webm|mp4|m4v|mp3|wav|ogg|woff2?|ttf|otf|json|txt|xml|wasm)$/i

/** @param {string} target */
function splitTarget(target) {
    const suffixIndex = target.search(/[?#]/)
    return {
        pathname:
            suffixIndex >= 0 ? target.slice(0, suffixIndex) : target,
        suffix: suffixIndex >= 0 ? target.slice(suffixIndex) : '',
    }
}

/** @param {string} pathname */
function routeFromMarkdownPath(pathname) {
    const route = pathname
        .replace(/\.mdx?$/i, '')
        .replace(/\/index$/i, '')
    return route || '/'
}

/** @param {string} target */
export function isRelativeInternalTarget(target) {
    return (
        Boolean(target) &&
        !target.startsWith('/') &&
        !target.startsWith('#') &&
        !target.startsWith('?') &&
        !/^[a-z][a-z\d+.-]*:/i.test(target)
    )
}

/**
 * Convert Markdown and JSX links to locale-prefixed public routes. Relative
 * targets are resolved from the source article, not the process directory.
 *
 * @param {string} target
 * @param {string} locale
 * @param {string} sourceRelativePath
 */
export function normalizeInternalTarget(
    target,
    locale,
    sourceRelativePath,
) {
    if (
        !target ||
        target.startsWith('//') ||
        target.startsWith('#') ||
        target.startsWith('?') ||
        /^[a-z][a-z\d+.-]*:/i.test(target)
    ) {
        return target
    }

    const { pathname, suffix } = splitTarget(target)
    if (!pathname) return target

    if (pathname.startsWith('/')) {
        if (
            RESERVED_ROOT_PATTERN.test(pathname) ||
            STATIC_ASSET_PATTERN.test(pathname)
        ) {
            return target
        }

        const route = routeFromMarkdownPath(pathname)
        if (LOCALE_ROUTE_PATTERN.test(route)) return `${route}${suffix}`
        return `/${locale}${route === '/' ? '' : route}${suffix}`
    }

    const sourcePath = sourceRelativePath.split(path.sep).join('/')
    const sourceDirectory = path.posix.dirname(`/${sourcePath}`)
    const resolvedPath = path.posix.normalize(
        path.posix.join(sourceDirectory, pathname),
    )
    if (STATIC_ASSET_PATTERN.test(resolvedPath)) return target

    const route = routeFromMarkdownPath(resolvedPath)
    return `/${locale}${route === '/' ? '' : route}${suffix}`
}

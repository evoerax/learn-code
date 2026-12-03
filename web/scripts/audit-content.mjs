import fs from 'node:fs'
import path from 'node:path'
import {
    collectFencedCodeBlocks,
    stripMarkdownNonProse,
    walkMarkdownFiles,
} from './lib/content-files.mjs'
import {
    isRelativeInternalTarget,
    normalizeInternalTarget,
} from './lib/internal-links.mjs'
import { LOCALES } from '../site-config.mjs'

const CONTENT_ROOT = path.resolve('content')
const LOCALE_ALTERNATION = LOCALES.join('|')
const LOCALE_ROUTE_PATTERN = new RegExp(
    `^/(?:${LOCALE_ALTERNATION})(?:/|$)`,
)
const LOCALE_PROSE_PATH_PATTERN = new RegExp(
    `/(?:${LOCALE_ALTERNATION})(?=/)`,
    'g',
)
const strict = process.argv.includes('--strict')
const sectionArgument = process.argv.find((argument) =>
    argument.startsWith('--section='),
)
const selectedSection = sectionArgument?.slice('--section='.length) || null
const MIN_PROSE_BYTES = 600
const MAX_DESCRIPTION_LENGTH = 220

if (selectedSection && !/^[a-z0-9-]+$/.test(selectedSection)) {
    throw new Error(
        'The --section value must be a top-level content directory name.',
    )
}

function relativeContentPath(locale, file) {
    return path.relative(path.join(CONTENT_ROOT, locale), file)
}

function routeKeyFromRelativePath(relativePath) {
    const normalizedPath = relativePath.split(path.sep).join('/')
    const withoutExtension = normalizedPath.replace(/\.mdx?$/, '')
    const withoutIndex = withoutExtension.replace(/(^|\/)index$/, '')
    return withoutIndex || '/'
}

function routeFromRelativePath(locale, relativePath) {
    const routeKey = routeKeyFromRelativePath(relativePath)
    return `/${locale}${routeKey === '/' ? '' : `/${routeKey}`}`.replace(
        /\/+/g,
        '/',
    )
}

function sectionFromRelativePath(relativePath) {
    const [section] = relativePath.split(path.sep)
    return section.includes('.') ? '(home)' : section
}

function isLeafArticle(relativePath) {
    const basename = path.basename(relativePath).replace(/\.mdx?$/, '')
    return basename !== 'index' && basename !== 'overview'
}

function cleanRoute(value) {
    const withoutQuery = value.split(/[?#]/, 1)[0]
    if (!withoutQuery) return '/'
    try {
        return decodeURI(withoutQuery).replace(/\/$/, '') || '/'
    } catch {
        return withoutQuery.replace(/\/$/, '') || '/'
    }
}

function getFrontmatter(content) {
    if (!content.startsWith('---')) return null
    const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
    return match ? { raw: match[1] } : { malformed: true }
}

function frontmatterValue(raw, key) {
    const match = raw.match(new RegExp(`^${key}\\s*:\\s*(.+)$`, 'm'))
    return match?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? ''
}

function normalizeLocalizedProse(content) {
    return stripMarkdownNonProse(content)
        .replace(/^\s*(?:import|export)\s+.+$/gm, '')
        .replace(LOCALE_PROSE_PATH_PATTERN, '/{locale}')
        .replace(/\s+/g, ' ')
        .trim()
}

function extractLinkTargets(content) {
    const withoutCode = stripMarkdownNonProse(content)
    const links = []
    const patterns = [
        /\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g,
        /\bhref\s*=\s*["']([^"']+)["']/g,
    ]

    for (const pattern of patterns) {
        for (const match of withoutCode.matchAll(pattern)) {
            if (match[1]) links.push(match[1])
        }
    }
    return links
}

function sample(values, limit = 8) {
    return values.slice(0, limit).join(', ')
}

const allFilesByLocale = Object.fromEntries(
    LOCALES.map((locale) => [
        locale,
        walkMarkdownFiles(path.join(CONTENT_ROOT, locale)),
    ]),
)
const filesByLocale = Object.fromEntries(
    LOCALES.map((locale) => [
        locale,
        allFilesByLocale[locale].filter(
            (file) =>
                !selectedSection ||
                sectionFromRelativePath(
                    relativeContentPath(locale, file),
                ) === selectedSection,
        ),
    ]),
)

if (
    selectedSection &&
    LOCALES.every((locale) => filesByLocale[locale].length === 0)
) {
    throw new Error(`Unknown content section: ${selectedSection}`)
}
const routeKeysByLocale = Object.fromEntries(
    LOCALES.map((locale) => [
        locale,
        new Set(
            filesByLocale[locale].map((file) =>
                routeKeyFromRelativePath(relativeContentPath(locale, file)),
            ),
        ),
    ]),
)
const contentByRouteByLocale = Object.fromEntries(
    LOCALES.map((locale) => [locale, new Map()]),
)

const routeOwners = new Map()
const routeSet = new Set()
const errors = []
const audit = {
    missingFrontmatter: [],
    missingDescription: [],
    missingH1: [],
    shortDrafts: [],
    todoMarkers: [],
    unescapedCurrency: [],
    unresolvedLinks: [],
    unprefixedLinks: [],
    relativeLinks: [],
    placeholderTemplates: [],
    invalidJsonFences: [],
    unclosedCodeFences: [],
    identicalLocalizedBodies: [],
    localePointerStubs: [],
    longDescriptions: [],
    missingSources: [],
}

for (const locale of LOCALES) {
    for (const file of allFilesByLocale[locale]) {
        const relativePath = relativeContentPath(locale, file)
        const route = routeFromRelativePath(locale, relativePath)

        if (routeOwners.has(route)) {
            errors.push(
                `${locale}/${relativePath}: duplicate route ${route} (also ${routeOwners.get(route)})`,
            )
        } else {
            routeOwners.set(route, `${locale}/${relativePath}`)
            routeSet.add(route)
        }
    }
}

for (const locale of LOCALES) {
    for (const file of filesByLocale[locale]) {
        const relativePath = relativeContentPath(locale, file)
        const content = fs.readFileSync(file, 'utf8')
        const routeKey = routeKeyFromRelativePath(relativePath)
        contentByRouteByLocale[locale].set(routeKey, content)
        const frontmatter = getFrontmatter(content)
        const prose = stripMarkdownNonProse(content)

        if (!content.trim()) {
            errors.push(`${relativePath}: empty content file`)
        }

        if (frontmatter && 'malformed' in frontmatter) {
            errors.push(`${locale}/${relativePath}: malformed frontmatter`)
        } else if (!frontmatter) {
            audit.missingFrontmatter.push(`${locale}/${relativePath}`)
        } else {
            const title = frontmatterValue(frontmatter.raw, 'title')
            const description = frontmatterValue(
                frontmatter.raw,
                'description',
            )
            if (!title) {
                errors.push(`${locale}/${relativePath}: empty frontmatter title`)
            }
            if (!description) {
                audit.missingDescription.push(`${locale}/${relativePath}`)
            } else if ([...description].length > MAX_DESCRIPTION_LENGTH) {
                audit.longDescriptions.push(`${locale}/${relativePath}`)
            }
        }

        if (!/^#\s+\S/m.test(prose) && !/<Timeline\b/.test(prose)) {
            audit.missingH1.push(`${locale}/${relativePath}`)
        }
        if (Buffer.byteLength(prose.trim()) < MIN_PROSE_BYTES) {
            audit.shortDrafts.push(`${locale}/${relativePath}`)
        }
        if (
            /\b(?:TODO|TBD)\b|coming soon|待补充|待展开|敬请期待|占位稿|\bconceptual stub\b/i.test(
                prose,
            )
        ) {
            audit.todoMarkers.push(`${locale}/${relativePath}`)
        }
        if (
            /用于承载该方向的研究问题、代表技术、课程入口和扩展阅读/.test(
                prose,
            )
        ) {
            audit.placeholderTemplates.push(`${locale}/${relativePath}`)
        }
        if (
            /\bconcise mirror\b|\bfuller (?:Chinese|English) (?:entry|page)\b|(?:完整|详细)(?:中文|英文)?(?:条目|页面).{0,40}(?:见|位于)/i.test(
                prose,
            )
        ) {
            audit.localePointerStubs.push(`${locale}/${relativePath}`)
        }
        if (
            isLeafArticle(relativePath) &&
            Buffer.byteLength(prose.trim()) >= MIN_PROSE_BYTES &&
            !/https?:\/\/|\bdoi:\s*|\bdoi\.org\/|\barxiv\.org\/|^##\s+(?:References|Sources|参考资料|参考文献|来源)\s*$/im.test(
                prose,
            )
        ) {
            audit.missingSources.push(`${locale}/${relativePath}`)
        }
        for (const block of collectFencedCodeBlocks(content)) {
            if (!block.closed) {
                audit.unclosedCodeFences.push(
                    `${locale}/${relativePath}:${block.startLine}`,
                )
                continue
            }
            if (block.language !== 'json') continue
            try {
                JSON.parse(block.content)
            } catch {
                audit.invalidJsonFences.push(
                    `${locale}/${relativePath}:${block.startLine}`,
                )
            }
        }
        if (
            relativePath.split(path.sep).includes('companies') &&
            /(?<!\\)\$(?=\d)/.test(stripMarkdownNonProse(content))
        ) {
            audit.unescapedCurrency.push(`${locale}/${relativePath}`)
        }

        for (const link of extractLinkTargets(content)) {
            let targetLink = link
            if (isRelativeInternalTarget(link)) {
                audit.relativeLinks.push(
                    `${locale}/${relativePath} → ${link}`,
                )
                targetLink = normalizeInternalTarget(
                    link,
                    locale,
                    relativePath,
                )
            }
            if (!targetLink.startsWith('/')) continue
            if (
                targetLink.startsWith('//') ||
                /^\/(?:_next|_pagefind|images|api)(?:\/|$)/.test(targetLink) ||
                /\.(?:png|jpe?g|gif|svg|webp|avif|ico|pdf|zip|webm|mp4|m4v|mp3|wav|ogg|woff2?|ttf|otf|json|txt|xml|wasm)(?:[?#]|$)/i.test(
                    targetLink,
                )
            ) {
                continue
            }

            const cleanLink = cleanRoute(targetLink)
            const hasLocale = LOCALE_ROUTE_PATTERN.test(cleanLink)
            const target =
                cleanLink === '/'
                    ? `/${locale}`
                    : hasLocale
                      ? cleanLink
                      : `/${locale}${cleanLink}`

            if (!hasLocale && cleanLink !== '/') {
                audit.unprefixedLinks.push(
                    `${locale}/${relativePath} → ${cleanLink}`,
                )
            }
            if (!routeSet.has(target)) {
                audit.unresolvedLinks.push(
                    `${locale}/${relativePath} → ${target}`,
                )
            }
        }
    }
}

for (const routeKey of routeKeysByLocale.en) {
    const english = contentByRouteByLocale.en.get(routeKey)
    const chinese = contentByRouteByLocale.zh.get(routeKey)
    if (!english || !chinese) continue

    const normalizedEnglish = normalizeLocalizedProse(english)
    const normalizedChinese = normalizeLocalizedProse(chinese)
    if (
        normalizedEnglish.length >= 200 &&
        normalizedEnglish === normalizedChinese
    ) {
        audit.identicalLocalizedBodies.push(routeKey)
    }
}

const missingByLocale = Object.fromEntries(
    LOCALES.map((locale) => {
        const otherLocale = locale === 'en' ? 'zh' : 'en'
        return [
            locale,
            [...routeKeysByLocale[locale]].filter(
                (routeKey) => !routeKeysByLocale[otherLocale].has(routeKey),
            ),
        ]
    }),
)

const totalFiles = LOCALES.reduce(
    (total, locale) => total + filesByLocale[locale].length,
    0,
)
const sectionCoverage = [
    ...new Set(
        LOCALES.flatMap((locale) =>
            filesByLocale[locale].map((file) =>
                sectionFromRelativePath(relativeContentPath(locale, file)),
            ),
        ),
    ),
]
    .sort()
    .map((section) => ({
        section,
        counts: Object.fromEntries(
            LOCALES.map((locale) => [
                locale,
                filesByLocale[locale].filter(
                    (file) =>
                        sectionFromRelativePath(
                            relativeContentPath(locale, file),
                        ) === section,
                ).length,
            ]),
        ),
    }))
for (const [label, values] of [
    ['missing frontmatter', audit.missingFrontmatter],
    ['missing descriptions', audit.missingDescription],
    ['missing H1 headings', audit.missingH1],
    ['unclosed code fences', audit.unclosedCodeFences],
    ['company pages with currency parsed as math', audit.unescapedCurrency],
    ['unresolved internal links', audit.unresolvedLinks],
    ['internal links without a locale prefix', audit.unprefixedLinks],
]) {
    if (values.length > 0) {
        errors.push(`${values.length} ${label}`)
    }
}

const warningCount =
    Object.values(audit).reduce((total, values) => total + values.length, 0) +
    missingByLocale.en.length +
    missingByLocale.zh.length

console.log(
    `Content audit${selectedSection ? ` [${selectedSection}]` : ''}: ${totalFiles} files (en ${filesByLocale.en.length}, zh ${filesByLocale.zh.length})`,
)
console.log(
    `Frontmatter: ${audit.missingFrontmatter.length} missing, ${audit.missingDescription.length} descriptions missing`,
)
console.log(
    `Draft signals: ${audit.shortDrafts.length} prose bodies under ${MIN_PROSE_BYTES} B, ${audit.todoMarkers.length} with draft markers, ${audit.placeholderTemplates.length} repeated placeholders, ${audit.localePointerStubs.length} locale-pointer stubs, ${audit.missingH1.length} without H1`,
)
console.log(
    `Editorial signals: ${audit.missingSources.length} substantial leaf pages without source links, ${audit.longDescriptions.length} descriptions over ${MAX_DESCRIPTION_LENGTH} characters`,
)
console.log(
    `Markdown safety: ${audit.unescapedCurrency.length} company pages with currency parsed as math, ${audit.invalidJsonFences.length} invalid JSON fences, ${audit.unclosedCodeFences.length} unclosed code fences`,
)
console.log(
    `Locale parity: ${missingByLocale.en.length} EN-only routes, ${missingByLocale.zh.length} ZH-only routes, ${audit.identicalLocalizedBodies.length} paired pages with identical prose`,
)
console.log(
    `Links: ${audit.unresolvedLinks.length} unresolved, ${audit.unprefixedLinks.length} without locale prefix, ${audit.relativeLinks.length} relative`,
)
console.log(
    `Section coverage: ${sectionCoverage
        .map(({ section, counts }) => `${section} en:${counts.en} zh:${counts.zh}`)
        .join(' | ')}`,
)

for (const [label, values] of [
    ['Missing frontmatter', audit.missingFrontmatter],
    ['Missing descriptions', audit.missingDescription],
    ['Short drafts', audit.shortDrafts],
    ['TODO/stub markers', audit.todoMarkers],
    ['Repeated placeholder templates', audit.placeholderTemplates],
    ['Locale-pointer stubs', audit.localePointerStubs],
    ['Leaf pages without source links', audit.missingSources],
    ['Descriptions over 220 characters', audit.longDescriptions],
    ['Invalid JSON fences', audit.invalidJsonFences],
    ['Unclosed code fences', audit.unclosedCodeFences],
    ['Paired pages with identical prose', audit.identicalLocalizedBodies],
    ['Currency parsed as math', audit.unescapedCurrency],
    ['Missing H1', audit.missingH1],
    ['Unresolved links', audit.unresolvedLinks],
    ['Unprefixed links', audit.unprefixedLinks],
    ['Relative links', audit.relativeLinks],
    ['EN-only routes', missingByLocale.en],
    ['ZH-only routes', missingByLocale.zh],
]) {
    if (values.length > 0) {
        console.log(`- ${label}: ${sample(values)}`)
    }
}

if (errors.length > 0) {
    console.error(`Content errors (${errors.length}):`)
    for (const error of errors) console.error(`- ${error}`)
}

if (strict && warningCount > 0) {
    console.error(`Strict audit failed with ${warningCount} warnings.`)
}

process.exitCode = errors.length > 0 || (strict && warningCount > 0) ? 1 : 0

import {
  DEFAULT_LOCALE,
  DEFAULT_SITE_URL,
  LOCALES,
  normalizeBasePath,
  SITE_NAME,
} from '@/site-config.mjs'

export {
  DEFAULT_LOCALE,
  DEFAULT_SITE_URL,
  LOCALES,
  SITE_NAME,
}

export type Locale = (typeof LOCALES)[number]
const LOCALE_PATH_PATTERN = new RegExp(
  `^/(?:${LOCALES.join('|')})(?=/|$)`,
)

export const SITE_COPY: Record<
  Locale,
  {
    title: string
    description: string
    searchPlaceholder: string
    editPage: string
    feedback: string
    lastUpdated: string
    tocTitle: string
    backToTop: string
    skipToContent: string
    license: string
    theme: {
      dark: string
      light: string
      system: string
    }
  }
> = {
  en: {
    title: 'Learn Code — Computer Science & AI Knowledge Base',
    description:
      'A bilingual guide to programming languages, AI, AGI, core computer science, hardware, datasets, software, Web3, and the technology industry.',
    searchPlaceholder: 'Search the knowledge base…',
    editPage: 'Edit this page',
    feedback: 'Question? Give feedback',
    lastUpdated: 'Last updated on',
    tocTitle: 'On this page',
    backToTop: 'Scroll to top',
    skipToContent: 'Skip to main content',
    license: 'MIT License',
    theme: { dark: 'Dark', light: 'Light', system: 'System' },
  },
  zh: {
    title: 'Learn Code — 计算机科学与 AI 知识库',
    description:
      '双语探索编程语言、AI、AGI、计算机科学主干、智能硬件、数据集、软件、Web3 与科技产业。',
    searchPlaceholder: '搜索知识库…',
    editPage: '编辑本页',
    feedback: '发现问题？提交反馈',
    lastUpdated: '最后更新于',
    tocTitle: '本页目录',
    backToTop: '返回顶部',
    skipToContent: '跳到正文',
    license: 'MIT 许可证',
    theme: { dark: '深色', light: '浅色', system: '跟随系统' },
  },
}

export function isLocale(value: string): value is Locale {
  return LOCALES.some((locale) => locale === value)
}

export function stripLocalePrefix(pathname: string): string {
  return pathname.replace(LOCALE_PATH_PATTERN, '')
}

export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (!configured) return DEFAULT_SITE_URL

  try {
    const url = new URL(configured)
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:'
    const isOriginOnly =
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    if (!isHttp || !isOriginOnly) {
      throw new Error('not an HTTP(S) origin')
    }
    return url.origin
  } catch (error) {
    throw new Error(
      'NEXT_PUBLIC_SITE_URL must be an HTTP(S) origin without a path, query, hash, or credentials.',
      { cause: error },
    )
  }
}

export function getBasePath(): string {
  return normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH)
}

export function getPublicPath(pathname = '/'): string {
  const normalizedPath = `/${pathname.replace(/^\/+/, '')}`
  return `${getBasePath()}${normalizedPath}`
}

export function getLocalizedPath(locale: Locale, path = ''): string {
  const suffix = path ? `/${path.replace(/^\/+|\/+$/g, '')}` : ''
  return getPublicPath(`/${locale}${suffix}`)
}

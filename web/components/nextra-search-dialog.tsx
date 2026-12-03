'use client'

import {
    type ReactNode,
    useEffect,
    useId,
    useState,
    useSyncExternalStore,
} from 'react'
import {
    CommandDialog,
    CommandGroup,
    CommandItem,
    CommandList,
} from '@/components/ui/command'
import { SearchIcon } from 'lucide-react'
import { Command as CommandPrimitive } from 'cmdk'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { Kbd } from '@/components/ui/kbd'
import type { Locale } from '@/lib/site'
import {
    searchPagefind,
    type PagefindResult,
} from '@/lib/pagefind-client'

type Props = {
    lang: Locale
    placeholder?: string
}

type QuickLink = {
    title: string
    description: string
    url: string
}

const QUICK_LINKS: Record<Locale, QuickLink[]> = {
    en: [
        {
            title: 'Programming Languages',
            description: 'Eight decades of language design and evolution',
            url: '/en/timeline',
        },
        {
            title: 'AI Models',
            description: 'Architectures, releases, and model families',
            url: '/en/ais/overview',
        },
        {
            title: 'Core Computer Science',
            description: 'Systems, theory, security, HCI, and engineering',
            url: '/en/noaics/overview',
        },
        {
            title: 'AGI',
            description: 'Foundations, training, reasoning, and efficiency',
            url: '/en/agi/overview',
        },
        {
            title: 'Hardware',
            description: 'Electronics, embedded systems, and whole products',
            url: '/en/hardware/overview',
        },
        {
            title: 'AI Datasets',
            description: 'Datasets for language, vision, speech, and robotics',
            url: '/en/datasets/overview',
        },
    ],
    zh: [
        {
            title: '编程语言',
            description: '八十年编程语言设计与演进',
            url: '/zh/timeline',
        },
        {
            title: 'AI 模型',
            description: '模型架构、发布时间线与主要家族',
            url: '/zh/ais/overview',
        },
        {
            title: '计算机科学主干',
            description: '系统、理论、安全、HCI 与软件工程',
            url: '/zh/noaics/overview',
        },
        {
            title: 'AGI',
            description: '基础、训练、推理与效率',
            url: '/zh/agi/overview',
        },
        {
            title: '智能硬件',
            description: '电子、嵌入式系统与完整产品',
            url: '/zh/hardware/overview',
        },
        {
            title: 'AI 数据集',
            description: '语言、视觉、语音与机器人数据集',
            url: '/zh/datasets/overview',
        },
    ],
}

const UI_COPY = {
    en: {
        explore: 'Explore',
        loading: 'Searching…',
        noResults: 'No results found.',
        noResultsHint: 'Try a broader keyword or continue from a section below.',
        loadError: 'Search is temporarily unavailable. Please retry shortly.',
        searchError: 'Search failed. Please retry.',
        resultsLabel: 'Search results',
        dialogTitle: 'Search Learn Code',
        dialogDescription: 'Search articles across the Learn Code knowledge base.',
        close: 'Close search',
        retry: 'Retry',
    },
    zh: {
        explore: '快速入口',
        loading: '正在搜索…',
        noResults: '没有找到相关内容。',
        noResultsHint: '请尝试更宽泛的关键词，或从下方栏目继续浏览。',
        loadError: '搜索暂时不可用，请稍后重试。',
        searchError: '搜索失败，请重试。',
        resultsLabel: '搜索结果',
        dialogTitle: '搜索 Learn Code',
        dialogDescription: '搜索 Learn Code 知识库中的文章。',
        close: '关闭搜索',
        retry: '重试',
    },
} satisfies Record<
    Locale,
    {
        explore: string
        loading: string
        noResults: string
        noResultsHint: string
        loadError: string
        searchError: string
        resultsLabel: string
        dialogTitle: string
        dialogDescription: string
        close: string
        retry: string
    }
>

let searchOpen = false
let searchOwner: string | null = null
const searchInstances: string[] = []
const searchListeners = new Set<() => void>()

function emitSearchState() {
    for (const listener of searchListeners) listener()
}

function subscribeSearch(listener: () => void) {
    searchListeners.add(listener)
    return () => searchListeners.delete(listener)
}

function setSearchOpen(nextOpen: boolean) {
    if (searchOpen === nextOpen) return
    searchOpen = nextOpen
    emitSearchState()
}

function registerSearchInstance(instanceId: string) {
    if (!searchInstances.includes(instanceId)) {
        searchInstances.push(instanceId)
    }
    if (!searchOwner) searchOwner = searchInstances[0] ?? null
    emitSearchState()

    return () => {
        const index = searchInstances.indexOf(instanceId)
        if (index >= 0) searchInstances.splice(index, 1)
        if (searchOwner === instanceId) {
            searchOwner = searchInstances[0] ?? null
        }
        if (!searchOwner) searchOpen = false
        emitSearchState()
    }
}

const getSearchOpen = () => searchOpen
const getSearchOwner = () => searchOwner
const getServerSearchOpen = () => false
const getServerSearchOwner = () => null
const DIALOG_EXIT_DURATION_MS = 200
const TEXT_INPUT_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA'])

export function NextraSearchDialog({
    lang,
    placeholder = UI_COPY[lang].resultsLabel,
}: Props) {
    const router = useRouter()
    const instanceId = useId()
    const open = useSyncExternalStore(
        subscribeSearch,
        getSearchOpen,
        getServerSearchOpen,
    )
    const owner = useSyncExternalStore(
        subscribeSearch,
        getSearchOwner,
        getServerSearchOwner,
    )
    const isOwner = owner === instanceId
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<PagefindResult[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [retryVersion, setRetryVersion] = useState(0)
    const copy = UI_COPY[lang]

    useEffect(
        () => registerSearchInstance(instanceId),
        [instanceId],
    )

    useEffect(() => {
        if (!isOwner) return

        const onKeyDown = (event: KeyboardEvent) => {
            const activeElement = document.activeElement
            const isEditing =
                activeElement instanceof HTMLElement &&
                (TEXT_INPUT_TAGS.has(activeElement.tagName) ||
                    activeElement.isContentEditable)
            if (
                !event.repeat &&
                !event.altKey &&
                !event.shiftKey &&
                event.key.toLowerCase() === 'k' &&
                (event.metaKey || event.ctrlKey) &&
                (searchOpen || !isEditing)
            ) {
                event.preventDefault()
                setSearchOpen(!searchOpen)
            }
            if (event.key === 'Escape') setSearchOpen(false)
        }

        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [isOwner])

    useEffect(() => {
        if (!isOwner || open) return

        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches
        const timeoutId = window.setTimeout(() => {
            setQuery('')
            setResults([])
            setError('')
            setLoading(false)
            setRetryVersion(0)
        }, reduceMotion ? 0 : DIALOG_EXIT_DURATION_MS)

        return () => window.clearTimeout(timeoutId)
    }, [isOwner, open])

    useEffect(() => {
        if (!isOwner || !open) return

        let active = true

        async function handleSearch(value: string) {
            const normalizedQuery = value.trim()
            if (!normalizedQuery) {
                setResults([])
                setError('')
                setLoading(false)
                return
            }

            setError('')
            setLoading(true)

            try {
                const data = await searchPagefind(normalizedQuery)
                if (!active) return

                setResults(data)
                setError('')
            } catch (searchError) {
                if (!active) return
                const isLoadError =
                    searchError instanceof Error &&
                    searchError.message.includes('index unavailable')
                setError(isLoadError ? copy.loadError : copy.searchError)
                setResults([])
            } finally {
                if (active) setLoading(false)
            }
        }

        void handleSearch(query)
        return () => {
            active = false
        }
    }, [copy.loadError, copy.searchError, isOwner, open, query, retryVersion])

    const navigate = (url: string) => {
        setSearchOpen(false)
        router.push(url)
    }

    return (
        <>
            <SearchTrigger
                placeholder={placeholder}
                onClick={() => setSearchOpen(true)}
            />

            {isOwner && (
                <CommandDialog
                    open={open}
                    onOpenChange={setSearchOpen}
                    title={copy.dialogTitle}
                    description={copy.dialogDescription}
                    closeLabel={copy.close}
                    shouldFilter={false}
                    className="!max-w-[800px] overflow-hidden border-none !bg-transparent px-2 shadow-none [&_.bg-popover]:bg-transparent"
                >
                    <div className="border-border relative overflow-hidden rounded-2xl border bg-background shadow-2xl">
                        <SearchInput
                            placeholder={placeholder}
                            query={query}
                            onQueryChange={setQuery}
                        />

                        <CommandList
                            className="h-[min(24rem,65vh)] max-h-[min(24rem,65vh)]"
                            aria-label={copy.resultsLabel}
                            aria-busy={loading}
                        >
                            {!query.trim() ? (
                                <SearchWelcome
                                    heading={copy.explore}
                                    links={QUICK_LINKS[lang]}
                                    onSelect={navigate}
                                />
                            ) : error ? (
                                <SearchError
                                    message={error}
                                    retryLabel={copy.retry}
                                    onRetry={() => setRetryVersion((value) => value + 1)}
                                />
                            ) : loading ? (
                                <SearchLoading message={copy.loading} />
                            ) : results.length === 0 ? (
                                <SearchNoResults
                                    message={copy.noResults}
                                    hint={copy.noResultsHint}
                                    heading={copy.explore}
                                    links={QUICK_LINKS[lang]}
                                    onSelect={navigate}
                                />
                            ) : (
                                <SearchResults
                                    results={results}
                                    query={query}
                                    onSelect={navigate}
                                />
                            )}
                        </CommandList>
                    </div>
                </CommandDialog>
            )}
        </>
    )
}

function SearchNoResults({
    message,
    hint,
    heading,
    links,
    onSelect,
}: {
    message: string
    hint: string
    heading: string
    links: QuickLink[]
    onSelect: (url: string) => void
}) {
    return (
        <>
            <div className="px-4 py-5 text-center" role="status">
                <p className="text-sm font-medium">{message}</p>
                <p className="text-muted-foreground mt-1 text-xs">{hint}</p>
            </div>
            <SearchWelcome
                heading={heading}
                links={links}
                onSelect={onSelect}
            />
        </>
    )
}

function SearchWelcome({
    heading,
    links,
    onSelect,
}: {
    heading: string
    links: QuickLink[]
    onSelect: (url: string) => void
}) {
    return (
        <CommandGroup heading={heading}>
            {links.map((link) => (
                <SearchItem
                    key={link.url}
                    value={link.title}
                    title={link.title}
                    description={link.description}
                    onSelect={() => onSelect(link.url)}
                />
            ))}
        </CommandGroup>
    )
}

function SearchInput({
    placeholder,
    query,
    onQueryChange,
}: {
    placeholder: string
    query: string
    onQueryChange: (value: string) => void
}) {
    return (
        <div className="p-2 pr-12">
            <div className="bg-input focus-within:border-ring focus-within:ring-ring/40 flex h-11 w-full items-center gap-2 rounded-lg border border-transparent px-3 transition-[border-color,box-shadow] focus-within:ring-[3px]">
                <SearchIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 opacity-50"
                />
                <CommandPrimitive.Input
                    data-slot="command-input"
                    className={cn(
                        'placeholder:text-muted-foreground flex h-11 w-full rounded-md bg-transparent py-3 text-base outline-hidden disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
                    )}
                    aria-label={placeholder}
                    autoComplete="off"
                    enterKeyHint="search"
                    placeholder={placeholder}
                    spellCheck={false}
                    value={query}
                    onValueChange={onQueryChange}
                />
            </div>
        </div>
    )
}

function SearchTrigger({
    placeholder,
    onClick,
}: {
    placeholder: string
    onClick: () => void
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'border-input inline-flex min-h-11 w-full min-w-0 cursor-pointer touch-manipulation items-center gap-2 rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs outline-none',
                'transition-[border-color,background-color,box-shadow] hover:border-gray-300 active:bg-black/5 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:border-white/40 dark:active:bg-white/10',
                'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            )}
            aria-label={placeholder}
            aria-keyshortcuts="Control+K Meta+K"
        >
            <SearchIcon aria-hidden="true" className="size-4" />
            <span className="truncate">{placeholder}</span>
            <Kbd className="ml-auto hidden sm:inline-flex">
                <span className="text-[10px]">⌘/Ctrl</span>K
            </Kbd>
        </button>
    )
}

function SearchLoading({ message }: { message: string }) {
    return (
        <div
            className="py-6 text-center text-sm text-gray-500"
            role="status"
            aria-live="polite"
        >
            <div
                aria-hidden="true"
                className="inline-block motion-safe:animate-spin rounded-full h-4 w-4 border-b-2 border-current"
            />
            <span className="ml-2">{message}</span>
        </div>
    )
}

function SearchError({
    message,
    retryLabel,
    onRetry,
}: {
    message: string
    retryLabel: string
    onRetry: () => void
}) {
    return (
        <div
            className="flex flex-col items-center gap-3 px-4 py-6 text-center text-sm text-red-600 dark:text-red-400"
            role="alert"
        >
            <span>{message}</span>
            <button
                type="button"
                onClick={onRetry}
                className="min-h-11 touch-manipulation rounded-md border border-current px-4 py-2 font-medium outline-none transition-colors hover:bg-red-50 active:bg-red-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 dark:hover:bg-red-950/40 dark:active:bg-red-950/70"
            >
                {retryLabel}
            </button>
        </div>
    )
}

function SearchItem({
    title,
    description,
    onSelect,
    value,
}: {
    title: ReactNode
    description?: ReactNode
    onSelect: () => void
    value: string
}) {
    return (
        <CommandItem
            onSelect={onSelect}
            value={value}
            className="cursor-pointer py-3"
        >
            <div className="flex flex-col gap-1 w-full">
                <div className="font-semibold">{title}</div>
                {description && (
                    <div className="text-muted-foreground line-clamp-2 text-xs">
                        {description}
                    </div>
                )}
            </div>
        </CommandItem>
    )
}

function SearchResults({
    results,
    query,
    onSelect,
}: {
    results: PagefindResult[]
    query: string
    onSelect: (url: string) => void
}) {
    return (
        <>
            {results.map((result) => {
                const subResults =
                    result.sub_results.length > 0
                        ? result.sub_results
                        : [
                              {
                                  title: result.meta.title,
                                  excerpt: result.excerpt,
                                  url: result.url,
                              },
                          ]

                return (
                    <CommandGroup
                        key={result.raw_url || result.url}
                        heading={result.meta.title}
                    >
                        {subResults.map((subResult) => {
                            const excerpt = truncateText(
                                stripMarkup(subResult.excerpt),
                                140,
                            )
                            const title = subResult.title || result.meta.title

                            return (
                                <SearchItem
                                    key={subResult.url}
                                    value={`${result.meta.title} ${title} ${subResult.url}`}
                                    title={highlightQuery(title, query)}
                                    description={
                                        excerpt
                                            ? highlightQuery(excerpt, query)
                                            : undefined
                                    }
                                    onSelect={() => onSelect(subResult.url)}
                                />
                            )
                        })}
                    </CommandGroup>
                )
            })}
        </>
    )
}

const HTML_ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
}

function decodeHtmlEntities(value: string): string {
    return value.replace(
        /&(#(?:x[\da-f]+|\d+)|amp|apos|gt|lt|nbsp|quot);/gi,
        (entity, token: string) => {
            if (!token.startsWith('#')) {
                return HTML_ENTITIES[token.toLowerCase()] ?? entity
            }

            const hexadecimal = token[1]?.toLowerCase() === 'x'
            const codePoint = Number.parseInt(
                token.slice(hexadecimal ? 2 : 1),
                hexadecimal ? 16 : 10,
            )
            if (
                !Number.isInteger(codePoint) ||
                codePoint < 0 ||
                codePoint > 0x10ffff ||
                (codePoint >= 0xd800 && codePoint <= 0xdfff)
            ) {
                return entity
            }
            return String.fromCodePoint(codePoint)
        },
    )
}

function stripMarkup(value = ''): string {
    return decodeHtmlEntities(value.replace(/<[^>]*>/g, ''))
        .replace(/\s+/g, ' ')
        .trim()
}

function truncateText(value: string, maximumLength: number): string {
    const characters = [...value]
    if (characters.length <= maximumLength) return value
    return `${characters
        .slice(0, Math.max(0, maximumLength - 1))
        .join('')
        .trimEnd()}…`
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function highlightQuery(text: string, query: string): ReactNode {
    const cleanedQuery = escapeRegExp(query.trim())
    if (!cleanedQuery) return text

    const parts = text.split(new RegExp(`(${cleanedQuery})`, 'gi'))
    return parts.map((part, index) =>
        index % 2 === 1 ? (
            <mark
                key={`${part}-${index}`}
                className="bg-primary text-primary-foreground rounded-[3px] font-medium"
            >
                {part}
            </mark>
        ) : (
            part
        ),
    )
}

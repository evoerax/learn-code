import fs from 'node:fs'
import path from 'node:path'
import {
    stripMarkdownNonProse,
    walkMarkdownFiles,
    writeTextFileAtomically,
} from './lib/content-files.mjs'
import { LOCALES } from '../site-config.mjs'

const CONTENT_ROOT = path.resolve('content')
const write = process.argv.includes('--write')

function titleFromFilename(file) {
    const filename = path.basename(file).replace(/\.mdx?$/, '')
    const base =
        filename.toLowerCase() === 'index'
            ? path.basename(path.dirname(file))
            : filename
    return base
        .split(/[-_]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ')
}

function cleanMarkdown(value) {
    return value
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_~`>#]/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim()
}

function truncate(value, maxLength = 180) {
    const characters = [...value]
    if (characters.length <= maxLength) return value

    const truncated = characters.slice(0, maxLength).join('').trimEnd()
    const boundary = truncated.lastIndexOf(' ')
    const naturalBoundary = Math.floor(maxLength * 0.6)
    const shortened =
        boundary > naturalBoundary
            ? truncated.slice(0, boundary).trimEnd()
            : truncated
    return `${shortened}…`
}

function extractDescription(content, locale, title) {
    const body = stripMarkdownNonProse(content)
        .replace(/^import\s+.+$/gm, '')
        .replace(/^export\s+.+$/gm, '')
        .replace(/<[^>]+\/>/g, '')

    const paragraphs = body
        .split(/\r?\n\s*\r?\n/)
        .filter(
            (paragraph) =>
                !/^\s*#{1,6}\s/.test(paragraph) &&
                !/^\s*(?:import|export)\s/.test(paragraph) &&
                !/^\s*</.test(paragraph) &&
                !/^\s*\|/.test(paragraph),
        )
        .map(cleanMarkdown)
        .filter(
            (paragraph) =>
                paragraph.length >= 30 &&
                !/^(?:title|description)\s*:/i.test(paragraph),
        )

    if (paragraphs[0]) return truncate(paragraphs[0])

    return locale === 'zh'
        ? `了解${title}的核心概念、方法、应用场景与实践注意事项。`
        : `Learn the core concepts, methods, applications, and practical considerations of ${title}.`
}

function frontmatterValue(raw, key) {
    const match = raw.match(new RegExp(`^${key}\\s*:\\s*(.+)$`, 'm'))
    return match?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? ''
}

let changed = 0

for (const locale of LOCALES) {
    for (const file of walkMarkdownFiles(path.join(CONTENT_ROOT, locale))) {
        const original = fs.readFileSync(file, 'utf8')
        const newline = original.includes('\r\n') ? '\r\n' : '\n'
        const frontmatterMatch = original.match(
            /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/,
        )
        if (!frontmatterMatch && original.startsWith('---')) {
            throw new Error(
                `${file} starts with malformed or unclosed frontmatter; fix it manually before normalization.`,
            )
        }
        const heading = original.match(/^#\s+(.+)$/m)?.[1]?.trim()
        const existingTitle = frontmatterMatch
            ? frontmatterValue(frontmatterMatch[1], 'title')
            : ''
        const title = cleanMarkdown(
            existingTitle || heading || titleFromFilename(file),
        )
        const description = extractDescription(original, locale, title)
        let next = original

        if (!frontmatterMatch) {
            next = [
                '---',
                `title: ${JSON.stringify(title)}`,
                `description: ${JSON.stringify(description)}`,
                '---',
                '',
                original,
            ].join(newline)
        } else if (!frontmatterValue(frontmatterMatch[1], 'description')) {
            const nextFrontmatter = `${frontmatterMatch[1].trimEnd()}${newline}description: ${JSON.stringify(description)}`
            next = original.replace(
                frontmatterMatch[0],
                `---${newline}${nextFrontmatter}${newline}---${newline}`,
            )
        } else if (
            frontmatterValue(frontmatterMatch[1], 'description') === title &&
            description !== title
        ) {
            const nextFrontmatter = frontmatterMatch[1].replace(
                /^description\s*:\s*.+$/m,
                `description: ${JSON.stringify(description)}`,
            )
            next = original.replace(
                frontmatterMatch[0],
                `---${newline}${nextFrontmatter}${newline}---${newline}`,
            )
        }

        if (next !== original) {
            changed += 1
            if (write) writeTextFileAtomically(file, next)
        }
    }
}

console.log(
    `${write ? 'Updated' : 'Would update'} ${changed} content files with normalized frontmatter.`,
)

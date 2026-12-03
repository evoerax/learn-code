// @ts-check

import fs from 'node:fs'
import path from 'node:path'

let temporaryFileCounter = 0

/**
 * @typedef {object} FencedCodeBlock
 * @property {string} language
 * @property {string} content
 * @property {number} startLine
 * @property {boolean} closed
 */

/** @param {string} info @returns {string} */
function fenceLanguage(info) {
    const token = info.trim().split(/\s+/, 1)[0] ?? ''
    return token
        .replace(/^\{/, '')
        .replace(/^\./, '')
        .replace(/\}$/, '')
        .toLowerCase()
}

/** @param {string} directory @returns {string[]} */
export function walkMarkdownFiles(directory) {
    return fs
        .readdirSync(directory, { withFileTypes: true })
        .flatMap((entry) => {
            const target = path.join(directory, entry.name)
            return entry.isDirectory() ? walkMarkdownFiles(target) : [target]
        })
        .filter((file) => /\.mdx?$/.test(file))
        .sort()
}

/** @param {string} file @param {string} content */
export function writeTextFileAtomically(file, content) {
    const temporaryFile = `${file}.tmp-${process.pid}-${temporaryFileCounter++}`
    const { mode } = fs.statSync(file)

    try {
        fs.writeFileSync(temporaryFile, content, { mode })
        fs.renameSync(temporaryFile, file)
    } finally {
        fs.rmSync(temporaryFile, { force: true })
    }
}

/**
 * Collect Markdown fenced code blocks with their language and closure state.
 * @param {string} content
 * @returns {FencedCodeBlock[]}
 */
export function collectFencedCodeBlocks(content) {
    const lines = content.split(/\r?\n/)
    /** @type {FencedCodeBlock[]} */
    const blocks = []
    /** @type {{ marker: string, language: string, startLine: number, lines: string[] } | null} */
    let active = null
    let inFrontmatter = lines[0]?.trim() === '---'

    lines.forEach((line, index) => {
        if (inFrontmatter) {
            if (index > 0 && line.trim() === '---') inFrontmatter = false
            return
        }

        const match = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/)
        if (!active) {
            if (!match) return
            active = {
                marker: match[1],
                language: fenceLanguage(match[2]),
                startLine: index + 1,
                lines: [],
            }
            return
        }

        if (
            match &&
            match[1][0] === active.marker[0] &&
            match[1].length >= active.marker.length &&
            !match[2].trim()
        ) {
            blocks.push({
                language: active.language,
                content: active.lines.join('\n'),
                startLine: active.startLine,
                closed: true,
            })
            active = null
            return
        }

        active.lines.push(line)
    })

    if (active) {
        blocks.push({
            language: active.language,
            content: active.lines.join('\n'),
            startLine: active.startLine,
            closed: false,
        })
    }

    return blocks
}

/**
 * @param {string} line
 * @param {(value: string) => string} transform
 * @param {boolean} preserveInlineCode
 */
function transformOutsideInlineCode(line, transform, preserveInlineCode) {
    const delimiters = [...line.matchAll(/(?<!\\)`+/g)]
    if (delimiters.length === 0) return transform(line)

    let result = ''
    let cursor = 0
    let delimiterIndex = 0

    while (delimiterIndex < delimiters.length) {
        const opening = delimiters[delimiterIndex]
        const openingIndex = opening.index ?? cursor
        const marker = opening[0]
        const closingIndex = delimiters.findIndex(
            (candidate, index) =>
                index > delimiterIndex && candidate[0] === marker,
        )

        if (closingIndex < 0) {
            const markerEnd = openingIndex + marker.length
            result += transform(line.slice(cursor, markerEnd))
            cursor = markerEnd
            delimiterIndex += 1
            continue
        }

        const closing = delimiters[closingIndex]
        const closingEnd = (closing.index ?? openingIndex) + marker.length
        result += transform(line.slice(cursor, openingIndex))
        if (preserveInlineCode) {
            result += line.slice(openingIndex, closingEnd)
        }
        cursor = closingEnd
        delimiterIndex = closingIndex + 1
    }

    return result + transform(line.slice(cursor))
}

/**
 * @param {string} content
 * @param {(line: string) => string} transform
 * @param {{ preserveProtected: boolean, preserveInlineCode: boolean }} options
 */
function processMarkdownProseLines(content, transform, options) {
    const { preserveProtected, preserveInlineCode } = options
    /** @param {string} line */
    const protectedLine = (line) => (preserveProtected ? line : '')
    const newline = content.includes('\r\n') ? '\r\n' : '\n'
    const lines = content.split(/\r?\n/)
    let inFrontmatter = lines[0]?.trim() === '---'
    /** @type {string | null} */
    let fence = null
    /** @type {string | null} */
    let htmlCodeTag = null

    return lines
        .map((line, index) => {
            if (inFrontmatter) {
                if (index > 0 && line.trim() === '---') inFrontmatter = false
                return protectedLine(line)
            }

            if (htmlCodeTag) {
                if (new RegExp(`</${htmlCodeTag}>`, 'i').test(line)) {
                    htmlCodeTag = null
                }
                return protectedLine(line)
            }

            const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/)
            if (fenceMatch) {
                const marker = fenceMatch[1]
                if (!fence) {
                    fence = marker
                } else if (
                    marker[0] === fence[0] &&
                    marker.length >= fence.length &&
                    !fenceMatch[2].trim()
                ) {
                    fence = null
                }
                return protectedLine(line)
            }

            if (fence) return protectedLine(line)
            const htmlCodeMatch = line.match(/<(pre|code)\b/i)
            if (htmlCodeMatch) {
                const tag = htmlCodeMatch[1].toLowerCase()
                if (!new RegExp(`</${tag}>`, 'i').test(line)) {
                    htmlCodeTag = tag
                }
                return protectedLine(line)
            }
            if (/^(?: {4}|\t)/.test(line)) return protectedLine(line)
            return transformOutsideInlineCode(
                line,
                transform,
                preserveInlineCode,
            )
        })
        .join(newline)
}

/**
 * Transform prose one line at a time while preserving frontmatter, fenced code
 * (backticks or tildes), and inline code spans.
 * @param {string} content
 * @param {(line: string) => string} transform
 * @returns {string}
 */
export function mapMarkdownProseLines(content, transform) {
    return processMarkdownProseLines(content, transform, {
        preserveProtected: true,
        preserveInlineCode: true,
    })
}

/**
 * Remove frontmatter and code while preserving prose line positions. Ordinary
 * HTML and MDX tags remain available to callers that inspect href attributes.
 *
 * @param {string} content
 */
export function stripMarkdownNonProse(content) {
    return processMarkdownProseLines(content, (line) => line, {
        preserveProtected: false,
        preserveInlineCode: false,
    })
}

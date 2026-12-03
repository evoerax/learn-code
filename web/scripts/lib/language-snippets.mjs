// @ts-check

import fs from 'node:fs'
import { collectFencedCodeBlocks } from './content-files.mjs'

const LANGUAGE_LABELS = new Map([
    ['ruby', 'Ruby'],
    ['kotlin', 'Kotlin'],
    ['python', 'Python'],
    ['javascript', 'JavaScript'],
    ['typescript', 'TypeScript'],
    ['rust', 'Rust'],
    ['csharp', 'C#'],
    ['cpp', 'C++'],
    ['go', 'Go'],
    ['java', 'Java'],
])

/** @param {string} value */
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Read the canonical language samples directly from an appendix article.
 * Failing on drift keeps the token table and its source snippets auditable.
 *
 * @param {string} file
 * @returns {{ language: string, code: string }[]}
 */
export function readLanguageSnippets(file) {
    const content = fs.readFileSync(file, 'utf8')
    const blocks = collectFencedCodeBlocks(content)
    const snippets = []
    const seenLanguages = new Set()

    for (const block of blocks) {
        if (!block.closed) {
            throw new Error(
                `${file}:${block.startLine} contains an unclosed code fence.`,
            )
        }

        const language = LANGUAGE_LABELS.get(block.language)
        if (!language) {
            throw new Error(
                `${file}:${block.startLine} uses unsupported language ${JSON.stringify(block.language)}.`,
            )
        }
        if (seenLanguages.has(language)) {
            throw new Error(`${file} contains more than one ${language} sample.`)
        }

        seenLanguages.add(language)
        snippets.push({ language, code: `${block.content}\n` })
    }

    const missingLanguages = [...LANGUAGE_LABELS.values()].filter(
        (language) => !seenLanguages.has(language),
    )
    if (missingLanguages.length > 0) {
        throw new Error(
            `${file} is missing samples for: ${missingLanguages.join(', ')}.`,
        )
    }

    return snippets
}

/**
 * Read token counts declared in per-language Markdown headings.
 *
 * @param {string} file
 * @returns {Map<string, number>}
 */
export function readDeclaredTokenCounts(file) {
    const content = fs.readFileSync(file, 'utf8')
    const counts = new Map()

    for (const language of LANGUAGE_LABELS.values()) {
        const match = content.match(
            new RegExp(
                `^#{1,6}\\s+${escapeRegExp(language)}\\s*[（(]\\s*(\\d+)\\s+tokens?\\s*[）)]\\s*$`,
                'im',
            ),
        )
        if (!match?.[1]) {
            throw new Error(
                `${file} does not declare a token count for ${language}.`,
            )
        }
        counts.set(language, Number(match[1]))
    }

    return counts
}

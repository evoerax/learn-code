import fs from 'node:fs'
import path from 'node:path'
import {
    mapMarkdownProseLines,
    walkMarkdownFiles,
    writeTextFileAtomically,
} from './lib/content-files.mjs'
import { normalizeInternalTarget } from './lib/internal-links.mjs'
import { LOCALES } from '../site-config.mjs'

const CONTENT_ROOT = path.resolve('content')
const write = process.argv.includes('--write')

function localizeSegment(segment, locale, relativePath) {
    return segment
        .replace(
            /(\]\(\s*<?)([^)\s>]+)(>?)(?=(?:\s+["'][^"']*["'])?\s*\))/g,
            (_match, before, target, after) =>
                `${before}${normalizeInternalTarget(target, locale, relativePath)}${after}`,
        )
        .replace(
            /(\bhref\s*=\s*["'])([^"']+)(["'])/g,
            (_match, before, target, after) =>
                `${before}${normalizeInternalTarget(target, locale, relativePath)}${after}`,
        )
}

let changed = 0

for (const locale of LOCALES) {
    for (const file of walkMarkdownFiles(path.join(CONTENT_ROOT, locale))) {
        const relativePath = path.relative(
            path.join(CONTENT_ROOT, locale),
            file,
        )
        const original = fs.readFileSync(file, 'utf8')
        const next = mapMarkdownProseLines(original, (line) =>
            localizeSegment(line, locale, relativePath),
        )

        if (next !== original) {
            changed += 1
            if (write) writeTextFileAtomically(file, next)
        }
    }
}

console.log(
    `${write ? 'Updated' : 'Would update'} ${changed} files with locale-prefixed internal links.`,
)

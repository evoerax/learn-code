import fs from 'node:fs'
import path from 'node:path'
import {
    mapMarkdownProseLines,
    walkMarkdownFiles,
    writeTextFileAtomically,
} from './lib/content-files.mjs'

const CONTENT_ROOT = path.resolve('content')
const write = process.argv.includes('--write')

function escapeCurrencyInProse(content) {
    return mapMarkdownProseLines(content, (line) =>
        line.replace(/(?<!\\)\$(?=\d)/g, '\\$'),
    )
}

let changed = 0

for (const file of walkMarkdownFiles(CONTENT_ROOT)) {
    const relativePath = path.relative(CONTENT_ROOT, file)
    if (!relativePath.split(path.sep).includes('companies')) continue

    const original = fs.readFileSync(file, 'utf8')
    const next = escapeCurrencyInProse(original)
    if (next === original) continue

    changed += 1
    if (write) writeTextFileAtomically(file, next)
}

console.log(
    `${write ? 'Updated' : 'Would update'} ${changed} company files with escaped currency markers.`,
)

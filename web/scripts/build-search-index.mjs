import { access, glob, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { close, createIndex } from 'pagefind'

const sourcePath = path.resolve('.next/server/app')
const outputPath = path.resolve('public/_pagefind')
const temporaryPath = path.resolve(
    'public',
    `.pagefind-${process.pid}-${Date.now()}`,
)
const backupPath = `${temporaryPath}-previous`
const PAGEFIND_ROOT_PATTERN =
    /<[a-z][^>]*\sdata-pagefind-body(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?[^>]*>/i

try {
    await access(sourcePath)
} catch {
    throw new Error(
        `Next.js HTML output was not found at ${sourcePath}. Run this script after next build.`,
    )
}

await rm(temporaryPath, { recursive: true, force: true })
await rm(backupPath, { recursive: true, force: true })

async function closeAfterCreationFailure() {
    try {
        await close()
    } catch {
        // Preserve the original creation error.
    }
}

let createResult
try {
    createResult = await createIndex({
        rootSelector: '[data-pagefind-body]',
        excludeSelectors: [
            'pre',
            'svg',
            'nav',
            'footer',
            'aside',
            '[data-pagefind-ignore]',
        ],
        keepIndexUrl: false,
    })
} catch (error) {
    await closeAfterCreationFailure()
    throw error
}

const { index, errors: createErrors } = createResult

if (!index) {
    await closeAfterCreationFailure()
    throw new Error(
        `Unable to create Pagefind index: ${createErrors.join('; ') || 'no index was returned'}`,
    )
}

try {
    if (createErrors.length > 0) {
        throw new Error(
            `Unable to create Pagefind index: ${createErrors.join('; ')}`,
        )
    }

    const htmlPaths = []
    for await (const relativePath of glob('**/*.html', {
        cwd: sourcePath,
    })) {
        const isInternalPage = relativePath
            .split(/[\\/]/)
            .some((segment) => segment.startsWith('_'))
        if (!isInternalPage) htmlPaths.push(relativePath)
    }
    htmlPaths.sort()

    if (htmlPaths.length === 0) {
        throw new Error('Pagefind did not discover any generated HTML pages.')
    }

    const indexErrors = []
    let pageCount = 0
    let eligiblePageCount = 0
    let cursor = 0

    async function indexNextFile() {
        while (cursor < htmlPaths.length) {
            const relativePath = htmlPaths[cursor++]
            const content = await readFile(
                path.join(sourcePath, relativePath),
                'utf8',
            )
            if (!PAGEFIND_ROOT_PATTERN.test(content)) continue
            eligiblePageCount += 1

            const url = `/${relativePath}`
                .replace(/\.html$/, '')
                .replace(/\/index$/, '')
            const result = await index.addHTMLFile({ content, url })
            indexErrors.push(...result.errors)
            if (result.file) pageCount += 1
        }
    }

    await Promise.all(
        Array.from(
            { length: Math.min(16, htmlPaths.length) },
            indexNextFile,
        ),
    )

    if (indexErrors.length > 0) {
        throw new Error(`Pagefind indexing failed: ${indexErrors.join('; ')}`)
    }
    if (eligiblePageCount === 0) {
        throw new Error('No generated HTML page opted into the search index.')
    }
    if (pageCount !== eligiblePageCount) {
        throw new Error(
            `Pagefind indexed ${pageCount} of ${eligiblePageCount} eligible HTML pages.`,
        )
    }

    const { errors: writeErrors } = await index.writeFiles({
        outputPath: temporaryPath,
    })
    if (writeErrors.length > 0) {
        throw new Error(`Pagefind output failed: ${writeErrors.join('; ')}`)
    }

    let previousIndexMoved = false
    try {
        try {
            await rename(outputPath, backupPath)
            previousIndexMoved = true
        } catch (error) {
            if (error?.code !== 'ENOENT') throw error
        }
        await rename(temporaryPath, outputPath)
    } catch (error) {
        if (previousIndexMoved) await rename(backupPath, outputPath)
        throw error
    }
    await rm(backupPath, { recursive: true, force: true })

    console.log(
        `Pagefind indexed ${pageCount} pages (${htmlPaths.length - eligiblePageCount} excluded) into ${path.relative(process.cwd(), outputPath)}.`,
    )
} finally {
    try {
        await index.deleteIndex()
    } finally {
        try {
            await close()
        } finally {
            await rm(temporaryPath, { recursive: true, force: true })
        }
    }
}

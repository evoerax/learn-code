import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
    collectFencedCodeBlocks,
    mapMarkdownProseLines,
    stripMarkdownNonProse,
    walkMarkdownFiles,
    writeTextFileAtomically,
} from './content-files.mjs'
import {
    readDeclaredTokenCounts,
    readLanguageSnippets,
} from './language-snippets.mjs'
import {
    isRelativeInternalTarget,
    normalizeInternalTarget,
} from './internal-links.mjs'
import { normalizeBasePath } from '../../site-config.mjs'

const localize = (line) => line.replaceAll('/target', '/zh/target')

test('normalizes deployment base paths consistently', () => {
    assert.equal(normalizeBasePath(), '')
    assert.equal(normalizeBasePath('/'), '')
    assert.equal(normalizeBasePath('docs/'), '/docs')
    assert.equal(normalizeBasePath('/知识库'), '/知识库')

    for (const value of [
        '/../docs',
        '/%2e%2e/docs',
        '/%2Fdocs',
        '/docs\\nested',
        '/docs?preview=1',
        '/%ZZ',
    ]) {
        assert.throws(() => normalizeBasePath(value), /URL pathname/)
    }
})

test('maps prose without changing metadata or code', () => {
    const input = [
        '---',
        'canonical: /target',
        '---',
        '[article](/target)',
        'Escaped \\` marker [second article](/target)',
        'Loose ` then ``[double inline](/target)`` and [third article](/target)',
        '`[inline example](/target)`',
        '    [indented example](/target)',
        '\t[tab-indented example](/target)',
        '<pre>',
        '```not-a-markdown-fence',
        '[html pre example](/target)',
        '</pre>',
        '<code>[html code example](/target)</code>',
        '```md',
        '[fenced example](/target)',
        '```not-a-closing-fence',
        '[still fenced](/target)',
        '```',
        '~~~md',
        '[tilde example](/target)',
        '~~~~',
    ].join('\n')

    const output = mapMarkdownProseLines(input, localize)

    assert.equal(
        output,
        input
            .replace('[article](/target)', '[article](/zh/target)')
            .replace(
                '[second article](/target)',
                '[second article](/zh/target)',
            )
            .replace(
                '[third article](/target)',
                '[third article](/zh/target)',
            ),
    )
})

test('preserves CRLF line endings', () => {
    const input = '[article](/target)\r\nnext line\r\n'
    const output = mapMarkdownProseLines(input, localize)

    assert.equal(output, '[article](/zh/target)\r\nnext line\r\n')
})

test('extracts prose while preserving line positions', () => {
    const input = [
        '---',
        'title: Hidden metadata',
        '---',
        '[visible article](/zh/article)',
        '`inline code` remains outside',
        '    indented code',
        '````md',
        '[fenced link](/hidden)',
        '```not-a-closing-fence',
        '````',
        '<pre>',
        '[html code](/hidden)',
        '</pre>',
    ].join('\n')

    const prose = stripMarkdownNonProse(input)

    assert.match(prose, /\[visible article\]\(\/zh\/article\)/)
    assert.match(prose, / remains outside/)
    assert.doesNotMatch(prose, /Hidden metadata|inline code|indented code/)
    assert.doesNotMatch(prose, /fenced link|not-a-closing|html code/)
    assert.equal(prose.split('\n').length, input.split('\n').length)
})

test('collects variable-length backtick and tilde fences', () => {
    const blocks = collectFencedCodeBlocks(
        [
            '````json title="example"',
            '{"marker":"```"}',
            '````',
            '~~~ {.typescript}',
            'const value = 1',
            '~~~',
            '```txt',
            'not closed',
        ].join('\n'),
    )

    assert.deepEqual(blocks, [
        {
            language: 'json',
            content: '{"marker":"```"}',
            startLine: 1,
            closed: true,
        },
        {
            language: 'typescript',
            content: 'const value = 1',
            startLine: 4,
            closed: true,
        },
        {
            language: 'txt',
            content: 'not closed',
            startLine: 7,
            closed: false,
        },
    ])
})

test('walks markdown files recursively in deterministic order', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-code-walk-'))

    try {
        fs.mkdirSync(path.join(directory, 'nested'))
        fs.writeFileSync(path.join(directory, 'z.mdx'), '')
        fs.writeFileSync(path.join(directory, 'nested', 'a.md'), '')
        fs.writeFileSync(path.join(directory, 'ignore.txt'), '')

        assert.deepEqual(
            walkMarkdownFiles(directory).map((file) =>
                path.relative(directory, file),
            ),
            [path.join('nested', 'a.md'), 'z.mdx'],
        )
    } finally {
        fs.rmSync(directory, { recursive: true, force: true })
    }
})

test('replaces files atomically without leaving temporary files', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-code-write-'))
    const file = path.join(directory, 'article.mdx')

    try {
        fs.writeFileSync(file, 'before')
        writeTextFileAtomically(file, 'after')

        assert.equal(fs.readFileSync(file, 'utf8'), 'after')
        assert.deepEqual(fs.readdirSync(directory), ['article.mdx'])
    } finally {
        fs.rmSync(directory, { recursive: true, force: true })
    }
})

test('reads one canonical snippet for every supported language', () => {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'learn-code-snippets-'),
    )
    const file = path.join(directory, 'samples.mdx')
    const fenceLanguages = [
        'ruby',
        'kotlin',
        'python',
        'javascript',
        'typescript',
        'rust',
        'csharp',
        'cpp',
        'go',
        'java',
    ]

    try {
        fs.writeFileSync(
            file,
            fenceLanguages
                .map(
                    (language) =>
                        `\`\`\`${language}\n${language} sample\n\`\`\``,
                )
                .join('\n\n'),
        )

        assert.deepEqual(
            readLanguageSnippets(file).map(({ language, code }) => ({
                language,
                code,
            })),
            [
                { language: 'Ruby', code: 'ruby sample\n' },
                { language: 'Kotlin', code: 'kotlin sample\n' },
                { language: 'Python', code: 'python sample\n' },
                { language: 'JavaScript', code: 'javascript sample\n' },
                { language: 'TypeScript', code: 'typescript sample\n' },
                { language: 'Rust', code: 'rust sample\n' },
                { language: 'C#', code: 'csharp sample\n' },
                { language: 'C++', code: 'cpp sample\n' },
                { language: 'Go', code: 'go sample\n' },
                { language: 'Java', code: 'java sample\n' },
            ],
        )
    } finally {
        fs.rmSync(directory, { recursive: true, force: true })
    }
})

test('rejects duplicate canonical language snippets', () => {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'learn-code-snippets-'),
    )
    const file = path.join(directory, 'samples.mdx')

    try {
        fs.writeFileSync(file, '```ruby\none\n```\n\n```ruby\ntwo\n```')
        assert.throws(
            () => readLanguageSnippets(file),
            /more than one Ruby sample/,
        )
    } finally {
        fs.rmSync(directory, { recursive: true, force: true })
    }
})

test('reads token counts from localized language headings', () => {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'learn-code-counts-'),
    )
    const file = path.join(directory, 'counts.mdx')
    const languages = [
        'Ruby',
        'Kotlin',
        'Python',
        'JavaScript',
        'TypeScript',
        'Rust',
        'C#',
        'C++',
        'Go',
        'Java',
    ]

    try {
        fs.writeFileSync(
            file,
            languages
                .map((language, index) =>
                    index % 2
                        ? `## ${language}（${index + 10} tokens）`
                        : `### ${language} (${index + 10} tokens)`,
                )
                .join('\n'),
        )

        assert.deepEqual(
            [...readDeclaredTokenCounts(file)],
            languages.map((language, index) => [language, index + 10]),
        )
    } finally {
        fs.rmSync(directory, { recursive: true, force: true })
    }
})

test('normalizes absolute and source-relative content routes', () => {
    assert.equal(
        normalizeInternalTarget(
            './vision/imagenet.md#usage',
            'zh',
            'datasets/overview.mdx',
        ),
        '/zh/datasets/vision/imagenet#usage',
    )
    assert.equal(
        normalizeInternalTarget(
            '../demo.mdx?mode=compact',
            'en',
            'datasets/gui/index.mdx',
        ),
        '/en/datasets/demo?mode=compact',
    )
    assert.equal(
        normalizeInternalTarget('/hardware/index.mdx', 'zh', 'index.mdx'),
        '/zh/hardware',
    )
    assert.equal(
        normalizeInternalTarget('/en/ais/overview.md', 'zh', 'index.mdx'),
        '/en/ais/overview',
    )
    assert.equal(normalizeInternalTarget('/', 'zh', 'index.mdx'), '/zh')
})

test('leaves external, fragment, and static asset targets unchanged', () => {
    for (const target of [
        'https://example.com/docs',
        'mailto:editor@example.com',
        '#details',
        '?view=compact',
        '//cdn.example.com/library.js',
        '/images/diagram.svg',
        './diagram.svg',
    ]) {
        assert.equal(
            normalizeInternalTarget(target, 'zh', 'datasets/overview.mdx'),
            target,
        )
    }

    assert.equal(isRelativeInternalTarget('./article'), true)
    assert.equal(isRelativeInternalTarget('section/article'), true)
    assert.equal(isRelativeInternalTarget('/zh/article'), false)
    assert.equal(isRelativeInternalTarget('?view=compact'), false)
    assert.equal(isRelativeInternalTarget('https://example.com'), false)
})

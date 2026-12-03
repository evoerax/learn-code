import path from 'node:path'
import { countTokens } from 'gpt-tokenizer'
import {
    readDeclaredTokenCounts,
    readLanguageSnippets,
} from './lib/language-snippets.mjs'

const sourcePaths = process.argv.slice(2)
if (sourcePaths.length === 0) {
    throw new Error(
        'Usage: node scripts/count-language-snippets.mjs <appendix.mdx> [mirror.mdx ...]',
    )
}

const [canonicalSource, ...mirrorSources] = sourcePaths.map((source) => {
    const file = path.resolve(source)
    return {
        file,
        snippets: readLanguageSnippets(file),
        declaredCounts: readDeclaredTokenCounts(file),
    }
})
const canonicalByLanguage = new Map(
    canonicalSource.snippets.map(({ language, code }) => [language, code]),
)

for (const mirror of mirrorSources) {
    for (const { language, code } of mirror.snippets) {
        if (canonicalByLanguage.get(language) !== code) {
            throw new Error(
                `${mirror.file} has a ${language} sample that differs from ${canonicalSource.file}.`,
            )
        }
    }
}

for (const { language, code } of canonicalSource.snippets) {
    const actualCount = countTokens(code)
    for (const source of [canonicalSource, ...mirrorSources]) {
        const declaredCount = source.declaredCounts.get(language)
        if (declaredCount !== actualCount) {
            throw new Error(
                `${source.file} declares ${declaredCount} tokens for ${language}; calculated ${actualCount}.`,
            )
        }
    }
    console.log(language, actualCount)
}

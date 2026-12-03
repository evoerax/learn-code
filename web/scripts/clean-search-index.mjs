import { glob, rm } from 'node:fs/promises'
import path from 'node:path'

const publicPath = path.resolve('public')
let removed = 0

for await (const name of glob('.pagefind-*', { cwd: publicPath })) {
    await rm(path.join(publicPath, name), { recursive: true, force: true })
    removed += 1
}

console.log(`Removed ${removed} temporary Pagefind director${removed === 1 ? 'y' : 'ies'}.`)

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import ignore from 'ignore'

import { isFile, iterdir } from './fs-helper.js'


function toArchivePath(filePath) {
    return filePath.split(path.sep).join('/')
}


async function parseGitignore(gitignorePath) {
    const rules = await readFile(gitignorePath, 'utf8')
    return ignore().add(rules)
}


export async function* collectFiles(sourceDirectory, outputPath) {
    let matcher = ignore()
    const distignorePath = path.join(sourceDirectory, '.distignore')
    const gitignorePath = path.join(sourceDirectory, '.gitignore')

    if (await isFile(distignorePath)) {
        matcher = await parseGitignore(distignorePath)

    } else if (await isFile(gitignorePath)) {
        matcher = await parseGitignore(gitignorePath)
    }

    const outputRelativePath = toArchivePath(path.relative(sourceDirectory, outputPath))

    for await (const entry of iterdir(sourceDirectory)) {
        const relativePath = toArchivePath(entry)

        if (!relativePath || relativePath === '.' || relativePath === '..') {
            continue
        }

        if (!outputRelativePath.startsWith('../') && relativePath === outputRelativePath) {
            continue
        }

        if (matcher.ignores(relativePath)) {
            continue
        }

        const absolutePath = path.join(sourceDirectory, entry)

        if (!await isFile(absolutePath)) {
            continue
        }

        yield {
            absolutePath,
            relativePath,
        }
    }
}

#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import AdmZip from 'adm-zip'

import { exists, isDirectory } from './fs-helper.js'
import { collectFiles } from './gitignore-helper.js'
import { inferPluginMetaFromSourceDirectory } from './meta-inference.js'


const parsed = parseArgs({
    options: {
        slug: { type: 'string' },
        'source-directory': { type: 'string' },
        output: { type: 'string' },
        force: { type: 'boolean', default: false },
    },
    allowPositionals: false,
    tokens: true,
})

const args = parsed.values

let sourceDirectory = path.resolve(args['source-directory'] ?? '')

if (!sourceDirectory || !await exists(sourceDirectory)) {
    throw new Error('Missing required argument: --source-directory')
}

if (!await isDirectory(sourceDirectory)) {
    throw new Error(`--source-directory must point to a directory: ${sourceDirectory}`)
}


//
// Try to infer slug and version from source directory (looking for plugin entry point PHP file, package.json or composer.json)
//
const inferredMeta = await inferPluginMetaFromSourceDirectory(sourceDirectory)


//
// Determine slug
//
let slug = args.slug

if (!slug) {
    if (inferredMeta?.slug) {
        slug = inferredMeta.slug
        console.info(`[inferred] --slug not provided, inferred slug from source directory: ${slug}`)

    } else {
        // Pick from source directory name as fallback
        slug = path.basename(sourceDirectory)
        console.info(`[fallback] --slug not provided and could not infer from source directory, using source directory name as slug: ${slug}`)
    }
}


//
// Determine output file name
//
let inferredOutputPath = null

if (inferredMeta?.slug && inferredMeta?.version) {
    inferredOutputPath = `${inferredMeta.slug}-${inferredMeta.version}.zip`
}

let outputPath = path.resolve(args.output ?? '')

if (await exists(outputPath)) {
    // If directory, append inferred file name
    if (await isDirectory(outputPath)) {
        if (!inferredOutputPath) {
            throw new Error('Wrong environment: directory provided but could not infer output file name from source directory')
        }

        console.info(`[inferred] --output ${outputPath} is a directory, appending inferred file name: ${inferredOutputPath}`)

        outputPath = path.join(outputPath, inferredOutputPath)
    }

} else if (!outputPath && inferredOutputPath) {
    if (outputPath && outputPath.endsWith(path.sep)) {
        console.info(`[inferred] --output ${outputPath} is treated as a directory path, appending inferred file name: ${inferredOutputPath}`)
        outputPath = path.join(outputPath, inferredOutputPath)
    } else {
        outputPath = path.join(sourceDirectory, inferredOutputPath)
        console.info(`[inferred] --output not provided, inferred output path from source directory: ${outputPath}`)
    }

} else if (!outputPath) {
    throw new Error('Missing required argument: --output')
}


//
// Check outputPath exists and handle according to --force
//
if (await exists(outputPath)) {
    if (!args.force) {
        throw new Error(`Output file already exists: ${outputPath} (use --force to overwrite)`)
    } else {
        console.info(`[force] overwriting existing file at ${outputPath}`)
    }
}


console.debug('[archive] source directory', sourceDirectory)
console.debug('[archive] output', outputPath)


//
// Create ZIP archive
//
const zip = new AdmZip()

let numberOfFiles = 0
for await (const { absolutePath, relativePath } of collectFiles(sourceDirectory, outputPath)) {
    numberOfFiles++
    console.info('[archive]', relativePath)
    zip.addFile(path.join(slug, relativePath), await readFile(absolutePath))
}

await mkdir(path.dirname(outputPath), { recursive: true })
await zip.writeZipPromise(outputPath)

console.info('[done] wrote', outputPath)
console.info('[done] archived', numberOfFiles, 'files')

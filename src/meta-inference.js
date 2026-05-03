import { open, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'


async function parseNpmPackageJson(path) {
    let packageJson

    try {
        packageJson = JSON.parse(await readFile(path, 'utf8'))
    } catch (error) {
        if (error?.code !== 'ENOENT') {
            throw error
        }

        return undefined
    }

    return {
        slug: packageJson.name,
        version: packageJson.version,
    }
}


async function parseComposerPackageJson(path) {
    let packageJson

    try {
        packageJson = JSON.parse(await readFile(path, 'utf8'))
    } catch (error) {
        if (error?.code !== 'ENOENT') {
            throw error
        }

        return undefined
    }

    return {
        slug: packageJson.name,
        version: packageJson.version,
    }
}


async function parsePluginPhp(path) {
    // Read first 8KiB of the file to find plugin header.
    const fileHandle = await open(path, 'r')
    const buffer = Buffer.alloc(8192)
    await fileHandle.read(buffer, 0, buffer.length, 0)
    await fileHandle.close()

    const content = buffer.toString('utf8')

    // https://codex.wordpress.org/File_Header
    const textDomainMatch = content.match(/^\s*Text Domain:\s*(.+)$/m)
    const slugMatch = content.match(/^\s*\*\s*(Plugin|Theme) Name:\s*(.+)$/m)
    const versionMatch = content.match(/^\s*\*\s*Version:\s*(.+)$/m)

    const slug = textDomainMatch ? textDomainMatch[1].trim() : (slugMatch ? slugMatch[2].trim().toLowerCase().replace(/\W+/g, '-') : undefined)

    if (!slug) {
        return undefined
    }

    return {
        slug,
        version: versionMatch ? versionMatch[1].trim() : undefined,
    }
}


async function findAndParsePluginEntryPointPhp(sourceDirectory) {
    // Look for PHP files in the root of the source directory.
    const entries = await readdir(sourceDirectory, { withFileTypes: true })

    for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.php')) {
            const entryPath = path.join(sourceDirectory, entry.name)
            const pluginMeta = await parsePluginPhp(entryPath)

            if (pluginMeta) {
                return pluginMeta
            }
        }
    }

    return undefined
}


export async function inferPluginMetaFromSourceDirectory(sourceDirectory) {
    return (await findAndParsePluginEntryPointPhp(sourceDirectory)) ??
        (await parseNpmPackageJson(path.join(sourceDirectory, 'package.json'))) ??
        (await parseComposerPackageJson(path.join(sourceDirectory, 'composer.json'))) ??
        undefined
}

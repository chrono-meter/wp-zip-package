import { stat, access, opendir } from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'


/**
 * Check if a file or directory exists.
 * 
 * @param {string} file 
 * @returns {Promise<boolean>} True if the file or directory exists, false otherwise.
 */
export async function exists(file) {
    try {
        await access(file, constants.F_OK)
        return true
    } catch {
        return false
    }
}


/**
 * Check if a file is a directory.
 * 
 * @param {string} file 
 * @returns {Promise<boolean>} True if the file is a directory, false otherwise.
 */
export async function isDirectory(file) {
    try {
        return (await stat(file)).isDirectory()
    } catch (error) {
        if (error?.code === 'ENOENT') {
            return false
        }

        throw error
    }
}


/**
 * Check if a file is a regular file.
 * 
 * @param {string} file 
 * @returns {Promise<boolean>} True if the file is a regular file, false otherwise.
 */
export async function isFile(file) {
    try {
        return (await stat(file)).isFile()
    } catch (error) {
        if (error?.code === 'ENOENT') {
            return false
        }

        throw error
    }
}


/**
 * Recursively iterates over a directory and yields relative paths of all entries.
 *
 * @param {string} directory The directory to iterate over.
 * @param {string} relativePath The relative path to prepend to each entry.
 * @returns {AsyncGenerator<string>} An async generator that yields relative paths of all entries in the directory and its subdirectories.
 */
export async function* iterdir(directory, relativePath = '') {
    const dir = await opendir(directory)

    for await (const dirent of dir) {
        const entryRelativePath = path.join(relativePath, dirent.name)

        yield entryRelativePath

        if (dirent.isDirectory()) {
            yield* iterdir(path.join(directory, dirent.name), entryRelativePath)
        }
    }
}

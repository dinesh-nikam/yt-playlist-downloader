'use strict'

const { promises: fs } = require('fs')
const { FilesystemError } = require('./errors')

async function ensureDirectory(dir) {
  const resolved = dir
  try {
    await fs.access(resolved, fs.constants.W_OK)
  } catch {
    try {
      await fs.mkdir(resolved, { recursive: true })
    } catch (e) {
      throw new FilesystemError(
        `Cannot create output directory: ${resolved}`,
        resolved
      )
    }
  }
  try {
    await fs.access(resolved, fs.constants.W_OK)
  } catch {
    throw new FilesystemError(
      `Output directory is not writable: ${resolved}`,
      resolved
    )
  }
  return resolved
}

module.exports = {
  ensureDirectory
}

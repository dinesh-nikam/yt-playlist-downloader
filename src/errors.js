'use strict'

class AppError extends Error {
  constructor(message, code = 'ERR_APP') {
    super(message)
    this.name = this.constructor.name
    this.code = code
  }
}

class ValidationError extends AppError {
  constructor(message, field = 'input') {
    super(message, 'ERR_VALIDATION')
    this.field = field
  }
}

class DependencyError extends AppError {
  constructor(message, dependency) {
    super(message, 'ERR_DEPENDENCY')
    this.dependency = dependency
  }
}

class FilesystemError extends AppError {
  constructor(message, path) {
    super(message, 'ERR_FILESYSTEM')
    this.path = path
  }
}

class DownloadError extends AppError {
  constructor(message, details = {}) {
    super(message, 'ERR_DOWNLOAD')
    this.details = details
  }
}

module.exports = {
  AppError,
  ValidationError,
  DependencyError,
  FilesystemError,
  DownloadError
}

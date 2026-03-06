// User-friendly error message formatting
// E6-S6.1-T03: Improve error messages for media and API failures

/**
 * Parse FFmpeg errors into user-friendly messages.
 */
export function formatFFmpegError(raw: string): string {
  if (raw.includes('No such file or directory')) {
    return 'Source file not found. It may have been moved or deleted.'
  }
  if (raw.includes('Invalid data found when processing input')) {
    return 'File appears corrupted or is in an unsupported format.'
  }
  if (raw.includes('Permission denied')) {
    return 'Cannot access the file. Check file permissions.'
  }
  if (raw.includes('No space left on device')) {
    return 'Disk is full. Free up space and try again.'
  }
  if (raw.includes('Encoder') && raw.includes('not found')) {
    return 'Required video encoder is not available on this system.'
  }
  if (raw.includes('codec not currently supported')) {
    return 'This video codec is not supported. Try a different export preset.'
  }
  if (raw.includes('SIGKILL') || raw.includes('killed')) {
    return 'Operation was cancelled or ran out of memory.'
  }
  if (raw.includes('timeout')) {
    return 'Operation timed out. The file may be too large or the system too busy.'
  }

  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const noisePrefixes = [
    'ffmpeg version',
    'built with',
    'configuration:',
    'libavutil',
    'libavcodec',
    'libavformat',
    'libavdevice',
    'libavfilter',
    'libswscale',
    'libswresample',
    'libpostproc',
    'Input #',
    'Output #',
    'Metadata:',
    'Stream mapping:',
    'Press [q] to stop',
  ]

  const meaningfulLine =
    [...lines].reverse().find((line) => {
      const lower = line.toLowerCase()
      if (noisePrefixes.some((prefix) => lower.startsWith(prefix.toLowerCase()))) {
        return false
      }
      return (
        lower.includes('error') ||
        lower.includes('failed') ||
        lower.includes('invalid') ||
        lower.includes('unsupported') ||
        lower.includes('could not') ||
        lower.includes('unable to') ||
        lower.includes('no such file') ||
        lower.includes('permission denied')
      )
    }) ||
    lines.find((line) => {
      const lower = line.toLowerCase()
      return !noisePrefixes.some((prefix) => lower.startsWith(prefix.toLowerCase()))
    }) ||
    raw

  return meaningfulLine.length > 180 ? meaningfulLine.slice(0, 180) + '...' : meaningfulLine
}

/**
 * Parse YouTube API errors into user-friendly messages.
 */
export function formatYouTubeError(raw: string): string {
  if (
    raw.includes('SERVICE_DISABLED') ||
    raw.includes('accessNotConfigured') ||
    raw.includes('youtube.googleapis.com') ||
    raw.includes('YouTube Data API v3 has not been used in project')
  ) {
    return 'YouTube Data API is disabled for the configured Google Cloud project. Enable YouTube Data API v3 in Google Cloud Console, wait a few minutes, then try again.'
  }
  if (raw.includes('quotaExceeded')) {
    return 'YouTube API quota exceeded. Try again tomorrow or request a quota increase.'
  }
  if (raw.includes('forbidden') || raw.includes('403')) {
    return 'YouTube rejected the request. Check your account permissions.'
  }
  if (raw.includes('unauthorized') || raw.includes('401')) {
    return 'YouTube session expired. Please reconnect your account in Settings.'
  }
  if (raw.includes('notFound') || raw.includes('404')) {
    return 'YouTube resource not found. The video or playlist may have been deleted.'
  }
  if (raw.includes('rateLimitExceeded')) {
    return 'Too many requests. Please wait a moment and try again.'
  }
  if (raw.includes('uploadLimitExceeded')) {
    return 'Daily upload limit reached. Try again tomorrow.'
  }
  if (raw.includes('videoAlreadyInPlaylist')) {
    return 'Video is already in this playlist.'
  }
  if (raw.includes('Failed to fetch') || raw.includes('ENOTFOUND') || raw.includes('ECONNREFUSED')) {
    return 'Cannot reach YouTube. Check your internet connection.'
  }
  if (raw.includes('Token exchange failed') || raw.includes('refresh')) {
    return 'Authentication failed. Please reconnect your YouTube account in Settings.'
  }
  // Return a trimmed version
  const firstLine = raw.split('\n').find((l) => l.trim().length > 0) || raw
  return firstLine.length > 150 ? firstLine.slice(0, 150) + '...' : firstLine
}

/**
 * Format any error with context for display to user.
 */
export function formatErrorForUser(error: unknown, context?: string): string {
  const raw = error instanceof Error ? error.message : String(error)
  const prefix = context ? `${context}: ` : ''
  return prefix + raw
}

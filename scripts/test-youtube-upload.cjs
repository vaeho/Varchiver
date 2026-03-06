const { app, safeStorage } = require('electron')
const { createReadStream, existsSync, readFileSync, statSync, writeFileSync } = require('fs')
const { join } = require('path')
const { request: httpsRequest } = require('https')

const REDIRECT_APP_DIR = 'varchiver'
const CHUNK_SIZE = 8 * 1024 * 1024

app.setName('varchiver')

function getAppDataDir() {
  return join(app.getPath('appData'), REDIRECT_APP_DIR)
}

function readJsonFile(filePath) {
  const raw = readFileSync(filePath)
  if (safeStorage.isEncryptionAvailable()) {
    return JSON.parse(safeStorage.decryptString(raw))
  }
  return JSON.parse(raw.toString('utf8'))
}

function writeJsonFile(filePath, value) {
  const raw = JSON.stringify(value)
  if (safeStorage.isEncryptionAvailable()) {
    writeFileSync(filePath, safeStorage.encryptString(raw))
    return
  }
  writeFileSync(filePath, raw, 'utf8')
}

async function loadCredentials() {
  if (process.env.MAIN_VITE_YT_CLIENT_ID && process.env.MAIN_VITE_YT_CLIENT_SECRET) {
    return {
      clientId: process.env.MAIN_VITE_YT_CLIENT_ID,
      clientSecret: process.env.MAIN_VITE_YT_CLIENT_SECRET,
    }
  }

  const credentialsPath = join(getAppDataDir(), '.yt-credentials')
  if (!existsSync(credentialsPath)) {
    throw new Error('Missing stored YouTube credentials')
  }
  return readJsonFile(credentialsPath)
}

async function loadTokens() {
  const tokenPath = join(getAppDataDir(), '.yt-tokens')
  if (!existsSync(tokenPath)) {
    throw new Error('Missing stored YouTube tokens')
  }
  return {
    path: tokenPath,
    value: readJsonFile(tokenPath),
  }
}

async function refreshAccessTokenIfNeeded(clientId, clientSecret, tokenFile) {
  const tokens = tokenFile.value
  if (Date.now() < tokens.expiresAt - 60_000) {
    return tokens.accessToken
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  if (!response.ok) {
    throw new Error(`Token refresh failed: ${await response.text()}`)
  }

  const data = await response.json()
  const updated = {
    ...tokens,
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  }
  writeJsonFile(tokenFile.path, updated)
  return updated.accessToken
}

function uploadChunk(uploadUrl, token, filePath, start, end, totalBytes, onProgress) {
  return new Promise((resolve, reject) => {
    const url = new URL(uploadUrl)
    const chunkLength = end - start + 1
    const request = httpsRequest(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'video/mp4',
        'Content-Length': String(chunkLength),
        'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
      },
    }, (response) => {
      const bodyChunks = []

      response.on('data', (chunk) => {
        bodyChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
      })

      response.on('end', () => {
        const body = Buffer.concat(bodyChunks).toString()
        console.log(`[upload] chunk response ${response.statusCode}`)

        if (response.statusCode === 308) {
          const rangeHeader = Array.isArray(response.headers.range)
            ? response.headers.range[0]
            : response.headers.range
          console.log(`[upload] resumable range ${rangeHeader || 'none'}`)
          resolve({ complete: false, body, rangeHeader })
          return
        }

        if ((response.statusCode || 0) < 200 || (response.statusCode || 0) >= 300) {
          reject(new Error(`Upload failed: ${body || `HTTP ${response.statusCode}`}`))
          return
        }

        resolve({ complete: true, body, rangeHeader: null })
      })
    })

    request.setTimeout(120_000, () => {
      request.destroy(new Error('Chunk upload timed out'))
    })

    request.on('error', reject)

    let sent = 0
    const stream = createReadStream(filePath, { start, end })
    stream.on('data', (chunk) => {
      sent += chunk.length
      onProgress(start + sent)
    })
    stream.on('error', (error) => {
      request.destroy(error)
    })
    stream.pipe(request)
  })
}

async function main() {
  await app.whenReady()

  const filePath = process.argv[2]
  const title = process.argv[3] || `Varchiver upload test ${new Date().toISOString()}`

  if (!filePath) {
    throw new Error('Usage: electron scripts/test-youtube-upload.cjs <filePath> [title]')
  }
  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`)
  }

  const credentials = await loadCredentials()
  const tokenFile = await loadTokens()
  const accessToken = await refreshAccessTokenIfNeeded(
    credentials.clientId,
    credentials.clientSecret,
    tokenFile
  )

  const fileSize = statSync(filePath).size
  console.log(`[upload] starting ${filePath}`)
  console.log(`[upload] size ${fileSize} bytes`)

  const initResponse = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Upload-Content-Length': String(fileSize),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({
        snippet: {
          title,
          description: 'Varchiver direct upload diagnostic',
        },
        status: {
          privacyStatus: 'unlisted',
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  )

  if (!initResponse.ok) {
    throw new Error(`Upload init failed: ${await initResponse.text()}`)
  }

  const uploadUrl = initResponse.headers.get('location')
  if (!uploadUrl) {
    throw new Error('No upload URL returned')
  }

  console.log(`[upload] session ${uploadUrl}`)

  let uploadedBytes = 0
  let finalBody = null

  while (uploadedBytes < fileSize) {
    const end = Math.min(uploadedBytes + CHUNK_SIZE, fileSize) - 1
    console.log(`[upload] sending bytes ${uploadedBytes}-${end}`)
    const result = await uploadChunk(
      uploadUrl,
      accessToken,
      filePath,
      uploadedBytes,
      end,
      fileSize,
      (sentBytes) => {
        const percent = ((sentBytes / fileSize) * 100).toFixed(1)
        process.stdout.write(`\r[upload] progress ${percent}% (${sentBytes}/${fileSize})`)
      }
    )
    process.stdout.write('\n')

    uploadedBytes = end + 1
    if (result.complete) {
      finalBody = result.body
      break
    }
  }

  if (!finalBody) {
    throw new Error('Upload finished sending bytes but did not return a final video resource')
  }

  const parsed = JSON.parse(finalBody)
  console.log(`[upload] success videoId=${parsed.id}`)
}

main()
  .catch((error) => {
    console.error('[upload] failed', error)
    process.exitCode = 1
  })
  .finally(() => {
    app.quit()
  })

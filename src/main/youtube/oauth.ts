// YouTube OAuth - system browser + localhost callback with PKCE
// E5-S5.1: Single-account OAuth

import { createServer, type Server } from 'http'
import { URL } from 'url'
import { shell, safeStorage } from 'electron'
import { randomBytes, createHash } from 'crypto'
import { writeFileSync, readFileSync, existsSync, unlinkSync } from 'fs'
import { join } from 'path'
import { getSettings, updateSettings } from '../db/settings-queries'
import { getAppDataPath } from '../paths'

// Client credentials are baked in at build time via MAIN_VITE_ env vars.
// For dev: create .env with MAIN_VITE_YT_CLIENT_ID and MAIN_VITE_YT_CLIENT_SECRET.
// For CI: set these as environment variables before building.
let CLIENT_ID = (import.meta.env.MAIN_VITE_YT_CLIENT_ID as string) || ''
let CLIENT_SECRET = (import.meta.env.MAIN_VITE_YT_CLIENT_SECRET as string) || ''
const REDIRECT_PORT = 28749
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`
const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
].join(' ')

interface TokenData {
  accessToken: string
  refreshToken: string
  expiresAt: number
  accountEmail?: string
}

let cachedTokens: TokenData | null = null

/**
 * Configure OAuth client credentials.
 * Called on startup or from settings.
 */
export function configureOAuth(clientId: string, clientSecret: string): void {
  CLIENT_ID = clientId
  CLIENT_SECRET = clientSecret
}

/**
 * Store OAuth client credentials securely using safeStorage.
 */
export function storeCredentials(clientId: string, clientSecret: string): void {
  const data = JSON.stringify({ clientId, clientSecret })
  const credPath = join(getAppDataPath(), '.yt-credentials')

  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(data)
    writeFileSync(credPath, encrypted)
  } else {
    // Fallback: write as plain text (less secure, but functional)
    writeFileSync(credPath, data, 'utf-8')
  }

  configureOAuth(clientId, clientSecret)
}

/**
 * Load stored credentials on startup.
 * Returns true if credentials were loaded successfully.
 */
export function loadStoredCredentials(): boolean {
  try {
    const credPath = join(getAppDataPath(), '.yt-credentials')
    if (!existsSync(credPath)) return false

    let data: string
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = readFileSync(credPath)
      data = safeStorage.decryptString(encrypted)
    } else {
      data = readFileSync(credPath, 'utf-8')
    }

    const parsed = JSON.parse(data) as { clientId: string; clientSecret: string }
    if (parsed.clientId && parsed.clientSecret) {
      configureOAuth(parsed.clientId, parsed.clientSecret)
      return true
    }
    return false
  } catch {
    return false
  }
}

/**
 * Check if credentials are configured.
 */
export function hasCredentials(): boolean {
  return CLIENT_ID !== '' && CLIENT_SECRET !== ''
}

/**
 * Generate PKCE code verifier and challenge.
 */
function generatePKCE(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

/**
 * Start the OAuth flow: open system browser and listen for callback.
 */
export async function startOAuthFlow(): Promise<TokenData> {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error('OAuth credentials not configured. Set YouTube API client ID and secret in settings.')
  }

  const { verifier, challenge } = generatePKCE()
  const state = randomBytes(16).toString('hex')

  return new Promise((resolve, reject) => {
    let server: Server | null = null

    const cleanup = () => {
      if (server) {
        server.close()
        server = null
      }
    }

    // Set a timeout for the flow
    const timeout = setTimeout(() => {
      cleanup()
      reject(new Error('OAuth flow timed out (5 minutes)'))
    }, 5 * 60 * 1000)

    server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url!, `http://localhost:${REDIRECT_PORT}`)

        if (url.pathname !== '/callback') {
          res.writeHead(404)
          res.end('Not found')
          return
        }

        const code = url.searchParams.get('code')
        const returnedState = url.searchParams.get('state')
        const error = url.searchParams.get('error')

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body><h2>Authorization Failed</h2><p>You can close this window.</p></body></html>')
          clearTimeout(timeout)
          cleanup()
          reject(new Error(`OAuth error: ${error}`))
          return
        }

        if (!code || returnedState !== state) {
          res.writeHead(400)
          res.end('Invalid callback')
          clearTimeout(timeout)
          cleanup()
          reject(new Error('Invalid OAuth callback: state mismatch'))
          return
        }

        // Exchange code for tokens
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET,
            redirect_uri: REDIRECT_URI,
            grant_type: 'authorization_code',
            code_verifier: verifier,
          }),
        })

        if (!tokenResponse.ok) {
          const errText = await tokenResponse.text()
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body><h2>Token Exchange Failed</h2><p>You can close this window.</p></body></html>')
          clearTimeout(timeout)
          cleanup()
          reject(new Error(`Token exchange failed: ${errText}`))
          return
        }

        const tokenData = (await tokenResponse.json()) as {
          access_token: string
          refresh_token: string
          expires_in: number
        }

        const tokens: TokenData = {
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt: Date.now() + tokenData.expires_in * 1000,
        }

        // Get user email for display
        try {
          const userInfo = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokens.accessToken}` },
          })
          if (userInfo.ok) {
            const info = (await userInfo.json()) as { email?: string }
            tokens.accountEmail = info.email
          }
        } catch { /* optional, don't fail */ }

        // Store tokens securely
        await storeTokens(tokens)
        cachedTokens = tokens

        // Update settings with account info
        updateSettings({
          activeYoutubeAccountId: tokens.accountEmail || 'connected',
        })

        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end(
          '<html><body><h2>Connected to YouTube!</h2><p>You can close this window and return to Varchiver.</p></body></html>'
        )
        clearTimeout(timeout)
        cleanup()
        resolve(tokens)
      } catch (err) {
        clearTimeout(timeout)
        cleanup()
        reject(err)
      }
    })

    server.listen(REDIRECT_PORT, () => {
      // Build authorization URL
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      authUrl.searchParams.set('client_id', CLIENT_ID)
      authUrl.searchParams.set('redirect_uri', REDIRECT_URI)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('scope', SCOPES)
      authUrl.searchParams.set('state', state)
      authUrl.searchParams.set('code_challenge', challenge)
      authUrl.searchParams.set('code_challenge_method', 'S256')
      authUrl.searchParams.set('access_type', 'offline')
      authUrl.searchParams.set('prompt', 'consent')

      // Open in system browser
      shell.openExternal(authUrl.toString())
    })

    server.on('error', (err) => {
      clearTimeout(timeout)
      reject(err)
    })
  })
}

/**
 * Store tokens securely using Electron's safeStorage.
 */
async function storeTokens(tokens: TokenData): Promise<void> {
  const data = JSON.stringify(tokens)
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(data)
    writeFileSync(join(getAppDataPath(), '.yt-tokens'), encrypted)
  }
}

/**
 * Load stored tokens.
 */
export async function loadStoredTokens(): Promise<TokenData | null> {
  if (cachedTokens) return cachedTokens

  try {
    if (!safeStorage.isEncryptionAvailable()) return null

    const tokenPath = join(getAppDataPath(), '.yt-tokens')
    if (!existsSync(tokenPath)) return null

    const encrypted = readFileSync(tokenPath)
    const data = safeStorage.decryptString(encrypted)
    cachedTokens = JSON.parse(data) as TokenData
    return cachedTokens
  } catch {
    return null
  }
}

/**
 * Get a valid access token, refreshing if expired.
 */
export async function getAccessToken(): Promise<string> {
  let tokens = await loadStoredTokens()
  if (!tokens) throw new Error('Not connected to YouTube')

  // Refresh if expired (with 60s buffer)
  if (Date.now() >= tokens.expiresAt - 60_000) {
    tokens = await refreshAccessToken(tokens)
  }

  return tokens.accessToken
}

/**
 * Refresh the access token using the refresh token.
 */
async function refreshAccessToken(tokens: TokenData): Promise<TokenData> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to refresh YouTube token. Please reconnect.')
  }

  const data = (await response.json()) as {
    access_token: string
    expires_in: number
  }

  const updated: TokenData = {
    ...tokens,
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  }

  await storeTokens(updated)
  cachedTokens = updated
  return updated
}

/**
 * Disconnect: remove stored tokens.
 */
export async function disconnectAccount(): Promise<void> {
  cachedTokens = null

  try {
    const tokenPath = join(getAppDataPath(), '.yt-tokens')
    if (existsSync(tokenPath)) unlinkSync(tokenPath)
  } catch { /* ignore */ }

  updateSettings({ activeYoutubeAccountId: null })
}

/**
 * Check if an account is connected.
 */
export async function isConnected(): Promise<{
  connected: boolean
  email?: string
}> {
  const tokens = await loadStoredTokens()
  if (!tokens) return { connected: false }
  return { connected: true, email: tokens.accountEmail }
}

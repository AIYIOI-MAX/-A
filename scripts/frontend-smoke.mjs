import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')
const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js')
const port = Number(process.env.FRONTEND_SMOKE_PORT || 4176)
const origin = `http://127.0.0.1:${port}`
const smokeRoutes = [
  '/',
  '/dashboard',
  '/overview',
  '/material-library',
  '/data-import',
  '/kpi-targets',
  '/kpi-progress',
  '/account-operations',
]

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

async function waitForPreview(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        return
      }
    } catch {
      // ignore and retry
    }

    await delay(500)
  }

  throw new Error(`Timed out waiting for preview server: ${url}`)
}

async function fetchHtml(pathname) {
  const response = await fetch(`${origin}${pathname}`)
  const html = await response.text()
  assert(response.ok, `Expected ${pathname} to return 200, got ${response.status}`)
  assert(html.includes('<div id="root"></div>'), `${pathname} did not render the app shell`)
  return html
}

async function main() {
  await access(viteBin)

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    },
  )

  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString()
  })
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString()
  })

  try {
    await waitForPreview(`${origin}/`)
    const rootHtml = await fetchHtml('/')
    const assetMatch = rootHtml.match(/\/assets\/[^"']+\.js/)
    assert(assetMatch, 'Could not find built JS asset in preview HTML')

    const assetResponse = await fetch(`${origin}${assetMatch[0]}`)
    assert(assetResponse.ok, `Built asset request failed: ${assetMatch[0]}`)

    for (const route of smokeRoutes.slice(1)) {
      await fetchHtml(route)
    }

    process.stdout.write(`frontend smoke passed on ${origin}\n`)
  } finally {
    child.kill('SIGTERM')
    await delay(500)
    if (!child.killed) {
      child.kill('SIGKILL')
    }
  }

  if (stderr.trim()) {
    process.stderr.write(stderr)
  }
  if (stdout.trim()) {
    process.stdout.write(stdout)
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack || error.message : String(error)}\n`)
  process.exitCode = 1
})

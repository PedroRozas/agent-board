import { createServer } from 'node:http'
import { readFile, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HOST = '127.0.0.1'
const PORT = Number(process.argv[2] ?? process.env.AGENT_BOARD_PORT ?? 4317)
const SESSIONS_DIR = join(homedir(), '.claude', 'agent-board', 'sessions')
const PAGE_PATH = join(dirname(fileURLToPath(import.meta.url)), 'index.html')
const OFFICE_DIR = join(dirname(PAGE_PATH), 'office')
const OFFICE_PREFIX = '/office/'
const OFFICE_FILES = new Set(['office.mjs', 'layout.mjs', 'sprites.mjs', 'paint.mjs', 'scene.mjs', 'room.mjs', 'strings.mjs'])
const HIDDEN_AFTER_MS = 10 * 60_000
const IDLE_SHUTDOWN_MS = 30 * 60_000
const IDLE_CHECK_MS = 60_000
const ALLOWED_HOSTS = new Set([`${HOST}:${PORT}`, `localhost:${PORT}`])

let lastRequestAt = Date.now()
let lastSessionsByFile = new Map()
let unparsableFiles = new Set()

const readSessionFile = async (name, now) => {
  const path = join(SESSIONS_DIR, name)

  try {
    const info = await stat(path)

    if (now - info.mtimeMs > HIDDEN_AFTER_MS) {
      return { name, session: null }
    }

    return { name, session: JSON.parse(await readFile(path, 'utf8')) }
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { name, session: null, unparsable: error }
    }

    if (error.code !== 'ENOENT') {
      console.error(`agent-board: skipped ${name}: ${error.message}`)
    }

    return { name, session: null }
  }
}

const resolveSessions = reads => {
  const sessionsByFile = new Map()

  for (const { name, session, unparsable } of reads) {
    if (unparsable !== undefined && unparsableFiles.has(name)) {
      console.error(`agent-board: skipped ${name}: ${unparsable.message}`)
    }

    const resolved = unparsable === undefined ? session : (lastSessionsByFile.get(name) ?? null)

    if (resolved !== null) {
      sessionsByFile.set(name, resolved)
    }
  }

  lastSessionsByFile = sessionsByFile
  unparsableFiles = new Set(reads.filter(read => read.unparsable !== undefined).map(read => read.name))

  return [...sessionsByFile.values()]
}

const listSessionFiles = async () => {
  try {
    return (await readdir(SESSIONS_DIR)).filter(name => name.endsWith('.json'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      return []
    }

    throw error
  }
}

const readSessions = async () => {
  const now = Date.now()
  const reads = await Promise.all((await listSessionFiles()).map(name => readSessionFile(name, now)))

  return { now, sessions: resolveSessions(reads) }
}

const sendJson = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(body))
}

const handleRequest = async (request, response) => {
  if (!ALLOWED_HOSTS.has(request.headers.host ?? '')) {
    sendJson(response, 403, { error: 'forbidden host' })

    return
  }

  lastRequestAt = Date.now()
  const { pathname } = new URL(request.url ?? '/', `http://${HOST}:${PORT}`)

  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'method not allowed' })

    return
  }

  if (pathname === '/') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    response.end(await readFile(PAGE_PATH, 'utf8'))

    return
  }

  if (pathname.startsWith(OFFICE_PREFIX)) {
    const name = pathname.slice(OFFICE_PREFIX.length)

    if (!OFFICE_FILES.has(name)) {
      sendJson(response, 404, { error: 'not found' })

      return
    }

    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' })
    response.end(await readFile(join(OFFICE_DIR, name), 'utf8'))

    return
  }

  if (pathname === '/api/sessions') {
    sendJson(response, 200, await readSessions())

    return
  }

  if (pathname === '/api/health') {
    sendJson(response, 200, { app: 'agent-board' })

    return
  }

  sendJson(response, 404, { error: 'not found' })
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch(error => {
    console.error(`agent-board: ${error.message}`)
    sendJson(response, 500, { error: error.message })
  })
})

server.on('error', error => {
  console.error(`agent-board: could not start on ${HOST}:${PORT}: ${error.message}`)
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  console.log(`agent-board: http://${HOST}:${PORT}`)
})

setInterval(() => {
  if (Date.now() - lastRequestAt > IDLE_SHUTDOWN_MS) {
    server.close(() => process.exit(0))
  }
}, IDLE_CHECK_MS).unref()

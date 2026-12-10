import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const freePort = () =>
  new Promise((resolvePort, rejectPort) => {
    const probe = createServer()
    probe.on('error', rejectPort)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolvePort(port))
    })
  })

let server
let home
let port
let base

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'agent-board-office-'))
  port = await freePort()
  base = `http://127.0.0.1:${port}`
  server = spawn('node', [join(repo, 'dashboard', 'server.mjs'), String(port)], { env: { ...process.env, HOME: home } })
  await new Promise((resolveStart, rejectStart) => {
    server.stdout.on('data', chunk => chunk.toString().includes('agent-board: http://') && resolveStart())
    server.on('exit', code => rejectStart(new Error(`server exited with ${code}`)))
  })
})

after(async () => {
  server.kill()
  await rm(home, { recursive: true, force: true })
})

const rawGet = (path, headers = {}) =>
  new Promise((resolveGet, rejectGet) => {
    const outgoing = request({ host: '127.0.0.1', port, path, headers: { host: `127.0.0.1:${port}`, ...headers } }, incoming => {
      incoming.resume()
      incoming.on('end', () => resolveGet({ status: incoming.statusCode }))
    })
    outgoing.on('error', rejectGet)
    outgoing.end()
  })

test('serves an office module as JavaScript', async () => {
  const response = await fetch(`${base}/office/layout.mjs`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'text/javascript; charset=utf-8')
})

test('rejects office files that are not listed', async () => {
  assert.equal((await fetch(`${base}/office/unknown.mjs`)).status, 404)
  assert.equal((await rawGet('/office/%2e%2e/server.mjs')).status, 404)
})

test('keeps rejecting foreign hosts on office routes', async () => {
  assert.equal((await rawGet('/office/layout.mjs', { host: 'evil.example' })).status, 403)
})

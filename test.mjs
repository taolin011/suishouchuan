import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomInt } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

test('随手传房间', { timeout: 30000 }, async (t) => {
  const data = mkdtempSync(join(tmpdir(), 'ssc-test-'))
  const port = randomInt(20000, 48000)
  const host = 'http://127.0.0.1:' + port
  let child
  async function start() {
    child = spawn(process.execPath, ['server.mjs'], {
      env: { ...process.env, ROOM_PORT: String(port), ROOM_DATA: data },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    await once(child.stdout, 'data')
    await delay(150)
  }
  async function stop() {
    if (child && child.exitCode === null) {
      child.kill()
      await once(child, 'exit')
    }
  }
  t.after(async () => {
    await stop()
    rmSync(data, { recursive: true, force: true })
  })
  await start()
  const post = (base, route, body, cookie = '', extra = {}) =>
    fetch(base + '/api/' + route, {
      method: 'POST',
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
      headers: { 'X-Room': '1', Origin: base, Cookie: cookie, ...extra },
    })
  const get = (base = host, cookie = '') => fetch(base + '/api/room', { headers: { Cookie: cookie } })
  const initial = await (await get()).json()
  const { address: lan, pin } = initial
  await t.test('本机访问与跨站写入限制', async () => {
    assert.match(pin, /^[0-9]{8}$/)
    assert.deepEqual(initial.items, [])
    assert.equal(
      (await post(host, 'text', { text: 'no' }, '', { Origin: 'https://example.com' })).status,
      403,
    )
    assert.equal((await fetch(host + '/server.mjs')).status, 404)
    assert.equal((await fetch(host + '/api/room')).headers.get('cache-control'), 'no-store')
  })
  const text = '文本 📝\n第二行 <img src=x>'
  await t.test('实时通知、文字和换行', async () => {
    const events = await fetch(host + '/api/events', { signal: AbortSignal.timeout(5000) })
    const reader = events.body.getReader()
    await reader.read()
    assert.equal((await post(host, 'text', { text })).status, 200)
    assert.match(Buffer.from((await reader.read()).value).toString(), /data: sync/)
    await reader.cancel()
    assert.equal((await (await get()).json()).items[0].text, text)
  })
  let session = ''
  await t.test('密码与权限', { skip: !lan }, async () => {
    assert.equal((await get(lan)).status, 401)
    assert.equal((await post(lan, 'login', { pin: '0' })).status, 403)
    const joined = await post(lan, 'login', { pin, name: '设备二' })
    session = joined.headers.get('set-cookie').split(';')[0]
    const room = await (await get(lan, session)).json()
    assert.equal(room.pin, undefined)
    assert.equal(room.items[0].text, text)
    for (const method of ['clear', 'stop', 'pin', 'delete']) {
      assert.equal((await post(lan, method, { id: room.items[0].id }, session)).status, 403)
    }
    assert.equal((await fetch(host + '/api/qr')).headers.get('content-type'), 'image/svg+xml')
  })
  const content = Buffer.alloc(1024 * 1024 + 123, 12)
  let file
  await t.test('视频上传、完整下载、范围请求与匿名访问', async () => {
    const res = await post(lan || host, 'upload', content, session, {
      'X-Filename': encodeURIComponent('样本 视频.mp4'),
    })
    assert.equal(res.status, 201)
    file = host + '/files/' + (await res.json()).id
    const r = await fetch(file + '?download')
    assert.match(r.headers.get('content-disposition'), /^attachment/)
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), content)
    if (lan) assert.equal((await fetch(file.replace(host, lan))).status, 401)
    const range = await fetch(file, { headers: { Range: 'bytes=1-4' } })
    assert.equal(range.status, 206)
    assert.equal(range.headers.get('content-type'), 'video/mp4')
    assert.equal((await range.arrayBuffer()).byteLength, 4)
    assert.equal((await fetch(file, { headers: { Range: 'bytes=2000000-' } })).status, 416)
  })
  await t.test('换密码后撤销访客会话', { skip: !lan }, async () => {
    await post(host, 'pin', {})
    assert.equal((await get(lan, session)).status, 401)
  })
  await t.test('重启后恢复记录，清空后原链接失效', async () => {
    await stop()
    await start()
    const state = await (await get()).json()
    assert.equal(state.items.length, 2)
    assert.equal(state.items[0].name, '样本 视频.mp4')
    assert.equal((await post(host, 'clear', {})).status, 200)
    assert.equal((await fetch(file)).status, 404)
    assert.equal((await (await get()).json()).items.length, 0)
  })
})

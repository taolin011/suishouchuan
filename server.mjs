import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomInt, randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import qrcode from './vendor/qrcode.cjs'

process.umask(0o077)
const port = Number(process.env.ROOM_PORT || 7788)
const loop = '127.0.0.1'
const iface = process.env.ROOM_WIFI
const base =
  process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Application Support')
    : process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share')
const root = process.env.ROOM_DATA || path.join(base, 'Suishouchuan')
const assets = fileURLToPath(new URL('./public/', import.meta.url))
const maxBytes = 10 * 1024 ** 3
const newPin = () => String(randomInt(10000000, 100000000))
let pin = newPin()
let reserved = 0
const items = new Map()
const users = new Map([
  [
    'host',
    {
      name:
        process.platform === 'darwin'
          ? '我的 Mac'
          : process.platform === 'win32'
            ? 'Windows 电脑'
            : '我的电脑',
      id: 'host',
    },
  ],
])
const streams = new Map()
const attempts = new Map()
const uploads = new Map()
const filePath = (id, ext = 'bin') => path.join(root, id + '.' + ext)
const types = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  aac: 'audio/aac',
}
function loadItems() {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 })
  for (const f of fs.readdirSync(root)) {
    if (!/^[a-f0-9-]{36}\.(json|part|tmp)$/.test(f)) continue
    if (!f.endsWith('.json')) {
      fs.rmSync(path.join(root, f))
      continue
    }
    try {
      const item = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'))
      if (f === item.id + '.json' && (item.kind === 'text' || fs.existsSync(filePath(item.id))))
        items.set(item.id, item)
    } catch {
      console.error('记录读取失败', f)
    }
  }
}
function add(item, user) {
  Object.assign(item, { time: Date.now(), owner: user.id, author: user.name })
  fs.writeFileSync(filePath(item.id, 'tmp'), JSON.stringify(item), { flag: 'wx' })
  fs.renameSync(filePath(item.id, 'tmp'), filePath(item.id, 'json'))
  items.set(item.id, item)
  sync()
}
function remove(item) {
  if (item.kind !== 'text') fs.rmSync(filePath(item.id), { force: true })
  fs.rmSync(filePath(item.id, 'json'), { force: true })
  items.delete(item.id)
}
function sync() {
  for (const res of streams.keys()) res.write('data: sync\n\n')
}
function logout(token) {
  const user = users.get(token)
  users.delete(token)
  for (const [res, u] of streams)
    if (user === u) {
      streams.delete(res)
      res.end('data: logout\n\n')
    }
  for (const [req, u] of uploads) if (u === user) req.destroy()
  sync()
}
function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json;charset=utf-8' })
  res.end(JSON.stringify(data))
}
function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}
async function read(req) {
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > 1024 ** 2) fail(413, '文字太长，请另存为文件后发送')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks)) || {}
  } catch {
    fail(400, '无效请求')
  }
}
function cleanName(value) {
  const name = String(value || '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim()
  return [...name].slice(0, 24).join('') || '访客'
}
function available() {
  const { bavail, bsize } = fs.statfsSync(root)
  return Math.max(0, bavail * bsize - reserved - 1024 ** 3)
}
async function upload(req, res, user) {
  const size = Number(req.headers['content-length'])
  if (!Number.isSafeInteger(size) || size < 0 || size > maxBytes) fail(413, '单个文件最大为 10 GB')
  if (size > available()) fail(507, '主机剩余空间不足，请先清理文件')
  const name = decodeURIComponent(req.headers['x-filename'] || '')
    .replace(/[\\/\x00-\x1f\x7f]/g, '_')
    .trim()
  if (!name || Buffer.byteLength(name) > 512) fail(400, '文件名无效或过长')
  const ext = name.split('.').pop().toLowerCase()
  const mime = Object.hasOwn(types, ext) ? types[ext] : 'application/octet-stream'
  const kind = mime.startsWith('application/') ? 'file' : mime.split('/')[0]
  const id = randomUUID()
  const part = filePath(id, 'part')
  uploads.set(req, user)
  reserved += size
  try {
    await pipeline(req, fs.createWriteStream(part, { flags: 'wx' }))
    if (!req.complete || fs.statSync(part).size !== size) fail(400, '文件传输中断')
    if (![...users.values()].includes(user)) fail(401, '已退出房间')
    fs.renameSync(part, filePath(id))
    add({ id, kind, mime, name, size }, user)
    json(res, { id }, 201)
  } finally {
    uploads.delete(req)
    reserved -= size
    fs.rmSync(part, { force: true })
    if (!items.has(id)) fs.rmSync(filePath(id), { force: true })
  }
}
function sendFile(req, res, item, download) {
  const { name, size, mime, id } = item
  const headers = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Content-Disposition':
      (download || item.kind === 'file' ? 'attachment' : 'inline') +
      "; filename*=UTF-8''" +
      encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16)),
  }
  let start = 0,
    end = size - 1
  const range = req.headers.range
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range)
    if (m?.[1]) {
      start = +m[1]
      if (m[2]) end = Math.min(end, +m[2])
    } else if (m?.[2]) start = Math.max(0, size - Number(m[2]))
    else start = size
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      return res.end()
    }
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
  }
  res.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 })
  if (req.method === 'HEAD' || !size) return res.end()
  const stream = fs.createReadStream(filePath(id), { start, end })
  res.on('close', () => stream.destroy())
  stream.on('error', () => res.destroy()).pipe(res)
}
const staticFiles = new Map(
  Object.entries({
    '/': ['index.html', 'text/html'],
    '/style.css': ['style.css', 'text/css'],
    '/app.js': ['app.js', 'text/javascript'],
    '/icons.svg': ['icons.svg', 'image/svg+xml'],
    '/brand.svg': ['brand.svg', 'image/svg+xml'],
    '/art.svg': ['art.svg', 'image/svg+xml'],
  }),
)
const ipNumber = (ip) => ip.split('.').reduce((n, x) => n * 256 + Number(x), 0)
function wifi() {
  const ips = os.networkInterfaces()
  const names = iface
    ? [iface]
    : Object.keys(ips).filter((n) => /^(en0|wi-?fi.*|wlan.*|wl[px].*|无线局域网.*)$/i.test(n))
  return names
    .flatMap((n) => ips[n] || [])
    .find(
      (a) =>
        a.family === 'IPv4' &&
        !a.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
    )
}
let network, lan
function address() {
  return network ? 'http://' + network.address + ':' + port : ''
}
async function handle(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:",
  )
  const local = req.socket.localAddress === loop
  const host = req.headers.host
  if (host !== req.socket.localAddress + ':' + port) fail(403, '请使用房间地址访问')
  if (
    !local &&
    (!network ||
      network.address !== req.socket.localAddress ||
      ((ipNumber(req.socket.remoteAddress) ^ ipNumber(network.address)) & ipNumber(network.netmask)) !==
        0)
  )
    fail(403, '请连接同一 Wi-Fi')
  const url = new URL(req.url, 'http://' + host)
  const route = url.pathname
  const post = req.method === 'POST'
  if (post) {
    if (req.headers.origin !== 'http://' + host || req.headers['x-room'] !== '1')
      fail(403, '请求来源无效')
  } else if (!['GET', 'HEAD'].includes(req.method)) fail(405, '无效请求')
  if (!post && staticFiles.has(route)) {
    const [file, mime] = staticFiles.get(route)
    res.setHeader('Content-Type', mime + ';charset=utf-8')
    return res.end(fs.readFileSync(path.join(assets, file)))
  }
  const cookie = req.headers.cookie?.match(/(?:^|;\s*)room=([a-f0-9-]{36})(?:;|$)/)?.[1]
  const token = local ? 'host' : cookie
  if (route === '/api/login' && post && !local) {
    const ip = req.socket.remoteAddress
    const body = await read(req)
    const recent = (attempts.get(ip) || []).filter((t) => Date.now() - t < 60000)
    if (recent.length >= 8) fail(429, '尝试次数过多，请在一分钟后重试')
    if (body.pin !== pin) {
      attempts.set(ip, [...recent, Date.now()])
      fail(403, '房间密码不正确')
    }
    attempts.delete(ip)
    const key = randomUUID()
    users.set(key, { name: cleanName(body.name), id: randomUUID() })
    res.setHeader('Set-Cookie', 'room=' + key + '; Path=/; HttpOnly; SameSite=Strict')
    return json(res, { ok: true })
  }
  const user = users.get(token)
  if (!user) fail(401, '请先加入房间')
  if (!post) {
    if (route === '/api/room') {
      const peers = [...new Set(streams.values())]
      return json(res, {
        user,
        address: address(),
        pin: local ? pin : undefined,
        peers,
        items: [...items.values()].reverse().sort((a, b) => b.time - a.time),
        maxBytes,
      })
    }
    if (route === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' })
      streams.set(res, user)
      res.on('close', () => {
        if (streams.delete(res)) sync()
      })
      sync()
      return
    }
    if (route === '/api/qr' && local && address()) {
      const qr = qrcode(0, 'M')
      qr.addData(address())
      qr.make()
      res.setHeader('Content-Type', 'image/svg+xml')
      return res.end(qr.createSvgTag(6, 24))
    }
    const item = items.get(route.match(/^\/files\/([a-f0-9-]+)$/)?.[1])
    if (item && item.kind !== 'text') return sendFile(req, res, item, url.searchParams.has('download'))
    fail(404, '内容不存在')
  }
  if (route === '/api/upload') return upload(req, res, user)
  const body = await read(req)
  if (!users.has(token)) fail(401, '请重新加入房间')
  if (route === '/api/text') {
    if (typeof body.text !== 'string' || !body.text.trim()) fail(400, '请输入文字')
    add({ id: randomUUID(), kind: 'text', text: body.text }, user)
  } else if (route === '/api/name') {
    user.name = cleanName(body.name)
    sync()
  } else if (route === '/api/delete') {
    const item = items.get(body.id)
    if (!item) fail(404, '内容已移除')
    if (!local && item.owner !== user.id) fail(403, '只能删除自己发送的内容')
    remove(item)
    sync()
  } else if (route === '/api/logout' && !local) {
    logout(token)
    res.setHeader('Set-Cookie', 'room=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict')
  } else if (route === '/api/pin' && local) {
    if (body.pin && !/^\d{6,12}$/.test(body.pin)) fail(400, '请输入 6 到 12 位数字')
    pin = body.pin ? String(body.pin) : newPin()
    for (const key of users.keys()) if (key !== 'host') logout(key)
    sync()
  } else if (route === '/api/clear' && local) {
    for (const item of items.values()) remove(item)
    sync()
  } else if (route === '/api/stop' && local) {
    res.on('finish', shutdown)
  } else fail(403, '无权执行此操作')
  json(res, { ok: true })
}
function makeServer() {
  const server = http.createServer((req, res) =>
    handle(req, res).catch((err) => {
      if (!err.status && err.code !== 'ECONNRESET') console.error(err)
      if (!res.headersSent && !res.destroyed)
        json(
          res,
          { error: err.status ? err.message : '主机处理失败，请检查磁盘空间' },
          err.status || 500,
        )
      else res.destroy()
    }),
  )
  server.requestTimeout = 0
  server.headersTimeout = 15000
  return server
}
function checkNetwork() {
  const next = wifi()
  if (next?.address === network?.address && next?.netmask === network?.netmask) return
  if (lan) {
    lan.close()
    lan.closeAllConnections()
    for (const key of users.keys()) if (key !== 'host') logout(key)
    lan = null
  }
  network = undefined
  sync()
  if (!next) return
  const candidate = makeServer()
  candidate.on('error', (e) => {
    console.error(e.message)
    network = undefined
    sync()
  })
  candidate.listen(port, next.address, () => {
    lan = candidate
    network = next
    console.log('Wi-Fi', address())
    sync()
  })
}
function shutdown() {
  for (const req of uploads.keys()) req.destroy()
  for (const res of streams.keys()) res.end('data: stopped\n\n')
  setTimeout(() => process.exit(0), 150)
}
const local = makeServer()
local.on('error', (e) => {
  console.error(e.message)
  process.exit(1)
})
local.listen(port, loop, () => {
  loadItems()
  console.log('房主 http://' + loop + ':' + port)
  checkNetwork()
  setInterval(checkNetwork, 5000)
  setInterval(() => {
    for (const res of streams.keys()) res.write(': ping\n\n')
  }, 15000)
})
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

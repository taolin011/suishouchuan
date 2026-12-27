'use strict'
const $ = (s) => document.querySelector(s)
const icon = (name) =>
  '<svg class="i" aria-hidden="true"><use href="/icons.svg#' + name + '"></use></svg>'
const escapeHTML = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const dialog = $('dialog'),
  draft = $('#draft'),
  records = $('#records')
let room,
  events,
  toastTimer,
  requestNum = 0,
  limit = 40,
  openedId = '',
  screen = '',
  retry,
  connected = false
const mac = /Mac|iPad|iPhone/.test(navigator.platform)
const mobile = /Android|iPhone|iPad/.test(navigator.userAgent)
const device = mobile
  ? '我的手机'
  : mac
    ? '我的 Mac'
    : /Win/.test(navigator.platform)
      ? 'Windows 电脑'
      : '我的电脑'
$('#nickname').value = device
$('#ctrl').textContent = mac ? '⌘' : 'Ctrl'
$('#send').title = mac ? '⌘ + Enter 发送' : 'Ctrl + Enter 发送'
document.querySelectorAll('[data-i]').forEach((el) => (el.outerHTML = icon(el.dataset.i)))

function toast(msg) {
  const el = $('#toast')
  ;(dialog.open ? dialog : document.body).append(el)
  el.textContent = msg
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (el.hidden = true), 2500)
}
function view(id) {
  for (const key of ['room', 'join', 'offline']) $('#' + key).hidden = id !== key
  $('#tools').hidden = id !== 'room'
}
async function api(route, body) {
  const res = await fetch(
    '/api/' + route,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Room': '1' },
          body: JSON.stringify(body),
        }
      : {},
  )
  if (res.status === 401) {
    login()
    throw Error('请先加入房间')
  }
  const data = await res.json()
  if (!res.ok) throw Error(data.error)
  return data
}
function login() {
  clearTimeout(retry)
  events?.close()
  events = null
  room = null
  requestNum++
  dialog.close()
  records.replaceChildren()
  $('#password').value = ''
  $('#loginError').textContent = ''
  view('join')
}
function stopped() {
  clearTimeout(retry)
  events?.close()
  events = null
  room = null
  requestNum++
  dialog.close()
  view('offline')
}
$('#reload').onclick = () => location.reload()
$('#join').onsubmit = async (e) => {
  e.preventDefault()
  try {
    await api('login', { pin: $('#password').value.trim(), name: $('#nickname').value })
    $('#password').value = ''
    await refresh()
  } catch (err) {
    $('#loginError').textContent = err.message
  }
}
function status() {
  if (!room) return
  $('#presence').classList.toggle('bad', !connected || !room.address)
  $('#presence span').textContent = !connected
    ? '正在重连'
    : !room.address
      ? '等待网络'
      : Math.max(1, room.peers.length) + ' 台在线'
}
function listen() {
  if (events) return
  const stream = (events = new EventSource('/api/events'))
  stream.onopen = () => {
    connected = true
    status()
  }
  stream.onmessage = (e) => {
    if (e.data === 'logout') return login()
    if (e.data === 'stopped') return stopped()
    refresh()
  }
  stream.onerror = () => {
    stream.close()
    if (events !== stream) return
    connected = false
    events = null
    status()
    clearTimeout(retry)
    retry = setTimeout(refresh, 2000)
  }
}
async function refresh() {
  const n = ++requestNum
  clearTimeout(retry)
  try {
    const data = await api('room')
    if (n !== requestNum) return
    const initial = !room
    room = data
    view('room')
    const host = !!room.pin
    $('#who').textContent = room.user.name
    $('#settings span').textContent = host ? '房间设置' : '退出房间'
    $('#settings svg').outerHTML = icon(host ? 'settings' : 'log-out')
    $('#settings').title = $('#settings span').textContent
    $('#address span').textContent = room.address || '暂未连接到局域网'
    $('#address').disabled = !room.address
    $('#pin').hidden = !host
    $('#qr').hidden = !host || !room.address
    $('#pin strong').textContent = room.pin || ''
    $('#hint').textContent = !room.address
      ? '连接 Wi-Fi 后，房间地址会自动显示'
      : host
        ? '其他设备连接同一 Wi-Fi，打开下方地址并输入密码即可加入'
        : '已加入房间，发送的内容将同步到所有在线设备'
    listen()
    status()
    render()
    if (screen === 'peers') peers()
    if (openedId && !room.items.some((i) => i.id === openedId)) dialog.close()
    if (initial) deepLink()
  } catch (e) {
    if (n !== requestNum) return
    if (!room) view('offline')
    connected = false
    status()
    retry = setTimeout(refresh, 3000)
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) refresh()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && room) refresh()
})
async function copy(value, msg = '已复制') {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value)
    else {
      const el = document.createElement('textarea')
      el.style.cssText = 'position:fixed;left:-9999px;top:0'
      el.value = value
      ;(dialog.open ? dialog : document.body).append(el)
      el.focus()
      el.select()
      const ok = document.execCommand('copy')
      el.remove()
      if (!ok) throw Error()
    }
    toast(msg)
  } catch {
    window.prompt('请手动复制', value)
  }
}
$('#address').onclick = () => copy(room.address, '房间地址已复制')
$('#pin').onclick = () => copy(room.pin, '房间密码已复制')
function modal(title, html, mode = '') {
  screen = mode
  dialog.className = mode
  $('#modal').innerHTML = '<h2>' + escapeHTML(title) + '</h2>' + html
  if (!dialog.open) dialog.showModal()
}
$('.close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (
    e.target === dialog &&
    e.clientX !== 0 &&
    !document.elementFromPoint(e.clientX, e.clientY)?.closest('#modal')
  ) {
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog.close()
  }
}
dialog.onclose = () => {
  if (dialog.open) return
  document.body.append($('#toast'))
  $('#modal').replaceChildren()
  openedId = ''
  screen = ''
  if (location.hash) history.replaceState(null, '', location.pathname)
}
function confirmAction(title, desc, action, fn) {
  modal(
    title,
    '<p>' +
      escapeHTML(desc) +
      '</p><div class="row"><button class="secondary" id="cancel">取消</button><button class="danger" id="confirm">' +
      action +
      '</button></div>',
  )
  $('#cancel').onclick = () => dialog.close()
  $('#confirm').onclick = async () => {
    try {
      await fn()
      dialog.close()
    } catch (e) {
      toast(e.message)
    }
  }
}
function peers() {
  modal(
    '在线设备',
    room.peers
      .map(
        (u) =>
          '<div class="peer">' +
          icon('monitor') +
          escapeHTML(u.name) +
          (u.id === room.user.id ? '（本机）' : '') +
          (u.id === 'host' ? '<small>房主</small>' : '') +
          '</div>',
      )
      .join(''),
    'peers',
  )
}
$('#presence').onclick = peers
$('#identity').onclick = () => {
  modal(
    '设备名称',
    '<form id="editName"><label>显示在共享记录中的名称<input maxlength="24" required value="' +
      escapeHTML(room.user.name) +
      '"></label><button class="primary">保存</button></form>',
  )
  $('#editName').onsubmit = async (e) => {
    e.preventDefault()
    try {
      await api('name', { name: $('#editName input').value })
      dialog.close()
    } catch (e) {
      toast(e.message)
    }
  }
}
$('#qr').onclick = () => {
  modal(
    '扫码加入房间',
    '<img id="qrimg" src="/api/qr" alt="房间二维码"><div class="center"><strong>密码　' +
      room.pin +
      '</strong><p>用同一 Wi-Fi 下的设备扫码，然后输入密码</p></div><button class="primary" id="invite">' +
      icon('copy') +
      '复制地址和密码</button>',
  )
  $('#invite').onclick = () => copy(room.address + '\n房间密码 ' + room.pin, '邀请信息已复制')
}
$('#settings').onclick = () => {
  if (!room.pin)
    return confirmAction('退出房间？', '再次加入时需要输入密码。', '退出', async () => {
      await api('logout', {})
      login()
    })
  modal(
    '房间设置',
    '<form id="changePin"><label>房间密码<input inputmode="numeric" pattern="[0-9]{6,12}" maxlength="12" placeholder="6 到 12 位数字，留空随机生成"></label><p>换密码会让其他设备退出房间。每次重新启动服务也会生成新密码。</p><button class="primary">' +
      icon('refresh-cw') +
      '更换密码</button></form><button class="secondary" id="clear">' +
      icon('trash-2') +
      '清空共享记录</button><button class="danger" id="stop">' +
      icon('power') +
      '关闭房间</button>',
  )
  $('#changePin').onsubmit = async (e) => {
    e.preventDefault()
    try {
      await api('pin', { pin: $('#changePin input').value })
      dialog.close()
      toast('房间密码已更新')
    } catch (e) {
      toast(e.message)
    }
  }
  $('#clear').onclick = () =>
    confirmAction(
      '清空所有共享记录？',
      '将永久移除主机上的所有共享副本，原始文件不受影响。',
      '清空',
      () => api('clear', {}),
    )
  $('#stop').onclick = () =>
    confirmAction(
      '关闭房间？',
      '传输会中断，共享记录保留在本机。下次运行启动脚本即可重新开房。',
      '关闭房间',
      async () => {
        await api('stop', {})
        stopped()
      },
    )
}
function size(n) {
  const unit = Math.min(3, Math.floor(Math.log(n || 1) / Math.log(1024)))
  return +(n / 1024 ** unit).toFixed(1) + ' ' + ['B', 'KB', 'MB', 'GB'][unit]
}
function meta(item) {
  const t = new Date(item.time)
  const date =
    (t.toDateString() === new Date().toDateString() ? '' : t.toLocaleDateString('zh-CN') + ' ') +
    t.toTimeString().slice(0, 5)
  return escapeHTML(
    [item.author, date, item.kind === 'text' ? '' : size(item.size)].filter(Boolean).join(' · '),
  )
}
function actions(item) {
  const text = item.kind === 'text'
  return (
    '<div class="actions">' +
    (text
      ? '<button data-act="copy" class="main-action">' + icon('copy') + '复制文字</button>'
      : '<a class="main-action" href="/files/' +
        item.id +
        '?download" download>' +
        icon('download') +
        '下载</a>') +
    '<button title="复制链接" aria-label="复制链接" data-act="link">' +
    icon('link') +
    '</button>' +
    (room.pin || item.owner === room.user.id
      ? '<button title="删除" aria-label="删除" class="delete" data-act="delete">' +
        icon('trash-2') +
        '</button>'
      : '') +
    '</div>'
  )
}
function entry(item) {
  const el = document.createElement('article')
  const { id, kind } = item
  el.className = 'entry'
  el.id = 'item-' + id
  const url = '/files/' + id
  const thumb =
    kind === 'image'
      ? '<img loading="lazy" alt="" src="' + url + '">'
      : kind === 'video'
        ? '<video muted playsinline preload="metadata" src="' + url + '#t=0.1"></video>' + icon('play')
        : icon({ text: 'type', file: 'file', audio: 'file-audio' }[kind])
  el.innerHTML =
    '<div class="thumb ' +
    kind +
    '">' +
    thumb +
    '</div><div class="details"><div class="item-title">' +
    escapeHTML((item.text || item.name).slice(0, 500)) +
    '</div><p>' +
    meta(item) +
    '</p></div>' +
    actions(item)
  el.tabIndex = 0
  el.onclick = (e) => act(e, item)
  el.onkeydown = (e) => {
    if (e.target === el && e.key === 'Enter') preview(item)
  }
  return el
}
function act(e, item) {
  const action = e.target.closest('[data-act]')?.dataset.act
  if (action === 'copy') return copy(item.text, '文字已复制')
  if (action === 'link')
    return room.address
      ? copy(room.address + '/#' + item.id, '内容链接已复制，需加入房间查看')
      : toast('请先连接局域网')
  if (action === 'delete')
    return confirmAction(
      '删除这条记录？',
      '所有设备都将看不到这条内容，主机上的共享副本也会被删除。',
      '删除',
      () => api('delete', { id: item.id }),
    )
  if (!e.target.closest('a,button') && !dialog.open) preview(item)
}
function preview(item) {
  const url = '/files/' + item.id
  const body = {
    image: '<img alt="图片预览" src="' + url + '">',
    video: '<video controls playsinline autoplay src="' + url + '"></video>',
    audio: '<audio controls src="' + url + '"></audio>',
    file: '<p>下载后可在本机打开此文件。</p>',
    text: '<pre>' + escapeHTML(item.text || '') + '</pre>',
  }[item.kind]
  openedId = item.id
  modal(item.name || '共享文字', body + '<p>' + meta(item) + '</p>' + actions(item), 'preview')
  $('#modal .actions').onclick = (e) => act(e, item)
  const media = $('#modal video, #modal audio, #modal img')
  if (media)
    media.onerror = () => {
      media.replaceWith('浏览器无法预览，请下载原文件。')
    }
}
function deepLink() {
  if (!room || !location.hash) return
  const item = room.items.find((i) => i.id === location.hash.slice(1))
  if (item) preview(item)
  else {
    toast('这条内容已不存在')
    history.replaceState(null, '', location.pathname)
  }
}
window.onhashchange = deepLink
function render() {
  if (!room) return
  const type = $('#filter').value,
    q = $('#search').value.toLowerCase().trim()
  const matches = room.items.filter(
    (i) => (!type || i.kind === type) && (!q || (i.text || i.name).toLowerCase().includes(q)),
  )
  $('#count').textContent = matches.length
  $('#empty').hidden = !!matches.length
  $('#empty h3').textContent = room.items.length ? '没有匹配的内容' : '还没有共享内容'
  $('#empty p').textContent = room.items.length
    ? '试试其他关键词或文件类型'
    : '发送后，房间里的设备会实时同步'
  $('#more').hidden = matches.length <= limit
  const show = matches.slice(0, limit)
  const ids = new Set(show.map((i) => 'item-' + i.id))
  for (const el of [...records.children]) if (!ids.has(el.id)) el.remove()
  show.forEach((item, i) => {
    const el = document.getElementById('item-' + item.id) || entry(item)
    if (records.children[i] !== el) records.insertBefore(el, records.children[i] || null)
  })
}
$('#more').onclick = () => {
  limit += 40
  render()
}
$('#search').oninput = $('#filter').onchange = () => {
  $('.filter span').textContent = $('#filter').selectedOptions[0].textContent
  limit = 40
  render()
}
draft.oninput = () => {
  draft.style.height = 'auto'
  draft.style.height = Math.min(draft.scrollHeight, 250) + 'px'
}
draft.onkeydown = (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) {
    e.preventDefault()
    $('#send').click()
  }
}
$('#send').onclick = async () => {
  const text = draft.value
  if (!text.trim()) {
    draft.focus()
    return toast('请输入文字，或选择文件发送')
  }
  $('#send').disabled = true
  try {
    await api('text', { text })
    if (draft.value === text) {
      draft.value = ''
      draft.oninput()
    }
    toast('文字已发送')
  } catch (e) {
    toast(e.message)
  } finally {
    $('#send').disabled = false
  }
}
let active = 0
const pending = []
function enqueue(files) {
  for (const file of files) {
    if (file.size > room.maxBytes) {
      toast('单个文件不能超过 10 GB')
      continue
    }
    const row = document.createElement('div')
    row.className = 'progress'
    row.innerHTML =
      '<span>' +
      escapeHTML(file.name) +
      ' · ' +
      size(file.size) +
      '</span><progress value="0" max="100"></progress><b>等待中</b><button class="icon" title="取消">' +
      icon('x') +
      '</button>'
    $('#queue').append(row)
    const job = { file, row }
    row.querySelector('button').onclick = () => {
      if (job.xhr) job.xhr.abort()
      else pending.splice(pending.indexOf(job), 1)
      row.remove()
    }
    pending.push(job)
  }
  pump()
}
function pump() {
  while (active < 2 && pending.length) {
    const job = pending.shift(),
      { file, row } = job
    const xhr = (job.xhr = new XMLHttpRequest())
    active++
    xhr.open('POST', '/api/upload')
    xhr.setRequestHeader('X-Room', '1')
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name))
    xhr.responseType = 'json'
    const label = row.querySelector('b')
    label.textContent = '0%'
    xhr.upload.onprogress = (e) => {
      const percent = Math.floor((e.loaded * 100) / (e.total || 1))
      row.querySelector('progress').value = percent
      label.textContent = percent === 100 ? '保存中' : percent + '%'
    }
    xhr.onloadend = () => {
      active--
      if (xhr.status === 201) {
        row.remove()
        toast('文件已发送')
      } else if (row.isConnected) {
        label.textContent = xhr.response?.error || '发送失败'
        row.querySelector('progress').remove()
        const retry = document.createElement('button')
        retry.textContent = '重试'
        retry.onclick = () => {
          row.remove()
          enqueue([file])
        }
        row.insertBefore(retry, label.nextSibling)
        row.querySelector('.icon').onclick = () => row.remove()
      }
      pump()
    }
    xhr.send(file)
  }
}
$('#attach').onclick = () => $('#picker').click()
$('#picker').onchange = (e) => {
  enqueue(e.target.files)
  e.target.value = ''
}
window.addEventListener('paste', (e) => {
  if (!room || dialog.open || e.target.tagName === 'INPUT') return
  if (e.clipboardData.files.length) {
    e.preventDefault()
    enqueue(e.clipboardData.files)
  } else if (e.target !== draft) {
    e.preventDefault()
    draft.focus()
    draft.setRangeText(
      e.clipboardData.getData('text/plain'),
      draft.selectionStart,
      draft.selectionEnd,
      'end',
    )
    draft.oninput()
  }
})
window.ondragover = (e) => {
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault()
    if (room && !dialog.open) $('#drop').hidden = false
  }
}
window.ondragleave = (e) => {
  if (!e.relatedTarget) $('#drop').hidden = true
}
window.ondrop = (e) => {
  $('#drop').hidden = true
  if (!e.dataTransfer.types.includes('Files')) return
  e.preventDefault()
  if (room && !dialog.open) enqueue(e.dataTransfer.files)
}
window.onbeforeunload = (e) => {
  if (active) {
    e.preventDefault()
    e.returnValue = ''
  }
}
refresh()

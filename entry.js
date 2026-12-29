'use strict'
const field = document.querySelector('input'),
  button = document.querySelector('button'),
  statusLine = document.querySelector('output')
const file = 'https://api.github.com/repos/IlyaKarzhov/circuit-sheet-app/contents/index.html'
const storage = 'circuit-sheet:unlocked:' + new URL('./', location.href).pathname
const ready = navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
ready.catch(() => (statusLine.textContent = 'Не удалось включить офлайн-режим. Перезагрузите страницу.'))
async function openPrivate(token) {
  const response = await fetch(file, {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' },
  })
  if (response.status === 401) throw Error('Токен не подошёл')
  if (!response.ok) throw Error('Нет доступа к редактору')
  return response.arrayBuffer()
}
async function openShared(code) {
  const r = await fetch('./sheet.bin', { cache: 'no-cache' })
  if (!r.ok) throw Error('Не удалось загрузить редактор')
  const data = new Uint8Array(await r.arrayBuffer())
  try {
    const raw = Uint8Array.from(atob(code.slice(3).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    )
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12))
  } catch {
    throw Error('Код не подошёл')
  }
}
document.querySelector('form').onsubmit = async (e) => {
  e.preventDefault()
  const value = field.value.trim()
  if (!value) return field.focus()
  field.value = ''
  button.disabled = true
  button.textContent = 'Загружаю…'
  statusLine.textContent = ''
  try {
    const bytes = value.startsWith('sc-')
      ? await openShared(value)
      : /^(github_pat_|ghp_)/.test(value)
        ? await openPrivate(value)
        : null
    if (!bytes) throw Error('Проверьте токен или код')
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
    if (hash !== '06e8c5aff12c06e709aeaa22ebd1742ea479d31be11f09d1d5c4dddc61f09e3b') throw Error('Обновите страницу для новой версии')
    await ready
    const cache = await caches.open(storage)
    await cache.put(
      './sheet',
      new Response(bytes, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'private, no-store',
          'Referrer-Policy': 'no-referrer',
        },
      }),
    )
    location.replace('./')
  } catch (err) {
    statusLine.textContent = err instanceof TypeError ? 'Проверьте интернет и повторите' : err.message
    button.disabled = false
    button.textContent = 'Открыть схемы'
  }
}

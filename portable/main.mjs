import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { resolve, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { handle } from '../app/desk-handler.mjs'
import { rpc } from '../app/bridge.mjs'
import { fileLimit, openStore } from './storage.mjs'

const account = 'local'
const host = '127.0.0.1'
const home = resolve(process.env.PROJECTLOG_HOME || join(homedir(), '.projectlog'))
const files = new Map([
  ['/', ['text/html', `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>项目追踪</title>
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/app.css">
<script src="/app.js" defer></script></head>
<body><div id="root"></div><noscript>请启用 JavaScript 后使用 ProjectLog。</noscript></body></html>`]],
  ['/app.js', ['text/javascript', __CLIENT__]],
  ['/app.css', ['text/css', __STYLES__]],
  ['/favicon.svg', ['image/svg+xml', __ICON__]]
])

async function stdio(store) {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
  for await (const line of input) {
    if (!line.trim()) continue
    let message, result
    try {
      message = JSON.parse(line)
      result = await rpc(message, store, account)
    } catch {
      if (message && message.id === undefined && typeof message.method === 'string') continue
      const parse = message === undefined
      result = { jsonrpc: '2.0', id: message?.id ?? null, error: {
        code: parse ? -32700 : -32603, message: parse ? 'Parse error' : 'Internal error'
      } }
    }
    if (result != null && !process.stdout.write(JSON.stringify(result) + '\n')) {
      await once(process.stdout, 'drain')
    }
  }
}

function launch(url) {
  const [command, ...args] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]
  const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true })
  const manual = () => console.error('请在浏览器中打开 ' + url)
  child.once('error', manual)
  child.once('exit', code => { if (code) manual() })
  child.unref()
}

async function serve(req, res, origin, store) {
  const fail = (status, error) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error }))
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  const headers = req.headers
  if ('http://' + headers.host !== origin ||
      (headers.origin && headers.origin !== origin) ||
      (headers['sec-fetch-site'] && !['same-origin', 'none'].includes(headers['sec-fetch-site']))) {
    return fail(403, '仅允许本机页面访问')
  }
  if (!req.url.startsWith('/') || req.url.startsWith('//')) return fail(400, '地址无效')
  const url = new URL(req.url, origin)
  if (url.origin !== origin) return fail(403, '地址无效')
  if(url.pathname==='/api/desk' && url.searchParams.has('config') && req.method==='GET'){
    const settings={command:process.execPath,args:[resolve(process.argv[1]),'--mcp'],...(process.env.PROJECTLOG_HOME?{env:{PROJECTLOG_HOME:home}}:{})}
    res.setHeader('Content-Type','application/json; charset=utf-8')
    return res.end(JSON.stringify({mcpServers:{projectlog:settings}}))
  }
  if (url.pathname !== '/api/desk') {
    const file = files.get(url.pathname)
    if (!file) return fail(404, '页面不存在')
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, '请求方式无效')
    res.setHeader('Content-Type', file[0] + '; charset=utf-8')
    res.setHeader('Content-Length', Buffer.byteLength(file[1]))
    return res.end(req.method === 'HEAD' ? undefined : file[1])
  }
  const init = { method: req.method, headers }
  if (req.method === 'POST') {
    if (headers['x-desk'] !== '1') return fail(403, '请求无效')
    const size = Number(headers['content-length'])
    if (!Number.isSafeInteger(size) || size < 1) return fail(411, '缺少请求长度')
    const limit = url.searchParams.has('upload') ? fileLimit : 41 * 1024 * 1024
    if (size > limit) return fail(413, '内容过大')
    init.body = Readable.toWeb(req)
    init.duplex = 'half'
  } else if (req.method !== 'GET') {
    return fail(405, '请求方式无效')
  }
  const response = await handle(new Request(url, init), store, account)
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) await pipeline(Readable.fromWeb(response.body), res)
  else res.end()
}

async function web(store, open) {
  const port = Number(process.env.PROJECTLOG_PORT || 43127)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('PROJECTLOG_PORT 端口号无效')
  let origin
  const server = createServer((req, res) => {
    serve(req, res, origin, store).catch(() => {
      if (res.destroyed) return
      if (res.headersSent) return res.destroy()
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: '本机服务未能处理请求，请重试。' }))
    })
  })
  server.listen(port, host)
  try {
    await once(server, 'listening')
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      throw Error('端口 ' + port + ' 已被占用。请检查 ProjectLog 是否已在运行，或设置其他 PROJECTLOG_PORT。')
    }
    throw error
  }
  origin = 'http://' + host + ':' + server.address().port
  console.log('ProjectLog  ' + origin + '/')
  console.log('数据目录  ' + home + '\n使用时请保留此窗口，按 Ctrl+C 退出。')
  if (open) launch(origin + '/')
  const stop = () => server.close()
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
  await once(server, 'close')
}

async function main() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length && !['--open', '--mcp', '--help'].includes(args[0]))) {
    throw Error('用法：node ProjectLog.mjs [--open | --mcp | --help]')
  }
  if (args[0] === '--help') {
    console.log('node ProjectLog.mjs     启动本机界面\n  --open                启动并打开浏览器\n  --mcp                 使用标准输入输出，不启动网页服务')
    return
  }
  const store = openStore(home)
  try {
    if (args[0] === '--mcp') await stdio(store)
    else await web(store, args[0] === '--open')
  } finally {
    store.close()
  }
}

main().catch(error => {
  console.error('ProjectLog 启动失败：' + error.message)
  process.exitCode = 1
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { request } from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { openStore } from './storage.mjs'

function temporary(t) {
  const path = mkdtempSync(join(tmpdir(), 'projectlog-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  return path
}

test('本机存储支持编号参数、原子写入、删除及附件重开', async t => {
  const directory = temporary(t)
  const store = openStore(directory)
  const { DB, BUCKET } = store
  try {
    const add = DB.prepare('INSERT INTO changes(owner,rev,rid,stamp,data) VALUES (?,?,?,?,?)')
    const item = i => add.bind('local', i, 'r'+i, Date.now(), JSON.stringify({ title: '记录'+i }))
    await DB.batch([item(1), item(2)])
    await assert.rejects(async () => DB.batch([item(3), item(1)]), /UNIQUE/)
    const query = DB.prepare("SELECT json_extract(data, '$.title') AS name FROM changes WHERE owner=?1 AND owner=?1 ORDER BY rev")
    assert.deepEqual((await query.bind('local').all()).results.map(x=>x.name), ['记录1','记录2'])
    assert.equal((await DB.prepare('DELETE FROM changes WHERE rid=?').bind('r1').run()).meta.changes, 1)
    await BUCKET.put('local/bin', new Uint8Array([0, 255, 4]), { customMetadata: { name: '图.bin' } })
  } finally { store.close() }
  const again = openStore(directory)
  try {
    assert.equal((await again.DB.prepare('SELECT count(*) AS n FROM changes').first('n')), 1)
    assert.equal((await again.BUCKET.head('local/bin')).customMetadata.name, '图.bin')
    assert.deepEqual([...(await again.BUCKET.get('local/bin')).body], [0, 255, 4])
    await again.BUCKET.delete('local/bin')
    assert.equal(await again.BUCKET.head('local/bin'), null)
  } finally { again.close() }
})

async function start(options) {
  const child = spawn(process.execPath, ['ProjectLog.mjs'], { ...options, stdio: ['ignore','pipe','pipe'] })
  try {
    const [banner] = await Promise.race([
      once(child.stdout, 'data', { signal: AbortSignal.timeout(8000) }),
      once(child, 'exit').then(() => { throw Error('服务启动失败') })
    ])
    const base = String(banner).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    assert.ok(base, '没有本机服务地址')
    return { base, async stop() {
      if (child.exitCode === null && child.signalCode === null) {
        const done = once(child, 'exit')
        child.kill()
        await done
      }
    } }
  } catch (error) { child.kill(); throw error }
}

function foreignHost(url) {
  return new Promise((resolve, reject) => {
    const req = request(url, { headers: { Host: 'other.invalid' } }, response => {
      response.resume()
      resolve(response.statusCode)
    })
    req.on('error', reject)
    req.end()
  })
}

test('仅复制单文件，启动网页、上传、保存、重启、下载并调用 MCP', {timeout:30000}, async t => {
  const cwd = temporary(t)
  copyFileSync(new URL('../ProjectLog.mjs', import.meta.url), join(cwd, 'ProjectLog.mjs'))
  const options = { cwd, env: { ...process.env, PROJECTLOG_HOME: join(cwd, 'data'), PROJECTLOG_PORT: '0' } }
  const server = await start(options)
  const endpoint = server.base + '/api/desk'
  const headers = { 'x-desk': '1', 'Content-Type':'application/json' }
  const bytes = new Uint8Array([0, 255, 128, 4, 233])
  let key
  try {
    assert.match(await (await fetch(server.base)).text(), /项目追踪/)
    for (const name of ['app.js','app.css','favicon.svg']) {
      const response = await fetch(server.base + '/' + name)
      assert.equal(response.status, 200)
      assert.ok((await response.text()).length > 100)
    }
    assert.equal((await fetch(server.base+'/data/projectlog.sqlite')).status, 404)
    assert.equal((await fetch(endpoint,{ headers:{ Origin:'https://other.invalid' } })).status, 403)
    assert.equal(await foreignHost(endpoint), 403)
    assert.equal((await fetch(endpoint,{ method:'POST', body:'{}' })).status, 403)
    const initial = await (await fetch(endpoint)).json()
    assert.deepEqual(initial.rows, [])
    const check = await fetch(endpoint+'?check', { method:'POST', headers, body:'{}' })
    assert.equal(check.status, 200)
    assert.deepEqual((await check.json()).versions, ['阻塞','待验收'])
    assert.deepEqual((await (await fetch(endpoint)).json()).rows, [])
    const rev = 0
    const file = await fetch(endpoint+'?upload='+encodeURIComponent('图.bin'), { method:'POST', headers, body:bytes })
    assert.equal(file.status, 200)
    key = (await file.json()).blob
    assert.ok(key)
    const items = [
      { id:'check', kind:'project', title:'本机测试', status:'进行中' },
      { id:'attachment', project:'check', kind:'file', title:'附件', status:'已收录', filename:'图.bin', blob:key }
    ]
    const saved = await fetch(endpoint, { method:'POST', headers, body:JSON.stringify({items,rev}) })
    assert.equal(saved.status, 200)
    assert.ok((await saved.json()).rows.some(r=>r.id==='check'))
    const conflict = await fetch(endpoint, { method:'POST', headers, body:JSON.stringify({items,rev}) })
    assert.equal(conflict.status,409)
  } finally { await server.stop() }
  const next = await start(options)
  try {
    const endpoint2 = next.base + '/api/desk'
    const again = await (await fetch(endpoint2)).json()
    assert.equal(again.rows.find(r=>r.id==='check')?.title, '本机测试')
    const back = await fetch(endpoint2+'?blob='+key)
    assert.equal(back.status, 200)
    assert.deepEqual(new Uint8Array(await back.arrayBuffer()), bytes)
    const change = { kind:'task', project:'check', title:'整理条目', event:'first', source:'复测样本', patch:{ status:'进行中' } }
    const call = (id, name, args) => JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}})
    const input = [
      '{',
      JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'test',version:'1.0'}}}),
      JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'}),
      JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list',params:{}}),
      call(3,'project_snapshot',{project:'check'}),
      call(4,'record_change',change),
      call(5,'record_change',change),
      call(6,'project_snapshot',{project:'check'})
    ].join('\n')+'\n'
    const mcp = spawnSync(process.execPath,['ProjectLog.mjs','--mcp'], {
      ...options, env:{...options.env,PROJECTLOG_PORT:new URL(next.base).port}, input, encoding:'utf8', timeout:8000
    })
    assert.equal(mcp.status,0,mcp.stderr)
    const output = mcp.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line))
    assert.deepEqual(output.map(x=>x.id),[null,1,2,3,4,5,6])
    assert.equal(output[0].error.code,-32700)
    assert.ok(Array.isArray(output[2].result.tools))
    const value = i => JSON.parse(output[i].result.content[0].text)
    assert.equal(value(3).rows.length,2)
    assert.equal(value(4).record.rev,3)
    assert.equal(value(5).rev,3)
    assert.equal(value(6).rows.length,3)
    const synced = await (await fetch(endpoint2+'?after=2')).json()
    assert.deepEqual(synced.rows.map(x=>x.title),['整理条目'])
  } finally { await next.stop() }
})

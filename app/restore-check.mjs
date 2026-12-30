// 在项目根目录运行 node app/restore-check.mjs。全程使用内存样本，不读写实际工作空间。
import assert from 'node:assert/strict'
import {sample} from './model.mjs'
import {planRestore} from './restore.mjs'

const backup = (...history) => ({schema: 1, history})
const records = sample()
const [p, v1, v2, a, b, , f] = records
const q = {...p, id:'q', title:'第二项目', rev:10}
const change = {...a, title:'新标题', project:q.id, rev:11, archived:true}
const file = {...f, rev:12, note:'核对作者', filename:'底稿.pdf', size:500, blob:'外部编号',
  sync:{provider:'外部'}, _draft:'不带入', action:'上传'}
const data = backup(file, change, q, ...records)
const local = [{...p, title:'本机标题', archived:true}, {...v2, archived:true}]
const before = JSON.stringify({data, local})
const {items, skipped, attachments} = planRestore(data, local)
assert.equal(JSON.stringify({data, local}), before)
assert.equal(skipped, 2)
assert.equal(items.length, 8)
assert.equal(attachments, 1)
const find = id => items.find(item => item.id === id)
assert.equal(find(p.id), undefined)
assert.equal(find(v2.id), undefined)
assert.equal(find(a.id).title, '新标题')
assert.equal(find(a.id).archived, true)
assert.equal(find(a.id).project, q.id)
assert.deepEqual(find(b.id).deps, [a.id])
assert.deepEqual(find(b.id).links, ['t', 'f'])
assert.equal(find(b.id).version, v2.id)
assert.equal(find(f.id).filename, '底稿.pdf')
assert.match(find(f.id).note, /核对作者[\s\S]*重新上传/)
for (const key of ['sync','_draft','blob','size','rev','stamp','action']) assert.ok(!(key in find(f.id)))
assert.deepEqual(planRestore(data, [...local, ...items]), {items:[], skipped:10, attachments:0})

const bad = (json, pattern, rows = []) => assert.throws(() => planRestore(json, rows), pattern)
bad({}, /备份/)
bad(backup(p, p), /重复/)
bad(backup({...p, id:'__proto__'}), /编号/)
bad(backup({...p, archived:'false'}), /归档/)
bad(backup({...p, note:{text:'无效'}}), /补充说明/)
bad(backup({...b, deps:'a'}), /依赖任务/)
bad(backup({...f, url:'javascript:alert(1)'}), /链接/)
bad(backup(p, {...b, deps:['missing']}), /缺少依赖/)
bad(backup(p, a), /缺少关联/)
bad(backup(p, {...a, links:[], deps:[b.id]}, {...b, links:[], version:''}), /循环依赖/)
bad(backup(p, q, {...v1, project:q.id}, {...b, deps:[], links:[], version:v1.id}), /同一项目/)
bad(backup(v1), /当前采用/, [p, {...v2, status:'当前采用'}])
bad(backup(p), /类型不同/, [{...a, id:p.id}])
bad(data, /所属项目已改变/, [a])
const many = Array.from({length:81}, (_, i) => ({...p, id:'p'+i, rev:i+1}))
bad(backup(...many), /81.*80/)
assert.equal(planRestore(backup(...many), [many[0]]).items.length, 80)
console.log('恢复检查通过，覆盖乱序历史、归档、关联、附件、重复导入、字段校验、版本冲突及 80 条上限。')

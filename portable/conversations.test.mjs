import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
const start=t=>{
 const dir=mkdtempSync(join(tmpdir(),'projectlog-ai-'))
 t.after(()=>rmSync(dir,{force:true,recursive:true}))
 const talk=(name,args,err=false)=>{
   const input=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})+'\n'
   const run=spawnSync(process.execPath,['ProjectLog.mjs','--mcp'],{input,encoding:'utf8',env:{...process.env,PROJECTLOG_HOME:dir},timeout:8000})
   assert.equal(run.status,0,run.stderr)
   const {result}=JSON.parse(run.stdout),s=result.content[0].text
   assert.equal(!!result.isError,err,s)
   return err?s:JSON.parse(s)
 }
 const save=(a,fail)=>talk('record_change',{source:'演练材料',...a},fail)
 const read=(a={})=>talk('project_snapshot',a).rows
 return {save,read}
}
test('多轮接续只改原任务，消除阻塞，保留回执和原判断',t=>{
 const {save,read}=start(t)
 assert.deepEqual(read(),[])
 const p=save({kind:'project',event:'a',title:'社区开放日',patch:{}}).record
 const a={project:p.id,kind:'task',event:'b',title:'确定场地',patch:{status:'阻塞',block:'等待物业提供楼层图'}}
 const x=save(a).record
 assert.equal(read({search:'楼层图'})[0].id,x.id)
 assert.equal(save({...a,event:'c'}).candidates[0].id,x.id)
 const b={...a,id:x.id,rev:x.rev,event:'d',patch:{status:'进行中',block:'',next:'核对出入口'},proof:'物业已发楼层图'}
 const y=save(b).record
 assert.equal(save(a).rev,x.rev)
 assert.match(save({...b,event:'e'},true),/修订号/)
 assert.match(save({...a,event:'f',id:x.id,rev:y.rev,patch:{status:'已完成'}},true),/凭据/)
 const rows=read({id:x.id,history:true})
 assert.equal(rows.length,2)
 assert.equal(rows[0].block,'等待物业提供楼层图')
 assert.ok(!rows[1].block&&!rows[1].due)
 assert.equal(rows[1].next,'核对出入口')
 assert.equal(read().length,2)
})
test('跨项目隔离、禁止臆造期限、采用和验收，支持各类成果',t=>{
 const {save,read}=start(t)
 const [a,b]=['花市','书市'].map(title=>save({kind:'project',event:title,title,patch:{}}).record.id)
 const task={project:a,kind:'task',event:'t1',title:'发放入场券',patch:{}}
 const x=save(task).record
 assert.equal(save({...task,event:'t2',project:b}).record.project,b)
 assert.match(save({...task,id:x.id,rev:x.rev,event:'t3',project:b},true),/跨项目/)
 assert.match(save({...task,event:'t4',patch:{due:'2030-01-22'}},true),/明示/)
 const version={project:a,kind:'version',event:'v',title:'票券初稿',patch:{status:'当前采用'}}
 assert.match(save(version,true),/凭据/)
 const v=save({...version,proof:'主办方书面确认'}).record.id
 const audit={project:a,kind:'test',event:'q',title:'扫码入场',patch:{version:v,pass:'通过',constraints:'只调取、不重研、不补答'},proof:'测试记录'}
 assert.match(save(audit,true),/原始结果/)
 const u=save({...audit,patch:{...audit.patch,raw:'测试票读取成功',status:'已结束'}})
 assert.equal(read({id:u.record.id})[0].constraints,audit.patch.constraints)
 const attachment={project:a,kind:'file',event:'p',title:'票券说明.pdf',patch:{version:v,type:'PDF',status:'已交付'},proof:'交付回执'}
 const f=save(attachment).record
 assert.equal(f.read,'待回读')
 const d={project:a,kind:'decision',event:'d',title:'是否分时入场',patch:{status:'待决定'}}
 assert.match(save({...d,preview:true}).state,/未写入/)
 assert.deepEqual(read({search:d.title}),[])
 save(d);assert.equal(read({project:a}).length,6)
})

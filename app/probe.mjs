// Exercise the production writer in a fresh namespace, never in the visitor's own records.
import {rpc} from './bridge.mjs'
export async function probe(env){
 const uid='projectlog-check:'+crypto.randomUUID()
 async function tool(name,args,fail=false){
  const response=await rpc({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},env,uid)
  if(Boolean(response.result?.isError)!==fail)throw Error('未通过归档检查')
  return fail?response.result.content[0].text:JSON.parse(response.result.content[0].text)
 }
 const save=(args,fail)=>tool('record_change',args,fail)
 const source='功能自检 · 隔离样本'
 try{
  const project=(await save({kind:'project',event:'create',source,title:'书架功能自检',patch:{}})).record.id
  const first={event:'first',kind:'task',project,title:'导出书目清单',source,patch:{status:'阻塞',block:'缺少示例书目'}}
  const {record}=await save(first)
  const {id,rev}=record
  if(!(await tool('project_snapshot',{search:'缺少示例书目'})).rows.some(r=>r.id===id))throw Error('未搜到原任务')
  const next={...first,id,rev,event:'second',patch:{status:'待验收',block:'',next:'打开清单检查格式'},proof:'样本运行回执，已生成清单'}
  const updated=await save(next)
  const replay=await save(first)
  const conflict=await save({...next,event:'another'},true)
  const noProof=await save({...first,id,rev:updated.record.rev,event:'no-proof',patch:{status:'已完成'}},true)
  const history=(await tool('project_snapshot',{id,history:true})).rows
  const current=(await tool('project_snapshot',{project})).rows.filter(row=>row.kind==='task')
  if(current.length!==1||current[0].status!=='待验收'||current[0].block||history.length!==2||history[0].status!=='阻塞'||replay.rev!==rev||!conflict.includes('修订号')||!noProof.includes('凭据'))throw Error('记录回读不一致')
  return {versions:history.map(row=>row.status),count:current.length,checks:['新建与更新','重复消息去重','旧修订拦截','无凭据拦截','历史回读']}
 }finally{
  await env.DB.prepare('DELETE FROM changes WHERE owner=?').bind(encodeURIComponent(uid)).run()
 }
}

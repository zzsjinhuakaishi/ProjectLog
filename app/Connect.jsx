import React,{useState} from 'react'
import {Bot,ChevronRight,Copy as Clipboard,ShieldCheck,Upload} from 'lucide-react'
import {useDesk,Dialog,fmt} from './shared'
import {planRestore} from './restore.mjs'

export const desktop=typeof window!=='undefined'&&window.location.hostname==='127.0.0.1'
const instructions='已授权你维护项目追踪。接续项目先查 project_snapshot，按项目核对已有记录和原始材料。对话产生明确的任务、进展、交付、阻塞、审计或决定后，用 record_change 只记变化，回读确认，不让我填表。复用原编号和最新修订号，重试沿用相同事件编号。只调取时不写入。只存必要摘要和可回查来源，不保存聊天全文、账号或密钥。截止日期仅按我的明示，交付不等于验收，缺证据留空，冲突时保留原记录。'
const periodic='按项目分别检查自上次核对以来可检索到的对话与授权交付材料，首次只检查最近 7 天。'+instructions+' 找不到来源或工具不可用就说明缺口，不靠记忆补写，不主动新增个人隐私类项目。只报告变化和待决定事项。'
export function AutoEntry(){
 const {rows,setModal,demo}=useDesk()
 const last=rows.filter(x=>x.eventId).at(-1)
 if(demo)return null
 return <button className="bridgeCard" onClick={()=>setModal({type:'connect'})}><span className="botIcon"><Bot size={21}/></span><span><b>AI 自动归档</b><small>{last?'最近写入 · '+fmt(last.stamp)+'　'+last.title:'连接 AI 后，项目进展可直接从对话写入'}</small></span><span className="connectCta">{last?'查看':'接入与测试'}<ChevronRight size={17}/></span></button>
}
function Copy({text,label}){
 const [state,set]=useState('')
 return <><button className="light" onClick={async()=>{try{await navigator.clipboard.writeText(text);set('已复制')}catch{set('请长按选择下方内容')}}}><CopyIcon/>{label}</button>{state&&<small role="status">{state}</small>}{state.startsWith('请')&&<textarea readOnly value={text} onFocus={e=>e.target.select()}/>}</>
}
function CopyIcon(){return <Clipboard size={16}/>}
export function Connect({request}){
 const {close,go,rows,run,busy}=useDesk()
 const [config,configSet]=useState('')
 React.useEffect(()=>{if(desktop)request('?config=1').then(c=>{if(c.mcpServers)configSet(JSON.stringify(c,null,2))}).catch(()=>{})},[])
 const [result,set]=useState(null),[error,fail]=useState('')
 const last=rows.filter(x=>x.eventId).at(-1)
 async function check(){
  set(null);fail('')
  await run('正在验证自动归档',async()=>{try{set(await request('?check=1',{}))}catch(e){fail(e.message)}})
 }
 return <Dialog title="AI 自动归档" close={close}><div className="settings connectBody">
 <h3>由 AI 记下变化</h3>
 <p>{desktop?'在支持本地 MCP 的 AI 客户端里添加一项服务。可直接复制本机配置，已有其他服务时只合并 projectlog 这一项。':'在 ChatGPT 的个人插件中连接「项目追踪」，在允许使用该插件的对话里启用它。'}把下方指令加入常用 AI 的项目指令，任务有变化时由 AI 调用归档工具。普通聊天不会被后台监听。</p>
 {desktop&&<details className="machine"><summary>查看本机接入配置</summary>{config?<pre>{config}</pre>:<p>命令填 node，参数依次填 ProjectLog.mjs 的完整路径和 --mcp。</p>}<p>配置含本机路径，仅粘贴到自己信任的客户端。接入后它能读写项目记录。</p></details>}
 <div className="line wrap">{desktop&&config&&<Copy text={config} label="复制本机配置"/>}<Copy text={instructions} label="复制归档指令"/>{!desktop&&<Copy text={periodic} label="复制定时核对指令"/>}</div>
 {!desktop&&<p>需要定期整理时，可将定时核对指令交给能访问历史记录和本工具的定时任务。复制不会开启任务，检索范围取决于授权。</p>}
 <h3>验证归档功能</h3>
 <p>用隔离样本走一遍新建、更新、拦截和回读，结束后清理样本。此检查不代表 AI 客户端已连接。</p>
 <button className="primary" onClick={check} disabled={!!busy}><ShieldCheck/>运行归档自检</button>
 {result&&<div className="bridgePass" role="status"><b>自检通过 · 只保留 {result.count} 条任务</b><div>{result.versions.join(' 更新为 ')}，历史可查。</div><small>{result.checks.join(' · ')}</small></div>}
 {error&&<p role="alert">{error}</p>}
 <h3>实际写入</h3>
 <p>{last?'最近一次自动归档是「'+last.title+'」，写入于 '+fmt(last.stamp,true)+'。':'当前没有来自 AI 的归档记录。接入后，可对 AI 说“把这次项目的进展记下来”，再回来查看。'}</p>
 <button className="link" onClick={()=>go('log')}>查看变更记录</button>
 </div></Dialog>
}
export function Restore(){
 const {rows,save,close,toast,run,busy}=useDesk()
 const [plan,set]=useState(null)
 async function read(e){
  const file=e.target.files?.[0];e.target.value='';set(null)
  if(!file)return
  await run('正在检查备份',async()=>{
   if(file.size>24*1024*1024)throw Error('备份超过 24 MB，请选用较小的备份')
   let data
   try{data=JSON.parse(await file.text())}catch{throw Error('无法读取，请选择导出的 JSON 备份')}
   set(planRestore(data,rows))
  })
 }
 return <div className="restoreBox">
 <h3>从备份补回记录</h3>
 <p>支持旧版 JSON。只补回缺失记录的最新内容，已有记录不覆盖。每次最多 80 条，附件原件需重新上传。</p>
 <label className="light filepick"><Upload/>选择备份文件<input type="file" accept=".json,application/json" onChange={read} disabled={!!busy}/></label>
 {plan&&<><p role="status">可恢复 {plan.items.length} 条，跳过已有 {plan.skipped} 条，需补传附件 {plan.attachments} 件。</p>
 {plan.items.length>0&&<button disabled={!!busy} className="primary" onClick={()=>save(plan.items,()=>{close();toast('已补回 '+plan.items.length+' 条记录')},true)}>确认补回 {plan.items.length} 条</button>}</>}
 </div>
}

import React,{useState} from 'react'
import {ChevronRight,Plus,CalendarDays,Ellipsis,History,PanelRightOpen,FolderKanban,CheckCheck,Layers,Milestone,Pencil,FileClock,FolderOpen,LayoutGrid,Clock3,Search,List,ChevronsUpDown} from 'lucide-react'
import {AutoEntry} from './Connect'
import Scene from './Scene'
import {useDesk,metrics,Empty,RecordButton,Badge,Pic,fmt,Select,icons,findText,byPriority} from './shared'
import {kindNames,kinds,fields,labels,statuses,today,gap} from './model.mjs'
function Landscape(){
 const {active,go,rows}=useDesk(),date=new Date()
 return <section className="land">
 <Scene/>
 <div className="landTitle"><h1>工作总览</h1><span><CalendarDays size={16}/>{new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Taipei',year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(date).replace('星期','  星期')}</span></div>
 <div className="counts">{['all','todo','blocked','accept'].map(key=>{
 const [title,Icon,color,test]=metrics[key]
 return <button key={key} onClick={()=>go(key==='all'?'project':'queue',{metric:key})}><span className="line"><Icon size={18} className={'ink '+color}/>{title}</span><strong>{active.filter(r=>test(r,rows)).length}</strong></button>})}</div>
 </section>
}
export function ProjectRows({filtered}){
 const {active,edit,open}=useDesk()
 return <div className="projects"><div className="ptitle"><span>项目名称</span><span>项目状态</span><span>下一步</span><span/></div>
 {filtered.map(p=>{
 const upcoming=active.filter(t=>t.project===p.id&&t.kind==='task'&&['进行中','待办'].includes(t.status)).sort(byPriority)[0]
 const next=p.next||upcoming?.title
 return <div className="projrow" key={p.id}>
 <button onClick={()=>open(p)} className="line pname"><Pic p={p}/><span>{p.title}</span></button>
 <button className="statusbtn" onClick={()=>edit(p,'status')}><Badge s={p.status}/></button>
 <button className={'next '+(next?'':'addnext')} onClick={()=>!p.next&&upcoming?open(upcoming):edit(p,'next')}>{!next&&<Plus size={15}/>}<span>{next||'添加下一步'}</span></button>
 <button aria-label={'查看'+p.title} className="icon enter" onClick={()=>open(p)}><ChevronRight size={17}/></button>
 </div>})}</div>
}
export function LogList({short=false}){
 const {active,rows,history,open,map,allHistory,setModal,demo,busy,run}=useDesk()
 const [data,set]=useState(null),[q,search]=useState('')
 React.useEffect(()=>{if(!short)run('正在加载历史',async()=>set(await allHistory()))},[short,rows])
 const logs=short?[...rows].sort((a,b)=>b.rev-a.rev).slice(0,5):[...(data||[])].reverse().filter(r=>findText(r,map,q))
 return <>{!short&&<div className="bar"><input type="search" placeholder="搜索过往记录" value={q} onChange={e=>search(e.target.value)}/></div>}
 <div className="logs">{logs.map((r,i)=>{
 let I=icons[r.kind],prev=(data||rows).find(x=>x.id===r.id&&x.rev<r.rev)
 let action=(r.archived?'归档':r.action||(r.id.startsWith('root')&&r.rev<=5?'建立':'收录'))
 return <button key={r.rev} className="log" onClick={()=>history(map[r.id],r.rev)}><span className={'tile mini '+(['blue','violet','teal','amber','pink','cyan'][map[r.project]?.color??r.color]||'blue')}><I size={16}/></span><span className="grow">{action}{kindNames[r.kind]}<b>{r.title}</b></span><small>{fmt(r.stamp,!short)}</small><ChevronRight size={16}/></button>
 })}{!logs.length&&!busy&&<Empty text="没有匹配的变更"/>}</div></>
}
export function Home(){
 const {projects,go,edit,active,rows}=useDesk()
 const rank={}
 active.forEach(t=>{const id=t.kind==='project'?t.id:t.project;rank[id]=Math.max(rank[id]||0,t.rev<=5&&/^root/.test(t.id)?0:t.rev)})
 const recent=[...projects].sort((a,b)=>rank[b.id]-rank[a.id])
 return <div className="dash">
 <Landscape/>
 <AutoEntry/>
 <div className="homegrid">
 <section className="panel projectbox">
 <div className="heading"><h2>项目进展</h2><button className="more" onClick={()=>go('project')}>全部项目<ChevronRight size={16}/></button></div>
 {projects.length?<ProjectRows filtered={recent.slice(0,5)}/>:<Empty text="尚未建立项目" action={()=>edit('project')} button="新建项目"/>}
 </section>
 <section className="panel attention">
 <div className="heading"><h2>待我处理</h2><button className="icon" aria-label="查看全部待处理事项" onClick={()=>go('queue',{metric:'attention'})}><ChevronRight size={18}/></button></div>
 {['decide','review','read','lack','write'].map(key=>{
 const [t,I,c,test]=metrics[key],n=active.filter(r=>test(r,rows)).length
 return <button key={key} className="focusrow" onClick={()=>go('queue',{metric:key})}><span className={'tile '+c}><I size={19}/></span><span className="grow">{t}</span><strong>{n}</strong><ChevronRight size={16}/></button>})}
 </section></div>
 <section className="panel"><div className="heading"><h2>近期变更</h2><button className="more" onClick={()=>go('log')}>查看全部<ChevronRight size={16}/></button></div><LogList short/></section>
 </div>
}
export function Projects(){
 const {projects,edit,go,map}=useDesk()
 const [q,set]=useState(''),[s,status]=useState('')
 const list=projects.filter(p=>findText(p,map,q)&&(!s||s===p.status))
 return <><div className="pagehead"><h1>项目</h1><button className="primary" onClick={()=>edit('project')}><Plus/>新建项目</button></div><section className="panel">
 <div className="bar"><input type="search" placeholder="搜索项目" value={q} onChange={e=>set(e.target.value)}/><Select label="项目状态" choices={[[ '', '全部状态'],...statuses.project]} value={s} onChange={status}/></div>
 {list.length?<ProjectRows filtered={list}/>:<Empty text="没有匹配的项目"/>}
 </section></>
}
export function Project({p}){
 const {edit,go,active,history,open,setModal,route,archive}=useDesk()
 const selected=route.tab||'main', related=active.filter(r=>r.project===p.id)
 const tasks=related.filter(r=>r.kind==='task')
 const upcoming=tasks.filter(r=>['进行中','待办'].includes(r.status)).sort(byPriority)[0]
 return <><div className="pagehead projtitle"><div className="line"><Pic p={p}/><h1>{p.title}</h1><Badge s={p.status}/></div><div className="line"><button className="light" onClick={()=>history(p)}><History/>历史</button><button className="light" onClick={()=>edit(p)}><Pencil/>编辑项目</button><button className="primary" onClick={()=>setModal({type:'new',project:p.id})}><Plus/>新建</button></div></div>
 <div className="tabs">{['main',...kinds.slice(1)].map(k=><button key={k} className={k===selected?'on':''} onClick={()=>go('detail',{id:p.id,tab:k})}>{{main:'项目概况',version:'历史版本',file:'相关文件',decision:'决策与复查'}[k]||kindNames[k]}{k!=='main'&&<small>{related.filter(t=>t.kind===k).length}</small>}</button>)}</div>
 {selected==='main'&&<>
 <section className="panel projinfo"><div className="heading"><h2>项目概况</h2><button className="more" onClick={()=>edit(p,'next')}>更新下一步<Pencil size={15}/></button></div>
 <div className="pairs">{['goal','stage','next','done','issues','source','note'].map(k=>{
 const auto=k==='done'?tasks.filter(t=>t.status==='已完成'):k==='issues'?related.filter(r=>r.status==='阻塞'||gap(r)||r.kind==='test'&&['未通过','部分通过'].includes(r.pass)&&!related.some(x=>x.retestOf===r.id&&x.pass==='通过')):k==='next'&&!p.next&&upcoming?[upcoming]:[]
 return (p[k]||!['source','note'].includes(k))&&<div key={k}><small>{labels[k]}</small>{p[k]||(!auto.length&&<button className="more" onClick={()=>edit(p,k)}>待填写</button>)}{auto.map(t=><button className="link" key={t.id} onClick={()=>open(t)}>{t.title}{t.kind==='test'&&t.pass?' · '+t.pass:''}</button>)}</div>
 })}</div></section>
 <section className="panel"><div className="heading"><h2>相关记录</h2><button className="link" onClick={()=>edit('task')}><Plus size={17}/>添加任务</button></div>
 {related.length?related.sort((a,b)=>b.rev-a.rev).slice(0,8).map(r=><RecordButton key={r.id} r={r}/>):<Empty text="还没有关联的任务、版本或材料"/>}</section>
 <button className="mutebtn" onClick={()=>archive(p)}>归档项目</button></>}
 </>
}

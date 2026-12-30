import React,{useState,useMemo} from 'react'
import {PanelsTopLeft,Plus,GitCompare,Columns3,List,Archive,FileDown,ExternalLink,ChevronRight,CalendarDays,SquareCheckBig,ArchiveRestore,Search,PanelTopClose,Filter,Check,ClipboardList,Paperclip,TriangleAlert} from 'lucide-react'
import {kindNames,kinds,labels,fields,statuses,priorities,gap,unresolved,formats,options,pages,today} from './model.mjs'
import {useDesk,Select,metrics,Pic,Badge,Empty,byPriority,findText,fmt,icons,download} from './shared'
export default function Records({kind,project}){
 const {active,rows,projects,map,route,go,edit,open,setModal,save,archive,history,toast}=useDesk()
 const [q,setQ]=useState(route.q||''),[f,set]=useState({}),[sort,order]=useState('recent'),[chosen,pick]=useState([]),[batch,batching]=useState(false),[n,limit]=useState(80)
 const [mode,toggle]=useState('list')
 React.useEffect(()=>{if(kind==='task')toggle(localStorage.getItem('desk-view')||'list')},[kind])
 const isTask=kind==='task',isFile=kind==='file',isVer=kind==='version',isArchive=kind==='archive',queue=kind==='queue'
 const metric=route.metric, mixed=!kinds.includes(kind)
 const title=metric==='attention'?'待我处理':metrics[metric]?.[0]||pages[kind]
 const data=useMemo(()=>{
 const check=r=>metric==='attention'?['decide','review','read','lack','write'].some(k=>metrics[k][3](r,rows)):metrics[metric]?.[3](r,rows)
 let arr=(isArchive||kind==='search'?rows:active).filter(r=>(!project||r.project===project)&&
   (isArchive?r.archived:queue?check(r):mixed||r.kind===kind)&&findText(r,map,q)&&Object.entries(f).every(([key,v])=>!v||r[key]===v))
 return arr.sort((a,b)=>sort==='priority'?byPriority(a,b):sort==='alpha'?a.title.localeCompare(b.title,'zh-CN'):sort==='due'||sort==='review'?(a[sort]||'9999').localeCompare(b[sort]||'9999'):sort==='old'?a.rev-b.rev:b.rev-a.rev)
 },[active,rows,f,q,sort,metric,kind,project])
 const selected=data.filter(r=>chosen.includes(r.id)),checked=selected.length>0
 const switchPick=id=>pick(chosen.includes(id)?chosen.filter(i=>i!==id):[...chosen,id])
 const filter=(key,name,opts)=><Select label={name} key={key} value={f[key]} className={f[key]?'filtered':''} onChange={v=>{set({...f,[key]:v,...(key==='project'?{version:''}:{})});pick([])}} choices={[[ '',name],...opts]}/>
 const statusList=mixed?[...new Set(Object.values(statuses).flat())]:statuses[kind]
 const versions=active.filter(r=>r.kind==='version'&&(!(project||f.project)||r.project===(project||f.project)))
 const createKind={decide:'decision',review:'decision',read:'file',lack:'test',write:'version'}[metric]||'task'
 const add=(s='')=>edit(mixed?createKind:kind,'title', {...(project||f.project?{project:project||f.project}:{}),...(s?{status:s}:{})})
 const cleared=()=>{pick([]);batching(false)}
 function changeStatus(list,s){
 if(!s)return
 let changes=list.filter(x=>x.status!==s).map(r=>({...r,status:s}))
 if(!changes.length)return
 if(isVer&&s==='当前采用')return edit(changes[0],'status')
 save(changes,cleared)
 }
 const mark=r=><input type="checkbox" aria-label={'选择'+r.title} checked={chosen.includes(r.id)} onChange={()=>switchPick(r.id)}/>
 const board=mode==='board'&&isTask
 const count=Object.values(f).filter(Boolean).length
 return <div className="records">
 <div className="pagehead"><h1>{title}<small>{data.length}</small></h1><div className="line wrap">
 {isVer&&<button className="light" onClick={()=>setModal({type:'compare',a:(selected[0]||data[1]||data[0])?.id,b:(selected[1]||data[0])?.id,project:project||f.project})}><GitCompare/>版本对比</button>}
 {!isArchive&&<button className="primary" onClick={()=>add()}><Plus/>新建{kindNames[mixed?createKind:kind]}</button>}</div></div>
 <section className="panel tools">
 <div className="bar"><div className="finder"><Search size={17}/><input value={q} type="search" onChange={e=>setQ(e.target.value)} placeholder={mixed?'搜索全部记录':'搜索'+kindNames[kind]}/></div>
 {isTask&&<div className="segment">{[['list','列表',List],['board','看板',Columns3]].map(([id,t,I])=><button key={id} className={mode===id?'on':''} onClick={()=>{toggle(id);localStorage.setItem('desk-view',id)}}><I size={16}/>{t}</button>)}</div>}
 <button className={'light '+(batch?'filtered':'')} onClick={()=>batch?cleared():batching(true)}><SquareCheckBig/>{batch?'退出批量':'批量整理'}</button>
 </div>
 <div className="bar filters">{!project&&filter('project','全部项目',projects.map(p=>[p.id,p.title]))}
 {mixed&&filter('kind','所有类别',kinds.map(k=>[k,kindNames[k]]))}
 {filter('status','全部状态',statusList)}
 {isTask&&filter('priority','优先级',priorities)}
 {isTask&&filter('owner','负责人',[...new Set(active.filter(r=>r.kind==='task'&&r.owner).map(r=>r.owner))])}
 {isFile&&filter('type','文件类型',formats)}
 {isFile&&filter('role','用途',options.role)}
 {isFile&&filter('read','回读状态',options.read)}
 {(isFile||isTask||kind==='test'||kind==='decision')&&filter('version','全部版本',versions.map(r=>[r.id,r.title]))}
 {kind==='test'&&filter('pass','是否通过',options.pass)}
 {isVer&&filter('writeback','回写状态',options.writeback)}
 <Select label="排序" choices={[[ 'recent','最近更新'],['old','最早更新'],['alpha','名称排序'],...(isTask?[[ 'priority','优先级排序'],['due','截止时间排序']]:kind==='decision'?[['review','复查日期排序']]:[])]} value={sort} onChange={order}/>
 {(q||count>0)&&<button className="link" onClick={()=>{set({});setQ('')}}>清空筛选</button>}
 </div>
 {batch&&<div className="batch bar"><label className="line"><input type="checkbox" checked={checked&&selected.length===Math.min(data.length,80)} onChange={e=>pick(e.target.checked?data.slice(0,80).map(r=>r.id):[])}/>全选{data.length>80?'前 80 条':''} · 已选 {selected.length}</label>
 {!mixed&&<Select disabled={!checked} label="批量修改状态" value="" onChange={v=>changeStatus(selected,v)} choices={[[ '', '修改状态'],...statusList.filter(x=>x!=='当前采用')]}/>}
 {isTask&&<Select disabled={!checked} label="批量修改优先级" value="" onChange={v=>v&&save(selected.map(r=>({...r,priority:v})),cleared)} choices={[[ '', '修改优先级'],...priorities]}/>}
 {isFile&&<Select disabled={!checked} label="批量回读" value="" onChange={v=>v&&save(selected.map(r=>({...r,read:v})),cleared)} choices={[[ '', '修改回读状态'],...options.read]}/>}
 {!mixed&&<button className="light" disabled={!checked} onClick={()=>archive(selected,cleared)}>归档</button>}</div>}
 </section>
 {board?<div className="boards">{statuses.task.filter(s=>!f.status||s===f.status).map(s=>{
 const group=data.filter(r=>r.status===s)
 return <div className="lane" key={s} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();let r=map[e.dataTransfer.getData('text/plain')];if(r?.kind==='task')changeStatus([r],s)}}>
 <div className="line spread"><Badge s={s}/><small>{group.length}</small><button aria-label={'新建'+s+'任务'} className="icon" onClick={()=>add(s)}><Plus size={18}/></button></div>
 {group.map(r=><article className="kan" key={r.id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',r.id)}>
 {batch&&mark(r)}<button onClick={()=>open(r)}><b>{r.title}</b><small>{map[r.project]?.title}</small><Extra r={r}/></button>
 <Select label={r.title+'状态'} value={s} choices={statuses.task} onChange={v=>changeStatus([r],v)}/>
 </article>)}</div>})}</div>:<section className="panel listpanel">
 {data.slice(0,n).map(r=>{
 const Icon=icons[r.kind]
 return <div key={r.id} className="listing">
 {batch&&mark(r)}<button className="rowbody" onClick={()=>open(r)}>
 {r.kind==='project'?<Pic p={r}/>:<span className="tile blue"><Icon size={20}/></span>}
 <div className="grow"><b>{r.title}</b><small>{[mixed?kindNames[r.kind]:'',map[r.project]?.title,map[r.version]?.title,r.group].filter(Boolean).join(' · ')}</small><Extra r={r}/></div>
 </button>
 <div className="tail">
 {r.archived?<button className="light" onClick={()=>archive(r)}><ArchiveRestore/>恢复</button>:isTask?<Select className="statusSel" label={r.title+'状态'} value={r.status} choices={statuses.task} onChange={s=>changeStatus([r],s)}/>:<button onClick={()=>open(r)}><Badge s={r.status}/></button>}
 {r.blob?<a aria-label="下载附件" className="icon" href={download(r)} download={r.filename}><FileDown size={18}/></a>:r.url?<a aria-label="打开文件" className="icon" href={r.url} rel="noreferrer" target="_blank"><ExternalLink size={18}/></a>:null}
 <button aria-label={'详情 '+r.title} className="icon" onClick={()=>open(r)}><ChevronRight size={17}/></button></div></div>})}
 {data.length>n&&<button onClick={()=>limit(n+80)} className="more loadmore">加载更多</button>}
 {!data.length&&<Empty text={q||count?'没有符合筛选条件的记录':isArchive?'暂无归档':mixed?'暂无符合条件的事项':'还没有'+kindNames[kind]+'记录'} action={mixed||count||q?undefined:()=>add()} button={'新建'+kindNames[kind]}/>}
 </section>}
 </div>
}
function Extra({r}){
 const {rows,map}=useDesk(),wait=unresolved(r,rows)
 return <span className="meta">{r.priority&&r.priority!=='未设置'&&<span className={r.priority==='高'?'danger':''}>{r.priority}优先级</span>}
 {r.pass&&<Badge s={r.pass}/>}{[r.owner,r.type,r.role,r.read!==r.status&&r.read,r.writeback,r.review&&'复查 '+r.review].filter(Boolean).map((x,i)=><span key={i}>{x}</span>)}
 {r.due&&<span className={r.due<today()&&r.status!=='已完成'?'danger':''}>{r.due} 截止</span>}
 {!!wait.length&&<span className="danger">等待 {wait.map(id=>map[id]?.title).join('、')}</span>}
 {gap(r)&&<span className="danger">证据缺口 · {gap(r)}</span>}
 {(r.next||r.block)&&<span>{r.block||r.next}</span>}</span>
}

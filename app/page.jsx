'use client'
import React,{useState,useEffect,useRef,useMemo} from 'react'
import {Search,Plus,ChevronDown,ChevronRight,ChevronLeft,Clock3,CloudCheck,CloudOff,Cloud,BookOpen,Settings2,LockKeyhole,FolderInput,Database,Check,Menu,PanelLeft,RefreshCw,FileDown,Upload,Ellipsis,X,LayoutGrid,Download,PlayCircle,CircleHelp,Layers3,Archive,History,ArrowLeftRight,PanelLeftClose,TriangleAlert,NotebookPen} from 'lucide-react'
import {kinds,kindNames,pages,fresh,sample,validate,unresolved,fields,today} from './model.mjs'
import {Context,useDesk,icons,Dialog,RecordButton,findText,Pic,Empty,fmt} from './shared'
import {Home,Project,Projects,LogList} from './Overview'
import {Connect,Restore,desktop} from './Connect'
import Records from './Records'
import {Editor,Detail,HistoryView,Compare} from './Editor'
const api='/api/desk', demoKey='projectlog:examples:1',draftKey='projectlog:drafts:'
const local=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function put(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
const merge=(rows,updated)=>Object.values(Object.fromEntries([...rows,...updated].map(r=>[r.id,r]))).sort((a,b)=>a.rev-b.rev)
const readRoute=()=>Object.fromEntries(new URLSearchParams(window.location.hash.slice(1)))
async function request(query='',body){
 let res
 try{res=await fetch(api+query,{cache:'no-store',...(body?{method:'POST',headers:{'x-desk':'1','Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)})}catch{throw Error(desktop?'本机连接中断，请重新启动项目追踪。':'连接中断，请联网后重新同步，核对记录再保存。')}
 let value
 try{value=await res.json()}catch{throw Error(desktop?'未取得记录，请检查本机服务。':'未取得记录，请刷新页面或重新登录')}
 if(!res.ok)throw Object.assign(Error(value.error||'未能保存，请稍后再试'),{latest:value.latest,retry:res.status===409&&!value.latest})
 return value
}
const draftId=r=>r._draft||r.id||'new-'+r.kind+'-'+(r.kind==='project'?'':r.project)
function uploadFile(file,notify){
 return new Promise((resolve,reject)=>{
 let xhr=new XMLHttpRequest()
 xhr.open('POST',api+'?upload='+encodeURIComponent(file.name))
 xhr.setRequestHeader('x-desk','1');xhr.timeout=210000
 xhr.upload.onprogress=e=>{if(e.lengthComputable)notify(e.loaded===e.total?'正在核对附件':'正在上传 '+Math.floor(e.loaded/e.total*100)+'%')}
 xhr.onload=()=>{try{const result=JSON.parse(xhr.responseText);if(!result.blob)throw Error(result.error||'上传失败');resolve(result)}catch(e){reject(Error(xhr.status===413?'附件过大，请改用链接':'上传未完成，请检查文件后重试'))}}
 xhr.onerror=xhr.ontimeout=()=>reject(Error('上传中断，请联网后重试'))
 xhr.send(file)
 })
}
function App(){
 const [rows,setRows]=useState([]),[route,setRoute]=useState({page:'home'}),[demo,setDemo]=useState(false)
 const [busy,setBusy]=useState('正在载入项目'),[err,error]=useState(''),[modal,setModal]=useState(null),[menu,menuSet]=useState(false)
 const [msg,message]=useState(''),[drafts,setDrafts]=useState({}),[search,setSearch]=useState(''),[show,suggest]=useState(false),[smallnav,collapse]=useState(false)
 const lock=useRef(false),timer=useRef(null),finder=useRef(null),last=useRef(0),loaded=useRef(false)
 const page=route.page||'home',pid=page==='detail'?route.id:''
 const map=useMemo(()=>Object.fromEntries(rows.map(r=>[r.id,r])),[rows])
 const active=useMemo(()=>rows.filter(r=>!r.archived&&!map[r.project]?.archived),[rows])
 const projects=useMemo(()=>active.filter(r=>r.kind==='project').sort((a,b)=>{const val=r=>/^root[0-4]$/.test(r.id)?+r.id[4]:5+(r.created||r.rev);return val(a)-val(b)}),[active])
 const results=useMemo(()=>!search.trim()?[]:rows.filter(r=>findText(r,map,search)).reverse().slice(0,6),[search,rows])
 function toast(text){clearTimeout(timer.current);message(text);timer.current=setTimeout(()=>message(''),3800)}
 async function run(label,fn){
  if(lock.current){toast('正在处理上一次操作');return}
  lock.current=true;setBusy(label)
  try{return await fn()}catch(e){toast(e.message||'操作失败，请重试');return null}
  finally{setBusy('');lock.current=false}
 }
 function close(){setModal(null)}
 function resetView(){close();menuSet(false);suggest(false);setSearch('');window.scrollTo(0,0)}
 function go(page,params={}){
  const next={page,...params}
  window.history.pushState({},'', '#'+new URLSearchParams(next))
  setRoute(next);resetView()
 }
 function open(r){
  if(!r)return
  menuSet(false);suggest(false);setSearch('')
  if(r.kind==='project'&&!r.archived)go('detail',{id:r.id})
  else setModal({type:'detail',id:r.id})
 }
 async function allHistory(id){
  if(demo)return local(demoKey,sample()).filter(x=>!id||id===x.id)
  let after=0,all=[]
  do{const res=await request('?after='+after+(id?'&history='+encodeURIComponent(id):''))
    all.push(...res.rows);if(!res.more)return all
    after=all.at(-1).rev;setBusy('正在读取历史 · 已读取 '+all.length+' 条')
  }while(true)
 }
 async function sync(initial=false,example=demo,quiet=false){
 if(lock.current)return
 await run(quiet?'':'正在同步记录',async()=>{
 try{
  if(example){const data=local(demoKey,sample());setRows(merge([],data))}
  else if(initial||!last.current){
   const data=(await request()).rows;setRows(data);last.current=data.at(-1)?.rev||0
  }else{
   let after=last.current,delta=[]
   do{let v=await request('?after='+after);delta.push(...v.rows);if(!v.more)break;after=delta.at(-1).rev}while(true)
   if(delta.length){setRows(old=>merge(old,delta));last.current=delta.at(-1).rev}
  }
  loaded.current=true;error('');if(!initial&&!quiet)toast('记录已同步')
 }catch(e){error(e.message)}
 })
 }
 function changeDemo(){
  if(lock.current)return
  setRows([]);last.current=0;loaded.current=false
  go('home');setDemo(!demo);setDrafts(local(draftKey+!demo,{}));sync(true,!demo)
 }
 useEffect(()=>{
 const read=()=>{setRoute(readRoute());resetView()}
 setRoute(readRoute());setDrafts(local(draftKey+false,{}));collapse(local('projectlog:rail',false));sync(true,false)
 const key=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!document.querySelector('.overlay')){finder.current?.focus();suggest(true)}}
 if(e.key==='Escape'){suggest(false);menuSet(false)}}
 window.addEventListener('popstate',read);window.addEventListener('keydown',key)
 return ()=>{window.removeEventListener('popstate',read);window.removeEventListener('keydown',key)}
 },[])
 useEffect(()=>{
 const back=()=>{if(!document.hidden&&loaded.current&&!modal)sync(false,demo,true)}
 const storage=e=>{if(e.key===draftKey+demo)setDrafts(local(e.key,{}))}
 window.addEventListener('storage',storage)
 const id=setInterval(back,60000)
 document.addEventListener('visibilitychange',back);window.addEventListener('online',back)
 return ()=>{window.removeEventListener('storage',storage);clearInterval(id);document.removeEventListener('visibilitychange',back);window.removeEventListener('online',back)}
 },[demo,modal])
 useEffect(()=>{document.body.style.overflow=modal||menu?'hidden':'';return()=>{document.body.style.overflow=''}},[modal,menu])
 const remember=d=>{setDrafts(d);if(!put(draftKey+demo,d))toast('本机空间不足，草稿未保存')}
 function putDraft(r){
 const d=local(draftKey+demo,drafts)
 const key=modal.key
 d[key]={...r,_draft:key}
 remember(d)
 }
 function dropDraft(r){const d=local(draftKey+demo,drafts);delete d[modal?.key||draftId(r)];remember(d)}
 function edit(x,focus='title',preset={}){
  menuSet(false)
  const newItem=typeof x==='string',k=newItem?x:x.kind
  const project=k==='project'?'':pid||(projects.length===1?projects[0].id:'')
  const start=newItem?{...fresh(k,project),...preset}:x
  const saved=Object.values(drafts).reverse().find(t=>t.id===start.id&&t.kind===k&&(!newItem||t.project===start.project)),resume=saved&&saved.rev===start.rev&&!Object.keys(preset).length
  if(saved&&!resume&&saved.rev!==start.rev){toast('记录有更新，旧草稿保留在「本机草稿」')}
  setModal({type:'edit',key:resume?saved._draft:crypto.randomUUID(),row:resume?saved:start,focus,resume})
 }
 function history(r,rev){setModal({type:'history',id:r.id,rev})}
 async function save(list,after,restore=false){
 if(!list.length||list.length>80)return toast('每次请选择 1 至 80 条记录')
 let items=list.map(({_draft,...r},i)=>({...r,created:r.created||r.rev||last.current+i+1,action:restore?'恢复历史':!map[r.id]?'新增':r.archived?'归档':map[r.id]?.archived?'恢复':'更新'}))
 for(const r of [...items]){
 if(r.status==='当前采用'&&!r.archived){
 let old=active.find(x=>x.kind==='version'&&x.id!==r.id&&x.project===r.project&&(x.group||'').trim()===(r.group||'').trim()&&x.status==='当前采用')
 if(old){if(!confirm('将「'+old.title+'」转为备份，采用「'+r.title+'」？'))return
 items.push({...old,status:'备份',action:'转为备份'})}
 }}
 let next=merge(rows,items),problem=validate(next)
 if(problem)return toast(problem)
 if(items.some(x=>x.status==='已完成'&&map[x.id]?.status!=='已完成'&&unresolved(x,next).length)&&!confirm('仍有依赖未完成，确认已完成这项工作？'))return
 if(items.some(x=>map[x.id]&&map[x.id].rev!==x.rev))return toast('当前记录已更新，请重新打开。草稿保留在本机。')
 await run('正在保存',async()=>{
  let changes
  try{
  if(demo){
    const data=local(demoKey,sample())
    changes=items.map((x,i)=>({...x,rev:data.length+i+1,stamp:Date.now()}))
    if(!put(demoKey,[...data,...changes]))throw Error('本机空间不足，示例未保存')
  }else{
    const submit=()=>request('',{items,rev:last.current})
    let result
    try{result=await submit()}catch(e){if(!e.retry)throw e;result=await submit()}
    changes=result.rows;last.current=changes.at(-1).rev
  }
  setRows(merge(rows,changes));error('');toast(demo?'已保存到示例空间':'已保存');after?.(changes)
  }catch(e){
    if(e.latest?.length){setRows(old=>merge(old,e.latest));last.current=e.latest.at(-1).rev;error('')}
    else error(e.message)
    toast(e.message)
  }
 })
 }
 function archive(x,after){
 const list=Array.isArray(x)?x:[x],restore=list[0].archived
 if(!restore&&!confirm('归档'+(list.length===1?'「'+list[0].title+'」':list.length+' 条记录')+'？'+(list.some(r=>r.kind==='project')?'项目的关联内容将一起隐藏。':'')+'可从已归档恢复。'))return
 save(list.map(r=>({...r,archived:!restore})),()=>{close();if(list.some(r=>r.id===pid))go('project');after?.()})
 }
 const upload=file=>run('正在上传附件',()=>uploadFile(file,setBusy))
 const value={rows,active,projects,map,demo,changeDemo,modal,setModal,go,route,edit,save,close,history,open,archive,allHistory,run,toast,busy,upload,putDraft,dropDraft,sync,drafts,remember}
 const newMenu=()=>!projects.length?edit('project'):setModal({type:'new',project:pid})
 const nav=(key,title)=>{const I=icons[key];return <button key={key} title={title||pages[key]} className={'nav '+(page===key||key==='project'&&page==='detail'?'selected':'')} onClick={()=>go(key)}><I size={20}/><span>{title||pages[key]}</span></button>}
 const space=()=>{setModal({type:'space'});menuSet(false)}
 const ready=rows.length>0||loaded.current
 const selected=map[pid]
 const kind=pid?route.tab:page
 const count=Object.keys(drafts).length
 return <Context.Provider value={value}>
 <div className={'app '+(smallnav?'rail ':'')+(menu?'menuOpen ':'')}>
 {menu&&<button className="shade" aria-label="收起导航" onClick={()=>menuSet(false)}/>}
 <aside>
 <button className="brand" onClick={()=>go('home')}><img src="/favicon.svg" alt="" width="36" height="36"/><strong>项目追踪</strong></button>
 <nav>{['home',...kinds].map(k=>nav(k))}
 <div className="navline"/>
 <div className="navlabel"><span>我的项目</span><button className="icon" aria-label="新建项目" onClick={()=>edit('project')}><Plus size={17}/></button></div>
 {projects.map(p=><button key={p.id} className={'nav shortcut '+(pid===p.id?'curr':'')} onClick={()=>open(p)} title={p.title}><Pic p={p} small/><span>{p.title}</span></button>)}
 </nav>
 <div className="bottomnav">
 {count>0&&<button className="nav" title="本机草稿" onClick={()=>{setModal({type:'drafts'});menuSet(false)}}><NotebookPen size={19}/><span>本机草稿 · {count}</span></button>}
 {nav('archive')}<button className="nav" title="数据与备份" onClick={space}><Database size={19}/><span>数据与备份</span></button>
 <button className="account" onClick={space}><span className="avatar">我</span><span><b>我的工作区</b><small><LockKeyhole size={12}/>私人空间</small></span><Ellipsis size={18}/></button></div>
 </aside>
 <div className="workspace">
 <header className="top">
 <button aria-label="切换侧栏" className="icon desktop" onClick={()=>{collapse(!smallnav);put('projectlog:rail',!smallnav)}}><PanelLeft size={20}/></button>
 <button className="icon mobile" aria-label="菜单" onClick={()=>menuSet(true)}><Menu size={22}/></button>
 <span className="sep"/>
 <form className="search" onSubmit={e=>{e.preventDefault();go('search',{q:search})}}><Search size={18}/><input type="search" aria-label="全站搜索" ref={finder} placeholder="搜索项目、任务、文件…" value={search} onChange={e=>{setSearch(e.target.value);suggest(true)}} onFocus={()=>suggest(true)} onBlur={()=>setTimeout(()=>suggest(false),180)}/><kbd>Ctrl K</kbd>
 {show&&search.trim()&&<div className="results">{results.map(r=><div key={r.id} onMouseDown={e=>e.preventDefault()}><RecordButton r={r}/></div>)}<button className="link" type="submit">查看全部搜索结果</button></div>}</form>
 <div className="grow"/>
 <button title="同步记录" className={'cloud '+(err?'danger':'')} onClick={()=>sync()}>{err?<CloudOff size={18}/>:<CloudCheck size={18}/>}<span>{err?'同步异常':busy?'正在处理':demo?'本机示例':'已同步'}</span></button>
 <button className="example" onClick={changeDemo}><BookOpen size={17}/>{demo?'退出示例':'查看示例'}</button>
 <div className="split"><button onClick={()=>edit(projects.length?'task':'project')} disabled={!ready}><Plus size={19}/>新建<span>{projects.length?'任务':'项目'}</span></button><button aria-label="新建其他记录" onClick={newMenu} disabled={!ready}><ChevronDown size={16}/></button></div>
 </header>
 <main>
 {demo&&<div className="exampleBar">示例空间 · 内容仅供演练，保存在本机<button className="link" onClick={changeDemo}>返回正式空间</button></div>}
 {err&&<div className="notice line spread">{err}<button className="link" onClick={()=>sync()}>重新同步</button></div>}
 {!ready?busy?<div className="loading"><progress/>正在载入项目</div>:<Empty text="未读取到工作空间" action={()=>sync(true)} button="重试"/>:
 page==='home'?<Home/>:page==='project'?<Projects/>:page==='log'?<><div className="pagehead"><h1>变更记录</h1></div><section className="panel"><LogList/></section></>:pid&&!selected?<Empty text="未找到项目" action={()=>go('project')} button="查看项目"/>:<>
 {pid&&<Project p={selected}/>}
 {(!pid||kinds.includes(kind))&&<Records key={JSON.stringify(route)+demo} kind={kind} project={pid}/>}
 </>}
 </main>
 <div className="dock">{nav('home')}{nav('project')}<button onClick={newMenu} aria-label="新建记录" className="quicknew"><Plus/></button>{nav('task')}<button className="nav" onClick={()=>menuSet(true)}><LayoutGrid size={21}/><span>更多</span></button></div>
 </div>
 </div>
 {modal&&<Modals key={modal.key||modal.type+modal.id} m={modal}/>}
 {busy&&<div className="progress"><progress/>{busy}</div>}
 {msg&&<div role="status" className="toast">{msg}</div>}
 </Context.Provider>
}
export default App
function Modals({m}){
 const {map,rows,close,open,edit,go,archive,demo,run,allHistory,sync,toast,setModal,drafts,dropDraft,remember}=useDesk()
 if(m.type==='edit')return <Editor modal={m}/>
 if(m.type==='detail'&&map[m.id])return <Detail r={map[m.id]}/>
 if(m.type==='history')return <HistoryView modal={m}/>
 if(m.type==='compare')return <Compare modal={m}/>
 if(m.type==='connect')return <Connect request={request}/>
 if(m.type==='new')return <Dialog title="新建记录" close={close} small><div className="newgrid">{kinds.map(k=>{const I=icons[k];return <button key={k} onClick={()=>edit(k)}><I size={23}/>{kindNames[k]}</button>})}</div></Dialog>
 if(m.type==='drafts')return <Dialog title="本机草稿" close={close}>{Object.entries(drafts).map(([k,r])=><div className="record" key={k}><button className="grow" onClick={()=>setModal({type:'edit',row:r,key:k,resume:true})}>{kindNames[r.kind]} · {r.title||'未命名'}</button><button className="link" onClick={()=>{if(confirm('放弃这份草稿？'))dropDraft(r)}}>放弃</button></div>)}{!Object.keys(drafts).length&&<Empty text="没有未保存的草稿"/>}</Dialog>
 async function backup(){
 run('正在导出历史与记录',async()=>{
 const history=await allHistory(),a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,exported:new Date().toISOString(),history},null,2)],{type:'application/json'}))
 a.href=url;a.download='项目追踪'+(demo?'示例':'')+'记录-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('已生成记录备份')
 })
 }
 return <Dialog title="数据与备份" close={close} small><div className="settings">
 <h3>{demo?'示例空间':'个人空间'}</h3>
 <p>{demo?'示例只在本机保留，退出示例后即可回到正式记录。':desktop?'正式记录和附件保存在当前电脑的个人目录内。草稿保存在当前浏览器。':'正式记录和上传的附件保存在私人站点。重新打开或切回页面时同步变化。未提交的草稿只保留在当前浏览器。'}</p>
 <div className="line wrap"><button className="light" onClick={()=>sync()}><RefreshCw/>立即同步</button><button className="light" onClick={()=>go('log')}><History/>变更记录</button></div>
 <h3>导出记录</h3><p>包含项目、关联关系和每次保存的历史，格式为 JSON。附件只记录文件名和编号，原件请在文件详情中下载。</p>
 <button className="primary" onClick={backup}><Download/>导出全部记录</button>
 {demo&&<button className="light" onClick={()=>{if(confirm('清空练习修改并恢复初始示例？')){localStorage.removeItem(demoKey);remember({});sync(true);close();go('home')}}}>重置示例</button>}
 {!demo&&<Restore/>}
 <h3>计数方式</h3><p>待办任务包含待办和进行中。阻塞项包含明确标记阻塞或仍有依赖未完成的记录。待验收按各类记录的状态汇总。一条记录可出现在多个清单。</p>
 <small>项目追踪 2.0　北京时间</small></div></Dialog>
}

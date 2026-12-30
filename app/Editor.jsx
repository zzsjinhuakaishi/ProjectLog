import React,{useEffect,useRef,useState,useMemo} from 'react'
import {ChevronRight,Plus,UploadCloud,CloudUpload,Archive,Download,Paperclip,Check,CheckCheck,Pencil,History,Copy,GitCompare,TriangleAlert,RotateCcw,File,ExternalLink,BookCheck,X} from 'lucide-react'
import {useDesk,Dialog,Badge,Pic,Select,Description,RecordButton,colors,fmt,findText,label,size,download,Empty} from './shared'
import {kinds,kindNames,fields,labels,options,statuses,guess,gap,diff,unresolved} from './model.mjs'
import {matches} from './matches.mjs'
function nextTestTitle(r,rows){
 const root=r.title.replace(/ · 重测( [0-9]+)?$/,'')
 const used=new Set(rows.filter(t=>t.kind==='test'&&t.project===r.project).map(t=>t.title))
 let i=1
 while(used.has(root+' · 重测 '+i))i++
 return root+' · 重测 '+i
}
const compact=['owner','stage','title','group','url','source']
const place={reviewNote:'新证据改变了什么？原取舍是否保留？',next:'接下来具体做什么？',evidence:'粘贴结果或证据链接，也可以在下方关联文件',source:'对话名称、出处或链接',group:'同一系列只保留一个当前采用版本',constraints:'写下本次审计必须遵守的要求',due:'未指定时留空',body:'粘贴原文，便于逐行对比',review:'未约定时留空'}
const show=(r,k)=>Array.isArray(r[k])?r[k].length>0:!!r[k]
function Multi({list,r,k,change}){
 const {map}=useDesk()
 const [q,set]=useState(''), selected=r[k]||[]
 const add=v=>{if(v)change(k,[...selected,v]);set('')}
 const cand=list.filter(x=>x.id!==r.id&&!selected.includes(x.id)&&findText(x,map,q)).sort((a,b)=>Number(b.project===r.project)-Number(a.project===r.project))
 const text=x=>[kindNames[x.kind],x.project!==r.project?map[x.project]?.title:'',x.title,x.status].filter(Boolean).join(' · ')
 return <div className="multi"><div className="line wrap">{selected.map(id=><button type="button" key={id} onClick={()=>change(k,selected.filter(i=>i!==id))}>{map[id]?.title}<X size={15}/></button>)}</div>
 {list.length>14&&<input placeholder="搜索可关联记录" value={q} onChange={e=>set(e.target.value)}/>}
 <Select label={labels[k]} choices={[[ '',cand.length?'选择记录，可多选':'没有其他可关联记录'],...cand.slice(0,120).map(x=>[x.id,text(x)])]} value="" onChange={add}/></div>
}
export function Editor({modal}){
 const {rows,projects,map,active,edit,open,save,run,upload,close,busy,toast,demo,putDraft,dropDraft}=useDesk()
 const [r,set]=useState(modal.row),[file,attach]=useState(null),[approve,confirmDup]=useState(false),[choice,choose]=useState(false),[parent,nextTo]=useState(r.project),[parentRev,track]=useState(map[r.project]?.rev)
 const kind=r.kind,old=map[r.id],project=kind==='project',match=useMemo(()=>matches(r,rows.filter(x=>x.id!==r.retestOf)),[r,rows])
 const dup=match.length&&(!old||old.title!==r.title||old.filename!==r.filename||old.url!==r.url||old.project!==r.project)
 const control=useRef()
 const conflicted=old&&old.rev!==r.rev
 useEffect(()=>{if(conflicted)control.current?.querySelector('.notice')?.scrollIntoView({block:'start'})},[conflicted])
 useEffect(()=>{const el=control.current?.querySelector('[name="'+(modal.focus||'title')+'"]');if(el){el.focus();if(modal.focus!=='title')el.scrollIntoView({block:'center'})}},[])
 const change=(k,v)=>{
 const update={...r,[k]:v,...(k==='project'?{version:''}:{})}
 if(k==='project'){choose(false);nextTo(v);track(map[v]?.rev)}
 if(['title','project','filename','url','source'].includes(k))confirmDup(false)
 set(update);putDraft(update)
 }
 const done=()=>{dropDraft(r);close()}
 const cancel=()=>{if(!busy)close()}
 const selectFile=e=>{
 const f=e.target.files?.[0]; if(!f)return
 if(!f.size||f.size>90*1024*1024){toast('请选择非空、90 MB 以内的文件，较大文件请填写链接');return}
 attach(f)
 let update={...r,title:!r.title||r.title===r.filename?f.name:r.title,filename:f.name,size:f.size,type:guess(f.name),blob:'',read:'待回读'}
 set(update);putDraft(update);confirmDup(false)
 }
 async function submit(e){
 e.preventDefault()
 if(conflicted)return toast('请先核对最新记录与本机草稿');
 if(dup&&!approve){control.current.querySelector('.dup')?.scrollIntoView({block:'center'});return toast('发现相似记录，请先核对')}
 if(!r.title.trim()||(!project&&!r.project))return toast('请填写名称并选择所属项目')
 if(!r.blob&&r.filename&&!file)return toast('请重新选择附件，或移除文件名')
 let record={...r,id:r.id||crypto.randomUUID(),title:r.title.trim()}
 if(file){
 let uploaded=await upload(file)
 if(!uploaded)return
 record={...record,...uploaded}
 set(record);attach(null);putDraft(record)
 }
 const batch=[record]
 if(choice&&r.next?.trim()&&map[r.project]&&map[r.project].next!==r.next){
  if(map[r.project].rev!==parentRev){choose(false);track(map[r.project].rev);return toast('项目刚有更新，请核对新的下一步后重新选择同步')}
  batch.push({...map[r.project],next:r.next})
 }
 save(batch,done)
 }
 function input(k){
 const text=label(k,kind),val=r[k]||''
 let values=k==='status'?statuses[kind]:k==='project'?[[ '', '请选择项目'],...projects.map(p=>[p.id,p.title])]:k==='version'?[[ '', '未关联'],...active.filter(v=>v.kind==='version'&&v.project===r.project).map(v=>[v.id,v.title])]:options[k]
 const a={name:k,id:'field'+k,value:val,placeholder:place[k]||'待填写','aria-label':text,required:k==='title'||k==='project'}
 const focus=e=>change(k,e.target.value)
 const single=values||['due','owner','stage','review','group'].includes(k)
 if(k==='filename')return null
 return <div key={k} className={'field '+(single&&k!=='project'?'':'full')}>
 <label htmlFor={a.id}>{text}{a.required?' *':''}{k==='next'&&!project&&<small>填写后可勾选同步到项目</small>}{['due','review'].includes(k)&&<small>仅在明确时填写</small>}</label>
 {values?<Select {...a} label={text} choices={options[k]&&k!=='priority'?[[ '', '待填写'],...values]:values} onChange={v=>change(k,v)}/>:k==='deps'||k==='links'?<Multi list={active.filter(x=>k==='deps'?x.kind==='task':x.kind!=='project')} k={k} r={r} change={change}/>:['due','review'].includes(k)?<input {...a} type="date" onChange={focus}/>:compact.includes(k)?<input {...a} type={k==='url'?'url':'text'} placeholder={k==='title'?'输入'+text:place[k]||'待填写'} onChange={focus}/>:<>
 {k==='constraints'&&<button className="link preset" type="button" onClick={()=>change(k,[val,'只调取、不重研、不补答'].filter(Boolean).join('\n'))}>添加“只调取、不重研、不补答”</button>}
 <textarea {...a} rows={['body','raw','basis'].includes(k)?6:2} onChange={focus}/></>}
 </div>
 }
 return <Dialog title={(old?'编辑':'新建')+kindNames[kind]} close={cancel} actions={<>
 <button className="mutebtn" onClick={done} disabled={!!busy}>放弃修改</button><span className="grow"/>
 <button className="light" onClick={cancel} disabled={!!busy}>关闭</button><button className="primary" form="recordform" type="submit" disabled={!!busy||!!conflicted}>{busy?'处理中…':'保存'}</button></>}>
 <form className="fields" id="recordform" ref={control} onSubmit={submit}>
 {r.retestOf&&!old&&<div className="notice full">本次重测会另存，原测试和原始结果保留。</div>}
 {modal.resume&&<div className="notice full">已恢复本机草稿。{r.filename&&!r.blob?'请重新选择附件。':''}</div>}
 {conflicted&&<div className="notice full"><b>另一处更新了这条记录</b><p>红色为最新保存的内容，绿色为当前草稿。核对后可继续编辑，保存时会保留两次历史。</p><Changes a={old} b={r}/><button className="light" type="button" onClick={()=>change('rev',old.rev)}>已核对，继续编辑草稿</button></div>}
 {kind==='file'&&<div className="full">
 {!demo&&<label className="upload"><CloudUpload size={22}/>{r.filename?'更换附件':'选择文件上传'}<small>90 MB 以内，也可只填链接</small><input type="file" hidden onChange={selectFile}/></label>}
 {demo&&<div className="notice">示例空间只保存本机文本，上传附件请回到正式空间。</div>}
 {r.filename&&<div className="line attachment"><Paperclip size={17}/>{r.filename} · {size(r.size)}{!r.blob&&!file?' · 请重新选择':''}<button type="button" className="icon" onClick={()=>{const v={...r,blob:'',size:0,filename:''};set(v);attach(null);putDraft(v)}} aria-label="移除附件"><X size={17}/></button></div>}</div>}
 {input('title')}{!project&&input('project')}
 {!project&&!projects.length&&<button type="button" className="link full" onClick={()=>edit('project')}>先建立项目</button>}
 {!!dup&&<div className="dup full"><b>已有相似记录，建议更新原记录</b>{match.map(x=><button key={x.id} type="button" onClick={()=>open(x)}>{map[x.project]&&map[x.project].id!==r.project?map[x.project].title+' · ':''}{kindNames[x.kind]} · {x.title}（{x.archived?'已归档':x.status}）<ChevronRight size={15}/></button>)}<label className="line"><input type="checkbox" checked={approve} onChange={e=>confirmDup(e.target.checked)}/>已核对，仍然单独保存</label></div>}
 {project&&<div className="field full"><label>项目图标</label><div className="line">{colors.map((c,i)=><button key={c} className={(r.color??5)===i?'picked':''} type="button" aria-label={['规则','开发','雷达','实验','学习','文件夹'][i]} onClick={()=>change('color',i)}><Pic p={{color:i}}/></button>)}</div></div>}
 {fields[kind].map(k=><React.Fragment key={k}>{input(k)}{k==='next'&&kind!=='project'&&r.next?.trim()&&map[r.project]&&map[r.project].next!==r.next&&<div className="field full syncNext"><label className="line"><input type="checkbox" checked={choice} onChange={e=>choose(e.target.checked)}/>同步为项目的下一步</label><small>项目原内容 · {map[r.project].next||'待填写'}</small></div>}</React.Fragment>)}
 </form>
 </Dialog>
}
export function Detail({r}){
 const {map,rows,open,edit,save,history,archive,setModal,close}=useDesk()
 const incoming=rows.filter(x=>x.id!==r.id&&!x.archived&&(x.version===r.id||x.links?.includes(r.id)||x.deps?.includes(r.id))&&!r.links?.includes(x.id))
 const wait=unresolved(r,rows)
 return <Dialog title={kindNames[r.kind]+'详情'} close={close} actions={<>
 <button className="mutebtn" onClick={()=>archive(r)}><Archive size={16}/>{r.archived?'恢复':'归档'}</button><span className="grow"/><button className="light" onClick={()=>history(r)}><History/>历史</button>
 {!r.archived&&<button className="primary" onClick={()=>edit(r)}><Pencil/>编辑</button>}</>}>
 <div className="dtitle"><Badge s={r.status}/><h2>{r.title}</h2><button className="link" onClick={()=>open(map[r.project])}>{map[r.project]?.title}</button></div>
 {gap(r)&&<div className="notice">证据缺口 · {gap(r)}</div>}
 {!!wait.length&&<div className="notice">尚有依赖未完成 · {wait.map(i=>map[i]?.title).join('、')}</div>}
 {!r.archived&&<div className="quick line wrap">
 {r.kind==='file'&&r.read!=='已回读'&&<button className="light" onClick={()=>save([{...r,read:'已回读'}])}><BookCheck/>标为已回读</button>}
 {r.kind==='version'&&<><button className="light" onClick={()=>edit('test','title',{project:r.project,version:r.id,links:rows.filter(t=>t.kind==='file'&&t.version===r.id&&t.role==='原始材料'&&!t.archived).map(t=>t.id)})}>基于此版建测试</button><button className="light" onClick={()=>setModal({type:'compare',a:r.id,project:r.project})}><GitCompare/>对比</button><button className="light" onClick={()=>edit('version','title',{project:r.project,body:r.body,group:r.group,links:[r.id]})}><Copy/>基于此版修订</button></>}
 {r.kind!=='file'&&<button className="light" onClick={()=>edit('file','title',{project:r.project,links:r.kind==='version'?[]:[r.id],version:r.kind==='version'?r.id:r.version})}><Paperclip/>关联新文件</button>}
 {r.kind==='test'&&<button className="light" onClick={()=>edit('decision','title',{project:r.project,version:r.version,links:[r.id]})}>据此建决策</button>}
 {r.kind==='test'&&<button className="light" onClick={()=>edit('test','title',{project:r.project,title:nextTestTitle(r,rows),retestOf:r.id,target:r.target,constraints:r.constraints,material:r.material,version:r.version,links:[r.id,...(r.links||[]).filter(id=>map[id]?.kind==='file')]})}>新建重测</button>}
 </div>}
 <div className="details">{fields[r.kind].filter(k=>k!=='status'&&(show(r,k)||['criteria','evidence','choice','basis','reviewNote','raw','blind','writeback','constraints','read'].includes(k))).map(k=><div key={k}><small>{label(k,r.kind)}</small><div><Description k={k} row={r}/></div></div>)}</div>
 {!!incoming.length&&<><h3>引用此记录</h3>{incoming.map(x=><RecordButton r={x} key={x.id}/>)}</>}
 <small className="stamp">最近保存 · {fmt(r.stamp,true)}</small>
 </Dialog>
}
function Changes({a,b,all}){
 const {map}=useDesk()
 const keys=['title','project',...fields[b.kind],'archived','color'].filter(k=>[a,b].some(x=>x&&show(x,k))&&(all||JSON.stringify(a?.[k])!==JSON.stringify(b[k])||k==='filename'&&a?.blob!==b.blob))
 const string=(r,k)=>{if(!r)return '';const v=r[k];return k==='archived'?(v?'已归档':'未归档'):k==='color'?['规则','开发','雷达','实验','学习','文件夹'][v]||'':Array.isArray(v)?v.map(x=>map[x]?.title).join('、'):['project','version'].includes(k)?map[v]?.title||'':v||''}
 return <div className="changes">{!keys.length&&<div className="sub">没有内容差异</div>}{keys.map(k=><div className="change" key={k}><small>{k==='archived'?'归档状态':label(k,b.kind)}</small>
 {k==='filename'?<>{a?.blob&&<del><Description k={k} row={a}/></del>}<ins><Description k={k} row={b}/></ins></>:diff(string(a,k),string(b,k)).map(([op,s],i)=>s?op===0?<div key={i}>{s}</div>:op===1?<ins key={i}>＋ {s}</ins>:<del key={i}>− {s}</del>:null)}</div>)}</div>
}
export function Compare({modal}){
 const {active,close,edit,map,projects}=useDesk()
 const [p,project]=useState(modal.project||map[modal.a]?.project||''),[a,left]=useState(modal.a||'')
 const list=active.filter(x=>x.kind==='version'&&(!p||x.project===p))
 const [b,right]=useState(modal.b&&modal.b!==a&&list.some(x=>x.id===modal.b)?modal.b:list.find(r=>r.id!==a)?.id||'')
 const [all,toggle]=useState(false),opts=[[ '', '请选择版本'],...list.map(r=>[r.id,(p?'':map[r.project]?.title+' · ')+r.title+'（'+r.status+'）'])]
 return <Dialog title="版本对比" close={close} wide>
 <div className="line wrap"><Select label="选择项目" value={p} choices={[[ '', '全部项目'],...projects.map(x=>[x.id,x.title])]} onChange={v=>{project(v);left('');right('')}}/><label className="line"><input type="checkbox" checked={all} onChange={e=>toggle(e.target.checked)}/>包含未改动字段</label></div>
 <div className="twocol"><label>原来<Select label="原来" choices={opts} value={a} onChange={left}/></label><label>改成<Select label="改成" choices={opts} value={b} onChange={right}/></label></div>
 {list.length<2?<Empty text="至少需要两个版本" action={()=>edit('version','title',{project:p})} button="添加版本"/>:a&&b&&a!==b?<><div className="legend">红色为删去的内容，绿色为新增的内容</div><Changes a={map[a]} b={map[b]} all={all}/></>:<Empty text="请选择两个不同版本"/>}
 </Dialog>
}
export function HistoryView({modal}){
 const {open,map,allHistory,close,run,save}=useDesk(),r=map[modal.id]
 const [items,set]=useState([]),[selected,pick]=useState(modal.rev||r.rev)
 useEffect(()=>{run('正在调取历史',async()=>set(await allHistory(r.id)))},[r.rev])
 const i=items.findIndex(t=>t.rev===selected),old=items[i]
 return <Dialog title="历史变更" close={close} actions={<>{old&&old.rev!==r.rev&&<button className="light" onClick={()=>{if(confirm('将这份历史内容恢复为新记录？现有历史会保留。'))save([{...old,rev:r.rev,action:'恢复历史'}],close,true)}}><RotateCcw/>恢复此版</button>}<button className="primary" onClick={()=>open(r)}>查看当前记录</button></>}>
 <h2>{r.title}</h2><div className="history">{items.slice().reverse().map(x=><button key={x.rev} className={selected===x.rev?'sel':''} onClick={()=>pick(x.rev)}>{x.action||'建立'} · {fmt(x.stamp,true)}{x.rev===r.rev?' · 当前':''}</button>)}</div>
 {old&&<><h3>{i>0?'与上次保存对比':'首次记录'}</h3><Changes a={items[i-1]} b={old}/></>}
 </Dialog>
}

import React,{createContext,useContext,useEffect,useMemo,useState} from 'react'
import {FileText,CodeXml,Radar,Network,GraduationCap,Folder,FolderOpen,LayoutDashboard,ListChecks,GitBranch,FlaskConical,Files,Scale,History,Archive,Search,ChevronRight,Plus,FolderKanban,BookOpen,SquareCheckBig,ClipboardCheck,CircleAlert,FileWarning,CalendarClock,Milestone,BookOpenCheck,MessageCircleQuestion,X,ArrowUpDown,Download,Paperclip,Check} from 'lucide-react'
import {kindNames,labels,fields,gap,isDue,priorities,unresolved} from './model.mjs'
export const Context=createContext(null)
export const useDesk=()=>useContext(Context)
export const icons={home:LayoutDashboard,project:FolderKanban,task:SquareCheckBig,version:GitBranch,test:FlaskConical,file:Files,decision:Scale,log:History,archive:Archive,search:Search}
export const colors=['blue','violet','teal','amber','pink','cyan']
const pics=[FileText,CodeXml,Radar,Network,GraduationCap,Folder]
export const name=r=>r?.title||'待填写'
export const fmt=(stamp,full=false)=>stamp?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Taipei',...(full?{year:'numeric'}:{}),month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp).replaceAll('/','-'):'示例'
export const size=n=>n>1048576?(n/1048576).toFixed(1)+' MB':n>1024?Math.ceil(n/1024)+' KB':n+' 字节'
export const download=r=>'/api/desk?blob='+encodeURIComponent(r.blob)
export function Pic({p,small}){
 const i=p?.color??5,I=pics[i]||Folder
 return <span className={'tile '+(colors[i]||'blue')+(small?' mini':'')}><I size={small?17:21}/></span>
}
export const metrics={
 all:['项目总数',FolderOpen,'blue',(r)=>r.kind==='project'],
 todo:['待办任务',ListChecks,'teal',r=>r.kind==='task'&&['待办','进行中'].includes(r.status)],
 blocked:['阻塞项',CircleAlert,'orange',(r,rows)=>r.status==='阻塞'||(r.kind==='task'&&r.status!=='已完成'&&unresolved(r,rows).length>0)],
 accept:['待验收',ClipboardCheck,'violet',r=>r.status==='待验收'],
 decide:['待我决定',Scale,'blue',r=>r.status==='待决定'],
 review:['到期复查',CalendarClock,'amber',isDue],
 lack:['证据缺口',FileWarning,'orange',gap],
 read:['待回读',BookOpenCheck,'teal',r=>r.kind==='file'&&(r.read==='待回读'||r.status==='待回读')],
 write:['待回写',GitBranch,'violet',r=>r.kind==='version'&&r.writeback==='未回写'&&r.status!=='已废弃'],
 next:['待填下一步',Milestone,'violet',r=>r.kind==='project'&&!r.next&&r.status!=='已完成']
}
export function Badge({s}){
 const c=/已完成|已结束|通过$|已复查|已回读|已决定|已交付/.test(s)?'teal':/待验收|待复查|待重测|待审/.test(s)?'amber':/当前采用|进行中|运行中|待决定/.test(s)?'blue':'gray'
 return <span className={'badge '+(/阻塞|未通过|^高$/.test(s)?'red':c)}>{s||'待填写'}</span>
}
export function Empty({text='暂无记录',action,button}){
 return <div className="empty"><FolderOpen size={32}/><div>{text}</div>{action&&<button className="link" onClick={action}><Plus size={16}/>{button}</button>}</div>
}
export function Select({choices,value,onChange,label, ...rest}){
 return <select {...rest} aria-label={label} value={value||''} onChange={e=>onChange(e.target.value)}>{choices.map(c=>Array.isArray(c)?<option key={c[0]} value={c[0]}>{c[1]}</option>:<option key={c} value={c}>{c}</option>)}</select>
}
export function Description({row:r,k}){
 const {map,open}=useDesk()
 const val=r[k]
 if(k==='links'||k==='deps'||k==='version'||k==='project')return <span className="line wrap">{(Array.isArray(val)?val:[val]).map(id=>map[id]?<button className="link" key={id} onClick={()=>open(map[id])}>{name(map[id])}{map[id].archived?'（已归档）':''}</button>:null)}</span>
 if(k==='filename'&&r.blob)return <a className="link" href={download(r)} download={val}><Download size={16}/>{val} · {size(r.size)}</a>
 if((k==='url'||k==='source')&&/^https?:\/\/\S+$/i.test(val))return <a className="link" href={val} target="_blank" rel="noopener noreferrer">{val}</a>
 return val||<span className="sub">待填写</span>
}
export const findText=(r,map,q)=>{
 if(!q?.trim())return true
 const text=[...Object.values(r),name(map[r.project]),name(map[r.version]),kindNames[r.kind]].join(' ').normalize('NFKC').toLowerCase()
 return q.trim().normalize('NFKC').toLowerCase().split(/\s+/).every(a=>text.includes(a))
}
export function Dialog({title,children,close,actions,wide,small}){
 useEffect(()=>{let f=e=>{if(e.key==='Escape')close()};window.addEventListener('keydown',f);return()=>window.removeEventListener('keydown',f)},[close])
 return <div className={'overlay'+(small?' center':'')} onClick={e=>{if(e.target===e.currentTarget)close()}}><section className={'dialog '+(wide?'wide':'')+(small?' compact':'')} role="dialog" aria-label={title} aria-modal="true"><header className="line spread"><h2>{title}</h2><button className="icon" aria-label="关闭" onClick={close}><X size={21}/></button></header><div className="scroll">{children}</div>{actions&&<footer className="line">{actions}</footer>}</section></div>
}
export const byPriority=(r,s)=>priorities.indexOf(r.priority||'未设置')-priorities.indexOf(s.priority||'未设置')||s.rev-r.rev
export const label=(k,kind)=>k==='title'?kindNames[kind]+'名称':k==='status'&&kind==='test'?'运行状态':labels[k]
export function RecordButton({r,meta}){
 const {open,map}=useDesk(),I=icons[r.kind]
 return <button type="button" className="record" onClick={()=>open(r)}><I size={18}/><span className="grow"><b>{r.title}</b><small>{meta||[kindNames[r.kind],map[r.project]?.title].filter(Boolean).join(' · ')}</small></span><span className="rowbadges"><Badge s={r.archived?'已归档':r.status}/>{r.kind==='test'&&r.pass&&<Badge s={r.pass}/>}</span><ChevronRight size={16}/></button>
}

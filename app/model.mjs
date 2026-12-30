export const kindNames={project:'项目',task:'任务',version:'版本',test:'测试与审计',file:'文件',decision:'决策'}
export const kinds=Object.keys(kindNames)
export const pages={home:'总览',project:'项目',task:'任务',version:'版本与修订',test:'测试与审计',file:'文件与成果',decision:'决策与复查',log:'变更记录',archive:'已归档',search:'搜索结果'}
export const statuses={project:['待填写','筹备中','进行中','阻塞','待验收','已完成','已暂停'],task:['待办','进行中','阻塞','待验收','已完成'],version:['待审','当前采用','备份','已废弃'],test:['待运行','运行中','阻塞','待验收','已结束','待重测'],file:['待整理','已收录','待验收','已交付','备份','已废弃'],decision:['待决定','已决定','待复查','已复查','暂缓']}
export const priorities=['高','中','低','未设置']
export const formats=['Markdown','PDF','ZIP','源码','说明书','文档','表格','图片','音视频','其他']
export const labels={title:'名称',project:'所属项目',status:'状态',goal:'目标',stage:'当前阶段',done:'已完成内容',issues:'未解决问题',next:'下一步',priority:'优先级',due:'截止时间',owner:'负责人',deps:'依赖任务',source:'来源',criteria:'验收标准',evidence:'完成证据',block:'阻塞原因',group:'版本系列',add:'新增点',remove:'删除点',reason:'修订原因',result:'实测结果',writeback:'回写长期规则',body:'版本正文',target:'测试目标',material:'原始材料',agents:'参与模型或代理',raw:'原始结果',blind:'盲测结论',gap:'证据缺口',pass:'是否通过',retest:'需要重测的原因',constraints:'审计约束',version:'关联版本',url:'文件链接',filename:'上传文件',type:'文件类型',role:'文件用途',read:'回读状态',review:'复查日期',reviewNote:'复查结论',choice:'取舍与结论',basis:'依据',counter:'反例',note:'补充说明',links:'关联记录',time:'记录时间',color:'项目图标'}
export const fields={
project:['status','stage','next','goal','done','issues','source','note'],
task:['status','priority','owner','due','deps','source','criteria','evidence','block','gap','next','version','links','note'],
version:['status','group','add','remove','reason','result','writeback','body','source','links','note'],
test:['status','pass','constraints','target','version','material','agents','raw','blind','gap','retest','links','source','next','note'],
file:['type','role','status','read','version','url','filename','source','links','note'],
decision:['status','review','choice','basis','counter','reviewNote','source','version','links','next','note']}
export const options={priority:priorities,type:formats,role:['原始材料','交付文件','测试结果','审计记录','其他'],writeback:['待确认','已回写','未回写','无需回写'],pass:['待判断','通过','未通过','部分通过'],read:['待回读','已回读','无需回读']}
export const base=[]
export const fresh=(kind,project='')=>({kind,title:'',project,status:statuses[kind][0],...(kind==='task'?{priority:'未设置'}:kind==='file'?{read:'待回读'}:kind==='test'?{pass:'待判断'}:{})})
export function sample(){
 const make=(kind,id,title,status,more={})=>({...fresh(kind,kind==='project'?'':'p'),id,title,status,...more})
 return [
 make('project','p','阅读清单小工具','进行中',{color:1,stage:'验收',goal:'随手记下书名，并能在退出后继续阅读。',next:'用同名书目复测',done:'设计了书目列表',issues:'书名相同的记录可能被合并'}),
 make('version','v1','初稿','当前采用',{body:'输入书名\n保存书目',add:'记录书名',reason:'快速收集',writeback:'无需回写'}),
 make('version','v2','修订稿','待审',{body:'输入书名与作者\n保存书目\n按作者筛选',add:'增加作者字段',remove:'仅按书名合并',reason:'区分同名书',result:'待复测',writeback:'未回写'}),
 make('task','a','准备同名书目','已完成',{priority:'中',criteria:'包含两本作者不同的书',evidence:'见原始材料中的两条样本',links:['f']}),
 make('task','b','验证同名书能否分别保存','待验收',{deps:['a'],priority:'高',criteria:'重开后仍有两条记录',owner:'我',version:'v2',links:['t','f']}),
 make('task','c','核对导出清单','阻塞',{block:'等同名书验证完毕',deps:['b'],priority:'中'}),
 make('file','f','同名书目样本（示例）','已收录',{type:'Markdown',role:'原始材料',read:'已回读',version:'v2',note:'以下为示例文本，无附件。\n- 春天 / 作者甲\n- 春天 / 作者乙'}),
 make('test','t','同名书回读审计','待重测',{target:'核对两行是否均保留',constraints:'只调取、不重研、不补答',material:'关联的同名书目样本',agents:'示例代理甲',raw:'保存后显示两条',gap:'缺少重开后的结果',retest:'没有重开记录',version:'v2',links:['f']}),
 make('decision','d','是否要求必填作者','待决定',{basis:'相同书名可能来自不同作者',counter:'录入时未必记得作者',links:['t']})
 ].map((r,i)=>({...r,rev:i+1,stamp:0}))
}
export function guess(name){
 let ext=name.toLowerCase().split('.').pop()
 return /说明书|使用指南/.test(name)?'说明书':({md:'Markdown',markdown:'Markdown',pdf:'PDF',zip:'ZIP',docx:'文档',txt:'文档',doc:'文档',xlsx:'表格',csv:'表格'})[ext]||(/^(js|jsx|ts|tsx|py|go|html|css|cs|java|kt|swift|cpp|c|rs|sh|json)$/.test(ext)?'源码':/^(png|webp|jpeg|jpg|svg|gif)$/.test(ext)?'图片':/^(mp3|mp4|wav|mov)$/.test(ext)?'音视频':'其他')
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date())
export const isDue=r=>r.kind==='decision'&&r.status!=='已复查'&&(r.review?r.review<=today():r.status==='待复查')
export const gap=r=>r.gap||((r.status==='已完成'&&r.kind==='task'&&!r.evidence)?'未填写完成证据':r.kind==='test'&&r.pass==='通过'&&!r.raw?'未填写原始结果':'')
export const unresolved=(r,rows)=>(r.deps||[]).filter(id=>!rows.some(x=>x.id===id&&x.status==='已完成'))
export function validate(rows){
 let map=new Map(rows.map(x=>[x.id,x])), seen=new Set(), adopted=new Set(), trail=new Set()
 function cycle(row){
  if(!row||seen.has(row.id))return false
  if(trail.has(row.id))return true
  trail.add(row.id)
  for(let id of row.deps||[])if(cycle(map.get(id)))return true
  trail.delete(row.id);seen.add(row.id);return false
 }
 for(let r of rows){
  if(!r.id||typeof r.id!=='string'||!/^[-a-zA-Z0-9_]{1,90}$/.test(r.id)||!kinds.includes(r.kind)||!statuses[r.kind].includes(r.status)||typeof r.title!=='string'||!r.title.trim())return '请填写名称并选择有效的状态'
  if(r.url&&!/^https?:\/\//i.test(r.url))return '链接请以 https:// 或 http:// 开头'
  if(r.kind!=='project'&&map.get(r.project)?.kind!=='project')return '请先选择所属项目'
  if(r.version&&(map.get(r.version)?.kind!=='version'||map.get(r.version).project!==r.project))return '关联版本必须属于同一项目，请先解除关联'
  if((r.deps||[]).some(id=>map.get(id)?.kind!=='task')||cycle(r))return '任务之间存在循环依赖，请调整后保存'
  if(r.status==='当前采用'&&!r.archived){
    const key=JSON.stringify([r.project,r.group?.trim()||''])
    if(adopted.has(key))return '同一项目的同一系列只能有一个当前采用版本，请将原版转为备份'
    adopted.add(key)
  }
 }
 return ''
}
export function diff(a='',b=''){
 const x=a.split('\n'),y=b.split('\n')
 if(x.length*y.length>180000)return [[-1,a],[1,b]]
 const n=x.length,m=y.length,d=Array.from({length:n+1},()=>new Uint32Array(m+1))
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)d[i][j]=x[i]===y[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1])
 const out=[];let i=0,j=0
 while(i<n||j<m){if(i<n&&j<m&&x[i]===y[j]){out.push([0,x[i++]]);j++}else if(i<n&&(j===m||d[i+1][j]>=d[i][j+1]))out.push([-1,x[i++]]);else out.push([1,y[j++]])}
 return out
}

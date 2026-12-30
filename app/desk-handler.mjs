import {base,validate} from './model.mjs'

const send=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
const fail=(error,code=400)=>send({error},code)
const current='SELECT rev,stamp,data FROM changes WHERE owner=?1 AND rev IN (SELECT MAX(rev) FROM changes WHERE owner=?1 GROUP BY rid) ORDER BY rev'
const parse=({stamp,data,rev})=>({...JSON.parse(data),stamp,rev})
async function action(req,env,uid,automation){
 if(!uid)return fail('请重新登录后再打开项目追踪',401)
 const owner=encodeURIComponent(uid)
 const db=env.DB, bucket=env.BUCKET, q=new URL(req.url).searchParams
 const insert=(x,i,stamp,first=false)=>db.prepare('INSERT '+(first?'OR IGNORE ':'')+'INTO changes(owner,rev,rid,stamp,data) VALUES(?,?,?,?,?)').bind(owner,i,x.id,stamp,JSON.stringify(x))
 if(req.method==='GET'){
  if(q.has('blob')){
   let key=q.get('blob')
   if(!/^[a-f0-9-]{36}$/.test(key))return fail('无效的附件编号')
   const obj=await bucket.get(owner+'/'+key)
   if(!obj)return fail('找不到附件，请核对原始材料',404)
   return new Response(obj.body,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+obj.customMetadata.name,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})
  }
  if(q.has('history')||q.has('after')){
   let h=q.get('history'),after=Number(q.get('after')||0)
   let query='SELECT rev,stamp,data FROM changes WHERE owner=? AND rev>? '+(h?'AND rid=? ':'')+'ORDER BY rev LIMIT 200'
   const {results}=await db.prepare(query).bind(owner,after,...(h?[h]:[])).all()
   return send({rows:results.map(parse),more:results.length===200})
  }
  let {results}=await db.prepare(current).bind(owner).all()
  if(!results.length&&base.length){
   const stamp=Date.now()
   await db.batch(base.map((x,i)=>insert(x,i+1,stamp,true)))
   results=(await db.prepare(current).bind(owner).all()).results
  }
  return send({rows:results.map(parse)})
 }
 if(req.headers.get('x-desk')!=='1')return fail('请求无效',403)
 if(q.has('check')){
  try{return send(await (await import('./probe.mjs')).probe(env))}
  catch{return fail('归档检查未完成，请重试或检查存储连接。个人记录未受影响。',503)}
 }
 if(q.has('upload')){
  const size=Number(req.headers.get('content-length')),key=crypto.randomUUID(),name=q.get('upload')
  if(!req.body||!size||size>90*1024*1024||!name||name.length>250)return fail('请选用非空、90 MB 以内且名称不超过 250 字的文件，较大文件可填写链接')
  await bucket.put(owner+'/'+key,req.body,{customMetadata:{name:encodeURIComponent(name).replace(/'/g,'%27')}})
  return send({blob:key,filename:name,size})
 }
 const {items,rev}=await req.json()
 if(!Array.isArray(items)||!items.length||items.length>80||!Number.isInteger(rev))return fail('每批可保存 1 至 80 条')
 const {results}=await db.prepare(current).bind(owner).all()
 const latest=results.at(-1)?.rev||0
 if(automation&&rev!==latest)return fail('记录有更新，请重新读取最新进度',409)
 if(rev>latest)return fail('同步状态已变化，请刷新记录',409)
 let map=new Map(results.map(parse).map(x=>[x.id,x]))
 const stamp=Date.now()
 let output=[]
 for(let raw of items){
   const {stamp:old,rev:previous,...x}=raw
   if(!automation){
    delete x.eventId;delete x.eventBody;delete x.capturedAt
    if(map.has(x.id)&&map.get(x.id).capturedAt)x.capturedAt=map.get(x.id).capturedAt
   }
   if(map.has(x.id)&&(map.get(x.id).kind!==x.kind||map.get(x.id).rev!==previous))return send({error:'这条记录已在另一处更新，请先核对差异',latest:results.filter(y=>y.rev>rev).map(parse)},409)
   if(new TextEncoder().encode(JSON.stringify(x)).length>500000)return fail('单条内容请控制在 500 KB 内，长材料可以上传文件')
   if(x.blob&&(!/^[a-f0-9-]{36}$/.test(x.blob)||(!map.get(x.id)||x.blob!==map.get(x.id).blob)&&!await bucket.head(owner+'/'+x.blob)))return fail('附件尚未上传成功，请重新选择')
   map.set(x.id,x);output.push({...x,rev:latest+output.length+1,stamp})
 }
 const error=validate([...map.values()])
 if(error)return fail(error)
 try{await db.batch(output.map(x=>insert(x,x.rev,stamp)))}catch(e){if(String(e).includes('UNIQUE'))return fail('另一处刚刚保存了记录，请刷新后核对',409);throw e}
 return send({rows:[...results.filter(y=>y.rev>rev).map(parse),...output]})
}
export async function handle(req,env,uid,automation=false){try{return await action(req,env,uid,automation)}catch(e){console.error('desk',e.message);return fail('暂时无法读写，请检查网络后再试。',503)}}


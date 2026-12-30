import {env} from 'cloudflare:workers'
import {rpc} from '../bridge.mjs'
export const dynamic='force-dynamic'
export async function POST(req){
 const uid=req.headers.get('oai-authenticated-user-id')||(import.meta.env.DEV?'preview':'')
 if(!req.headers.get('content-type')?.includes('application/json'))return new Response(null,{status:415})
 const send=v=>v?Response.json(v,{headers:{'Cache-Control':'no-store'}}):new Response(null,{status:202})
 if(Number(req.headers.get('content-length'))>150000)return new Response(null,{status:413})
 let message
 try{message=await req.json()}catch{return send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'请求格式无效'}})}
 return send(await rpc(message,env,uid))
}

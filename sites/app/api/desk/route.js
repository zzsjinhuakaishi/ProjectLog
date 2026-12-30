import {env} from 'cloudflare:workers'
import {handle} from '../../desk-handler.mjs'
export const dynamic='force-dynamic'
const entry=req=>handle(req,env,req.headers.get('oai-authenticated-user-id')||(import.meta.env.DEV?'preview':''))
export const GET=entry, POST=entry

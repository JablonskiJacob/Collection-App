import {publicApi} from './public.mjs'
import { createRemoteJWKSet, jwtVerify } from 'jose'

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const json = (body, status = 200) => Response.json(body, {status, headers: privateHeaders})
const fail = (status, error) => json({error}, status)
let certs, lastIssuer

export async function authorized(req, env, resolver) {
  try {
    const issuer = env.ACCESS_ISSUER?.trim().replace(/\/$/, '')
    const audience = env.ACCESS_AUD?.trim()
    const owner = env.OWNER_EMAIL?.trim().toLowerCase()
    const token = req.headers.get('Cf-Access-Jwt-Assertion')
    if (!token || !audience || !owner || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) return false
    if (lastIssuer !== issuer) {
      certs = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'))
      lastIssuer = issuer
    }
    const {payload} = await jwtVerify(token, resolver ?? certs, {
      algorithms: ['RS256'], issuer, audience, requiredClaims: ['exp', 'email', 'sub']
    })
    return payload.type === 'app' && typeof payload.sub === 'string' && !!payload.sub &&
      typeof payload.email === 'string' && payload.email.toLowerCase() === owner
  } catch {
    return false
  }
}

// Leave space for SQLite metadata under D1's 2,000,000-byte row limit.
const maxBytes = 1990000
const tooLarge = () => fail(413, 'This backup exceeds 1.99 MB. Keep a local JSON backup including your photos.')
async function readBody(req) {
  if (Number(req.headers.get('content-length')) > maxBytes) return null
  if (!req.body) return ''
  const reader = req.body.getReader()
  const decoder = new TextDecoder('utf-8', {fatal:true})
  let size = 0, text = ''
  while (true) {
    const {value, done} = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, {stream:true})
  }
}

let ready
async function ensureTable(db) {
  if (ready && ready === db) return
  await db.prepare('CREATE TABLE IF NOT EXISTS vault_library (id INTEGER PRIMARY KEY CHECK (id=1), revision INTEGER NOT NULL, cards TEXT NOT NULL)').run()
  ready = db
}

export async function api(req, db, bucket) {
  const url = new URL(req.url)
  if(url.pathname.startsWith('/cloud/pair'))return pairing(req,db,url)
  if(url.pathname.startsWith('/cloud/photos/'))return photo(req,db,bucket,url.pathname.slice('/cloud/photos/'.length))
  if (url.pathname === '/cloud/login') {
    if (req.method !== 'GET') return fail(405, 'Method not allowed')
    return new Response(null, {status:302, headers:{...privateHeaders, Location:'/cards/'}})
  }
  if (url.pathname === '/cloud/session') {
    return req.method === 'GET' ? json({owner:true}) : fail(405, 'Method not allowed')
  }
  if(url.pathname==='/cloud/storage'){
    if(req.method!=='GET')return fail(405,'Method not allowed')
    await ensureTable(db)
    const size=await db.prepare('SELECT length(CAST(cards AS BLOB)) AS bytes FROM vault_library WHERE id=1').first()
    const table=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='vault_photos'").first()
    const photos=table?await db.prepare('SELECT COALESCE(SUM(bytes),0) AS bytes FROM vault_photos').first():null
    return json({metadata:size?.bytes||0,maxMetadata:maxBytes,photos:photos?.bytes||0,maxPhotos:5000000000})
  }
  if (url.pathname !== '/cloud/library') return fail(404, 'Not found')
  if (req.method === 'GET') {
    await ensureTable(db)
    const since=url.searchParams.get('since')
    if(since!==null){
      const state=await db.prepare('SELECT revision FROM vault_library WHERE id=1').first()
      if(String(state?.revision||0)===since)return json({revision:state?.revision||0})
    }
    const row = await db.prepare('SELECT revision, cards FROM vault_library WHERE id=1').first()
    if(!row)return json({revision:0,cards:[]})
    const payload=JSON.parse(row.cards)
    return json(Array.isArray(payload)?{revision:row.revision,cards:payload}:{revision:row.revision,cards:payload.cards,players:payload.players})
  }
  if (req.method !== 'PUT') return fail(405, 'Method not allowed')
  if (req.headers.get('Origin') !== url.origin) return fail(403, 'Same-origin requests only')
  if (req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return fail(415, 'Expected application/json')
  }
  let body
  try {
    const raw = await readBody(req)
    if (raw === null) return tooLarge()
    body = JSON.parse(raw)
  } catch {
    return fail(400, 'Invalid JSON')
  }
  const {revision,cards,players}=body??{}
  if(players!==undefined && (!Array.isArray(players)||players.some(p=>typeof p!=='string'||!p.trim()||p.length>64)))return fail(400,'Invalid player list')
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER ||
      !Array.isArray(cards) || cards.some(c => !c || typeof c.player !== 'string' ||
        (c.id!==undefined&&(typeof c.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(c.id))) ||
        !c.player.trim() || !Array.isArray(c.tags) || c.tags.some(t=>typeof t !== 'string') ||
        (c.photoBackId!==undefined&&(!bucket||typeof c.photoBackId!=='string'||!photoPattern.test(c.photoBackId)||c.imageBack!=null)) ||
        (c.imageBack!=null&&(typeof c.imageBack!=='string'||!c.imageBack.startsWith('data:image/jpeg;base64,'))) ||
        (c.photoId!==undefined&&(!bucket||typeof c.photoId!=='string'||!photoPattern.test(c.photoId)||c.image!=null)) ||
        (c.featured!==undefined&&typeof c.featured!=='boolean') || Object.hasOwn(c,'visibility') ||
        (c.hidden!==undefined&&typeof c.hidden!=='boolean') || !Number.isSafeInteger(c.qty) || c.qty < 1 ||
        (c.image != null && (typeof c.image !== 'string' || !c.image.startsWith('data:image/jpeg;base64,'))))) {
    return fail(400, 'Invalid library or revision')
  }
  const ids=cards.map(c=>c.id).filter(Boolean)
  if(new Set(ids).size!==ids.length)return fail(400,'Duplicate card identifier')
  const serialized=JSON.stringify(players===undefined?cards:{cards,players})
  if (new TextEncoder().encode(serialized).length > maxBytes) return tooLarge()
  await ensureTable(db)
  // Compare and write in one statement, including concurrent first-time uploads.
  const result = revision === 0
    ? await db.prepare('INSERT INTO vault_library(id, revision, cards) VALUES(1,1,?) ON CONFLICT(id) DO NOTHING').bind(serialized).run()
    : await db.prepare('UPDATE vault_library SET cards=?, revision=revision+1 WHERE id=1 AND revision=? AND (json_type(cards)=? OR ?=1)').bind(serialized,revision,'array',players===undefined?0:1).run()
  if (result.meta.changes !== 1) return fail(409, 'The online copy changed. Reload before saving again.')
  return json({revision:revision+1})
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/showcase/'))return publicApi(req,env)
    if (path === '/vault-status') return json({ready:!!(env.ACCESS_AUD&&env.ACCESS_ISSUER&&env.OWNER_EMAIL)})
    if (path !== '/cloud' && !path.startsWith('/cloud/')) return env.ASSETS.fetch(req)
    if (!(await authorized(req, env))) return fail(403, 'Owner access required')
    try {
      if(path.startsWith('/cloud/stock'))return await stock(req,env)
      return await api(req, env.DB, env.PHOTOS)
    } catch {
      return fail(503, 'Library unavailable')
    }
  }
}
const photoPattern = /^[0-9a-f]{64}$/
async function photo(req,db,bucket,id){
  if(!photoPattern.test(id))return fail(404,'Unknown photo')
  if(!bucket)return fail(503,'Photo storage unavailable')
  const key='cards/'+id+'.jpg'
  if(req.method==='GET'){
    const obj=await bucket.get(key)
    if(!obj)return fail(404,'Photo missing')
    return new Response(obj.body,{headers:{...privateHeaders,'Content-Type':'image/jpeg'}})
  }
  if(req.method!=='PUT')return fail(405,'Method not allowed')
  if(req.headers.get('Origin')!==new URL(req.url).origin)return fail(403,'Same-origin requests only')
  if(req.headers.get('Content-Type')!=='image/jpeg')return fail(415,'JPEG required')
  const length=Number(req.headers.get('Content-Length'))
  if(!Number.isSafeInteger(length)||length<4||length>12000000)return fail(413,'Invalid image size')
  const bytes=new Uint8Array(await req.arrayBuffer())
  if(bytes.length!==length||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return fail(400,'Invalid JPEG')
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const actual=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  if(actual!==id)return fail(400,'Photo identity mismatch')
  if(await bucket.head(key))return json({id})
  // Reserve bytes before writing. Retried uploads share the same reservation.
  await db.prepare('CREATE TABLE IF NOT EXISTS vault_photos (id TEXT PRIMARY KEY, bytes INTEGER NOT NULL)').run()
  await db.prepare('INSERT OR IGNORE INTO vault_photos(id,bytes) SELECT ?,? WHERE (SELECT COALESCE(SUM(bytes),0) FROM vault_photos)+? <= 5000000000').bind(id,length,length).run()
  if(!await db.prepare('SELECT 1 FROM vault_photos WHERE id=?').bind(id).first())return fail(507,'Vault storage cap reached')
  await bucket.put(key,bytes,{sha256:digest,httpMetadata:{contentType:'image/jpeg'}})
  return json({id})
}

async function pairing(req,db,url){
  const method=req.method
  if(method!=='GET'&&req.headers.get('Origin')!==url.origin)return fail(403,'Same-origin only')
  if(url.pathname==='/cloud/pair'&&method==='POST'){
    await db.prepare('CREATE TABLE IF NOT EXISTS vault_pairs (id TEXT PRIMARY KEY, expires INTEGER, front TEXT, back TEXT, front_id TEXT, back_id TEXT)').run()
    await db.prepare('DELETE FROM vault_pairs WHERE expires<=?').bind(Date.now()).run()
    const id=crypto.randomUUID(),expires=Date.now()+900000
    await db.prepare('INSERT INTO vault_pairs(id,expires) VALUES(?,?)').bind(id,expires).run()
    await db.prepare('CREATE TABLE IF NOT EXISTS vault_links (previous TEXT PRIMARY KEY, target TEXT, expires INTEGER)').run()
    await db.prepare('DELETE FROM vault_links WHERE expires<=?').bind(Date.now()).run()
    const from=url.searchParams.get('from')
    if(from&&/^[a-f0-9-]{36}$/.test(from)){
      await db.prepare('INSERT OR IGNORE INTO vault_links(previous,target,expires) VALUES(?,?,?)').bind(from,id,expires).run()
    }
    return json({id,expires})
  }
  const match=url.pathname.match(/^\/cloud\/pair\/([a-f0-9-]{36})(?:\/(camera|front|back|next))?$/)
  if(!match)return fail(404,'Unknown pairing')
  const [,id,side]=match
  if(side==='next'){
    if(method!=='GET')return fail(405,'Method not allowed')
    const link=await db.prepare('SELECT target FROM vault_links WHERE previous=? AND expires>?').bind(id,Date.now()).first()
    return json({target:link?.target||null})
  }
  if(side==='camera'&&method==='GET'){
    return new Response(null,{status:302,headers:{...privateHeaders,Location:'/camera/#'+id}})
  }
  if(!side&&method==='DELETE'){
    await db.prepare('DELETE FROM vault_pairs WHERE id=?').bind(id).run()
    return json({closed:true})
  }
  const gone=()=>fail(410,'Pairing ended')
  if(method==='GET'){
    const columns=side?side+' AS image, '+side+'_id AS version':'expires,front_id,back_id'
    const row=await db.prepare('SELECT '+columns+' FROM vault_pairs WHERE id=? AND expires>?').bind(id,Date.now()).first()
    return row?json(row):gone()
  }
  if(method!=='PUT'||!['front','back'].includes(side))return fail(405,'Method not allowed')
  const image=await readBody(req)
  if(!image||image.length>800000)return fail(413,'Image too large')
  try{
    if(!image.startsWith('data:image/jpeg;base64,/9j/'))throw Error()
    const bytes=atob(image.slice(23))
    if(!bytes.endsWith('\xff\xd9'))throw Error()
  }catch{return fail(400,'Expected JPEG')}
  const result=await db.prepare('UPDATE vault_pairs SET '+side+'=?, '+side+'_id=? WHERE id=? AND expires>?')
    .bind(image,crypto.randomUUID(),id,Date.now()).run()
  return result.meta.changes?json({received:true}):gone()
}

export async function stock(req,env,send=fetch){
 const url=new URL(req.url)
 const match=url.pathname.match(/^\/cloud\/stock\/([a-zA-Z0-9_~-]{6,64})$/)
 if(match&&req.method==='GET'){
   const size=url.searchParams.has('full')?1200:300
   const image=await send('https://i.ebayimg.com/images/g/'+match[1]+'/s-l'+size+'.jpg',{redirect:'error'})
   if(!image.ok||!/^image\/(jpeg|png|webp)$/i.test(image.headers.get('content-type'))||Number(image.headers.get('content-length'))>8000000)return fail(404,'Image unavailable')
   return new Response(image.body,{headers:{...privateHeaders,'Content-Type':image.headers.get('content-type')}})
 }
 if(req.method!=='POST'||url.pathname!=='/cloud/stock')return fail(405,'Method not allowed')
 if(req.headers.get('origin')!==url.origin)return fail(403,'Same origin required')
 const body=await readBody(req)
 if(!body||body.length>2048)return fail(400,'Invalid search')
 const {q,key}=JSON.parse(body)
 if(typeof q!=='string'||!q.trim()||q.length>240)return fail(400,'Invalid search')
 const token=env.SERPAPI_KEY||key
 if(!token)return fail(428,'Search key needed')
 if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{20,128}$/.test(token))return fail(422,'Invalid key')
 const params=new URLSearchParams({engine:'ebay',_nkw:q,api_key:token})
 const result=await send('https://serpapi.com/search.json?'+params,{redirect:'error'})
 if(!result.ok)return fail([401,403].includes(result.status)?422:result.status===429?429:502,'Search unavailable')
 const payload=await result.json()
 if(payload.error&&!Array.isArray(payload.organic_results))return fail(502,'No search results available')
 const items=[]
 for(const item of payload.organic_results||[]){
   const id=item.thumbnail?.match(/^https:\/\/i\.ebayimg\.com\/(?:thumbs\/)?images\/g\/([a-zA-Z0-9_~-]{6,64})\//)?.[1]
   if(!id||!item.title||items.some(x=>x.id===id))continue
   const listing=String(item.link).match(/^https:\/\/www\.ebay\.com\/itm\/(?:[^/]+\/)?(\d+)/)?.[1]
   items.push({id,title:String(item.title).slice(0,180),listing})
   if(items.length===18)break
 }
 return json({items})
}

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

export async function api(req, db) {
  const url = new URL(req.url)
  if (url.pathname === '/cloud/login') {
    if (req.method !== 'GET') return fail(405, 'Method not allowed')
    return new Response(null, {status:302, headers:{...privateHeaders, Location:'/cards/'}})
  }
  if (url.pathname === '/cloud/session') {
    return req.method === 'GET' ? json({owner:true}) : fail(405, 'Method not allowed')
  }
  if (url.pathname !== '/cloud/library') return fail(404, 'Not found')
  if (req.method === 'GET') {
    await ensureTable(db)
    const row = await db.prepare('SELECT revision, cards FROM vault_library WHERE id=1').first()
    return json(row ? {revision:row.revision, cards:JSON.parse(row.cards)} : {revision:0,cards:[]})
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
  const {revision, cards} = body ?? {}
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER ||
      !Array.isArray(cards) || cards.some(c => !c || typeof c.player !== 'string' ||
        !c.player.trim() || !Array.isArray(c.tags) || c.tags.some(t=>typeof t !== 'string') ||
        !Number.isSafeInteger(c.qty) || c.qty < 1 ||
        (c.image != null && (typeof c.image !== 'string' || !c.image.startsWith('data:image/jpeg;base64,'))))) {
    return fail(400, 'Invalid library or revision')
  }
  const serialized = JSON.stringify(cards)
  if (new TextEncoder().encode(serialized).length > maxBytes) return tooLarge()
  await ensureTable(db)
  // Compare and write in one statement, including concurrent first-time uploads.
  const result = revision === 0
    ? await db.prepare('INSERT INTO vault_library(id, revision, cards) VALUES(1,1,?) ON CONFLICT(id) DO NOTHING').bind(serialized).run()
    : await db.prepare('UPDATE vault_library SET cards=?, revision=revision+1 WHERE id=1 AND revision=?').bind(serialized,revision).run()
  if (result.meta.changes !== 1) return fail(409, 'The online copy changed. Reload before saving again.')
  return json({revision:revision+1})
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (path === '/vault-status') return json({ready:!!(env.ACCESS_AUD&&env.ACCESS_ISSUER&&env.OWNER_EMAIL)})
    if (path !== '/cloud' && !path.startsWith('/cloud/')) return env.ASSETS.fetch(req)
    if (!(await authorized(req, env))) return fail(403, 'Owner access required')
    try {
      return await api(req, env.DB)
    } catch {
      return fail(503, 'Library unavailable')
    }
  }
}

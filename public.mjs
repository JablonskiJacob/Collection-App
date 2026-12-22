const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
}
const json = (body,status=200) => Response.json(body,{status,headers})
const missing = () => json({error:'Not found'},404)
const photoId = /^[a-f0-9]{64}$/
const textFields = ['player','sport','team','school','league','year','maker','product','kind','insert','parallel','number']
const publicTags = new Set(['Base','Rookie','Autograph','Memorabilia','Numbered','Insert','Parallel','Other special'])

function visible(c) {
  // Older cards did not have a hidden flag. Non-boolean flags are never public.
  return c !== null && typeof c === 'object' && !Array.isArray(c) &&
    (!Object.hasOwn(c,'hidden') || c.hidden === false) &&
    !Object.hasOwn(c,'visibility') &&
    typeof c.player === 'string' && c.player.trim() !== '' &&
    Number.isSafeInteger(c.qty) && c.qty > 0 && Array.isArray(c.tags)
}

function project(card) {
  const output = {qty:card.qty,tags:card.tags.filter(tag=>publicTags.has(tag))}
  for (const name of textFields) {
    if (typeof card[name] === 'string') output[name] = card[name]
  }
  if (typeof card.photoId === 'string' && photoId.test(card.photoId)) {
    output.image = '/showcase/photos/'+card.photoId
    if(Number.isInteger(+card.photoZoom)&&+card.photoZoom>100&&+card.photoZoom<=200)output.photoZoom=+card.photoZoom
  }
  if (typeof card.photoBackId === 'string' && photoId.test(card.photoBackId)) {
    output.imageBack = '/showcase/photos/'+card.photoBackId
  }
  if(typeof card.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(card.id))output.id=card.id
  if (card.featured === true) output.featured = true
  return output
}

async function visibleCards(db) {
  // Always read from the primary so a recently hidden card cannot leak via a replica.
  const reader = db.withSession ? db.withSession('first-primary') : db
  let row
  try {
    row = await reader.prepare('SELECT cards FROM vault_library WHERE id=1').first()
  } catch (error) {
    if (/no such table: (?:main\.)?vault_library\b/i.test(error.message)) return []
    throw error
  }
  if(!row)return []
  const library=JSON.parse(row.cards)
  return (Array.isArray(library)?library:library.cards).filter(visible)
}

export async function publicApi(req,env) {
  if (req.method !== 'GET') return json({error:'Method not allowed'},405)
  const path = new URL(req.url).pathname
  const photoPrefix = '/showcase/photos/'
  const id = path.startsWith(photoPrefix) ? path.slice(photoPrefix.length) : ''
  if (path !== '/showcase/library' && path !== '/showcase/cover' && !photoId.test(id)) return missing()
  try {
    const cards = await visibleCards(env.DB)
    if(path==='/showcase/cover'){
      const photos=[]
      for(const card of cards){
        if(card.featured!==true)continue
        const url=project(card).image
        if(url&&!photos.includes(url))photos.push(url)
        if(photos.length===3)break
      }
      return json({photos,count:cards.length})
    }
    if (!id) return json({cards:cards.map(project)})
    if (!cards.some(card=>card.photoId===id || card.photoBackId===id)) return missing()
    const photo = await env.PHOTOS.get('cards/'+id+'.jpg')
    if (!photo) return missing()
    return new Response(photo.body,{headers:{...headers,'Content-Type':'image/jpeg'}})
  } catch {
    return json({error:'Showcase unavailable'},503)
  }
}

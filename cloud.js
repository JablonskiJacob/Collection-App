const hosted=location.protocol!=='file:'
const cloudPhoto=/^\/cloud\/photos\/([a-f0-9]{64})$/
let owner=false,refreshing=false
async function cloudRequest(path,options={},binary=false){
  const response=await fetch(path,{...options,credentials:'same-origin',redirect:'manual',cache:'no-store'})
  if(response.type==='opaqueredirect'||!response.ok){
    throw Object.assign(new Error('Request failed'),{status:response.type==='opaqueredirect'?401:response.status})
  }
  return binary?response.blob():response.json()
}
async function portableCards(cards){
  const result=[]
  for(const card of cards){
    const record={...card}
    for(const key of ['image','imageBack']){
      if(!cloudPhoto.test(card[key]))continue
      const blob=await cloudRequest(card[key],{},true)
      if(blob.type!=='image/jpeg')throw Error('Invalid photo')
      record[key]=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=reject
        reader.readAsDataURL(blob)
      })
    }
    result.push(record)
  }
  return result
}
async function prepareCards(cards){
  const records=[],files=new Map()
  for(const card of cards){
    const {image,imageBack,...record}=card
    record.id ||= crypto.randomUUID()
    record.hidden=(card.hidden!==undefined&&card.hidden!==false)||Object.hasOwn(card,'visibility')
    if(record.hidden)record.featured=false
    for(const [image,key] of [[card.image,"photoId"],[card.imageBack,"photoBackId"]]){
      if(!image)continue
      const match=cloudPhoto.exec(image)
      if(match)record[key]=match[1]
      else{
        if(!image.startsWith('data:image/jpeg;base64,'))throw Error('Invalid photo')
        const file=await (await fetch(image)).blob()
        const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
        record[key]=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
        files.set(record[key],file)
      }
    }
    records.push(record)
  }
  return {records,files}
}
function displayCards(records){
  return records.map(({photoId,photoBackId,...card})=>{
    if((card.hidden!==undefined&&card.hidden!==false)||Object.hasOwn(card,'visibility'))card.hidden=true
    for(const [id,key] of [[photoId,'image'],[photoBackId,'imageBack']]){
      if(id){
        if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid image reference')
        card[key]='/cloud/photos/'+id
      }else if(card[key]&&!card[key].startsWith('data:image/jpeg;base64,'))throw Error('Invalid image')
    }
    return card
  })
}
function statusText(text){$('sync').textContent=text}
async function account(){
  box.innerHTML=`<div class=row><h2>Owner account</h2><button class=end onclick="box.close()">×</button></div>
    <p>Card changes save to Cloudflare. Public cards include both photos. Prices stay private. Custom PCs sync with your library. Cover choices stay on this device.</p>
    <div class=storage id=usage>Checking storage…</div><div class=row><a href="?showcase" target="_blank" rel=noopener>View showcase ↗</a>
    <button onclick="box.close();openBackup()">Backup &amp; export</button>
    <button onclick="location.assign('/cdn-cgi/access/logout')">Sign out</button></div>`
  box.showModal()
  const usage=$('usage')
  try{
    const {metadata,maxMetadata,photos,maxPhotos}=await cloudRequest('/cloud/storage')
    if(!usage.isConnected)return
    const amount=bytes=>bytes>=1e9?(bytes/1e9).toFixed(2)+' GB':bytes>=1e6?(bytes/1e6).toFixed(2)+' MB':Math.ceil(bytes/1000)+' KB'
    const meter=(name,value,max)=>'<label>'+name+' · '+amount(value)+' of '+amount(max)+'<progress value="'+Number(value)+'" max="'+Number(max)+'"></progress></label>'
    usage.innerHTML=meter('Card data',metadata,maxMetadata)+meter('Photo storage reserved',photos,maxPhotos)+'<small>Vault limits only. Removed photos stay in private storage. This is not a billing estimate.</small>'
  }catch{usage.textContent='Storage details unavailable.'}
}
function ownerControls(enabled){
  owner=enabled
  for(const id of ['nav','add','sync'])$(id).hidden=!enabled
  $('mode').textContent=enabled?'Account ▾':'Owner sign-in'
  $('mode').onclick=enabled?account:()=>location.assign('/cloud/login')
  $('mode').hidden=false
}
async function visitor(){
  ownerControls(false)
  mine=[];pcs.splice(2)
  if(box.open)box.close()
  box.innerHTML=''
  $('notice').textContent=''
  $('app').innerHTML='<p>Loading showcase…</p>'
  try{
    const result=await cloudRequest('/showcase/library')
    renderShowcase(result.cards)
  }catch{
    $('app').innerHTML='<p>Unable to load the showcase.</p><button onclick="location.reload()">Retry</button>'
  }
}
function applySnapshot(snapshot){
  if(!Number.isSafeInteger(snapshot.revision)||!Array.isArray(snapshot.cards))throw Error()
  mine=displayCards(snapshot.cards)
  pcs.splice(2,Infinity,...(snapshot.players||[]))
  if(group&&!pcs.includes(group)&&page==='My PCs')group=''
  revision=snapshot.revision
  ownerControls(true)
  statusText('Saved to cloud ✓')
  $('notice').textContent=''
  render()
}
async function bootVault(){
  if(new URLSearchParams(location.search).has('showcase'))return visitor()
  try{
    const session=await cloudRequest('/cloud/session')
    if(!session.owner)return visitor()
    applySnapshot(await cloudRequest('/cloud/library'))
  }catch(err){
    if([401,403].includes(err.status))return visitor()
    $('app').innerHTML='<p>Could not load your library. Your saved cards are unchanged.</p><button onclick="location.reload()">Retry</button> <a href="?showcase">View showcase</a>'
  }
}
async function refreshVault(){
  if(!owner||saving||refreshing||document.hidden)return
  refreshing=true
  try{
    const current=revision
    if(box.open){await cloudRequest('/cloud/session');return}
    const snapshot=await cloudRequest('/cloud/library?since='+current)
    if(!saving&&!box.open&&revision===current&&current!==snapshot.revision)applySnapshot(snapshot)
    else if(!saving&&current===snapshot.revision)statusText('Saved to cloud ✓')
  }catch(err){
    if([401,403].includes(err.status)&&!saving)await visitor()
    else statusText('Refresh failed')
  }finally{refreshing=false}
}
async function cloudSave(next,again,players=pcs.slice(2)){
  if(!owner||saving)return
  saving=true
  statusText('Saving…')
  const error=(box.open&&($('pcError')||$('error')))||$('notice')
  error.textContent=''
  box.inert=true
  box.oncancel=e=>e.preventDefault()
  let saved=false
  try{
    const {records,files}=await prepareCards(next)
    const body=JSON.stringify({revision,cards:records,players})
    if(new Blob([body]).size>1990000)throw Object.assign(Error(),{status:413})
    for(const [id,file] of files){
      await cloudRequest('/cloud/photos/'+id,{method:'PUT',headers:{'Content-Type':'image/jpeg'},body:file})
    }
    const result=await cloudRequest('/cloud/library',{method:'PUT',headers:{'Content-Type':'application/json'},body})
    if(result.revision!==revision+1)throw Error()
    revision=result.revision
    mine=displayCards(records)
    pcs.splice(2,Infinity,...players)
    saved=true
  }catch(err){
    statusText('Save unconfirmed')
    error.textContent=err.status===409?'Another device changed this collection. Reload before trying again.':
      err.status===413?'Card data exceeds the 1.99 MB limit or the photo is too large.':
      err.status===507?'Photo storage limit reached.':
      [401,403].includes(err.status)?'Sign in again in another tab, then retry.':'Could not confirm this save. Check your connection and reload to verify.'
    if([401,403].includes(err.status))error.insertAdjacentHTML('beforeend',' <a target="_blank" rel="noopener" href="/cloud/login">Sign in</a>')
  }finally{
    saving=false;box.inert=false;box.oncancel=null
  }
  if(saved){
    if(again)again.previousPair=box.querySelector('#entry')?.pairId
    box.close();$('notice').textContent='';statusText('Saved to cloud ✓');render()
    if(again)edit(-1,again)
  }
  return saved
}

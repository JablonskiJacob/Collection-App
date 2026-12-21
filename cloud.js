// Manual, whole-library transfers only. A session check never reads private records.
function openCloud(){
  box.innerHTML=`<section class="cloud-panel">
    <div class="row"><h2>Cloud library</h2><button id="cloudClose" aria-label="Close" class="end">×</button></div>
    <p>Sync cards and front photos manually. Custom covers stay on this device. Front photos are stored privately in R2. Replacing a library keeps previously uploaded photos in storage.</p>
    <div id="cloudStatus" role="status">Checking owner sign-in…</div>
    <div id="cloudActions" class="row"></div>
    <p id="error" role="alert"></p>
  </section>`
  const panel=box.querySelector('.cloud-panel')
  const status=$('cloudStatus'), actions=$('cloudActions'), error=$('error'), close=$('cloudClose')
  const active=()=>box.open && panel.isConnected
  close.onclick=()=>box.close()
  box.showModal()
  box.scrollTop=0

  function button(title,run,primary=false){
    const btn=document.createElement('button')
    btn.textContent=title
    if(primary)btn.className='primary'
    btn.onclick=run
    actions.append(btn)
  }
  function login(){
    status.textContent='Sign in as the owner to access your cloud library.'
    actions.replaceChildren()
    button('Owner sign-in',()=>location.assign('/cloud/login'),true)
  }
  async function endpoint(path,options={},binary=false){
    const response=await fetch('/cloud/'+path,{
      cache:'no-store',credentials:'same-origin',redirect:'manual',...options
    })
    // Access redirects signed-out requests to a different origin. Never forward uploads there.
    if(response.type==='opaqueredirect'||(response.status>=300&&response.status<400)){
      throw Object.assign(new Error('Sign-in required'),{status:401})
    }
    if(!response.ok)throw Object.assign(new Error(),{status:response.status})
    return binary?response.blob():response.json()
  }
  function fail(err,upload=false){
    if(!active())return
    if([401,403].includes(err.status)){login();return}
    actions.replaceChildren()
    status.textContent=err.status===409||err.status===412
      ? 'The cloud library changed. Review the latest copy before trying again.'
      : err.status===507 ? 'Vault’s 5 GB photo limit has been reached.'
      : err.status===413 ? 'The card data or a photo exceeds the upload limit.'
      : upload ? 'Upload could not be confirmed. Check the cloud copy before retrying.'
      : 'Cloud access is unavailable. Your local collection is unchanged.'
    button('Check connection',connect)
    if(!err.status&&!upload)button('Owner sign-in',()=>location.assign('/cloud/login'))
  }
  async function connect(){
    actions.replaceChildren()
    error.textContent=''
    status.textContent='Checking owner sign-in…'
    try{
      const session=await endpoint('session')
      if(!active())return
      if(session?.owner!==true)return login()
      if(demo){
        status.textContent='Owner signed in. Switch to My cards to manage your private library.'
        button('Switch to My cards',()=>{switchMode(false);openCloud()},true)
        return
      }
      status.textContent='Owner signed in. Compare both copies before choosing which one to keep.'
      button('Compare copies',compare,true)
    }catch(err){fail(err)}
  }
  const validate=cards=>rosterBackup.parse(rosterBackup.backup(cards))
  const summary=cards=>cards.length+' records · '+cards.filter(c=>c.image||c.photoId).length+' photos'
  async function compare(){
    if(!active()||demo||saving)return
    const local=mine
    actions.replaceChildren()
    status.textContent='Reading cloud copy…'
    try{
      const remote=await endpoint('library')
      if(!active()||demo||mine!==local)return
      if(remote.revision===undefined)throw Error()
      const files=new Map()
      async function encode(cards){
        const records=[]
        for(const c of cards){
          if(!c.image){records.push(c);continue}
          const {image,...record}=c
          const file=await (await fetch(image)).blob()
          const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
          record.photoId=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
          files.set(record.photoId,{file,image})
          records.push(record)
        }
        return records
      }
      const outgoing=await encode(validate(local))
      const remoteIds=new Set()
      const incoming=remote.cards.map(c=>{
        if(c.photoId!==undefined){
          if(!/^[a-f0-9]{64}$/.test(c.photoId)||c.image)throw Error()
          remoteIds.add(c.photoId)
        }
        return c
      })
      if(!active())return
      const comparable=cards=>cards.map(c=>({...c,image:c.photoId||c.image}))
      const changes=rosterBackup.additions(comparable(outgoing),comparable(incoming)).length
      const localChanges=rosterBackup.additions(comparable(incoming),comparable(outgoing)).length
      status.textContent='This browser · '+summary(outgoing)+'\nCloud · '+summary(incoming)
      if(!changes&&!localChanges){
        status.textContent+='\nBoth copies match.'
        return
      }
      status.textContent+='\nDifferent or new records · '+localChanges+' local, '+changes+' cloud'
      const ready=()=>active()&&!demo&&!saving&&mine===local
      const payload=JSON.stringify({cards:outgoing,revision:remote.revision})
      const bytes=new Blob([payload]).size
      status.textContent+='\nCard data excluding photos · '+(bytes/1e6).toFixed(2)+' MB'
      if(bytes>1990000)error.textContent='Card data exceeds 1.99 MB. Keep a local JSON backup.'
      else if(outgoing.length)button('Upload to cloud',async()=>{
        if(!ready()||!confirm('Replace the cloud library ('+summary(incoming)+') with this browser’s copy ('+summary(outgoing)+')? Cloud-only records will be lost.'))return
        actions.replaceChildren()
        status.textContent='Uploading…'
        close.disabled=true
        const prevent=e=>e.preventDefault()
        box.addEventListener('cancel',prevent)
        try{
          const needed=[...files].filter(([id])=>!remoteIds.has(id))
          let done=0
          for(const [id,{file}] of needed){
            status.textContent='Uploading photo '+(++done)+' of '+needed.length+'…'
            await endpoint('photos/'+id,{method:'PUT',headers:{'Content-Type':'image/jpeg'},body:file})
          }
          const result=await endpoint('library',{method:'PUT',headers:{'Content-Type':'application/json'},body:payload})
          if(result.revision===undefined)throw Error()
          status.textContent='Cloud copy updated. '+summary(outgoing)
        }catch(err){fail(err,true)}
        finally{close.disabled=false;box.removeEventListener('cancel',prevent)}
      },true)
      if(incoming.length)button('Download to browser',async()=>{
        if(!ready()||!confirm('Replace this browser’s library ('+summary(outgoing)+') with the cloud copy ('+summary(incoming)+')? Local-only records will be lost. Only continue on a trusted device. Cards stay here after sign-out.'))return
        actions.replaceChildren()
        try{
          const restored=[]
          for(const {photoId,...record} of incoming){
            if(!ready())return
            if(photoId){
              if(!files.has(photoId)){
                status.textContent='Downloading photos for card '+(restored.length+1)+' of '+incoming.length+'…'
                const blob=await endpoint('photos/'+photoId,{},true)
                const image=await new Promise((resolve,reject)=>{
                  const reader=new FileReader()
                  reader.onload=()=>resolve(reader.result)
                  reader.onerror=reject
                  reader.readAsDataURL(blob)
                })
                files.set(photoId,{image})
              }
              record.image=files.get(photoId).image
            }
            restored.push(record)
          }
          if(ready())save(validate(restored))
        }catch(err){fail(err)}
      })
    }catch(err){fail(err)}
  }
  if(location.protocol==='file:'){
    status.textContent='Cloud sign-in needs the hosted site. You can still use local JSON backups.'
    return
  }
  connect()
}

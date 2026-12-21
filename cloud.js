// Manual, whole-library transfers only. A session check never reads private records.
function openCloud(){
  box.innerHTML=`<section class="cloud-panel">
    <div class="row"><h2>Cloud library</h2><button id="cloudClose" aria-label="Close" class="end">×</button></div>
    <p>Sync cards and front photos manually. Custom covers stay on this device. Keep uploads under 1.9 MB until R2 photo storage is available.</p>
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
  async function endpoint(path,options={}){
    const response=await fetch('/cloud/'+path,{
      cache:'no-store',credentials:'same-origin',redirect:'manual',...options
    })
    // Access redirects signed-out requests to a different origin. Never forward uploads there.
    if(response.type==='opaqueredirect'||(response.status>=300&&response.status<400)){
      throw Object.assign(new Error('Sign-in required'),{status:401})
    }
    if(!response.ok)throw Object.assign(new Error(),{status:response.status})
    return response.json()
  }
  function fail(err,upload=false){
    if(!active())return
    if([401,403].includes(err.status)){login();return}
    actions.replaceChildren()
    status.textContent=err.status===409||err.status===412
      ? 'The cloud library changed. Review the latest copy before trying again.'
      : err.status===413 ? 'Upload too large. Keep the library under 1.9 MB including photos.'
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
  const summary=cards=>cards.length+' records · '+cards.filter(c=>c.image).length+' photos'
  async function compare(){
    if(!active()||demo||saving)return
    const local=mine
    actions.replaceChildren()
    status.textContent='Reading cloud copy…'
    try{
      const remote=await endpoint('library')
      if(!active()||demo||mine!==local)return
      if(remote.revision===undefined)throw Error()
      const incoming=validate(remote.cards)
      const outgoing=validate(local)
      const changes=rosterBackup.additions(outgoing,incoming).length
      const localChanges=rosterBackup.additions(incoming,outgoing).length
      status.textContent='This browser · '+summary(outgoing)+'\nCloud · '+summary(incoming)
      if(!changes&&!localChanges){
        status.textContent+='\nBoth copies match.'
        return
      }
      status.textContent+='\nDifferent or new records · '+localChanges+' local, '+changes+' cloud'
      const ready=()=>active()&&!demo&&!saving&&mine===local
      const payload=JSON.stringify({cards:outgoing,revision:remote.revision})
      const bytes=new Blob([payload]).size
      status.textContent+='\nLocal upload size · '+(bytes/1e6).toFixed(2)+' MB'
      if(bytes>1990000)error.textContent='Upload too large. Use a local JSON backup until R2 storage is available.'
      else if(outgoing.length)button('Upload to cloud',async()=>{
        if(!ready()||!confirm('Replace the cloud library ('+summary(incoming)+') with this browser’s copy ('+summary(outgoing)+')? Cloud-only records will be lost.'))return
        actions.replaceChildren()
        status.textContent='Uploading…'
        close.disabled=true
        const prevent=e=>e.preventDefault()
        box.addEventListener('cancel',prevent)
        try{
          const result=await endpoint('library',{method:'PUT',headers:{'Content-Type':'application/json'},body:payload})
          if(result.revision===undefined)throw Error()
          status.textContent='Cloud copy updated. '+summary(outgoing)
        }catch(err){fail(err,true)}
        finally{close.disabled=false;box.removeEventListener('cancel',prevent)}
      },true)
      if(incoming.length)button('Download to browser',()=>{
        if(!ready()||!confirm('Replace this browser’s library ('+summary(outgoing)+') with the cloud copy ('+summary(incoming)+')? Local-only records will be lost. Only continue on a trusted device. Cards stay here after sign-out.'))return
        save(incoming)
      })
    }catch(err){fail(err)}
  }
  if(location.protocol==='file:'){
    status.textContent='Cloud sign-in needs the hosted site. You can still use local JSON backups.'
    return
  }
  connect()
}

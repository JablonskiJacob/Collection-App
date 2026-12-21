const rosterBackup = (() => {
  const textFields = ['player','sport','team','school','league','year','maker','product','kind','insert','parallel','number','price']
  const keys = [...textFields, 'tags', 'qty', 'image']
  function validate(card,index){
    const invalid=()=>{throw Error('Record '+(index+1)+' is invalid. No cards were imported.')}
    if(!card||typeof card!=='object'||Array.isArray(card)||Object.keys(card).some(k=>!keys.includes(k)))invalid()
    for(const key of textFields){
      if(key in card && (typeof card[key]!=='string'||card[key].length>20000))invalid()
    }
    if(!card.player?.trim()||!sports.includes(card.sport)||!Number.isSafeInteger(card.qty)||card.qty<1)invalid()
    if(card.kind!==undefined&&!['Base','Insert'].includes(card.kind))invalid()
    if(card.price && (!Number.isFinite(Number(card.price))||Number(card.price)<0))invalid()
    if(!Array.isArray(card.tags)||card.tags.length>types.length||card.tags.some(tag=>!types.includes(tag)))invalid()
    if(card.image!==undefined){
      const image=card.image
      if(typeof image!=='string'||!image.startsWith('data:image/jpeg;base64,/9j/')||image.length>16000000)invalid()
      const encoded=image.slice(23)
      if(encoded.length%4||!/^[A-Za-z0-9+/]+=*$/.test(encoded)||encoded.endsWith('==='))invalid()
    }
    return card
  }
  function parse(raw){
    let backup
    try{backup=JSON.parse(raw)}catch{throw Error('Could not read JSON. Choose a Roster backup.')}
    if(backup?.format!=='roster.cards'||backup.version!==1||!Array.isArray(backup.cards))throw Error('Choose a version 1 Roster card backup.')
    return backup.cards.map(validate)
  }
  function backup(cards){
    return JSON.stringify({format:'roster.cards',version:1,created:new Date().toISOString(),cards})
  }
  // Keep separately saved copies. On a second import, skip the same number of exact matches.
  function additions(existing,incoming){
    const counts=new Map()
    const key=c=>JSON.stringify(keys.map(k=>k==='tags'?[...c.tags].sort():c[k]))
    for(const c of existing){
      const id=key(c)
      counts.set(id,(counts.get(id)||0)+1)
    }
    return incoming.filter(c=>{
      const id=key(c)
      if(!counts.get(id))return true
      counts.set(id,counts.get(id)-1)
      return false
    })
  }
  function csv(cards){
    const fields=[...textFields,'tags','qty']
    const cell=value=>{
      const s=String(value??'').replace(/[\x00-\x1f\x7f]/g,' ')
      const safe=/^[\s\u200B-\u200F\uFEFF]*[=+@\-＝＋＠－]/u.test(s)?"'"+s:s
      return '"'+safe.replaceAll('"','""')+'"'
    }
    const rows=cards.map(c=>fields.map(k=>cell(k==='tags'?c.tags.join(' | '):k==='kind'?kindOf(c):c[k])).join(','))
    return '\uFEFF'+[fields.join(','),...rows].join('\r\n')
  }
  return {parse,backup,additions,csv}
})()

function openBackup(){
  const snapshot=mine
  const total=snapshot.reduce((sum,c)=>sum+c.qty,0)
  box.innerHTML=`<div class=row><h2>Back up my cards</h2><button type=button class=end aria-label="Close" id=backupClose>×</button></div>
  <p>${total} cards · ${snapshot.length} records · ${snapshot.filter(c=>c.image).length} photos</p>
  <section class=panel>
    <b>Download a copy</b>
    <p>JSON includes your cards and front photos. CSV is for spreadsheets and leaves out photos. Custom collection covers stay in this browser.</p>
    <div class=row><button id=getJson class=primary>Save JSON</button><button id=getCsv>Export CSV</button></div>
  </section>
  <section class=panel style="margin-top:14px">
    <b>Import a Roster backup</b>
    <p>Existing records stay intact. Exact matches are skipped. Changed records, including different quantities, are added separately.</p>
    <label>Choose JSON file<input id=readBackup type=file accept=".json,application/json"></label>
    <p id=backupPreview role=status></p>
    <button id=importCards class=primary hidden>Import cards</button>
  </section><p role=alert id=error style="color:#ffc28d"></p>`
  const input=$('readBackup'), action=$('importCards'), preview=$('backupPreview'), issue=$('error')
  $('backupClose').onclick=()=>box.close()
  function download(ext){
    try{
      const json=ext==='json'
      const blob=new Blob([json?rosterBackup.backup(snapshot):rosterBackup.csv(snapshot)],{type:json?'application/json':'text/csv;charset=utf-8'})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='roster-cards-'+new Date().toISOString().slice(0,10)+'.'+ext
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    }catch{issue.textContent='This browser could not prepare the download. Check available memory.'}
  }
  $('getJson').onclick=()=>download('json')
  $('getCsv').onclick=()=>download('csv')
  let pending=[],revision=0
  input.onchange=async()=>{
    const file=input.files[0],token=++revision
    action.hidden=true
    pending=[]
    issue.textContent=''
    preview.textContent=''
    if(!file)return
    try{
      preview.textContent='Checking file…'
      const raw=await file.text()
      if(token!==revision||!input.isConnected)return
      const records=rosterBackup.parse(raw)
      pending=rosterBackup.additions(snapshot,records)
      preview.textContent=pending.length+' new records · '+(records.length-pending.length)+' identical records skipped'
      action.hidden=!pending.length
      action.textContent='Import '+pending.length+' records'
    }catch(error){
      preview.textContent=''
      issue.textContent=error.message||'Unable to open this file.'
    }
  }
  action.onclick=()=>{
    if(snapshot!==mine){issue.textContent='The collection changed. Reopen the backup window to try again.';return}
    if(!pending.length||!confirm('Add '+pending.length+' records to My cards? This keeps all existing records.'))return
    try{save([...pending,...snapshot])}catch{issue.textContent='Import failed. Your existing cards have not changed.'}
  }
  box.showModal()
  box.scrollTop=0
}

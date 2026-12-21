const rosterBackup = (() => {
  const textFields = ['player','sport','team','school','league','year','maker','product','kind','insert','parallel','number','price','purchasePrice']
  const keys = [...textFields, 'tags', 'qty', 'image', 'imageBack', 'hidden', 'featured']
  function validate(card,index){
    const invalid=()=>{throw Error('Record '+(index+1)+' is invalid. No cards were imported.')}
    if(!card||typeof card!=='object'||Array.isArray(card)||Object.keys(card).some(k=>!keys.includes(k)))invalid()
    for(const key of textFields){
      if(key in card && (typeof card[key]!=='string'||card[key].length>20000))invalid()
    }
    if(!card.player?.trim()||!sports.includes(card.sport)||!Number.isSafeInteger(card.qty)||card.qty<1)invalid()
    if(card.kind!==undefined&&!['Base','Insert'].includes(card.kind))invalid()
    if(card.hidden!==undefined&&typeof card.hidden!=='boolean')invalid()
    for(const value of [card.price,card.purchasePrice])if(value&&(!Number.isFinite(Number(value))||Number(value)<0))invalid()
    if(!Array.isArray(card.tags)||card.tags.length>types.length||card.tags.some(tag=>!types.includes(tag)))invalid()
    if(card.featured!==undefined&&typeof card.featured!=='boolean')invalid()
    if(card.hidden&&card.featured)card.featured=false
    for(const image of [card.image,card.imageBack]){
      if(image===undefined)continue
      if(typeof image!=='string'||!image.startsWith('data:image/jpeg;base64,/9j/')||image.length>16000000)invalid()
      const encoded=image.slice(23)
      if(encoded.length%4||!/^[A-Za-z0-9+/]+=*$/.test(encoded)||encoded.endsWith('==='))invalid()
    }
    return card
  }
  function parse(raw){
    let backup
    try{backup=JSON.parse(raw)}catch{throw Error('Could not read JSON. Choose a Vault backup.')}
    if(backup?.format!=='roster.cards'||backup.version!==1||!Array.isArray(backup.cards))throw Error('Choose a version 1 Vault card backup.')
    return backup.cards.map(validate)
  }
  function backup(cards){
    return JSON.stringify({format:'roster.cards',version:1,created:new Date().toISOString(),cards:cards.map(({id,...record})=>record)})
  }
  // Keep separately saved copies. On a second import, skip the same number of exact matches.
  function additions(existing,incoming){
    const counts=new Map()
    const key=c=>JSON.stringify(keys.map(k=>['hidden','featured'].includes(k)?!!c[k]:k==='tags'?[...c.tags].sort():c[k]??''))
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
    const fields=[...textFields,'tags','qty','hidden','featured']
    const cell=value=>{
      const s=String(value??'').replace(/[\x00-\x1f\x7f]/g,' ')
      const safe=/^[\s\u200B-\u200F\uFEFF]*[=+@\-＝＋＠－]/u.test(s)?"'"+s:s
      return '"'+safe.replaceAll('"','""')+'"'
    }
    const rows=cards.map(c=>fields.map(k=>cell(['hidden','featured'].includes(k)?!!c[k]:k==='tags'?c.tags.join(' | '):k==='kind'?kindOf(c):c[k])).join(','))
    return '\uFEFF'+[fields.join(','),...rows].join('\r\n')
  }
  return {parse,backup,additions,csv}
})()

function openBackup(){
  const snapshot=mine
  const total=snapshot.reduce((sum,c)=>sum+c.qty,0)
  box.innerHTML=`<div class=row><h2>Back up my cards</h2><button type=button class=end aria-label="Close" id=backupClose>×</button></div>
  <p>${total} cards · ${snapshot.length} records · ${snapshot.reduce((n,c)=>n+Number(!!c.image)+Number(!!c.imageBack),0)} photos</p>
  <section class=panel>
    <b>Download a copy</b>
    <p>Both files include private prices and hidden cards. JSON includes front and back photos. CSV leaves out photos. Custom collection covers stay in this browser.</p>
    <div class=row><button id=getJson class=primary>Save JSON</button><button id=getCsv>Export CSV</button></div>
  </section>
  <section class=panel style="margin-top:14px">
    <b>Import a Vault backup</b>
    <p>Imported cards are public unless marked hidden in the backup. Existing records stay intact. Exact matches are skipped. Different quantities or visibility settings create separate entries. Older backups without visibility settings import as public.</p>
    <label>Choose JSON file<input id=readBackup type=file accept=".json,application/json"></label>
    <label><input type=checkbox id=privateImport style="width:auto"> Keep every imported card hidden</label><p id=backupPreview role=status></p>
    <button id=importCards class=primary hidden>Import cards</button>
  </section><p role=alert id=error style="color:#ffc28d"></p>`
  const input=$('readBackup'), action=$('importCards'), preview=$('backupPreview'), issue=$('error')
  $('backupClose').onclick=()=>box.close()
  async function download(ext){
    const report=$('backupPreview')
    try{
      const json=ext==='json'
      if(json)report.textContent='Preparing photos for download…'
      const blob=new Blob([json?rosterBackup.backup(await portableCards(snapshot)):rosterBackup.csv(snapshot)],{type:json?'application/json':'text/csv;charset=utf-8'})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='vault-cards-'+new Date().toISOString().slice(0,10)+'.'+ext
      if(!report.isConnected){URL.revokeObjectURL(link.href);return}
      link.click()
      report.textContent='Backup prepared. Keep the file private.'
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    }catch{issue.textContent='Could not prepare the backup. Check sign-in and photo access.'}
  }
  $('getJson').onclick=()=>download('json')
  $('getCsv').onclick=()=>download('csv')
  let pending=[],revision=0
  const privateImport=$('privateImport')
  privateImport.onchange=()=>input.onchange()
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
      if(privateImport.checked)for(const card of records){card.hidden=true;card.featured=false}
      const local=await portableCards(snapshot)
      if(token!==revision||!input.isConnected)return
      pending=rosterBackup.additions(local,records)
      preview.textContent=pending.length+' new records · '+(records.length-pending.length)+' identical records skipped · '+pending.filter(c=>!c.hidden).length+' public'
      action.hidden=!pending.length
      action.textContent='Import '+pending.length+' records'
    }catch(error){
      preview.textContent=''
      issue.textContent=error.message||'Unable to open this file.'
    }
  }
  action.onclick=()=>{
    if(snapshot!==mine){issue.textContent='The collection changed. Reopen the backup window to try again.';return}
    if(!pending.length||!confirm('Add '+pending.length+' records to My cards? '+pending.filter(c=>!c.hidden).length+' will be public, including photos. This keeps all existing records.'))return
    try{save([...pending,...snapshot])}catch{issue.textContent='Import failed. Your existing cards have not changed.'}
  }
  box.showModal()
  box.scrollTop=0
}

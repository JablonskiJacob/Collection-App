function normalizedNumber(number){
  return norm(number).replace(/^#\s*/,'')
}
function suggestedEntries(el){
  const name=norm(el.player.value)
  if(!name)return []
  const keys=['sport','league','maker','product','year','number','insert']
  return [...maddyCards,...jacyCards].filter(card=>norm(card.player)===name&&keys.every(k=>{
    const input=el[k]
    if(input.disabled||!norm(input.value))return true
    if(k==='number')return card.numberUnverified||normalizedNumber(card.number)===normalizedNumber(input.value)
    if(k==='year')return norm(card.year).slice(0,4)===norm(input.value).slice(0,4)
    return norm(card[k])===norm(input.value)
  }))
}
function lookupCard(form,player){
  let el=form?.elements
  const cards=player?pcChecklist(player):[...(globalThis.maddyCards||[]),...(globalThis.jacyCards||[])]
  const matches=el?suggestedEntries(el):[]
  let filtered=matches.length>0
  const lookup=document.createElement('dialog')
  lookup.className='lookup-dialog'
  lookup.innerHTML=`<div class=row><h2>${player?esc(player):'Card lookup'}</h2><button class=end type=button aria-label="Close">×</button></div>
    <p>Search selected Maddy Siegrist and Jacy Sheldon cards by year, series or card number. Pick one to fill in the form.</p>
    <div class=row><input type=search aria-label="Search PC checklist" placeholder="Player, season, series or card number"><select aria-label="Ownership"><option>All cards</option><option>Missing</option><option>Owned</option></select></div>
    <div class="match-switch"></div><div class="matches"></div>`
  document.body.append(lookup)
  const search=lookup.querySelector('input')
  const results=lookup.querySelector('.matches')
  lookup.querySelector('button').onclick=()=>lookup.close()
  lookup.onclose=()=>lookup.remove()
  const ownership=lookup.querySelector('select')
  ownership.onchange=draw
  if(!filtered&&el&&cards.some(c=>norm(c.player)===norm(el.player.value)))search.value=el.player.value
  function draw(){
    const switcher=lookup.querySelector('.match-switch')
    if(matches.length){
      switcher.innerHTML='<button type=button>'+ (filtered?'Search all entries':'Show '+matches.length+' matching entries')+'</button>'
      switcher.querySelector('button').onclick=()=>{filtered=!filtered;search.value='';draw();search.focus()}
    }
    const words=norm(search.value).split(/\s+/)
    const shown=(filtered?matches:cards).filter(c=>{
      if(ownership.selectedIndex===1&&ownedCopies(c)>0)return false
      if(ownership.selectedIndex===2&&ownedCopies(c)===0)return false
      const text=norm([c.player,c.year,c.league,c.team,c.product,c.maker,c.kind,c.insert,'#'+c.number,...c.tags,c.tags.includes('Rookie')?'RC':''].join(' '))
      return words.every(w=>text.includes(w))
    })
    results.innerHTML=shown.map(c=>{
      const copies=ownedCopies(c)
      return `<div class=result><button type=button class="${copies?'owned':''}" data-row="${cards.indexOf(c)}">
        <b>${esc(c.player)} · ${c.numberUnverified?'Check printed number':'#'+esc(c.number)}</b>
        <small>${esc([c.year,c.maker,c.product].join(' '))}</small>
        <small>${esc([c.insert||c.kind,...c.tags.filter(t=>t!=='Insert'),copies?copies+' owned across finishes':''].filter(Boolean).join(' · '))}</small>
        </button><a href="${esc(c.source)}" target="_blank" rel="noopener noreferrer">Source ↗</a></div>`
    }).join('')||'<p>No checklist match. Clear the search or close this window to enter any card manually.</p>'
  }
  search.oninput=draw
  results.onclick=e=>{
    const button=e.target.closest('[data-row]')
    if(!button)return
    const card=cards[button.dataset.row]
    if(!form){
      lookup.close()
      edit(-1)
      form=$('entry')
      el=form.elements
    }
    const keepFinish=matches.includes(card)&&el.variant.checked
    const printedNumber=matches.includes(card)?el.number.value:''
    for(const k of [...productKeys,'player','team','school','number','insert','kind'])el[k].value=card[k]||''
    if(card.numberUnverified)el.number.value=printedNumber
    if(!keepFinish){el.variant.checked=card.tags.includes('Parallel');el.parallel.value=card.parallel||''}
    for(const flag of form.querySelectorAll('[name=tags]'))flag.checked=card.tags.includes(flag.value)
    form.dispatchEvent(new Event('change'))
    if(lookup.open)lookup.close()
    el.number.focus()
    el.number.select()
  }
  draw();lookup.showModal();search.select()
}
function pcChecklist(name){
  return [...maddyCards,...jacyCards].filter(c=>c.player===name)
}
function ownedCopies(card){
  return count(mine.filter(x=>[...productKeys,'player','number','insert'].every(k=>k==='number'?card.numberUnverified||normalizedNumber(card[k])===normalizedNumber(x[k]):norm(card[k])===norm(x[k]))&&kindOf(card)===kindOf(x)))
}
function checklistStrip(){
  if(demo)return ''
  const rows=pcChecklist(group)
  if(!rows.length)return ''
  const total=rows.filter(c=>ownedCopies(c)>0).length
  return `<div class="row tracker">
    <div><b>PC checklist</b><small>${total} of ${rows.length} selected cards owned · Any finish counts</small></div>
    <progress aria-label="Selected cards owned" value="${total}" max="${rows.length}"></progress>
    <button onclick="lookupCard(null,group)">View checklist ↗</button>
  </div>`
}

function stockLookup(form,receive){
 const panel=document.createElement('details')
 panel.className='stock'
 panel.innerHTML=`<summary>Find a stock photo</summary>
 <p>Check the card number and finish before choosing a photo. Search links open in a new tab.</p>
 <input type=search aria-label="Photo search" placeholder="Enter player or set">
 <nav aria-label="Stock photo sources"></nav>
 <label>Use image for <select><option value=front>Front</option><option value=back>Back</option></select></label>
 <button type=button>Paste copied image</button>
 <p role=status>Copy an image you have permission to use, then paste here or press Ctrl+V. You can also drop an image file here.</p>`
 form.querySelector('.photo-pair').before(panel)
 const input=panel.querySelector('input'),nav=panel.querySelector('nav'),side=panel.querySelector('select'),status=panel.querySelector('[role=status]')
 function links(){
   const q=input.value.trim()
   nav.replaceChildren()
   if(!q)return
   const term=encodeURIComponent(q)
   const sources=[['Google Images','https://www.google.com/search?udm=2&q='+term],['eBay','https://www.ebay.com/sch/i.html?_nkw='+term],['COMC','https://www.comc.com/Cards,='+term]]
   if(/2024.*prizm.*maddy siegrist #94 pulsar/i.test(q))sources.unshift(['Maddy #94 listing','https://www.ebay.com/itm/257761707969'])
   for(const [name,url] of sources){
     const a=document.createElement('a')
     a.textContent=name;a.href=url;a.target='_blank';a.rel='noopener noreferrer'
     nav.append(a)
   }
 }
 function refresh(){
   const data=new FormData(form),c=Object.fromEntries(data)
   classify(c,data)
   input.value=[c.year,c.maker,c.product,c.league,c.player,c.number&&'#'+normalizedNumber(c.number),c.insert,parallelLabel(c),...c.tags.filter(t=>/auto|rookie|relic|patch/i.test(t)),side.value==='back'?'card back':''].filter(Boolean).join(' ')
   links()
 }
 panel.ontoggle=()=>{if(panel.open)refresh()}
 form.addEventListener('change',e=>{if(panel.open&&(e.target===form||e.target.name))refresh()})
 side.onchange=refresh
 input.oninput=links
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();nav.querySelector('a')?.click()}}
 let busy=false
 async function paste(file){
   if(busy)return
   if(!file?.type.startsWith('image/')){status.textContent='Copy the image itself, or drop a photo file here.';return}
   const slot=side.value
   busy=true
   status.textContent='Preparing preview…'
   try{
     const src=await resizePhoto(file)
     if(!form.isConnected)return
     const prior=form.querySelector(slot==='front'?'.thumb img':'.backthumb img')
     if(prior&&!confirm('Replace the '+slot+' photo in this draft?')){status.textContent='Current photo kept.';return}
     receive(slot,src,'Stock photo')
     form.querySelector('.photo-pair').scrollIntoView?.({block:'center'})
     status.textContent='Added to the '+slot+' preview. Save the card to keep it.'
   }catch{status.textContent='Could not read that image. Try a JPEG or PNG.'}
   finally{busy=false}
 }
 form.addEventListener('paste',e=>{
   if(!panel.open||!e.clipboardData?.files.length)return
   e.preventDefault()
   paste(e.clipboardData.files[0])
 })
 panel.ondragover=e=>e.preventDefault()
 panel.ondrop=e=>{e.preventDefault();paste(e.dataTransfer.files[0])}
 panel.querySelector(':scope > button').onclick=async()=>{
   try{
     for(const item of await navigator.clipboard.read()){
       const type=item.types.find(t=>t.startsWith('image/'))
       if(type)return paste(await item.getType(type))
     }
     paste(null)
   }catch{status.textContent='Press Ctrl+V (Mac ⌘V) or drop an image file here.'}
 }
}


function photoFit(form,card){
 const thumb=form.querySelector('.thumb')
 const panel=document.createElement('div')
 panel.className='photo-fit'
 panel.innerHTML='<label for="binderScale">Front · Binder zoom <output></output></label><button type="button">Reset</button><input id="binderScale" type="range" min="100" max="200" name="photoZoom">'
 const slider=panel.querySelector('input')
 slider.value=Math.round(zoomFor(card)*100)
 function update(){
   panel.hidden=!thumb.querySelector('img')
   slider.disabled=panel.hidden
   thumb.style.setProperty('--fit',slider.value/100)
   panel.querySelector('output').value=slider.value+'%'
   panel.querySelector('button').disabled=slider.value==='100'
 }
 slider.oninput=e=>{e?.stopPropagation();update()}
 slider.onchange=e=>e.stopPropagation()
 panel.querySelector('button').onclick=()=>{slider.value='100';update()}
 new MutationObserver(update).observe(thumb,{childList:true})
 form.querySelector('.photo-pair').after(panel)
 update()
}

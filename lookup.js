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

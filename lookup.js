function lookupCard(form,player){
  let el=form?.elements
  const cards=player?pcChecklist(player):[...(globalThis.maddyCards||[]),...(globalThis.jacyCards||[])]
  const lookup=document.createElement('dialog')
  lookup.className='lookup-dialog'
  lookup.innerHTML=`<div class=row><h2>${player?esc(player):'Find a PC card'}</h2><button class=end type=button aria-label="Close">×</button></div>
    <p>Selected checklist entries. Pick a card to fill the form, then check the finish and flags on your copy.</p>
    <div class=row><input type=search aria-label="Search PC checklist" placeholder="Player, season, series or card number"><select aria-label="Ownership"><option>All cards</option><option>Missing</option><option>Owned</option></select></div>
    <div class="matches"></div>`
  document.body.append(lookup)
  const search=lookup.querySelector('input')
  const results=lookup.querySelector('.matches')
  lookup.querySelector('button').onclick=()=>lookup.close()
  lookup.onclose=()=>lookup.remove()
  const ownership=lookup.querySelector('select')
  ownership.onchange=draw
  if(el&&cards.some(c=>norm(c.player)===norm(el.player.value)))search.value=el.player.value
  function draw(){
    const words=norm(search.value).split(/\s+/)
    const shown=cards.filter(c=>{
      if(ownership.selectedIndex===1&&ownedCopies(c)>0)return false
      if(ownership.selectedIndex===2&&ownedCopies(c)===0)return false
      const text=norm([c.player,c.year,c.league,c.team,c.product,c.maker,c.kind,c.insert,'#'+c.number,...c.tags,c.tags.includes('Rookie')?'RC':''].join(' '))
      return words.every(w=>text.includes(w))
    })
    results.innerHTML=shown.map(c=>{
      const copies=ownedCopies(c)
      return `<div class=result><button type=button class="${copies?'owned':''}" data-row="${cards.indexOf(c)}">
        <b>${esc(c.player)} · #${esc(c.number)}</b>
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
    for(const k of [...productKeys,'player','team','school','number','insert','kind','parallel'])el[k].value=card[k]||''
    el.variant.checked=card.tags.includes('Parallel')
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
  return count(mine.filter(x=>[...productKeys,'player','number','insert'].every(k=>norm(card[k])===norm(x[k]))&&kindOf(card)===kindOf(x)))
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

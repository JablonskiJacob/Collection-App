function renderShowcase(cards){
  const root=$('app')
  const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
  const params=new URLSearchParams(location.search)
  const target=params.has('showcase') && (params.has('card')?'card':params.has('player')?'player':'')
  const requested=target?params.get(target):''
  const sharedCard=target==='card'&&validId(requested)&&cards.find(c=>validId(c.id)&&norm(c.id)===norm(requested))
  const sharedPlayer=target==='player'&&cards.find(c=>norm(c.player)===norm(requested))?.player
  const missing=target&&!sharedCard&&!sharedPlayer
  function share(container,key,value){
    container.replaceChildren()
    container.hidden=!value
    if(!value)return
    const url=new URL(location.href)
    url.hash=''
    url.search='?showcase&'+key+'='+encodeURIComponent(value)
    const button=document.createElement('button')
    const message=document.createElement('span')
    message.setAttribute('role','status')
    button.textContent='Copy '+key+' link'
    container.append(button,message)
    button.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(url.href)
        message.textContent='Link copied'
      }catch{
        if(!button.isConnected)return
        const field=document.createElement('input')
        field.readOnly=true
        field.value=url.href
        field.setAttribute('aria-label','Public '+key+' link')
        message.textContent='Copy this link'
        message.append(field)
        field.focus()
        field.select()
      }
    }
  }
  const names=[...pcs,...teams].filter(name=>cards.some(c=>matches(c,name)))
  const line=values=>values.filter(v=>v!=null&&v!=='').map(esc).join(' · ')
  const title=c=>line([c.year,c.maker,c.product,c.number?'#'+c.number:''])
  const kind=c=>c.kind||(c.tags.includes('Insert')?'Insert':'Base')
  const badges=c=>[kind(c),...c.tags.filter(t=>!['Base','Insert'].includes(t))]
  const front=(c,eager=false)=>c.image?`<img loading="${eager?'eager':'lazy'}" decoding="async" alt="${esc(c.player)} card front" src="${esc(c.image)}">`:art(c)
  const featured=cards.filter(c=>c.featured===true)
  const photographs=featured.filter(c=>c.image)
  const slides=photographs.length?photographs:cards.filter(c=>c.image)
  const players=[...new Set(cards.map(c=>c.player))].sort((a,b)=>a.localeCompare(b))
  const label=(n,word)=>n+' '+word+(n===1?'':'s')
  const options=values=>values.filter(Boolean).map(v=>`<option>${esc(v)}</option>`).join('')
  const sets=names.map(name=>({name,size:cards.filter(c=>matches(c,name)).length}))
  root.innerHTML=`<section class="showcase">
    <div class="sc-mast"><span class="tag">Public showcase</span>
    ${cards.length?`<small>${line([label(cards.length,'card'),label(players.length,'player'),label(cards.filter(c=>c.tags.includes('Rookie')).length,'rookie')])}</small>`:''}</div>
    ${missing?'<p class="sc-missing" role="status">This shared '+target+' is unavailable. You can still browse the public collection.</p>':''}
    <div id="scHero" class="sc-intro">
      <div><h1>Card collection</h1>${cards.length?'':'<p>No cards on display yet. Shared cards will appear here when published.</p>'}</div>
      <div class="sc-emblem" aria-hidden="true"><i></i><i></i><i>///</i></div>
    </div>
    ${!cards.length?'':`
    <div class="sc-tools" id="scTools">
      <input id="scQuery" type="search" aria-label="Search public cards" placeholder="Search player, team, year, set or #…">
      <select id="scPlayer" aria-label="Filter by player"><option value="">All players</option>${options(players)}</select>
      <select id="scSport" aria-label="Filter by sport"><option value="">All sports</option>${options([...new Set(cards.map(c=>c.sport))].sort())}</select>
      <select id="scType" aria-label="Filter by card type"><option value="">All types</option>${options([...new Set(cards.flatMap(badges))].sort())}</select>
    </div>
    <div class="sc-sets" aria-label="Collections" role="group">
      <button aria-pressed="true" data-set="">All cards</button>
      ${featured.length?`<button aria-pressed="false" data-set="Featured">★ Featured <small>${featured.length}</small></button>`:''}
      ${sets.map(s=>`<button aria-pressed="false" data-set="${esc(s.name)}">${esc(s.name)}${pcs.includes(s.name)?' PC':''} <small>${s.size}</small></button>`).join('')}
    </div>
    <div class="row"><h2 id="scHeading" tabindex="-1">All cards</h2><small id="scCount" aria-live="polite"></small><button class="plain end" id="scClear" hidden>Clear filters</button></div>
    <div class="sc-share" id="scSharePlayer" hidden></div>
    <div id="scGrid"></div><button id="scMore" hidden>Show more</button>`}
  </section>`
  if(!cards.length)return
  const query=$('scQuery'),sport=$('scSport'),type=$('scType'),grid=$('scGrid'),player=$('scPlayer')
  let group='',shown=36,results=[],linkPlayer=''
  function draw(){
    if(linkPlayer!==player.value){
      linkPlayer=player.value
      share($('scSharePlayer'),'player',linkPlayer)
    }
    const words=norm(query.value).split(/\s+/)
    results=cards.filter(c=>{
      if(group && (group==='Featured'?c.featured!==true:!matches(c,group)))return false
      if(player.value&&player.value!==c.player||sport.value&&sport.value!==c.sport||type.value&&!badges(c).includes(type.value))return false
      const searchable=norm([c.player,c.team,c.school,c.sport,c.league,c.year,c.maker,c.product,'#'+(c.number||''),c.insert,parallelLabel(c),...badges(c),c.tags.includes('Rookie')?'RC':''].join(' '))
      return words.every(word=>searchable.includes(word))
    })
    $('scHeading').textContent=group||player.value||'All cards'
    $('scCount').textContent=label(results.length,'card')
    $('scClear').hidden=!(group||player.value||query.value||sport.value||type.value)
    $('scMore').hidden=shown>=results.length
    grid.className=results.length?'sc-grid':'sc-empty'
    grid.innerHTML=results.length?results.slice(0,shown).map((c,i)=>`
      <button class="sc-card" data-card="${i}">
        <div class="sc-front" style="--fit:${zoomFor(c)}">${front(c)}${c.featured===true?'<span aria-label="Featured">★</span>':''}</div>
        <b>${esc(c.player)}</b><small>${title(c)}</small>
        <small>${line([c.insert||kind(c),parallelLabel(c),c.tags.includes('Rookie')?'RC':'',c.tags.includes('Autograph')?'Auto':''])}</small>
      </button>`).join(''):'<h2>No matching cards</h2><p>Try another search or clear the filters.</p>'
  }
  function filter(){shown=36;draw()}
  function select(name){
    group=name
    root.querySelectorAll('[data-set]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.set===name)))
    filter()
  }
  function focusPlayer(name){
    query.value=sport.value=type.value=''
    player.value=name
    select('')
    $('scHeading').focus({preventScroll:true})
    $('scTools').scrollIntoView?.({block:'start'})
  }
  root.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>select(b.dataset.set))
  query.oninput=player.onchange=sport.onchange=type.onchange=filter
  $('scClear').onclick=()=>{query.value=sport.value=type.value=player.value='';select('')}
  $('scMore').onclick=()=>{shown+=36;draw();grid.querySelectorAll('button')[shown-36]?.focus()}
  grid.onclick=e=>{
    const btn=e.target.closest('[data-card]')
    if(btn)details(results[Number(btn.dataset.card)])
  }
  function details(c){
    const dialog=$('box')
    dialog.innerHTML=`<article class="sc-detail">
      <div class="row"><span class="tag">${c.featured===true?'★ Featured':'Public showcase'}</span><button aria-label="Close" class="end" id="scClose">×</button></div>
      <div class="sc-focus" id="scFocus">${front(c,true)}</div>
      ${c.imageBack?'<button id="scFlip" aria-controls="scFocus">Show back ↻</button>':''}
      <small>${line([c.sport,c.league,c.team,c.school])}</small>
      <h2>${esc(c.player)}</h2><p>${title(c)}</p>
      <div class="sc-badges">${badges(c).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
      <p>${line([c.insert,parallelLabel(c)])}</p>
      <button id="scBrowse">View all cards by player →</button>
      <div id="scShareCard" class="sc-share" hidden></div>
    </article>`
    if(validId(c.id))share($('scShareCard'),'card',c.id)
    $('scClose').onclick=()=>dialog.close()
    $('scBrowse').onclick=()=>{dialog.close();focusPlayer(c.player)}
    if(c.imageBack){
      let back=false
      $('scFlip').onclick=()=>{
        back=!back
        $('scFocus').innerHTML=back?`<img src="${esc(c.imageBack)}" alt="${esc(c.player)} card back">`:front(c,true)
        $('scFlip').textContent=back?'Show front ↻':'Show back ↻'
      }
    }
    dialog.showModal()
    dialog.scrollTop=0
  }
  function spotlight(index,focus){
    const c=slides[index]
    const hero=$('scHero')
    hero.classList.add('sc-spotlight')
    hero.innerHTML=`
      <div class="sc-caption" aria-live="polite">
        <span class="tag">${c.featured===true?'★ Featured card':'In the collection'}</span>
        <h1>${esc(c.player)}</h1>
        <p>${title(c)}</p><small>${line([c.insert||kind(c),parallelLabel(c),c.team])}</small>
        <div class="sc-links"><button class="primary" id="scOpen">View card</button>
        <button id="scByPlayer">Explore player →</button></div>
      </div>
      <button class="sc-exhibit" id="scPhoto" aria-label="View ${esc(c.player)} card">${front(c,true)}</button>
      ${slides.length>1?`<div class="sc-pager"><button id="scPrev" aria-label="Previous photo">←</button>
        <small>${index+1} / ${slides.length}</small><button id="scNext" aria-label="Next photo">→</button></div>`:''}`
    $('scPhoto').onclick=$('scOpen').onclick=()=>details(c)
    $('scByPlayer').onclick=()=>focusPlayer(c.player)
    if(slides.length>1){
      $('scNext').onclick=()=>spotlight((index+1)%slides.length,'scNext')
      $('scPrev').onclick=()=>spotlight((index+slides.length-1)%slides.length,'scPrev')
      if(focus)$(focus).focus({preventScroll:true})
    }
  }
  if(slides.length)spotlight(0)
  if(sharedPlayer)focusPlayer(sharedPlayer)
  else draw()
  if(sharedCard)details(sharedCard)
}

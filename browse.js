function pcDialog(){
  const names=[...new Set(mine.map(c=>c.player))].sort()
  box.innerHTML=`<div class=row><h2>New player PC</h2><button class=end aria-label="Close" onclick="box.close()">×</button></div>
    <p>Matching cards appear here automatically, including cards you already own.</p>
    <form id="pcForm"><label>Player name<input maxlength=64 required name=player autocomplete=off placeholder="First and last name"></label>
    <div class="pcNames"></div><p role=alert id=pcError></p>
    <button class=primary>Create PC</button></form>`
  const f=$('pcForm'),input=f.elements.player
  function suggest(){
    const options=names.filter(n=>norm(n).includes(norm(input.value))&&!pcs.some(p=>norm(p)===norm(n))).slice(0,8)
    f.querySelector('.pcNames').innerHTML=options.map(n=>'<button type=button>'+esc(n)+'</button>').join('')
  }
  suggest()
  f.querySelector('.pcNames').onclick=e=>{if(e.target.tagName==='BUTTON'){input.value=e.target.textContent;suggest()}}
  input.oninput=suggest
  f.onsubmit=async e=>{
    e.preventDefault()
    const name=input.value.trim().replace(/\s+/g,' ')
    if(!name||[...pcs,...teams].some(n=>norm(n)===norm(name))){
      $('pcError').textContent='Enter a player name that isn’t already a collection.'
      return
    }
    const names=[...pcs.slice(2),name]
    if(hosted){if(!await cloudSave(mine,null,names))return}
    else localStorage.rosterPlayers=JSON.stringify(names)
    box.close();go('My PCs',name,true)
  }
  box.showModal()
}
async function removePC(){
  if(pcs.indexOf(group)<2||demo)return
  if(confirm('Remove this PC from your dashboard? All cards will stay in your collection.')){
    const names=pcs.slice(2).filter(p=>p!==group)
    if(hosted){if(!await cloudSave(mine,null,names))return}
    else localStorage.rosterPlayers=JSON.stringify(names)
    go('My PCs')
  }
}
function renderPCs(cards){
  return `<div class=row><h2>Personal collections</h2>${demo?'':'<button class="end plain" onclick="pcDialog()">＋ Player PC</button>'}</div>
  <div class=pcs>${pcs.map((name,i)=>{
    const subset=cards.filter(c=>matches(c,name))
    return `<div data-cover="${esc(name)}"><button class=hero style="--tone:${colors[i%colors.length]}" onclick="go('My PCs',pcs[${i}],true)">
      <span class=tag>PC / ${String(i+1).padStart(2,'0')}</span>
      <strong>${esc(name).replace(' ',' <br>')}</strong>
      ${count(subset)} cards &nbsp; · &nbsp; Open binder ↗
      ${shirt(name.split(' ').at(-1),[20,4][i]||'★',colors[i%colors.length])}</button></div>`
  }).join('')}</div>`
}
function browseTools(){
  return `<div class="row tools">
    <input type=search id=q placeholder="Search player, team, series or #…" aria-label="Search cards">
    <select id=s aria-label=Sport>${opts(['All sports',...sports])}</select>
    <select id=t aria-label="Card type">${opts(['All types','Base','Insert'])}</select>
    <select id=sort aria-label="Sort cards">${opts(['Recently added','Player A–Z','Newest season','Oldest season','Series & number','Most copies'])}</select>
    <button id=view>${binder?'Grid':'Binder'}</button>
  </div>
  <div class="row traits">${['Rookie','Autograph','Parallel','Memorabilia','Numbered','Other special','Duplicates','With photo','Featured','Hidden','Public'].map(t=>`<button aria-pressed="${traits.has(t)}" data-trait="${t}">${t}</button>`).join('')}
  <button class="plain end" id=clearFilters>Reset</button></div>
  <div id=results></div>`
}
function setupBrowse(){
  for(const k of ['q','s','t','sort']){
    const node=$(k)
    if(filters[k])node.value=filters[k]
    node.oninput=()=>{filters[k]=node.value;offset=0;list()}
  }
  for(const b of document.querySelectorAll('[data-trait]')){
    b.onclick=()=>{
      const key=b.dataset.trait
      if(traits.has(key))traits.delete(key)
      else traits.add(key)
      b.setAttribute('aria-pressed',traits.has(key));offset=0;list()
    }
  }
  $('clearFilters').onclick=()=>go(page,group,binder)
  $('view').onclick=()=>{binder=!binder;offset=0;$('view').textContent=binder?'Grid':'Binder';list()}
  list()
}
function filterCard(c){
  if(group&&!matches(c,group))return false
  if(page==='General'&&[...pcs,...teams].some(g=>matches(c,g)))return false
  if($('s').selectedIndex&&c.sport!==$('s').value)return false
  if($('t').selectedIndex&& !($('t').value==='Base'?!c.tags.includes('Insert'):c.tags.includes($('t').value)))return false
  for(const t of traits){
    if(t==='Hidden'?!c.hidden:t==='Public'?c.hidden:t==='Featured'?!c.featured:t==='Duplicates'?c.qty<2:t==='With photo'?!c.image:!c.tags.includes(t))return false
  }
  const search=norm([c.player,c.team,c.school,c.league,c.sport,c.maker,c.product,c.insert,parallelLabel(c),c.year,'#'+c.number,...c.tags,c.tags.includes('Rookie')?'RC':'',c.tags.includes('Autograph')?'Auto':'',c.tags.includes('Insert')?'':'Base'].join(' '))
  return norm($('q').value).split(/\s+/).every(word=>search.includes(word))
}
function orderCards(cards){
  const sort=$('sort')?.selectedIndex
  const compare=(a,b)=>String(a||'').localeCompare(String(b||''),undefined,{numeric:true,sensitivity:'base'})
  if(sort===1)cards.sort((a,b)=>compare(a.player,b.player))
  if(sort===2||sort===3)cards.sort((a,b)=>!a.year-!b.year||compare(a.year,b.year)*(sort===2?-1:1))
  if(sort===4)cards.sort((a,b)=>compare(a.product,b.product)||compare(a.number,b.number))
  if(sort===5)cards.sort((a,b)=>b.qty-a.qty)
  return cards
}

function dashboardStats(cards){
  const entries=[
    ['Total cards',count(cards),''],
    ['Public',cards.filter(c=>!c.hidden).length,'Public'],
    ['Hidden',cards.filter(c=>c.hidden).length,'Hidden'],
    ['Featured',cards.filter(c=>c.featured&&!c.hidden).length,'Featured'],
    ['Rookies',count(cards.filter(c=>c.tags.includes('Rookie'))),'Rookie'],
    ['Autographs',count(cards.filter(c=>c.tags.includes('Autograph'))),'Autograph']
  ]
  return `<section class=metrics aria-label="Collection totals">${entries.map(([title,n,key])=>
    `<button onclick="filterHome('${key}')"><small>${title}</small><b>${n.toLocaleString()}</b></button>`).join('')}</section>
    <div class="row overview-note"><small>${cards.length} listings · Public, hidden and featured totals count each listing once.</small>
    ${hosted?'<a href="?showcase" class=end target="_blank" rel=noopener>Preview showcase ↗</a>':''}</div>
    ${!cards.length&&hosted?`<div class="row firstCard"><div><b>Start your collection</b><small>Cards and both photos are public by default. Prices stay private.</small></div>
    <button class=end onclick="lookupCard(null,'Maddy Siegrist')">Find Maddy</button><button onclick="lookupCard(null,'Jacy Sheldon')">Find Jacy</button>
    <button class=primary onclick="edit(-1)">＋ Add card</button></div>`:''}`
}
function filterHome(key){
  page='All cards';filters={};group='';offset=0;binder=false;traits.clear()
  if(key)traits.add(key)
  render()
}

const catalog = {
  Basketball: globalThis.basketballCatalog || [],
  Football: globalThis.footballCatalog || [],
  Baseball: globalThis.baseballCatalog || [],
  Hockey: globalThis.hockeyCatalog || [],
  Other: []
}
const productKeys = ['sport','league','year','maker','product']
function kindOf(c){
  return c.kind || (c.tags?.includes('Insert') || (norm(c.insert)&&norm(c.insert)!=='base') ? 'Insert':'Base')
}
function sameCard(a,b){
  const identity = c=>[kindOf(c),...(c.tags||[]).filter(t=>!['Base','Insert'].includes(t)).sort()].join('|')
  return identity(a)===identity(b) && ['player',...productKeys,'insert','parallel','number'].every(k=>norm(a[k])===norm(b[k]))
}
function productRows(values,library){
  const saved=library.filter(c=>c.sport===values.sport&&c.product).map(c=>({
    maker:c.maker,product:c.product,leagues:c.league?[c.league]:[],inserts:[c.insert],parallels:[c.parallel],seasons:[c.year],saved:true
  }))
  const year=norm(values.year).slice(0,4)
  return [...(catalog[values.sport]||[]),...saved].map(r=>({...r,
    seasonMatch:!!year&&!!r.seasons?.some(s=>norm(s).slice(0,4)===year),
    leagueMatch:!norm(values.league)||!r.leagues.length||r.leagues.some(l=>(norm(l)===norm(values.league)||norm(l).startsWith(norm(values.league)+' '))),
    makerMatch:!norm(values.maker)||norm(values.maker)===norm(r.maker)
  })).sort((a,b)=>Number(b.seasonMatch)-Number(a.seasonMatch))
}
function guide(form,card,adding){
  const el=form.elements
  const values=()=>Object.fromEntries(productKeys.map(k=>[k,el[k].value]))
  const unique=items=>Array.from(new Map(items.filter(Boolean).map(v=>[norm(v),v])).values())
  const rows=()=>productRows(values(),mine)
  const matching=()=>rows().filter(r=>r.leagueMatch&&r.makerMatch&&norm(r.product)===norm(el.product.value))
  const menu=$('options')
  const controls=Array.from(form.querySelectorAll('[role=combobox]'))
  let active,index,choices=[]
  function suggestions(key,broad=false){
    const all=rows(), available=all.filter(r=>r.leagueMatch&&r.makerMatch)
    const used=mine.filter(c=>c.sport===el.sport.value).map(c=>c[key])
    let list=[]
    switch(key){
      case 'player': list=[...pcs,...mine.map(c=>c.player)];break
      case 'team': {
        const league=el.league.value.trim().toUpperCase()
        const options=league.startsWith('NCAA')?collegeSuggestions:teamsByLeague[league]||teamSuggestions[el.sport.value]||[]
        list=[...teams.filter(t=>options.includes(t)),...used,...options]
        break
      }
      case 'school': list=[...used,...teams.slice(4),'Villanova','Ohio State',...collegeSuggestions];break
      case 'league': list=all.flatMap(r=>r.leagues);break
      case 'maker': list=all.filter(r=>r.leagueMatch).map(r=>r.maker);break
      case 'year': list=[...used,...Array.from({length:45},(_,i)=>String(new Date().getFullYear()-i))];break
      case 'product': {
        const seen=new Set()
        return (broad?[...available,...all]:available).filter(r=>{
          const id=norm([r.product,r.maker,...r.leagues].join('|'))
          if(seen.has(id))return false
          seen.add(id);return true
        }).map(r=>({value:r.product,row:r,detail:[r.maker,r.leagues.join(' / '),r.seasonMatch?el.year.value:r.seasons?.[0]].filter(Boolean).join(' · ')}))
      }
      case 'insert':
      case 'parallel': {
        const source=matching()
        const field=key==='insert'?'inserts':'parallels'
        const priority=new Set(source.filter(r=>r.seasonMatch).flatMap(r=>r[field]).map(norm))
        return unique(source.flatMap(r=>r[field])).map(value=>({value,detail:priority.size&&!priority.has(norm(value))?'Other seasons':''}))
      }
    }
    return unique(list).map(value=>({value}))
  }
  function close(){
    if(active){active.setAttribute('aria-expanded','false');active.removeAttribute('aria-activedescendant')}
    menu.hidden=true;active=null
  }
  function position(){
    if(!active)return
    const rect=active.getBoundingClientRect()
    const width=Math.min(innerWidth-32,Math.max(rect.width,270))
    const below=innerHeight-rect.bottom-18, above=rect.top-18
    const up=below<200&&above>below
    Object.assign(menu.style,{width:width+'px',left:Math.max(16,Math.min(rect.left,innerWidth-width-16))+'px',
      top:up?'auto':rect.bottom+4+'px',bottom:up?innerHeight-rect.top+4+'px':'auto',maxHeight:Math.min(246,up?above:below)+'px'})
  }
  function open(input,filter=false){
    if(active!==input)close()
    active=input
    const term=filter?norm(input.value):''
    const year=input.name==='product'?term.match(/\b(?:19|20)\d{2}(?:[-–/]\d{2,4})?\b/)?.[0]:''
    const query=year?term.replace(year,'').trim():term
    choices=suggestions(input.name,!!query).filter(o=>query.split(/\s+/).every(t=>{
      const text=norm(o.value+' '+(o.detail||''))
      return ['nba','wnba','nhl','pwhl','ncaa','nfl','mlb'].includes(t)?text.split(/\s+/).includes(t):text.includes(t)
    }))
    if(query&&input.name==='product'){
      const rank=o=>norm(o.value)===query?0:norm(o.value).startsWith(query)?1:2
      choices.sort((a,b)=>rank(a)-rank(b))
    }
    if(year){
      choices=choices.map(o=>({...o,year})).sort((a,b)=>Number(b.row.seasons?.some(s=>norm(s).startsWith(year.slice(0,4)))||false)-Number(a.row.seasons?.some(s=>norm(s).startsWith(year.slice(0,4)))||false))
    }
    if(!choices.length){close();return}
    index=-1
    input.setAttribute('aria-expanded','true')
    input.removeAttribute('aria-activedescendant')
    menu.innerHTML=choices.map((o,i)=>`<div role=option id="choice${i}" data-i="${i}" aria-selected="false">${esc(o.value)}${o.detail?'<small>'+esc(o.detail)+'</small>':''}</div>`).join('')
    menu.hidden=false;menu.scrollTop=0;position()
  }
  function refresh(){
    const insert=el.kind.value==='Insert'
    el.insert.disabled=!insert
    el.insert.placeholder=insert?'Search or enter insert':'Base set'
    el.parallel.disabled=!el.variant.checked
    el.parallel.placeholder=el.variant.checked?'Search or enter parallel':'Standard finish'
    const ref=matching().find(r=>r.source)
    const source=ref?.source
    $('reference').innerHTML='Across seasons.'+(source?' <a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Checklist '+esc(ref.seasons?.[0]||'')+' ↗</a>':'')
    const tags=Array.from(form.querySelectorAll('[name=tags]:checked'),v=>v.value==='Rookie'?'RC':v.value)
    $('summary').textContent=[insert?(el.insert.value||'Insert'):'Base',el.variant.checked?(el.parallel.value||'Parallel'):'',...tags].filter(Boolean).join(' · ')
  }
  let autoTeam='',autoSchool=''
  let lastSeries=values()
  function clearDetails(clearTeam){
    for(const k of ['insert','parallel','number'])el[k].value=''
    el.kind.value='Base'
    el.variant.checked=false
    for(const flag of form.querySelectorAll('[name=tags]'))flag.checked=false
    if(clearTeam)el.team.value=''
  }
  function changed(){
    const old=lastSeries,now=values()
    lastSeries=now
    const conflict=k=>norm(old[k])&&norm(now[k])&&norm(old[k])!==norm(now[k])
    if(adding&&old.product&&productKeys.some(conflict))clearDetails(conflict('league')||conflict('sport'))
  }
  function commit(input,row){
    const key=input.name
    if(key==='product'){
      const matches=matching()
      if(row&&!row.leagueMatch)el.league.value=''
      if(row?.maker)el.maker.value=row.maker
      else if(unique(matches.map(r=>r.maker)).length===1)el.maker.value=matches.find(r=>r.maker).maker
      const leagues=unique(row?row.leagues:matches.flatMap(r=>r.leagues))
      if(!el.league.value&&leagues.length===1)el.league.value=leagues[0]
    }
    if(productKeys.includes(key))changed()
    if(key==='team'&&!el.league.value&&adding){
      const matches=Object.entries(teamsByLeague).filter(([l,names])=>names.some(n=>norm(n)===norm(input.value))&&rows().some(r=>r.leagues.includes(l)))
      if(matches.length===1)el.league.value=matches[0][0]
    }
    if(key==='player'&&adding){
      const name=norm(input.value)
      const prev=mine.find(c=>norm(c.player)===name)
      const school=prev?.school||(['Villanova','Ohio State'][pcs.findIndex(p=>norm(p)===name)]||'')
      if(!el.school.value||el.school.value===autoSchool)el.school.value=autoSchool=school
      if(!el.team.value||el.team.value===autoTeam)el.team.value=autoTeam=prev?.team||''
      if(prev&&!el.product.value&&!el.maker.value&&!el.league.value)el.sport.value=prev.sport
    }
    refresh()
  }
  function pick(i){
    const field=active,o=choices[i]
    field.value=o.value
    if(o.year)el.year.value=o.year
    close();commit(field,o.row)
  }
  menu.onmousedown=e=>e.preventDefault()
  menu.onclick=e=>{const option=e.target.closest('[data-i]');if(option&&active)pick(+option.dataset.i)}
  for(const input of controls){
    input.onfocus=()=>{if(input.value)input.select()}
    input.onclick=()=>open(input)
    input.oninput=()=>open(input,true)
    input.onblur=()=>{if(active===input)close();commit(input)}
    input.onkeydown=e=>{
      if(e.key==='Escape'&&active){e.preventDefault();close();return}
      if(e.key==='Enter'&&!active){e.preventDefault();commit(input);return}
      if(e.key==='Enter'&&active){e.preventDefault();if(index>=0)pick(index);else{close();commit(input)}return}
      if(!['ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault()
      if(!active)open(input)
      if(!active)return
      index=index<0?(e.key==='ArrowDown'?0:choices.length-1):(index+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length
      for(const [i,node] of Array.from(menu.children).entries())node.setAttribute('aria-selected',i===index)
      input.setAttribute('aria-activedescendant','choice'+index)
      menu.children[index].scrollIntoView({block:'nearest'})
    }
  }
  form.querySelector('.body').onscroll=()=>{
    if(!active)return
    const box=active.getBoundingClientRect(),body=form.querySelector('.body').getBoundingClientRect()
    if(box.bottom<body.top||box.top>body.bottom)close()
    else position()
  }
  form.oninput=refresh
  form.onchange=e=>{if(e.target===form)lastSeries=values();refresh()}
  el.sport.onchange=()=>{
    if(adding){
      for(const k of ['league','maker','product'])el[k].value=''
      clearDetails(true)
      lastSeries=values()
    }
    refresh()
  }
  if(adding){
    $('lookup').onclick=()=>lookupCard(form)
    if(el.player.value)commit(el.player)
  }
  const prev=mine.find(c=>c.product)
  if(adding&&prev){
    $('reuse').hidden=false
    $('reuse').title=[prev.year,prev.maker,prev.product].filter(Boolean).join(' ')
    $('reuse').onclick=()=>{
      clearDetails(prev.sport!==el.sport.value||norm(prev.league)!==norm(el.league.value))
      for(const k of productKeys)el[k].value=prev[k]||''
      lastSeries=values()
      refresh()
    }
  }
  refresh()
}
function editorMarkup(c,adding){
  const field=(key,title,placeholder='',extra='',combo=true)=>`<label>${title}<span class="${combo?'lookup':'plain-input'}"><input autocomplete="off" name="${key}" value="${esc(c[key])}" placeholder="${placeholder}" ${extra} ${combo?'role="combobox" aria-controls="options" aria-expanded="false" aria-autocomplete="list"':''}></span></label>`
  const checked=flag=>flag?'checked':''
  const variant=c.tags.includes('Parallel')||norm(c.parallel)&&norm(c.parallel)!=='base'
  return `<form id=entry>
    <div class="row top"><h2>${adding?'Add card':'Edit card'}</h2>
    ${adding?'<button type=button id=lookup>Find PC card</button>':''}
    <button type=button class=end onclick="box.close()" aria-label=Close>×</button></div>
    <div class=body>
      <section><h3>Player &amp; team</h3><div class=fields>
        ${field('player','Player *','Search or type a name','required pattern=".*\\S.*" autofocus')}
        <label>Sport<select name=sport>${opts(sports)}</select></label>
        ${field('team','Team on card','Team name')}
        ${field('school','College / alumni','School name')}
      </div></section>
      <section><div class=seriesTitle><h3>Series</h3><button type=button hidden id=reuse>Reuse last series</button></div><div class=fields>
        ${field('league','League','e.g. WNBA')}
        ${field('year','Year or season','e.g. 2024–25')}
        ${field('maker','Manufacturer','Any manufacturer')}
        ${field('product','Product / series','Try WNBA Prizm')}
      </div><small id=reference></small></section>
      <section class=classification><h3>Card type</h3>
        <div class=fields>
        <fieldset><legend>Set</legend><div class=toggle>${['Base','Insert'].map(k=>`<label><input type=radio name=kind value="${k}" ${checked(kindOf(c)===k)}><span>${k}</span></label>`).join('')}</div></fieldset>
        ${field('insert','Insert name')}
        <label class=variant><input type=checkbox name=variant ${checked(variant)}> Parallel</label>
        ${field('parallel','Color / finish')}
        </div>
        <div class=flags>${types.filter(t=>!['Insert','Parallel','Base'].includes(t)).map(t=>`<label><input type=checkbox name=tags value="${t}" ${checked(c.tags.includes(t))}>${t==='Rookie'?'Rookie (RC)':t}</label>`).join('')}</div>
      </section>
      <section><h3>Your copy</h3><div class=fields>
        ${field('number','Card number','e.g. 23','',false)}
        ${field('qty','Quantity','','type=number min=1 required',false)}
        ${field('price','Value per card ($)','Optional','type=number min=0 step=0.01',false)}
        <label>Front photo<span class="filebox"><span id=filename>＋ Choose photo</span><input name=photo type=file accept="image/*"></span></label>
      </div><div class=thumb>${c.image?'<img alt="Current card" src="'+esc(c.image)+'">':''}</div></section>
    </div>
    <footer><div id=summary aria-live=polite></div><div id=error role=alert></div>
    <div class=row>${adding?'<label class=keep><input id=keepPlayer type=checkbox> Keep player</label>':'<button type=button id=remove>Delete</button>'}<button class="primary end">Save card</button>${adding?'<button value=again>Save + next in series</button>':''}</div></footer>
    <div id=options role=listbox aria-label=Suggestions hidden></div>
  </form>`
}
function classify(x,form){
  x.tags=form.getAll('tags')
  if(x.kind==='Insert')x.tags.push('Insert')
  else x.insert=''
  if(form.has('variant'))x.tags.push('Parallel')
  else x.parallel=''
  delete x.variant
}

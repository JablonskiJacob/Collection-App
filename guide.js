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
  if(norm(a.purchasePrice)!==norm(b.purchasePrice)||norm(a.price)!==norm(b.price))return false
  if(!!a.featured!==!!b.featured||a.image!==b.image||a.imageBack!==b.imageBack)return false
  const identity = c=>[kindOf(c),...(c.tags||[]).filter(t=>!['Base','Insert'].includes(t)).sort()].join('|')
  return !!a.hidden===!!b.hidden && identity(a)===identity(b) && ['player',...productKeys,'insert','parallel','number'].every(k=>norm(a[k])===norm(b[k]))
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
  const numbered=form.querySelector('[value="Numbered"]')
  let autoNumbered=false
  numbered.onchange=()=>{autoNumbered=false}
  const release=()=>({...values(),kind:el.kind.value,parallel:el.parallel.value,tags:Array.from(form.querySelectorAll('[name=tags]:checked'),x=>x.value)})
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
        const runs=key==='parallel'?baseRuns(release()):{}
        const numberedNames=new Map(Object.entries(runs).map(([name,n])=>[norm(name),runLabel(n)]))
        return unique([...source.flatMap(r=>r[field]),...Object.keys(runs)]).map(value=>({
          value,run:numberedNames.get(norm(value)),detail:!numberedNames.has(norm(value))&&priority.size&&!priority.has(norm(value))?'Other seasons':''
        })).sort((a,b)=>Number(!!b.run)-Number(!!a.run))

      }
    }
    return unique(list).map(value=>({value}))
  }
  function close(){
    if(active){active.setAttribute('aria-expanded','false');active.removeAttribute('aria-activedescendant')}
    menu.hidden=true;active=null
  }
  const body=form.querySelector('.body')
  const viewport=window.visualViewport
  const dialog=form.closest('dialog')
  function position(){
    if(!active)return
    const rect=active.getBoundingClientRect()
    const area=body.getBoundingClientRect()
    if(rect.bottom<=area.top||rect.top>=area.bottom){close();return}
    const width=Math.min(area.width-12,Math.max(rect.width,270))
    const below=area.bottom-rect.bottom-8, above=rect.top-area.top-8
    const up=below<200&&above>below
    Object.assign(menu.style,{width:width+'px',left:Math.max(area.left+6,Math.min(rect.left,area.right-width-6))+'px',
      top:up?'auto':rect.bottom+4+'px',bottom:up?innerHeight-rect.top+4+'px':'auto',maxHeight:Math.max(48,Math.min(246,up?above:below))+'px'})
  }
  function layout(){
    if(!form.isConnected)return
    const h=viewport?.height||innerHeight
    form.style.maxHeight=Math.max(120,h-14)+'px'
    form.classList.toggle('compact',h<470)
    if(dialog){
      dialog.style.setProperty('--editor-top',(viewport?.offsetTop||0)+'px')
      dialog.style.setProperty('--editor-bottom',Math.max(0,innerHeight-h-(viewport?.offsetTop||0))+'px')
    }
    position()
  }
  const lifecycle=new AbortController()
  const events={signal:lifecycle.signal}
  window.addEventListener('resize',layout,events)
  viewport?.addEventListener('resize',layout,events)
  viewport?.addEventListener('scroll',layout,events)
  dialog?.addEventListener('close',()=>{
    // Save + next can reopen this dialog before the previous close event arrives.
    if(!dialog.open||!form.isConnected)lifecycle.abort()
  },events)
  layout()
  function open(input,filter=false){
    if(active!==input)close()
    active=input
    const term=filter?norm(input.value):''
    const year=input.name==='product'?term.match(/\b(?:19|20)\d{2}(?:[-–/]\d{2,4})?\b/)?.[0]:''
    const query=year?term.replace(year,'').trim():term
    choices=suggestions(input.name,!!query).filter(o=>query.split(/\s+/).every(t=>{
      if(input.name==='parallel'&&/^(?:\d*\/)?\d+$/.test(t)){
        const n=t.split('/').pop()
        return !!o.run&&o.run.split('/').pop().startsWith(n)
      }
      const text=norm(o.value+' '+(o.detail||'')+' '+(o.run||''))
      return ['nba','wnba','nhl','pwhl','ncaa','nfl','mlb'].includes(t)?text.split(/\s+/).includes(t):text.includes(t)
    }))
    if(input.name==='parallel'&&/^(?:\d*\/)?\d+$/.test(query)){
      const exact=choices.filter(o=>o.run.split('/').pop()===query.split('/').pop())
      if(exact.length)choices=exact
    }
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
    menu.innerHTML=choices.map((o,i)=>`<div role=option id="choice${i}" data-i="${i}" aria-selected="false">${o.run?'<b class=run>'+esc(o.run)+'</b>':''}${esc(o.value)}${o.detail?'<small>'+esc(o.detail)+'</small>':''}</div>`).join('')
    menu.hidden=false;menu.scrollTop=0;position()
  }
  function refresh(){
    if(adding){
      const matches=suggestedEntries(el)
      $('lookup').textContent=matches.length?(matches.length===1?'1 card match':matches.length+' card matches'):'Card lookup'
    }
    el.featureCard.disabled=el.privateCard.checked
    if(el.privateCard.checked)el.featureCard.checked=false
    const insert=el.kind.value==='Insert'
    el.insert.disabled=!insert
    el.insert.placeholder=insert?'Find or type':'Base set'
    el.parallel.disabled=!el.variant.checked
    el.parallel.placeholder=el.variant.checked?'Name or /499':'Standard'
    const current=release()
    const label=parallelLabel(current)
    if(autoNumbered&&(!el.variant.checked||label===current.parallel)){
      numbered.checked=false;autoNumbered=false
    }
    const ref=matching().find(r=>r.source)
    const source=ref?.source
    $('reference').innerHTML='Suggestions span seasons.'+(source?' <a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Checklist '+esc(ref.seasons?.[0]||'')+' ↗</a>':'')
    const tags=Array.from(form.querySelectorAll('[name=tags]:checked'),v=>v.value==='Rookie'?'RC':v.value)
    $('summary').textContent=[insert?(el.insert.value||'Insert'):'Base',el.variant.checked?(label||'Parallel'):'',...tags].filter(Boolean).join(' · ')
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
    if(field===el.parallel&&o.run&&!numbered.checked){numbered.checked=true;autoNumbered=true}
    if(o.year)el.year.value=o.year
    close();commit(field,o.row)
  }
  menu.onmousedown=e=>{if(e.target.closest('[data-i]'))e.preventDefault()}
  menu.onclick=e=>{const option=e.target.closest('[data-i]');if(option&&active)pick(+option.dataset.i)}
  for(const input of controls){
    input.onfocus=()=>{if(input.value)input.select()}
    input.onclick=()=>open(input)
    input.oninput=e=>{if(!e.isComposing)open(input,true)}
    input.onblur=()=>{if(active===input)close();commit(input)}
    input.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return
      if(e.key==='Escape'&&active){e.preventDefault();close();return}
      if(e.key==='Tab'&&active&&index>=0){pick(index);return}
      if(e.key==='Enter'&&!active){e.preventDefault();commit(input);return}
      if(e.key==='Enter'&&active){e.preventDefault();if(index>=0)pick(index);else if(input===el.parallel&&choices.length===1&&choices[0].run)pick(0);else{close();commit(input)}return}
      if(!['ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault()
      if(!active)open(input)
      if(!active)return
      index=index<0?(e.key==='ArrowDown'?0:choices.length-1):(index+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length
      for(const [i,node] of Array.from(menu.children).entries())node.setAttribute('aria-selected',i===index)
      input.setAttribute('aria-activedescendant','choice'+index)
      const choice=menu.children[index]
      const top=choice.offsetTop,bottom=top+choice.offsetHeight
      if(top<menu.scrollTop)menu.scrollTop=top
      else if(bottom>menu.scrollTop+menu.clientHeight)menu.scrollTop=bottom-menu.clientHeight
    }
  }
  body.onscroll=position
  form.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&e.target.matches('input:not([type=file])'))e.preventDefault()
  })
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
    ${adding?'<button type=button id=lookup>Card lookup</button>':''}
    <button type=button class=end onclick="box.close()" aria-label=Close>×</button></div>
    <div class=body>
      <section><h3>Player &amp; team</h3><div class=fields>
        ${field('player','Player *','Find or type','required pattern=".*\\S.*" autofocus')}
        <label>Sport<select name=sport>${opts(sports)}</select></label>
        ${field('team','Team on card','Team name')}
        ${field('school','College / alumni','School name')}
      </div></section>
      <section><div class=seriesTitle><h3>Series</h3><button type=button hidden id=reuse>Reuse last series</button></div><div class=fields>
        ${field('league','League','e.g. WNBA')}
        ${field('year','Year or season','e.g. 2024–25')}
        ${field('maker','Manufacturer','Any maker')}
        ${field('product','Product / series','Find a series')}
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
        ${field('purchasePrice','Paid per card ($) · Private','Optional','type=number min=0 step=0.01',false)}
        ${field('price','Est. value ($) · Private','Optional','type=number min=0 step=0.01',false)}
      </div><div class="fields photo-pair">
        <label>Front photo<span class="filebox"><span id=filename>＋ Choose photo</span><input name=photo type=file accept="image/*"></span><span class=thumb>${c.image?'<img alt="Current front" src="'+esc(c.image)+'">':''}</span></label>
        <label>Back photo<span class="filebox"><span id=backfilename>＋ Choose photo</span><input name=backPhoto type=file accept="image/*"></span><span class=backthumb>${c.imageBack?'<img alt="Current back" src="'+esc(c.imageBack)+'">':''}</span></label>
      </div>
      <label class=visibility><input type=checkbox name=privateCard ${checked(c.hidden)}>
        <span>Hide from public view<small>Cards are public by default. Check this to keep all copies of this entry private.</small></span>
      </label>
      <label class=visibility><input type=checkbox name=featureCard ${checked(!c.hidden&&c.featured)} ${c.hidden?'disabled':''}>
        <span>Feature this card<small>Only public cards can be featured. Both photos are visible to visitors.</small></span>
      </label></section>
    </div>
    <footer><div id=summary aria-live=polite></div><div id=error role=alert></div>
    <div class=row>${adding?'<label class=keep><input id=keepPlayer type=checkbox> Keep player</label>':'<button type=button id=remove>Delete</button>'}<button class="primary end">Save card</button>${adding?'<button value=again>Save + next in series</button>':''}</div></footer>
    <div id=options role=listbox aria-label=Suggestions hidden></div>
  </form>`
}
function classify(x,form){
  x.hidden=form.has('privateCard')
  x.featured=!x.hidden&&form.has('featureCard')
  delete x.featureCard
  delete x.privateCard
  x.tags=form.getAll('tags')
  if(x.kind==='Insert')x.tags.push('Insert')
  else x.insert=''
  if(form.has('variant'))x.tags.push('Parallel')
  else x.parallel=''
  delete x.variant
}

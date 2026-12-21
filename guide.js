const catalog = {
  Basketball: globalThis.basketballCatalog || [],
  Football: globalThis.footballCatalog || [],
  Baseball: globalThis.baseballCatalog || [],
  Hockey: globalThis.hockeyCatalog || [],
  Other: []
}
const productKeys = ['sport','league','year','maker','product']
function sameCard(a,b){
  return ['player',...productKeys,'insert','parallel','number'].every(k=>norm(a[k])===norm(b[k]))
}
function guide(form,card,adding){
  const el=form.elements
  const get=k=>norm(el[k].value)
  const unique=items=>Array.from(new Map(items.filter(Boolean).map(v=>[norm(v),v])).values())
  const used=k=>mine.filter(c=>c.sport===el.sport.value).map(c=>c[k])
  const suggest=(k,values)=>$('choices'+k).innerHTML=opts(unique(values))
  const checks=Array.from(form.querySelectorAll('[name=tags]'))
  function tag(key,name){
    const check=checks.find(input=>input.value===name)
    const auto=!check.checked
    let manual=!auto
    check.onchange=()=>manual=true
    el[key].addEventListener('input',()=>{if(!manual)check.checked=!!get(key)&&get(key)!=='base'})
  }
  tag('parallel','Parallel')
  tag('insert','Insert')
  function refresh(){
    const all=catalog[el.sport.value]
    const recent=mine.filter(c=>c.sport===el.sport.value&&c.product)
    const items=all.concat(recent.map(c=>({...c,leagues:c.league?[c.league]:[],inserts:[c.insert],parallels:[c.parallel]})))
    const leagues=unique(items.flatMap(r=>r.leagues))
    const byLeague=items.filter(r=>!get('league')||!r.leagues.length||r.leagues.some(l=>norm(l)===get('league')))
    const rows=byLeague.filter(r=>!get('maker')||norm(r.maker)===get('maker'))
    const matches=rows.filter(r=>norm(r.product)===get('product'))
    suggest('league',leagues)
    suggest('maker',byLeague.map(r=>r.maker))
    suggest('product',rows.map(r=>r.product))
    suggest('year',[...used('year'),...Array.from({length:40},(_,i)=>String(new Date().getFullYear()-i))])
    const sets=unique(matches.flatMap(r=>r.inserts))
    const parallels=unique(matches.flatMap(r=>r.parallels))
    suggest('insert',sets)
    suggest('parallel',parallels)
    const source=matches.find(r=>r.source)?.source
    $('reference').innerHTML='Examples span seasons. Check the year on your card.'+(source?' <a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Checklist ↗</a>':'')
    let target=matches.length?'parallel':get('maker')?'product':'maker'
    function chips(key,values){
      return unique(values).map(v=>'<button type="button" data-key="'+key+'" data-pick="'+esc(v)+'" class="'+(norm(v)===get(key)?'active':'')+'">'+esc(v)+'</button>').join('')
    }
    $('picks').innerHTML=matches.length?
      (sets.length?'<div>Inserts</div>'+chips('insert',sets):'')+(parallels.length?'<div>Parallels</div>'+chips('parallel',parallels):''):
      chips(target,(target==='maker'?byLeague:rows).map(r=>r[target]))
    if(!$('picks').innerHTML)$('picks').textContent='Enter your own details below. Saved products will appear here next time.'
  }
  function set(k,value){
    el[k].value=value
    el[k].dispatchEvent(new Event('input'))
  }
  function chooseProduct(){
    const rows=catalog[el.sport.value].filter(r=>norm(r.product)===get('product')&&(!get('maker')||norm(r.maker)===get('maker'))&&(!get('league')||r.leagues.some(l=>norm(l)===get('league'))))
    if(unique(rows.map(r=>r.maker)).length===1)el.maker.value=rows[0].maker
    if(!get('league')&&unique(rows.flatMap(r=>r.leagues)).length===1)el.league.value=rows[0].leagues[0]
    refresh()
  }
  $('picks').onclick=e=>{
    const {key,pick}=e.target.dataset
    if(!key)return
    set(key,norm(pick)===get(key)?'':pick)
    if(key==='product')chooseProduct()
    else refresh()
  }
  for(const key of ['sport','league','maker','product']){
    el[key].oninput=()=>{
      if(adding){
        const keys=['sport','league','maker','product','insert','parallel']
        for(const dependent of keys.slice(keys.indexOf(key)+1)){
          el[dependent].value=''
          if(['insert','parallel'].includes(dependent))set(dependent,'')
        }
      }
      refresh()
    }
  }
  el.product.onchange=chooseProduct
  for(const key of ['insert','parallel'])el[key].onchange=refresh
  function repeat(prev){
    for(const k of productKeys)el[k].value=prev[k]||''
    set('insert','');set('parallel','')
    refresh()
  }
  const prev=mine.find(c=>c.product)
  if(adding&&prev){
    $('reuse').hidden=false
    $('reuse').textContent='Reuse '+[prev.year,prev.maker,prev.product].filter(Boolean).join(' ')
    $('reuse').onclick=()=>repeat(prev)
  }
  el.player.onchange=()=>{
    if(!adding)return
    const prev=mine.find(x=>norm(x.player)===get('player'))
    if(prev){
      if(!get('product')&&!get('maker')&&!get('league'))el.sport.value=prev.sport
      el.school.value||=prev.school||''
      el.team.value||=prev.team||''
    }
    if(pcs.some(p=>norm(p)===get('player'))&&el.sport.value==='Basketball'){
      el.school.value||=get('player')===norm(pcs[0])?'Villanova':'Ohio State'
    }
    refresh()
  }
  refresh()
}

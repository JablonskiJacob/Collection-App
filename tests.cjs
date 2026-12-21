const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const {test} = require('node:test')
const source = fs.readFileSync(require.resolve('./index.html'), 'utf8').split('<script>')[1].split('</script>')[0]+'\n'+fs.readFileSync(require.resolve('./browse.js'),'utf8')

function fixture() {
  const fields = Object.fromEntries(['q','s','t','results'].map(id => [id,{value:'',selectedIndex:0}]))
  const context = vm.createContext({document:{getElementById: id => fields[id]}})
  const run = code => vm.runInContext(code,context)
  run(source)
  run(`demo=false
    mine=[
      {player:'Maddy Siegrist',sport:'Basketball',qty:2,tags:['Rookie'],number:'12'},
      {player:'Alumnus',team:'Philadelphia Eagles',school:'Temple',sport:'Football',qty:1,tags:[]},
      {player:'Other <star>',sport:'Basketball',qty:1,tags:['Autograph'],number:'13'}
    ]`)
  return code => run(code + ';list();$("results").innerHTML')
}

test('Team and alumni overlap counts once overall',()=>{
  const show=fixture()
  for(const name of ['  temple ','Philadelphia Eagles']){
    assert.match(show(`group='${name}'`), /Alumnus/)
  }
  assert.match(show("group=''"), /4 cards · 3 unique/)
  assert.match(show("group='MADDY SIEGRIST'"), /2 cards · 1 unique/)
})

test('General excludes PCs and supported teams and escapes input',()=>{
  const html=fixture()("page='General'")
  assert.match(html,/1 cards? · 1 unique/)
  assert.match(html,/Other &#60;star&#62;/)
  assert.doesNotMatch(html,/Alumnus|Maddy|<star>/)
})

test('Search and sport and type filters combine',()=>{
  const show=fixture()
  assert.match(show("$('q').value='#12';Object.assign($('s'),{value:'Basketball',selectedIndex:1})"),/Maddy/)
  assert.doesNotMatch(show("Object.assign($('t'),{value:'Autograph',selectedIndex:2})"),/class=tile/)
  assert.match(show("$('q').value=''"),/Other/)
})

test('Binder pages occupy nine pockets each',()=>{
  const show=fixture()
  const first=show('binder=true;mine=Array.from({length:10},(_,number)=>({...mine[0],number}))')
  assert.equal(first.match(/class=tile/g).length,9)
  const last=show('offset=9')
  assert.equal(last.match(/class=tile/g).length,1)
  assert.equal(last.match(/class=slot/g).length,8)
})


const guideContext = vm.createContext({})
for (const name of ['basketball','football','baseball','hockey','guide']) {
  vm.runInContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'),guideContext)
}
test('Each catalog entry has a checklist and usable suggestion lists',()=>{
  const rows=vm.runInContext('Object.values(catalog).flat()',guideContext)
  assert.ok(rows.length>=88)
  for(const r of rows){
    assert.ok(r.maker && r.product && r.leagues.length)
    assert.ok(Array.isArray(r.inserts)&&Array.isArray(r.parallels))
    assert.equal(new URL(r.source).protocol,'https:')
  }
})
test('Variant changes do not silently merge copies',()=>{
  const same=vm.runInContext('sameCard',Object.assign(guideContext,{norm:v=>String(v||'').trim().toLowerCase()}))
  const card={player:'Maddy Siegrist',league:'WNBA',year:'2024',maker:'Panini',product:'Prizm',number:'20'}
  assert.ok(same(card,{...card,player:' maddy siegrist ',qty:2}))
  for(const k of ['maker','league','insert','parallel','year','number'])assert.ok(!same(card,{...card,[k]:'changed'}))
})
test('Independent flags survive Base and Insert classification',()=>{
  const classify=vm.runInContext('classify',guideContext)
  const same=vm.runInContext('sameCard',guideContext)
  for(const kind of ['Base','Insert']){
    for(const variant of [true,false]){
      const card={kind,insert:'Fireworks',parallel:'Silver',variant}
      classify(card,{has:()=>variant,getAll:()=>['Autograph','Rookie']})
      assert.equal(card.tags.includes('Insert'),kind==='Insert')
      assert.equal(card.tags.includes('Parallel'),variant)
      assert.equal(card.insert,kind==='Insert'?'Fireworks':'')
      assert.equal(card.parallel,variant?'Silver':'')
      assert.ok(!same(card,{...card,tags:card.tags.filter(t=>t!=='Autograph')}))
      assert.ok(same(card,{...card,tags:card.tags.slice().reverse()}))
    }
  }
  assert.equal(vm.runInContext("kindOf({tags:['Insert']})",guideContext),'Insert')
  assert.equal(vm.runInContext("kindOf({tags:['Rookie']})",guideContext),'Base')
})
test('All four sports expose a season-matched product and the correct league',()=>{
  const rows=vm.runInContext('productRows',guideContext)
  for(const [sport,league] of [['Basketball','WNBA'],['Football','NFL'],['Baseball','MLB'],['Hockey','PWHL']]){
    const list=rows({sport,league,year:'2024'},[]).filter(r=>r.leagueMatch)
    assert.ok(list.length)
    assert.ok(list[0].seasonMatch)
    assert.ok(list.every(r=>r.leagues.includes(league)))
  }
})
test('Search accepts out-of-order terms and stacks traits',()=>{
  const show=fixture()
  assert.match(show("$('q').value='RC Maddy';traits.add('Duplicates')"),/Maddy/)
  assert.doesNotMatch(show("traits.add('Autograph')"),/Maddy/)
})
test('PC shortcuts are distinct, sourced and round-trip through backups',()=>{
  for(const name of ['maddy','jacy','backup'])vm.runInContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'),guideContext)
  vm.runInContext('const sports=["Basketball"],types=["Insert","Autograph","Memorabilia","Rookie","Parallel","Numbered"]',guideContext)
  const records=vm.runInContext('[...maddyCards,...jacyCards]',guideContext)
  const api=vm.runInContext('rosterBackup',guideContext)
  assert.equal(records.length,30)
  assert.equal(new Set(records.map(c=>[c.player,c.year,c.product,c.number,c.insert].join('|'))).size,30)
  const cards=records.map(({source,...card})=>{
    assert.equal(new URL(source).protocol,'https:')
    return {...card,qty:1}
  })
  const restored=api.parse(api.backup(cards))
  assert.equal(api.additions(cards,restored).length,0)
  assert.equal(api.additions(cards.slice(1),restored).length,1)
  assert.throws(()=>api.parse(api.backup([{...cards[0],qty:-1}])))
  assert.throws(()=>api.parse(api.backup([{...cards[0],image:'https://example.invalid/image.jpg'}])))
})

test('Cloud dialog handles Access redirects, offline sessions and signed-in owners',async()=>{
  const code=fs.readFileSync(require.resolve('./cloud.js'),'utf8')
  for(const [response,expected] of [
    [{type:'opaqueredirect',status:0},'Owner sign-in'],
    [{status:302},'Owner sign-in'],
    [{status:403},'Owner sign-in'],
    [null,'Check connection'],
    [{ok:true,status:200,json:async()=>({owner:true})},'Compare copies']
  ]){
    const buttons=[],panel={isConnected:true},fields={error:{},cloudClose:{},cloudStatus:{},cloudActions:{replaceChildren(){buttons.length=0},append(b){buttons.push(b)}}}
    let mode,destination
    vm.runInNewContext(code+';openCloud()',{
      box:{querySelector:()=>panel,showModal(){this.open=true}},$:id=>fields[id],
      document:{createElement:()=>({})},demo:false,location:{protocol:'https:',assign:url=>destination=url},
      fetch:async(url,opts)=>{mode=opts.redirect;if(!response)throw new TypeError();return response}
    })
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(mode,'manual')
    assert.equal(buttons[0].textContent,expected)
    if(expected==='Owner sign-in'){buttons[0].onclick();assert.equal(destination,'/cloud/login')}
  }
})

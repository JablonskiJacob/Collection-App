const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const {test} = require('node:test')
const source = fs.readFileSync(require.resolve('./index.html'), 'utf8').split('<script>')[1].split('</script>')[0]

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

import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM, VirtualConsole } from 'jsdom'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {api} from './worker.mjs'
import {publicApi} from './public.mjs'
const origin='https://collection.sensed.fyi'
const html=readFileSync('dist/cards/index.html','utf8').replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>'<script>'+readFileSync('dist/cards/'+file,'utf8')+'</script>')
function database(t){
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 const db={prepare(q){const stmt=sql.prepare(q);const prepared=(...args)=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})});return {...prepared(),bind:prepared}}}
 const objects=new Map()
 const bucket={get:key=>objects.get(key),head:key=>objects.has(key),put:(key,body)=>objects.set(key,{body})}
 return {DB:db,PHOTOS:bucket,objects}
}
async function load(t,env,access=true,query=''){
 const errors=[],requests=[]
 const virtualConsole=new VirtualConsole().on('jsdomError',e=>errors.push(e))
 const dom=new JSDOM(html,{url:origin+'/cards/'+query,runScripts:'dangerously',virtualConsole,beforeParse(w){
  Object.defineProperty(w,'crypto',{value:globalThis.crypto});w.confirm=()=>true
  w.indexedDB={open(){return {}}}
  w.fetch=async(path,options={})=>{
    if(path.startsWith('data:'))return fetch(path)
    requests.push(path)
    const req=new Request(origin+path,{...options,headers:{Origin:origin,...options.headers,...(options.body?.size?{'Content-Length':options.body.size}:{})}})
    if(path.startsWith('/showcase/'))return publicApi(req,env)
    if(!access)return {type:'opaqueredirect',status:0}
    return api(req,env.DB,env.PHOTOS)
  }
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))}
 }})
 const w=dom.window,d=w.document
 const $=s=>d.querySelector(s)
 t.after(()=>{w.close();assert.deepEqual(errors,[])})
 async function wait(fn){
   for(let i=0;i<100;i++){
     if(errors.length)throw errors[0]
     if(fn())return
     await new Promise(resolve=>setTimeout(resolve,5))
   }
   throw Error('Timeout '+d.body.textContent.replace(/\s+/g,' ').slice(0,350))
 }
 await wait(()=>!$('#mode').hidden)
 return {w,d,$,requests,wait}
}
test('Signed-out visitor sees only a read-only showcase and the correct sign-in action',async t=>{
 const {$,wait,requests}=await load(t,database(t),false)
 await wait(()=>$('.showcase'))
 assert.equal($('#mode').textContent,'Owner sign-in')
 assert.ok($('#add').hidden&&$('#nav').hidden)
 assert.deepEqual(requests,['/cloud/session','/showcase/library'])
 assert.equal($('.tile'),null)
})
test('Live editor publishes a featured card, hides it and prevents stale updates',async t=>{
 const env=database(t)
 const {$,wait}=await load(t,env)
 assert.equal($('#mode').textContent,'Account ▾')
 assert.ok(!$('#add').hidden)
 $('#add').click()
 const form=$('#entry')
 form.elements.player.value='Maddy Siegrist'
 form.elements.price.value='132.42'
 form.elements.purchasePrice.value='22.57'
 form.elements.featureCard.click()
 form.querySelector('.primary').click()
 await wait(()=>$('.tile'))
 const visitor=await load(t,env,true,'?showcase')
 await visitor.wait(()=>visitor.$('.showcase'))
 assert.match(visitor.$('#app').textContent,/Maddy Siegrist/)
 assert.doesNotMatch(visitor.$('#app').textContent,/132\.42|22\.57/)
 const read=await publicApi(new Request(origin+'/showcase/library'),env)
 assert.doesNotMatch(await read.text(),/132\.42|22\.57|price/i)
 assert.deepEqual(visitor.requests,['/showcase/library'])
 const other=await load(t,env)
 other.$('.tile').click()
 other.$('#profile-edit').click()
 $('.tile').click()
 assert.match($('#box').textContent,/132\.42/)
 assert.match($('#box').textContent,/22\.57/)
 $('#profile-edit').click()
 const el=$('#entry').elements
 assert.ok(el.featureCard.checked)
 el.privateCard.click()
 assert.ok(!el.featureCard.checked&&el.featureCard.disabled)
 $('#entry .primary').click()
 await wait(()=>!$('#box').open)
 other.$('#entry .primary').click()
 await other.wait(()=>other.$('#error').textContent.includes('Another device'))
 const guest=await load(t,env,false)
 await guest.wait(()=>guest.$('.showcase'))
 assert.doesNotMatch(guest.$('#app').textContent,/Maddy Siegrist|132\.42/)
 $('.tile').click();$('#profile-edit').click();$('#remove').click()
 await wait(()=>!$('#box').open)
 assert.equal($('.tile'),null)
})
test('Front and back photo links drop out of public access after hiding',async t=>{
 const env=database(t)
 const {w,$}=await load(t,env)
 const card={player:'Test',sport:'Basketball',tags:[],qty:1,price:'500',image:'data:image/jpeg;base64,/9j/2Q==',imageBack:'data:image/jpeg;base64,/9j/2g=='}
 await w.cloudSave([card])
 assert.equal(env.objects.size,2)
 const visible=await (await publicApi(new Request(origin+'/showcase/library'),env)).json()
 assert.equal(visible.cards.length,1)
 const {image,imageBack}=visible.cards[0]
 assert.notEqual(image,imageBack)
 for(const path of [image,imageBack])assert.equal((await publicApi(new Request(origin+path),env)).status,200)
 $('.tile').click();$('#flip-card').click()
 assert.ok($('img[alt="Card back"]'))
 $('#profile-close').click()
 await w.cloudSave([{...card,hidden:true}])
 for(const path of [image,imageBack])assert.equal((await publicApi(new Request(origin+path),env)).status,404)
})

test('Owner can feature, hide and republish without making prices public',async t=>{
  const env=database(t)
  const {w,$,wait}=await load(t,env)
  const records=async()=> (await (await publicApi(new Request(origin+'/showcase/library'),env)).json()).cards
  await w.cloudSave([{player:'One',sport:'Basketball',qty:1,tags:[],price:'300'}])
  for(const [button,count] of [['#profile-feature',1],['#profile-visibility',0],['#profile-visibility',1]]){
    $('.tile').click()
    $(button).click()
    await wait(()=>!$('#box').open)
    const rows=await records()
    assert.equal(rows.length,count)
    if(count){
      assert.equal(rows[0].price,undefined)
      assert.equal(!!rows[0].featured,button==='#profile-feature')
    }
  }
})
test('Signed-in account can preview a featured card and flip the public photo',async t=>{
  const env=database(t)
  const {w}=await load(t,env)
  await w.cloudSave([{player:'Example',sport:'Basketball',qty:1,tags:['Rookie'],price:'675.55',featured:true,
    image:'data:image/jpeg;base64,/9j/2Q==',imageBack:'data:image/jpeg;base64,/9j/2g=='}])
  const {$,wait}=await load(t,env,true,'?showcase')
  await wait(()=>$('#scOpen'))
  $('#scOpen').click()
  assert.ok($('#box').open)
  assert.doesNotMatch($('#box').textContent,/675.55/)
  const front=$('#scFocus img').src
  $('#scFlip').click()
  assert.notEqual($('#scFocus img').src,front)
  assert.ok($('#scFocus img').src.startsWith(origin+'/showcase/photos/'))
})
test('Empty owner dashboard and private filter reflect two separate visibility choices',async t=>{
  const env=database(t)
  const {w,$}=await load(t,env)
  assert.ok($('.firstCard'))
  await w.cloudSave([{player:'Private',sport:'Hockey',qty:1,tags:[],hidden:true},{player:'Public',sport:'Hockey',qty:1,tags:[]}])
  w.filterHome('Hidden')
  assert.match($('#results').textContent,/Private/)
  assert.doesNotMatch($('#results').textContent,/Public/)
})

test('A custom PC syncs across owner devices without exposing the name on the public API',async t=>{
 const env=database(t)
 const first=await load(t,env)
 first.w.pcDialog()
 first.$('#pcForm').elements.player.value='My Player'
 first.$('#pcForm button.primary').click()
 await first.wait(()=>!first.$('#box').open)
 const second=await load(t,env)
 assert.match(second.$('#app').textContent,/My Player/)
 const result=await publicApi(new Request(origin+'/showcase/library'),env)
 assert.deepEqual(await result.json(),{cards:[]})
 second.w.go('My PCs','My Player',true)
 await second.w.removePC()
 assert.doesNotMatch(second.$('#app').textContent,/My Player/)
})

test('A public link survives edits but becomes unavailable when hidden',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 await w.cloudSave([{player:'Player',sport:'Football',price:'60',tags:[],qty:1}])
 $('.tile').click()
 const url=new URL($('.profile-sharing a').href)
 const id=url.searchParams.get('card')
 assert.ok(id)
 $('#profile-edit').click()
 $('#entry').elements.player.value='Edited Name'
 $('#entry .primary').click()
 await wait(()=>!$('#box').open)
 const guest=await load(t,env,false,url.search)
 await guest.wait(()=>guest.$('#box').open)
 assert.match(guest.$('#box').textContent,/Edited Name/)
 $('.tile').click()
 $('#profile-visibility').click()
 await wait(()=>!$('#box').open)
 const hidden=await load(t,env,false,url.search)
 await hidden.wait(()=>hidden.$('.sc-missing'))
 assert.doesNotMatch(hidden.$('#app').textContent,/Edited Name/)
})

test('New device refreshes only when the cloud revision changes',async t=>{
 const env=database(t)
 const first=await load(t,env)
 const second=await load(t,env)
 Object.defineProperty(second.d,'hidden',{value:false})
 await first.w.cloudSave([{player:'Cross Device',sport:'Baseball',tags:[],qty:1}])
 await second.w.refreshVault()
 assert.match(second.$('#app').textContent,/Cross Device/)
 assert.ok(second.requests.includes('/cloud/library?since=0'))
 const node=second.$('.tile')
 await second.w.refreshVault()
 assert.equal(second.$('.tile'),node)
})
test('Account shows owner storage reserved for distinct photos and removal blocks future public reads',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 const card={player:'Portrait',sport:'Hockey',tags:[],qty:1,image:'data:image/jpeg;base64,/9j/2Q=='}
 await w.cloudSave([card])
 const photo=(await (await publicApi(new Request(origin+'/showcase/library'),env)).json()).cards[0].image
 $('#mode').click()
 await wait(()=>$('#usage progress'))
 assert.equal($('#usage progress:last-of-type').max,1990000)
 assert.equal($('#usage').querySelectorAll('progress')[1].value,4)
 $('#box').close()
 $('.tile').click()
 $('#profile-edit').click()
 $('.clear-photo').click()
 $('#entry .primary').click()
 await wait(()=>!$('#box').open)
 assert.equal((await publicApi(new Request(origin+photo),env)).status,404)
})
test('Import as hidden keeps all records off the showcase and prevents duplicate import',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 const raw=JSON.stringify({format:'roster.cards',version:1,cards:[{player:'Imported',price:'42',sport:'Hockey',tags:[],qty:1,featured:true}]})
 async function chooseBackup(){
    w.openBackup()
    $('#privateImport').checked=true
    Object.defineProperty($('#readBackup'),'files',{value:[{text:async()=>raw}]})
    await $('#readBackup').onchange()
 }
 await chooseBackup()
 assert.match($('#backupPreview').textContent,/0 public/)
 $('#importCards').click()
 await wait(()=>!$('#box').open)
 assert.deepEqual((await (await publicApi(new Request(origin+'/showcase/library'),env)).json()).cards,[])
 await chooseBackup()
 assert.ok($('#importCards').hidden)
 assert.match($('#backupPreview').textContent,/1 identical/)
})
test('Failed upload keeps the editor and entered details intact',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 $('#add').click()
 $('#entry').elements.player.value='Unsaved draft'
 w.fetch=async()=>new Response('',{status:503})
 $('#entry .primary').click()
 await wait(()=>$('#error').textContent.includes('Could not confirm'))
 assert.ok($('#box').open)
 assert.equal($('#entry').elements.player.value,'Unsaved draft')
 assert.equal($('#sync').textContent,'Save unconfirmed')
})
test('PC shortcuts narrow by card number without changing privacy or parallel',async t=>{
  const {w,$}=await load(t,database(t))
  $('#add').click()
  const el=$('#entry').elements
  el.player.value='Maddy Siegrist'
  el.year.value='2023'
  el.product.value='Prizm'
  el.number.value='#135'
  el.privateCard.click()
  el.variant.click()
  el.parallel.value='Silver'
  el.number.dispatchEvent(new w.Event('input',{bubbles:true}))
  assert.equal($('#lookup').textContent,'1 card match')
  $('#lookup').click()
  $('.matches button').click()
  assert.equal(el.school.value,'Villanova')
  assert.equal(el.privateCard.checked,true)
  assert.equal(el.parallel.value,'Silver')
  assert.equal(el.number.value,'135')
  assert.equal(el.tags[0].checked,true)
})
test('Maddy #94 supports /499, shared print runs, and unnumbered finishes',async t=>{
 const {w,$,d,wait}=await load(t,database(t))
 $('#add').click()
 const el=$('#entry').elements
 el.player.value='Maddy Siegrist'
 el.year.value='2024'
 el.product.value='Prizm'
 el.number.value='94'
 $('#lookup').click()
 $('.matches button').click()
 el.variant.click()
 el.parallel.getBoundingClientRect=()=>({top:200,bottom:240,width:180,left:40})
 $('.body').getBoundingClientRect=()=>({top:0,bottom:650,width:520,left:0,right:520})
 function search(term){
   el.parallel.value=term
   el.parallel.dispatchEvent(new w.Event('input',{bubbles:true}))
   return Array.from(d.querySelectorAll('#options [role=option]'),n=>n.textContent)
 }
 assert.equal(search('/299').length,2)
 assert.equal(search('499').length,1)
 assert.match(search('/499')[0],/Pulsar/)
 $('#options [role=option]').click()
 assert.equal(el.parallel.value,'Pulsar')
 assert.ok($('[value=Numbered]').checked)
 assert.match($('#summary').textContent,/Pulsar \/499/)
 search('Silver');$('#options [role=option]').click()
 assert.ok(!$('[value=Numbered]').checked)
 search('21/499');$('#options [role=option]').click()
 $('#entry .primary').click()
 await wait(()=>$('.tile'))
 $('.tile').click()
 assert.match($('#box').textContent,/Pulsar \/499/)
})

test('Phone sends both sides into one private draft and closing invalidates the code',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 let path
 w.VaultQR={toCanvas:async(canvas,url)=>{path=new URL(url).pathname.replace(/\/camera$/,'')}}
 const timeout=w.setTimeout.bind(w)
 w.setTimeout=(fn,ms,...args)=>timeout(fn,ms===2500?20:ms,...args)
 $('#add').click()
 $('.phone-pair button').click()
 await wait(()=>path)
 const call=(suffix,method='GET',body,site=origin)=>api(new Request(origin+path+suffix,{method,body,headers:{Origin:site}}),env.DB,env.PHOTOS)
 assert.match((await call('/camera')).headers.get('Location'),/^\/camera\/#/)
 const front='data:image/jpeg;base64,/9j/2Q==',back='data:image/jpeg;base64,/9j/4P/Z'
 assert.equal((await call('/front','PUT',front,'https://example.org')).status,403)
 assert.equal((await call('/front','PUT','invalid')).status,400)
 assert.equal((await call('/front','PUT',front)).status,200)
 assert.equal((await call('/back','PUT',back)).status,200)
 await wait(()=>$('.backthumb img'))
 assert.equal($('.thumb img').src,front)
 assert.equal($('.backthumb img').src,back)
 assert.equal(env.objects.size,0)
 assert.doesNotMatch(await (await publicApi(new Request(origin+'/showcase/library'),env)).text(),/base64/)
 $('.clear-photo').click()
 assert.equal($('.thumb img'),null)
 $('.clear-photo').click()
 assert.equal($('.thumb img').src,front)
 $('#entry').elements.player.value='Test'
 $('#entry .primary').click()
 await wait(()=>$('.tile'))
 assert.equal(env.objects.size,2)
 assert.equal((await call('/front','PUT',front)).status,410)
})

test('Camera crop maps a trapezoid to a standard card without drawing guides into the output',()=>{
 const script=readFileSync('dist/camera/index.html','utf8').split('<script>')[1].split('</script>')[0]
 const ctx={createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)})}
 const {rectify,validCorners}=new Function('canvas','ctx',script.slice(script.indexOf('function validCorners'),script.indexOf('let preview'))+script.slice(script.indexOf('function rectify'),script.indexOf('function draw('))+';return {rectify,validCorners}')({},ctx)
 const src=ctx.createImageData(11,11)
 for(let i=0;i<121;i++)src.data[4*i]=i
 const p=[[.2,.1],[.8,.1],[.9,.9],[.1,.9]]
 assert.ok(validCorners(p))
 assert.ok(!validCorners([p[0],p[2],p[1],p[3]]))
 const result=rectify(src,p,7)
 assert.deepEqual([result.width,result.height],[5,7])
 assert.deepEqual([0,4,34,30].map(i=>result.data[4*i]),[13,19,108,100])
 assert.equal(result.data[4*17+1],0)
})

test('Scan finds a tilted inner card, ignores a larger case and declines a blank frame',()=>{
 const {detectCard,enhanceCard}=new Function(readFileSync('dist/camera/scan.js','utf8')+';return {detectCard,enhanceCard}')()
 const frame={width:300,height:420,data:new Uint8ClampedArray(300*420*4)}
 assert.equal(detectCard(frame),null)
 for(let y=0;y<420;y++)for(let x=0;x<300;x++){
   const card=x>=50+(y-210)*.04&&x<=250-(y-210)*.04&&y>=70&&y<=350
   const outer=x>=24&&x<=276&&y>=42&&y<=378
   const v=card?208:outer?88:16
   frame.data.set([v,v,v,255],(y*300+x)*4)
 }
 const p=detectCard(frame)
 assert.ok(p)
 for(const [i,[x,y]] of [[44,70],[256,70],[244,350],[56,350]].entries()){
   assert.ok(Math.abs(p[i][0]*300-x)<4&&Math.abs(p[i][1]*420-y)<4,JSON.stringify(p))
 }
 enhanceCard(frame)
 assert.equal(frame.data[3],255)
 assert.equal(frame.data[0],frame.data[1])
})

test('Stock search includes parallel and run while excluding private values',async t=>{
 const {w,$,wait}=await load(t,database(t))
 $('#add').click()
 const el=$('#entry').elements
 for(const [key,v] of Object.entries({player:'Maddy Siegrist',year:'2024',maker:'Panini',product:'Prizm',league:'WNBA',number:'94',purchasePrice:'33.78',parallel:'Pulsar'}))el[key].value=v
 el.variant.checked=true
 el.parallel.disabled=false
 $('.stock').open=true
 await wait(()=>$('.stock nav a'))
 const query=$('.stock input').value
 assert.match(query,/Maddy Siegrist #94 Pulsar \/499/)
 assert.doesNotMatch(query,/33.78/)
 w.resizePhoto=async()=> 'data:image/jpeg;base64,/9j/2Q=='
 const e=new w.Event('paste',{bubbles:true,cancelable:true})
 e.clipboardData={files:[{type:'image/jpeg'}]}
 $('#entry').dispatchEvent(e)
 await wait(()=>$('.thumb img'))
 assert.equal($('#filename').textContent,'Stock photo')
})
test('Save and next links a fresh phone session and rejects the previous destination',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 w.VaultQR={toCanvas:async()=>{}}
 $('#add').click()
 $('.phone-pair button').click()
 await wait(()=>$('#entry').pairId)
 const old=$('#entry').pairId
 $('#entry').elements.player.value='Maddy Siegrist'
 $('button[value=again]').click()
 await wait(()=>$('#entry')?.pairId&&$('#entry').pairId!==old)
 const call=(suffix,method='GET')=>api(new Request(origin+'/cloud/pair/'+old+suffix,{method,headers:{Origin:origin}}),env.DB)
 assert.equal((await (await call('/next')).json()).target,$('#entry').pairId)
 assert.equal((await call('')).status,410)
 $('.phone-pair button').click()
})


test('Binder zoom stays on the front, resets and saves without an API',async t=>{
 const env=database(t)
 const {w,$,wait}=await load(t,env)
 w.resizePhoto=async()=> 'data:image/jpeg;base64,/9j/2Q=='
 $('#add').click()
 $('#entry').elements.player.value='Example'
 $('.stock').open=true
 await wait(()=>$('.stock nav a'))
 assert.equal($('.stock input[type=password]'),null)
 for(const side of ['front','back']){
   $('.stock select').value=side
   const e=new w.Event('paste',{bubbles:true,cancelable:true})
   e.clipboardData={files:[{type:'image/jpeg'}]}
   $('#entry').dispatchEvent(e)
   await wait(()=>$(side==='front'?'.thumb img':'.backthumb img'))
 }
 const slider=$('.photo-fit input')
 function zoom(n){slider.value=n;slider.dispatchEvent(new w.Event('input',{bubbles:true}))}
 zoom(125)
 assert.equal($('.thumb').style.getPropertyValue('--fit'),'1.25')
 assert.equal($('.backthumb').style.getPropertyValue('--fit'),'')
 assert.equal($('.photo-fit output').value,'125%')
 $('.photo-fit button').click()
 assert.equal(slider.value,'100')
 zoom(140)
 $('#entry .primary').click()
 await wait(()=>$('.tile'))
 assert.equal($('.tile-frame').style.getPropertyValue('--fit'),'1.4')
 const visitor=await (await publicApi(new Request(origin+'/showcase/library'),env)).json()
 assert.equal(visitor.cards[0].photoZoom,140)
})

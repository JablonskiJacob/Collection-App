import test from 'node:test'
import assert from 'node:assert/strict'
import {publicApi} from './public.mjs'

const id = 'a'.repeat(64)
const card = {player:'Maddy Siegrist',qty:2,tags:['Rookie'],photoId:id}
function fixture(cards) {
  const calls = []
  const env = {
    DB:{withSession(mode){
      assert.equal(mode,'first-primary')
      return {prepare:()=>({first:async()=>{
        if (cards instanceof Error) throw cards
        return cards ? {cards:JSON.stringify(cards)} : null
      }})}
    }},
    PHOTOS:{async get(key){calls.push(key);return {body:'sample'}}}
  }
  async function get(path='library',method='GET') {
    const response=await publicApi(new Request('https://collection.sensed.fyi/showcase/'+path,{method}),env)
    assert.match(response.headers.get('Cache-Control'),/no-store/)
    return response
  }
  return {get,calls}
}

test('whitelist excludes price, metadata, inline photos and nested fields',async()=>{
  const {get}=fixture([{...card,hidden:false,price:'8',notes:'private',image:'secret',cost:10,
    tags:['Rookie','price 12',{price:5}],product:{price:5},sport:'Basketball'}])
  assert.deepEqual(await (await get()).json(),{cards:[{
    player:card.player,qty:2,tags:['Rookie'],sport:'Basketball',image:'/showcase/photos/'+id
  }]})
})

test('hidden, malformed visibility and malformed records cannot grant photo access',async()=>{
  const {get,calls}=fixture([true,null,0,1,'false','',{},[]].map(hidden=>({...card,hidden}))
    .concat([null,{},[],{...card,visibility:'private'},{...card,qty:0}]))
  assert.deepEqual(await (await get()).json(),{cards:[]})
  assert.equal((await get('photos/'+id)).status,404)
  assert.deepEqual(calls,[])
})

test('photo access is rechecked after visibility changes',async()=>{
  const cards=[{...card}]
  const {get,calls}=fixture(cards)
  const first=await get('photos/'+id)
  assert.equal(first.headers.get('Content-Type'),'image/jpeg')
  assert.equal(await first.text(),'sample')
  cards[0].hidden=true
  assert.equal((await get('photos/'+id)).status,404)
  assert.deepEqual(calls,['cards/'+id+'.jpg'])
})

test('invalid ids, unknown endpoints and uploads do not read photos',async()=>{
  const {get,calls}=fixture([{...card,photoId:id+'x'}])
  assert.equal((await (await get()).json()).cards[0].image,undefined)
  for (const path of ['photos/'+id+'x','photos/'+id,'photos/','photos/'+id+'/more','other']) {
    assert.equal((await get(path)).status,404)
  }
  assert.equal((await get('photos/'+id,'PUT')).status,405)
  assert.deepEqual(calls,[])
})

test('uninitialized library is empty, database errors stay private',async()=>{
  for (const value of [null,new Error('D1_ERROR: no such table: vault_library: SQLITE_ERROR')]) {
    assert.deepEqual(await (await fixture(value).get()).json(),{cards:[]})
  }
  const failure=await fixture(new Error('sensitive info')).get()
  assert.equal(failure.status,503)
  assert.doesNotMatch(await failure.text(),/sensitive/)
})

const backId = 'b'.repeat(64)

test('neither private prices nor other financial fields are exposed even for featured records',async()=>{
  const privateFields = {
    price:'129.99', purchasePrice:'89.99', pricePaid:'75', estimatedValue:'250',
    sellingPrice:'220', costBasis:50, financials:{total:399}, privateNotes:'bought from a friend'
  }
  const {get}=fixture([{...card,featured:true,...privateFields}])
  const response=await (await get()).json()
  const output=response.cards[0]
  assert.equal(output.featured,true)
  assert.equal(output.qty,2)
  for(const key of Object.keys(privateFields)) assert.equal(Object.hasOwn(output,key),false,key)
  assert.deepEqual(output,{player:card.player,qty:card.qty,tags:card.tags,featured:true,image:'/showcase/photos/'+id})
})

test('only boolean true adds the public featured flag',async()=>{
  const values=[true,false,'true','false',null,1,{},[],undefined]
  const {get}=fixture(values.map(featured=>({...card,featured})))
  const {cards}=await (await get()).json()
  assert.equal(cards.length,values.length)
  assert.equal(cards[0].featured,true)
  for (const c of cards.slice(1)) assert.equal(Object.hasOwn(c,'featured'),false)
})

test('both faces are projected from ids only and access to the back is rechecked',async()=>{
  const cards=[{...card,photoBackId:backId,imageBack:'data:image/jpeg;base64,private'}]
  const {get,calls}=fixture(cards)
  assert.deepEqual((await (await get()).json()).cards[0],{
    player:card.player,qty:2,tags:card.tags,image:'/showcase/photos/'+id,imageBack:'/showcase/photos/'+backId
  })
  const response=await get('photos/'+backId)
  assert.equal(response.headers.get('Content-Type'),'image/jpeg')
  assert.equal(await response.text(),'sample')
  cards[0].hidden=true
  assert.equal((await get('photos/'+backId)).status,404)
  assert.deepEqual(calls,['cards/'+backId+'.jpg'])
})

test('malformed back ids and raw URLs cannot grant access',async()=>{
  const {get,calls}=fixture(['',null,backId.toUpperCase(),backId+'x',[backId],{},undefined].map(photoBackId=>
    ({...card,photoBackId,imageBack:'/showcase/photos/'+backId})))
  const {cards}=await (await get()).json()
  for (const c of cards) assert.equal(Object.hasOwn(c,'imageBack'),false)
  assert.equal((await get('photos/'+backId)).status,404)
  assert.deepEqual(calls,[])
})

test('featured status never overrides private or malformed visibility',async()=>{
  const flags=[true,null,'true','false',1,0,{},[]].map(hidden=>({hidden}))
  flags.push({visibility:null},{visibility:'public'},{hidden:false,visibility:'private'})
  const {get,calls}=fixture(flags.map(flag=>({...card,...flag,featured:true,photoBackId:backId})))
  assert.deepEqual(await (await get()).json(),{cards:[]})
  for (const key of [id,backId]) assert.equal((await get('photos/'+key)).status,404)
  assert.deepEqual(calls,[])
})

test('Landing artwork includes only distinct, explicitly featured public front photos',async()=>{
 const list=[card,{...card,featured:true,hidden:true},{...card,featured:true,photoId:backId,price:'secret'},{...card,featured:true,photoId:backId}]
 const {get}=fixture(list)
 assert.deepEqual(await (await get('cover')).json(),{count:3,photos:['/showcase/photos/'+backId]})
 list[2].hidden=list[3].hidden=true
 assert.deepEqual(await (await get('cover')).json(),{count:1,photos:[]})
})

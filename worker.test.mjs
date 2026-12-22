import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{api} from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
const origin='https://collection.sensed.fyi'
const request=(path,options)=>new Request(origin+'/cloud/'+path,options)
test('Owner data blocked without valid identity',async()=>{
 for(const path of ['login','library','session','pair']){
 const res=await worker.fetch(request(path),{})
 assert.equal(res.status,403)
 assert.match(res.headers.get('Cache-Control'),/no-store/)
 }
})
test('Owner library handles revisions and rejects other origins',async()=>{
 const sql=new DatabaseSync(':memory:')
 const db={prepare(q){const stmt=sql.prepare(q);return {run:()=>stmt.run(),first:()=>stmt.get(),bind:(...args)=>({run:()=>({meta:stmt.run(...args)})})}}}
 const cards=[{player:'Test',qty:1,tags:[]}]
 const put=(revision,site=origin)=>api(request('library',{method:'PUT',headers:{'Content-Type':'application/json',Origin:site},body:JSON.stringify({revision,cards})}),db)
 assert.equal((await put(0,'https://example.org')).status,403)
 assert.equal((await put(0)).status,200)
 assert.equal((await put(0)).status,409)
 assert.equal((await put(1)).status,200)
 assert.deepEqual(await (await api(request('library'),db)).json(),{revision:2,cards})
 sql.close()
})

test('Private photos require an owner, write only once and round-trip outside D1',async()=>{
 const sql=new DatabaseSync(':memory:')
 const db={prepare(q){const stmt=sql.prepare(q);return {run:()=>stmt.run(),first:()=>stmt.get(),bind:(...args)=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}}}
 const objects=new Map()
 let writes=0
 const bucket={head:key=>objects.has(key),put:(key,data)=>{writes++;objects.set(key,{body:data})},get:key=>objects.get(key)}
 const bytes=Buffer.from([255,216,255,217])
 const id=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex')
 const put=(key,site=origin)=>request('photos/'+key,{method:'PUT',headers:{Origin:site,'Content-Type':'image/jpeg','Content-Length':String(bytes.length)},body:bytes})
 assert.equal((await worker.fetch(put(id),{DB:db,PHOTOS:bucket})).status,403)
 assert.equal((await api(put(id,'https://example.org'),db,bucket)).status,403)
 assert.equal((await api(put('a'.repeat(64)),db,bucket)).status,400)
 for(let i=0;i<2;i++)assert.equal((await api(put(id),db,bucket)).status,200)
 assert.equal(writes,1)
 const read=await api(request('photos/'+id),db,bucket)
 assert.deepEqual(Buffer.from(await read.arrayBuffer()),bytes)
 assert.match(read.headers.get('cache-control'),/no-store/)
 sql.prepare("INSERT INTO vault_photos VALUES('quota',4999999996)").run()
 objects.clear()
 const other=Buffer.from([255,216,255,218])
 const hash=Buffer.from(await crypto.subtle.digest('SHA-256',other)).toString('hex')
 assert.equal((await api(new Request(put(hash),{body:other}),db,bucket)).status,507)
 sql.close()
})


test('Stock search restricts requests to owner, same origin and eBay image IDs',async()=>{
 const {stock}=await import('./worker.mjs')
 const search=(site,key)=>request('stock',{method:'POST',headers:{Origin:site},body:JSON.stringify({q:'Maddy',key})})
 assert.equal((await worker.fetch(search(origin),{})).status,403)
 assert.equal((await stock(search('https://other.test'),{})).status,403)
 assert.equal((await stock(search(origin),{})).status,428)
 const result=await stock(search(origin,'a'.repeat(64)),{},async()=>Response.json({organic_results:[
   {thumbnail:'https://i.ebayimg.com/images/g/Good_123/s-l500.webp',title:'Card'},
   {thumbnail:'https://example.org/images/g/Bad_123/s-l500.webp',title:'Bad'}
 ]}))
 assert.deepEqual((await result.json()).items,[{id:'Good_123',title:'Card'}])
})

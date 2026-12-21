import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{api} from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
const origin='https://collection.sensed.fyi'
const request=(path,options)=>new Request(origin+'/cloud/'+path,options)
test('Owner data blocked without valid identity',async()=>{
 for(const path of ['login','library','session']){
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

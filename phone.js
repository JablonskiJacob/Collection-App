async function loadQR(){
 if(window.VaultQR)return
 await new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.onload=resolve
   script.onerror=reject
   script.src='/cards/qr.js'
   document.head.append(script)
 })
}
function phonePair(form,dialog,receive,previous){
 const panel=document.createElement('div')
 panel.className='phone-pair'
 panel.innerHTML='<button type=button>Photograph with phone</button><div hidden><canvas aria-label="Scan with your phone camera"></canvas><p>Scan with your phone camera and sign in as the owner. Keep this draft open. Code lasts 15 minutes. For batches, use Save + next in series here, then Next card on your phone.</p><strong role=status></strong></div>'
 form.querySelector('.photo-pair').before(panel)
 const button=panel.firstChild,details=panel.lastChild,status=panel.querySelector('strong')
 let current
 function end(session){
   clearTimeout(session.timer)
   if(session.path)cloudRequest(session.path,{method:'DELETE',keepalive:true}).catch(()=>{})
   if(current!==session)return
   delete form.pairId
   current=null
   details.hidden=true
   button.textContent='Photograph with phone'
 }
 function cleanup(){
   if(form.isConnected&&dialog.open)return
   dialog.removeEventListener('close',cleanup)
   if(current)end(current)
 }
 dialog.addEventListener('close',cleanup)
 const active=s=>current===s&&dialog.open&&form.isConnected
 async function poll(s){
   if(!active(s))return end(s)
   try{
     const state=await cloudRequest(s.path)
     for(const side of ['front','back']){
       if(!state[side+'_id']||state[side+'_id']===s[side])continue
       const {image,version}=await cloudRequest(s.path+'/'+side)
       if(!active(s)||form.dataset.processing)return
       receive(side,image)
       s[side]=version
     }
     status.textContent=s.front&&s.back?'Both photos received. Review below.':s.front?'Front received':s.back?'Back received':'Waiting for photos…'
   }catch(e){
     if(!active(s))return
     if([401,403,410].includes(e.status)||Date.now()>s.expires){
       end(s)
       button.textContent='Pairing ended · Scan again'
     }else status.textContent='Connection interrupted. Retrying…'
   }finally{
     if(active(s))s.timer=setTimeout(()=>poll(s),2500)
   }
 }
 async function connect(from){
   if(current)return end(current)
   const s=current={}
   button.textContent='Cancel pairing'
   status.textContent=''
   try{
     await loadQR()
     if(!active(s))return
     const {id,expires}=await cloudRequest('/cloud/pair'+(from?'?from='+from:''),{method:'POST'})
     s.path='/cloud/pair/'+id
     s.expires=expires
     if(!active(s))return end(s)
     await window.VaultQR.toCanvas(panel.querySelector('canvas'),location.origin+s.path+'/camera',{width:220})
     if(!active(s))return
     form.pairId=id
     button.textContent='End pairing'
     if(from)panel.querySelector('p').textContent='Tap Next card on your phone. Or scan this new code.'
     details.hidden=false
     poll(s)
   }catch{
     if(active(s)){
       end(s)
       button.textContent='Could not pair · Try again'
     }
   }
 }
 button.onclick=()=>connect()
 if(previous)connect(previous)
}

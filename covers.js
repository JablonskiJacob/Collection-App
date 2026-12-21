async function resizePhoto(file){
  const pic=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1200/Math.max(pic.width,pic.height))
  canvas.width=pic.width*scale
  canvas.height=pic.height*scale
  canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height)
  pic.close()
  return canvas.toDataURL('image/jpeg',.86)
}
let coverStorage
async function covers(){
  if(!coverStorage)coverStorage=new Promise(resolve=>{
  const request=indexedDB.open('roster-covers',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('photos')
  request.onsuccess=()=>resolve(request.result)
  })
  const storage=await coverStorage
    for(const container of document.querySelectorAll('[data-cover]')){
      if(container.querySelector('.cover-control'))continue
      const key=container.dataset.cover
      const control=document.createElement('button')
      control.className='cover-control'
      control.type='button'
      control.title=control.ariaLabel='Change local cover photo for '+key
      control.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h4l2-3h6l2 3h4v14H3Z"/><circle cx="12" cy="13" r="4"/></svg>'
      container.append(control)
      let custom=false
      function show(src){
        container.querySelector('.cover-image')?.remove()
        if(!src)return
        const photo=new Image()
        photo.alt=''
        photo.className='cover-image'
        photo.src=src
        container.firstElementChild.prepend(photo)
      }
      function fallback(){
        if(typeof data==='function')show(data().find(c=>c.image&&matches(c,key))?.image)
        else if(key==='Sports Cards'){
          const cards=indexedDB.open('roster-local',1)
          cards.onupgradeneeded=()=>cards.result.createObjectStore('cards')
          cards.onsuccess=()=>{
            const read=cards.result.transaction('cards').objectStore('cards').get('library')
            read.onsuccess=()=>{if(!custom)show(read.result?.find(c=>c.image)?.image)}
            cards.result.close()
          }
        }else show(null)
      }
      const read=storage.transaction('photos').objectStore('photos').get(key)
      read.onsuccess=()=>{custom=!!read.result;if(custom)show(read.result);else fallback()}
      control.onclick=()=>{
        const modal=document.createElement('dialog')
        modal.className='cover-modal'
        modal.innerHTML='<h3></h3><p>Choose a photo for this browser only. A landscape photo with the subject on the right works best.</p><input type=file accept="image/*"><p role=status></p><button>Cancel</button> <button>Use default</button>'
        modal.querySelector('h3').textContent=key+' cover'
        document.body.append(modal)
        modal.onclose=()=>modal.remove()
        const [cancel,reset]=modal.querySelectorAll('button')
        cancel.onclick=()=>modal.close()
        reset.hidden=!custom
        reset.onclick=()=>write(null)
        const error=()=>modal.querySelector('[role=status]').textContent='Could not save. Check image format or browser storage.'
        function write(src){
          const tx=storage.transaction('photos','readwrite')
          const store=tx.objectStore('photos')
          if(src)store.put(src,key)
          else store.delete(key)
          tx.oncomplete=()=>{custom=!!src;if(src)show(src);else fallback();modal.close()}
          tx.onabort=error
        }
        modal.querySelector('input').onchange=async e=>{
          const file=e.target.files[0]
          if(file)try{const src=await resizePhoto(file);if(modal.open)write(src)}catch{error()}
        }
        modal.showModal()
      }
    }
}

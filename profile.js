// Owner and local profiles only. The public showcase renders its own details.
function viewCard(i) {
  if (typeof hosted !== 'undefined' && hosted && !owner) return
  const card = data()[i]
  if (!card) return
  const kind = kindOf(card)
  const badges = [kind, ...card.tags.filter(tag => !['Base','Insert'].includes(tag))]
  if(card.featured&&!card.hidden)badges.unshift('★ Featured')
  const collections = [...pcs, ...teams].filter(name => matches(card,name))
  const price = card.price !== '' && card.price != null && Number.isFinite(Number(card.price))
    ? Number(card.price).toLocaleString('en-US',{style:'currency',currency:'USD'}) : ''
  const paid = card.purchasePrice !== '' && card.purchasePrice != null && Number.isFinite(Number(card.purchasePrice))
    ? Number(card.purchasePrice).toLocaleString('en-US',{style:'currency',currency:'USD'}) : ''
  const rows = [
    ['Visibility',demo?'':card.hidden?'Private':'Public'],
    ['Insert',kind === 'Insert' ? card.insert : ''],
    ['Parallel',parallelLabel(card)],
    ['Card number',card.number],
    ['Team',card.team],
    ['College',card.school],
    ['Paid per card · Private',paid],
    ['Est. value · Private',price],
    ['Quantity',card.qty]
  ]
  const product = [card.year,card.maker,card.product].filter(Boolean).join(' ')
  box.innerHTML = `<article class="card-profile" aria-labelledby="profile-name">
    <div class="profile-top"><span class="tag">${demo?'Demo · fictional card':'My collection'}</span>
      <button type="button" id="profile-close" aria-label="Close card profile" autofocus>×</button>
    </div>
    <div class="profile-body">
      <div class="profile-art">${art(card)}
        ${card.imageBack?'<button id="flip-card" type="button">Show back ↻</button>':''}
      </div>
      <div class="profile-info">
        <small>${esc([card.sport,card.league].filter(Boolean).join(' · '))}</small>
        <h2 id="profile-name">${esc(card.player)}</h2>
        ${product?`<p>${esc(product)}</p>`:''}
        <div class="profile-badges">${badges.map(tag => `<span>${esc(tag==='Rookie'?'Rookie (RC)':tag)}</span>`).join('')}</div>
        <dl>${rows.filter(([,v])=>v!=null && v!=='').map(([label,v]) => `<div><dt>${label}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${collections.length ? `<small>In ${esc(collections.map(name=>pcs.includes(name)?name+' PC':name).join(' · '))}</small>`:''}
        ${demo?'':`<div class="profile-sharing">
          <button type="button" id="profile-visibility">${card.hidden?'Make public':'Hide'}</button>
          <button type="button" id="profile-feature" ${card.hidden?'disabled':''}>${card.featured&&!card.hidden?'Unfeature':'Feature'}</button>
          ${hosted&&card.id&&!card.hidden?'<a href="?showcase&amp;card='+encodeURIComponent(card.id)+'" target="_blank" rel="noopener">Open public link ↗</a>':''}
          <small>Making this card public also shares its front and back photos. Only public cards can be featured.</small>
        </div>`}
      </div>
    </div>
    <div id="error" role="alert"></div>
    <div class="profile-actions">
      ${demo ? '' : '<button type="button" id="profile-add">+1 copy</button>'}
      <button type="button" class="primary" id="profile-edit">${demo?'Add a card of my own':'Edit card'}</button>
    </div>
  </article>`
  $('profile-close').onclick = () => box.close()
  if(card.imageBack){
    const flip=$('flip-card')
    let back=false
    flip.onclick=()=>{
      back=!back
      flip.parentElement.firstElementChild.outerHTML=back?
        '<img alt="Card back" src="'+esc(card.imageBack)+'">':art(card)
      flip.textContent=back?'Show front ↻':'Show back ↻'
    }
  }
  $('profile-edit').onclick = () => {
    box.close()
    if (demo) {
      switchMode(false)
      edit(-1)
    } else edit(i)
  }
  if (!demo) {
    const update=changes=>save(mine.map(item=>item===card?{...item,...changes}:item))
    $('profile-add').onclick = () => update({qty:Number(card.qty)+1})
    $('profile-visibility').onclick = () => {
      if(card.hidden&&!confirm('Make this card and both photos visible to everyone?'))return
      update({hidden:!card.hidden,featured:false})
    }
    $('profile-feature').onclick = () => {
      if(!card.hidden)update({featured:!card.featured})
    }
  }
  box.showModal()
  box.scrollTop = 0
}

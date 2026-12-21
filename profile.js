// Read-only presentation of a card. Edits and quantity changes use the existing save flow.
function viewCard(i) {
  const card = data()[i]
  if (!card) return
  const kind = kindOf(card)
  const badges = [kind, ...card.tags.filter(tag => !['Base','Insert'].includes(tag))]
  const collections = [...pcs, ...teams].filter(name => matches(card,name))
  const price = card.price !== '' && card.price != null && Number.isFinite(Number(card.price))
    ? Number(card.price).toLocaleString('en-US',{style:'currency',currency:'USD'}) : ''
  const rows = [
    ['Insert',kind === 'Insert' ? card.insert : ''],
    ['Parallel',card.parallel],
    ['Card number',card.number],
    ['Team',card.team],
    ['College',card.school],
    ['Value per card',price],
    ['Quantity',card.qty]
  ]
  const product = [card.year,card.maker,card.product].filter(Boolean).join(' ')
  box.innerHTML = `<article class="card-profile" aria-labelledby="profile-name">
    <div class="profile-top"><span class="tag">${demo?'Demo · fictional card':'My collection'}</span>
      <button type="button" id="profile-close" aria-label="Close card profile" autofocus>×</button>
    </div>
    <div class="profile-body">
      <div class="profile-art">${art(card)}</div>
      <div class="profile-info">
        <small>${esc([card.sport,card.league].filter(Boolean).join(' · '))}</small>
        <h2 id="profile-name">${esc(card.player)}</h2>
        ${product?`<p>${esc(product)}</p>`:''}
        <div class="profile-badges">${badges.map(tag => `<span>${esc(tag==='Rookie'?'Rookie (RC)':tag)}</span>`).join('')}</div>
        <dl>${rows.filter(([,v])=>v!=null && v!=='').map(([label,v]) => `<div><dt>${label}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${collections.length ? `<small>In ${esc(collections.map(name=>pcs.includes(name)?name+' PC':name).join(' · '))}</small>`:''}
      </div>
    </div>
    <div id="error" role="alert"></div>
    <div class="profile-actions">
      ${demo ? '' : '<button type="button" id="profile-add">+1 copy</button>'}
      <button type="button" class="primary" id="profile-edit">${demo?'Add a card of my own':'Edit card'}</button>
    </div>
  </article>`
  $('profile-close').onclick = () => box.close()
  $('profile-edit').onclick = () => {
    box.close()
    if (demo) {
      switchMode(false)
      edit(-1)
    } else edit(i)
  }
  if (!demo) $('profile-add').onclick = () => {
    save(mine.map(item => item === card ? {...item,qty:Number(item.qty)+1} : item))
  }
  box.showModal()
  box.scrollTop = 0
}

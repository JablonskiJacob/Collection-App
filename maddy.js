// Single-player cards only. Number distinguishes Select's Concourse and Premier Level tiers.
globalThis.maddyCards = [
  ['2023','Prizm','135','','Rookie'],
  ['2023','Origins','90','','Rookie'],
  ['2023','Origins','9','Works in Progress'],
  ['2024','Prizm','94'],
  ['2024','Prizm','10','Fireworks'],
  ['2024','Origins','31'],
  ['2024','Origins','2','Art Nouveau Memorabilia','Memorabilia'],
  ['2024','Origins','2','Origins Autographs','Autograph'],
  ['2024','Select','61'],   // Concourse
  ['2024','Select','154'],  // Premier Level
  ['2024','Select','25','Draft Selections Signatures','Autograph'],
  ['2024','Select','10','Select Future'],
  ['2024','Select','30','Selective Swatches','Memorabilia'],
  ['2025','Prizm','50'],
  ['2025','Select','77'],   // Concourse
].map(([year,product,number,insert='',...tags])=>{
  const path=year+'-panini-'+product.toLowerCase()+'-wnba-basketball'
  const source=year==='2023'
    ? 'https://www.cardboardconnection.com/'+path+'-cards'
    : 'https://www.checklistinsider.com/'+path
  return {
    player:'Maddy Siegrist', year, sport:'Basketball', league:'WNBA', maker:'Panini',
    product, team:'Dallas Wings', school:'Villanova', number,
    kind:insert?'Insert':'Base', insert, tags:insert?['Insert',...tags]:tags, source
  }
})

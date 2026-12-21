// Single-player cards only. Number distinguishes Select's Concourse and Premier Level tiers.
globalThis.maddyCards = [
  ['2023','Prizm','135','','Rookie'],
  ['2023','Origins','90','','Rookie'],
  ['2023','Origins','9','Works in Progress'],
  ['2024','Prizm','94'],
  ['2024','Prizm','10','Fireworks'],
  ['2024','Origins','31'],
  ['2024','Origins','AN-MDS','Art Nouveau Memorabilia','Memorabilia'],
  ['2024','Origins','OA-MDS','Origins Autographs','Autograph'],
  ['2024','Select','61'],   // Concourse
  ['2024','Select','154'],  // Premier Level
  ['2024','Select','DSS-MS','Draft Selections Signatures','Autograph'],
  ['2024','Select','10','Select Future'],
  ['2024','Select','SW-MS','Selective Swatches','Memorabilia'],
  ['2024','Prizm Monopoly','59'],
  ['2025','Impeccable','2','','Numbered'], // Base /75
  ['2025','Donruss','20'],
  ['2025','Prizm','50'],
  ['2025','Select','77'],   // Concourse
  ['2025','Select','153'],  // Premier Level
  ['2025','Select','SP-MS','Sparks','Memorabilia'],
].map(([year,product,number,insert='',...tags])=>{
  const path=year+(product==='Donruss'?'-':'-panini-')+product.toLowerCase().replaceAll(' ','-')+'-wnba-basketball'
  // Numbered checklist positions are not necessarily printed card numbers.
  const printedNumbers={
    'DSS-MS':'https://www.tcdb.com/Checklist.cfm/sid/475757/2024-Panini-Select-WNBA---Draft-Selections-Signatures',
    'AN-MDS':'https://www.sportscardspro.com/console/basketball-cards-2024-panini-origins-wnba-art-nouveau-memorabilia',
    'OA-MDS':'https://www.sportscardspro.com/game/basketball-cards-2024-panini-origins-wnba-autograph/maddy-siegrist-oa-mds',
    // TCDB lists SW-MS on the purple and gold parallels.
    'SW-MS':'https://www.tcdb.com/Checklist.cfm/sid/465559/2024-Panini-Select-WNBA-Selective-Swatches-Prizms-Purple',
    'SP-MS':'https://www.tcdb.com/Checklist.cfm/sid/671405/2025-Panini-Select-WNBA-Sparks'
  }
  const source=printedNumbers[number] || (year==='2023'
    ? 'https://www.cardboardconnection.com/'+path+'-cards'
    : 'https://www.checklistinsider.com/'+path)
  return {
    player:'Maddy Siegrist', year, sport:'Basketball', league:'WNBA', maker:'Panini',
    product, team:'Dallas Wings', school:'Villanova', number,
    kind:insert?'Insert':'Base', insert, tags:insert?['Insert',...tags]:tags, source,
    ...(number==='SW-MS'?{numberUnverified:true}:{})
  }
})

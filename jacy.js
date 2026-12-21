// 2024 Dallas Wings team checklists. Select base #60 Concourse, #134 Premier Level, #240 Courtside.
globalThis.jacyCards = [
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm","team":"Dallas Wings","school":"Ohio State","number":"4","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-prizm-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm","team":"Dallas Wings","school":"Ohio State","number":"141","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-prizm-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm","team":"Dallas Wings","school":"Ohio State","number":"2","kind":"Insert","insert":"Groovy","tags":["Insert"],"source":"https://www.checklistinsider.com/2024-panini-prizm-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm","team":"Dallas Wings","school":"Ohio State","number":"3","kind":"Insert","insert":"Kaleidoscopic","tags":["Insert"],"source":"https://www.checklistinsider.com/2024-panini-prizm-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm","team":"Dallas Wings","school":"Ohio State","number":"SG-JS","kind":"Insert","insert":"Signatures","tags":["Insert","Autograph"],"source":"https://www.tcdb.com/ViewCard.cfm/sid/493913/cid/28033059/2024-?PageIndex=1"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Select","team":"Dallas Wings","school":"Ohio State","number":"60","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-select-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Select","team":"Dallas Wings","school":"Ohio State","number":"134","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-select-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Select","team":"Dallas Wings","school":"Ohio State","number":"240","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-select-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Select","team":"Dallas Wings","school":"Ohio State","number":"25","kind":"Insert","insert":"Snapshots","tags":["Insert"],"source":"https://www.checklistinsider.com/2024-panini-select-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Select","team":"Dallas Wings","school":"Ohio State","number":"AM-JS","kind":"Insert","insert":"Autographed Memorabilia","tags":["Insert","Autograph","Memorabilia"],"source":"https://www.tcdb.com/Checklist.cfm/sid/464851/2024-Panini-Select-WNBA---Autographed-Memorabilia-Purple"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Origins","team":"Dallas Wings","school":"Ohio State","number":"84","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-origins-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Origins","team":"Dallas Wings","school":"Ohio State","number":"5","kind":"Insert","insert":"Prototypes","tags":["Insert"],"source":"https://www.checklistinsider.com/2024-panini-origins-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Origins","team":"Dallas Wings","school":"Ohio State","number":"AN-JS","kind":"Insert","insert":"Art Nouveau Memorabilia","tags":["Insert","Memorabilia"],"source":"https://www.tcdb.com/Checklist.cfm/sid/465208/2024-Panini-Origins-WNBA---Art-Nouveau-Memorabilia-Gold"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm Monopoly","team":"Dallas Wings","school":"Ohio State","number":"67","kind":"Base","insert":"","tags":["Rookie"],"source":"https://www.checklistinsider.com/2024-panini-prizm-monopoly-wnba-basketball"},
  {"player":"Jacy Sheldon","year":"2024","sport":"Basketball","league":"WNBA","maker":"Panini","product":"Prizm Monopoly","team":"Dallas Wings","school":"Ohio State","number":"WMB-4","kind":"Insert","insert":"Money Blast White","tags":["Insert"],"source":"https://www.checklistinsider.com/2024-panini-prizm-monopoly-wnba-basketball"}
]

// Select tiers are base cards. The set number distinguishes Concourse and Premier Level.
// Keep the team printed in each checklist, including the mid-season trade.
globalThis.jacyCards.push(...[
  ['2025','Prizm','Washington Mystics','113'],
  ['2025','Prizm','Washington Mystics','SG-JS','Signatures','Autograph'],
  ['2025','Select','Washington Mystics','73'], // Concourse
  ['2025','Select','Washington Mystics','198'], // Premier Level
  ['2025','Select','Washington Mystics','CAS-JS','Courtside Action Signatures','Autograph'],
  ['2025','Donruss','Connecticut Sun','33'],
  ['2025','Donruss','Connecticut Sun','18','Jersey Series','Memorabilia'],
  ['2025','Donruss','Connecticut Sun','SS-JS','Signature Series','Autograph'],
  ['2025','Impeccable','Connecticut Sun','8','','Numbered'], // Base /75
  ['2024','Select','Dallas Wings','DSS-JS','Draft Selections Signatures','Autograph']
].map(([year,product,team,number,insert='',...tags])=>{
  const printedSource={
    "18": "https://www.tcdb.com/Checklist.cfm/sid/566988/2025-Donruss-WNBA---Jersey-Series",
    "SG-JS": "https://www.tcdb.com/ChecklistByName.cfm/sid/633764/2025-Panini-Prizm-WNBA-Signatures",
    "CAS-JS": "https://www.tcdb.com/Checklist.cfm/sid/669993/2025-Panini-Select-WNBA-Courtside-Action-Signatures-Flash",
    "SS-JS": "https://www.tcdb.com/Checklist.cfm/sid/572541/2025-Donruss-WNBA---Signature-Series",
    "DSS-JS": "https://www.tcdb.com/Checklist.cfm/sid/475757/2024-Panini-Select-WNBA---Draft-Selections-Signatures"
}
  const productPath=product==='Donruss'?'donruss':'panini-'+product.toLowerCase()
  return {
    player:'Jacy Sheldon',year,sport:'Basketball',league:'WNBA',maker:'Panini',
    product,team,school:'Ohio State',number,kind:insert?'Insert':'Base',insert,
    tags:insert?['Insert',...tags]:tags,
    source:(insert && printedSource[number]) || 'https://www.checklistinsider.com/'+year+'-'+productPath+'-wnba-basketball'
  }
}))

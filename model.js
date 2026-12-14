export const statuses=['Zaplanowany','W toku','Do rozliczenia','Rozliczony','Zakończony']
export const fields=['Trasa','Kabel z zapasem','Słupy','Stelaże','Poprzeczniki','Wycinka']
export const units=['m','m','szt.','szt.','szt.','mb']
export const fmt=n=>n.toLocaleString('pl-PL',{maximumFractionDigits:2})
export const key=s=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('pl')
export function sum(entries){
 const totals=fields.map(()=>0), extras=new Map()
 for(const e of entries){
  totals.forEach((v,i)=>totals[i]+=Math.round(e.q[i]*100))
  for(const a of e.more){
   const id=JSON.stringify([e.project,key(a.name),key(a.unit)])
   const x=extras.get(id)||{...a,project:e.project,n:0}
   x.n+=Math.round(a.n*100)
   extras.set(id,x)
  }
 }
 return {q:totals.map(v=>v/100),more:Array.from(extras.values(),x=>({...x,n:x.n/100}))}
}
export function lines(e){
 return [...fields.flatMap((f,i)=>e.q[i]?[f+' '+fmt(e.q[i])+' '+units[i]]:[]),...e.more.map(a=>a.name+' '+fmt(a.n)+' '+a.unit)]
}
export function weekOf(date,shift=0){
 const d=new Date(date+'T00:00:00Z')
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return null
 d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7+shift*7)
 const start=d.toISOString().slice(0,10)
 d.setUTCDate(d.getUTCDate()+6)
 const end=d.toISOString().slice(0,10)
 const pl=s=>s.split('-').reverse().join('.')
 return {start,end,label:pl(start)+' – '+pl(end)}
}
export function weekly(s,week){
 const groups=new Map()
 for(const e of s.entries){
  if(e.plan||e.date<week.start||e.date>week.end||(!e.q[0]&&!e.q[1]))continue
  const team=(e.team||'').trim(),id=key(team)
  if(!groups.has(id))groups.set(id,{id,name:team||'Bez przypisanej ekipy',entries:[],orders:new Set()})
  const g=groups.get(id),o=s.orders.find(x=>x.id===e.order)
  const p=s.projects.find(x=>x.id===o.parent)
  const orderName=[s.clients.find(c=>c.id===p.parent).name,p.name,o.name].join(' · ')
  g.orders.add(orderName)
  g.entries.push({...e,orderName,q:[e.q[0],e.q[1],0,0,0,0],more:[],note:'',files:[]})
 }
 return [...groups.values()].sort((a,b)=>Number(!a.id)-Number(!b.id)||a.name.localeCompare(b.name,'pl',{numeric:true}))
  .map(g=>({...g,orders:[...g.orders],entries:g.entries.sort((a,b)=>a.date.localeCompare(b.date))}))
}

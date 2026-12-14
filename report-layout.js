import {fields,fmt,sum,units} from './model.js'

const navy='#103554',muted='#4b677b',teal='#00768b',sky='#e7f7fa',paper='#f2f6fa'
const date=d=>d.split('-').reverse().join('.')
const meters=n=>fmt(n)+' m'
const pair=e=>e.q.slice(0,2).map(meters)
const material=e=>[...fields.slice(2).flatMap((f,i)=>e.q[i+2]?[[f,fmt(e.q[i+2])+' '+units[i+2]]]:[]),...e.more.map(a=>[a.name,fmt(a.n)+' '+a.unit])]
function collect(items,by){
 const groups=new Map()
 for(const e of items){
  const k=by(e)
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(e)
 }
 return [...groups.values()]
}
export function drawReport(doc,client,groups,{week=false,photos=false,details=false,issuer='OpticPro',customer='',demo=false}={}){
 const entries=groups.flatMap(g=>g.entries)
 const dates=entries.map(e=>e.date).sort()
 const range=week?client:dates.length?date(dates[0])+(dates.at(-1)!==dates[0]?' – '+date(dates.at(-1)):''):''
 const title=week?'Rozliczenie tygodniowe':'Raport z wykonanych prac'
 const single=groups.length===1&&groups[0].orders.length===1
 const titleName=week?(groups.length===1?groups[0].name:'Wszystkie ekipy'):single?groups[0].orders[0]:'Zestawienie zleceń'
 const W=doc.page.width-84
 let y=0,num=0
 function font(size){return doc.fontSize(size)}
 function height(str,w,size){return font(size).heightOfString(str,{width:w,lineGap:1})}
 function text(str,x,top,w,size,color=navy,align='left',bold=false){
  if(!str)return
  while(size>9&&font(size).widthOfString(str)>w-2&&align==='right')size--
  doc.save()
  font(size).fillColor(color).strokeColor(color).lineWidth(size*.023)
  doc.text(str,x,top,{width:w,align,lineGap:1,stroke:bold,fill:true})
  doc.restore()
 }
 function rect(x,top,w,h,c,r=0){doc.roundedRect(x,top,w,h,r).fill(c)}
 function header(){
  num++
  text('Optic',42,28,54,18,teal,'left',true)
  text('Pro',font(18).widthOfString('Optic')+42,28,54,18,navy,'left',true)
  text((demo?'DEMO     •     ':'')+title+'     •     '+num,140,33,W-98,10,muted,'right')
  rect(42,57,W,1,'#d7e5ed');rect(42,56,36,3,'#00bed8')
  y=75
 }
 function room(n){if(y+n>792){doc.addPage();header();return true}return false}
 function label(str,size=15,after=5,keep=0){
  const h=height(str,W,size)
  room(h+after+keep)
  text(str,42,y,W,size,navy,'left',true);y+=h+after
 }
 function table(head,rows,columns=[.53,.22,.25]){
  const widths=columns.map(v=>W*v)
  function row(values,heading=false){
   const size=heading?11:13
   const h=Math.max(heading?29:34,...values.map((v,i)=>height(v,widths[i]-20,size)+14))
   if(!heading&&room(h))row(head,true)
   if(heading)rect(42,y,W,h,paper,5)
   else rect(42,y+h-1,W,0.65,'#dbe6eb')
   let x=42
   values.forEach((v,i)=>{
    text(v,x+10,y+7,widths[i]-20,size,heading?muted:navy,i===0?'left':'right',!heading&&i>0)
    x+=widths[i]
   })
   y+=h
  }
  room(70);row(head,true)
  rows.forEach(v=>row(v))
  y+=17
 }
 function paragraph(str){
  let pending=''
  function flush(){
   const h=height(pending,W,12)+4
   room(h);text(pending,42,y,W,12,muted);y+=h;pending=''
  }
  for(const word of str.split(/\s+/)){
   if(pending&&height(pending+' '+word,W,12)>130)flush()
   pending+=(pending?' ':'')+word
  }
  if(pending)flush()
 }
 header()
 label(titleName,23,4)
 function term(e){
  const {start,end}=e?.schedule||{}
  return start&&end?(start===end?date(start):date(start)+' – '+date(end)):end?'do '+date(end):start?'od '+date(start):'nie podano'
 }
 if(week){text(range,42,y,W,13,muted);y+=34}
 else{
  if(single){
   paragraph([groups[0].name,...new Set(entries.flatMap(e=>[e.schedule?.place,e.place]).filter(Boolean))].join(' · '))
   paragraph('Termin zlecenia: '+term(entries[0]))
  }
  if(range)paragraph('Prace wykonano: '+range)
  y+=10
  const w=(W-26)/2
  const names=[[client,customer].filter(Boolean).join('\n'),issuer||'OpticPro']
  const h=Math.max(...names.map(v=>height(v,w,12)))+40
  room(h+90)
  names.forEach((v,i)=>{
   const x=42+i*(w+26)
   text(i?'WYKONAWCA':'ZLECENIODAWCA',x,y,w,10,teal,'left',true)
   text(v,x,y+17,w,12)
  })
  y+=h
 }
 const total=sum(entries)
 pair(total).forEach((value,i)=>{
  const w=(W-12)/2,x=42+i*(w+12)
  rect(x,y,w,77,i?sky:navy,9)
  text(i?'Kabel z zapasem':'Długość trasy',x+15,y+11,w-30,12,i?teal:'#c0edf6')
  let size=25
  while(size>11&&font(size).widthOfString(value)>w-32)size--
  text(value,x+15,y+31,w-30,size,i?navy:'#ffffff','left',true)
 })
 y+=99
 const headings=first=>[first,'Trasa','Kabel']
 if(week&&groups.length>1){
  label('Metry według ekip',16,9,70)
  table(headings('Ekipa'),groups.map(g=>[g.name,...pair(sum(g.entries))]))
 }
 for(const g of groups){
  if(!g.entries.length)continue
  if(week&&groups.length>1&&!details)continue
  const byOrder=collect(g.entries,e=>e.order)
  if(week||!single){
  label(week?(groups.length===1?'Prace ekipy':g.name):g.name,16,8,90)
  table(headings('Zlecenie'),byOrder.map(items=>{
   const e=items[0],places=[...new Set(items.map(x=>x.place).filter(Boolean))]
   const name=week?e.orderName:e.orderName+'\nTermin: '+term(e)
   return [[name,...places.slice(0,4)].join('\n'),...pair(sum(items))]
  }))
  }
  if(week)continue
  const work=material(sum(g.entries))
  const cables=collect(g.entries.filter(e=>e.q[1]),e=>e.cable?.trim().toLowerCase()||'')
  for(const rows of cables.reverse())work.unshift(['Kabel · '+(rows[0].cable||'bez podanego rodzaju'),meters(sum(rows).q[1])])
  if(work.length){
   label('Materiałówka',16,7,72)
   table(['Wykonane prace i materiały','Ilość'],work,[.7,.3])
  }
 }
 if(details&&!week){
  doc.addPage();header();label('Wpisy z terenu',20,16,100)
  for(const g of groups)for(const e of [...g.entries].sort((a,b)=>a.date.localeCompare(b.date))){
   label(g.name+' · '+e.orderName,14,4,94)
   paragraph([date(e.date),e.place,e.cable].filter(Boolean).join('   ·   '))
   if(e.q[0]||e.q[1])paragraph('Trasa '+meters(e.q[0])+'      Kabel z zapasem '+meters(e.q[1]))
   for(const [name,value] of material(e))paragraph(name+'   '+value)
   if(e.note)paragraph('Uwagi: '+e.note)
   y+=14
  }
 }
 if(photos){
  let slot=0
  for(const g of groups)for(const e of g.entries)for(const f of e.files.filter(x=>['image/jpeg','image/png'].includes(x.type))){
   if(slot%2===0){doc.addPage();header();label('Dokumentacja zdjęciowa',20,7)}
   y=118+slot%2*337
   const point=[f.kind==='Inne'?'':f.kind,f.number].filter(Boolean).join(' ')||'Zdjęcie '+(slot+1)
   doc.fontSize(14).fillColor(navy).text(point,42,y,{width:340,height:19,ellipsis:true})
   text(date(e.date),389,y,W-347,12,muted,'right')
   const caption=[e.orderName,e.place,f.example?'Przykład wygenerowany przez AI':''].filter(Boolean).join(' · ')
   doc.fontSize(11).fillColor(muted).text(caption,42,y+20,{width:W,height:29,ellipsis:true})
   rect(42,y+51,W,268,paper,8)
   try{doc.image(f.path,42,y+51,{fit:[W,268],align:'center',valign:'center'})}
   catch{text('Nie udało się dodać zdjęcia',58,y+90,W-32,12)}
   slot++
  }
 }
}

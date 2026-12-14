import {sum,lines} from './model.js'

export async function report(client,groups,photos){
 const doc=new PDFDocument({size:'A4',margin:46,info:{Title:'OpticPro – Zestawienie prac'}})
 const font=await (await fetch('./fonts/pdf.ttf')).arrayBuffer()
 doc.font(font)
 const parts=[];const ready=new Promise((ok,fail)=>{doc.on('data',v=>parts.push(v));doc.on('end',()=>ok(new Blob(parts,{type:'application/pdf'})));doc.on('error',fail)})
 const navy='#102e50',blue='#007b98'
 function header(){
  doc.rect(46,36,32,4).fill('#00c9ec').rect(79,36,12,4).fill('#e5df28')
  doc.fontSize(17).fillColor(blue).text('Optic',46,49,{continued:true}).fillColor(navy).text('Pro')
  doc.fontSize(9).text('ZESTAWIENIE PRAC     /     '+new Date().toLocaleDateString('pl-PL')+'     /     '+doc.page.number,230,54,{align:'right'})
  doc.x=46;doc.y=94
 }
 doc.on('pageAdded',header);header()
 function row(t,size=11,color=navy,gap=6){
  doc.fontSize(size)
  if(doc.y+doc.heightOfString(t,{width:500})+gap>778)doc.addPage()
  doc.y+=gap
  doc.fillColor(color).text(t,46,doc.y,{width:500,lineGap:3})
 }
 row(client,21)
 const total=sum(groups.flatMap(g=>g.entries))
 row('Łącznie dla wybranych zleceń',14,blue,18)
 row(lines({...total,more:[]}).join('    •    ')||'Brak ilości',13)
 for(const g of groups){
  if(doc.y>650)doc.addPage()
  row(g.name,16,blue,22)
  row('Zlecenia — '+g.orders.join(', '),10)
  row(lines(sum(g.entries)).join('    •    ')||'Brak ilości',12)
  for(const e of g.entries){
   const details=[e.orderName,e.date,e.place,e.cable,lines(e).join(', '),e.note].filter(Boolean)
   row(details.join('   /   '),10,'#425872',12)
   if(photos)for(const f of e.files.filter(f=>['image/jpeg','image/png'].includes(f.type))){
    if(doc.y>534)doc.addPage()
    if(f.kind&&f.kind!=='Inne')row(f.kind+' '+f.number,10)
    try{doc.image(f.path,46,doc.y+6,{fit:[500,198]});doc.y+=210}catch{row('Nie można osadzić zdjęcia '+f.name)}
   }
  }
 }
 doc.end();return ready
}

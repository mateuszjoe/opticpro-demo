import {drawReport} from './report-layout.js'

export async function report(client,groups,photos,options={}){
 const doc=new PDFDocument({size:'A4',margin:46,info:{Title:'OpticPro – Zestawienie prac'}})
 const font=await (await fetch('./fonts/pdf.ttf')).arrayBuffer()
 doc.font(font)
 const parts=[];const ready=new Promise((ok,fail)=>{doc.on('data',v=>parts.push(v));doc.on('end',()=>ok(new Blob(parts,{type:'application/pdf'})));doc.on('error',fail)})
 drawReport(doc,client,groups,{photos,...options})
 doc.end();return ready
}

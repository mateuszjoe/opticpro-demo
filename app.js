import {statuses,fields,units,sum,fmt,key,lines,weekOf,weekly} from './model.js'
import {preview} from './preview.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),dlg=$('dialog')
const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=n=>`<i class="icon" aria-hidden="true" style="--url:url('./icons/${n}.svg')"></i>`
const brand=`<div class="brand"><svg viewBox="0 0 42 39" fill="none" stroke-width="3.6" stroke-linecap="round"><path stroke="#00b6d9" d="M3 16Q39 -10 36 15L33 23M7 21Q37 0 28 17L26 22M4 8L16 2"/><path stroke="#07365d" d="M14 20L11 28Q9 40 39 21M20 17L17 25M25 35L38 28"/></svg><b>Optic</b>Pro</div>`
const btn=(a,t,i='',c='')=>`<button type="button" class="${c}" data-act="${a}" aria-label="${h(t||({x:'Zamknij',menu:'Menu',back:'Wróć',remove:'Usuń'}[a]||a))}">${i?icon(i):''}${h(t)}</button>`
const input=(name,title,v='',attr='')=>`<label>${title}<input name="${name}" value="${h(v)}" ${attr}></label>`
const opts=(arr,v)=>arr.map(x=>`<option value="${h(x.id)}" ${v===x.id?'selected':''}>${h(x.name)}</option>`).join('')
const submit=t=>`<button class="primary">${t}</button>`
let s,page='',timer
const order=id=>s.orders.find(o=>o.id===id),project=id=>s.projects.find(p=>p.id===id),client=id=>s.clients.find(c=>c.id===id)
const path=o=>client(project(o.parent).parent).name+' · '+project(o.parent).name
const entries=id=>s.entries.filter(e=>e.order===id).reverse()
const tag=o=>`<span class="tag s${statuses.indexOf(o.status)}">${o.status}</span>`
const metrics=q=>`<div class="metrics"><div><b>${fmt(q[0])} m</b><small>trasa</small></div><div><b>${fmt(q[1])} m</b><small>kabel</small></div></div>`
function notify(msg){
 const el=$('[role=alert]');(dlg.open?dlg:document.body).append(el);el.textContent=msg;el.hidden=false
 clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3700)
}
function modal(title,content){
 document.body.append($('[role=alert]'));dlg.innerHTML=`<header><h2>${h(title)}</h2>${btn('x','','x','square')}</header><section class="stack">${content}</section>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function close(){document.body.append($('[role=alert]'));dlg.close();dlg.innerHTML=''}
dlg.oncancel=e=>{e.preventDefault();close()}
import sample from './sample.js'
const uid=()=>crypto.randomUUID()
const blobs=new Map(),urls=new Map()
function localUrl(id){
 if(!urls.has(id)&&blobs.has(id))urls.set(id,URL.createObjectURL(blobs.get(id)))
 return urls.get(id)||''
}
const dbReady=new Promise((ok,fail)=>{
 const req=indexedDB.open('opticpro-play-v1',1)
 req.onupgradeneeded=()=>{req.result.createObjectStore('records');req.result.createObjectStore('uploads')}
 req.onsuccess=()=>ok(req.result)
 req.onerror=()=>fail(Error('Włącz pamięć witryny w przeglądarce.'))
})
let current
async function commit(data,files=[],reset=false){
 const db=await dbReady
 const live=new Set(data?.entries.flatMap(e=>e.files.map(f=>f.id)))
 await new Promise((ok,fail)=>{
  const tx=db.transaction(['records','uploads'],'readwrite')
  tx.oncomplete=ok;tx.onabort=()=>fail(Error('Zapis nie powiódł się. Sprawdź wolne miejsce w telefonie.'))
  const store=tx.objectStore('uploads')
  if(reset){store.clear();tx.objectStore('records').clear();return}
  tx.objectStore('records').put(data,'data')
  for(const [id,file] of files)store.put(file,id)
  for(const id of blobs.keys())if(!live.has(id))store.delete(id)
 })
 for(const id of blobs.keys())if(!live.has(id)){if(urls.has(id))URL.revokeObjectURL(urls.get(id));urls.delete(id);blobs.delete(id)}
 for(const pair of files)blobs.set(...pair)
 current=data
}
async function load(){
 const db=await dbReady
 const tx=db.transaction(['records','uploads'])
 const read=req=>new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
 const files=tx.objectStore('uploads')
 const [data,ids,objects]=await Promise.all([read(tx.objectStore('records').get('data')),read(files.getAllKeys()),read(files.getAll())])
 ids.forEach((id,i)=>blobs.set(id,objects[i]))
 if(data){current=data;await samplePhotos(data);return}
 const fresh=structuredClone(sample)
 for(const e of fresh.entries)e.date=today()
 await samplePhotos({...fresh,history:[],prices:{},user:{name:'Demo',id:'demo',owner:1,demo:true}})
}
async function samplePhotos(data){
 if(data.samplePhotosV1)return
 const uploads=[]
 const d=structuredClone(data)
 for(const [id,kind,number,filename] of [['b','Słup','05','slup'],['a','Studnia','S-01','studnia']]){
  const e=d.entries.find(x=>x.id===id)
  if(!e)continue
  const o=d.orders.find(x=>x.id===e.order)
  if(!o)continue
  const resp=await fetch('./'+filename+'.jpg')
  if(!resp.ok)throw Error('Nie udało się wczytać zdjęć demonstracyjnych. Odśwież stronę.')
  const file=await resp.blob(),fileId=uid()
  uploads.push([fileId,file])
  e.files.push({id:fileId,kind,number,example:true,name:filename+'-AI.jpg',type:'image/jpeg',size:file.size})
  o.start??=e.date;o.end??=weekOf(e.date).end
 }
 const customer=d.clients.find(x=>x.id==='klient')
 if(customer)customer.contact??='ul. Przykładowa 12, Nowa Wieś\nbiuro@sieci.example'
 d.issuer??='OpticPro\nul. Testowa 4, Brzozowo\nkontakt@opticpro.example'
 d.samplePhotosV1=true
 await commit(d,uploads)
}
function valid(value){
 if(!value?.trim())throw Error('Uzupełnij nazwę')
 return value.trim()
}
async function api(url,b){
 if(!current)await load()
 if(url==='state')return structuredClone(current)
 if(url==='history')return current.history
 if(url==='reset')return commit(null,[],true)
 const d=structuredClone(current),uploads=[]
 let result,action
 if(url==='order'){
  result=d.orders.find(x=>x.id===b.id)
  if(result&&!b.name){result.status=b.status;action='Zmieniono status'}
  else{
   function select(list,id,name,parent){
    if(id)return list.find(x=>x.id===id&&x.parent===parent)
    const item={id:uid(),name:valid(name),parent}
    if(list.some(x=>x.parent===parent&&key(x.name)===key(name)))throw Error('Ta nazwa już istnieje. Wybierz ją z listy.')
    list.push(item);return item
   }
   const c=select(d.clients,b.client,b.clientName),p=select(d.projects,b.project,b.projectName,c.id)
   const name=valid(b.name)
   if(d.orders.some(x=>x.id!==b.id&&x.parent===p.id&&key(x.name)===key(name)))throw Error('To zlecenie już istnieje')
   if(!result){result={id:uid()};d.orders.push(result);action='Dodano zlecenie'}
   else action='Poprawiono zlecenie'
   Object.assign(result,{name,parent:p.id,status:b.status,place:b.place.trim()})
   for(const e of d.entries)if(e.order===result.id)e.project=p.id
  }
 }else if(url==='meta'){
  d.issuer=b.issuer
  d.clients.find(c=>c.id===b.clientId).contact=b.contact
  for(const x of b.orders)Object.assign(d.orders.find(o=>o.id===x.id),x)
  result={name:'Dane raportu'};action='Zapisano'
 }else if(url==='prices'){
  d.prices[b.id]=b.rates;result={id:b.id};action='Poprawiono stawki'
 }else if(url==='entry'){
  const e=JSON.parse(b.get('value')),old=d.entries.find(x=>x.id===e.id)
  const files=(old?.files||[]).filter(f=>e.keep.includes(f.id))
  for(const file of b.getAll('files')){
   const id=uid()
   uploads.push([id,file]);files.push({id,name:file.name,type:file.type,size:file.size})
  }
  files.forEach((f,i)=>{if(!e.plan&&f.type.startsWith('image/'))Object.assign(f,e.points[i])})
  if(e.plan&&!files.length)throw Error('Dodaj plan lub usuń wpis')
  if(!files.length&&!e.q.some(Boolean)&&!e.note.trim()&&!e.more.length)throw Error('Uzupełnij ilość, załącznik lub uwagę')
  if(e.more.some(x=>!x.name.trim()||!x.unit.trim()||x.n<=0))throw Error('Sprawdź dodatkowe prace')
  delete e.keep;delete e.points
  result={...e,id:old?.id||uid(),author:'demo',project:order(e.order).parent,version:(old?.version||0)+1,files}
  if(old)Object.assign(old,result);else d.entries.push(result)
  action=old?'Poprawiono wpis':'Dodano wpis'
 }else if(url==='deleteOrder'||url==='deleteEntry'){
  const whole=url==='deleteOrder'
  const ids=new Set(d.entries.filter(e=>whole?e.order===b:e.id===b).map(x=>x.id))
  d.entries=d.entries.filter(x=>!ids.has(x.id))
  d.history=d.history.filter(x=>!ids.has(x.value.id)&&x.value.id!==b)
  if(whole){d.orders=d.orders.filter(x=>x.id!==b);delete d.prices[b]}
  result={id:b,name:whole?'Zlecenie':'Wpis'};action='Usunięto'
 }else if(url==='catalog'){
  for(const list of [d.clients,d.projects]){
   for(const x of list)x.name=valid(b[x.id])
   if(new Set(list.map(x=>JSON.stringify([x.parent,key(x.name)]))).size!==list.length)throw Error('Nazwy są powtórzone')
  }
  result={name:'Klienci i projekty'};action='Zmieniono nazwy'
 }else throw Error('Niedostępne w demo')
 d.history.unshift({seq:(d.history[0]?.seq||0)+1,action,at:new Date().toISOString(),actor:'Demo',value:structuredClone(result)})
 await commit(d,uploads)
 return result
}
let kit
async function makeReport(url){
 kit??=new Promise((ok,fail)=>{const script=document.createElement('script');script.onload=ok;script.onerror=fail;script.src='./kit.js';document.head.append(script)})
 await kit
 const {report}=await import('./pdf.js')
 const args=new URL(url,location.href).searchParams
 const photos=args.get('photos')==='1'
 let heading,groups
 if(args.has('week')){
  const w=weekOf(args.get('week'))
  heading='Tydzień '+w.label
  groups=weekly(s,w).filter(g=>!args.has('team')||g.id===args.get('team'))
 }else{
  heading=client(args.get('client')).name
  const ids=args.get('ids').split(','),subset=args.get('entries')?.split(',')
  groups=s.projects.map(p=>{
   const orders=s.orders.filter(o=>p.id===o.parent&&ids.includes(o.id))
   const selected=s.entries.filter(e=>!e.plan&&orders.some(o=>o.id===e.order)&&(!subset||subset.includes(e.id)))
   return {name:p.name,orders:orders.map(o=>o.name),entries:structuredClone(selected).map(e=>({...e,orderName:order(e.order).name,schedule:order(e.order)}))}
  }).filter(g=>g.entries.length)
 }
 if(photos)for(const e of groups.flatMap(g=>g.entries))for(const f of e.files)if(['image/jpeg','image/png'].includes(f.type))f.path=await blobs.get(f.id).arrayBuffer()
 const object=URL.createObjectURL(await report(heading,groups,photos,{week:args.has('week'),demo:true,issuer:s.issuer,customer:client(args.get('client'))?.contact,details:args.get('details')==='1'}))
 dlg.addEventListener('close',()=>URL.revokeObjectURL(object),{once:true})
 return object
}

function form(fn){
 const f=$('form')
 f.onsubmit=async ev=>{
  ev.preventDefault();const b=ev.submitter||f.querySelector('button:not([type])');if(b.disabled)return
  b.disabled=true
  try{await fn(Object.fromEntries(new FormData(f)),f)}catch(e){notify(e.message)}finally{b.disabled=false}
 }
}
function go(p=''){location.hash=p;if(page===p)render()}
async function refresh(){s=await api('state');render()}
window.onhashchange=()=>{close();render();window.scrollTo(0,0)}
function render(){
 
 page=location.hash.slice(1)
 const o=order(page),reports=page==='reports'||page==='weekly'
 main.innerHTML=`<header>${o?btn('back','','arrow-left','square'):brand}${o?'<small>'+h(path(o))+'</small>':''}${btn('menu','','menu','square')}</header><div id="body" class="stack"></div>
 <nav>${btn('home','Zlecenia','folder-open',reports?'':'active')}${btn('entry','Dodaj wpis','plus','primary')}${btn('reports','Raporty','file-text',reports?'active':'')}</nav>`
 if(o)detail(o)
 else if(page==='weekly'&&s.user.owner)weeklyPage()
 else if(reports)reportPage()
 else home()
}
function home(){
 $('#body').innerHTML=`<div class="row between"><h1>Zlecenia</h1>${s.user.owner?btn('new','Dodaj','plus','aqua'):''}</div>
 ${s.orders.length?'<input type="search" id="search" placeholder="Szukaj zlecenia, projektu lub klienta…"><div class="list" id="orders"></div>':`<div class="panel stack empty">${icon('folder-open')}<h2>Tu pojawią się zlecenia</h2><p class="muted">${s.user.owner?'Dodaj klienta, projekt i pierwsze zlecenie w jednym kroku.':'Właściciel może dodać pierwsze zlecenie.'}</p>${s.user.owner?btn('new','Pierwsze zlecenie','plus','primary'):''}</div>`}`
 if(!s.orders.length)return
 const draw=()=>$('#orders').innerHTML=s.orders.slice().reverse().filter(o=>key(path(o)+' '+o.name+' '+o.place+' '+o.status).includes(key($('#search').value))).map(o=>`<button class="panel order" data-act="open:${o.id}"><div class="row between"><small>${h(path(o))}</small>${tag(o)}</div><div class="row between"><div><h2>${h(o.name)}</h2><small>${h(o.place)}</small></div>${icon('chevron-right')}</div>${metrics(sum(entries(o.id)).q)}</button>`).join('')||'<p>Brak wyników</p>'
 $('#search').oninput=draw;draw()
}
function newOrder(o){
 const cId=o?project(o.parent).parent:null
 modal(o?'Edytuj zlecenie':'Nowe zlecenie',`<form><label>Zleceniodawca<select name="client">${opts(s.clients,cId)}<option value="">+ Nowy zleceniodawca</option></select></label><div id="cn"></div><div id="projects"></div><div id="pn"></div>${input('name','Nazwa lub numer zlecenia',o?.name||'','required maxlength="100"')}${input('place','Miejscowość',o?.place||'')}<label>Status<select name="status">${opts(statuses.map(name=>({name,id:name})),o?.status)}</select></label>${submit(o?'Zapisz zmiany':'Dodaj zlecenie')}</form>`)
 const c=$('[name=client]')
 function draw(){
  $('#cn').innerHTML=c.value?'':input('clientName','Nazwa zleceniodawcy','','required')
  $('#projects').innerHTML=`<label>Projekt<select name="project">${opts(s.projects.filter(p=>p.parent===c.value),o?.parent)}<option value="">+ Nowy projekt</option></select></label>`
  const p=$('[name=project]')
  p.onchange=()=>$('#pn').innerHTML=p.value?'':input('projectName','Nazwa lub numer projektu','','required')
  p.onchange()
 }
 c.onchange=draw;draw()
 form(async b=>{const result=await api('order',{...b,id:o?.id});close();await refresh();go(result.id);window.scrollTo(0,0)})
}
function catalogEdit(){
 modal('Klienci i projekty',`<form>${s.clients.map(c=>`<div class="panel stack">${input(c.id,'Zleceniodawca',c.name,'required')}${s.projects.filter(p=>p.parent===c.id).map(p=>input(p.id,'Projekt',p.name,'required')).join('')}</div>`).join('')}${submit('Zapisz nazwy')}</form>`)
 form(async b=>{await api('catalog',b);close();await refresh()})
}

const gallery=files=>`<div class="gallery">${files.map(f=>`<button class="thumb" data-act="file:${f.id}" aria-label="${h(f.name)}">${/^image\/(png|jpeg|webp|gif|avif)$/.test(f.type)?`<img loading="lazy" src="${localUrl(f.id)}" alt="${h(f.name)}">${f.kind&&f.kind!=="Inne"?`<span>${h(f.kind+" "+f.number)}</span>`:""}`:icon('file-text')+h(f.name)}</button>`).join('')}</div>`
function detail(o){
 const allEntries=entries(o.id),es=allEntries.filter(e=>!e.plan),total=sum(es),files=es.flatMap(e=>e.files)
 const plans=allEntries.filter(e=>e.plan).flatMap(e=>e.files.map(f=>({...f,entry:e.id})))
 const points=kind=>new Set(es.flatMap(e=>e.files.filter(f=>f.kind===kind).map(f=>key(e.place+' '+(f.number||f.id))))).size
 $('#body').innerHTML=`<div class="hero"><h1>${h(o.name)}</h1><small>${h(o.place)}</small><div class="grid">${total.q.slice(0,2).map((v,i)=>`<div><small>${fields[i]}</small><strong>${fmt(v)} m</strong></div>`).join('')}</div></div>
 <div class="grid edits">${btn("modify","Edytuj zlecenie","pencil","tint")}${btn("removeOrder","Usuń zlecenie","trash-2","warn")}</div><div class="row between"><select aria-label="Status" id="status" class="s${statuses.indexOf(o.status)}">${opts(statuses.map(name=>({name,id:name})),o.status)}</select>${btn('pdf','PDF','file-text')}</div>
 <div class="grid">${btn('photo','Zrób zdjęcie','camera','aqua')}${btn('filesView','Galeria','images','primary')}</div>
 ${plans.map(f=>`<div class="row"><button class="plan" data-act="file:${f.id}">${f.type.startsWith('image/')?'<img src="'+localUrl(f.id)+'" alt="">':icon('map')}<span>Plan zlecenia<small>${h(f.name)}</small></span>${icon('expand')}</button>${btn('edit:'+f.entry,'','pencil','square')}</div>`).join('')}
 <div class="row between"><small>${icon('camera')} Słupy · ${points("Słup")}　Studnie · ${points("Studnia")}</small>${btn('plan','Dodaj plan','plus','flat')}</div>
 <details><summary>Materiałówka</summary>${lines(total).map(l=>'<p>'+h(l)+'</p>').join('')||'Brak ilości'}</details>
 ${files.length?`<details><summary>Galeria i pliki (${files.length})</summary>${gallery(files)}</details>`:''}
 <div class="row between"><h2>Wpisy (${es.length})</h2>${s.user.owner?btn("prices","Wycena","lock-keyhole","flat"):""}</div>${es.map(e=>`<article class="panel list"><div class="row between"><small>${h([e.date,e.place,e.cable,e.plan&&"Plan"].filter(Boolean).join(' · '))}</small>${s.user.owner||e.author===s.user.id?btn('edit:'+e.id,'Edytuj','','flat'):''}</div>${e.q[0]||e.q[1]?metrics(e.q):''}<p>${h(lines({...e,q:[0,0,...e.q.slice(2)]}).join(' · '))}</p><p>${h(e.note)}</p>${e.plan?'':gallery(e.files)}</article>`).join('')||'<small>Dodaj pierwsze zdjęcie lub ilości wykonanych prac.</small>'}`
 $('#status').onchange=async ev=>{try{await api('order',{id:o.id,status:ev.target.value});await refresh()}catch(e){notify(e.message);ev.target.value=o.status}}
}

const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
const num=(v,i)=>`type="number" inputmode="${[2,3,4].includes(i)?'numeric':'decimal'}" min="0" step="${[2,3,4].includes(i)?1:0.01}" placeholder="0"`
function prices(o){
 const rates=s.prices?.[o.id]||[],total=sum(entries(o.id))
 modal('Prywatna wycena',`<form><small>Tylko dla właściciela. Stawki w zł za jednostkę nie trafią do PDF.</small><div class="grid">${fields.slice(0,2).map((f,i)=>input('r'+i,f+' / '+units[i],rates[i]?rates[i]/100:'',num())).join('')}</div><h2 id="amount"></h2>${submit('Zapisz stawki')}</form>`)
 const values=()=>fields.slice(0,2).map((_,i)=>Math.round(Number($('[name=r'+i+']').value)*100))
 const draw=()=>$('#amount').textContent='Razem '+(values().reduce((v,r,i)=>v+Math.round(r*total.q[i]),0)/100).toLocaleString('pl-PL',{style:'currency',currency:'PLN'})
 $('form').oninput=draw;draw()
 form(async()=>{await api('prices',{id:o.id,rates:values()});close();await refresh()})
}
function entry(o,e,camera=false,restore=false,plan=false){
 plan=plan||e?.plan||false
 if(!o){
  if(!s.orders.length)return s.user.owner?newOrder():notify('Brak zleceń')
  return modal('Wybierz zlecenie',s.orders.slice().reverse().map(x=>`<button class="order" data-act="choose:${x.id}"><small>${h(path(x))}</small>${h(x.name)}</button>`).join(''))
 }
 const catalog=new Map()
 for(const x of s.entries.filter(x=>x.project===o.parent))for(const a of x.more)catalog.set(JSON.stringify([key(a.name),key(a.unit)]),a)
 const known=[...catalog.values()]
 const places=[...new Set([o.place,...entries(o.id).map(x=>x.place)].filter(Boolean))]
 modal(plan?'Plan zlecenia':camera?'Zdjęcia punktów':restore?'Przywróć dane wpisu':e?'Edytuj wpis':'Nowy wpis',`<form>
 <div><small>${h(path(o))}</small><h2>${h(o.name)}</h2></div>
 <div class="grid">${btn('camera','Aparat','camera','aqua')}${btn('files','Galeria i pliki','paperclip')}</div>
 <input hidden type="file" id="camera" accept="image/*" capture="environment"><input hidden type="file" multiple id="files"><div id="picked" class="list"></div>
 <div ${plan?'hidden':''} class="stack">
 <div class="grid big">${fields.slice(0,2).map((f,i)=>input('q'+i,f+' (m)',e?.q[i]||'',num())).join('')}</div>
 <div class="grid hints"><small>Od słupa do słupa lub między studniami</small><small>Całe zużycie kabla razem z zapasami</small></div>
 <div class="grid">${input('place','Miejscowość',e?.place??o.place,'list="places"')}<label>Rodzaj kabla<select name="cable"><option value="">Wybierz</option>${opts([...new Set(['Magistrala','Drop',e?.cable].filter(Boolean))].map(name=>({name:name==='Drop'?'Drop · abonencki':name,id:name})),e?.cable)}</select></label></div>
 <datalist id="places">${places.map(v=>'<option>'+h(v)+'</option>').join('')}</datalist>
 <details ${e&&(e.q.slice(2).some(Boolean)||e.more.length)?'open':''}><summary>Materiałówka i dodatkowe prace</summary><div class="list">
 ${fields.slice(2,5).map((f,j)=>`<div class="row between">${f}<div class="row counter">${btn('minus:q'+(j+2),'−','','square')}<input aria-label="${f}" name="q${j+2}" value="${e?.q[j+2]||''}" ${num(0,j+2)}>${btn('plus:q'+(j+2),'+','','square')}</div></div>`).join('')}
 ${input('q5','Wycinka (mb)',e?.q[5]||'',num())}<div class="list" id="more"></div>
 ${known.length?`<select id="known" aria-label="Prace z projektu"><option value="">Wybierz pracę z projektu</option>${opts(known.map((a,i)=>({name:a.name+' ('+a.unit+')',id:i})))}</select>`:''}
 ${btn('more','Dodaj dodatkową pracę','plus','tint')}</div></details>
 </div>
 ${s.user.owner&&!plan?`<div class="grid">${input('team','Ekipa',e?.team||'','list="teams" maxlength="60" placeholder="Wybierz lub wpisz"')}${input('date','Data pracy',e?.date||today(),'type="date" required')}</div><datalist id="teams">${[...new Set([...Object.values(s.teams||{}),...s.entries.map(x=>x.team)].filter(Boolean))].map(t=>'<option>'+h(t)+'</option>').join('')}</datalist>`:input('date','Data pracy',e?.date||today(),'type="date" required')}
 <textarea name="note" placeholder="Uwagi (opcjonalnie)" maxlength="1500">${h(e?.note)}</textarea>
 ${e?btn('removeEntry:'+e.id,plan?'Usuń plan':'Usuń wpis','trash-2','warn'):''}${submit(restore?'Zapisz jako nową wersję':'Zapisz wpis')}</form>`)
 function extra(a={}){
  $('#more').insertAdjacentHTML('beforeend',`<div class="extra"><input placeholder="Nazwa pracy" maxlength="100" required value="${h(a.name)}"><input ${num()} required value="${a.n||''}" aria-label="Ilość"><input placeholder="Jednostka" required maxlength="15" value="${h(a.unit||'szt.')}">${btn('remove','','x','square')}</div>`)
 }
 e?.more.forEach(extra)
 $('[data-act=more]').onclick=()=>extra()
 if($('#known'))$('#known').onchange=ev=>{const a=known[ev.target.value];if(a)extra({...a,n:0});ev.target.value=''}
 const picked=[],existing=(e?.files||[]).map(f=>({file:f,url:localUrl(f.id),kind:f.kind||'Inne',number:f.number||''}))
 function draw(){
  const photos=[...existing,...picked]
  $('#picked').innerHTML=photos.map((p,i)=>`<div class="row between">${!plan&&p.file.type.startsWith('image/')?`<img width="58" height="58" style="object-fit:cover;border-radius:10px" src="${p.url}"><select aria-label="Rodzaj punktu" data-kind="${i}">${opts(['Słup','Studnia','Inne'].map(name=>({id:name,name})),p.kind)}</select><input aria-label="Numer punktu" data-number="${i}" value="${h(p.number)}" placeholder="Nr / opis" maxlength="60">`:'<small>'+h(p.file.name)+'</small>'}${btn('drop:'+i,'','x','square')}</div>`).join('')
  all('[data-kind]').forEach(x=>x.onchange=()=>photos[x.dataset.kind].kind=x.value)
  all('[data-number]').forEach(x=>x.oninput=()=>photos[x.dataset.number].number=x.value)
  all('[data-act^="drop:"]').forEach((el,i)=>el.onclick=()=>{if(i<existing.length)existing.splice(i,1);else URL.revokeObjectURL(picked.splice(i-existing.length,1)[0].url);draw()})
 }
 draw()
 dlg.addEventListener('close',()=>picked.forEach(p=>URL.revokeObjectURL(p.url)),{once:true})
 for(const id of ['camera','files']){
  const el=$('#'+id)
  $('[data-act='+id+']').onclick=()=>el.click()
  el.onchange=()=>{for(const file of el.files)picked.push({file,kind:camera?'Słup':'Inne',number:'',url:URL.createObjectURL(file)});el.value='';draw()}
 }
 form(async (b,f)=>{
  const data=new FormData()
  const more=all('.extra').map(row=>{const [name,n,unit]=[...row.querySelectorAll('input')].map(i=>i.value);return {name,n:+n,unit}})
  data.append('value',JSON.stringify({...b,keep:existing.map(x=>x.file.id),plan,points:[...existing,...picked].map(({kind,number})=>({kind,number})),id:e?.id,version:e?.version,order:o.id,q:fields.map((_,i)=>+b['q'+i]),more}))
  picked.forEach(p=>data.append('files',p.file))
  const button=f.querySelector('button:not([type])');button.textContent='Zapisywanie…'
  try{await api('entry',data)}finally{button.textContent='Zapisz wpis'}
  close();await refresh();if(page!=='weekly')go(o.id);notify('Zapisano wpis')
 })
 if(camera)$('#camera').click()
 if(plan&&!e)$('#files').click()
}
let weekDate=today()
function weeklyPage(){
 const week=weekOf(weekDate)
 const groups=weekly(s,week)
 const total=sum(groups.flatMap(g=>g.entries)).q
 const pdf=(team)=>show('Tydzien-'+week.start+'.pdf','application/pdf','/report.pdf?week='+week.start+(team===undefined?'':'&team='+encodeURIComponent(team)))
 $('#body').innerHTML=`${reportTabs(true)}
 <div class="row between">${btn('prevweek','','chevron-left','square')}<label class="period">${week.label}<input aria-label="Wybierz dzień tygodnia" type="date" id="day" value="${weekDate}"></label>${btn('nextweek','','chevron-right','square')}</div>
 <div class="row between"><small>Poniedziałek – niedziela</small>${btn('current','Bieżący tydzień','','flat')}</div>
 ${!groups.length?'<p class="panel">Brak wpisów z metrami w tym tygodniu.</p>':`
 <div class="hero"><h2>Łącznie</h2><div class="grid">${total.slice(0,2).map((v,i)=>`<div><small>${fields[i]}</small><strong>${fmt(v)} m</strong></div>`).join('')}</div></div>
 ${groups.map((g,i)=>`<details class="crew"><summary>${h(g.name)}${metrics(sum(g.entries).q)}</summary>
 ${!g.id?'<p>Edytuj wpis, żeby przypisać ekipę.</p>':''}
 ${g.entries.map(e=>`<div class="row between"><small>${h([e.date,e.orderName,e.place].filter(Boolean).join(' · '))}<br>${h(lines(e).join(' · '))}</small>${btn('adjust:'+e.id,'Edytuj','','flat')}</div>`).join('')}
 ${btn('team-pdf:'+i,g.id?'PDF dla ekipy':'PDF bez przypisania','file-text','tint')}</details>`).join('')}
 ${btn('week-pdf','PDF za tydzień','file-text','primary')}`}
 `
 const draw=date=>{if(weekOf(date)){weekDate=date;weeklyPage()}}
 $('#day').onchange=e=>draw(e.target.value)
 for(const [name,n] of [['prevweek',-1],['nextweek',1]])$('[data-act='+name+']').onclick=()=>draw(weekOf(weekDate,n).start)
 $('[data-act=current]').onclick=()=>draw(today())
 if(groups.length)$('[data-act=week-pdf]').onclick=()=>pdf()
 all('[data-act^="team-pdf:"]').forEach((el,i)=>el.onclick=()=>pdf(groups[i].id))
}
function reportTabs(week=false){
 return `<h1>Raporty</h1>${s.user.owner?`<div class="report-tabs grid">${btn('reports','Zlecenia','folder-open',week?'':'on')}${btn('weekly','Tygodniówki','calendar-days',week?'on':'')}</div>`:''}`
}
function reportPage(o){
 $('#body').innerHTML=reportTabs()+(!s.clients.length?'<p>Najpierw dodaj zlecenie.</p>':`
 <label>Zleceniodawca<select id="client">${opts(s.clients,o&&project(o.parent).parent)}</select></label>
 <div id="summary"></div>
 <div class="report-action">${btn('generate','Podgląd PDF','file-text','primary')}</div>
 <div id="groups" class="list"></div>
 <details id="setupPDF"><summary>Dane firm i termin zlecenia</summary><div id="parties" class="stack"></div></details>
 <details><summary>Rozliczenie częściowe</summary><div id="parts" class="stack"></div></details>
 <div class="list report-options"><label class="check"><input type="checkbox" id="photos" checked>Dokumentacja zdjęciowa <span id="photoCount"></span></label>
 <div id="photoStrip"></div>
 <label class="check"><input type="checkbox" id="notes">Dołącz wpisy i uwagi z terenu</label></div>
`)
 if(!s.clients.length)return
 const selected=()=>all('.pick:checked').map(el=>el.value)
 const included=()=>all('#parts input:checked').map(i=>i.value)
 const period=x=>[x.start?'od '+x.start.split('-').reverse().join('.'):null,x.end?'do '+x.end.split('-').reverse().join('.'):null].filter(Boolean).join(' ')
 const excluded=new Set()
 const picks=()=>{const ids=new Set(included());return s.entries.filter(e=>ids.has(e.id))}
 function parties(){
  const c=client($('#client').value)
  const field=(id,label,value,example)=>`<label>${label}<textarea maxlength="320" id="${id}" rows="3" placeholder="${example}">${h(value)}</textarea></label>`
  $('#parties').innerHTML=`${field('customer',h(c.name),c.contact,'Adres, NIP lub kontakt')}${field('issuer','Wykonawca',s.issuer??'OpticPro','Nazwa, adres, NIP lub kontakt')}
  ${selected().map(id=>{const x=order(id);return `<div class="dates" data-id="${x.id}"><h3>${h(x.name)}</h3><div class="grid">${input('start','Od',x.start,'type="date"')}${input('end','Do',x.end,'type="date"')}</div></div>`}).join('')}
  ${s.user.owner?btn('save-meta','Zapisz dane','','tint'):''}`
  if(!s.user.owner)all('#parties input,#parties textarea').forEach(x=>x.disabled=true)
  else $('[data-act=save-meta]').onclick=async()=>{try{await saveMeta();notify('Zapisano dane raportu');$('#setupPDF').open=false}catch(e){notify(e.message)}}
 }
 async function saveMeta(){
  if(!s.user.owner)return
  const clientId=$('#client').value
  const orders=all('.dates').map(x=>({id:x.dataset.id,start:x.querySelector('[name=start]').value,end:x.querySelector('[name=end]').value}))
  const contact=$('#customer').value.trim(),issuer=$('#issuer').value.trim()
  if(orders.some(x=>x.start&&x.end&&x.start>x.end)){ $('#setupPDF').open=true;throw Error('Koniec zlecenia wypada przed początkiem.') }
  if(orders.every(x=>(order(x.id).start||'')===x.start&&(order(x.id).end||'')===x.end)&&(client(clientId).contact||'')===contact&&(s.issuer??'OpticPro')===issuer)return
  await api('meta',{clientId,contact,issuer,orders})
  s.issuer=issuer;client(clientId).contact=contact
  orders.forEach(x=>{
   const item=Object.assign(order(x.id),x)
   const row=all('.pick').find(el=>el.value===x.id)
   if(row)row.closest('label').querySelector('small').textContent=[item.place,period(item)].filter(Boolean).join(' · ')
  })
 }
 function count(rebuild=true){
  const ids=selected()
  if(rebuild){
   $('#parts').innerHTML=s.entries.filter(e=>ids.includes(e.order)&&!e.plan).map(e=>`<label class="check"><input type="checkbox" ${excluded.has(e.id)?'':'checked'} value="${e.id}"><span>${h(order(e.order).name)}<br><small>${h(e.date.split('-').reverse().join('.'))} · ${fmt(e.q[0])} m trasy · ${fmt(e.q[1])} m kabla</small></span></label>`).join('')
   const old=[...all('.dates')].map(x=>[x.dataset.id,...[...x.querySelectorAll('input')].map(el=>el.value)])
   const previous=['customer','issuer'].map(id=>$('#'+id)?.value)
   parties()
   previous.forEach((v,i)=>{if(v!==undefined)$(i?'#issuer':'#customer').value=v})
   for(const [id,start,end] of old){
    const row=$('.dates[data-id="'+id+'"]')
    if(row){row.querySelector('[name=start]').value=start;row.querySelector('[name=end]').value=end}
   }
   all('[data-act^="toggle:"]').forEach(b=>b.textContent=[...b.closest('section').querySelectorAll('.pick')].every(x=>x.checked)?'Odznacz':'Zaznacz wszystkie')
  }
  const es=picks(),q=sum(es).q
  const pics=es.flatMap(e=>e.files).filter(f=>['image/jpeg','image/png'].includes(f.type))
  $('#summary').innerHTML=`<div class="report-total grid"><div><small>Długość trasy</small><strong>${fmt(q[0])} m</strong></div><div><small>Kabel z zapasem</small><strong>${fmt(q[1])} m</strong></div></div>`
  $('#photoCount').textContent='('+pics.length+')';$('#photoCount').title='JPG i PNG'
  $('#photoStrip').innerHTML=pics.length?gallery(pics.slice(0,3)):'<small>Brak zdjęć JPG lub PNG w wybranych wpisach.</small>'
  $('#photoStrip').hidden=!$('#photos').checked
  $('[data-act=generate]').disabled=!es.length
 }
 function draw(){
  $('#parties').innerHTML=''
  $('#groups').innerHTML=s.projects.filter(p=>p.parent===$('#client').value).map(p=>{
   const list=s.orders.filter(x=>x.parent===p.id&&entries(x.id).some(e=>!e.plan))
   if(!list.length)return ''
   return `<section class="project-group"><div class="row between"><h3>${h(p.name)}</h3>${list.length>1?btn('toggle:'+p.id,'Zaznacz','','flat'):''}</div>${list.map(x=>`<label class="check"><input class="pick" type="checkbox" value="${x.id}" ${!o||o.id===x.id?'checked':''}><span>${h(x.name)}<small>${h([x.place,period(x)].filter(Boolean).join(' · '))}</small></span></label>`).join('')}</section>`
  }).join('')||'<p class="panel">Brak wpisów do rozliczenia.</p>'
  all('[data-act^="toggle:"]').forEach(b=>b.onclick=()=>{const els=[...b.closest('section').querySelectorAll('input')],v=!els.every(x=>x.checked);els.forEach(x=>x.checked=v);count()})
  count()
 }
 $('#parts').onchange=e=>{if(e.target.checked)excluded.delete(e.target.value);else excluded.add(e.target.value);count(false)}
 $('#client').onchange=()=>{o=null;draw()};$('#groups').onchange=()=>count();$('#photos').onchange=()=>count(false);draw()
 $('[data-act=generate]').onclick=async()=>{
  try{
   await saveMeta()
   const ids=[...new Set(picks().map(e=>e.order))]
   const partial=all('#parts input:not(:checked)').length?'&entries='+included().join(','):''
   await show('OpticPro.pdf','application/pdf','/report.pdf?client='+$('#client').value+'&ids='+ids.join(',')+partial+'&photos='+Number($('#photos').checked)+'&details='+Number($('#notes').checked))
  }catch(e){notify(e.message)}
 }
}

async function show(name,type,url){
 modal(name,'<div id="preview" class="stack">Wczytywanie…</div>')
 const el=$('#preview')
 try{if(url.startsWith('/report.pdf')){el.dataset.report='1';url=await makeReport(url)}await preview(el,name,type,url)}catch(err){console.error(err.message);el.textContent='Nie udało się wyświetlić pliku w tym formacie.'}
}
async function historyView(){
 const events=await api('history')
 modal('Historia zmian',events.map(a=>{
 const v=a.value,o=order(v.order||v.id)
 return `<details><summary>${h(a.action)} · ${h(o?.name||v.name)}<br><small>${h(a.actor)} · ${new Date(a.at).toLocaleString('pl-PL')}</small></summary>${v.q?`<p>${h([v.team,v.date,v.place,v.cable,...lines(v),v.note,...v.files.map(f=>[f.kind,f.number,f.name].filter(Boolean).join(' '))].filter(Boolean).join(' · ')||'Bez ilości')}</p>${s.entries.find(e=>e.id===v.id)?.version>v.version?btn('restore:'+a.seq,'Przywróć ilości i opis','','tint'):''}`:h([v.client,v.project,v.status].filter(Boolean).join(' · '))}</details>`
 }).join(''))
 all('[data-act^="restore:"]').forEach(b=>b.onclick=()=>{
  const v=events.find(a=>a.seq===+b.dataset.act.split(':')[1]).value
  const latest=s.entries.find(e=>e.id===v.id);entry(order(latest.order),{...v,files:latest.files,version:latest.version},false,true)
 })
}
document.onclick=async ev=>{
 const b=ev.target.closest('[data-act]');if(!b)return
 const [a,id]=b.dataset.act.split(':'),o=order(page)
 try{
 switch(a){
 case 'x':close();break
 case 'back':case 'home':go();break
 case 'open':go(id);break
 case 'new':newOrder();break
 case 'reports':go('reports');break
 case 'weekly':await refresh();go('weekly');break
 case 'adjust':{const e=s.entries.find(x=>x.id===id);entry(order(e.order),e);break}
 case 'pdf':location.hash='reports';window.addEventListener('hashchange',()=>reportPage(o),{once:true});break
 case 'entry':entry(o);break
 case 'filesView':{const images=entries(o.id).filter(e=>!e.plan).flatMap(e=>e.files);modal('Galeria i pliki',images.length?gallery(images):'Tutaj pojawią się zdjęcia słupów i studni.');break}
 case 'plan':entry(o,null,false,false,true);break
 case 'prices':prices(o);break
 case 'photo':entry(o,null,true);break
 case 'choose':entry(order(id));break
 case 'edit':entry(o,s.entries.find(x=>x.id===id));break
 case 'file':{const f=s.entries.flatMap(e=>e.files).find(x=>x.id===id);show([f.kind,f.number,f.name].filter(Boolean).join(" · "),f.type,localUrl(id));break}
 case 'remove':b.closest('.extra').remove();break
 case 'plus':case 'minus':{const el=$('[name='+id+']');el.value=Math.max(0,+el.value+(a==='plus'?1:-1));break}
 case 'menu':modal('Demo OpticPro','<small>Zmiany i pliki są zapisane wyłącznie w tej przeglądarce. Używaj danych testowych.</small>'+btn('history','Historia zmian','history')+btn('catalog','Klienci i projekty','folder-open')+btn('reset','Przywróć dane przykładowe','rotate-ccw','warn'));break
 case 'refresh':close();await refresh();break
 case 'modify':newOrder(o);break
 case 'catalog':catalogEdit();break
 case 'reset':if(confirm('Usunąć wszystkie lokalne zmiany i przywrócić przykłady?')){await api('reset');location.hash='';location.reload()}break
 case 'removeOrder':if(confirm('Usunąć zlecenie „'+o.name+'” ze wszystkimi wpisami i plikami?')){await api('deleteOrder',o.id);await refresh();go();notify('Usunięto zlecenie')}break
 case 'removeEntry':if(confirm('Usunąć ten wpis i jego pliki?')){await api('deleteEntry',id);close();await refresh();notify('Usunięto wpis')}break
 case 'history':await historyView();break
 
 }
 }catch(e){notify(e.message)}
}
window.addEventListener('focus',()=>{if(s?.user&&!dlg.open&&order(page))refresh().catch(()=>{})})
document.body.insertAdjacentHTML('afterbegin','<div class="banner">DEMO · Zmiany tylko w tej przeglądarce</div>');refresh().catch(e=>notify(e.message))


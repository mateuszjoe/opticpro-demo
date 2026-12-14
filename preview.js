export async function preview(el,name,type,url){
 const file=!el.dataset.report
 const src=url
 el.innerHTML='<a class="btn tint">Zapisz plik</a><div class="stack"></div>'
 el.firstChild.href=src;el.firstChild.download=name
 const box=el.lastChild
 if(/^image\/(jpeg|png|gif|webp|avif)$/.test(type))box.innerHTML='<img class="preview" alt="Podgląd" src="'+url+'">'
 else if(/^(audio|video)\//.test(type)){
  const player=document.createElement(type.split('/')[0]);player.controls=true;player.src=url;player.playsInline=true
  player.onerror=()=>box.textContent='Telefon nie obsługuje tego formatu.'
  box.append(player)
 }else{
  box.textContent='Wczytywanie…'
  try{
   const pdf=type==='application/pdf'||/\.pdf$/i.test(name)
   let blob
   if(true){
    const r=await fetch(url)
    if(!r.ok)throw Error()
    blob=await r.blob()
   }
   if(!file){
    const object=URL.createObjectURL(blob)
    el.firstChild.href=object
    el.closest('dialog')?.addEventListener('close',()=>URL.revokeObjectURL(object),{once:true})
    const data={files:[new File([blob],name,{type})]}
    if(navigator.canShare?.(data)){
     const share=document.createElement('button');share.textContent='Udostępnij PDF';share.onclick=()=>navigator.share(data).catch(()=>{});el.prepend(share)
    }
   }
   if(pdf){
    const lib=await import('./pdf/pdf.mjs')
    lib.GlobalWorkerOptions.workerSrc='./pdf/pdf.worker.mjs'
    const loading=lib.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false})
    el.closest('dialog')?.addEventListener('close',()=>loading.destroy(),{once:true})
    const doc=await loading.promise
    box.innerHTML='<div class="row between"><button>←</button><input aria-label="Strona" inputmode="numeric" style="width:68px"><small></small><button>→</button><button>2×</button></div><div style="overflow:auto;max-height:62dvh"><canvas></canvas></div>'
    const [prev,next,zoom]=box.querySelectorAll('button'),canvas=box.querySelector('canvas'),jump=box.querySelector('input')
    let n=1
    async function draw(){
     prev.disabled=next.disabled=jump.disabled=true
     jump.value=n
     canvas.parentElement.scrollTo(0,0)
     const page=await doc.getPage(n)
     const viewport=page.getViewport({scale:1200/page.getViewport({scale:1}).width})
     canvas.width=viewport.width;canvas.height=viewport.height
     await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
     page.cleanup()
     box.querySelector('small').textContent='/ '+doc.numPages
     jump.disabled=false
     prev.disabled=n===1;next.disabled=n===doc.numPages
    }
    prev.onclick=()=>{n--;draw()};next.onclick=()=>{n++;draw()}
    jump.onkeydown=e=>{if(e.key==='Enter')jump.blur()}
    jump.onchange=()=>{n=Math.max(1,Math.min(doc.numPages,parseInt(jump.value)||n));draw()}
    zoom.onclick=()=>{canvas.style.maxWidth='none';canvas.style.width=zoom.textContent==='2×'?'200%':'100%';zoom.textContent=zoom.textContent==='2×'?'1×':'2×'}
    await draw()
   }else if(/\.(docx|xlsx|pptx|odt)$/i.test(name)){
    const {unzipSync,strFromU8}=await import('./zip.js')
    let size=0
    const xml=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>{
     if(!/^(word\/document|content|xl\/(sharedStrings|worksheets\/sheet\d+)|ppt\/slides\/slide\d+)\.xml$/.test(f.name))return false
     size+=f.originalSize
     return size<15000000
    }})
    const parse=f=>new DOMParser().parseFromString(strFromU8(f),'application/xml')
    const nodes=(root,tag)=>[...root.getElementsByTagNameNS('*',tag)]
    const strings=xml['xl/sharedStrings.xml']?nodes(parse(xml['xl/sharedStrings.xml']),'si').map(x=>x.textContent):[]
    const text=Object.entries(xml).map(([path,data])=>{
     const root=parse(data)
     if(path.includes('worksheets'))return nodes(root,'row').map(row=>nodes(row,'c').map(c=>c.getAttribute('t')==='s'?strings[+c.textContent]:c.textContent).join(' | ')).join('\n')
     return nodes(root,'p').map(x=>x.textContent).join('\n')
    }).join('\n').trim()
    if(!text)throw Error()
    box.style.whiteSpace='pre-wrap';box.textContent='Podgląd tekstowy\n\n'+text
   }else if(type.startsWith('text/')||/\.(csv|txt|json|md)$/i.test(name)){
    box.style.whiteSpace='pre-wrap';box.textContent=await blob.slice(0,1000000).text()
   }else throw Error()
  }catch{box.textContent='Podgląd tego pliku jest niedostępny.'}
 }
}

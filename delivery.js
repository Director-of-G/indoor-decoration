// Web delivery for the 202 editor. Keep the transport model private to each browser.
const packsPromise=fetch('models.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('无法读取模型清单');return r.json()})
let detailTask,detailReady=false,moving=false,settle=0,drawFrame=0
const fullMesh=new WeakMap()
function busyFrame(){
 moving=true
 clearTimeout(settle)
 settle=setTimeout(()=>{moving=false;draw()},170)
 if(!drawFrame)drawFrame=requestAnimationFrame(()=>{drawFrame=0;draw()})
}
async function requestPack(name){
 const entry=(await packsPromise)[name]
 return new Promise((resolve,reject)=>{
   const worker=new Worker('decoder.js')
   function fail(message){worker.terminate();reject(Error(message))}
   worker.onerror=e=>fail(e.message||'浏览器未能解码模型')
   worker.onmessage=({data})=>{
     if(data.error)return fail(data.error)
     if(data.progress!=null){
       if(name==='studio'){
         const pct=Math.min(100,Math.round(data.progress*100))
         document.getElementById('bar').value=pct
         document.getElementById('transfer').textContent=pct>=100?'准备几何与材质…':'加载实验室 · '+pct+'%'
       }
       return
     }
     worker.terminate();resolve(data)
   }
   worker.postMessage(entry)
 })
}
async function refine(){
 if(detailReady)return
 if(detailTask)return detailTask
 detailTask=(async()=>{
   const {blocks}=await requestPack('detail')
   for(const [i,b] of blocks){
     let view=model.bufferViews[i]
     if(b.length!==view.byteLength)throw Error('请刷新以获取匹配的模型')
     binary.set(b,8+view.byteOffset)
   }
   let changed=new Set(blocks.map(([i])=>i))
   const slice=k=>{
      const v=model.bufferViews[model.accessors[k].bufferView]
      return binary.subarray(v.byteOffset+8,v.byteOffset+8+v.byteLength)
   }
   for(let id of [71,72,73])for(const t of parts[id]){
      const p=t.p
      if(!changed.has(model.accessors[p.indices].bufferView))continue
      const vao=gl.createVertexArray()
      gl.bindVertexArray(vao)
      for(let [j,k] of ['POSITION','NORMAL'].entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER,slice(p.attributes[k]),gl.STATIC_DRAW)
        gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,0,0)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,slice(p.indices),gl.STATIC_DRAW)
      fullMesh.set(p,{vao,n:model.accessors[p.indices].count})
   }
   gl.bindVertexArray(null)
   detailReady=true
   performance.mark('lab-full-detail')
   if(!moving)draw()
 })().catch(err=>{detailTask=null;throw err})
 return detailTask
}
function detailLater(){
 if(!navigator.connection?.saveData){
    const defer=window.requestIdleCallback||((fn)=>setTimeout(fn,450))
    defer(()=>refine().catch(()=>{}),{timeout:1800})
 }
}
function reportLoad(e){
 let box=document.getElementById('loader')
 box.hidden=false
 box.textContent='加载未完成 · '+e.message+' '
 let retry=document.createElement('button');retry.textContent='重新加载';retry.onclick=()=>location.reload();box.append(retry)
}

// Decode off the main thread. All attribute offsets match the editable GLB.
function unpack(bytes,mode,info){
 if(!mode)return bytes.slice()
 if(mode===1){
   const stride=info[0],n=bytes.length/stride,out=new Uint32Array(n)
   let last=0
   for(let i=0;i<n;i++){
     let z=bytes[i]
     for(let j=1;j<stride;j++)z|=bytes[i+j*n]<<(8*j)
     last=(last+((z>>>1)^-(z&1)))>>>0
     out[i]=last
   }
   return new Uint8Array(out.buffer)
 }
 const [low,step,normal]=info,dim=low.length,n=bytes.length/(2*dim),out=new Float32Array(n*dim)
 for(let j=0;j<dim;j++){
   let x=0,off=2*j*n
   for(let i=0;i<n;i++){
     x=(x+bytes[off+i]+(bytes[off+n+i]<<8))&65535
     out[i*dim+j]=low[j]+x*step[j]
   }
 }
 if(normal)for(let i=0;i<out.length;i+=3){
    const s=1/Math.sqrt(out[i]**2+out[i+1]**2+out[i+2]**2)
    out[i]*=s;out[i+1]*=s;out[i+2]*=s
 }
 return new Uint8Array(out.buffer)
}
self.onmessage=async({data:{url,bytes}})=>{
 try{
   const r=await fetch(url,{cache:'force-cache'})
   if(!r.ok)throw new Error('HTTP '+r.status)
   const input=r.body.getReader(),chunks=[]
   let received=0,last=0
   for(;;){
     const {done,value}=await input.read()
     if(done)break
     chunks.push(value);received+=value.byteLength
     if(received-last>90000){postMessage({progress:received/bytes});last=received}
   }
   postMessage({progress:1})
   const blob=new Blob(chunks)
   const raw=new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
   const n=new DataView(raw.buffer).getUint32(0,true)
   const {spec,model,counts}=JSON.parse(new TextDecoder().decode(raw.subarray(4,n+4)))
   const payload=raw.subarray(4+n)
   const data=model?new Uint8Array(model.buffers[0].byteLength+8):null
   const blocks=[]
   for(const [i,mode,info,offset,size] of spec){
     const block=unpack(payload.subarray(offset,offset+size),mode,info)
     if(data){
       const view=model.bufferViews[i]
       if(block.length>view.byteLength)throw Error('模型长度异常')
       data.set(block,8+view.byteOffset)
     }else blocks.push([i,block])
   }
   if(data){
     const header=new DataView(data.buffer)
     header.setUint32(0,data.length-8,true);header.setUint32(4,0x004e4942,true)
     postMessage({model,counts,data},[data.buffer])
   }else postMessage({blocks},blocks.map(b=>b[1].buffer))
 }catch(e){postMessage({error:e.message})}
}

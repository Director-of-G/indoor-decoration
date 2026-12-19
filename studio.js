
const $=s=>document.querySelector(s),canvas=$('canvas'),labels=$('#labels'),buttons=[...document.querySelectorAll('nav button')],places=$('#places')
const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})
let mode=0,mark=false,tech=false,cut=true,loc=0,az,el,scale,cam,focus,zoom,scene=[],loaded=false
const sites=[['入口',1.13,2.38,.70,1,-.10],['动捕场',7.03,5.18,1,.38,-.115],['双臂',14880/1000,7410/1000,.23,-1,-.26],['G1 与工位',6.95,4.67,-.39,1,-.16],['维修台',1.43,3.31,0,1,-.215],['货架',16.55,6.40,.10,1,-.28],['机房',3.91,3.53,-.46,-1,-.17],['研发室',6.9,3.08,-.45,-1,-.25],['团队室',8.42,3.26,.4,-1,-.26],['独立办公室',11.85,3.19,.43,-1,-.19],['会议室',14.53,4.41,.78,-1,-.29],['窗侧回望',16.96,6.91,-1,-.07,-.11],['长廊',2.87,5.28,1,.065,-.065],['隔断',6.34,6.38,.73,-1,-.08],['窗景',14.56,4.26,1,-.53,-.11],['顶面',13.7,6.86,1,-.32,.38]]
function fail(s){$('#loader').textContent=s;throw Error(s)}
if(!gl) fail('请在支持 WebGL 2 的浏览器中打开，并启用硬件加速。')
const pg=gl.createProgram()
function shader(type,src){
 const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+src);gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))fail(gl.getShaderInfoLog(sh));gl.attachShader(pg,sh)
}
shader(gl.VERTEX_SHADER,`
layout(location=0) in vec3 pos;layout(location=1) in vec3 nor;layout(location=2) in vec3 col;layout(location=3) in vec2 uv;
uniform vec3 origin,R,U,F;uniform vec2 spin;uniform vec3 shift;uniform vec2 lens;uniform float limit;uniform int mode;
out vec3 P,N,C;out vec2 T;out float actual;
void main(){
 actual=pos.y;
 P=vec3(pos.x,-pos.z,min(limit,pos.y)); N=vec3(nor.x,-nor.z,nor.y);C=col;T=uv;
 mat2 turn=mat2(spin.x,spin.y,-spin.y,spin.x);
 P.xy=turn*P.xy+shift.xy;P.z+=shift.z;N.xy=turn*N.xy;
 vec3 p=P-origin; float z=dot(p,F);vec2 screen=vec2(dot(p,R),dot(p,U))*lens;
 if(mode==2)gl_Position=vec4(screen,z*1.0005-.04,z);
 else gl_Position=vec4(screen,z/30.,1.);
}`)
shader(gl.FRAGMENT_SHADER,`
uniform sampler2D ao; uniform int picking,serial,chosen,isrig;in vec3 P,N,C;in vec2 T;out vec4 o;in float actual;
uniform vec4 base;uniform vec3 origin,F;uniform sampler2D tex;uniform int kind,mode;uniform bool textured;uniform float limit;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
void main(){
 if(mode==1 && limit<9. && actual>1.21 && actual<3.64 && N.z>.9 && !(actual>2.59 && actual<2.61 && P.y>3.74 && P.y<3.86 && ((P.x>4.55&&P.x<6.6)||(P.x>8.7&&P.x<11.21)||(P.x>12.11&&P.x<14.1)||(P.x>7.49&&P.x<7.81))))discard;
 if(mode==1 && P.x<.09 && P.y>1.83 && P.y<3.37 && actual>.12)discard;
 if(isrig!=2 && mode==0 && actual>2.64 && actual<3.64 && P.z<2.62 && N.z>.9)discard;
 if(mode==0 && P.z<.19 && actual>.2 && actual<3.64 && N.z>.9)discard;
 if(mode==0 && actual>.2 && actual<.36 && (P.y>8.05||P.y<.025) && P.z<.4 && kind==5)discard;
 if(picking==1){o=vec4(float(serial%256)/255.,float(serial/256)/255.,0.,1.);return;}
 vec3 V=mode==2?normalize(P-origin):F;
 vec3 al=pow(base.rgb*C,vec3(.45455));if(textured)al*=texture(tex,T).rgb;
 float day=smoothstep(12.,18.,P.x);
 float amb=.823+.07*N.z-.065*N.y+.04*N.x+.07*day;
 if(mode!=2)amb=.86+.10*N.z-.105*N.y-.05*N.x;
 if(mode==1)amb=1.;
 vec3 color=al*amb;
 float a=base.a;
 if(kind==1 && N.z>.9){
   float x=P.x,y=P.y;
   float mainRoom=smoothstep(3.7,4.,y);
   float gloss=0.;
   for(int i=0;i<5;i++){
     float l=3.94+float(i)*2.37;
     gloss+=.18*exp(-sq((x-l)*1.08)-sq((y-5.94)*.49));
     vec2 h=P.xy-V.xy/max(.08,-V.z)*2.84;
     gloss+=.22*exp(-sq((h.x-l)*1.7)-sq((h.y-5.94)*.61));
   }
   color*=.97+mainRoom*gloss;
   float w=exp(-sq((y-2.55)/2.1))+exp(-sq((y-5.78)/.85))+exp(-sq((y-8.78)/.55));
   color+=vec3(.16,.184,.204)*exp(-.39*abs(17.7-x))*w;
   if(mode==2 && V.x>0.){
     vec3 hit=P+vec3(V.xy,-V.z)*(17.79-x)/max(V.x,.001);
     float s=exp(-sq((hit.y-2.35)/1.96))+exp(-sq((hit.y-5.75)/.84))+exp(-sq((hit.y-8.78)/.53));
     color+=vec3(.19,.20,.21)*s*sat(3.8-hit.z)*sat(V.x*2.);
   }
 }
 if(kind==2)color=vec3(1.,.995,.97);
 if(kind==3){
   if(mode==2){
    vec3 hit=P+V*10./max(.05,V.x);
    vec2 p=vec2(hit.y/3.1+.5,hit.z/3.9+.28);
    vec2 k=abs(fract(p)-.5);
    vec3 win=mix(vec3(.61,.69,.73),vec3(.83,.88,.89),fract(p.y));
    float opening=(1.-smoothstep(.295,.31,k.x))*(1.-smoothstep(.30,.31,k.y))*smoothstep(.005,.012,k.x);
    color=mix(vec3(.964,.958,.933),win,opening);
    if(hit.z<-.6)color=mix(vec3(.73,.58,.54),vec3(.86,.86,.82),smoothstep(-2.,-.65,hit.z));
    color=mix(color,vec3(.9,.95,.99),.16);a=1.;
   }else{color=vec3(.54,.74,.8);a=.48;}
 }
 if(kind==4){
    color=vec3(.76,.86,.90);a=.12+.27*pow(1.-abs(dot(N,V)),3.);
    if(mode==2 && N.y>.9){
       vec3 h=P+reflect(V,N)*(2.84-P.z)/max(.001,V.z);
       float lights=1.-smoothstep(.046,.07,abs(fract((h.x-3.94)/2.37+.5)-.5));
       if(abs(h.y-5.94)<1.2 && h.x>3.7 && h.x<13.7){color=vec3(1);a+=lights*.68;}
    }
 }
 if(mode==1 && limit<9. && N.z>.9 && P.z>.4)color=vec3(.19,.265,.28);
 if(mode==1 && limit<9. && P.z<.045)color=mix(color,vec3(.955,.965,.95),.66);
 if(mode==1 && limit>9. && N.z<.3)color*=.85; if(mode==2 && kind==0)color+=.032*day;
 if(mode!=1 && (kind==1||serial==56||serial==1) && P.z<.05 && N.z>.8){
   color*=1.-.37*texture(ao,vec2(P.x/18.0,P.y/9.4)).a;
 }
 if(isrig==1){
   vec3 n=normalize(N);
   if(!gl_FrontFacing)n=-n;
   vec3 L=normalize(vec3(-.35,-.45,.81));
   float key=max(dot(n,L),0.);
   float rim=pow(1.-clamp(dot(n,-V),0.,1.),3.);
   float spec=pow(max(0.,dot(n,normalize(L-V))),38.);
   color=al*(.49+.15*n.z+.36*key+.13*max(0.,dot(n,-V)))+vec3(.10,.13,.16)*rim+vec3(.23)*spec;
 }
 if(isrig==2){
    vec3 n=normalize(N);
    vec3 l=normalize(vec3(-.49,-.48,.81));
    float diffuse=max(dot(n,l),0.);
    float rim=pow(1.-max(dot(n,-V),0.),3.);
    float shine=pow(max(dot(n,normalize(l-V)),0.),36.);
    float soft=pow(max(dot(n,normalize(vec3(.8,.41,.43)-V)),0.),8.);
    float metal=kind==6?1.:0.;
    color=al*(.58+.18*n.z+.26*diffuse+.12*max(dot(n,-V),0.))+
      vec3(.88,.94,1.)*(.045*rim+(.045+.22*metal)*shine+(.03+.16*metal)*soft);
    if(kind==7)color=al+.012;
 }
 if(chosen==1)color=mix(color,vec3(.08,.75,.6),.145);
 o=vec4(color,a);
}`)
gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))fail(gl.getProgramInfoLog(pg));gl.useProgram(pg)
const un=n=>gl.getUniformLocation(pg,n)
const uniforms=Object.fromEntries(['spin','shift','picking','serial','chosen','isrig','origin','R','U','F','lens','limit','mode','base','kind','textured'].map(n=>[n,un(n)]))
function solid(){const w=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,w);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));return w}
const white=solid()
async function load(){
 const {model:g,counts,data}=await requestPack('studio')
 model=g;binary=data;prepare(g);$('#license').textContent=g.asset.copyright
 function view(i){const v=g.bufferViews[i];return binary.subarray(8+v.byteOffset,8+v.byteOffset+v.byteLength)}
 const images=await Promise.all(g.images.map(async im=>{
    const img=await createImageBitmap(new Blob([view(im.bufferView)],{type:im.mimeType}))
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)
    const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,4)
    return t
 }))
 for(let [id,m] of g.meshes.entries())for(let p of m.primitives){
    const mat=g.materials[p.material],b=mat.pbrMetallicRoughness,vao=gl.createVertexArray();gl.bindVertexArray(vao)
    for(let [i,key] of ['POSITION','NORMAL','COLOR_0','TEXCOORD_0'].entries()){
      if(!(key in p.attributes))continue
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,view(g.accessors[p.attributes[key]].bufferView).subarray(0,counts[p.attributes[key]]?counts[p.attributes[key]]*12:undefined),gl.STATIC_DRAW)
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?2:3,gl.FLOAT,false,0,0)
    }
    const indexed=p.indices!=null
    if(indexed){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,view(g.accessors[p.indices].bufferView).subarray(0,counts[p.indices]?counts[p.indices]*4:undefined),gl.STATIC_DRAW)}
    scene.push({group:m.name,id,indexed,p,vbo:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),vao,n:counts[p.indices]||g.accessors[indexed?p.indices:p.attributes.POSITION].count,base:b.baseColorFactor,img:images[b.baseColorTexture?.index],kind:mat.name==='SJS · Motion lab display'?7:mat.name==='SJS · Anodized'?6:({'灰砖':1,'灯':2,'窗玻璃':3,'玻璃':4})[mat.name]||0})
 }
 scene.sort((a,b)=>b.base[3]-a.base[3]);for(let t of scene)(parts[t.id]??=[]).push(t);rebuild();loaded=true;$('#loader').hidden=true;setView(0);performance.mark('lab-first-scene');detailLater()
}
const {sin,cos,PI}=Math,clamp=(q,a,b)=>Math.min(b,Math.max(a,q))
let R,U,F,origin,w,h,sc
function draw(pick=null){
 if(!loaded)return
 const d=Math.min(devicePixelRatio,1.75);w=canvas.clientWidth;h=canvas.clientHeight
 if(!w||!h)return
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 gl.viewport(0,0,canvas.width,canvas.height)
 let a=cos(az),b=sin(az),c=cos(el),s=sin(el)
 R=[b,-a,0];U=[-s*a,-s*b,c];F=[c*a,c*b,s]
 origin=mode===2?cam:focus
 sc=Math.min(w/(mode?19.8:21.3),h/(mode?11.9:tech?16.8:15.8))*scale
 let y=mode===2?zoom:sc*2/h
 if(mode===2&&!pick){walkView();overlay();return}
 for(let k of ['R','U','F','origin'])gl.uniform3fv(uniforms[k],({R,U,F,origin})[k])
 gl.uniform2f(uniforms.lens,y*h/w,y);gl.uniform1i(uniforms.mode,mode)
 gl.vertexAttrib3f(2,1,1,1);updateAO()
 gl.uniform1i(uniforms.picking,pick?1:0)
 if(pick){gl.enable(gl.SCISSOR_TEST);gl.scissor(pick[0],pick[1],1,1)}
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 for(let {group:g,n,vao,base,img,kind,id,indexed,source,p} of scene){if(p.extras?.outdoor)continue;
    let item=items[id]
    if(isolate && !isolated().includes(id))continue
    if(pick && (!item || item.src===55 && item.lock))continue
    if(isCam(item?.src) && !cams && mode!==2 && !isolate)continue
    syncShape(source,item);const [c0,s0,x0,y0,z0]=transform(item)
    gl.uniform2f(uniforms.spin,c0,s0);gl.uniform3f(uniforms.shift,x0,y0,z0)
    gl.uniform1i(uniforms.serial,id+1);gl.uniform1i(uniforms.chosen,id===sel && !isolate && mode!==2?1:0);gl.uniform1i(uniforms.isrig,item && model.meshes[item.src].extras?.detail ? 2 : indexed?1:0)
    if(indexed)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE)
    if(g==='顶板'&&mode!==2)continue
    if(['梁与管线','吊灯'].includes(g)&&mode!==2&&(!tech||mode===1))continue
    if(mode===1 && ['消防','配电与插座','隔断上部'].includes(g))continue
    let limit=10
    if(mode===0 && cut && b>.14 && (item?.src>=38&&item.src<=40||item?.src===49)&&id!==sel&&!isolate)continue

    if(mode===1 && g.includes('NOKOV'))continue
    if(mode===1)limit=1.2
    if(mode===0 && !tech)limit=2.61
    if(mode===0&&cut){
      const side={'上侧':-b,'下侧':b,'入口侧':a,'窗侧':-a,'柱上':-b,'柱下':b}[g]
      if(side>.14)limit=.18; if(b>0.14 && (g==='隔墙'||g==='玻璃隔断'||g.startsWith('门 ')))limit=1.05
      if(g==='隔断上部'&&(!tech||b>.14))continue
    }
    if(item)limit=mode===1?11:mode===0&&!tech&&!isolate&&isCam(item?.src)?2.82:10
    gl.uniform1f(uniforms.limit,limit);gl.uniform4fv(uniforms.base,base);gl.uniform1i(uniforms.kind,g==='配电与插座' && cut && mode===0?5:kind);gl.uniform1i(uniforms.textured,img?1:0)
    const hi=!moving&&(isolate||scale>1.65)&&fullMesh.get(p);gl.bindTexture(gl.TEXTURE_2D,img||white);gl.bindVertexArray(hi?hi.vao:vao);gl.depthMask(base[3]===1||kind===3&&mode===2);if(indexed)gl.drawElements(gl.TRIANGLES,hi?hi.n:n,gl.UNSIGNED_INT,0);else gl.drawArrays(gl.TRIANGLES,0,n)
 }
 gl.depthMask(true)

 if(pick){let px=new Uint8Array(4);gl.readPixels(...pick,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.disable(gl.SCISSOR_TEST);return px[0]+px[1]*256-1}
 overlay()
}

let items=[],sel=71,model,binary,tool='edit',isolate=false,cams=false,grid=false,ports=false,measure=[],gesture=null,undo=[],redo=[],saved={},timer,dirty=false
const rad=PI/180,mm=n=>Math.round(n*1000),elId=id=>document.getElementById(id),on=(id,fn)=>elId(id).onclick=fn
const linked={}
const shadow=document.createElement('canvas'),aoTex=gl.createTexture()
shadow.width=900;shadow.height=470
let lastAO=''
function updateAO(){
 let low=items.filter(q=>q.z<.10&&q.src!==55)
 let key=low.map(q=>[q.id,q.x,q.y,q.a,q.W,q.D].join(',')).join('/')
 if(lastAO===key)return
 lastAO=key
 let c=shadow.getContext('2d')
 c.clearRect(0,0,900,470)
 for(let q of low){
   c.save();c.translate(q.x*50,q.y*50);c.rotate(q.phi+q.a*rad)
   c.fillStyle='rgba(0,0,0,0.23)';c.shadowColor='#000';c.shadowBlur=10
   c.fillRect(-q.W*23,-q.D*23,q.W*46,q.D*46)
   if(q.src===71||q.src===72)for(let x of [-1,1])for(let y of [-1,1]){
      c.shadowBlur=4;c.fillStyle='rgba(0,0,0,.65)';c.fillRect(x*9.5-2,y*7-1,4,2)
   }
   c.restore()
 }
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,aoTex)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,shadow)
 gl.uniform1i(un('ao'),1);gl.activeTexture(gl.TEXTURE0)
}
function isolated(){return [sel,...(linked[sel]||[])]}
const objectNames=['实验桌 01','实验椅 01','实验桌 02','实验椅 02','实验桌 03','实验椅 03','研发桌 01','研发椅 01','研发桌 02','研发椅 02','团队桌 01','团队椅 01','团队桌 02','团队椅 02','独立办公室桌','独立办公室椅','访客椅','文件柜','研发室白板','团队室白板','独立办公室白板','会议桌 A','会议桌 B',...Array.from({length:6},(_,i)=>'会议椅 0'+(i+1)),'会议屏','机房机柜','检修操作台','工具洞洞板','防震台及控制箱','G1 停放架','动捕训练面',...Array.from({length:8},(_,i)=>'NOKOV 0'+(i+1)),'货架与工具箱','MR1000','RoboMaster EP 1','RoboMaster EP 2','RoboMaster EP 3','RoboMaster EP 4','拆卸吊架','宇树 Go2 · A','宇树 Go2 · B','宇树 G1 · 29 DOF','AUBO-i5 · 左臂','AUBO-i5 · 右臂']
function prepare(g){
 for(let id=20;id<g.meshes.length;id++){
    let data=g.meshes[id].primitives.map(p=>g.accessors[p.attributes.POSITION])
    let lo=[0,1,2].map(i=>Math.min(...data.map(a=>a.min[i]))),hi=[0,1,2].map(i=>Math.max(...data.map(a=>a.max[i])))
    let x=(lo[0]+hi[0])/2,y=-(lo[2]+hi[2])/2,z=lo[1]
    let W=hi[0]-lo[0],D=hi[2]-lo[2],H=hi[1]-lo[1]
    let phi=id===71?-.27:id===72?3.53:0
    if(phi){W=.696;D=.324;x=(id===71?9.86:12.28)-.016*cos(phi);y=(id===71?6.3:7.28)-.016*sin(phi)}
    let initial={x,y,z,a:0,lock:id===55}
    bases[id]={...initial,id,initial,W,D,H,phi,name:objectNames[id-20]}
 }
 initLibrary()
}
function transform(q){
 if(!q)return [1,0,0,0,0]
 const t=q.a*rad,c=cos(t),s=sin(t),p=bases[q.src].initial
 return [c,s,q.x-c*p.x+s*p.y,q.y-s*p.x-c*p.y,q.z-p.z]
}
function toast(t){clearTimeout(timer);let m=$('#toast');m.textContent=t;m.hidden=false;timer=setTimeout(()=>m.hidden=true,2700)}
function persist(){
 try{localStorage.setItem('sj202.draft.v2',JSON.stringify(snapshot()));$('#status').textContent='草稿已保留 · 本机';dirty=false}
 catch{$('#status').textContent='本机存储不可用，请导出 JSON';dirty=true}
}
function commit(before){
 if(JSON.stringify(before)===JSON.stringify(snapshot()))return
 undo.push(before);if(undo.length>100)undo.shift();redo=[];persist();updateUI()
}
function go(list,next){
 if(!list.length)return
 next.push(snapshot());apply(list.pop());persist();if(isolate&&sel>=0)focusItem(true);else updateUI()
}
function refreshList(){
 $('#named').replaceChildren(new Option('选择本机方案',''))
 for(let key of Object.keys(saved).reverse())$('#named').append(new Option(saved[key].name+' · '+new Date(+key).toLocaleString('zh-CN'),key))
}
function keep(){
 let key=String(Date.now());saved[key]=snapshot()
 try{localStorage.setItem('sj202.saved.v2',JSON.stringify(saved));persist();refreshList();$('#named').value=key;toast('已保存新版本 · '+saved[key].name)}
 catch{delete saved[key];toast('存储不可用，已改为导出方案文件');backup()}
}
function download(ext,b){
 let a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=snapshot().name.replace(/[<>:"/\\|?*]/g,'_')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function backup(){download('.json',new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}))}
on('undo',()=>go(undo,redo));on('redo',()=>go(redo,undo));on('save',keep);on('keep',keep);on('backup',backup);on('download',backup);on('glb',exportModel)
on('recall',()=>{let v=saved[$('#named').value];if(!v)return toast('请先选择方案');let before=snapshot();apply(v);commit(before);setView(0);toast('已载入 '+v.name)})
on('upload',()=>$('#file').click())
$('#file').onchange=async e=>{
 try{let f=e.target.files[0];if(!f)return;if(f.size>25000000)throw Error('请选择方案 JSON');let before=snapshot();apply(JSON.parse(await f.text()));commit(before);setView(0);toast('方案已载入')}
 catch(e){toast(e.message)}finally{$('#file').value=''}
}
on('reset',()=>{let before=snapshot();apply({...initialPlan,name:before.name});sel=71;commit(before);setView(0);toast('已恢复初始布局，可撤销')})
on('more',()=>$('#popup').hidden=!$('#popup').hidden)
document.addEventListener('click',e=>{if(!e.target.closest('#more'))$('#popup').hidden=true})
on('openSide',()=>$('aside').classList.toggle('show'))
for(let id of ['about','guide'])on(id,()=>$('dialog').showModal())
on('shot',async()=>{
 let c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height
 let ctx=c.getContext('2d');ctx.fillStyle='#edf1ef';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(canvas,0,0)
 const svg=labels.cloneNode(true);svg.setAttribute('width',w);svg.setAttribute('height',h)
 let img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();ctx.drawImage(img,0,0,c.width,c.height)
 c.toBlob(b=>download('.png',b))
})
function rectangle(x,y,W,D,t){
 let c=cos(t),s=sin(t)
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+(i*W*c-j*D*s)/2,y+(i*W*s+j*D*c)/2])
}
const bounds=q=>rectangle(q.x,q.y,q.W,q.D,q.a*rad+q.phi)
function overlaps(a,b){
 for(let poly of [a,b])for(let i=0;i<2;i++){
   let x=poly[i][1]-poly[i+1][1],y=poly[i+1][0]-poly[i][0],d=Math.hypot(x,y)
   const project=([u,v])=>(u*x+v*y)/d
   let p=a.map(project),q=b.map(project)
   if(Math.max(...p)<=Math.min(...q)+.002||Math.max(...q)<=Math.min(...p)+.002)return false
 }
 return true
}
const walls=[[0,0,.45,.8],[7.3,0,8,.7],[15.3,0,16.2,.8],[15.3,8,16.2,9.1],[2.5,3.75,3.55,3.85],[4.35,3.75,6.64,3.85],[7.45,3.75,7.85,3.85],[8.66,3.75,11.25,3.85],[12.06,3.75,14.2,3.85],[14.1,3.75,14.2,4.03],[14.1,4.83,14.2,5.07],[14.1,4.97,17.7,5.07],...[2.5,4.45,7.6,11,14.1].map(x=>[x,0,x+.1,3.75])]
const boxPoly=([x,y,u,v])=>rectangle((x+u)/2,(y+v)/2,u-x,v-y,0)
const inside=(x,y)=>x>=.05&&x<=17.7&&y>=0&&y<=(x<2.65?5.7:x<8?8.1:x<16.2?8.7:9.09)
const doorZones=[[3.5,2.93,4.4,3.86],[6.59,2.93,7.5,3.86],[7.8,2.93,8.7,3.86],[11.21,2.93,12.11,3.86],[14.1,3.98,15.01,4.88],[0,1.8,.84,3.4]]
const barriers=walls.map(boxPoly),doors=doorZones.map(boxPoly)
function warning(q){
 let p=bounds(q)
 if(!p.every(([x,y])=>inside(x,y)))return '物件超出了室内轮廓'
 if(q.z+q.H>3.652)return '高于估算结构顶 3.65 m'
 if(isCam(q.src)){
   if(walls.some(([a,b,c,d])=>Math.hypot(Math.max(a-q.x,0,q.x-c),Math.max(b-q.y,0,q.y-d))<.144))return '相机靠近墙柱，请复核安装净空'
 }else if(barriers.some(k=>overlaps(p,k)))return '外廓与墙或柱重叠'
 if(q.z<2.3&&doors.some(k=>overlaps(p,k)))return '请避开门扇开启范围'
 if(q.z<2.1&&overlaps(p,boxPoly([2.62,3.85,14.1,5.05])))return '占用门前 1.20 m 通行带'
 for(let b of items.filter(Boolean)){
    if(b===q||b.src===55||q.src===55||linked[q.id]?.includes(b.id)||linked[b.id]?.includes(q.id))continue
    if(q.z+q.H<=b.z+.005||b.z+b.H<=q.z+.005)continue
    if(overlaps(p,bounds(b)))return '外廓可能重叠 · '+b.name
 }
 return ''
}
function adjust(values){
 const q=items[sel];if(!q||q.lock)return
 let x=q.x,y=q.y,z=q.z,a=q.a
 Object.assign(q,values);q.a=Math.round(((q.a%360)+360)%360*10)/10%360
 if($('#linked').checked&&linked[sel]){
    let angle=(q.a-a)*rad,c=cos(angle),s=sin(angle)
    for(let id of linked[sel]){
      let b=items[id];if(b.lock)continue
      let u=b.x-x,v=b.y-y;b.x=q.x+u*c-v*s;b.y=q.y+u*s+v*c;b.z=Math.max(0,b.z+q.z-z);b.a=(b.a+q.a-a+360)%360
    }
 }
}
function change(values){let old=snapshot();adjust(values);commit(old)}
function info(){
 const q=items[sel];specPanel(q);if(!q)return
 $('#object').value=sel
 for(let [id,value] of Object.entries({x:mm(q.x),y:mm(q.y),z:mm(q.z),deg:+q.a.toFixed(1)})){
    elId(id).value=value;elId(id).disabled=q.lock
 }
 $('#lock').checked=q.lock
 for(let id of ['left','right','turn','drop','restore'])elId(id).disabled=q.lock
 $('#linked').disabled=!linked[sel]
 $('#dims').textContent=[q.W,q.D,q.H].map(mm).join(' × ')
 $('#desc').textContent=q.src>=71&&q.src<=75?'厂商外观网格 · '+(q.src<=72?'Go2 站立姿态':q.src===73?'G1 标准橡胶手':'AUBO-i5 · 不含夹具'):linked[sel]?'可联动 '+linked[sel].map(i=>items[i].name).join('、'):q.src===55?'训练面默认锁定，可手动解除':styleOf(q)?.url?styleOf(q).note+' · 外观示意':desk(q.src)||[41,42,51,53].includes(q.src)?'总高含桌面物品及附件':q.src===65?'MR1000 · 轮式雷达版重建':q.src>=66&&q.src<=69?'EP · 机械臂与夹爪版重建':isCam(q.src)?'NOKOV · 参考 Mars 外形重建':'细节重建 · 当前姿态外廓'
 let note=warning(q);$('#warning').hidden=!note;$('#warning').textContent=note
}
function updateUI(redraw=true){
 if(!loaded)return
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 $('#inspect').textContent=isolate?'回到全景':'单独查看'
 $('#tech').classList.toggle('on',tech);$('#camshow').classList.toggle('on',cams);$('#ports').classList.toggle('on',ports);$('#grid').classList.toggle('on',grid)
 info();if(redraw)draw()
}
function choose(id){
 if(!items[id])return
 sel=id;if(isCam(items[id].src))cams=true
 if(isolate)focusItem(true);else updateUI()
}
$('#object').onchange=e=>{if(mode===2)setView(0);choose(+e.target.value)}
for(let id of ['x','y','z','deg'])elId(id).onchange=e=>{
 let n=e.target.valueAsNumber;if(!Number.isFinite(n))return info()
 change(id==='deg'?{a:n%360}:{[id]:clamp(n/1000,id==='z'?0:-10,id==='z'?8:30)})
 info()
}
$('#lock').onchange=e=>{let a=snapshot();items[sel].lock=e.target.checked;commit(a)}
on('drop',()=>change({z:items[sel].x>2.6&&items[sel].x<4.45&&items[sel].y<3.75?.028:0}))
on('restore',()=>change({...(items[sel].start||items[sel].initial),lock:false}))
for(let [key,val] of Object.entries({left:15,right:-15,turn:-90}))on(key,()=>change({a:items[sel].a+val}))
const project=([x,y,z=0])=>[w/2+sc*((x-origin[0])*R[0]+(y-origin[1])*R[1]),h/2-sc*((x-origin[0])*U[0]+(y-origin[1])*U[1]+(z-origin[2])*U[2])]
function floor(x,y,z=0){
 let d=(x-w/2)/sc,u=((h/2-y)/sc-(z-origin[2])*U[2])/Math.max(.01,-sin(el))
 return [origin[0]+R[0]*d+cos(az)*u,origin[1]+R[1]*d+sin(az)*u]
}
const handle=$('#handle')
function overlay(){
 $('#pct').textContent=Math.round(scale*100)+'%'
 labels.innerHTML='';handle.hidden=true
 $('#legend').hidden=!ports||isolate||mode!==1
 if(mode===2)return
 let svg=''
 function line(a,b,c='#14766a',dash='',size=1.6){
   let [x,y]=project(a),[u,v]=project(b)
   svg+='<path d="M'+x+' '+y+' L'+u+' '+v+'" fill="none" stroke="'+c+'" stroke-width="'+size+'" stroke-dasharray="'+dash+'"/>'
 }
 function text(p,str,c='#165c56',dy=0){
    let [x,y]=project(p),len=str.length*7.8+14
    svg+='<g transform="translate('+x+' '+(y+dy)+')"><rect rx="4" x="'+(-len/2)+'" y="-11" width="'+len+'" height="22" fill="'+c+'"/><text text-anchor="middle" font-family="Microsoft YaHei,Arial" font-size="12" fill="white" y="4">'+str+'</text></g>'
 }
 function outline(p,col,dash){p.forEach((v,i)=>line(v,p[(i+1)%p.length],col,dash))}
 if(grid&&!isolate){
   for(let x=0;x<=17.7;x+=.5)line([x,0],[x,9.1],'#27595445','',.75)
   for(let y=0;y<=9.1;y+=.5)line([0,y],[17.7,y],'#27595445','',.75)
 }
 if(mode===1&&!isolate){
   outline(boxPoly([2.62,3.85,14.1,5.05]),'#5d9a8b','7 5')
   for(let p of doors)outline(p,'#a87b4a','3 5')
   if(ports){
    for(let [x,y] of [[.08,4.45],[1.57,.03],[2.93,.03],[2.64,1.98],[4.41,.98],[6.1,1.98],[9.48,1.98],[12.63,1.98],[15.9,1.75],[15.9,2.68],[15.2,5.12],[16.96,5.12],[16.95,9.03],...[5.2,8.4,11.6].flatMap(x=>[[x,7.8],[x,6.42]])])text([x,y],'电','#99511c')
    ;[5.2,8.4,11.6].forEach((x,i)=>text([x,7.95],'C'+(i+1),'#166098',-20))
    for(let x of [4.57,12.29])text([x,4.71],'W','#7645a0')
    for(let [x,y,t] of [[3.73,7.97,2],[6.35,7.97,2],[5.8,.12,4],[9.45,.12,4],[12.76,.12,2],[16,4.91,2],[1.2,5.59,2],[14.64,5.12,2]])text([x,y],'+'+t,'#248158')
   }
   if(cams)for(let b of items.filter(q=>isCam(q.src))){
     let i=b.id,t=Math.atan2(6.825-b.initial.y,11.07-b.initial.x)+b.a*rad
     line([b.x,b.y],[b.x+cos(t)*1.6,b.y+sin(t)*1.6],'#2799bd','5 4')
     text([b.x,b.y],i<76?String(i-55):'+'+String(i-99),'#00678b',-15)
   }
 }
 let q=items[sel]
 if(q&&!isolate&&tool!=='ruler'){
    let p=bounds(q),top=p.map(x=>[...x,q.z+q.H]),bottom=p.map(x=>[...x,q.z])
    let color=warning(q)?'#b45a22':'#0a8b76'
    outline(bottom,color,'4 3')
    if(mode===0){outline(top,color,'');top.forEach((x,i)=>line(x,bottom[i],color,'4 4',1))}
    let pos=[q.x,q.y,q.z+q.H],at=project(pos)
    let dy=Math.max(...bottom.concat(top).map(v=>project(v)[1]))-at[1]+21
    if(at[1]+dy>h-26)dy=Math.min(...top.map(v=>project(v)[1]))-at[1]-24
    if(tool==='edit'&&!q.lock){
      let r=Math.max(q.D/2+.13,46/sc),t=q.phi+q.a*rad
      let end=[q.x-sin(t)*r,q.y+cos(t)*r,q.z]
      let [x,y]=project(end)
      if(Math.abs(y-at[1]-dy)<30&&Math.abs(x-at[0])<84)dy+=dy>0?32:-32
      line([q.x,q.y,q.z],end,color,'4 4')
      handle.hidden=false;handle.style.left=x+'px';handle.style.top=y+'px'
    }
    text(pos,mm(q.W)+' × '+mm(q.D)+' mm',color,dy)
 }
 if(measure.length){
   let a=measure[0],b=measure[1]||a
   line(a,b,'#f9f9f8','',5);line(a,b,'#ba5d25','',2)
   for(let v of [a,b]){let [x,y]=project(v);svg+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#b15822" stroke="white"/>'}
   text([(a[0]+b[0])/2,(a[1]+b[1])/2],mm(Math.hypot(a[0]-b[0],a[1]-b[1]))+' mm','#9d4316',-18)
 }
 labels.innerHTML=svg
}
function setTool(t){
 tool=t;measure=[]
 for(let id of ['edit','orbit','ruler'])elId(id).classList.toggle('on',t===id)
 canvas.style.cursor=t==='ruler'?'crosshair':t==='orbit'?'grab':'default'
 $('#help').textContent=mode===2?'拖动环视 · W A S D 移动':isolate?'拖动旋转查看 · 滚轮缩放 · Esc 回全景':t==='ruler'?'依次点两处，测量水平距离 · Esc 返回':t==='orbit'?'拖动改变视角 · 右键平移':'拖动物件移动 · 圆柄旋转 · 右键平移 · 滚轮缩放'
 draw()
}
function setView(m,i=0){
 if(m!==2)cinema(false);mode=m;loc=i;focus=[8.85,4.45,m===1?0:1.1];scale=1;zoom=1.48;isolate=false
 az=m===1?PI/2:1.30;el=m===1?-PI/2:-1.03
 if(mode===2){
    let [name,x,y,dx,dy,tilt]=sites[i];cam=[x,y,1.58];az=Math.atan2(dy,dx);el=tilt
 }
 canvas.style.filter=m===0?'drop-shadow(0 12px 13px #29362e32)':''
 buttons.forEach((e,k)=>e.classList.toggle('on',k===m))
 ;[...places.children].forEach((e,k)=>e.classList.toggle('on',k===i))
 $('#tools').hidden=$('#magnify').hidden=m===2;places.hidden=m!==2
 $('#tech').hidden=m!==0;$('#comfort').hidden=m!==2
 if(mode!==1)ports=false
 setTool('edit');updateUI(false)
}
function inspectAngle(i){
 if(isCam(i)){
   const p=bases[i].initial
   return Math.atan2(p.y-6.825,p.x-11.07)+.26
 }
 if(i>=26&&i<=34&&!(i%2)||[21,23,25,36,38,39,40,50].includes(i))return -1.15
 if(i>=43&&i<=48)return i<46?-2.68:.49
 return 1.09
}
function focusItem(solo){
 if([71,72,73].includes(items[sel]?.src))refine().catch(()=>toast('当前显示轻量模型，请检查网络'))

 let q=items[sel];if(!q)return
 if(mode===2||solo&&mode!==0)setView(0)
 isolate=solo;focus=[q.x,q.y,q.z+q.H*.5]
 scale=clamp(Math.min(w,h)*.56/Math.max(q.W,q.D,q.H)/Math.min(w/21.3,h/15.8),1,45)
 if(solo){
   el=isCam(q.src)?.38:-.32;az=q.src===73?1.23:q.src===71?2.25:q.src===72?-.78:q.src===53?-1.16:inspectAngle(q.src)-q.a*rad
   if(linked[sel]){scale*=.82;focus[2]+=.2}
 }
 setTool(solo?'orbit':'edit');updateUI()
}
buttons.forEach((b,i)=>b.onclick=()=>setView(i))
sites.forEach(([name],i)=>{let b=document.createElement('button');b.textContent=name;b.onclick=()=>setView(2,i);places.append(b)})
for(let id of ['edit','orbit','ruler'])on(id,()=>{if(isolate&&id!=='orbit')setView(0);setTool(id)})
on('inspect',()=>isolate?setView(0):focusItem(true));on('center',()=>focusItem(false));on('locate',()=>focusItem(false))
on('home',()=>setView(mode));on('grid',()=>{grid=!grid;updateUI()});on('tech',()=>{tech=!tech;updateUI()});on('camshow',()=>{cams=!cams;updateUI()})
on('ports',()=>{if(mode!==1||isolate)setView(1);ports=!ports;updateUI()})
function zoomBy(t){if(mode===2)zoom=clamp(zoom*t,.6,4);else scale=clamp(scale*t,.45,70);busyFrame()}
on('plus',()=>zoomBy(1.22));on('minus',()=>zoomBy(1/1.22))
canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-400,400)*.00145))}
const mouse=e=>{let r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
canvas.oncontextmenu=e=>e.preventDefault()
function start(e){
 if(!loaded||gesture)return
 e.preventDefault()
 let [x,y]=mouse(e),type=mode===2?'walk':e.button!==0||e.shiftKey&&e.target!==handle?'pan':e.target===handle?'rotate':tool==='ruler'?'ruler':mode===1?'pan':'view'
 if(e.target===canvas&&mode!==2&&tool==='edit'&&!isolate&&e.button===0&&!e.shiftKey){
   let id=draw([Math.floor(x*canvas.width/w),canvas.height-1-Math.floor(y*canvas.height/h)])
   if(items[id]){
     choose(id)
    if(!items[id].lock)type='move'
     else toast('已锁定，可在属性栏中解锁')
   }
   draw()
 }
 let q=items[sel]||{x:0,y:0,z:0},p=floor(x,y,q.z)
 gesture={type,start:[x,y],last:[x,y],p,initial:{...q},before:snapshot(),angle:Math.atan2(p[1]-q.y,p[0]-q.x),id:e.pointerId}
 if(type==='ruler'){if(measure.length===2)measure=[];measure.push(floor(x,y));draw()}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointerdown=handle.onpointerdown=start
canvas.onpointermove=e=>{
 let g=gesture;if(!g||g.id!==e.pointerId)return
 let [x,y]=mouse(e),dx=x-g.last[0],dy=y-g.last[1];g.last=[x,y]
 let q=g.initial,p=floor(x,y,q.z)
 switch(g.type){
  case 'move':{
    if(Math.hypot(x-g.start[0],y-g.start[1])<2)return
    let step=+$('#snap').value/1000,round=u=>Math.round(u/step)*step
    adjust({x:clamp(round(q.x+p[0]-g.p[0]),-1,18.7),y:clamp(round(q.y+p[1]-g.p[1]),-1,10)})
    info();break
  }
  case 'rotate':{
    let a=q.a+(Math.atan2(p[1]-q.y,p[0]-q.x)-g.angle)/rad
    adjust({a:e.shiftKey?Math.round(a/15)*15:a});info();break
  }
  case 'walk':az+=dx*.0045;el=clamp(el+dy*.0045,-1.44,1.44);break
  case 'view':az-=dx*.007;el=clamp(el-dy*.006,-1.56,isolate?.98:-.12);break
  case 'pan':focus=focus.map((v,i)=>v+(U[i]*dy-R[i]*dx)/sc);break
  case 'ruler':if(Math.hypot(x-g.start[0],y-g.start[1])>4)measure[1]=floor(x,y);break
 }
 busyFrame()
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 let g=gesture;gesture=null;commit(g.before)
}
canvas.ondblclick=()=>{if(tool==='edit'&&mode!==2)focusItem(false)}
function move(x,y){
 if(!inside(x,y)||walls.some(([a,b,c,d])=>x>a-.12&&x<c+.12&&y>b-.12&&y<d+.12))return
 for(let o of items.filter(Boolean)){
   if(emptyRoom||o.src===55||o.z>1.65||o.z+o.H<.18)continue
   let t=o.a*rad+o.phi,u=x-o.x,v=y-o.y
   if(Math.abs(u*cos(t)+v*sin(t))<o.W/2+.08&&Math.abs(-u*sin(t)+v*cos(t))<o.D/2+.08)return
 }
 cam=[x,y,1.58]
}
let keys=new Set(),last=0
function tick(t){
 let step=clamp((t-last)/1000,.001,.06)*2;last=t
 if(!keys.size||mode!==2){keys.clear();last=0;return}
 let f=+keys.has('w')-keys.has('s'),r=+keys.has('d')-keys.has('a')
 move(cam[0]+(cos(az)*f+sin(az)*r)*step,cam[1]);move(cam[0],cam[1]+(sin(az)*f-cos(az)*r)*step)
 busyFrame();requestAnimationFrame(tick)
}
onkeydown=e=>{
 if(!loaded||gesture||document.querySelector('dialog[open]'))return
 let k=e.key.toLowerCase()
 if(e.target.matches('input,select,textarea')&&!(e.target.id==='object'&&(k==='delete'||e.ctrlKey||e.metaKey)))return
 if(e.ctrlKey||e.metaKey){
    if(k==='d'&&items[sel]){e.preventDefault();if(!e.repeat)insert(null,items[sel]);return}
    if(['s','z','y'].includes(k)){e.preventDefault();elId(k==='s'?'save':k==='y'||e.shiftKey?'redo':'undo').click()}
    return
 }
 if(k==='escape'&&document.body.classList.contains('cinema')){cinema(false);return}
 if(k==='escape'){if(isolate)setView(0);else setTool('edit');return}
 if(mode===2){if(['w','a','s','d'].includes(k)){if(!keys.size)requestAnimationFrame(tick);keys.add(k)}return}
 if(!items[sel])return
 if(k==='delete'&&!e.repeat){removeSelected();return}
 if(k==='r')change({a:items[sel].a+15})
 let v={arrowup:[0,1],arrowdown:[0,-1],arrowleft:[-1,0],arrowright:[1,0]}[k]
 if(v){e.preventDefault();let q=items[sel],step=e.shiftKey?.1:.01;change({x:q.x+v[0]*step,y:q.y+v[1]*step})}
}
onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>keys.clear()
// Dedicated perspective renderer. The editor keeps its orthographic / ID programs.
let emptyRoom=false,daylight=1,lamps=1,quality=true
const walkView=(()=>{
const vert=`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec3 col;
layout(location=3) in vec2 uv;
uniform vec3 origin,R,U,F,shift;uniform vec2 spin,lens;
uniform int pass;
out vec3 P,N,C;out vec2 T;
void main(){
 mat2 turn=mat2(spin.x,spin.y,-spin.y,spin.x);
 P=vec3(turn*vec2(pos.x,-pos.z),pos.y)+shift;
 N=vec3(turn*vec2(nor.x,-nor.z),nor.y);
 C=col;T=uv;
 if(pass==3){
   gl_Position=vec4((P.xy-vec2(.41,-.20)*P.z-vec2(8.7,4.55))/vec2(10.4,5.65),.98-.52*P.z,1.);
 }else{
   vec3 v=P-origin;float z=dot(v,F);
   gl_Position=vec4(vec2(dot(v,R),dot(v,U))*lens,z*1.00034-.045,z);
 }
}`
const frag=`
in vec3 P,N,C;in vec2 T;out vec4 o;
uniform vec4 base;
uniform vec3 origin;
uniform int pass,kind;
uniform bool textured,outside,mirrors;
uniform sampler2D tex,shadowMap,floorView,glassView;
uniform float day,lamps;
uniform vec2 resolution;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float softShadow(vec3 p,vec3 n){
 vec2 uv=((p.xy-vec2(.41,-.20)*p.z-vec2(8.7,4.55))/vec2(10.4,5.65))*.5+.5;
 float d=.99-.26*p.z-.0035-.002*(1.-max(0.,n.z));
 float r=0.;
 float angle=6.28318*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 v=vec2(cos(angle),sin(angle))*.0054;
 for(int i=0;i<20;i++){
    v=mat2(-.737,.676,-.676,-.737)*v;
    vec2 delta=v*vec2(.5,1.)*sqrt(float(i)+.6);
    float gap=d-texture(shadowMap,uv+delta).r;
    r+=smoothstep(.0,.004,gap)*(1.-smoothstep(.24,.69,gap));
 }
 return r/20.;
}
float fieldLight(vec3 p){
 float x=p.x,y=p.y;
 float gridX=clamp(floor((x-3.94)/2.37+.5),0.,4.)*2.37+3.94;
 float strip=exp(-.37*sq(x-gridX)-.21*sq(y-clamp(y,5.0,7.0)));
 float bay=x<2.5?1.31:x<4.45?3.54:x<7.60?5.98:x<11.?9.41:x<14.1?12.55:15.02;
 float room=exp(-.28*sq(x-bay)-.25*sq(y-(x<2.5?3.08:1.92)));
 float bulb=exp(-.52*(sq(x-16.85)+min(sq(y-5.79),sq(y-7.94))));
 return mix(room,max(bulb,strip),smoothstep(3.73,4.03,y));
}
float windowLight(vec3 p){
 float y=p.y;
 float a=abs(y-clamp(y,.33,4.38));
 float b=abs(y-clamp(y,5.07,6.42));
 float c=abs(y-clamp(y,8.45,9.09));
 float d=min(a,min(b,c));
 float free=1.-(1.-smoothstep(14.04,14.24,p.x))*(1.-smoothstep(3.71,4.2,y))*.96;
 return free*exp(-max(0.,17.62-p.x)*.304-.79*sq(d))*(.84+.16*exp(-sq(p.z-1.66)));
}
vec3 blurMirror(sampler2D img,vec2 uv,float lod){
 vec2 r=exp2(lod)*.49/vec2(textureSize(img,0));
 return .25*(textureLod(img,uv+vec2(r.x,.42*r.y),lod).rgb+textureLod(img,uv-vec2(r.x,.42*r.y),lod).rgb+
 textureLod(img,uv+vec2(-.42*r.x,r.y),lod).rgb+textureLod(img,uv+vec2(.42*r.x,-r.y),lod).rgb);
}
void main(){
 if(pass==3){o=vec4(1.);return;}
 if(pass==1&&P.z<.012&&!outside)discard;
 if(pass==2&&(P.y-3.835)*(origin.y-3.835)>-.0001)discard;
 vec3 n=normalize(N),v=normalize(P-origin);
 if(dot(n,v)>0.)n=-n;
 vec3 al=pow(max(C*base.rgb,vec3(.00001)),vec3(.454545));
 if(textured)al*=texture(tex,T).rgb;
 float range=length(origin-P);
 vec2 uv=gl_FragCoord.xy/resolution;
 float grazing=pow(sat(1.-abs(dot(n,v))),4.);
 if(outside){
   float sky=.93+.17*n.z-.06*n.x+.058*n.y;
   vec3 clear=vec3(1.,.993,.977)*sky*al;
   if(P.x>17.){
     float haze=smoothstep(5.,44.,range)*.29;
     clear=mix(clear,vec3(.89,.923,.96),haze);
     clear+=vec3(.014,.026,.033)*(1.-al.r);
     clear*=.73+.31*day;
   }else clear*=.77;
   o=vec4(clear,1.);return;
 }
 if(kind==2){
    o=vec4(mix(vec3(.60,.61,.62),vec3(1.,.997,.961),sat(lamps*1.5)),1.);
    return;
 }
 if(kind==3){
    vec3 glint=vec3(.72,.77,.8);
    vec3 d=reflect(v,n);
    vec3 hit=P+d*(2.82-P.z)/max(.003,d.z);
    float light=exp(-10.*sq(hit.x-15.02)-3.*sq(hit.y-1.92))*step(.001,d.z);
    o=vec4(glint+light*.24,.058+.24*grazing+light*.16);return;
 }
 if(kind==4){
    vec3 reflection=vec3(.56,.64,.68);
    bool divider=abs(P.y-3.835)<.01;
    if(mirrors&&pass==0&&divider)reflection=blurMirror(glassView,uv,1.05);
    vec3 rd=reflect(v,n);
    vec3 hit=P+rd*(2.834-P.z)/max(.001,rd.z);
    float gx=clamp(floor((hit.x-3.94)/2.37+.5),0.,4.)*2.37+3.94;
    float b=(1.-smoothstep(.126,.165,abs(hit.x-gx)))*(1.-smoothstep(1.15,1.23,abs(hit.y-5.956)))*step(.0,rd.z);
    float power=sat(lamps*b);
    o=vec4(mix(reflection,vec3(1.,.994,.955),power),min(.89,(divider?.19:.105)+.49*grazing+.57*power));return;
 }
 float win=windowLight(P)*day;
 float panel=fieldLight(P);
 float up=max(n.z,0.);
 float side=1.-abs(n.z);
 float top=smoothstep(2.65,3.55,P.z);
 float shade=0.;
 if(pass==0&&P.z<2.78&&kind!=7&&n.z>.12)shade=softShadow(P,n)*(1.-smoothstep(2.2,2.78,P.z))*smoothstep(.12,.82,n.z);
 float ao=1.-.245*shade;
 vec3 L=normalize(vec3(.50,-.36,.86));
 float diffuse=.075*dot(n,L)+.09*up;
 float incidence=max(dot(n,normalize(vec3(1.,.04,.49))),0.);
 vec3 sky=vec3(.88,.945,1.)*win*(.086+.21*incidence);
 float wallwash=(.02+.101*exp(-sq((P.z-1.68)*1.13)))*side;
 float flux=.401+.146*panel+wallwash;
 vec3 illum=vec3(.198+.102*day)+vec3(1.,.99,.988)*lamps*(flux+diffuse-.149*top)+sky;
 if(kind==7){o=vec4(al*.98+.014,1.);return;}
 if(kind==8||kind==9){
    float grain=hash(floor(vec2(P.x+P.y,P.z)*900.));
    illum*=.981+.021*grain;
    illum*=1.-.08*exp(-max(0.,P.z-.076)*10.)-.061*exp(-abs(P.z-3.645)*8.);
    if(kind==8)illum*=1.-.07*smoothstep(2.0,3.1,P.z);
    if(kind==9)illum*=.91+.037*panel;
 }
 if(kind==10){
    float l=fract(P.z/.024);
    float fade=1.-smoothstep(.15,.66,fwidth(P.z)*41.666);
    float slat=.76-.093*fade*cos(6.283*l)-.028*fade*fade*cos(12.566*l);
    al=vec3(slat,slat,slat*.992);
    illum*=.98-.1*exp(-P.z*3.);
 }
 if(kind==11||kind==12)al*=kind==11?vec3(1.12,1.17,1.24):vec3(1.,.995,.97);
 vec3 color=al*illum*ao;
 float metal=kind==6?.20:kind==12?.09:.042;
 float spec=pow(sat(dot(n,normalize(L-v))),28.);
 color+=vec3(.955,.978,1.)*(metal*(.54*spec+.22*grazing)+.045*win*pow(sat(dot(n,normalize(vec3(1.,0.,.34)-v))),22.));
 if(kind==1&&up>.9){
    color=al*(.31+.48*lamps+.058*panel+.043*day)*ao;
    vec3 dir=reflect(v,n);
    float facing=sat(-v.z);
    vec2 hit=P.xy+dir.xy*(2.834/max(.001,dir.z));
    float gloss=fieldLight(vec3(hit,2.84))*.032*lamps;
    vec3 ref=vec3(.45)+vec3(.42,.48,.55)*win;
    if(mirrors&&pass==0){
        vec2 grad=vec2(dFdx(al.r),dFdy(al.r));
        vec2 ripple=clamp(grad,-.035,.035)*.038;
        float blur=clamp(2.15+range*.20+(al.r-.43)*4.,1.45,4.5);
        ref=blurMirror(floorView,clamp(uv+ripple,.001,.999),blur);
    }
    float bright=smoothstep(.57,.97,dot(ref,vec3(.27,.63,.10)));
    float strength=.078+.205*sq(1.-facing)+bright*(.115+.135*win);
    color=mix(color,ref,min(.69,strength)*ao)+gloss*ao+vec3(.032,.044,.052)*win;
    color*=1.-.17*shade;
    vec2 lines=abs(fract(T*vec2(4.,3.)+.5)-.5);
    vec2 stitch=1.-smoothstep(vec2(0.),fwidth(T*vec2(4.,3.))*.83+.0008,lines);
    color+=.075*max(stitch.x,stitch.y)*ao;
    float catchlight=smoothstep(.0,.25,dir.z)*(1.-smoothstep(2.0,3.0,abs(hit.y-5.98)));
    float panelX=clamp(floor((hit.x-3.94)/2.37+.5),0.,4.)*2.37+3.94;
    color+=vec3(.08,.077,.073)*catchlight*exp(-sq((hit.x-panelX)/.64))*ao*lamps;
 }
 if(kind==13)color=al*(.51+.13*panel+.25*lamps+win*.17)*(1.-.48*shade);
 if(kind==14)color*=1.-.18*shade;
 if(kind==15)color+=.042*max(dot(n,-v),0.)+.044*grazing;
 vec3 over=max(color-.77,vec3(0.));
 color=min(color,vec3(.77))+.214*(1.-exp(-over*4.65));
 o=vec4(color,1.);
}`
const quad=`
out vec2 st;
void main(){
 st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(st*2.-1.,0.,1.);
}`
const finish=`
in vec2 st;out vec4 o;
uniform sampler2D picture,depth;
uniform vec2 pixel;
uniform float aspect,zoom;
float readZ(vec2 p){return .0225/(1.00017-texture(depth,p).r);}
float bright(vec3 x){return dot(x,vec3(.299,.587,.114));}
vec3 glow(vec2 p){
 vec3 c=texture(picture,p).rgb;
 return c*smoothstep(.87,.992,bright(c));
}
void main(){
 vec3 c=texture(picture,st).rgb;
 vec2 center=(floor(st/pixel)+.5)*pixel;
 float z=readZ(center);
 vec2 delta=pixel*1.05;
 vec3 a=texture(picture,st+vec2(delta.x,0)).rgb;
 vec3 b=texture(picture,st-vec2(delta.x,0)).rgb;
 vec3 d=texture(picture,st+vec2(0,delta.y)).rgb;
 vec3 e=texture(picture,st-vec2(0,delta.y)).rgb;
 float edge=smoothstep(.09,.37,length(a-b)+length(d-e));
 c=mix(c,(a+b+d+e)*.25,.385*edge);
 float occ=0.;
 vec3 bloom=vec3(0.);
 float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(sin(angle),cos(angle));
 for(int i=0;i<14;i++){
    dir=mat2(.382683,.92388,-.92388,.382683)*dir;
    float radius=.008+.0049*float(i);
    vec2 u=dir*vec2(aspect,1.)*zoom*(radius/max(z,.15));
    u=round(u/pixel)*pixel;
    float l=z-readZ(center-u),r=z-readZ(center+u);
    float hl=l/sqrt(l*l+radius*radius*4.);
    float hr=r/sqrt(r*r+radius*radius*4.);
    occ+=max(0.,hl+hr-.08)*(1.-smoothstep(.15,.52,max(abs(l),abs(r))));
    bloom+=glow(st+dir*vec2(aspect,1.)*(.002+.0027*float(i)));
 }
 c*=1.-min(.31,occ*.038)*(1.-smoothstep(7.,16.,z));
 c+=bloom*.005;
 c=(c-.39)*1.032+.39;
 c=mix(vec3(bright(c)),c,.945);
 c*=1.-.15*dot(st-.5,st-.5);
 o=vec4(c,1.);
}`
function program(vs,fs){
 const pr=gl.createProgram()
 for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   let s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n'+code)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(pr,s);gl.deleteShader(s)
 }
 gl.linkProgram(pr)
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))
 let loc={}
 for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){
    let k=gl.getActiveUniform(pr,i).name;loc[k]=gl.getUniformLocation(pr,k)
 }
 return {pr,...loc}
}
const targets={}
function bind(i,t){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)}
function target(key,w,h,mip=false){
 let b=targets[key]
 if(b?.w===w&&b?.h===h)return b
 if(b){gl.deleteFramebuffer(b.fbo);gl.deleteTexture(b.img);gl.deleteTexture(b.depth)}
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
 function attach(isDepth){
   let t=gl.createTexture();bind(0,t)
   let levels=mip&&!isDepth?Math.floor(Math.log2(Math.max(w,h)))+1:1
   gl.texStorage2D(gl.TEXTURE_2D,levels,isDepth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,isDepth?gl.NEAREST:mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,isDepth?gl.NEAREST:gl.LINEAR)
   for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,isDepth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
   return t
 }
 let obj={fbo,w,h,img:attach(false),depth:attach(true)}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('离屏渲染缓冲不可用')
 return targets[key]=obj
}
const kindMap={'灰砖':1,'灯':2,'窗玻璃':3,'玻璃':4,'金属':6,'镀锌配件':6,'银':6,'乳胶漆':8,'柱':8,'上封板':8,'梁':9,'管道':9,'灰管':9,'百叶':10,'门扇':11,'木饰面':11,'铝框':12,'踢脚':12,'训练面':13,'架空板':14}
let engine,post,last='',cache,rows=[]
function update(){
 if(cache===scene)return
 cache=scene
 rows=scene.map(t=>{
   const mat=model.materials[t.p.material]
   const a=model.accessors[t.p.attributes.POSITION]
   let center=a.min.map((v,i)=>(v+a.max[i])*.5)
   let radius=Math.hypot(...a.min.map((v,i)=>v-center[i]))
   return {...t,mid:[center[0],-center[2],center[1]],radius,outside:!!t.p.extras?.outdoor,k:kindMap[mat.name]??(t.indexed&&!t.p.attributes.COLOR_0?15:t.kind)}
 })
 rows.sort((a,b)=>(a.k===4?2:a.k===3?1:0)-(b.k===4?2:b.k===3?1:0))
}
function render(){
 if(!engine){engine=program(vert,frag);post=program(quad,finish)}
 update()
 const s=engine
 const W=moving?Math.min(canvas.width,quality?1140:780):Math.min(Math.ceil(canvas.width*(quality&&devicePixelRatio<1.2?1.32:1)),quality?2140:1100),H=Math.max(1,Math.round(W*canvas.height/canvas.width))
 const shadow=target('shadow',2048,1152),main=target(moving?'motion':'main',W,H)
 const rw=Math.min(canvas.width,1600),rh=Math.max(1,Math.round(rw*h/w))
 const mirror=target('mirror',Math.ceil(rw*.48),Math.ceil(rh*.48),true)
 const partition=target('partition',Math.ceil(rw*.43),Math.ceil(rh*.43),true)
 gl.useProgram(s.pr)
 gl.uniform1i(s.tex,0);gl.uniform1i(s.shadowMap,2);gl.uniform1i(s.floorView,3);gl.uniform1i(s.glassView,4)
 gl.uniform1f(s.day,daylight);gl.uniform1f(s.lamps,lamps)
 gl.uniform2f(s.lens,zoom*h/w,zoom)
 gl.uniform2f(s.resolution,W,H)
 gl.vertexAttrib3f(2,1,1,1)
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 const sameSide=(cam[1]-3.835)>0?1:-1
 const showGlass=quality&&!moving&&Math.abs(cam[1]-3.835)>.09&&F[1]*sameSide<.79
 function paint(pass,t){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.viewport(0,0,t.w,t.h)
   gl.clearColor(.958,.966,.963,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.disable(gl.BLEND)
   gl.uniform1i(s.pass,pass)
   gl.uniform1i(s.mirrors,!pass&&quality&&!moving?1:0)
   const flip=(v,pt=false)=>[v[0],pass===2?(pt?7.67:0)-v[1]:v[1],pass===1?-v[2]:v[2]]
   let from=flip(cam,true),forward=flip(F)
   gl.uniform3fv(s.origin,from);gl.uniform3fv(s.R,flip(R));gl.uniform3fv(s.U,flip(U));gl.uniform3fv(s.F,forward)
   bind(2,pass===3?white:shadow.depth);bind(3,!pass&&quality&&!moving?mirror.img:white);bind(4,!pass&&showGlass?partition.img:white)
   gl.activeTexture(gl.TEXTURE0)
   let prev=-1,xf,glass=false,skip=false
   for(let t of rows){
     let {id,k,outside,source,indexed,n,vao,img,base}=t,q=items[id]
     if(emptyRoom&&q)continue
     if(pass===3&&(outside||id===0||id>=17&&id<=19||isCam(q?.src)||q?.src===55||k===3||k===4||k===10))continue
     if(pass===1&&(id===0||q?.src===55))continue
     if(pass===2&&(id===8||k===4))continue
     if(id!==prev){
        prev=id;xf=transform(q);skip=false
        if(q&&pass!==3){
           let dx=q.x-from[0],dy=q.y-from[1],dz=q.z+.5*q.H-from[2]
           let distance=dx*forward[0]+dy*forward[1]+dz*forward[2]
           let radius=.55*Math.hypot(q.W,q.D,q.H)
           if(distance<-radius||pass===2&&(q.y-3.835)*sameSide<-radius)skip=true
           if(!skip){
             const limit=(Math.max(0,distance)+radius)/zoom
             let right=flip(R),up=flip(U)
             if(Math.abs(dx*right[0]+dy*right[1]+dz*right[2])>limit*w/h+radius||Math.abs(dx*up[0]+dy*up[1]+dz*up[2])>limit+radius)skip=true
           }
        }
        gl.uniform2f(s.spin,xf[0],xf[1]);gl.uniform3f(s.shift,xf[2],xf[3],xf[4])
     }
     if(skip)continue
     if(outside&&forward[0]<-.83&&from[0]>2.6)continue
     if(k===3||k===4){
        if(!glass){gl.enable(gl.BLEND);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.frontFace(pass?gl.CW:gl.CCW);glass=true}
     }
     syncShape(source,q)
     gl.uniform1i(s.kind,k);gl.uniform1i(s.outside,outside?1:0);gl.uniform4fv(s.base,base)
     gl.uniform1i(s.textured,img?1:0)
     gl.bindTexture(gl.TEXTURE_2D,img||white)
     const hi=quality&&!pass&&!moving&&q&&Math.hypot(q.x-cam[0],q.y-cam[1])<5&&fullMesh.get(t.p)
     gl.bindVertexArray(hi?hi.vao:vao)
     if(indexed)gl.drawElements(gl.TRIANGLES,hi?hi.n:n,gl.UNSIGNED_INT,0)
     else gl.drawArrays(gl.TRIANGLES,0,n)
   }
   gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.depthMask(true)
   if(pass===1||pass===2){gl.bindFramebuffer(gl.FRAMEBUFFER,null);bind(0,t.img);gl.generateMipmap(gl.TEXTURE_2D)}
 }
 let state=emptyRoom?'empty':items.filter(Boolean).map(q=>[q.id,q.src,q.x,q.y,q.z,q.a,q.signature].join(',')).join('|')
 if(last!==state){paint(3,shadow);last=state}
 if(quality&&!moving)paint(1,mirror)
 if(showGlass)paint(2,partition)
 paint(0,main)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height)
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE)
 gl.useProgram(post.pr);gl.bindVertexArray(null)
 bind(0,main.img);bind(2,main.depth)
 gl.uniform1i(post.picture,0);gl.uniform1i(post.depth,2)
 gl.uniform2f(post.pixel,1/W,1/H);gl.uniform1f(post.aspect,H/W);gl.uniform1f(post.zoom,zoom)
 gl.drawArrays(gl.TRIANGLES,0,3)
 gl.useProgram(pg);gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
}
return render
})()


function cinema(active){
 document.body.classList.toggle('cinema',active);$('#immersive').textContent=active?'退出沉浸':'沉浸漫游'
}
on('immersive',()=>{cinema(!document.body.classList.contains('cinema'));$('#immersive').blur()})
on('roomToggle',()=>{emptyRoom=!emptyRoom;$('#roomToggle').classList.toggle('on',emptyRoom);$('#roomToggle').textContent=emptyRoom?'显示家具':'空房对照';draw()})
on('lightsButton',()=>{$('#lightPanel').hidden=!$('#lightPanel').hidden;$('#lightsButton').classList.toggle('on',!$('#lightPanel').hidden)})
on('quality',()=>{quality=!quality;$('#quality').classList.toggle('on',quality);$('#quality').textContent=quality?'高画质':'流畅模式';draw()})
function lightChange(){
   daylight=+$('#skyLevel').value/100;lamps=+$('#lampLevel').value/100
   $('#skyNumber').textContent=$('#skyLevel').value+'%';$('#lampNumber').textContent=$('#lampLevel').value+'%';draw()
}
$('#skyLevel').oninput=$('#lampLevel').oninput=lightChange
on('normalLight',()=>{$('#skyLevel').value=$('#lampLevel').value=100;lightChange()})
new ResizeObserver(()=>draw()).observe(canvas)
$('#scheme').onchange=persist
// 模板使用原始模型中的网格，实例只记录型号、位置、关联关系与尺寸。
const defaults={53:[74,75],54:[73],64:[65,66,67,68,69],51:[52]}
const ikea=[
 [76,'米特丛 MITTZON','书桌 · 橡木 / 白架',[1200,800,750],'095.260.98','09526098'],
 [76,'米特丛 MITTZON','书桌 · 橡木 / 白架',[1400,600,750],'195.280.54','mittzon-mi-te-cong-shu-zhuo-xiang-mu-tie-mian-bai-se-s19528054'],
 [77,'米特丛 MITTZON','书桌 · 橡木 / 黑架',[1400,800,750],'195.281.29','mittzon-mi-te-cong-shu-zhuo-xiang-mu-tie-mian-hei-se-s19528129'],
 [76,'米特丛 MITTZON','书桌 · 橡木 / 白架',[1600,800,750],'895.291.25','89529125'],
 [78,'拉格开普 / 阿迪斯','LAGKAPTEN / ADILS · 白',[1200,600,730],'094.167.59','lagkapten-la-ge-kai-pu-adils-a-di-si-shu-zhuo-bai-se-s09416759'],
 [79,'米特丛 MITTZON','会议桌 · 白色',[1200,1080,750],'895.321.04','mittzon-mi-te-cong-hui-yi-zhuo-bai-se-s89532104'],
 [79,'米特丛 MITTZON','会议桌 · 白色',[1400,1080,750],'995.333.82','mittzon-mi-te-cong-hui-yi-zhuo-bai-se-s99533382'],
 [80,'巴拉 BROR','搁架 · 黑色',[850,400,1900],'894.826.89','bror-ba-la-ge-jia-dan-yuan-hei-se-s89482689'],
 [80,'巴拉 BROR','搁架 · 黑色',[850,550,1900],'294.719.81','bror-ba-la-ge-jia-dan-yuan-hei-se-s29471981'],
 [81,'伊娃 IVAR','搁架 · 松木',[890,500,1790],'895.819.53','ivar-yi-wa-ge-jia-dan-yuan-song-mu-s89581953'],
 [21,'马库斯 MARKUS','办公椅 · 黑色 / 最低位',[620,600,1290],'501.372.08','markus-ma-ku-si-ban-gong-yi-hei-se-ge-luo-si-hei-se-50137208'],
 [36,'隆菲尔 LÅNGFJÄLL','会议椅 · 蓝色 / 最高位',[680,680,1040],'191.780.79','langfjaell-swivel-chair-gunnared-blue-black-s19178079']
].map(([src,name,note,size,key,url])=>({src,name,note,size,key,url:'https://www.ikea.cn/cn/zh/p/'+url+'/',cat:src<76?'座椅':src<80?'桌台':'收纳'}))
const catalog=[...ikea,...[
 ['桌台',83,'装配工作台','绿色台面'],['收纳',82,'工业货架','五层 · 空架'],
 ['桌台',20,'电脑工位桌','含显示器与键鼠'],['桌台',41,'会议桌单元','含笔记本电脑'],
 ['座椅',21,'高背办公椅'],['座椅',43,'会议椅'],['座椅',36,'访客椅'],['收纳',37],['收纳',64,'实验货架','工具箱与 5 台小车'],
 ['机器人',71,'宇树 Go2','机器狗 · 站立'],['机器人',73,'宇树 G1','29 自由度'],['机器人',74,'AUBO-i5 左臂','单臂'],['机器人',75,'AUBO-i5 右臂','单臂'],['机器人',65],['机器人',66,'RoboMaster EP'],
 ['实验设备',53,'双臂防震台','含两台 AUBO-i5'],['实验设备',54,'G1 停放架','含人形机器人'],['实验设备',51,'检修操作台','含洞洞板'],['实验设备',52],['实验设备',56,'NOKOV 动捕相机','含吊杆'],['实验设备',50],['实验设备',70],['实验设备',55],['实验设备',38,'书写白板'],['实验设备',49]
].map(([cat,src,name,note])=>({cat,src,name:name||objectNames[src-20],note:note||cat,key:String(src)}))]
const products=new Map(catalog.map(t=>[t.key,t]))
const bases=[],parts=[]
let initialPlan,category='全部'
const isCam=id=>id>=56&&id<=63
const desk=id=>id>=20&&id<=34&&id%2===0
function family(i){
 if(desk(i)||[41,42,76,77,78,79,83].includes(i))return '桌台'
 if(i>=21&&i<=36||i>=43&&i<=48)return '座椅'
 if([64,80,81,82].includes(i))return '收纳'
}
const resizable=i=>i>=20&&i<=48||[50,51,52,53,55,64].includes(i)||i>=76
const styleOf=q=>products.get(q.key)
const dims=q=>[mm(q.W),mm(q.D),q.height]
const standard=q=>styleOf(q)?.size||bases[q.src].size
function displayName(q){
 const t=styleOf(q)
 if(!t?.url||dims(q).every((v,i)=>v===t.size[i]))return q.name
 return q.name.replace(t.size.slice(0,2).join('×'),dims(q).slice(0,2).join('×'))+'（改）'
}
function setSize(q,size){
 let b=bases[q.src],d=size||b.size
 q.W=d[0]===b.size[0]?b.W:d[0]/1000;q.D=d[1]===b.size[1]?b.D:d[1]/1000
 q.height=d[2];q.H=b.H+(d[2]-b.size[2])/1000
 q.signature=d.every((n,i)=>n===b.size[i])?'':d.join('/')
}
function make(src,id,key='',name){
 const b=bases[src],t=products.get(key)
 let q={...b.initial,id,src,key,initial:b.initial,phi:b.phi,name:name||t?.name||b.name}
 setSize(q,t?.size)
 return q
}
function initLibrary(){
 for(let [id,b] of bases.entries()){
   if(!b)continue
   b.size=[mm(b.W),mm(b.D),desk(id)?745:({41:750,42:750,51:850,53:818})[id]||mm(b.H)]
   if(id<76)items[id]=make(id,id)
 }
 for(let [id,ids] of Object.entries(defaults))for(let i of ids)items[i].parent=+id
 initialPlan=snapshot()
 rebuild()
 try{
   saved={...JSON.parse(localStorage.getItem('sj202.saved.v1')||'{}'),...JSON.parse(localStorage.getItem('sj202.saved.v2')||'{}')}
   let str=localStorage.getItem('sj202.draft.v2')||localStorage.getItem('sj202.draft.v1')
   if(str){apply(JSON.parse(str));toast('已恢复上次草稿')}
 }catch{toast('无法恢复草稿，已打开初始方案')}
 refreshList()
}
function rebuild(){
 for(let k of Object.keys(linked))delete linked[k]
 items.forEach(q=>{if(q.parent!=null)(linked[q.parent]??=[]).push(q.id)})
 if(!items[sel])sel=items.find(Boolean)?.id??-1
 if(sel<0)isolate=false
 let groups={}
 items.forEach(q=>{
   let key=q.id>=100?'新添加':q.src>=71||q.src>=65&&q.src<=69?'机器人':q.src>=50?'实验设备':'办公与会议'
   let g=groups[key]??=Object.assign(document.createElement('optgroup'),{label:key})
   g.append(new Option(displayName(q),q.id))
 })
 $('#object').replaceChildren(...Object.values(groups).reverse())
 if(parts.length){
    scene=parts.slice(0,20).flat()
    items.forEach(q=>parts[q.src].forEach(t=>scene.push({...t,id:q.id,source:t})))
    scene.sort((a,b)=>b.base[3]-a.base[3])
 }
}
function snapshot(){
 return {format:'SJ202-v2',selected:sel,name:$('#scheme').value.trim().slice(0,50)||'实验室方案',objects:items.filter(Boolean).map(q=>{
   let {id,src,key,name,parent,start,x,y,z,a,lock}=q
   return {id,src,key,name,parent,start,x,y,z,a,lock,size:dims(q)}
 })}
}
function validPose(q){return q&&[q.x,q.y,q.z,q.a].every(Number.isFinite)&&Math.abs(q.x)<100&&Math.abs(q.y)<100&&q.z>=-.001&&q.z<20&&Math.abs(q.a)<=3600}
function validSize(size){return Array.isArray(size)&&size.length===3&&size.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=[18000,12000,8000][i])}
function apply(a){
 const check=ok=>{if(!ok)throw Error('方案格式不匹配，请选择本编辑器导出的 JSON')}
 check(typeof a?.name==='string'&&Array.isArray(a.objects))
 let legacy=a.format==='SJ202-v1',next=[]
 check(legacy?a.objects.length===56:a.format==='SJ202-v2')
 a.objects.forEach((o,i)=>{
   check(validPose(o)&&typeof o.lock==='boolean')
   let {id,x,y,z,a:angle,lock}=o
   check(Number.isInteger(id)&&id>=20&&id<65535&&!next[id]&&(!legacy||id===20+i))
   let {src,key,name,size,parent,start}=legacy?initialPlan.objects[i]:o
   check(Number.isInteger(src)&&!!bases[src]&&typeof key==='string'&&(!key||products.get(key)?.src===src)&&typeof name==='string'&&name.length<120&&validSize(size))
   check(parent==null||Number.isInteger(parent))
   check(!start||validPose(start))
   let q=make(src,id,key,name)
   if(resizable(src))setSize(q,size)
   next[id]=Object.assign(q,{x,y,z,a:angle,lock,parent,start})
 })
 next.forEach(q=>{if(q.parent!=null)check(defaults[next[q.parent]?.src]?.includes(q.src))})
 items=next;sel=Number.isInteger(a.selected)&&next[a.selected]?a.selected:71
 if(isCam(items[sel]?.src))cams=true
 $('#scheme').value=a.name.slice(0,50);rebuild()
}

// 同一模板的实例共享 VAO，尺寸不同才更新位置数据。导出时复用相同的顶点变换。
function positions(q,p){
 let a=model.accessors[p.attributes.POSITION],view=model.bufferViews[a.bufferView]
 let v=new Float32Array(binary.buffer,binary.byteOffset+8+(view.byteOffset||0)+(a.byteOffset||0),a.count*3)
 if(!q.signature)return v
 v=v.slice()
 let b=bases[q.src],{x,y,z}=b.initial,delta=q.H-b.H
 let top=desk(q.src)||[41,42,51,53].includes(q.src)?b.size[2]/1000:Infinity
 for(let i=0;i<v.length;i+=3){
   let accessory=desk(q.src)&&v[i+1]>.74501
   v[i]=x+(v[i]-x)*(accessory?Math.min(1,q.W/b.W):q.W/b.W)
   v[i+2]=-y+(v[i+2]+y)*(accessory?Math.min(1,q.D/b.D):q.D/b.D)
   let h=v[i+1]
   v[i+1]=h>=top-.00001?h+delta:h+(h-z)*delta/(Number.isFinite(top)?top-z:b.H)
 }
 return v
}
function syncShape(t,q){
 if(!t||(t.sig||'')===q.signature)return
 gl.bindBuffer(gl.ARRAY_BUFFER,t.vbo)
 gl.bufferSubData(gl.ARRAY_BUFFER,0,positions(q,t.p))
 t.sig=q.signature
}
async function exportModel(){
 if(!detailReady){
   toast('正在读取完整机器人模型…')
   try{await refine()}catch(e){toast('高精度模型未下载完成，请联网后再试');return}
 }

 const g=structuredClone(model),chunks=[binary.subarray(8)],variants=new Map()
 let length=chunks[0].byteLength
 g.nodes=g.nodes.slice(0,20)
 items.forEach(q=>{
   let [c,s,x,y,z]=transform(q),mesh=q.src
   if(q.signature){
     const key=q.src+'/'+q.signature
     if(!variants.has(key)){
       const m=structuredClone(model.meshes[q.src])
       for(let p of m.primitives){
         const v=positions(q,p),min=[Infinity,Infinity,Infinity],max=min.map(n=>-n)
         v.forEach((n,i)=>{let j=i%3;min[j]=Math.min(min[j],n);max[j]=Math.max(max[j],n)})
         const bufferView=g.bufferViews.push({buffer:0,byteOffset:length,byteLength:v.byteLength,target:34962})-1
         p.attributes.POSITION=g.accessors.push({bufferView,componentType:5126,count:v.length/3,min,max,type:'VEC3'})-1
         chunks.push(v);length+=v.byteLength
       }
       variants.set(key,g.meshes.push(m)-1)
     }
     mesh=variants.get(key)
   }
   g.nodes.push({mesh,name:displayName(q),matrix:[c,0,-s,0,0,1,0,0,s,0,c,0,x,z,-y,1],extras:{sizeMM:dims(q),template:q.key}})
 })
 g.meshes[7].primitives=g.meshes[7].primitives.filter(p=>!p.extras?.outdoor);const used=new Map()
 for(let node of g.nodes){
   if(!used.has(node.mesh))used.set(node.mesh,used.size)
   node.mesh=used.get(node.mesh)
 }
 g.meshes=Array.from(used.keys(),i=>g.meshes[i])
 g.scenes[0].nodes=g.nodes.map((n,i)=>i);g.buffers[0].byteLength=length
 const raw=new TextEncoder().encode(JSON.stringify(g)),n=Math.ceil(raw.length/4)*4
 const head=new Uint32Array([0x46546c67,2,28+n+length,n,0x4e4f534a])
 download('.glb',new Blob([head,raw,new Uint8Array(n-raw.length).fill(32),new Uint32Array([length,0x004e4942]),...chunks],{type:'model/gltf-binary'}))
}
function nextId(){let id=100;while(items[id])id++;if(id>=65535)throw Error('物件数过多');return id}
function label(q){
 let t=styleOf(q)
 let name=t?.url?t.name+' '+t.size.slice(0,2).join('×'):t?.name||bases[q.src].name
 for(let i=1;;i++){
   let v=name+' · '+String(i).padStart(2,'0')
   if(!items.some(o=>o!==q&&o.name===v))return v
 }
}
function place(q,base){
 let [x,y]=base?[base.x,base.y]:[clamp(focus[0],.6,17),clamp(focus[1],.6,8)]
 let candidates=[],fallback
 const mats=items.filter(o=>o.src===55).map(bounds)
 const furniture=!isCam(q.src)&&![55,65,66,67,68,69,71,72,73].includes(q.src)
 for(let i=-36;i<=36;i++)for(let j=-32;j<=32;j++)candidates.push([i*.25,j*.25])
 candidates.sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d)
 for(let [u,v] of candidates){
   if(base&&Math.hypot(u,v)<.25)continue
   q.x=x+u;q.y=y+v
   if(warning(q))continue
   if(furniture&&mats.some(p=>overlaps(p,bounds(q)))){fallback??=[q.x,q.y];continue}
   return
 }
 q.x=fallback?.[0]??x+.3;q.y=fallback?.[1]??y+.3
}
function insert(t,base){
 if(!loaded||gesture)return
 let before=snapshot()
 if(mode===2||isolate)setView(0)
 const id=nextId(),q=base?{...base,id,parent:undefined}:make(t.src,id,t.key)
 if(!base&&!isCam(q.src)&&![38,49,52,55].includes(q.src))q.z=0
 q.name=label(q);q.lock=false
 place(q,base)
 const anchor=base||bases[t.src].initial
 const attach=base?($('#linked').checked?linked[base.id]:[]):defaults[t.src]
 const add=o=>{
   o.start={x:o.x,y:o.y,z:o.z,a:o.a}
   items[o.id]=o
 }
 add(q)
 for(let k of attach||[]){
   const b=base?{...items[k],id:nextId()}:make(k,nextId())
   b.parent=id;b.name=label(b);b.lock=false;b.x+=q.x-anchor.x;b.y+=q.y-anchor.y;b.z=Math.max(0,b.z+q.z-anchor.z)
   add(b)
 }
 sel=id;rebuild()
 if(isCam(q.src))cams=true
 let [u,v]=project([q.x,q.y,q.z+q.H/2])
 if(u<80||u>w-80||v<100||v>h-80)focus=[q.x,q.y,q.z+q.H/2]
 setTool('edit');commit(before);$('aside').scrollTop=0
 toast((base?'已复制 ':'已添加 ')+displayName(q)+'，可直接拖动')
}
function removeSelected(){
 let q=items[sel]
 if(!q||gesture)return
 if(q.lock)return toast('请先解除锁定')
 let before=snapshot()
 let children=linked[sel]||[]
 children.forEach(id=>delete items[id].parent)
 delete items[sel];sel=q.parent??children[0]??items.filter(Boolean).at(-1)?.id??-1
 rebuild();commit(before)
 if(isolate||sel<0)setView(0)
 toast('已删除 '+displayName(q)+(children.length?'，附件保留在原位':'')+' · 可撤销')
}
function resizeTo(size){
 let q=items[sel];if(!q||q.lock)return
 if(!validSize(size)||size.some((n,i)=>n<Math.min([100,50,50][i],standard(q)[i])))return toast('请输入有效的正整数毫米数，请检查尺寸范围')
 let old=snapshot(),prev={...q}
 setSize(q,size)
 $('#object').querySelector('option[value="'+q.id+'"]').textContent=displayName(q)
 if($('#linked').checked)for(let id of linked[sel]||[]){
   let b=items[id];if(b.lock)continue
   if(q.src===64){
     let t=q.a*rad,c=cos(t),s=sin(t),x=b.x-q.x,y=b.y-q.y
     let u=(x*c+y*s)*q.W/prev.W,v=(y*c-x*s)*q.D/prev.D
     b.x=q.x+c*u-s*v;b.y=q.y+s*u+c*v;b.z=Math.max(0,q.z+(b.z-q.z)*q.H/prev.H)
   }else b.z=Math.max(0,b.z+q.H-prev.H)
 }
 commit(old);if(isolate)focusItem(true);else info()
}
function switchStyle(t){
 let old=snapshot(),prev=items[sel]
 if(!prev||prev.lock||!t||t.cat!==family(prev.src))return
 let q=make(t.src,sel,t.key)
 Object.assign(q,{x:prev.x,y:prev.y,z:prev.z,a:prev.a,start:prev.start||{x:prev.x,y:prev.y,z:prev.z,a:prev.a}})
 q.name=label(q)
 for(let k of linked[sel]||[])delete items[k].parent
 items[sel]=q;rebuild();commit(old)
 if(isolate)focusItem(true)
 toast(prev.src===64?'已换架，原有小车保留在原位，请重新摆放':'已换款，保留中心位置与旋转角')
}
function specPanel(q){
 $('#panel').hidden=$('#actions').hidden=$('#object').hidden=!q
 $('#center').disabled=!q
 if(!q)return
 let t=styleOf(q),type=family(q.src),size=dims(q),custom=size.some((v,i)=>v!==standard(q)[i])
 let key=type+'/'+q.key+'/'+q.src
 let picker=$('#style')
 $('#swap').hidden=!type
 if(type&&picker.dataset.key!==key){
   picker.dataset.key=key
   picker.replaceChildren(new Option('原位换成宜家'+type+'…',''))
   for(let p of ikea.filter(p=>p.cat===type))picker.add(new Option(p.name+' · '+p.size.slice(0,2).join('×'),p.key))
 }
 picker.value='';picker.disabled=q.lock
 $('#sku').hidden=!t?.url
 if(t?.url){
   $('#sku').href=t.url;$('#sku').textContent=(custom?'原款 ':'宜家 ')+t.key+' ↗'
 }
 $('#badge').textContent=custom?'自定义尺寸':t?.url?'宜家规格':''
 $('#badge').classList.toggle('custom',custom)
 $('#sizing').hidden=!resizable(q.src)
 $('#hlabel').textContent=desk(q.src)||[41,42,51,53].includes(q.src)?'台面高':'高'
 ;['widthMM','depthMM','heightMM'].forEach((id,i)=>{
    let input=elId(id);input.value=size[i];input.disabled=q.lock;input.min=Math.min([100,50,50][i],standard(q)[i])
 })
 $('#deleteItem').disabled=$('#resize').disabled=q.lock;$('#normal').disabled=q.lock||!custom
 $('#duplicate').title='Ctrl + D'+(linked[q.id]?' · 勾选联动时一起复制附件':'')
}
on('duplicate',()=>insert(null,items[sel]))
on('deleteItem',removeSelected)
on('resize',()=>resizeTo(['widthMM','depthMM','heightMM'].map(id=>elId(id).valueAsNumber)))
on('normal',()=>resizeTo(standard(items[sel])))
$('#sizing').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input'))$('#resize').click()}
$('#style').onchange=e=>switchStyle(products.get(e.target.value))

const thumbs={"20":"assets/item-20.webp","21":"assets/item-21.webp","36":"assets/item-36.webp","37":"assets/item-37.webp","38":"assets/item-38.webp","41":"assets/item-41.webp","43":"assets/item-43.webp","49":"assets/item-49.webp","50":"assets/item-50.webp","51":"assets/item-51.webp","52":"assets/item-52.webp","53":"assets/item-53.webp","54":"assets/item-54.webp","55":"assets/item-55.webp","56":"assets/item-56.webp","64":"assets/item-64.webp","65":"assets/item-65.webp","66":"assets/item-66.webp","70":"assets/item-70.webp","71":"assets/item-71.webp","73":"assets/item-73.webp","74":"assets/item-74.webp","75":"assets/item-75.webp","82":"assets/item-82.webp","83":"assets/item-83.webp","095.260.98":"assets/item-095.260.98.webp","195.280.54":"assets/item-195.280.54.webp","195.281.29":"assets/item-195.281.29.webp","895.291.25":"assets/item-895.291.25.webp","094.167.59":"assets/item-094.167.59.webp","895.321.04":"assets/item-895.321.04.webp","995.333.82":"assets/item-995.333.82.webp","894.826.89":"assets/item-894.826.89.webp","294.719.81":"assets/item-294.719.81.webp","895.819.53":"assets/item-895.819.53.webp","501.372.08":"assets/item-501.372.08.webp","191.780.79":"assets/item-191.780.79.webp"}
function showCatalog(){
 let term=$('#query').value.trim().toLowerCase().replace(/[.\s]/g,'')
 let results=catalog.filter(t=>{
   if(category==='宜家'?!t.url:category!=='全部'&&category!==t.cat)return false
   return [t.name,t.note,t.cat,t.url?'宜家 IKEA':'',t.key,(t.size||bases[t.src].size).join('×')].join(' ').toLowerCase().replace(/[.\s]/g,'').includes(term)
 })
 $('#cards').replaceChildren()
 $('#empty').hidden=!!results.length
 $('#total').textContent=results.length+' 款'
 for(let t of results){
   let card=document.createElement('article')
   let s=t.size||bases[t.src].size
   card.innerHTML='<button class="thumb" title="添加到布局"><img alt="" src="'+(thumbs[t.key]||'')+'"></button><strong>'+t.name+'</strong><span>'+t.note+'</span><div class="metric">'+s.join(' × ')+' mm</div><div class="row">'+(t.url?'<a href="'+t.url+'" target="_blank" rel="noreferrer" title="查看宜家中国商品页">'+t.key+' ↗</a>':'<span>'+t.cat+'</span>')+'<button class="add">＋ 添加</button></div>'
   card.querySelectorAll('button').forEach(b=>{b.dataset.key=t.key;b.onclick=()=>{$('#library').close();insert(t)}})
   $('#cards').append(card)
 }
 $('#listing').scrollTop=0
}
for(let tab of ['全部','宜家','桌台','座椅','收纳','机器人','实验设备']){
 const b=document.createElement('button');b.textContent=tab
 b.classList.toggle('on',category===tab)
 b.onclick=()=>{category=tab;for(let v of $('#filters').children)v.classList.toggle('on',v===b);showCatalog()}
 $('#filters').append(b)
}
on('browse',()=>{if(!loaded)return;showCatalog();$('#library').showModal();$('#query').focus();$('#listing').scrollTop=0})
$('#query').oninput=showCatalog


load().then(()=>{if(location.hash==='#walk')setView(2,12);$('#browse').disabled=false;$('#status').textContent=items.filter(Boolean).length+' 个物件 · 就绪'}).catch(reportLoad)



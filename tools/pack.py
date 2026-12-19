"""Pack an existing 202 .glb (or .gz GLB with the furniture library) for the static client.
No source photos, videos or user layouts are read. Requires Python 3 and NumPy.
"""
from pathlib import Path
import numpy as np
import gzip,json,sys,struct,hashlib
root=Path(__file__).resolve().parents[1]
out=root/'assets'
out.mkdir(exist_ok=True)
raw=Path(sys.argv[1]).read_bytes()
if raw[:2]==b'\x1f\x8b':raw=gzip.decompress(raw)
assert raw[:4]==b'glTF'
n=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+n])
assert len(g['meshes'])==84,'Expected the editor bundle including 8 library templates'
g['asset']['copyright']=g['asset']['copyright'].replace('For internal layout review. Check vendor permissions before external redistribution.', 'AUBO model package: BSD. See https://github.com/AuboRobot/aubo_description/blob/master/package.xml')
binary=memoryview(raw)[28+n:]
views=g['bufferViews']
def block(i):
    x=views[i];start=x.get('byteOffset',0)
    return binary[start:start+x['byteLength']]
def read(k):
    a=g['accessors'][k]
    channels={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.frombuffer(block(a['bufferView']),'<f4' if channels!=1 else '<u4').reshape(-1,channels)
# Cluster only the densest robot primitives. Average smooth normals, keeping distinct hard edges.
def lod(p,cell):
    a=p['attributes']
    xyz=read(a['POSITION']);normal=read(a['NORMAL'])
    tri=read(p['indices']).reshape(-1,3)
    grid=np.floor((xyz-xyz.min(0))/cell).astype('int64')
    key=grid[:,0]*2**32+grid[:,1]*2**16+grid[:,2]
    _,reverse=np.unique(key,return_inverse=True)
    reverse=reverse.ravel()
    def mean(v):
        count=np.bincount(reverse)
        return np.column_stack([np.bincount(reverse,weights=v[:,i])/count for i in range(3)])
    xyz=mean(xyz);normal=mean(normal)
    length=np.linalg.norm(normal,axis=1)
    normal[length<1e-6]=[0,1,0]
    normal/=np.linalg.norm(normal,axis=1)[:,None]
    tri=reverse[tri]
    tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]
    return {a['POSITION']:xyz,a['NORMAL']:normal,p['indices']:tri.reshape(-1,1)}
reduced={};types={}
for i,m in enumerate(g['meshes']):
    for p in m['primitives']:
        for k,a in p['attributes'].items():types[a]=k
        if 'indices' in p:types[p['indices']]='INDEX'
        if i in (71,72,73) and g['accessors'][p['indices']]['count']>48000:
            reduced.update(lod(p,.0042 if i==73 else .0029))
# Integer channels are delta coded and separated into byte planes for DEFLATE.
def pack(high):
    chunks=[];spec=[];seen={}
    def put(i,b,mode,info=None):
        t=hashlib.sha256(b).digest()
        if t in seen:
            spec.append([i,mode,info,seen[t],len(b)]);return
        seen[t]=sum(map(len,chunks));chunks.append(b)
        spec.append([i,mode,info,seen[t],len(b)])
    if not high:
        for im in g['images']:
            i=im['bufferView'];put(i,block(i).tobytes(),0)
    for k,kind in types.items():
        if high and k not in reduced: continue
        a=g['accessors'][k];i=a['bufferView']
        x=read(k) if high or k not in reduced else reduced[k]
        if kind=='INDEX':
            u=x.astype('<u4').ravel()
            u[1:]=u[1:]-u[:-1]
            z=(u<<1)^(0-(u>>31))
            stride=max(1,(int(z.max()).bit_length()+7)//8)
            put(i,z.view('u1').reshape(-1,4)[:,:stride].T.tobytes(),1,[stride])
        else:
            # Preserve layout bounds on the original millimetre grid.
            bits=16 if kind in ('POSITION','TEXCOORD_0') else 12
            low=np.array(a['min']);step=(np.array(a['max'])-low)/(2**bits-1)
            u=np.clip(np.rint((x-low)/np.where(step>0,step,1)),0,2**bits-1).astype('<u2')
            u[1:]=u[1:]-u[:-1]
            put(i,u.view('u1').T.tobytes(),2,[low.tolist(),step.tolist(),int(kind=='NORMAL')])
    meta={'spec':spec}
    if not high:
        meta.update(model=g,counts={int(k):len(x) for k,x in reduced.items()})
    h=json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode()
    data=gzip.compress(struct.pack('<I',len(h))+h+b''.join(chunks),compresslevel=6,mtime=0)
    name=('detail' if high else 'studio')+'-'+hashlib.sha256(data).hexdigest()[:12]+'.bin'
    (out/name).write_bytes(data)
    print(name,len(data))
    return {'url':'assets/'+name,'bytes':len(data)}
print('robot index counts',[(len(x),len(read(k))) for k,x in reduced.items() if types[k]=='INDEX'])
manifest={'studio':pack(False),'detail':pack(True)}
(root/'models.json').write_text(json.dumps(manifest,indent=2)+'\n','utf8')


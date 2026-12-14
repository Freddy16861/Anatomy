"""Build the local atlas from TemplateFlow MNI152NLin2009cAsym 1 mm volumes."""
import gzip, struct
from pathlib import Path
import numpy as np
from scipy import sparse,ndimage
root=Path(__file__).resolve().parents[1]/'assets'
def load(name):
    raw=gzip.open(root/(name+'.nii.gz')).read()
    assert struct.unpack_from('<3h',raw,42)==(193,229,193)
    assert struct.unpack_from('<h',raw,70)==(4,)
    assert struct.unpack_from('<12f',raw,280)==(1,0,0,-96,0,1,0,-132,0,0,1,-78)
    return np.frombuffer(raw,'<i2',offset=352).reshape((193,229,193),order='F')
t1=load('desc-brain_T1w')
seg=load('seg-aparcaseg_dseg')
groups=[[7,8,46,47],[16],[10,49],[17,53],[18,54],[251,252,253,254,255],[4,5,43,44,14,15],[11,50],[12,13,51,52],[2,41,77]]
atlas=np.zeros(seg.shape,'u1')
for i,labels in enumerate(groups):atlas[np.isin(seg,labels)]=i+1
atlas[seg>=1000]=11
# Build one vertex per surface cube. Each sign change owns a quad of incident cubes.
def surface(mask,step):
    m=mask[::step,::step,::step].astype('i1')
    quads=[]
    for i in range(3):
        delta=np.diff(m,axis=i)
        coords=np.argwhere(delta!=0).astype('i4')
        a,b=np.eye(3,dtype='i4')[[(i+1)%3,(i+2)%3]]
        q=np.stack([coords,coords-a,coords-a-b,coords-b],axis=1)
        rev=delta[tuple(coords.T)]>0
        q[rev]=q[rev,::-1]
        quads.append(q)
    q=np.concatenate(quads)
    v,indices=np.unique(q.reshape(-1,3),axis=0,return_inverse=True)
    p=(v+.5)*step-[96,132,78]
    quads=indices.reshape(-1,4)
    faces=quads[:,[0,1,2,0,2,3]].reshape(-1,3)
    a=quads.ravel()
    b=np.roll(quads,1,axis=1).ravel()
    A=sparse.coo_matrix((np.ones(len(a)),(a,b)),shape=(len(v),len(v))).tocsr()
    A=sparse.diags(1/np.asarray(A.sum(axis=1)).ravel())@A
    for k in range(7):p+=.58*(A@p-p)
    # Estimate ambient occlusion from surrounding tissue.
    density=ndimage.gaussian_filter(m.astype('f4'),4/step)
    shade=ndimage.map_coordinates(density,((p+[96,132,78])/step).T,order=1)
    # Position in the scene, RAS -> right, superior, posterior
    xyz=np.column_stack([p[:,0],p[:,2]-4,-p[:,1]-18,shade*100])
    result=struct.pack('<II',len(v),faces.size)+np.rint(xyz*100).astype('<i2').tobytes()+faces.astype('<u4').tobytes()
    print(len(v),len(faces))
    return result
raw=bytearray(np.clip(t1/38,0,255).astype('u1').tobytes(order='F')+atlas.tobytes(order='F'))
for i in range(1,12):
    mask=atlas==i
    if i==11:mask|=atlas==10
    raw+=surface(mask,2 if i>=10 else 1)
(root/'atlas.gz').write_bytes(gzip.compress(raw,compresslevel=5,mtime=0))

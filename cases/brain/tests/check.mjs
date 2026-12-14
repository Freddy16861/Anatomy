import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {hh,graph,burst,plasticity} from '../src/physiology.js';
import {readFileSync} from 'node:fs';
import {count,decode,region,simulate,threshold,duration,edges,delay} from '../src/data.js';
const data=readFileSync(new URL('../assets/surface.bin',import.meta.url));
assert.equal(data.length,532536);
for(const {p,infl,faces,sulc,side} of decode(data)){
  assert.equal(faces.length,20480*3);
  assert.equal(sulc.length,count);
  const regions=new Set();
  let mean=0;
  for(let i=0;i<count;i++){
    const j=3*i;
    mean+=p[j]*side/count;
    regions.add(region(p[j+1]/100,p[j+2]/100));
  }
  assert.ok(mean>2500);assert.equal(regions.size,4);
  for(const coords of [p,infl]){
    for(let i=0;i<faces.length;i+=3){
      const v=faces.slice(i,i+3);
      assert.ok(v.every(x=>x<count));assert.equal(new Set(v).size,3);
      for(let j=0;j<3;j++){
        const a=v[j]*3,b=v[(j+1)%3]*3;
        const length=Math.hypot(...[0,1,2].map(k=>(coords[a+k]-coords[b+k])/100));
        assert.ok(length>0&&length<25);
      }
    }
  }
}
let total=0;
for(let period=8;period<=48;period++)for(let step=0;step<=20;step++){
 const {trace,spikes}=simulate(period,step/10);
 for(let i=0;i<8;i++){
   assert.equal(trace[i].length,duration+1);
   assert.ok(trace[i].every(v=>Number.isFinite(v)&&v>=-90&&v<=threshold));
   for(const [j,t] of spikes[i].entries()){
     assert.equal(trace[i][t],threshold);
     if(j)assert.ok(t-spikes[i][j-1]>=3);
     if(i>=3)assert.ok(edges.some(([a,b,w])=>b===i&&w>0&&spikes[a].includes(t-delay)));
   }
 }
 total++;
}
for(const [gain,expected] of [[0,[5,5]],[1,[2,1]],[2,[0,0]]]){
  assert.deepEqual(simulate(16,gain).spikes.slice(6).map(a=>a.length),expected);
}
console.log('PASS: two cortical meshes and morph targets, 40960 faces, '+total+' parameter pairs, causal spikes and output counts');
const atlas=gunzipSync(readFileSync(new URL('../assets/atlas.gz',import.meta.url)));
const voxels=193*229*193;
let offset=2*voxels,triangles=0;
const positions=[[73,70,42],[96,101,45],[84,113,85],[71,109,64],[73,126,59],[96,127,94],[89,111,96],[83,141,88],[72,131,78],[68,111,98],[62,117,94]];
for(const [i,[x,y,z]] of positions.entries()){
 const id=x+193*(y+229*z);
 assert.equal(atlas[voxels+id],i+1);
 assert.ok(atlas[id]>0);
 const n=atlas.readUInt32LE(offset),m=atlas.readUInt32LE(offset+4);
 assert.ok(n>2000&&m%3===0);
 offset+=8+n*8;
 for(let j=0;j<m;j++,offset+=4)assert.ok(atlas.readUInt32LE(offset)<n);
 triangles+=m/3;
}
assert.equal(offset,atlas.length);
assert.equal(hh(0).spikes.length,0);
assert.equal(hh(12,.2).spikes.length,0);
assert.equal(hh().spikes.length,3);
for(let amp=0;amp<=30;amp+=2)for(let na=0;na<=100;na+=5){
 const {samples}=hh(amp,na/100);
 assert.equal(samples.length,801);
 for(const {v,kGate,naGate,k,na} of samples){
   assert.ok(v>=-78&&v<=55&&kGate>=0&&kGate<=1&&naGate>=0&&naGate<=1&&Number.isFinite(k+na));
 }
}
assert.equal(graph.cells.length,256);
assert.equal(new Set(graph.edges.map(e=>e.a+':'+e.b)).size,2408);
assert.ok(graph.edges.every(e=>e.a!==e.b&&e.delay>=3&&e.delay<=8));
for(const [dt,count] of [[-10,0],[0,337],[10,894]]){
 const out=burst(32,1,plasticity(dt,12)/.45);
 assert.equal(out.totals[3],count);
}
for(let interval=16;interval<=64;interval+=2)for(const k of [0,1,2]){
 const {history,totals}=burst(interval,k);
 assert.equal(history.flat().length,totals.reduce((a,b)=>a+b));
 for(const s of history)assert.ok(s.every((v,i)=>v>=0&&v<=240&&(!i||v-s[i-1]>=4)));
}
console.log('PASS: 11 registered atlas targets, '+triangles+' faces, 336 HH settings, 75 population settings and pairing benchmarks');

import { tr } from './i18n.js';
// Pure model of the Waymo Ojai (6th-generation Waymo Driver) and of the "see → fuse → predict → simulate" chain.
// No Three.js and no DOM: the 3D page, the readouts and tests/check.mjs all call these functions.
// Units: metres and seconds. World: y up, the intersection centre at the origin. Car local frame: +x forward, +z to the right.
export const TAU=Math.PI*2,DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export function rng(seed=1){let s=seed>>>0||1;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
export const gauss=r=>{const u=Math.max(1e-12,r()),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*v);};
const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};

// ---------------- published numbers (see REFERENCES.md) ----------------
export const PUBLIC=Object.freeze({
  cameras:13,lidars:4,radars:6,camMP:17,rangeM:500,gen5:{cameras:29,lidars:5,radars:6},sensorCut:.42,wipers:10,wiperMaxMM:76,
  lengthMM:4640,wheelbaseMM:3000,tyre:'235/65 R18',motorKW:200,torqueNm:342,batteryKWh:93,volts:800,seats:4,
  milesFeb2026:200e6,injuryFactor:10,
  womd:{segments:103354,segSec:20,hz:10,histSec:1,futSec:8,split:[70,15,15]},
  wm:{date:'2026-02-06',base:'Genie 3',times:6,weathers:5}
});
// Geometry of the Ojai: length and wheelbase published; width from the SEA-M sibling, height and the rest measured on photos (estimates).
export const CAR=Object.freeze({L:4.64,W:1.99,H:1.89,wb:3.0,track:1.72,tyreD:.763,tyreW:.235,
  front:2.32,rear:-2.32,belt:1.13,roof:1.89,mask:{x0:1.35,y0:.82,y1:1.16},
  roofMod:{x0:-.55,x1:1.12,w:1.62,y0:1.89,y1:2.03},puck:{x:-.12,r:.2,y0:2.03,y1:2.36,band:.05}});
const wheelX=CAR.wb/2;export const WHEELS=[[wheelX,-1],[wheelX,1],[-wheelX,-1],[-wheelX,1]].map(([x,s])=>({x,z:s*CAR.track/2,y:CAR.tyreD/2}));

// ---------------- the sensor suite (counts official; which pod holds what is inferred from photos) ----------------
// yaw: 0 = straight ahead, +90 = to the right. fov in degrees. range in metres (real); the scene draws a scaled version.
const S=(id,pod,type,x,y,z,yaw,fov,range,extra={})=>({id,pod,type,pos:[x,y,z],yaw,fov,range,...extra});
const RM=CAR.roofMod,camY=RM.y0+.07;
export const SENSORS=Object.freeze([
  S('lidar-roof','roof','lidar',CAR.puck.x,2.2,0,0,360,300,{vfov:[-17,4],main:true}),
  ...[[-30,-.62],[-9,-.22],[9,.22],[30,.62]].map(([yaw,z],i)=>S(`cam-roof-f${i}`,'roof','camera',RM.x1,camY,z,yaw,i===1||i===2?45:70,500)),
  S('cam-roof-l','roof','camera',.3,camY,-RM.w/2,-90,100,180),S('cam-roof-r','roof','camera',.3,camY,RM.w/2,90,100,180),
  S('cam-roof-bl','roof','camera',RM.x0,camY,-.55,-155,80,180),S('cam-roof-br','roof','camera',RM.x0,camY,.55,155,80,180),
  S('cam-fender-l','fender-l','camera',1.42,1.02,-1.0,-65,110,80),S('cam-fender-r','fender-r','camera',1.42,1.02,1.0,65,110,80),
  S('radar-fender-l','fender-l','radar',1.42,.96,-1.0,-40,120,250),S('radar-fender-r','fender-r','radar',1.42,.96,1.0,40,120,250),
  S('radar-mirror-l','mirror-l','radar',1.2,1.3,-1.16,-105,120,250),S('radar-mirror-r','mirror-r','radar',1.2,1.3,1.16,105,120,250),
  S('lidar-bumper','bumper','lidar',2.36,.62,-.26,0,180,30,{vfov:[-35,15]}),S('cam-bumper','bumper','camera',2.36,.7,-.26,0,120,40),
  S('lidar-rear-l','rear-l','lidar',-2.22,1.62,-1.04,-140,180,30,{vfov:[-35,15]}),S('lidar-rear-r','rear-r','lidar',-2.22,1.62,1.04,140,180,30,{vfov:[-35,15]}),
  S('radar-rear-l','rear-l','radar',-2.22,1.5,-1.04,-160,120,250),S('radar-rear-r','rear-r','radar',-2.22,1.5,1.04,160,120,250),
  S('cam-rear-l','rear-l','camera',-2.22,1.72,-1.04,-120,100,80),S('cam-rear-r','rear-r','camera',-2.22,1.72,1.04,120,100,80)
]);
export const EARS=Object.freeze([[1.05,-.6],[1.05,.6],[-.5,-.6],[-.5,.6]].map(([x,z])=>[x,RM.y1-.03,z]));
export const PODS=Object.freeze({
  roof:{title:tr('车顶模组 + 主激光雷达'),pos:[.28,1.96,0]},'fender-l':{title:tr('左翼子板舱'),pos:[1.42,1.0,-1.0]},'fender-r':{title:tr('右翼子板舱'),pos:[1.42,1.0,1.0]},
  'mirror-l':{title:tr('左后视镜舱'),pos:[1.2,1.3,-1.16]},'mirror-r':{title:tr('右后视镜舱'),pos:[1.2,1.3,1.16]},bumper:{title:tr('前保险杠激光雷达'),pos:[2.36,.66,-.26]},
  'rear-l':{title:tr('左后角舱'),pos:[-2.22,1.62,-1.04]},'rear-r':{title:tr('右后角舱'),pos:[-2.22,1.62,1.04]}});
// When the suite is exploded, each pod moves away from the body along its own outward direction.
export const EXPLODE=Object.freeze({roof:[0,.9,0],'fender-l':[.35,.1,-.85],'fender-r':[.35,.1,.85],'mirror-l':[.05,.35,-.9],'mirror-r':[.05,.35,.9],bumper:[.9,0,0],'rear-l':[-.75,.2,-.8],'rear-r':[-.75,.2,.8]});
export const counts=()=>SENSORS.reduce((c,s)=>(c[s.type]=(c[s.type]||0)+1,c),{});

// ---------------- the intersection (illustrative scene) ----------------
// Two travel lanes and a parking lane each way of the main road (x); two travel lanes on the cross street (z).
export const ROAD=Object.freeze({lane:3.5,half:5.5,crossHalf:3.5,walk:3.4,size:50,stopLine:-8.2,cross:6.2});
// Static boxes [x, z, w (along x), d (along z), h, kind]. Buildings sit back from the kerbs; a box truck is parked
// at the right kerb just before the near crosswalk, where it hides the pedestrian from the cameras.
export const STATIC=Object.freeze([
  [-25,-21,24,22,13,'bldg'],[-24,21,22,20,9,'bldg'],[23,-22,20,22,17,'bldg'],[24,22,22,22,7,'bldg'],
  [-12.6,4.6,7.4,2.4,3.3,'truck'],
  ...[[-19,10.3],[-30,10.3],[14,-10.3],[22,-10.3],[-10.3,-15],[10.3,16]].map(([x,z])=>[x,z,.8,.8,6.2,'tree']),
  [-8.6,-6.4,.3,.3,5.2,'signal'],[8.6,6.4,.3,.3,5.2,'signal']
]);
// Road users. 1 s of history (t = 0–1) and 8 s of future (t = 1–9), as in the Waymo Open Motion Dataset windows.
// Each has a few intents; `truth` is what actually happens in this replay. Paths are piecewise: straight, then an arc.
export const T_HIST=1,T_FUT=8,T_END=9,HZ=10;
export const AGENTS=Object.freeze([
  {id:'car-b',kind:'car',title:tr('对向车'),size:[4.7,1.9,1.5],start:[34,-1.75],heading:180,speed:9,color:0x3d4a5c,
    intents:[{k:'straight',title:tr('直行'),p0:.5},{k:'left',title:tr('左转'),p0:.38,turn:-1,at:3.1,r:7.85},{k:'stop',title:tr('停下让行'),p0:.12,stopAt:26.5,brakeAt:1.2}],truth:'left'},
  {id:'car-c',kind:'car',title:tr('横向来车'),size:[4.5,1.85,1.45],start:[1.75,36],heading:-90,speed:8.5,color:0x8a2f2f,
    intents:[{k:'stop',title:tr('红灯停车'),p0:.82,stopAt:26.2,brakeAt:1.4},{k:'straight',title:tr('闯过路口'),p0:.18}],truth:'stop'},
  {id:'ped',kind:'ped',title:tr('行人'),size:[.5,.5,1.72],start:[-6.2,8.6],heading:-90,speed:1.55,color:0x2f6f8f,
    intents:[{k:'cross',title:tr('过马路'),p0:.62},{k:'wait',title:tr('路边等'),p0:.38,stopAt:4.3,brakeAt:2}],truth:'cross',hiddenBy:'truck'},
  {id:'bike',kind:'bike',title:tr('骑车人'),size:[1.8,.6,1.7],start:[22,-3.4],heading:180,speed:4.6,color:0xc7802f,
    intents:[{k:'straight',title:tr('直行'),p0:.8},{k:'right',title:tr('右转'),p0:.2,turn:1,at:3,r:4.5}],truth:'straight'}
]);
export const EGO=Object.freeze({lane:1.75,x0:-40,v0:10.5,vmax:11.2,amax:2.5,bmax:-4.5,len:CAR.L,wid:CAR.W});

// Position of an agent following one intent at time t (s). Straight at constant speed; turns follow a quarter arc;
// "stop" decelerates to rest at the given along-path distance.
// Distance travelled along the path by time t. "stop" brakes evenly from `brakeAt` seconds to rest at `stopAt` metres.
export function pathS(a,I,t){
  if(I.stopAt==null)return a.speed*t;
  const tb=I.brakeAt??Math.max(0,(I.stopAt-a.speed*1.6)/a.speed),sb=a.speed*tb,dec=a.speed*a.speed/(2*Math.max(.2,I.stopAt-sb));
  if(t<=tb)return a.speed*t;const tt=Math.min(t-tb,a.speed/dec);return sb+a.speed*tt-dec*tt*tt/2;
}
export function agentPose(a,intentKey,t){
  const I=a.intents.find(i=>i.k===intentKey)||a.intents[0],h=a.heading*DEG,d=[Math.cos(h),Math.sin(h)],s=pathS(a,I,t);
  if(!I.turn||s<=a.speed*I.at)return {x:a.start[0]+d[0]*s,z:a.start[1]+d[1]*s,yaw:a.heading};
  // a quarter arc of radius r towards the turn side (+1 right = yaw increasing), then straight on
  const s0=a.speed*I.at,sg=I.turn,R=I.r,px=a.start[0]+d[0]*s0,pz=a.start[1]+d[1]*s0,cx=px-d[1]*sg*R,cz=pz+d[0]*sg*R,th=Math.min(Math.PI/2,(s-s0)/R),rot=sg*th;
  let x=cx+(px-cx)*Math.cos(rot)-(pz-cz)*Math.sin(rot),z=cz+(px-cx)*Math.sin(rot)+(pz-cz)*Math.cos(rot);
  const rest=s-s0-Math.PI/2*R,yaw=a.heading+rot/DEG;if(rest>0){x+=Math.cos(yaw*DEG)*rest;z+=Math.sin(yaw*DEG)*rest;}
  return {x,z,yaw};
}
export const truthPose=(a,t)=>agentPose(a,a.truth,t);

// ---------------- world-model controls (Waymo World Model: language, layout, action) ----------------
export const TIMES=Object.freeze([{k:'dawn',title:tr('黎明'),sun:.25,cam:.7},{k:'morning',title:tr('早晨'),sun:.75,cam:1},{k:'noon',title:tr('正午'),sun:1,cam:1},{k:'afternoon',title:tr('下午'),sun:.85,cam:1},{k:'evening',title:tr('傍晚'),sun:.35,cam:.75},{k:'night',title:tr('夜晚'),sun:.05,cam:.5}]);
// Range factors per modality are illustrative: fog hurts cameras most, radar least (Waymo: lidar and radar back up limited cameras).
export const WEATHERS=Object.freeze([{k:'sunny',title:tr('晴'),camera:1,lidar:1,radar:1,mu:.9},{k:'cloudy',title:tr('多云'),camera:.92,lidar:1,radar:1,mu:.9},{k:'fog',title:tr('雾'),camera:.32,lidar:.55,radar:.97,mu:.85},{k:'rain',title:tr('雨'),camera:.62,lidar:.78,radar:.93,mu:.6},{k:'snow',title:tr('雪'),camera:.5,lidar:.62,radar:.9,mu:.35}]);
export const EVENTS=Object.freeze([{k:'none',title:tr('无')},{k:'jaywalker',title:tr('有人突然横穿')},{k:'elephant',title:tr('路上一头大象')},{k:'furniture',title:tr('前车掉下家具')}]);
export const DEFAULT_PARAMS=Object.freeze({show:{camera:true,lidar:true,radar:true},samples:96,iters:6,time:'noon',weather:'sunny',event:'none',yieldMode:'plan'});
export const YIELDS=Object.freeze([{k:'plan',title:tr('按规划')},{k:'hold',title:tr('不减速')},{k:'tuned',title:tr('改进后再开')}]);
export function eventAgents(ev){
  if(ev==='jaywalker')return [{id:'jay',kind:'ped',title:tr('横穿的行人'),size:[.5,.5,1.7],start:[5.5,-6.6],heading:90,speed:2.4,color:0x9a4d8c,intents:[{k:'cross',title:tr('横穿'),p0:1}],truth:'cross',delay:6.6}];
  if(ev==='elephant')return [{id:'ele',kind:'elephant',title:tr('大象'),size:[3.6,1.6,2.9],start:[9.5,-6.4],heading:96,speed:.75,color:0x8d8a86,intents:[{k:'walk',title:tr('慢慢走'),p0:1}],truth:'walk'}];
  if(ev==='furniture')return [{id:'sofa',kind:'sofa',title:tr('掉在车道上的沙发'),size:[2,.9,.9],start:[10.5,1.6],heading:12,speed:0,color:0x7b5a3c,intents:[{k:'still',title:tr('不动'),p0:1}],truth:'still'}];
  return [];
}
// Delay handling for agents that appear mid-scene (the jaywalker steps out at t = delay).
export function poseAt(a,t,intent=a.truth){const tt=Math.max(0,t-(a.delay||0));return agentPose(a,intent,tt);}
export const allAgents=(params=DEFAULT_PARAMS)=>[...AGENTS,...eventAgents(params.event)];

// ---------------- geometry helpers: oriented boxes and ray casting ----------------
export function boxesAt(t,params=DEFAULT_PARAMS){
  const out=STATIC.map(([x,z,w,d,h,kind],i)=>({id:kind+i,kind,x,z,yaw:0,w,d,h,y0:0,dyn:false}));
  for(const a of allAgents(params)){const p=poseAt(a,t);out.push({id:a.id,kind:a.kind,x:p.x,z:p.z,yaw:p.yaw,w:a.size[0],d:a.size[1],h:a.size[2],y0:0,dyn:true});}
  return out;
}
// Ray (origin o, unit dir d) against an oriented box; returns distance or Infinity.
export function rayBox(o,d,b){
  const c=Math.cos(-b.yaw*DEG),s=Math.sin(-b.yaw*DEG),ox=o[0]-b.x,oz=o[2]-b.z,lx=ox*c-oz*s,lz=ox*s+oz*c,dx=d[0]*c-d[2]*s,dz=d[0]*s+d[2]*c;
  const lo=[-b.w/2,b.y0,-b.d/2],hi=[b.w/2,b.y0+b.h,b.d/2],O=[lx,o[1],lz],D=[dx,d[1],dz];let t0=0,t1=Infinity;
  for(let k=0;k<3;k++){if(Math.abs(D[k])<1e-9){if(O[k]<lo[k]||O[k]>hi[k])return Infinity;continue;}let a=(lo[k]-O[k])/D[k],b2=(hi[k]-O[k])/D[k];if(a>b2)[a,b2]=[b2,a];t0=Math.max(t0,a);t1=Math.min(t1,b2);if(t0>t1)return Infinity;}
  return t0>1e-6?t0:Infinity;
}
export function castRay(o,d,boxes,max){let best=max,hit=null;for(const b of boxes){const t=rayBox(o,d,b);if(t<best){best=t;hit=b;}}
  if(d[1]<-1e-6){const tg=-o[1]/d[1];if(tg<best){best=tg;hit={id:'ground',kind:'ground'};}}return hit?{t:best,hit}:null;}

// Ego state along the plan at time t: x from the speed profile; the lane is fixed.
export function egoPose(plan,t){const i=Math.min(plan.x.length-1,Math.max(0,t*HZ)),i0=Math.floor(i),f=i-i0,x=lerp(plan.x[i0],plan.x[Math.min(plan.x.length-1,i0+1)],f);return {x,z:EGO.lane,yaw:0,v:plan.v[Math.min(plan.v.length-1,Math.round(i))]};}
export const toWorld=(ego,p)=>{const c=Math.cos(ego.yaw*DEG),s=Math.sin(ego.yaw*DEG);return [ego.x+p[0]*c-p[2]*s,p[1],ego.z+p[0]*s+p[2]*c];};

// Lidar point cloud: real ray casting against the scene. Channel count and angular step are illustrative.
export const LIDAR=Object.freeze({main:{channels:32,azStep:1,max:60},near:{channels:12,azStep:2,max:18}});
export function lidarScan(ego,t,params=DEFAULT_PARAMS,{sweep=1}={}){
  const boxes=boxesAt(t,params),W=WEATHERS.find(w=>w.k===params.weather)||WEATHERS[0],pts=[],tags=[],hitIds=new Map();
  for(const s of SENSORS.filter(s=>s.type==='lidar')){const cfg=s.main?LIDAR.main:LIDAR.near,o=toWorld(ego,s.pos),max=cfg.max*W.lidar,[v0,v1]=s.vfov;
    const az0=s.main?0:s.yaw-s.fov/2,azN=Math.round((s.main?360*sweep:s.fov)/cfg.azStep);
    for(let ai=0;ai<azN;ai++){const az=(az0+ai*cfg.azStep+ego.yaw)*DEG;
      for(let ci=0;ci<cfg.channels;ci++){const el=lerp(v0,v1,ci/(cfg.channels-1))*DEG,d=[Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)],r=castRay(o,d,boxes,max);
        if(!r)continue;// weather drops a share of returns (deterministic)
        if(W.lidar<1&&hash(ai*97+ci,Math.round(t*10))>W.lidar*1.05)continue;
        const rt=r.t-.06;pts.push(o[0]+d[0]*rt,o[1]+d[1]*rt,o[2]+d[2]*rt);tags.push(r.hit.kind==='ground'?0:r.hit.dyn?2:1);if(r.hit.dyn)hitIds.set(r.hit.id,(hitIds.get(r.hit.id)||0)+1);}}}
  return {points:Float32Array.from(pts),tags:Uint8Array.from(tags),count:tags.length,hits:Object.fromEntries(hitIds)};
}

// Which sensors see each road user: inside the field of view, in range (after weather), and not hidden behind a box.
export function coverage(ego,t,params=DEFAULT_PARAMS){
  const W=WEATHERS.find(w=>w.k===params.weather)||WEATHERS[0],T=TIMES.find(x=>x.k===params.time)||TIMES[2],boxes=boxesAt(t,params),res={};
  for(const a of allAgents(params)){if((a.delay||0)>t+1e-9){continue;}const b=boxes.find(x=>x.id===a.id),seen={camera:[],lidar:[],radar:[]};
    for(const s of SENSORS){const o=toWorld(ego,s.pos),tgt=[b.x,Math.min(b.h*.6,1.2),b.z],v=[tgt[0]-o[0],tgt[1]-o[1],tgt[2]-o[2]],dist=Math.hypot(...v),d=v.map(x=>x/dist);
      const bearing=Math.atan2(v[2],v[0])/DEG-ego.yaw-s.yaw,rel=((bearing+540)%360)-180;if(Math.abs(rel)>s.fov/2)continue;
      const factor=s.type==='camera'?W.camera*T.cam:W[s.type],scene=s.type==='camera'?Math.min(s.range,90):s.type==='lidar'?(s.main?LIDAR.main.max:LIDAR.near.max):Math.min(s.range,90);
      if(dist>scene*factor)continue;
      const r=castRay(o,d,boxes.filter(x=>x.id!==a.id),dist);if(r&&r.hit.kind!=='ground'&&r.t<dist-.3&&s.type!=='radar')continue;
      if(r&&r.hit.kind!=='ground'&&r.t<dist-.3&&s.type==='radar'&&r.hit.kind==='bldg')continue;// radar returns can bounce under a truck, not through a building
      seen[s.type].push(s.id);}
    res[a.id]={...seen,conf:fuseConfidence(seen,W,T),dist:Math.hypot(b.x-ego.x,b.z-ego.z)};}
  return res;
}
// Illustrative fusion score: each modality that sees the target adds independent evidence, 1 − Π(1 − c).
export const MODALITY=Object.freeze({camera:.62,lidar:.72,radar:.45});
export function fuseConfidence(seen,W=WEATHERS[0],T=TIMES[2]){let miss=1;for(const k of ['camera','lidar','radar'])if(seen[k].length)miss*=1-MODALITY[k]*(k==='camera'?Math.min(1,W.camera*T.cam*1.2):k==='lidar'?Math.min(1,W.lidar*1.1):1);return 1-miss;}

// ---------------- prediction: several futures per road user ----------------
// The probabilities start from each intent's prior and are updated by what the last second of history shows (illustrative scoring):
// a road user already slowing makes "stop" likelier; one already turning makes "turn" likelier.
export function predict(t0=T_HIST,params=DEFAULT_PARAMS){
  return allAgents(params).filter(a=>(a.delay||0)<=t0+1e-9).map(a=>{
    let w=a.intents.map(I=>I.p0);
    const h0=poseAt(a,Math.max(0,t0-1)),h1=poseAt(a,t0),moved=Math.hypot(h1.x-h0.x,h1.z-h0.z),slowing=a.speed>0&&moved<a.speed*.85;
    a.intents.forEach((I,i)=>{if(I.k==='stop'||I.k==='wait')w[i]*=slowing?3:1;if(I.turn&&Math.abs(h1.yaw-a.heading)>5)w[i]*=6;if(I.k==='cross'&&moved>.8)w[i]*=1.2;});
    const sum=w.reduce((s,x)=>s+x,0);w=w.map(x=>x/sum);
    const futures=a.intents.map((I,i)=>({k:I.k,title:I.title,p:w[i],path:Array.from({length:T_FUT*HZ+1},(_,j)=>{const p=poseAt(a,t0+j/HZ,I.k);return [p.x,p.z,p.yaw];})}));
    return {id:a.id,title:a.title,kind:a.kind,size:a.size,futures:futures.sort((x,y)=>y.p-x.p),truth:a.truth};});
}
// How far the most likely future ends up from what really happens, 8 s later.
export function predictionError(preds,t0=T_HIST,params=DEFAULT_PARAMS){return preds.map(pr=>{const a=allAgents(params).find(x=>x.id===pr.id),top=pr.futures[0],end=top.path.at(-1),real=poseAt(a,t0+T_FUT);
  return {id:pr.id,top:top.k,truth:pr.truth,hit:top.k===pr.truth,at8:Math.hypot(end[0]-real.x,end[1]-real.z),pTruth:(pr.futures.find(f=>f.k===pr.truth)||{p:0}).p};});}

// ---------------- planning: CEM over the ego speed profile, re-planned every second (model-predictive control) ----------------
// A candidate is four held accelerations over the next 8 s. Cost = risk against every predicted future (weighted by its
// probability) + discomfort + falling short of the distance a car near the speed limit would cover.
export const PLAN=Object.freeze({segments:4,elite:.12,safe:3,horizon:T_FUT,replan:1,react:.3,paper:{samples:800,iters:10,secPerAction:16}});
export function rollFrom(acc,{x0=EGO.x0,v0=EGO.v0,steps=T_FUT*HZ,mu=.9}={}){const x=[x0],v=[v0],bmin=EGO.bmax*mu/.9;
  for(let i=1;i<=steps;i++){const a=clamp(acc[Math.min(acc.length-1,Math.floor((i-1)/steps*acc.length))],bmin,EGO.amax),nv=clamp(v[i-1]+a/HZ,0,EGO.vmax);v.push(nv);x.push(x[i-1]+(v[i-1]+nv)/2/HZ);}
  return {x,v,acc};}
// Clear distance between the ego footprint (axis-aligned, heading +x) and an agent's footprint (its extents projected by its yaw).
export function gapTo(ex,ez,ax,az,size,yaw=0){const c=Math.abs(Math.cos(yaw*DEG)),s=Math.abs(Math.sin(yaw*DEG)),hx=c*size[0]/2+s*size[1]/2,hz=s*size[0]/2+c*size[1]/2,
  dx=Math.abs(ax-ex)-(EGO.len/2+hx),dz=Math.abs(az-ez)-(EGO.wid/2+hz);return dx>0&&dz>0?Math.hypot(dx,dz):Math.max(dx,dz);}
export function planCost(seg,preds){
  let risk=0,minGap=Infinity;
  for(let k=0;k<seg.x.length;k+=2)for(const pr of preds)for(const f of pr.futures){const q=f.path[Math.min(k,f.path.length-1)],g=gapTo(seg.x[k],EGO.lane,q[0],q[1],pr.size,q[2]);
    if(f.p>.08)minGap=Math.min(minGap,g);if(g<PLAN.safe)risk+=f.p*(PLAN.safe-g)**2*(g<0?40:4);}
  const progress=seg.x.at(-1)-seg.x[0],comfort=seg.acc.reduce((s,a,i)=>s+a*a*.15+(i?(a-seg.acc[i-1])**2*.25:0),0),target=EGO.vmax*.8*T_FUT;
  return {cost:risk*10+comfort+Math.max(0,target-progress)*.5,risk,progress,comfort,minGap};
}
export function cem(preds,{samples=DEFAULT_PARAMS.samples,iters=DEFAULT_PARAMS.iters,seed=9,mu=.9,x0=EGO.x0,v0=EGO.v0}={}){
  const r=rng(seed),K=PLAN.segments,ne=Math.max(2,Math.round(samples*PLAN.elite)),bmin=EGO.bmax*mu/.9;let m=Array(K).fill(0),sd=Array(K).fill(2.4);const history=[];
  // a few fixed candidates join the first round: keep speed, ease off, brake hard
  const seeds=[[0,0,0,0],[-1,-1,0,0],[bmin,bmin,0,0],[bmin,bmin,bmin,bmin]];
  for(let it=0;it<iters;it++){const cand=[];
    for(let i=0;i<samples;i++){const acc=it===0&&i<seeds.length?seeds[i]:m.map((x,k)=>clamp(x+sd[k]*gauss(r),bmin,EGO.amax)),seg=rollFrom(acc,{x0,v0,mu}),c=planCost(seg,preds);cand.push({acc,seg,...c});}
    cand.sort((a,b)=>a.cost-b.cost);const el=cand.slice(0,ne);m=m.map((_,k)=>el.reduce((s,c)=>s+c.acc[k],0)/ne);sd=sd.map((_,k)=>Math.max(.15,Math.sqrt(el.reduce((s,c)=>s+(c.acc[k]-m[k])**2,0)/ne)));
    history.push({best:cand[0].cost,mean:cand.reduce((s,c)=>s+c.cost,0)/samples,shown:cand.filter((_,i)=>i%Math.max(1,Math.floor(samples/18))===0).slice(0,18).map(c=>({x:c.seg.x,cost:c.cost})),bestAcc:cand[0].acc});}
  const best=rollFrom(history.at(-1).bestAcc,{x0,v0,mu});return {seg:best,...planCost(best,preds),history,evals:samples*iters};
}
// Closest approach between an executed ego trajectory and what the road users really do.
export function realGap(plan,params=DEFAULT_PARAMS){let g=Infinity,who=null,at=0;for(let i=0;i<plan.x.length;i++){const t=i/HZ;for(const a of allAgents(params)){if((a.delay||0)>t)continue;const p=poseAt(a,t),d=gapTo(plan.x[i],EGO.lane,p.x,p.z,a.size,p.yaw);if(d<g){g=d;who=a.id;at=t;}}}return {gap:g,who,at,collide:g<0};}
// The counterfactual "what if the car had not yielded": hold the starting speed for all 9 s.
export const holdSpeed=()=>{const r=rollFrom([0,0,0,0],{steps:T_END*HZ});return {x:r.x,v:r.v};};

// One cached drive per parameter set. 0–1 s: history at the starting speed. From 1 s: predict, plan with CEM, drive the first
// second of the plan, then predict and plan again; a road user that appears mid-way is seen after a short reaction time.
const cache=new Map();
export function drive(params=DEFAULT_PARAMS){
  const tuned=params.yieldMode==='tuned',key=JSON.stringify([params.samples,params.iters,params.weather,params.event,tuned]);if(cache.has(key))return cache.get(key);
  const W=WEATHERS.find(w=>w.k===params.weather)||WEATHERS[0],x=[],v=[],replans=[],v0=tuned?EGO.v0*Math.sqrt(W.mu/.9):EGO.v0;
  // "tuned": the Driver after the Critic's feedback arrives at a speed whose braking distance matches dry roads
  for(let i=0;i<=T_HIST*HZ;i++){x.push(EGO.x0+v0*i/HZ);v.push(v0);}
  const appear=allAgents(params).filter(a=>a.delay).map(a=>Math.round((a.delay+PLAN.react)*HZ));
  let i=T_HIST*HZ,seed=9;
  while(i<T_END*HZ){const t=i/HZ,preds=predict(t,params),res=cem(preds,{samples:params.samples,iters:params.iters,mu:W.mu,x0:x[i],v0:v[i],seed:seed++});
    replans.push({t,preds,...res});let until=Math.min(T_END*HZ,i+PLAN.replan*HZ);for(const ap of appear)if(ap>i&&ap<until)until=ap;
    for(let k=1;k<=until-i;k++){x.push(res.seg.x[k]);v.push(res.seg.v[k]);}i=until;}
  const exec={x,v},hold=holdSpeed(),first=replans[0];
  const out={preds:first.preds,first,replans,plan:exec,outcome:realGap(exec,params),hold,holdOutcome:realGap(hold,params),minV:Math.min(...v),evals:replans.reduce((s,r)=>s+r.evals,0)};
  if(cache.size>24)cache.clear();cache.set(key,out);return out;
}
export const scenePlan=params=>params.yieldMode==='hold'?drive(params).hold:drive(params).plan;

// ---------------- page structure ----------------
export const SYSTEMS={
  roof:{n:'01',title:tr('车顶模组与主激光雷达'),en:'ROOF MODULE · MAIN LIDAR',tag:tr('看得最远'),text:tr('车顶那顶黑色"帽子"一圈都是相机窗：前脸两角各一个大窗、中间两组双目小相机，两侧和后面还有。帽子上方偏后的黑色圆柱是转一圈扫 360° 的主激光雷达，顶上一圈浅蓝色光带。Waymo 说整套传感器白天黑夜都能看到 500 米外。'),basis:tr('外形按 Bayshore 车场与 CES 2026 实拍；500 m 有依据；相机窗数量按照片，舱内分配为推测')},
  fender:{n:'02',title:tr('翼子板舱'),en:'FENDER PODS',tag:tr('看两侧'),text:tr('两个前轮拱正上方、大灯外侧，各有一个黑色圆角舱，脸上两三个镜头。它们盯着车头两侧，路口左右来的车和人最先在这里出现。'),basis:tr('位置与外形按实拍；内装一台相机 + 一台雷达为推测')},
  mirror:{n:'03',title:tr('后视镜舱'),en:'MIRROR PODS',tag:tr('看侧后'),text:tr('外形像后视镜，但车里没有司机要看它。车身色外壳、黑色镜面、黑色斜撑臂——本页把它当作看侧后方的雷达舱。'),basis:tr('外形按实拍；用途为推测')},
  bumper:{n:'04',title:tr('前保险杠激光雷达'),en:'BUMPER LIDAR',tag:tr('看近处'),text:tr('车头偏左一个竖直的黑色胶囊，带一圈和主激光雷达一样的蓝色光带。Waymo 说第六代用"位置讲究的短距激光雷达"补盲，近处的路缘、车门、小孩都靠它量准距离。'),basis:tr('外形按实拍；短距激光雷达有依据，具体是这个舱为推测')},
  rear:{n:'05',title:tr('后角舱'),en:'REAR CORNER PODS',tag:tr('看身后'),text:tr('车尾两侧上角各一个黑色大舱，向外伸出一点。本页把剩下两个短距激光雷达、两个后雷达和两台后相机放在这里。'),basis:tr('外形按 Mission Street 侧面照片；内装为推测')},
  ears:{n:'06',title:tr('外部音频接收器'),en:'EXTERNAL AUDIO RECEIVERS',tag:tr('听'),text:tr('车顶感知罩四周有几个麦克风阵列（EAR），听警笛和铁路道口的铃声，还能判断声音从哪边来。'),basis:tr('“环绕中央感知罩”有依据（Waymo 2026-02）；数量与位置为示意')},
  wipers:{n:'07',title:tr('加热与小雨刮'),en:'HEATERS · 10 WIPERS',tag:tr('保持看得清'),text:tr('传感器罩会加热化雪化冰，舱面上装了 10 个小雨刮，最长不超过 76 毫米。看不清的传感器等于没有。'),basis:tr('10 个、≤ 76 mm、加热有依据；具体位置为示意')},
  body:{n:'08',title:tr('Ojai 车身'),en:'ZEEKR-BUILT OJAI',tag:tr('车'),text:tr('Zeekr 造的专用无人车，车长 4.64 米、轴距 3 米，没有 B 柱，两侧滑门对开、低地板，后置 200 kW 电机、93 kWh 电池、800 V。驾驶座不给乘客坐，最多坐 4 人。'),basis:tr('车长、轴距、动力、座位有依据；车宽车高为估算')}
};
export const SYSTEM_PODS={roof:['roof'],fender:['fender-l','fender-r'],mirror:['mirror-l','mirror-r'],bumper:['bumper'],rear:['rear-l','rear-r'],ears:['roof'],wipers:['fender-l','fender-r','bumper'],body:[]};
export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:10,phases:[tr('Waymo Ojai：第六代无人车'),tr('前脸与车顶模组'),tr('一圈传感器舱')],text:tr('Waymo 的第六代无人车 Ojai，Zeekr 造车身，Waymo 装“眼睛”。量产车队是浅蓝色，前脸一整块黑色面罩，车顶一顶黑色感知模组，上面立着主激光雷达。转一圈，找到 8 个传感器舱。')},
  sensors:{title:tr('传感器'),en:'SENSOR SUITE',duration:9,phases:[tr('整车'),tr('传感器舱离开车身'),tr('13 个相机 · 4 个激光雷达 · 6 个雷达'),tr('比第五代少了 42%')],text:tr('把传感器舱从车身上拆下来：车顶模组和主激光雷达、两个翼子板舱、两个后视镜舱、前保险杠激光雷达、两个后角舱。总数官方公布：13 + 4 + 6，比第五代的 29 + 5 + 6 少了四成多，因为一个 1700 万像素相机能顶好几个旧相机。')},
  perceive:{title:tr('看见'),en:'PERCEPTION',duration:10,phases:[tr('相机：看颜色、看灯、看字'),tr('激光雷达：一圈一圈量距离'),tr('雷达：穿雾、测速度'),tr('三种视野叠在一起')],text:tr('三种传感器看到的东西不一样。相机看颜色和红绿灯，激光雷达打出几万个点量出每样东西的形状和距离，雷达能穿雾、直接测出对方的速度。点云是本页实时射线计算的；可以关掉某一种，看看哪里会变成盲区。')},
  fuse:{title:tr('融合'),en:'SENSOR FUSION',duration:10,phases:[tr('原始点云'),tr('聚成一个个物体'),tr('随时间跟踪：谁在动、往哪走'),tr('慢思考：这是什么情况？')],text:tr('Waymo 基础模型的“快思考”部分：传感器融合编码器把三种数据随时间叠起来，变成物体、语义和向量。被卡车挡住的行人，相机看不见，雷达和激光雷达的边角回波还能补上。“慢思考”的驾驶 VLM 基于 Gemini，专门理解少见的场面。')},
  predict:{title:tr('预测'),en:'PREDICTION',duration:12,phases:[tr('1 秒历史'),tr('每个人都有几种未来'),tr('本车在所有未来里挑一条路'),tr('看看真实发生了什么')],text:tr('世界解码器要回答：接下来 8 秒，对向车会直行还是左转？行人会不会过马路？每种可能都画出来，越粗越有可能。本车再用交叉熵方法（CEM）在这些未来里试几百条速度曲线，挑一条既安全又不磨蹭的。')},
  simulate:{title:tr('世界模型'),en:'WORLD MODEL',duration:12,phases:[tr('从真实片段出发'),tr('换天气、换时间'),tr('放进罕见的东西'),tr('反事实：如果当时不让行')],text:tr('Waymo 世界模型基于 Genie 3，能把一段真实路况“演”成另一种：语言控制天气和时间，布局控制路上有什么，动作控制本车怎么开。在这里试试：起雾、下雪、放一头大象、或者让车不减速——看看会差多少。')}
};
export const phaseOf=(mode,p)=>{const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));};
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const o={mode,p,phase:phaseOf(mode,p),explode:0,labels:0,zoom:0,pods:0,t:0,sweep:0,fov:{camera:0,lidar:0,radar:0},cloud:0,boxes:0,tracks:0,slow:0,futures:0,plan:0,truth:0,scene:mode!=='exterior'&&mode!=='sensors'};
  if(mode==='exterior'){o.zoom=smooth(.3,.5,p)*(1-smooth(.62,.75,p));o.pods=smooth(.66,.8,p);o.labels=smooth(.72,.85,p);}
  if(mode==='sensors'){o.explode=smooth(.12,.5,p);o.labels=smooth(.4,.6,p);o.pods=1;}
  if(mode==='perceive'){o.t=T_HIST;o.fov.camera=smooth(0,.12,p)*(o.phase===0||o.phase===3?1:.15);o.cloud=o.phase>=1?1:0;o.sweep=o.phase===1?smooth(.25,.48,p):o.phase>=1?1:0;o.fov.lidar=o.phase===1||o.phase===3?1:0;o.fov.radar=o.phase===2||o.phase===3?1:0;}
  if(mode==='fuse'){o.t=lerp(0,T_HIST+.5,smooth(0,.7,p));o.cloud=1-smooth(.35,.6,p)*.65;o.sweep=1;o.boxes=smooth(.22,.4,p);o.tracks=smooth(.45,.65,p);o.slow=smooth(.76,.88,p);}
  if(mode==='predict'){o.t=o.phase<3?T_HIST:lerp(T_HIST,T_END,smooth(.75,1,p));o.boxes=1;o.futures=smooth(.22,.4,p);o.plan=smooth(.5,.65,p);o.truth=smooth(.75,.8,p);}
  if(mode==='simulate'){o.t=lerp(0,T_END,p);o.boxes=1;o.plan=1;o.futures=0;}
  return o;
}

// ---------------- the other world models (comparison) ----------------
export const FAMILY=Object.freeze([
  {key:'waymo',name:'Waymo World Model',year:'2026',who:'Waymo × DeepMind',kind:tr('生成传感器世界'),input:tr('真实路况片段 / 手机视频 + 语言、布局、动作'),output:tr('相机画面 + 激光雷达点云'),size:tr('未公布'),use:tr('仿真罕见情况，测试和训练 Waymo Driver'),hero:true},
  {key:'dreamer',name:'DreamerV3',year:'2023 / Nature 2025',who:'DeepMind',kind:tr('在隐状态里想象'),input:tr('64 × 64 画面 + 动作'),output:tr('下一步隐状态（32 × 64 类）、奖励、是否结束'),size:'12M – 400M',use:tr('在想象中学会行动：Minecraft 从零挖到钻石')},
  {key:'genie',name:'Genie 3 / Genie 4',year:'2025 / 2026',who:'DeepMind',kind:tr('一帧一帧生成可走进去的世界'),input:tr('文字提示 + 键盘动作'),output:tr('720p · 24 fps 画面；Genie 4 加实时音频'),size:tr('未公布（Genie 1 约 110 亿）'),use:tr('给智能体当训练场；Waymo 世界模型的底座')},
  {key:'vjepa',name:'V-JEPA 2',year:'2025',who:'Meta',kind:tr('只预测“表示”，不画像素'),input:tr('视频（100 万小时以上）+ 机器人动作'),output:tr('下一刻的表示向量'),size:tr('编码器 10 亿 + 预测器 3 亿'),use:tr('零样本机器人规划：CEM 找离目标最近的动作')},
  {key:'ha',name:'World Models',year:'2018',who:'Ha & Schmidhuber',kind:tr('压缩 + 记忆 + 控制'),input:tr('64 × 64 画面'),output:tr('32 维压缩 + 下一步的概率'),size:tr('控制器只有 867 个参数'),use:tr('在“梦”里学开赛车、躲火球')}
]);
export const LINEAGE=Object.freeze([
  {year:'2018',title:'World Models',who:'Ha & Schmidhuber',text:tr('V（VAE，64×64 压成 32 维）+ M（MDN-RNN）+ C（867 个参数的线性控制器）。赛车 906 ± 21 分；Doom 在“梦”里练好再搬回真实环境。'),basis:tr('论文')},
  {year:'2023–25',title:'DreamerV3',who:'DeepMind',text:tr('一套超参数通吃 150 多个任务。32 个类别 × 64 类的隐状态、8,192 单元记忆，想象 15 步学行动；1 张 A100 九天，从零在 Minecraft 挖到钻石。'),basis:tr('Nature 2025 · 官方代码')},
  {year:'2024',title:'Genie 1',who:'DeepMind',text:tr('从 3 万小时游戏视频里自己学出 8 个“潜动作”，约 110 亿参数，160 × 90、约 1 fps。'),basis:tr('ICML 2024')},
  {year:'2025',title:'V-JEPA 2',who:'Meta',text:tr('100 万小时视频预训练，只在表示空间里预测；62 小时机器人视频就能零样本抓放，CEM 每个动作约 16 秒。'),basis:tr('arXiv 2506.09985')},
  {year:'2025.08',title:'Genie 3',who:'DeepMind',text:tr('720p、24 fps 实时生成可走进去的世界，视觉记忆约 1 分钟，文字能随时改天气、加东西。'),basis:tr('DeepMind 博客')},
  {year:'2025.12',title:tr('Waymo 基础模型'),who:'Waymo',text:tr('快思考的传感器融合编码器 + 慢思考的驾驶 VLM + 世界解码器；大教师模型蒸馏成车载 Driver、仿真 Simulator、评审 Critic。'),basis:tr('Waymo 博客')},
  {year:'2026.02',title:tr('Waymo 世界模型'),who:'Waymo × DeepMind',text:tr('在 Genie 3 上后训练，同时生成相机画面和激光雷达点云；用语言、布局、动作三种方式控制，演龙卷风、大象、逆行货车。'),basis:tr('Waymo 博客')},
  {year:'2026.10',title:'Genie 4',who:'DeepMind',text:tr('原生实时音频，自然语言实时改镜头和天气，场景一致最长约 2 分钟。2026-10-27 研究预览。'),basis:tr('Google 博客 · TechCrunch')}
]);

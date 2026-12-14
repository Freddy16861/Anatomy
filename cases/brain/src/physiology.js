// Classic squid axon formulation, absolute membrane potentials in mV.
// Fixed step midpoint integration; conductance in mS/cm², current in µA/cm².
const ratio=x=>Math.abs(x)<1e-7?1-x/2:x/Math.expm1(x);
function rates(v){
 return [ratio(-(v+40)/10),4*Math.exp(-(v+65)/18),
 .07*Math.exp(-(v+65)/20),1/(Math.exp(-(v+35)/10)+1),
 .1*ratio(-(v+55)/10),.125*Math.exp(-(v+65)/80)];
}
function currents([v,m,h,n],sodium){
 const naGate=m**3*h,kGate=n**4;
 return {naGate,kGate,na:120*sodium*naGate*(v-50),k:36*kGate*(v+77),leak:.3*(v+54.387)};
}
function slope(state,input,sodium){
 const [v,m,h,n]=state,[a,b,c,d,e,f]=rates(v);
 const {na,k,leak}=currents(state,sodium);
 return [input-na-k-leak,a*(1-m)-b*m,c*(1-h)-d*h,e*(1-n)-f*n];
}
export function hh(amplitude=12,sodium=1){
 const [a,b,c,d,e,f]=rates(-65);
 let state=[-65,a/(a+b),c/(c+d),e/(e+f)];
 const samples=[],spikes=[];
 for(let i=0;i<=4000;i++){
   const time=i/100,input=i>=500&&i<3500?amplitude:0;
   if(i%5===0)samples.push({time,input,v:state[0],...currents(state,sodium)});
   const s=slope(state,input,sodium);
   const k=slope(state.map((v,j)=>v+.005*s[j]),input,sodium);
   const next=state.map((v,j)=>v+.01*k[j]);
   if(state[0]<0&&next[0]>=0)spikes.push(time+.01);
   state=next;
 }
 return {samples,spikes};
}
export function plasticity(delta,repeats){
 const increment=delta===0?0:(delta>0?.048:-.051)*Math.exp(-Math.abs(delta)/20);
 return Math.min(1,Math.max(0,.45+repeats*increment));
}
export const population=256,windowMs=240;
export function wiring(){
 let seed=811;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const cells=Array.from({length:population},(_,i)=>{
   const column=i>>6,angle=random()*Math.PI*2,r=6+Math.sqrt(random())*43;
   return {column,inhibitory:i%5===0,pos:[(column-1.5)*49+(random()-.5)*32,Math.sin(angle)*r,Math.cos(angle)*r*.68]};
 });
 const edges=[];
 cells.forEach(({inhibitory,column},a)=>{
   const targets=new Set([a]);
   for(let j=0;j<(!inhibitory&&column===3?3:11);j++){
     const next=!inhibitory&&column<3&&j<8?column+1:column;
     let b;
     do b=64*next+Math.floor(random()*64);while(targets.has(b));
     targets.add(b);
     edges.push({a,b,delay:3+Math.floor(random()*6),strength:inhibitory?-4-random()*2:4+random()*2});
   }
 });
 return {cells,edges};
}
export const graph=wiring();
export function burst(interval=32,inhibition=1,gain=1){
 const {cells,edges}=graph;
 const incoming=Array.from({length:windowMs+10},()=>new Float32Array(population));
 const history=cells.map(()=>[]),out=cells.map(()=>[]),totals=[0,0,0,0];
 const v=new Float32Array(population);
 for(const e of edges)out[e.a].push(e);
 for(let t=0;t<=windowMs;t++){
   for(let i=0;i<population;i++){
     if(t-history[i].at(-1)<4)continue;
     const drive=i<64&&t>=8+i%7&&(t-8-i%7)%interval===0?25:0;
     v[i]=Math.max(-25,v[i]*Math.exp(-1/17)+incoming[t][i]+drive);
     if(v[i]<20)continue;
     v[i]=0;history[i].push(t);totals[i>>6]++;
     for(const {b,delay,strength} of out[i]){
       const factor=strength<0?inhibition:((i>>6)!==(b>>6)?gain:1);
       incoming[t+delay][b]+=strength*factor;
     }
   }
 }
 return {history,totals};
}

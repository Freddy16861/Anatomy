// Time in ms. Instantaneous voltage jumps, exact exponential leak between samples.
export const threshold=-50, rest=-70, duration=200, delay=6;
export const nodes=[[-80,39],[-80,0],[-80,-39],[-25,23],[-25,-23],[17,0],[67,30],[67,-30]];
// Cell 4 is inhibitory. Positive weights in mV, negative weights scale with inhibition.
export const edges=[[0,3,10],[1,3,9],[1,4,10],[2,4,11],[3,5,14],[1,5,8],[4,5,-8],[3,6,11],[5,6,14],[5,7,15],[2,7,8],[4,7,-5]];
export function simulate(period=16,inhibition=0.5){
  const spikes=nodes.map(()=>[]), trace=nodes.map(()=>[]), v=nodes.map(()=>rest);
  for(let t=0;t<=duration;t++){
    const input=nodes.map(()=>0);
    for(const [a,b,w] of edges)if(spikes[a].includes(t-delay))input[b]+=w<0?w*inhibition:w;
    nodes.forEach((_,i)=>{
      const refractory=t-spikes[i].at(-1)<3;
      v[i]=refractory?rest:rest+(v[i]-rest)*Math.exp(-1/20)+input[i];
      const fires=i<3 ? t>=5+i*2 && (t-5-i*2)%period===0 : v[i]>=threshold;
      trace[i].push(fires?threshold:v[i]);
      if(fires){spikes[i].push(t);v[i]=rest}
    });
  }
  return {spikes,trace};
}
export function region(y,z){
  if(y < -70-0.31*z)return 3;
  if(z < 3-0.18*y && y<17)return 2;
  return y > -12-0.26*z ? 0 : 1;
}
export const palette=[0xf29a79,0x58c6bc,0xeac06c,0x9f9dee];
export const count=10242;
export function decode(bytes){
  const words=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
  let offset=0;
  const take=n=>words.subarray(offset,offset+=n);
  return [-1,1].map(side=>({
    side,p:take(count*3),infl:take(count*3),sulc:take(count),faces:new Uint16Array(take(20480*3))
  }));
}

import * as T from 'three';
// Sky lighting and photographic context only; no measured weather or altitude data.
export function createAtmosphere(renderer){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,0,512);for(const [p,color] of [[0,'#071627'],[.35,'#315f83'],[.56,'#b0c4ca'],[.64,'#617e8c'],[1,'#273f53']])g.addColorStop(p,color);x.fillStyle=g;x.fillRect(0,0,1024,512);
 const sun=x.createRadialGradient(660,140,1,660,140,95);sun.addColorStop(0,'rgba(255,250,228,1)');sun.addColorStop(.06,'rgba(255,250,228,.9)');sun.addColorStop(.4,'rgba(255,241,209,.12)');sun.addColorStop(1,'rgba(255,241,209,0)');x.fillStyle=sun;x.fillRect(550,30,220,220);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
 const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromEquirectangular(texture).texture;pmrem.dispose();texture.dispose();
 const b=document.createElement('canvas');b.width=512;b.height=1024;const y=b.getContext('2d'),bg=y.createLinearGradient(0,0,0,1024);bg.addColorStop(0,'#101e30');bg.addColorStop(.60,'#3f7195');bg.addColorStop(.82,'#89aabd');bg.addColorStop(1,'#b0bec5');y.fillStyle=bg;y.fillRect(0,0,512,1024);
 const background=new T.CanvasTexture(b);background.colorSpace=T.SRGBColorSpace;
 return {environment,background};
}

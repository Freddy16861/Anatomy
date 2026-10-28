import { tr } from './i18n.js';
// Public dimensions and visually estimated stations are deliberately separate.
export const SPEC = Object.freeze({ height:52, diameter:9, radius:4.5, noseStart:34.6, engineCount:6, seaLevelCount:3, vacuumCount:3 });
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function radiusAt(y) {
  if(y<=SPEC.noseStart)return SPEC.radius;
  const length=SPEC.height-SPEC.noseStart,rho=(length*length+SPEC.radius**2)/(2*SPEC.radius);
  return Math.max(0,Math.sqrt(Math.max(0,rho*rho-(y-SPEC.noseStart)**2))+SPEC.radius-rho);
}
export function engineStations(){return Array.from({length:6},(_,i)=>{const vacuum=i>=3,a=(i%3)*TAU/3+(vacuum?Math.PI/3:0),r=vacuum?2.78:1.24;return {vacuum,x:Math.sin(a)*r,z:Math.cos(a)*r,radius:vacuum?1.18:.63};});}
export const SYSTEMS={
  skin:{n:'01',title:tr('不锈钢船体'),en:'STAINLESS STEEL',tag:tr('公开外形 · 按照片重建'),text:tr('背风面保留裸露钢壳。环形焊缝连接筒段，纵向接缝、局部盖板和外部管线罩随曲面展开。金属的明暗来自环境反射，转动模型可以看到光带移动。'),basis:tr('52 m 高、9 m 直径来自 SpaceX 当前设计页；曲面轮廓、焊缝位置和板段尺度为照片估计。'),focus:[0,30,-4],height:20},
  tiles:{n:'02',title:tr('迎风面隔热瓦'),en:'THERMAL PROTECTION',tag:tr('实拍依据 · 单瓦尺度估计'),text:tr('迎风面与襟翼铺设深色六边形隔热瓦。每片瓦有厚度、边缘和安装间隙，鼻锥区域沿曲面收拢。耐热材料与隔热层共同限制热量传入钢壳。'),basis:tr('依据 S39 出厂及襟翼近照；瓦片数量和局部排布为视觉重建，不能当作实船的精确瓦图。'),focus:[0,38,3.7],height:19},
  flaps:{n:'03',title:tr('四片气动襟翼'),en:'AERODYNAMIC CONTROL',tag:tr('四翼构型已公开 · 驱动机构示意'),text:tr('前后各一对襟翼在大气中改变气动力和力矩，帮助船体调整姿态。V3 后襟翼采用单个执行器、三个电机的驱动方案。展开铰链附近可查看转轴、套环和连接件。'),basis:tr('数量、功能及 V3 驱动改动有官方资料；铰链外形、角度和运动规律为示意。'),focus:[5,10,0],height:19},
  tanks:{n:'04',title:tr('低温推进剂系统'),en:'CRYOGENIC PROPELLANTS',tag:tr('工作原理 · 内部尺寸示意'),text:tr('液氧作为氧化剂，液态甲烷作为燃料。剖视显示代表性的主储箱、弧形箱底、输送管和前部小储箱。蓝色与琥珀色只用于区分两种推进剂。'),basis:tr('公开资料确认推进剂种类和 V3 扩容；箱体分界、液位、头部小箱和管线的具体几何均为原理示意。'),focus:[0,22,0],height:39},
  engines:{n:'05',title:tr('六台猛禽发动机'),en:'RAPTOR 3 / RVAC',tag:tr('3 + 3 已确认 · 细节按外观近似'),text:tr('三台较小喷管的海平面发动机位于中央，三台大膨胀比真空发动机布置在外围。大喷管让燃气在低压环境进一步膨胀；中央发动机可摆动，参与姿态控制。'),basis:tr('数量和用途来自 SpaceX。喷管、法兰、安装结构和 Raptor 3 紧凑动力头为公开外观近似，不复原未公开内部制造细节。'),focus:[0,2.6,0],height:12},
  payload:{n:'06',title:tr('载荷区与在轨接口'),en:'PAYLOAD & INTERFACES',tag:tr('功能公开 · 内部装配示意'),text:tr('V3 改进了 Starlink 的 PEZ 释放机构，并加入对接承口和推进剂转移接口。这里保留货运试验船的外观，用代表性框架说明载荷区，不加入载人舷窗或月面登陆腿。'),basis:tr('接口与释放机构功能依据 SpaceX V3 更新；具体安装位置和内部货架为示意，月球 HLS 不属于本模型。'),focus:[0,37,-1],height:23}
};
export const MODES={
  exterior:{title:tr('实船外观'),en:'EXTERIOR',duration:8,phases:[tr('迎风面'),tr('转向侧面'),tr('背风面')],text:tr('观察光线如何扫过钢壳，再转到迎风面，检查隔热瓦、襟翼和曲面轮廓。')},
  section:{title:tr('结构剖视'),en:'CUTAWAY',duration:7,phases:[tr('完整装配'),tr('外壳分离'),tr('推进系统显露')],text:tr('外壳沿观察侧移开，显露储箱、箱底与管路。剖切和展开是讲解动作，内部精确尺寸未公开。')},
  propulsion:{title:tr('发动机舱'),en:'PROPULSION',duration:9,phases:[tr('发动机静态'),tr('冷却与供给示意'),tr('三台中央发动机点火'),tr('推力建立')],text:tr('从船底观察 3 台海平面猛禽与 3 台真空猛禽。蓝色代表液氧，琥珀色代表甲烷；管线流动及点火进程是原理示意。')},
  entry:{title:tr('再入与翻转'),en:'ENTRY & FLIP',duration:13,phases:[tr('迎风面迎向来流'),tr('气动姿态控制'),tr('中央发动机重启'),tr('翻转减速'),tr('直立姿态')],text:tr('襟翼帮助控制大气中的姿态；末段由中央发动机重启并完成翻转减速。动作压缩为 13 秒，不是飞行遥测或空气动力学仿真。')}
};
export function sample(mode,progress){
  const p=clamp(progress),out={p,pitch:0,yaw:0,roll:-.13,explode:0,flap:.10,heat:0,throttle:0,flow:0,phase:0,travelX:0,travelY:0,engine1:0,engine2:0,engine3:0};
  if(mode==='exterior'){out.yaw=-TAU*p;out.phase=p<.25?0:p<.65?1:2;}
  if(mode==='section'){out.explode=smooth(.06,.94,p);out.flap=.1+.15*out.explode;out.phase=p<.06?0:p<.94?1:2;}
  if(mode==='propulsion'){out.roll=0;out.flow=smooth(.01,.12,p);out.engine1=smooth(.13,.35,p);out.engine2=smooth(.15,.37,p);out.engine3=smooth(.17,.39,p);out.throttle=Math.max(out.engine1,out.engine2,out.engine3);out.phase=p<.01?0:p<.13?1:p<.39?2:3;}
  if(mode==='entry'){
    out.roll=.04*Math.sin(p*5)*(1-smooth(.6,1,p));
    out.pitch=(1.10+.34*smooth(0,.48,p))*(1-smooth(.60,.86,p));
    out.travelX=-10+20*smooth(0,1,p);out.travelY=9-18*p;
    out.flap=.24+.40*smooth(0,.42,p)-.38*smooth(.60,.96,p);
    out.heat=smooth(0,.12,p)*(1-smooth(.39,.64,p));
    const start=smooth(.56,.65,p);
    out.engine1=start*(1-.33*smooth(.85,1,p));
    out.engine2=start*(1-smooth(.86,.94,p));
    out.engine3=start*(1-smooth(.76,.84,p));
    out.throttle=Math.max(out.engine1,out.engine2,out.engine3);
    out.phase=p<.18?0:p<.56?1:p<.65?2:p<.86?3:4;
  }
  return out;
}

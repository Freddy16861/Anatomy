import { tr } from './i18n.js';
// Pure model for the foldable-hinge case (prototype: Samsung Galaxy Z Fold7 and its Armor FlexHinge).
// Lengths in millimetres, angles in radians unless named *Deg. No Three.js or DOM: the scene, the readouts, the labs
// and the tests all call these functions.
//
// Kinematics in one sentence: the flexible display keeps its length, so the hinge is described by how the display's
// mid-plane bends (a curvature profile along its arc length); the two phone halves are glued to the ends of that
// curve, the wing plates lie on its straight stretches, the swing arms pivot where they best follow the halves, and a
// row of four equal gears keeps the two sides turning in mirror image.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const frac=x=>x-Math.floor(x);
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
export const G=9.81;

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  H:158.4, Wopen:143.2, Wclosed:72.8, Topen:4.2, Tclosed:8.9, mass:215,   // mm, g (Samsung spec sheet, newsroom)
  mainIn:8.0, coverIn:6.5, mainPx:[2184,1968], coverPx:[2520,1080], coverRatio:'21:9',
  battery:4400, batteryRated:4272, ip:'IP48',
  hingeThinner:27, hingeLighter:43, yieldUp:14, utgThicker:50, displayThinner:39, plateDurable:64, aluTougher:10, // % (Samsung newsroom)
  folds:500000, foldDays:13, foldTempC:25, fold6Folds:200000,             // Bureau Veritas test (Samsung Display, Notebookcheck)
  flexMode:[75,115],                                                      // Fold6 dual-rail hinge, Flex Mode angles (Samsung)
  hideawayParts:60,                                                       // Fold2 Hideaway Hinge, "more than 60 components"
  launch:2025, ifixit:3
});
// Fold thickness history (folded / unfolded, mm) from Samsung's “17.1 mm to 8.9 mm” article; Fold3 from Samsung specs.
export const DEVICES=Object.freeze([
  {id:'fold1',name:'Galaxy Fold',year:2019,folded:17.1,open:7.6,hinge:'u',W:62.8,basis:tr('有依据 · Samsung')},
  {id:'fold2',name:'Galaxy Z Fold2',year:2020,folded:16.8,open:6.9,hinge:'u',W:68,basis:tr('有依据 · Samsung')},
  {id:'fold3',name:'Galaxy Z Fold3',year:2021,folded:16.0,open:6.4,hinge:'u',W:67.1,basis:tr('有依据 · Samsung 规格')},
  {id:'fold4',name:'Galaxy Z Fold4',year:2022,folded:15.8,open:6.3,hinge:'u',W:67.1,basis:tr('有依据 · Samsung')},
  {id:'fold5',name:'Galaxy Z Fold5',year:2023,folded:13.4,open:6.1,hinge:'drop',W:67.1,basis:tr('有依据 · Samsung')},
  {id:'fold6',name:'Galaxy Z Fold6',year:2024,folded:12.1,open:5.6,hinge:'drop',W:68.1,basis:tr('有依据 · Samsung')},
  {id:'fold7',name:'Galaxy Z Fold7',year:2025,folded:8.9,open:4.2,hinge:'drop',W:72.8,basis:tr('有依据 · Samsung')}
]);

// ---------------- the display stack (thicknesses 示意; UTG ratio per Samsung) ----------------
export const STACK=Object.freeze({
  tD:.6,                         // whole flexible display module, mid-plane at the curve
  layers:[                       // top (viewing side) to bottom, mm
    {k:'film',t:.07,name:tr('保护膜')},{k:'utg',t:.045,name:tr('超薄玻璃 UTG')},{k:'oca',t:.05,name:tr('光学胶')},
    {k:'pol',t:.06,name:tr('偏光层')},{k:'oled',t:.03,name:tr('OLED 发光层')},{k:'tft',t:.025,name:tr('柔性基板')},
    {k:'back',t:.12,name:tr('背膜与缓冲层')},{k:'ti',t:.2,name:tr('钛合金支撑板')}],
  utg6:.03,                      // Fold6 UTG 30 µm (industry figure), Fold7 is “50% thicker” → 45 µm
  utgAllow:.015                  // allowable bending strain 1.5 % (≈ 30 µm UTG at R = 1 mm), 示意
});
export const utgStrain=(R,t=STACK.layers[1].t)=>t/(2*R);  // each layer bends about its own mid-plane (soft OCA decouples them)

// ---------------- the flex region: curvature profile → curve ----------------
// Half of the flex region, from the display's centre (s = 0, the bottom of the drop) to where it is glued to a half:
// a0 bottom arc, Lp straight stretch on the wing plate, c the reverse bend at the neck.
export function makeFlex(a0=4.2,c=2.4,L=10.2){const Lp=L-a0-c,F={a0,Lp,c,L,N:240};
  const bs=s=>{const u=s/a0;return u<.62?1:.5+.5*Math.cos(Math.PI*(u-.62)/.38);},rs=s=>{const u=(s-a0-Lp)/c;return u<0||u>1?0:1-Math.cos(TAU*u);};
  let na=0,nb=0;const n=2000;for(let i=0;i<n;i++){na+=bs((i+.5)/n*a0)*a0/n;nb+=rs(a0+Lp+(i+.5)/n*c)*c/n;}
  return Object.freeze({...F,bs,rs,na,nb});}
export const FLEX=makeFlex();
export const LH=FLEX.L;                                       // 10.2 mm per side, 20.4 mm of display bends
// Reverse-bend angle δ grows as the phone closes; δc is solved so the closed display surfaces sit GAP apart.
export const GAP=.5;
const deltaShape=th=>(th/(Math.PI/2))**1.6;
// Curvature at arc length s ≥ 0 for half-turn th and reverse angle d (k > 0 turns the right side up toward the face).
export function curvature(s,th,d,{shape='drop',R=null,flex=FLEX}={}){
  if(shape==='u'){const r=R??uRadius();const L=r*th;return s<=L+1e-12&&th>0?1/r:0;}
  if(s<=flex.a0)return (th+d)*flex.bs(s)/flex.na;
  if(s<=flex.a0+flex.Lp)return 0;
  return -d*flex.rs(s)/flex.nb;
}
// Integrate the half curve. Returns points {s,x,y,a,k} (a = tangent angle) from s = 0 to s = L.
export function halfCurve(th,d,opts={}){
  if(opts.shape==='u'){const flex=opts.flex??FLEX,N=opts.N??flex.N,r=opts.R??uRadius(),La=r*th,pts=[];   // analytic: an arc, then straight
    for(let i=0;i<=N;i++){const sv=i/N*flex.L;if(sv<=La)pts.push({s:sv,x:r*Math.sin(sv/r),y:r*(1-Math.cos(sv/r)),a:sv/r,k:th>0?1/r:0});else{const t=sv-La;pts.push({s:sv,x:r*Math.sin(th)+t*Math.cos(th),y:r*(1-Math.cos(th))+t*Math.sin(th),a:th,k:0});}}
    return pts;}
  const flex=opts.flex??FLEX,N=opts.N??flex.N,ds=flex.L/N,pts=[{s:0,x:0,y:0,a:0,k:curvature(0,th,d,opts)}];let x=0,y=0,a=0;
  for(let i=0;i<N;i++){const s0=i*ds,s1=s0+ds,k0=curvature(s0,th,d,opts),k1=curvature(s1,th,d,opts),km=curvature(s0+ds/2,th,d,opts);
    const am=a+(5*k0+8*km-k1)/12*ds/2,a1=a+(k0+4*km+k1)/6*ds;     // Simpson for the angle
    x+=ds*(Math.cos(a)+4*Math.cos(am)+Math.cos(a1))/6;y+=ds*(Math.sin(a)+4*Math.sin(am)+Math.sin(a1))/6;a=a1;pts.push({s:s1,x,y,a,k:k1});}
  return pts;
}
const endX=(th,d,flex=FLEX)=>{const p=halfCurve(th,d,{flex});return p[p.length-1].x;};
export const NECK=GAP/2+STACK.tD/2;                          // mid-plane x of the glued edge when closed
export function solveDelta(flex=FLEX,neck=NECK){let lo=0,hi=1.2;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(endX(Math.PI/2,m,flex)>neck)lo=m;else hi=m;}return (lo+hi)/2;}
export const DELTA_C=solveDelta();
// U-shaped (pre-2023) hinge: a semicircle whose radius keeps the same minimum bend radius as the drop.
export const uRadius=()=>1/maxCurv(Math.PI/2,DELTA_C);
function maxCurv(th,d){let m=0;for(let i=0;i<=400;i++)m=Math.max(m,Math.abs(curvature(i/400*FLEX.L,th,d)));return m;}

// Opening angle α (deg): 180 = flat, 0 = closed. Half-turn th = (π − α)/2.
export const halfTurn=alphaDeg=>(180-alphaDeg)/2*DEG;
export function flexState(alphaDeg,{shape='drop',delta=null,flex=FLEX,utg=STACK.layers[1].t}={}){
  const th=halfTurn(alphaDeg),d=shape==='u'?0:(delta??DELTA_C)*deltaShape(th),pts=halfCurve(th,d,{shape,flex}),end=pts[pts.length-1];
  let kmax=0,kneg=0;for(const p of pts){kmax=Math.max(kmax,p.k);kneg=Math.min(kneg,p.k);}
  let wmax=0;for(const p of pts)wmax=Math.max(wmax,p.x);
  const Rmin=kmax>1e-9?1/kmax:Infinity;
  return {alpha:alphaDeg,th,d,pts,end,Rmin,Rrev:kneg<-1e-9?-1/kneg:Infinity,width:2*wmax,gap:2*(end.x-STACK.tD/2),strain:Number.isFinite(Rmin)?utgStrain(Rmin,utg):0};
}

// ---------------- the mechanism ----------------
// Swing arm pivot (right side; the left is its mirror): the point C that keeps the half's slide block on the arm's line
// at every angle (linear least squares over the whole travel). The arm turns with the half; the half slides along it.
export const SLIDE_V=-2.0;                                   // slide block sits 2 mm under the display mid-plane, in the half
function pivotFit(){const rows=[];for(let i=0;i<=90;i++){const st=flexState(180-i*2),a=st.end.a,P=st.end;rows.push({s:Math.sin(a),c:Math.cos(a),g:-Math.sin(a)*P.x+Math.cos(a)*P.y});}
  // minimise Σ (g + s·Cx − c·Cy − k)²  over Cx, Cy, k
  const M=[[0,0,0],[0,0,0],[0,0,0]],b=[0,0,0];for(const r of rows){const v=[r.s,-r.c,-1];for(let i=0;i<3;i++){b[i]-=v[i]*r.g;for(let j=0;j<3;j++)M[i][j]+=v[i]*v[j];}}
  const det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]),D=det(M);
  const sol=[0,1,2].map(i=>det(M.map((row,r)=>row.map((v,c)=>c===i?b[r]:v)))/D);return {x:sol[0],y:sol[1],k:sol[2]};}
export const PIVOT=Object.freeze(pivotFit());
// Where the half's slide block sits on its arm: u = distance along the arm, v = off the arm's line (ideally constant).
export function armSlide(alphaDeg){const st=flexState(alphaDeg),a=st.end.a,dx=st.end.x-PIVOT.x,dy=st.end.y-PIVOT.y;
  return {u:Math.cos(a)*dx+Math.sin(a)*dy,v:-Math.sin(a)*dx+Math.cos(a)*dy,a};}
// Four equal gears on one row: arm gear L, idler, idler, arm gear R (the “four drive shafts”). Pitch radius from the pivot.
export const GEAR=Object.freeze({r:PIVOT.x/3,teeth:9,y:PIVOT.y,x:[-PIVOT.x,-PIVOT.x/3,PIVOT.x/3,PIVOT.x]});
// Gear angles for half-turn th: alternate signs, so the two arms always mirror each other.
export const gearAngles=th=>[-th,th,-th,th];
// Hinge engines along the axis (z, mm from the middle) and the multi-rail supports between them.
export const ENGINES=Object.freeze([-58,58]),RAILS=Object.freeze([-30,0,30]),ENGINE_LEN=16;

// ---------------- cam detent and the torque you feel ----------------
// Each engine has a cam collar on each arm shaft pressed by a disc-spring stack. The cam face has a groove at flat
// (φ = 0) and at closed (φ = 90°) and a plateau in between: the plateau only rubs (friction holds any angle), the
// grooves' ramps push the hinge into flat or closed (the “snap”). Parameters 示意, sized to hold the upper half.
export const CAM=Object.freeze({F0:55,k:40,rise:.1,ramp:12*DEG,mu:.14,rm:2.1,n:4,rFace:1.8});
// Cam lift h(φ) in mm (0 in the grooves, rise on the plateau).
export function camLift(phi,c=CAM){const a=Math.abs(phi),b=Math.abs(Math.PI/2-phi);return c.rise*Math.min(smooth(0,c.ramp,a),smooth(0,c.ramp,b));}
const dLift=(phi,c=CAM)=>(camLift(phi+1e-5,c)-camLift(phi-1e-5,c))/2e-5;
// Torque on the hinge as a function of the opening angle (positive = pushes it open), N·mm, for the whole hinge.
export function hingeTorque(alphaDeg,c=CAM){const phi=halfTurn(alphaDeg),h=camLift(phi,c),F=c.F0+c.k*h;
  // the cam ramp turns axial spring force into torque about the shaft: τ = F·dh/dφ (per cam), pushing toward lower h.
  // φ grows as the phone closes, so −dh/dφ·F is a closing push when positive → opening torque = F·dh/dφ.
  const ramp=c.n*F*dLift(phi,c),friction=c.n*c.mu*F*c.rm;return {F,h,ramp,friction};}
// Gravity on the upper half when the lower half lies flat: τ = m g d cos(α) pulls it toward flat for α > 90°, closed below.
export const HALF=Object.freeze({m:PUBLIC.mass/2/1000,d:PUBLIC.Wclosed/2});
export const gravityTorque=alphaDeg=>HALF.m*G*HALF.d*Math.cos(alphaDeg*DEG);   // N·mm (kg·m/s²·mm)
// Does the upper half stay where you leave it? Net static torque (ramp + gravity, gravity sign: opening when cos < 0).
export function holds(alphaDeg,c=CAM){const t=hingeTorque(alphaDeg,c),g=-gravityTorque(alphaDeg),net=t.ramp+g;return {net,friction:t.friction,hold:Math.abs(net)<=t.friction,ramp:t.ramp,gravity:g};}
// The contiguous range around 90° where the upper half stays put (null if it does not even hold at 90°).
export function freeStopRange(c=CAM){if(!holds(90,c).hold)return null;let lo=90,hi=90;while(lo>.5&&holds(lo-.5,c).hold)lo-=.5;while(hi<179.5&&holds(hi+.5,c).hold)hi+=.5;return [lo,hi];}
// Force at the outer edge to start opening/closing at α (N): (friction ∓ net) / lever arm.
export function edgeForce(alphaDeg,c=CAM){const h=holds(alphaDeg,c),L=PUBLIC.Wclosed;return {open:Math.max(0,h.friction-h.net)/L,close:Math.max(0,h.friction+h.net)/L};}
export const TORQUE_PRESETS=Object.freeze({
  fold7:{F0:55,k:40,mu:.14,n:4,rise:.1,name:tr('本页默认')},weak:{F0:22,k:40,mu:.1,n:4,rise:.1,name:tr('弹簧太软')},
  stiff:{F0:120,k:40,mu:.2,n:4,rise:.1,name:tr('弹簧太硬')},worn:{F0:40,k:40,mu:.1,n:4,rise:.06,name:tr('磨损之后（示意）')}
});
// Life: folds per day → years to reach the test count.
export const lifeYears=(perDay,folds=PUBLIC.folds)=>folds/perDay/365;
export const testRate=()=>PUBLIC.folds/PUBLIC.foldDays;                          // folds per day in the test
export const testCycleS=()=>86400/testRate();

// ---------------- the phone body (layout 示意 around the published outline) ----------------
export const BODY=Object.freeze({
  half:PUBLIC.Wopen/2-LH,         // width of each rigid half beyond the flex region
  skin:.75,                       // the thin back lip that reaches under the wing plates
  lip:LH-PUBLIC.Tclosed/2-.35,    // how far that lip reaches toward the spine from the glued edge
  corner:5.2, frame:1.1, glass:.55, coverGlass:.5,
  cam:{x:PUBLIC.Wopen/2-LH-11,z:PUBLIC.H/2-26,w:11.5,l:40,h:1.6}
});
export const SPINE=Object.freeze({w:PUBLIC.Tclosed,depth:PUBLIC.Topen-STACK.tD/2,len:PUBLIC.H-1.2,wall:.6});
export const PLATE=Object.freeze({t:.3,center:3.0});         // wing plate thickness, half-width of the centre plate
// Pose of the right half for an opening angle (left mirrors it): glued edge position and angle.
export function halfPose(alphaDeg){const st=flexState(alphaDeg);return {x:st.end.x,y:st.end.y,a:st.end.a};}
// Wing plate pose: a straight stretch of the curve, offset to the back of the display.
export function wingPose(alphaDeg){const st=flexState(alphaDeg),i0=Math.round(FLEX.a0/FLEX.L*FLEX.N),i1=Math.round((FLEX.a0+FLEX.Lp)/FLEX.L*FLEX.N),p0=st.pts[i0],p1=st.pts[i1],a=p0.a,off=STACK.tD/2+PLATE.t/2;
  return {x:(p0.x+p1.x)/2+Math.sin(a)*off,y:(p0.y+p1.y)/2-Math.cos(a)*off,a,len:Math.hypot(p1.x-p0.x,p1.y-p0.y)};}

// ---------------- parts index ----------------
export const PHONE_KEYS=['display','plate','frame','cover','inside','back'],HINGE_KEYS=['spine','center','wings','arms','sync','cam'];
export const SYSTEMS={
  display:{n:'01',title:tr('8 英寸柔性屏'),tag:tr('有依据 · 层厚示意'),en:'FLEXIBLE MAIN DISPLAY',text:tr('打开后是一块 8.0 英寸、2184 × 1968 的折叠 OLED。最上层是超薄玻璃 UTG，Fold7 的比上一代厚 50%；整块屏比上一代薄了 39%。折痕那一段不粘在机身上，靠铰链托着弯成水滴形。'),basis:tr('尺寸、分辨率、UTG 厚 50%、屏幕薄 39% 按 Samsung；每层厚度为示意。')},
  plate:{n:'02',title:tr('钛合金支撑板'),tag:tr('有依据 · 镂空示意'),en:'TITANIUM PLATE',text:tr('屏幕背面贴着一块钛合金板：平的地方让屏幕不怕按，弯的那一段刻成细密的镂空格子，才弯得动。它取代了上一代的碳纤维，Samsung 说耐用度提升 64%。'),basis:tr('钛板取代碳纤维、耐用度 +64% 按 Samsung 新闻稿；格子形状为示意。')},
  frame:{n:'03',title:tr('装甲铝中框'),tag:tr('有依据'),en:'ADVANCED ARMOR ALUMINUM',text:tr('两半机身各有一圈铝合金中框，四个圆角，侧面平直。Samsung 叫它“高级装甲铝”，比上一代韧 10%。打开只有 4.2 mm 厚——比一根 USB-C 插头还薄。'),basis:tr('材料、+10% 按 Samsung；4.2 / 8.9 mm、143.2 × 158.4 mm 按规格表。')},
  cover:{n:'04',title:tr('6.5 英寸外屏'),tag:tr('有依据'),en:'COVER SCREEN',text:tr('合上时用的外屏：6.5 英寸、21:9、2520 × 1080，盖着 Gorilla Glass Ceramic 2。它在左半边的背面，打开后朝向桌面。'),basis:tr('尺寸、比例、分辨率、玻璃按 Samsung 与 Corning；位置按官方照片。')},
  inside:{n:'05',title:tr('主板与双电池'),tag:tr('有依据 · 布局示意'),en:'BOARDS + TWO CELLS',text:tr('两半里各有一块电池，合计 4,400 mAh；主板和 2 亿像素相机在右半边，两半之间靠穿过铰链的柔性排线连通。'),basis:tr('4,400 mAh 双电池按 Samsung 与 iFixit；主板与排线位置为示意。')},
  back:{n:'06',title:tr('背板与相机'),tag:tr('有依据'),en:'BACK GLASS + CAMERAS',text:tr('右半边背面是 Gorilla Glass Victus 2，左上角竖着一条三摄模组，主摄 2 亿像素——第一次出现在折叠屏上，模组比上一代小 18%。'),basis:tr('玻璃、200 MP、模组 −18% 按 Samsung；模组外形按官方照片。')},
  spine:{n:'07',title:tr('铰链盖与主轴座'),tag:tr('有依据 · 内部示意'),en:'HINGE COVER + SPINE',text:tr('合上时露在外面的那条“书脊”：装甲铝的铰链盖，宽度就是合起来的 8.9 mm。里面是固定所有零件的主轴座，两头各装一套铰链“引擎”。'),basis:tr('8.9 mm 在铰链处测量按 Samsung；主轴座结构为同类专利的通用设计（推测）。')},
  center:{n:'08',title:tr('中板'),tag:tr('推测'),en:'CENTRE PLATE',text:tr('屏幕正中间那一条下面的托板。合上时屏幕在这里弯得最急，中板托住“水滴”的底部。'),basis:tr('同类水滴铰链专利与拆解的通用结构；尺寸为示意。')},
  wings:{n:'09',title:tr('翼板与多轨道'),tag:tr('有依据 · 形状示意'),en:'WING PLATES + MULTI-RAIL',text:tr('左右两块翼板托着屏幕弯曲段的两侧。合上时它们比机身多转一点、向里收，把屏幕围成上窄下宽的水滴；弧形导轨让翼板沿圆弧滑动。Fold7 的翼板能开得更大，屏幕展开更平。'),basis:tr('“翼板开得更大”“多轨道结构分散应力”按 Samsung；导轨与翼板转角按 Partstech 水滴铰链专利（KR102812957B1）示意。')},
  arms:{n:'10',title:tr('摆臂与滑块'),tag:tr('推测 · 本页求解'),en:'SWING ARMS + SLIDERS',text:tr('摆臂绕主轴座里的轴转动，另一头插进机身里的滑块。机身转的同时沿摆臂滑动几毫米——这样两半机身才能绕着屏幕的弯曲段走，而不是绕一根固定的轴。'),basis:tr('摆臂 + 滑块结构见 Partstech 专利；转轴位置由本页按“滑块始终在摆臂上”最小二乘求出，不是 Samsung 图纸。')},
  sync:{n:'11',title:tr('同步齿轮'),tag:tr('推测'),en:'SYNC GEARS',text:tr('四个一样大的小齿轮排成一排：两头的连着摆臂，中间两个是惰轮。左边转多少，右边就反着转多少，所以无论从哪一边掰，两半都对称打开。'),basis:tr('“四根驱动轴”按 Samsung 对 Flex Hinge 的描述；齿轮同步为同类专利的通用做法；齿数与模数为示意。')},
  cam:{n:'12',title:tr('凸轮与碟簧'),tag:tr('推测 · 参数示意'),en:'CAM + DISC SPRINGS',text:tr('中间两根齿轮轴上套着凸轮，碟簧把它压紧。凸轮面中间是平台：只靠摩擦，停在哪个角度都行；两头是凹槽：快到全开或全合时会“咔”地被吸进去。'),basis:tr('凸轮 + 弹簧的悬停与定位为铰链通用设计（Partstech 专利中为板簧）；弹簧力、摩擦系数为示意。')}
};
// Exploded offsets (mm, in the phone frame: x across, y up from the display, z along the hinge).
export const EXPLODE={display:[0,46,0],plate:[0,30,0],frame:[0,0,0],cover:[-8,-30,0],inside:[0,15,0],back:[8,-30,0],
  spine:[0,-58,0],center:[0,-14,0],wings:[0,-24,0],arms:[0,-34,0],sync:[0,-44,0],cam:[0,-50,0]};

// ---------------- modes ----------------
export const MODES={
  fold:{title:tr('开合一次'),en:'FOLD',duration:20,cuts:[.1,.3,.46,.62,.8],
    phases:[tr('合上：8.9 mm，外屏朝你'),tr('打开：凸轮离开凹槽'),tr('90°：停在半空（Flex 模式）'),tr('继续打开，翼板放平'),tr('180°：“咔”一声展平，4.2 mm'),tr('再合上：屏幕弯回水滴')],
    text:tr('从合上到展平再合上：两半机身绕着屏幕的弯曲段对称转动，铰链里的摆臂、齿轮和凸轮跟着一起动。停在 90° 时不用扶，它自己就能立着。')},
  teardown:{title:tr('拆开整机'),en:'TEARDOWN',duration:16,cuts:[.12,.3,.48,.66,.82],
    phases:[tr('一台展开的 Fold7'),tr('柔性屏抬起'),tr('钛板、中框与外屏'),tr('主板、电池与背板'),tr('铰链模组拆开'),tr('全部部件')],
    text:tr('把一台展开的 Fold7 一层层拆开：柔性屏、钛合金支撑板、两半中框、外屏、主板与双电池、背板与相机，最后把铰链模组拆成铰链盖、中板、翼板、摆臂、同步齿轮和凸轮。点击部件看说明。')},
  mechanism:{title:tr('铰链怎么动'),en:'MECHANISM',duration:18,cuts:[.14,.34,.56,.78],
    phases:[tr('铰链引擎：去掉铰链盖'),tr('摆臂绕轴转，机身沿摆臂滑'),tr('四个齿轮：左右镜像'),tr('凸轮爬上平台，碟簧压紧'),tr('翼板收拢，围出水滴')],
    text:tr('剖开铰链盖看一套铰链引擎：两根摆臂绕主轴座里的轴转，机身沿摆臂滑动；四个齿轮让左右永远对称；凸轮和碟簧决定手感；翼板在最后收拢，把屏幕围成水滴。')},
  drop:{title:tr('水滴弯折'),en:'WATERDROP',duration:16,cuts:[.16,.4,.62,.82],
    phases:[tr('在正中间切一刀'),tr('合上：屏幕弯成水滴'),tr('颜色 = 弯得多急'),tr('对比：老式 U 形铰链'),tr('同样的弯曲半径，U 形要多留一道缝')],
    text:tr('沿屏幕正中切开，看屏幕的截面：弯曲段长度不变，底部弯成一个圆弧，两侧贴着翼板向里收，到顶端再反向弯回来——上窄下宽，像一滴水。和 2019–2022 年的 U 形铰链比：同样的弯曲半径，U 形要在两半之间留一道楔形缝。')},
  hover:{title:tr('悬停与手感'),en:'FREE STOP',duration:18,cuts:[.14,.34,.58,.8],
    phases:[tr('右半边贴在桌上'),tr('15° 以内：被吸向合上'),tr('平台上：摩擦托住重力'),tr('接近 180°：被吸向展平'),tr('松手：停住还是落下？')],
    text:tr('把右半边贴在桌上，抬起左半边：凸轮平台上的摩擦力矩大于重力力矩，它就停在原地；靠近全合或全开时，凹槽的斜坡把它“吸”进去。读数来自凸轮与重力模型。')},
  life:{title:tr('50 万次'),en:'500K FOLDS',duration:18,cuts:[.12,.32,.66,.86],
    phases:[tr('装上折叠试验机'),tr('一次开合约 2.2 秒'),tr('13 天，日夜不停'),tr('500,000 次：屏幕无损'),tr('换算：每天 100 次能用多少年')],
    text:tr('Bureau Veritas 在 25 °C 下把 Fold7 开合了 50 万次，用了 13 天，屏幕没有损坏——上一代的说法是 20 万次。这里把试验机的计数器快进给你看。')},
  compare:{title:tr('七代变薄'),en:'COMPARE',duration:16,cuts:[.3,.62,.8],
    phases:[tr('七代 Fold，合上的厚度'),tr('U 形铰链：两半之间一道楔形缝'),tr('2023 起：水滴铰链，缝没了'),tr('17.1 → 8.9 mm：薄了 48%')],
    text:tr('从 2019 年的 Galaxy Fold 到 2025 年的 Fold7，按同一比例把合上后的机身截面排成一排：前四代是 U 形铰链，两半之间合不拢；2023 年起换成水滴铰链，屏幕弯进铰链里，两半能贴紧。')}
};
export const MODE_KEYS=Object.keys(MODES);

// Opening angle through the fold demo (deg).
export function foldAlpha(p){
  if(p<.1)return 0;if(p<.3)return 90*smooth(.12,.3,p);if(p<.46)return 90;if(p<.62)return lerp(90,170,smooth(.46,.62,p));
  if(p<.8)return lerp(170,180,smooth(.62,.68,p));return 180*(1-smooth(.82,.98,p));
}
const hoverKeys=[[0,0],[.14,0],[.2,14],[.3,6],[.36,6],[.44,60],[.5,110],[.58,140],[.64,168],[.72,176],[.8,180],[.86,120],[1,120]];
export function hoverAlpha(p){let i=0;while(i<hoverKeys.length-2&&p>=hoverKeys[i+1][0])i++;const a=hoverKeys[i],b=hoverKeys[i+1];return lerp(a[1],b[1],smooth(a[0],b[0],p));}
// In “life” the rig runs at an accelerating rate; count is the folds done at progress p.
export function lifeCount(p){if(p<.12)return 0;if(p<.32)return Math.floor((p-.12)/.2*4);const u=smooth(.32,.86,p);return Math.min(PUBLIC.folds,Math.floor(4+(PUBLIC.folds-4)*u**3));}
export function lifeAlpha(p,count){if(p<.12)return 180;if(p<.32){const u=(p-.12)/.2*4;return 180-180*Math.sin(Math.PI*frac(u))**2;}
  if(p<.86){const ph=frac(count/7);return 180-180*Math.sin(Math.PI*ph)**2;}return 180;}

export function sample(mode,p){
  p=clamp(p);const m=MODES[mode],t=p*m.duration,phase=phaseAt(p,m.cuts),s={mode,p,t,phase};
  if(mode==='fold'){const alpha=foldAlpha(p),h=holds(alpha),st=flexState(alpha);return {...s,alpha,Rmin:st.Rmin,gap:st.gap,thick:thicknessAt(alpha),torque:hingeTorque(alpha),hold:h.hold};}
  if(mode==='teardown'){const lift=smooth(.12,.26,p),mid=smooth(.3,.44,p),low=smooth(.48,.62,p),hinge=smooth(.66,.8,p);return {...s,alpha:180,lift,mid,low,hinge,labels:smooth(.84,.94,p),explode:Math.max(lift,mid,low,hinge)};}
  if(mode==='mechanism'){const alpha=180-180*(smooth(.16,.34,p)*.5+smooth(.36,.56,p)*.25+smooth(.58,.78,p)*.25)+0*(1-smooth(.82,1,p));const sl=armSlide(alpha);
    return {...s,alpha,slide:sl.u,cut:smooth(0,.1,p),gears:gearAngles(halfTurn(alpha)),lift:camLift(halfTurn(alpha)),wing:wingPose(alpha).a};}
  if(mode==='drop'){const alpha=180-180*smooth(.16,.38,p),st=flexState(alpha);return {...s,alpha,cut:smooth(0,.12,p),heat:smooth(.4,.5,p),ghost:smooth(.62,.72,p),Rmin:st.Rmin,Rrev:st.Rrev,width:st.width,gap:st.gap,strain:st.strain};}
  if(mode==='hover'){const alpha=hoverAlpha(p),h=holds(alpha),e=edgeForce(alpha);return {...s,alpha,...h,edgeOpen:e.open,edgeClose:e.close,gravityMax:HALF.m*G*HALF.d};}
  if(mode==='life'){const count=lifeCount(p),alpha=lifeAlpha(p,count);return {...s,alpha,count,days:count/testRate(),rig:smooth(0,.1,p)};}
  return {...s,rise:smooth(0,.25,p),gapShow:smooth(.32,.45,p)*(1-smooth(.62,.7,p)),drop:smooth(.62,.75,p),bars:smooth(.8,.92,p)};
}
// Thickness across the closed phone at the spine and at the outer edge for opening angle α (U hinge: wedge gap).
export function thicknessAt(alphaDeg){return alphaDeg<1?PUBLIC.Tclosed:PUBLIC.Topen;}
// Closed thickness of a U-shaped hinge with the same body and min radius: the halves must sit 2R apart at the spine.
export function uClosed(R=uRadius()){return 2*(R+STACK.tD/2)+2*(PUBLIC.Topen-STACK.tD);}

// Bend-lab presets (the lab keeps the 20.4 mm flex length; a0 = bottom arc, δ = reverse bend, UTG in µm).
export const BEND_PRESETS=Object.freeze({
  fold7:{shape:'drop',alpha:0,a0:FLEX.a0,delta:+(DELTA_C/DEG).toFixed(1),utg:45,name:'Fold7'},
  half:{shape:'drop',alpha:90,a0:FLEX.a0,delta:+(DELTA_C/DEG).toFixed(1),utg:45,name:tr('半开 90°')},
  u:{shape:'u',alpha:0,a0:FLEX.a0,delta:0,utg:45,name:tr('U 形铰链')},
  tight:{shape:'drop',alpha:0,a0:2.4,delta:+(DELTA_C/DEG).toFixed(1),utg:45,name:tr('弯得太急')},
  nodrop:{shape:'drop',alpha:0,a0:FLEX.a0,delta:0,utg:45,name:tr('没有反向弯')},
  thin:{shape:'drop',alpha:0,a0:2.4,delta:+(DELTA_C/DEG).toFixed(1),utg:30,name:tr('换回 30 µm UTG')}
});

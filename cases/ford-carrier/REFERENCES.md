# 福特号航空母舰 · 参考资料

查阅日期：2026-10-22。照片和视频只作建模参考，没有嵌入页面。

## 资料来源

| # | 来源 | 用到的内容 |
|---|---|---|
| 1 | [Wikipedia: USS Gerald R. Ford (CVN-78)](https://en.wikipedia.org/wiki/USS_Gerald_R._Ford) | 337 m、水线宽 41 m、甲板宽 78 m、吃水 12 m、高 76 m、约 10 万吨、25 层甲板、舰员 4,539；岛后移 140 ft、高 20 ft、外移 3 ft；SPY-3/SPY-4；2 × ESSM、2 × RAM、3 × 密集阵；开工、下水、服役日期；2023 年部署 239 天、10,396 架次、83,476 海里 |
| 2 | [Wikipedia: Gerald R. Ford-class](https://en.wikipedia.org/wiki/Gerald_R._Ford-class_aircraft_carrier) | 160 / 270 架次每天（尼米兹级 120 / 240）；舰员约 2,600；单舰 129.98 亿美元；后续舰与 SPY-6(V)3；“电力约 3 倍”；飞行甲板 333 m |
| 3 | [Wikipedia: EMALS](https://en.wikipedia.org/wiki/Electromagnetic_Aircraft_Launch_System) | 直线感应电机 300 ft（91 m）；45 t 到 130 kn；4 台盘式交流发电机各 121 MJ；最大弹射时 6,400 → 5,205 rpm；45 s 回充；只给滑块附近线圈通电；蒸汽约 95 MJ、610 kg；DOT&E 可靠性 |
| 4 | [Wikipedia: Advanced Arresting Gear](https://en.wikipedia.org/wiki/Advanced_Arresting_Gear) | 水涡轮（twister）+ 大型感应电机；可调阻力；2017-07-28 首次拦阻着舰 |
| 5 | [GA-EMS: AAG 高频次测试](https://www.ga.com/general-atomics-advanced-arresting-gear-system-completes-critical-high-cycle-testing)、[Naval News: 3000 次](https://www.navalnews.com/naval-news/2020/06/emals-aag-systems-achieves-3000-aircraft-launch-and-recovery-milestone-aboard-cvn-78/) | 舰上 3 套 AAG、3 根索；2020-05-19 单日 167 次弹射与回收 |
| 6 | [Wikipedia: A1B reactor](https://en.wikipedia.org/wiki/A1B_reactor) | 2 座、贝克特尔；单堆约 700 MWt、两堆约 35 万轴马力（估算） |
| 7 | [TWZ: 为什么福特级的岛这么靠后](https://www.twz.com/sea/why-the-ford-class-carriers-island-superstructure-is-located-so-far-back) | 3 部升降机：右舷 2 部都在岛前，左舷 1 部；尼米兹级右舷 3 部（1 部在岛后）+ 左舷 1 部；甲板约 5 英亩 vs 4.5 英亩 |
| 8 | [strasam.org 升降机对比](https://strasam.org/en/defense/naval-weapons-and-systems/vertical-logistics-on-floating-fortresses-the-elevator-systems-of-nimitz-and-ford-class-aircraft-carriers-4178)、[UK Defence Journal](https://ukdefencejournal.org.uk/fifth-advanced-weapons-elevator-certified-aboard-uss-gerald-r-ford/) | 平台 85 × 52 ft；11 部武器升降机（下段 7、上段 4）、24,000 lb、150 ft/min，旧式 10,500 lb、100 ft/min；直线电机驱动 |
| 9 | [Naval Technology: Ford class](https://www.naval-technology.com/projects/gerald-r-ford-class/)、19FortyFive | 电力：尼米兹级约 64 MWe，福特号约 3 倍（来源之间绝对值不一） |
| 10 | [USNI News 2026-08-24](https://news.usni.org/2026/08/24/uss-gerald-r-ford-sortie-test-exceeded-nimitz-class-performance-says-cno-caudle) | 2026 年 2 月压力测试：出动率为尼米兹级的 120%–130%（无细节） |
| 11 | 机型资料（Boeing、Lockheed Martin、Northrop Grumman 产品页与 Wikipedia） | F/A-18E、EA-18G、F-35C、E-2D、MH-60 的长度、翼展、折叠翼展、空重、最大起飞重量 |

## 数字冲突与取值

- **甲板宽**：Wikipedia 舰条目写 256 ft（78 m），级条目正文写 252 ft（77 m）。取 78 m。
- **发电量**：一说约 200 MWe（约 1,200 MWt 中拿出），一说每堆 300 MWe。只采用“约尼米兹级 3 倍”，绝对值取 64 × 3 ≈ 192 MW，页面标注“来源数字不一”。
- **EMALS 储能**：Wikipedia 的 4 × 121 MJ 与“最大弹射 6400→5205 rpm”放在一起，算出最大一次抽走约 164 MJ；参考弹射（45 t、130 kn）的动能约 101 MJ，由此反推链路效率约 61%。舰上实际储能机组台数与分组未查到，本页按“每部弹射器 4 台”建模（共 16 台），属示意。
- **航速**：只公开“30 kn 以上”。功率曲线上限取 31 kn。

## 实物外观参考

主要参照：美国海军 DVIDS 与 Wikimedia Commons 上的福特号航拍（2017 年试航、2023 年地中海、2025 年北海）、TWZ 文中的福特号与尼米兹级岛对比照片、亨廷顿·英格尔斯纽波特纽斯船厂的建造照片。

| 部件 | 实拍看到的 | 模型怎么做 |
|---|---|---|
| 舰体 | 海军灰（Haze Gray）上部、水线黑色带、水下红色防污漆；上部舷侧较直，飞行甲板大幅外伸 | 三段配色的放样舰体；主甲板以上竖直舷墙；甲板板块外伸，下有斜撑 |
| 飞行甲板 | 深灰防滑面；白色虚线降落区、红白相间的尾端斜坡；舰艏与舰尾白色大号“78” | 画布绘制的标线贴图：降落区边线、中心虚线、尾端红白条、犯规线、弹射道编号、升降机黄色虚框、两端“78” |
| 岛 | 比尼米兹级短、靠后；上部收窄、侧壁有倾角；三面各一大一小两块八角平板雷达；顶部一根封闭的锥形主桅；侧面白色“78” | 三段棱台；上段为指向舰尾的五边形，前、左后、右后三面各装 SPY-4 + SPY-3；锥形主桅、两个球形天线罩；“78”贴花 |
| 升降机 | 右舷岛前两部、左舷后部一部，舷边式，平台外缘有栏杆 | 26 × 16 m 平台嵌入甲板缺口，可升降到机库甲板；舷墙开门洞 |
| 弹射道 | 舰艏 2 条近乎平行，斜角甲板 2 条；每条起点后有可升起的偏流板 | 4 条 91 m 弹射槽与滑块；偏流板按动作升起 |
| 自卫武器 | 甲板四角舷台上的 Mk 29 箱形发射架、Mk 49 拉姆发射架、白色“R2-D2”密集阵 | 三种发射装置的简化外形，放在舷台上（位置示意） |
| 舰载机 | 超级大黄蜂、F-35C、咆哮者、E-2D、MH-60；停放时机翼折起 | 按公开尺寸代码建模；停放折翼，弹射与着舰时展开 |

照片上的比例测量：以甲板宽 78 m 为比例尺，量得岛长约为甲板宽的 0.36（约 28 m）、宽约 9 m，岛前缘在舰艉起约 90 m 处；岛顶（主桅底）约高出甲板 21 m。这些尺寸写进 `data.js` 的 `ISLAND`，标为估算。

## 没查到、用通用设计补上的

- 水下线型、球鼻艏（未建）、各层甲板高度、舱室与水密隔舱位置。
- 反应堆舱、主机舱、弹药库、武器升降机井、EMALS 储能间、AAG 机舱的具体位置。
- 拦阻索间距、滑跑距离、各机型进近与起飞速度。
- 蒸汽弹射与 Mk 7 的力曲线形状（只表达“先猛后弱”“中段有峰”）。
- 甲板调度节奏（每部弹射器 58 s 一个循环）。
- 尼米兹级的模型（同一线型，换岛位置、升降机与拦阻索数量）。

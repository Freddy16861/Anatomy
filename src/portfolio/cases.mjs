// Add a case here and give it an independent directory under cases/<id>/.
// Paths are project-relative; the build supplies shared branding and offline assets.
// Home page groups, in display order. Each case's `group` must be one of these ids;
// `category` stays as the finer label shown on its card.
export const categories = [
  { id: 'space', name: '航天' },
  { id: 'transport', name: '交通与重型工程' },
  { id: 'energy', name: '能源' },
  { id: 'compute', name: '芯片与计算' },
  { id: 'ai', name: 'AI' },
  { id: 'robots', name: '机器人' },
  { id: 'medical', name: '医疗' },
  { id: 'consumer', name: '消费电子' }
];

export const cases = [{
  id: 'roadster', group: 'transport', title: 'Roadster', subtitle: '速度之下，结构之中。',
  category: '交通工具', year: '2026', number: '001',
  description: '从完整车身进入内部系统，探索电池、动力、吸附与冷气推进。拆开它，换个角度，再看一次。',
  tags: ['旋转观察', '分层拆解', '四种动态实验'],
  cover: 'cases/roadster/assets/cover.webp',
  coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/roadster/src/main.js', css: 'cases/roadster/src/style.css',
  template: 'cases/roadster/index.template.html',
  check: 'cases/roadster/tests/check.mjs', qa: 'cases/roadster/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'world-model', group: 'ai', title: '世界模型 · Waymo', subtitle: '先在脑子里，把路口演一遍。', headerTag: '传感器、融合、预测与世界模型',
  category: 'AI 原理', year: '2026', number: '002',
  description: 'Waymo 第六代无人车 Ojai：13 个相机、4 个激光雷达、6 个雷达怎样看见路口，基础模型怎样融合、预测每个人的 8 秒未来，世界模型怎样把雪天、大象和“如果不让行”先演一遍。再和 DreamerV3、Genie、V-JEPA 2 对照。',
  tags: ['实拍还原的 Ojai', '实时点云与 CEM 规划', '世界模型三种控制'],
  cover: 'cases/world-model/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/world-model/src/main.js', css: 'cases/world-model/src/style.css',
  template: 'cases/world-model/index.template.html',
  check: 'cases/world-model/tests/check.mjs', qa: 'cases/world-model/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'world-model-v1', group: 'ai', kind: 'anatomy', title: '世界模型 · 小推版', subtitle: '先在脑子里，演一遍。', headerTag: '原理研究 · 初版',
  category: 'AI 原理', year: '2026', number: '002·初版',
  description: '背答案的机器人，一放挡板就接不住球；脑子里有“小世界”的小推，先演一遍再动手。六步看懂什么是世界模型。',
  tags: ['六步讲解', '真实物理', '给小白的 AI 原理'],
  cover: 'cases/world-model-v1/assets/cover.png', coverTone: 'light', coverAlt: '交互原理图预览',
  previewTag: '交互原理图', previewHint: 'REMEMBER · CHANGE · IMAGINE',
  coverWidth: 3840, coverHeight: 1800,
  figure: 'cases/world-model-v1/figure.mjs', css: 'cases/world-model-v1/src/style.css',
  template: 'cases/world-model-v1/index.template.html',
  check: 'cases/world-model-v1/tests/check.mjs', qa: 'cases/world-model-v1/tests/qa.mjs'
}, {
  id: 'jwst', group: 'space', title: '韦伯望远镜', subtitle: '折起来发射，在 L2 展开。', headerTag: '结构与原理研究',
  category: '航天器', year: '2026', number: '003',
  description: '18 块金色镜片、五层遮阳罩与 14 天展开。看光怎样走进仪器、两面温差怎样形成、18 个星像怎样合成一个。',
  tags: ['展开时间线', '实时光学计算', '六个实验'],
  cover: 'cases/jwst/assets/cover.webp',
  coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/jwst/src/main.js', css: 'cases/jwst/src/style.css',
  template: 'cases/jwst/index.template.html',
  check: 'cases/jwst/tests/check.mjs', qa: 'cases/jwst/tests/qa.mjs'
}, {
  id: 'starship-v3', group: 'space', title: '星舰 V3', subtitle: '为远行而造。', headerTag: '实船外观与推进原理',
  category: '航天器', year: '2026', number: '004',
  description: '从钢壳反光到实体隔热瓦，走近星舰 V3。旋转观察、结构剖视、六台猛禽与再入翻转，按公开资料重建。',
  tags: ['写实 3D', '四种观察方式', '实拍参考'],
  cover: 'cases/starship-v3/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/starship-v3/src/main.js', css: 'cases/starship-v3/src/style.css',
  template: 'cases/starship-v3/index.template.html',
  check: 'cases/starship-v3/tests/check.mjs', qa: 'cases/starship-v3/tests/qa.mjs',
  defines: {
    __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' }
  }
}, {
  id: 'starlink', group: 'space', title: '星链', subtitle: '头顶 550 公里的网线。', headerTag: '卫星结构与网络原理',
  category: '航天器', year: '2026', number: '005',
  description: '一颗会展开翅膀的平板卫星，1584 颗组成的轨道壳层，和从你家屋顶出发的信号。拆开卫星，再算一算低轨为什么快。',
  tags: ['爆炸拆解', '星座轨道', '实时延迟计算'],
  cover: 'cases/starlink/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/starlink/src/main.js', css: 'cases/starlink/src/style.css',
  template: 'cases/starlink/index.template.html',
  check: 'cases/starlink/tests/check.mjs', qa: 'cases/starlink/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'boring-tbm', group: 'transport', title: '无聊公司 Prufrock 盾构机', subtitle: '一边挖，一边砌墙。', headerTag: '盾构结构与掘进原理',
  category: '工程机械', year: '2026', number: '006',
  description: '马斯克无聊公司的自研盾构。拆开刀盘、油缸与拼装机，看它怎样边挖边拼管片、从路面直接钻进地下，再和传统盾构比一比大小。',
  tags: ['爆炸拆解', '剖视掘进循环', '钻入钻出动画'],
  cover: 'cases/boring-tbm/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/boring-tbm/src/main.js', css: 'cases/boring-tbm/src/style.css',
  template: 'cases/boring-tbm/index.template.html',
  check: 'cases/boring-tbm/tests/check.mjs', qa: 'cases/boring-tbm/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'optimus', group: 'robots', title: 'Optimus 人形机器人', subtitle: '28 块肌肉，一副会走路的骨架。', headerTag: '执行器、平衡与灵巧手',
  category: '机器人', year: '2026', number: '007',
  description: '拆开外壳看 28 个关节执行器怎么转、怎么推；看它像倒立摆一样一步步走、蹲下搬起箱子，再用一根腱绳握住一只罐子。',
  tags: ['爆炸拆解', '实时平衡计算', '分步讲解'],
  cover: 'cases/optimus/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/optimus/src/main.js', css: 'cases/optimus/src/style.css',
  template: 'cases/optimus/index.template.html',
  check: 'cases/optimus/tests/check.mjs', qa: 'cases/optimus/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'megapack', group: 'energy', title: 'Tesla Megapack 储能柜', subtitle: '把中午的太阳，存到晚上用。', headerTag: '电网储能结构与原理',
  category: '能源设备', year: '2026', number: '008',
  description: '8.8 米长的白柜子里装着 8,064 颗电芯。打开十扇门、拆开模组，看它怎样充放电、怎样散热、怎样挡住热失控，再看一座储能站怎样帮电网撑过傍晚高峰。',
  tags: ['爆炸拆解', '实时热管理计算', '电网一天'],
  cover: 'cases/megapack/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/megapack/src/main.js', css: 'cases/megapack/src/style.css',
  template: 'cases/megapack/index.template.html',
  check: 'cases/megapack/tests/check.mjs', qa: 'cases/megapack/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'neuralink', group: 'medical', title: 'Neuralink 脑机接口', subtitle: '把“想动”，变成光标。', headerTag: '植入体、手术机器人与解码',
  category: '脑机接口', year: '2026', number: '009',
  description: '拆开硬币大小的 N1 植入体，看 R1 机器人把 64 根比头发细的电极线一根根插进运动皮层，再看上千个神经元的尖峰怎样被解码成光标。',
  tags: ['爆炸拆解', '机器人植入手术', '实时解码计算'],
  cover: 'cases/neuralink/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/neuralink/src/main.js', css: 'cases/neuralink/src/style.css',
  template: 'cases/neuralink/index.template.html',
  check: 'cases/neuralink/tests/check.mjs', qa: 'cases/neuralink/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'raptor3', group: 'space', title: '猛禽 3 发动机', subtitle: '把管子都藏进身体里。', headerTag: '全流量循环与喷管原理',
  category: '火箭发动机', year: '2026', number: '010',
  description: 'SpaceX 星舰的心脏。拆开涡轮泵、预燃室和再生冷却喷管，看液氧和甲烷怎样走完全流量分级燃烧循环，再把它点着、带上 100 km 高空，和前两代比一比。',
  tags: ['爆炸拆解', '全流量循环动画', '实时喷管计算'],
  cover: 'cases/raptor3/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/raptor3/src/main.js', css: 'cases/raptor3/src/style.css',
  template: 'cases/raptor3/index.template.html',
  check: 'cases/raptor3/tests/check.mjs', qa: 'cases/raptor3/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'asml-euv', group: 'compute', title: 'ASML EUV 光刻机', subtitle: '把锡滴打成光，把光缩成线。', headerTag: '光源、光路与扫描曝光',
  category: '半导体设备', year: '2026', number: '011',
  description: '每秒 5 万颗锡滴被激光打成等离子体，13.5 纳米的光经过 11 面镜子，把电路缩印到晶圆上。打开柜门、拆开光源与物镜，看一片晶圆怎样在 16 秒里曝光 96 次。',
  tags: ['爆炸拆解', '光路与光源慢放', '实时产能与分辨率计算'],
  cover: 'cases/asml-euv/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/asml-euv/src/main.js', css: 'cases/asml-euv/src/style.css',
  template: 'cases/asml-euv/index.template.html',
  check: 'cases/asml-euv/tests/check.mjs', qa: 'cases/asml-euv/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'nvidia-rubin', group: 'compute', title: 'NVIDIA Rubin GPU', subtitle: '两颗芯片拼一颗，八摞显存围一圈。', headerTag: '封装、显存与算力原理',
  category: '芯片', year: '2026', number: '012',
  description: '英伟达最新的数据中心旗舰。掀开冷板、拆开 12 颗芯片，剖开 HBM4 的 12 层 DRAM，跟着权重从显存走进张量核心，再算一算一个词要读多少显存、一颗 GPU 要多少温水。',
  tags: ['爆炸拆解与剖视', '数据流动画', '实时推理与液冷计算'],
  cover: 'cases/nvidia-rubin/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/nvidia-rubin/src/main.js', css: 'cases/nvidia-rubin/src/style.css',
  template: 'cases/nvidia-rubin/index.template.html',
  check: 'cases/nvidia-rubin/tests/check.mjs', qa: 'cases/nvidia-rubin/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'ford-carrier', group: 'transport', title: '福特号航空母舰', subtitle: '把蒸汽换成电，把岛往后挪。', headerTag: '电磁弹射、拦阻与核动力',
  category: '舰船', year: '2026', number: '013',
  description: '337 米长、10 万吨的 USS Gerald R. Ford（CVN-78）。剖开机库与反应堆舱，看直线电机把战机推上天、水涡轮把它拉停，再跟着一个甲板循环走一遍。',
  tags: ['剖视与拆解', '电磁弹射与拦阻计算', '甲板调度动画'],
  cover: 'cases/ford-carrier/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/ford-carrier/src/main.js', css: 'cases/ford-carrier/src/style.css',
  template: 'cases/ford-carrier/index.template.html',
  check: 'cases/ford-carrier/tests/check.mjs', qa: 'cases/ford-carrier/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'f22-raptor', group: 'transport', title: 'F-22 猛禽战斗机', subtitle: '不开加力也能超音速，雷达上只有一粒沙。', headerTag: '隐身、超音速巡航与推力矢量',
  category: '战斗机', year: '2026', number: '021',
  description: '18.9 米长、两台 F119 的第五代战斗机。剖开 S 形进气道和发动机，看喷口上下偏转把机头抬到 60°，弹舱门折叠打开放出导弹，再让一部雷达绕着它转一圈。',
  tags: ['剖视与拆解', '超巡与推力矢量计算', '弹舱发射与雷达回波'],
  cover: 'cases/f22-raptor/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/f22-raptor/src/main.js', css: 'cases/f22-raptor/src/style.css',
  template: 'cases/f22-raptor/index.template.html',
  check: 'cases/f22-raptor/tests/check.mjs', qa: 'cases/f22-raptor/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'quantum-willow', group: 'compute', title: 'Willow 量子计算机', subtitle: '最热闹的计算，发生在最冷的地方。', headerTag: '低温、控制与纠错原理',
  category: '量子计算', year: '2026', number: '014',
  description: 'Google 的 105 比特超导量子计算机。降下五层屏蔽罩，看金色“吊灯”一层比一层冷到 10 mK；跟着微波脉冲穿过衰减器，翻转一个量子比特，再看表面码怎样把错误越纠越少。',
  tags: ['稀释制冷机拆解', '降温与信号链计算', '拉比振荡与表面码实验'],
  cover: 'cases/quantum-willow/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/quantum-willow/src/main.js', css: 'cases/quantum-willow/src/style.css',
  template: 'cases/quantum-willow/index.template.html',
  check: 'cases/quantum-willow/tests/check.mjs', qa: 'cases/quantum-willow/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'wendelstein-7x', group: 'energy', title: 'Wendelstein 7-X', subtitle: '把磁场拧一下，就不用在等离子体里通电流。', headerTag: '磁笼、加热与偏滤器',
  category: '核聚变', year: '2026', number: '015',
  description: '德国的世界最大仿星器。剖开布满端口的外真空罐，看 70 个超导线圈拧成的磁笼托住一团扭着走的等离子体；跟着 140 GHz 微波点亮一次放电，再看热量怎样顺着磁岛流到偏滤器。',
  tags: ['真实等离子体外形', '毕奥–萨伐尔磁场计算', '放电与偏滤器实验'],
  cover: 'cases/wendelstein-7x/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/wendelstein-7x/src/main.js', css: 'cases/wendelstein-7x/src/style.css',
  template: 'cases/wendelstein-7x/index.template.html',
  check: 'cases/wendelstein-7x/tests/check.mjs', qa: 'cases/wendelstein-7x/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'meta-display', group: 'consumer', title: 'Meta Ray-Ban Display', subtitle: '把屏幕藏进镜片，把鼠标戴在手腕上。', headerTag: '波导显示与肌电腕带',
  category: '可穿戴设备', year: '2026', number: '016',
  description: '69 克的眼镜里藏着一台光机和一片会“分光”的玻璃，手腕上一圈电极读出手指还没动时肌肉里的电。拆开眼镜和腕带，跟着光走进眼睛，再用五个手势操作右眼里的小屏。',
  tags: ['爆炸拆解与剖视', '波导光路与亮度计算', '肌电解码实验'],
  cover: 'cases/meta-display/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/meta-display/src/main.js', css: 'cases/meta-display/src/style.css',
  template: 'cases/meta-display/index.template.html',
  check: 'cases/meta-display/tests/check.mjs', qa: 'cases/meta-display/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'davinci-5', group: 'medical', title: '达芬奇 5 手术机器人', subtitle: '医生的手在几米外，钳子尖在病人肚子里。', headerTag: '远心点、腕式器械与力反馈',
  category: '手术机器人', year: '2026', number: '017',
  description: 'Intuitive 最新一代 da Vinci 5。推车开到床边、四条机械臂对准腹壁上的小孔，拆开推车和 8 毫米的 EndoWrist 手腕，看平行四边形怎样让切口纹丝不动、手抖怎样被滤掉，再钻进腹腔看一针缝合里的力怎样送回医生手上。',
  tags: ['手术室与爆炸拆解', '远心点与手腕钢缆', '缩放、力反馈与气腹实验'],
  cover: 'cases/davinci-5/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/davinci-5/src/main.js', css: 'cases/davinci-5/src/style.css',
  template: 'cases/davinci-5/index.template.html',
  check: 'cases/davinci-5/tests/check.mjs', qa: 'cases/davinci-5/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'ecmo', group: 'medical', title: 'ECMO 体外膜肺氧合', subtitle: '把心和肺，暂时搬到床边。', headerTag: '离心泵、膜肺与插管',
  category: '医疗设备', year: '2026', number: '018',
  description: 'ICU 里那台“人工心肺”：Getinge Cardiohelp 和手掌大的 HLS 膜肺模块。拆开主机和模块，跟着一口暗红的血从大腿出去、穿过 1.8 m² 的中空纤维、从脖子回来，再看 VV 的再循环、VA 的南北综合征和一次完整的插管上机。',
  tags: ['床旁运行与爆炸拆解', '泵曲线与膜肺气体交换', 'VV / VA 与插管上机'],
  cover: 'cases/ecmo/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/ecmo/src/main.js', css: 'cases/ecmo/src/style.css',
  template: 'cases/ecmo/index.template.html',
  check: 'cases/ecmo/tests/check.mjs', qa: 'cases/ecmo/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'mri-vida', group: 'medical', title: '核磁共振 MRI', subtitle: '让身体里的氢原子，唱一首 123 MHz 的歌。', headerTag: '超导磁体、梯度与射频',
  category: '医疗设备', year: '2026', number: '019',
  description: 'Siemens Healthineers MAGNETOM Vida 3 T。拆开一层套一层的“保温瓶”，看 4.2 K 液氦里的超导线圈、会咚咚作响的梯度线圈和 16 根铜条的射频鸟笼；跟着一次头部扫描，看氢核被推倒又立起来、回波填满 k 空间、傅里叶变换出一张脑切面，再看磁场为什么能把钢瓶吸进孔洞。',
  tags: ['扫描全过程与爆炸拆解', '真实 FFT 的 k 空间实验', '对比度、杂散磁场与安全'],
  cover: 'cases/mri-vida/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/mri-vida/src/main.js', css: 'cases/mri-vida/src/style.css',
  template: 'cases/mri-vida/index.template.html',
  check: 'cases/mri-vida/tests/check.mjs', qa: 'cases/mri-vida/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'fold7-hinge', group: 'consumer', title: '折叠屏铰链', subtitle: '一块玻璃屏，对折五十万次。', headerTag: '水滴铰链、悬停与耐久',
  category: '消费电子', year: '2026', number: '020',
  description: 'Samsung Galaxy Z Fold7 和它的 Armor FlexHinge。拆开 4.2 毫米的机身和铰链引擎，看两半机身怎样绕着屏幕的弯曲段转动、翼板怎样把屏幕围成一滴水、凸轮和碟簧怎样让它停在半空，再看试验机怎样 13 天开合 50 万次，和七代 Fold 怎样从 17.1 毫米薄到 8.9 毫米。',
  tags: ['开合与爆炸拆解', '水滴截面与弯曲实验', '悬停力矩与 50 万次'],
  cover: 'cases/fold7-hinge/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/fold7-hinge/src/main.js', css: 'cases/fold7-hinge/src/style.css',
  template: 'cases/fold7-hinge/index.template.html',
  check: 'cases/fold7-hinge/tests/check.mjs', qa: 'cases/fold7-hinge/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'lvad', group: 'medical', title: '人工心脏 LVAD', subtitle: '一颗 200 克的泵，悬在磁场里替心脏干活。', headerTag: '磁悬浮离心泵、人工脉动与体外供电',
  category: '医疗设备', year: '2026', number: '022',
  description: 'Abbott HeartMate 3 左心室辅助装置。看它怎样坐在左心室心尖、用人工血管接上主动脉；拆开 200 克的钛泵，剖开看血从中间进、被悬浮的转子甩出去；颠一下看磁悬浮怎样几十毫秒内回中，再看每 2 秒一次的人工脉动、腰间的控制器和两块电池，以及四代泵同比例对比。',
  tags: ['植入位置与爆炸拆解', 'H-Q 曲线与心脏 + 泵实验', '磁悬浮与人工脉动'],
  cover: 'cases/lvad/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/lvad/src/main.js', css: 'cases/lvad/src/style.css',
  template: 'cases/lvad/index.template.html',
  check: 'cases/lvad/tests/check.mjs', qa: 'cases/lvad/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'patriot', group: 'transport', title: '爱国者导弹系统', subtitle: '一部雷达、几辆发射车，在几十秒里打下一枚导弹。', headerTag: '相控阵雷达、杀伤链与直接碰撞',
  category: '防空反导', year: '2026', number: '023',
  description: 'MIM-104 爱国者火力单元：AN/MPQ-65 雷达、交战控制站、电源与天线车、六辆 M903 发射车。看它展开、竖起天线、抬起发射架、吊车换弹；拆开 GEM-T 与 PAC-3 MSE；跟着杀伤链从发现到直接碰撞走一遍；再用 24 位时钟复算 1991 年达兰那 0.34 秒。',
  tags: ['部署与发射车拆解', '杀伤链与拦截实验', '1991 达兰时钟误差'],
  cover: 'cases/patriot/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/patriot/src/main.js', css: 'cases/patriot/src/style.css',
  template: 'cases/patriot/index.template.html',
  check: 'cases/patriot/tests/check.mjs', qa: 'cases/patriot/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}, {
  id: 'brain', group: 'medical', title: '人类大脑与神经网络', subtitle: '一颗神经元，什么时候会放电？', headerTag: '从脑回到突触',
  category: '神经科学', year: '2026', number: '025',
  description: '在三个 MRI 切面定位海马体，追踪看见杯子到伸手抓握的脑区协作。放大到离子通道，再改变 256 个神经元之间的连接，观察信号能传多远。',
  tags: ['三向 MRI 剖切', '动作电位与突触', '256 个神经元'],
  cover: 'cases/brain/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/brain/src/main.js', css: 'cases/brain/src/style.css',
  template: 'cases/brain/index.template.html',
  check: 'cases/brain/tests/check.mjs', qa: 'cases/brain/tests/qa.mjs',
  defines: { __BRAIN__: { file: 'cases/brain/assets/surface.bin', encoding: 'base64' },
    __ATLAS__: { file: 'cases/brain/assets/atlas.gz', encoding: 'base64' },
    __MNI_NOTICE__: { file: 'cases/brain/assets/MNI-LICENSE', encoding: 'utf8' },
    __NOTICE__: { file: 'cases/brain/assets/NILEARN-LICENSE', encoding: 'utf8' } }
}, {
  id: 'helion-polaris', group: 'energy', title: 'Helion Polaris 聚变机', subtitle: '两团等离子体对撞，再用磁场一把捏紧。', headerTag: '脉冲磁压缩聚变与直接取电',
  category: '聚变能源', year: '2026', number: '026',
  description: 'Helion 第七代样机 Polaris，19 米长。看两端怎样造出两团等离子体，以百万英里时速对撞，再压到 15 特斯拉、1.5 亿度；剖开线圈和石英管，跟着 50 兆焦从电容走到磁场再走回来；最后走进 1.5 米厚的屏蔽室和近一万只电容的大厅。',
  tags: ['整机剖视与爆炸拆解', '一次脉冲慢放 8 万倍', '压缩、能量账与触发实验'],
  cover: 'cases/helion-polaris/assets/cover.webp', coverWidth: 3840, coverHeight: 1800,
  entry: 'cases/helion-polaris/src/main.js', css: 'cases/helion-polaris/src/style.css',
  template: 'cases/helion-polaris/index.template.html',
  check: 'cases/helion-polaris/tests/check.mjs', qa: 'cases/helion-polaris/tests/qa.mjs',
  defines: { __STUDIO_HDR__: { file: 'assets/studio_small_09_1k.hdr', encoding: 'base64' } }
}];

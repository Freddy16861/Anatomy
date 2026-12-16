# Fredgineer

**真实机器的交互式 3D 解说图：从 GPU、战斗机到核磁共振和人工心脏。**

**在线演示：https://lab.freclcly.com/fredgineer** · [English](README.md)

| | |
|---|---|
| ![NVIDIA Rubin GPU](cases/nvidia-rubin/assets/cover.webp) | ![F-22 猛禽](cases/f22-raptor/assets/cover.webp) |
| ![核磁共振 MRI](cases/mri-vida/assets/cover.webp) | ![Optimus 人形机器人](cases/optimus/assets/cover.webp) |

基于 Anatomy 创作方法的交互式解说图作品集：3D 模型、爆炸拆解、剖视和原理实验，也是 AI 科普视频的画面来源。每个案例可独立开发、验证，并导出成单个离线 HTML。界面默认英文，右上角可切换简体中文。

## 案例（26 个）

| 分组 | 案例 |
|---|---|
| 航天 | 韦伯望远镜、星舰 V3、星链、猛禽 3 发动机 |
| 交通与重型工程 | Roadster、Prufrock 盾构机、福特号航空母舰、F-22 猛禽战斗机、爱国者导弹系统 |
| 能源 | Tesla Megapack 储能柜、Wendelstein 7-X 仿星器、Helion Polaris 聚变机 |
| 芯片与计算 | ASML EUV 光刻机、NVIDIA Rubin GPU、Willow 量子计算机 |
| AI | 世界模型 · Waymo、世界模型 · 小推版（初版） |
| 机器人 | Optimus 人形机器人 |
| 医疗 | Neuralink 脑机接口、达芬奇 5 手术机器人、ECMO、核磁共振 MRI、人工心脏 LVAD、人类大脑与神经网络 |
| 消费电子 | Meta Ray-Ban Display 与 Neural Band、折叠屏铰链 |

以 `src/portfolio/cases.mjs` 的登记为准。品牌、导航和首页由公共层统一提供。

## 打开作品集

双击 `start-server.bat`，服务隐藏后台运行，确认就绪后打开 http://127.0.0.1:4190/ 。重复启动复用本项目进程。双击 `stop-server.bat` 安全停止本项目服务。不会结束无关程序或创建开机自启。需要 Node.js；浏览已构建页面无需安装依赖。

日志与进程状态在 `.local-server/`。启动失败会提示原因与日志位置。也可以直接打开根目录 `index.html` 或 `dist/index.html` 离线浏览；三维案例需要支持 WebGL 2 的浏览器。

## 目录

```text
.claude/skills/figure-router/ 作图选型技能与各方案指南
src/portfolio/             作品集首页、案例登记 cases.mjs
src/shared/                Fredgineer 图标、品牌与公共导航
cases/roadster/src/        Roadster 几何、动作、页面样式
cases/roadster/assets/     案例封面及专用资源
cases/roadster/tests/      动作验证、浏览器验收
cases/roadster/shots/      验收截图与记录
cases/roadster/            模板、案例说明、参考资料与历史计划
cases/world-model/         世界模型 · Waymo：src/data.js 传感器、路口、点云、融合、预测与 CEM 规划模型，car.js/city.js/viz.js 几何与叠加层，tests/ 校验与验收；初版（小推接球，Anatomy 等轴测 SVG）在 cases/world-model-v1/，首页紧挨着新版
cases/starship-v3/         星舰 V3：src/ 数据、几何、尾焰与大气，tests/ 校验与验收
cases/starlink/            星链：src/ 卫星、轨道壳层与延迟模型，tests/ 校验与验收
cases/jwst/                韦伯望远镜：src/ 数据、物理、动作与几何，tests/ 校验与验收，见案例 README
cases/boring-tbm/          Prufrock 盾构机：src/data.js 纯函数模型，model.js/site.js 几何，tests/ 校验与验收
cases/optimus/             Optimus 人形机器人：src/data.js 运动学与力学模型，model.js/labs.js 几何，story.js 滚动讲解，tests/ 校验与验收
cases/neuralink/           Neuralink 脑机接口：src/data.js 植入位置、插入点、手术与解码模型，n1/head/robot/micro/compare.js 几何，tests/ 校验与验收
cases/megapack/            Megapack 储能柜：src/data.js 电量、热管理、电网与热失控模型，model.js/site.js 几何，tests/ 校验与验收
cases/raptor3/             猛禽 3 发动机：src/data.js 喷管、大气、循环与点火模型，model.js/site.js 几何，flow.js/plume.js 流动与尾焰，tests/ 校验与验收
cases/asml-euv/            ASML EUV 光刻机：src/data.js 光路、光预算、产能、分辨率、锡滴与扫描模型，model.js/site.js 几何，light.js 光束与放大窗，tests/ 校验与验收
cases/nvidia-rubin/        NVIDIA Rubin GPU：src/data.js 封装、堆叠、屋顶线、液冷与机架模型，model.js/site.js 几何，flow.js 数据与冷却液粒子，tests/ 校验与验收
vendor/anatomy/            项目内的 Anatomy 套件副本（版本指纹见 VERSION.md）
cases/ford-carrier/       福特号航空母舰：src/data.js 舰体线型、EMALS/AAG/动力与甲板循环模型，model.js/aircraft.js/sea.js 几何，tests/ 校验与验收
cases/f22-raptor/         F-22 猛禽战斗机：src/data.js 平面形状、机身、进气道、F119/超巡、推力矢量、回波与弹舱模型，model.js/engine.js/scene.js 几何，tests/ 校验与验收
cases/quantum-willow/     Willow 量子计算机：src/data.js 芯片排布、表面码、热噪声、稀释制冷与 transmon 模型，model.js/site.js 几何，flow.js 氦循环与信号粒子，tests/ 校验与验收
cases/meta-display/        Meta Ray-Ban Display 与 Neural Band：src/data.js 波导亮度、功耗、肌电合成与解码、手势与界面、手部 IK 模型，glasses/band/body/optics/hud.js 几何，tests/ 校验与验收
cases/davinci-5/           达芬奇 5 手术机器人：src/data.js 远心点运动学、EndoWrist 耦合、主从缩放与滤波、力反馈、气腹与缝合模型，cart/instrument/console/room.js 几何，tests/ 校验与验收
cases/mri-vida/            核磁共振 MRI：src/data.js 磁体求解、梯度毕奥–萨伐尔、Bloch、组织对比、FFT 与 k 空间、杂散磁场与钢瓶模型，scanner/patient/fields/spin/panels.js 几何与叠加层，tests/ 校验与验收
cases/ecmo/                ECMO：src/data.js 泵与管路、膜肺气体交换、VV/VA 循环、解剖与套管路径模型，console/module/patient/flow/fiber.js 几何，tests/ 校验与验收
cases/fold7-hinge/         折叠屏铰链：src/data.js 弯曲段曲率与长度守恒、摆臂转轴求解、齿轮、凸轮与重力力矩、寿命模型，phone/rig/lineup.js 几何，tests/ 校验与验收
cases/lvad/                人工心脏 LVAD：src/data.js H-Q 曲线、人工脉动、心脏 + 泵集总模型、磁悬浮回路、心脏 SDF 与泵 / 人工血管 / 导线布局，heart/pump/body/flow/compare.js 几何，tests/ 校验与验收
cases/wendelstein-7x/      Wendelstein 7-X 仿星器：src/data.js VMEC 边界、线圈、毕奥–萨伐尔、磁岛、ECRH 与 ISS04 放电模型，model.js/site.js 几何，flow.js 磁力线、磁岛、微波与热流，tests/ 校验与验收
cases/patriot/              爱国者导弹系统：src/ 雷达、发射车、拦截与时钟漂移模型，tests/ 校验与验收
cases/brain/                人类大脑与神经网络：src/ 皮层、脑区图谱、神经元与网络模型，tests/ 校验与验收
cases/helion-polaris/       Helion Polaris 聚变机：src/ 线圈、等离子体、厂房与脉冲模型，tests/ 校验与验收
assets/mascot/             频道吉祥物小推的角色设定
assets/                   公共环境光、品牌 SVG
scripts/                  统一构建、静态服务、作品集验收
dist/index.html           作品集首页
dist/cases/<id>/           各案例页面
dist/exports/<id>.html     可独立分发的离线案例
```

## 开发与新增案例

首次开发运行 `npm install`。`npm run build` 构建全部已登记案例和首页；`npm start` 仅提供 `dist/` 的预览服务。

运行浏览器验收前，再执行 `npx playwright install chromium` 安装 Playwright 浏览器。默认使用该浏览器；如需指定已有 Chrome，可设置 `CHROME_PATH`。世界模型初版的独立浏览器验收还需要 Anatomy 技能工具，可通过 `ANATOMY_PATH` 指定技能目录；这不是浏览或构建作品集的要求。

先选技术方案。项目技能 [figure-router](.claude/skills/figure-router/SKILL.md) 会按观察方式、形体、运动方式、画风和规模，在 Anatomy 等轴测 SVG、Anatomy 3D 旋转模式、Three.js 写实 3D 和混合方案之间选择；Three.js 的做法见 [threejs.md](.claude/skills/figure-router/references/threejs.md)，其中还包括导入 GLB 模型、滚动叙事、导出视频、后期效果和离线物理（这几项尚未在案例中实际使用）；Anatomy 作品的接入方式见 [anatomy-case.md](.claude/skills/figure-router/references/anatomy-case.md)，参考实现是 `cases/world-model-v1/`（世界模型初版）。

新增案例时：

1. 新建 `cases/<id>/`，包含独立的 `src/`、`assets/`、`tests/`、`index.template.html` 和资料说明。
2. 在 `src/portfolio/cases.mjs` 添加案例。填写稳定的 id、标题、首页分组 `group`（取值见文件顶部的 `categories`）、卡片上的细分标签 `category`、描述、标签、封面路径，以及 entry/css/template 和 check/qa 验证入口。Anatomy 案例写 `kind: 'anatomy'` 和 `figure`，不写 `entry`。
3. 模板使用 `/*__CSS__*/`、`/*__JS__*/`、`<!--__HEADER__-->`、`__FAVICON__` 四个占位；Anatomy 案例再加 `<!--__FIGURE__-->` 放图形。公共品牌和返回作品集导航会自动注入。
4. 资源需要离线嵌入时，通过案例的 `defines` 声明；具体模型与交互保留在案例内。添加案例的验证命令，再运行构建与验收。

`npm run capture:roadster` 从三维场景直接导出 3840×1800 高清 WebP 封面；`node cases/world-model/tests/qa.mjs --cover` 从三维场景直接导出 3840×1800 WebP 封面。导出后重新构建；普通验收不会覆盖案例封面。

不需要修改首页卡片 HTML；案例登记会驱动首页与构建输出。仅展示已经制作完成的真实案例。

## 界面语言（英文默认，可切换中文）

所有页面（作品集首页和全部案例）默认显示英文，右上角的语言下拉框可以切换到简体中文。选择记在浏览器里（`localStorage` 的 `fredgineer.lang`），所有页面共用；切换会重新载入当前页面。链接里加 `?lang=zh-CN` 或 `?lang=en` 也可以直接指定语言（并记住）。

- 中文是源语言：页面和代码里的界面文字保持中文，用户可见的 JS 字符串写成 `tr('中文')` 或 ``tr(`速度 {0} 米`, value)``（`{0}`、`{1}` 按顺序代入参数；`{0*10}` 把参数乘 10，用于“万”这类单位）。
- 英文表：每个案例的 `cases/<id>/src/en.js`（以中文原文为键），公共部分（页眉、首页、案例卡片）在 `src/i18n/shared-en.js`。案例通过 `cases/<id>/src/i18n.js` 注册自己的表。
- 静态内容（HTML 模板、构建时生成的页面与 SVG）由 `src/i18n/core.js` 在英文模式下就地翻译，之后通过 `innerHTML`/`textContent` 写入页面的文字也会被自动翻译；canvas 文字和动态读数走 `tr()`。
- 在 node 里（构建、`npm run check`）`tr()` 原样返回中文，所以模型层和验证脚本不受语言影响；浏览器验收脚本用 `?lang=zh-CN` 打开页面。
- 新增案例：新建 `src/i18n.js`（照抄任一现有案例）和 `src/en.js`，界面字符串用 `tr()`，运行 `npm run build && npm run check:i18n`，它会列出没有英文的字符串、仍含中文的英文值、占位符不一致和没有包进 `tr()` 的中文字面量。

## 验证

- `npm run check:i18n`：先 `npm run build`，检查每条界面文字都有英文翻译（见上文“界面语言”）。
- `npm run check`：按案例登记执行各案例验证：Roadster 的动作、接触面、前进翻转与车轮方向；世界模型 · Waymo 的传感器总数与第五代对比、车身尺寸与轮胎、射线点云、货车遮挡行人、道路使用者不穿模、预测概率、CEM 与重新规划、雪天失败与改进后通过；Prufrock 的推算尺寸、连续推进、管片入位与钻入钻出路径；Optimus 的 IK、倒立摆步态与 ZMP、下蹲重心平衡与膝推杆受力、执行器传动和腱绳手不穿模；Megapack 的模组电量与官方值、能量守恒与往返效率、热管理模式、储能站充放、热失控传播上限和柜内零件间隙；猛禽 3 的喷管模型复现官方推力与比冲、流动分离、几何壁厚与间隙、点火时序和集群排布；EUV 光刻机的反射定律与 6° 入射、椭球收集镜、镜面间隙、光预算、96 场与 220 片/小时、锡滴时间线、4 倍反向扫描与换台不相撞；Rubin 的 12 颗芯片不重叠且在中介层内、堆叠层厚与剖面表一致、HBM4 容量与每针速率、机架合计等于 72 倍单卡、屋顶线脊点切换和液冷能量平衡；福特号航母的舰体尺寸与甲板布置、弹射储能与拦阻滑跑、三次方功率律、甲板循环中飞机占地不重叠；Willow 的 105 比特与 182 个耦合器（连通度 3.47）、表面码稳定子与 ε₇/Λ 复现、屏蔽罩嵌套与 428 根线不相撞、热光子衰减链、84ṅT² 制冷量与降温单调、π 脉冲 25 ns；W7-X 的边界体积 28.6 m³ 与对称性、线圈镜像与间隙、安培定律与 2.5 T、豆形截面场强最大、磁岛位置、ISS04 与 2018 纪录同量级、X2/O2 截止、254 个端口不重叠与 890 个靶板；Meta Display 的镜面链复现 5,000 nits、镜面在镜片内、光路直角折转、电极间距、手势按序解码且延迟 ≤ 100 ms、界面状态机、拇指接触精确与手指不互穿；ECMO 的泵与管路压力守恒、5,000 rpm ≈ 7 L/min、额定流量 75→95%、CO₂ 随扫气、再循环随管尖距离、VA 交汇点下移与南北综合征、管尖位置与套管尺寸、管路接口；达芬奇 5 的器械轴线始终过远心点、相邻臂不相撞、手腕驱动盘往返一致、缩放滤波降低手抖、牵拉力复现研究数据、气腹与缝针在组织内；MRI 的拉莫尔频率与极化、T1/T2/FLAIR/STIR 对比与零点、FFT 往返与 Parseval、磁体 2.894 T 零磁矩且 50 cm 内 < 15 ppm、线圈在液氦容器内、13 层嵌套、三轴梯度线性与不串扰、等磁场线复现规划表、钢瓶吸力单调、台面能进 70 cm 孔；F-22 的机翼面积与展弦比、全长与高度、发动机在机身内、S 形进气道遮挡率、三种挂载放进主弹舱、机内燃油 8,200 kg、超巡 M 1.76 与最大 M 2.25 复现、平尾与喷口力矩交叉、回波尖峰方向与弹舱时间线；折叠屏铰链的 0.5 mm 间隙与 8.9 mm 合上厚度、弯曲段长度守恒、UTG 应变低于允许值、U 形对照、合上时屏幕翼板摆臂薄边层层不碰、滑块不离摆臂与齿轮镜像、悬停范围覆盖 Flex 模式与两头吸合、50 万次换算；LVAD 的 H-Q 互逆与标定点、流量随转速升随血压降、倒流与关机压头、人工脉动时序、典型运行流量 / 血压 / 功率 / PI、脉动加大脉压而平均流量几乎不变、抽吸、磁悬浮不碰壁且回中、泵外形 50.3 × 55.8 mm、泵在心尖且套管尖在左心室内、人工血管贴着心脏接到升主动脉、导线隧道在皮下、续航 ≈ 17 小时。
- `npm run qa:cases`：按案例登记执行全部案例浏览器验收。
- `npm run qa:roadster`：Roadster 完整浏览器验收。
- `node cases/world-model/tests/qa.mjs`：世界模型 · Waymo 浏览器验收，含传感器开关、CEM 参数、世界模型三种控制、六个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/boring-tbm/tests/qa.mjs`：Prufrock 盾构机浏览器验收（加 `--cover` 导出 3840×1800 封面）。
- `node cases/optimus/tests/qa.mjs`：Optimus 浏览器验收，含滚动讲解与手机布局（加 `--cover` 导出封面）。
- `node cases/neuralink/tests/qa.mjs`：Neuralink 浏览器验收，含解码实验室、滚动讲解与手机布局（加 `--cover` 导出封面）。
- `node cases/megapack/tests/qa.mjs`：Megapack 浏览器验收，含参数面板、六个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/raptor3/tests/qa.mjs`：猛禽 3 浏览器验收，含喷管参数、六个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/asml-euv/tests/qa.mjs`：EUV 光刻机浏览器验收，含 NA/剂量/功率控件、七个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/nvidia-rubin/tests/qa.mjs`：Rubin 浏览器验收，含推理实验与液冷控件、七个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/ford-carrier/tests/qa.mjs`：福特号航空母舰浏览器验收，含机型/重量/甲板风/航速控件、八个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/f22-raptor/tests/qa.mjs`：F-22 猛禽战斗机浏览器验收，含油门/马赫/高度/空速/挂载/机型控件、八个模式、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/quantum-willow/tests/qa.mjs`：Willow 量子计算机浏览器验收，含降温/衰减/驱动/纠错控件、七个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/wendelstein-7x/tests/qa.mjs`：Wendelstein 7-X 浏览器验收，含位形/电流/功率/密度/磁场/微波模式控件、七个模式与手机布局（加 `--cover` 导出封面）。
- `node cases/meta-display/tests/qa.mjs`：Meta Ray-Ban Display 浏览器验收，含波导与肌电实验、七个模式、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/davinci-5/tests/qa.mjs`：达芬奇 5 浏览器验收，含七个模式读数、部件点选与剖视、三个实验、滚动讲解、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/mri-vida/tests/qa.mjs`：核磁共振 MRI 浏览器验收，含七个模式读数、部件点选与剖视、对比度与 k 空间两个实验、滚动讲解、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/fold7-hinge/tests/qa.mjs`：折叠屏铰链浏览器验收，含七个模式读数、部件点选与剖视、弯曲与手感两个实验、滚动讲解、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/lvad/tests/qa.mjs`：人工心脏 LVAD 浏览器验收，含七个模式读数、部件点选与剖视、H-Q 与心脏 + 泵两个实验、滚动讲解、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/ecmo/tests/qa.mjs`：ECMO 浏览器验收，含泵与膜肺、病人两个实验、七个模式、英文页与手机布局（加 `--cover` 导出封面）。
- `node cases/helion-polaris/tests/qa.mjs`：Helion Polaris 聚变机浏览器验收，含八个模式读数、部件点选与剖视、压缩 / 能量账 / 触发误差三个实验、滚动讲解、英文页与手机布局（加 `--cover` 导出封面，设 `QA_GPU=1` 用显卡加速）。
- `npm run qa:portfolio`：首页、品牌、全部案例的进入与返回、离线文件与手机布局（需要先启动本地服务）。
- `powershell -ExecutionPolicy Bypass -File scripts/check-launchers.ps1`：冷启动、重复启动、停止、重复停止、无关进程保留。

截图位于各案例的 `shots/` 和根目录 `shots/portfolio/`。浏览器验收默认使用本机 Chrome 与 Codex 附带的 Playwright，可通过 `CHROME_PATH`、`PLAYWRIGHT_PATH` 调整。

Roadster 的公开资料、人工重建与原理示意边界见 [案例说明](cases/roadster/README.md) 和 [参考记录](cases/roadster/REFERENCES.md)；世界模型见 [案例说明](cases/world-model/README.md) 和 [参考记录](cases/world-model/REFERENCES.md)；Prufrock 盾构机见 [案例说明](cases/boring-tbm/README.md) 和 [参考记录](cases/boring-tbm/REFERENCES.md)；Optimus 见 [案例说明](cases/optimus/README.md) 和 [参考记录](cases/optimus/REFERENCES.md)；Megapack 见 [案例说明](cases/megapack/README.md) 和 [参考记录](cases/megapack/REFERENCES.md)；猛禽 3 见 [案例说明](cases/raptor3/README.md) 和 [参考记录](cases/raptor3/REFERENCES.md)；EUV 光刻机见 [案例说明](cases/asml-euv/README.md) 和 [参考记录](cases/asml-euv/REFERENCES.md)；福特号航空母舰见 [案例说明](cases/ford-carrier/README.md) 和 [参考记录](cases/ford-carrier/REFERENCES.md)；F-22 猛禽战斗机见 [案例说明](cases/f22-raptor/README.md) 和 [参考记录](cases/f22-raptor/REFERENCES.md)；Rubin GPU 见 [案例说明](cases/nvidia-rubin/README.md) 和 [参考记录](cases/nvidia-rubin/REFERENCES.md)；Willow 量子计算机见 [案例说明](cases/quantum-willow/README.md) 和 [参考记录](cases/quantum-willow/REFERENCES.md)；Wendelstein 7-X 见 [案例说明](cases/wendelstein-7x/README.md) 和 [参考记录](cases/wendelstein-7x/REFERENCES.md)；Meta Ray-Ban Display 见 [案例说明](cases/meta-display/README.md) 和 [参考记录](cases/meta-display/REFERENCES.md)；达芬奇 5 见 [案例说明](cases/davinci-5/README.md) 和 [参考记录](cases/davinci-5/REFERENCES.md)；ECMO 见 [案例说明](cases/ecmo/README.md) 和 [参考记录](cases/ecmo/REFERENCES.md)；核磁共振 MRI 见 [案例说明](cases/mri-vida/README.md) 和 [参考记录](cases/mri-vida/REFERENCES.md)；折叠屏铰链见 [案例说明](cases/fold7-hinge/README.md) 和 [参考记录](cases/fold7-hinge/REFERENCES.md)；人工心脏 LVAD 见 [案例说明](cases/lvad/README.md) 和 [参考记录](cases/lvad/REFERENCES.md)。

## 准确性与来源

所有案例都是按公开资料做的视觉重建，不是官方或工程级模型。每个案例的 `REFERENCES.md` 写明来源，以及哪些是实测、公开数据、推算或示意。产品名称和商标归各自所有者，本项目与它们没有关联。

## 许可

[MIT](LICENSE)。`vendor/anatomy/` 里的 Anatomy 套件保留它自己的 MIT 许可。

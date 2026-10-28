# Neuralink 案例 · 资料来源

查阅日期：2026-10-21。图片和视频只作建模参考，没有内嵌进页面。

## 一、数据表

| 数据 | 取值 | 来源 | 备注 |
|---|---|---|---|
| 电极 / 电极线 | 1,024 个 / 64 根 | [Neuralink：PRIME Study Progress Update（2024-04-12）](https://neuralink.com/updates/prime-study-progress-update/) | 每根 16 个为推算 |
| 尺寸 | 直径约 23 mm、厚约 8 mm | 2020 年 Link V0.9 发布会报道（[Gigazine](https://gigazine.net/gsc_news/en/20200831-neuralink-v-0-9-elon-musk)）；官方称“约一枚 25 美分硬币直径”（[Building Safe Implantable Devices](https://neuralink.com/updates/building-safe-implantable-devices/)） | 25 美分硬币 24.26 mm |
| 结构 | 上壳；充电线圈与铁氧体；电池、电源与天线；信号处理电路；电极线；下壳 | 官方爆炸图（PRIME 更新 Fig. 1） | 内部尺寸为推测 |
| 供电与通信 | 板载电池由 N1 充电器感应充电；无线传到 Neuralink 应用；植入后外观不可见 | 同上 | 续航官方未公布：2020 年称“全天”，2024 年报道称约 8 小时 |
| 手术流程 | 头皮切开、取下与植入体直径相同的颅骨圆片、去除硬膜、R1 插线、植入体装入圆孔、缝合 | PRIME 更新；Building Safe Implantable Devices | |
| 靶区 | 中央前回手部区，术前 fMRI 定位 | PRIME 更新 Fig. 8 | |
| 电极线 | 厚 4–6 µm、宽 5–50 µm、长约 20 mm；末端小环 16 × 50 µm² | [Musk & Neuralink 2019 白皮书（bioRxiv 703801）](https://www.biorxiv.org/content/10.1101/703801v4.full-text) | |
| 针 | 钨铼丝 40 µm 腐蚀到 24 µm；夹持丝 50 µm | 同上 | 官方图：针与线都比头发细 |
| 插线速度 | 2019：自动模式每分钟 6 根；早期约 17 s/根，新一代约 1.5 s/根 | 2019 白皮书；公司数字经 [Basenor](https://www.basenor.com/blogs/news/neuralink-in-2026-where-the-brain-computer-interface-stands-today) 等转述 | 17 s / 1.5 s 未见一手原文，页面注明 |
| 线间距 | > 300 µm | 2019 白皮书 | |
| 芯片 | 每片 256 路放大器、19.3 kHz、10 位、5.2 µW/路、约 6 mW/片 | 2019 白皮书 | N1 芯片数未公布，页面按 4 片推算 |
| 产出率 | 45.6% 的电极记到尖峰 | 2019 白皮书 | 用于解码模型 |
| 回缩 | 首位参与者约 85% 电极线回缩；原插入深度 3–5 mm，后续计划 8 mm | [Scientific American](https://www.scientificamerican.com/article/neuralinks-first-user-describes-life-with-elon-musks-brain-chip/) | 官方称软件更新后性能恢复 |
| BPS | 首位参与者约 8 BPS；鼠标约 8–10 BPS；Nick 首周 > 10 BPS；记录 11.32 BPS | 官方 PRIME 更新、[Two Years of Telepathy](https://neuralink.com/updates/two-years-of-telepathy/)、[Pretraining on 50,000 Hours](https://neuralink.com/updates/pretraining-on-50000-hours/) | |
| 参与者 | 21 人（2026 年 1 月） | Two Years of Telepathy | |
| 路线图 | 电极从 1,000 提到 3,000；探索穿硬膜插入 | Two Years of Telepathy | 2026-06 首次穿硬膜插入：[Glitchwire](https://glitchwire.com/news/neuralink-completes-first-transdural-implant-eliminating-one-of-brain-surgerys-m/) |
| 时间线 | 2016 成立、2023-05 FDA 批准、2024-01 首例、Blindsight 突破性设备认定 | [Wikipedia](https://en.wikipedia.org/wiki/Neuralink) 与官方博客 | |
| R1 | 白色、关节处异色；“近 8 英尺”、5 轴；头部装针、相机与传感器 | [Yahoo Tech](https://tech.yahoo.com/general/articles/meet-8-foot-tall-robot-123800536.html)、[Techcouver](https://techcouver.com/2020/08/31/vancouver-woke-studio-elon-musk-neuralink/) | 照片估算约 2 m，与“近 8 英尺”有出入，页面注明 |
| 光学 | 405/525/650 nm 与白光光源，4 个针相机、1 个广角、立体相机 | 2019 白皮书 | 插入头下方光学环为示意 |
| Utah 阵列 | 4 × 4 mm、10 × 10、针长 1.5 mm、间距 0.4 mm | Utah 阵列表征论文（见 [Utah 资料](https://collections.lib.utah.edu/details?id=193562)） | 常用 96 通道接线 |
| Stentrode | 16 个电极，经颈静脉送入上矢状窦 | Oxley 等，J NeuroInterventional Surgery 2021 | 支架尺寸为示意 |
| Layer 7 | 1,024 电极薄膜，2025-04 获 FDA 510(k)，≤ 30 天 | [Fierce Biotech](https://www.fiercebiotech.com/medtech/fda-clears-precision-neurosciences-minimally-invasive-brain-computer-interface-implant) | 薄膜尺寸为示意 |
| Connexus | 421 个微电极；2025-05 首例临时植入、2026 首例永久植入 | [Michigan Medicine](https://www.michiganmedicine.org/news-release/university-michigan-implants-first-human-paradromics-wireless-brain-computer-interface-designed) | 模块尺寸为示意 |

## 二、冲突与取值

- **电极线数量**：官方 2024 年写 64 根；部分 2026 年报道写“100 多根”，可能指新一代。本页按 N1 首代取 64。
- **续航**：2020 年“全天”与 2024 年报道“约 8 小时”不一致，页面不给续航数字。
- **R1 高度**：媒体“近 8 英尺（约 2.4 m）”；按 2020 年展会照片中椅子（座高约 0.46 m）估算约 2.0 m。取 2.05 m。
- **针径**：2019 白皮书 24 µm（插入段），也有转述写 25 µm。取 24 µm。
- **对比器件数字**：Utah 阵列标准 100 个电极（常接 96 路），页面写 100。

## 三、实物外观参考

| 部件 | 看到了什么 | 出处 | 模型做法 |
|---|---|---|---|
| N1 整体 | 透明磨砂外壳，四只带孔耳片在 45° 方向；透过上壳看到黑色圆盘、外圈香槟色线圈环、白色线条标识与“N1”；上壳下方有一道暗缝，下面是一片圆盘；64 根银灰色细线从侧缝成束伸出、逐渐散开，长度约等于直径 | 官方实物照片（与 25 美分硬币同框），[Building Safe Implantable Devices Fig. 1](https://neuralink.com/updates/building-safe-implantable-devices/) | 以硬币 24.26 mm 为比例尺，植入体本体约 0.95 倍硬币、含耳片约 1.2 倍；耳片外沿取半径 14.2 mm；线束展开角度按照片 |
| 爆炸图 | 六层等距排列；上壳带耳片和下沿裙边；线圈层是黑色圆柱、顶面标识、侧面一个小缺口；电池层是金属环包着纽扣电池；电路板是圆形、多颗芯片；线是一条宽薄带拐出；下壳是浅灰透明薄片带矩形内框 | 官方爆炸图（PRIME 更新 Fig. 1） | 按此顺序与形状逐层建模，爆炸距离等距 |
| 针与线 | 针尖带钩形缺口；线末端是扁平小环；与头发、神经元、红细胞同框，比例尺 100 µm | Building Safe Implantable Devices Fig. 2 | 显微实验室按同一比例做出针、线小环、头发和红细胞 |
| 靶区 | 大脑左上方视角，圆圈标出中央前回 | PRIME 更新 Fig. 8 | 头部模式在相同位置画发光圆环 |
| R1 | 白色底柜，侧面“NEURALINK”标识；顶面黑色风琴罩直线导轨；白色立柱圆顶、侧边薄荷绿饰条；立柱后方大圆角壳体带标识；向前伸出的插入头，前面板为浅色凹面；黑色拖链；前方白色把手 | [Wikimedia Commons：Neuralink Robot（2020-08 展会实拍）](https://commons.wikimedia.org/wiki/File:Neuralink_Robot.jpg)；官方 2023 渲染（PRIME 更新 Fig. 2）饰条为深蓝色 | 按照片比例建模，饰条用 2023 渲染的深蓝 |
| 充电器 | 方形底座上的圆形充电面，线缆连一个黑色圆形线圈 | 官方系统图（PRIME 更新 Fig. 2）；首位参与者称充电器装在帽子里 | 头部模式中以黑色圆形线圈贴近头皮示意 |
| 手术现场 | 金属夹持机构、针下方有一根线、透明的保护件 | 官方手术模拟照片（PRIME 更新 Fig. 6） | 只作参考，未建模夹具细节 |

## 四、没有查到的内容

- N1 内部各层的确切尺寸、芯片数量和型号、电池容量。
- 每根线上 16 个电极的间距与分布长度。
- R1 的关节结构、行程和插入头内部光学布局；新一代机器人的完整外形。
- 手术时的患者体位。
- Telepathy 实际解码算法（官方 2026-10 博客提到自监督预训练编码器，细节未建模）。

这些在模型中用同类通用设计补上，页面上标“示意”或“推测”。

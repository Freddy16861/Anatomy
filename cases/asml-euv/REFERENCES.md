# ASML EUV 光刻机参考记录

调研日期：2026-10-21。照片和渲染图只作建模参考，不嵌入页面。

## 一、数据来源

| # | 来源 | 用到的内容 |
|---|---|---|
| 1 | ASML：TWINSCAN NXE:3800E 产品页 <https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3800e>；NXE:3400B / 3400C 产品页 | 双工件台；30 mJ/cm² 下 220 片/小时；新底部模块（晶圆传输、更快的工件台）与更强光源，与 EXE 共用；NA 0.33、4 倍、26 × 33 mm 场；3400B 的 96 次曝光条件 |
| 2 | ASML：5 things you should know about High NA EUV lithography（2024）<https://www.asml.com/en/news/stories/2024/5-things-high-na-euv> | 13.5 nm；CD：DUV > 30 nm、NXE 13 nm、EXE 8 nm；NA 0.33 / 0.55；4× 与 4×/8× 变形；半场；晶圆台 8 g（NXE 的 2 倍）、掩模台 32 g（NXE 的 4 倍）；EXE:5000 > 185 片/小时；2010 年首台 NXE；2023 年 12 月首台 EXE 发往 Intel |
| 3 | ASML：The hottest thing about ASML machines <https://www.asml.com/en/discover/hot-machines> | 锡滴 70 m/s、每秒 5 万次、两次脉冲、约 500,000 K；全程真空；机械手 25 µm、2 mK；工件台每秒 2 万次、0.25 nm |
| 4 | Wikipedia：Extreme ultraviolet lithography <https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography> | 锡滴约 25 µm；CO₂ 10.6 µm、预脉冲 + 主脉冲；转换效率 5–6%；中间焦点约 250 W，High-NA 目标 ≥ 500 W；氢气 1–10 Pa；Mo/Si 多层膜约 70%；6° 入射；26 × 33 / 26 × 16.5 mm；约 2 亿 / 近 4 亿美元；近 200 吨、40 个集装箱、3 架 747；NXE:3400C 耗电 1.31 MW |
| 5 | Intel Newsroom：With High NA EUV, Intel Foundry Opens New Frontier <https://newsroom.intel.com/intel-foundry/intel-foundry-opens-new-frontier-chipmaking> 及 Intel 新闻资料包 | EXE:5000 250 多个木箱、43 个集装箱、20 辆卡车；165 短吨（约 150 公吨）；“双层巴士大小” |
| 6 | ZEISS SMT：High-NA EUV lithography <https://www.zeiss.com/semiconductor-manufacturing-technology/inspiring-technology/high-na-euv-lithography.html> | High-NA 投影物镜 4 万多个零件、约 12 吨；照明系统约 6 吨；镜子大一倍、重十倍 |
| 7 | TRUMPF：EUV drive laser <https://www.trumpf.com/en_GB/products/lasers/euv-drive-laser/> 与 “Flashes of light in a vacuum” | 预脉冲 + 主脉冲；放大 10,000 倍以上、最高 40 kW；5 级放大 |
| 8 | 媒体报道：Asia Times（2021）、t3n / MIT Technology Review、Semiliterate | 约 10 万个零件、3,000 根线缆、约 2 km 软管；40 个集装箱、20 辆卡车、3 架 747 |
| 9 | Wikipedia：ASML Holding | NXE:3600D 180 吨；2013 年收购 Cymer |
| 10 | ASML 年报 2025、TrendForce（2025-12）、AnandTech（2024-03） | EXE:5200B 175 片/小时（50 mJ/cm²）、套刻 0.7 nm；NXE:3800E 2024 年 3 月首台交付 |
| 11 | ASML 2009 EUVL Symposium（Stoeldraijer）<https://euvlsymposium.lbl.gov/pdf/2009/pres/O_ET-01_Stoeldraijer_ASML.pdf> | 6 面镜 4 倍投影物镜；双平面工件台加平衡质量；真空内 6 槽掩模库 |
| 12 | Laser Focus World：Optics for scanning；伊利诺伊大学教材 Ch18 | 6 面镜物镜透过约 12%，整条光路 < 1–2% 的量级 |
| 13 | Bits&Chips / bits-chips.com（2021） | NXT:2050i 295 片/小时（DUV 对比） |

### 数字冲突与取值

- **等离子体温度**：ASML 写约 500,000 K；ARCNL 写约一百万摄氏度；Wikipedia 写电子温度 20–50 eV（约 23–58 万 K）。页面用 ASML 的 50 万 K。
- **整机重量**：Wikipedia 写“近 200 吨”，ASML Holding 条目写 NXE:3600D 180 吨。页面用 180 吨。
- **NXE:3800E 产能**：早期报道 195 片/小时、升级后 220；ASML 当前页面为 220。页面用 220。
- **NXE:3800E 光源功率**：未公布。页面产能模型取 250 W（NXE:3400C 量级）并反推步进时间。
- **“2 km”**：有的报道说线缆，有的说软管；页面写“约 2 公里软管”。
- **High-NA 价格**：Wikipedia “接近 4 亿美元”，媒体多报 3.5–3.8 亿；页面用约 3.8 亿美元，只作量级。

## 二、实物外观参考

主要参考 ASML 官网 NXE:3800E 产品页的两张官方图：`nxe3800e_closed_left-cropped.png`（整机外观）与 `nxe3400_simplified_front_semiclosed.jpg`（NXE:3400B 正面剖视渲染）。

| 部件 | 图里看到的 | 模型做法 |
|---|---|---|
| 整体 | 一长排白色竖向面板组成的立柜，底部一道深色踢脚 | 白色外壳 + 前面一排竖门（上下两扇）+ 深色底边 |
| 左端 | 一个开口凹进去的窗口（接涂胶显影机），下方白板 | 左端开口 + 内部搁板（晶圆进出口） |
| 右端 | 最右三分之一屋顶低一截 | 光源段高 2.95 m，主机段 3.3 m |
| 标识 | 主机段上部蓝色 “ASML” 字样，下方型号小牌、红绿黄三色指示灯 | 文字贴图（自绘）、型号贴图、三色灯 |
| 操作屏 | 两块深蓝框触摸屏，一块在主机中段、一块在光源段，旁边橙色急停按钮 | 两块屏幕 + 橙色按钮 |
| 剖视：左 | 晶圆传输区 | 机械手、预对准、真空锁 |
| 剖视：底部 | 一长条灰色箱体，正面贴黄色警示标签 | 平衡质量块 + 平面电机板 + 黄色标签 |
| 剖视：中间 | 紫色光束在中部折成 W 形向下到晶圆 | 6 面投影镜的 W 形光路 |
| 剖视：右中 | 紫色光束从右下斜向上，在顶部中间到达掩模 | 照明系统 4 面镜，光以 6° 照上掩模 |
| 剖视：右下 | 深色圆形容器（光源），大量管线 | 沿收集镜轴倾斜的真空容器、管线 |
| 剖视：右侧 | 竖直排列的彩色管道 | 照明系统右侧的竖管束 |
| 剖视：顶部 | 电控柜、线缆 | 顶部电控柜、线槽 |

**比例与尺寸（推算）**：官方没有公布外形尺寸。剖视图正面长高比约 2.44；按洁净室设备常见高度取 3.3 m，得长约 8.1 m；外观图长度方向约 15 个面板，取 8.6 m。深度按外观图左端面估为 3.2 m。

## 三、没查到、用通行设计补上的

- 照明系统镜子数（取 4）、分面数量（场分面约 200、光瞳分面约 300）。
- 收集镜直径（取约 64 cm）和容器形状；锡滴发生器与收集器的方向。
- 镜子的位置、大小、倾角（不是 Zeiss 设计数据）。
- NXE 的扫描速度上限、步进与换台时间、狭缝宽度。
- 楼下机房里激光放大器的数量与排布、光束传输管道走向。
- DUV（NXT）与 High-NA（EXE）的外形尺寸。

# 无聊公司 Prufrock 盾构机 · 参考资料

查阅日期：2026-10-21。每条数据后注明来源、在模型中的用法和可信程度。“官方”指 The Boring Company（TBC）自己的网页或 X 帖子；“报道”指转述官方说法的媒体；“推算”指本案例用公开数据自己算出的值。

## 一、型号谱系

| 型号 | 内容 | 来源 |
|---|---|---|
| Godot | 第一台机器，买来的传统盾构（Lovat 制造），用于学习；挖了霍桑测试隧道 | [Wikipedia: The Boring Company](https://en.wikipedia.org/wiki/The_Boring_Company)，[Electrek 2020-02-25](https://electrek.co/2020/02/25/elon-musk-boring-company-third-generation-machine/) |
| Line-Storm | 第二台，买来后改装；报道称约为 Godot 的两倍速度 | Electrek 2020-02-25，[CleanTechnica 2020-03-01](https://cleantechnica.com/2020/03/01/prufrock-next-generation-tunnel-boring-machine-is-working-somewhere/) |
| Prufrock | 第三代、自研；2018 年 12 月发布会上说要“约 3 倍功率、改刀盘、自动拼装管片”；2020-02-23 官方帖“Prufrock is alive” | Electrek 2020-02-25 |
| Prufrock-1 | 2022 年 2 月钻到 Resorts World | [Interesting Engineering](https://interestingengineering.com/innovation/musks-boring-companys-prufrock-1-tbm-surfaces-at-vegas-loop-station) |
| Prufrock-2 | 设计目标“每周 1 英里”；2026-03-09 完成 2.28 英里单条隧道，约 68,000 立方码土，约 4.8 英里皮带、6 台电机共 825 马力 | [TechCrunch 2022-04](https://techcrunch.com/2022/04/20/elon-musks-boring-company-raises-675m-to-scale-loop-projects)，[Teslarati 2026-03-10](https://www.teslarati.com/the-boring-company-prufrock-2-completes-new-vegas-loop-tunnel/) |
| Prufrock-3 | “每天 7 英里”的目标没有达成 | Wikipedia |
| Prufrock-4 | 长 308 ft、重 797,000 lb、推力最高约 4.7 百万 lb；实现 ZPIT；报道称可超过 1.6 km/周 | [Teslarati 2024-09-16](https://www.teslarati.com/the-boring-company-prufrock-5-teaser/)，[Inspenet 2025-09-16](https://inspenet.com/en/news/the-boring-company-launches-prufrock-4-its-new-unmanned-tunnel-boring-machine/) |
| Prufrock-5/6/7 | 在得州 Bastrop 制造中 | Inspenet 2025-09 |
| Prufrock-MB | “Main Beam”硬岩版；纳什维尔石灰岩；约 1.5 百万 lb 推力、4 百万 lb 以上撑靴力；MB1 15.5 英寸、MB2 17 英寸滚刀 | [官方 Prufrock 页](https://boringcompany.com/prufrock)，[官方 Series C/新闻页](https://www.boringcompany.com/seriescround)，Wikipedia，[Basenor 2026-09](https://www.basenor.com/blogs/news/nashvilles-music-city-loop-the-boring-companys-prufrock-machines-explained) |

## 二、模型用到的数据

| 数据 | 值 | 用法 | 来源 / 依据 |
|---|---|---|---|
| 隧道内径 | 12 ft = 3.6576 m | 管片内径 | 官方 [Tunnel Vision](https://www.boringcompany.com/tunnelvision)；纳什维尔“12-foot internal diameter”（Basenor）；迪拜 Loop 3.6 m（[Atlant Capital](https://atlant-capital.ae/boring-company-usd-3-billion-uae-led-round-150-km-tunnels/)） |
| 每环管片 | 6 块，每块约 3,750 lb（约 1.70 t），不到 1 分钟就位，全自动 | 拼装循环 | 官方 X 帖 [2086182038596415978](https://x.com/boringcompany/status/2086182038596415978)（经搜索摘要与 Basenor 转述核对） |
| 迪拜管片 | 首期 6.4 km 约 25,000 块、每块约 1,800 kg、总计约 45,000 t | 推算环宽、交叉核对单块质量 | 官方帖经 [Zawya](https://www.zawya.com/en/business/transport-logistics/dubai-loop-work-begins-as-production-starts-on-45000-tonne-tunnel-lining-400169) 等报道 |
| 目标速度 | 每周 1 英里（≈ 229.9 m/天） | 循环读数、钻入钻出用时 | 官方 Prufrock 页 |
| 连续掘进 | “所有软土盾构挖约 5 英尺、停下、拼衬砌、再开始”；Prufrock 边挖边拼 | 原理说明 | 官方 Prufrock 页 |
| Porpoising | 卡车运来，倾斜，24 小时内钻入地面；结束时钻出到拖车 The Monster 上 | 钻入钻出模式 | 官方 Prufrock 页（另有报道写 48 小时，以官方页为准） |
| ZPIT | 正常作业时隧道内无人，地面控制中心远程操作 | 系统说明 | 官方 Prufrock 页 |
| Prufrock-2 运输 | 一段约 465,000 lb，The Monster 约 140,000 lb | 资料说明 | 官方 X 帖 [2054314330842411421](https://x.com/boringcompany/status/2054314330842411421) |
| LVCC Loop | 约 1.7 英里（2024 年扩至 2.1 英里）、约 4,700 万美元固定价、3 站（后扩至 5 站）、约一年建成、2021 年开通 | 资料说明 | 官方 [LVCC 页](https://www.boringcompany.com/lvcc) |
| LVCC 埋深 / 速度 | 约 40 ft；第一条隧道 2019-11-15 开挖，约 49 ft/天 | 埋深示意、Godot 速度 | [Wikipedia: LVCC Loop](https://en.wikipedia.org/wiki/Las_Vegas_Convention_Center_Loop) |
| 传统地铁盾构 | 多伦多 Eglinton 线 6.5 m 盾构约 10 m/天 | 尺寸与速度对比 | [Metrolinx 背景资料](https://transittoronto.ca/archives/reports/eglinton-tbm-backgrounder-metrolinx.pdf)（经搜索摘要） |
| 单车道公路隧道 | 约 26–28 ft；直径减半、断面约四分之一 | 尺寸对比 | 马斯克 2017 TED 演讲，经 [Inverse](https://inverse.com/article/30971-elon-musk-ted-talk-tunneling-cheaper) 转述 |
| “一半时间在挖” | 软土盾构约一半时间在挖 | 原理说明 | 官方 FAQ，经 Inverse 报道转述（原 FAQ 未直接核对） |
| 蜗牛 Gary | 蜗牛比传统盾构快约 14 倍 | 页面趣闻 | 马斯克 TED / 官方 FAQ，经 Inverse、Input 报道 |
| 渣土砖 | 2018 年成立 The Brick Store，用隧道土做砖 | 只在 README 提及 | [TechCrunch 2018-11-16](https://techcrunch.com/2018/11/16/elon-musk-boring-company-the-brick-store/) |

## 三、推算值（不是官方规格）

| 值 | 计算 | 结果 |
|---|---|---|
| 开挖直径 | 68,000 yd³ × 0.7646 m³ ÷ (2.28 mi × 1609.3 m) = 14.17 m²；D = √(4A/π) | ≈ 4.25 m |
| 环宽 | 6.4 km ÷ (25,000 ÷ 6) | ≈ 1.54 m，模型取 1.5 m（约 5 ft，与官方“约 5 英尺”一致） |
| 管片厚度 | 6 × 1,701 kg ÷ 2,400 kg/m³ ÷ 1.5 m = π(Ro² − Ri²) | ≈ 0.232 m |
| 每米出渣 | π × 4.25² ÷ 4 | ≈ 14.2 m³（原状土，未计松散） |
| 一环用时 | 1.5 m ÷ (1 mi/周) | ≈ 9.4 分钟 |
| 断面比 | (8.53 ÷ 4.25)² | ≈ 4.0 |

`tests/check.mjs` 会重新计算并断言以上结果。

## 四、外观参考

没有找到授权明确、可以离线内嵌的实拍照片，所以页面不放参考图，也没有下载任何图片。外形依据文字描述（圆柱盾体、辐条式刀盘、拖车倾斜下钻、后配套拖车）和常见软土盾构的一般构型重建；配色为示意。

## 五、没有查到的内容

- Prufrock 的刀盘结构、刀具数量、转速和功率。
- 是否为土压平衡（EPB）盾构，是否使用螺旋输送机。
- 推进油缸数量和连续掘进时的分组方式。
- 盾体长度、盾构本体（不含后配套）长度和外径。
- 钻入钻出的坡度。

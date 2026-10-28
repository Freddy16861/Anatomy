# 核磁共振 MRI（MAGNETOM Vida）参考记录

调研日期：2026-10-29。原型：Siemens Healthineers MAGNETOM Vida（3 T，2017 年 ECR 发布，2018 年获红点、iF、德国设计奖）。

## 一、数据表

| 项目 | 取值 | 来源 | 页面用法 |
|---|---|---|---|
| 标称场强 | 3 T | Siemens 产品页 | 有依据 |
| 实际工作场强 | 2.8936 T（123.256 MHz） | Yale MR 中心 Prisma 磁体规格；Siemens 3 T 系列通用 | 有依据（同系列推定），取 2.894 T |
| 孔径 | 70 cm | Siemens 产品页 | 有依据 |
| 外罩长度 | 186 cm（cover to cover） | Siemens 产品页、Martinos 报价单 | 有依据 |
| 磁体长度 | 172 cm（不含外罩） | 联邦采购招标文件（36A79719Q0013） | 有依据 |
| 运行重量 | 7.35 t | Siemens 产品页 | 有依据 |
| 磁体重量 | 运输约 7,200 kg、装机 7,250 kg | Siemens 规划资料 | 有依据 |
| 整套重量 | 约 10,000 kg | Siemens 环境产品声明（EPD） | 有依据 |
| 磁体运输尺寸 | 204.8 × 245.3 × 217.1/227.3 cm | Siemens 规划资料 | 有依据，用于外罩上限 |
| 支脚 | 4 只，260 × 160 mm，1,800/1,711/1,651/2,088 kg | Siemens 规划资料 | 有依据 |
| 视野 | 55 × 55 × 50 cm³ | Siemens 产品页 | 有依据 |
| 梯度 | XQ 45 mT/m · 200 T/m/s（2.03 MW）；XT 60/200（2.70 MW） | Siemens 产品页 | 有依据 |
| 梯度线圈 | 1,030 kg，外径 92 cm，长 175.2 cm | Siemens 规划资料（服务信息） | 有依据 |
| 射频通道 | Tim [204 × 64]、[228 × 128] | Siemens 产品页 | 有依据 |
| 线圈 | BioMatrix Head/Neck 20/64、Spine 32/72 等 | Siemens 产品页 | 有依据 |
| 检查床 | 可移动：247 × 76 × 109 cm，270 kg；固定：250 kg | Siemens 规划资料 | 有依据 |
| 杂散磁场 | 40/20/10/5/3/0.9/0.5/0.05 mT：径向 1.54/1.69/1.87/2.03/2.16/2.50/2.65/4.80 m，轴向 2.02/2.28/2.60/2.95/3.24/4.10/4.65/8.10 m | Siemens 规划资料 | 有依据，直接用于等磁场线和外推 |
| 射频屏蔽 | 15–128 MHz 衰减 > 90 dB | Siemens 规划资料 | 有依据 |
| 冷却水 | SEP 柜 60 kW（XQ）/ 75 kW（XT），100 L/min | Siemens 规划资料 | 有依据 |
| 功耗 | 关机 4.3 kW、待机 8.4 kW、扫描 23.1 kW（XQ）/ 27.4 kW（XT） | Siemens EPD | 有依据 |
| 噪声 | 基本负荷 62.9 dB(A)、满负荷 102.9 dB(A)；8 小时平均 87.4 dB(A)（XQ） | EPD；规划资料 | 有依据 |
| 液氦 | 零液氦挥发；可省多达 1,300 L | Siemens 产品页、EPD | 有依据 |
| 液氦充注量 | 约 1,500 L | 行业通用说法（Vida 未公开） | 示意 |
| 最小房间 | 31 m²；房高 ≥ 240 cm；房长 ≥ 654 cm（可移动床） | 产品页；规划资料 | 有依据 |
| 对比机型 | Free.Max 0.55 T、80 cm、165 cm、< 3.2 t、0.7 L 液氦；Sola 1.5 T、70 cm、157 cm、4.2 t；Terra 7 T、60 cm、297 cm（磁体 270 cm）、< 25 t（磁体约 17 t） | Siemens 产品页、Academy、Terra 数据表 | 有依据 |
| 组织弛豫（3 T） | 白质 1084/69、灰质 1820/99、肌肉 1412/50、血液 1932/275 ms | Stanisz et al., MRM 2005 | 有依据 |
| 脂肪（3 T） | 382/68 ms | Gold et al., AJR 2004 | 有依据 |
| 脑脊液（3 T） | 约 4,163/1,800 ms | 文献量级 | 示意 |
| 物理常数 | γ̄ = 42.577478 MHz/T、γ = 2.6752219 × 10⁸ rad/s/T、ħ、k_B | CODATA | 有依据 |

### 由公开数据推算

- 拉莫尔频率 f = γ̄B₀ = 42.5775 × 2.894 = 123.22 MHz；1.5 T 63.9 MHz、7 T 298.0 MHz、0.55 T 23.4 MHz。
- 极化率 tanh(γħB₀/2kT)，T = 310 K：9.5 × 10⁻⁶；1 mm³ 水含 6.68 × 10¹⁹ 个氢核，多出 6.4 × 10¹⁴ 个。
- 梯度 45 mT/m 时 10 cm 频率差 191.6 kHz；爬升时间 45/200 = 0.225 ms。
- 1 ms 方波 90° 脉冲需要 B1 = (π/2)/(γ·1 ms) = 5.87 µT。
- 液氦 125 g/L，20 °C、1 atm 的氦气 0.166 g/L，气液比约 751；1,500 L 液氦 → 约 1,127 m³ 氦气，是 31 m² × 2.4 m 扫描室的 15 倍。
- 主线圈：按 2.894 T、轴上 z² 与 z⁴ 项为零、总磁偶极矩为零四个线性方程解出三对主线圈和一对屏蔽线圈的安匝数（`data.js` 的 `MAGNET`），轴上 50 cm 球内偏差 7 ppm（未匀场）；去掉屏蔽线圈后用主线圈磁偶极矩算出 0.5 mT 在轴向 18.7 m、径向 14.9 m（对比真实 4.65 / 2.65 m）。
- 钢瓶吸力：轴上磁场按规划表对数插值（外罩内为示意值），软钢 χ_eff = 10、饱和 M_s = 1.7 × 10⁶ A/m，F = M·V·|dB/dz|；5 kg 钢瓶在约 1.64 m 处吸力超过 300 N 握力，0.13 s 后以约 31 m/s 撞进孔洞（示意）。

### 数字冲突与取值

- **场强**：Siemens 页面统一写 3 T；Yale 公布同系列 Prisma 为 2.8936 T。Vida 未单独公布，页面取 2.894 T 并在读数里写“实际工作场强”，标称值仍写 3 T。
- **长度**：186 cm 为含外罩；招标文件说磁体 172 cm；规划资料运输长度 204.8 cm（含运输附件）。模型外罩 186 cm、真空容器 172 cm。
- **重量**：运行 7.35 t（产品页）、装机 7,250 kg（规划，磁体）、整套约 10 t（EPD，含柜体）。三者口径不同，页面分别注明。
- **0.5 mT 线**：规划资料给出 0.5 mT 与 0.9 mT 两个警示值；页面用 0.5 mT 作“起搏器与公众限值”。

### 没有查到、用通用设计补上的

- 磁体内部：真空容器、热屏蔽、液氦容器的半径与壁厚，热屏蔽温度，主线圈数量与位置，工作电流——按超导 MRI 磁体通用设计（专利 US 10415759、US 8797131，mriquestions.com）推测或本页求解，页面标“推测 / 示意”。
- 梯度绕组的真实图样（指纹形）——用马克斯韦对式分布线圈与 Golay 鞍形线圈代替，按毕奥–萨伐尔验证线性度。
- 射频体线圈的铜条数、长度——用 16 根鸟笼示意。
- 液氦充注量、冷头型号与位置、失超管路径。
- 检查床最低高度、台面截面——台面宽 50 cm 按孔径反推（保证能进 70 cm 孔），床身外形按照片。

## 二、实物外观参考

照片只作建模参考，不内嵌进页面。

| 部件 | 看到了什么 | 出处 | 模型怎么做 |
|---|---|---|---|
| 整体 | 白色、近似方形的外罩，侧面平直、上角大圆角、下角小圆角；底部一圈略深的灰色踢脚；侧面中部有一块浅灰的圆角凹板 | Siemens 产品页主图 hero-image、侧视图 side、3/4 视图 mx_mri_magnetom-vida | 圆角轮廓挤出 + 踢脚 + 两侧凹板 |
| 前脸 | 一块几乎占满高度的大圆盘（略凸），中间是带喇叭口的孔洞，喇叭口唇边有一圈灯光 | hero-image、3/4 视图 | 挤出圆环加倒角，回转喇叭口，发光圆环 |
| 操作面板 | 孔洞左上、右上各一块竖向触摸屏（Select&GO），略向内倾；两侧中部偏上各一个圆形转轮 | hero-image、Select&GO 图 | 圆角框 + 屏幕贴图（界面示意），转轮为圆环 + 圆盘 |
| 标识 | 右上 “SIEMENS Healthineers”（青绿 + 橙），左下橙色条 “MAGNETOM Vida / A BioMatrix System” | hero-image | 文字贴图 |
| 检查床 | 台面长、前端圆润；柱身是一叠横向的白色“板片”；底座带 4 个脚轮，脚端有把手；台面侧面近磁体处有红色按钮 | 3/4 视图、侧视图、BioMatrix Interfaces 图 | 台面 + 侧轨 + 床垫，7 片叠板（随升降缩放），底座 + 脚轮 + 把手，红色按钮 |
| 头线圈 | 白色笼状，开放式面部窗口 | 3/4 视图 | 下托 + 带窗口的上半部分（可抬起），镜子 |
| 孔内 | 白色内衬，顶上一条灯带 | magnet-and-gradient-power 图（从孔内看出去） | 内衬 + LED 条 |

### 从照片量的尺寸

- 侧视图（side）：外罩深 235 px 对应 186 cm，比例 0.79 cm/px；外罩高 265 px → 约 210 cm，与运输高度 217.1 cm 一致，模型取 217 cm。台面顶面离地约 103 px → 约 81 cm（未对接状态）；对接高度按孔径推算为孔中心下 17 cm。
- 3/4 视图：外罩宽略大于高，取 230 cm（运输宽 245.3 cm 含服务塔）。前脸圆盘直径约为外罩高的 90%，取 196 cm。
- 孔中心高度：照片上孔洞大致在外罩竖直中部，取离地 106 cm（推测）。

### 截图与实拍的对比（交付前）

| 方面 | 对比结果 | 处理 |
|---|---|---|
| 外罩比例与圆角 | 一致：上大圆角、下小圆角、侧面凹板、踢脚 | — |
| 前脸 | 圆盘、喇叭口、灯圈、两屏两转轮、标识位置一致 | — |
| 屏幕 | 实拍为 Siemens 自有界面；模型为示意界面 | 写进已知不足 |
| 检查床 | 叠板柱身、脚轮、红色按钮一致；实拍台面前端更薄、带凹槽 | 写进已知不足 |
| 冷头 | 实拍完全藏在外罩里，看不到 | 模型冷头压低到外罩内，只在剖视与安全模式露出 |
| 背面 | 没有找到清晰的背面照片 | 背面按前脸简化（较小的圆盘与喇叭口），标推测 |

## 三、链接

1. MAGNETOM Vida 产品页（产品照）：https://www.siemens-healthineers.com/en-us/magnetic-resonance-imaging/3t-mri-scanner/magnetom-vida
2. Vida 技术规格（Siemens 加拿大）：https://siemens-healthineers.com/fr-ca/magnetic-resonance-imaging/3t-mri-scanner/magnetom-vida
3. MAGNETOM Vida Basic Planning Information：https://content.doclib.siemens-healthineers.com/rest/v1/view?document-id=412114
4. MAGNETOM Vida Environmental Product Declaration：https://marketing.webassets.siemens-healthineers.com/47d32e8791d823d1/2f8dab9f9a34/siemens-healthineers_MRI_MAGNETOM_Vida_EPD_Update_2019_07.pdf
5. Yale MR 中心磁体规格（Prisma 2.893620 T）：https://medicine.yale.edu/biomedical-imaging-institute/core-facilities/mr-core/facilities-and-resources/magnetic-specifications/
6. MAGNETOM Terra 产品页：https://www.siemens-healthineers.com/en-us/magnetic-resonance-imaging/7t-mri-scanner/magnetom-terra
7. MAGNETOM Sola 产品页：https://www.siemens-healthineers.com/en-ca/magnetic-resonance-imaging/0-35-to-1-5t-mri-scanner/magnetom-sola
8. MAGNETOM Free.Max 系统概览（Siemens Academy）：https://academy.siemens-healthineers.com/en-us/mr-free-max-system-overview
9. Stanisz GJ et al., T1, T2 relaxation and magnetization transfer in tissue at 3T, MRM 2005：https://doi.org/10.1002/mrm.20605
10. mriquestions.com 超导磁体结构：https://mriquestions.com/superconductive-design.html
11. 梯度噪声综述（Frontiers in Physics 2022）：https://www.frontiersin.org/journals/physics/articles/10.3389/fphy.2022.907619/full
12. 低温恒温器与热屏蔽专利：US 10415759、US 8797131（USPTO）
13. AuntMinnie：Siemens to launch new 3T Vida at ECR 2017：https://www.auntminnie.com/clinical-news/mri/article/15617005/siemens-to-launch-new-3t-vida-mri-scanner-at-ecr-2017
14. FDA 510(k) K181433（MAGNETOM Vida）：https://fda.innolitics.com/device/K181433

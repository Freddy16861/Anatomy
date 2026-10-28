# ECMO（Getinge Cardiohelp + HLS Module Advanced 7.0）参考记录

调研时间：2026-10-28。本页所有数字都写在 `src/data.js` 的 `PUBLIC` 里，并在下表注明来源。本页是科普示意，不是临床指南。

## 一、数据表

| 项目 | 取值 | 来源 | 备注 |
|---|---|---|---|
| 主机尺寸 | 255 × 315 × 427 mm（宽 × 高 × 深）；护杆打开高 455 mm | [Getinge US 产品页](https://getinge.com/us/products/cardiohelp-system) | Soma Technology 规格单一致 |
| 主机重量 | 约 12 kg | Getinge US | [Soma Technology](https://www.somatechnology.com/wp-content/uploads/2026/04/Maquet-Cardiohelp-System-ECMO-Machine.pdf) 写 10 kg；页面取官方 12 kg |
| 电池 | 两块锂离子，10.8 V，6450 或 9210 mAh；满电至少 90 min | Getinge US | |
| 功耗 / 电源 | 140 VA；100–240 V AC | Getinge US | |
| 屏幕 | 5.7 英寸 LCD 触摸屏 | Soma Technology | Getinge 未列尺寸；Cardiohelp II 屏幕更大（Getinge 传单，未取） |
| 监测（配 HLS Set Advanced） | 3 个压力（2 个实测 + ΔP）、2 个温度、2 个气泡、1 个流量、1 个静脉探头（Hb、Hct、SvO₂、温度） | Getinge US | |
| HLS 7.0 流量 / 转速 | 0.5–7 L/min；0–5,000 rpm | Getinge US、HLS 产品页 | HLS 5.0 为 0.5–5 L/min |
| 膜面积 / 换热面积 | 1.8 m² PMP / 0.4 m² | Getinge US | 5.0：1.3 / 0.3 m² |
| 预充量 | 模块 273 mL；整套（2 × 2.3 m 管路）600 mL | Getinge US | |
| 最大扫气 | 14 L/min | Getinge US | 5.0：10 L/min |
| 涂层 | BIOLINE，最长 30 天；SOFTLINE（HIT 版）5 天 | Getinge 资料（经检索摘要） | |
| 模块结构 | 两段纤维包：第一段换热纤维与氧合纤维交叉成垫，第二段只有氧合纤维；流道：入口（静脉测量池）→ 离心泵 → 膜肺 → 动脉压力与温度传感器 → 出口 | HLS Set Advanced 使用说明（经检索摘要） | 纤维取向未查到，模型按交叉网格示意 |
| PMP 纤维 | 外径 380 ± 30 µm、内径 200 ± 50 µm、壁厚 90 ± 10 µm | [Membrana OXYPLUS 90/200 数据表](https://documents.thermofisher.com/TFS-Assets/BPD/Datasheets/DTAS-15349984_moem-membrana-oxyplus-capillary-membrane-pmp90-200-datasheet-pdfa-en-gbl-FWR.pdf) | 同类纤维；HLS 用的具体纤维未公开 |
| VV 接法与插管 | 股静脉引流 + 右颈内静脉回输；引流尖端在 IVC–RA 交界附近；25 Fr 适合 180 cm 男性，重症可用 29 Fr | [ELSO 2021 VV 指南](https://pmc.ncbi.nlm.nih.gov/articles/PMC8315725/)、[Wikipedia](https://en.wikipedia.org/wiki/Extracorporeal_membrane_oxygenation) | 回输 21 Fr 为示意 |
| 起步参数 | 血流 2 L/min、扫气 2 L/min，慢慢调；流量受管径限制常为 5–6 L/min | ELSO 2021 | |
| 氧含量公式 | CaO₂ = Hb × 1.39 × SaO₂ + 0.0034 × PaO₂（Hb 按 g/L） | ELSO 2021 | 模型用常见的 1.34 × Hb(g/dL) × 10 |
| 再循环 | 膜后血被引流管直接抽回；净支持约等于（ECMO 流量 − 再循环流量）/ 心输出量 | ELSO 2021 | 再循环随距离的衰减公式为示意 |
| 吸瘪 | 流量比基线掉 1–2 L/min 以上 | ELSO 2021 | 模型以引流压 < −100 mmHg 作为警示阈值（示意） |
| 南北综合征 | VA 时上下半身存在差异性氧合，自身肺差、左心恢复时更明显；可改腋动脉回输等 | [ELSO 回路指南](https://elso.org/Portals/0/files/pdf/ELSO_Guidelines_for_Adult_and_Pediatric_Membrane_Oxygenation_Circuits.pdf)、Frontiers 2021 综述 | 分支分流比例为示意 |
| 抗凝 | 肝素，ACT 300–350 s | Wikipedia | |
| 试验 | CESAR 2009：6 个月存活 63% vs 47%；EOLIA 2018：60 天死亡率 35% vs 46%（不显著，对照组 28% 交叉） | Wikipedia | |
| 历史 | Hill 1971/1972 首例成人 VA，约 75 h；Bartlett 1975 Esperanza | [密歇根大学](https://www.newswise.com/articles/robert-h-bartlett-father-of-ecmo-dies-at-86)、综述 | Hill 的年份有 1971/1972 两种说法 |
| Cardiohelp 上市 | FDA 510(k) K102726 | [Innolitics FDA 数据库](https://fda.innolitics.com/device/K102726) | 页面写“2010 前后” |
| 普及 | 中国大陆 2023 年约 2,857 台 | Wikipedia 汇编 | |
| 人肺面积 / 屏障 | 约 70 m²（50–100）/ 约 0.6 µm | 教科书生理学 | |

## 二、实物外观参考

只作建模参考，图片未嵌入页面。

### 主机（[Getinge INT 产品页](https://www.getinge.com/int/products/cardiohelp-system/) 三张产品图）

- **3/4 视角（cardiohelp-system-1000x1000）**：银色拉丝铝盒，四角圆润；一端是白色面板：上方 MAQUET 字样，左侧彩色屏（开机显示 GETINGE 标志），右侧 2 × 2 圆形按键与一个大银色旋钮（印 CARDIOHELP）；下方黑色接口条：电源开关、一排圆形插座、红色插座。两侧深蓝色圆管护杆，各成一个大圆角矩形；顶部一根银色 U 形提手，靠模块端有一根短立柱。
- **侧视（cardiohelp-system-1706x1280-3）**：侧面印 “CARDIOHELP MAQUET”，有一组横向散热栅；护杆在模块端向外包住红色模块；模块凸出主机端面约 100 mm。
- **模块端（hls-set-advanced-1280x1280-3）**：护杆上翻呈高 U 形；端面银色面板，右半是 3 列黑色传感器插座，左半装模块，模块斜 45°。

**测量**：以主机宽 255 mm 为比例尺，模块端面图上主机端面宽 160 px，钻石对角约 157 px → 对角约 230–250 mm（透视放大），取边长 164 mm（对角 232 mm）；模块中心距端面中线约 −33 px → 偏 53 mm。

### HLS 模块（[HLS Set Advanced 产品页](https://www.getinge.com/int/products/hls-set-advanced/) 三张图）

- **侧视（-1）**：红色竖向骨架贯穿上下，顶部红色圆柱帽，骨架侧面白色标签 “MAQUET / HLS MODULE / ADVANCED 7.0 / Heart-Lung Support”，下接蓝色条 “BIOLINE COATING” 和一段横向肋纹；一侧是透明方形（钻石）外壳，另一侧是透明圆顶（泵）并带黄色小帽；底部伸出两根红色短管，透明接头带红、蓝管帽。
- **近景（-2）**：透明外壳内可见纤维垫纹理；透明接头上有白色小帽（测压口）；底部三根红色接头。

### 模型对照

| 部件 | 资料里的样子 | 模型做法 |
|---|---|---|
| 主机外壳 | 银色拉丝铝，圆角 | 圆角挤出 + 程序生成拉丝贴图 |
| 护杆 | 深蓝色圆管，两侧闭环，模块端可上翻 | 两侧闭环管 + 模块端铰接横杆（翻开 72°） |
| 操作面 | 屏、2 × 2 按键、大旋钮、接口条 | 按照片位置；屏幕内容由模型实时绘制 |
| 模块端面 | 3 列传感器插座 + 模块座 | 3 × 5 插座 + 驱动凹座 |
| 模块 | 钻石形透明外壳、红色骨架与顶帽、底部红色接头、背面透明泵罩 | 按照片比例；运行时外壳内填血色 |
| 纤维 | 白色交叉纤维垫 | 实例化圆柱，画粗约 7 倍 |

**与实拍的已知差异**：模块红色边框比实物略宽；接头与探头的形状简化；主机侧面散热栅位置为估计；屏幕界面不是 Cardiohelp 的真实界面。

## 三、没查到的内容（模型用通用设计补上）

- 主机内部布局（电机、电池、主板位置）——按同类便携泵推测。
- HLS 模块内部的叶片数、纤维取向与层数——示意。
- 回输管、远端灌注管的具体规格——按常见尺寸示意。
- 泵的 H–Q 曲线、膜肺传质系数——按公开上限标定的示意常数。

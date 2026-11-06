# 参考资料：Galaxy Z Fold7 与 Armor FlexHinge

调研日期：2026-11-04 至 11-05。照片与视频只作建模参考，未嵌入页面。

## 数据表

| 数据 | 取值 | 来源 | 备注 |
|---|---|---|---|
| 展开尺寸 | 158.4 × 143.2 × 4.2 mm | TechRadar 规格页；Samsung 新闻稿 | 多家一致 |
| 合上尺寸 | 158.4 × 72.8 × 8.9 mm | 同上 | Samsung 脚注：8.9 mm 在铰链处测量 |
| 重量 | 215 g | 同上；SHI 规格页 | |
| 内屏 | 8.0″，2184 × 1968，120 Hz | TechRadar | |
| 外屏 | 6.5″，21:9，2520 × 1080 | TechRadar；Samsung 产品页（21:9） | |
| 电池 | 4,400 mAh（典型）/ 4,272 mAh（额定），两块 | Ubergizmo；Samsung 英国对比页；iFixit | 页面用典型值 |
| 防护 | IP48 | Notebookcheck | |
| 七代厚度（合上 / 展开） | Fold 17.1/7.6、Fold2 16.8/6.9、Fold4 15.8/6.3、Fold5 13.4/6.1、Fold6 12.1/5.6、Fold7 8.9/4.2 mm | Samsung Newsroom“From 17.1 mm to 8.9 mm” | Fold3 16.0/6.4 mm 取自 Samsung 规格（新闻稿未列） |
| 铰链演进 | Fold2 Hideaway Hinge 60 多个零件；Fold4 直线机构取代齿轮；Fold5 Flex Hinge 四根驱动轴、水滴；Fold6 对称双轨道、Flex 模式 75°–115°；Fold7 Armor FlexHinge | 同上 | |
| Armor FlexHinge | 比上一代薄 27%、轻 43%；新合金屈服强度 +14%；转动与支撑零件更薄；翼板开得更大、屏幕更平；多轨道结构分散应力 | Samsung Mobile Press“The Breakthroughs…”；Samsung US Newsroom；Droid Life | |
| 屏幕 | 屏幕薄 39%；钛基格子取代碳纤维，耐用 +64%；UTG 比 Fold6 厚 50% | Samsung Mobile Press | |
| 材料 | 外屏 Gorilla Glass Ceramic 2；背板 Victus 2；Advanced Armor Aluminum 韧 10% | Samsung；Notebookcheck（JerryRigEverything） | 新闻稿正文写 Ceramic 21、脚注写 Ceramic 2，页面用 Ceramic 2 |
| 50 万次 | Bureau Veritas，25 °C，13 天，屏幕无损；Fold6 为 20 万次 | Notebookcheck；Tom's Guide；SamMobile（引 Samsung Display） | 有报道把它说成铰链寿命，原文是屏幕面板试验 |
| 耐用测试 | 铰链耐沙尘、反折不坏；内屏 2 级划痕 | Notebookcheck（JerryRigEverything） | |
| 可修复性 | iFixit 3/10，双电池，大量胶粘 | Android Authority；9to5Google | |
| 水滴铰链结构 | 基座 + 两个摆动滑块（带齿）+ 同步惰轮 + 两块摆板（弧形凸轮、两处定位凹槽）+ 板簧（悬停摩擦）+ 滑块座（斜面）；滑块座随机身转 90°，摆板转过 90° 到约 102° | Partstech 专利 KR102812957B1（Google Patents） | Samsung 未公开 Fold7 铰链内部；本页结构以此为参照 |
| 同步齿轮 | 多个直齿轮相互啮合，使两轴反向同步转动 | 美国专利 11720153；Apple 专利申请 20240147644 | 通用做法 |

## 由公开数据推算

- 合上时两半屏幕间隙：8.9 − 2 × 4.2 = **0.5 mm**（假设铰链处厚度 = 两半厚度 + 间隙）。
- 试验速度：500,000 ÷ 13 = 38,462 次 / 天，每次 2.25 s；每天 100 次可用 13.7 年（Notebookcheck 文中“10 年”为保守说法）。
- 半边质量 107.5 g（整机均分），重心取半宽 36.4 mm。
- 合上宽度：本页弯曲段与书脊几何给出 72.88 mm，与官方 72.8 mm 差 0.08 mm。

## 实物外观参考

官方照片：GSMArena 官方图集（samsung-galaxy-z-fold7-1…5.jpg）、Samsung 产品页（Blue Shadow 配色）。

| 部件 | 照片里看到的 | 模型怎么做 |
|---|---|---|
| 整体 | 合上是细长直板，侧面平直，四角圆；展开近方形 | 两半机身各 61.4 × 158.4 mm，外侧圆角 5.2 mm，内侧（铰链侧）直角 |
| 配色 | Blue Shadow：深海军蓝背板，同色系金属中框 | 中框拉丝深蓝金属，背板磨砂深蓝玻璃 |
| 外屏 | 21:9 长条屏，顶部居中挖孔 | 64.9 × 151.4 mm 屏幕区（由 6.5″、21:9 换算），顶部居中挖孔 |
| 内屏 | 8″，右半屏右上角挖孔前摄 | 整块屏幕一张连续曲面，右上角挖孔 |
| 背面相机 | 背面左上角（远离铰链一侧）竖直药丸形模组，三颗镜头竖排，旁边闪光灯 | 11.5 × 40 mm 药丸凸台，三个镜头，闪光灯与传感器在内侧 |
| 书脊 | 合上时可见整条铰链盖，与中框同色 | 8.9 mm 宽的槽形铰链盖，两端倒圆 |
| 按键 | 外屏一侧的长边（远离铰链）上：电源键（指纹）与音量键 | 左半边外侧边两个按键 |

尺寸换算：外屏宽 = 164.8 mm × 9 / √(21² + 9²) = 64.9 mm，高 151.4 mm。

## 冲突与取舍

- **50 万次是屏幕还是铰链**：多数媒体写“铰链 50 万次”，Samsung Display 原文是面板与设备的开合试验。页面写“开合 50 万次、屏幕无损”。
- **Gorilla Glass Ceramic 2 / 21**：新闻稿正文与脚注不一致，取脚注的 Ceramic 2（与 JerryRigEverything 报道一致）。
- **“双轨道”还是“多轨道”**：Fold6 为对称双轨道（Samsung），Fold7 新闻稿称多轨道（multi-rail）。

## 没查到的内容（模型里为示意）

- Fold7 铰链内部零件图、齿轮数、凸轮形状、弹簧参数——按专利与同类铰链示意，并在页面标注。
- 屏幕弯曲半径、弯曲段长度、各层厚度——Samsung 未公开，按几何约束（8.9 mm、0.5 mm 间隙）推出。
- 主板与电池的具体布局——iFixit 只确认双电池，布局示意。
- 试验机外形——没有官方清晰照片，按常见折叠试验机示意。

## 链接

1. Samsung Newsroom UK — From 17.1 mm to 8.9 mm: https://news.samsung.com/uk/from-17-1-mm-to-8-9-mm-the-galaxy-z-folds-journey-to-becoming-48-thinner
2. Samsung Mobile Press — The Breakthroughs Powering Samsung’s Thinnest, Most Refined Foldables: https://samsungmobilepress.com/articles/the-breakthroughs-powering-samsungs-thinnest-most-refined-foldables
3. Samsung US — Galaxy Z Fold7 product page: https://www.samsung.com/us/smartphones/galaxy-z-fold7/
4. TechRadar — Galaxy Z Fold 7 specs: https://www.techradar.com/phones/samsung-galaxy-phones/samsung-galaxy-z-fold-7-specs
5. Notebookcheck — expected to withstand at least 500,000 folds: https://www.notebookcheck.net/Samsung-Galaxy-Z-Fold7-expected-to-withstand-at-least-500-000-folds.1064845.0.html
6. Notebookcheck — durability tested by JerryRigEverything: https://www.notebookcheck.net/Samsung-Galaxy-Z-Fold-7-durability-tested-by-JerryRigEverything.1070301.0.html
7. Android Authority — iFixit repair score: https://www.androidauthority.com/galaxy-z-fold-7-repair-score-ifixit-3584265
8. Tom's Guide — half a million folds: https://www.tomsguide.com/phones/samsung-phones/samsung-galaxy-z-fold-7-can-survive-half-a-million-folds-according-to-independent-testing-and-thats-a-massive-upgrade
9. Ubergizmo — Fold 7 specs (battery, hinge): https://www.ubergizmo.com/2025/07/galaxy-z-fold-7-samsungs-slimmest-and-lightest-foldable-featuring-a-200mp-camera
10. Droid Life — hinge 27% thinner, 43% lighter: https://www.droid-life.com/2025/07/18/the-galaxy-z-fold-7-is-so-insanely-thin/
11. Google Patents — KR102812957B1 waterdrop hinge module (Partstech): https://patents.google.com/patent/KR102812957B1/en
12. USPTO — US 11720153 hinge with double synchronously rotatable axles: https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11720153
13. GSMArena — Galaxy Z Fold7 official pictures: https://www.gsmarena.com/samsung_galaxy_z_fold7-pictures-13826.php

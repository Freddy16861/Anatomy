# Meta Ray-Ban Display + Meta Neural Band 参考记录

调研时间：2026-10-28。本页所有数字都写在 `src/data.js` 的 `PUBLIC` 里，并在下表注明来源。

## 一、数据表

| 项目 | 取值 | 来源 | 备注 |
|---|---|---|---|
| 眼镜重量 | 69 g（标准）/ 70 g（大号） | Meta 规格表（经 [VR/AR Wiki](https://vrarwiki.com/wiki/Ray-Ban_Display) 汇编）；UploadVR、Tom's Guide | 普通 Ray-Ban 约 45 g、Ray-Ban Meta 约 52 g（UploadVR 上手文） |
| 总宽 / 镜片高 / 镜腿 | 150 mm / 48 mm / 129 mm（大号 135 mm） | Meta 规格表（经 VR/AR Wiki） | 镜片宽 50、鼻梁 22 为按 Wayfarer 50□22 推测 |
| 显示 | 单眼（右）600 × 600、42 像素/度、20° 对角、90 Hz（静态 30 Hz） | Meta；UploadVR；Road to VR | 600 ÷ 42 ≈ 14.3°/边，对角 ≈ 20.2°，与官方一致 |
| 亮度 | 30–5,000 nits | Meta；Guttag 实测约 5,000 | |
| 漏光 | 约 2% | Meta（Road to VR 转述）；Guttag 实测约 1.5% | 页面用 2% |
| 波导 | 几何反射式（Lumus），每面约 5%，上方扩展镜 + 下方出射镜 | [iFixit](https://www.ifixit.com/News/113543)；[Guttag](https://kguttag.com/2025/10/30/meta-ray-ban-display-part-1-lumus-waveguide-omnivision-lcos-and-goertek-projection-engine/)；Lumus 2026-01 确认（经 VR/AR Wiki） | 镜面数量官方未公布 |
| LCoS | OmniVision OP03010，3.8 µm 像素，原生 648 × 648 | iFixit；Guttag | |
| 光机光路 | RGB LED（红蓝同基板 + 二向色镜）→ 复眼匀光（两片微透镜阵列）→ 预偏振 / PBS → QWP + PBS 底部凹面镜 → LCoS → 侧面射出 | Guttag | 光机由歌尔设计制造（Guttag 转述，二手说法） |
| 光通量 | 约 1 lm | Radu Reit 实测（Guttag 引用） | |
| 功耗 | 屏幕 + 声音约 0.38 W、拍照约 1 W、录像约 1.7 W | Guttag | |
| 电池 | 960 mWh，左镜腿，胶粘 | iFixit | |
| 续航 | 混合 6 h；折叠充电盒合计 30 h | Meta 新闻稿 | |
| 芯片 | 骁龙 AR1 Gen 1、2 GB LPDDR4X、32 GB，右镜腿 | iFixit；UploadVR | |
| 摄像头 | 12 MP、3× 变焦、3024 × 4032 照片、1440 × 1920 @30 视频 | Meta 产品页；零售商规格 | |
| 麦克风 / 扬声器 | 6 / 2 | Meta 规格表（经 VR/AR Wiki）；iFixit（扬声器焊接） | 麦克风数量说法不一：Road to VR 写 5，Tom's Guide 写“两侧各二 + 接触式” |
| 防水 | 眼镜 IPX4；腕带 IPX7 | iFixit、零售商；Meta | Gulf News 写眼镜 IPX7，与多数来源冲突，不采用 |
| 度数 | −4 到 +4（SPH + CYL），CYL ≤ 4，单光 | Meta FAQ | |
| 价格 / 发布 | 799 美元含腕带；2025-09-17 发布，09-30 美国开售 | Meta 新闻稿 | |
| 腕带材料 / 尺码 / 续航 | Vectran、3 个尺码、18 h | Meta 新闻稿与配件页 | |
| 腕带重量 / 电池 | 42 g / 134 mAh | Tom's Guide（经 VR/AR Wiki） | |
| 腕带电极（研究原型） | 48 个电极、16 个双极通道、2 kHz、2.46 µVrms、20–850 Hz、直径 6.5 mm、成对电极中心距 20 mm、增益 190 | [Nature 2025](https://www.nature.com/articles/s41586-025-09255-w) 与 [bioRxiv 预印本](https://www.biorxiv.org/content/10.1101/2024.02.23.581779v2.full) | 消费版通道数官方未公布；第三方 wiki 写 16 通道 |
| 特征与模型 | 80 ms 窗、50 Hz 输出；手势用 1D 卷积 + 3 层 LSTM；手写用 Conformer | 预印本 Methods | 本页解码器只借用了窗长与步长 |
| 性能 | 手写 20.9 词/分（Nature）；个性化提升 16%（Nature）；手势 0.88 次/秒（预印本最后一组中位数） | Nature；预印本 | 预印本摘要为 17.0 词/分，与 Nature 版不同，页面用 Nature 版 |
| 手势集 | 捏食指=选择；捏中指=返回，双击=亮灭屏；拇指沿食指滑=方向；捏住转腕=音量/变焦；拇指双击=Meta AI | UploadVR、Road to VR 上手；Meta 帮助中心 | |
| 研究规模 | 近 20 万名研究参与者 | Meta 新闻稿 | |
| Orion | 98 g、70°、碳化硅波导、配计算盒与肌电腕带，未上市 | Meta Connect 2024 | |

## 二、实物外观参考

只作建模参考，图片未嵌入页面。

### 眼镜（[Meta 商店：黑色 + 灰色 Transitions 镜片](https://www.meta.com/ai-glasses/meta-ray-ban-display-glasses-and-neural-band/)，3/4 视角两张）

- **镜框正面**：Wayfarer 造型，上沿近乎平直、外上角上翘，镜框明显比普通 Wayfarer 厚。镜片为上宽下窄的梯形，外侧边向内斜，下缘圆。按 150 mm 总宽作比例尺量：上沿厚约 9–10 mm，外侧（含端片）约 14 mm，下沿约 6 mm → `glasses.js` 的 `HALF` 轮廓与 `data.js` 的 `LENS_PTS`。
- **两角圆孔**：镜框两个外上角各有一个圆形开孔：佩戴者左侧较大（带金属圈，摄像头），右侧较小（指示灯）。依据：右镜片后方能看到光机方块，可确定照片中哪一侧是右眼。
- **镜片上的标识**：左镜片外上角有 “Ray-Ban” 草书字样。
- **镜腿**：亮面，根部很粗（按照片估高约 15 mm、厚约 7.6 mm），往后逐渐变细；外侧靠铰链处有 Meta 的 ∞ 标识；右镜腿外侧是触控区。
- **光机位置**：从 3/4 视角能看到右镜片后、铰链附近有一个方块凸起，与 iFixit 说的“投影机在右臂”一致 → 模型在右镜腿根部内侧做了一个凸起外壳。
- **波导外观**：Road to VR 提到从外面能看到“靠镜腿一侧的细小斜纹”，对应扩展区的斜镜面 → 模型把扩展镜做成从正面看是斜线。

### 腕带（[Meta 商店：Neural Band 沙色](https://www.meta.com/ai-glasses/accessories/neural-band/?variant=sand)，侧视、俯视、左右 3/4 共四张）

- **编织面**：细密的菱形斜纹编织，沙色是灰米色，深浅纱线交错 → `materials.js` 的 `weave()`。
- **顶部模块**：在带子内侧、手背一侧，深灰色硬壳，内表面中间有一个药丸形指示灯；外侧完全被编织带覆盖（俯视图看不到模块）。
- **电极**：内侧一圈横向（沿带宽方向）的药丸形金属棒，凸出带面；每根是“亮金属 | 深色环 | 亮金属 | 深色环 | 亮金属”的三段式，与论文“每通道 3 个电极（两个感应 + 一个参考）”一致。侧视照片中下半圈可见约 7 根、模块两端各 1 根。
- **带尾与扣**：带子绕过一圈后，带尾在外侧重叠一段，穿过一根横跨带宽的金属扣（深枪色）。
- **比例**：俯视图中带宽与模块长度之比约 1 : 1.3；论文的成对电极中心距 20 mm、直径 6.5 mm，要求电极棒长至少约 27 mm，所以带宽取 30 mm。

### 量取与推算

- 镜框截面：以总宽 150 mm 为比例尺，在正面照上量上沿、外侧和下沿的像素厚度后换算。
- 腕带周长：尺码 2 按腕宽 56 mm、厚 40 mm 的椭圆估算，周长约 152 mm（示意）。
- 电池体积：960 mWh ÷ 3.85 V ≈ 249 mAh；按约 400 Wh/L 估约 2.4 cm³，模型做成 4.4 mm 厚、10→7 mm 高、55 mm 长的楔形软包。

## 三、说法冲突与取舍

| 项目 | 说法 | 取值与理由 |
|---|---|---|
| 漏光 | Meta 2%；Guttag 实测约 1.5% | 页面用 2%（官方），说明写出 1.5% |
| 麦克风 | 规格表 6；Road to VR 5；Tom's Guide 写两侧各二加接触式 | 用 6，位置标示意 |
| 眼镜防水 | IPX4（iFixit、零售商）；IPX7（Gulf News） | 用 IPX4，IPX7 为腕带 |
| 手写速度 | Nature 20.9 词/分；预印本 17.0 | 用 Nature 正式版 |
| 腕带充电盒 | Techpoint 说腕带有充电盒加 24 h；EE 与 Meta 说的是眼镜的盒子 | 不采用腕带充电盒 |
| 波导供应商 | iFixit 推测 Schott + Lumus；Guttag 一开始存疑 | 2026-01 Lumus 公开确认后按 Lumus 写 |

## 四、没查到的内容（模型里用通用设计补上，页面标“示意/推测”）

- 波导中扩展镜与出射镜的数量、间距、倾角，出光区尺寸，耦合效率。模型取 6 + 8 面、2–3.4 mm 间距，耦合 0.9 用来复现 5,000 nits。
- 光机内部各元件尺寸、位置。
- 右镜腿主板形状、元件排布；电芯形状；扬声器与麦克风的精确位置。
- 消费版腕带的通道数、电极数、模块内部（电池、MCU、AFE、IMU、马达）布局。
- 腕带的解码算法：Meta 用深度网络，本页用“均方根特征 + 模板相似度”的教学模型；肌肉位置、信号幅度为示意。
- 显示内容 UI：本页界面为示意，不是 Meta 的界面截图。

## 五、链接清单

1. Meta 新闻稿：https://about.fb.com/news/2025/09/meta-ray-ban-display-ai-glasses-emg-wristband/
2. Meta 产品页与 FAQ：https://www.meta.com/ai-glasses/meta-ray-ban-display/
3. Meta 商店（眼镜 + 腕带照片）：https://www.meta.com/ai-glasses/meta-ray-ban-display-glasses-and-neural-band/
4. Meta 商店（Neural Band 照片）：https://www.meta.com/ai-glasses/accessories/neural-band/?variant=sand
5. iFixit 拆解：https://www.ifixit.com/News/113543
6. Karl Guttag Part 1：https://kguttag.com/2025/10/30/meta-ray-ban-display-part-1-lumus-waveguide-omnivision-lcos-and-goertek-projection-engine/
7. Nature 2025：https://www.nature.com/articles/s41586-025-09255-w
8. bioRxiv 预印本：https://www.biorxiv.org/content/10.1101/2024.02.23.581779v2.full
9. UploadVR 上手：https://www.uploadvr.com/meta-ray-ban-display-hands-on-meta-neural-band/
10. Road to VR 上手：https://www.roadtovr.com/hands-on-meta-ray-ban-display-glasses-neural-band-offer-a-glimpse-of-future-ar-glasses/
11. VR/AR Wiki 规格汇编：https://vrarwiki.com/wiki/Ray-Ban_Display 、https://vrarwiki.com/wiki/Neuralband
12. Hackaday 关于波导：https://hackaday.com/2025/10/09/the-fascinating-waveguide-technology-inside-metas-ray-ban-display-glasses

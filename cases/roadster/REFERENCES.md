# Roadster 照片与视频观察记录

本次修订按实车照片重建可旋转三维外观，保留爆炸、倒挂、爬墙、腾空翻转降落四种动作。外形为人工参考重建；不是 Tesla 发布的三维模型，也不是多视图摄影测量结果。内部未公开的安装、管路与精确几何为示意。

## 实际查看的参考

- [Autoweek：Tesla 发布的原型照片](https://www.autoweek.com/photos/a74159298/gallery-tesla-roadster-photos/)：实际打开并查看车尾牌照、轮毂中心与前盖原图。车尾文字确认是 **RDSTR**，轮毂中心有 Tesla 的 T 标识；所查看的前盖近照没有出现明显 T 徽标，因此模型不擅自加前盖车标。轮毂近照为六辐设计，模型同步修正。照片为视觉参考，未嵌入分发文件。

- [Tesla Roadster Event](https://www.youtube.com/watch?v=qt5p-_tE8d0)：查看发布会中约 22:19 后的车身与悬浮演示片段，参考完整玻璃座舱、车身比例及冷气喷流外观。
- [Hagerty：The FLYING Tesla Roadster explained by the man who engineered it](https://www.youtube.com/watch?v=22rvpUecLts)：查看约 5:24 的电池与后驱动展示，参考四区域电池、圆柱电芯和后驱单元；没有把视频当作尺寸图。
- [MotorTrend：新版原型与工程师采访](https://www.motortrend.com/news/first-look-2028-tesla-roadster-performance-thrust-rocket)：查看白色原型前侧照片，参考楔形车头、轮拱与闭合车身。
- [Tesla Roadster 非官方资料站：发布及照片](https://www.tesla-roadster.info/unveiling)、[图片页](https://www.tesla-roadster.info/impressions)：查看标注 Tesla 的侧面、车尾与尾翼照片。该站是转载与整理站，并非 Tesla 官方站。照片只用作观察参考，没有放入可分发应用。
- [EVwire：电池与驱动单元现场记录](https://evwire.com/p/tesla-roadster-deep-dive-battery-drive-unit-ui-video-explained)：补充结构布局参考。

没有采用搜索到的旧款红色 Roadster 模型：即使标题带 2026，其几何也不符合本次新版原型。没有购买第三方模型。

## 可分发环境光资产

[Studio Small 09](https://polyhaven.com/a/studio_small_09)，作者 Sergej Majboroda，Poly Haven，CC0。使用官方 API 返回的 1K HDR，MD5 `d5d7eb9d26d341d6aa4d11c1a54fd97c`。文件位于 `assets/studio_small_09_1k.hdr`，构建时嵌入单文件，用于车漆、玻璃、金属的摄影棚反射。运行时不访问网络。

## 仍然存在的精度边界

2026-10-19 修订核对：[Top Gear 现场采访](https://www.topgear.com/car-news/electric/tesla-roadster-has-finally-landed-thrusters-0-60mph-059s-and-flight)描述后舱大气罐、Rocket 替代副驾的额外气罐，以及裙边和车尾抽气风机。[MotorTrend 推进系统近访](https://www.motortrend.com/news/tesla-roadster-thrust-system-spacex-technology-explained)展示大型 COPV、阀组、尾喷与额外底部喷嘴。本图据此修正空间占用，分开表现风机抽气造成压差和气罐喷气产生反作用力；不把两种机制混为一谈。两配置通过页面选择器区分，飞行动作自动启用单座 Rocket。

可见照片提供的是外观参考，不含完整的隐藏表面、生产公差或碳纤维铺层。底部风机、压力罐布置、冷却管路、悬架与动画轨迹用于解释原理。512 枚显示电芯并非实车总数。当前效果属于参考照片的实时三维重建，不宣称达到扫描模型或离线电影渲染的精度。

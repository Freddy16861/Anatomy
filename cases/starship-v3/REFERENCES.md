# 星舰 V3：来源、照片与重建边界

查阅日期：2026-10-20。本案例主角是 Starship 上面级，外观基准是首艘 V3 S39 的公开出厂照片；不是 HLS 月面型，也不是 Super Heavy 助推器。零件由程序人工建模，未使用声称为官方的 CAD 或扫描数据。

## 一手技术资料

1. SpaceX / Starship design — https://www.spacex.com/vehicles/starship/design
   - 使用：上面级 52 m、直径 9 m；3 台海平面猛禽与 3 台真空猛禽；甲烷 / 液氧；组合系统与上面级分开表述。
   - 页面是持续更新的产品概览，不能替代 S39 的逐件尺寸图。鼻锥开始位置、瓦片尺寸、各装配高度仍为视觉估计。
2. SpaceX / Introducing Starship V3，2026-05-12 — https://www.spacex.com/updates/starship-v3 （索引中的完整内容也见 https://new.spacex.com/updates ）
   - 使用：V3 推进系统重设计、增大储箱、尾部管线重排、取消单独发动机罩、后襟翼单执行器三电机、改进 PEZ 机构、对接承口和推进剂转移接口。Raptor 3 的紧凑动力头按公开外观近似，没有照搬 Raptor 2 外露管线造型。
   - 未使用：把披露的系统功能当成精确布置图；未将助推器三片格栅翼画成飞船襟翼。
3. SpaceX / Starship's Thirteenth Flight Test，2026-07-24 — https://www.spacex.com/launches/starship-flight-13
   - 使用：四片襟翼参与引导、中央发动机重启、翻转与减速的飞行顺序。
   - 页面中的本次飞行与前后试验船的细节可能不同。交互动画只展示过程，时长、轨迹、节流和角度不是飞行遥测。
4. NASA / NASA, SpaceX Advance Wind Tunnel Tests for Starship Rocket，2026-07-31 — https://www.nasa.gov/directorates/esdmd/artemis-campaign-development-division/human-landing-system-program/nasa-spacex-advance-wind-tunnel-tests-for-starship-rocket/
   - 使用：了解 Super Heavy V3 的三片格栅翼、一体化热分级及气动研究。NASA 缩比风洞模型照片只作为相关 V3 研究背景，不用于推断上面级内部结构。
5. NASA / In-Space Cryogenic Propellant Transfer，2025 — https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf
   - 使用：低温推进剂管理、储箱间转移和微重力流动问题。2024 年单船储箱间转移与未来两船转移严格区分。
6. SpaceX / Making Life Multiplanetary，2016 — https://www.spacex.com/media/making_life_multiplanetary_2016.pdf
   - 仅用于 Raptor 家族全流量分级燃烧循环和推进剂原理的历史背景；其中发动机规格与整船尺寸不用于 V3 建模。

## 实拍

来源报道：https://www.ixbt.com/news/2026/02/27/2026-spacex-starship-v3.html

- `assets/s39-rollout-reference.jpg`：S39 在厂房出口的整体正面照片。原图 https://www.ixbt.com/img/n1/news/2026/1/5/HCHcGSeasAAOM2__large.jpg 。图片署名按报道为 SpaceX，报道转载。亲眼查看用于轮廓、前后翼位置及隔热瓦表面比对。
- `assets/s39-heatshield-reference.jpg`：S39 襟翼 / 隔热瓦近照。原图 https://www.ixbt.com/img/n1/news/2026/1/5/HCHcEXHXEAA8cqm_large.jpg 。SpaceX 图片，经上述报道转载。用于瓦片间隙、襟翼边缘和铰链附近细节。
- `assets/nasa-v3-wind-tunnel.jpg`：NASA 工程师和助推器风洞模型。原图 https://www.nasa.gov/wp-content/uploads/2026/07/acd25-0156-005.jpg?w=1024 。图片署名 NASA，来自上面的 NASA 原始文章。

照片版权归原作者所有；保留链接、署名和报道上下文，仅作为本地研究案例的参考，不表示获得第三方图片的独家或商业再授权。

## 几何与材质的证据等级

- 公开确认：高度与直径的当前产品概览值；3+3 发动机；4 片气动襟翼；不锈钢外壳、迎风面隔热瓦；液氧 / 甲烷用途。
- 照片重建：切线卵形鼻锥、外壳板段、焊缝、瓦片排布和厚度、襟翼轮廓及转轴、紧凑发动机动力头与不同喷管比例。
- 原理示意：储箱分界、箱底曲率、前部小箱的位置和数量、载荷框架、接口精确位置、发动机支撑及推进剂分配歧管。它们表达装配关系，不是制造图。蓝色和琥珀色用于区分推进剂，不是实物涂装。
- 程序化材质：钢壳拉丝、细微粗糙度和色差；单片瓦片的细微色差；喷管冷却通道外观。无照片扫描贴图，无未公开测量数据。
- 动作与受热：统一纯函数根据进度计算；再入着色、节流、流动点和动作节奏为解释性设计，不作为流体、热或控制系统仿真。

本模型包含 10,589 片实例化实体瓦（是本模型的几何数，不是实船瓦片数）。重复六边形为视觉重建，真实船体边缘、鼻尖和局部开孔使用多种异形瓦，未逐片复原。

## 2026-10-20 播放与视觉修正

- 再次核对 SpaceX 官方设计页和 Flight 13 / Flight 14 记录：上面级为六台猛禽，Super Heavy 为 33 台；本页明确区分范围。
- 页面 SpaceX SVG 来自 https://www.spacex.com/ 可见页眉的 `spx-logo-svg`，只在作品页作为品牌识别，不作为未经核实的 S39 大型船体涂装。S39 舰体编号的具体位置仍是照片估计。
- 喷流使用随时间平流的体积密度场和近喷口压缩亮带。颜色、光学深度、长度、气流扰动及照明经过视觉设计；不声称推导出真实发动机温度、马赫数或流场。已移除旧版透明锥体。
- 再入下降轨迹和大气环境为摄影式视觉重建。末段 3 → 2 → 1 的发动机状态顺序参考 Flight 13 的公开时间线，不把动画秒数当作真实飞行秒数。

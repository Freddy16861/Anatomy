# 资料来源

`data.js` 里的 `src` 键对应下表。资料查阅日期为 2026-10-20。

| 键 | 来源 | 用到的内容 |
|---|---|---|
| wiki-jwst | [Wikipedia: James Webb Space Telescope](https://en.wikipedia.org/wiki/James_Webb_Space_Telescope) | 发射时间与火箭，L+27 min 分离，L+31 min 太阳能板展开，第 2 天天线展开，12-30 动量配平板，1-5 副镜（锁定约 1.5 mm），1-7 / 1-8 两侧镜翼，1-12 起镜片离开发射锁（12.5 mm、10 nm 步长、132 个促动器），1-24 入轨 L2，焦距 131.4 m，波段 0.6–28.5 µm，望远镜工作温度 < 50 K，MIRI 冷却要求，晕轨道距 L2 约 25–83 万 km、周期 6 个月 |
| wiki-sunshield | [Wikipedia: JWST sunshield](https://en.wikipedia.org/wiki/James_Webb_Space_Telescope_sunshield) | 21.197 × 14.162 m，5 层 Kapton E，第 1 层 50 µm、其余 25 µm，双面镀铝 100 nm，外两层朝阳面镀掺杂硅 50 nm，中段伸杆 12-31（3 h 19 min / 3 h 42 min），1-3 / 1-4 张紧，安全俯仰 +5° 到 −45° |
| nasa-sunshield | [NASA: Webb sunshield 介绍（PDF 转存）](https://sindark.com/genre/space/JWST/NASA%20-%20Webb%20Sunshield%20Like%20an%20Umbrella%20on%20the%20Shores%20of%20the%20Universe.pdf)、[DuPont Kapton 新闻稿](https://www.dupont.com/news/nasa-webb-telescope-keeping-cool-with-dupont-kapton.html) | 383 K / 36 K 为 NASA 热模型的最热层与最冷层，层厚 |
| nasa-pallet | [Spaceflight Now 2021-12-29](https://spaceflightnow.com/2021/12/29/telescope-tower-extends-on-webb-observatory/)，NASA Webb 博客 | 12-28 前后托架放下 |
| nasa-dta | 同上 | 12-29 伸展塔升高约 1.22 m（48 in），耗时 6.5 小时以上 |
| nasa-adir | [NASA Webb 博客 2022-01-06](https://science.nasa.gov/blogs/webb/2022/01/06/webbs-specialized-heat-radiator-deployed-successfully) | ADIR 1-6 展开，约 15 分钟，4 × 8 ft |
| nasa-plan | [NASA Webb 博客：Key Milestones After Liftoff](https://blogs.nasa.gov/webb/2021/12/24/key-milestones-after-liftoff) | 展开计划顺序（实际日期以上述报道为准） |
| esa-mirror | [ESA: JWST's golden mirror](https://sci.esa.int/web/jwst/-/59659-jwsts-golden-mirror) | 18 块，对边 1.32 m，约 20 kg，25.4 m²，副镜 0.74 m 凸面，铍镀金，每块镜片 6 个促动器加 1 个曲率促动器 |
| ote-paper | [Lightsey et al., OTE design and performance, arXiv:2301.01779](https://arxiv.org/abs/2301.01779) | 主镜曲率与主副镜间距（近似值），三反消像散结构，校准步骤 |
| align | [NASA: Photons incoming（2022-02-03）](https://science.nasa.gov/blogs/webb/2022/02/03/photons-incoming-webb-team-begins-aligning-the-telescope)、[NASA SVS 校准动画](https://svs.gsfc.nasa.gov/20358) | 7 个校准步骤，HD 84406，2-18 完成镜像排列，3-11 完成精共相 |
| jdox | [STScI JWST User Documentation](https://jwst-docs.stsci.edu/) | 仪器波段：NIRCam 0.6–5.0 µm（0.031″ / 0.063″）、NIRSpec 0.6–5.3 µm（0.10″）、MIRI 4.9–27.9 µm（0.11″）、NIRISS 0.8–5.0 µm（0.065″） |

## 有出入或未核实的数据

- **主镜参数**：主镜曲率半径 15.88 m 和主副镜间距 7.17 m 取自公开设计参数的常见引用值，作为抛物面近似使用。真实主镜是离轴三反设计的一部分，本页不复原光学处方。
- **集光面积**：哈勃的“约 6 倍”沿用 NASA 的说法，页面不由面积直接计算。
- **右侧伸杆日期**：Wikipedia 写为 12 月 31 日（美东时间），按 UTC 计算可能跨到 1 月 1 日。页面统一按 12 月 31 日显示。
- **对齐完成时间**：2022 年 4 月完成对齐只写到月份，未找到确切日期。
- **未在本页使用的数据**：镀金厚度和总金量。

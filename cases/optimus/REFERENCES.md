# Optimus 人形机器人 · 参考资料

查阅日期：2026-10-21。每条数据后注明来源、在模型中的用法和可信程度。“官方”指特斯拉的发布会或官方视频；“报道”指转述官方说法的媒体；“推测”指行业分析或本案例的判断；“推算”指用公开数据自己算出的值。

## 一、型号谱系

| 时间 | 内容 | 来源 |
|---|---|---|
| 2021-08 AI Day | 宣布 Tesla Bot；计划 5 ft 8 in、125 lb、载重 45 lb、硬拉 150 lb、最快 5 mph | [Wikipedia: Optimus (robot)](https://en.wikipedia.org/wiki/Optimus_(robot)) |
| 2022-09 AI Day | 原型 Bumble C 与外形更完整的版本；2.3 kWh 电池、28 个执行器、6 种规格、手 6 执行器 11 自由度 | [TechEBlog](https://www.techeblog.com/elon-musk-optimus-humanoid-robot-ai-day-2022/)，[Not a Tesla App](https://www.notateslaapp.com/tesla-reference/1000/everything-we-know-about-optimus-the-tesla-robot) |
| 2023-12 Gen 2 | 轻约 10 kg、快约 30%；2 自由度颈部；足部力/力矩传感、可动脚趾；手指触觉 | [Yanko Design](https://www.yankodesign.com/2023/12/16/tesla-brings-scary-improvements-to-gen-2-of-optimus-humanoid-robot/amp/)，[Domus](https://domusweb.it/en/news/gallery/2023/12/14/optimus-gen-2-is-teslas-new-humanoid-robot.html)，[Assembly Magazine](https://assemblymag.com/articles/98210-tesla-releases-latest-humanoid-robot-optimus-gen-2) |
| 2024-10 | We, Robot 活动 | Wikipedia |
| 2025-12 | 黑白配色 v2.3 在伦敦、柏林展出 | Wikipedia |
| 专利 | 22 自由度腱绳手，前臂 25 个执行器；报道称马斯克表示量产版不用这一设计 | [Teslarati](https://www.teslarati.com/tesla-optimus-v3-hand-arm-details-revealed-new-patents/)，[Basenor](https://www.basenor.com/blogs/news/tesla-optimus-gen-3-hand-patents-revealed-25-actuators-22-dof) |
| 2026 计划 | Fremont 产线按每年 100 万台设计，得州产线 2027 年起规划每年 1,000 万台；Gen 3 截至 2026-09 尚未发布 | Wikipedia |

## 二、模型用到的数据

| 数据 | 值 | 用法 | 来源 / 可信程度 |
|---|---|---|---|
| 身高 | 5 ft 8 in = 1.727 m | 骨骼尺寸、头顶高度测试 | AI Day 2021 计划值（Wikipedia） |
| 体重 | 125 lb = 56.7 kg（2022 原型约 73 kg） | 各部件质量之和、重心 | 计划值有依据；73 kg 为报道与规格库，未见官方原文 |
| 载重 | 45 lb = 20.4 kg | 搬箱质量 | AI Day 2021 计划值 |
| 最快速度 | 5 mph ≈ 8 km/h | 步速上限对照 | AI Day 2021 计划值 |
| 电池 | 2.3 kWh，在胸腔 | 续航、电池位置 | AI Day 2022（TechEBlog、Not a Tesla App） |
| 功耗 | 坐姿约 100 W，快走约 500 W | 续航换算 | AI Day 2022（TechEBlog） |
| 电压 52 V | — | 未使用 | 仅见于低质量来源，未采用 |
| 身体执行器 | 28 个，6 种规格：旋转 20 / 110 / 180 N·m，直线 500 / 3,900 / 8,000 N | 执行器数量与规格 | AI Day 2022（多家转述一致） |
| 旋转 / 直线各 14 个 | 旋转用无框力矩电机 + 谐波减速器；直线用无框电机 + 行星滚柱丝杠 | 执行器结构与剖视 | 券商研报与行业博客对 AI Day 的拆解（[optimusk.blog](https://optimusk.blog/blog/tesla-optimus-degrees-of-freedom-actuators/)，腾讯云、虎嗅转载）；总数一致，部位分配各家说法不一 |
| 钢琴演示 | 一个直线执行器吊起约半吨三角钢琴 | “三笔账”第二项 | AI Day 2022（Not a Tesla App） |
| 手 | 11 自由度、6 执行器、金属腱绳、自适应抓握 | 腱绳手模型 | AI Day 2022 / Gen 2 |
| 颈部 | 2 自由度 | 颈部骨骼 | Gen 2 官方视频 |
| 足部 | 力/力矩传感、可动脚趾 | 足部系统、脚趾骨骼 | Gen 2 官方视频 |

## 三、本案例的推测与示意（页面同样标注）

| 内容 | 本案例取值 | 说明 |
|---|---|---|
| 逐关节规格分配 | 腰偏转 110、腰俯仰 180；肩俯仰/侧摆 110，上臂旋转 20，前臂旋转 20；肘 3,900；腕 2×500；髋偏转 110、髋侧摆 180、髋俯仰 8,000；膝 8,000；踝 2×3,900 | 推测；满足 14 + 14 的总数，每种规格至少用一次 |
| 质量分配 | 躯干 20.3、骨盆 6、头颈 3.5、大腿 5、小腿 3、上臂 2、前臂 1.6、手 0.8、脚 1.2 kg | 示意；合计 57 kg |
| 推杆安装点 | 见 `src/data.js` 的 `ACTUATORS` | 示意；膝推杆在膝前上方，保证力臂不塌缩 |
| 谐波减速器 | 柔轮 100 齿、刚轮 102 齿，减速比 50 | 示意；人形机器人常用 50–160 |
| 行星滚柱丝杠 | 导程 2 mm/圈、效率 0.85、8 根滚柱 | 示意 |
| 步态 | 步长 0.44 m、每步 0.55 s、重心高 0.92 m、抬脚 7.5 cm | 示意；线性倒立摆教学模型 |
| 手指 | 长度、滑轮半径 6/5/4 mm、远中指节耦合 0.8、关节限位 | 示意 |
| 外形 | 外壳曲面、分块、配色、面罩范围 | 按 Gen 2 公开照片与视频重建 |

## 四、外形参考（只用于建模比对，没有放进页面）

| 来源 | 看到的外形 | 用在哪里 |
|---|---|---|
| [特斯拉中国 We, Robot 页面](https://www.tesla.cn/we-robot)（tesla.cn/AI 跳转至此；tesla.com/AI 对本次访问返回 Access Denied）的 Tesla Bot 官方图 | 黑色亮面卵形头、脸侧细灯带；黑色头套延伸到肩带；白色方形胸甲；黑色腹部；髋部执行器外露；大腿与小腿正面白、背面黑；前臂黑色 | 头、颈、胸、骨盆、四肢配色与分块 |
| [Wikimedia Commons：Optimus bot at Tesla showroom, 2025-11-18](https://commons.wikimedia.org/wiki/File:Optimus_bot_at_Tesla_showroom_-_20251118_-_01.jpg) | 正面全身：肩带形状、上臂外侧黑色绗缝护垫、前臂外露驱动与镀铬拉杆、膝部无球形关节、深灰色脚 | 上臂护垫、前臂、膝、脚 |
| [Wikimedia Commons：上海展台的 Optimus](https://commons.wikimedia.org/wiki/File:Ambassador_Burns_speaks_to_a_woman_in_front_of_a_robot.jpg)、[We, Robot 现场跳舞照](https://commons.wikimedia.org/wiki/File:Robo-dancing_dance_dance_revolution.jpg) | 侧面与动态姿态下的比例 | 比例核对 |

| 用户提供的参考（`cases/optimus/pic/`，5 张照片与 1 段特斯拉招聘宣传视频） | 正面与 3/4 视角的整体轮廓与锥度、胸甲包裹与弧形下沿、上臂三角肌分缝、大腿内侧黑色斜切嵌板、胫骨护板与外露的小腿执行器、运动鞋形的脚、面罩轮廓灯带；视频里有站立与挥手的全身镜头 | 第二次外形修正（`src/body.js`） |

胸甲上的特斯拉字样没有复刻。参考素材不进入构建产物。

## 五、没有使用的资料

- 没有下载或内嵌任何图片、视频或三维模型；所有几何由代码生成。
- 环境光复用项目已有的 `assets/studio_small_09_1k.hdr`。

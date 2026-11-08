# Roadster — Fredgineer 案例 001

可旋转的三维构造研究，参考 2026 年 10 月新版 Tesla Roadster 原型的公开照片与视频重建外观。连续车身曲面、封闭玻璃座舱、轮胎肩部与轮毂使用物理材质和摄影棚反射；内部仍为结构示意，并非官方 CAD 或摄影测量扫描。

## 直接使用

返回项目根目录双击 `start-server.bat`（打开作品集首页，再选择 Roadster）：在隐藏窗口中后台运行服务，确认就绪后自动打开作品集首页；案例地址为 http://127.0.0.1:4190/cases/roadster/ 。重复启动会复用现有进程。双击 `stop-server.bat` 只停止本项目启动的服务，重复停止也安全。后台运行不依赖代理或终端保持打开，不会设置开机自启。

启动服务需要 Node.js；本项目的预览服务无需安装 npm 依赖。日志位于 `.local-server/portfolio.stdout.log` 和 `.local-server/portfolio.stderr.log`，进程状态位于 `.local-server/state.json`。若端口被其他程序占用，启动器会报错，不会关闭那个程序。失败时窗口保留并提示原因。

双击 `dist/exports/roadster.html` 即可。单文件内置三维引擎、样式与模型，不需要联网或安装软件；需要支持 WebGL 2 的浏览器。

- **爆炸展示**：17 组装配分层展开，拖动进度条可逐步查看；可切换 Thrust 双座和 Rocket 单座双大气罐，查看占用空间。
- **倒挂行驶**：车身倒置，轮胎贴合顶面并横向行驶；青色进气、蓝色排气和金色压差作用方向解释吸附。
- **爬墙行驶**：车头向上，轮胎贴墙，沿墙面爬升；自动透视车身，显示裙边间隙进气、低压区和尾部抽气风机。可关闭气流恢复实心外观。
- **腾空翻转**：Rocket 配置自动启用，向前腾空、完整翻转一周、回正、接地缓冲和滑行；固定镜头、起飞/落地标记与轨迹线显示前进距离。显示尾喷加速、差动底喷和落地喷流的示意时序。

爆炸展开后，点击播放栏的“复原”，部件会从当前展开程度平滑装回整车，并关闭剖视；减少动态效果时直接复原。

拖动模型可旋转，滚轮或双指缩放；点击部件或六个系统目录会进入部件聚焦：暂停动作，显露内部，橙金色突出选中系统并淡化其余部件，自动切换到适合的近景视角。点击视图工具栏“整车”退出；六系统标题旁的“↺ 复原”会取消聚焦、关闭剖视并恢复整车视角，展开时同时装回部件；手机会自动回到模型画面。支持俯视、侧视、底部视角、剖视外壳、明暗场景、0.5/1/1.5 倍速、暂停与重播。

键盘：先聚焦三维视图，空格播放/暂停，左右方向键调整进度，Home/End 跳到开头/结尾，Esc 暂停。开启系统“减少动态效果”时，模式按钮直接显示代表姿态，可拖动进度查看动作。

## 资料边界

主要布局依据现场部件与剖切展示。精确几何、风机数量与位置、压力罐安装、管路、悬架和所有动作轨迹为示意。不同配置的功能合并演示，不能据此推断一款量产车的完整硬件。

储气布置区分配置：Thrust 后舱的大气罐占用前排座椅后方空间，没有后排座位；Rocket 的额外大气罐替代副驾，只保留驾驶席。气罐大小用于强调空间占用，不作为精确容积或外形比例。吸附依赖持续抽气造成压差，气罐喷气用于推进，两套原理在图中用独立气流表现。流线不代表计算流体仿真；喷流时序与翻转轨迹不是实车控制策略。

512 枚电芯是缩减展示阵列，不是实车电芯总数。姿态角、进度与接触状态来自演示模型，不是实车遥测。无精确电池容量、推力或续航的模拟结论。照片与视频的观察记录及环境光授权见 [REFERENCES.md](REFERENCES.md)。

- [EVwire：剖切、后驱动与压力罐展示](https://evwire.com/p/tesla-roadster-deep-dive-battery-drive-unit-ui-video-explained)
- [MotorTrend：原型结构与工程师采访](https://www.motortrend.com/news/first-look-2028-tesla-roadster-performance-thrust-rocket)
- [Tesla Roadster 官方入口](https://www.tesla.com/roadster)

## 开发与验证

`npm install` 安装依赖，`npm run build` 生成离线 HTML。作品集首页位于 `dist/index.html`，案例位于 `dist/cases/roadster/index.html`。`npm start` 启动本地预览，默认地址为 http://127.0.0.1:4190 。

`npm run check` 验证 4,004 个姿态采样点、顶面/墙面接触、轮胎离地间隙、翻转和落地。`cases/roadster/tests/qa.mjs` 使用 Playwright 与 Chrome 检查实际操作、离线运行、手机排版和减少动态效果；可用 PLAYWRIGHT_PATH / CHROME_PATH 指定本机路径。截图与记录位于 cases/roadster/shots/。

源码：cases/roadster/src/exterior.js（照片参考的曲面外观）、cases/roadster/src/model.js（内部部件）、cases/roadster/src/motion.js（确定性动作）、cases/roadster/src/main.js（显示与交互）、cases/roadster/src/style.css（页面）。摄影棚 HDRI 内置于离线文件。遵循 Anatomy 的细节、材质层次与结构解释原则，使用 Three.js 深度缓冲支持整车三维翻转；未使用 Anatomy 的 beta SVG 旋转引擎，因此不声称通过该引擎的几何审计。

构建结果来自当前未提交的项目代码。制作期间未暂存、Git commit、merge、push 或 tag。

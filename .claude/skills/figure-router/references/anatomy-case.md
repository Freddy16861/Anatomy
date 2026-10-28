# 把 Anatomy 作品接入本项目

> 状态：**已实现**，参考实现是 `cases/world-model-v1/`（2026-10-20 的世界模型初版；2026-10-28 起新版改用 Three.js，在 `cases/world-model/`，初版作为独立案例保留）。

## 和 Three.js 案例的区别

Anatomy 的图形在 **Node 构建时**生成：用 kit 拼出 SVG 字符串，浏览器里只运行动态脚本（kit 运行时 + 模型 + 动画代码）。所以它不走"esbuild 打包一个入口 JS"的流程，而是由案例自己的 `figure.mjs` 产出页面片段。

## 做法

1. **套件在项目里**：`vendor/anatomy/` 是 Anatomy 套件的副本（`kit/iso-kit.mjs`、`lathe.mjs`、`tube.mjs`、`audit.mjs`、`scripts/inline-kit.mjs`），版本指纹记在 `vendor/anatomy/VERSION.md`。页面运行只依赖这里，不依赖全局技能目录。升级时整体重新复制并更新指纹。
2. **案例目录**：`cases/<id>/figure.mjs` 从 `../../vendor/anatomy/` 导入，导出 `build()`，返回 `{ body, css, script }`：
   - `body`：`k.plateHtml(...)` 生成的卡片（含舞台、控制按钮等）；
   - `css`：`k.ISO_CSS`；
   - `script`：`kitScript()` + 去掉 `export` 的模型文件 + 动画代码。
3. **登记**：在 `cases.mjs` 里写 `kind: 'anatomy'` 和 `figure: 'cases/<id>/figure.mjs'`（不用 `entry`），其余字段和 Three.js 案例一样。可选字段 `headerTag`（头部副标题）、`coverTone: 'light'`（浅色封面用深色角标）、`previewTag`、`previewHint`、`coverAlt`。
4. **模板**：除公共的四个占位符外，用 `<!--__FIGURE__-->` 放入图形，外面包一层 `<div class="iso" data-theme="light" id="...">`；脚本放在 `<script type="module">` 里。品牌头部的 `#theme` 按钮由案例脚本接管，切换 `data-theme`。
5. **模型可内联**：纯函数模型文件不要写 import，这样构建时能直接拼进页面，测试也能直接导入。
6. **验证**：
   - `tests/check.mjs`：在 Node 里导入模型和 `figure.mjs`，校验物理、动作和部件；
   - `tests/qa.mjs`：调用 Anatomy 技能自带的 `scripts/lines.mjs`（线条端点必须 0 悬空）、`drive.mjs`（用页面暴露的 `window.<id>.show(...)` 摆出关键姿态并截图）、`capture.mjs`（手机宽度、减少动态效果）。这些是开发工具，路径可用 `ANATOMY_PATH` 指定；
   - 有管线、线缆或大量圆形零件互相遮挡时，再用 `audit.mjs` 的记录器做穿模和遮挡顺序的证明。
7. **封面**：从矢量图直接渲染。把图形放进固定 1280×600 的页面，用 Chrome `--force-device-scale-factor=3` 截图，得到 3840×1800 的 PNG，不要放大普通截图。

## 踩过的坑

- **视角决定能不能看懂**：坡道沿 +x 方向下降时，在 45° 等轴测里几乎是平的；改成沿 +x 方向上升（球往右下飞）后，坡度一眼可见。先出一张预览图确认构图，再加细节。
- **被枕木挡住的零件等于没画**：坡道下的脊梁在 30° 俯视下几乎被枕木完全挡住，干脆不要。
- **杯子的前后壁**：球在杯里时，先画杯子和杯口的暗色内腔，再画球，最后用"杯口前沿以下"的裁剪区域把杯子再画一次当前壁。用 evenodd 去减杯口会因为多层轮廓叠加而算错。
- **屏幕内容太小**：讲解依赖屏幕时，在舞台外用 `<use href="#屏幕内容组">` 做一个放大图，内容自动同步，不用写两遍。
- **页面脚本里不要出现 `</script`**：预览页要和构建一样做转义。
- **减少动态效果**：不播放动画时，每一步直接显示结果，否则会卡在第一帧。
- **不要用 `data-free` 当自己的标记**：kit 的线条用 `data-free` 标记"允许停在面上的线端"，`querySelector("[data-free]")` 会先找到图里的线。自己的钩子换个名字（如 `data-freeplay`）。
- **要盯的东西给颜色，但保留明暗**：把零件变成橙色时，改 `--anatomy-paper`、`--anatomy-top`、`--anatomy-shade-0…3` 这组令牌，不要直接覆盖 `fill`，否则四档明暗会变成一块平色。
- **透明零件**：被挡在透明板后面的主角要看得见，板的填充不透明度控制在 0.15 左右。
- **先确认讲法，再画**：第一版"一边猜一边对答案"画得很细，但球每次落点都一样，背答案就够了，观众看不出世界模型的用处。讲法要先用分镜草图让用户确认"看懂了"，再做成品。

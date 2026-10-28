# Three.js 写实 3D 案例指南

总结自 `cases/roadster/`（Epic 级，整车 + 四种动作）。写新案例前先打开对应源码对照着看。第 1–8 节和第 14 节已经在 Roadster 中验证过；第 9–13 节是扩展方案，还没有案例实际用过，第一次使用时要验证，并把结果补进来。

## 1. 文件划分

| 文件 | 职责 | Roadster 对照 |
|---|---|---|
| `src/motion.js` | **纯函数动作模型**：`sample(mode, progress) → pose`，不碰 Three.js 和 DOM | `motion.js` |
| `src/model.js` | 搭部件、分组、材质，导出 `update(pose, time, ...)`、`select`、`setFocus` | `model.js`、`exterior.js`、`wheel.js` |
| `src/flow.js` 等 | 示意层：气流、轨迹、力的箭头 | `flow.js` |
| `src/main.js` | 场景、相机、灯光、交互、播放、`window.<id>` 检查接口 | `main.js` |
| `tests/check.mjs` | Node 里直接导入 `motion.js` 和几何函数做断言 | `check.mjs` |
| `tests/qa.mjs` | Playwright 浏览器验收和截图 | `qa.mjs` |

## 2. 动作：确定性、可拖动

- 所有动画、页面读数和测试都调用**同一个** `sample(mode, p)`，`p` 在 0–1 之间。不要把运动状态累加在每一帧里，否则进度条无法拖动，测试也无法复现。
- 每个模式写清 `duration` 和 `phases`，`sample` 返回 `phase` 下标，页面用它显示当前阶段。
- 缓动用 `smooth(a, b, x)`（smoothstep）在进度区间里叠加，好调又不会突变。
- 需要持续转动的东西（风扇）可以额外用 `simTime`；但凡是会被测试或读数用到的量，都只能来自 `sample`。

## 3. 爆炸展开

- 每个装配是一个 `THREE.Group`，`userData = { system, offset, label }`；`offset` 是完全展开时的位移。
- 记下初始位置 `homes`，每帧执行 `g.position.copy(home).addScaledVector(offset, pose.explode)`。
- 展开时镜头的目标点和画面高度跟着 `explode` 变化，保证展开后的部件不会出画。
- "复原"就是让进度反向播放到 0，不要另写一套动画。

## 4. 建模

- 用代码搭零件。封装 `box`、`cyl`、`tube`、`rod`、`panel`、`bolt` 这类小函数，每个零件都挂到它所属系统的组里。
- 曲面外壳用自定义 `BufferGeometry` 或截面放样；车轮这类回转体用 `LatheGeometry`，轮辐用 `ExtrudeGeometry` 加倒角。
- **合并静态零件**：按材质把一个组里的静态网格合并（`mergeGeometries`），描边线也一起合并。这样既保留细节，又不会出现几千个绘制调用。运动部件和要单独显隐的面板不参与合并。
- 选中高亮：给每个材质克隆一份带少量 `emissive` 的版本，切换时直接替换材质，不要每帧新建。

## 5. 渲染设置（Roadster 已验证的值）

- `WebGLRenderer({ antialias: true })`，像素比上限 1.5；`SRGBColorSpace` 输出，`ACESFilmicToneMapping`，曝光 0.85–0.92。
- 环境光：HDRI 经 `PMREMGenerator` 处理，`environmentIntensity` 约 0.85。HDR 文件用案例登记里的 `defines` 以 base64 嵌入（见 `cases.mjs` 中的 `__STUDIO_HDR__`），不要在运行时联网加载。
- 灯光：半球光加一盏投影主光（2048 阴影贴图，`normalBias` 0.03），再加轮廓光、正面补光；要看底部时加一盏从下往上的光。
- 材质用 `MeshStandardMaterial`，按金属度和粗糙度区分：漆面、框架、亮金属、橡胶、玻璃、铜。

## 6. 交互

- `OrbitControls` 开阻尼和 `zoomToCursor`；预设视角（3/4、俯视、侧视、底部）用 0.65 秒的缓动过渡。
- 改变画面大小时，按 `viewHeight` 反算 `fov`，窄屏要放大取景高度，保证整个主体都在画面里。
- 点选：按下和抬起距离不超过 5px 才算点击，避免拖动旋转时误选；射线只检测可见的、带 `userData.system` 的网格（父级隐藏的也要排除）。
- 部件聚焦：暂停播放，打开剖视，淡化其他系统，镜头对准该系统的包围盒；要有明确的"退出"和"复原"按钮。
- 键盘：空格播放和暂停，左右方向键调进度，Home/End 跳到两端，Esc 暂停。
- **按需渲染**：只在播放、镜头过渡或用户操作时请求下一帧；页面隐藏（`visibilitychange`）或滚出视口（`IntersectionObserver`）时停止渲染。
- 降级：创建渲染器失败时显示提示并禁用控件；监听 `webglcontextlost`；开启"减少动态效果"时直接显示代表姿态，也不要做镜头过渡。

## 7. 测试

`tests/check.mjs` 里每个模式至少采样 1000 个点，断言：
- 所有输出都是有限数值，`phase` 在有效范围内；
- 同一进度两次采样结果完全相同；
- 接触约束：贴面时距离为 0；任何时刻轮子或底部都不穿过地面；
- 物理一致：滚动不打滑（位移 = 半径 × 转角）、朝车头方向前进、落地后静止；
- 几何间隙：比如轮辐不穿过轮辋、不碰到刹车盘。

`main.js` 暴露 `window.<id>`，提供 `set(mode, p)`、`state()`、`view(name)`、`bounds()`、`project(point)`、`probe(origin, dir)`、`captureCover()`。`qa.mjs` 只通过这些接口驱动页面，然后截图、检查报错和网络请求。

## 8. 封面

`captureCover()` 把渲染器临时设为 3840×1800、像素比 1，用固定的封面镜头渲染一帧，导出质量 0.97 的 WebP，再恢复原来的尺寸。封面写进 `assets/cover.webp`。不要把普通截图放大当封面。

## 9. 导入现成模型（glTF / GLB）

> 状态：还没有案例实际用过，下面是方案。第一个导入案例做完后，把踩到的问题补进来。

**读取不需要新机制**：`three/addons/loaders/GLTFLoader.js` 直接支持；离线内嵌沿用 `cases.mjs` 的 `defines`，例如 `__MODEL_GLB__: { file: 'cases/<id>/assets/model.glb', encoding: 'base64' }`。代码里把 base64 转成 `ArrayBuffer`（写法同 HDR），再调用 `new GLTFLoader().parse(buffer, '', onLoad, onError)`。

**压缩**：
- 优先用 **meshopt**：`loader.setMeshoptDecoder(MeshoptDecoder)`，解码器在 `three/addons/libs/meshopt_decoder.module.js`，打包后可以离线使用。
- **Draco** 的解码器要按路径加载 wasm，内嵌很麻烦。遇到 Draco 模型，先转成 meshopt，比如用 `@gltf-transform/cli` 的 `meshopt` 命令（需要先安装）。

**导入前检查**（在 Blender 或在线 glTF 查看器里看）：
1. 零件是否分开，有没有层级和名字。整个模型是一块网格就没法拆，要先在 Blender 里拆开。
2. 有没有内部零件。大部分模型只有外壳，内部要自己用代码搭，或者另找模型拼进来。
3. 面数：网页展示一般控制在几十万面以内。
4. 体积：base64 会让体积增加约三分之一，内嵌后的页面最好控制在几 MB。
5. 授权：许可证要允许展示或商用；来源、作者、许可证写进 `REFERENCES.md`。

**导入后处理**：
- 统一比例、朝向和原点：用包围盒算出缩放和平移，让主体底部落在 y = 0、中心在原点。
- **按名字映射系统**：写一张"节点名 → 系统"的对照表，遍历场景，给网格设置 `userData.system`，再按系统重新分组。之后的爆炸、点选、聚焦都沿用第 3、6 节的做法。爆炸偏移量 `offset` 在对照表里一起写。
- 材质：保留模型自带的 PBR 材质，只调整过亮的自发光，或者调整透明玻璃的 `depthWrite`；需要统一画风时，按系统替换成项目材质。
- 在 `check.mjs` 里断言：每个网格都映射到了系统，没有遗漏的节点；面数和文件体积不超过上限。

## 10. 滚动叙事

适合"一篇文章讲一个原理"的页面：用户往下滚，模型分步展开，旁边的文字逐段出现。

- 不需要新依赖。每一段文字是一个 `<section data-step>`，各自对应一个模式和进度区间；根据滚动容器内各段的位置算出 `p`，调用 `sample(mode, p)` 更新画面。动作模型和测试都不变。
- 3D 画面用 `position: sticky` 固定在视口里，文字在旁边滚动；手机上改成画面在上、文字在下。
- 镜头视角跟着段落切换，复用第 6 节的镜头过渡。
- 开启"减少动态效果"时，每段直接显示该段结束时的姿态，不做连续变化。
- 保留进度条或"自由探索"按钮，让用户随时退出滚动模式去自由旋转。

## 11. 导出视频

用途：发社交平台、做作品集预览。因为动作是确定性的，可以逐帧精确录制。

- **简单录制**：用 Playwright 打开页面，循环调用 `window.<id>.set(mode, i / N)`，每一帧截图，再用 ffmpeg 合成 MP4。镜头用 `view(name)` 固定，或者写一段镜头路径。需要本机装有 ffmpeg。
- **加字幕、配音、剪辑**：交给 `hyperframes` 技能，把录出来的画面当素材。
- 录制脚本放在 `cases/<id>/tests/` 或 `scripts/`，产出的视频放在 `shots/`，不要放进 `dist/`。

## 12. 后期效果（按需开启）

用 `three/addons/postprocessing/` 里的 `EffectComposer`，最后接 `OutputPass` 做色调映射和色彩空间转换：
- `OutlinePass`：给选中的系统加描边，比只调自发光更醒目。
- `GTAOPass`：环境光遮蔽，让缝隙和零件交接处更有体积感。
- `UnrealBloomPass`：只用于真正发光的东西，比如喷流、指示灯。

后期效果会明显增加 GPU 开销：手机上默认关闭或降低分辨率；用户操作时可以先关掉，停下后再渲染一帧高质量画面。开启后要重新在手机上做验收。

## 13. 物理效果：离线计算，再回放

碰撞、掉落、散落这类效果可以用物理引擎（如 Rapier、cannon-es，项目里还没装）来算，但**不要在页面里实时运行**，否则进度条无法拖动，测试也无法复现。

- 写一个 Node 脚本运行物理模拟，按固定步长记录每个零件的位置和旋转，存成 JSON 放在 `assets/`。
- 页面里 `sample(mode, p)` 按进度插值这份轨迹数据。动作仍然是确定性的，第 7 节的测试照常适用。
- 物理引擎只作为开发依赖，不打包进页面。

## 14. 常见坑

- 透明的接触面（顶面、墙面）从背面看会遮住主体：根据镜头在哪一侧调整透明度，不透明时才写入深度。
- 雾的近远距离要跟着镜头距离更新，否则拉远时整个主体会变灰。
- 构建会把 `</script` 转义；模板里只能用 `/*__CSS__*/`、`/*__JS__*/`、`<!--__HEADER__-->`、`__FAVICON__` 四个占位符。

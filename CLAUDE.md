# Fredgineer 项目说明

本项目专门做**可交互的技术解说图**：3D 模型、爆炸拆解、剖视和原理演示。每个作品是 `cases/<id>/` 下的独立案例，统一在作品集首页展示。

- 收到任何作图、建模、拆解、交互演示类需求，先用项目技能 `figure-router`（`.claude/skills/figure-router/`）选型：Anatomy 等轴测 SVG、Anatomy 3D 旋转模式、Three.js 写实 3D，或混合方案。先说明选择和理由，再动手。
- 新作品默认做完整版（不问是否先做 Hero 版），动手前先查官网、Wikipedia、社交媒体实拍等资料，最大程度还原原型：按项目技能 `full-build`（`.claude/skills/full-build/`）执行。
- 新案例的结构、登记方式和验证命令见 `README.md`；`cases/roadster/` 是 Three.js 方案的参考实现。
- 页面读数和动作都来自案例自己的纯函数模型；有依据的和示意的内容要在页面和 README 里区分清楚。
- 所有页面默认英文、可切换中文：界面文字用 `tr('中文')`，英文写进案例的 `src/en.js`，详见 `README.md` “界面语言”。
- 交付前运行 `npm run build`、`npm run check`、`npm run check:i18n` 和对应案例的浏览器验收，并亲眼查看截图。

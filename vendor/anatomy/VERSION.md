# Anatomy 套件（项目内副本）

- 来源：`~/.agents/skills/anatomy/`（Anatomy 技能，MIT 许可，见 `LICENSE`），2026-10-20 复制。
- 来源的 `CHANGELOG.md` 最新条目为 `[Unreleased]`，没有版本号，因此以指纹记录版本。
- 指纹（`scripts/fingerprint.mjs` 的算法，覆盖 `kit/` 与 `scripts/inline-kit.mjs`）：`sha256:b987bbbcdbc0e5e3bc517dfea4c31b90963e20c638dcfe1533ad717476464566`
- 只复制了运行和构建需要的文件：`kit/iso-kit.mjs`、`kit/lathe.mjs`、`kit/tube.mjs`、`kit/audit.mjs`、`scripts/inline-kit.mjs`。截图、线条检查等开发工具直接使用技能目录里的脚本，不打包进页面。
- 不要直接修改这里的文件；升级时整体重新复制并更新指纹。

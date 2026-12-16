# Fredgineer

**Interactive 3D explainers of real machines, from GPUs and fighter jets to MRI scanners and artificial hearts.**

**Live demo: https://lab.freclcly.com/fredgineer** · [中文说明](README.zh-CN.md)

| | |
|---|---|
| ![NVIDIA Rubin GPU](cases/nvidia-rubin/assets/cover.webp) | ![F-22 Raptor](cases/f22-raptor/assets/cover.webp) |
| ![MRI scanner](cases/mri-vida/assets/cover.webp) | ![Optimus humanoid robot](cases/optimus/assets/cover.webp) |

Each case is a self-contained web page built with Three.js. You can rotate the model, pull it apart, cut it open, and play with small physics labs whose numbers come from published data. Every case also exports as a single offline HTML file. The interface is in English by default and switches to Simplified Chinese from the menu in the top-right corner.

## Cases (26)

| Group | Cases |
|---|---|
| Space | James Webb Space Telescope, Starship V3, Starlink, Raptor 3 engine |
| Transport & heavy engineering | Tesla Roadster, Boring Company Prufrock TBM, USS Gerald R. Ford, F-22 Raptor, Patriot missile system |
| Energy | Tesla Megapack, Wendelstein 7-X stellarator, Helion Polaris fusion machine |
| Chips & computing | ASML EUV lithography, NVIDIA Rubin GPU, Google Willow quantum computer |
| AI | World model · Waymo, World model (first version) |
| Robots | Tesla Optimus |
| Medical | Neuralink BCI, da Vinci 5 surgical robot, ECMO, MRI (MAGNETOM Vida), LVAD artificial heart, the human brain and neural networks |
| Consumer electronics | Meta Ray-Ban Display & Neural Band, Galaxy Z Fold7 hinge |

`src/portfolio/cases.mjs` is the registry; the home page and the build follow it.

## What each case does

- **Explore:** orbit, zoom, exploded views and cutaways, with clickable parts.
- **Understand:** step-by-step modes and scroll stories that explain how the machine works.
- **Experiment:** live labs with sliders, such as GPU roofline inference, EMALS catapult energy, MRI k-space and contrast, LVAD pump curves.
- **Checked:** every case has a model check (`tests/check.mjs`) that tests its geometry and physics against published figures, plus a browser test (`tests/qa.mjs`).

## Run it

The built site is already in `dist/`. Open `dist/index.html` in a browser with WebGL 2, or serve it:

```bash
npm install
npm run build   # build every registered case and the home page into dist/
npm start       # serve dist/ at http://127.0.0.1:4190/
```

On Windows you can double-click `start-server.bat` and `stop-server.bat` instead. Node.js is required to build; browsing the built pages needs nothing else.

Offline single-file versions of each case are in `dist/exports/<id>.html`.

## Checks

```bash
npm run check        # model checks for all cases
npm run check:i18n   # every UI string has an English translation
npx playwright install chromium
npm run qa:cases     # browser tests for all cases
```

## Project layout

```text
src/portfolio/        home page and the case registry (cases.mjs)
src/shared/           branding and shared navigation
src/i18n/             language switching and shared English strings
cases/<id>/           one folder per case: src/, assets/, tests/, shots/, README.md, REFERENCES.md
vendor/anatomy/       bundled copy of the Anatomy isometric kit (MIT, see its LICENSE)
scripts/              build, static server, portfolio and i18n checks
dist/                 built site; dist/exports/ holds the offline single-file cases
```

To add a case, create `cases/<id>/` with its own `src/`, `assets/`, `tests/` and `index.template.html`, register it in `src/portfolio/cases.mjs`, then run `npm run build` and the checks. The Chinese README has the full checklist.

## Accuracy and sources

These are visual reconstructions from public information, not official or engineering-grade models. Each case's `REFERENCES.md` lists its sources and says which parts are measured, published, estimated or purely illustrative. Product names and trademarks belong to their owners; this project is not affiliated with any of them.

## License

[MIT](LICENSE). The bundled Anatomy kit in `vendor/anatomy/` keeps its own MIT license.

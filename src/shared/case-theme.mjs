// FreddyLab look for every case page. Appended after each case's own CSS by scripts/build.mjs,
// so it overrides the shared tokens and the shared page chrome without touching case layouts.
// It only skins the HTML around the models: --stage and the WebGL scenes keep their own colours.
export const caseThemeCSS = `
:root{--paper:#f5f5f0;--ink:#202a27;--muted:#5f6a64;--line:#dfe5de;--line-hi:#b9c4bb;--panel:#ffffff;--accent:#206747;--on-accent:#fff;--accent-soft:#2067471a;--grid:#2067470f;--aurora-a:#20674714;--glass:#ffffffb8;--t-display:"Segoe UI Variable Display","Segoe UI Variable Text",Inter,"SF Pro Display","PingFang SC","HarmonyOS Sans SC",MiSans,"Microsoft YaHei UI","Microsoft YaHei",sans-serif;--t-mono:"JetBrains Mono","Cascadia Mono","SF Mono",Consolas,ui-monospace,monospace;background:var(--paper)}
.dark,body.dark,body.wm-dark{--paper:#060809;--ink:#f3f6f4;--muted:#a3adab;--line:#ffffff17;--line-hi:#ffffff38;--panel:#0c1011;--accent:#c4ff7a;--on-accent:#10210a;--accent-soft:#c4ff7a17;--grid:#ffffff0b;--aurora-a:#c4ff7a1f;--glass:#12181ac2}
html:has(body.dark){background:#060809}
body{background:var(--paper);color:var(--ink);font-family:var(--t-display);position:relative;isolation:isolate}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:radial-gradient(ellipse 50% 40% at 80% 0,var(--aurora-a),transparent 70%),linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:100% 100%,72px 72px,72px 72px;-webkit-mask-image:linear-gradient(#000 30%,transparent 85%);mask-image:linear-gradient(#000 30%,transparent 85%)}

/* Header */
.masthead{height:72px;margin-top:20px;padding:0 20px;gap:18px;border:1px solid var(--line-hi);border-radius:16px;background:var(--glass);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3)}
.brand{font-weight:650;font-size:17px;gap:12px;min-width:0}
.brand-sub{font:400 12px var(--t-mono);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.back-portfolio{font-size:14px}
.lang-select{font-size:13px;height:34px;border-radius:8px}
.theme-button{border:1px solid var(--line-hi);border-radius:50%;width:36px;height:36px;background:transparent;color:inherit;font-size:20px;line-height:1;flex:none}
.theme-button:hover{border-color:var(--accent);color:var(--accent)}

/* Headings and labels */
h1{font-weight:800;letter-spacing:-.04em}
h1 i{font-family:var(--t-display);font-weight:300;letter-spacing:-.03em;color:var(--accent)}
h1 em{font-weight:400;letter-spacing:0;color:var(--muted)}
.eyebrow,.intro-note>span,.section-label>span,.panel-head,.small-caps,.stage-head,.mode small,.mode-label small,footer{font-family:var(--t-mono)}
.eyebrow{font-size:12px;letter-spacing:.12em}
.eyebrow>span,.signal{box-shadow:0 0 10px var(--accent)}
.intro-note>span{font-size:12px;letter-spacing:.1em}
.section-label h2{font-size:clamp(24px,2.4vw,34px);font-weight:600;letter-spacing:-.02em}
.section-label>span{font-size:11px;letter-spacing:.08em}
.panel-head,.small-caps{font-size:11px;letter-spacing:.08em}
.stage-head{font-size:11px}
.stage-foot{font-size:12px}
.mode small,.mode-label small{font-size:10px;letter-spacing:.06em}
.system,.system-button{font-size:13px}
.detail>p{font-size:13px;line-height:1.75}
.facts em{font-size:12px}
footer{font-size:11px;letter-spacing:.06em}
.scope-note,.reasons p,.decoder-head p,.mode-text{font-size:13px;line-height:1.75}
.reasons>div>span,.decoder-head>div>span{font:11px var(--t-mono);letter-spacing:.06em}
.reasons em,.footnote{font-size:12px;line-height:1.7}
.mode-number,.system-button .n{color:var(--muted)}
.iso-plate{border-radius:14px}
body:has(#wm-iso) .masthead{margin-bottom:28px}

/* Most stages stay dark in both themes, so controls inside them always use the dark tokens. */
body:not(.light-stage) .stage-wrap{--ink:#f3f6f4;--muted:#a3adab;--line:#ffffff17;--line-hi:#ffffff38;--accent:#c4ff7a;--on-accent:#10210a;--accent-soft:#c4ff7a17}

/* Panels and controls around the stage */
.lab{border-color:var(--line-hi);border-radius:14px;overflow:hidden}
.inspector{background:var(--panel)}
.modes,.mode-grid,.decoder{border-color:var(--line);border-radius:14px;overflow:hidden}
.decoder{background:var(--panel)}
.mode.active,.mode:hover,.mode-button.active,.mode-button:hover,.system-button.active,.system-button:hover{background:var(--accent-soft)}
body .playback button#play{background:var(--accent);color:var(--on-accent);border:0;border-radius:999px;font-weight:650}
body .playback button:not(#play){background:transparent;color:var(--ink);border:1px solid var(--line-hi);border-radius:999px}
body .seg button.active{background:var(--accent);color:var(--on-accent)}
body .bar.hero .bar-track i{background:var(--accent)}
.wm-controls button.wm-primary{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
input[type=range],input[type=checkbox]{accent-color:var(--accent)}

/* Copy that some cases hard-coded for the old paper background. It must follow the theme to stay readable in both. */
.intro-note p,.system-detail p,.system-detail .basis,.mode-icon,.experiment-info>p,.note-body p,.panel-text,.optics-controls p,.story-steps p{color:var(--muted)}
.story-steps em,.devices em{opacity:1}
body.light-stage{--stage-muted:#55636a}
body .iso[data-theme="dark"]{--anatomy-muted:#a0a0a0}
body .iso[data-theme="light"]{--anatomy-muted:#66666a}
/* The dark stage matches the dark page, so the story stage needs an edge. */
.story-stage{border:1px solid var(--line-hi);box-sizing:border-box}

@media(max-width:650px){.masthead{height:64px;margin-top:12px;padding:0 12px;gap:10px;border-radius:14px}.brand{font-size:15px;gap:8px}.fred-mark{width:30px;height:30px}.back-portfolio{font-size:12px;margin-left:auto}.lang-select{margin-left:0;max-width:84px;font-size:12px}.theme-button{width:32px;height:32px;margin-left:0}.lab{border-radius:12px}.stage-head{font-size:10px}}
`;

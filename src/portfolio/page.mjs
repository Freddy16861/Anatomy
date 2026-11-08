import { header, favicon } from '../shared/brand.mjs';
import { categories } from './cases.mjs';
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Decorative hero drawing: an object pulled apart into four isometric layers.
function explodedFigure() {
  const c=270,w=190,t=12,ys=[110,250,390,530];
  const iso=(y,u,v,h=0)=>[c+(u-v)*w,y+(u+v-1)*w/2-h];
  const pts=(...p)=>p.map(q=>q.map(n=>+n.toFixed(1)).join(',')).join(' ');
  const plate=(y,face='x-face')=>{const a=iso(y,0,0),b=iso(y,1,0),d=iso(y,1,1),e=iso(y,0,1),dn=q=>[q[0],q[1]+t];return `<polygon class="x-side" points="${pts(e,d,dn(d),dn(e))}"/><polygon class="x-side" points="${pts(d,b,dn(b),dn(d))}"/><polygon class="${face}" points="${pts(a,b,d,e)}"/>`;};
  const box=(y,u,v,s,h,face='x-face')=>{const a=iso(y,u,v,h),b=iso(y,u+s,v,h),d=iso(y,u+s,v+s,h),e=iso(y,u,v+s,h),bd=iso(y,u+s,v),dd=iso(y,u+s,v+s),ed=iso(y,u,v+s);return `<polygon class="x-side" points="${pts(e,d,dd,ed)}"/><polygon class="x-side" points="${pts(d,b,bd,dd)}"/><polygon class="${face}" points="${pts(a,b,d,e)}"/>`;};
  const line=(cls,y,p,q)=>{const a=iso(y,...p),b=iso(y,...q);return `<line class="${cls}" x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;};
  const inner=[
    y=>{const m=iso(y,.5,.5);return `<ellipse class="x-fine" cx="${m[0]}" cy="${m[1]}" rx="74" ry="37"/><ellipse class="x-fine" cx="${m[0]}" cy="${m[1]}" rx="42" ry="21"/>`;},
    y=>[1,2,3,4,5].flatMap(i=>[line('x-fine',y,[i/6,0],[i/6,1]),line('x-fine',y,[0,i/6],[1,i/6])]).join(''),
    y=>box(y,.12,.14,.24,24)+box(y,.14,.56,.28,16)+box(y,.58,.56,.24,34)+box(y,.56,.12,.3,44,'x-hi'),
    y=>{const route=[[.12,.2],[.42,.2],[.42,.62],[.84,.62]].map(q=>iso(y,...q)),route2=[[.2,.84],[.2,.46],[.66,.46],[.66,.14]].map(q=>iso(y,...q));return `<polyline class="x-trace" points="${pts(...route)}"/><polyline class="x-trace" points="${pts(...route2)}"/>`+[route[0],route[3],route2[0],route2[3]].map(q=>`<circle class="x-node" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4"/>`).join('');}
  ];
  const labels=['01 SHELL','02 FRAME','03 SYSTEMS','04 PRINCIPLE'];
  const rails=[[c-w,ys[0],ys[3]],[c+w,ys[0],ys[3]],[c,ys[0]+w/2,ys[3]+w/2]].map(([x,a,b])=>`<line class="x-rail" x1="${x}" y1="${a}" x2="${x}" y2="${b}"/>`).join('');
  const layers=ys.map((y,i)=>`<g class="x-layer" style="--lift:${[9,5,5,9][i]*(i<2?1:-1)}px;--delay:${-i*.6}s">${plate(y)}${inner[i](y)}<line class="x-lead" x1="${c+w}" y1="${y}" x2="${c+w+28}" y2="${y}"/><text class="x-label" x="${c+w+36}" y="${y+4}">${labels[i]}</text></g>`).reverse().join('');
  return `<svg viewBox="60 0 590 650" role="presentation">${rails}${layers}</svg>`;
}
export function portfolioPage(cases, css, brandCSS, script) {
  const count=String(cases.length).padStart(2,'0');
  const groups=categories.map(g=>({...g,items:cases.filter(c=>c.group===g.id)})).filter(g=>g.items.length);
  const chip=(id,name,n,on)=>`<button type="button" data-category="${esc(id)}" aria-pressed="${on}">${esc(name)}<span>${n}</span></button>`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Fredgineer：可旋转、可拆解、可探索的交互式 3D 作品集。"><title>Fredgineer — 交互式 3D 作品集</title><link rel="icon" href="${favicon}"><style>${css}\n${brandCSS}</style></head><body class="dark"><div class="page">${header('index.html')}
  <main><section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="signal"></span> OBJECTS. SYSTEMS. IDEAS.</div><h1>换个角度，<br><span class="h1-light">看见<span>里面。</span></span></h1><p class="hero-lead">物体的构造，系统的运转，想法的形状。<br>在这里，亲手旋转、拆解与探索。</p><a href="#collection" class="cta">探索作品 <span>↓</span></a><span class="small-caps">AN OPEN COLLECTION OF 3D EXPLORATIONS</span></div><figure class="hero-figure" aria-hidden="true">${explodedFigure()}</figure></section>
  <section class="collection" id="collection" aria-labelledby="collection-title"><div class="section-head"><h2 id="collection-title">交互作品 <span>/ SELECTED EXPLORATIONS</span></h2><span class="collection-count">${count} 件作品 · 持续生长</span></div>
  <nav class="category-filter" aria-label="作品分类">${chip('all','全部',cases.length,true)}${groups.map(g=>chip(g.id,g.name,g.items.length,false)).join('')}</nav>
  <div class="case-groups">${groups.map((g,i)=>`<section class="case-group" data-category="${esc(g.id)}" aria-labelledby="group-${esc(g.id)}"><div class="group-head"><span>${String(i+1).padStart(2,'0')}</span><h3 id="group-${esc(g.id)}">${esc(g.name)}</h3><span class="group-count">${String(g.items.length).padStart(2,'0')}</span></div><div class="case-list">${g.items.map(c=>`<article class="case-card"><a class="case-preview${c.coverTone==='light'?' light-cover':''}" href="cases/${esc(c.id)}/index.html" aria-label="探索 ${esc(c.title)}"><img src="${c.coverData}" alt="${esc(c.title)} ${esc(c.coverAlt||'三维模型预览')}" width="${c.coverWidth||1600}" height="${c.coverHeight||900}"><span class="preview-top"><span>CASE / ${esc(c.number)}</span><span><i></i> ${esc(c.previewTag||'交互式 3D')}</span></span><span class="preview-bottom"><span>${esc(c.previewHint||'DRAG · EXPLODE · DISCOVER')}</span><span class="preview-arrow">↗</span></span></a><div class="case-copy"><div class="case-meta"><span>${esc(c.category)}</span><span>${esc(c.year)}</span></div><h3><a href="cases/${esc(c.id)}/index.html">${esc(c.title)}</a></h3><p class="case-subtitle">${esc(c.subtitle)}</p><p class="case-description">${esc(c.description)}</p><div class="case-tags">${c.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div><a class="case-enter" href="cases/${esc(c.id)}/index.html">进入案例 <span>↗</span></a></div></article>`).join('')}</div></section>`).join('')}</div></section>
  <section class="approach" id="approach" aria-labelledby="approach-title"><div><span class="small-caps">MADE TO BE EXPLORED</span><h2 id="approach-title">让理解，发生在互动中。</h2><p>每件作品都是一个可以进入的世界。<br>从车辆到装置，从具体物体到抽象原理。</p></div><div class="approach-steps"><article><span>01 / OBSERVE</span><h3>观察</h3><p>转动视角，发现平面之外的细节。</p></article><article><span>02 / UNPACK</span><h3>拆解</h3><p>逐层展开，看见各个部分的联系。</p></article><article><span>03 / UNDERSTAND</span><h3>理解</h3><p>让结构动起来，看见原理如何发生。</p></article></div></section></main>
  <footer><span>Fredgineer</span><span>INDEPENDENT INTERACTIVE STUDIES</span><a href="#">回到顶部 ↑</a></footer></div><script>${script}</script></body></html>`;
}

import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cases, categories } from '../src/portfolio/cases.mjs';
import { header, mark, favicon, brandCSS } from '../src/shared/brand.mjs';
import { portfolioPage } from '../src/portfolio/page.mjs';
import { caseThemeCSS } from '../src/shared/case-theme.mjs';

const safeJS=s=>s.replace(/<\/script/gi,'<\\/script');
async function bundle(entry,define={}) {
  const r=await build({entryPoints:[entry],define,bundle:true,format:'iife',platform:'browser',target:['es2020'],minify:true,write:false,legalComments:'eof'});
  return safeJS(r.outputFiles[0].text);
}
async function output(file,content) {await mkdir(path.dirname(file),{recursive:true});await writeFile(file,content);}
const ids=new Set();
for(const c of cases) {
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.id)||ids.has(c.id))throw new Error(`Invalid or duplicate case id: ${c.id}`);
  ids.add(c.id);
  if(!categories.some(g=>g.id===c.group))throw new Error(`Case ${c.id} has unknown group: ${c.group}`);
  const define={};
  for(const [key,asset] of Object.entries(c.defines||{}))define[key]=JSON.stringify((await readFile(asset.file)).toString(asset.encoding));
  let js,css=await readFile(c.css,'utf8'),figure='';
  const template=await readFile(c.template,'utf8');
  if(c.kind==='anatomy') {
    // Anatomy figures are drawn at build time in Node; the page only carries the kit runtime and live code.
    const made=await (await import(pathToFileURL(path.resolve(c.figure)).href)).build();
    js=safeJS(made.script);css=made.css+'\n'+css;figure=made.body;
  } else js=await bundle(c.entry,define);
  const render=home=>template.replace('<body',()=>`<body class="${c.kind==='anatomy'?'dark wm-dark':'dark'}"`).replace('/*__CSS__*/',()=>css+'\n'+brandCSS+'\n'+caseThemeCSS).replace('/*__JS__*/',()=>js).replace('<!--__FIGURE__-->',()=>figure).replace('<!--__HEADER__-->',()=>header(home,c.title+' / '+(c.headerTag||'结构研究'),true)).replace('__FAVICON__',()=>favicon);
  await output(`dist/cases/${c.id}/index.html`,render('../../index.html'));
  await output(`dist/exports/${c.id}.html`,render('../index.html'));
  console.log(`Case built: ${c.id} (offline HTML)`);
}
const imageTypes={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const cards=await Promise.all(cases.map(async c=>({...c,coverData:`data:${imageTypes[path.extname(c.cover).toLowerCase()]||'image/png'};base64,${(await readFile(c.cover)).toString('base64')}`})));
const home=portfolioPage(cards,await readFile('src/portfolio/style.css','utf8'),brandCSS,await bundle('src/portfolio/main.js'));
await output('dist/index.html',home);
await output('assets/brand/fredgineer.svg',mark);
// Keep a double-clickable root entry without serving source files.
await output('index.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=dist/index.html"><title>Fredgineer</title><a href="dist/index.html">Open the Fredgineer portfolio</a></html>');
console.log(`Fredgineer portfolio built: ${cases.length} case(s). Open dist/index.html or start-server.bat.`);

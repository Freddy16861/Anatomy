// Compile this case before its native cover exists; the normal project build remains unchanged.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {cases} from '../../../src/portfolio/cases.mjs';
import {header,favicon,brandCSS} from '../../../src/shared/brand.mjs';
const c=cases.find(c=>c.id==='starship-v3'),define={};
for(const [key,asset] of Object.entries(c.defines))define[key]=JSON.stringify((await readFile(asset.file)).toString(asset.encoding));
const r=await build({entryPoints:[c.entry],define,bundle:true,format:'iife',platform:'browser',target:['es2020'],minify:true,write:false});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'),css=await readFile(c.css,'utf8'),template=await readFile(c.template,'utf8');
await mkdir('dist/cases/starship-v3',{recursive:true});await mkdir('dist/exports',{recursive:true});
for(const [file,home] of [['dist/cases/starship-v3/index.html','../../index.html'],['dist/exports/starship-v3.html','../index.html']])await writeFile(file,template.replace('/*__CSS__*/',()=>css+'\n'+brandCSS).replace('/*__JS__*/',()=>js).replace('<!--__HEADER__-->',()=>header(home,c.title+' / '+c.headerTag,true)).replace('__FAVICON__',()=>favicon));
console.log('Starship V3 offline case compiled.');

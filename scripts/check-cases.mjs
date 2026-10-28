import { spawnSync } from 'node:child_process';
import { cases } from '../src/portfolio/cases.mjs';
const browser=process.argv.includes('--browser');
for(const c of cases) {
  const entry=browser?c.qa:c.check;
  if(!entry)continue;
  console.log(`Checking ${c.id}${browser?' browser interaction':''}…`);
  const result=spawnSync(process.execPath,[entry],{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}

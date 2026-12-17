// Build with the official Windows x64 Node.js ZIP distribution.
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const [major,minor] = process.versions.node.split('.').map(Number);
if (process.platform!=='win32' || process.arch!=='x64' || major<26 || (major===26 && minor<9)) {
  throw new Error('Build with the official Windows x64 Node.js v26.9+ ZIP. Tested with v26.15.0.');
}
const src = import.meta.dirname;
const dest = join(src,'dist');
const pkg = JSON.parse(await readFile(join(src,'package.json'),'utf8'));
const name = 'BG3Reader.exe';
const license = join(dirname(process.execPath),'LICENSE');
if (!(await readFile(license,'utf8')).includes('Copyright Node.js contributors')) throw new Error('Use the Node.js LICENSE from the matching official ZIP.');
const files = ['server.mjs','paths.mjs','campaign.mjs','save-reader.mjs','package.json','NOTICE.md','LICENSE','README.md',
  'public/index.html','public/app.mjs','public/styles.css','public/upgrade.css','public/guide.mjs',
  'public/plans.mjs','public/pack.mjs','public/scenery.css','public/assets/abbey.jpg'];
const assets = Object.fromEntries(files.map(file=>[file, file]));
assets['NODE-LICENSE.txt']=license;
const config = {main:'desktop.mjs',mainFormat:'module',output:'dist/'+name,useVfs:true,
  disableExperimentalSEAWarning:true,execArgvExtension:'none',assets};
await mkdir(dest,{recursive:true});
const configPath=join(dest,'sea.json');
await writeFile(configPath,JSON.stringify(config,null,2));
execFileSync(process.execPath,['--build-sea',configPath],{cwd:src,stdio:'inherit'});
const target=resolve(dest,name);
const version=execFileSync(target,['--version'],{cwd:dest,encoding:'utf8',timeout:15000}).trim();
if (!version.includes('BG3 Companion '+pkg.version)) throw new Error('Invalid desktop entry');
const hash=createHash('sha256').update(await readFile(target)).digest('hex');
console.log(version, (await stat(target)).size, hash);
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
  join(src,'windows','Build.ps1'),'-Version',pkg.version],{cwd:src,stdio:'inherit',windowsHide:true});

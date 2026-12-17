// Run after building. The default test does not scan any player saves.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, copyFile, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const root = import.meta.dirname;
const pkg = JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const exe = 'BG3Reader.exe';
const input = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : join(root,'dist',exe);
const sandbox = await mkdtemp(join(tmpdir(),'BG3 单文件 '));
const app = join(sandbox,exe);
const env = Object.fromEntries(Object.entries(process.env).filter(([name])=>!(/^(path|node_.*|bg3_.*)$/i).test(name)));
env.PATH = join(env.SystemRoot || env.SYSTEMROOT || 'C:\\Windows','System32');
const options = {cwd:sandbox, env, windowsHide:true,timeout:20000, encoding:'utf8'};
const reserve = createServer();
reserve.listen(0,'127.0.0.1');
await once(reserve,'listening');
const port = reserve.address().port;
reserve.close();
await once(reserve,'close');
env.BG3_COMPANION_PORT=String(port);
const url='http://127.0.0.1:'+port;
const get = async path => {
  const r=await fetch(url+path,{signal:AbortSignal.timeout(20000)});
  assert.equal(r.status,200,path);
  return r;
};

async function run(local) {
  let log='';
  const child=spawn(app,['--no-browser'],{env,cwd:tmpdir(),windowsHide:true,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',d=>log+=d);
  child.stderr.on('data',d=>log+=d);
  try {
    for (let i=0;i<160 && !log.includes(url) && child.exitCode===null;i++) await delay(100);
    assert.ok(log.includes(url),log);
    const health=await (await get('/api/health')).json();
    assert.equal(health.standalone,true);
    assert.equal(health.release,pkg.version);
    for(const file of ['index.html','app.mjs','guide.mjs','plans.mjs','pack.mjs','styles.css','upgrade.css','scenery.css','assets/abbey.jpg']){
      const body=Buffer.from(await (await get(file==='index.html'?'/':'/'+file)).arrayBuffer());
      assert.ok(body.equals(await readFile(join(root,'public',file))),file);
    }
    assert.match(await (await get('/licenses.txt')).text(),/Copyright Node.js contributors/);
    assert.match(await (await get('/help.txt')).text(),/BG3-Companion.config.json/);
    const files=await (await get('/api/saves')).json();
    if (local) {
      assert.ok(files.saves.length>0,'No local saves');
      const data=await (await get('/api/saves/'+files.saves[0].id)).json();
      assert.ok(data.party.length && data.quests.length && data.inventory.length && !data.unavailable);
      console.log('Local saves', files.saves.length, 'party',data.party.length,'journal',data.quests.length,'items',data.inventory.length,'language',data.language);
      assert.deepEqual(await readdir(sandbox),[exe]);
    } else {
      assert.deepEqual(files.saves,[]);
      const second=execFileSync(app,['--no-browser'],options);
      assert.ok(second.includes('already running'),second);
      console.log('Isolated config, embedded UI, licenses, repeated launch OK');
    }
  } catch (error) {
    console.error(log);
    throw error;
  } finally {
    if(child.exitCode===null && child.signalCode===null) { const done=once(child,'exit'); child.kill(); await done; }
  }
}
try {
  await copyFile(input,app);
  assert.deepEqual(await readdir(sandbox),[exe]);
  console.log(execFileSync(app,['--version'],options).trim());
  if(process.argv.includes('--local-saves')) await run(true);
  await mkdir(join(sandbox,'empty'));
  await writeFile(join(sandbox,'BG3-Companion.config.json'),JSON.stringify({saveDir:'empty',dataDir:'empty',steamPath:'empty'}));
  await run(false);
} finally {
  await rm(sandbox,{recursive:true,force:true});
}

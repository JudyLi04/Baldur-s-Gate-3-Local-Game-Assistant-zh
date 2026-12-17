import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { open, readdir, readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig, steamFolders, findData } from './paths.mjs';
import { zstdDecompressSync } from 'node:zlib';
import { isSea } from 'node:sea';
import { readPackage, readSummary } from './save-reader.mjs';
import { campaign as readCampaign, loadCatalog } from './campaign.mjs';

const config = await readConfig();
const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
let { port } = config;
const release = '1.2.0';
const standalone = isSea();
const embedded = standalone && process.argv.includes('--embedded');
const openBrowser = !standalone && process.platform === 'win32' && process.argv.includes('--open') && !process.argv.includes('--no-browser');
if (embedded) {
  process.stdin.on('end',()=>process.exit(0));
  process.stdin.resume();
}
const mime = { '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };
const staticFiles = new Set(['/index.html', '/styles.css', '/app.mjs', '/guide.mjs', '/assets/abbey.jpg']);
const summaries = new Map();
staticFiles.add('/plans.mjs');
staticFiles.add('/pack.mjs');
staticFiles.add('/upgrade.css');
staticFiles.add('/scenery.css');
let saves = new Map();

async function directories(path) {
  try {
    const contents = await readdir(path, { withFileTypes: true });
    return contents.filter(entry => entry.isDirectory()).map(entry => join(path, entry.name));
  } catch {
    return [];
  }
}

let steamPaths, catalog;

async function packageDigest(path) {
  const file = await open(path, 'r').catch(() => null);
  if (!file) return null;
  try {
    const header = Buffer.alloc(40);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    if (bytesRead !== 40 || header.toString('ascii', 0, 4) !== 'LSPK' || header.readUInt32LE(4) !== 18) return null;
    const digest = header.subarray(22, 38);
    return digest.some(byte => byte !== 0) ? header.toString('hex') : null;
  } catch {
    return null;
  } finally {
    await file.close();
  }
}

async function mergeCopies(sorted) {
  const groups = new Map();
  for (const save of sorted) {
    const key = `${save.slot.toLowerCase()}|${save.size}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(save);
  }
  const unique = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      unique.push(group[0]);
      continue;
    }
    const signatures = await Promise.all(group.map(save => packageDigest(save.file)));
    const retained = new Map();
    for (const [index, save] of group.entries()) {
      const signature = signatures[index];
      const kept = signature && retained.get(signature);
      if (kept) {
        if (kept.source !== save.source) kept.source = '本机与 Steam 缓存';
        continue;
      }
      unique.push(save);
      if (signature) retained.set(signature, save);
    }
  }
  return unique.sort((a, b) => b.modified - a.modified);
}

async function saveFolders() {
  // An explicit save folder isolates a profile from the default sources.
  if (config.saveDir) return [{path:config.saveDir, source:'自定义文件夹'}];
  const localPaths = [process.env.LOCALAPPDATA, process.env.USERPROFILE && join(process.env.USERPROFILE, 'AppData', 'Local'), join(homedir(), 'AppData', 'Local')];
  const profileFolders = await Promise.all([...new Set(localPaths.filter(Boolean))].map(path => directories(join(path, 'Larian Studios', "Baldur's Gate 3", 'PlayerProfiles'))));
  const sources = profileFolders.flat().map(profile => ({ path: join(profile, 'Savegames', 'Story'), source: '本机存档' }));
  for (const steamPath of await steamPaths) {
    for (const account of await directories(join(steamPath, 'userdata'))) {
      const remote = join(account, '1086940', 'remote');
      for (const profile of await directories(remote)) {
        if (basename(profile).startsWith('_SAVE_')) sources.push({ path: join(profile, 'Savegames', 'Story'), source: 'Steam 本地缓存' });
      }
    }
  }
  return sources;
}

async function scan() {
  const sources = await saveFolders();
  const groups = await Promise.all(sources.map(async ({ path, source }) => {
    const folders = [path, ...await directories(path)];
    const contents = await Promise.all(folders.map(async folder => {
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      const files = entries.filter(entry => entry.isFile() && extname(entry.name).toLowerCase() === '.lsv');
      return Promise.all(files.map(async entry => {
        const file = join(folder, entry.name);
        const details = await stat(file).catch(() => null);
        if (!details?.size) return null;
        const id = createHash('sha256').update(file.toLowerCase()).digest('hex').slice(0, 20);
        const slot = basename(file, extname(file));
        const hint = basename(dirname(file)).match(/^(.+?)-\d+__/)?.[1];
        return { id, file, slot, hint, source, modified: details.mtimeMs, size: details.size };
      }));
    }));
    return contents.flat().filter(Boolean);
  }));
  const sorted = [...new Map(groups.flat().map(save => [save.id, save])).values()].sort((a, b) => b.modified - a.modified);
  const unique = await mergeCopies(sorted);
  saves = new Map(unique.map(save => [save.id, save]));
  for (const [id, cached] of summaries) {
    if (saves.get(id)?.modified !== cached.modified || saves.get(id)?.size !== cached.size) summaries.delete(id);
  }
  return [...saves.values()].map(({ file, ...save }) => save);
}

export async function summary(save) {
  const cached = summaries.get(save.id);
  if (cached?.modified === save.modified && cached?.size === save.size) return cached.value;
  const { info, meta, globals } = await readSummary(save.file);
  const characters = Array.isArray(info['Active Party']?.Characters) ? info['Active Party'].Characters : [];
  const party = characters.map(character => ({
    origin: character.Origin,
    name: character.Name,
    race: character.Race,
    classes: Array.isArray(character.Classes) ? character.Classes.map(entry => ({ main: entry.Main, sub: entry.Sub })) : [],
    level: character.Level,
    xp: character['Experience Points (Total)'],
    currentXp: character['Experience Points (Current level)'],
    position: character.Position,
    subregion: character.Subregion,
  }));
  const { file, ...details } = save;
  const leader = meta.leader || save.hint;
  const campaign = meta.campaign || createHash('sha256').update(`${dirname(dirname(file)).toLowerCase()}|${leader || save.id}`).digest('hex').slice(0, 20);
  const value = {
    ...details, campaign, leader, timestamp: meta.timestamp || save.modified, party,
    level: info['Current Level'], subregion: meta.subregion || party.find(character => character.subregion)?.subregion,
    difficulty: info.Difficulty, gameVersion: info['Game Version'], platform: info.Platform,
  };
  try {
    Object.assign(value, await readCampaign(globals, party, await catalog));
  } catch (error) {
    console.warn('Campaign:', error.message);
    Object.assign(value, { quests: [], inventory: [], unavailable: true });
  }
  const current = await stat(file);
  if (current.size !== save.size || current.mtimeMs !== save.modified) throw new Error('Save changed while reading');
  if (summaries.size >= 6) summaries.delete(summaries.keys().next().value);
  summaries.set(save.id, { modified: save.modified, size: save.size, value });
  return value;
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) return json(response, 403, { error: '仅支持本机访问。' });
  if (request.method !== 'GET' || request.headers['sec-fetch-site'] === 'cross-site') return json(response, 403, { error: '请求方式不可用。' });
  try {
    const { pathname } = new URL(request.url, `http://127.0.0.1:${port}`);
    if (pathname === '/api/health') return json(response, 200, { app: 'bg3-companion', version: 2, release, standalone });
    if (pathname === '/help.txt') {
      const help = await readFile(new URL('./README.md',import.meta.url),'utf8');
      response.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
      return response.end(help);
    }
    if (pathname === '/licenses.txt') {
      const names = standalone ? ['LICENSE','NOTICE.md','NODE-LICENSE.txt'] : ['LICENSE','NOTICE.md'];
      const parts = await Promise.all(names.map(name=>readFile(new URL('./'+name,import.meta.url),'utf8')));
      response.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
      return response.end(parts.join('\n\n'));
    }
    if (pathname === '/api/saves') return json(response, 200, { saves: await scan() });
    const match = pathname.match(/^\/api\/saves\/([a-f0-9]{20})(\/thumbnail)?$/);
    if (match) {
      const save = saves.get(match[1]);
      if (!save) return json(response, 404, { error: '找不到这个存档。请刷新存档列表。' });
      if (!match[2]) return json(response, 200, await summary(save));
      const entries = await readPackage(save.file, name => /\.webp$/i.test(name));
      const image = entries.find(entry => entry.data?.toString('ascii', 0, 4) === 'RIFF' && entry.data.toString('ascii', 8, 12) === 'WEBP');
      if (!image) return json(response, 404, { error: '此存档没有内置缩略图。' });
      response.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-cache' });
      return response.end(image.data);
    }
    const file = pathname === '/' ? '/index.html' : pathname;
    if (!staticFiles.has(file)) return json(response, 404, { error: '找不到页面。' });
    const body = await readFile(join(publicDir, file.slice(1)));
    response.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-cache' });
    response.end(body);
  } catch (error) {
    console.error(error.code || error.message);
    if (!response.headersSent) json(response, 422, { error: '无法读取这一项。存档可能正在同步、已被移除，或使用了其他格式。' });
  }
});

function showAddress(existing = false) {
  if (embedded) {console.log('BG3_READY '+port); return;}
  const url = 'http://127.0.0.1:' + port + '/';
  if (process.stdout.isTTY) process.title = '旅团手记 · BG3 Companion ' + release;
  console.log('\n  旅团手记  ·  BG3 Companion  v' + release + '\n');
  console.log('  ' + url + (existing ? '  (already running)' : '  |  Ctrl+C to stop'));
  if (!existing) console.log('\n  请保留此窗口，最小化后可以继续游戏。关闭窗口即可退出助手。\n  若页面没有自动打开，请将上方地址复制到浏览器。\n');
  if (openBrowser) {
    execFile(join(process.env.SystemRoot || 'C:\\Windows','explorer.exe'), [url], { windowsHide: true }, error => {
      if (error?.code === 'ENOENT') console.warn('Open ' + url + ' in your browser.');
    });
  }
}

async function listen() {
  const start = port;
  while (true) {
    try {
      await new Promise((resolve,reject)=>{
        function ready() { server.off('error',fail); resolve(); }
        function fail(error) { server.off('listening',ready); reject(error); }
        server.once('listening',ready).once('error',fail).listen(port,'127.0.0.1');
      });
      steamPaths = steamFolders(config);
      catalog = steamPaths.then(roots => findData(config, roots)).then(loadCatalog);
      return showAddress();
    } catch (error) {
      if (!standalone || !['EADDRINUSE','EACCES'].includes(error.code)) throw error;
      if (!embedded && error.code==='EADDRINUSE') {
        const status = await fetch('http://127.0.0.1:'+port+'/api/health',
          {signal:AbortSignal.timeout(1500),redirect:'error'}).then(r=>r.json()).catch(()=>null);
        if (status?.app==='bg3-companion' && status.release===release && status.standalone) return showAddress(true);
      }
      if (port >= Math.min(65535,start+9)) throw error;
      port++;
    }
  }
}
if (typeof zstdDecompressSync !== 'function') throw new Error('Node.js 24 or later is required.');
await listen();

import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { isSea } from 'node:sea';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = isSea() ? (process.env.BG3_DESKTOP_ROOT || dirname(process.execPath)) : fileURLToPath(new URL('.', import.meta.url));
const configName = isSea() ? 'BG3-Companion.config.json' : 'config.json';
const pathKey = path => process.platform === 'win32' ? path.toLowerCase() : path;
function unique(paths) {
  const result = new Map();
  for (const path of paths.filter(Boolean)) result.set(pathKey(resolve(path)), resolve(path));
  return [...result.values()];
}

export function settings(local = {}, env = process.env) {
  if (!local || typeof local !== 'object' || Array.isArray(local)) throw new Error('Expected a JSON object in config.json');
  for (const key of Object.keys(local)) {
    if (!['port','saveDir','dataDir','steamPath'].includes(key)) throw new Error('Unknown config.json key: ' + key);
  }
  const port = Number(env.BG3_COMPANION_PORT || local.port || 9743);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port (1-65535)');
  const folder = (key, variable) => {
    const value = env[variable] || local[key];
    if (value == null || value === '') return null;
    if (typeof value !== 'string' || !value.trim()) throw new Error('Invalid folder: ' + key);
    return resolve(root, value.trim());
  };
  return { port, saveDir:folder('saveDir','BG3_SAVE_DIR'), dataDir:folder('dataDir','BG3_DATA_DIR'), steamPath:folder('steamPath','BG3_STEAM_PATH') };
}

export async function readConfig() {
  const raw = await readFile(join(root, configName), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '{}';
  });
  try { return settings(JSON.parse(raw.replace(/^\uFEFF/, ''))); }
  catch (error) { throw new Error('Check ' + configName + ' (UTF-8, use / in paths). ' + error.message); }
}

export async function steamFolders(config) {
  if (config.steamPath) return [config.steamPath];
  if (process.platform !== 'win32') return unique([join(homedir(), '.steam', 'steam'), join(homedir(), '.local','share','Steam')]);
  const paths = [];
  for (const env of ['ProgramFiles(x86)', 'ProgramFiles']) {
    if (process.env[env]) paths.push(join(process.env[env], 'Steam'));
  }
  const queries = [['HKCU\\Software\\Valve\\Steam','SteamPath'], ['HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam','InstallPath']];
  const results = await Promise.allSettled(queries.map(([key, name]) =>
    run('reg.exe', ['query', key, '/v', name], { windowsHide:true, timeout:2000 })));
  for (const result of results) {
    if (result.status === 'fulfilled') paths.push(result.value.stdout.match(/REG_\w+\s+([^\r\n]+)/)?.[1]?.trim());
  }
  return unique(paths);
}

// Supports the current "path" entries and older numbered library lists.
export function parseLibraries(text) {
  return [...text.matchAll(/^\s*"(?:path|\d+)"\s+"((?:\\.|[^"\\])+)"/gim)]
    .map(m=>m[1].replace(/\\([\\"])/g,'$1'))
    .filter(path=>/^(?:[a-z]:[\\/]|\/)/i.test(path));
}

export async function findData(config, roots) {
  if (config.dataDir) return config.dataDir;
  const libraries = [...roots];
  for (const path of roots) {
    const vdf = await readFile(join(path,'steamapps','libraryfolders.vdf'),'utf8').catch(()=>'');
    libraries.push(...parseLibraries(vdf));
  }
  for (const path of unique(libraries)) {
    const apps = join(path,'steamapps');
    const manifest = await readFile(join(apps,'appmanifest_1086940.acf'),'utf8').catch(()=>'');
    const folder = manifest.match(/"installdir"\s+"([^"\\/]+)"/i)?.[1];
    for (const name of new Set([folder, 'Baldurs Gate 3'])) {
      if (!name || name === '..' || name === '.') continue;
      const data = join(apps, 'common', name, 'Data');
      if (await stat(join(data,'Gustav.pak')).then(s=>s.isFile(),()=>false)) return data;
    }
  }
  return null;
}

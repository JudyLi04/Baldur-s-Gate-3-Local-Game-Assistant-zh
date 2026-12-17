import { join } from 'node:path';
import { readPackage, resource } from './save-reader.mjs';

function uuid(bytes) {
  const hex = Buffer.from(bytes).swap16().toString('hex');
  return [hex.slice(4,8)+hex.slice(0,4), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
}

function value(type, data) {
  if (type === 12) return [0, 4, 8].map(offset => data.readFloatLE(offset));
  if (type === 31 && data.length === 16) return uuid(data);
  if (type === 28) return data.toString('utf8', 6).replace(/\0+$/, '');
  if (type >= 20 && type <= 23) return data.toString().replace(/\0+$/, '');
  if (data.length && data.length <= 4) return data.readUIntLE(0, data.length);
}

// LSF v7 with packed attribute values. Keep just the selected rows and fields.
function extract(bytes, fields) {
  const { nodes, attributes, values, nameAt, extended } = resource(bytes);
  if (extended) throw new Error('Unexpected extended LSF');
  const rows = new Map();
  for (let offset = 0; offset < nodes.length; offset += 12) {
    const kind = nameAt(nodes.readUInt32LE(offset));
    if (Object.hasOwn(fields, kind)) rows.set(offset / 12, { kind, parent: nodes.readInt32LE(offset + 8) });
  }
  let cursor = 0;
  for (let offset = 0; offset < attributes.length; offset += 12) {
    const info = attributes.readUInt32LE(offset + 4);
    const end = cursor + (info >>> 6);
    const row = rows.get(attributes.readInt32LE(offset + 8));
    if (row) {
      const key = nameAt(attributes.readUInt32LE(offset));
      if (fields[row.kind].includes(key)) row[key] = value(info & 63, values.subarray(cursor, end));
    }
    cursor = end;
  }
  return rows;
}

function localization(bytes) {
  const strings = new Map();
  let offset = bytes.readUInt32LE(8);
  for (let index = 0; index < bytes.readUInt32LE(4); index++) {
    const record = 12 + index * 70;
    const length = bytes.readUInt32LE(record + 66);
    const handle = bytes.toString('ascii', record, record + 37);
    strings.set(handle, bytes.toString('utf8', offset, offset + length - 1).replace(/<[^>]+>/g, ''));
    offset += length;
  }
  return strings;
}

function attribute(xml, key) {
  return xml.match(new RegExp('id="' + key + '"[^>]*?(?:handle|value)="([^"]*)"'))?.[1];
}

function loadQuests(text, db) {
  for (const block of text.split('<node id="Quest">').slice(1)) {
    const [header, ...steps] = block.split('<node id="QuestStep">');
    const id = attribute(header, 'QuestID');
    const title = db.strings.get(attribute(header, 'QuestTitle'));
    const descriptions = new Map();
    for (const step of steps) descriptions.set(attribute(step, 'ID'), db.strings.get(attribute(step, 'Description')));
    db.quests.set(id, { title, descriptions });
  }
}

function loadStats(text, db) {
  for (const chunk of text.split('new entry "').slice(1)) {
    const name = chunk.split('"', 1)[0];
    const entry = { type: chunk.match(/^type "([^"]+)"/m)?.[1], base: chunk.match(/^using "([^"]+)"/m)?.[1] };
    for (const [, key, val] of chunk.matchAll(/^data "([^"]+)" "([^"]*)"/gm)) entry[key] = val;
    db.stats.set(name, entry);
  }
}

// Resolve journal marker targets against placement records in the installed game.
function readMap(entries, db) {
  const targets = new Map();
  for (const {name,data} of entries) {
    if (!data || !name.includes('/Journal/Markers/')) continue;
    const xml = data.toString();
    const marker = {id:attribute(xml,'MarkerID'),level:attribute(xml,'MarkerLevel'),
      label:db.strings.get(attribute(xml,'DisplayText'))};
    const target = attribute(xml,'MarkerTargetObjectUUID');
    if (!target || !marker.id) continue;
    if (!targets.has(target)) targets.set(target,[]);
    targets.get(target).push(marker);
  }
  for (const {name,data} of entries) {
    if (!data || !name.includes('/Levels/')) continue;
    const rows = extract(data,{GameObjects:['MapKey'],Transform:['Position']});
    for (const row of rows.values()) {
      if (!row.Position) continue;
      const id = rows.get(row.parent)?.MapKey;
      for (const marker of targets.get(id)||[]) {
        const [x,,y] = row.Position;
        db.markers.set(marker.id, {...marker,x:Math.round(x),y:Math.round(y)});
      }
    }
  }
}

async function gameData(path) {
  const db = { strings: new Map(), quests: new Map(), objectives: new Map(), templates: new Map(), byStat: new Map(), stats: new Map(), markers:new Map() };
  const pack = (name, match) => readPackage(join(path, name + '.pak'), file => match.test(file));
  if (!path) return { ...db, partial:true, language:null };
  for (const [lang, name] of [['Chinese','Localization/Chinese/Chinese'], ['English','Localization/English']]) {
    try {
      const loc = await pack(name, new RegExp('^Localization/'+lang+'/'+lang+'[.]loca$', 'i'));
      db.strings = localization(loc.find(e => e.data).data);
      db.language=lang;
      break;
    } catch { /* Continue with the next installed translation. */ }
  }
  if (db.language!=='Chinese') db.partial=true;
  for (const file of ['Shared','Gustav','GustavX']) {
    try {
      const entries = await pack(file, /^Public\/(?:Shared|Gustav)(?:Dev|X)?\/(?:RootTemplates\/_merged\.lsf|Stats\/Generated\/Data\/(?:Weapon|Armor|Object)\.txt)$|\/Journal\/(?:quest|objective)_prototypes\.lsx$|\/Journal\/Markers\/.*\.lsx$|^Mods\/Gustav(?:Dev)?\/Levels\/(?:WLD|CRE|SCL|BGO|CTY)_Main_A\/(?:Triggers|Items|Characters)\/_merged\.lsf$/i);
      for (const entry of entries.filter(e => e.data).sort((a,b) => a.name.localeCompare(b.name))) {
        if (entry.name.endsWith('.txt')) loadStats(entry.data.toString(), db);
        if (entry.name.endsWith('quest_prototypes.lsx')) loadQuests(entry.data.toString(), db);
        if (entry.name.endsWith('objective_prototypes.lsx')) {
          for (const block of entry.data.toString().split('<node id="Objective">').slice(1)) {
            db.objectives.set(attribute(block, 'ObjectiveID'), {
              text:db.strings.get(attribute(block, 'Description')),
              markers:[...block.matchAll(/<attribute id="Markers"[^>]*value="([^"]+)"/g)].map(m=>m[1]),
            });
          }
        }
        if (!entry.name.endsWith('.lsf') || !entry.name.includes('/RootTemplates/')) continue;
        const templates = extract(entry.data, { GameObjects: ['Stats','MapKey','ParentTemplateId','DisplayName','Name','StoryItem'] });
        for (const template of templates.values()) {
          if (template.MapKey) db.templates.set(template.MapKey, template);
          if (template.Stats && template.DisplayName) db.byStat.set(template.Stats, template);
        }
      }
      if (file==='Gustav') readMap(entries,db);
    } catch (error) {
      console.warn('Local game data:', file, error.code || error.message);
      db.partial = true;
    }
  }
  return db;
}

let catalog;
export function loadCatalog(path) {
  catalog ??= gameData(path);
  return catalog;
}

function inherit(map, id, parent) {
  const chain = [];
  while (id && map.has(id) && chain.length < 12) {
    const entry = map.get(id);
    chain.unshift(entry);
    id = entry[parent];
  }
  return Object.assign({}, ...chain);
}

function describeItem(row, roots, db) {
  const stat = row.Stats;
  const stats = inherit(db.stats, stat, 'base');
  const root = roots.get(row.CurrentTemplate) || row.CurrentTemplate;
  const template = inherit(db.templates, db.templates.has(root) ? root : stats.RootTemplate, 'ParentTemplateId');
  const label = db.strings.get(template.DisplayName) || db.strings.get(db.byStat.get(stat)?.DisplayName);
  return {
    stat, title: label || stat, template: template.Name, story: Boolean(template.StoryItem),
    type: stats.type, slot: stats.Slot, armor: stats.ArmorType, ac: Number(stats.ArmorClass) || 0,
    proficiency: stats['Proficiency Group'], properties: stats['Weapon Properties'], rarity: stats.Rarity,
    supply: Number(stats['SupplyValue'] || stats['Supply Value'] || 0),
  };
}

export async function campaign(bytes, party, db) {
  const rows = extract(bytes, {
    TemplateCreator: ['UUID','RootID'], Item: ['Translate','Stats','CurrentTemplate','UnsoldGenerated'],
    QuestsProgress: ['MapKey'], MapValue: [], Quest: ['QuestUnlocked','QuestDisabled','ObjectiveID'],
    QuestUnlockedSteps: ['QuestUnlockedSteps'], QuestCategory: ['QuestID','CategoryID'],
    Marker: ['MarkerID','RequestedDeactivate'],
  });
  const roots = new Map();
  const closed = new Set();
  const events = new Map();
  const markers = [];
  for (const row of rows.values()) {
    if (row.kind === 'TemplateCreator') roots.set(row.UUID, row.RootID);
    if (row.MarkerID && !row.RequestedDeactivate && db.markers.has(row.MarkerID)) markers.push(db.markers.get(row.MarkerID));
    if (row.CategoryID === 'CompletedQuests') closed.add(row.QuestID);
    if (row.kind === 'QuestUnlockedSteps') {
      if (!events.has(row.parent)) events.set(row.parent, []);
      events.get(row.parent).push(row.QuestUnlockedSteps);
    }
  }
  const quests = [];
  const inventory = new Map();
  const positions = party.map(member => member.position?.join());
  for (const [index, row] of rows) {
    if (row.kind === 'Quest') {
      const id = rows.get(rows.get(row.parent)?.parent)?.MapKey;
      if (!id || id.startsWith('HIDDEN_')) continue;
      // An unaccepted branch may be retired by a different story decision.
      if (!row.QuestUnlocked && !(id==='DEN_Conflict_SUB_Ritual' && closed.has(id))) continue;
      const definition = db.quests.get(id);
      const steps = events.get(index) || [];
      const descriptions = steps.map(step => definition?.descriptions.get(step));
      const objective=db.objectives.get(row.ObjectiveID);
      quests.push({ id, title: definition?.title || id, steps, descriptions, history: descriptions.filter(Boolean), objective: objective?.text,
        markers:objective?.markers.map(key=>db.markers.get(key)).filter(Boolean)||[],
        closed: closed.has(id) || row.ObjectiveID?.endsWith('_COMPLETION') || Boolean(row.QuestDisabled) });
    }
    if (row.kind !== 'Item' || !row.Stats || !row.Translate || row.UnsoldGenerated) continue;
    const owner = positions.indexOf(row.Translate.join());
    if (owner < 0) continue;
    const item = describeItem(row, roots, db);
    const key = [owner, item.stat, item.title].join('|');
    if (!inventory.has(key)) inventory.set(key, { ...item, owner, count: 0 });
    inventory.get(key).count++;
  }
  const visible = quests.filter(q => !q.id.startsWith('ORI_Avatar_') ||
    !quests.some(other => other.id.startsWith('ORI_COM_') && other.title === q.title && other.closed === q.closed));
  return { quests: visible, inventory: [...inventory.values()], markers, partial: db.partial, language:db.language || null };
}

import { open } from 'node:fs/promises';
import { inflateSync, zstdDecompressSync } from 'node:zlib';

const MAX_ENTRY = 64 * 1024 * 1024;

function lz4Block(input, size, output = Buffer.alloc(size), start = 0) {
  let source = 0;
  let target = start;
  function length(value) {
    if (value !== 15) return value;
    let extra;
    do {
      if (source >= input.length) throw new Error('Incomplete LZ4 length');
      extra = input[source++];
      value += extra;
    } while (extra === 255);
    return value;
  }
  while (source < input.length) {
    const token = input[source++];
    const literals = length(token >> 4);
    if (source + literals > input.length || target + literals > size) throw new Error('Invalid LZ4 literals');
    input.copy(output, target, source, source + literals);
    source += literals;
    target += literals;
    if (source === input.length) break;
    const distance = input.readUInt16LE(source);
    source += 2;
    const match = length(token & 15) + 4;
    if (distance === 0 || distance > target || target + match > size) throw new Error('Invalid LZ4 match');
    for (let index = 0; index < match; index++) output[target + index] = output[target + index - distance];
    target += match;
  }
  if (arguments.length === 2 && target !== size) throw new Error('Unexpected LZ4 output size');
  return output.subarray(start, target);
}

function lz4Frame(input, size) {
  if (size > MAX_ENTRY || input.readUInt32LE(0) !== 0x184d2204) throw new Error('Invalid LZ4 frame');
  const flags = input[4];
  const maxBlock = { 4: 65536, 5: 262144, 6: 1048576, 7: 4194304 }[(input[5] >> 4) & 7];
  let cursor = 7 + ((flags & 8) ? 8 : 0) + ((flags & 1) ? 4 : 0);
  let remaining = size;
  const output = Buffer.alloc(size);
  for (;;) {
    const block = input.readUInt32LE(cursor);
    cursor += 4;
    if (block === 0) break;
    const length = block & 0x7fffffff;
    if (length > maxBlock || cursor + length > input.length || !maxBlock) throw new Error('Invalid LZ4 frame block');
    const raw = input.subarray(cursor, cursor + length);
    const decoded = block >>> 31 ? raw : lz4Block(raw, size, output, size - remaining);
    if (block >>> 31) raw.copy(output, size - remaining);
    remaining -= decoded.length;
    if (remaining < 0) throw new Error('LZ4 frame output exceeded its size');
    cursor += length + ((flags & 16) ? 4 : 0);
  }
  if (remaining) throw new Error('Incomplete LZ4 frame output');
  return output;
}

function decompress(data, method, size) {
  if (size > MAX_ENTRY) throw new Error('Save entry exceeds the reader size limit');
  if (method === 0) return data;
  if (method === 2) return lz4Block(data, size);
  const options = { maxOutputLength: size || MAX_ENTRY };
  if (method === 1) return inflateSync(data, options);
  if (method === 3) return zstdDecompressSync(data, options);
  throw new Error(`Unknown save compression ${method}`);
}

export async function readPackage(filePath, wanted) {
  const file = await open(filePath, 'r');
  try {
    const { size: fileSize } = await file.stat();
    async function read(size, offset) {
      if (!Number.isSafeInteger(offset) || offset < 0 || size > MAX_ENTRY || offset + size > fileSize) {
        throw new Error('Save entry lies outside the package');
      }
      const buffer = Buffer.alloc(size);
      const { bytesRead } = await file.read(buffer, 0, size, offset);
      if (bytesRead !== size) throw new Error('Incomplete save file');
      return buffer;
    }
    const header = await read(40, 0);
    if (header.toString('ascii', 0, 4) !== 'LSPK' || header.readUInt32LE(4) !== 18) {
      throw new Error('Only LSPK v18 saves are supported');
    }
    if (header[20] & 4) throw new Error('Solid save packages are unsupported');
    const offset = Number(header.readBigUInt64LE(8));
    const index = await read(8, offset);
    const count = index.readUInt32LE(0);
    if (count > (filePath.toLowerCase().endsWith('.pak') ? 240000 : 2048)) throw new Error('Unreasonable save file count');
    const table = lz4Block(await read(index.readUInt32LE(4), offset + 8), count * 272);
    const entries = [];
    for (let cursor = 0; cursor < table.length; cursor += 272) {
      const row = table.subarray(cursor, cursor + 272);
      const end = row.subarray(0, 256).indexOf(0);
      const name = row.toString('utf8', 0, end === -1 ? 256 : end);
      const entry = {
        name,
        offset: row.readUIntLE(256, 6),
        part: row[262],
        compression: row[263] & 15,
        size: row.readUInt32LE(264),
        unpacked: row.readUInt32LE(268),
      };
      if (wanted(name) && entry.part === 0) {
        entry.data = decompress(await read(entry.size || entry.unpacked, entry.offset), entry.compression, entry.unpacked);
      }
      entries.push(entry);
    }
    return entries;
  } finally {
    await file.close();
  }
}

export async function readSummary(filePath) {
  const entries = await readPackage(filePath, name => /^(?:(?:save)?info\.json|meta\.lsf|globals\.lsf)$/i.test(name));
  const info = entries.find(entry => /info\.json$/i.test(entry.name) && entry.data);
  if (!info) throw new Error('The save does not contain a readable SaveInfo.json');
  const metadata = entries.find(entry => /^meta\.lsf$/i.test(entry.name) && entry.data);
  let meta = {};
  if (metadata) {
    try {
      meta = readMetadata(metadata.data);
    } catch {
      // SaveInfo remains usable when optional metadata changes format.
    }
  }
  const globals = entries.find(entry => /^globals\.lsf$/i.test(entry.name))?.data;
  return { info: JSON.parse(info.data.toString('utf8').replace(/^\uFEFF/, '').replace(/\0+$/, '')), meta, globals };
}

export function resource(data) {
  if (data.toString('ascii', 0, 4) !== 'LSOF' || data.readUInt32LE(4) !== 7) throw new Error('Unknown LSF');
  const method = data[56] & 15;
  let start = 64;
  function section(offset) {
    const size = data.readUInt32LE(offset);
    const stored = data.readUInt32LE(offset + 4);
    const end = start + (stored || size);
    if (end > data.length) throw new Error('Incomplete metadata section');
    const bytes = data.subarray(start, end);
    start = end;
    if (!stored) return bytes;
    if (method === 2 && bytes.length >= 4 && bytes.readUInt32LE(0) === 0x184d2204) return lz4Frame(bytes, size);
    return decompress(bytes, method, size);
  }
  const strings = section(16);
  const nodes = section(32);
  const attributes = section(40);
  const values = section(48);
  const names = [];
  let nextString = 4;
  for (let index = 0; index < strings.readUInt32LE(0); index++) {
    const count = strings.readUInt16LE(nextString);
    nextString += 2;
    const group = [];
    for (let name = 0; name < count; name++) {
      const length = strings.readUInt16LE(nextString);
      const from = nextString + 2;
      nextString = from + length;
      group.push(strings.toString('utf8', from, nextString));
    }
    names.push(group);
  }
  const nameAt = handle => names[handle >>> 16]?.[handle & 65535];
  return { names, nameAt, nodes, attributes, values, extended: data.readUInt32LE(60) === 1 };
}

function readMetadata(data) {
  const { nodes, attributes, values, nameAt } = resource(data);
  const metaNodes = new Set();
  for (let offset = 0; offset < nodes.length; offset += 12) {
    if (nameAt(nodes.readUInt32LE(offset)) === 'MetaData') metaNodes.add(offset / 12);
  }
  const result = {};
  let valueOffset = 0;
  for (let offset = 0; offset < attributes.length; offset += 12) {
    const attribute = attributes.readUInt32LE(offset + 4);
    const length = attribute >>> 6;
    const end = valueOffset + length;
    const name = nameAt(attributes.readUInt32LE(offset));
    if (metaNodes.has(attributes.readInt32LE(offset + 8))) {
      if (name === 'GameID' && length === 16) result.campaign = values.toString('hex', valueOffset, end);
      if (name === 'GameID' && length === 37) result.campaign = values.toString('ascii', valueOffset, end - 1);
      if (name === 'LeaderName') result.leader = values.toString('utf8', valueOffset, end).replace(/\0+$/, '');
      if (name === 'CurrentSubRegion') result.subregion = values.toString('utf8', valueOffset, end).replace(/\0+$/, '');
      if (name === 'SaveTime' && length === 4) result.timestamp = values.readUInt32LE(valueOffset) * 1000;
      if (name === 'SaveTime' && length === 8) result.timestamp = Number(values.readBigUInt64LE(valueOffset)) * 1000;
    }
    valueOffset = end;
  }
  return result;
}

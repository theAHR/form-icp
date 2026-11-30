import { inflateSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

function woffToSfnt(buf) {
  if (buf.toString("ascii", 0, 4) !== "wOFF") throw new Error("not woff");
  const flavor = buf.readUInt32BE(4);
  const numTables = buf.readUInt16BE(12);
  const tables = [];
  let offset = 44;
  for (let i = 0; i < numTables; i++) {
    const tag = buf.toString("ascii", offset, offset + 4);
    const tableOffset = buf.readUInt32BE(offset + 4);
    const compLength = buf.readUInt32BE(offset + 8);
    const origLength = buf.readUInt32BE(offset + 12);
    const comp = buf.subarray(tableOffset, tableOffset + compLength);
    const data =
      compLength === origLength ? Buffer.from(comp) : inflateSync(comp);
    if (data.length !== origLength) throw new Error("bad table " + tag);
    tables.push({ tag, data });
    offset += 20;
  }
  tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  const n = tables.length;
  let searchRange = 1;
  let entrySelector = 0;
  while (searchRange * 2 <= n) {
    searchRange *= 2;
    entrySelector++;
  }
  searchRange *= 16;
  const rangeShift = n * 16 - searchRange;
  const header = Buffer.alloc(12 + n * 16);
  header.writeUInt32BE(flavor, 0);
  header.writeUInt16BE(n, 4);
  header.writeUInt16BE(searchRange, 6);
  header.writeUInt16BE(entrySelector, 8);
  header.writeUInt16BE(rangeShift, 10);
  let dataOffset = header.length;
  const blobs = [header];
  tables.forEach((t, i) => {
    const rec = 12 + i * 16;
    header.write(t.tag, rec, "ascii");
    let sum = 0;
    const padded = Buffer.alloc((t.data.length + 3) & ~3);
    t.data.copy(padded);
    for (let p = 0; p < padded.length; p += 4)
      sum = (sum + padded.readUInt32BE(p)) >>> 0;
    header.writeUInt32BE(sum, rec + 4);
    header.writeUInt32BE(dataOffset, rec + 8);
    header.writeUInt32BE(t.data.length, rec + 12);
    blobs.push(padded);
    dataOffset += padded.length;
  });
  return Buffer.concat(blobs);
}

const root = path.resolve("node_modules/@fontsource/vazirmatn/files");
const out = path.resolve("assets/cards");
mkdirSync(out, { recursive: true });
for (const [src, dest] of [
  ["vazirmatn-arabic-700-normal.woff", "Vazirmatn-Arabic-700.ttf"],
  ["vazirmatn-latin-700-normal.woff", "Vazirmatn-Latin-700.ttf"],
]) {
  const ttf = woffToSfnt(readFileSync(path.join(root, src)));
  writeFileSync(path.join(out, dest), ttf);
  console.log(dest, ttf.length);
}

import { readFileSync, renameSync, writeFileSync } from 'node:fs';

// Reads and safely replaces one of the files the house can follow.
const place = (name) => new URL(`../${name}`, import.meta.url);
export function read(name) {
  try { return JSON.parse(readFileSync(place(name), 'utf8')); } catch (error) {
    if (error.code === 'ENOENT') return null;
    console.error(`${name} can’t be read, so it was left as it is: ${error.message}`); process.exit(1);
  }
}
export function write(name, data) {
  const draft = place(`${name}.${process.pid}.tmp`);
  writeFileSync(draft, JSON.stringify(data, null, 2) + '\n'); renameSync(draft, place(name));
}

import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
const assets = JSON.parse(await readFile(new URL('../design/assets.json', import.meta.url), 'utf8'));
const folder = new URL('../public/figma/', import.meta.url);
await mkdir(folder, { recursive: true });
let next = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < assets.length) {
    const asset = assets[next++];
    const target = new URL(asset.file, folder);
    if (await stat(target).then(s => s.size > 0).catch(() => false)) continue;
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error(`${asset.file}: ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length) throw new Error(`Empty asset: ${asset.file}`);
    await writeFile(target, bytes);
  }
}));
console.log(`Downloaded ${assets.length} Figma assets.`);

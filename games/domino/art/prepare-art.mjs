import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import sharp from 'sharp';
const require=createRequire(import.meta.url),assets=new URL('../public/assets/',import.meta.url);
await mkdir(new URL('illustrations/',assets),{recursive:true});
for(const name of ['cover','tv','player','victory']){
  const input=new URL(`source/${name}.png`,import.meta.url),output=new URL(`illustrations/${name}.webp`,assets);
  await sharp(await readFile(input)).resize({width:name==='cover'?1000:720,withoutEnlargement:true}).webp({quality:84,alphaQuality:96}).toFile(fileURLToPath(output));
}
let cover=await readFile(new URL('source/cover.svg',import.meta.url),'utf8');
cover=cover.replace('{{ILLUSTRATION}}',(await readFile(new URL('illustrations/cover.webp',assets))).toString('base64'));
cover=cover.replace('{{FONT}}',(await readFile(require.resolve('@fontsource/fredoka/files/fredoka-latin-600-normal.woff2'))).toString('base64'));
await writeFile(new URL('cover.svg',assets),cover);
console.log('Ilustraciones de Dominó optimizadas y portada autónoma preparada.');

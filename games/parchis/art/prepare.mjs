import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {prepareBoards} from './boards.mjs';
const source=new URL('./cover-source.png',import.meta.url),assets=new URL('../public/assets/',import.meta.url);
const art=await sharp(await readFile(source)).resize({width:1200,withoutEnlargement:true}).webp({quality:80}).toBuffer();
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="shade"><stop stop-color="#072e32"/><stop offset=".7" stop-color="#072e32" stop-opacity="0"/></linearGradient></defs><image width="1200" height="800" href="data:image/webp;base64,${art.toString('base64')}"/><rect width="1200" height="800" fill="url(#shade)"/><g fill="#fff4d5" font-family="sans-serif"><text x="65" y="245" font-size="20" letter-spacing="6">EN FAMILIA</text><text x="60" y="350" font-weight="bold" font-size="92">PARCHÍS</text><text x="65" y="405" font-size="26">Una buena partida.</text><text x="65" y="710" font-size="22">3–6 COLORES · EQUIPOS</text></g></svg>`;
await writeFile(new URL('cover.svg',assets),svg);
await prepareBoards();

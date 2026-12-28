// Run `npm run build`, then `node scripts/generate-avalanche-art.mjs`.
// Mountain art uses the same exact convex outlines as the collision geometry.
// Violet granite and warm chalet windows stand out against the sunset.
import { writeFile, readFile } from 'node:fs/promises';
import { landingPad } from './landing-pad.mjs';
import { LEVELS } from '../dist/src/levels.js';

const level = LEVELS.find(level => level.id === 'avalanche');
const assets = new URL('../public/assets/', import.meta.url);
const svg = (box, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">\n<title>${title}</title>\n${body}\n</svg>\n`;
const save = (name, content) => writeFile(new URL(`${name}-13.svg`, assets), content);
const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 -4H2V4H-2Z" fill="#2a6c69"/><path d="M0 -38L-12 -18H-7L-19 0H19L7 -18H12Z" fill="#33947a"/><path d="M0 -38L-9 -22H2L-6 -7H10" fill="#86d0b0" opacity=".45"/></g>`;

await save('background', svg('0 0 1280 760', 'Avalanche — the mountain valley', `
<defs>
 <linearGradient id="valley-sky" x2="0" y2="1"><stop stop-color="#281264"/><stop offset=".6" stop-color="#f38bad"/><stop offset="1" stop-color="#ffcd77"/></linearGradient>
 <linearGradient id="valley-haze" x2="0" y2="1"><stop stop-color="#a3b7d9" stop-opacity="0"/><stop offset="1" stop-color="#d9e1ef" stop-opacity=".55"/></linearGradient>
</defs>
<g data-sky=""><rect width="1280" height="760" fill="url(#valley-sky)"/></g>
<circle cx="695" cy="139" r="82" fill="#ff7b92" opacity=".13"/>
<circle cx="695" cy="139" r="66" fill="#ffb766" opacity=".18"/>
<path d="M640 139A55 55 0 0 1 750 139Z" fill="#fff69a"/>
<path d="M640 146H750M642 157H748M648 168H742M658 179H732M675 190H715" stroke="#ffbb66" stroke-width="7"/>
<g fill="#b6c6e1" opacity=".12"><path d="M240 104Q350 65 440 95T660 77Q750 85 820 110L790 121H250Z"/><path d="M720 218Q820 175 960 207T1220 188L1280 224V238H730Z"/></g>
<path d="M0 420L190 219 309 386 481 167 650 384 811 221 970 389 1118 170 1280 367V748H0Z" fill="#8052ac"/>
<path d="M309 386L481 167 650 384 545 307 516 324 480 245 441 298 420 279Z M970 389L1118 170 1280 367 1191 300 1160 319 1117 244 1074 301Z" fill="#ffe8d5"/>
<path d="M481 167L516 324 650 384 545 307Z M1118 170L1160 319 1280 367 1191 300Z" fill="#c685ca"/>
<path d="M0 589L171 419 331 563 508 371 689 583 862 402 1015 577 1178 391 1280 510V748H0Z" fill="#49388d"/>
<path d="M331 563L508 371 689 583 553 492 516 513 488 452 454 490Z M689 583L862 402 1015 577 925 510 886 531 858 474 822 503Z" fill="#c685ca" opacity=".65"/>
<path d="M362 748Q465 617 587 651Q678 610 788 661L948 748Z" fill="#513b89"/>
${Array.from({ length: 23 }, (_, i) => pine(360 + i * 27, 712 + Math.sin(i * .6) * 14, .55 + i % 3 * .13)).join('\n')}
<rect y="470" width="1280" height="278" fill="url(#valley-haze)"/>
<path d="M550 748Q599 699 635 728T730 748" fill="#e9c57b"/><path d="M641 748Q606 736 647 722T658 704" fill="none" stroke="#a0b4d8" stroke-width="6"/>
<path d="M0 748H1280V760H0Z" fill="#2f4274"/><path d="M0 748H1280" stroke="#86a0cd"/>
<g font-family="monospace" font-size="11" letter-spacing="2" fill="#eaedb6"><text x="34" y="43">AVALANCHE / TALUS VALLEY</text><text x="1246" y="43" text-anchor="end">LAND TO HALT ROCKFALL ON YOUR SIDE</text></g>`));

for (const mountain of level.structures) {
 const points = mountain.outline.map(p => `${p.x},${p.y}`).join(' ');
 const west = mountain.id.startsWith('west');
 await save(mountain.kind, svg(`0 0 ${mountain.width} ${mountain.height}`, `Avalanche ${west ? 'west' : 'east'} mountain — solid granite`, `
<defs>
 <linearGradient id="granite" x1="${west ? 0 : 1}" x2="${west ? 1 : 0}" y2=".7"><stop stop-color="#171334"/><stop offset=".55" stop-color="#3e3375"/><stop offset="1" stop-color="#9662a3"/></linearGradient>
 <pattern id="strata" width="86" height="72" patternUnits="userSpaceOnUse"><path d="M-20 25L35 3 85 22 105 10M-10 64L27 49 66 61 95 44" fill="none" stroke="#f0d181" stroke-opacity=".14" stroke-width="2"/><path d="M35 3L26 36 39 53M66 61L58 72" fill="none" stroke="#1d222d" stroke-opacity=".4" stroke-width="2"/></pattern>
 <clipPath id="mountain-clip"><polygon points="${points}"/></clipPath>
</defs>
<polygon data-mountain-outline="" points="${points}" fill="url(#granite)"/>
<g clip-path="url(#mountain-clip)">
 <g transform="scale(${mountain.width / 550} 1)"><g ${west ? '' : 'transform="translate(550 0) scale(-1 1)"'}>
  <path d="M0 0H100L550 628 394 520 307 326 196 232 143 85 95 36 0 43Z" fill="#fa9fc0" opacity=".22"/>
  <path d="M0 175L155 121 231 251 127 230 176 359 0 420Z" fill="#211c53" opacity=".38"/>
  <path d="M100 0L160 83 142 82 119 39 102 50 84 22H0V0Z" fill="#f3fbff"/>
  <path d="M102 74L155 156 184 168 230 269M188 283L243 356 277 363 323 452M313 475L365 520 391 569 441 598" fill="none" stroke="#f7db8b" opacity=".4" stroke-width="3"/>
  <path d="M85 93L113 161 99 184 137 244M212 278L204 319 239 354M290 421L277 464 319 507M393 564L378 604" fill="none" stroke="#1d222d" opacity=".6" stroke-width="3"/>
  ${pine(34, 120, .8)}${pine(47, 293, .9)}${pine(183, 415, .85)}${pine(225, 584, 1.1)}${pine(57, 552, 1.4)}
 </g></g>
 <rect width="${mountain.width}" height="628" fill="url(#strata)"/>
</g>`));
}

for (const pad of level.pads) {
 const width = pad.island[1].x - pad.island[0].x;
 await save(`island-${pad.id}`, svg(`0 0 ${width} 83`, 'Mountain-side granite landing ledge', `
<path d="M0 0H${width}L${width - 18} 33 ${width * .62} 73 ${width * .3} 54 15 29Z" fill="#493d89"/>
<path d="M0 0H${width}L${width - 4} 6H4Z" fill="#e5c6ff"/>
<path d="M15 29L${width * .3} 54 ${width * .45} 24 30 8Z" fill="#8561ba"/>
<path d="M${width * .62} 73L${width - 18} 33 ${width * .7} 20Z" fill="#171334"/>
<path d="M22 13L36 23 32 36M${width - 22} 13l-5 17" fill="none" stroke="#d9bf7d" opacity=".5"/>`));
 for (const active of [false, true]) {
   await save(`pad-${pad.id}${active ? '-active' : ''}`, landingPad(pad, active, level.number));
 }
 const { width: w, height: h, kind } = pad.building;
 const sign = { restaurant: 'ZETA', lodge: 'LODGE', refuge: 'REST', observatory: 'OBS', chalet: 'CHALET', gas: 'FUEL' }[kind];
 await save(kind, svg(`0 0 ${w} ${h}`, `${pad.name} alpine station`, `
<path d="M2 22H${w - 2}V${h}H2Z" fill="#e84b56" stroke="#190f33"/>
<path d="M2 32H${w - 2}M2 43H${w - 2}M2 54H${w - 2}" stroke="#b32a58" stroke-width="2"/>
<path d="M0 25L${w / 2} 2 ${w} 25Z" fill="#581c51" stroke="#21103c"/>
<path d="M${w / 2} 2L${w - 2} 23H${w - 7}L${w / 2} 9 6 23H0Z" fill="#fff4d8"/>
<path d="M3 25H${w - 3}" stroke="#201134" stroke-width="3"/>
${kind === 'restaurant' ? `<g transform="translate(${w/2} 17)">
  <path d="M-8 0Q-7 -7 0 -7T8 0ZM-8 3H8L6 6H-6Z" fill="#ffbb39"/>
  <path d="M-9 1H9" stroke="#a5ff5c" stroke-width="2"/>
</g>` : `<circle cx="${w/2}" cy="17" r="4" fill="#fff78e" stroke="#26123a" stroke-width="2"/>`}
<rect x="7" y="29" width="8" height="9" fill="#ffef67" stroke="#47183b" stroke-width="1.5"/><rect x="${w - 15}" y="29" width="8" height="9" fill="#ffef67" stroke="#47183b" stroke-width="1.5"/>
<rect x="${w / 2 - 5}" y="${h - 18}" width="10" height="18" fill="#271541"/>
<rect x="3" y="${h - 29}" width="${w - 6}" height="10" rx="1" fill="#211139"/>
<text x="${w / 2}" y="${h - 21}" fill="#fff695" font-family="monospace" font-size="${sign.length > 4 ? 7 : 9}" font-weight="bold" text-anchor="middle">${sign}</text>
<path d="M1 ${h - 1}H${w - 1}" stroke="#ffa536" stroke-width="2"/>`));
}

await save('boulder', svg('-40 -40 80 80', 'Giant rolling granite boulder', `
<defs><radialGradient id="boulder-rock" cx=".3" cy=".2" r=".85"><stop stop-color="#ffe689"/><stop offset=".55" stop-color="#ff9037"/><stop offset="1" stop-color="#9d385a"/></radialGradient></defs>
<path d="M40 0L36.96 15.31 28.28 28.28 15.31 36.96 0 40 -15.31 36.96 -28.28 28.28 -36.96 15.31 -40 0 -36.96 -15.31 -28.28 -28.28 -15.31 -36.96 0 -40 15.31 -36.96 28.28 -28.28 36.96 -15.31Z" fill="url(#boulder-rock)" stroke="#2a1238" stroke-width="2"/>
<path d="M-28 -28L-10 -22 1 -35 16 -23 10 -8 -8 -2 -26 -10Z" fill="#e5c477" opacity=".4"/>
<path d="M-28 28L-17 10 1 15 12 34 0 40 -15 37Z M28 -28L24 -9 37 3 40 0 37 -15Z" fill="#45516d" opacity=".5"/>
<path d="M-31 -9L-12 -4 -5 9 9 12 17 28M-5 9L-16 23M-12 -4L-6 -17 7 -23M9 12L23 1 31 5" fill="none" stroke="#60234c" stroke-width="2.2" stroke-linejoin="bevel"/>
<path d="M-27 -24L-16 -28M7 -31L15 -27M-30 4L-25 13" stroke="#e7d4a0" stroke-width="2" opacity=".7"/>
<g fill="#485471" opacity=".5"><circle cx="14" cy="-9" r="2.5"/><circle cx="-20" cy="9" r="2"/><circle cx="7" cy="24" r="1.5"/><circle cx="22" cy="13" r="2"/></g>`));
await save('effects', await readFile(new URL('effects-10.svg', assets), 'utf8'));
await writeFile(new URL('manifest-13.json', assets), '{\n  "background": "",\n  "buildings": {}\n}\n');
console.log('Generated Avalanche level-13 SVG assets.');

// Run after npm run build. The outside rim is also the collision profile.
import { writeFile } from 'node:fs/promises';
import { TERRAIN } from '../dist/src/terrain.js';

const palettes = {
  1: ['#261348','#533280','#8553c3','#c188ff'],
  2: ['#301831','#732e32','#b75836','#ffac52'],
  3: ['#180e39','#432062','#8e47a2','#bdff79'],
  4: ['#100e29','#25183f','#573570','#f39142'],
  9: ['#281932','#6a3236','#bb632b','#ffcb55'],
  11: ['#12263b','#255057','#527351','#c6cb70'],
  12: ['#29578e','#679dcb','#a9dafa','#f2fdff']
};
const path = points => 'M' + points.map(p => p.join(' ')).join('L');
for (const [key, profile] of Object.entries(TERRAIN)) {
  const n = +key, [dark, mid, edge, light] = palettes[n];
  let art = '';
  if (profile.floor) {
    const rim = path(profile.floor);
    art = `
  <defs>
    <linearGradient id="land" x2="0" y2="1"><stop stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <clipPath id="ground"><path d="${rim}V760H0Z"/></clipPath>
  </defs>
  <g clip-path="url(#ground)">
    <rect width="1280" height="760" fill="url(#land)"/>`;
    if (n <= 2) {
      profile.floor.slice(1).forEach(([x,y], i) => {
        const [a,b] = profile.floor[i], foot = Math.round((a+x)/2) + (i%2 ? 44 : -44);
        art += `
    <path d="M${a} ${b}L${x} ${y}L${foot} 760Z" fill="${i%2 ? dark : edge}" opacity=".58"/>
    <path d="M${a} ${b}L${foot} 760L${foot+36} 760Z" fill="${mid}"/>
    <path d="M${a} ${b}L${(a+x)/2} ${(b+y)/2}L${foot} ${Math.max(y,b)+86}Z" fill="${edge}" opacity=".5"/>`;
      });
      art += `
    <path d="${rim}" fill="none" stroke="${edge}" stroke-width="18"/>
    <path d="M0 723L210 680L307 730L468 653L585 737L763 685L884 730L1021 658L1214 714L1280 675V760H0Z" fill="${dark}" opacity=".55"/>`;
    } else {
      art += `
    <path d="${rim}" stroke="${edge}" fill="none" stroke-width="${n === 12 ? 96 : 44}"/>
    <path d="${rim}" stroke="${light}" fill="none" stroke-width="${n === 12 ? 49 : 9}"/>
    <path d="M0 713Q189 655 400 717T797 703T1280 707V760H0Z" fill="${edge}" opacity=".42"/>
    <path d="M0 735Q237 684 485 738T848 737T1280 729V760H0Z" fill="${dark}" opacity=".58"/>`;
      if (n === 11) {
        art += '<path d="M0 697L1280 677M0 700L1280 682M0 711L1280 694" stroke="#8ba066" stroke-width="3"/>';
        for (let x = -1200; x <= 2450; x += 105)
          art += `<path d="M${x} 760L${640+(x-640)*.36} 700" stroke="#111f35" opacity=".6" stroke-width="9"/>`;
      }
      if (n === 12) art += '<path d="M0 687Q127 593 335 688T694 676T1004 710T1280 665V760H0Z" fill="#e1f4ff"/><path d="M0 716Q96 654 335 719T694 703T1004 735T1280 690V760H0Z" fill="#94c9ed"/>';
      if (n === 3 || n === 4) for (let i=0; i<100; i++) {
        const x = i*13, y = 674 + i*37%80;
        art += `<path d="M${x} ${y}l-5-9 6 5 4-10-2 14Z" fill="${i%3 ? dark : edge}" opacity=".72"/>`;
      }
    }
    art += `
    <path d="${rim}" stroke="${light}" stroke-width="5" fill="none"/>
  </g>`;
  } else {
    for (const side of ['left','right']) {
      const points = profile[side], edgeX = side === 'left' ? 0 : 1280;
      art += `<path d="${path(points)}H${edgeX}V0Z" fill="${dark}"/>`;
      points.slice(1).forEach(([x,y],i) => {
        const [a,b] = points[i], k = side === 'left' ? -1 : 1;
        art += `
  <path d="M${edgeX} ${b}H${a}L${x} ${y}H${edgeX}Z" fill="${i%2 ? mid : dark}" stroke="${edge}"/>
  <path d="M${a+48*k} ${b}L${x+48*k} ${y}" stroke="${edge}" stroke-width="22" stroke-dasharray="3 6"/>
  <path d="M${a+16*k} ${b}L${x+16*k} ${y}" stroke="${light}" stroke-width="6" stroke-dasharray="25 6 4 6"/>`;
      });
      art += `<path d="${path(points)}" stroke="${edge}" stroke-width="9" fill="none"/><path d="${path(points)}" stroke="${light}" stroke-width="3" fill="none"/>`;
    }
  }
  await writeFile(new URL(`../public/assets/terrain-${n}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 760">${art}\n</svg>\n`);
}

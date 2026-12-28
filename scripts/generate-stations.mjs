// Run after npm run build. Other stations have hand-drawn or dedicated level art.
import { writeFile } from 'node:fs/promises';
import { LEVELS } from '../dist/src/levels.js';

// Shadow, midtone, highlight, emission.
const colors = {
  2: ['#301831','#974436','#f18946','#ffeb73'],
  3: ['#291453','#753893','#ed73c8','#bfff73'],
  4: ['#170e39','#54266e','#b369ed','#ff973b'],
  5: ['#132555','#426ca4','#deedff','#4afaff'],
  6: ['#160f35','#472176','#b580ff','#ff76d6'],
  7: ['#240e50','#7d257f','#f773aa','#55ffe3'],
  9: ['#391e35','#9c4d29','#ffac38','#fff49a'],
  11: ['#101e48','#39498b','#8daaf6','#6cffff']
};

function foundation(pad, number) {
  const [dark, mid, edge, light] = colors[number];
  const [origin, end] = pad.island, w = end.x - origin.x;
  const x = fraction => +(fraction * w).toFixed(2);
  const outline = `M0 0H${w}L${w-18} 33 ${x(.62)} 73 ${x(.3)} 54 15 29Z`;
  // Alternate the exposed detail on opposite sides of the number plate.
  const port = pad.building.x < pad.x ? 24 : w - 24;
  const inlay = {
    2: `<path d="M12 3L${x(.3)} 54L${x(.42)} 25L${x(.62)} 72L${w-25} 8" stroke-width="5"/>
      <path d="M14 4L${x(.3)} 51L${x(.42)} 22M${x(.62)} 69L${w-23} 4" stroke="${light}" stroke-width="2"/>`,
    3: `<path d="M6 4Q${x(.2)} 53 ${x(.45)} 32T${w-6} 6" stroke-width="5"/>
      <g fill="${light}"><circle cx="24" cy="17" r="6"/><circle cx="35" cy="30" r="3"/><circle cx="${w-26}" cy="23" r="5"/></g>`,
    4: `<path d="M3 1L${x(.3)} 54M3 1L${x(.6)} 68M3 1L${w-18} 32M13 20Q20 15 30 24Q29 10 44 11M22 36Q32 27 48 40Q45 19 68 18"/>
      <path d="M${w-39} 15l7 4 7-5-2 10-6 4-5-4Z" fill="${light}" stroke="none"/>`,
    5: `<path d="M8 6H${w-9}L${w-23} 30L${x(.62)} 67L${x(.3)} 48L20 26Z" stroke-width="5"/>
      <path d="M19 16H${w-18}M${x(.32)} 40H${x(.73)}" stroke="${light}" stroke-width="6" stroke-dasharray="8 4"/>`,
    6: `<ellipse cx="${port}" cy="19" rx="12" ry="16" fill="${dark}" stroke-width="4"/>
      <path d="M${port-14} 27l29-16M${x(.31)} 47L${x(.62)} 65L${w-21} 29" stroke="${light}" stroke-width="3"/>`,
    7: `<path d="M28 4V33M17 12Q17 22 28 22M39 8Q39 17 28 17M${w-29} 4V36m-11-20q0 11 11 11m10-19q0 9-10 9" stroke-width="5" stroke-linecap="round"/>
      <circle cx="28" cy="6" r="4" fill="${light}"/><circle cx="${w-29}" cy="5" r="4" fill="${light}"/>`,
    9: `<path d="M12 5L${x(.3)} 50L${x(.47)} 6L${x(.62)} 68L${x(.8)} 6L${w-20} 32M8 15H${w-10}M22 32H${w-20}" stroke-width="3"/>
      <path d="M${x(.3)} 48L${x(.62)} 66L${w-23} 30" stroke="${light}" stroke-width="4"/>`,
    11: `<path d="M7 6H${w-7}M14 18H${w-13}M24 30H${w-24}" stroke-dasharray="4 3" stroke-width="6"/>
      <path d="M${port+3} 3l-12 19h9l-3 15 12-20h-9Z" fill="${light}" stroke="${dark}" stroke-width="2"/>`
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 83">
  <title>${pad.name} foundation</title>
  <path d="${outline}" fill="${dark}" stroke="${edge}"/>
  <path d="M0 0H${w}L${w-18} 33L${x(.62)} 73L${x(.55)} 27L${x(.3)} 54L15 29Z" fill="${mid}"/>
  <g fill="none" stroke="${edge}" stroke-linejoin="round">${inlay[number]}</g>
  <path d="M2 2H${w-2}" stroke="${edge}" stroke-width="4"/>
</svg>\n`;
}

// A common 40 × 60 drawing grid keeps the details legible on smaller buildings.
function building(pad, number) {
  const [dark, mid, edge, light] = colors[number];
  const { kind } = pad.building;
  const roof = {
    2: '<path d="M1 26V12L10 2H30L39 12V26Z"/><path d="M4 16H36M7 10H33" stroke-width="3"/>',
    3: '<path d="M1 24Q0 5 20 1Q40 5 39 24Q20 31 1 24Z"/><path d="M10 23Q11 10 20 2Q29 10 30 23"/>',
    5: '<path d="M2 25V14Q2 2 14 2H26Q38 2 38 14V25Z"/><path d="M5 18H35M7 10H33" stroke-width="3"/>',
    6: '<path d="M2 26L6 8L20 1L34 8L38 26Z"/><path d="M6 9L20 24L34 9M20 2V22"/>',
    9: '<path d="M1 28V8L11 14L20 1L29 14L39 8V28Z"/><path d="M2 10L12 26L20 4L28 26L38 10"/>',
    11: '<path d="M2 27V17L20 11L38 17V27Z"/><path d="M20 13V1M11 6H29M6 3Q20 15 34 3" fill="none" stroke-width="3"/>'
  };
  const facade = {
    2: '<path d="M2 25H38V58H2Z"/><path d="M6 26V56M34 26V56" stroke-width="5"/>',
    3: '<path d="M8 22Q14 36 2 58H38Q26 36 32 22Z"/><ellipse cx="20" cy="34" rx="10" ry="8"/>',
    5: '<rect x="2" y="20" width="36" height="39" rx="10"/><path d="M6 44H34M8 50H32"/>',
    6: '<path d="M2 23H38L31 37L38 58H2L9 37Z"/><path d="M10 25L20 39L30 25"/>',
    9: '<path d="M2 22H38L33 58H7Z"/><path d="M7 24L13 58M33 24L27 58M20 24V55" stroke-width="3"/>',
    11: '<path d="M3 22H37V58H3Z"/><path d="M0 28H40M0 41H40M0 54H40" stroke-width="5"/>'
  };
  const sign = {
    restaurant: '<path d="M5 17Q6 6 20 6T35 17Z M6 24H34L31 28H9Z" fill="#ffb23c"/><path d="M6 20H34" stroke="#ff5347" stroke-width="4"/><path d="M9 22H31" stroke="#bdff65" stroke-width="2"/>',
    mushroom: '<circle cx="20" cy="13" r="6"/><circle cx="9" cy="19" r="3"/><circle cx="31" cy="19" r="3"/>',
    observatory: '<circle cx="20" cy="17" r="10"/><circle cx="20" cy="17" r="6" fill="#162350"/><circle cx="17" cy="14" r="2" fill="white"/>',
    motel: '<path d="M6 25V11H34V25Z"/><path d="M12 22V14L20 21L28 14V22" stroke-width="3" fill="none"/>',
    crystal: '<path d="M10 17L20 5L30 17L20 28Z"/><path d="M20 6V27"/>',
    outpost: '<path d="M20 7L30 23H10Z"/><circle cx="20" cy="18" r="3"/>'
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 60">
  <title>${pad.name}</title>
  <g stroke="${dark}" stroke-width="2" stroke-linejoin="round">
    <g fill="${mid}" stroke="${edge}">${facade[number]}</g>
    <g fill="${mid}" stroke="${edge}">${roof[number]}</g>
    <g fill="${light}" stroke-width="1.4">${sign[kind]}</g>
    <rect x="5" y="30" width="30" height="11" rx="4" fill="${dark}"/>
    <path d="M7 35H33" stroke="${light}" stroke-width="5" stroke-dasharray="${kind === 'motel' ? '4 2' : '8 3'}"/>
    <path d="M14 59V46H26V59M1 58H39" fill="${mid}" stroke-width="3"/>
    <path d="M7 48H11M29 48H33" stroke="${light}" stroke-width="4"/>
  </g>
</svg>\n`;
}

for (const level of LEVELS) {
  if (!colors[level.number]) continue;
  const save = (key, svg) => writeFile(new URL(`../public/assets/${key}-${level.number}.svg`, import.meta.url), svg);
  for (const pad of level.pads) {
    if (!level.assets?.[`island-${pad.id}`]) await save(`island-${pad.id}`, foundation(pad, level.number));
    // Preserve the decorated Halloween buildings and underwater habitats.
    if (![4, 7].includes(level.number) && !level.assets?.[`building-${pad.id}`]) {
      await save(pad.building.kind, building(pad, level.number));
    }
  }
}

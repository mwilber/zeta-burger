// Idle light, fascia, tread spacing, number plate and edge lamp in local units.
const themes = {
  1: ['#59faff', '#7466ce', '8 5', 'M-17 12H17V33L10 40H-10L-17 33Z'],
  2: ['#ffbb64', '#ff613b', '3 3', 'M-12 11H12L18 18V32L11 39H-11L-18 32V18Z', 'M-4 3V-3H4V3Z'],
  3: ['#baff7b', '#de5bca', '2 6', 'M0 11C26 9 22 38 0 40C-22 38-26 9 0 11Z', 'M0 4Q-8 1 0-6Q8 1 0 4Z'],
  4: ['#ffac43', '#ba66ff', '7 2 2 2', 'M-17 11H17V30L12 38L7 35L0 42L-7 35L-12 38L-17 30Z', 'M0-6Q8 2 0 4Q-7 2 0-6Z'],
  5: ['#92fff5', '#488aff', '14 3', 'M-11 12H11A13 13 0 0 1 11 38H-11A13 13 0 0 1-11 12Z', 'M-4-2H4V2H-4Z'],
  6: ['#ff91ef', '#ad56ff', '1 3', 'M0 10A15 15 0 1 0 0 40A15 15 0 1 0 0 10Z', 'M0-5L4 0L0 5L-4 0Z'],
  7: ['#67ffe5', '#e762ab', '4 4', 'M-19 12Q0 8 19 12Q19 36 0 41Q-19 36-19 12Z'],
  8: ['#ff8acf', '#34eaff', '12 3 2 3', 'M-20 12H20V38H-20Z', 'M-3-4H3V4H-3Z'],
  9: ['#ffe58a', '#f88234', '6 2', 'M0 9L17 17V33L0 41L-17 33V17Z', 'M-4 0L-2-4H2L4 0L2 4H-2Z'],
  10: ['#ffce6a', '#ba79ff', '5 4', 'M-11 11H11L18 23L10 36H-10L-18 23Z', 'M0-6L4 0L0 4L-4 0Z'],
  11: ['#bcfcff', '#ab89ff', '8 2 1 2', 'M-12 11H20L13 39H-20Z', 'M3-6L-5 1H-1L-3 6L5-1H1Z'],
  12: ['#f4ffff', '#46bbff', '5 3', 'M-18 12H18L14 34L0 41L-14 34Z', 'M-4 2L0-5L4 2Z'],
  13: ['#ffdb78', '#ff7451', '9 3', 'M-18 12H18V39L0 35L-18 39Z', 'M-3 4V-5L5-2L-3 1Z']
};

// Keep the deck at y=0..10 and the approach lane clear of labels.
export function landingPad({ id, name, width: w }, active, number) {
  const [idle, trim, pattern, plate, lamp] = themes[number] ?? themes[1];
  const c = w / 2;
  const light = active ? '#ffeb54' : id === 0 ? '#ff7791' : idle;
  const ink = '#100c32';
  const guide = active ? `
  <defs>
    <linearGradient id="approach" x2="0" y2="1">
      <stop stop-color="${light}" stop-opacity="0"/>
      <stop offset="1" stop-color="${light}" stop-opacity=".21"/>
    </linearGradient>
  </defs>
  <path d="M0 0V-70H${w}V0Z" fill="url(#approach)"/>
  <path d="M2 -14V-57M${w - 2} -14V-57" stroke="${light}" stroke-width="2" stroke-dasharray="6 6"/>
  <g data-beacon="" transform="translate(${c} -74)" stroke="${ink}" stroke-width="2" stroke-linejoin="round">
    <path d="M-13 -8L0 -2 13 -8V-1L0 6 -13 -1Z" fill="#ff8043"/>
    <path d="M-13 1L0 7 13 1V8L0 16 -13 8Z" fill="${light}"/>
  </g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -90 ${w + 10} 160" overflow="visible">
  <title>${name} landing pad${active ? ' — active' : ''}</title>${guide}
  <rect width="${w}" height="10" rx="2" fill="${ink}"/>
  <path d="M0 1.5H${w}" stroke="${light}" stroke-width="3"/>
  <path d="M5 6.5H${w - 5}" stroke="${active ? '#ff9942' : trim}" stroke-width="3" stroke-dasharray="${pattern}"/>
  <path d="M0 6V-7M${w} 6V-7" stroke="${ink}" stroke-width="5"/>
  <g fill="${light}" stroke="${ink}" stroke-width="1.5">
    ${lamp ? `<path transform="translate(0 -7)" d="${lamp}"/><path transform="translate(${w} -7)" d="${lamp}"/>`
      : `<circle cy="-7" r="3.5"/><circle cx="${w}" cy="-7" r="3.5"/>`}
  </g>
  <g data-plate="" transform="translate(${c} 0)" font-family="monospace" font-weight="bold" text-anchor="middle">
    <path d="${plate}" fill="${active ? light : ink}" stroke="${active ? ink : light}" stroke-width="2"/>
    ${id === 0 ? `<g data-burger=""><path d="M-10 23Q-9 14 0 15Q9 14 10 23ZM-10 29H10L7 34H-7Z" fill="#ffb43b" stroke="${ink}"/><path d="M-10 26H10" stroke="#ff514d" stroke-width="4"/><path d="M-10 27H10" stroke="#acff54" stroke-width="2"/></g>` : `<text y="33" font-size="22" fill="${active ? ink : light}">${id}</text>`}
  </g>
</svg>
`;
}

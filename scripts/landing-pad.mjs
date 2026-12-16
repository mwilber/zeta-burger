// Keep the deck at y=0..10 and the approach lane clear of labels.
export function landingPad({ id, name, width: w }, active) {
  const c = w / 2;
  const light = active ? '#ffeb54' : id === 0 ? '#ff7791' : '#59faff';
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
  <path d="M5 6.5H${w - 5}" stroke="${active ? '#ff9942' : '#7466ce'}" stroke-width="3" stroke-dasharray="8 5"/>
  <path d="M0 6V-7M${w} 6V-7" stroke="${ink}" stroke-width="5"/>
  <g fill="${light}" stroke="${ink}" stroke-width="1.5">
    <circle cy="-7" r="3.5"/><circle cx="${w}" cy="-7" r="3.5"/>
  </g>
  <g transform="translate(${c} 0)" font-family="monospace" font-weight="bold" text-anchor="middle">
    <path d="M-17 12H17V33L10 40H-10L-17 33Z" fill="${active ? light : ink}" stroke="${active ? ink : light}" stroke-width="2"/>
    <text y="33" font-size="22" fill="${active ? ink : light}">${id}</text>
    <text y="54" font-size="10" fill="#fffaff" paint-order="stroke" stroke="${ink}" stroke-width="3" stroke-linejoin="round">${name.toUpperCase()}</text>
  </g>
</svg>
`;
}

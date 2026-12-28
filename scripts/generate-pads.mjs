// Run after npm run build. Leave level-specific artwork overrides alone.
import { writeFile } from 'node:fs/promises';
import { LEVELS } from '../dist/src/levels.js';
import { landingPad } from './landing-pad.mjs';

for (const level of LEVELS) {
  for (const pad of level.pads) {
    for (const suffix of ['', '-active']) {
      const key = `pad-${pad.id}${suffix}`;
      if (level.assets?.[key]) continue;
      const file = new URL(`../public/assets/${key}-${level.number}.svg`, import.meta.url);
      await writeFile(file, landingPad(pad, !!suffix, level.number));
    }
  }
}

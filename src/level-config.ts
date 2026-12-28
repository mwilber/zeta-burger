import type { Point } from './world.js';
import { GROTTO_BOULDERS } from './grotto.js';

// Shared spoken phrases for every level. Each # in pickup becomes the destination pad number.
export const SPEECH_CONFIG = {
  arrival: 'Order Up!',
  pickup: 'Pad # please',
  delivery: 'Thanks!'
};

export interface PadConfig {
  id: number;
  name: string;
  x: number;
  y: number;
  width: number;
  color: string;
  // Optional orbital drift amplitudes (world units) and period (seconds).
  motion?: { x: number; y: number; period: number };
  // Island and building positions are offsets from the pad's (x, y).
  // Omit for a rooftop pad built directly onto a level structure.
  island?: { x: number; width: number; depth?: number };
  building: { x: number; width: number; height: number; kind: string };
}
export interface StructureConfig {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: string;
  // Optional convex silhouette in local world units; otherwise a rectangle.
  outline?: Point[];
}
export interface GravityWellConfig {
  x: number;
  y: number;
  radius: number;
  strength: number;
  maxAcceleration: number;
}
export interface RefuelingConfig {
  // Tank percentage points per second, and dollars per percentage point.
  refillRate: number;
  pricePerUnit: number;
}
export interface LevelConfig {
  // Stable asset suffix and display number; independent of play order.
  number: number;
  id: string;
  name: string;
  // Level difficulty: 1 = Side Gig, 2 = Full Time, 3 = Lifer.
  skillLevel: 1 | 2 | 3;
  theme: string;
  // Optional SVG basenames (without extension), keyed by logical asset name.
  // Lets editor-created levels reuse artwork from any existing level.
  assets?: Record<string, string>;
  // Uniform downward acceleration in world units/second², separate from a black hole.
  gravity: number;
  // Reversing horizontal flow: peak speed (units/s), period (s), and ship drag (1/s).
  current?: { speed: number; period: number; drag: number };
  // Abrupt airborne gusts and foreground precipitation; lightning defaults on.
  storm?: { windSpeed: number; gustDuration: number; drag: number; rainCount: number; lightning?: boolean; precipitation?: 'rain' | 'sleet' };
  // Inward inverse-square gravity; strength is world units³/second².
  blackHole?: GravityWellConfig;
  // A stellar surface uses the same gravity and docking rules as a black hole.
  star?: GravityWellConfig;
  // Thruster acceleration multiplier; omitted levels use full power.
  thrustScale?: number;
  start: Point;
  restaurant: number;
  // Optional pump tuning; omitted values use REFUELING defaults.
  refueling?: Partial<RefuelingConfig>;
  // Maximum active falling obstacles. Set to 0 to disable them.
  fallingObstacleLimit: number;
  // Optional speed (units/s) and collision radius overrides for falling hazards.
  fallingObstacleConfig?: { speedMin: number; speedMax: number; radiusMin: number; radiusMax: number };
  // Rolling mountain hazards: random min–max spawn delay in seconds; min defaults to 1.
  boulders?: { spawnIntervalMin?: number; spawnIntervalMax: number };
  // Persistent, intangible cloud hazards. Set to 0 to disable them.
  seekerCount: number;
  // Stationary solid barriers, independent of individual landing pads.
  structures?: StructureConfig[];
  pads: PadConfig[];
}

// Add/remove entries in `pads` to change the total pad count. All pads other
// than the restaurant are delivery destinations automatically.
// During development, levels are a LIFO stack: prepend each new level here.
// Add matching assets named <original-name>-<number>.svg.
// Array order controls the development selector and Tester progression.
// Standard games randomly select six levels, ordered by skillLevel.
// Keep numbers, IDs, and asset filenames stable.
export const LEVEL_CONFIG: LevelConfig[] = [{
  "number": 13,
  "id": "avalanche",
  "name": "Avalanche",
  "skillLevel": 3,
  "theme": "A delivery route between two mountains. Land to halt new boulders on your side; watch for rocks already rolling.",
  "gravity": 100,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "boulders": {
    "spawnIntervalMin": 5,
    "spawnIntervalMax": 10
  },
  "structures": [
    {
      "id": "west-mountain",
      "x": 0,
      "y": 100,
      "width": 450,
      "height": 628,
      "kind": "mountain-west",
      "outline": [
        {
          "x": 0,
          "y": 0
        },
        {
          "x": 100,
          "y": 0
        },
        {
          "x": 450,
          "y": 628
        },
        {
          "x": 0,
          "y": 628
        }
      ]
    },
    {
      "id": "east-mountain",
      "x": 830,
      "y": 100,
      "width": 450,
      "height": 628,
      "kind": "mountain-east",
      "outline": [
        {
          "x": 350,
          "y": 0
        },
        {
          "x": 450,
          "y": 0
        },
        {
          "x": 450,
          "y": 628
        },
        {
          "x": 0,
          "y": 628
        }
      ]
    }
  ],
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 317,
      "y": 443,
      "width": 64,
      "color": "#ffd43b",
      "island": {
        "x": -28,
        "width": 102
      },
      "building": {
        "x": -46,
        "width": 38,
        "height": 62,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "West Ridge Lodge",
      "x": 204,
      "y": 247,
      "width": 54,
      "color": "#ffb83b",
      "island": {
        "x": -28,
        "width": 92
      },
      "building": {
        "x": -46,
        "width": 38,
        "height": 58,
        "kind": "lodge"
      }
    },
    {
      "id": 2,
      "name": "Talus Refuge",
      "x": 413,
      "y": 640,
      "width": 50,
      "color": "#ffd43b",
      "island": {
        "x": -28,
        "width": 88
      },
      "building": {
        "x": -46,
        "width": 38,
        "height": 52,
        "kind": "refuge"
      }
    },
    {
      "id": 3,
      "name": "Summit Observatory",
      "x": 1004,
      "y": 282,
      "width": 58,
      "color": "#ffb83b",
      "island": {
        "x": -10,
        "width": 96
      },
      "building": {
        "x": 66,
        "width": 38,
        "height": 62,
        "kind": "observatory"
      }
    },
    {
      "id": 4,
      "name": "East Ridge Chalet",
      "x": 879,
      "y": 511,
      "width": 52,
      "color": "#ffd43b",
      "island": {
        "x": -10,
        "width": 90
      },
      "building": {
        "x": 60,
        "width": 38,
        "height": 58,
        "kind": "chalet"
      }
    }
  ]
}, {
  "number": 12,
  "id": "blizzard",
  "name": "Blizzard",
  "skillLevel": 3,
  "theme": "Alpine deliveries in whiteout winds. Dodge the giant snowflakes and brake before landing.",
  "gravity": 100,
  "storm": {
    "windSpeed": 63.75,
    "gustDuration": 1.4,
    "drag": 1.6,
    "rainCount": 560,
    "lightning": false,
    "precipitation": "sleet"
  },
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 6,
  "fallingObstacleConfig": {
    "speedMin": 45,
    "speedMax": 70,
    "radiusMin": 24,
    "radiusMax": 24
  },
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 511,
      "y": 562,
      "width": 66,
      "color": "#ffd43b",
      "island": {
        "x": -74,
        "width": 148,
        "depth": 60
      },
      "building": {
        "x": -68,
        "width": 58,
        "height": 72,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Pinecrest Chalet",
      "x": 148,
      "y": 286,
      "width": 56,
      "color": "#22e5ff",
      "island": {
        "x": -49,
        "width": 113,
        "depth": 60
      },
      "building": {
        "x": -43,
        "width": 33,
        "height": 55,
        "kind": "chalet"
      }
    },
    {
      "id": 2,
      "name": "Summit Observatory",
      "x": 1099,
      "y": 602,
      "width": 60,
      "color": "#22e5ff",
      "island": {
        "x": -8,
        "width": 117,
        "depth": 60
      },
      "building": {
        "x": 70,
        "width": 33,
        "height": 49,
        "kind": "observatory"
      }
    },
    {
      "id": 4,
      "name": "Glacier Refuge",
      "x": 968,
      "y": 291,
      "width": 52,
      "color": "#22e5ff",
      "island": {
        "x": -8,
        "width": 98,
        "depth": 60
      },
      "building": {
        "x": 62,
        "width": 22,
        "height": 49,
        "kind": "refuge"
      }
    },
    {
      "id": 5,
      "name": "North Ridge Hut",
      "x": 132,
      "y": 498,
      "width": 58,
      "color": "#ffd43b",
      "island": {
        "x": -56,
        "width": 122,
        "depth": 60
      },
      "building": {
        "x": -50,
        "width": 40,
        "height": 51,
        "kind": "outpost"
      }
    }
  ]
}, {
  "number": 11,
  "id": "srormfront",
  "name": "Srormfront",
  "skillLevel": 2,
  "theme": "Deliver through the squall. Fight the gusts and clear the ground charge before lightning strikes.",
  "gravity": 100,
  "storm": {
    "windSpeed": 63.75,
    "gustDuration": 1.4,
    "drag": 1.6,
    "rainCount": 560
  },
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 175,
      "y": 364,
      "width": 92,
      "color": "#ffd43b",
      "island": {
        "x": -69,
        "width": 169,
        "depth": 54
      },
      "building": {
        "x": -63,
        "width": 53,
        "height": 67,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Rainwatch",
      "x": 154,
      "y": 618,
      "width": 80,
      "color": "#ffb53f",
      "island": {
        "x": -46,
        "width": 134,
        "depth": 54
      },
      "building": {
        "x": -40,
        "width": 30,
        "height": 51,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Weather Observatory",
      "x": 1049,
      "y": 288,
      "width": 84,
      "color": "#ffb53f",
      "island": {
        "x": -8,
        "width": 139,
        "depth": 54
      },
      "building": {
        "x": 94,
        "width": 31,
        "height": 46,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Thunderhead Lodge",
      "x": 1010,
      "y": 618,
      "width": 74,
      "color": "#ffd43b",
      "island": {
        "x": -8,
        "width": 144,
        "depth": 54
      },
      "building": {
        "x": 84,
        "width": 46,
        "height": 58,
        "kind": "motel"
      }
    },
    {
      "id": 4,
      "name": "Petrichor Gardens",
      "x": 429,
      "y": 619,
      "width": 78,
      "color": "#ffb53f",
      "island": {
        "x": -8,
        "width": 124,
        "depth": 54
      },
      "building": {
        "x": 88,
        "width": 22,
        "height": 45,
        "kind": "crystal"
      }
    },
    {
      "id": 5,
      "name": "Gale Outpost",
      "x": 769,
      "y": 619,
      "width": 82,
      "color": "#ffd43b",
      "island": {
        "x": -53,
        "width": 143,
        "depth": 54
      },
      "building": {
        "x": -47,
        "width": 37,
        "height": 47,
        "kind": "outpost"
      }
    }
  ]
}, {
  number: 10,
  id: 'grotto',
  name: 'Grotto',
  skillLevel: 2,
  theme: 'From blue skies to the heart of a mountain. Follow the passages around the great central boulders.',
  gravity: 100,
  start: { x: 175, y: 90 },
  restaurant: 0,
  fallingObstacleLimit: 0,
  seekerCount: 0,
  structures: GROTTO_BOULDERS,
  pads: [
    { id: 0, name: 'Zeta Burger', x: 112, y: 210, width: 92, color: '#ffbc32', building: { x: -90, width: 62, height: 72, kind: 'restaurant' } },
    { id: 1, name: 'Trailhead Lodge', x: 611, y: 180, width: 78, color: '#ffbc32', building: { x: 108, width: 40, height: 57, kind: 'lodge' } },
    { id: 2, name: 'Echo Station', x: 1117, y: 355, width: 76, color: '#bf8aff', building: { x: 105, width: 35, height: 56, kind: 'echo' } },
    { id: 3, name: 'Deepstone Lab', x: 720, y: 710, width: 70, color: '#b16cff', building: { x: -73, width: 38, height: 53, kind: 'lab' } },
    { id: 4, name: 'Crystal Refuge', x: 1129, y: 665, width: 72, color: '#ffbc32', building: { x: 105, width: 32, height: 55, kind: 'refuge' } },
    { id: 5, name: 'Cavern Outpost', x: 103, y: 615, width: 84, color: '#bf8aff', building: { x: -85, width: 38, height: 53, kind: 'outpost' } }
  ]
}, {
  "number": 9,
  "id": "freeman",
  "name": "Freeman",
  "skillLevel": 2,
  "theme": "Inside Freeman Dyson’s sphere. Circle the star, brake against its gentle pull, and dock for safety.",
  "gravity": 0,
  "star": {
    "x": 640,
    "y": 380,
    "radius": 52,
    "strength": 3600000,
    "maxAcceleration": 120
  },
  "start": {
    "x": 640,
    "y": 65
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 178,
      "y": 243,
      "width": 84,
      "color": "#ffd43b",
      "island": {
        "x": -53,
        "width": 145,
        "depth": 36
      },
      "building": {
        "x": -47,
        "width": 37,
        "height": 47,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Sunward Habitat",
      "x": 1132,
      "y": 485,
      "width": 72,
      "color": "#ffab29",
      "island": {
        "x": -38,
        "width": 118,
        "depth": 36
      },
      "building": {
        "x": -32,
        "width": 22,
        "height": 36,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Dyson Observatory",
      "x": 1075,
      "y": 201,
      "width": 76,
      "color": "#ff863b",
      "island": {
        "x": -8,
        "width": 122,
        "depth": 36
      },
      "building": {
        "x": 86,
        "width": 22,
        "height": 32,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Daybreak Lodge",
      "x": 255,
      "y": 651,
      "width": 70,
      "color": "#ffd43b",
      "island": {
        "x": -8,
        "width": 126,
        "depth": 36
      },
      "building": {
        "x": 80,
        "width": 32,
        "height": 41,
        "kind": "motel"
      }
    },
    {
      "id": 4,
      "name": "Solar Gardens",
      "x": 880,
      "y": 655,
      "width": 74,
      "color": "#ffab29",
      "island": {
        "x": -8,
        "width": 120,
        "depth": 36
      },
      "building": {
        "x": 84,
        "width": 22,
        "height": 31,
        "kind": "crystal"
      }
    }
  ]
}, {
  number: 8,
  id: 'megalopolis',
  name: 'Megalopolis',
  skillLevel: 1,
  theme: 'City canyons. Clear the towers, then descend onto rooftops and balconies.',
  gravity: 100,
  start: { x: 640, y: 80 },
  restaurant: 0,
  fallingObstacleLimit: 0,
  seekerCount: 0,
  structures: [
    { id: 'west', x: 40, y: 460, width: 180, height: 300, kind: 'tower-west' },
    { id: 'central', x: 380, y: 310, width: 170, height: 450, kind: 'tower-central' },
    { id: 'civic', x: 730, y: 210, width: 170, height: 550, kind: 'tower-civic' },
    { id: 'east', x: 1060, y: 370, width: 180, height: 390, kind: 'tower-east' }
  ],
  pads: [
    { id: 0, name: 'Zeta Burger', x: 395, y: 310, width: 120, color: '#ffd43b', building: { x: 126, width: 24, height: 42, kind: 'restaurant' } },
    { id: 1, name: 'Market Balcony', x: 220, y: 590, width: 110, color: '#ff48b0', island: { x: -8, width: 118 }, building: { x: -24, width: 20, height: 38, kind: 'market' } },
    { id: 2, name: 'Civic Crown', x: 745, y: 210, width: 124, color: '#22e5ff', building: { x: 128, width: 22, height: 45, kind: 'civic' } },
    { id: 3, name: 'Midtown Terrace', x: 620, y: 470, width: 110, color: '#ffd43b', island: { x: 0, width: 118 }, building: { x: 112, width: 20, height: 38, kind: 'terrace' } },
    { id: 4, name: 'Neon Heights', x: 1080, y: 370, width: 124, color: '#ff48b0', building: { x: -16, width: 14, height: 40, kind: 'heights' } },
    { id: 5, name: 'Eastside Balcony', x: 950, y: 600, width: 110, color: '#22e5ff', island: { x: 0, width: 118 }, building: { x: 112, width: 20, height: 38, kind: 'eastside' } }
  ]
}, {
  "number": 7,
  "id": "abyss",
  "name": "Abyss",
  "skillLevel": 2,
  "theme": "Thread the kelp openings. Ride the reversing current. Dock to shelter from the fish.",
  "gravity": 35,
  "current": {
    "speed": 22,
    "period": 14,
    "drag": 1.1
  },
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 3,
  "structures": [
    {
      "id": "west-upper",
      "x": 446,
      "y": 0,
      "width": 38,
      "height": 346,
      "kind": "sea-plant-west-upper",
      "outline": [
        {
          "x": 7,
          "y": 316
        },
        {
          "x": 0,
          "y": 180
        },
        {
          "x": 5,
          "y": 0
        },
        {
          "x": 33,
          "y": 0
        },
        {
          "x": 38,
          "y": 180
        },
        {
          "x": 31,
          "y": 316
        },
        {
          "x": 19,
          "y": 346
        }
      ]
    },
    {
      "id": "west-lower",
      "x": 446,
      "y": 494,
      "width": 38,
      "height": 266,
      "kind": "sea-plant-west-lower",
      "outline": [
        {
          "x": 19,
          "y": 0
        },
        {
          "x": 31,
          "y": 30
        },
        {
          "x": 38,
          "y": 128
        },
        {
          "x": 33,
          "y": 266
        },
        {
          "x": 5,
          "y": 266
        },
        {
          "x": 0,
          "y": 128
        },
        {
          "x": 7,
          "y": 30
        }
      ]
    },
    {
      "id": "east-upper",
      "x": 850,
      "y": 0,
      "width": 38,
      "height": 130,
      "kind": "sea-plant-east-upper",
      "outline": [
        {
          "x": 7,
          "y": 100
        },
        {
          "x": 0,
          "y": 68
        },
        {
          "x": 5,
          "y": 0
        },
        {
          "x": 33,
          "y": 0
        },
        {
          "x": 38,
          "y": 68
        },
        {
          "x": 31,
          "y": 100
        },
        {
          "x": 19,
          "y": 130
        }
      ]
    },
    {
      "id": "east-lower",
      "x": 850,
      "y": 258,
      "width": 38,
      "height": 502,
      "kind": "sea-plant-east-lower",
      "outline": [
        {
          "x": 19,
          "y": 0
        },
        {
          "x": 31,
          "y": 30
        },
        {
          "x": 38,
          "y": 241
        },
        {
          "x": 33,
          "y": 502
        },
        {
          "x": 5,
          "y": 502
        },
        {
          "x": 0,
          "y": 241
        },
        {
          "x": 7,
          "y": 30
        }
      ]
    }
  ],
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 163,
      "y": 560,
      "width": 88,
      "color": "#ffd43b",
      "island": {
        "x": -69,
        "width": 165,
        "depth": 54
      },
      "building": {
        "x": -63,
        "width": 53,
        "height": 67,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Coral Cove",
      "x": 118,
      "y": 196,
      "width": 76,
      "color": "#ff6475",
      "island": {
        "x": -46,
        "width": 130,
        "depth": 54
      },
      "building": {
        "x": -40,
        "width": 30,
        "height": 51,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Bathysphere Lab",
      "x": 676,
      "y": 317,
      "width": 82,
      "color": "#e29831",
      "island": {
        "x": -8,
        "width": 155,
        "depth": 54
      },
      "building": {
        "x": 92,
        "width": 31,
        "height": 46,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Nautilus Lodge",
      "x": 1004,
      "y": 613,
      "width": 74,
      "color": "#ffd43b",
      "island": {
        "x": -8,
        "width": 144,
        "depth": 54
      },
      "building": {
        "x": 84,
        "width": 46,
        "height": 58,
        "kind": "motel"
      }
    }
  ]
}, {
  "number": 6,
  "id": "event-horizon",
  "name": "Event Horizon",
  "skillLevel": 3,
  "theme": "Stay on the outer rim. The black hole pulls harder as you approach. Land for safety.",
  "gravity": 0,
  "blackHole": {
    "x": 640,
    "y": 380,
    "radius": 52,
    "strength": 7200000,
    "maxAcceleration": 240
  },
  "start": {
    "x": 640,
    "y": 65
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 169,
      "y": 310,
      "width": 62,
      "color": "#ffd43b",
      "island": {
        "x": -53,
        "width": 123,
        "depth": 36
      },
      "building": {
        "x": -47,
        "width": 37,
        "height": 47,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 1125,
      "y": 420,
      "width": 52,
      "color": "#9390ff",
      "island": {
        "x": -38,
        "width": 98,
        "depth": 36
      },
      "building": {
        "x": -32,
        "width": 22,
        "height": 36,
        "kind": "mushroom"
      }
    },
    {
      "id": 3,
      "name": "Moon Motel",
      "x": 159,
      "y": 625,
      "width": 48,
      "color": "#ffd43b",
      "island": {
        "x": -8,
        "width": 104,
        "depth": 36
      },
      "building": {
        "x": 58,
        "width": 32,
        "height": 41,
        "kind": "motel"
      }
    },
    {
      "id": 4,
      "name": "Crystal Gardens",
      "x": 892,
      "y": 655,
      "width": 50,
      "color": "#9390ff",
      "island": {
        "x": -8,
        "width": 96,
        "depth": 36
      },
      "building": {
        "x": 60,
        "width": 22,
        "height": 31,
        "kind": "crystal"
      }
    },
    {
      "id": 5,
      "name": "Cosmic Outpost",
      "x": 1104,
      "y": 157,
      "width": 56,
      "color": "#22e5ff",
      "island": {
        "x": -42,
        "width": 106,
        "depth": 36
      },
      "building": {
        "x": -36,
        "width": 26,
        "height": 33,
        "kind": "outpost"
      }
    }
  ]
}, {
  "number": 5,
  "id": "zero-g",
  "name": "Zero G",
  "skillLevel": 1,
  "theme": "No gravity. Hold Down on a pad for 250 ms to engage the landing clamp.",
  "gravity": 0,
  "thrustScale": 0.3,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 1001,
      "y": 595,
      "width": 124,
      "color": "#ffd43b",
      "motion": {
        "x": 18,
        "y": 12,
        "period": 20
      },
      "island": {
        "x": -75,
        "width": 207,
        "depth": 36.5
      },
      "building": {
        "x": -69,
        "width": 59,
        "height": 74,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 130,
      "y": 484,
      "width": 110,
      "color": "#9390ff",
      "motion": {
        "x": 16,
        "y": 12,
        "period": 16
      },
      "island": {
        "x": -50,
        "width": 168,
        "depth": 36.5
      },
      "building": {
        "x": -44,
        "width": 34,
        "height": 57,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Orbit Observatory",
      "x": 721,
      "y": 284,
      "width": 116,
      "color": "#22e5ff",
      "motion": {
        "x": 18,
        "y": 10,
        "period": 22
      },
      "island": {
        "x": -8,
        "width": 174,
        "depth": 36.5
      },
      "building": {
        "x": 126,
        "width": 34,
        "height": 51,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Spore Heights",
      "x": 220,
      "y": 204,
      "width": 110,
      "color": "#9390ff",
      "island": {
        "x": -50,
        "width": 168,
        "depth": 36.5
      },
      "building": {
        "x": -44,
        "width": 34,
        "height": 57,
        "kind": "mushroom"
      }
    }
  ],
  "assets": {
    "building-3": "mushroom-5"
  }
}, {
  "number": 4,
  "id": "trick-or-treat",
  "name": "Trick Or Treat",
  "skillLevel": 2,
  "theme": "Burgers, boos, and midnight deliveries. Land to escape the ghosts.",
  "gravity": 100,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 4,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 676,
      "y": 635,
      "width": 90,
      "color": "#ff8c20",
      "island": {
        "x": -69,
        "width": 167,
        "depth": 54
      },
      "building": {
        "x": -63,
        "width": 53,
        "height": 67,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 149,
      "y": 234,
      "width": 76,
      "color": "#ff8c20",
      "island": {
        "x": -46,
        "width": 130,
        "depth": 54
      },
      "building": {
        "x": -40,
        "width": 30,
        "height": 51,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Orbit Observatory",
      "x": 112,
      "y": 596,
      "width": 82,
      "color": "#a3ff12",
      "island": {
        "x": -8,
        "width": 137,
        "depth": 54
      },
      "building": {
        "x": 92,
        "width": 31,
        "height": 46,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Moon Motel",
      "x": 950,
      "y": 259,
      "width": 72,
      "color": "#c16aff",
      "island": {
        "x": -8,
        "width": 142,
        "depth": 54
      },
      "building": {
        "x": 82,
        "width": 46,
        "height": 58,
        "kind": "motel"
      }
    },
    {
      "id": 4,
      "name": "Crystal Gardens",
      "x": 1082,
      "y": 594,
      "width": 78,
      "color": "#ff8c20",
      "island": {
        "x": -8,
        "width": 124,
        "depth": 54
      },
      "building": {
        "x": 88,
        "width": 22,
        "height": 45,
        "kind": "crystal"
      }
    }
  ]
}, {
  "number": 3,
  "id": "obsession",
  "name": "Obsession",
  "skillLevel": 3,
  "theme": "Neon skies. Something is following you. Land for safety.",
  "gravity": 100,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 4,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 237,
      "y": 611,
      "width": 64,
      "color": "#ff48cf",
      "island": {
        "x": -69,
        "width": 141,
        "depth": 54
      },
      "building": {
        "x": -63,
        "width": 53,
        "height": 67,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 567,
      "y": 323,
      "width": 52,
      "color": "#ff48cf",
      "island": {
        "x": -46,
        "width": 106,
        "depth": 54
      },
      "building": {
        "x": -40,
        "width": 30,
        "height": 51,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Orbit Observatory",
      "x": 998,
      "y": 225,
      "width": 56,
      "color": "#22e5ff",
      "island": {
        "x": -8,
        "width": 111,
        "depth": 54
      },
      "building": {
        "x": 66,
        "width": 31,
        "height": 46,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Moon Motel",
      "x": 1032,
      "y": 598,
      "width": 48,
      "color": "#ffab29",
      "island": {
        "x": -8,
        "width": 118,
        "depth": 54
      },
      "building": {
        "x": 58,
        "width": 46,
        "height": 58,
        "kind": "motel"
      }
    }
  ]
}, {
  "number": 2,
  "id": "meteor-shower",
  "name": "Meteor Shower",
  "skillLevel": 2,
  "theme": "Cool skies. Watch for falling rocks.",
  "gravity": 100,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 4,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 421,
      "y": 590,
      "width": 90,
      "color": "#84b8e6",
      "island": {
        "x": -69,
        "width": 167,
        "depth": 54
      },
      "building": {
        "x": -63,
        "width": 53,
        "height": 67,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 128,
      "y": 340,
      "width": 78,
      "color": "#84b8e6",
      "island": {
        "x": -46,
        "width": 132,
        "depth": 54
      },
      "building": {
        "x": -40,
        "width": 30,
        "height": 51,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Orbit Observatory",
      "x": 708,
      "y": 400,
      "width": 82,
      "color": "#84b8e6",
      "island": {
        "x": -8,
        "width": 137,
        "depth": 54
      },
      "building": {
        "x": 92,
        "width": 31,
        "height": 46,
        "kind": "observatory"
      }
    },
    {
      "id": 3,
      "name": "Moon Motel",
      "x": 1020,
      "y": 594,
      "width": 72,
      "color": "#84b8e6",
      "island": {
        "x": -8,
        "width": 142,
        "depth": 54
      },
      "building": {
        "x": 82,
        "width": 46,
        "height": 58,
        "kind": "motel"
      }
    }
  ]
}, {
  "number": 1,
  "id": "luna",
  "name": "Luna",
  "skillLevel": 1,
  "theme": "Low gravity. High stakes.",
  "gravity": 100,
  "start": {
    "x": 640,
    "y": 80
  },
  "restaurant": 0,
  "fallingObstacleLimit": 0,
  "seekerCount": 0,
  "pads": [
    {
      "id": 0,
      "name": "Zeta Burger",
      "x": 190,
      "y": 403,
      "width": 116,
      "color": "#ffd43b",
      "island": {
        "x": -112,
        "width": 254
      },
      "building": {
        "x": -90,
        "width": 76,
        "height": 95,
        "kind": "restaurant"
      }
    },
    {
      "id": 1,
      "name": "Spore Heights",
      "x": 627,
      "y": 575,
      "width": 102,
      "color": "#dc5bff",
      "island": {
        "x": -74,
        "width": 204
      },
      "building": {
        "x": -56,
        "width": 43,
        "height": 73,
        "kind": "mushroom"
      }
    },
    {
      "id": 2,
      "name": "Orbit Observatory",
      "x": 989,
      "y": 413,
      "width": 104,
      "color": "#78cfff",
      "island": {
        "x": -36,
        "width": 217
      },
      "building": {
        "x": 120,
        "width": 44,
        "height": 65,
        "kind": "observatory"
      }
    }
  ],
  "assets": {}
},];

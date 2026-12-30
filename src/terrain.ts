import type { Solid } from './world.js';

// Each profile runs along the exposed edge. The SVG generator uses these same
// vertices, while collision detection gets one convex strip per segment.
type Vertex = [number, number];
export type Terrain = { floor: Vertex[] } | { left: Vertex[]; right: Vertex[] };
export const TERRAIN: Record<number, Terrain> = {
  1: { floor: [[0,510],[78,413],[332,413],[420,528],[461,493],[553,585],[757,585],[833,512],[861,537],[953,423],[1170,423],[1280,546]] },
  2: { floor: [[0,453],[82,350],[214,350],[316,524],[352,600],[519,600],[597,496],[625,513],[700,410],[837,410],[937,542],[969,522],[1012,604],[1154,604],[1280,486]] },
  3: { floor: [[0,701],[89,665],[145,647],[334,647],[407,678],[490,692],[584,663],[691,630],[768,624],[858,644],[934,662],[1010,640],[1158,640],[1280,687]] },
  4: { floor: [[0,657],[91,624],[250,624],[330,645],[409,636],[478,645],[546,665],[790,665],[886,637],[941,641],[1000,658],[1068,630],[1210,630],[1280,646]] },
  9: {
    left: [[145,0],[95,86],[65,167],[54,206],[28,315],[22,380],[30,445],[53,526],[84,618],[145,760]],
    right: [[1143,0],[1185,86],[1223,177],[1251,275],[1258,390],[1235,506],[1199,603],[1143,760]]
  },
  11: { floor: [[0,680],[48,662],[232,662],[319,655],[410,662],[580,662],[639,671],[680,662],[874,662],[968,655],[1052,662],[1240,662],[1280,668]] },
  12: { floor: [[0,627],[74,600],[148,592],[199,610],[338,610],[380,627],[415,612],[605,612],[685,584],[757,566],[815,569],[891,593],[969,630],[1054,646],[1205,646],[1280,620]] }
};

export function terrainSolids(terrain?: Terrain): Solid[] {
  if (!terrain) return [];
  function strips(profile: Vertex[], edge: number, floor = false): Solid[] {
    return profile.slice(1).map(([x,y], i) => {
      const [a,b] = profile[i];
      const points = [{ x: a, y: b }, { x, y }, ...(floor
        ? [{ x, y: edge }, { x: a, y: edge }]
        : [{ x: edge, y }, { x: edge, y: b }])];
      return { points, kind: 'structure', padId: null, structureId: 'terrain' };
    });
  }
  return 'floor' in terrain ? strips(terrain.floor, 760, true)
    : [...strips(terrain.left, 0), ...strips(terrain.right, 1280)];
}

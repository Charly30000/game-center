// Unidades de la maqueta. Blender, las cámaras y las fichas usan estas mismas referencias.
export const STEP = 3;
export const MAP_WIDTH = 39.6;
export const DEVELOPMENT_Y = .174;
export const MOVE_STEP_MS = 440;
export const MOVE_MAX_MS = 9000;
export const GUARD_TILE = 10;
export const GUARD_CENTER = [-16.35,16.05];

const visitDepth = 18.31;

export function guardVisitPosition(token) {
  return [GUARD_CENTER[0]+(token%4-1.5)*.98,visitDepth+(Math.floor(token/4)-.5)*.92];
}

export function guardVisitRoute(neighbor,token) {
  // La calzada gira por el exterior de la celda para llegar a la explanada.
  const approach=neighbor===GUARD_TILE-1
    ? [[-14.05,visitDepth]]
    : [[-18.62,14.05],[-18.62,visitDepth]];
  return [...approach,guardVisitPosition(token)];
}

export function plot(tile) {
  const side = Math.floor(tile.id / 10);
  const inward = [[0,-1],[1,0],[0,1],[-1,0]][side];
  const along = [[1,0],[0,1],[-1,0],[0,-1]][side];
  const center = [tile.x * STEP, tile.z * STEP];
  const point = (sideways, depth) => [
    center[0] + along[0] * sideways + inward[0] * depth,
    center[1] + along[1] * sideways + inward[1] * depth,
  ];
  return {
    id: tile.id, center, along, inward, building: point(0,.5), stop: point(0,-.96),
    bounds: [center[0]-1.5,center[1]-1.5,center[0]+1.5,center[1]+1.5],
    camera: point(3.2,-7), flags: point(-1.16,-.27),
    ownerPlate: point(0,-1.47), development: point(0,-.32),
    construction: [0,1,2,3].map(i => point(-.86+i*.57,-.30)),
  };
}

export const TOKEN_NAMES = ['Tranvía','Velero','Aeroplano','Cámara','Locomotora','Cafetera','Fonógrafo','Faro'];

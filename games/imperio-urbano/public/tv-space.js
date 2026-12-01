// Unidades de la maqueta. Blender, las cámaras y las fichas usan estas mismas referencias.
export const STEP = 3;
export const MAP_WIDTH = 39.6;
export const MOVE_STEP_MS = 440;
export const MOVE_MAX_MS = 9000;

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

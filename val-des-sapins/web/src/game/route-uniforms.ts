// @ts-nocheck — module S10, lot 2
/* S10, lot 2 : uniformes partagés entre le nuanceur du relief (materials.ts) et les routes (routes.ts). Module sans autre
   dépendance que three, pour éviter les imports circulaires. Tant que les routes ne sont pas préparées, la carte est un
   point noir (loin de toute route, fondu nul) : le relief rend exactement comme avant. */
import * as THREE from 'three';

const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 128]), 1, 1);
none.needsUpdate = true;

export const ROAD_D = 4, ROAD_L = 6;   // portée des distances gardées dans la carte (m) : au bord, et en travers de l'axe
export const ROAD_U = {
  /* r : distance au bord de la chaussée (−4 dehors … +4 dedans) ; g : distance au bord du parking ; b : fondu sous la neige
     damée (0 rien … 1 tout) ; a : écart à l'axe de la chaussée (−6 … +6) */
  tRoad: { value: none },
  uRoadBox: { value: new THREE.Vector4(0, 0, 1, 1) },   // uv = (xz + box.xy) * box.zw
};

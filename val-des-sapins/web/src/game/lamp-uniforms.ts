// @ts-nocheck — module T15b
/* T15b : uniformes partagés entre le nuanceur du relief (materials.ts) et les lampadaires (lamps.ts). Module sans autre
   dépendance que three, pour éviter les imports circulaires. Tant que les lampadaires ne sont pas construits,
   la carte d'éclairement est une texture noire de 1 × 1 et uLampOn vaut 0 : le relief rend exactement comme avant. */
import * as THREE from 'three';

const black = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType);
black.needsUpdate = true;

export const LAMP_U = {
  tLamp: { value: black },                                  // éclairement des lampadaires sur la neige (0..1 → 0..2)
  uLampOn: { value: 0 },                                    // 0 le jour, 1 la nuit
  uLampBox: { value: new THREE.Vector4(0, 0, 1, 1) },       // uv = (xz + box.xy) * box.zw
  uLampCol: { value: new THREE.Color(0, 0, 0) },            // couleur × intensité de la lumière des lampadaires
};

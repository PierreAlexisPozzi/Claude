// @ts-nocheck — module T15a, dans le style des modules du jeu
/* T15a : crépuscule et nuit, en fonction de l'heure du soleil (SKY.hour, réglée par setSunTime).
   - Poids de nuit : 0 quand le soleil est à plus de 4° au-dessus de l'horizon (le jour ne change pas, à l'octet près),
     1 en dessous de −12° (fin du crépuscule nautique). Bande de crépuscule entre −12° et +4°.
   - Lumière d'ambiance (hémisphère) : 0,32 le jour, 0,30 la nuit avec une teinte bleutée de clair de lune (environ deux fois moins de lumière) ; la neige reste
     lisible sans lune ni lampadaire.
   - Brume et fond : couleur de l'horizon nocturne (et lueur du couchant au crépuscule), mêmes valeurs que le ciel.
   - Ciel : terme de nuit dans le nuanceur du ciel (sky.ts) : dégradé bleu nuit, lueur du côté du soleil couché,
     étoiles (au-dessous de −7°).
   - Remontées : ouvertes de 8 h 45 à 23 h (horaires du jeu ; T15b : nocturne, pistes éclairées) ; fermées, elles s'arrêtent
     et refusent l'embarquement.
   - T15b : les lampadaires (lamps.ts) s'allument par NIGHT.hooks, appelés après chaque changement d'heure. */
import * as THREE from 'three';
import { FOG, SUN_DIR, hemi, scene } from './render';
import { SKY } from './sky';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const NIGHT = { w: 0, tw: 0, open: [8.75, 23], day: null, hooks: [] as ((w: number) => void)[] };

/** poids de nuit et de crépuscule pour un soleil d'élévation de sinus sy (mêmes formules que le ciel) */
export function nightWeights(sy) {
  return { w: 1 - sstep(-0.21, 0.07, sy), tw: sstep(-0.21, -0.02, sy) * (1 - sstep(0, 0.07, sy)) };
}

const NIGHT_HEMI = new THREE.Color(0xa9bce6).convertSRGBToLinear(), NIGHT_GROUND = new THREE.Color(0x56658a).convertSRGBToLinear();
/** Après setSunTime : ambiance, carte d'environnement, brume et fond selon le poids de nuit. De jour (poids 0), rien ne
 *  change : intensités et couleurs d'origine, valeurs exactes. */
export function applyNight() {
  if (!NIGHT.day) NIGHT.day = { hemiI: hemi.intensity, hemiC: hemi.color.clone(), hemiG: hemi.groundColor.clone() };
  const { w, tw } = nightWeights(SUN_DIR.y); NIGHT.w = w; NIGHT.tw = tw;
  const D = NIGHT.day;
  hemi.intensity = D.hemiI + (0.3 - D.hemiI) * w;
  hemi.color.copy(D.hemiC).lerp(NIGHT_HEMI, w); hemi.groundColor.copy(D.hemiG).lerp(NIGHT_GROUND, w);
  if (w > 0) {
    // horizon nocturne (linéaire), plus la moyenne de la lueur du crépuscule sur le tour d'horizon
    const n = [0.02 + tw * (1.0 * 0.11 + 0.2 * 0.17), 0.03 + tw * (0.45 * 0.11 + 0.28 * 0.17), 0.06 + tw * (0.18 * 0.11 + 0.55 * 0.17)];
    const bg = scene.background, h = [bg.r, bg.g, bg.b].map((v, i) => v + (n[i] - v) * w);
    FOG.setRGB(Math.pow(h[0], 1 / 2.2), Math.pow(h[1], 1 / 2.2), Math.pow(h[2], 1 / 2.2));
    scene.fog.color.copy(FOG); scene.background = new THREE.Color().setRGB(h[0], h[1], h[2]);
  }
  for (const f of NIGHT.hooks) f(w);   // T15b : lampadaires
}

/** remontées ouvertes à l'heure du jeu */
export const liftsOpen = (hour = SKY.hour) => hour >= NIGHT.open[0] && hour < NIGHT.open[1];
export const fmtHour = (h) => Math.floor(h) + ' h ' + String(Math.round((h % 1) * 60)).padStart(2, '0');

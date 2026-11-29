// @ts-nocheck — module T15b
/* T15b : heure de jeu au choix — jour (10 h), crépuscule (17 h 36), nuit (21 h).
   - Écran d'accueil : groupe « Heure » (comme « Image ») ; en jeu : touche U, ou Plus › Heure sur téléphone.
   - Le choix est gardé dans le stockage du jeu (clé valdessapins.hour, comme le préréglage d'image) et repris au
     chargement suivant. Sans choix enregistré, l'heure reste 10 h : robot, tests et vues de référence inchangés.
   - Changer d'heure recuit l'éclairage (0,2 à 0,3 s, voir mesures_T15) : c'est un réglage, pas une horloge. */
import { STORE } from '../storage/store';
import { setSunTime } from './daylight';
import { showTrick } from './hud';
import { NIGHT, fmtHour, liftsOpen } from './night';
import { SKY } from './sky';

export const HOURS = [{ h: 10, label: 'Jour' }, { h: 17.6, label: 'Crépuscule' }, { h: 21, label: 'Nuit' }];
export const HOUR_KEY = 'valdessapins.hour';

export function storedHour() {
  try { const v = JSON.parse(STORE.getItem(HOUR_KEY)); if (HOURS.some((o) => o.h === v)) return v; } catch (e) { /* rien d'enregistré, ou stockage bloqué */ }
  return 10;
}
export const hourLabel = (h = SKY.hour) => (HOURS.find((o) => o.h === h) || { label: fmtHour(h) }).label;

export function hourUI() {
  document.querySelectorAll('.hour [data-h]').forEach((b) => b.setAttribute('aria-checked', Number(b.dataset.h) === SKY.hour ? 'true' : 'false'));
  const pill = document.getElementById('hourPill'); if (pill) pill.textContent = 'Heure : ' + hourLabel();
}

/** règle l'heure de jeu (et l'enregistre) */
export function setPlayHour(h, save = true) {
  if (SKY.hour !== h) setSunTime(h);
  if (save) try { STORE.setItem(HOUR_KEY, JSON.stringify(h)); } catch (e) { /* stockage bloqué : le choix vaut pour la session */ }
  hourUI();
}

/** jour → crépuscule → nuit → jour */
export function cycleHour() {
  const i = HOURS.findIndex((o) => o.h === SKY.hour), o = HOURS[(i + 1) % HOURS.length];
  setPlayHour(o.h);
  showTrick('Heure : ' + o.label + ' · ' + fmtHour(o.h), liftsOpen() ? (NIGHT.w > 0.2 ? 'Pistes éclairées · L : lampe frontale' : 'Remontées ouvertes jusqu\'à ' + fmtHour(NIGHT.open[1])) : 'Remontées fermées');
  return o;
}

export function initHours() {
  document.querySelectorAll('.hour [data-h]').forEach((b) => { b.onclick = () => setPlayHour(Number(b.dataset.h)); });
  const h = storedHour(); if (h !== SKY.hour) setSunTime(h);
  hourUI();
}

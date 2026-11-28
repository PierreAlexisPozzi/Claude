// @ts-nocheck — module T14, dans le style des modules du jeu
/* T14 : téléphone du joueur, sur les plaques du HUD (colonne de gauche, sous le suivi de mission ; placé par
   stackHud, sans chevauchement). Il reçoit les appels des commerçants (suite d'une mission en chaîne) et, après un
   échec, propose de relancer la mission à l'étape ratée. Touche P (ou toucher la plaque) : ouvrir / refermer ; il
   garde les 3 derniers messages. Caché tant qu'aucun message n'est arrivé : les états figés du HUD ne changent pas. */
import { $ } from './core';
import { stackHud } from './hud';

export const PHONE = { msgs: [], open: false, unread: 0, shownAt: 0 };
let seq = 0;

/** nouveau message : de qui, texte, actions [[libellé, fonction], …] ; ouvre la plaque */
export function phoneMsg(from, text, acts = []) {
  const m = { id: ++seq, from, text, acts, mission: null };
  PHONE.msgs.unshift(m); PHONE.msgs.length = Math.min(PHONE.msgs.length, 3);
  PHONE.unread++; phoneOpen(true); return m;
}
export function phoneOpen(v) {
  PHONE.open = v === undefined ? !PHONE.open : v;
  if (PHONE.open) PHONE.unread = 0;
  renderPhone();
}
/** retire les actions d'un message (déjà acceptée, devenue sans objet) */
export function phoneDone(pred) { for (const m of PHONE.msgs) if (pred(m)) m.acts = []; renderPhone(); }

export function renderPhone() {
  const el = $('phone'); if (!el) return;
  const m = PHONE.msgs[0];
  el.hidden = !PHONE.open || !m;
  if (!el.hidden) {
    $('phFrom').textContent = m.from; $('phText').textContent = m.text;
    $('phMore').textContent = PHONE.msgs.length > 1 ? PHONE.msgs.length - 1 + ' autre' + (PHONE.msgs.length > 2 ? 's' : '') + ' message' + (PHONE.msgs.length > 2 ? 's' : '') : '';
    const box = $('phActs'); box.innerHTML = '';
    for (const [label, fn] of m.acts) { const b = document.createElement('button'); b.type = 'button'; b.className = 'dbtn'; b.textContent = label; b.onclick = (e) => { e.stopPropagation(); m.acts = []; fn(); renderPhone(); }; box.appendChild(b); }
    const x = document.createElement('button'); x.type = 'button'; x.className = 'dbtn'; x.textContent = 'Fermer'; x.onclick = (e) => { e.stopPropagation(); phoneOpen(false); }; box.appendChild(x);
  }
  stackHud();
}

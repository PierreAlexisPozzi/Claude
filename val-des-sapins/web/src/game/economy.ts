// @ts-nocheck — même style que les modules du jeu (typage progressif).
/* T9 : économie. Argent gagné en jouant (missions, médailles, défis), boutiques des commerçants (location et achat de
   skis, tenues, nourriture, souvenirs), forfaits vendus par les conducteurs de remontées.

   Sauvegarde : clé `valdessapins.economy`, à part du carnet de rider (l'ancienne version, qui réécrit le carnet entier,
   ne peut pas l'effacer). Le registre `paid` retient ce qui a déjà été versé (missions par identifiant, médaille par
   piste, palier par défi) : `settle()` ne verse que la différence, au premier démarrage (gains passés) comme en jeu.
   Pas de double paiement après un import, une remise à zéro des défis ou la reprise d'une écriture de l'ancienne
   version. Prix et montants : ceux du jeu, fictifs.

   Matériel de série : exactement les réglages d'avant T9 (skis twin-tip double rocker, casque, veste rouge) : la
   simulation, le robot et le slalom ne changent pas tant que le joueur n'équipe rien d'autre. Aucun tirage aléatoire ;
   l'énergie et les locations suivent l'horloge du jeu (pas Date.now). */
import { STORE } from '../storage/store';
import { KEYS, PREFIX, SCHEMA_VERSION } from '../storage/types';
import { $, fmt } from './core';
import { toast } from './hud';
import { playerHuman, setGear } from './humans';
import { SKI } from './pistes';
import { RIDER } from './progression';

export const REWARDS = { starter: 50, mission: 60, medal: [10, 30, 70], defi: [15, 45, 105] };   // médaille / défi : cumul par palier

/* ---- catalogue ---- */
const SKIS = {
  'ski-serie': { name: 'Twin-tip double rocker', pivot: 1.3, float: 0.72, grip: 0.93 },   // = SKI d'avant T9
  'ski-carving': { name: 'Carving, cambre classique', pivot: 1.0, float: 0.95, grip: 1.06 },
  'ski-allmountain': { name: 'All-mountain polyvalent', pivot: 1.15, float: 0.8, grip: 1.0 },
  'ski-freeride': { name: 'Freeride large, rocker', pivot: 1.35, float: 0.56, grip: 0.9 },
};
export const ITEMS = [
  // location de skis (Lucie)
  { id: 'ski-serie', shop: 'lucie', cat: 'skis', name: 'Twin-tip double rocker', desc: 'Les skis de série : joueurs en park, corrects partout.', free: true },
  { id: 'ski-carving', shop: 'lucie', cat: 'skis', name: 'Skis carving', desc: 'Accrochent sur la neige damée et glacée, flottent moins en poudreuse.', rent: 18, buy: 240 },
  { id: 'ski-allmountain', shop: 'lucie', cat: 'skis', name: 'Skis all-mountain', desc: 'Un peu plus d\'accroche que les skis de série, un peu moins de flottaison.', rent: 16, buy: 210 },
  { id: 'ski-freeride', shop: 'lucie', cat: 'skis', name: 'Skis freeride larges', desc: 'Flottent en poudreuse, pivotent facilement ; moins d\'accroche sur la glace.', rent: 22, buy: 320 },
  // magasin de sport (Yanis)
  { id: 'veste-serie', shop: 'yanis', cat: 'veste', name: 'Veste rouge', desc: 'La veste de série.', color: '#c7302a', free: true },
  { id: 'veste-glacier', shop: 'yanis', cat: 'veste', name: 'Veste bleu glacier', desc: 'Doudoune freeride, bleu clair.', color: '#4f9fd6', buy: 90 },
  { id: 'veste-sapin', shop: 'yanis', cat: 'veste', name: 'Veste vert sapin', desc: 'Doudoune freeride, vert profond.', color: '#2f6b45', buy: 90 },
  { id: 'veste-moutarde', shop: 'yanis', cat: 'veste', name: 'Veste moutarde', desc: 'Doudoune freeride, jaune moutarde.', color: '#d9a52b', buy: 110 },
  { id: 'veste-nuit', shop: 'yanis', cat: 'veste', name: 'Veste bleu nuit', desc: 'Doudoune freeride, bleu presque noir.', color: '#1f2a44', buy: 120 },
  { id: 'veste-corail', shop: 'yanis', cat: 'veste', name: 'Veste corail', desc: 'Doudoune freeride, orange rosé.', color: '#e8705a', buy: 110 },
  { id: 'casque-serie', shop: 'yanis', cat: 'tete', name: 'Casque et masque', desc: 'L\'équipement de série.', gear: 'helmet', free: true },
  { id: 'bonnet', shop: 'yanis', cat: 'tete', name: 'Bonnet à pompon', desc: 'Pour les journées douces (le casque reste conseillé).', gear: 'beanie', buy: 25 },
  // restaurants et commerces de bouche : de l'énergie, qui donne plus d'XP pendant un temps de jeu
  { id: 'fondue', shop: 'henri', cat: 'repas', name: 'Fondue savoyarde', desc: 'Trois fromages : +15 % d\'XP pendant 10 min de jeu.', buy: 24, energy: [15, 600] },
  { id: 'chocolat', shop: 'henri', cat: 'repas', name: 'Chocolat chaud', desc: '+5 % d\'XP pendant 3 min de jeu.', buy: 4, energy: [5, 180] },
  { id: 'croissant', shop: 'sophie', cat: 'repas', name: 'Croissant', desc: '+5 % d\'XP pendant 3 min de jeu.', buy: 2, energy: [5, 180] },
  { id: 'pain-noix', shop: 'sophie', cat: 'repas', name: 'Pain aux noix', desc: '+8 % d\'XP pendant 5 min de jeu.', buy: 5, energy: [8, 300] },
  { id: 'barre', shop: 'marco', cat: 'repas', name: 'Barre de céréales', desc: '+6 % d\'XP pendant 4 min de jeu.', buy: 3, energy: [6, 240] },
  { id: 'diots', shop: 'paul', cat: 'repas', name: 'Diots au vin blanc', desc: '+10 % d\'XP pendant 6 min de jeu.', buy: 9, energy: [10, 360] },
  { id: 'beaufort', shop: 'jeanne', cat: 'repas', name: 'Part de beaufort', desc: '+10 % d\'XP pendant 6 min de jeu.', buy: 7, energy: [10, 360] },
  // souvenirs (Mireille) : une collection, visible dans le carnet
  { id: 'carte', shop: 'mireille', cat: 'souvenir', name: 'Carte postale du domaine', desc: 'Pour la collection.', buy: 2 },
  { id: 'magnet', shop: 'mireille', cat: 'souvenir', name: 'Magnet chamois', desc: 'Pour la collection.', buy: 4 },
  { id: 'cloche', shop: 'mireille', cat: 'souvenir', name: 'Cloche de vache miniature', desc: 'Pour la collection.', buy: 15 },
  { id: 'peluche', shop: 'mireille', cat: 'souvenir', name: 'Chamois en peluche', desc: 'Pour la collection.', buy: 19 },
  // forfaits (conducteurs de remontées) : ouvrent les remontées encore verrouillées par le niveau
  { id: 'forfait-jour', shop: 'lift', cat: 'forfait', name: 'Forfait journée', desc: 'Toutes les remontées du secteur ouvertes, pour cette session.', buy: 45 },
  { id: 'forfait-saison', shop: 'lift', cat: 'forfait', name: 'Forfait saison', desc: 'Toutes les remontées du secteur ouvertes, pour toujours.', buy: 390 },
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const CAT_LABEL = { skis: 'Skis', veste: 'Vestes', tete: 'Casque ou bonnet', repas: 'À manger', souvenir: 'Souvenirs', forfait: 'Forfaits' };
export const SHOP_OF = id => ITEMS.some(i => i.shop === id) ? id : null;

/* ---- état ---- */
export let ECO = null;
/** session seulement (jamais sauvegardé) : locations, forfait journée, énergie */
export const ECO_RUN = { rented: new Set(), dayPass: false, buff: null };
const fresh = () => ({ v: 1, money: 0, earned: 0, spent: 0, paid: { starter: false, missions: {}, medals: {}, defis: {} }, owned: ['ski-serie', 'veste-serie', 'casque-serie'], equipped: { skis: 'ski-serie', veste: 'veste-serie', tete: 'casque-serie' }, season: false, collection: [], log: [] });

export function eco() { if (!ECO) loadEco(); return ECO; }

function loadEco() {
  let s = null;
  try { s = JSON.parse(STORE.getItem(KEYS.economy) || 'null'); } catch (e) { s = null; }
  const f = fresh();
  ECO = Object.assign(f, s && typeof s === 'object' ? s : {});
  ECO.paid = Object.assign(fresh().paid, ECO.paid || {});
  for (const k of ['missions', 'medals', 'defis']) ECO.paid[k] = Object.assign({}, ECO.paid[k] || {});
  for (const id of fresh().owned) if (!ECO.owned.includes(id)) ECO.owned.push(id);
  ECO.equipped = Object.assign(fresh().equipped, ECO.equipped || {});
  for (const [cat, id] of Object.entries(ECO.equipped)) if (!ITEM[id] || !ECO.owned.includes(id)) ECO.equipped[cat] = fresh().equipped[cat];   // une location ne survit pas à la session
  const got = settle(true);
  if (!s || got.length) saveEco();
  applyGear();
}

export function saveEco() { try { STORE.setItem(KEYS.economy, JSON.stringify(ECO)); } catch (e) { /* stockage bloqué : la partie continue */ } }

function note(m, why) { ECO.log.unshift({ m, why }); if (ECO.log.length > 40) ECO.log.length = 40; }
function credit(out, m, why) { if (m <= 0) return; ECO.money += m; ECO.earned += m; note(m, why); out.push([m, why]); }

/** Verse ce qui est gagné et pas encore payé (idempotent). */
export function settle(silent) {
  const E = ECO, P = E.paid, out = [], R = RIDER;
  if (!P.starter) { P.starter = true; credit(out, REWARDS.starter, 'Argent de poche du départ'); }
  for (const [id, st] of Object.entries(R.missions || {})) if (st === 'done' && !P.missions[id]) { P.missions[id] = true; credit(out, REWARDS.mission, 'Mission terminée'); }
  for (const [name, r] of Object.entries(R.runs || {})) {
    const t = r && typeof r.medal === 'number' ? Math.min(2, r.medal) : -1, had = P.medals[name] ?? -1;
    if (t > had) { credit(out, REWARDS.medal[t] - (had >= 0 ? REWARDS.medal[had] : 0), ['Médaille de bronze', 'Médaille d\'argent', 'Médaille d\'or'][t] + ' · ' + name); P.medals[name] = t; }
  }
  for (const [id, n0] of Object.entries(R.tiers || {})) {
    const n = Math.min(3, n0 | 0), had = P.defis[id] || 0;
    if (n > had) { credit(out, REWARDS.defi[n - 1] - (had ? REWARDS.defi[had - 1] : 0), 'Défi · palier ' + n); P.defis[id] = n; }
  }
  if (!silent) for (const [m, why] of out) toast('+' + m + ' €', why, 'go');
  return out;
}
/** appelé à chaque sauvegarde du carnet */
export function settleLive() { if (!ECO) return; if (settle(false).length) saveEco(); }

/* ---- matériel ---- */
export function applyGear() {
  const E = ECO; if (!E) return;
  const s = SKIS[E.equipped.skis] || SKIS['ski-serie'];
  SKI.name = s.name; SKI.pivot = s.pivot; SKI.float = s.float; SKI.grip = s.grip;
  const H = playerHuman;
  if (H) {
    const v = ITEM[E.equipped.veste]; if (v && v.color && H.U.uJacket) H.U.uJacket.value.set(v.color);
    const t = ITEM[E.equipped.tete]; if (t && t.gear) setGear(H, t.gear);
  }
}
const usable = id => ECO.owned.includes(id) || ECO_RUN.rented.has(id);

export function equip(id) {
  const it = ITEM[id]; if (!it || !['skis', 'veste', 'tete'].includes(it.cat) || !usable(id)) return false;
  ECO.equipped[it.cat] = id; applyGear(); saveEco(); return true;
}

/** Achat (mode 'buy') ou location pour la session ('rent'). Renvoie { ok, why }. */
export function purchase(id, mode = 'buy') {
  eco(); const it = ITEM[id];
  if (!it || it.free) return { ok: false, why: 'Rien à payer' };
  const price = mode === 'rent' ? it.rent : it.buy;
  if (!price) return { ok: false, why: 'Indisponible' };
  if (mode === 'buy' && ['skis', 'veste', 'tete'].includes(it.cat) && ECO.owned.includes(id)) return { ok: false, why: 'Déjà à toi' };
  if (it.cat === 'forfait' && (ECO.season || (id === 'forfait-jour' && ECO_RUN.dayPass))) return { ok: false, why: 'Forfait déjà valable' };
  if (ECO.money < price) return { ok: false, why: 'Il te manque ' + (price - ECO.money) + ' €' };
  ECO.money -= price; ECO.spent += price; note(-price, (mode === 'rent' ? 'Location · ' : '') + it.name);
  if (['skis', 'veste', 'tete'].includes(it.cat)) { if (mode === 'rent') ECO_RUN.rented.add(id); else ECO.owned.push(id); ECO.equipped[it.cat] = id; applyGear(); }
  else if (it.cat === 'repas') { const [pct, t] = it.energy; if (!ECO_RUN.buff || pct >= ECO_RUN.buff.pct) ECO_RUN.buff = { pct, t, name: it.name }; else ECO_RUN.buff.t = Math.max(ECO_RUN.buff.t, t); }
  else if (it.cat === 'souvenir') { if (!ECO.collection.includes(id)) ECO.collection.push(id); }
  else if (it.cat === 'forfait') { if (id === 'forfait-saison') ECO.season = true; else ECO_RUN.dayPass = true; }
  saveEco();
  return { ok: true, why: it.name };
}

export function hasPass() { return !!(eco().season || ECO_RUN.dayPass); }
/** multiplicateur d'XP de l'énergie (1 sans repas en cours : l'XP reste exactement la même) */
export function xpFactor() { return ECO_RUN.buff ? 1 + ECO_RUN.buff.pct / 100 : 1; }
/** horloge du jeu */
export function ecoStep(dt) {
  const b = ECO_RUN.buff; if (!b) return;
  b.t -= dt; if (b.t <= 0) { ECO_RUN.buff = null; toast('Énergie épuisée', 'Un repas en station redonne de l\'énergie', ''); }
}

/* ---- sauvegarde : export, import, restauration ---- */
export function exportSave() {
  const keys = {};
  for (const k of STORE.keys().sort()) if (k.startsWith(PREFIX) && k !== KEYS.schema && k !== KEYS.backup) keys[k] = STORE.getItem(k);
  return JSON.stringify({ format: 'val-des-sapins/sauvegarde', schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), keys }, null, 1);
}
/** Vérifie un fichier exporté ; renvoie ses clés ou lève une erreur lisible. */
export function parseSave(text) {
  let d; try { d = JSON.parse(text); } catch (e) { throw new Error('Ce fichier n\'est pas une sauvegarde (JSON illisible).'); }
  if (!d || d.format !== 'val-des-sapins/sauvegarde' || typeof d.keys !== 'object') throw new Error('Ce fichier n\'est pas une sauvegarde de Val des Sapins.');
  if (d.schema > SCHEMA_VERSION) throw new Error('Sauvegarde d\'une version plus récente du jeu.');
  for (const [k, v] of Object.entries(d.keys)) {
    if (!k.startsWith(PREFIX) || typeof v !== 'string' || k === KEYS.schema || k === KEYS.backup) throw new Error('Clé inattendue : ' + k);
    if (k !== KEYS.quality) JSON.parse(v);   // chaque valeur (hors préréglage d'image) est du JSON valide
  }
  if (d.keys[KEYS.rider] && typeof JSON.parse(d.keys[KEYS.rider]).xp !== 'number') throw new Error('Carnet de rider illisible.');
  return d.keys;
}
/** Remplace la sauvegarde ; une seule copie de secours (la précédente), restaurable. Le jeu se recharge ensuite. */
export async function importSave(text, reload = true) {
  const keys = parseSave(text);
  const cur = JSON.parse(exportSave()).keys;
  STORE.setItem(KEYS.backup, JSON.stringify({ at: new Date().toISOString(), keys: cur }));
  for (const k of Object.keys(cur)) if (!(k in keys)) STORE.removeItem(k);
  for (const [k, v] of Object.entries(keys)) STORE.setItem(k, v);
  await STORE.flush();
  if (reload) location.reload();
}
export function backupInfo() { try { const b = JSON.parse(STORE.getItem(KEYS.backup) || 'null'); return b && b.keys ? b : null; } catch (e) { return null; } }
export async function restoreBackup(reload = true) {
  const b = backupInfo(); if (!b) return false;
  await importSave(JSON.stringify({ format: 'val-des-sapins/sauvegarde', schema: SCHEMA_VERSION, keys: b.keys }), reload);
  return true;
}

/* ---- boutique (panneau #shop) ---- */
let shopWho = null;
export let shopOpen = false;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function openShop(d) {
  eco(); shopWho = d; shopOpen = true;
  $('shopTitle').textContent = d.lift ? 'Caisse des remontées' : d.role;
  $('shopSub').textContent = d.name + (d.lift ? ' · ' + d.lift : '');
  renderShop(''); $('shop').hidden = false;
  const f = $('shopBody').querySelector('button:not([disabled])') || $('shopClose'); f && f.focus();
}
export function closeShop() { shopOpen = false; shopWho = null; $('shop').hidden = true; }

export function renderShop(msg) {
  const d = shopWho; if (!d) return;
  const key = d.lift ? 'lift' : d.id, list = ITEMS.filter(i => i.shop === key);
  $('shopMoney').textContent = fmt(ECO.money);
  let h = msg ? '<p class="shopmsg">' + esc(msg) + '</p>' : '', cat = '';
  for (const it of list) {
    if (it.cat !== cat) { cat = it.cat; h += '<h4>' + CAT_LABEL[cat] + '</h4>'; }
    const own = ECO.owned.includes(it.id), rented = ECO_RUN.rented.has(it.id), on = ECO.equipped[it.cat] === it.id;
    const btn = (act, label, dis) => '<button type="button" class="dbtn' + (dis ? '' : ' main') + '" data-act="' + act + '" data-id="' + it.id + '"' + (dis ? ' disabled' : '') + '>' + label + '</button>';
    let acts = '';
    if (['skis', 'veste', 'tete'].includes(it.cat)) {
      if (own || rented) acts += on ? '<span class="chip ok">Équipé</span>' : btn('equip', 'Équiper');
      if (!own && it.rent && !rented) acts += btn('rent', 'Louer · ' + it.rent + ' €', ECO.money < it.rent);
      if (!own && it.buy) acts += btn('buy', 'Acheter · ' + it.buy + ' €', ECO.money < it.buy);
      if (rented && !own) acts += '<span class="chip">Loué</span>';
    } else if (it.cat === 'forfait') {
      const valid = ECO.season || (it.id === 'forfait-jour' && ECO_RUN.dayPass);
      acts += valid ? '<span class="chip ok">Valable</span>' : btn('buy', 'Acheter · ' + it.buy + ' €', ECO.money < it.buy);
    } else acts += (it.cat === 'souvenir' && ECO.collection.includes(it.id) ? '<span class="chip ok">Dans ta collection</span>' : '') + btn('buy', (it.cat === 'repas' ? 'Commander · ' : 'Acheter · ') + it.buy + ' €', ECO.money < it.buy);
    h += '<div class="mcard shopitem"><div class="mh"><b>' + esc(it.name) + '</b><span class="acts">' + acts + '</span></div><p class="sub">' + esc(it.desc) + '</p></div>';
  }
  if (ECO_RUN.buff) h += '<p class="sub">Énergie : +' + ECO_RUN.buff.pct + ' % d\'XP encore ' + Math.ceil(ECO_RUN.buff.t / 60) + ' min (' + esc(ECO_RUN.buff.name) + ').</p>';
  h += '<p class="sub">Prix du jeu, fictifs. Argent gagné en missions, médailles de chrono et paliers de défis.</p>';
  const body = $('shopBody'); body.innerHTML = h;
  body.querySelectorAll('button[data-act]').forEach(b => { b.onclick = () => {
    const id = b.dataset.id, act = b.dataset.act;
    if (act === 'equip') { equip(id); renderShop(ITEM[id].name + ' : équipé'); return; }
    const r = purchase(id, act === 'rent' ? 'rent' : 'buy');
    renderShop(r.ok ? (act === 'rent' ? 'Loué : ' : ITEM[id].cat === 'repas' ? 'Bon appétit : ' : 'Acheté : ') + r.why : r.why);
  }; });
}

/* ---- carnet, onglet « Achats » ---- */
export function journalEconomyHtml() {
  const E = eco(), it = id => ITEM[id] ? ITEM[id].name : id;
  const rows = [['Argent', fmt(E.money) + ' €'], ['Gagné depuis le début', fmt(E.earned) + ' €'], ['Dépensé', fmt(E.spent) + ' €'], ['Skis', it(E.equipped.skis)], ['Veste', it(E.equipped.veste)], ['Tête', it(E.equipped.tete)], ['Forfait', E.season ? 'Saison' : ECO_RUN.dayPass ? 'Journée' : 'Aucun (remontées selon le niveau)'], ['Énergie', ECO_RUN.buff ? '+' + ECO_RUN.buff.pct + ' % d\'XP, ' + Math.ceil(ECO_RUN.buff.t / 60) + ' min' : '—'], ['Collection', E.collection.length + ' / ' + ITEMS.filter(i => i.cat === 'souvenir').length]];
  let h = '<div class="stats">' + rows.map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v) + '</b></div>').join('') + '</div>';
  h += '<h4>Derniers mouvements</h4>' + (E.log.length ? '<div class="stats">' + E.log.slice(0, 8).map(l => '<div><span>' + esc(l.why) + '</span><b style="color:' + (l.m > 0 ? 'var(--ok)' : 'var(--ink)') + '">' + (l.m > 0 ? '+' : '') + l.m + ' €</b></div>').join('') + '</div>' : '<p class="sub">Aucun pour l\'instant.</p>');
  const b = backupInfo();
  h += '<h4>Sauvegarde</h4><p class="sub">Exporte ta progression (carnet, fantômes, achats, réglages) dans un fichier, pour la garder ou la reprendre sur un autre appareil. L\'import remplace la sauvegarde actuelle, après en avoir gardé une copie.</p>'
    + '<div class="acts saveacts"><button type="button" class="dbtn main" id="saveExport">Exporter</button><button type="button" class="dbtn" id="saveImport">Importer…</button>' + (b ? '<button type="button" class="dbtn" id="saveRestore">Revenir à la copie du ' + esc(new Date(b.at).toLocaleString('fr-FR')) + '</button>' : '') + '</div><p class="sub" id="saveMsg"></p>';
  return h;
}
export function wireJournalEconomy() {
  const ex = document.getElementById('saveExport'), im = document.getElementById('saveImport'), rs = document.getElementById('saveRestore'), msg = document.getElementById('saveMsg');
  if (ex) ex.onclick = () => {
    const blob = new Blob([exportSave()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'val-des-sapins-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    if (msg) msg.textContent = 'Fichier enregistré dans tes téléchargements.';
  };
  if (im) im.onclick = () => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/json,.json';
    f.onchange = async () => { const file = f.files && f.files[0]; if (!file) return; try { parseSave(await file.text()); if (confirm('Remplacer ta sauvegarde actuelle par celle du fichier ? Une copie de l\'actuelle est gardée.')) await importSave(await file.text()); } catch (e) { if (msg) msg.textContent = e.message; } };
    f.click();
  };
  if (rs) rs.onclick = async () => { if (confirm('Revenir à la copie gardée avant le dernier import ?')) await restoreBackup(); };
}

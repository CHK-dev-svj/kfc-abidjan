// Version de démonstration : le « serveur » tourne dans le navigateur, avec les mêmes règles que server/index.mjs.
// Tout reste sur l'appareil (localStorage). Seuls les points du trajet partent vers le service d'itinéraire.
import { RESTAURANTS, FRAIS, PAIEMENTS, PREPARATION_MIN, SUR_PLACE, PLATS } from '../../server/config.mjs';
import { devis } from '../../server/geo.mjs';
import * as R from '../../server/regles.mjs';

export const CODES = { gerant: '111111' };
const CLE = 'kfc.demo', bus = new EventTarget();
const vide = () => ({ n: 0, clients: [], sessions: [], commandes: [], tables: [], carte: {}, mesures: [], ouvert: true, equipe: {}, livreurs: [] });
const lire = () => { try { const e = { ...vide(), ...JSON.parse(localStorage.getItem(CLE)) }; e.commandes = e.commandes.filter((c) => !['cuisine', 'prete'].includes(c.statut)); return e; } catch { return vide(); } };
const changer = (f) => { const e = lire(), r = f(e); e.commandes = e.commandes.slice(-25); e.tables = e.tables.slice(-40); localStorage.setItem(CLE, JSON.stringify(e)); bus.dispatchEvent(new Event('maj')); return r; };
const hasard = (n, base = 36) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => (x % base).toString(base)).join('');
const refus = R.refuser;

const plats = (e) => R.appliquerCarte((id) => e.carte[id]);
const prises = (e, id) => e.tables.filter((t) => t.restaurant_id === id && ['confirmee', 'arrivee'].includes(t.statut));
const livreur = (e, id) => e.livreurs.find((l) => l.id === id);
const commande = (e, t) => e.commandes.find((c) => c.token === t) || refus(404, 'Commande introuvable sur cet appareil. En démonstration, chaque téléphone garde ses propres commandes.');
const table = (e, t) => e.tables.find((x) => x.token === t) || refus(404, 'Réservation introuvable sur cet appareil.');
const vueClient = (e, c) => ({ ...R.vueCommande(c, livreur(e, c.livreur_id)), prenom: c.prenom, offres: !!e.clients.find((x) => x.id === c.client_id)?.offres, messages: c.messages || [] });
const ecrire = (c, de, v) => { if (!R.EN_COURS.includes(c.statut)) refus(409, 'La discussion est ouverte pendant la livraison seulement.', 'message'); const texte = R.messageValide(v); (c.messages ??= []).push({ id: (c.messages.at(-1)?.id || 0) + 1, de, texte, le: Date.now() }); return { ok: true }; };
const vueTable = (t) => ({ ...R.vueReservation(t), code: t.code });
const session = (e, role) => (e.equipe[role] && (role !== 'livreur' || livreur(e, e.equipe.livreur)) ? { role, livreur_id: role === 'livreur' ? e.equipe.livreur : null } : refus(401, 'Connectez-vous.'));
const etape = (c, statut) => { c.statut = statut; c.histo.push({ statut, le: Date.now() }); };
function etatEquipe(e, s) {
  const l = s.role !== 'livreur' ? [] : e.commandes.filter((c) => c.cree > Date.now() - 864e5 && (c.statut === 'nouvelle' || (c.livreur_id === s.livreur_id && R.EN_COURS.includes(c.statut))));
  return {
    role: s.role, demo: true, ouvert: e.ouvert, moi: livreur(e, s.livreur_id),
    commandes: l.map((c) => { const v = R.vueCommande(c, livreur(e, c.livreur_id)); if (c.livreur_id === s.livreur_id) return { ...v, prenom: c.prenom, tel: c.tel, messages: c.messages || [] }; const { repere, note, lat, lng, trajet, ...libre } = v; return libre; }),
    ...(s.role === 'gerant' ? { livreurs: e.livreurs, inscrits: { n: e.clients.length, o: e.clients.filter((c) => c.offres).length }, tables: e.tables.filter((t) => t.debut > Date.now() - 432e5).sort((a, b) => a.debut - b.debut).map((t) => ({ ...vueTable(t), tel: t.tel })) } : {}),
  };
}

const routes = {
  'GET carte': () => { const e = lire(), p = plats(e); return { plats: p, formules: R.calculerFormules(p), surPlace: SUR_PLACE, restaurants: RESTAURANTS, frais: FRAIS, ouvert: e.ouvert, demo: true }; },
  'GET formulaire': () => ({ sceau: 'demo' }),
  'POST mesure': ({ nom }) => { if (!R.mesureValide(nom)) refus(400, 'Mesure inconnue.'); return changer((e) => { const jour = new Date().toISOString().slice(0, 10), l = e.mesures.find((x) => x.jour === jour && x.nom === nom); if (l) l.n++; else e.mesures.push({ jour, nom, n: 1 }); return { ok: true }; }); },
  'GET equipe/audience': (b, _, q, role) => { const e = lire(); session(e, role); return { lignes: e.mesures }; },
  'POST optin': (b) => changer((e) => {
    if (b.site_web) refus(400, 'Envoi refusé.'); const prenom = R.prenomValide(b.prenom), tel = R.telephone(b.tel);
    let c = e.clients.find((x) => x.tel === tel); if (!c) e.clients.push(c = { id: ++e.n, prenom, tel, offres: false, cree: Date.now() });
    if (b.offres === true && !c.offres) { c.offres = true; c.offres_le = Date.now(); }
    const jeton = hasard(24); e.sessions.push({ jeton, client: c.id, prenom }); return { jeton, prenom, tel };
  }),
  'POST devis': async (b) => { const d = await devis(R.position(b)); return { restaurant: d.restaurant, servi: d.servi, frais: d.frais, distance: d.trajet.distance, trajet: d.trajet.points, minutes: Math.ceil(d.trajet.duree / 60) + PREPARATION_MIN }; },
  'POST commandes': async (b) => {
    const e = lire(), s = e.sessions.find((x) => x.jeton === b.jeton), c = e.clients.find((x) => x.id === s?.client);
    if (!e.ouvert) refus(409, 'Les commandes sont en pause. Réessayez dans quelques minutes.'); if (!c) refus(401, 'Inscrivez-vous pour commander.', 'optin');
    const deja = e.commandes.find((x) => x.cle === b.cle); if (deja) return { token: deja.token };
    const lignes = R.verifierLignes(b.lignes, plats(e)), pos = R.position(b), repere = R.sansLien(b.repere, 200, 'repere');
    if (repere.length < 4) refus(400, 'Donnez un repère au livreur : immeuble, pharmacie, portail…', 'repere'); if (!PAIEMENTS.includes(b.paiement)) refus(400, 'Choisissez un moyen de paiement.', 'paiement');
    const d = await devis(pos); if (!d.servi) refus(409, 'Cette adresse est hors de notre zone de livraison.', 'lieu');
    const sous_total = lignes.reduce((t, l) => t + l.prix * l.qte, 0), total = sous_total + d.frais, token = hasard(24), t = Date.now();
    changer((x) => x.commandes.push({ id: ++x.n, token, cle: b.cle, client_id: c.id, prenom: s.prenom, tel: c.tel, statut: 'nouvelle', lignes, sous_total, frais: d.frais, total, paiement: b.paiement, monnaie: R.monnaieValide(b, total), ...pos, repere, note: R.sansLien(b.note, 200, 'note'), restaurant_id: d.restaurant.id, trajet: d.trajet.points, distance: d.trajet.distance, duree: d.trajet.duree, code: hasard(4, 10), essais: 0, livreur_id: null, histo: [{ statut: 'nouvelle', le: t }], cree: t }));
    return { token };
  },
  'GET commandes/:t': (b, [t]) => { const e = lire(); return vueClient(e, commande(e, t)); },
  'POST commandes/:t/annuler': (b, [t]) => changer((e) => { const c = commande(e, t); if (c.statut !== 'nouvelle') refus(409, 'Un livreur a déjà pris votre commande. Écrivez-lui.'); etape(c, 'annulee'); return vueClient(e, c); }),
  'POST commandes/:t/messages': (b, [t]) => changer((e) => ecrire(commande(e, t), 'client', b.texte)),
  'POST equipe/commandes/:t/messages': (b, [id], q, role) => changer((e) => { const s = session(e, role), c = e.commandes.find((x) => x.id === +id && x.livreur_id === s.livreur_id) || refus(403, 'Cette course n’est pas la vôtre.'); return ecrire(c, 'livreur', b.texte); }),
  'POST commandes/:t/stop-offres': (b, [t]) => changer((e) => { e.clients.find((x) => x.id === commande(e, t).client_id).offres = false; return { ok: true }; }),
  'GET reservations/creneaux': (b, _, q) => { if (!R.resto(q.get('restaurant'))) refus(400, 'Choisissez un restaurant.', 'restaurant'); return { creneaux: R.calculerCreneaux(prises(lire(), q.get('restaurant')), q.get('date') || '') }; },
  'POST reservations': (b) => changer((e) => {
    const s = e.sessions.find((x) => x.jeton === b.jeton), c = e.clients.find((x) => x.id === s?.client), t = Date.now(); if (!c) refus(401, 'Créez votre compte pour réserver.', 'optin');
    const deja = e.tables.find((x) => x.cle === b.cle); if (deja) return { token: deja.token };
    const { r, n, choisies } = R.verifierReservation(b, (id) => R.calculerCreneaux(prises(e, id), R.texte(b.date, 10), t), R.calculerFormules(plats(e)));
    if (e.tables.filter((x) => x.client_id === c.id && x.statut === 'confirmee' && x.debut > t).length >= SUR_PLACE.parNumero) refus(409, `Ce numéro a déjà ${SUR_PLACE.parNumero} réservations à venir. Annulez-en une pour continuer.`);
    const token = hasard(24); e.tables.push({ id: ++e.n, token, cle: b.cle, client_id: c.id, prenom: s.prenom, tel: c.tel, statut: 'confirmee', restaurant_id: r.id, debut: R.instant(b.date, b.heure), personnes: n, formules: choisies, total: choisies.reduce((x, y) => x + y.prix * y.qte, 0), placement: b.placement, note: R.sansLien(b.note, 200, 'note'), code: hasard(4, 10), cree: t }); return { token };
  }),
  'GET reservations/:t': (b, [t]) => vueTable(table(lire(), t)),
  'POST reservations/:t/annuler': (b, [t]) => changer((e) => { const r = table(e, t); if (r.statut !== 'confirmee' || r.debut < Date.now()) refus(409, 'Cette réservation ne peut plus être annulée ici. Voyez avec le restaurant.'); r.statut = 'annulee'; return vueTable(r); }),
  'POST equipe/connexion': (b) => changer((e) => { const role = Object.keys(CODES).find((r) => CODES[r] === R.texte(b.code, 20)); if (!role) refus(401, `Code incorrect. En démonstration : ${CODES.gerant}.`, 'code'); e.equipe[role] = true; return { role }; }),
  'POST equipe/deconnexion': (b, _, q, role) => changer((e) => { delete e.equipe[role]; return { ok: true }; }),
  'POST livreur/entrer': (b) => changer((e) => { const s = e.sessions.find((x) => x.jeton === b.jeton), c = e.clients.find((x) => x.id === s?.client); if (!c) refus(401, 'Entrez votre prénom et votre numéro pour commencer.', 'optin'); const id = `d${c.id}`; let l = livreur(e, id); if (!l) e.livreurs.push(l = { id, nom: s.prenom, tel: '', valide: 1, demande: Date.now(), lat: null, lng: null, vu: null }); if (!l.valide) refus(403, 'Votre demande est envoyée au restaurant. Revenez ici quand il vous a validé.', 'attente'); l.actif = 1; e.equipe.livreur = id; return { ok: true }; }),
  'POST livreur/sortir': () => changer((e) => { const l = livreur(e, e.equipe.livreur); if (l) l.actif = 0; delete e.equipe.livreur; return { ok: true }; }),
  'POST equipe/livreurs/:t': (b, [id]) => changer((e) => { session(e, 'gerant'); const l = livreur(e, id) || refus(404, 'Livreur introuvable.'); l.valide = b.valide === true ? 1 : 0; if (!l.valide) { l.actif = 0; if (e.equipe.livreur === id) delete e.equipe.livreur; } return { ok: true }; }),
  'GET equipe/etat': (b, _, q, role) => { const e = lire(); return etatEquipe(e, session(e, role)); },
  'POST equipe/commandes/:t/etape': (b, [id], q, role) => changer((e) => {
    const s = session(e, role), c = e.commandes.find((x) => x.id === +id) || refus(404, 'Commande introuvable.');
    if (b.vers === 'prise') { if (e.commandes.some((x) => x.livreur_id === s.livreur_id && R.EN_COURS.includes(x.statut))) refus(409, 'Terminez d’abord votre course.'); if (c.livreur_id || c.statut !== 'nouvelle') refus(409, 'Un autre livreur vient de prendre cette course.'); c.livreur_id = s.livreur_id; return etape(c, 'prise'); }
    if (c.livreur_id !== s.livreur_id) refus(403, 'Cette course n’est pas la vôtre.');
    if (b.vers === 'rendre') { if (c.statut !== 'prise') refus(409, 'La commande est déjà avec vous : livrez-la.'); c.livreur_id = null; c.messages = []; return etape(c, 'nouvelle'); }
    if (b.vers === 'route') { if (c.statut !== 'prise') refus(409, 'Cette commande a déjà changé d’étape.'); return etape(c, 'route'); }
    if (c.statut !== 'route') refus(409, 'Récupérez d’abord la commande.'); etape(c, 'livree');
  }),
  'POST livreur/position': (b) => changer((e) => { session(e, 'livreur'); Object.assign(livreur(e, e.equipe.livreur), R.position(b), { vu: Date.now() }); return { ok: true }; }),
  'POST livreur/service': (b) => changer((e) => { session(e, 'livreur'); livreur(e, e.equipe.livreur).actif = b.actif ? 1 : 0; return { ok: true }; }),
  'POST equipe/ouvert': (b) => changer((e) => { session(e, 'gerant'); e.ouvert = !!b.ouvert; return { ok: true }; }),
  'POST equipe/carte/:t': (b, [id]) => changer((e) => {
    session(e, 'gerant'); const p = PLATS.find((x) => x.id === id) || refus(404, 'Plat introuvable.'), m = e.carte[id] || { prix: {}, dispo: true };
    for (const c of p.choix) if (b.prix && c.id in b.prix) { const n = Number(b.prix[c.id]); if (!Number.isInteger(n) || n < 100 || n > 200000) refus(400, 'Entrez un prix entre 100 et 200 000 FCFA.', 'prix'); m.prix[c.id] = n; }
    if (typeof b.dispo === 'boolean') m.dispo = b.dispo; e.carte[id] = m; return { plats: plats(e) };
  }),
  'POST equipe/reservations/:t/etape': (b, [id]) => changer((e) => { session(e, 'gerant'); const r = e.tables.find((x) => x.id === +id) || refus(404, 'Réservation introuvable.'); if (!(R.ETAPES_TABLE[r.statut] || []).includes(b.vers)) refus(409, 'Cette réservation a déjà changé d’état.'); r.statut = b.vers; return {}; }),
};
const table_ = Object.entries(routes).map(([k, f]) => { const [m, c] = k.split(' '); return { m, f, re: new RegExp('^' + c.replace(/:t/g, '([\\w-]+)') + '$') }; });

export async function appeler(methode, chemin, donnees, role) {
  const [c, q] = chemin.split('?');
  for (const r of table_) { const m = r.m === methode && r.re.exec(c); if (m) return structuredClone(await r.f(donnees || {}, m.slice(1), new URLSearchParams(q), role) ?? {}); }
  refus(404, 'Page introuvable.');
}
// Temps réel : même onglet (bus) et autres onglets de l'appareil (storage).
export function ecouter(chemin, cb, role) {
  const source = chemin.replace(/\/flux$/, chemin.startsWith('equipe/') ? '/etat' : ''), pousser = () => appeler('GET', source, null, role).then(cb).catch(() => {});
  const autre = (e) => { if (e.key === CLE) pousser(); };
  bus.addEventListener('maj', pousser); addEventListener('storage', autre); const t = setInterval(pousser, 20000); pousser();
  return () => { bus.removeEventListener('maj', pousser); removeEventListener('storage', autre); clearInterval(t); };
}
export function csv() {
  const l = lire().clients.filter((c) => c.offres);
  return '\ufeff' + ['Prénom;Téléphone;Accord donné le', ...l.map((c) => `"${c.prenom.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}";"225 ${c.tel}";"${new Date(c.offres_le).toISOString()}"`)].join('\r\n');
}

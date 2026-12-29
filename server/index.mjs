import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db, jeton, chiffres, verifierCode, fichierCodes, reglage, regler, purger, finirEssai } from './db.mjs';
import { estConnue } from '../src/lib/entetes.js';
import { PLATS, RESTAURANTS, FRAIS, PAIEMENTS, PREPARATION_MIN, SUR_PLACE } from './config.mjs';
import { devis } from './geo.mjs';
import { Refus, refuser, resto, texte, position, telephone, instant, appliquerCarte, calculerFormules, calculerCreneaux, vueCommande, vueReservation, verifierLignes, verifierReservation, monnaieValide, EN_COURS, messageValide, ETAPES_TABLE, prenomValide, sansLien, mesureValide } from './regles.mjs';

const DEV = process.argv.includes('--dev');
const DEMO = DEV || process.env.DEMO === '1';
const PORT = Number(process.env.PORT || 5180);
const HOST = process.env.HOST || 'localhost';


// ---------- Limites d'appels ----------
const seaux = new Map();
// Derrière un serveur HTTPS (PROXY=1) : l'adresse donnée par Cloudflare si elle existe (cas de Render), sinon la dernière ajoutée.
const adresse = (req) => (process.env.PROXY === '1' && (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',').at(-1).trim())) || req.socket.remoteAddress;
// Les opérateurs mobiles partagent une adresse entre des milliers de clients :
// les limites par adresse sont larges, les limites serrées se comptent par compte (qui).
function limiter(req, nom, max, ms, qui = adresse(req)) {
  const cle = `${nom}:${qui}`, t = Date.now();
  const s = (seaux.get(cle) || []).filter((x) => t - x < ms);
  if (s.length >= max) refuser(429, 'Trop de tentatives. Patientez quelques minutes.');
  s.push(t); seaux.set(cle, s);
}
setInterval(() => { const t = Date.now(); for (const [k, s] of seaux) if (t - s.at(-1) > 9e5) seaux.delete(k); }, 3e5).unref();

// ---------- Anti-robots ----------
// Un sceau daté et signé accompagne chaque formulaire : ni trop rapide, ni périmé, ni réutilisé.
if (!reglage('secret')) regler('secret', jeton());
// SECRET vient des réglages de l'hébergeur s'il existe : les liens restent valables après un redémarrage.
const SECRET = (process.env.SECRET || '').trim() || reglage('secret'), utilises = new Map(), signer = (t) => createHmac('sha256', SECRET).update(t).digest('base64url');
const nouveauSceau = () => { const t = `${Date.now()}-${jeton().slice(0, 8)}`; return `${t}.${signer(t)}`; };
function verifierSceau(b) {
  if (b.site_web) refuser(400, 'Envoi refusé.');
  const [t = '', s = ''] = String(b.sceau || '').split('.'), bon = signer(t), age = Date.now() - parseInt(t, 10);
  if (s.length !== bon.length || !timingSafeEqual(Buffer.from(s), Buffer.from(bon)) || !(age < 432e5) || utilises.has(t)) refuser(400, 'La page est restée ouverte trop longtemps. Réessayez.', 'sceau');
  if (age < 1200) refuser(400, 'Un instant, puis réessayez.', 'sceau');
  return () => utilises.set(t, Date.now());
}
setInterval(() => { for (const [k, t] of utilises) if (Date.now() - t > 432e5) utilises.delete(k); }, 36e5).unref();
purger(); setInterval(() => purger(), 864e5).unref();

// ---------- Porte de la version de test ----------
// ACCES_TEST=mot-de-passe : tout le site est fermé, sauf aux personnes qui ont ce mot de passe.
const ACCES = (process.env.ACCES_TEST || '').trim(), PASSE = ACCES && signer(`acces:${ACCES}`);
const memeTexte = (a, b) => { const x = createHmac('sha256', SECRET).update(a).digest(), y = createHmac('sha256', SECRET).update(b).digest(); return timingSafeEqual(x, y); };
const porteOuverte = (req) => !ACCES || memeTexte(/(?:^|;\s*)acces=([\w-]+)/.exec(req.headers.cookie || '')?.[1] || '', PASSE);
const pagePorte = (faux) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Accès réservé</title><link rel="icon" href="/favicon.svg"><style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#e4002b;color:#fff;font:17px/1.5 system-ui,sans-serif}form{width:min(420px,100%);display:grid;gap:16px}h1{margin:0;font-size:2.2rem;line-height:1.05}p{margin:0}label{font-weight:600}input,button{width:100%;min-height:54px;border:0;border-radius:12px;font:inherit;padding:0 18px}input{background:#fff;color:#21080d}button{background:#3d0510;color:#fff;font-weight:650;cursor:pointer}:focus-visible{outline:3px solid #fff;outline-offset:3px}</style></head><body><form method="post" action="/acces"><h1>Version de test</h1><p>Ce site est en préparation. Entrez le mot de passe reçu de l’équipe.</p>${faux ? '<p role="alert"><b>Mot de passe incorrect.</b></p>' : ''}<label for="p">Mot de passe</label><input id="p" name="p" type="password" autocomplete="current-password" required autofocus><button>Entrer</button></form></body></html>`;
// Site en test (DEMO=1) : un bandeau l'annonce, et personne ne voit le numéro de téléphone d'un autre.
const TEST = process.env.DEMO === '1' && !ACCES;
if (!DEMO) finirEssai();
async function porte(req, res, pathname) {
  res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Cache-Control', 'no-store');
  if (pathname === '/acces' && req.method === 'POST') {
    limiter(req, 'acces', 20, 6e5); limiter(req, 'acces-tous', 300, 6e5, 'tous');
    let t = ''; for await (const m of req) { t += m; if (t.length > 2000) refuser(413, 'Demande trop longue.'); }
    if (memeTexte((new URLSearchParams(t).get('p') || '').trim(), ACCES)) { res.writeHead(303, { Location: '/', 'Set-Cookie': `acces=${PASSE}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.HTTPS === '1' ? '; Secure' : ''}` }).end(); return; }
    res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' }).end(pagePorte(true)); return;
  }
  if (pathname.startsWith('/api/')) refuser(401, 'Version de test : entrez d’abord le mot de passe.');
  res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' }).end(pagePorte(false));
}

// ---------- Carte ----------
function carte() {
  const mod = new Map(db.prepare('SELECT * FROM carte').all().map((c) => [c.plat_id, c]));
  return appliquerCarte((id) => { const m = mod.get(id); return m && { prix: JSON.parse(m.prix), dispo: !!m.dispo }; });
}
const ouvert = () => reglage('ouvert', '1') === '1';

const formules = () => calculerFormules(carte());

// ---------- Tables ----------
const prises = (restaurant) => db.prepare("SELECT debut, personnes FROM reservations WHERE restaurant_id=? AND debut>? AND statut IN ('confirmee','arrivee')").all(restaurant, Date.now() - 864e5);
const creneaux = (restaurant, date, t = Date.now()) => calculerCreneaux(prises(restaurant), date, t);

// ---------- Vues ----------
const livreur = (id) => { const l = id && db.prepare('SELECT id,nom,tel,actif,lat,lng,vu FROM livreurs WHERE id=?').get(id); return l ? { ...l, tel: TEST ? '' : l.tel } : null; };

function vueBase(c) {
  return vueCommande({ ...c, lignes: JSON.parse(c.lignes), trajet: JSON.parse(c.trajet), histo: JSON.parse(c.histo) }, livreur(c.livreur_id));
}
const messages = (id) => db.prepare('SELECT id, de, texte, le FROM messages WHERE commande_id=? ORDER BY id DESC LIMIT 80').all(id).reverse();
const vueClient = (c) => ({
  ...vueBase(c), prenom: c.prenom, messages: messages(c.id),
  offres: !!db.prepare('SELECT offres FROM clients WHERE id=?').get(c.client_id)?.offres,
});
const vueEquipe = (c) => ({ ...vueBase(c), prenom: c.prenom, tel: TEST ? '' : c.tel });

const vueTable = (r) => vueReservation({ ...r, formules: JSON.parse(r.formules) });
const vueTableClient = (r) => ({ ...vueTable(r), code: r.code });
const vueTableEquipe = (r) => ({ ...vueTable(r), code: r.code, tel: r.tel });

// Un livreur voit les courses libres, puis la sienne. Le nom, le numéro et la discussion n'apparaissent qu'une fois la course prise.
function commandesPour(s) {
  if (s.role !== 'livreur') return [];
  return db.prepare("SELECT * FROM commandes WHERE cree>? AND (statut='nouvelle' OR (livreur_id=? AND statut IN ('prise','route'))) ORDER BY cree LIMIT 60").all(Date.now() - 24 * 3600e3, s.livreur_id).map((c) => {
    if (c.livreur_id === s.livreur_id) return { ...vueEquipe(c), messages: messages(c.id) };
    const { repere, note, lat, lng, trajet, ...v } = vueBase(c); return v;
  });
}
const etatEquipe = (s) => ({
  commandes: commandesPour(s), ouvert: ouvert(), role: s.role, demo: DEMO, moi: livreur(s.livreur_id),
  ...(s.role === 'gerant' ? { livreurs: db.prepare('SELECT id,nom,tel,actif,lat,lng,vu,valide,demande FROM livreurs WHERE session IS NOT NULL ORDER BY valide, demande DESC LIMIT 100').all(), inscrits: db.prepare('SELECT COUNT(*) n, SUM(offres) o FROM clients').get(), tables: db.prepare('SELECT * FROM reservations WHERE debut>? ORDER BY debut LIMIT 400').all(Date.now() - 12 * 3600e3).map(vueTableEquipe) } : {}),
});

// ---------- Temps réel (SSE) ----------
const fluxClients = new Map(), fluxEquipe = new Set();
const envoyer = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
function diffuser(commande) {
  if (commande) for (const r of fluxClients.get(commande.token) || []) envoyer(r, vueClient(commande));
  for (const f of fluxEquipe) envoyer(f.res, etatEquipe(f.session));
}
function diffuserTable(r) { for (const f of fluxClients.get(r.token) || []) envoyer(f, vueTableClient(r)); for (const f of fluxEquipe) if (f.session.role === 'gerant') envoyer(f.res, etatEquipe(f.session)); }
function fluxClient(req, res, t, premier) {
  if (!fluxClients.has(t)) fluxClients.set(t, new Set());
  const s = fluxClients.get(t);
  ouvrirFlux(req, res, () => s.add(res), () => { s.delete(res); if (!s.size) fluxClients.delete(t); }, premier);
}
setInterval(() => { for (const s of fluxClients.values()) for (const r of s) r.write(': ok\n\n'); for (const f of fluxEquipe) f.res.write(': ok\n\n'); }, 25000).unref();
function ouvrirFlux(req, res, ajouter, retirer, premier) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  envoyer(res, premier); ajouter(); req.on('close', retirer);
}

// ---------- Outils ----------
async function corps(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) refuser(415, 'Format non pris en charge.');
  let t = '';
  for await (const m of req) { t += m; if (t.length > 20000) refuser(413, 'Demande trop longue.'); }
  try { const j = JSON.parse(t || '{}'); if (j && typeof j === 'object') return j; } catch { /* refusé dessous */ }
  refuser(400, 'Demande illisible.');
}
function equipe(req, role) {
  // Un cookie par rôle : gérant et livreur peuvent être ouverts sur le même appareil.
  const r = role || (new URL(req.url, 'http://x').searchParams.get('r') === 'livreur' ? 'livreur' : 'gerant');
  const j = new RegExp(`(?:^|;\\s*)equipe_${r}=([\\w-]+)`).exec(req.headers.cookie || '')?.[1];
  const s = j && db.prepare('SELECT * FROM equipe WHERE jeton=? AND expire>?').get(j, Date.now());
  if (!s) refuser(401, 'Connectez-vous.');
  if (s.role !== r) refuser(403, 'Accès réservé.');
  return s;
}
const parToken = (t) => db.prepare('SELECT * FROM commandes WHERE token=?').get(t) || refuser(404, 'Commande introuvable.');
const tableParToken = (t) => db.prepare('SELECT * FROM reservations WHERE token=?').get(t) || refuser(404, 'Réservation introuvable.');
function etapeTable(r, statut) {
  db.prepare('UPDATE reservations SET statut=? WHERE id=?').run(statut, r.id);
  const n = { ...r, statut }; diffuserTable(n); return n;
}
function ecrire(c, de, v) {
  if (!EN_COURS.includes(c.statut)) refuser(409, 'La discussion est ouverte pendant la livraison seulement.', 'message');
  limiter(null, 'message', 30, 3e5, `${c.id}-${de}`);
  db.prepare('INSERT INTO messages(commande_id,de,texte,le) VALUES(?,?,?,?)').run(c.id, de, messageValide(v), Date.now());
  diffuser(c);
}
function etape(c, statut, plus = {}) {
  const histo = JSON.parse(c.histo); histo.push({ statut, le: Date.now() });
  db.prepare('UPDATE commandes SET statut=?, histo=?, livreur_id=? WHERE id=?').run(statut, JSON.stringify(histo), 'livreur' in plus ? plus.livreur : c.livreur_id, c.id);
  const n = db.prepare('SELECT * FROM commandes WHERE id=?').get(c.id);
  diffuser(n); return n;
}

// ---------- Routes ----------
const routes = {
  'GET /api/carte': () => ({ ...(TEST ? { test: true } : {}), plats: carte(), formules: formules(), surPlace: SUR_PLACE, restaurants: RESTAURANTS, frais: FRAIS, ouvert: ouvert(), demo: DEMO }),

  'GET /api/formulaire': (req) => { limiter(req, 'formulaire', 600, 6e5); return { sceau: nouveauSceau() }; },
  async 'POST /api/mesure'(req) {
    limiter(req, 'mesure', 3000, 6e5); const { nom } = await corps(req); if (!mesureValide(nom)) refuser(400, 'Mesure inconnue.');
    db.prepare('INSERT INTO mesures VALUES(?,?,1) ON CONFLICT(jour,nom) DO UPDATE SET n=n+1').run(new Date().toISOString().slice(0, 10), nom); return { ok: true };
  },
  'GET /api/equipe/audience'(req) { equipe(req, 'gerant'); return { lignes: db.prepare('SELECT * FROM mesures WHERE jour>=? ORDER BY jour').all(new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)) }; },

  async 'POST /api/optin'(req) {
    limiter(req, 'optin', 150, 6e5);
    const b = await corps(req), user = verifierSceau(b), prenom = prenomValide(b.prenom), tel = telephone(b.tel), offres = b.offres === true ? 1 : 0, t = Date.now();
    const deja = db.prepare('SELECT * FROM clients WHERE tel=?').get(tel);
    let id;
    if (deja) {
      id = deja.id;
      // Un numéro non vérifié peut accepter les offres, jamais retirer l'accord d'un autre.
      if (offres && !deja.offres) db.prepare('UPDATE clients SET offres=1, offres_le=? WHERE id=?').run(t, id);
    } else id = Number(db.prepare('INSERT INTO clients(token,prenom,tel,offres,offres_le,cree) VALUES(?,?,?,?,?,?)').run(jeton(), prenom, tel, offres, offres ? t : null, t).lastInsertRowid);
    const j = jeton();
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(j, id, prenom, t); user();
    diffuser(null);
    return { jeton: j, prenom, tel };
  },

  async 'POST /api/devis'(req) {
    limiter(req, 'devis', 400, 6e4);
    const d = await devis(position(await corps(req)));
    return { restaurant: d.restaurant, servi: d.servi, frais: d.frais, distance: d.trajet.distance, trajet: d.trajet.points, minutes: Math.ceil(d.trajet.duree / 60) + PREPARATION_MIN };
  },

  async 'POST /api/commandes'(req) {
    limiter(req, 'commande', 300, 6e5);
    const b = await corps(req);
    if (!ouvert()) refuser(409, 'Les commandes sont en pause. Réessayez dans quelques minutes.');
    const cle = texte(b.cle, 64); if (cle.length < 16) refuser(400, 'Demande incomplète.');
    const s = db.prepare('SELECT s.prenom, c.id, c.tel FROM sessions s JOIN clients c ON c.id=s.client_id WHERE s.jeton=?').get(texte(b.jeton, 64));
    if (!s) refuser(401, 'Inscrivez-vous pour commander.', 'optin');
    limiter(req, 'commande-compte', 15, 6e5, s.id);
    const deja = db.prepare('SELECT token, client_id FROM commandes WHERE cle=?').get(cle);
    if (deja) return deja.client_id === s.id ? { token: deja.token } : refuser(409, 'Demande déjà utilisée.');
    const c = carte();
    const lignes = verifierLignes(b.lignes, c);
    const pos = position(b), repere = sansLien(b.repere, 200, 'repere'), note = sansLien(b.note, 200, 'note');
    if (repere.length < 4) refuser(400, 'Donnez un repère au livreur : immeuble, pharmacie, portail…', 'repere');
    if (!PAIEMENTS.includes(b.paiement)) refuser(400, 'Choisissez un moyen de paiement.', 'paiement');
    const d = await devis(pos);
    if (!d.servi) refuser(409, 'Cette adresse est hors de notre zone de livraison.', 'lieu');
    const sousTotal = lignes.reduce((t, l) => t + l.prix * l.qte, 0), total = sousTotal + d.frais;
    const monnaie = monnaieValide(b, total);
    const token = jeton(), t = Date.now();
    try {
      db.prepare('INSERT INTO commandes(token,cle,client_id,prenom,tel,statut,lignes,sous_total,frais,total,paiement,monnaie,lat,lng,repere,note,restaurant_id,trajet,distance,duree,code,histo,cree) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(token, cle, s.id, s.prenom, s.tel, 'nouvelle', JSON.stringify(lignes), sousTotal, d.frais, total, b.paiement, monnaie, pos.lat, pos.lng, repere, note, d.restaurant.id, JSON.stringify(d.trajet.points), d.trajet.distance, d.trajet.duree, chiffres(4), JSON.stringify([{ statut: 'nouvelle', le: t }]), t);
    } catch (e) {
      const double = db.prepare('SELECT token FROM commandes WHERE cle=? AND client_id=?').get(cle, s.id);
      if (double) return double;
      throw e;
    }
    diffuser(null);
    return { token };
  },

  'GET /api/commandes/:token': (req, res, [t]) => vueClient(parToken(t)),
  'GET /api/commandes/:token/flux'(req, res, [t]) {
    fluxClient(req, res, t, vueClient(parToken(t)));
  },
  'POST /api/commandes/:token/annuler'(req, res, [t]) {
    const c = parToken(t);
    if (c.statut !== 'nouvelle') refuser(409, 'Un livreur a déjà pris votre commande. Écrivez-lui.');
    return vueClient(etape(c, 'annulee'));
  },
  async 'POST /api/commandes/:token/messages'(req, res, [t]) { const c = parToken(t); ecrire(c, 'client', (await corps(req)).texte); return { ok: true }; },
  'POST /api/commandes/:token/stop-offres'(req, res, [t]) {
    const c = parToken(t);
    db.prepare('UPDATE clients SET offres=0, offres_le=? WHERE id=?').run(Date.now(), c.client_id);
    diffuser(c); return { ok: true };
  },

  'GET /api/reservations/creneaux'(req) {
    limiter(req, 'creneaux', 600, 6e4);
    const q = new URL(req.url, 'http://x').searchParams;
    if (!resto(q.get('restaurant'))) refuser(400, 'Choisissez un restaurant.', 'restaurant');
    return { creneaux: creneaux(q.get('restaurant'), q.get('date') || '') };
  },
  async 'POST /api/reservations'(req) {
    limiter(req, 'reservation', 300, 6e5);
    const b = await corps(req), t = Date.now();
    // Tout ce qui suit est synchrone : deux demandes simultanées ne peuvent pas prendre la même place.
    const cle = texte(b.cle, 64); if (cle.length < 16) refuser(400, 'Demande incomplète.');
    const s = db.prepare('SELECT s.prenom, c.id, c.tel FROM sessions s JOIN clients c ON c.id=s.client_id WHERE s.jeton=?').get(texte(b.jeton, 64));
    if (!s) refuser(401, 'Créez votre compte pour réserver.', 'optin');
    limiter(req, 'reservation-compte', 20, 6e5, s.id);
    const deja = db.prepare('SELECT token, client_id FROM reservations WHERE cle=?').get(cle);
    if (deja) return deja.client_id === s.id ? { token: deja.token } : refuser(409, 'Demande déjà utilisée.');
    const { r, n, choisies } = verifierReservation(b, (id) => creneaux(id, texte(b.date, 10), t), formules());
    if (db.prepare("SELECT COUNT(*) n FROM reservations WHERE client_id=? AND statut='confirmee' AND debut>?").get(s.id, t).n >= SUR_PLACE.parNumero) refuser(409, `Ce numéro a déjà ${SUR_PLACE.parNumero} réservations à venir. Annulez-en une pour continuer.`);
    const token = jeton();
    db.prepare('INSERT INTO reservations(token,cle,client_id,prenom,tel,statut,restaurant_id,debut,personnes,formules,total,placement,note,code,cree) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(token, cle, s.id, s.prenom, s.tel, 'confirmee', r.id, instant(b.date, b.heure), n, JSON.stringify(choisies), choisies.reduce((x, y) => x + y.prix * y.qte, 0), b.placement, sansLien(b.note, 200, 'note'), chiffres(4), t);
    diffuser(null);
    return { token };
  },
  'GET /api/reservations/:token': (req, res, [t]) => vueTableClient(tableParToken(t)),
  'GET /api/reservations/:token/flux'(req, res, [t]) { fluxClient(req, res, t, vueTableClient(tableParToken(t))); },
  'POST /api/reservations/:token/annuler'(req, res, [t]) {
    const r = tableParToken(t);
    if (r.statut !== 'confirmee' || r.debut < Date.now()) refuser(409, 'Cette réservation ne peut plus être annulée ici. Voyez avec le restaurant.');
    return vueTableClient(etapeTable(r, 'annulee'));
  },
  async 'POST /api/equipe/reservations/:id/etape'(req, res, [id]) {
    equipe(req, 'gerant'); const { vers } = await corps(req);
    const r = db.prepare('SELECT * FROM reservations WHERE id=?').get(Number(id)) || refuser(404, 'Réservation introuvable.');
    const permis = ETAPES_TABLE[r.statut] || [];
    if (!permis.includes(vers)) refuser(409, 'Cette réservation a déjà changé d’état.');
    return vueTableEquipe(etapeTable(r, vers));
  },

  async 'POST /api/equipe/connexion'(req, res) {
    limiter(req, 'connexion', 8, 3e5); limiter(req, 'connexion-tous', 120, 6e5, 'tous');
    const code = texte((await corps(req)).code, 20).replace(/\s/g, '');
    const a = verifierCode(code);
    if (!a) refuser(401, 'Code incorrect. Demandez-le au responsable.', 'code');
    seaux.delete(`connexion:${adresse(req)}`);
    const j = jeton();
    db.prepare('DELETE FROM equipe WHERE expire<?').run(Date.now());
    db.prepare('INSERT INTO equipe VALUES(?,?,?,?)').run(j, a.role, a.livreur_id, Date.now() + 14 * 3600e3);
    res.setHeader('Set-Cookie', `equipe_${a.role}=${j}; HttpOnly; SameSite=Strict; Path=/; Max-Age=50400${process.env.HTTPS === '1' ? '; Secure' : ''}`);
    return { role: a.role };
  },
  'POST /api/equipe/deconnexion'(req, res) {
    const s = equipe(req);
    db.prepare('DELETE FROM equipe WHERE jeton=?').run(s.jeton);
    if (s.livreur_id) db.prepare('UPDATE livreurs SET actif=0 WHERE id=?').run(s.livreur_id);
    res.setHeader('Set-Cookie', `equipe_${s.role}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
    diffuser(null); return { ok: true };
  },
  'GET /api/equipe/etat': (req) => etatEquipe(equipe(req)),
  'GET /api/equipe/flux'(req, res) {
    const session = equipe(req), f = { res, session };
    ouvrirFlux(req, res, () => fluxEquipe.add(f), () => fluxEquipe.delete(f), etatEquipe(session));
  },
  async 'POST /api/equipe/commandes/:id/etape'(req, res, [id]) {
    const s = equipe(req, 'livreur'), b = await corps(req), vers = b.vers;
    const c = db.prepare('SELECT * FROM commandes WHERE id=?').get(Number(id)) || refuser(404, 'Commande introuvable.');
    if (vers === 'prise') {
      if (db.prepare("SELECT 1 FROM commandes WHERE livreur_id=? AND statut IN ('prise','route')").get(s.livreur_id)) refuser(409, 'Terminez d’abord votre course.');
      if (c.livreur_id || c.statut !== 'nouvelle') refuser(409, 'Un autre livreur vient de prendre cette course.');
      return vueEquipe(etape(c, 'prise', { livreur: s.livreur_id }));
    }
    if (c.livreur_id !== s.livreur_id) refuser(403, 'Cette course n’est pas la vôtre.');
    if (vers === 'rendre') {
      if (c.statut !== 'prise') refuser(409, 'La commande est déjà avec vous : livrez-la.');
      db.prepare('DELETE FROM messages WHERE commande_id=?').run(c.id); etape(c, 'nouvelle', { livreur: null }); return { ok: true };
    }
    if (vers === 'route') { if (c.statut !== 'prise') refuser(409, 'Cette commande a déjà changé d’étape.'); return vueEquipe(etape(c, 'route')); }
    if (vers === 'livree') {
      if (c.statut !== 'route') refuser(409, 'Récupérez d’abord la commande.');
      return vueEquipe(etape(c, 'livree'));
    }
    refuser(400, 'Étape inconnue.');
  },
  async 'POST /api/equipe/commandes/:id/messages'(req, res, [id]) {
    const s = equipe(req, 'livreur'), c = db.prepare('SELECT * FROM commandes WHERE id=? AND livreur_id=?').get(Number(id), s.livreur_id) || refuser(403, 'Cette course n’est pas la vôtre.');
    ecrire(c, 'livreur', (await corps(req)).texte); return { ok: true };
  },
  // Devenir livreur : le compte client suffit. Pendant les tests, l'accès est immédiat ; ensuite, le gérant valide une fois.
  async 'POST /api/livreur/entrer'(req, res) {
    limiter(req, 'entrer', 120, 6e5);
    const c = db.prepare('SELECT s.jeton, s.prenom, c.tel FROM sessions s JOIN clients c ON c.id=s.client_id WHERE s.jeton=?').get(texte((await corps(req)).jeton, 64)) || refuser(401, 'Entrez votre prénom et votre numéro pour commencer.', 'optin');
    let l = db.prepare('SELECT * FROM livreurs WHERE session=?').get(c.jeton);
    if (!l) { db.prepare('INSERT INTO livreurs(id,nom,tel,session,valide,essai,demande) VALUES(?,?,?,?,?,?,?)').run(`d${jeton().slice(0, 10)}`, c.prenom, c.tel, c.jeton, DEMO ? 1 : 0, DEMO ? 1 : 0, Date.now()); l = db.prepare('SELECT * FROM livreurs WHERE session=?').get(c.jeton); diffuser(null); }
    if (!l.valide) refuser(403, 'Votre demande est envoyée au restaurant. Revenez ici quand il vous a validé.', 'attente');
    const j = jeton(); db.prepare('INSERT INTO equipe VALUES(?,?,?,?)').run(j, 'livreur', l.id, Date.now() + 30 * 864e5); db.prepare('UPDATE livreurs SET actif=1 WHERE id=?').run(l.id);
    res.setHeader('Set-Cookie', `equipe_livreur=${j}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${process.env.HTTPS === '1' ? '; Secure' : ''}`);
    diffuser(null); return { ok: true };
  },
  'POST /api/livreur/sortir'(req, res) {
    const j = /(?:^|;\s*)equipe_livreur=([\w-]+)/.exec(req.headers.cookie || '')?.[1], s = j && db.prepare('SELECT * FROM equipe WHERE jeton=?').get(j);
    if (s) { db.prepare('DELETE FROM equipe WHERE jeton=?').run(j); db.prepare('UPDATE livreurs SET actif=0 WHERE id=?').run(s.livreur_id); diffuser(null); }
    res.setHeader('Set-Cookie', 'equipe_livreur=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return { ok: true };
  },
  async 'POST /api/equipe/livreurs/:id'(req, res, [id]) {
    equipe(req, 'gerant'); const valide = (await corps(req)).valide === true ? 1 : 0;
    if (!db.prepare('UPDATE livreurs SET valide=?, essai=0 WHERE id=?').run(valide, id).changes) refuser(404, 'Livreur introuvable.');
    if (!valide) { db.prepare('DELETE FROM equipe WHERE livreur_id=?').run(id); db.prepare('UPDATE livreurs SET actif=0 WHERE id=?').run(id); for (const c of db.prepare("SELECT * FROM commandes WHERE livreur_id=? AND statut='prise'").all(id)) { db.prepare('DELETE FROM messages WHERE commande_id=?').run(c.id); etape(c, 'nouvelle', { livreur: null }); } }
    diffuser(null); return { ok: true };
  },
  async 'POST /api/livreur/position'(req) {
    const s = equipe(req, 'livreur'), b = await corps(req); let p;
    try { p = position(b); } catch { refuser(400, 'Vous êtes hors d’Abidjan : le client ne peut pas vous voir sur la carte.', 'position'); }
    db.prepare('UPDATE livreurs SET lat=?,lng=?,vu=? WHERE id=?').run(p.lat, p.lng, Date.now(), s.livreur_id);
    for (const c of db.prepare("SELECT * FROM commandes WHERE livreur_id=? AND statut IN ('prise','route')").all(s.livreur_id))
      for (const r of fluxClients.get(c.token) || []) envoyer(r, vueClient(c));
    for (const f of fluxEquipe) if (f.session.role === 'gerant') envoyer(f.res, etatEquipe(f.session));
    return { ok: true };
  },
  async 'POST /api/livreur/service'(req) {
    const s = equipe(req, 'livreur');
    db.prepare('UPDATE livreurs SET actif=? WHERE id=?').run((await corps(req)).actif ? 1 : 0, s.livreur_id);
    diffuser(null); return { ok: true };
  },
  async 'POST /api/equipe/ouvert'(req) { equipe(req, 'gerant'); regler('ouvert', (await corps(req)).ouvert ? 1 : 0); diffuser(null); return { ok: true }; },
  async 'POST /api/equipe/carte/:id'(req, res, [id]) {
    equipe(req, 'gerant');
    const p = PLATS.find((x) => x.id === id) || refuser(404, 'Plat introuvable.'), b = await corps(req);
    const a = db.prepare('SELECT * FROM carte WHERE plat_id=?').get(id), prix = a ? JSON.parse(a.prix) : {};
    for (const c of p.choix) if (b.prix && c.id in b.prix) {
      const n = Number(b.prix[c.id]);
      if (!Number.isInteger(n) || n < 100 || n > 200000) refuser(400, 'Entrez un prix entre 100 et 200 000 FCFA.', 'prix');
      prix[c.id] = n;
    }
    const dispo = typeof b.dispo === 'boolean' ? Number(b.dispo) : a?.dispo ?? 1;
    db.prepare('INSERT INTO carte VALUES(?,?,?) ON CONFLICT(plat_id) DO UPDATE SET prix=excluded.prix, dispo=excluded.dispo').run(id, JSON.stringify(prix), dispo);
    return { plats: carte() };
  },
  'GET /api/equipe/inscrits.csv'(req, res) {
    equipe(req, 'gerant');
    const q = (v) => `"${String(v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`;
    const l = db.prepare('SELECT * FROM clients WHERE offres=1 ORDER BY offres_le DESC').all();
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="inscrits-offres.csv"', 'Cache-Control': 'no-store' });
    res.end('\ufeff' + ['Prénom;Téléphone;Accord donné le', ...l.map((c) => [q(c.prenom), q(`225 ${c.tel}`), q(new Date(c.offres_le).toISOString())].join(';'))].join('\r\n'));
  },
};
const table = Object.entries(routes).map(([k, f]) => {
  const [m, p] = k.split(' ');
  return { m, f, re: new RegExp('^' + p.replace(/:\w+/g, '([\\w-]+)').replace('.csv', '\\.csv') + '$') };
});

// ---------- Fichiers ----------
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
async function fichier(req, res, chemin) {
  const racine = join(process.cwd(), 'dist');
  let f = normalize(join(racine, decodeURIComponent(chemin)));
  if (f !== racine && !f.startsWith(racine + sep)) f = racine;
  const existe = async (x) => (await stat(x).catch(() => null))?.isFile(), propre = chemin.replace(/(.)\/$/, '$1');
  let code = 200;
  if (!(await existe(f))) {
    if (extname(chemin)) { res.writeHead(404).end(); return; }
    // Chaque page a son fichier, avec son titre et son aperçu ; une adresse inconnue rend une vraie erreur 404.
    f = join(racine, `${propre.slice(1)}.html`);
    if (!f.startsWith(racine + sep) || !(await existe(f))) { code = estConnue(propre) ? 200 : 404; f = join(racine, code === 200 ? 'index.html' : '404.html'); }
  }
  const data = await readFile(f).catch(() => null);
  if (!data) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Lancez d’abord : npm run build'); return; }
  res.writeHead(code, { 'Content-Type': types[extname(f)] || 'application/octet-stream', 'Cache-Control': chemin.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }).end(data);
}

const serveur = http.createServer();
const vite = DEV ? await (await import('vite')).createServer({ server: { middlewareMode: true, hmr: { server: serveur } }, appType: 'spa' }) : null;

serveur.on('request', async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // HTTPS=1 : toute visite en http est renvoyée vers https, et le navigateur s'en souvient un an.
  if (process.env.HTTPS === '1') {
    const protos = process.env.PROXY === '1' ? (req.headers['x-forwarded-proto'] || 'https').split(',').map((x) => x.trim()) : ['https'], hote = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL ? new URL(process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL).host : /^[\w.-]+(:\d+)?$/.exec(req.headers.host || '')?.[0];
    // Un seul « https » dans la chaîne suffit : sinon la redirection tournerait en boucle.
    if (!protos.includes('https') && hote && pathname !== '/sante') { res.writeHead(308, { Location: `https://${hote}${req.url}` }).end(); return; }
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  try {
    if (pathname === '/sante') { db.prepare('SELECT 1').get(); res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
    if (ACCES || TEST) res.setHeader('X-Robots-Tag', 'noindex');
    if (!porteOuverte(req) && pathname !== '/favicon.svg') return await porte(req, res, pathname);
    if (pathname === '/acces') { res.writeHead(303, { Location: '/' }).end(); return; }
    if (!pathname.startsWith('/api/')) return vite ? vite.middlewares(req, res) : await fichier(req, res, pathname);
    for (const r of table) {
      const m = r.m === req.method && r.re.exec(pathname);
      if (!m) continue;
      const out = await r.f(req, res, m.slice(1));
      if (!res.headersSent) { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(out)); }
      return;
    }
    refuser(404, 'Page introuvable.');
  } catch (e) {
    if (!(e instanceof Refus)) console.error(e);
    if (res.headersSent) return res.end();
    res.writeHead(e.code >= 400 && e.code < 600 ? e.code : 500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ erreur: e instanceof Refus ? e.message : 'Une erreur est survenue. Réessayez.', champ: e.champ }));
  }
});
// Arrêt demandé par l'hébergeur : la base est fermée proprement.
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { try { db.close(); } catch { /* déjà fermée */ } process.exit(0); });
serveur.listen(PORT, HOST, () => {
  console.log(`KFC Abidjan : http://localhost:${PORT}${DEMO ? '  (mode démo)' : ''}`);
  if (fichierCodes) console.log(`Codes de l'équipe : ${fichierCodes}`);
});

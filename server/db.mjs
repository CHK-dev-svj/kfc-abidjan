import { DatabaseSync } from 'node:sqlite';
import { randomInt, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const dossier = process.env.DATA_DIR || 'data';
mkdirSync(dossier, { recursive: true });
export const db = new DatabaseSync(`${dossier}/kfc.db`);
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, prenom TEXT NOT NULL, tel TEXT UNIQUE NOT NULL, offres INTEGER NOT NULL DEFAULT 0, offres_le INTEGER, cree INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(jeton TEXT PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id), prenom TEXT NOT NULL, cree INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS livreurs(id TEXT PRIMARY KEY, nom TEXT NOT NULL, tel TEXT NOT NULL DEFAULT '', actif INTEGER NOT NULL DEFAULT 0, lat REAL, lng REAL, vu INTEGER);
CREATE TABLE IF NOT EXISTS acces(id TEXT PRIMARY KEY, role TEXT NOT NULL, livreur_id TEXT, sel TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS equipe(jeton TEXT PRIMARY KEY, role TEXT NOT NULL, livreur_id TEXT, expire INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS commandes(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, cle TEXT UNIQUE NOT NULL, client_id INTEGER NOT NULL REFERENCES clients(id), prenom TEXT NOT NULL, tel TEXT NOT NULL, statut TEXT NOT NULL, lignes TEXT NOT NULL, sous_total INTEGER NOT NULL, frais INTEGER NOT NULL, total INTEGER NOT NULL, paiement TEXT NOT NULL, monnaie INTEGER, lat REAL NOT NULL, lng REAL NOT NULL, repere TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', restaurant_id TEXT NOT NULL, trajet TEXT NOT NULL, distance REAL NOT NULL, duree REAL NOT NULL, code TEXT NOT NULL, essais INTEGER NOT NULL DEFAULT 0, livreur_id TEXT REFERENCES livreurs(id), histo TEXT NOT NULL, cree INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reservations(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, cle TEXT UNIQUE NOT NULL, client_id INTEGER NOT NULL REFERENCES clients(id), prenom TEXT NOT NULL, tel TEXT NOT NULL, statut TEXT NOT NULL, restaurant_id TEXT NOT NULL, debut INTEGER NOT NULL, personnes INTEGER NOT NULL, formules TEXT NOT NULL, total INTEGER NOT NULL, placement TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', code TEXT NOT NULL, cree INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS reservations_debut ON reservations(restaurant_id, debut);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, commande_id INTEGER NOT NULL REFERENCES commandes(id), de TEXT NOT NULL, texte TEXT NOT NULL, le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS messages_commande ON messages(commande_id, id);
CREATE TABLE IF NOT EXISTS mesures(jour TEXT NOT NULL, nom TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(jour, nom));
CREATE TABLE IF NOT EXISTS carte(plat_id TEXT PRIMARY KEY, prix TEXT NOT NULL DEFAULT '{}', dispo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS reglages(cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
`);

export const jeton = () => randomBytes(24).toString('base64url');
export const chiffres = (n) => Array.from({ length: n }, () => randomInt(10)).join('');
const hacher = (code, sel) => scryptSync(code, sel, 32).toString('hex');

// Un livreur, c'est un appareil : il entre avec son compte, sans code. session = jeton de cet appareil.
// valide : autorisé à livrer. essai : validé d'office pendant les tests, à revalider à l'ouverture.
const colonnes = db.prepare("SELECT name FROM pragma_table_info('livreurs')").all().map((c) => c.name);
for (const [c, t] of [['session', 'TEXT'], ['valide', 'INTEGER NOT NULL DEFAULT 0'], ['essai', 'INTEGER NOT NULL DEFAULT 0'], ['demande', 'INTEGER']]) if (!colonnes.includes(c)) db.exec(`ALTER TABLE livreurs ADD COLUMN ${c} ${t}`);
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS livreurs_session ON livreurs(session); DELETE FROM acces WHERE role='livreur'; DELETE FROM equipe WHERE role='livreur' AND livreur_id IN (SELECT id FROM livreurs WHERE session IS NULL);");
/** À l'ouverture au public, les livreurs entrés pendant les tests repassent en attente de validation. */
export function finirEssai() {
  db.exec("DELETE FROM equipe WHERE livreur_id IN (SELECT id FROM livreurs WHERE essai=1); UPDATE livreurs SET valide=0, essai=0, actif=0 WHERE essai=1;");
}

// Anciennes bases : l'espace cuisine est devenu l'espace gérant, et les étapes de cuisine n'existent plus.
db.exec("UPDATE acces SET id='gerant', role='gerant' WHERE id='cuisine'; DELETE FROM equipe WHERE role='cuisine'; UPDATE commandes SET statut='annulee' WHERE statut IN ('cuisine','prete');");

// Seul le gérant a un code. Chez un hébergeur, il vient des réglages (CODE_GERANT) et change avec eux.
const poserCode = (code) => { const sel = randomBytes(16).toString('hex'); db.prepare("INSERT INTO acces VALUES('gerant','gerant',NULL,?,?) ON CONFLICT(id) DO UPDATE SET sel=excluded.sel, hash=excluded.hash").run(sel, hacher(code, sel)); };
const fixe = (process.env.CODE_GERANT || process.env.CODE_CUISINE || '').trim(), actuel = db.prepare("SELECT * FROM acces WHERE id='gerant'").get();
if (fixe) {
  if (!/^\d{8}$/.test(fixe)) throw new Error('CODE_GERANT doit contenir exactement 8 chiffres.');
  if (!actuel || hacher(fixe, actuel.sel) !== actuel.hash) { poserCode(fixe); db.exec("DELETE FROM equipe WHERE role='gerant'"); } // un code changé ferme les sessions ouvertes
} else if (!actuel) {
  const code = chiffres(6); poserCode(code);
  writeFileSync(`${dossier}/codes-equipe.txt`, `Code du gérant. Fichier local, à ne pas publier.\r\n\r\nGérant         ${code}   /gerant\r\n`);
}

export function verifierCode(code) {
  let trouve = null;
  for (const a of db.prepare('SELECT * FROM acces').all())
    if (timingSafeEqual(Buffer.from(hacher(code, a.sel), 'hex'), Buffer.from(a.hash, 'hex'))) trouve = a;
  return trouve;
}
export const fichierCodes = existsSync(`${dossier}/codes-equipe.txt`) ? `${dossier}/codes-equipe.txt` : null;
// Durées annoncées dans la politique de confidentialité : messages 30 jours, commandes 12 mois, comptes 24 mois, audience 13 mois.
export function purger(t = Date.now()) {
  const an = t - 365 * 864e5, deux = t - 730 * 864e5;
  db.prepare("UPDATE commandes SET prenom='', tel='', repere='', note='', trajet='[]', lat=0, lng=0 WHERE cree<? AND tel<>''").run(an);
  db.prepare("UPDATE reservations SET prenom='', tel='', note='' WHERE debut<? AND tel<>''").run(an);
  const vieux = db.prepare("SELECT id FROM clients c WHERE cree<? AND tel NOT LIKE 'efface-%' AND NOT EXISTS(SELECT 1 FROM commandes WHERE client_id=c.id AND cree>=?) AND NOT EXISTS(SELECT 1 FROM reservations WHERE client_id=c.id AND cree>=?)").all(deux, deux, deux);
  for (const { id } of vieux) { db.prepare('DELETE FROM sessions WHERE client_id=?').run(id); db.prepare("UPDATE clients SET prenom='', tel='efface-'||id, offres=0, offres_le=NULL WHERE id=?").run(id); }
  db.prepare('DELETE FROM messages WHERE le<?').run(t - 30 * 864e5);
  db.prepare('DELETE FROM mesures WHERE jour<?').run(new Date(t - 396 * 864e5).toISOString().slice(0, 10));
}
export const reglage = (cle, def) => db.prepare('SELECT valeur FROM reglages WHERE cle=?').get(cle)?.valeur ?? def;
export const regler = (cle, v) => db.prepare('INSERT INTO reglages VALUES(?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur').run(cle, String(v));

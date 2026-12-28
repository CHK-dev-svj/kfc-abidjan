// Moteur de la vitrine : tout ce qui bouge quand on touche le clavier.
import { calme } from '../lib/api.js';
import { BASE } from '../lib/base.js';

// Colonne physique d'une touche (0 à 9), indépendante de la disposition AZERTY ou QWERTY.
const RANGEES = [
  ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];
export const colonneTouche = (code) => { for (const r of RANGEES) { const i = r.indexOf(code); if (i >= 0) return i; } return -1; };
export const colonneLettre = (c) => { for (const r of ['azertyuiop', 'qsdfghjklm', 'wxcvbn']) { const i = r.indexOf(c); if (i >= 0) return i; } return 4; };

const ressort = (o, cible, k, c, dt) => { o.v += (k * (cible - o.x) - c * o.v) * dt; o.x += o.v * dt; };
const repos = (o, cible, e) => Math.abs(o.x - cible) < e && Math.abs(o.v) < e * 8;

/* ---------- Titre : chaque nom remplit la largeur grâce à l'axe de chasse de la police ---------- */
export class Titre {
  constructor(boite) { this.boite = boite; this.lignes = []; this.memo = new Map(); this.actif = 0; }

  mesurer(mot) {
    if (this.memo.has(mot)) return this.memo.get(mot);
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:200px;left:0;top:0';
    const s = [...mot].map((c) => { const e = document.createElement('span'); e.textContent = c === ' ' ? '\u00a0' : c; e.style.display = 'inline-block'; d.append(e); return e; });
    this.boite.append(d);
    const m = [50, 100, 150].map((w) => { d.style.fontVariationSettings = `"wght" 900,"wdth" ${w}`; return s.map((e) => e.getBoundingClientRect().width / 200); });
    d.remove();
    if (this.pret) this.memo.set(mot, m);
    return m;
  }
  static largeur(m, i, w) { return w < 100 ? m[0][i] + (m[1][i] - m[0][i]) * (w - 50) / 50 : m[1][i] + (m[2][i] - m[1][i]) * (w - 100) / 50; }

  poser(texte, allume = 0) {
    this.texte = texte; this.allume = allume;
    const L = this.boite.clientWidth, H = this.boite.clientHeight; if (!L || !H) return;
    const mots = texte.toUpperCase().split(' ');
    let decoupe = [mots.join(' ')];
    if (L / H < 1.9 && mots.length > 1) {
      let mieux = Infinity;
      for (let i = 1; i < mots.length; i++) { const a = mots.slice(0, i).join(' '), b = mots.slice(i).join(' '), e = Math.max(a.length, b.length); if (e < mieux) { mieux = e; decoupe = [a, b]; } }
    }
    const signature = decoupe.join('|') + L + 'x' + H + (this.pret ? 1 : 0);
    if (signature !== this.signature) {
      this.signature = signature;
      this.boite.replaceChildren();
      const mesures = decoupe.map((l) => this.mesurer(l));
      const somme = (m, w) => m[0].reduce((t, _, i) => t + Titre.largeur(m, i, w), 0);
      const corps = Math.min(H / decoupe.length / 0.8, ...mesures.map((m) => L / somme(m, 52)));
      let n = 0;
      this.lignes = decoupe.map((ligne, k) => {
        const m = mesures[k], el = document.createElement('div');
        el.className = 'ligne'; el.style.fontSize = `${corps}px`;
        let bas = 50, haut = 150;
        for (let j = 0; j < 18; j++) { const x = (bas + haut) / 2; somme(m, x) * corps > L ? (haut = x) : (bas = x); }
        const lettres = [...ligne].map((c) => {
          const e = document.createElement('span'); e.textContent = c === ' ' ? '\u00a0' : c; el.append(e);
          return { e, i: n++, w: { x: bas, v: 0 }, y: { x: 0, v: 0 }, pousse: 0 };
        });
        n++; // l'espace mangé par le retour à la ligne compte dans la saisie
        this.boite.append(el);
        return { m, base: bas, corps, lettres, L };
      });
      this.entrer();
    }
    for (const l of this.lignes) for (const c of l.lettres) c.e.style.opacity = allume && c.i >= allume ? 0.26 : 1;
  }
  entrer() {
    const doux = calme();
    for (const l of this.lignes) l.lettres.forEach((c, i) => {
      if (!doux) { c.y.x = 70 + i * 9; c.w.x = Math.max(50, l.base - 28); }
      this.ecrire(c);
    });
    this.actif = 1;
  }
  frapper(col) {
    if (calme()) return;
    const x = (col + 0.5) / 10;
    for (const l of this.lignes) l.lettres.forEach((c, i) => {
      const d = Math.exp(-(((i + 0.5) / l.lettres.length - x) ** 2) / 0.012);
      c.pousse = Math.min(1.3, c.pousse + d); c.y.v -= d * 900;
    });
    this.actif = 1;
  }
  ecrire(c) {
    c.e.style.fontVariationSettings = `"wght" 900,"wdth" ${Math.max(50, Math.min(150, c.w.x)).toFixed(1)}`;
    c.e.style.transform = Math.abs(c.y.x) > 0.05 ? `translateY(${c.y.x.toFixed(1)}px)` : '';
  }
  avancer(dt) {
    if (!this.actif) return false;
    let bouge = false;
    for (const l of this.lignes) {
      // Les lettres frappées s'élargissent, les autres cèdent la place : la ligne garde sa largeur.
      const voulu = l.lettres.map((c) => { c.pousse *= Math.exp(-dt * 5); if (c.pousse < 0.004) c.pousse = 0; return Math.min(150, l.base + c.pousse * 62); });
      const total = voulu.reduce((t, w, i) => t + Titre.largeur(l.m, i, w), 0) * l.corps;
      const exces = Math.max(0, total - l.L), pente = l.lettres.reduce((t, _, i) => t + (l.m[1][i] - l.m[0][i]) / 50, 0) * l.corps;
      l.lettres.forEach((c, i) => {
        const cible = Math.max(50, voulu[i] - (pente ? exces / pente : 0));
        ressort(c.w, cible, 260, 24, dt); ressort(c.y, 0, 340, 24, dt);
        if (c.pousse || !repos(c.w, cible, 0.15) || !repos(c.y, 0, 0.15)) bouge = true; else { c.w.x = cible; c.y.x = 0; c.w.v = c.y.v = 0; }
        this.ecrire(c);
      });
    }
    this.actif = bouge ? 1 : 0;
    return bouge;
  }
}

/* ---------- Miettes : découpées dans la vraie photo des Tenders ---------- */
class Miettes {
  constructor(toile) {
    this.toile = toile; this.c = toile.getContext('2d'); this.p = [];
    this.img = [1, 2, 3, 4, 5].map((n) => Object.assign(new Image(), { src: `${BASE}plats/miette${n}.webp` }));
  }
  taille() { const d = Math.min(2, devicePixelRatio || 1), r = this.toile.getBoundingClientRect(); this.d = d; this.L = r.width; this.H = r.height; this.toile.width = r.width * d; this.toile.height = r.height * d; }
  lancer(x, y, n, force = 1) {
    if (calme()) return;
    for (let i = 0; i < n && this.p.length < 90; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = (420 + Math.random() * 620) * force;
      this.p.push({ x: x + (Math.random() - 0.5) * 120, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, t: 12 + Math.random() * 24, i: this.img[(Math.random() * 5) | 0] });
    }
  }
  avancer(dt) {
    if (!this.p.length && !this.sale) return false;
    const { c, d } = this; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.L, this.H); this.sale = this.p.length > 0;
    this.p = this.p.filter((m) => m.y < this.H + 40);
    for (const m of this.p) {
      m.vy += 1900 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.r += m.vr * dt;
      if (!m.i.naturalWidth) continue;
      c.setTransform(d, 0, 0, d, m.x * d, m.y * d); c.rotate(m.r); const h = m.t * m.i.naturalHeight / m.i.naturalWidth; c.drawImage(m.i, -m.t / 2, -h / 2, m.t, h);
    }
    return true;
  }
}

/* ---------- Scène ---------- */
export class Scene {
  constructor({ racine, titre, toile, colonnes, plats, barres }) {
    Object.assign(this, { racine, colonnes: [...colonnes], plats: [...plats], barres: [...barres] });
    this.titre = new Titre(titre); this.miettes = new Miettes(toile);
    this.n = this.plats.length; this.cible = 0;
    this.pos = { x: 0, v: 0 }; this.saut = { x: 0, v: 0 }; this.rot = { x: 0, v: 0 }; this.ecr = { x: 0, v: 0 };
    this.b = this.barres.map(() => ({ x: 1, v: 0 })); this.tire = 0;
    this.redim = () => { this.miettes.taille(); this.titre.signature = ''; if (this.titre.texte) this.titre.poser(this.titre.texte, this.titre.allume); this.eveiller(); };
    this.obs = new ResizeObserver(this.redim); this.obs.observe(racine);
    this.vue = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.eveiller(); }); this.vue.observe(racine); this.visible = true;
    document.fonts.load('900 100px "Anybody Variable"').then(() => document.fonts.ready).then(() => { this.titre.pret = true; this.redim(); });
    this.image = this.image.bind(this);
  }
  detruire() { this.mort = true; this.obs.disconnect(); this.vue.disconnect(); }
  eveiller() { if (!this.tourne && !this.mort) { this.tourne = true; this.t = performance.now(); requestAnimationFrame(this.image); } }

  aller(i, sens) {
    const actuel = ((this.cible % this.n) + this.n) % this.n;
    let d = i - actuel;
    if (sens > 0 && d < 0) d += this.n; else if (sens < 0 && d > 0) d -= this.n;
    else if (!sens) { if (d > this.n / 2) d -= this.n; if (d < -this.n / 2) d += this.n; }
    this.cible += d;
    if (calme()) { this.pos.x = this.cible; this.pos.v = 0; }
    this.eveiller();
  }
  frapper(col, force = 1) {
    this.titre.frapper(col);
    if (!calme()) {
      const s = (col - 4.5) / 4.5;
      this.saut.v -= 620 * force; this.rot.v += s * 110 * force; this.ecr.v -= 5.2 * force;
      this.b.forEach((b, i) => { b.v += (6 + Math.random() * 9) * (i === 1 ? 1.2 : 1); });
      const L = this.miettes.L || 0, H = this.miettes.H || 0;
      this.miettes.lancer(L / 2 + s * L * 0.13, H * 0.66, Math.round(4 * force), force);
    }
    this.eveiller();
  }
  enfoncer(col, oui) { this.colonnes[col]?.classList.toggle('bas', oui); }
  image(t) {
    if (this.mort) return;
    const total = Math.min(0.05, (t - this.t) / 1000); this.t = t;
    let bouge = false;
    for (let reste = total; reste > 0; reste -= 1 / 120) {
      const dt = Math.min(reste, 1 / 120);
      ressort(this.pos, this.cible + this.tire, this.tire ? 500 : 95, this.tire ? 44 : 15, dt);
      ressort(this.saut, 0, 420, 17, dt); ressort(this.rot, 0, 190, 11, dt); ressort(this.ecr, 0, 480, 15, dt);
      this.b.forEach((b) => ressort(b, 1, 210, 9, dt));
    }
    const L = this.racine.clientWidth, H = this.racine.clientHeight;
    this.plats.forEach((el, i) => {
      let o = (((i - this.pos.x) % this.n) + this.n) % this.n; if (o > this.n / 2) o -= this.n;
      const a = Math.abs(o), voir = a < 1.25;
      el.style.visibility = voir ? 'visible' : 'hidden'; if (!voir) return;
      const moi = Math.max(0, 1 - a);
      el.style.transform = `translate3d(${o * L * 0.72}px,${(a * a * H * 0.16 + this.saut.x * moi).toFixed(1)}px,0) rotate(${(o * 26 + this.rot.x * moi).toFixed(2)}deg) scale(${((1 - a * 0.3) * (1 - this.ecr.x * 0.5 * moi)).toFixed(4)},${((1 - a * 0.3) * (1 + this.ecr.x * moi)).toFixed(4)})`;
    });
    this.barres.forEach((el, i) => { el.style.transform = `scaleY(${Math.max(0.25, this.b[i].x).toFixed(3)})`; });
    bouge = !repos(this.pos, this.cible + this.tire, 0.0006) || !repos(this.saut, 0, 0.1) || !repos(this.rot, 0, 0.03) || !repos(this.ecr, 0, 0.001) || this.b.some((b) => !repos(b, 1, 0.004));
    if (this.titre.avancer(total || 0.016)) bouge = true;
    if (this.miettes.avancer(total)) bouge = true;
    if (bouge && this.visible) requestAnimationFrame(this.image); else this.tourne = false;
  }
}

export const CATALOGUES = [
  { id: 'seaux', nom: 'Seaux', cats: ['Seaux'], image: 'seau', champ: 'rouge', mot: 'À poser au milieu de la table.' },
  { id: 'burgers', nom: 'Burgers', cats: ['Burgers'], image: 'burger', champ: 'sombre', mot: 'Filet croustillant, pain moelleux.' },
  { id: 'twisters', nom: 'Twisters', cats: ['Twisters'], image: 'boxmaster', champ: 'blanc', mot: 'Tout dans la tortilla.' },
  { id: 'poulet', nom: 'Poulet', cats: ['Poulet', 'Box Club'], image: 'tenders', champ: 'rouge', mot: 'Tenders, morceaux et Box Club.' },
  { id: 'extras', nom: 'Extras', cats: ['Extras'], image: 'krushers', champ: 'sombre', mot: 'Le salé, le sucré, le glacé.' },
];
export const CHAMP = { geant: 'rouge', seau: 'rouge', burger: 'sombre', boxmaster: 'blanc', twister: 'rouge', tenders: 'sombre', riz: 'rouge', frites: 'blanc', krushers: 'sombre', duo: 'sombre', famille: 'rouge', bande: 'sombre', fete: 'blanc', midi: 'rouge' };
export const PLACEMENTS = [['indifferent', 'Peu importe'], ['banquette', 'Banquette rouge'], ['grande-table', 'Grande table']];
export const nomPlacement = (id) => PLACEMENTS.find((p) => p[0] === id)?.[1] ?? id;
export const compoTexte = (c) => c.map((x) => `${x.qte} ${x.nom}${x.choixNom ? ` (${x.choixNom.toLowerCase()})` : ''}`).join(', ');

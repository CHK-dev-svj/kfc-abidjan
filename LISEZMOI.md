# KFC Abidjan : commande et livraison

## Lancer
```
npm run dev
```
Puis ouvrir l'adresse affichée (http://localhost:5180 en général). Le mode `dev` ajoute un bouton de démonstration au livreur, qui le fait rouler tout seul.

| Adresse | Pour qui |
|---|---|
| `/` | Le client : vitrine, carte, panier, commande |
| `/compte` | Le client : création du compte, puis tables, commandes et favoris |
| `/catalogues` | Le client, après son compte : cinq catalogues en livraison et la réservation |
| `/reservation` | Le client : menus sur place, nombre de personnes, jour et heure |
| `/table/…` | Le client : billet de table, code, itinéraire, annulation |
| `/suivi/…` | Le client : suivi en direct, ouvert après la commande |
| `/cuisine` | Le restaurant : commandes, réservations, livreurs, prix et ruptures, inscrits aux offres |
| `/livreur` | Le livreur : courses, carte, position GPS, code de remise |

Les codes de l'équipe sont créés au premier démarrage dans `data/codes-equipe.txt`. Ne pas publier ce fichier.
Pour repartir d'une base vide : arrêter le serveur, supprimer le dossier `data`, relancer. De nouveaux codes sont créés.

## Clavier
- **A à Z** : trouver un plat (tapez « box », « ten »…)
- **← →** : changer de plat, **1 à 9** : quantité
- **Entrée** : ajouter, **Maj + Entrée** : ouvrir le panier
- **/** : ouvrir la recherche
- Catalogues : **1 à 6** ou **← →** pour choisir une bande, **Entrée** pour l'ouvrir
- Réservation : **1 à 9** pour le nombre de personnes
- En cuisine : flèches pour choisir une commande, Entrée pour la faire avancer

## Modifier
- Prix et ruptures : `/cuisine`, onglet « Carte et prix ».
- Menus sur place, horaires, nombre de places et durée d'une table : `FORMULES` et `SUR_PLACE` dans `server/config.mjs`. Le prix d'un menu est la somme de ses plats.
- Plats, restaurants, frais de livraison, noms des livreurs : `server/config.mjs`.
- Photo d'un plat : remplacer `public/plats/<plat>.webp` (fond transparent).

## Les dix transitions
Elles sont dans `src/lib/gestes.jsx` et `src/gestes.css` : interrupteur écrasé, maintenir pour confirmer, bouton magnétique, onglet glissant, chargement qui passe le relais, bouton qui devient une barre, menu qui sait d'où il vient, recherche qui s'ouvre, inclinaison selon la vitesse, cœur liquide. Elles s'arrêtent si l'appareil demande moins d'animations.

## Héberger chez Render
`render.yaml` décrit toute l'installation. Ouvrir https://render.com/deploy?repo=https://github.com/CHK-dev-svj/kfc-abidjan et remplir :

| Réglage | Quoi mettre |
|---|---|
| `ACCES_TEST` | Facultatif. Vide : le site est visible avec un bandeau « Site en test », et seuls les téléphones invités depuis la cuisine peuvent commander. Rempli : ce mot de passe ferme tout le site |
| `CODE_CUISINE`, `CODE_L1`, `CODE_L2` | Trois codes différents de 8 chiffres : cuisine, livreur 1, livreur 2 |

Changer un code dans les réglages déconnecte les appareils qui utilisaient l'ancien.
La version gratuite s'endort après 15 minutes sans visite et perd alors ses commandes : elle ne sert qu'aux tests. Pour ouvrir au public, suivre les notes en tête de `render.yaml` (formule payante et disque), puis supprimer `ACCES_TEST` et `DEMO`.

## Mettre en ligne
```
npm run build
npm start
```
Réglages : `PORT`, `HOST=0.0.0.0`, `HTTPS=1` et `PROXY=1` (derrière un serveur avec certificat), `DATA_DIR`, `OSRM_URL`.

- `SITE_URL=https://votre-domaine.ci/` au moment de `npm run build` : active le sitemap, les adresses officielles et l'image d'aperçu sur les réseaux.
- `HTTPS=1` et `PROXY=1` au moment de `npm start` : renvoie toute visite http vers https.

Les titres et descriptions sont dans `src/lib/entetes.js`. L'audience se lit dans `/cuisine`, onglet « Audience » : elle ne compte que les visiteurs qui ont accepté.

À prévoir avant l'ouverture au public :
0. Compléter `src/lib/editeur.js` (raison sociale, adresse, contact, registre du commerce, ARTCI) et faire relire les pages légales par un juriste.
1. Un hébergement Node 24 ou plus, avec HTTPS. Sans HTTPS, les téléphones refusent le GPS.
2. Un service d'itinéraire à vous (`OSRM_URL`) : le serveur public utilisé ici est réservé aux essais.
3. La vérification du numéro par SMS et l'envoi des offres WhatsApp, avec un compte chez un opérateur.
4. L'accord de la franchise pour la marque, le logo et les photos, et la déclaration ARTCI pour les données des clients.

Carte : © OpenStreetMap, OpenMapTiles, OpenFreeMap. Icônes : Phosphor (MIT).

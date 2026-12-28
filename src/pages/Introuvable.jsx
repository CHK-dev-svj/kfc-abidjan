import Coque, { Lien } from '../components/Coque.jsx';
import Pied from '../components/Pied.jsx';
import { TitreVif } from './Catalogue.jsx';

export default function Introuvable() {
  return (
    <Coque>{() => <>
      <section class="introuvable" data-champ="rouge">
        <h1 class="cache">Page introuvable</h1><TitreVif texte="404" />
        <img src={`${import.meta.env.BASE_URL}plats/tenders.webp`} alt="" />
        <div><p><b>Il ne reste que des miettes ici.</b> Cette page n’existe pas, ou elle a changé d’adresse.</p>
          <div class="rang"><Lien class="bouton clair" vers="/catalogues" teinte="#fff">Voir les catalogues</Lien><Lien class="lien" vers="/">Retour à l’accueil</Lien></div></div>
      </section><Pied /></>}</Coque>
  );
}

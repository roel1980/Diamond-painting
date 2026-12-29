# Diamond-painting

[Lumina openen](https://roel1980.github.io/Diamond-painting/)

Een Nederlandstalige webapp voor diamond painting op de iPad. Open de pagina in Safari, kies **Deel → Zet op beginscherm** en open Lumina via het icoon. Gebruik bij voorkeur steeds dezelfde installatie. Staand en liggend werken allebei.

## Bediening

- Open een van de zes voorbeelden of kies met **Kunstwerk toevoegen** een afbeelding uit Foto’s of Bestanden.
- Kies rechts een kleur en tik met de Apple Pencil op een gemarkeerd rondje. Elke aanraking legt maximaal één steentje. Het getal onder elk teken geeft aan hoeveel er nog nodig zijn.
- Verschuif het patroon met één vinger. Zoom en draai met twee vingers. Via de instellingen kun je ook plaatsen met je vinger.
- Gebruik het vizier om het dichtstbijzijnde lege rondje van de actieve kleur te vinden. De knop tussen min en plus zet het patroon recht en past het in beeld.
- Met het oog bekijk je het eindresultaat zonder je voortgang te wijzigen.

## Opslag

Lumina verwerkt afbeeldingen op het apparaat en bewaart je patronen in IndexedDB. Zonder Google-account blijft je werk op dit apparaat. Als de Firebase-configuratie actief is kun je via het profielicoon met Google synchroniseren. Via de drie puntjes bij een geopend kunstwerk in het overzicht kun je het patroon met voortgang als reservekopie downloaden. Open die kopie via de instellingen van het overzicht. De reservekopie bevat de gekwantiseerde afbeelding en de volgorde van de gelegde stenen. Bewaar zelf je originele foto.

## Techniek

Statische HTML, CSS en JavaScript zonder externe runtime. Voer lokaal `python3 -m http.server 8080` uit in de projectmap en open http://localhost:8080. De serviceworker bewaart de app na de eerste succesvolle installatie voor offlinegebruik. Verhoog bij wijzigingen de cacheversie in sw.js.

De patroonmaker schaalt naar ongeveer 15.000 cellen met behoud van beeldverhouding en groepeert de tinten in Oklab. De importeur gebruikt standaard 36 kleuren. Je kunt tussen 25 en 45 kiezen. Heeft een bron minder verschillende tinten, dan blijven alleen de beschikbare kleuren over.

WebGL 2 tekent de facetstructuur en de bewegende lichtreflecties. Canvas 2D dient als terugvaloptie. De letters en symbolen worden samen met de diamantjes getekend.

Het lettertype DM Sans valt onder de SIL Open Font License. Zie OFL.txt.
## Google-account instellen

Gebruik een eigen Firebase-project voor Lumina. De webapp bewaart patronen in de standaarddatabase van Cloud Firestore. Je hebt geen Firebase Hosting, Cloud Storage of Analytics nodig.

1. Maak in de [Firebase-console](https://console.firebase.google.com/) een project met de naam Lumina en registreer een webapp. Gebruik de openbare webconfiguratie in `firebase-config.js`. Voeg nooit een serviceaccount of privésleutel toe.
2. Schakel bij Authentication de provider Google in. Voeg `roel1980.github.io` toe bij Settings → Authorized domains.
3. Maak in Firestore een standaarddatabase in productiemodus, bijvoorbeeld in `europe-west4` (Nederland). Publiceer de regels uit [firestore.rules](./firestore.rules) op het tabblad Rules van het Lumina-project.
4. Verhoog bij wijzigingen de cacheversie in `sw.js` en publiceer op GitHub Pages.

De gegevens staan onder `lumina/{uid}/works/{workId}`. Alleen de eigenaar heeft toegang volgens de bijgeleverde regels. Bij een wijziging slaat Lumina de volgorde van de steentjes lokaal op en verwerkt het wijzigingen in groepen op de server. Elk patroon heeft zijn eigen document. Bij een nieuwe sessie, terugkeer naar de app en terugkeer naar de galerij haalt Lumina wijzigingen op. De eerste keer kun je je lokale werk kopiëren. Uitloggen brengt je terug bij je oorspronkelijke lokale exemplaren. Een reservekopie blijft aan te raden.

## Firebase-bundel

De webclient is lokaal gebundeld zodat de editor zonder verbinding kan starten. Zie [Apache License 2.0](./LICENSE-Firebase.txt). Om de bundel opnieuw te maken, gebruik je in een tijdelijke bouwmap de volgende opdrachten.

```sh
npm install @firebase/app@0.13.2 @firebase/auth@1.10.8 @firebase/firestore@4.8.0 esbuild@0.28.2
cat > vendor.js <<'JS'
export {initializeApp} from '@firebase/app';
export {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from '@firebase/auth';
export {getFirestore,collection,doc,getDocs,runTransaction} from '@firebase/firestore/lite';
JS
npx esbuild vendor.js --format=esm --minify --bundle --platform=browser --outfile=firebase.js --legal-comments=eof
```

Kopieer de gemaakte bundel naar de projectmap.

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

Lumina verwerkt afbeeldingen op het apparaat en bewaart je patronen in IndexedDB. De gegevens synchroniseren niet tussen apparaten of browserprofielen. Via de drie puntjes bij een geopend kunstwerk in het overzicht kun je het patroon met voortgang als reservekopie downloaden. Open die kopie via de instellingen van het overzicht. De reservekopie bevat de gekwantiseerde afbeelding en de volgorde van de gelegde stenen. Bewaar zelf je originele foto.

## Techniek

Statische HTML, CSS en JavaScript zonder externe runtime. Voer lokaal `python3 -m http.server 8080` uit in de projectmap en open http://localhost:8080. De serviceworker bewaart de app na de eerste succesvolle installatie voor offlinegebruik. Verhoog bij wijzigingen de cacheversie in sw.js.

De patroonmaker schaalt naar ongeveer 15.000 cellen met behoud van beeldverhouding en groepeert de tinten in Oklab. De importeur gebruikt standaard 36 kleuren. Je kunt tussen 25 en 45 kiezen. Heeft een bron minder verschillende tinten, dan blijven alleen de beschikbare kleuren over.

WebGL 2 tekent de facetstructuur en de bewegende lichtreflecties. Canvas 2D dient als terugvaloptie. De letters en symbolen worden samen met de diamantjes getekend.

Het lettertype DM Sans valt onder de SIL Open Font License. Zie OFL.txt.

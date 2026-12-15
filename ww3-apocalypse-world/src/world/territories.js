// Kanonische Welt- und Gebietsdaten für die 42-Gebiete-Welt (Blueprint).
// HINWEIS (Masterplan 3.1, Abschnitt 5.3): Das ist die EINE kanonische Datenquelle.
// Die Freigabe der endgültigen Gebiets-/Verbindungsliste erfolgt durch den Owner
// anhand der freigegebenen Regel-Spezifikation (Masterplan 3.0, Abschnitt 3).
// Die Geokoordinaten sind geografisch inspirierte Ankerpunkte, keine Kartendaten.

export const CONTINENTS = {
  northAmerica: { id: 'northAmerica', name: 'Nordamerika', bonus: 5, color: 0xd9a441 },
  southAmerica: { id: 'southAmerica', name: 'Südamerika', bonus: 2, color: 0xcf5f9a },
  europe: { id: 'europe', name: 'Europa', bonus: 5, color: 0x6fa8dc },
  africa: { id: 'africa', name: 'Afrika', bonus: 3, color: 0xb5834b },
  asia: { id: 'asia', name: 'Asien', bonus: 7, color: 0x76c98d },
  australia: { id: 'australia', name: 'Australien', bonus: 2, color: 0x9d7fd4 },
};

// lat/lon = Ankerpunkt auf der Erde (geografisch plausibel), r = Anzeige-Radius des Gebietsfleckens (Grad).
export const TERRITORIES = [
  { id: 'alaska', name: 'Alaska', continent: 'northAmerica', lat: 64, lon: -152, r: 9 },
  { id: 'northwestTerritory', name: 'Nordwest-Territorium', continent: 'northAmerica', lat: 65, lon: -115, r: 11 },
  { id: 'greenland', name: 'Grönland', continent: 'northAmerica', lat: 72, lon: -40, r: 9 },
  { id: 'alberta', name: 'Alberta', continent: 'northAmerica', lat: 55, lon: -114, r: 8 },
  { id: 'ontario', name: 'Ontario', continent: 'northAmerica', lat: 52, lon: -86, r: 8 },
  { id: 'quebec', name: 'Quebec', continent: 'northAmerica', lat: 52, lon: -70, r: 8 },
  { id: 'westernUS', name: 'Westliche USA', continent: 'northAmerica', lat: 38, lon: -114, r: 8 },
  { id: 'easternUS', name: 'Östliche USA', continent: 'northAmerica', lat: 38, lon: -80, r: 8 },
  { id: 'centralAmerica', name: 'Zentralamerika', continent: 'northAmerica', lat: 15, lon: -90, r: 8 },

  { id: 'venezuela', name: 'Venezuela', continent: 'southAmerica', lat: 8, lon: -66, r: 7 },
  { id: 'peru', name: 'Peru', continent: 'southAmerica', lat: -10, lon: -76, r: 7 },
  { id: 'brazil', name: 'Brasilien', continent: 'southAmerica', lat: -10, lon: -52, r: 9 },
  { id: 'argentina', name: 'Argentinien', continent: 'southAmerica', lat: -35, lon: -65, r: 8 },

  { id: 'iceland', name: 'Island', continent: 'europe', lat: 65, lon: -18, r: 5 },
  { id: 'scandinavia', name: 'Skandinavien', continent: 'europe', lat: 62, lon: 15, r: 8 },
  { id: 'greatBritain', name: 'Großbritannien', continent: 'europe', lat: 54, lon: -2, r: 5 },
  { id: 'northernEurope', name: 'Nordeuropa', continent: 'europe', lat: 52, lon: 18, r: 7 },
  { id: 'westernEurope', name: 'Westeuropa', continent: 'europe', lat: 46, lon: 0, r: 7 },
  { id: 'southernEurope', name: 'Südeuropa', continent: 'europe', lat: 42, lon: 18, r: 6 },
  { id: 'ukraine', name: 'Ukraine', continent: 'europe', lat: 50, lon: 32, r: 9 },

  { id: 'northAfrica', name: 'Nordafrika', continent: 'africa', lat: 24, lon: 8, r: 10 },
  { id: 'egypt', name: 'Ägypten', continent: 'africa', lat: 27, lon: 30, r: 7 },
  { id: 'eastAfrica', name: 'Ostafrika', continent: 'africa', lat: 5, lon: 38, r: 9 },
  { id: 'congo', name: 'Kongo', continent: 'africa', lat: -2, lon: 22, r: 8 },
  { id: 'southAfrica', name: 'Südafrika', continent: 'africa', lat: -29, lon: 25, r: 7 },
  { id: 'madagascar', name: 'Madagaskar', continent: 'africa', lat: -19, lon: 47, r: 5 },

  { id: 'ural', name: 'Ural', continent: 'asia', lat: 60, lon: 65, r: 10 },
  { id: 'siberia', name: 'Sibirien', continent: 'asia', lat: 62, lon: 100, r: 11 },
  { id: 'yakutsk', name: 'Jakutsk', continent: 'asia', lat: 67, lon: 130, r: 9 },
  { id: 'kamchatka', name: 'Kamtschatka', continent: 'asia', lat: 58, lon: 160, r: 9 },
  { id: 'irkutsk', name: 'Irkutsk', continent: 'asia', lat: 60, lon: 112, r: 8 },
  { id: 'mongolia', name: 'Mongolei', continent: 'asia', lat: 47, lon: 105, r: 8 },
  { id: 'japan', name: 'Japan', continent: 'asia', lat: 37, lon: 138, r: 5 },
  { id: 'afghanistan', name: 'Afghanistan', continent: 'asia', lat: 34, lon: 66, r: 9 },
  { id: 'china', name: 'China', continent: 'asia', lat: 35, lon: 105, r: 10 },
  { id: 'middleEast', name: 'Mittlerer Osten', continent: 'asia', lat: 28, lon: 45, r: 9 },
  { id: 'india', name: 'Indien', continent: 'asia', lat: 21, lon: 78, r: 8 },
  { id: 'siam', name: 'Siam', continent: 'asia', lat: 15, lon: 102, r: 7 },

  { id: 'indonesia', name: 'Indonesien', continent: 'australia', lat: -2, lon: 115, r: 7 },
  { id: 'newGuinea', name: 'Neuguinea', continent: 'australia', lat: -6, lon: 145, r: 6 },
  { id: 'westernAustralia', name: 'West-Australien', continent: 'australia', lat: -25, lon: 120, r: 8 },
  { id: 'easternAustralia', name: 'Ost-Australien', continent: 'australia', lat: -30, lon: 147, r: 8 },
];

// 83 Verbindungen (ungerichtet). sea: Verbindung über See.route (darf optisch nie als Landweg erscheinen).
export const CONNECTIONS = [
  // Nordamerika
  ['alaska', 'northwestTerritory'], ['alaska', 'alberta'], ['alaska', 'kamchatka', 'sea'],
  ['northwestTerritory', 'alberta'], ['northwestTerritory', 'ontario'], ['northwestTerritory', 'greenland'],
  ['alberta', 'ontario'], ['alberta', 'westernUS'],
  ['ontario', 'quebec'], ['ontario', 'westernUS'], ['ontario', 'easternUS'],
  ['quebec', 'greenland'], ['quebec', 'easternUS'],
  ['greenland', 'iceland', 'sea'],
  ['westernUS', 'easternUS'], ['westernUS', 'centralAmerica'],
  ['easternUS', 'centralAmerica'],
  ['centralAmerica', 'venezuela', 'sea'],
  // Südamerika
  ['venezuela', 'peru'], ['venezuela', 'brazil'],
  ['peru', 'brazil'], ['peru', 'argentina'],
  ['brazil', 'argentina'], ['brazil', 'northAfrica', 'sea'],
  // Europa
  ['iceland', 'greatBritain', 'sea'], ['iceland', 'scandinavia'],
  ['greatBritain', 'scandinavia', 'sea'], ['greatBritain', 'northernEurope', 'sea'], ['greatBritain', 'westernEurope', 'sea'],
  ['scandinavia', 'northernEurope'], ['scandinavia', 'ukraine'],
  ['northernEurope', 'westernEurope'], ['northernEurope', 'southernEurope'], ['northernEurope', 'ukraine'],
  ['westernEurope', 'southernEurope'], ['westernEurope', 'northAfrica', 'sea'],
  ['southernEurope', 'middleEast'], ['southernEurope', 'egypt'], ['southernEurope', 'northAfrica'], ['southernEurope', 'ukraine'],
  ['ukraine', 'ural'], ['ukraine', 'afghanistan'], ['ukraine', 'middleEast'],
  // Afrika
  ['northAfrica', 'egypt'], ['northAfrica', 'eastAfrica'], ['northAfrica', 'congo'],
  ['egypt', 'eastAfrica'], ['egypt', 'middleEast'],
  ['eastAfrica', 'congo'], ['eastAfrica', 'southAfrica'], ['eastAfrica', 'madagascar'], ['eastAfrica', 'middleEast', 'sea'],
  ['congo', 'southAfrica'],
  ['southAfrica', 'madagascar'],
  // Asien
  ['ural', 'siberia'], ['ural', 'china'], ['ural', 'afghanistan'],
  ['siberia', 'yakutsk'], ['siberia', 'irkutsk'], ['siberia', 'mongolia'], ['siberia', 'china'],
  ['yakutsk', 'irkutsk'], ['yakutsk', 'kamchatka'],
  ['irkutsk', 'kamchatka'], ['irkutsk', 'mongolia'],
  ['kamchatka', 'japan'], ['kamchatka', 'mongolia'],
  ['mongolia', 'japan'], ['mongolia', 'china'],
  ['afghanistan', 'china'], ['afghanistan', 'middleEast'], ['afghanistan', 'india'],
  ['middleEast', 'india'],
  ['india', 'siam'], ['india', 'china'],
  ['china', 'siam'],
  ['siam', 'indonesia', 'sea'],
  // Australien
  ['indonesia', 'newGuinea'], ['indonesia', 'westernAustralia'], ['indonesia', 'easternAustralia', 'sea'],
  ['newGuinea', 'westernAustralia'], ['newGuinea', 'easternAustralia'],
  ['westernAustralia', 'easternAustralia'],
];

const byId = new Map(TERRITORIES.map((t) => [t.id, t]));

export function territoryById(id) {
  return byId.get(id);
}

export function neighborsOf(id) {
  const out = [];
  for (const [a, b] of CONNECTIONS) {
    if (a === id) out.push(b);
    else if (b === id) out.push(a);
  }
  return out;
}

export function isSeaRoute(a, b) {
  return CONNECTIONS.some(
    ([x, y, kind]) => kind === 'sea' && ((x === a && y === b) || (x === b && y === a)),
  );
}

export const CONTINENT_IDS = Object.keys(CONTINENTS);

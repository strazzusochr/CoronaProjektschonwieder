// Gebietsspezifische Biome (Phase-3-Ausbau, Blueprint): jedem der 42 Gebiete ist ein
// Biome zugeordnet, das Bodenfarbe und Architektur-Stil der Regionalansicht bestimmt.
// Reine Präsentationsdaten – ohne Einfluss auf Regeln.
export const BIOMES = {
  eis: { name: 'Eis und Tundra', ground: 0xb9c7d4, detail: 0x8fa3b5 },
  taiga: { name: 'Taiga', ground: 0x3f5c46, detail: 0x2d4534 },
  laubwald: { name: 'Laubwald', ground: 0x55704a, detail: 0x405a39 },
  steppe: { name: 'Steppe und Pampa', ground: 0x9a8f5c, detail: 0x7d7345 },
  wueste: { name: 'Wüste', ground: 0xc4a868, detail: 0xa8894e },
  mediterran: { name: 'Mediterran', ground: 0x8f9d5c, detail: 0x75833f },
  dschungel: { name: 'Dschungel', ground: 0x2f5e38, detail: 0x214a29 },
  savanne: { name: 'Savanne', ground: 0xa99a58, detail: 0x8b7c41 },
  gebirge: { name: 'Hochgebirge', ground: 0x7a7468, detail: 0x5e594f },
  insel: { name: 'Inseln und Küsten', ground: 0x5f7d54, detail: 0x496340 },
};

const BIOME_BY_TERRITORY = {
  alaska: 'taiga', northwestTerritory: 'taiga', greenland: 'eis',
  alberta: 'taiga', ontario: 'laubwald', quebec: 'taiga',
  westernUS: 'steppe', easternUS: 'laubwald', centralAmerica: 'dschungel',
  venezuela: 'dschungel', peru: 'gebirge', brazil: 'dschungel', argentina: 'steppe',
  iceland: 'eis', scandinavia: 'taiga', greatBritain: 'insel',
  northernEurope: 'laubwald', westernEurope: 'laubwald', southernEurope: 'mediterran', ukraine: 'steppe',
  northAfrica: 'wueste', egypt: 'wueste', eastAfrica: 'savanne',
  congo: 'dschungel', southAfrica: 'savanne', madagascar: 'insel',
  ural: 'taiga', siberia: 'taiga', yakutsk: 'eis', kamchatka: 'taiga',
  irkutsk: 'taiga', mongolia: 'steppe', japan: 'insel',
  afghanistan: 'gebirge', china: 'laubwald', middleEast: 'wueste',
  india: 'dschungel', siam: 'dschungel',
  indonesia: 'dschungel', newGuinea: 'dschungel',
  westernAustralia: 'wueste', easternAustralia: 'savanne',
};

export function biomeFor(territoryId) {
  return BIOME_BY_TERRITORY[territoryId] ?? 'laubwald';
}

export function biomeColors(territoryId) {
  const biome = BIOMES[biomeFor(territoryId)];
  return { ground: biome.ground, detail: biome.detail, name: biome.name };
}

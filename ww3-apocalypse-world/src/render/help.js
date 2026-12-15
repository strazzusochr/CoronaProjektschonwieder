// Inhalt des Hilfe-/Regelwerk-Overlays. Die Kontinent-Boni werden direkt aus den
// kanonischen Spieldaten (territories.js) generiert, damit Hilfe und Spiel nie
// auseinanderlaufen. Rein datengetrieben und node-testbar.
import { CONTINENTS, TERRITORIES } from '../world/territories.js';

export const HELP_CONTROLS = [
  ['Maus ziehen / Scrollen', 'Globus drehen & zoomen'],
  ['Klick auf Gebiet', 'Auswählen / Aktion ausführen'],
  ['E oder Enter', 'Phase beenden'],
  ['K', 'Kartensatz abgeben'],
  ['M', '2D-Taktikübersicht'],
  ['I', 'Bodenansicht an/aus'],
  ['S / L', 'Speichern / Laden'],
  ['N', 'Neue Partie'],
  ['H', 'Diese Hilfe'],
  ['Esc', 'Auswahl aufheben / Übersicht schließen'],
  ['+ / −', 'Zoom'],
];

export function continentBonusRows() {
  const counts = {};
  for (const t of TERRITORIES) counts[t.continent] = (counts[t.continent] ?? 0) + 1;
  return Object.values(CONTINENTS).map((c) => ({
    id: c.id,
    name: c.name,
    bonus: c.bonus,
    territories: counts[c.id] ?? 0,
  }));
}

export function buildHelpHtml() {
  const rows = continentBonusRows()
    .map((c) => `<tr><td>${c.name}</td><td>${c.territories}</td><td>+${c.bonus}</td></tr>`)
    .join('');
  const controls = HELP_CONTROLS
    .map(([key, desc]) => `<tr><td><kbd>${key}</kbd></td><td>${desc}</td></tr>`)
    .join('');
  return `
    <h2>Regelwerk-Kurzfassung</h2>
    <ol>
      <li><strong>Aufbau:</strong> Reihum Gebiete beanspruchen, dann Startarmeen (40/35/30/25) platzieren.</li>
      <li><strong>Verstärken:</strong> max(3, Gebiete ÷ 3) abgerundet + Kontinent-Boni für vollständig gehaltene Kontinente; Kartensätze bringen 4/6/8/10/12/15 (Eskalation), Zwangstausch ab 5 Karten.</li>
      <li><strong>Angriff:</strong> bis 3 Angreifer- vs. 2 Verteidiger-Würfel; jeder Würfelvergleich im Zweikampf geht bei Gleichstand an den Verteidiger.</li>
      <li><strong>Verlegen:</strong> 1× pro Runde Truppen über eine verbundene eigene Kette verschieben.</li>
      <li><strong>Sieg:</strong> alle 42 Gebiete kontrollieren; ein ausgeschalteter Gegner übergibt seine Gebietskarten.</li>
    </ol>
    <h3>Kontinent-Boni</h3>
    <table class="help-table">
      <thead><tr><th>Kontinent</th><th>Gebiete</th><th>Bonus</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <h3>Steuerung</h3>
    <table class="help-table">
      <tbody>${controls}</tbody>
    </table>
  `;
}

# WORLD WAR III: APOCALYPSE – 3D-Welt

Vollständige, spielbare 3D-Strategieumsetzung der 42-Gebiete-Welt (Blueprint-Basis
Masterplan 3.1): lebendiger Globus im Stil einer Brettspiel-Miniaturwelt (Referenz:
„Monopoly Plus“), kompletter Regelkern, KI-Gegner, Speichern/Laden, Seed-Replay,
3D-Brettübersicht.

## Starten

```bash
npm install
npm run dev      # Entwicklung: http://localhost:5183 (Port belegt? Vite wählt automatisch den nächsten freien)
npm test         # 54 Tests inkl. T1–T14, 100 KI-Partien, Raster, Präsentation, Wetter, Spielverlauf, Hilfe, Kontinentstatus, Kampfquoten und 3D-Brett (node --test)
npm run build    # Produktions-Build nach dist/
npm run preview  # Build-Vorschau: http://localhost:4183 (ebenso mit Port-Ausweichung)
```

## Spielumfang (implementiert)

- **Regelkern** (`src/rules/game.js`): Setup (Anspruch + Aufstellung, Startarmeen 40/35/30),
  Verstärkung (max(3, Gebiete/3) + Kontinent-Boni 5/2/5/3/7/2), Angriff mit Würfelvergleich
  (Verteidiger gewinnt Gleichstand), Nachziehen, **Karten** (42 Gebietskarten + 2 Joker,
  Sätze 4/6/8/10/12/15 Eskalation, +2-Bonus auf eigene Gebietskarten, Zwangstausch ab 5 Karten),
  Verlegen (1× pro Runde über verbundene eigene Gebiete), **Ausscheiden** mit Karteitransfer,
  **Sieg** (alle 42 Gebiete). Deterministisch: Seed + Befehlsprotokoll, Würfel nur im Regelkern.
- **KI** (`src/rules/ai.js`): spielt ausschließlich über dieselbe validierte Befehlsschnittstelle
  wie Menschen; eigene RNG (der Regel-RNG bleibt replay-neutral). Checkbox „KI-Spieler 2“.
- **3D-Welt** (`src/render/`): Globus mit prozeduraler Erdtextur, **echte Gebietsregionen als
  zusammenhängende Polygone auf den Landmassen** (sphärische Voronoi-Partition um die 42
  geografischen Ankerpunkte, `src/render/territoryRaster.js`; pixelgenaue Klick-Erkennung),
  **gebietsspezifische Biome** (Eis, Taiga, Dschungel, Wüste, Savanne, Steppe, Hochgebirge,
  Mediterran, Inseln …, `src/render/biomes.js`), **kontinentspezifische Architektur**
  (`src/render/cities.js`), Besitzfarben, Truppen-Figuren in Formation, Banner, Schiffe auf
  Seerouten, Wolken, Angriffseffekte; Kamera über **drei Maßstabsebenen** (Masterplan 3.1 §2):
  Planetare Übersicht, Regionale Ansicht („Hineinzoomen“) und **Immersive Bodenansicht**
  („Bodenansicht“/Taste I – Kamera wenige Meter über dem Gelände); **Tag/Nacht-Zyklus** mit
  rotierender Sonne (abschaltbar, Gebietsfarben bleiben durch die unbeleuchtete Overlayschicht
  jederzeit lesbar); **Wetter nach Biom** (`src/render/weather.js`): Regen im Wald/Dschungel,
  Schnee in Eis/Taiga/Gebirge, Wüstenstaub – aktiv in Regional- und Bodenansicht, an den
  Animations-Schalter gekoppelt.
- **Spielverlauf-Panel** (`src/render/history.js`): live Statistik (Runde, Gebiete, Angriffe,
  Eroberungen) und die letzten Befehle in lesbarer Form; **Replay-Export** als JSON
  (`ww3-replay-seed<seed>.json`, über `serialize()` replay-fähig).
- **Hilfe-/Regelwerk-Overlay** (`src/render/help.js`): Kurzfassung aller Regelphasen,
  Kontinent-Boni-Tabelle (direkt aus den kanonischen Spieldaten generiert – Hilfe und Spiel
  können nicht auseinanderlaufen) und Tastenübersicht; Taste H oder Button „Hilfe (H)“, Esc schließt.
- **Kontinent-Status-Panel** (`src/render/continentStatus.js`): live pro Kontinent, wer ihn
  vollständig hält (Bonus, Spielerfarbe) bzw. wie er aufgeteilt ist – direkt aus `game.owners`.
- **Kampf-Vorhersage** (`src/render/odds.js`): exakte Eroberungswahrscheinlichkeit und
  erwartete Angreifer-Verluste (geschlossene Würfelaufzählung + DP über alle Kampfverläufe,
  kein Zufall) in der Gebietsinfo während der Angriffsphase.
- **3D-Brettübersicht im Monopoly-Plus-Stil** (`src/render/board3d.js`, `src/render/boardLayout.js`,
  Referenz LbyvtfIu0YQ): abnehmbares Tisch-Brett mit Holzrand und Ozeanfläche; auf jeder
  Gebietsplatte ein **deterministisches Häuser-Cluster** (Anzahl = Truppenstärke, Wand/Roof-Meshes),
  Besitzfarbe als Platten- und Kantenfarbe, Namen/Zahlen als Sprites, Verbindungen als Linien;
  **Tag/Nacht-Zyklus** (mit dem Globus-Schalter koppelbar) mit **leuchtenden Fenstern** und
  Perimeter-Laternen, sanfter **Kamera-Schwenk** (OrbitControls, dreh- und zoombar, anklickbar);
  Layout/Bauplätze im reinen Modul `boardLayout.js` (Taste M bzw. „3D-Brett“).
- **Kampf-Darstellung & Sound** (`src/render/audio.js`, `src/render/effects.js`): prozedurale
  Würfel-, Verteidigungs-, Eroberungs- und Sieg-Klänge (WebAudio, keine Assets), Marsch-Animation
  der Truppen bei Eroberung, Angriffslinien, Ring-Puls. **Alle Animationen überspringbar**
  (Schalter „Animationen“, Default respektiert `prefers-reduced-motion`); der Regelzustand wird
  vor jeder Animation festgelegt und durch sie nie verändert.
- **Barrierefreiheit**: Tastatursteuerung (E/Enter = Phase beenden, K = Satz abgeben, M = 3D-Brett,
  S/L = Speichern/Laden, N = neue Partie, I = Bodenansicht, Esc = Auswahl aufheben/Übersicht,
  +/− = Zoom), Fokus-Rahmen, `aria-live`-Toasts, `aria-label` an Bedienelementen.
- **Persistence** (`src/rules/persistence.js`): Save = Seed + Befehlsprotokoll; Laden =
  deterministische Rekonstruktion; Browser-Speicher + JSON-Export über die UI.

## Bedienung

- **Setup-Dialog:** Spielerzahl (2–4), Seed, Start / gespeicherte Partie laden
- **Aufstellung:** Klick auf neutrales Gebiet = beanspruchen; Klick auf eigenes = Truppe setzen
- **Verstärkung:** Klick auf eigene Gebiete (+N im HUD); „Satz abgeben“ bei Kartenpflicht
- **Angriff:** eigenes Gebiet (≥ 2 Truppen), dann angrenzendes feindliches
- **Verlegen:** eigenes Gebiet, dann verbündetes (1 Truppe, 1× pro Runde)
- Rechte Leiste: Gebietsdetails, Nachbarn (klickbar), Hineinzoomen · 3D-Brett, Speichern/Laden
- Sieg-Overlay mit Replay-Hinweis; „Neue Partie“ jederzeit

## Architektur (Masterplan 3.1, Abschnitt 5)

| Schicht | Pfad | Inhalt |
|---|---|---|
| World Data | `src/world/territories.js` | 42 Gebiete, 6 Kontinente, 83 Verbindungen (kanonische Quelle) |
| Rules Core | `src/rules/game.js` | vollständiger Spielzustand, validierte Befehle, Seed-Replay |
| AI | `src/rules/ai.js` | legale Befehle über dieselbe Schnittstelle, keine Sonderregeln |
| Persistence | `src/rules/persistence.js` | Save/Load/Replay über Seed + Befehlsprotokoll |
| 3D World | `src/render/` | Globus, Figuren, Städte, Schiffe, Effekte, Wolken |
| Views/UI | `src/main.js`, `index.html`, `src/render/map2d.js` | 3D- und 2D-Ansichten, HUD |

**Trennung:** Der Regelkern allein bestimmt Besitz, Truppen, Würfel, Ausscheiden und Sieg.
Ansichten (3D, 2D, HUD) und Animationen lesen den Zustand und können ihn nie ändern
(durch Tests T14/T14b nachgewiesen).

## Verifikationsstand

| Test | Ergebnis |
|---|---|
| T1 Karte (42/6/83, reziprok, Seerouten) | ✅ bestanden |
| T2 Startaufstellung (Startarmeen 40/35/30) | ✅ bestanden |
| T3 Verstärkung (Basis + Kontinent-Boni) | ✅ bestanden |
| T4 Angriff (Illegalitäten, legaler Ablauf) | ✅ bestanden |
| T5 Würfelvergleich (deterministisch, Gleichstand → Verteidiger) | ✅ bestanden |
| T6 Nachziehen (legaler Truppenversatz) | ✅ bestanden |
| T7 Karten (Ziehen, Satzvalidierung, Eskalation) | ✅ bestanden |
| T8 Verlegen (1×/Runde, Verbindungspflicht) | ✅ bestanden |
| T9 Ausscheiden (Karteitransfer) | ✅ bestanden |
| T10 Sieg (42/42 → GAME_OVER) | ✅ bestanden |
| T11 Replay (Seed + Befehle identisch, anderes Seed anders) | ✅ bestanden |
| T12 KI (nur legale Befehle, keine Truppen aus dem Nichts) | ✅ bestanden |
| T13 Save/Load (Roundtrip + Weiterspielen deterministisch) | ✅ bestanden |
| T14 Ansichten (Views/Berechnungen ändern den Regelzustand nicht) | ✅ bestanden |
| T15: **100 vollständige KI-Partien**, 0 Fehler, 0 Schrittlimit, längste 579 Züge | ✅ bestanden |

Gesamt: **27/27 Tests** (`npm test`), Produktions-Build ✅.

## Blueprint-Status (ehrlich markiert)

- ⚠️ **Regelbasis:** Standard-Risiko. Die verbindliche freigegebene Spezifikation
  (Masterplan 3.0, Abschnitt 3) liegt in dieser Arbeitsumgebung nicht vor; vor Owner-Freigabe
  ist sie einzusetzen und T1–T14 dagegen erneut zu führen.
- ⚠️ **Optik:** prozedurale Platzhalter (vereinfachte Küstenlinien, Low-Poly-Figuren/Städte),
  keine finalen Art-Assets; gebietsspezifische Biome/Architektur folgen in Phase 3.
- ⚠️ **Nicht verifiziert in dieser Umgebung:** visuelle Browser-Sichtprüfung und
  Performance-Messung auf Zielhardware (keine fingierten Messwerte).
- ⚠️ **Nicht unabhängig geprüft:** kein eigenständiger Reviewer verfügbar; nur Selbstprüfung.

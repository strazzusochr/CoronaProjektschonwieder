# WORLD WAR III: APOCALYPSE – 3D-Welt-Blaupause

Interaktive 3D-Spielwelt (Blueprint) für die 42-Gebiete-Risiko-Welt aus **Masterplan 3.1**:
Globus mit allen Gebieten, Besitzfarben, Truppen-Figuren, Städten, Verbindungen (inkl.
Seerouten) und Kamera-Zoom von der Planetenansicht in die Region – angereichert im Stil
einer lebendigen Brettspiel-Welt (Referenz: „Monopoly Plus“-Brett als 3D-Miniaturwelt).

## Starten

```bash
npm install
npm run dev      # Entwicklung: http://localhost:5173
npm test         # 14 Regel- und Daten-Invariante-Tests (node --test)
npm run build    # Produktions-Build nach dist/
```

## Bedienung

- **Ziehen:** Globus drehen · **Scrollen:** Zoom · **Klick auf Gebiet:** auswählen
- **Aufstellungsphase:** Klick auf neutrales Gebiet = beanspruchen, Klick auf eigenes = +1 Truppe
- **Angriffsphase:** eigenes Gebiet (≥ 2 Truppen) anklicken, dann angrenzendes feindliches
- **Verlegungsphase:** eigenes Gebiet, dann verbündetes (verschiebt 1 Truppe über verbundene eigene Gebiete)
- Rechte Leiste: Gebietsinfos + Nachbarn (klickbar) + „Hineinzoomen“
- Unten links: Verbindungen / Namen / Wolken ein- und ausschalten, Globus-Ansicht
- **Lebendige Welt:** Schiffe fahren auf den Seerouten, Wolken ziehen, Figuren wiegen sich,
  Banner wehen; der Globus rotiert sanft weiter, solange niemand interagiert und die Kamera
  ausgezoomt ist. Angriffe zeigen eine Effektlinie und einen Ring-Puls – **nach**dem der
  Regelkern das Würfelergebnis festgelegt hat (reine Darstellung, überspringbar).

## Architektur (Masterplan 3.1, Abschnitt 5)

| Schicht | Pfad | Inhalt |
|---|---|---|
| World Data | `src/world/territories.js` | 42 Gebiete, 6 Kontinente, 83 Verbindungen (eine kanonische Quelle) |
| Rules Core | `src/rules/game.js` | deterministischer Zustand, validierte Befehle, Seed-Replay, Würfel VOR Animation |
| 3D World | `src/render/` | Globus-Textur, Gebietsflecken, Figuren, Städte, Wolken, Verbindungen |
| Views/UI | `src/main.js`, `index.html` | Auswahl, Kameraflüge, HUD – schreiben keine Regeln |

**Getrennte Zuständigkeiten:** Der Regelkern bestimmt Besitz, Truppen, Würfel und Endzustand.
Die 3D-Schicht (Kamera, Flash-Animation, Figuren) stellt nur dar und kann den Spielstand nicht
ändern. Würfel werden berechnet, bevor die Kampf-Anzeige läuft.

## Blueprint-Status (ehrlich markiert)

- ✅ **Ausgeführt:** 14/14 Tests (`npm test`), Produktions-Build (`npm run build`).
- ⚠️ **Regelkern = Platzhalter:** Die verbindliche Regel-Spezifikation (Masterplan 3.0,
  Abschnitt 3) liegt in dieser Arbeitsumgebung nicht vor. Umgesetzt ist ein Minimal-Kern nach
  Standard-Risiko (Claim/Deploy/Attack/Fortify, Seed-Replay). Vor der Phase-1-Abnahme durch die
  freigegebene Spezifikation ersetzen und T1–T14 dagegen prüfen.
- ⚠️ **Optik = Prozedural-Platzhalter:** Küstenlinien sind stark vereinfacht, Figuren/Städte sind
  wiederverwendbare Low-Poly-Assets, keine finalen Art-Assets (keine Platzhalter als final ausgeben).
- ⚠️ **Nicht verifiziert in dieser Umgebung:** visuelle Sichtprüfung im Browser, Performance-Messung
  auf Zielhardware (keine fingierten Messwerte).
- ⚠️ **Nicht unabhängig geprüft:** kein eigenständiger Reviewer verfügbar; nur Selbstprüfung.

## Nächste Schritte (Phase 1 → 2)

1. Freigegebene Regel-Spezifikation einsetzen, T1–T14 + 100 KI-Partien + Seed-Replay.
2. Gebietsflecken durch echte Gebietspolygone auf der Kugel ersetzen (kanonische Datenquelle).
3. Regionale Immersionsansicht: gebietsspezifische Biome/Architektur, LOD/Streaming.

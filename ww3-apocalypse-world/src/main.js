// Bootstrap: Der statische Ladebildschirm (index.html) wird dem Browser zum Zeichnen
// überlassen, BEVOR der schwergewichtige Welt-Aufbau (Erdtextur, Voronoi-Raster,
// Städte, Figuren) synchron startet – sonst wirkt die Seite beim Laden eingefroren.
await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
await import('./game-main.js');

import { defineConfig } from 'vite';

// Dev-Server: ungewöhnlicher Standard-Port (5183), keine Kollision mit 5173/3000.
// strictPort: false => wenn der Port belegt ist, wählt Vite automatisch den nächsten
// freien Port und gibt die tatsächlich genutzte Adresse im Terminal aus.
export default defineConfig({
  server: {
    host: 'localhost',
    port: 5183,
    strictPort: false,
  },
  preview: {
    host: 'localhost',
    port: 4183,
    strictPort: false,
  },
});

import './ui/style.css';
import './ui/menus.css';
import { App } from './app';
import { newDay } from './meta/economy';
import { loadSave } from './meta/save';
import { startAds } from './meta/ads';
import { startShop } from './meta/shop';
import { installQuit } from './ui/flows';
import { title } from './ui/title';

async function start() {
  await loadSave(); newDay(); installQuit(); const root = document.getElementById('root')!; if (!document.createElement('canvas').getContext('webgl2')) { document.getElementById('boot')!.textContent = 'FIGHT SHIFT needs WebGL 2, which this device does not offer.'; return; }
  await Promise.race([Promise.all(['Bungee', 'BungeeInline', 'Marker', '700 16px Barlow', '500 16px Barlow'].map((f) => document.fonts.load(/\d/.test(f) ? f : `16px ${f}`))), new Promise((r) => setTimeout(r, 2500))]);
  const app = new App(root); app.go(title); document.getElementById('boot')?.remove(); (window as any).app = app; void startShop(); void startAds();
}
void start();

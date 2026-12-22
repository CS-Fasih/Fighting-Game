// Speaks every line in the game with Kokoro (open model, Apache-2.0). Needs: npm i kokoro-js
// usage: node voices.mjs lines.json outdir
import { readFileSync, existsSync, mkdirSync } from 'node:fs'; import { KokoroTTS } from 'kokoro-js';
const [, , src, out] = process.argv; const L = JSON.parse(readFileSync(src, 'utf8')); mkdirSync(out, { recursive: true }); const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
for (const l of L) { const f = `${out}/${l.id}.wav`; if (existsSync(f)) continue; const a = await tts.generate(l.text, { voice: l.voice, speed: l.speed ?? 1 }); await a.save(f); } console.log(L.length, 'lines');

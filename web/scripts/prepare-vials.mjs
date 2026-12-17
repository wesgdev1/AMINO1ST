/**
 * Prepara los renders de viales (web/viales/*.png, fondo transparente) para la animación:
 *  1. Elimina el halo de color semitransparente (umbral suave del canal alfa).
 *  2. Endereza el vial calculando su eje principal (momentos de la máscara).
 *  3. Recorta y reduce a 720 px de alto → src/assets/vials/<id>.png (caja de la verificación)
 *  4. Variante sin enderezar (inclinación natural) → src/assets/vials/float/<id>.png (viales flotantes)
 * Astro genera después las versiones AVIF/WebP.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = 'src/assets/vials';
mkdirSync(OUT + '/float', { recursive: true });

const vials = [
  { id: 'tesamorelin', src: 'viales/Vial de Tesamorelina Amino First.png' },
  { id: 'retatrutide', src: 'viales/Vial de péptidos RETATRUTIDA en primer plano.png' },
  { id: 'ghk-cu', src: 'viales/Vial de péptidos GHK-Cu 50 MG.png' },
  { id: 'nad', src: 'viales/Vial de NAD+ con etiqueta púrpura.png' },
];

const A0 = 170, A1 = 235; // rampa alfa: < A0 transparente, > A1 opaco

for (const v of vials) {
  const { data, info } = await sharp(v.src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;

  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = data[i + 3];
      const t = Math.max(0, Math.min(1, (a - A0) / (A1 - A0)));
      data[i + 3] = Math.round(t * 255);
      if (t > 0.5) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
    }
  }
  const mx = sx / n, my = sy / n;
  const axis = 0.5 * Math.atan2(2 * (sxy / n - mx * my), sxx / n - mx * mx - (syy / n - my * my)) * (180 / Math.PI);
  const rotation = 90 - axis; // grados en sentido horario para dejar el vial vertical

  const straight = await sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .rotate(rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp(straight).trim({ threshold: 1 }).resize({ height: 720 }).png({ compressionLevel: 9 }).toFile(`${OUT}/${v.id}.png`);
  await sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).resize({ height: 960 }).png({ compressionLevel: 9 }).toFile(`${OUT}/float/${v.id}.png`);
  const m = await sharp(`${OUT}/${v.id}.png`).metadata();
  console.log(v.id, `rot ${rotation.toFixed(1)}°`, `${m.width}x${m.height}`);
}

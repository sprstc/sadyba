/**
 * ============================================================================
 * src/models/Materials.js
 * Centralny Menedżer Materiałów PBR i Tekstur Proceduralnych HTML5 <canvas>.
 * Wszystkie tekstury generowane są w locie w pamięci (100% odporności na 404/CORS),
 * z mapami chropowatości/bump i powtarzaniem (RepeatWrapping).
 * ============================================================================
 */

import * as THREE from 'three';

export class MaterialsManager {
  constructor() {
    this.textures = {};
    this.materials = {};
    this.xrayActive = false;
    this._initTextures();
    this._initMaterials();
  }

  /**
   * Pomocnicza funkcja tworząca powtarzalną teksturę DataTexture z bufora CPU.
   * Użycie willReadFrequently + DataTexture + zwolnienie <canvas> (width=0) eliminuje
   * błąd przepełnienia kontekstów GPU (Accelerated 2D Canvas + WebGL SharedImage crash) w Chrome na Androidzie!
   */
  _createCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const scale = isMobile && width > 256 ? 0.5 : 1.0;
    const w = Math.max(64, Math.floor(width * scale));
    const h = Math.max(64, Math.floor(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    drawFn(ctx, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const rawBytes = new Uint8Array(imgData.data.buffer.slice(0));

    // Natychmiast zwolnij pamięć pomocniczego elementu 2D <canvas>
    canvas.width = 0;
    canvas.height = 0;

    const tex = new THREE.DataTexture(rawBytes, w, h, THREE.RGBAFormat);
    tex.flipY = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = !isMobile;
    tex.minFilter = isMobile ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  _initTextures() {
    // 1. Dachówka karpiówka w koronkę (z naturalną patyną ogrodu)
    this.textures.karpiowka = this._createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#5c261a';
      ctx.fillRect(0, 0, w, h);
      const rows = 10;
      const cols = 8;
      const rowH = h / rows;
      const colW = w / cols;

      for (let r = rows; r >= -1; r--) {
        const y = r * rowH;
        const offsetX = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offsetX;
          const hueShift = ((r * 17 + c * 31) % 24) - 12;
          const baseR = 138 + hueShift;
          const baseG = 58 + Math.floor(hueShift * 0.4);
          const baseB = 40 + Math.floor(hueShift * 0.3);

          // Cień pod noskiem dachówki
          ctx.fillStyle = 'rgba(15, 6, 4, 0.55)';
          ctx.beginPath();
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + colW - 2, y);
          ctx.lineTo(x + colW - 2, y + rowH * 0.85);
          ctx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.38, x + 2, y + rowH * 0.85);
          ctx.closePath();
          ctx.fill();

          // Korpus dachówki karpiówki
          const grad = ctx.createLinearGradient(x, y, x, y + rowH * 1.15);
          grad.addColorStop(0, `rgb(${baseR - 18}, ${baseG - 10}, ${baseB - 8})`);
          grad.addColorStop(0.6, `rgb(${baseR}, ${baseG}, ${baseB})`);
          grad.addColorStop(1, `rgb(${baseR + 12}, ${baseG + 6}, ${baseB + 4})`);
          ctx.fillStyle = grad;

          ctx.beginPath();
          ctx.moveTo(x + 3, y);
          ctx.lineTo(x + colW - 3, y);
          ctx.lineTo(x + colW - 3, y + rowH * 0.78);
          ctx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.28, x + 3, y + rowH * 0.78);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(30, 12, 8, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }, 6, 5);

    // 2. Klepka dębowa w klasyczną jodełkę (Herringbone Oak Parquet)
    this.textures.parquet = this._createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#b68349';
      ctx.fillRect(0, 0, w, h);

      const step = 64;
      for (let y = -step; y < h + step; y += step) {
        for (let x = -step; x < w + step; x += step) {
          const shade1 = 175 + ((x + y) % 25);
          const shade2 = 158 + ((x * 3 + y) % 22);

          // Klepka lewa-skos
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = `rgb(${shade1}, ${Math.floor(shade1 * 0.71)}, ${Math.floor(shade1 * 0.41)})`;
          ctx.fillRect(0, 0, step * 0.96, step * 0.32);
          ctx.strokeStyle = 'rgba(65, 40, 18, 0.35)';
          ctx.strokeRect(0, 0, step * 0.96, step * 0.32);
          ctx.restore();

          // Klepka prawa-skos
          ctx.save();
          ctx.translate(x + step * 0.5, y);
          ctx.rotate(-Math.PI / 4);
          ctx.fillStyle = `rgb(${shade2}, ${Math.floor(shade2 * 0.7)}, ${Math.floor(shade2 * 0.39)})`;
          ctx.fillRect(0, 0, step * 0.96, step * 0.32);
          ctx.strokeStyle = 'rgba(65, 40, 18, 0.35)';
          ctx.strokeRect(0, 0, step * 0.96, step * 0.32);
          ctx.restore();
        }
      }
    }, 4, 4);

    // 3. Wątek ceglany pełny / płyta Kleina
    this.textures.brick = this._createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#c8c2b4'; // spoiny wapienne
      ctx.fillRect(0, 0, w, h);
      const rows = 12;
      const cols = 6;
      const rH = h / rows;
      const cW = w / cols;

      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = ((r * 19 + c * 29) % 30) - 15;
          ctx.fillStyle = `rgb(${168 + v}, ${76 + Math.floor(v * 0.5)}, ${54 + Math.floor(v * 0.4)})`;
          ctx.fillRect(c * cW + off + 3, r * rH + 3, cW - 6, rH - 6);
        }
      }
    }, 3, 3);

    // 4. Tynk szlachetny elewacji (jasny szaro-kremowy z fakturą)
    this.textures.plaster = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#dcd9d0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4500; i++) {
        const x = (i * 73) % w;
        const y = (i * 137) % h;
        const alpha = (i % 5) * 0.015;
        ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(60,58,52,${alpha})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }, 5, 5);

    // 5. Boazeria drewniana pionowa (korytarz i klatka schodowa)
    this.textures.wainscoting = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      const slats = 12;
      const sW = w / slats;
      for (let i = 0; i < slats; i++) {
        const delta = ((i * 13) % 16) - 8;
        ctx.fillStyle = `rgb(${146 + delta}, ${94 + delta}, ${48 + Math.floor(delta * 0.5)})`;
        ctx.fillRect(i * sW, 0, sW - 2, h);
        ctx.fillStyle = '#4a2c14';
        ctx.fillRect((i + 1) * sW - 2, 0, 2, h);
      }
    }, 3, 1);

    // 6. Mozaika ceramiczna werandy i łazienki (wzorzysta krata z fotografii)
    this.textures.mosaic = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#8b8378';
      ctx.fillRect(0, 0, w, h);
      const n = 16;
      const cell = w / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const isBorder = r % 4 === 0 || c % 4 === 0;
          const isCenter = r % 4 === 2 && c % 4 === 2;
          if (isBorder) {
            ctx.fillStyle = '#5e646e'; // grafitowo-niebieski pas
          } else if (isCenter) {
            ctx.fillStyle = '#c87d4b'; // terakotowy akcent
          } else {
            ctx.fillStyle = '#d8be98'; // ciepły beż
          }
          ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
        }
      }
    }, 5, 5);

    // 7. Lastriko (stopnie wejściowe i parapety)
    this.textures.terrazzo = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#9ea3a8';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const x = (i * 53) % w;
        const y = (i * 97) % h;
        const sz = 2 + (i % 4);
        ctx.fillStyle = i % 3 === 0 ? '#eef2f6' : i % 3 === 1 ? '#475569' : '#cbd5e1';
        ctx.fillRect(x, y, sz, sz);
      }
    }, 2, 2);

    // 8. Płytki tarasowe i schody ogrodowe klinkierowe
    this.textures.terraceTile = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#645f58';
      ctx.fillRect(0, 0, w, h);
      const grid = 4;
      const sz = w / grid;
      for (let r = 0; r < grid; r++) {
        for (let c = 0; c < grid; c++) {
          const d = ((r + c) % 2) * 6;
          ctx.fillStyle = `rgb(${204 + d}, ${198 + d}, ${186 + d})`;
          ctx.fillRect(c * sz + 3, r * sz + 3, sz - 6, sz - 6);
        }
      }
    }, 4, 4);

    // 9. Blacha cynkowa patynowana (lukarny, obróbki, rynny)
    this.textures.zinc = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#7c858e');
      grad.addColorStop(0.5, '#949ea8');
      grad.addColorStop(1, '#6c757e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Rąbki stojące blachy
      ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
      for (let x = 0; x < w; x += 64) {
        ctx.fillRect(x, 0, 3, h);
      }
    }, 2, 2);

    // 10. Deska tarasowa ryflowana (modrzew / drewno egzotyczne za drzwiami HS)
    this.textures.woodenDeck = this._createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#3d2817';
      ctx.fillRect(0, 0, w, h);
      const planks = 8;
      const pH = h / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * pH;
        const v = ((i * 23) % 24) - 12;
        const grad = ctx.createLinearGradient(0, y, w, y + pH);
        grad.addColorStop(0, `rgb(${156 + v}, ${106 + Math.floor(v * 0.7)}, ${64 + Math.floor(v * 0.4)})`);
        grad.addColorStop(0.5, `rgb(${168 + v}, ${116 + Math.floor(v * 0.7)}, ${70 + Math.floor(v * 0.4)})`);
        grad.addColorStop(1, `rgb(${144 + v}, ${96 + Math.floor(v * 0.7)}, ${56 + Math.floor(v * 0.4)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, y + 3, w, pH - 6);
        // Delikatne ryflowanie deski
        ctx.fillStyle = 'rgba(42, 24, 10, 0.16)';
        for (let g = 8; g < pH - 8; g += 8) {
          ctx.fillRect(0, y + g, w, 1.5);
        }
      }
    }, 3, 4);

    // 11. Nowoczesna ciepła podłoga (ogrzewanie podłogowe ZMIANA 7.1 – szerokie deski dębowe)
    this.textures.modernOak = this._createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#b48a5a';
      ctx.fillRect(0, 0, w, h);
      const planks = 6;
      const pH = h / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * pH;
        const v = ((i * 19) % 18) - 9;
        ctx.fillStyle = `rgb(${202 + v}, ${166 + Math.floor(v * 0.8)}, ${122 + Math.floor(v * 0.6)})`;
        ctx.fillRect(0, y + 1, w, pH - 2);
        ctx.fillStyle = 'rgba(80, 52, 24, 0.25)';
        ctx.fillRect(0, y, w, 1.5);
        const jointX = ((i * 173 + 90) % (w - 80)) + 40;
        ctx.fillRect(jointX, y, 1.5, pH);
      }
    }, 3, 4);

    // 12. Płytki gorseciki / francuska mozaika łazienkowa i wiatrołapu (z e-maila!)
    this.textures.gorseciki = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#d4cfc5'; // jasna fuga
      ctx.fillRect(0, 0, w, h);
      const n = 8;
      const cell = w / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = c * cell;
          const y = r * cell;
          const isAccent = (r + c) % 4 === 0;
          ctx.fillStyle = isAccent ? '#5a6354' : (r + c) % 2 === 0 ? '#edeae2' : '#ded8cc';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, cell - 4, cell - 4, 5);
          ctx.fill();
        }
      }
    }, 5, 5);

    // 13. Naturalny kamień / kwarcyt na blaty kuchenne (solidny kamień wg e-maila)
    this.textures.stoneCounter = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e8e3d9';
      ctx.fillRect(0, 0, w, h);
      // Delikatne ciepłe użylenie kamienne
      ctx.strokeStyle = 'rgba(138, 126, 110, 0.24)';
      for (let i = 0; i < 14; i++) {
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        const sy = (i * 29) % h;
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(w * 0.35, sy + ((i % 2) ? 28 : -22), w * 0.65, sy + ((i % 3) ? -25 : 22), w, (sy + 16) % h);
        ctx.stroke();
      }
    }, 2, 2);

    // 14. Tkanina bouclé / plecionka lniana (sofy, dywany, zasłony)
    this.textures.boucle = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e5ded2';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          const v = ((x * 13 + y * 29) % 20) - 10;
          ctx.fillStyle = `rgb(${228 + v}, ${220 + v}, ${208 + v})`;
          ctx.fillRect(x, y, 3, 3);
        }
      }
    }, 6, 6);

    // 15. Ryflowany dąb (fronty wyspy / zabudowa ściany TV)
    this.textures.flutedOak = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      const flutes = 24;
      const fw = w / flutes;
      for (let i = 0; i < flutes; i++) {
        const x = i * fw;
        const grad = ctx.createLinearGradient(x, 0, x + fw, 0);
        grad.addColorStop(0, '#785432');
        grad.addColorStop(0.35, '#bc8e5c');
        grad.addColorStop(0.75, '#a47748');
        grad.addColorStop(1, '#5e4024');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, fw, h);
      }
    }, 2, 1);

    // 16. Miękki cień kontaktowy AO (pod sofy, stoły, łóżka, wyspę – natychmiastowy realizm!)
    this.textures.contactShadow = this._createCanvasTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.5);
      grad.addColorStop(0.0, 'rgba(12, 10, 8, 0.44)');
      grad.addColorStop(0.65, 'rgba(12, 10, 8, 0.22)');
      grad.addColorStop(1.0, 'rgba(12, 10, 8, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1);
    this.textures.contactShadow.wrapS = THREE.ClampToEdgeWrapping;
    this.textures.contactShadow.wrapT = THREE.ClampToEdgeWrapping;

    // 17. Obraz artystyczny na ścianę (ciepłe kolory wnoszące akcent do stonowanej bazy wg e-maila!)
    this.textures.artCanvasWarm = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f2ece1';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#c26d43';
      ctx.beginPath();
      ctx.arc(w * 0.38, h * 0.45, w * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c6e52';
      ctx.beginPath();
      ctx.arc(w * 0.65, h * 0.62, w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(w * 0.18, h * 0.66, w * 0.54, h * 0.16);
      ctx.strokeStyle = '#2c2621';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.24);
      ctx.quadraticCurveTo(w * 0.55, h * 0.12, w * 0.80, h * 0.44);
      ctx.stroke();
    }, 1, 1);

    // 18. Monokrystaliczne ogniwa Full Black (N-Type ABC / HPBC 2.0 – bez przednich busbarów)
    this.textures.pvFullBlack = this._createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, w, h);
      const cols = 6;
      const rows = 12;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * ch;
          const tint = ((r * 7 + c * 11) % 7) - 3;
          const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
          grad.addColorStop(0, `rgb(${12 + tint}, ${16 + tint}, ${26 + tint})`);
          grad.addColorStop(0.5, `rgb(${16 + tint}, ${22 + tint}, ${36 + tint})`);
          grad.addColorStop(1, `rgb(${10 + tint}, ${14 + tint}, ${23 + tint})`);
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1.2, y + 1.2, cw - 2.4, ch - 2.4);
          // Subtelna czarna przerwa między ogniwami (ZeroGap / Full Black)
          ctx.strokeStyle = 'rgba(4, 6, 10, 0.88)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x + 0.6, y + 0.6, cw - 1.2, ch - 1.2);
        }
      }
    }, 1, 1);
  }

  _initMaterials() {
    this.materials = {
      // Mury i tynki zewnętrzne
      facadePlaster: new THREE.MeshStandardMaterial({
        name: 'Tynk szlachetny elewacji (1955/1966)',
        map: this.textures.plaster,
        color: 0xe2dfd7,
        roughness: 0.86,
        metalness: 0.02,
      }),
      facadeTwin: new THREE.MeshStandardMaterial({
        name: 'Tynk segmentu bliźniaczego A (południowego)',
        map: this.textures.plaster,
        color: 0xd8d3c8,
        roughness: 0.88,
        metalness: 0.02,
      }),
      plinthPlaster: new THREE.MeshStandardMaterial({
        name: 'Cokół podziemia (tynk bordowo-brunatny)',
        map: this.textures.plaster,
        color: 0x613b38,
        roughness: 0.9,
        metalness: 0.04,
      }),
      foundationConcrete: new THREE.MeshStandardMaterial({
        name: 'Ławy fundamentowe betonowe Rw=110',
        color: 0x646a70,
        roughness: 0.95,
        metalness: 0.05,
      }),
      basementWall: new THREE.MeshStandardMaterial({
        name: 'Mur piwniczny 51 cm (cegła pełna na zaprawie 1:4)',
        map: this.textures.brick,
        color: 0xcbc6bc,
        roughness: 0.88,
      }),
      interiorWall: new THREE.MeshStandardMaterial({
        name: 'Tynk wewnętrzny wapienny malowany klejowo',
        color: 0xf4f1ea,
        roughness: 0.82,
        metalness: 0.01,
      }),
      partitionWall: new THREE.MeshStandardMaterial({
        name: 'Ścianka działowa 12 cm z cegły dziurawki',
        color: 0xede8dd,
        roughness: 0.84,
      }),
      corniceWhite: new THREE.MeshStandardMaterial({
        name: 'Gzyms podokapowy ciągniony',
        color: 0xf8f6f0,
        roughness: 0.72,
      }),

      // Stropy Kleina i stal konstrukcyjna
      steelBeamINP: new THREE.MeshStandardMaterial({
        name: 'Belka stalowa walcowana I NP 24 / 22 (z rozbiórki, miniowana)',
        color: 0x7f2f24,
        roughness: 0.42,
        metalness: 0.78,
      }),
      steelTrimmer: new THREE.MeshStandardMaterial({
        name: 'Wymian stalowy klatki schodowej I NP 14',
        color: 0xb45309,
        roughness: 0.36,
        metalness: 0.82,
      }),
      kleinBrickPlate: new THREE.MeshStandardMaterial({
        name: 'Płyta ceramiczna Kleina zbrojona bednarką / Ø 6 mm',
        map: this.textures.brick,
        color: 0xc26d53,
        roughness: 0.85,
      }),
      kleinSlagFill: new THREE.MeshStandardMaterial({
        name: 'Zagruzowanie stropu Kleina (polepa ceglano-wapienna 9 cm)',
        color: 0x8c7a6b,
        roughness: 0.94,
      }),

      // Posadzki
      oakParquet: new THREE.MeshStandardMaterial({
        name: 'Klepka dębowa w jodełkę',
        map: this.textures.parquet,
        bumpMap: this.textures.parquet,
        bumpScale: 0.008,
        roughness: 0.34,
        metalness: 0.06,
      }),
      verandaMosaic: new THREE.MeshStandardMaterial({
        name: 'Posadzka mozaikowa werandy i łazienki',
        map: this.textures.mosaic,
        roughness: 0.45,
        metalness: 0.05,
      }),
      terrazzo: new THREE.MeshStandardMaterial({
        name: 'Lastriko (schody wejściowe, parapety, kuchnia)',
        map: this.textures.terrazzo,
        roughness: 0.48,
        metalness: 0.06,
      }),
      terraceTiles: new THREE.MeshStandardMaterial({
        name: 'Płytki tarasu I piętra (15,9 m²)',
        map: this.textures.terraceTile,
        roughness: 0.65,
      }),
      clinkerStairs: new THREE.MeshStandardMaterial({
        name: 'Stopnie ogrodowe z terakoty klinkierowej',
        color: 0x9e4b3b,
        roughness: 0.58,
      }),
      basementFloor: new THREE.MeshStandardMaterial({
        name: 'Posadzka betonowa podziemia i garaży',
        color: 0x6e7378,
        roughness: 0.88,
      }),
      atticPineFloor: new THREE.MeshStandardMaterial({
        name: 'Deski sosnowe poddasza',
        color: 0xba8c56,
        roughness: 0.68,
      }),

      // Drewno konstrukcyjne, schody i stolarka
      oakStairs: new THREE.MeshStandardMaterial({
        name: 'Dębowe schody zabiegowe polerowane',
        color: 0x8f5b2d,
        roughness: 0.34,
        metalness: 0.06,
      }),
      wainscotingWood: new THREE.MeshStandardMaterial({
        name: 'Boazeria drewniana korytarza',
        map: this.textures.wainscoting,
        roughness: 0.46,
      }),
      roofTimber: new THREE.MeshStandardMaterial({
        name: 'Drewno sosnowe więźby dachowej stolcowo-kleszczowej',
        color: 0xa67442,
        roughness: 0.76,
      }),
      windowFrameWhite: new THREE.MeshStandardMaterial({
        name: 'Stolarka okienna drewniana skrzynkowa/zespolona biała',
        color: 0xf8fafc,
        roughness: 0.35,
      }),
      doorWood: new THREE.MeshStandardMaterial({
        name: 'Stolarka drzwiowa drewniana płycinowa',
        color: 0x7c4d25,
        roughness: 0.42,
      }),
      porchWoodDark: new THREE.MeshStandardMaterial({
        name: 'Ciemnobrązowe drewno malowane (poręcze i słupy ganku wejściowego)',
        color: 0x543428,
        roughness: 0.66,
        metalness: 0.04,
      }),
      garageDoorMat: new THREE.MeshStandardMaterial({
        name: 'Brama garażowa dwuskrzydłowa stalowo-drewniana',
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.35,
      }),

      // Dach, blacharka i szkło
      roofTileKarpiowka: new THREE.MeshStandardMaterial({
        name: 'Dachówka ceramiczna karpiówka podwójnie w koronkę',
        map: this.textures.karpiowka,
        roughness: 0.74,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
      ridgeTileMat: new THREE.MeshStandardMaterial({
        name: 'Gąsiory grzbietowe i kalenicowe ceramiczne',
        color: 0x7c2d1e,
        roughness: 0.68,
      }),
      zincFlashing: new THREE.MeshStandardMaterial({
        name: 'Blacha cynkowa (lukarny pulpitowe, obróbki, rynny)',
        map: this.textures.zinc,
        color: 0x94a3b8,
        roughness: 0.42,
        metalness: 0.68,
      }),
      dormerZincSilver: new THREE.MeshStandardMaterial({
        name: 'Blacha cynkowa srebrna na rąbek stojący (lukarny i wyłaz Segmentu B)',
        map: this.textures.zinc,
        color: 0xcbd5e1,
        roughness: 0.48,
        metalness: 0.52,
      }),
      dormerSheetBrown: new THREE.MeshStandardMaterial({
        name: 'Blacha rdzawo-brązowa (lukarny i pas nadrynnowy Segmentu A)',
        map: this.textures.zinc,
        color: 0x724337,
        roughness: 0.62,
        metalness: 0.32,
      }),
      chimneyCapDark: new THREE.MeshStandardMaterial({
        name: 'Ciemna czapa i obróbka komina centralnego',
        color: 0x4b3d39,
        roughness: 0.68,
        metalness: 0.22,
      }),
      chimneySlotDark: new THREE.MeshStandardMaterial({
        name: 'Wnęki wylotów wentylacyjnych komina',
        color: 0x1a1d21,
        roughness: 0.95,
      }),
      glassClear: new THREE.MeshStandardMaterial({
        name: 'Szkło okienne przezierne',
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      glassOrnamental: new THREE.MeshStandardMaterial({
        name: 'Szkło ornamentowe drzwi salonu',
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.52,
        roughness: 0.35,
        metalness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),

      // Zieleń, winorośl i otoczenie
      grapevineLeaf: new THREE.MeshStandardMaterial({
        name: 'Winorośl ogrodowa na werandzie i tarasie',
        color: 0x3f7d28,
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
      grapevineStem: new THREE.MeshStandardMaterial({
        name: 'Pędy zdrewniałe winorośli',
        color: 0x4a3525,
        roughness: 0.88,
      }),
      railingSteel: new THREE.MeshStandardMaterial({
        name: 'Balustrada stalowa kuta / spawana',
        color: 0x27272a,
        roughness: 0.45,
        metalness: 0.75,
      }),
      castIronWhite: new THREE.MeshStandardMaterial({
        name: 'Żeliwne meble ogrodowe na tarasie (białe)',
        color: 0xf1f5f9,
        roughness: 0.35,
        metalness: 0.4,
      }),
      castIronBoiler: new THREE.MeshStandardMaterial({
        name: 'Historyczny kocioł żeliwny C.O.',
        color: 0x3b2f2a,
        roughness: 0.6,
        metalness: 0.65,
      }),
      vaillantWhite: new THREE.MeshStandardMaterial({
        name: 'Kocioł kondensacyjny Vaillant ecoTEC',
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.2,
      }),
      expansionVesselRed: new THREE.MeshStandardMaterial({
        name: 'Naczynie wzbiorcze przeponowe C.O.',
        color: 0xb91c1c,
        roughness: 0.3,
        metalness: 0.4,
      }),
      grass: new THREE.MeshStandardMaterial({
        name: 'Trawnik ogrodowy ogrodu',
        color: 0x365b31,
        roughness: 0.94,
      }),
      asphalt: new THREE.MeshStandardMaterial({
        name: 'Nawierzchnia asfaltowa ulicy frontowej i zjazdu',
        color: 0x2b3038,
        roughness: 0.9,
      }),
      roomHighlight: new THREE.MeshBasicMaterial({
        name: 'Podświetlenie inspekcji pomieszczenia',
        color: 0xd4af37,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),

      // ======================================================================
      // MATERIAŁY PROJEKTU PRZEBUDOWY (ZMIANY 1–14) ORAZ TRYBU DIFF
      // ======================================================================
      woodenDeck: new THREE.MeshStandardMaterial({
        name: 'Drewniany taras ogrodowy za drzwiami HS (deska tarasowa)',
        map: this.textures.woodenDeck,
        roughness: 0.68,
        metalness: 0.04,
      }),
      woodenDeckBeam: new THREE.MeshStandardMaterial({
        name: 'Konstrukcja nośna tarasu drewnianego (legary / słupy)',
        color: 0x5c3c22,
        roughness: 0.82,
      }),
      modernOakFloor: new THREE.MeshStandardMaterial({
        name: 'Nowa posadzka z ogrzewaniem podłogowym (ZMIANA 7.1)',
        map: this.textures.modernOak,
        roughness: 0.34,
        metalness: 0.04,
      }),
      hsFrameDark: new THREE.MeshStandardMaterial({
        name: 'Stolarka aluminiowa antracytowa HS 432×240 / nowoczesne okna',
        color: 0x22272f,
        roughness: 0.32,
        metalness: 0.65,
      }),
      gkDrywall: new THREE.MeshStandardMaterial({
        name: 'Zabudowa z płyt GK na stelażu (ZMIANA 14 / nowe ścianki)',
        color: 0xf6f5f0,
        roughness: 0.84,
        metalness: 0.01,
      }),
      insulationWool: new THREE.MeshStandardMaterial({
        name: 'Docieplenie poddasza 30 cm wełna mineralna / piana (ZMIANA 14)',
        color: 0xd9b34a,
        roughness: 0.96,
      }),
      steelLintelNew: new THREE.MeshStandardMaterial({
        name: 'Nowy podciąg stalowy w ścianie nośnej salonu (ZMIANA 7)',
        color: 0x3b556e,
        roughness: 0.35,
        metalness: 0.82,
      }),
      heatPumpGrey: new THREE.MeshStandardMaterial({
        name: 'Pompa ciepła (P.C.) i szafa techniczna (ZMIANA 5)',
        color: 0xcbd5e1,
        roughness: 0.32,
        metalness: 0.35,
      }),
      gymMatDark: new THREE.MeshStandardMaterial({
        name: 'Posadzka strefy rekreacji / siłowni (ZMIANA 1)',
        color: 0x363b42,
        roughness: 0.86,
      }),
      wellConcrete: new THREE.MeshStandardMaterial({
        name: 'Studzienka doświetlająca betonowa z odwodnieniem (ZMIANA 2)',
        color: 0x9aa2ab,
        roughness: 0.88,
      }),

      // Materiały trybu DIFF (Wyburzenia = czerwony półprzezroczysty, Nowe = szmaragdowa zieleń)
      diffDemolish: new THREE.MeshStandardMaterial({
        name: 'DIFF: Element wyburzany / usuwany',
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.38,
        roughness: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      diffNewSolid: new THREE.MeshStandardMaterial({
        name: 'DIFF: Nowy element projektowany',
        color: 0x22c55e,
        emissive: 0x065f46,
        emissiveIntensity: 0.38,
        roughness: 0.48,
        metalness: 0.12,
      }),
      diffNewAccent: new THREE.MeshStandardMaterial({
        name: 'DIFF: Nowa konstrukcja / stolarka (akcent)',
        color: 0x10b981,
        emissive: 0x047857,
        emissiveIntensity: 0.52,
        roughness: 0.36,
        metalness: 0.35,
      }),

      // ======================================================================
      // MATERIAŁY WNĘTRZ DOCELOWYCH (KLASYKA FRANCUSKIEJ KAMIENICY + NOWOCZESNOŚĆ)
      // ======================================================================
      parisianWall: new THREE.MeshStandardMaterial({
        name: 'Ściana ciepła kremowo-beżowa (baza kamieniczna)',
        map: this.textures.plaster,
        bumpMap: this.textures.plaster,
        bumpScale: 0.008,
        color: 0xf3eee4,
        roughness: 0.86,
        metalness: 0.01,
      }),
      moldingWhite: new THREE.MeshStandardMaterial({
        name: 'Sztukateria i listwy przypodłogowe (ciepła biel)',
        color: 0xf8f5ee,
        roughness: 0.58,
        metalness: 0.02,
      }),
      cashmereCabinet: new THREE.MeshStandardMaterial({
        name: 'Zabudowa kuchenna i szafy (kaszmir / ciepły beż mat)',
        color: 0xd9cfc1,
        roughness: 0.42,
        metalness: 0.04,
      }),
      oliveAccent: new THREE.MeshStandardMaterial({
        name: 'Akcent oliwkowy (fotel, poduszki, wyspa – z e-maila)',
        map: this.textures.boucle,
        color: 0x6b7c59,
        roughness: 0.84,
        metalness: 0.02,
      }),
      boucleBeige: new THREE.MeshStandardMaterial({
        name: 'Tkanina bouclé / len ciepły beż (sofa, łóżko, dywan)',
        map: this.textures.boucle,
        bumpMap: this.textures.boucle,
        bumpScale: 0.015,
        color: 0xe7dfd1,
        roughness: 0.92,
        metalness: 0.01,
      }),
      linenCurtain: new THREE.MeshStandardMaterial({
        name: 'Zasłony lniane (ciepły prześwitujący len)',
        map: this.textures.boucle,
        color: 0xefe9dc,
        transparent: true,
        opacity: 0.88,
        roughness: 0.94,
        side: THREE.DoubleSide,
      }),
      stoneCounter: new THREE.MeshStandardMaterial({
        name: 'Blat kamienny / kwarcyt naturalny (kuchnia i łazienka)',
        map: this.textures.stoneCounter,
        roughness: 0.24,
        metalness: 0.06,
      }),
      flutedOak: new THREE.MeshStandardMaterial({
        name: 'Ryflowany dąb (zabudowa ściany TV i wyspa)',
        map: this.textures.flutedOak,
        bumpMap: this.textures.flutedOak,
        bumpScale: 0.02,
        roughness: 0.44,
        metalness: 0.04,
      }),
      darkWalnut: new THREE.MeshStandardMaterial({
        name: 'Ciemniejszy dąb / orzech (drugi odcień drewna – biuro, krzesła, stół)',
        map: this.textures.modernOak,
        color: 0x7b5638,
        roughness: 0.36,
        metalness: 0.05,
      }),
      gorsecikiTile: new THREE.MeshStandardMaterial({
        name: 'Mozaika / płytki gorseciki (łazienki i wiatrołap)',
        map: this.textures.gorseciki,
        bumpMap: this.textures.gorseciki,
        bumpScale: 0.008,
        roughness: 0.34,
        metalness: 0.05,
      }),
      brushedBrass: new THREE.MeshStandardMaterial({
        name: 'Szczotkowany mosiądz (uchwyty, baterie, detale lamp)',
        color: 0xc9a86a,
        roughness: 0.28,
        metalness: 0.88,
      }),
      chromeMetal: new THREE.MeshStandardMaterial({
        name: 'Chrom / stal nierdzewna (lodówka dwuskrzydłowa, armatura)',
        color: 0xdbe2ea,
        roughness: 0.22,
        metalness: 0.86,
      }),
      mirrorGlass: new THREE.MeshStandardMaterial({
        name: 'Lustro architektoniczne',
        color: 0xe6edf5,
        roughness: 0.05,
        metalness: 0.94,
      }),
      loftGlass: new THREE.MeshStandardMaterial({
        name: 'Przeszklenie loftowe garderoby i kabiny prysznicowej',
        color: 0xd9e8f5,
        transparent: true,
        opacity: 0.28,
        roughness: 0.08,
        metalness: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      darkOfficeWall: new THREE.MeshStandardMaterial({
        name: 'Ciemna szarość biura piwnicznego (z e-maila)',
        color: 0x3b4048,
        roughness: 0.82,
        metalness: 0.04,
      }),
      ledWarmGlow: new THREE.MeshStandardMaterial({
        name: 'Ciepłe światło LED / abażur (2700K)',
        color: 0xfff3d6,
        emissive: 0xffd28a,
        emissiveIntensity: 1.45,
        roughness: 0.2,
      }),
      ledCoolAccent: new THREE.MeshStandardMaterial({
        name: 'Nowoczesny pas LED (biuro piwniczne i ekspozycja pokoju nastolatka)',
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
      artCanvasWarm: new THREE.MeshStandardMaterial({
        name: 'Obraz na płótnie (akcent kolorystyczny w salonie)',
        map: this.textures.artCanvasWarm,
        roughness: 0.78,
      }),
      contactShadowAO: new THREE.MeshBasicMaterial({
        name: 'Miękki cień kontaktowy AO pod meblami',
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),

      // ======================================================================
      // MATERIAŁY INSTALACJI FOTOWOLTAICZNEJ PV / BIPV (WARIANT R5)
      // ======================================================================
      pvFullBlack: new THREE.MeshStandardMaterial({
        name: 'Moduł PV Full Black (N-Type ABC / HPBC 2.0)',
        map: this.textures.pvFullBlack,
        color: 0xffffff,
        roughness: 0.16,
        metalness: 0.36,
      }),
      pvFrameBlack: new THREE.MeshStandardMaterial({
        name: 'Rama aluminiowa anodowana czarna / stelaż PV',
        color: 0x161b24,
        roughness: 0.38,
        metalness: 0.72,
      }),
      bipvPergolaGlass: new THREE.MeshStandardMaterial({
        name: 'Szkło bezpieczne laminowane pergoli BIPV (przezierne)',
        color: 0xc8e1f5,
        transparent: true,
        opacity: 0.24,
        roughness: 0.08,
        metalness: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      bipvSolarCell: new THREE.MeshStandardMaterial({
        name: 'Ogniwo krzemowe bifacial pergoli BIPV (półcień ~25–30%)',
        color: 0x0d1424,
        roughness: 0.18,
        metalness: 0.44,
      }),

      // ======================================================================
      // MATERIAŁY POMPY CIEPŁA (Vaillant aroTHERM plus VWL 75/6 A) I SYMULACJI 3D
      // ======================================================================
      hpBodyWhite: new THREE.MeshStandardMaterial({
        name: 'Vaillant aroTHERM plus – obudowa stalowa lakierowana',
        color: 0xeef2f6,
        roughness: 0.30,
        metalness: 0.14,
      }),
      hpAnthracite: new THREE.MeshStandardMaterial({
        name: 'Vaillant aroTHERM plus – ramka frontu i maskownice antracytowe',
        color: 0x262b33,
        roughness: 0.38,
        metalness: 0.48,
      }),
      hpFanDark: new THREE.MeshStandardMaterial({
        name: 'Wentylator i kratka ochronna pompy ciepła (czarny mat)',
        color: 0x11151b,
        roughness: 0.56,
        metalness: 0.45,
      }),
      hpFinAlum: new THREE.MeshStandardMaterial({
        name: 'Wymiennik parownika pompy ciepła (lamele aluminiowe)',
        color: 0x9aa4b2,
        roughness: 0.36,
        metalness: 0.78,
      }),
      hpEpdmRubber: new THREE.MeshStandardMaterial({
        name: 'Wibroizolatory / stopy antywibracyjne EPDM',
        color: 0x17181c,
        roughness: 0.92,
        metalness: 0.04,
      }),
      hpPlinthConcrete: new THREE.MeshStandardMaterial({
        name: 'Fundament betonowy pompy ciepła (C25/30)',
        color: 0x8e959c,
        roughness: 0.88,
        metalness: 0.04,
      }),
      hpGravel: new THREE.MeshStandardMaterial({
        name: 'Studzienka chłonna żwirowa skroplin (kruszywo 16–32 mm)',
        color: 0x6b7075,
        roughness: 0.96,
        metalness: 0.02,
      }),
      hpPipeJacket: new THREE.MeshStandardMaterial({
        name: 'Rura preizolowana Twin DN32 (płaszcz PE-HD)',
        color: 0x1e293b,
        roughness: 0.60,
        metalness: 0.16,
      }),
      hpPipeSupply: new THREE.MeshStandardMaterial({
        name: 'Rura zasilająca CO/CWU (akcent czerwony)',
        color: 0xef4444,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.38,
        metalness: 0.22,
      }),
      hpPipeReturn: new THREE.MeshStandardMaterial({
        name: 'Rura powrotna CO/CWU (akcent niebieski)',
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.25,
        roughness: 0.38,
        metalness: 0.22,
      }),
      hpPipeCopper: new THREE.MeshStandardMaterial({
        name: 'Węże antywibracyjne / armatura przyłączeniowa',
        color: 0xb4784a,
        roughness: 0.34,
        metalness: 0.82,
      }),
      hpWtZone: new THREE.MeshBasicMaterial({
        name: 'Strefa legalna WT §138 (3,00 m od granic działki)',
        color: 0x22c55e,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpWtLine: new THREE.MeshBasicMaterial({
        name: 'Linia strefy WT §138 (3,00 m)',
        color: 0x4ade80,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
      hpR290Zone: new THREE.MeshBasicMaterial({
        name: 'Strefa ochronna R290 (Schutzbereich 1,00 m)',
        color: 0xef4444,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpR290Warn: new THREE.MeshBasicMaterial({
        name: 'Strefa ostrzegawcza R290 (krawędź 1,00 m)',
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpColdExhaust: new THREE.MeshBasicMaterial({
        name: 'Stożek zimnego wyrzutu powietrza z wentylatora',
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpIso40Night: new THREE.MeshBasicMaterial({
        name: 'Izofona akustyczna 40 dB(A) – Noc (Silent Mode)',
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpIso50Day: new THREE.MeshBasicMaterial({
        name: 'Izofona akustyczna 50 dB(A) – Dzień Max',
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.50,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpVarPass: new THREE.MeshBasicMaterial({
        name: 'Wariant PC: PASS',
        color: 0x22c55e,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpVarWarn: new THREE.MeshBasicMaterial({
        name: 'Wariant PC: WARN',
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      hpVarFail: new THREE.MeshBasicMaterial({
        name: 'Wariant PC: FAIL',
        color: 0xef4444,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };

    // Aliasy dla kompatybilności wywołań .get(name)
    this.aliases = {
      pineTimber: 'roofTimber',
      brickWall: 'basementWall',
      zincSheet: 'zincFlashing',
      concrete: 'foundationConcrete',
      steelGalvanized: 'zincFlashing',
      roofTile: 'roofTileKarpiowka',
      roofRidgeTile: 'ridgeTileMat',
      windowFrame: 'windowFrameWhite',
      windowGlass: 'glassClear',
      steelBeam: 'steelBeamINP',
      steelRailing: 'railingSteel',
      oakWood: 'oakStairs',
      foliage: 'grapevineLeaf',
    };
  }

  get(key) {
    const targetKey = this.aliases[key] || key;
    return this.materials[targetKey] || this.materials.facadePlaster;
  }

  /**
   * Przełącznik trybu „Rentgen Kleina” (X-Ray):
   * Czyni ściany i dachy półprzezroczystymi, eksponując stalowe belki Kleina I NP 24,
   * wymiany klatki schodowej i więźbę stolcowo-kleszczową.
   */
  setXRayMode(enabled) {
    this.xrayActive = enabled;
    const wallMats = [
      this.materials.facadePlaster,
      this.materials.facadeTwin,
      this.materials.plinthPlaster,
      this.materials.basementWall,
      this.materials.interiorWall,
      this.materials.parisianWall,
      this.materials.partitionWall,
      this.materials.oakParquet,
      this.materials.modernOakFloor,
      this.materials.gkDrywall,
      this.materials.verandaMosaic,
      this.materials.roofTileKarpiowka,
    ];

    for (const mat of wallMats) {
      mat.transparent = enabled;
      mat.opacity = enabled ? 0.18 : 1.0;
      mat.depthWrite = !enabled;
      mat.needsUpdate = true;
    }
  }
}

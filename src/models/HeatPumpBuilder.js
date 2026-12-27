/**
 * ============================================================================
 * src/models/HeatPumpBuilder.js
 * Konstrukcyjny model 3D oraz nakładki symulacyjne dla pompy ciepła
 * Vaillant aroTHERM plus VWL 75/6 A S2 (monoblok R290, 1,10 × 0,45 × 0,965 m).
 *
 * Zawiera:
 *  - Realistyczną bryłę jednostki zewnętrznej z fundamentem betonowym (+0,20 m),
 *    wibroizolatorami EPDM, wentylatorem, kratką i studzienką żwirową skroplin
 *    (zachowuje normalną kolizję spaceru!).
 *  - Dynamiczne nakładki symulacyjne (wszystkie oznaczone userData.noBatch = true
 *    i userData.noWalkCollide = true, aby nie kolidowały ze spacerem Octree
 *    ani nie były scalane przez GeometryBatcher):
 *      1) zones     – korytarz WT §138 (3,00 m + bufor 314 m²), strefa R290 (1,00 m)
 *                     i stożek zimnego wyrzutu powietrza,
 *      2) isophones – izofony hałasu 40 dB(A) Noc Silent, 50 dB(A) Dzień Max
 *                     oraz obrys referencyjny 40 dB(A) Defrost,
 *      3) pipes     – trasa rur preizolowanych Twin DN32 (TubeGeometry) od jednostki
 *                     do strefy technicznej ZMIANA 5 (+4,42; 0,00; -0,88) + przewiert,
 *      4) variants  – markery porównawcze wszystkich wariantów (W1–W6, W4B_OPT)
 *                     z etykietami Sprite i kolorami PASS / WARN / FAIL.
 * ============================================================================
 */

import * as THREE from 'three';
import {
  HEAT_PUMP_UNIT_SPEC,
  HEAT_PUMP_WT_CORRIDOR,
  HEAT_PUMP_INDOOR_UNIT_XYZ,
  HEAT_PUMP_VARIANTS,
  getHeatPumpVariant,
} from '../data/heatPumpSimSpec.js?v=20261228a';

function markOverlay(obj) {
  obj.userData.noBatch = true;
  obj.userData.noWalkCollide = true;
  obj.traverse((child) => {
    child.userData.noBatch = true;
    child.userData.noWalkCollide = true;
  });
  return obj;
}

function makeTextSprite(text, {
  bg = 'rgba(11, 15, 23, 0.88)',
  border = '#38bdf8',
  color = '#f8fafc',
  fontSize = 40,
  scale = 0.011,
  padX = 20,
  padY = 10,
} = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  const metrics = ctx.measureText(text);
  const w = Math.ceil(metrics.width + padX * 2);
  const h = Math.ceil(fontSize + padY * 2);
  canvas.width = Math.max(64, w);
  canvas.height = Math.max(32, h);

  ctx.fillStyle = bg;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(3, 3, canvas.width - 6, canvas.height - 6, 12);
  } else {
    ctx.rect(3, 3, canvas.width - 6, canvas.height - 6);
  }
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.52);

  const cw = canvas.width;
  const ch = canvas.height;
  const imgData = ctx.getImageData(0, 0, cw, ch);
  const rawBytes = new Uint8Array(imgData.data.buffer.slice(0));
  canvas.width = 0;
  canvas.height = 0;

  const tex = new THREE.DataTexture(rawBytes, cw, ch, THREE.RGBAFormat);
  tex.flipY = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(cw * scale, ch * scale, 1);
  markOverlay(sprite);
  return sprite;
}

function exhaustDirToYaw(dir) {
  switch (dir) {
    case 'N': return Math.PI;          // lokalny przód (+Z) -> świat -Z (północ)
    case 'S': return 0;                // lokalny przód (+Z) -> świat +Z (południe)
    case 'E': return Math.PI * 0.5;    // lokalny przód (+Z) -> świat +X (wschód)
    case 'W': return -Math.PI * 0.5;   // lokalny przód (+Z) -> świat -X (zachód)
    default: return Math.PI;
  }
}

export class HeatPumpBuilder {
  constructor(materials) {
    this.materials = materials;
  }

  /**
   * Buduje warstwę Layer_HeatPump dla wybranego wariantu oraz zestawu nakładek.
   */
  build({
    variantId = null,
    overlays = { zones: true, isophones: true, pipes: true, variants: true },
  } = {}) {
    const variant = getHeatPumpVariant(variantId);

    const heatPumpGroup = new THREE.Group();
    heatPumpGroup.name = 'Layer_HeatPump';

    // 1. Bryła fizyczna jednostki + fundament (NORMALNA KOLIZJA w trybie spaceru!)
    const unitBodyGroup = this._buildUnitAndPlinth(variant);
    unitBodyGroup.name = 'HeatPump_UnitBody';
    heatPumpGroup.add(unitBodyGroup);

    // 2. Nakładki symulacyjne (noBatch + noWalkCollide!)
    const zonesGroup = this._buildZonesOverlay(variant);
    zonesGroup.name = 'HeatPump_Overlay_Zones';
    zonesGroup.visible = Boolean(overlays.zones);
    markOverlay(zonesGroup);

    const isophonesGroup = this._buildIsophonesOverlay(variant);
    isophonesGroup.name = 'HeatPump_Overlay_Isophones';
    isophonesGroup.visible = Boolean(overlays.isophones);
    markOverlay(isophonesGroup);

    const pipesGroup = this._buildPipesOverlay(variant);
    pipesGroup.name = 'HeatPump_Overlay_Pipes';
    pipesGroup.visible = Boolean(overlays.pipes);
    markOverlay(pipesGroup);

    const variantsGroup = this._buildVariantsOverlay(variant.id);
    variantsGroup.name = 'HeatPump_Overlay_Variants';
    variantsGroup.visible = Boolean(overlays.variants);
    markOverlay(variantsGroup);

    heatPumpGroup.add(zonesGroup, isophonesGroup, pipesGroup, variantsGroup);

    return {
      heatPumpGroup,
      unitBodyGroup,
      overlayGroups: {
        zones: zonesGroup,
        isophones: isophonesGroup,
        pipes: pipesGroup,
        variants: variantsGroup,
      },
      activeVariant: variant,
    };
  }

  /**
   * Realistyczny model 3D Vaillant aroTHERM plus VWL 75/6 A S2 + fundament + studzienka żwirowa.
   * Lokalny układ: X = szerokość (1,10 m), Z = głębokość (0,45 m, +Z = front / wyrzut wentylatora), Y = góra.
   */
  _buildUnitAndPlinth(variant) {
    const m = this.materials;
    const u = HEAT_PUMP_UNIT_SPEC;
    const root = new THREE.Group();

    const holder = new THREE.Group();
    holder.position.set(variant.x, 0, variant.z);
    holder.rotation.y = exhaustDirToYaw(variant.exhaustDir);
    root.add(holder);

    // Fundament betonowy C25/30 (0.00..+0.16 m) — odsunięty od ściany, z miejscem na wibroizolatory 0.04 m
    const plinthH = Math.max(0.10, u.plinthHeightM - 0.04); // 0.16 m
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM + 0.16, plinthH, u.depthM + 0.16),
      m.get('hpPlinthConcrete')
    );
    plinth.position.set(0, plinthH * 0.5, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    holder.add(plinth);

    // Subtelna opaska żwirowa pod urządzeniem (drenaż powierzchniowy skroplin)
    const gravelBed = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM + 0.42, 0.025, u.depthM + 0.42),
      m.get('hpGravel')
    );
    gravelBed.position.set(0, 0.0125, 0);
    gravelBed.receiveShadow = true;
    holder.add(gravelBed);

    // 2 szyny antywibracyjne i 4 stopy EPDM (0.16..0.20 m)
    const footH = 0.04;
    for (const fx of [-u.widthM * 0.36, u.widthM * 0.36]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, footH * 0.72, u.depthM + 0.06),
        m.get('hpEpdmRubber')
      );
      rail.position.set(fx, plinthH + footH * 0.36, 0);
      rail.castShadow = true;
      holder.add(rail);

      for (const fz of [-u.depthM * 0.34, u.depthM * 0.34]) {
        const foot = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, footH * 0.35, 0.075),
          m.get('hpAnthracite')
        );
        foot.position.set(fx, plinthH + footH * 0.85, fz);
        holder.add(foot);
      }
    }

    // Korpus główny (Y = 0.20..1.165 m, dokładnie wg symulacji!)
    const bodyBaseY = u.plinthHeightM; // 0.20 m
    const bodyCenterY = bodyBaseY + u.heightM * 0.5;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM, u.heightM, u.depthM),
      m.get('hpBodyWhite')
    );
    body.position.set(0, bodyCenterY, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    holder.add(body);

    // Antracytowa pokrywa górna i cokół dolny (charakterystyczne dla Vaillant aroTHERM plus)
    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM + 0.02, 0.055, u.depthM + 0.02),
      m.get('hpAnthracite')
    );
    topCap.position.set(0, bodyBaseY + u.heightM - 0.02, 0);
    topCap.castShadow = true;
    holder.add(topCap);

    // Boczne pionowe listwy maskujące antracytowe
    const sideTrim = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM + 0.008, u.heightM - 0.06, 0.09),
      m.get('hpAnthracite')
    );
    sideTrim.position.set(0, bodyCenterY - 0.01, u.depthM * 0.5 - 0.05);
    holder.add(sideTrim);

    // Tylny wymiennik parownika (lamele aluminiowe)
    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(u.widthM - 0.08, u.heightM - 0.14, 0.03),
      m.get('hpFinAlum')
    );
    coil.position.set(0, bodyCenterY, -u.depthM * 0.5 - 0.008);
    coil.receiveShadow = true;
    holder.add(coil);

    // Wnęka frontowa i wentylator (przesunięty lekko w lewo jak w oryginale VWL 75/6 A)
    const fanX = -0.13;
    const fanY = bodyCenterY + 0.02;
    const fanZ = u.depthM * 0.5 + 0.006;

    const fanRecess = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28),
      m.get('hpFanDark')
    );
    fanRecess.rotation.x = Math.PI * 0.5;
    fanRecess.position.set(fanX, fanY, fanZ - 0.006);
    holder.add(fanRecess);

    // Ramka antracytowa wokół wentylatora
    const fanBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.325, 0.022, 10, 32),
      m.get('hpAnthracite')
    );
    fanBezel.position.set(fanX, fanY, fanZ + 0.006);
    holder.add(fanBezel);

    // Piasta i 5 łopat wentylatora osiowego
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.035, 16),
      m.get('hpAnthracite')
    );
    hub.rotation.x = Math.PI * 0.5;
    hub.position.set(fanX, fanY, fanZ + 0.008);
    holder.add(hub);

    const bladeGeo = new THREE.BoxGeometry(0.085, 0.25, 0.012);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const bladePivot = new THREE.Group();
      bladePivot.position.set(fanX, fanY, fanZ + 0.006);
      bladePivot.rotation.z = ang;
      const blade = new THREE.Mesh(bladeGeo, m.get('hpAnthracite'));
      blade.position.set(0, 0.165, 0);
      blade.rotation.y = 0.35;
      bladePivot.add(blade);
      holder.add(bladePivot);
    }

    // Koncentryczna kratka ochronna wentylatora
    for (const r of [0.12, 0.20, 0.275]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.006, 6, 28),
        m.get('hpFanDark')
      );
      ring.position.set(fanX, fanY, fanZ + 0.022);
      holder.add(ring);
    }
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.009, 0.009),
        m.get('hpFanDark')
      );
      spoke.position.set(fanX, fanY, fanZ + 0.022);
      spoke.rotation.z = (i * Math.PI) / 4;
      holder.add(spoke);
    }

    // Prawy panel serwisowy (elektronika + tabliczka Vaillant)
    const rightPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, u.heightM - 0.14, 0.018),
      m.get('hpAnthracite')
    );
    rightPanel.position.set(u.widthM * 0.5 - 0.15, bodyCenterY - 0.01, u.depthM * 0.5 + 0.004);
    holder.add(rightPanel);

    // Zielony pasek symbolizujący czynnik naturalny R290 / logo Vaillant
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.032, 0.008),
      m.get('hpWtLine')
    );
    badge.position.set(u.widthM * 0.5 - 0.15, bodyBaseY + u.heightM - 0.18, u.depthM * 0.5 + 0.016);
    badge.userData.noWalkCollide = true;
    holder.add(badge);

    // Studzienka chłonna żwirowa skroplin Ø60 cm w lokalizacji z JSON (odsunięta >= 1,20 m od bankietów 1955)
    if (variant.condensate && Array.isArray(variant.condensate.pitCenterXz)) {
      const [px, pz] = variant.condensate.pitCenterXz;
      const pitR = (variant.condensate.pitDiameterM || 0.60) * 0.5;
      const pitRim = new THREE.Mesh(
        new THREE.CylinderGeometry(pitR + 0.04, pitR + 0.04, 0.03, 24),
        m.get('hpPlinthConcrete')
      );
      pitRim.position.set(px, 0.015, pz);
      pitRim.receiveShadow = true;
      root.add(pitRim);

      const pitGravel = new THREE.Mesh(
        new THREE.CylinderGeometry(pitR, pitR, 0.04, 24),
        m.get('hpGravel')
      );
      pitGravel.position.set(px, 0.02, pz);
      pitGravel.receiveShadow = true;
      root.add(pitGravel);
    }

    return root;
  }

  /**
   * 1) Strefa legalna WT §138 (3,00 m + bufor 314 m²), strefa ochronna R290 (1,00 m) i stożek wyrzutu.
   */
  _buildZonesOverlay(variant) {
    const m = this.materials;
    const g = new THREE.Group();
    const wt = HEAT_PUMP_WT_CORRIDOR;

    // Korytarz WT §138 (zielony półprzezroczysty prostokąt na gruncie)
    const wtW = wt.xMax - wt.xMin;
    const wtD = wt.zMax - wt.zMin;
    const wtCx = (wt.xMin + wt.xMax) * 0.5;
    const wtCz = (wt.zMin + wt.zMax) * 0.5;

    const wtPlane = new THREE.Mesh(new THREE.PlaneGeometry(wtW, wtD), m.get('hpWtZone'));
    wtPlane.rotation.x = -Math.PI * 0.5;
    wtPlane.position.set(wtCx, 0.032, wtCz);
    g.add(wtPlane);

    const wtPts = [
      new THREE.Vector3(wt.xMin, 0.055, wt.zMin),
      new THREE.Vector3(wt.xMax, 0.055, wt.zMin),
      new THREE.Vector3(wt.xMax, 0.055, wt.zMax),
      new THREE.Vector3(wt.xMin, 0.055, wt.zMax),
    ];
    const wtBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(wtPts),
      new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.92 })
    );
    g.add(wtBorder);

    // Linia bufora geodezyjnego 314 m² (Z = -7.20 m)
    const bufLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(wt.xMin, 0.06, wt.zMinBuffered314m2),
        new THREE.Vector3(wt.xMax, 0.06, wt.zMinBuffered314m2),
      ]),
      new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 0.45, gapSize: 0.25 })
    );
    bufLine.computeLineDistances();
    g.add(bufLine);

    // Etykieta WT §138
    const wtLabel = makeTextSprite('WT §138 (3,0 m)', {
      bg: 'rgba(6, 78, 59, 0.86)',
      border: '#4ade80',
      color: '#d1fae5',
      fontSize: 34,
      scale: 0.011,
    });
    wtLabel.position.set(-13.8, 0.72, wt.zMin - 0.15);
    g.add(wtLabel);

    // Granice działki (cienki kontur)
    const pb = wt.plotBounds;
    const pbPts = [
      new THREE.Vector3(pb.xWest, 0.045, pb.zNorth),
      new THREE.Vector3(pb.xEast, 0.045, pb.zNorth),
      new THREE.Vector3(pb.xEast, 0.045, pb.zSouth),
      new THREE.Vector3(pb.xWest, 0.045, pb.zSouth),
    ];
    const plotBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pbPts),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 })
    );
    g.add(plotBorder);

    // Strefa ochronna R290 (Schutzbereich 1,00 m — z exact r290Box z JSON)
    const rb = variant.r290Box;
    const rW = rb.x_max - rb.x_min;
    const rD = rb.z_max - rb.z_min;
    const rH = rb.y_max - rb.y_min;
    const rCx = (rb.x_min + rb.x_max) * 0.5;
    const rCz = (rb.z_min + rb.z_max) * 0.5;
    const rCy = rb.y_min + rH * 0.5;

    const r290Fill = new THREE.Mesh(
      new THREE.BoxGeometry(rW, rH, rD),
      m.get('hpR290Zone')
    );
    r290Fill.position.set(rCx, rCy, rCz);
    g.add(r290Fill);

    const r290Edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(rW, rH, rD)),
      new THREE.LineBasicMaterial({
        color: variant.r290Pass ? 0xf59e0b : 0xef4444,
        transparent: true,
        opacity: 0.9,
      })
    );
    r290Edges.position.set(rCx, rCy, rCz);
    g.add(r290Edges);

    const r290Label = makeTextSprite(variant.r290Pass ? 'R290 1m ✓' : 'R290 1m ✕', {
      bg: variant.r290Pass ? 'rgba(120, 53, 15, 0.86)' : 'rgba(127, 29, 29, 0.90)',
      border: variant.r290Pass ? '#f59e0b' : '#f87171',
      color: variant.r290Pass ? '#fef3c7' : '#fecaca',
      fontSize: 32,
      scale: 0.0095,
    });
    r290Label.position.set(rCx, rb.y_max + 0.48, rb.z_min);
    g.add(r290Label);

    // Stożek zimnego wyrzutu powietrza z wentylatora (1,80 m od lica jednostki)
    const coneLen = 1.85;
    const coneGeo = new THREE.CylinderGeometry(0.76, 0.30, coneLen, 20, 1, true);
    const cone = new THREE.Mesh(coneGeo, m.get('hpColdExhaust'));
    const yaw = exhaustDirToYaw(variant.exhaustDir);
    const coneHolder = new THREE.Group();
    coneHolder.position.set(variant.x, 0.70, variant.z);
    coneHolder.rotation.y = yaw;
    cone.rotation.x = Math.PI * 0.5;
    cone.position.set(0, 0, HEAT_PUMP_UNIT_SPEC.depthM * 0.5 + coneLen * 0.5);
    coneHolder.add(cone);
    g.add(coneHolder);

    return g;
  }

  /**
   * 2) 3D izofony hałasu przeskalowane dokładnie ze wzoru ISO 9613-2 dla aktywnego wariantu.
   */
  _buildIsophonesOverlay(variant) {
    const m = this.materials;
    const g = new THREE.Group();
    const { r40NightM, r50DayM, r40DefrostM } = variant.isophones;
    const cx = variant.x;
    const cz = variant.z;

    // Izofona 50 dB(A) Dzień Max (pierścień bursztynowy)
    const ring50 = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.25, r50DayM - 0.07), r50DayM + 0.07, 48),
      m.get('hpIso50Day')
    );
    ring50.rotation.x = -Math.PI * 0.5;
    ring50.position.set(cx, 0.085, cz);
    g.add(ring50);

    // Izofona 40 dB(A) Noc Silent Mode (pierścień cyjanowy)
    const ring40 = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.3, r40NightM - 0.075), r40NightM + 0.075, 48),
      m.get('hpIso40Night')
    );
    ring40.rotation.x = -Math.PI * 0.5;
    ring40.position.set(cx, 0.095, cz);
    g.add(ring40);

    // Podniesiony obrys 40 dB(A) na poziomie okien piwnicznych (Y = 0.80 m) dla czytelności w 3D
    const circlePts40 = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      circlePts40.push(new THREE.Vector3(cx + Math.cos(a) * r40NightM, 0.80, cz + Math.sin(a) * r40NightM));
    }
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(circlePts40),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    ));

    // Zewnętrzna przerywana linia referencyjna 40 dB(A) Defrost (dlaczego Silent Mode nocą jest ważny!)
    const circlePtsDef = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      circlePtsDef.push(new THREE.Vector3(cx + Math.cos(a) * r40DefrostM, 0.075, cz + Math.sin(a) * r40DefrostM));
    }
    const defLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(circlePtsDef),
      new THREE.LineDashedMaterial({ color: 0xfb923c, dashSize: 0.30, gapSize: 0.18, transparent: true, opacity: 0.85 })
    );
    defLine.computeLineDistances();
    g.add(defLine);

    const lbl40N = makeTextSprite(`40 dB Noc (${r40NightM.toFixed(2)} m)`, {
      bg: 'rgba(12, 74, 110, 0.88)',
      border: '#38bdf8',
      color: '#e0f2fe',
      fontSize: 30,
      scale: 0.0085,
    });
    lbl40N.position.set(cx + r40NightM + 0.55, 1.15, cz - 0.15);
    g.add(lbl40N);

    const lblDef = makeTextSprite(`40 dB Defrost (${r40DefrostM.toFixed(2)} m)`, {
      bg: 'rgba(124, 45, 18, 0.84)',
      border: '#fb923c',
      color: '#ffedd5',
      fontSize: 28,
      scale: 0.0082,
    });
    lblDef.position.set(cx - r40DefrostM * 0.72, 0.42, cz - r40DefrostM * 0.72);
    g.add(lblDef);

    return g;
  }

  /**
   * 3) Preizolowana trasa rur Twin DN32 (TubeGeometry) od pompy ciepła do strefy ZMIANA 5.
   */
  _buildPipesOverlay(variant) {
    const m = this.materials;
    const g = new THREE.Group();
    const rawPts = variant.pipe.polylineXyz;
    if (!Array.isArray(rawPts) || rawPts.length < 2) return g;

    const pts = rawPts.map(([x, y, z]) => new THREE.Vector3(x, y, z));

    // Osobne segmenty CurvePath (bez przestrzelenia łuków Spline w narożnikach 90°!)
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) {
      if (pts[i].distanceToSquared(pts[i + 1]) > 1e-6) {
        path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      }
    }

    // Zewnętrzny płaszcz preizolowany PE-HD Twin DN32 (Ø150–175 mm -> promień 0.075 m)
    const jacketGeo = new THREE.TubeGeometry(path, Math.max(24, pts.length * 8), 0.072, 10, false);
    const jacket = new THREE.Mesh(jacketGeo, m.get('hpPipeJacket'));
    g.add(jacket);

    // Dwie cienkie świecące żyły (zasilanie czerwone + powrót niebieski) lekko odsunięte do góry dla czytelności w X-Ray / przekroju
    const supplyPts = pts.map((p) => p.clone().add(new THREE.Vector3(0.032, 0.078, 0.0)));
    const returnPts = pts.map((p) => p.clone().add(new THREE.Vector3(-0.032, 0.078, 0.0)));
    const sPath = new THREE.CurvePath();
    const rPath = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) {
      if (supplyPts[i].distanceToSquared(supplyPts[i + 1]) > 1e-6) {
        sPath.add(new THREE.LineCurve3(supplyPts[i], supplyPts[i + 1]));
        rPath.add(new THREE.LineCurve3(returnPts[i], returnPts[i + 1]));
      }
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(sPath, pts.length * 4, 0.018, 6, false), m.get('hpPipeSupply')));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rPath, pts.length * 4, 0.018, 6, false), m.get('hpPipeReturn')));

    // Kolana / przeguby w narożnikach trasy
    const elbowGeo = new THREE.SphereGeometry(0.088, 10, 10);
    for (let i = 1; i < pts.length - 1; i++) {
      const sp = new THREE.Mesh(elbowGeo, m.get('hpPipeCopper'));
      sp.position.copy(pts[i]);
      g.add(sp);
    }

    // Przewiert diamentowy Ø160–200 mm przez mur piwniczny 51 cm do garażu
    if (Array.isArray(variant.pipe.coreXyz)) {
      const [cx, cy, cz] = variant.pipe.coreXyz;
      const coreRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.032, 10, 24),
        m.get('hpPipeCopper')
      );
      coreRing.position.set(cx, cy, cz);
      // Obrót pierścienia na ścianę wschodnią (np. W1) vs północną
      if (Math.abs(cx - 5.50) < 0.25 && Math.abs(cz + 6.08) > 0.35) {
        coreRing.rotation.y = Math.PI * 0.5;
      }
      g.add(coreRing);

      const coreLbl = makeTextSprite('Przewiert Ø180', {
        bg: 'rgba(120, 53, 15, 0.88)',
        border: '#f59e0b',
        color: '#fef3c7',
        fontSize: 28,
        scale: 0.0085,
      });
      coreLbl.position.set(cx, cy + 0.95, cz - 0.35);
      g.add(coreLbl);
    }

    // Znacznik celu: jednostka wewnętrzna MEH 97/6 + uniSTOR 300 w ZMIANA 5
    const [ix, iy, iz] = HEAT_PUMP_INDOOR_UNIT_XYZ;
    const z5Ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.03, 10, 28),
      m.get('hpPipeReturn')
    );
    z5Ring.rotation.x = Math.PI * 0.5;
    z5Ring.position.set(ix, iy + 0.15, iz);
    g.add(z5Ring);

    const z5Lbl = makeTextSprite('Z5 · MEH 97/6', {
      bg: 'rgba(12, 74, 110, 0.90)',
      border: '#38bdf8',
      color: '#e0f2fe',
      fontSize: 28,
      scale: 0.0085,
    });
    z5Lbl.position.set(ix, iy + 1.55, iz);
    g.add(z5Lbl);

    return g;
  }

  /**
   * 4) Markery porównawcze pozostałych wariantów (W1–W6, W4B, W4B_OPT) z etykietami Sprite.
   */
  _buildVariantsOverlay(activeId) {
    const m = this.materials;
    const g = new THREE.Group();

    for (const v of HEAT_PUMP_VARIANTS) {
      const isSelected = v.id === activeId;
      const b = v.unitBox;
      const w = b.x_max - b.x_min;
      const h = b.y_max - b.y_min;
      const d = b.z_max - b.z_min;
      const cx = (b.x_min + b.x_max) * 0.5;
      const cy = (b.y_min + b.y_max) * 0.5;
      const cz = (b.z_min + b.z_max) * 0.5;

      const matKey = v.verdict === 'PASS' ? 'hpVarPass' : v.verdict === 'WARN' ? 'hpVarWarn' : 'hpVarFail';
      const edgeHex = v.verdict === 'PASS' ? 0x22c55e : v.verdict === 'WARN' ? 0xf59e0b : 0xef4444;
      const borderCss = v.verdict === 'PASS' ? '#4ade80' : v.verdict === 'WARN' ? '#fbbf24' : '#f87171';
      const bgCss = v.verdict === 'PASS'
        ? 'rgba(6, 78, 59, 0.88)'
        : v.verdict === 'WARN'
          ? 'rgba(120, 53, 15, 0.88)'
          : 'rgba(127, 29, 29, 0.88)';

      if (!isSelected) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.get(matKey));
        box.position.set(cx, cy, cz);
        g.add(box);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)),
          new THREE.LineBasicMaterial({ color: edgeHex, transparent: true, opacity: 0.92 })
        );
        edges.position.set(cx, cy, cz);
        g.add(edges);
      } else {
        // Złota aureola przy aktywnym wariancie
        const selRing = new THREE.Mesh(
          new THREE.RingGeometry(0.82, 0.92, 32),
          new THREE.MeshBasicMaterial({ color: 0xf0ca50, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
        );
        selRing.rotation.x = -Math.PI * 0.5;
        selRing.position.set(cx, 0.11, cz);
        g.add(selRing);
      }

      // Etykieta kodu wariantu (z lekkim przesunięciem wysokości, aby W4B i W4B_OPT nie nachodziły na siebie!)
      const extraY = v.id === 'W4B_OPT' ? 0.92 : v.id === 'W4B' ? 0.42 : 0.48;
      const lbl = makeTextSprite(v.shortLabel, {
        bg: isSelected ? 'rgba(15, 23, 42, 0.95)' : bgCss,
        border: isSelected ? '#f0ca50' : borderCss,
        color: isSelected ? '#fde68a' : '#f8fafc',
        fontSize: 34,
        scale: 0.010,
        padX: 16,
        padY: 8,
      });
      lbl.position.set(cx, b.y_max + extraY, cz);
      g.add(lbl);
    }

    return g;
  }
}

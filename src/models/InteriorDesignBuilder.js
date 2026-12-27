/**
 * ============================================================================
 * src/models/InteriorDesignBuilder.js
 * Kompleksowy generator hiperrealistycznych wnętrz docelowych (po przebudowie)
 * dla wszystkich 4 kondygnacji:
 * - Estetyka: ciepła baza francuskiej kamienicy (beże, 2 odcienie drewna,
 *   sztukateria, zasłony lniane, gorseciki, akcent oliwkowy, obrazy, klimatyczne lampy).
 * - Poziom -1: Ciemne biuro z LED-ami + aparat na statywie, siłownia, WC,
 *   zlew techniczny w garażu, rekuperacja + szafa Smart Home Rack.
 * - Poziom 0: Kuchnia (lodówka 2-skrzydłowa, spiżarnia narożna, szafka na ekspres/Thermomix,
 *   szuflady 90 cm, szeroki zlew, wyspa 200 cm z 3+1 hokerami), WC gościnne,
 *   wiatrołap z oknem i ciągłą szafą, Salon+Jadalnia w 2 wariantach (B i A) + taras.
 * - Poziom +1: Sypialnia z projektorem/ekranem + przeszklona garderoba U pod oknem,
 *   łazienka (wanna + prysznic walk-in + umywalka + WC/bidetka), wnęka pralka+suszarka,
 *   neutralny pokój dziecka 3+ (biurko 120, regał 120, łóżko, szafa).
 * - Poziom +2: Schowki pod skosami, pokój gościnny/pracy zdalnej (sofa rozkładana + TV + biurko),
 *   pokój nastolatka (łóżko 120, półki LEGO, plakaty/koszulki z LED), łazienka z prysznicem.
 * ============================================================================
 */

import * as THREE from 'three';
import { computeGroundRenovationLayout } from '../data/interiorGroundPlanSpec.js?v=20261227i';
import { computeBasementRenovationLayout } from '../data/interiorBasementPlanSpec.js?v=20261227i';
import { computeFirstFloorRenovationLayout } from '../data/interiorFirstFloorPlanSpec.js?v=20261227i';

export class InteriorDesignBuilder {
  constructor(materialsManager) {
    this.mats = materialsManager.materials;
  }

  // ==========================================================================
  // POMOCNIKI ARCHITEKTONICZNE (CIENIE AO, ZASŁONY, LAMPY, OBRAZY, SZTUKATERIA)
  // ==========================================================================

  _addBox(parent, sx, sy, sz, x, y, z, mat, cast = true, collider = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    if (collider) mesh.userData.isObstacleCollider = true;
    parent.add(mesh);
    return mesh;
  }

  _addContactShadow(parent, x, yFloor, z, sx, sz) {
    const geo = new THREE.PlaneGeometry(sx, sz);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.mats.contactShadowAO);
    mesh.position.set(x, yFloor + 0.044, z);
    mesh.renderOrder = 2;
    parent.add(mesh);
  }

  _addFramedArt(parent, x, y, z, w, h, rotY = 0) {
    const art = new THREE.Group();
    art.position.set(x, y, z);
    art.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.025), this.mats.darkWalnut);
    const canvas = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), this.mats.artCanvasWarm);
    art.add(frame, canvas);
    parent.add(art);
  }

  _addWallMoldingFrame(parent, axis, fixedCoord, c1, c2, y1, y2) {
    // Subtelna ramka sztukaterii francuskiej na ścianie
    const t = 0.022;
    const d = 0.014;
    const len = Math.abs(c2 - c1);
    const h = Math.abs(y2 - y1);
    const cm = (c1 + c2) * 0.5;
    const ym = (y1 + y2) * 0.5;
    const mat = this.mats.moldingWhite;
    if (axis === 'X') {
      this._addBox(parent, len, t, d, cm, y1, fixedCoord, mat, false);
      this._addBox(parent, len, t, d, cm, y2, fixedCoord, mat, false);
      this._addBox(parent, t, h, d, c1, ym, fixedCoord, mat, false);
      this._addBox(parent, t, h, d, c2, ym, fixedCoord, mat, false);
    } else {
      this._addBox(parent, d, t, len, fixedCoord, y1, cm, mat, false);
      this._addBox(parent, d, t, len, fixedCoord, y2, cm, mat, false);
      this._addBox(parent, d, h, t, fixedCoord, ym, c1, mat, false);
      this._addBox(parent, d, h, t, fixedCoord, ym, c2, mat, false);
    }
  }

  _addLinenCurtains(parent, axis, fixedCoord, cMin, cMax, yFloor, yCeil) {
    const h = yCeil - yFloor - 0.08;
    const yMid = yFloor + 0.04 + h * 0.5;
    const panelW = 0.42;
    const mat = this.mats.linenCurtain;
    // Szyna sufitowa
    const railLen = (cMax - cMin) + 0.50;
    if (axis === 'Z') {
      this._addBox(parent, 0.03, 0.03, railLen, fixedCoord, yCeil - 0.02, (cMin + cMax) * 0.5, this.mats.moldingWhite, false);
      for (const zPos of [cMin - 0.06, cMax + 0.06]) {
        for (let f = -1; f <= 1; f++) {
          const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, h, 8), mat);
          pleat.position.set(fixedCoord, yMid, zPos + f * 0.11);
          pleat.castShadow = true;
          parent.add(pleat);
        }
      }
    } else {
      this._addBox(parent, railLen, 0.03, 0.03, (cMin + cMax) * 0.5, yCeil - 0.02, fixedCoord, this.mats.moldingWhite, false);
      for (const xPos of [cMin - 0.06, cMax + 0.06]) {
        for (let f = -1; f <= 1; f++) {
          const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, h, 8), mat);
          pleat.position.set(xPos + f * 0.11, yMid, fixedCoord);
          pleat.castShadow = true;
          parent.add(pleat);
        }
      }
    }
    void panelW;
  }

  _addPendantLamp(parent, x, yCeil, z, dropLen = 0.72, isLinear = false) {
    const lamp = new THREE.Group();
    lamp.position.set(x, yCeil, z);
    if (isLinear) {
      for (const dz of [-0.45, 0.45]) {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, dropLen, 6), this.mats.brushedBrass);
        wire.position.set(0, -dropLen * 0.5, dz);
        lamp.add(wire);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 1.32), this.mats.brushedBrass);
      bar.position.y = -dropLen;
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 1.26), this.mats.ledWarmGlow);
      diffuser.position.y = -dropLen - 0.025;
      lamp.add(bar, diffuser);
    } else {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, dropLen, 6), this.mats.brushedBrass);
      wire.position.y = -dropLen * 0.5;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.18, 16), this.mats.boucleBeige);
      shade.position.y = -dropLen;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), this.mats.ledWarmGlow);
      bulb.position.y = -dropLen - 0.04;
      lamp.add(wire, shade, bulb);
    }
    parent.add(lamp);
  }

  _addFloorLamp(parent, x, yFloor, z) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.03, 14), this.mats.brushedBrass);
    base.position.set(x, yFloor + 0.055, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.52, 8), this.mats.brushedBrass);
    pole.position.set(x, yFloor + 0.82, z);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.28, 14), this.mats.ledWarmGlow);
    shade.position.set(x, yFloor + 1.56, z);
    parent.add(base, pole, shade);
  }

  _addArmchair(parent, x, yFloor, z, rotY = 0, mat = this.mats.oliveAccent) {
    const g = new THREE.Group();
    g.position.set(x, yFloor + 0.04, z);
    g.rotation.y = rotY;
    this._addBox(g, 0.78, 0.22, 0.76, 0, 0.30, 0, mat, true, true); // siedzisko
    this._addBox(g, 0.78, 0.56, 0.18, 0, 0.58, -0.30, mat, true); // oparcie
    this._addBox(g, 0.12, 0.38, 0.72, -0.34, 0.44, 0, mat, true);
    this._addBox(g, 0.12, 0.38, 0.72, 0.34, 0.44, 0, mat, true);
    for (const [lx, lz] of [[-0.32, -0.30], [0.32, -0.30], [-0.32, 0.30], [0.32, 0.30]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.20, 8), this.mats.darkWalnut);
      leg.position.set(lx, 0.10, lz);
      g.add(leg);
    }
    parent.add(g);
    this._addContactShadow(parent, x, yFloor, z, 0.96, 0.94);
  }

  _addPlant(parent, x, yFloor, z, scale = 1.0) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.34 * scale, 12), this.mats.cashmereCabinet);
    pot.position.set(x, yFloor + 0.04 + 0.17 * scale, z);
    pot.castShadow = true;
    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 * scale, 1), this.mats.grapevineLeaf);
    bush1.position.set(x, yFloor + 0.04 + 0.52 * scale, z);
    bush1.castShadow = true;
    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 * scale, 1), this.mats.grapevineLeaf);
    bush2.position.set(x + 0.08 * scale, yFloor + 0.04 + 0.74 * scale, z - 0.05 * scale);
    parent.add(pot, bush1, bush2);
  }

  _addDiningChair(parent, x, yFloor, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, yFloor + 0.04, z);
    g.rotation.y = rotY;
    this._addBox(g, 0.44, 0.06, 0.44, 0, 0.46, 0, this.mats.boucleBeige, true);
    this._addBox(g, 0.44, 0.40, 0.05, 0, 0.68, -0.20, this.mats.boucleBeige, true);
    for (const [lx, lz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.45, 6), this.mats.darkWalnut);
      leg.position.set(lx, 0.225, lz);
      g.add(leg);
    }
    parent.add(g);
  }

  _addBarstool(parent, x, yFloor, z, tucked = false) {
    const g = new THREE.Group();
    g.position.set(x, yFloor + 0.04, z);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.06, 14), this.mats.boucleBeige);
    seat.position.y = 0.64;
    seat.castShadow = true;
    g.add(seat);
    if (!tucked) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.04), this.mats.boucleBeige);
      back.position.set(-0.14, 0.76, 0);
      back.rotation.y = Math.PI * 0.5;
      g.add(back);
    }
    for (const [lx, lz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.63, 6), this.mats.hsFrameDark);
      leg.position.set(lx, 0.315, lz);
      g.add(leg);
    }
    parent.add(g);
  }

  // ==========================================================================
  // 1. PARTER (POZIOM 0): KUCHNIA + SPIŻARNIE + WYSPA + WC + WIATROŁAP + SALON (1:1 WG CAD!)
  // ==========================================================================
  buildGroundFloorInteriors(group, y0, yCeil, options = {}) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_GroundFloor';
    const layout = options.salonLayout || 'B'; // 'B' (Wypoczynek przy HS, Stół przy oknie hp 90) | 'A' (Bazowy IWO_1.00)
    const cad = computeGroundRenovationLayout();
    const k = cad.kitchen;
    const wc = cad.wc;
    const v = cad.vestibule;

    // ------------------------------------------------------------------------
    // A. KUCHNIA (1:1 WG ŁAŃCUCHÓW WYMIAROWYCH CAD W METRACH!)
    // ------------------------------------------------------------------------
    // 1. Mini spiżarnia w narożniku SE (szer. 1.28 m × głęb. 0.80 m, drzwi z uchwytem mosiężnym od północy)
    this._addBox(furn, k.miniPantry.sx, 2.40, k.miniPantry.sz, k.miniPantry.cx, y0 + 1.24, k.miniPantry.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.02, 1.98, 0.02, k.miniPantry.xMin + 0.08, y0 + 1.15, k.miniPantry.zMin - 0.015, this.mats.brushedBrass, false);

    // 2. Słupek P/M (piekarnik + wbudowana mikrofala, szer. 0.60 m)
    this._addBox(furn, k.pmColumn.sx, 2.40, k.pmColumn.sz, k.pmColumn.cx, y0 + 1.24, k.pmColumn.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.54, 0.56, 0.03, k.pmColumn.cx, y0 + 1.16, k.pmColumn.zMin - 0.015, this.mats.hsFrameDark, false); // piekarnik
    this._addBox(furn, 0.54, 0.36, 0.03, k.pmColumn.cx, y0 + 1.66, k.pmColumn.zMin - 0.015, this.mats.hsFrameDark, false); // mikrofala

    // 3. Wąski wysoki słupek cargo / zabudowa (szer. 0.38 m)
    this._addBox(furn, k.cargoColumn.sx, 2.40, k.cargoColumn.sz, k.cargoColumn.cx, y0 + 1.24, k.cargoColumn.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.018, 0.65, 0.02, k.cargoColumn.cx + 0.12, y0 + 1.22, k.cargoColumn.zMin - 0.015, this.mats.brushedBrass, false);

    // 4. Ciąg zachodni przy ścianie WC (głęb. 0.60 m): magic corner 100 cm + szafka 44 cm + lodówka side-by-side 101 cm!
    // Magic corner (1.00 m wzdłuż Z, zabudowa pełna z blatem / wysoką szafką)
    this._addBox(furn, k.magicCorner.sx, 0.88, k.magicCorner.sz, k.magicCorner.cx, y0 + 0.48, k.magicCorner.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, k.magicCorner.sx + 0.02, 0.04, k.magicCorner.sz + 0.02, k.magicCorner.cx + 0.01, y0 + 0.94, k.magicCorner.cz, this.mats.stoneCounter, true);
    this._addBox(furn, k.magicCorner.sx, 0.84, k.magicCorner.sz, k.magicCorner.cx, y0 + 2.02, k.magicCorner.cz, this.mats.cashmereCabinet, true);

    // Szafka 44 cm (0.60 × 0.44 m – łącznik między magic corner a lodówką)
    this._addBox(furn, k.cabinet44.sx, 0.88, k.cabinet44.sz, k.cabinet44.cx, y0 + 0.48, k.cabinet44.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, k.cabinet44.sx + 0.02, 0.04, k.cabinet44.sz, k.cabinet44.cx + 0.01, y0 + 0.94, k.cabinet44.cz, this.mats.stoneCounter, true);
    this._addBox(furn, k.cabinet44.sx, 0.84, k.cabinet44.sz, k.cabinet44.cx, y0 + 2.02, k.cabinet44.cz, this.mats.cashmereCabinet, true);

    // Wolnostojąca lodówka dwuskrzydłowa side-by-side (szer. 1.01 m × głęb. 0.72 m, frontem na wschód +X)
    this._addBox(furn, k.fridge.sx, 1.98, k.fridge.sz, k.fridge.cx, y0 + 1.03, k.fridge.cz, this.mats.chromeMetal, true, true);
    this._addBox(furn, 0.02, 1.92, 0.014, k.fridge.xMax + 0.006, y0 + 1.03, k.fridge.cz, this.mats.hsFrameDark, false);
    for (const dz of [-0.065, 0.065]) {
      this._addBox(furn, 0.028, 0.58, 0.018, k.fridge.xMax + 0.018, y0 + 1.15, k.fridge.cz + dz, this.mats.brushedBrass, false);
    }

    // 5. Ciąg roboczy wschodni (głęb. dokładnie 0.60 m: X +4.52..+5.12 m, moduły 60 cm!)
    this._addBox(furn, k.eastCounter.sx, 0.88, k.eastCounter.sz, k.eastCounter.cx, y0 + 0.48, k.eastCounter.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, k.eastCounter.sx + 0.02, 0.04, k.eastCounter.sz, k.eastCounter.cx - 0.01, y0 + 0.94, k.eastCounter.cz, this.mats.stoneCounter, true);
    // Podziały modułów 60 cm od mini spiżarni (-1.18 m) w kierunku północy
    for (let zMod = k.eastCounter.zMax - 0.60; zMod > k.eastCounter.zMin + 0.10; zMod -= 0.60) {
      this._addBox(furn, 0.014, 0.84, 0.012, k.eastCounter.xMin - 0.005, y0 + 0.48, zMod, this.mats.darkWalnut, false);
    }

    // Zlew jednokomorowy (moduł 60 cm przy Z = -2.08 m) z baterią mosiężną
    this._addBox(furn, 0.46, 0.02, 0.56, k.eastCounter.cx, y0 + 0.965, k.sinkZ, this.mats.hsFrameDark, false);
    const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.30, 8), this.mats.brushedBrass);
    tapStem.position.set(k.eastCounter.xMax - 0.14, y0 + 1.11, k.sinkZ);
    const tapSpout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.02), this.mats.brushedBrass);
    tapSpout.position.set(k.eastCounter.xMax - 0.23, y0 + 1.25, k.sinkZ);
    furn.add(tapStem, tapSpout);

    // Płyta indukcyjna (60 cm przy Z = -4.68 m) + górna szafka z ukrytym okapem (przerywana linia na CAD)
    this._addBox(furn, 0.50, 0.015, 0.62, k.eastCounter.cx, y0 + 0.968, k.cooktopZ, this.mats.hsFrameDark, false);
    this._addBox(furn, 0.36, 0.78, 1.50, k.eastCounter.xMax - 0.18, y0 + 2.04, -4.90, this.mats.cashmereCabinet, true);

    // 6. Wyspa kuchenna 200×90 cm (60 cm baza + 30 cm nawis) DOSUNIĘTA DO ŚCIANY PÓŁNOCNEJ pod oknem 150×150!
    // Przejście wschodnie: dokładnie 1.36 m | Przejście zachodnie: 0.90 m | Przejście do WC: 0.94 m!
    this._addBox(furn, k.islandBase.sx, 0.88, k.islandBase.sz, k.islandBase.cx, y0 + 0.48, k.islandBase.cz, this.mats.flutedOak, true, true);
    this._addBox(furn, k.islandTop.sx, 0.045, k.islandTop.sz, k.islandTop.cx, y0 + 0.945, k.islandTop.cz, this.mats.stoneCounter, true);
    // Podział 3 modułów szafek wyspy (po ~67 cm) od strony kuchni (+X)
    for (const zDiv of [k.islandBase.zMin + 0.67, k.islandBase.zMin + 1.33]) {
      this._addBox(furn, 0.015, 0.84, 0.012, k.islandBase.xMax + 0.005, y0 + 0.48, zDiv, this.mats.darkWalnut, false);
    }
    this._addContactShadow(furn, k.islandTop.cx, y0, k.islandTop.cz, k.islandTop.sx + 0.25, k.islandTop.sz + 0.10);

    // Dokładnie 3 hokery wzdłuż zachodniego nawisu 30 cm (bez 4. krzesła od południa – wg CAD!)
    const stoolX = k.islandTop.xMin + 0.08;
    for (const frac of [0.18, 0.50, 0.82]) {
      this._addBarstool(furn, stoolX, y0, k.islandTop.zMin + k.islandTop.sz * frac, false);
    }

    // Lampa liniowa nad wyspą
    this._addPendantLamp(furn, k.islandTop.cx, yCeil, k.islandTop.cz, 0.78, true);

    // ------------------------------------------------------------------------
    // B. POWIĘKSZONA ŁAZIENKA / WC PARTERU (1.10 × 2.26 m w świetle – wg CAD!)
    // ------------------------------------------------------------------------
    this._addBox(furn, wc.frame.sx, 1.12, wc.frame.sz, wc.frame.cx, y0 + 0.60, wc.frame.cz, this.mats.cashmereCabinet, true); // zabudowa stelaża 20 cm
    this._addBox(furn, 0.38, 0.42, 0.54, wc.interior.cx, y0 + 0.25, wc.frame.zMin - 0.27, this.mats.vaillantWhite, true, true); // miska WC
    // Szafka umywalkowa 60×30 cm na ścianie wschodniej WC + lustro
    this._addBox(furn, wc.sink.sx, 0.74, wc.sink.sz, wc.sink.cx, y0 + 0.41, wc.sink.cz, this.mats.darkWalnut, true, true);
    this._addBox(furn, 0.24, 0.12, 0.48, wc.sink.cx, y0 + 0.84, wc.sink.cz, this.mats.vaillantWhite, true);
    this._addBox(furn, 0.02, 0.88, 0.56, wc.interior.xMax - 0.015, y0 + 1.50, wc.sink.cz, this.mats.mirrorGlass, false);

    // ------------------------------------------------------------------------
    // C. PRZEBUDOWANY WIATROŁAP (80 | 38 | 167 cm – wg CAD!)
    // ------------------------------------------------------------------------
    // 1. Zewnętrzna 3-drzwiowa szafa 60×167 cm na ścianie zachodniej
    this._addBox(furn, v.wardrobeOuter.sx, 2.52, v.wardrobeOuter.sz, v.wardrobeOuter.cx, y0 + 1.30, v.wardrobeOuter.cz, this.mats.cashmereCabinet, true, true);
    for (const frac of [0.33, 0.67]) {
      this._addBox(furn, 0.014, 2.46, 0.014, v.wardrobeOuter.xMax + 0.006, y0 + 1.30, v.wardrobeOuter.zMin + v.wardrobeOuter.sz * frac, this.mats.darkWalnut, false);
    }
    // 2. Wewnętrzna szafa 60×80 cm po zachodniej stronie wnęki (oddzielona filarem nośnym 38 cm!)
    this._addBox(furn, v.wardrobeInner.sx, 2.52, v.wardrobeInner.sz, v.wardrobeInner.cx, y0 + 1.30, v.wardrobeInner.cz, this.mats.cashmereCabinet, true, true);
    // 3. Siedzisko tapicerowane 40×80 cm we wnęce wschodniej (z pionowymi lamelami dębowymi na plecach)
    this._addBox(furn, v.bench.sx, 0.44, v.bench.sz, v.bench.cx, y0 + 0.26, v.bench.cz, this.mats.boucleBeige, true, true);
    this._addBox(furn, 0.03, 1.85, v.bench.sz - 0.04, v.bench.xMax - 0.02, y0 + 1.40, v.bench.cz, this.mats.flutedOak, false);
    // 4. Konsola 80×30 cm pod oknem w ścianie północnej (okno za konsolą bez przesłaniania lustrem!)
    this._addBox(furn, v.console.sx, 0.04, v.console.sz, v.console.cx, y0 + 0.80, v.console.cz, this.mats.darkWalnut, true, true);
    for (const dx of [-v.console.sx * 0.44, v.console.sx * 0.44]) {
      this._addBox(furn, 0.025, 0.76, v.console.sz - 0.04, v.console.cx + dx, y0 + 0.40, v.console.cz, this.mats.hsFrameDark, false);
    }
    // Dekoracyjna misa / wazon na konsoli (nie zasłania światła z okna za konsolą)
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.045, 16), this.mats.brushedBrass);
    tray.position.set(v.console.cx - 0.16, y0 + 0.84, v.console.cz);
    furn.add(tray);

    // ------------------------------------------------------------------------
    // D. SALON + JADALNIA (TRAKT ZACHODNI + DAWNA WERANDA + OKNO HS 432×240)
    // ------------------------------------------------------------------------
    // Sztukateria francuska na ścianie południowej salonu
    this._addWallMoldingFrame(furn, 'X', -0.40, -4.60, -1.80, y0 + 0.95, y0 + 2.35);
    this._addWallMoldingFrame(furn, 'X', -0.40, -7.40, -5.95, y0 + 0.95, y0 + 2.35);

    // Zasłony lniane przy oknie HS 432×240 i przy oknie północnym hp 90
    this._addLinenCurtains(furn, 'Z', -7.86, -5.18, -0.90, y0, yCeil);
    this._addLinenCurtains(furn, 'X', -5.58, -3.95, -2.40, y0, yCeil);

    if (layout === 'B') {
      // === WARIANT B (WG UWAG NA RZUCIE): JADALNIA BLIŻEJ KUCHNI + WYPOCZYNEK PRZY HS ===
      // 1. Jadalnia (część środkowa przy oknie północnym hp 90 – krótka droga z kuchni!)
      const tx = -3.15;
      const tz = -3.55;
      this._addBox(furn, 1.98, 0.055, 0.98, tx, y0 + 0.78, tz, this.mats.darkWalnut, true, true);
      for (const [dx, dz] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) {
        this._addBox(furn, 0.06, 0.74, 0.06, tx + dx, y0 + 0.39, tz + dz, this.mats.darkWalnut, true);
      }
      this._addContactShadow(furn, tx, y0, tz, 2.25, 1.35);
      // 6 krzeseł przy stole
      for (const dx of [-0.62, 0.0, 0.62]) {
        this._addDiningChair(furn, tx + dx, y0, tz - 0.62, 0);
        this._addDiningChair(furn, tx + dx, y0, tz + 0.62, Math.PI);
      }
      this._addPendantLamp(furn, tx, yCeil, tz, 0.85, true);

      // Stylizowany kredens / witryna przy ścianie południowej jadalni + kolorowy obraz
      this._addBox(furn, 1.85, 0.88, 0.44, -3.15, y0 + 0.48, -0.66, this.mats.darkWalnut, true, true);
      this._addBox(furn, 1.88, 0.03, 0.46, -3.15, y0 + 0.935, -0.66, this.mats.stoneCounter, true);
      this._addFramedArt(furn, -3.15, y0 + 1.68, -0.42, 1.05, 0.75, 0);

      // 2. Strefa wypoczynku przy oknie HS 432×240 (otwarte przejście > 1.6 m do drzwi tarasowych!)
      // Miękki dywan bouclé pod strefą wypoczynku
      this._addBox(furn, 2.65, 0.02, 3.10, -6.25, y0 + 0.05, -2.55, this.mats.boucleBeige, false);

      // Modułowy narożnik przy ścianie południowej (X -7.35..-5.20, Z -1.55..-0.55) – NIE blokuje wyjścia HS po stronie północnej!
      this._addBox(furn, 2.25, 0.38, 0.96, -6.25, y0 + 0.25, -1.08, this.mats.boucleBeige, true, true);
      this._addBox(furn, 2.25, 0.72, 0.22, -6.25, y0 + 0.42, -0.66, this.mats.boucleBeige, true);
      this._addBox(furn, 0.96, 0.38, 1.55, -5.60, y0 + 0.25, -1.75, this.mats.boucleBeige, true, true);
      // Poduszki oliwkowe
      this._addBox(furn, 0.42, 0.38, 0.14, -6.85, y0 + 0.62, -0.86, this.mats.oliveAccent, true);
      this._addBox(furn, 0.42, 0.38, 0.14, -5.65, y0 + 0.62, -0.86, this.mats.oliveAccent, true);
      this._addContactShadow(furn, -6.25, y0, -1.35, 2.55, 1.95);

      // Okrągły stolik kawowy (kamień + orzech)
      const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 24), this.mats.stoneCounter);
      cTop.position.set(-6.55, y0 + 0.42, -2.65);
      cTop.castShadow = true;
      const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.38, 18), this.mats.flutedOak);
      cBase.position.set(-6.55, y0 + 0.22, -2.65);
      furn.add(cTop, cBase);
      this._addContactShadow(furn, -6.55, y0, -2.65, 1.15, 1.15);

      // Akcentowy fotel oliwkowy w strefie przejścia na taras (z widokiem na ogród i salon)
      this._addArmchair(furn, -5.10, y0, -3.55, Math.PI * 0.72, this.mats.oliveAccent);
      this._addFloorLamp(furn, -7.48, y0, -0.95);

      // Zabudowa drewniana z półkami wokół TV na pełnej ścianie północnej (odciąga uwagę od czarnej tafli TV!)
      this._addBox(furn, 2.35, 0.42, 0.42, -6.45, y0 + 0.25, -5.56, this.mats.flutedOak, true, true);
      this._addBox(furn, 2.35, 2.15, 0.04, -6.45, y0 + 1.48, -5.78, this.mats.flutedOak, false);
      this._addBox(furn, 1.38, 0.78, 0.04, -6.45, y0 + 1.28, -5.73, this.mats.hsFrameDark, false); // TV wkomponowany w drewno
      // Półki i subtelny pas LED za zabudową TV
      this._addBox(furn, 2.25, 0.03, 0.24, -6.45, y0 + 1.88, -5.66, this.mats.darkWalnut, false);
      this._addBox(furn, 2.20, 0.02, 0.02, -6.45, y0 + 1.86, -5.75, this.mats.ledWarmGlow, false);
      this._addPlant(furn, -7.65, y0, -5.30, 1.15);
    } else {
      // === WARIANT A (BAZOWY IWO_1.00): WYPOCZYNEK W ŚRODKU + STÓŁ PRZY HS ===
      // 1. Strefa wypoczynku w środku (narożnik 272×272 przy oknie północnym hp 90 + komoda RTV 380×40 przy ścianie południowej)
      this._addBox(furn, 2.85, 0.02, 2.75, -3.15, y0 + 0.05, -3.55, this.mats.boucleBeige, false);
      this._addBox(furn, 2.72, 0.38, 0.96, -3.15, y0 + 0.25, -5.05, this.mats.boucleBeige, true, true);
      this._addBox(furn, 2.72, 0.72, 0.22, -3.15, y0 + 0.42, -5.48, this.mats.boucleBeige, true);
      this._addBox(furn, 0.96, 0.38, 2.35, -4.03, y0 + 0.25, -4.15, this.mats.boucleBeige, true, true);
      this._addContactShadow(furn, -3.15, y0, -4.65, 2.90, 2.30);

      // Okrągły stolik kawowy + fotel oliwkowy
      const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 24), this.mats.stoneCounter);
      cTop.position.set(-2.95, y0 + 0.42, -3.35);
      cTop.castShadow = true;
      const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.38, 18), this.mats.flutedOak);
      cBase.position.set(-2.95, y0 + 0.22, -3.35);
      furn.add(cTop, cBase);
      this._addArmchair(furn, -3.75, y0, -2.05, -Math.PI * 0.25, this.mats.oliveAccent);
      this._addFloorLamp(furn, -1.65, y0, -5.15);

      // Komoda RTV 380×40 + zabudowa drewniana na ścianie południowej
      this._addBox(furn, 3.65, 0.42, 0.40, -3.15, y0 + 0.25, -0.62, this.mats.flutedOak, true, true);
      this._addBox(furn, 1.48, 0.84, 0.04, -3.15, y0 + 1.32, -0.43, this.mats.hsFrameDark, false);
      this._addFramedArt(furn, -1.85, y0 + 1.55, -0.42, 0.65, 0.82, 0);

      // 2. Stół jadalniany 200×100 przy oknie HS 432×240 + witryny/kredens
      const tx = -6.55;
      const tz = -3.15;
      this._addBox(furn, 1.00, 0.055, 2.00, tx, y0 + 0.78, tz, this.mats.darkWalnut, true, true);
      for (const [dx, dz] of [[-0.38, -0.82], [0.38, -0.82], [-0.38, 0.82], [0.38, 0.82]]) {
        this._addBox(furn, 0.06, 0.74, 0.06, tx + dx, y0 + 0.39, tz + dz, this.mats.darkWalnut, true);
      }
      this._addContactShadow(furn, tx, y0, tz, 1.35, 2.25);
      for (const dz of [-0.62, 0.0, 0.62]) {
        this._addDiningChair(furn, tx - 0.62, y0, tz + dz, Math.PI * 0.5);
        this._addDiningChair(furn, tx + 0.62, y0, tz + dz, -Math.PI * 0.5);
      }
      this._addPendantLamp(furn, tx, yCeil, tz, 0.85, true);
      this._addBox(furn, 1.75, 1.95, 0.44, -6.60, y0 + 1.01, -0.65, this.mats.darkWalnut, true, true);
    }

    // ------------------------------------------------------------------------
    // E. MEBLE OGRODOWE NA NOWYM DREWNIANYM TARASIE ZA HS (X -11.3..-8.4)
    // ------------------------------------------------------------------------
    this._addBox(furn, 0.85, 0.36, 2.10, -10.55, y0 + 0.22, -1.55, this.mats.boucleBeige, true, true);
    this._addBox(furn, 0.18, 0.66, 2.10, -10.90, y0 + 0.37, -1.55, this.mats.woodenDeckBeam, true);
    this._addBox(furn, 0.72, 0.34, 1.15, -9.45, y0 + 0.21, -1.55, this.mats.darkWalnut, true);
    this._addPlant(furn, -10.95, y0, -5.40, 1.25);
    this._addPlant(furn, -10.95, y0, -0.65, 1.10);

    group.add(furn);
  }

  // ==========================================================================
  // 2. I PIĘTRO (POZIOM +1): SYPIALNIA + PRZESZKLONA GARDEROBA U + ŁAZIENKA + PRALNIA + POKÓJ DZIECKA 3+
  // ==========================================================================
  buildFirstFloorInteriors(group, y0, yCeil, options = {}) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_FirstFloor';

    // ------------------------------------------------------------------------
    // A. SYPIALNIA GŁÓWNA (ZACHODNIA: X -5.15..-1.05, Z -3.72..-0.40)
    // ------------------------------------------------------------------------
    // Sztukateria na ścianie za łóżkiem + zasłony lniane przy portfenetrze tarasowym
    this._addWallMoldingFrame(furn, 'X', -0.40, -4.55, -2.05, y0 + 0.95, y0 + 2.25);
    this._addLinenCurtains(furn, 'Z', -5.04, -3.40, -1.90, y0, yCeil);

    // Łóżko małżeńskie 180×200 (całk. dł. 223 cm z zagłówkiem) przy ścianie południowej
    const bx = -3.15;
    this._addBox(furn, 2.02, 0.34, 2.14, bx, y0 + 0.21, -1.52, this.mats.boucleBeige, true, true); // rama z pojemnikiem
    this._addBox(furn, 2.14, 1.18, 0.14, bx, y0 + 0.63, -0.48, this.mats.boucleBeige, true); // tapicerowany zagłówek
    this._addBox(furn, 1.88, 0.22, 1.96, bx, y0 + 0.45, -1.52, this.mats.moldingWhite, true); // materac + pościel
    this._addBox(furn, 1.90, 0.08, 1.10, bx, y0 + 0.56, -1.95, this.mats.oliveAccent, true); // narzuta oliwkowa
    for (const dx of [-0.46, 0.46]) {
      this._addBox(furn, 0.68, 0.18, 0.42, bx + dx, y0 + 0.60, -0.78, this.mats.boucleBeige, true);
    }
    this._addContactShadow(furn, bx, y0, -1.52, 2.35, 2.40);

    // Ławeczka / pufa (40 cm) przed łóżkiem
    this._addBox(furn, 1.48, 0.42, 0.40, bx, y0 + 0.25, -2.84, this.mats.boucleBeige, true, true);

    // 2 szafki nocne z ciepłymi lampkami
    for (const nx of [bx - 1.32, bx + 1.32]) {
      this._addBox(furn, 0.48, 0.48, 0.40, nx, y0 + 0.28, -0.65, this.mats.darkWalnut, true);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.18, 12), this.mats.ledWarmGlow);
      lamp.position.set(nx, y0 + 0.62, -0.65);
      furn.add(lamp);
    }

    // Fotel wypoczynkowy w narożniku przy drzwiach tarasowych hp 0
    this._addArmchair(furn, -4.58, y0, -3.15, Math.PI * 0.28, this.mats.oliveAccent);
    this._addFramedArt(furn, bx, y0 + 1.65, -0.41, 1.15, 0.72, 0);

    // Projektor sufitowy + wysuwany ekran projekcyjny nad przeszkleniem garderoby!
    this._addBox(furn, 1.95, 0.09, 0.11, bx, yCeil - 0.08, -3.55, this.mats.moldingWhite, false); // kaseta ekranu
    const proj = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.28), this.mats.moldingWhite);
    proj.position.set(bx, yCeil - 0.20, -0.95);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), this.mats.hsFrameDark);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(bx, yCeil - 0.20, -1.10);
    furn.add(proj, lens);

    // ------------------------------------------------------------------------
    // B. PRZESZKLONA GARDEROBA EN-SUITE W UKŁADZIE U (Z -5.70..-3.80, głęb. 192 cm, bez kolizji brył!)
    // ------------------------------------------------------------------------
    // 1. Szafy boczne lewa/zachodnia (X: -5.12..-4.52) i prawa/wschodnia (X: -1.66..-1.06), Z: -5.68..-4.38
    this._addBox(furn, 0.58, 2.46, 1.28, -4.82, y0 + 1.27, -5.03, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.58, 2.46, 1.28, -1.36, y0 + 1.27, -5.03, this.mats.cashmereCabinet, true, true);
    // 2. Boczne skrzydła frontowe (po ~130 cm od boków za stałymi witrynami szklanymi, czyste przejście 146 cm w środku!)
    this._addBox(furn, 1.30, 2.46, 0.54, -4.46, y0 + 1.27, -4.09, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 1.30, 2.46, 0.54, -1.72, y0 + 1.27, -4.09, this.mats.cashmereCabinet, true, true);
    // 3. Niska zabudowa (komoda/siedzisko) pod oknem północnym hp 90 (X: -4.50..-1.68, wys. 72 cm – dokładnie między szafami!)
    this._addBox(furn, 2.80, 0.72, 0.50, -3.09, y0 + 0.40, -5.42, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 2.82, 0.03, 0.52, -3.09, y0 + 0.775, -5.42, this.mats.darkWalnut, true);
    // Pionowe mosiężne drążki / uchwyty i ciepłe pionowe paski LED w garderobie
    this._addBox(furn, 0.02, 2.20, 0.02, -4.52, y0 + 1.25, -5.03, this.mats.ledWarmGlow, false);
    this._addBox(furn, 0.02, 2.20, 0.02, -1.66, y0 + 1.25, -5.03, this.mats.ledWarmGlow, false);
    this._addBox(furn, 1.22, 0.02, 0.02, -4.46, y0 + 2.38, -4.37, this.mats.ledWarmGlow, false);
    this._addBox(furn, 1.22, 0.02, 0.02, -1.72, y0 + 2.38, -4.37, this.mats.ledWarmGlow, false);
    // Okrągła pufa bouclé na środku garderoby pod oknem
    const pouf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16), this.mats.boucleBeige);
    pouf.position.set(-3.09, y0 + 0.25, -4.82);
    pouf.castShadow = true;
    furn.add(pouf);

    // ------------------------------------------------------------------------
    // C. POWIĘKSZONA ŁAZIENKA I PIĘTRA (1:1 WG CAD: 287 × 268 cm!)
    //    Wanna 80×170 + ścianka 8 + prysznic walk-in 80×90 | WC + osobny Bidet (płd.) | Słupek 44×70 + Umywalka 40×78 (zach.)
    // ------------------------------------------------------------------------
    const f1 = computeFirstFloorRenovationLayout();
    const b = f1.bathroom;
    const l = f1.laundry;
    const r = f1.eastRoom;

    // 1. Wanna zabudowana 80 × 170 cm przy ścianie wschodniej (pod oknem IST hp 90, bateria od południa!)
    this._addBox(furn, b.bathtub.sx, 0.56, b.bathtub.sz, b.bathtub.cx, y0 + 0.32, b.bathtub.cz, this.mats.vaillantWhite, true, true);
    this._addBox(furn, b.bathtub.sx - 0.14, 0.06, b.bathtub.sz - 0.18, b.bathtub.cx, y0 + 0.59, b.bathtub.cz, this.mats.stoneCounter, false);
    this._addBox(furn, 0.16, 0.12, 0.10, b.bathtub.cx, y0 + 0.68, b.bathtub.zMax - 0.08, this.mats.brushedBrass, false); // bateria wannowa (płd.)

    // 2. Niska ścianka oddzielająca wannę od prysznica (8 cm!) + prysznic walk-in 80 × 90 cm z szybą i deszczownicą
    this._addBox(furn, b.dwarfWall.sx, 1.18, b.dwarfWall.sz, b.dwarfWall.cx, y0 + 0.63, b.dwarfWall.cz, this.mats.moldingWhite, true, true);
    this._addBox(furn, b.shower.sx, 0.04, b.shower.sz, b.shower.cx, y0 + 0.06, b.shower.cz, this.mats.stoneCounter, false);
    const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.12, b.shower.sz), this.mats.loftGlass);
    showerGlass.position.set(b.shower.xMin + 0.01, y0 + 1.10, b.shower.cz);
    showerGlass.userData.isGlassPane = true;
    furn.add(showerGlass);
    this._addBox(furn, 0.24, 0.02, 0.24, b.shower.cx, y0 + 2.18, b.shower.cz, this.mats.brushedBrass, false); // deszczownica

    // 3. Ściana POŁUDNIOWA (strefa 167 cm): stelaż podtynkowy + podwieszane WC + osobny BIDET!
    this._addBox(furn, b.wcFrame.sx, 1.16, b.wcFrame.sz, b.wcFrame.cx, y0 + 0.62, b.wcFrame.cz, this.mats.moldingWhite, true, true);
    this._addBox(furn, b.wcFrame.sx, 0.03, b.wcFrame.sz + 0.02, b.wcFrame.cx, y0 + 1.215, b.wcFrame.cz, this.mats.stoneCounter, false);
    this._addBox(furn, b.toilet.sx, 0.36, b.toilet.sz, b.toilet.cx, y0 + 0.28, b.toilet.cz, this.mats.vaillantWhite, true, true); // miska WC
    this._addBox(furn, b.bidet.sx, 0.34, b.bidet.sz, b.bidet.cx, y0 + 0.27, b.bidet.cz, this.mats.vaillantWhite, true, true);   // osobny bidet!
    this._addBox(furn, 0.04, 0.14, 0.06, b.bidet.cx, y0 + 0.49, b.bidet.zMax - 0.06, this.mats.brushedBrass, false); // bateria bidetu

    // 4. Ściana ZACHODNIA: wysoki słupek 44 × 70 cm w narożniku SW + szafka z umywalką 40 × 78 cm i podświetlanym lustrem!
    this._addBox(furn, b.tallCabinet.sx, 2.40, b.tallCabinet.sz, b.tallCabinet.cx, y0 + 1.24, b.tallCabinet.cz, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.02, 0.56, 0.018, b.tallCabinet.xMax + 0.01, y0 + 1.18, b.tallCabinet.zMin + 0.12, this.mats.brushedBrass, false);

    this._addBox(furn, b.vanity.sx, 0.78, b.vanity.sz, b.vanity.cx, y0 + 0.43, b.vanity.cz, this.mats.darkWalnut, true, true);
    this._addBox(furn, b.vanity.sx + 0.02, 0.035, b.vanity.sz + 0.02, b.vanity.cx + 0.01, y0 + 0.835, b.vanity.cz, this.mats.stoneCounter, true);
    this._addBox(furn, 0.32, 0.12, 0.56, b.vanity.cx + 0.02, y0 + 0.91, b.vanity.cz, this.mats.vaillantWhite, true); // umywalka nablatowa
    this._addBox(furn, 0.10, 0.16, 0.04, b.vanity.xMin + 0.06, y0 + 0.98, b.vanity.cz, this.mats.brushedBrass, false); // bateria ścienna/nablatowa
    this._addBox(furn, 0.025, 0.95, b.vanity.sz - 0.04, b.vanity.xMin + 0.02, y0 + 1.58, b.vanity.cz, this.mats.mirrorGlass, false);
    this._addBox(furn, 0.02, 0.02, b.vanity.sz, b.vanity.xMin + 0.03, y0 + 2.08, b.vanity.cz, this.mats.ledWarmGlow, false);

    // ------------------------------------------------------------------------
    // D. ZAMKNIĘTA PRALNIA (1:1 WG CAD: 105 × 148 cm, SŁUPEK PRALKA + SUSZARKA W NAROŻNIKU SW!)
    // ------------------------------------------------------------------------
    const wd = l.washerDryer;
    this._addBox(furn, wd.sx, 0.84, wd.sz, wd.cx, y0 + 0.46, wd.cz, this.mats.vaillantWhite, true, true); // pralka
    const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), this.mats.hsFrameDark);
    drum1.rotation.x = Math.PI * 0.5;
    drum1.position.set(wd.cx, y0 + 0.48, wd.zMin - 0.02);
    this._addBox(furn, wd.sx, 0.84, wd.sz, wd.cx, y0 + 1.32, wd.cz, this.mats.vaillantWhite, true, true); // suszarka w słupku!
    const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), this.mats.hsFrameDark);
    drum2.rotation.x = Math.PI * 0.5;
    drum2.position.set(wd.cx, y0 + 1.34, wd.zMin - 0.02);
    this._addBox(furn, wd.sx, 0.58, wd.sz, wd.cx, y0 + 2.05, wd.cz, this.mats.cashmereCabinet, true); // szafka górna
    // Sufitowa suszarka podwieszana na linkach + baza robota sprzątającego po wschodniej stronie pralni
    for (const dz of [-1.24, -1.36, -1.48, -1.60]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.82, 6), this.mats.brushedBrass);
      rod.rotation.z = Math.PI * 0.5;
      rod.position.set(l.interior.cx, yCeil - 0.34, dz);
      furn.add(rod);
    }
    const robo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), this.mats.hsFrameDark);
    robo.position.set(l.interior.xMax - 0.22, y0 + 0.08, -1.42);
    this._addBox(furn, 0.20, 1.65, 0.52, l.interior.xMax - 0.11, y0 + 1.25, -0.78, this.mats.cashmereCabinet, true);
    furn.add(drum1, drum2, robo);

    // ------------------------------------------------------------------------
    // E. POKÓJ WSCHODNI / DZIECKA 3+ (1:1 WG CAD: 47 + 120 BIURKO + 120 REGAŁ NA PŁD.,
    //    ŁÓŻKO 200 × 100 W NAROŻNIKU NE, SZAFKA NOCNA, SZAFA WNĘKOWA 192 × 60 NA ZACHODZIE!)
    // ------------------------------------------------------------------------
    this._addLinenCurtains(furn, 'X', -5.58, 2.35, 3.85, y0, yCeil);

    // 1. Biurko 120 × 65 cm na ścianie POŁUDNIOWEJ (47 cm od okna wschodniego!) + fotel obrotowy
    const dk = r.desk;
    this._addBox(furn, dk.sx, 0.045, dk.sz, dk.cx, y0 + 0.76, dk.cz, this.mats.darkWalnut, true, true);
    for (const dx of [-dk.sx * 0.45, dk.sx * 0.45]) {
      this._addBox(furn, 0.04, 0.72, dk.sz - 0.06, dk.cx + dx, y0 + 0.39, dk.cz, this.mats.cashmereCabinet, true);
    }
    this._addDiningChair(furn, dk.cx, y0, dk.zMin - 0.24, Math.PI);

    // 2. Regał na książki i zabawki 120 × 38 cm na ścianie POŁUDNIOWEJ (na zachód od biurka aż do X = +2.25!)
    const sh = r.bookshelf;
    this._addBox(furn, sh.sx, 1.95, sh.sz, sh.cx, y0 + 1.01, sh.cz, this.mats.cashmereCabinet, true, true);
    for (let s = 0; s < 4; s++) {
      this._addBox(furn, sh.sx - 0.14, 0.22, sh.sz - 0.10, sh.cx, y0 + 0.38 + s * 0.42, sh.cz - 0.03, s % 2 ? this.mats.oliveAccent : this.mats.darkWalnut, false);
    }

    // 3. Łóżko 200 × 100 cm w narożniku NE (pod oknem północnym hp 90, wezgłowie przy ścianie wschodniej!)
    const bd = r.bed;
    this._addBox(furn, bd.sx, 0.34, bd.sz, bd.cx, y0 + 0.21, bd.cz, this.mats.boucleBeige, true, true);
    this._addBox(furn, 0.10, 0.92, bd.sz, bd.xMax - 0.05, y0 + 0.50, bd.cz, this.mats.boucleBeige, true); // zagłówek wschodni
    this._addBox(furn, bd.sx - 0.12, 0.16, bd.sz - 0.08, bd.cx - 0.04, y0 + 0.44, bd.cz, this.mats.moldingWhite, true);
    this._addBox(furn, 0.44, 0.14, 0.68, bd.xMax - 0.32, y0 + 0.56, bd.cz, this.mats.oliveAccent, true); // poduszka
    this._addContactShadow(furn, bd.cx, y0, bd.cz, bd.sx + 0.15, bd.sz + 0.15);

    // Szafka nocna 42 × 42 cm przy ścianie wschodniej (na południe od łóżka)
    const ns = r.nightstand;
    this._addBox(furn, ns.sx, 0.46, ns.sz, ns.cx, y0 + 0.27, ns.cz, this.mats.darkWalnut, true, true);
    const nsLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 10), this.mats.ledWarmGlow);
    nsLamp.position.set(ns.cx, y0 + 0.58, ns.cz);
    furn.add(nsLamp);

    // 4. Pełna szafa wnękowa 192 × 60 cm cofnięta w zachodnią wnękę pokoju (X: +0.70..+1.30, Z: -5.70..-3.78!)
    const wr = r.wardrobe;
    this._addBox(furn, wr.sx, 2.48, wr.sz, wr.cx, y0 + 1.28, wr.cz, this.mats.cashmereCabinet, true, true);
    for (const frac of [0.25, 0.50, 0.75]) {
      this._addBox(furn, 0.014, 2.42, 0.014, wr.xMax + 0.006, y0 + 1.28, wr.zMin + wr.sz * frac, this.mats.darkWalnut, false);
    }
    for (const frac of [0.46, 0.54]) {
      this._addBox(furn, 0.02, 0.56, 0.018, wr.xMax + 0.016, y0 + 1.22, wr.zMin + wr.sz * frac, this.mats.brushedBrass, false);
    }

    // Zestaw wypoczynkowy na tarasie I piętra
    if (options.includeVeranda1966) {
      const gardenSet = new THREE.Group();
      gardenSet.position.set(-6.85, y0 + 0.04, -4.35);
      const roundTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.03, 18), this.mats.castIronWhite);
      roundTop.position.y = 0.72;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.26, 0.70, 10), this.mats.castIronWhite);
      ped.position.y = 0.35;
      gardenSet.add(roundTop, ped);
      furn.add(gardenSet);
    }

    group.add(furn);
  }

  // ==========================================================================
  // 3. PODDASZE (POZIOM +2, ZMIANA 14): GOŚCINNY/PRACA ZDALNA + POKÓJ NASTOLATKA + ŁAZIENKA Z PRYSZNICEM
  // ==========================================================================
  buildAtticInteriors(group, y0) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_Attic';

    // 1. Łazienka na poddaszu: PRYSZNIC WALK-IN (zamiast wanny – wg e-maila!) + umywalka + WC (bez bidetu)
    this._addBox(furn, 0.90, 0.05, 0.90, 3.25, y0 + 0.065, -0.88, this.mats.stoneCounter, false);
    const attShowerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.92, 0.88), this.mats.loftGlass);
    attShowerGlass.position.set(2.78, y0 + 1.00, -0.88);
    attShowerGlass.userData.isGlassPane = true;
    furn.add(attShowerGlass);
    this._addBox(furn, 0.38, 0.42, 0.52, 1.62, y0 + 0.25, -0.78, this.mats.vaillantWhite, true, true); // WC
    this._addBox(furn, 0.82, 0.76, 0.42, 2.15, y0 + 0.42, -1.96, this.mats.darkWalnut, true, true); // szafka umywalkowa
    this._addBox(furn, 0.48, 0.12, 0.34, 2.15, y0 + 0.86, -1.96, this.mats.vaillantWhite, true);

    // 2. Pokój Gościnny / Biuro pracy zdalnej (Zachodni): rozkładana sofa dla 2 osób + biurko + TV + schowki pod skosami!
    this._addBox(furn, 1.98, 0.42, 1.02, -2.35, y0 + 0.25, -1.05, this.mats.boucleBeige, true, true); // sofa rozkładana
    this._addBox(furn, 1.98, 0.72, 0.20, -2.35, y0 + 0.40, -0.62, this.mats.boucleBeige, true);
    this._addBox(furn, 0.68, 0.04, 1.35, -3.28, y0 + 0.76, -2.85, this.mats.darkWalnut, true, true); // biurko do pracy zdalnej
    this._addDiningChair(furn, -2.68, y0, -2.85, -Math.PI * 0.5);
    this._addBox(furn, 0.04, 0.68, 1.15, -1.16, y0 + 1.35, -1.35, this.mats.hsFrameDark, false); // TV ścienny
    // Niskie szafki/schowki pod skosem zachodnim
    this._addBox(furn, 0.42, 0.62, 3.60, -3.62, y0 + 0.35, -2.45, this.mats.cashmereCabinet, true);

    // 3. Pokój Nastolatka (Wschodni): łóżko 120 cm + biurko + półki LEGO + ekspozycja plakatów/koszulek z LED!
    this._addBox(furn, 1.96, 0.36, 1.22, 2.28, y0 + 0.22, -3.72, this.mats.boucleBeige, true, true); // łóżko 120 cm
    this._addBox(furn, 0.68, 0.04, 1.32, 3.25, y0 + 0.76, -3.15, this.mats.darkWalnut, true, true); // biurko
    this._addDiningChair(furn, 2.68, y0, -3.15, Math.PI * 0.5);
    // Regał na zestawy LEGO + szafki pod skosem wschodnim
    this._addBox(furn, 0.40, 0.62, 1.90, 3.62, y0 + 0.35, -3.35, this.mats.cashmereCabinet, true);
    // Ekspozycja plakatów / koszulek w ramkach z podświetleniem LED na ścianie działowej (Z = -2.35)
    for (const px of [1.75, 2.45, 3.15]) {
      this._addBox(furn, 0.54, 0.72, 0.02, px, y0 + 1.38, -2.35, this.mats.ledCoolAccent, false); // poświata LED
      this._addBox(furn, 0.48, 0.66, 0.035, px, y0 + 1.38, -2.37, this.mats.hsFrameDark, false); // rama plakatu/koszulki
    }

    group.add(furn);
  }

  // ==========================================================================
  // 4. PIWNICA (POZIOM -1): 1:1 WG CAD (CIEMNE BIURO + SIŁOWNIA + WC SW); GARAŻ BEZ ZMIAN!
  // ==========================================================================
  buildBasementInteriors(group, yFloor, yLower, dropM = 0.40) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_Basement';
    const bsm = computeBasementRenovationLayout(dropM);
    const off = bsm.office;
    const gym = bsm.gym;
    const wc = bsm.wc;

    // ------------------------------------------------------------------------
    // A. CIEMNE BIURO POD WERANDĄ (1:1 WG CAD: SZAFY 120+120×60, PRZEJŚCIE 99,
    //    BIURKO 160×80 PRZY ŚCIANIE ZACH. MIĘDZY OKNAMI hp 139, 2 FOTELE + STOLIK PRZY OKNIE 120×150!)
    // ------------------------------------------------------------------------
    // Listwy LED przy suficie ciemnego biura
    this._addBox(furn, 2.30, 0.03, 0.03, -6.70, yLower + 2.48, -5.52, this.mats.ledCoolAccent, false);
    this._addBox(furn, 0.03, 0.03, 4.80, -7.86, yLower + 2.48, -3.05, this.mats.ledCoolAccent, false);
    this._addBox(furn, 2.30, 0.03, 0.03, -6.70, yLower + 2.48, -0.56, this.mats.ledWarmGlow, false);

    // 1. Podwójna zabudowa szaf południowych 120 + 120 = 240 cm × głęb. 60 cm (ciemny mat + pas LED)
    for (const cl of [off.closetEast, off.closetWest]) {
      this._addBox(furn, cl.sx - 0.015, 2.42, cl.sz, cl.cx, yLower + 1.21, cl.cz, this.mats.darkOfficeWall, true, true);
      // Pionowy podział skrzydeł i smukłe uchwyty mosiężne
      this._addBox(furn, 0.014, 2.36, 0.012, cl.cx, yLower + 1.21, cl.zMin - 0.008, this.mats.hsFrameDark, false);
      for (const dx of [-0.04, 0.04]) {
        this._addBox(furn, 0.016, 0.52, 0.022, cl.cx + dx, yLower + 1.18, cl.zMin - 0.018, this.mats.brushedBrass, false);
      }
    }
    this._addBox(furn, 2.32, 0.02, 0.02, -6.70, yLower + 2.45, off.closetEast.zMin - 0.02, this.mats.ledWarmGlow, false);

    // 2. Biurko z elektryczną regulacją wysokości 160×80 cm przy ścianie ZACHODNIEJ (99 cm od szaf!)
    const dk = off.desk;
    this._addBox(furn, dk.sx, 0.045, dk.sz, dk.cx, yLower + 0.78, dk.cz, this.mats.darkWalnut, true, true);
    this._addBox(furn, 0.02, 0.02, dk.sz - 0.12, dk.xMin + 0.03, yLower + 0.74, dk.cz, this.mats.ledCoolAccent, false);
    for (const dz of [-dk.sz * 0.41, dk.sz * 0.41]) {
      this._addBox(furn, 0.07, 0.74, 0.07, dk.cx, yLower + 0.38, dk.cz + dz, this.mats.hsFrameDark, true);
      this._addBox(furn, 0.68, 0.03, 0.08, dk.cx, yLower + 0.02, dk.cz + dz, this.mats.hsFrameDark, true);
    }
    // Dual monitor na biurku (między dwoma oknami zachodnimi IST 80×60 hp 139!)
    this._addBox(furn, 0.03, 0.42, 0.94, dk.xMin + 0.20, yLower + 1.12, dk.cz, this.mats.hsFrameDark, false);
    this._addBox(furn, 0.18, 0.02, 0.30, dk.xMin + 0.20, yLower + 0.81, dk.cz, this.mats.hsFrameDark, false);

    // Aparat SONY na statywie za monitorem skierowany na fotel biurowy (+X)
    const camX = dk.xMin + 0.10;
    const camZ = dk.cz - 0.22;
    const tripodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.32, 8), this.mats.hsFrameDark);
    tripodPole.position.set(camX, yLower + 0.66, camZ);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.14), this.mats.hsFrameDark);
    camBody.position.set(camX + 0.04, yLower + 1.36, camZ);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.11, 10), this.mats.chromeMetal);
    camLens.rotation.z = Math.PI * 0.5;
    camLens.position.set(camX + 0.11, yLower + 1.36, camZ);
    furn.add(tripodPole, camBody, camLens);

    // Ergonomiczny fotel biurowy obrotowy przy wschodniej krawędzi biurka (twarzą na zachód -X, wg CAD!)
    const chairX = dk.xMax + 0.22;
    const chairZ = dk.cz;
    const chBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.06, 10), this.mats.hsFrameDark);
    chBase.position.set(chairX, yLower + 0.05, chairZ);
    const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.40, 8), this.mats.chromeMetal);
    chStem.position.set(chairX, yLower + 0.26, chairZ);
    furn.add(chBase, chStem);
    this._addBox(furn, 0.48, 0.08, 0.48, chairX, yLower + 0.48, chairZ, this.mats.hsFrameDark, true, true);
    this._addBox(furn, 0.07, 0.62, 0.46, chairX + 0.22, yLower + 0.80, chairZ, this.mats.hsFrameDark, true);

    // 3. Strefa wypoczynkowa przy dużym oknie północnym 120×150 hp 60: 2 fotele pod kątem + okrągły stolik!
    const tbl = off.loungeTable;
    const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.035, 20), this.mats.darkWalnut);
    tblTop.position.set(tbl.cx, yLower + 0.46, tbl.cz);
    tblTop.castShadow = true;
    const tblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.20, 0.44, 14), this.mats.hsFrameDark);
    tblLeg.position.set(tbl.cx, yLower + 0.23, tbl.cz);
    furn.add(tblTop, tblLeg);
    this._addContactShadow(furn, tbl.cx, yLower, tbl.cz, 0.72, 0.72);
    // Dwa fotele oliwkowe zwrócone ku stolikowi i wnętrzu gabinetu (jak na CAD!)
    this._addArmchair(furn, off.loungeChairEast.cx, yLower, off.loungeChairEast.cz, -2.35, this.mats.oliveAccent);
    this._addArmchair(furn, off.loungeChairWest.cx, yLower, off.loungeChairWest.cz, 2.35, this.mats.oliveAccent);

    // ------------------------------------------------------------------------
    // B. SIŁOWNIA (1:1 WG CAD: WĄSKIE SZAFKI 40, SZAFY 60×(89+89), REGAŁ NA HANTLE 60×104,
    //    BIEŻNIA NW, ŁAWKA ZE SZTANGĄ E–W PRZY ŚCIANIE ZACHODNIEJ!)
    // ------------------------------------------------------------------------
    // 1. Szafy południowe (głęb. 60 cm): narożnik SE + 2 moduły 89 + 89 cm aż do ścianki WC SW!
    this._addBox(furn, gym.southWardrobeCorner.sx, 2.42, gym.southWardrobeCorner.sz, gym.southWardrobeCorner.cx, yLower + 1.21, gym.southWardrobeCorner.cz, this.mats.cashmereCabinet, true, true);
    for (const sw of [gym.southWardrobe1, gym.southWardrobe2]) {
      this._addBox(furn, sw.sx - 0.012, 2.42, sw.sz, sw.cx, yLower + 1.21, sw.cz, this.mats.cashmereCabinet, true, true);
      this._addBox(furn, 0.014, 2.36, 0.012, sw.cx, yLower + 1.21, sw.zMin - 0.008, this.mats.darkWalnut, false);
      for (const dx of [-0.035, 0.035]) {
        this._addBox(furn, 0.016, 0.48, 0.02, sw.cx + dx, yLower + 1.18, sw.zMin - 0.018, this.mats.brushedBrass, false);
      }
    }

    // 2. Wąskie szafki przy ścianie wschodniej (40 cm głęb. × 238 cm = 2 × 119 cm)
    const nc = gym.narrowCabinets;
    this._addBox(furn, nc.sx, 2.42, nc.sz, nc.cx, yLower + 1.21, nc.cz, this.mats.cashmereCabinet, true, true);
    // Podział na 2 moduły po 119 cm
    this._addBox(furn, 0.014, 2.36, 0.016, nc.xMin - 0.008, yLower + 1.21, nc.cz, this.mats.darkWalnut, false);
    for (const dz of [-0.05, 0.05]) {
      this._addBox(furn, 0.02, 0.44, 0.016, nc.xMin - 0.018, yLower + 1.18, nc.cz + dz, this.mats.brushedBrass, false);
    }

    // 3. Regał na hantle (60 × 104 cm, zlicowany wschodnią krawędzią z wąskimi szafkami; za nim kieszeń drzwi PR 90/210!)
    const dr = gym.dumbbellRack;
    // Stalowa konstrukcja regału + 3 poziomy półek z hantlami
    this._addBox(furn, dr.sx, 0.06, dr.sz, dr.cx, yLower + 0.05, dr.cz, this.mats.hsFrameDark, true, true);
    for (const dz of [-dr.sz * 0.46, dr.sz * 0.46]) {
      this._addBox(furn, dr.sx - 0.04, 1.05, 0.045, dr.cx, yLower + 0.55, dr.cz + dz, this.mats.hsFrameDark, true);
    }
    for (const sy of [0.28, 0.60, 0.92]) {
      this._addBox(furn, dr.sx - 0.06, 0.035, dr.sz - 0.06, dr.cx, yLower + sy, dr.cz, this.mats.railingSteel, true);
      // Rząd hantli na każdej półce
      for (let i = 0; i < 4; i++) {
        const hz = dr.zMin + 0.16 + i * 0.24;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), this.mats.chromeMetal);
        bar.rotation.z = Math.PI * 0.5;
        bar.position.set(dr.cx, yLower + sy + 0.055, hz);
        const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 10), this.mats.hsFrameDark);
        w1.rotation.z = Math.PI * 0.5;
        w1.position.set(dr.cx - 0.11, yLower + sy + 0.055, hz);
        const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 10), this.mats.hsFrameDark);
        w2.rotation.z = Math.PI * 0.5;
        w2.position.set(dr.cx + 0.11, yLower + sy + 0.055, hz);
        furn.add(bar, w1, w2);
      }
    }

    // 4. Bieżnia w narożniku NW (przy ścianie północnej i oknie IST 80×60 hp 124, konsolą na zachód -X)
    const tm = gym.treadmill;
    this._addBox(furn, tm.sx, 0.14, tm.sz, tm.cx, yLower + 0.07, tm.cz, this.mats.hsFrameDark, true, true);
    this._addBox(furn, 0.26, 1.24, tm.sz - 0.04, tm.xMin + 0.14, yLower + 0.64, tm.cz, this.mats.hsFrameDark, true);
    this._addBox(furn, 0.20, 0.16, 0.54, tm.xMin + 0.18, yLower + 1.24, tm.cz, this.mats.railingSteel, false);

    // 5. Ławka treningowa ze stojakami i sztangą (oś E–W przy ścianie zachodniej, dokładnie jak na CAD!)
    const bp = gym.benchPress;
    // Siedzisko/oparcie ławki w osi E–W
    this._addBox(furn, 1.26, 0.08, 0.34, bp.cx + 0.08, yLower + 0.46, bp.cz, this.mats.hsFrameDark, true, true);
    this._addBox(furn, 0.96, 0.42, 0.26, bp.cx + 0.08, yLower + 0.21, bp.cz, this.mats.railingSteel, true);
    // Dwa stojaki pod gryf (równoległe do ściany zachodniej)
    const rackX = bp.xMin + 0.24;
    for (const dz of [-0.52, 0.52]) {
      this._addBox(furn, 0.36, 0.05, 0.10, rackX, yLower + 0.025, bp.cz + dz, this.mats.railingSteel, true);
      this._addBox(furn, 0.06, 1.28, 0.06, rackX, yLower + 0.64, bp.cz + dz, this.mats.railingSteel, true);
    }
    // Gryf olimpijski (1.80 m w osi Z) + talerze obciążeniowe po obu stronach
    const barbell = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.82, 10), this.mats.chromeMetal);
    barbell.rotation.x = Math.PI * 0.5;
    barbell.position.set(rackX, yLower + 1.02, bp.cz);
    furn.add(barbell);
    for (const side of [-1, 1]) {
      for (const [offZ, rad] of [[0.72, 0.21], [0.79, 0.17]]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.036, 16), this.mats.hsFrameDark);
        plate.rotation.x = Math.PI * 0.5;
        plate.position.set(rackX, yLower + 1.02, bp.cz + side * offZ);
        plate.castShadow = true;
        furn.add(plate);
      }
    }

    // ------------------------------------------------------------------------
    // C. WC PIWNICZNE (ZMIANA 1.1 — NAROŻNIK SW SIŁOWNI, 165 × 119 cm W ŚWIETLE WG CAD!)
    // ------------------------------------------------------------------------
    // 1. Zabudowa stelaża podtynkowego (18 cm głęb.) na ścianie ZACHODNIEJ WC
    this._addBox(furn, wc.frame.sx, 1.18, wc.frame.sz, wc.frame.cx, yLower + 0.59, wc.frame.cz, this.mats.gkDrywall, true, true);
    this._addBox(furn, wc.frame.sx + 0.02, 0.03, wc.frame.sz, wc.frame.cx, yLower + 1.195, wc.frame.cz, this.mats.stoneCounter, false);
    // Miska ustępowa zwrócona na WSCHÓD (+X) w strefie 97 cm
    this._addBox(furn, 0.54, 0.36, 0.38, wc.frame.xMax + 0.27, yLower + 0.26, wc.interior.cz, this.mats.vaillantWhite, true, true);
    // 2. Umywalka na szafce 50 × 40 cm w narożniku SE WC (przy ścianie południowej) + lustro
    this._addBox(furn, wc.sink.sx - 0.02, 0.72, wc.sink.sz - 0.02, wc.sink.cx, yLower + 0.40, wc.sink.cz, this.mats.darkWalnut, true, true);
    this._addBox(furn, wc.sink.sx, 0.10, wc.sink.sz, wc.sink.cx, yLower + 0.81, wc.sink.cz, this.mats.vaillantWhite, true);
    this._addBox(furn, 0.44, 0.76, 0.02, wc.sink.cx, yLower + 1.44, wc.sink.zMax - 0.02, this.mats.mirrorGlass, false);
    const sewerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 10), this.mats.hsFrameDark);
    sewerPipe.position.set(wc.frame.cx, yLower + 1.28, wc.interior.zMax - 0.10);
    furn.add(sewerPipe);

    // ------------------------------------------------------------------------
    // D. STREFA TECHNICZNA (P.C., REKUPERACJA, ZASOBNIK CWU, RACK SMART HOME 19") + ZLEW TECHNICZNY I ROWERY W GARAŻU
    // ------------------------------------------------------------------------
    // Pompa ciepła + zasobnik CWU + centrala rekuperacji + szafa teleinformatyczna Rack Smart Home!
    this._addBox(furn, 0.62, 1.75, 0.62, 4.42, yFloor + 0.88, -0.88, this.mats.heatPumpGrey, true, true); // P.C.
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.55, 14), this.mats.vaillantWhite);
    tank.position.set(3.65, yFloor + 0.78, -0.88);
    furn.add(tank);
    this._addBox(furn, 0.68, 0.82, 0.52, 2.85, yFloor + 1.55, -0.82, this.mats.vaillantWhite, true); // Rekuperacja
    // Szafa teleinformatyczna / Smart Home Rack (z niebieskimi diodami statusowymi LED!)
    this._addBox(furn, 0.62, 1.85, 0.62, 1.75, yFloor + 0.93, -0.88, this.mats.hsFrameDark, true, true);
    for (let u = 0; u < 5; u++) {
      this._addBox(furn, 0.48, 0.02, 0.02, 1.75, yFloor + 0.65 + u * 0.24, -1.20, this.mats.ledCoolAccent, false);
    }

    // Zlew techniczny w garażu (do mycia rowerów/większych sprzętów + kranik na wąż ogrodowy!)
    this._addBox(furn, 0.68, 0.34, 0.52, 4.45, yFloor + 0.82, -1.85, this.mats.vaillantWhite, true, true);
    this._addBox(furn, 0.04, 0.72, 0.04, 4.18, yFloor + 0.36, -1.85, this.mats.railingSteel, false);
    this._addBox(furn, 0.04, 0.72, 0.04, 4.72, yFloor + 0.36, -1.85, this.mats.railingSteel, false);

    // Stojaki na rowery w poszerzonym garażu (4 rowery z 6 planowanych)
    for (const bx of [1.45, 2.05, 2.65, 3.25]) {
      const wheelF = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.024, 6, 14), this.mats.hsFrameDark);
      wheelF.position.set(bx, yFloor + 0.32, -2.05);
      wheelF.rotation.y = Math.PI * 0.5;
      const wheelR = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.024, 6, 14), this.mats.hsFrameDark);
      wheelR.position.set(bx, yFloor + 0.32, -2.95);
      wheelR.rotation.y = Math.PI * 0.5;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.90), this.mats.oliveAccent);
      frame.position.set(bx, yFloor + 0.62, -2.50);
      furn.add(wheelF, wheelR, frame);
    }

    group.add(furn);
  }
}

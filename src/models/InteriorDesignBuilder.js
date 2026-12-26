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
  // 1. PARTER (POZIOM 0): KUCHNIA + SPIŻARNIA + WC + WIATROŁAP + SALON (A/B) + TARAS
  // ==========================================================================
  buildGroundFloorInteriors(group, y0, yCeil, options = {}) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_GroundFloor';
    const layout = options.salonLayout || 'B'; // 'B' (Wypoczynek przy HS, Stół przy oknie hp 90) | 'A' (Bazowy IWO_1.00)

    // ------------------------------------------------------------------------
    // A. KUCHNIA (TRAKT WSCHODNI: X +2.05..+5.12, Z -5.70..-0.38)
    // ------------------------------------------------------------------------
    // 1. Lodówka dwuskrzydłowa wolnostojąca: STOI NA ŚCIANIE WSCHODNIEJ WC (X: +2.11..+2.83, Z: -2.06..-1.14),
    //    FRONTEM NA WSCHÓD (+X, w stronę zlewu i okna), w 100% WYRÓWNANA z północną ścianką WC (Z = -2.08)!
    //    Usunięta szafka 44 cm (czerwony X na IWO_1.00) -> brak narożnika przy toalecie i szerokie wejście do kuchni!
    this._addBox(furn, 0.72, 1.98, 0.92, 2.47, y0 + 1.03, -1.60, this.mats.chromeMetal, true, true);
    this._addBox(furn, 0.02, 1.92, 0.014, 2.835, y0 + 1.03, -1.60, this.mats.hsFrameDark, false); // pionowy podział 2 skrzydeł (front +X)
    for (const dz of [-0.065, 0.065]) {
      this._addBox(furn, 0.03, 0.56, 0.018, 2.845, y0 + 1.15, -1.60 + dz, this.mats.brushedBrass, false);
    }
    // Zabudowa wyrównująca narożnik za lodówką przy ścianie południowej (X: +2.11..+2.83, Z: -1.12..-0.40)
    this._addBox(furn, 0.72, 2.38, 0.72, 2.47, y0 + 1.23, -0.76, this.mats.cashmereCabinet, true, true);

    // 2. Słupek PM (piekarnik + ukryta mikrofala) + szafka śniadaniowa (ekspres + Thermomix) wzdłuż ściany południowej!
    this._addBox(furn, 0.65, 2.38, 0.65, 3.17, y0 + 1.23, -0.74, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.58, 0.56, 0.04, 3.17, y0 + 1.22, -1.07, this.mats.hsFrameDark, false); // piekarnik
    // Szafka śniadaniowa z wnęką na ekspres do kawy i Thermomix (X = +3.88)
    this._addBox(furn, 0.72, 0.88, 0.65, 3.88, y0 + 0.48, -0.74, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.74, 0.04, 0.67, 3.88, y0 + 0.94, -0.74, this.mats.stoneCounter, true);
    this._addBox(furn, 0.72, 0.82, 0.65, 3.88, y0 + 2.02, -0.74, this.mats.cashmereCabinet, true);
    this._addBox(furn, 0.64, 0.015, 0.04, 3.88, y0 + 1.60, -0.95, this.mats.ledWarmGlow, false); // LED wnęki
    this._addBox(furn, 0.24, 0.34, 0.28, 3.72, y0 + 1.13, -0.78, this.mats.hsFrameDark, true); // ekspres
    const tmx = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 12), this.mats.vaillantWhite);
    tmx.position.set(4.04, y0 + 1.10, -0.78);
    furn.add(tmx);

    // 3. Spiżarnia narożna (zamiast magic cornera!) w narożniku SE (X +4.26..+5.12, Z -1.20..-0.40)
    this._addBox(furn, 0.84, 2.38, 0.80, 4.68, y0 + 1.23, -0.80, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.02, 1.95, 0.02, 4.25, y0 + 1.15, -0.92, this.mats.brushedBrass, false);

    // 4. Ciąg roboczy wzdłuż ściany wschodniej (szuflady 90 cm + kamienny blat + szeroki zlew 80 cm + płyta indukcyjna)
    this._addBox(furn, 0.62, 0.88, 4.42, 4.79, y0 + 0.48, -3.45, this.mats.cashmereCabinet, true, true);
    this._addBox(furn, 0.66, 0.04, 4.46, 4.77, y0 + 0.94, -3.45, this.mats.stoneCounter, true);
    // Podziały ergonomicznych szuflad 90 cm
    for (const zLine of [-1.70, -2.60, -3.50, -4.40, -5.30]) {
      this._addBox(furn, 0.015, 0.84, 0.012, 4.475, y0 + 0.48, zLine, this.mats.darkWalnut, false);
    }
    // Szeroki 1-komorowy zlew podokienny (80 cm!) z baterią mosiężną (pod oknem wschodnim)
    this._addBox(furn, 0.48, 0.02, 0.78, 4.76, y0 + 0.965, -2.55, this.mats.hsFrameDark, false);
    const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.30, 8), this.mats.brushedBrass);
    tapStem.position.set(4.96, y0 + 1.11, -2.55);
    const tapSpout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.02), this.mats.brushedBrass);
    tapSpout.position.set(4.87, y0 + 1.25, -2.55);
    furn.add(tapStem, tapSpout);

    // Płyta indukcyjna w strefie północno-wschodniej (Z = -4.75)
    this._addBox(furn, 0.52, 0.015, 0.76, 4.76, y0 + 0.968, -4.75, this.mats.hsFrameDark, false);

    // 5. Wyspa kuchenna 200 cm z ryflowanym frontem, wysuniętym blatem kamiennym i 3+1 hokerami!
    // Podstawa wyspy (X: +2.72..+3.32, Z: -5.15..-3.35), blat wysunięty na południe do -3.00 na 4. chowany hoker!
    this._addBox(furn, 0.60, 0.88, 1.80, 3.02, y0 + 0.48, -4.25, this.mats.flutedOak, true, true);
    this._addBox(furn, 1.00, 0.045, 2.20, 2.88, y0 + 0.945, -4.10, this.mats.stoneCounter, true);
    this._addContactShadow(furn, 2.95, y0, -4.15, 1.25, 2.30);

    // 3 hokery wzdłuż zachodniej krawędzi wyspy + 4. hoker chowany pod wysuniętym południowym blatem!
    this._addBarstool(furn, 2.42, y0, -4.80, false);
    this._addBarstool(furn, 2.42, y0, -4.20, false);
    this._addBarstool(furn, 2.42, y0, -3.60, false);
    this._addBarstool(furn, 2.98, y0, -3.16, true); // 4. krzesło chowane pod wysuniętym blatem!

    // Lampa liniowa nad wyspą
    this._addPendantLamp(furn, 2.92, yCeil, -4.10, 0.78, true);

    // ------------------------------------------------------------------------
    // B. TOALETA GOŚCINNA PARTERU (X +1.08..+2.05, Z -2.08..-0.38 – wyrównana z lodówką!)
    // ------------------------------------------------------------------------
    this._addBox(furn, 0.38, 0.42, 0.52, 1.56, y0 + 0.25, -0.74, this.mats.vaillantWhite, true, true); // miska WC
    this._addBox(furn, 0.52, 1.12, 0.16, 1.56, y0 + 0.60, -0.48, this.mats.cashmereCabinet, true); // zabudowa stelaża
    this._addBox(furn, 0.25, 0.72, 0.60, 1.86, y0 + 0.42, -1.42, this.mats.darkWalnut, true); // szafka umywalkowa 60×25
    this._addBox(furn, 0.22, 0.12, 0.42, 1.86, y0 + 0.84, -1.42, this.mats.vaillantWhite, true);
    this._addBox(furn, 0.02, 0.82, 0.56, 1.98, y0 + 1.48, -1.42, this.mats.mirrorGlass, false);

    // ------------------------------------------------------------------------
    // C. PRZEBUDOWANY WIATROŁAP (ciągła szafa + siedzisko + konsola + lustro)
    // ------------------------------------------------------------------------
    this._addBox(furn, 0.58, 2.48, 1.78, -0.08, y0 + 1.28, -6.18, this.mats.cashmereCabinet, true, true); // ciągła szafa 60 cm
    // Siedzisko tapicerowane (40×80) przy ściance wschodniej + konsola (80×30) z lustrem pod oknem północnym
    this._addBox(furn, 0.42, 0.44, 0.82, 1.12, y0 + 0.26, -5.68, this.mats.boucleBeige, true, true);
    this._addBox(furn, 0.82, 0.04, 0.32, 0.62, y0 + 0.80, -6.92, this.mats.darkWalnut, true);
    this._addBox(furn, 0.74, 0.76, 0.03, 0.62, y0 + 0.40, -6.92, this.mats.hsFrameDark, false);
    this._addBox(furn, 0.58, 0.92, 0.02, 1.32, y0 + 1.42, -5.68, this.mats.mirrorGlass, false);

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
    // C. POWIĘKSZONA ŁAZIENKA I PIĘTRA (wanna + prysznic walk-in + umywalka + WC/bidetka)
    // ------------------------------------------------------------------------
    // Wanna wolnostojąca/zabudowana przy ścianie wschodniej (północna część łazienki przy oknie!)
    this._addBox(furn, 0.78, 0.56, 1.48, 4.68, y0 + 0.32, -1.16, this.mats.vaillantWhite, true, true);
    // Niska ścianka oddzielająca wannę od prysznica + brodzik i szyba walk-in!
    this._addBox(furn, 0.82, 1.15, 0.08, 4.66, y0 + 0.61, -1.94, this.mats.moldingWhite, true);
    this._addBox(furn, 0.86, 0.05, 0.86, 4.64, y0 + 0.065, -2.42, this.mats.stoneCounter, false); // brodzik walk-in
    const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.10, 0.86), this.mats.loftGlass);
    showerGlass.position.set(4.18, y0 + 1.09, -2.42);
    showerGlass.userData.isGlassPane = true;
    furn.add(showerGlass);
    // Deszczownica mosiężna
    this._addBox(furn, 0.24, 0.02, 0.24, 4.68, y0 + 2.15, -2.42, this.mats.brushedBrass, false);

    // Szeroka szafka z umywalką i lustrem podświetlanym na ścianie południowej
    this._addBox(furn, 1.45, 0.78, 0.48, 3.35, y0 + 0.43, -0.65, this.mats.darkWalnut, true, true);
    this._addBox(furn, 1.48, 0.035, 0.50, 3.35, y0 + 0.835, -0.65, this.mats.stoneCounter, true);
    this._addBox(furn, 0.60, 0.12, 0.38, 3.35, y0 + 0.91, -0.65, this.mats.vaillantWhite, true); // umywalka nablatowa
    this._addBox(furn, 1.38, 0.92, 0.025, 3.35, y0 + 1.56, -0.41, this.mats.mirrorGlass, false);
    this._addBox(furn, 1.42, 0.02, 0.02, 3.35, y0 + 2.04, -0.42, this.mats.ledWarmGlow, false);

    // Podwieszane WC + bidetka na ścianie zachodniej łazienki (obok drzwi) + wysoka szafka do przechowywania
    this._addBox(furn, 0.52, 0.42, 0.38, 2.38, y0 + 0.25, -1.32, this.mats.vaillantWhite, true, true);
    this._addBox(furn, 0.16, 2.40, 0.75, 2.08, y0 + 1.24, -1.32, this.mats.cashmereCabinet, true); // zabudowa stelaża + szafka górna!
    // Bidetka (mosiężna słuchaweczka obok WC)
    this._addBox(furn, 0.04, 0.14, 0.04, 2.18, y0 + 0.65, -0.96, this.mats.brushedBrass, false);

    // ------------------------------------------------------------------------
    // D. ZAMKNIĘTA PRALNIA / POMIESZCZENIE GOSPODARCZE (Z -1.86..-0.38, X +1.03..+1.98)
    // ------------------------------------------------------------------------
    this._addBox(furn, 0.62, 0.84, 0.62, 1.50, y0 + 0.46, -0.74, this.mats.vaillantWhite, true, true); // pralka
    const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), this.mats.hsFrameDark);
    drum1.rotation.x = Math.PI * 0.5;
    drum1.position.set(1.50, y0 + 0.48, -1.06);
    this._addBox(furn, 0.62, 0.84, 0.62, 1.50, y0 + 1.32, -0.74, this.mats.vaillantWhite, true, true); // oddzielna suszarka w słupku!
    const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), this.mats.hsFrameDark);
    drum2.rotation.x = Math.PI * 0.5;
    drum2.position.set(1.50, y0 + 1.34, -1.06);
    this._addBox(furn, 0.62, 0.58, 0.62, 1.50, y0 + 2.05, -0.74, this.mats.cashmereCabinet, true); // szafka na pościel/ręczniki/detergenty
    // Sufitowa suszarka podwieszana na linkach (zamiast stojących "druciaków"!)
    for (const dz of [-1.24, -1.36, -1.48, -1.60]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 6), this.mats.brushedBrass);
      rod.rotation.z = Math.PI * 0.5;
      rod.position.set(1.50, yCeil - 0.34, dz);
      furn.add(rod);
    }
    // Baza robota sprzątającego (odkurzacz jeżdżący) + regał gospodarczy na ścianie wschodniej pralni
    const robo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), this.mats.hsFrameDark);
    robo.position.set(1.28, y0 + 0.08, -1.42);
    this._addBox(furn, 0.16, 1.65, 0.46, 1.84, y0 + 1.25, -1.42, this.mats.cashmereCabinet, true);
    furn.add(drum1, drum2, robo);

    // ------------------------------------------------------------------------
    // E. POKÓJ DZIECKA 3+ (WSCHÓD-PÓŁNOC: X +1.95..+5.12, Z -5.70..-2.88)
    // ------------------------------------------------------------------------
    // Neutralna baza beżowo-dębowa (bez tapet i pstrokacizny!)
    this._addLinenCurtains(furn, 'X', -5.58, 2.35, 3.85, y0, yCeil);

    // Biurko 120 cm pod oknem północnym hp 90 + ergonomiczne krzesło
    this._addBox(furn, 1.20, 0.045, 0.62, 3.12, y0 + 0.76, -5.32, this.mats.darkWalnut, true, true);
    for (const dx of [-0.55, 0.55]) {
      this._addBox(furn, 0.04, 0.72, 0.56, 3.12 + dx, y0 + 0.39, -5.32, this.mats.cashmereCabinet, true);
    }
    this._addDiningChair(furn, 3.12, y0, -4.75, Math.PI);

    // Regał na książki i zabawki (120 cm) na wschód od biurka
    this._addBox(furn, 1.18, 1.85, 0.36, 4.42, y0 + 0.96, -5.45, this.mats.cashmereCabinet, true, true);
    for (let s = 0; s < 4; s++) {
      this._addBox(furn, 0.92, 0.22, 0.24, 4.42, y0 + 0.38 + s * 0.40, -5.42, s % 2 ? this.mats.oliveAccent : this.mats.darkWalnut, false);
    }

    // Łóżko 110×200 przy ścianie wschodniej + szafka nocna (47 cm)
    this._addBox(furn, 2.02, 0.34, 1.12, 4.02, y0 + 0.21, -3.55, this.mats.boucleBeige, true, true);
    this._addBox(furn, 1.92, 0.16, 1.02, 4.02, y0 + 0.44, -3.55, this.mats.moldingWhite, true);
    this._addBox(furn, 0.46, 0.46, 0.42, 4.78, y0 + 0.27, -4.42, this.mats.darkWalnut, true);
    this._addContactShadow(furn, 4.02, y0, -3.55, 2.20, 1.32);

    // Pełna zabudowa szaf wnękowych na zachodniej ścianie pokoju (szer. 192 cm)
    this._addBox(furn, 0.58, 2.46, 1.92, 2.30, y0 + 1.27, -4.55, this.mats.cashmereCabinet, true, true);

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
  // 4. PIWNICA (POZIOM -1): CIEMNE BIURO Z LED-AMI + APARAT NA STATYWIE + SIŁOWNIA + RACK SMART HOME
  // ==========================================================================
  buildBasementInteriors(group, yFloor, yLower) {
    const furn = new THREE.Group();
    furn.name = 'InteriorDesign_Basement';

    // ------------------------------------------------------------------------
    // A. CIEMNE BIURO POD WERANDĄ (SZAROŚCI, CIEMNE DREWNO, DUŻO LEDÓW, BIURKO REGULOWANE, SONY A7 NA STATYWIE)
    // ------------------------------------------------------------------------
    // Ściana zachodnia gabinetu ma wykończenie darkOfficeWall z wyciętymi oknami w FoundationBuilder – tu dodajemy listwy LED przy suficie!
    this._addBox(furn, 2.30, 0.03, 0.03, -6.70, yLower + 2.48, -5.52, this.mats.ledCoolAccent, false); // LED sufitowy N
    this._addBox(furn, 0.03, 0.03, 4.80, -7.86, yLower + 2.48, -3.05, this.mats.ledCoolAccent, false); // LED sufitowy W
    this._addBox(furn, 2.30, 0.03, 0.03, -6.70, yLower + 2.48, -0.56, this.mats.ledWarmGlow, false); // LED ciepły S

    // Biurko z elektryczną regulacją wysokości (ciemny orzech + antracytowe kolumny + LED pod blatem!)
    this._addBox(furn, 1.65, 0.045, 0.78, -6.82, yLower + 0.78, -4.88, this.mats.darkWalnut, true, true);
    this._addBox(furn, 1.55, 0.02, 0.02, -6.82, yLower + 0.74, -5.25, this.mats.ledCoolAccent, false);
    for (const dx of [-0.68, 0.68]) {
      this._addBox(furn, 0.07, 0.74, 0.07, -6.82 + dx, yLower + 0.38, -4.88, this.mats.hsFrameDark, true);
      this._addBox(furn, 0.08, 0.03, 0.68, -6.82 + dx, yLower + 0.02, -4.88, this.mats.hsFrameDark, true);
    }
    // Dual monitor na biurku
    this._addBox(furn, 0.84, 0.42, 0.03, -6.82, yLower + 1.12, -5.12, this.mats.hsFrameDark, false);

    // Aparat foto na statywie na wprost twarzy (SONY A75 na statywie – z e-maila!)
    const camX = -6.82;
    const camZ = -5.38;
    const tripodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.32, 8), this.mats.hsFrameDark);
    tripodPole.position.set(camX, yLower + 0.66, camZ);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.08), this.mats.hsFrameDark);
    camBody.position.set(camX, yLower + 1.36, camZ + 0.04);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.11, 10), this.mats.chromeMetal);
    camLens.rotation.x = Math.PI * 0.5;
    camLens.position.set(camX, yLower + 1.36, camZ + 0.11);
    furn.add(tripodPole, camBody, camLens);

    // Fotel do odpoczynku + ciemne szafki na dokumenty na ścianie POŁUDNIOWEJ gabinetu (pełny, 100% wolny dostęp przez drzwi X = -5.31!)
    this._addArmchair(furn, -7.12, yLower, -2.15, Math.PI * 0.32, this.mats.oliveAccent);
    this._addBox(furn, 1.85, 2.15, 0.46, -6.72, yLower + 1.08, -0.78, this.mats.darkOfficeWall, true, true);
    this._addBox(furn, 1.75, 0.02, 0.02, -6.72, yLower + 2.18, -1.00, this.mats.ledWarmGlow, false);

    // ------------------------------------------------------------------------
    // B. SIŁOWNIA + DUŻO PRZECHOWYWANIA (POD SALONEM: yLower)
    // ------------------------------------------------------------------------
    // Bieżnia + ławka treningowa + pojemne szafy na sprzęt sportowy i walizki (na ścianie POŁUDNIOWEJ – zero kolizji z drzwiami gabinetu!)
    this._addBox(furn, 1.78, 0.14, 0.78, -3.95, yLower + 0.08, -4.92, this.mats.hsFrameDark, true, true);
    this._addBox(furn, 0.28, 1.25, 0.76, -4.72, yLower + 0.64, -4.92, this.mats.hsFrameDark, true);
    this._addBox(furn, 0.34, 0.08, 1.28, -2.55, yLower + 0.46, -3.35, this.mats.hsFrameDark, true, true);
    this._addBox(furn, 0.28, 0.40, 0.92, -2.55, yLower + 0.22, -3.35, this.mats.railingSteel, true);
    // Zabudowa szaf na walizki i sprzęt sportowy wzdłuż ściany POŁUDNIOWEJ siłowni na zachód od WC (X: -5.06..-2.96)
    this._addBox(furn, 2.08, 2.28, 0.50, -4.02, yLower + 1.15, -0.79, this.mats.cashmereCabinet, true, true);

    // ------------------------------------------------------------------------
    // C. MAŁE WC PIWNICZNE (ZMIANA 1.1)
    // ------------------------------------------------------------------------
    this._addBox(furn, 0.38, 0.42, 0.56, -2.35, yLower + 0.21, -0.85, this.mats.vaillantWhite, true, true);
    this._addBox(furn, 0.42, 0.95, 0.18, -2.35, yLower + 0.48, -0.60, this.mats.gkDrywall, true);
    this._addBox(furn, 0.48, 0.14, 0.36, -1.55, yLower + 0.84, -0.75, this.mats.vaillantWhite, true);
    const sewerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 10), this.mats.hsFrameDark);
    sewerPipe.position.set(-1.32, yLower + 1.28, -0.62);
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

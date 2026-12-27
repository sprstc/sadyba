/**
 * src/models/SolarPVBuilder.js
 * Konstrukcyjny model 3D instalacji PV / BIPV (Wariant R5 – 8,67 kWp):
 *  1. Połać zachodnia (35,2° W): 4× czarne panele wysokowydajne Full Black (1,762×1,134 m)
 *     na aluminiowym stelażu równoległym do połaci, z zachowaniem odstępu PPOŻ od osi Z = 0
 *     oraz wycięciem wokół lukarny zachodniej i komina centralnego.
 *  2. Lukarna wschodnia (12,4° E) i zachodnia (12,4° W): 2× czarne moduły XL (2,382×1,134 m)
 *     osadzone na klemach do rąbka stojącego na obecnych daszkach lukarn.
 *  3A. Pergola BIPV nad tarasem I piętra (5,60×2,75 m, spadek 5° W, przezierność ~25–30%):
 *      konstrukcja aluminiowa RAL 7016 + szkło laminowane z matrycą ogniw rzucającą półcień.
 *  3B. Pergola BIPV nad drewnianym tarasem parteru za oknem HS (5,60×3,30 m, spadek 5° W,
 *      przezierność ~25–30%): osłona przeciwsłoneczna okna HS z zachowaniem deski drewnianej.
 */

import * as THREE from 'three';
import { ELEVATIONS, BUILDING_DIMS, ROOF_SPEC } from '../data/houseSpec.js?v=20261227j';

export class SolarPVBuilder {
  constructor(materials) {
    this.materials = materials;
  }

  /**
   * Buduje kompletną warstwę 3D instalacji PV / BIPV dla Segmentu B.
   * @param {Object} options - { isRenovation?: boolean, showDiff?: boolean }
   */
  build(options = {}) {
    const isReno = Boolean(options.isRenovation);
    const showDiff = Boolean(options.showDiff && isReno);

    const solarGroup = new THREE.Group();
    solarGroup.name = 'Layer_SolarPV';

    // Podgrupy z przypisanym explodeLevel, aby rozstrzelenie kondygnacji podnosiło elementy spójnie
    const roofPVGroup = new THREE.Group();
    roofPVGroup.name = 'SolarPV_RoofAndDormers';
    roofPVGroup.userData.explodeLevel = 3.65;

    const pergola1FGroup = new THREE.Group();
    pergola1FGroup.name = 'SolarPV_Pergola_FirstFloor';
    pergola1FGroup.userData.explodeLevel = 1.95;

    const pergolaGFGroup = new THREE.Group();
    pergolaGFGroup.name = 'SolarPV_Pergola_GroundHS';
    pergolaGFGroup.userData.explodeLevel = 0.85;

    this._buildWestRoofRackArray(roofPVGroup, showDiff);
    this._buildDormerPanels(roofPVGroup, showDiff);
    this._buildFirstFloorPergolaBIPV(pergola1FGroup, showDiff);

    // Pergola 3B stoi nad nowym drewnianym tarasem parteru za oknem HS (ZMIANA 11)
    if (isReno) {
      this._buildGroundHSPergolaBIPV(pergolaGFGroup, showDiff);
      solarGroup.add(pergolaGFGroup);
    }

    solarGroup.add(roofPVGroup, pergola1FGroup);

    return { solarGroup };
  }

  /**
   * Pomocnicza funkcja budująca pojedynczy czarny panel Full Black w ramie aluminiowej
   * z opcjonalnymi dwiema szynami montażowymi pod spodem.
   * Układ lokalny panelu: X = długość (lengthU), Z = szerokość (widthW), +Y = na zewnątrz (ku słońcu).
   */
  _createFullBlackModule(lengthU, widthW, includeRails = true, showDiff = false) {
    const m = this.materials;
    const modGroup = new THREE.Group();

    const thickness = 0.034;
    const frameW = 0.022;
    const frameMat = showDiff ? m.get('diffNewAccent') : m.get('pvFrameBlack');
    const faceMat = showDiff ? m.get('diffNewSolid') : m.get('pvFullBlack');
    const railMat = m.get('pvFrameBlack');

    // Podwójne szyny aluminiowe stelaża + uchwyty dystansowe pod modułem
    const railH = includeRails ? 0.048 : 0.028;
    if (includeRails) {
      for (const frac of [-0.26, 0.26]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.042, 0.040, widthW + 0.06),
          railMat
        );
        rail.position.set(frac * lengthU, 0.028, 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        modGroup.add(rail);
      }
      // Haki dachowe / stopy pod szynami
      for (const fx of [-0.26, 0.26]) {
        for (const fz of [-0.36, 0.36]) {
          const hook = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.032, 0.032),
            railMat
          );
          hook.position.set(fx * lengthU, 0.012, fz * widthW);
          modGroup.add(hook);
        }
      }
    } else {
      // Niskie klemy do rąbka stojącego na daszku lukarny
      for (const fx of [-0.34, 0.0, 0.34]) {
        for (const fz of [-0.42, 0.42]) {
          const clamp = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.032, 0.042),
            railMat
          );
          clamp.position.set(fx * lengthU, 0.016, fz * widthW);
          modGroup.add(clamp);
        }
      }
    }

    const panelY = railH + thickness * 0.5;

    // Korpus / ramka zewnętrzna modułu Full Black
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(lengthU, thickness, widthW),
      frameMat
    );
    body.position.set(0, panelY, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    modGroup.add(body);

    // Aktywna powierzchnia ogniw N-Type ABC / HPBC 2.0 (bez przednich busbarów)
    const activeFace = new THREE.Mesh(
      new THREE.BoxGeometry(lengthU - frameW * 2, 0.008, widthW - frameW * 2),
      faceMat
    );
    activeFace.position.set(0, panelY + thickness * 0.5 + 0.002, 0);
    activeFace.castShadow = false;
    activeFace.receiveShadow = true;
    modGroup.add(activeFace);

    return modGroup;
  }

  /**
   * 1. POŁAĆ ZACHODNIA DACHU (35,2° W): 4× czarne panele Full Black (1,762 × 1,134 m) na stelażu.
   * Układ zoptymalizowany 2D z zachowaniem 62 cm odstępu PPOŻ od ściany wspólnej Z = 0,
   * 20 cm odstępu od komina centralnego i 15–34 cm odstępu od lukarny zachodniej oraz krawężnicy NW.
   */
  _buildWestRoofRackArray(group, showDiff) {
    const yEaves = ELEVATIONS.atticFloor; // 7.55 m
    const yRidge = ELEVATIONS.roofRidge;  // 11.60 m
    const hRoof = yRidge - yEaves;        // 4.05 m
    const xEaves = ROOF_SPEC.eavesX;      // 5.75 m

    // Baza ortonormalna prawoskrętna połaci zachodniej (det = +1)
    const origin = new THREE.Vector3(0, yRidge, 0);
    const axisU = new THREE.Vector3(-xEaves, -hRoof, 0).normalize();      // +X lokalne: w dół połaci (-X)
    const normalOut = new THREE.Vector3(-hRoof, xEaves, 0).normalize();   // +Y lokalne: na zewnątrz połaci
    const basisZ = new THREE.Vector3().crossVectors(axisU, normalOut).normalize(); // +Z lokalne: (0,0,-1) = w stronę północy (+w)

    // Macierz obrotu z lokalnego układu modułu (X=axisU, Y=normalOut, Z=basisZ) do świata 3D
    const rotMat = new THREE.Matrix4().makeBasis(axisU, normalOut, basisZ);
    const rotQuat = new THREE.Quaternion().setFromRotationMatrix(rotMat);

    const roofSurfaceOffset = 0.098; // lico zewnętrzne dachówki (thickness 0.09 + 8 mm luzu)
    const modLen = 1.762;
    const modWid = 1.134;

    // 4 zweryfikowane pozycje (uCenter, wCenter = -zCenter):
    // #1–#3: kolumna 3 modułów na południe od lukarny (w = 0.62..1.754 -> wCenter = 1.187)
    // #4: moduł w narożnej kieszeni na północ od lukarny (u = 5.10..6.862, w = 3.56..4.694)
    const placements = [
      { uCenter: 2.131, wCenter: 1.187, label: 'PV Połać W #1 (485 Wp)' },
      { uCenter: 3.921, wCenter: 1.187, label: 'PV Połać W #2 (485 Wp)' },
      { uCenter: 5.711, wCenter: 1.187, label: 'PV Połać W #3 (485 Wp)' },
      { uCenter: 5.981, wCenter: 4.127, label: 'PV Połać W #4 (485 Wp)' },
    ];

    for (const p of placements) {
      const mod = this._createFullBlackModule(modLen, modWid, true, showDiff);
      mod.name = p.label;

      const worldPos = origin
        .clone()
        .addScaledVector(axisU, p.uCenter)
        .addScaledVector(basisZ, p.wCenter)
        .addScaledVector(normalOut, roofSurfaceOffset);

      mod.position.copy(worldPos);
      mod.quaternion.copy(rotQuat);
      group.add(mod);
    }
  }

  /**
   * 2. LUKARNY WSCHODNIA I ZACHODNIA (12,4° E i 12,4° W):
   * Po 1 czarnym module XL (2,382 × 1,134 m, 650 Wp) na każdym z obecnych daszków (2,70 × 1,32 m).
   */
  _buildDormerPanels(group, showDiff) {
    const yEaves = ELEVATIONS.atticFloor;
    const yRidge = ELEVATIONS.roofRidge;
    const hRoof = yRidge - yEaves;
    const slopeEW = hRoof / ROOF_SPEC.eavesX;

    const modLen = 2.382;
    const modWid = 1.134;

    for (const d of ROOF_SPEC.dormers) {
      if (d.side !== 'east' && d.side !== 'west') continue;

      const yBase = yRidge - slopeEW * Math.abs(d.xFront) + 0.05;
      const yTopFront = yBase + d.frontHeight;
      const dBack = d.frontHeight / (slopeEW - d.roofSlope);
      const frontOverhang = 0.18;
      const backEmbed = 0.08;
      const xRoofMidLocal = (frontOverhang - (dBack + backEmbed)) * 0.5;
      const yRoofMid = yTopFront - xRoofMidLocal * d.roofSlope + 0.035;
      const roofAng = Math.atan(d.roofSlope);

      // Odtwarzamy dokładnie układ lokalny lukarny z RoofTrussBuilder.js
      const holder = new THREE.Group();
      holder.position.set(d.xFront, 0, d.zCenter);
      if (d.side === 'west') {
        holder.rotation.y = Math.PI;
      }

      const mod = this._createFullBlackModule(modLen, modWid, false, showDiff);
      mod.name = d.side === 'east' ? 'PV Lukarna Wschodnia XL (650 Wp)' : 'PV Lukarna Zachodnia XL (650 Wp)';

      // Przesunięcie prostopadłe ponad rąbki blachy (+0.058 m od środka płyty 7 cm)
      const normalOff = 0.056;
      const nx = Math.sin(roofAng);
      const ny = Math.cos(roofAng);
      mod.position.set(
        xRoofMidLocal + 0.02 + nx * normalOff,
        yRoofMid + ny * normalOff,
        0
      );
      mod.rotation.z = -roofAng;

      holder.add(mod);
      group.add(holder);
    }
  }

  /**
   * Pomocniczy generator nowoczesnej aluminiowej pergoli BIPV ze szkłem laminowanym
   * i fizyczną matrycą ciemnych ogniw krzemowych (~25–30% przezierności),
   * która rzuca realistyczny ażurowy półcień pod Heliodonem!
   */
  _buildSemiTransparentPergola({
    xWall,
    xOuter,
    zNorth,
    zSouth,
    yFloor,
    yBackBeam,
    slopeDeg = 5.0,
    columnZs,
    baysZ = 5,
    rowsX = 2,
    showDiff = false,
    name = 'Pergola_BIPV',
  }) {
    const m = this.materials;
    const pGroup = new THREE.Group();
    pGroup.name = name;

    const depthX = Math.abs(xWall - xOuter); // wzdłuż -X (ku zachodowi)
    const widthZ = Math.abs(zSouth - zNorth);
    const zMid = (zNorth + zSouth) * 0.5;
    const xMid = (xWall + xOuter) * 0.5;

    const slopeRad = THREE.MathUtils.degToRad(slopeDeg);
    const dropY = depthX * Math.tan(slopeRad);
    const yFrontBeam = yBackBeam - dropY;
    const slopeLen = Math.hypot(depthX, dropY);
    const yRoofMid = (yBackBeam + yFrontBeam) * 0.5;

    const frameMat = showDiff ? m.get('diffNewAccent') : m.get('hsFrameDark');
    const glassMat = m.get('bipvPergolaGlass');
    const cellMat = showDiff ? m.get('diffNewSolid') : m.get('bipvSolarCell');

    const postSize = 0.11;
    const beamH = 0.14;
    const beamW = 0.10;

    // 1. Słupy frontowe (przy zachodniej krawędzi tarasu) + stopki montażowe
    const xPost = xOuter + postSize * 0.5 + 0.02;
    const postH = yFrontBeam - yFloor;
    for (const pz of columnZs) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(postSize, postH, postSize),
        frameMat
      );
      post.position.set(xPost, yFloor + postH * 0.5, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      post.userData.isObstacleCollider = true;
      pGroup.add(post);

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(postSize + 0.06, 0.025, postSize + 0.06),
        frameMat
      );
      foot.position.set(xPost, yFloor + 0.0125, pz);
      pGroup.add(foot);
    }

    // 2. Belka przyścienna (wschodnia) + belka czołowa z zintegrowaną rynną (zachodnia)
    const backBeam = new THREE.Mesh(
      new THREE.BoxGeometry(beamW, beamH, widthZ),
      frameMat
    );
    backBeam.position.set(xWall - beamW * 0.5, yBackBeam - beamH * 0.35, zMid);
    backBeam.castShadow = true;
    pGroup.add(backBeam);

    const frontBeam = new THREE.Mesh(
      new THREE.BoxGeometry(beamW + 0.02, beamH + 0.02, widthZ),
      frameMat
    );
    frontBeam.position.set(xOuter + beamW * 0.5, yFrontBeam - beamH * 0.35, zMid);
    frontBeam.castShadow = true;
    pGroup.add(frontBeam);

    // 3. Płaszczyzna dachu pergoli (obrócona o +slopeRad wokół osi Z: wyżej przy +X [ściana], niżej przy -X [ogród])
    const roofPlane = new THREE.Group();
    roofPlane.position.set(xMid, yRoofMid + 0.03, zMid);
    roofPlane.rotation.z = slopeRad;
    pGroup.add(roofPlane);

    // Krokwie aluminiowe dzielące szerokość na baysZ równych pól szklanych
    const rafterW = 0.056;
    const rafterH = 0.11;
    for (let i = 0; i <= baysZ; i++) {
      const lz = -widthZ * 0.5 + (i / baysZ) * widthZ;
      const isEdge = i === 0 || i === baysZ;
      const rafter = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen + 0.04, isEdge ? beamH : rafterH, isEdge ? 0.08 : rafterW),
        frameMat
      );
      rafter.position.set(0, -0.02, lz);
      rafter.castShadow = true;
      rafter.receiveShadow = true;
      roofPlane.add(rafter);
    }

    // Poprzeczki między rzędami modułów szkło-szkło
    for (let r = 1; r < rowsX; r++) {
      const lx = -slopeLen * 0.5 + (r / rowsX) * slopeLen;
      const purlin = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.055, widthZ - 0.08),
        frameMat
      );
      purlin.position.set(lx, -0.02, 0);
      purlin.castShadow = true;
      roofPlane.add(purlin);
    }

    // 4. Szyba laminowana szkło-szkło (cała połać, NIE rzuca cienia — przepuszcza światło między ogniwami!)
    const glassSheet = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen - 0.06, 0.014, widthZ - 0.08),
      glassMat
    );
    glassSheet.position.set(0, 0.042, 0);
    glassSheet.castShadow = false;
    glassSheet.receiveShadow = false;
    glassSheet.userData.isGlassPane = true;
    roofPlane.add(glassSheet);

    // 5. Fizyczna matryca ogniw krzemowych (~72% pokrycia / ~28% przezierności)
    // Każde pole szklane zawiera macierz ogniw rzucających miękki, ażurowy półcień słoneczny!
    const bayW = widthZ / baysZ;
    const rowL = slopeLen / rowsX;
    const cellsPerBayZ = 4; // 4 kolumny ogniw w pasie ~1.10 m (ok. 21 cm + 5 cm prześwitu)
    const cellsPerRowX = 5; // 5 rzędów ogniw w rzędzie ~1.4-1.6 m

    const usableBayW = bayW - 0.10;
    const usableRowL = rowL - 0.10;
    const cellW = (usableBayW / cellsPerBayZ) * 0.84;
    const cellL = (usableRowL / cellsPerRowX) * 0.84;
    const cellGeo = new THREE.BoxGeometry(cellL, 0.008, cellW);

    for (let b = 0; b < baysZ; b++) {
      const bayCenterZ = -widthZ * 0.5 + (b + 0.5) * bayW;
      for (let r = 0; r < rowsX; r++) {
        const rowCenterX = -slopeLen * 0.5 + (r + 0.5) * rowL;
        for (let cz = 0; cz < cellsPerBayZ; cz++) {
          const offZ = ((cz + 0.5) / cellsPerBayZ - 0.5) * usableBayW;
          for (let cx = 0; cx < cellsPerRowX; cx++) {
            const offX = ((cx + 0.5) / cellsPerRowX - 0.5) * usableRowL;
            const cell = new THREE.Mesh(cellGeo, cellMat);
            cell.position.set(rowCenterX + offX, 0.044, bayCenterZ + offZ);
            cell.castShadow = true;
            cell.receiveShadow = true;
            roofPlane.add(cell);
          }
        }
      }
    }

    return pGroup;
  }

  /**
   * 3A. PERGOLA BIPV NAD TARASEM I PIĘTRA (5,60 × 2,75 m, Y = 7,38 → 7,14 m, 2,46 kWp)
   */
  _buildFirstFloorPergolaBIPV(group, showDiff) {
    const pergola = this._buildSemiTransparentPergola({
      xWall: BUILDING_DIMS.X_MAIN_REAR_FACE, // -5.50 m
      xOuter: BUILDING_DIMS.X_VERANDA_FACE - 0.05, // -8.25 m (głęb. 2.75 m)
      zNorth: -5.85,
      zSouth: -0.25,
      yFloor: ELEVATIONS.FIRST_FLOOR, // 4.70 m
      yBackBeam: 7.36, // tuż poniżej gzymsu podokapowego 7.55 m
      slopeDeg: 5.0,
      columnZs: [-5.76, -3.05, -0.34],
      baysZ: 5,
      rowsX: 2,
      showDiff,
      name: 'PergolaBIPV_FirstFloor_15m2',
    });
    group.add(pergola);
  }

  /**
   * 3B. PERGOLA BIPV NAD TARASEM PARTERU ZA OKNEM HS (5,60 × 3,30 m, Y = 4,46 → 4,17 m, 2,96 kWp)
   * Środkowy słup przesunięty na Z = -2,32 m (poza światłem 2,80 m schodów ogrodowych Z: -5,20..-2,40).
   */
  _buildGroundHSPergolaBIPV(group, showDiff) {
    const pergola = this._buildSemiTransparentPergola({
      xWall: BUILDING_DIMS.X_VERANDA_FACE, // -8.20 m (elewacja z oknem HS 432×240)
      xOuter: BUILDING_DIMS.X_VERANDA_FACE - 3.30, // -11.50 m (koniec tarasu drewnianego)
      zNorth: -5.85,
      zSouth: -0.25,
      yFloor: ELEVATIONS.GROUND_FLOOR, // 1.60 m (poziom deski drewnianej)
      yBackBeam: 4.46, // zlicowane z płytą tarasu I piętra (46 cm nad ramą okna HS)
      slopeDeg: 5.0,
      columnZs: [-5.76, -2.32, -0.34],
      baysZ: 5,
      rowsX: 2,
      showDiff,
      name: 'PergolaBIPV_GroundHS_18m2',
    });
    group.add(pergola);
  }
}

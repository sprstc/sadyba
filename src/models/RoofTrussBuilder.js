/**
 * src/models/RoofTrussBuilder.js
 * Konstrukcyjny model więźby dachowej (stolcowo-kleszczowej), monolitycznego komina centralnego
 * oraz pokrycia dachu czterospadowego kopertowego z wydłużonymi lukarnami pulpitowymi,
 * rynnami, wyłazem dachowym (Segment B), oknami połaciowymi (Segment A) i izolacją ZMIANY 14.
 */

import * as THREE from 'three';
import { ELEVATIONS, ROOF_SPEC } from '../data/houseSpec.js?v=20261227f';

export class RoofTrussBuilder {
  constructor(materials) {
    this.materials = materials;
  }

  /**
   * Pomocnicza belka pomiędzy dwoma punktami 3D (np. krokiew, krawężnica, miecz, odgromówka)
   */
  createBeamBetween(p1, p2, width, height, material, name = 'Belka więźby') {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);

    const geom = new THREE.BoxGeometry(width, height, len);
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.copy(mid);
    mesh.lookAt(p2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    return mesh;
  }

  /**
   * Buduje kompletną więźbę dachową + trzon kominowy oraz osobno pokrycie dachu z lukarnami.
   * @param {Object} options - { isRenovation?: boolean, showDiff?: boolean, isSouthTwin?: boolean }
   */
  build(options = {}) {
    const isReno = Boolean(options.isRenovation);
    const showDiff = Boolean(options.showDiff && isReno);
    const isSouthTwin = Boolean(options.isSouthTwin);

    const roofTrussGroup = new THREE.Group();
    roofTrussGroup.name = 'Layer_RoofTruss';
    roofTrussGroup.userData.explodeLevel = 2.8;

    const roofCoverGroup = new THREE.Group();
    roofCoverGroup.name = 'Layer_RoofCover';
    roofCoverGroup.userData.explodeLevel = 3.5;

    const m = this.materials;
    const yEaves = ELEVATIONS.atticFloor;     // +7.55 m
    const yRidge = ELEVATIONS.roofRidge;      // +11.60 m
    const hRoof = yRidge - yEaves;            // 4.05 m

    const xEaves = ROOF_SPEC.eavesX;          // 5.75 m (5.50 lico + 0.25 okap)
    const zNorthEaves = ROOF_SPEC.eavesNorthZ;// -6.33 m (-6.08 lico - 0.25 okap)
    const zRidgeNorth = ROOF_SPEC.ridgeNorthZ;// -1.00 m (krótka kalenica N–S: 2.00 m na cały bliźniak)
    const runNorth = zRidgeNorth - zNorthEaves; // 5.33 m

    const slopeEW = hRoof / xEaves;           // ~0.7043 (35.2°)
    const slopeN = hRoof / runNorth;          // ~0.7598 (37.2°)

    // Funkcja wysokości spodu połaci dachu w dowolnym punkcie (x, z)
    const roofY = (x, z) => {
      const yEW = yRidge - slopeEW * Math.abs(x);
      const yN = z >= zRidgeNorth ? yRidge : yRidge - slopeN * (zRidgeNorth - z);
      return Math.min(yEW, yN);
    };

    // =========================================================================
    // 1. MURŁATY (16x16 cm) I PODWALINY STOLCÓW (12x14 cm)
    // =========================================================================
    const murlataE = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 5.95),
      m.get('pineTimber')
    );
    murlataE.position.set(5.31, yEaves + 0.08, -2.975);
    murlataE.castShadow = true;
    murlataE.name = 'Murłata wschodnia 16×16 cm';
    roofTrussGroup.add(murlataE);

    const murlataW = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 5.95),
      m.get('pineTimber')
    );
    murlataW.position.set(-5.31, yEaves + 0.08, -2.975);
    murlataW.castShadow = true;
    murlataW.name = 'Murłata zachodnia 16×16 cm';
    roofTrussGroup.add(murlataW);

    const murlataN = new THREE.Mesh(
      new THREE.BoxGeometry(10.78, 0.16, 0.16),
      m.get('pineTimber')
    );
    murlataN.position.set(0, yEaves + 0.08, -5.89);
    murlataN.castShadow = true;
    murlataN.name = 'Murłata północna 16×16 cm';
    roofTrussGroup.add(murlataN);

    // =========================================================================
    // 2. ŚCIANKA STOLCOWA DWURZĘDOWA (STOLCE 14x14, PŁATWIE 12x18, MIECZE 8x12)
    // =========================================================================
    // Z = -3.37 m jest dokładnie pod krawężnicą narożną na osi X = ±2.55 m (brak wystawania!)
    const xPurlin = 2.55;
    const zNorthPurlin = -3.37;
    const yPurlin = ELEVATIONS.purlinLevel; // +9.65 m (~2.10 m nad posadzką strychu, pod spodem połaci 9.80 m)
    const postHeight = yPurlin - yEaves;
    const purlinLenZ = Math.abs(zNorthPurlin - (-0.15));
    const purlinCenterZ = (zNorthPurlin + (-0.15)) * 0.5;

    for (const side of [-1, 1]) {
      const xPos = side * xPurlin;

      const solePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.12, purlinLenZ),
        m.get('pineTimber')
      );
      solePlate.position.set(xPos, yEaves + 0.06, purlinCenterZ);
      roofTrussGroup.add(solePlate);

      const purlin = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.18, purlinLenZ),
        m.get('pineTimber')
      );
      purlin.position.set(xPos, yPurlin, purlinCenterZ);
      purlin.castShadow = true;
      purlin.name = 'Płatew pośrednia 12×18 cm';
      roofTrussGroup.add(purlin);

      const postZs = [-0.45, -1.55, -2.50, zNorthPurlin];
      for (const zPost of postZs) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, postHeight, 0.14),
          m.get('pineTimber')
        );
        post.position.set(xPos, yEaves + postHeight * 0.5, zPost);
        post.castShadow = true;
        post.name = 'Stolec 14×14 cm';
        post.userData.isObstacleCollider = true;
        roofTrussGroup.add(post);

        if (zPost > zNorthPurlin + 0.35) {
          const brace = this.createBeamBetween(
            new THREE.Vector3(xPos, yPurlin - 0.55, zPost),
            new THREE.Vector3(xPos, yPurlin, zPost - 0.55),
            0.08,
            0.10,
            m.get('pineTimber'),
            'Miecz ciesielski 8×10 cm'
          );
          roofTrussGroup.add(brace);
        }
      }
    }

    // Płatew poprzeczna północna (łącząca oba rzędy stolców dokładnie pod krawężnicami NE/NW)
    const northPurlin = new THREE.Mesh(
      new THREE.BoxGeometry(xPurlin * 2 + 0.16, 0.18, 0.12),
      m.get('pineTimber')
    );
    northPurlin.position.set(0, yPurlin, zNorthPurlin);
    northPurlin.castShadow = true;
    northPurlin.name = 'Płatew poprzeczna północna 12×18 cm';
    roofTrussGroup.add(northPurlin);

    // =========================================================================
    // 3. WIĄZARY KROKWIOWO-KLESZCZOWE (KROKWIE 8x16 CM + KLESZCZE 2x5x14 CM)
    // =========================================================================
    const rafterZs = [-0.25, -1.00];
    for (const zR of rafterZs) {
      for (const s of [-1, 1]) {
        const rafter = this.createBeamBetween(
          new THREE.Vector3(s * (xEaves - 0.10), yEaves, zR),
          new THREE.Vector3(0.0, yRidge - 0.08, zR),
          0.08,
          0.16,
          m.get('pineTimber'),
          s > 0 ? 'Krokiew główna 8×16 cm (Wsch.)' : 'Krokiew główna 8×16 cm (Zach.)'
        );
        roofTrussGroup.add(rafter);
      }

      // Podwójne kleszcze (2×5×14 cm) na poziomie ~9.90 m (2.35 m prześwitu nad podłogą strychu)
      for (const sideOffset of [-0.08, 0.08]) {
        const collar = new THREE.Mesh(
          new THREE.BoxGeometry(4.30, 0.14, 0.05),
          m.get('pineTimber')
        );
        collar.position.set(0, yPurlin + 0.22, zR + sideOffset);
        collar.castShadow = true;
        collar.name = 'Kleszcze podwójne 2×(5×14 cm)';
        roofTrussGroup.add(collar);
      }
    }

    // Krawężnice narożne (10×16 cm) z naroży NE/NW do wierzchołka krótkiej kalenicy (0, 11.60, -1.00)
    const apexNorth = new THREE.Vector3(0.0, yRidge - 0.08, zRidgeNorth);
    const hipNE = this.createBeamBetween(
      new THREE.Vector3(xEaves - 0.10, yEaves, zNorthEaves + 0.10),
      apexNorth,
      0.10,
      0.16,
      m.get('pineTimber'),
      'Krawężnica narożna NE 10×16 cm'
    );
    const hipNW = this.createBeamBetween(
      new THREE.Vector3(-(xEaves - 0.10), yEaves, zNorthEaves + 0.10),
      apexNorth,
      0.10,
      0.16,
      m.get('pineTimber'),
      'Krawężnica narożna NW 10×16 cm'
    );
    roofTrussGroup.add(hipNE, hipNW);

    // Kulawki na połaciach bocznych (Z < zRidgeNorth) – z wymianem wokół lukarny (Z: -3.32..-2.18)
    for (const zJack of [-1.75, -2.18, -3.32, -4.40, -5.40]) {
      const t = (zJack - zRidgeNorth) / (zNorthEaves - zRidgeNorth);
      const xHip = t * (xEaves - 0.10);
      const yHip = yRidge - 0.08 - t * (yRidge - 0.08 - yEaves);

      for (const s of [-1, 1]) {
        const jackSide = this.createBeamBetween(
          new THREE.Vector3(s * (xEaves - 0.08), yEaves, zJack),
          new THREE.Vector3(s * xHip, yHip, zJack),
          0.08,
          0.16,
          m.get('pineTimber'),
          'Kulawka boczna 8×16 cm'
        );
        roofTrussGroup.add(jackSide);
      }
    }

    // Kulawki na połaci północnej (szczytowej)
    for (const xJack of [-4.4, -3.3, -2.2, -1.1, 0.0, 1.1, 2.2, 3.3, 4.4]) {
      const t = Math.abs(xJack) / (xEaves - 0.10);
      const zHip = zRidgeNorth + t * (zNorthEaves - zRidgeNorth);
      const yHip = yRidge - 0.08 - t * (yRidge - 0.08 - yEaves);

      const jackNorth = this.createBeamBetween(
        new THREE.Vector3(xJack, yEaves, zNorthEaves + 0.08),
        new THREE.Vector3(xJack, yHip, zHip),
        0.08,
        0.16,
        m.get('pineTimber'),
        'Kulawka północna 8×16 cm'
      );
      roofTrussGroup.add(jackNorth);
    }

    // =========================================================================
    // 4. MONOLITYCZNY KOMIN CENTRALNY (W OSI ŚCIANY DYLATACYJNEJ Z = 0)
    // =========================================================================
    const chimneyGroup = this.buildMainChimney(yEaves, yRidge, slopeEW, isSouthTwin, isReno);
    roofTrussGroup.add(chimneyGroup);

    // =========================================================================
    // 5. POKRYCIE DACHU KOPERTOWEGO (Z WYCIĘCIAMI POD LUKARNY!), RYNNY I LUKARNY
    // =========================================================================
    this.buildRoofCoverPlanes(roofCoverGroup, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, isSouthTwin);
    this.buildElongatedDormers(roofCoverGroup, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin, isReno, showDiff);
    this.buildRoofAccessories(roofCoverGroup, roofY, slopeEW, slopeN, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin);

    // =========================================================================
    // 6. ZMIANA 14: DOCIEPLENIE PODDASZA 30 CM WEŁNY/PIANY + ZABUDOWA GK (Z OTWORAMI LUKARN!)
    // =========================================================================
    if (isReno) {
      this._buildAtticInsulationAndGK(roofTrussGroup, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, showDiff);
    }

    return {
      roofTrussGroup,
      roofCoverGroup,
    };
  }

  /**
   * Tworzy prawoskrętny układ odniesienia (axisU, axisV, normalOut; det = +1)
   * oraz płytę połaci dachowej / warstwy izolacji z prawdziwymi wycięciami (otworami) na lukarny i świetliki.
   */
  _createSlopedSlabWithHoles({
    origin,
    axisU,
    normalOut,
    outerPoly2D,
    holes2D = [],
    insetStart = 0,
    thickness = 0.09,
    uvScaleU = 1,
    uvScaleV = 1,
    material,
    name,
    castShadow = true,
    receiveShadow = true,
    isCollider = false,
  }) {
    const axisV = new THREE.Vector3().crossVectors(normalOut, axisU).normalize();

    const shape = new THREE.Shape();
    shape.moveTo(outerPoly2D[0][0], outerPoly2D[0][1]);
    for (let i = 1; i < outerPoly2D.length; i++) {
      shape.lineTo(outerPoly2D[i][0], outerPoly2D[i][1]);
    }
    shape.closePath();

    for (const h of holes2D) {
      if (h.uMax - h.uMin <= 0.05 || h.vMax - h.vMin <= 0.05) continue;
      const hole = new THREE.Path();
      hole.moveTo(h.uMin, h.vMin);
      hole.lineTo(h.uMax, h.vMin);
      hole.lineTo(h.uMax, h.vMax);
      hole.lineTo(h.uMin, h.vMax);
      hole.closePath();
      shape.holes.push(hole);
    }

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
    });

    // Przeskalowanie UV tak, aby dachówka karpiówka zachowała naturalne proporcje
    if (geom.attributes.uv) {
      const uv = geom.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * uvScaleU, uv.getY(i) * uvScaleV);
      }
      uv.needsUpdate = true;
    }

    const posOrigin = origin.clone().addScaledVector(normalOut, insetStart);
    const basisMat = new THREE.Matrix4().makeBasis(axisU, axisV, normalOut);
    basisMat.setPosition(posOrigin);
    geom.applyMatrix4(basisMat);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.name = name;
    if (isCollider) mesh.userData.isWallCollider = true;
    return mesh;
  }

  /**
   * Wyznacza prostokątny otwór (hole2D w lokalnym układzie (u, v) połaci) dla lukarny na zadanej głębokości przesunięcia `inset`.
   * Uwzględnia przesunięcie normalne warstwy (inset < 0 oznacza przesunięcie do wnętrza strychu),
   * utrzymując krawędzie otworu ściśle w pionowym świetle lukarny i całkowicie wewnątrz wielokąta połaci.
   */
  _getDormerHole2D(side, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, inset = 0, uSlabMax = Infinity) {
    const hRoof = yRidge - yEaves;
    const runN = zRidgeNorth - zNorthEaves;
    const slopeEW = hRoof / xEaves;
    const slopeN = hRoof / runN;
    const hypEW = Math.hypot(xEaves, hRoof);
    const hypN = Math.hypot(runN, hRoof);
    const cosEW = xEaves / hypEW;
    const sinEW = hRoof / hypEW;
    const cosN = runN / hypN;
    const sinN = hRoof / hypN;

    const d = ROOF_SPEC.dormers.find((item) => item.side === side);
    if (!d) return null;

    const cheekT = 0.11;
    const halfClearW = d.width * 0.5 - cheekT; // 0.46 m (światło wewnętrzne między policzkami)
    const wallT = 0.10;

    if (side === 'east' || side === 'west') {
      const dBack = d.frontHeight / (slopeEW - d.roofSlope); // ~2.374 m
      const absFrontIn = Math.abs(d.xFront) - wallT;         // 4.85 m
      const absBack = Math.abs(d.xFront) - dBack;            // 2.576 m
      // Przeliczenie rzutu na współrzędną u na płaszczyźnie przesuniętej o `inset` wzdłuż normalOut
      // world_x = u * cosEW + inset * sinEW  =>  u = (world_x - inset * sinEW) / cosEW
      const uBackRaw = (absBack - inset * sinEW) / cosEW;
      const uFrontRaw = (absFrontIn - inset * sinEW) / cosEW;

      // Zapewnij min. 6 cm zapasu od krawężnicy narożnej i od zewnętrznego obrysu warstwy
      const vOuter = Math.abs(d.zCenter) + halfClearW; // 3.21 m
      const uMinHipSafe = ((vOuter + 0.06 - Math.abs(zRidgeNorth)) / runN) * hypEW;
      const uMin = Math.max(uBackRaw, uMinHipSafe);
      const uMax = Math.min(uFrontRaw, uSlabMax - 0.06);

      if (side === 'east') {
        // Dla połaci wschodniej axisV = (0, 0, -1) => v = -z
        return { uMin, uMax, vMin: -d.zCenter - halfClearW, vMax: -d.zCenter + halfClearW };
      }
      // Dla połaci zachodniej axisV = (0, 0, +1) => v = +z
      return { uMin, uMax, vMin: d.zCenter - halfClearW, vMax: d.zCenter + halfClearW };
    }

    // Połać północna: axisV = (-1, 0, 0) => v = -x
    const dBack = d.frontHeight / (slopeN - d.roofSlope); // ~2.13 m
    const distFrontIn = (zRidgeNorth - d.zFront) - wallT; // 4.40 m
    const distBack = (zRidgeNorth - d.zFront) - dBack;    // 2.37 m
    const uMin = (distBack - inset * sinN) / cosN;
    const uMax = Math.min((distFrontIn - inset * sinN) / cosN, uSlabMax - 0.06);
    return { uMin, uMax, vMin: -d.xCenter - halfClearW, vMax: -d.xCenter + halfClearW };
  }

  /**
   * ZMIANA 14: Wewnętrzna warstwa ocieplenia 30 cm (wełna mineralna/piana PUR)
   * oraz gładkie skosy z płyt gipsowo-kartonowych (GK) z wyciętymi otworami na wszystkie 3 lukarny!
   */
  _buildAtticInsulationAndGK(group, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, showDiff) {
    const insulGroup = new THREE.Group();
    insulGroup.name = 'ZMIANA14_Attic_Insulation_30cm_GK';
    const m = this.materials;
    const woolMat = showDiff ? m.get('diffNewAccent') : m.get('insulationWool');
    const gkMat = showDiff ? m.get('diffNewSolid') : m.get('gkDrywall');

    const hRoof = yRidge - yEaves;
    const runN = zRidgeNorth - zNorthEaves;
    const hypEW = Math.hypot(xEaves, hRoof);
    const hypN = Math.hypot(runN, hRoof);
    const tIn = 0.885; // xIn = 5.09 m (< 5.12 m), zNorthIn = -5.71 m (przy -0.06 inset -> -5.68 m wewnątrz -5.70 m)
    const uMaxEW = hypEW * tIn;
    const uMaxN = hypN * tIn;
    const vNorthCorner = Math.abs(zRidgeNorth) + runN * tIn; // 5.64 m
    const vSouthEdge = 0.38; // lico ściany południowej Z = -0.38 m

    const slopeDefs = [
      {
        side: 'east',
        label: 'East',
        origin: new THREE.Vector3(0, yRidge, 0),
        axisU: new THREE.Vector3(xEaves, -hRoof, 0).normalize(),
        normalOut: new THREE.Vector3(hRoof, xEaves, 0).normalize(),
        outerPoly2D: [
          [0, vSouthEdge],
          [uMaxEW, vSouthEdge],
          [uMaxEW, vNorthCorner],
          [0, Math.abs(zRidgeNorth)],
        ],
        uSlabMax: uMaxEW,
      },
      {
        side: 'west',
        label: 'West',
        origin: new THREE.Vector3(0, yRidge, 0),
        axisU: new THREE.Vector3(-xEaves, -hRoof, 0).normalize(),
        normalOut: new THREE.Vector3(-hRoof, xEaves, 0).normalize(),
        outerPoly2D: [
          [0, -vSouthEdge],
          [0, -Math.abs(zRidgeNorth)],
          [uMaxEW, -vNorthCorner],
          [uMaxEW, -vSouthEdge],
        ],
        uSlabMax: uMaxEW,
      },
      {
        side: 'north',
        label: 'North',
        origin: new THREE.Vector3(0, yRidge, zRidgeNorth),
        axisU: new THREE.Vector3(0, -hRoof, -runN).normalize(),
        normalOut: new THREE.Vector3(0, runN, -hRoof).normalize(),
        outerPoly2D: [
          [0, 0],
          [uMaxN, -xEaves * tIn],
          [uMaxN, xEaves * tIn],
        ],
        uSlabMax: uMaxN,
      },
    ];

    for (const def of slopeDefs) {
      // Warstwa 1: 24 cm wełny mineralnej (od -0.30 do -0.06 m pod dachówką) z otworem na lukarnę
      const holeWool = this._getDormerHole2D(def.side, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, -0.18, def.uSlabMax);
      insulGroup.add(
        this._createSlopedSlabWithHoles({
          origin: def.origin,
          axisU: def.axisU,
          normalOut: def.normalOut,
          outerPoly2D: def.outerPoly2D,
          holes2D: holeWool ? [holeWool] : [],
          insetStart: -0.30,
          thickness: 0.24,
          material: woolMat,
          name: `Z14_Wool_${def.label}`,
          castShadow: false,
          receiveShadow: true,
          isCollider: false,
        })
      );

      // Warstwa 2: 4 cm płyty GK (od -0.34 do -0.30 m pod dachówką) z otworem na lukarnę
      const holeGK = this._getDormerHole2D(def.side, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, -0.32, def.uSlabMax);
      insulGroup.add(
        this._createSlopedSlabWithHoles({
          origin: def.origin,
          axisU: def.axisU,
          normalOut: def.normalOut,
          outerPoly2D: def.outerPoly2D,
          holes2D: holeGK ? [holeGK] : [],
          insetStart: -0.34,
          thickness: 0.04,
          material: gkMat,
          name: `Z14_GK_${def.label}`,
          castShadow: true,
          receiveShadow: true,
          isCollider: true,
        })
      );
    }

    group.add(insulGroup);
  }

  /**
   * Masywny biały komin centralny okrakiem na kalenicy i ścianie dylatacyjnej (Z = 0),
   * z ciemną czapą, wnękami wentylacyjnymi pod czapą oraz (pojedynczym!) zestawem 3 czasz SAT i 2 masztów RTV.
   */
  buildMainChimney(yEaves, yRidge, slopeEW, isSouthTwin = false, isReno = false) {
    const group = new THREE.Group();
    group.name = 'Monolityczny komin centralny';
    const m = this.materials;
    const spec = ROOF_SPEC.chimney;

    const yTop = ELEVATIONS.chimneyTop; // +12.80 m (+1.20 m nad kalenicą)
    const hStack = yTop - yEaves;
    const widthX = spec.xMax - spec.xMin; // 3.30 m (E–W)
    const xCenter = (spec.xMin + spec.xMax) * 0.5; // +0.55 m (wyraźnie przesunięty ku ulicy, jak na dronie i 1955)
    const depthZ = spec.halfDepthZ; // 0.42 m na połówkę (0.84 m łącznie w bliźniaku)
    const zCenter = -depthZ * 0.5;  // -0.21 m (styka się idealnie na Z = 0.00 z lustrzaną połówką!)

    // Biały tynkowany korpus komina
    const stackBody = new THREE.Mesh(
      new THREE.BoxGeometry(widthX, hStack, depthZ),
      m.get('facadePlaster')
    );
    stackBody.position.set(xCenter, yEaves + hStack * 0.5, zCenter);
    stackBody.castShadow = true;
    stackBody.receiveShadow = true;
    stackBody.userData.isWallCollider = true;
    group.add(stackBody);

    // Obróbki blacharskie dopasowane do spadków połaci Wsch. i Zach. u podstawy komina
    const eastLen = spec.xMax + 0.08;
    const eastFlashing = new THREE.Mesh(
      new THREE.BoxGeometry(Math.hypot(eastLen, eastLen * slopeEW), 0.14, depthZ + 0.06),
      m.get('chimneyCapDark')
    );
    eastFlashing.position.set(
      eastLen * 0.5,
      yRidge - (eastLen * 0.5) * slopeEW + 0.08,
      zCenter - 0.02
    );
    eastFlashing.rotation.z = -Math.atan(slopeEW);
    group.add(eastFlashing);

    const westLen = Math.abs(spec.xMin) + 0.08;
    const westFlashing = new THREE.Mesh(
      new THREE.BoxGeometry(Math.hypot(westLen, westLen * slopeEW), 0.14, depthZ + 0.06),
      m.get('chimneyCapDark')
    );
    westFlashing.position.set(
      -westLen * 0.5,
      yRidge - (westLen * 0.5) * slopeEW + 0.08,
      zCenter - 0.02
    );
    westFlashing.rotation.z = Math.atan(slopeEW);
    group.add(westFlashing);

    // Ciemna płaska wystająca czapa kominowa (Z = -0.50 .. 0.00, bez Z-fightingu na Z = 0!)
    const capOverhangZ = 0.08;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(widthX + 0.18, 0.11, depthZ + capOverhangZ),
      m.get('chimneyCapDark')
    );
    cap.position.set(xCenter, yTop + 0.055, -(depthZ + capOverhangZ) * 0.5);
    cap.castShadow = true;
    group.add(cap);

    // 5 ciemnych prostokątnych wnęk wentylacyjnych tuż pod czapą (na licu północnym i lustrzanie południowym)
    const slotCount = spec.ventSlots;
    const slotSpan = 1.60;
    const slotStartX = xCenter - 0.45;
    for (let i = 0; i < slotCount; i++) {
      const sx = slotStartX + (i / (slotCount - 1)) * slotSpan;
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.19, 0.03),
        m.get('chimneySlotDark')
      );
      slot.position.set(sx, yTop - 0.22, -depthZ - 0.005);
      group.add(slot);
    }

    // Krótkie metalowe wywiewki/rury spalinowe na szczycie komina
    for (const [fx, fh] of [[-0.55, 0.26], [0.45, 0.22], [1.45, 0.28]]) {
      const fluePipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.055, fh, 10),
        m.get('zincSheet')
      );
      fluePipe.position.set(fx, yTop + 0.11 + fh * 0.5, zCenter);
      group.add(fluePipe);
    }

    // Anteny RTV i 3 czasze satelitarne (renderowane WYŁĄCZNIE raz — na Segmencie B w stanie obecnym 1966!)
    if (!isSouthTwin && !isReno) {
      const addSatelliteDish = (dx, dy, dz, radius, mat) => {
        const dishGroup = new THREE.Group();
        dishGroup.position.set(dx, dy, dz);

        // Zamknięta czasza paraboliczna widoczna z obu stron (N i S), skierowana na południe (+Z) i w górę (+28°)
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius * 0.35, 0.08, 16),
          mat
        );
        bowl.rotation.x = Math.PI * 0.5 - 0.48;
        bowl.castShadow = true;
        dishGroup.add(bowl);

        // Wysięgnik z konwerterem LNB przed czaszą (+Z)
        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, radius * 0.9, 6),
          m.get('steelRailing')
        );
        arm.rotation.x = Math.PI * 0.5 - 0.35;
        arm.position.set(0, -0.02, radius * 0.52);
        dishGroup.add(arm);

        // Maszt mocujący do czapy komina
        const stub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.45, 8),
          m.get('steelGalvanized')
        );
        stub.position.set(0, -0.25, -0.08);
        dishGroup.add(stub);

        group.add(dishGroup);
      };

      // 3 czasze w układzie z filmu 4K: biała zachodnia, większa grafitowa środkowa, mniejsza biała wschodnia
      addSatelliteDish(-0.42, yTop + 0.56, -0.02, 0.30, m.get('windowFrame'));
      addSatelliteDish(0.12, yTop + 0.64, 0.00, 0.36, m.get('hsFrameDark'));
      addSatelliteDish(0.68, yTop + 0.50, -0.02, 0.26, m.get('windowFrame'));

      // 2 wysokie maszty antenowe RTV z elementami kierunkowymi
      for (const [mx, mh] of [[-0.08, 2.05], [0.85, 1.80]]) {
        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.022, mh, 8),
          m.get('steelGalvanized')
        );
        mast.position.set(mx, yTop + 0.10 + mh * 0.5, -0.08);
        group.add(mast);

        for (let d = 0; d < 4; d++) {
          const elem = new THREE.Mesh(
            new THREE.BoxGeometry(0.58 - d * 0.09, 0.014, 0.014),
            m.get('steelGalvanized')
          );
          elem.position.set(mx, yTop + 1.10 + d * 0.20, -0.08);
          group.add(elem);
        }
      }
    }

    return group;
  }

  /**
   * Tworzy 3 połacie dachu czterospadowego kopertowego (Wschodnia, Zachodnia, Północna)
   * Z PRAWDZIWYMI WYCIĘCIAMI na wszystkie 3 lukarny (i okna Velux w Segmencie A),
   * dzięki czemu światło słoneczne wpada do wnętrza poddasza przez okna lukarn!
   */
  buildRoofCoverPlanes(group, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, isSouthTwin = false) {
    const m = this.materials;
    const thickness = 0.09;
    const hRoof = yRidge - yEaves;
    const runN = zRidgeNorth - zNorthEaves;
    const hypEW = Math.hypot(xEaves, hRoof);
    const hypN = Math.hypot(runN, hRoof);
    const cosEW = xEaves / hypEW;

    // Otwory pod lukarny (oraz okna połaciowe Velux w Segmencie A) w płaszczyźnie dachówki
    const eastHoles = [];
    const westHoles = [];
    const northHoles = [];

    const holeE = this._getDormerHole2D('east', xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, 0, hypEW);
    const holeW = this._getDormerHole2D('west', xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, 0, hypEW);
    const holeN = this._getDormerHole2D('north', xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, 0, hypN);
    if (holeE) eastHoles.push(holeE);
    if (holeW) westHoles.push(holeW);
    if (holeN) northHoles.push(holeN);

    if (isSouthTwin) {
      for (const sk of ROOF_SPEC.twinSkylights) {
        const uCenter = Math.abs(sk.x) / cosEW;
        const halfL = sk.lengthSlope * 0.5 - 0.06;
        const halfW = sk.widthZ * 0.5 - 0.06;
        if (sk.side === 'east') {
          eastHoles.push({ uMin: uCenter - halfL, uMax: uCenter + halfL, vMin: -sk.z - halfW, vMax: -sk.z + halfW });
        } else {
          westHoles.push({ uMin: uCenter - halfL, uMax: uCenter + halfL, vMin: sk.z - halfW, vMax: sk.z + halfW });
        }
      }
    }

    // 1. Połać wschodnia (frontowa) z otworem na lukarnę wschodnią
    group.add(
      this._createSlopedSlabWithHoles({
        origin: new THREE.Vector3(0, yRidge, 0),
        axisU: new THREE.Vector3(xEaves, -hRoof, 0).normalize(),
        normalOut: new THREE.Vector3(hRoof, xEaves, 0).normalize(),
        outerPoly2D: [
          [0, 0],
          [hypEW, 0],
          [hypEW, Math.abs(zNorthEaves)],
          [0, Math.abs(zRidgeNorth)],
        ],
        holes2D: eastHoles,
        insetStart: 0,
        thickness,
        uvScaleU: 0.24,
        uvScaleV: 0.22,
        material: m.get('roofTile'),
        name: 'Połać dachowa wschodnia (karpiówka)',
      })
    );

    // 2. Połać zachodnia (ogrodowa) z otworem na lukarnę zachodnią
    group.add(
      this._createSlopedSlabWithHoles({
        origin: new THREE.Vector3(0, yRidge, 0),
        axisU: new THREE.Vector3(-xEaves, -hRoof, 0).normalize(),
        normalOut: new THREE.Vector3(-hRoof, xEaves, 0).normalize(),
        outerPoly2D: [
          [0, 0],
          [0, -Math.abs(zRidgeNorth)],
          [hypEW, -Math.abs(zNorthEaves)],
          [hypEW, 0],
        ],
        holes2D: westHoles,
        insetStart: 0,
        thickness,
        uvScaleU: 0.24,
        uvScaleV: 0.22,
        material: m.get('roofTile'),
        name: 'Połać dachowa zachodnia (karpiówka)',
      })
    );

    // 3. Połać północna (kopertowa szczytowa) z otworem na lukarnę północną
    group.add(
      this._createSlopedSlabWithHoles({
        origin: new THREE.Vector3(0, yRidge, zRidgeNorth),
        axisU: new THREE.Vector3(0, -hRoof, -runN).normalize(),
        normalOut: new THREE.Vector3(0, runN, -hRoof).normalize(),
        outerPoly2D: [
          [0, 0],
          [hypN, -xEaves],
          [hypN, xEaves],
        ],
        holes2D: northHoles,
        insetStart: 0,
        thickness,
        uvScaleU: 0.24,
        uvScaleV: 0.22,
        material: m.get('roofTile'),
        name: 'Połać dachowa północna (kopertowa)',
      })
    );

    // Gąsiory kalenicy głównej i długich krawężnic narożnych NE/NW
    const ridgeCapMain = this.createBeamBetween(
      new THREE.Vector3(0, yRidge + 0.095, 0.0),
      new THREE.Vector3(0, yRidge + 0.095, zRidgeNorth),
      0.18,
      0.12,
      m.get('roofRidgeTile'),
      'Gąsiory kalenicy głównej'
    );
    const hipCapNE = this.createBeamBetween(
      new THREE.Vector3(xEaves, yEaves + 0.095, zNorthEaves),
      new THREE.Vector3(0, yRidge + 0.095, zRidgeNorth),
      0.17,
      0.11,
      m.get('roofRidgeTile'),
      'Gąsiory narożne NE'
    );
    const hipCapNW = this.createBeamBetween(
      new THREE.Vector3(-xEaves, yEaves + 0.095, zNorthEaves),
      new THREE.Vector3(0, yRidge + 0.095, zRidgeNorth),
      0.17,
      0.11,
      m.get('roofRidgeTile'),
      'Gąsiory narożne NW'
    );
    group.add(ridgeCapMain, hipCapNE, hipCapNW);

    // Półokrągłe rynny okapowe wzdłuż wszystkich krawędzi (Wschód, Zachód, Północ)
    const gutterMat = isSouthTwin ? m.get('dormerSheetBrown') : m.get('chimneyCapDark');
    const gutterY = yEaves - 0.01;
    const lenEW = Math.abs(zNorthEaves) + 0.08;
    const lenN = xEaves * 2 + 0.16;

    for (const s of [-1, 1]) {
      const gutterSide = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.062, lenEW, 10),
        gutterMat
      );
      gutterSide.rotation.x = Math.PI * 0.5;
      gutterSide.position.set(s * (xEaves + 0.05), gutterY, zNorthEaves * 0.5 - 0.02);
      gutterSide.castShadow = true;
      group.add(gutterSide);
    }

    const gutterNorth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, lenN, 10),
      gutterMat
    );
    gutterNorth.rotation.z = Math.PI * 0.5;
    gutterNorth.position.set(0, gutterY, zNorthEaves - 0.05);
    gutterNorth.castShadow = true;
    group.add(gutterNorth);

    // Dla sąsiedniego Segmentu A: charakterystyczny szeroki pas rdzawo-brązowej blachy okapowej z filmu 4K
    if (isSouthTwin) {
      const hRoof = yRidge - yEaves;
      const apronRun = 0.52;
      const apronH_EW = apronRun * (hRoof / xEaves);
      const apronLen_EW = Math.hypot(apronRun, apronH_EW);
      const angEW = Math.atan2(hRoof, xEaves);

      for (const s of [-1, 1]) {
        const apron = new THREE.Mesh(
          new THREE.BoxGeometry(apronLen_EW, 0.025, Math.abs(zNorthEaves) - 0.15),
          m.get('dormerSheetBrown')
        );
        apron.position.set(
          s * (xEaves - apronRun * 0.5),
          yEaves + apronH_EW * 0.5 + 0.125,
          zNorthEaves * 0.5
        );
        apron.rotation.z = -s * angEW;
        group.add(apron);
      }

      const runN = zRidgeNorth - zNorthEaves;
      const apronH_N = apronRun * (hRoof / runN);
      const apronLen_N = Math.hypot(apronRun, apronH_N);
      const angN = Math.atan2(hRoof, runN);
      const apronN = new THREE.Mesh(
        new THREE.BoxGeometry(xEaves * 2 - 0.35, 0.025, apronLen_N),
        m.get('dormerSheetBrown')
      );
      apronN.position.set(
        0,
        yEaves + apronH_N * 0.5 + 0.125,
        zNorthEaves + apronRun * 0.5
      );
      apronN.rotation.x = angN;
      group.add(apronN);
    }
  }

  /**
   * Wydłużone lukarny pulpitowe (wąski front nisko przy okapie, tynkowane policzki na zewnątrz,
   * czyste wnęki wykończone GK od wnętrza poddasza otwierające widok i światło słoneczne do pokoi!).
   */
  buildElongatedDormers(group, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin = false, isReno = false, showDiff = false) {
    const m = this.materials;
    const hRoof = yRidge - yEaves;
    const slopeEW = hRoof / xEaves;
    const slopeN = hRoof / (zRidgeNorth - zNorthEaves);
    const roofSheetMat = isSouthTwin ? m.get('dormerSheetBrown') : m.get('dormerZincSilver');
    const cheekMat = m.get('facadePlaster');
    const interiorLiningMat = isReno
      ? (showDiff ? m.get('diffNewSolid') : m.get('gkDrywall'))
      : m.get('facadePlaster');
    const frameMat = isSouthTwin ? m.get('windowFrame') : m.get('zincSheet');

    /**
     * Buduje pojedynczą wydłużoną lukarnę w układzie lokalnym:
     * +X = przód (ku okapowi), -X = tył (w górę połaci), +Y = góra, Z = szerokość lukarny.
     */
    const createWedgeDormer = ({ width, frontHeight, mainSlope, dormerSlope, yFrontBase, label }) => {
      const dGroup = new THREE.Group();
      dGroup.name = label;

      const cheekT = 0.11;
      const dBack = frontHeight / (mainSlope - dormerSlope); // długość rzutu poziomego do styku z połacią
      const yTopFront = yFrontBase + frontHeight;
      const yBack = yFrontBase + mainSlope * dBack;

      // 1. Dwa trójkątne tynkowane policzki boczne na zewnątrz połaci
      const cheekShape = new THREE.Shape();
      cheekShape.moveTo(0, yFrontBase - 0.06);
      cheekShape.lineTo(0, yTopFront);
      cheekShape.lineTo(-dBack - 0.04, yBack - 0.02);
      cheekShape.closePath();

      const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: cheekT, bevelEnabled: false });
      cheekGeo.translate(0, 0, -cheekT * 0.5);

      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(cheekGeo, cheekMat);
        cheek.position.z = side * (width * 0.5 - cheekT * 0.5);
        cheek.castShadow = true;
        cheek.receiveShadow = true;
        dGroup.add(cheek);
      }

      // 1b. Wewnętrzne glify / policzki wnęki lukarny sięgające w dół aż do płaszczyzny skosu GK (-0.42 m),
      // zamykające estetycznie przekrój ocieplenia 30 cm wewnątrz pomieszczeń poddasza!
      const innerDepthDrop = isReno ? 0.42 : 0.14;
      const innerCheekShape = new THREE.Shape();
      innerCheekShape.moveTo(-0.04, Math.max(yEaves, yFrontBase - innerDepthDrop));
      innerCheekShape.lineTo(-0.04, yTopFront - 0.02);
      innerCheekShape.lineTo(-dBack - 0.02, yBack - 0.02);
      innerCheekShape.lineTo(-dBack - 0.02, yBack - innerDepthDrop);
      innerCheekShape.closePath();

      const innerCheekGeo = new THREE.ExtrudeGeometry(innerCheekShape, { depth: 0.035, bevelEnabled: false });
      innerCheekGeo.translate(0, 0, -0.0175);
      const innerHalfW = width * 0.5 - cheekT + 0.015;
      for (const side of [-1, 1]) {
        const iCheek = new THREE.Mesh(innerCheekGeo, interiorLiningMat);
        iCheek.position.z = side * innerHalfW;
        iCheek.castShadow = true;
        iCheek.receiveShadow = true;
        dGroup.add(iCheek);
      }

      // 2. Ścianka frontowa wokół pojedynczego wąskiego okna poddaszowego (+ ściana podokienna do posadzki!)
      const winW = width - 0.30;      // ~0.84 m
      const winH = frontHeight - 0.28; // ~0.87 m
      const sillY = yFrontBase + 0.13;
      const headY = sillY + winH;
      const wallT = 0.10;

      // Podokienna ścianka frontowa wnęki (od posadzki poddasza yEaves aż pod parapet – bez dziury w dół!)
      const underSillH = Math.max(0.18, sillY - yEaves);
      const underSill = new THREE.Mesh(
        new THREE.BoxGeometry(wallT, underSillH, width - cheekT * 2 + 0.04),
        isReno ? interiorLiningMat : cheekMat
      );
      underSill.position.set(-wallT * 0.5, yEaves + underSillH * 0.5, 0);
      underSill.castShadow = true;
      underSill.receiveShadow = true;
      dGroup.add(underSill);

      const headerH = Math.max(0.08, yTopFront - headY);
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(wallT, headerH, width - cheekT * 2 + 0.04),
        cheekMat
      );
      header.position.set(-wallT * 0.5, headY + headerH * 0.5, 0);
      header.castShadow = true;
      dGroup.add(header);

      const jambW = (width - cheekT * 2 - winW) * 0.5;
      if (jambW > 0.01) {
        for (const side of [-1, 1]) {
          const jamb = new THREE.Mesh(
            new THREE.BoxGeometry(wallT, winH, jambW + 0.02),
            cheekMat
          );
          jamb.position.set(-wallT * 0.5, sillY + winH * 0.5, side * (winW * 0.5 + jambW * 0.5));
          jamb.castShadow = true;
          dGroup.add(jamb);
        }
      }

      // 3. Pojedyncze okno lukarny (ościeżnica, przezroczysta szyba NIE rzucająca cienia, parapet zewn. i wewn.)
      const fT = 0.05;
      const winMidY = sillY + winH * 0.5;
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, fT, winW), frameMat);
      frameTop.position.set(-0.02, headY - fT * 0.5, 0);
      const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.07, fT, winW), frameMat);
      frameBot.position.set(-0.02, sillY + fT * 0.5, 0);
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.07, winH, fT), frameMat);
      frameL.position.set(-0.02, winMidY, -winW * 0.5 + fT * 0.5);
      const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.07, winH, fT), frameMat);
      frameR.position.set(-0.02, winMidY, winW * 0.5 - fT * 0.5);
      const sillExt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, winW + 0.10), roofSheetMat);
      sillExt.position.set(0.02, sillY - 0.01, 0);
      const sillInt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, winW + 0.06), m.get('windowFrame'));
      sillInt.position.set(-0.08, sillY - 0.005, 0);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, winH - fT * 2, winW - fT * 2),
        m.get('windowGlass')
      );
      glass.position.set(-0.03, winMidY, 0);
      glass.castShadow = false;
      glass.userData.isGlassPane = true;
      dGroup.add(frameTop, frameBot, frameL, frameR, sillExt, sillInt, glass);

      // 4. Wydłużony daszek pulpitowy z blachy na rąbek stojący + wewnętrzny sufit GK lukarny
      const frontOverhang = 0.18;
      const backEmbed = 0.08;
      const roofSpanX = frontOverhang + dBack + backEmbed;
      const roofSlopeLen = Math.hypot(roofSpanX, roofSpanX * dormerSlope);
      const roofAng = Math.atan(dormerSlope);
      const xRoofMid = (frontOverhang - (dBack + backEmbed)) * 0.5;
      const yRoofMid = yTopFront - xRoofMid * dormerSlope + 0.035;
      const roofW = width + 0.18;

      const roofSlab = new THREE.Mesh(
        new THREE.BoxGeometry(roofSlopeLen, 0.07, roofW),
        roofSheetMat
      );
      roofSlab.position.set(xRoofMid, yRoofMid, 0);
      roofSlab.rotation.z = -roofAng;
      roofSlab.castShadow = true;
      roofSlab.receiveShadow = true;
      dGroup.add(roofSlab);

      // Wewnętrzne podniebienie / sufit wnęki lukarny (biała płyta GK widoczna ze środka pokoi!)
      const intCeilSpanX = dBack;
      const intCeilLen = Math.hypot(intCeilSpanX, intCeilSpanX * dormerSlope);
      const xIntMid = -intCeilSpanX * 0.5 - 0.02;
      const yIntMid = yTopFront - xIntMid * dormerSlope - 0.02;
      const intCeil = new THREE.Mesh(
        new THREE.BoxGeometry(intCeilLen, 0.03, width - cheekT * 2 + 0.02),
        interiorLiningMat
      );
      intCeil.position.set(xIntMid, yIntMid, 0);
      intCeil.rotation.z = -roofAng;
      intCeil.receiveShadow = true;
      dGroup.add(intCeil);

      // 3 podłużne rąbki stojące na połaci daszku lukarny (wyraźne w kadrach 4K z drona)
      for (const rz of [-roofW * 0.42, 0.0, roofW * 0.42]) {
        const seam = new THREE.Mesh(
          new THREE.BoxGeometry(roofSlopeLen - 0.04, 0.025, 0.022),
          roofSheetMat
        );
        seam.position.set(xRoofMid, yRoofMid + 0.042, rz);
        seam.rotation.z = -roofAng;
        dGroup.add(seam);
      }

      // Przednia deska okapowa / wiatrownica daszku
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.11, roofW + 0.02),
        roofSheetMat
      );
      fascia.position.set(frontOverhang, yTopFront - frontOverhang * dormerSlope + 0.01, 0);
      dGroup.add(fascia);

      return dGroup;
    };

    // Budujemy wszystkie 3 lukarny ze specyfikacji ROOF_SPEC.dormers
    for (const d of ROOF_SPEC.dormers) {
      if (d.side === 'east') {
        const yBase = yRidge - slopeEW * Math.abs(d.xFront) + 0.05;
        const dormer = createWedgeDormer({
          width: d.width,
          frontHeight: d.frontHeight,
          mainSlope: slopeEW,
          dormerSlope: d.roofSlope,
          yFrontBase: yBase,
          label: d.label,
        });
        dormer.position.set(d.xFront, 0, d.zCenter);
        group.add(dormer);
      } else if (d.side === 'west') {
        const yBase = yRidge - slopeEW * Math.abs(d.xFront) + 0.05;
        const dormer = createWedgeDormer({
          width: d.width,
          frontHeight: d.frontHeight,
          mainSlope: slopeEW,
          dormerSlope: d.roofSlope,
          yFrontBase: yBase,
          label: d.label,
        });
        dormer.position.set(d.xFront, 0, d.zCenter);
        dormer.rotation.y = Math.PI;
        group.add(dormer);
      } else if (d.side === 'north') {
        const distFromRidge = zRidgeNorth - d.zFront;
        const yBase = yRidge - slopeN * distFromRidge + 0.05;
        const dormer = createWedgeDormer({
          width: d.width,
          frontHeight: d.frontHeight,
          mainSlope: slopeN,
          dormerSlope: d.roofSlope,
          yFrontBase: yBase,
          label: d.label,
        });
        dormer.position.set(d.xCenter, 0, d.zFront);
        dormer.rotation.y = Math.PI * 0.5;
        group.add(dormer);
      }
    }
  }

  /**
   * Detale połaciowe zaobserwowane na filmie z drona 4K:
   * - Segment B (północny): mały kominek wentylacyjny przy kominie + srebrny wyłaz dachowy (E) + odgromówka
   * - Segment A (południowy): 2 okna połaciowe typu Velux (E i W) przy kominie centralnym
   */
  buildRoofAccessories(group, roofY, slopeEW, slopeN, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin = false) {
    const m = this.materials;
    const angEW = Math.atan(slopeEW);

    if (!isSouthTwin) {
      // 1. Mały metalowy kominek wentylacyjny na połaci wschodniej tuż obok komina centralnego
      const vp = ROOF_SPEC.ventPipeEast;
      const vpY = roofY(vp.x, vp.z) + 0.06;
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.07, 0.65, 10),
        m.get('zincSheet')
      );
      pipe.position.set(vp.x, vpY + 0.30, vp.z);
      pipe.castShadow = true;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.07, 12),
        m.get('zincSheet')
      );
      cap.position.set(vp.x, vpY + 0.66, vp.z);
      group.add(pipe, cap);

      // 2. Srebrny wyłaz dachowy (wysoko na połaci wschodniej między kominem a krawężnicą NE)
      const rh = ROOF_SPEC.roofHatchEast;
      const rhY = roofY(rh.x, rh.z) + 0.135;
      const hatch = new THREE.Group();
      hatch.position.set(rh.x, rhY, rh.z);
      hatch.rotation.z = -angEW;
      const hatchFrame = new THREE.Mesh(
        new THREE.BoxGeometry(rh.lengthSlope, 0.06, rh.widthZ),
        m.get('chimneyCapDark')
      );
      const hatchLid = new THREE.Mesh(
        new THREE.BoxGeometry(rh.lengthSlope - 0.06, 0.03, rh.widthZ - 0.06),
        m.get('dormerZincSilver')
      );
      hatchLid.position.y = 0.04;
      hatch.add(hatchFrame, hatchLid);
      group.add(hatch);

      // 3. Dyskretne przewody instalacji odgromowej (kalenica + zejście zachodnią i północną połacią)
      const wireMat = m.get('zincSheet');
      const addWire = (p1, p2) => {
        const w = this.createBeamBetween(p1, p2, 0.014, 0.014, wireMat, 'Przewód odgromowy');
        w.castShadow = false;
        group.add(w);
      };
      // Zejście po połaci zachodniej (przy linii dylatacji)
      addWire(
        new THREE.Vector3(-1.10, roofY(-1.10, -0.30) + 0.14, -0.30),
        new THREE.Vector3(-xEaves, yEaves + 0.13, -0.30)
      );
      // Zejście po połaci północnej na wschód od lukarny północnej
      addWire(
        new THREE.Vector3(0.0, yRidge + 0.15, zRidgeNorth),
        new THREE.Vector3(1.45, yEaves + 0.13, zNorthEaves)
      );
    } else {
      // Segment A (południowy sąsiad): 2 duże okna połaciowe typu Velux (E i W) tuż obok komina
      for (const sk of ROOF_SPEC.twinSkylights) {
        const signX = sk.side === 'east' ? 1 : -1;
        const skY = roofY(sk.x, sk.z) + 0.125;
        const skGroup = new THREE.Group();
        skGroup.position.set(sk.x, skY, sk.z);
        skGroup.rotation.z = -signX * angEW;
        skGroup.name = `Okno połaciowe Velux (${sk.side})`;

        const outerFrame = new THREE.Mesh(
          new THREE.BoxGeometry(sk.lengthSlope, 0.07, sk.widthZ),
          m.get('hsFrameDark')
        );
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(sk.lengthSlope - 0.14, 0.03, sk.widthZ - 0.14),
          m.get('windowGlass')
        );
        glass.position.y = 0.025;
        glass.userData.isGlassPane = true;
        skGroup.add(outerFrame, glass);
        group.add(skGroup);
      }
    }
  }
}

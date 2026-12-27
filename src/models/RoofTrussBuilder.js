/**
 * src/models/RoofTrussBuilder.js
 * Konstrukcyjny model więźby dachowej (stolcowo-kleszczowej), monolitycznego komina centralnego
 * oraz pokrycia dachu czterospadowego kopertowego z wydłużonymi lukarnami pulpitowymi,
 * rynnami, wyłazem dachowym (Segment B), oknami połaciowymi (Segment A) i izolacją ZMIANY 14.
 */

import * as THREE from 'three';
import { ELEVATIONS, ROOF_SPEC } from '../data/houseSpec.js?v=20261227c';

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

    // Kulawki na połaciach bocznych (Z < zRidgeNorth)
    for (const zJack of [-1.85, -2.75, -3.65, -4.55, -5.45]) {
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
    // 5. POKRYCIE DACHU KOPERTOWEGO, RYNNY, WYDŁUŻONE LUKARNY I DETALE POŁACIOWE
    // =========================================================================
    this.buildRoofCoverPlanes(roofCoverGroup, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, isSouthTwin);
    this.buildElongatedDormers(roofCoverGroup, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin);
    this.buildRoofAccessories(roofCoverGroup, roofY, slopeEW, slopeN, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin);

    // =========================================================================
    // 6. ZMIANA 14: DOCIEPLENIE PODDASZA 30 CM WEŁNY/PIANY + ZABUDOWA GK NA STELAŻU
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
   * ZMIANA 14: Wewnętrzna warstwa ocieplenia 30 cm (wełna mineralna/piana PUR)
   * oraz gładkie skosy z płyt gipsowo-kartonowych (GK) ściśle dopasowane do nowej geometrii dachu.
   */
  _buildAtticInsulationAndGK(group, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, showDiff) {
    const insulGroup = new THREE.Group();
    insulGroup.name = 'ZMIANA14_Attic_Insulation_30cm_GK';
    const m = this.materials;
    const woolMat = showDiff ? m.get('diffNewAccent') : m.get('insulationWool');
    const gkMat = showDiff ? m.get('diffNewSolid') : m.get('gkDrywall');

    const hRoof = yRidge - yEaves;
    const roofY = (x, z) => {
      const yEW = yRidge - hRoof * (Math.abs(x) / xEaves);
      const yN = z >= zRidgeNorth ? yRidge : yRidge - hRoof * ((zRidgeNorth - z) / (zRidgeNorth - zNorthEaves));
      return Math.min(yEW, yN);
    };

    // Parametryczny obrys ściśle wewnątrz murów (wspólny współczynnik tIn gwarantuje współpłaszczyznowość naroży!)
    const tIn = 0.85;
    const xIn = xEaves * tIn; // 4.888 m (wewnątrz lica 5.12 m)
    const zNorthIn = zRidgeNorth - (zRidgeNorth - zNorthEaves) * tIn; // -5.53 m (wewnątrz lica -5.70 m)
    const zSouthIn = -0.38;
    const yCornerIn = yRidge - hRoof * tIn; // 8.158 m

    const buildInwardLayer = (pts, insetStart, thickness, mat, name, isCollider = false) => {
      const e1 = new THREE.Vector3().subVectors(pts[1], pts[0]);
      const e2 = new THREE.Vector3().subVectors(pts[2], pts[0]);
      const normalOut = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (normalOut.y < 0) normalOut.negate();
      const inward = normalOut.clone().negate();

      const outerPts = pts.map((p) => p.clone().addScaledVector(inward, insetStart));
      const innerPts = pts.map((p) => p.clone().addScaledVector(inward, insetStart + thickness));

      const positions = [];
      const indices = [];
      const pushQuad = (a, b, c, d) => {
        const base = positions.length / 3;
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      if (pts.length === 4) {
        pushQuad(outerPts[0], outerPts[1], outerPts[2], outerPts[3]);
        pushQuad(innerPts[3], innerPts[2], innerPts[1], innerPts[0]);
        for (let i = 0; i < 4; i++) {
          const ni = (i + 1) % 4;
          pushQuad(outerPts[i], outerPts[ni], innerPts[ni], innerPts[i]);
        }
      } else if (pts.length === 3) {
        const base = positions.length / 3;
        positions.push(
          outerPts[0].x, outerPts[0].y, outerPts[0].z,
          outerPts[1].x, outerPts[1].y, outerPts[1].z,
          outerPts[2].x, outerPts[2].y, outerPts[2].z,
          innerPts[2].x, innerPts[2].y, innerPts[2].z,
          innerPts[1].x, innerPts[1].y, innerPts[1].z,
          innerPts[0].x, innerPts[0].y, innerPts[0].z
        );
        indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
        for (let i = 0; i < 3; i++) {
          const ni = (i + 1) % 3;
          pushQuad(outerPts[i], outerPts[ni], innerPts[ni], innerPts[i]);
        }
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setIndex(indices);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, mat);
      mesh.receiveShadow = true;
      mesh.name = name;
      if (isCollider) mesh.userData.isWallCollider = true;
      insulGroup.add(mesh);
    };

    const eastPts = [
      new THREE.Vector3(xIn, roofY(xIn, zSouthIn), zSouthIn),
      new THREE.Vector3(xIn, yCornerIn, zNorthIn),
      new THREE.Vector3(0.0, yRidge, zRidgeNorth),
      new THREE.Vector3(0.0, yRidge, zSouthIn),
    ];
    const westPts = [
      new THREE.Vector3(-xIn, yCornerIn, zNorthIn),
      new THREE.Vector3(-xIn, roofY(-xIn, zSouthIn), zSouthIn),
      new THREE.Vector3(0.0, yRidge, zSouthIn),
      new THREE.Vector3(0.0, yRidge, zRidgeNorth),
    ];
    const northPts = [
      new THREE.Vector3(xIn, yCornerIn, zNorthIn),
      new THREE.Vector3(-xIn, yCornerIn, zNorthIn),
      new THREE.Vector3(0.0, yRidge, zRidgeNorth),
    ];

    for (const [label, pts] of [
      ['East', eastPts],
      ['West', westPts],
      ['North', northPts],
    ]) {
      buildInwardLayer(pts, 0.06, 0.24, woolMat, `Z14_Wool_${label}`, false);
      buildInwardLayer(pts, 0.30, 0.04, gkMat, `Z14_GK_${label}`, true);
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
   * Tworzy 3 połacie dachu czterospadowego kopertowego (Wschodnia, Zachodnia, Północna),
   * gąsiory kalenicowe i narożne, rynny okapowe oraz (dla Segmentu A) brązowy pas nadrynnowy.
   */
  buildRoofCoverPlanes(group, xEaves, zNorthEaves, zRidgeNorth, yEaves, yRidge, isSouthTwin = false) {
    const m = this.materials;
    const thickness = 0.09;

    const createThickSlope = (pts, uvScaleX, uvScaleY, name, mat = m.get('roofTile')) => {
      const v0 = pts[0];
      const v1 = pts[1];
      const v2 = pts[2];
      const e1 = new THREE.Vector3().subVectors(v1, v0);
      const e2 = new THREE.Vector3().subVectors(v2, v0);
      const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (normal.y < 0) normal.negate();

      const offset = normal.clone().multiplyScalar(thickness);
      const topPts = pts.map((p) => p.clone().add(offset));

      const positions = [];
      const uvs = [];
      const indices = [];

      const pushQuad = (a, b, c, d, uMax, vMax) => {
        const base = positions.length / 3;
        positions.push(
          a.x, a.y, a.z,
          b.x, b.y, b.z,
          c.x, c.y, c.z,
          d.x, d.y, d.z
        );
        uvs.push(0, 0, uMax, 0, uMax, vMax, 0, vMax);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      if (pts.length === 4) {
        pushQuad(topPts[0], topPts[1], topPts[2], topPts[3], uvScaleX, uvScaleY);
        pushQuad(pts[3], pts[2], pts[1], pts[0], uvScaleX, uvScaleY);
        for (let i = 0; i < 4; i++) {
          const ni = (i + 1) % 4;
          pushQuad(pts[i], pts[ni], topPts[ni], topPts[i], 1, 0.2);
        }
      } else if (pts.length === 3) {
        const base = positions.length / 3;
        positions.push(
          topPts[0].x, topPts[0].y, topPts[0].z,
          topPts[1].x, topPts[1].y, topPts[1].z,
          topPts[2].x, topPts[2].y, topPts[2].z,
          pts[2].x, pts[2].y, pts[2].z,
          pts[1].x, pts[1].y, pts[1].z,
          pts[0].x, pts[0].y, pts[0].z
        );
        uvs.push(
          0, 0,
          uvScaleX, 0,
          uvScaleX * 0.5, uvScaleY,
          uvScaleX * 0.5, uvScaleY,
          uvScaleX, 0,
          0, 0
        );
        indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
        for (let i = 0; i < 3; i++) {
          const ni = (i + 1) % 3;
          pushQuad(pts[i], pts[ni], topPts[ni], topPts[i], 1, 0.2);
        }
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = name;
      return mesh;
    };

    // 1. Połać wschodnia (frontowa)
    group.add(
      createThickSlope(
        [
          new THREE.Vector3(xEaves, yEaves, 0.0),
          new THREE.Vector3(xEaves, yEaves, zNorthEaves),
          new THREE.Vector3(0.0, yRidge, zRidgeNorth),
          new THREE.Vector3(0.0, yRidge, 0.0),
        ],
        1.25,
        1.55,
        'Połać dachowa wschodnia (karpiówka)'
      )
    );

    // 2. Połać zachodnia (ogrodowa)
    group.add(
      createThickSlope(
        [
          new THREE.Vector3(-xEaves, yEaves, zNorthEaves),
          new THREE.Vector3(-xEaves, yEaves, 0.0),
          new THREE.Vector3(0.0, yRidge, 0.0),
          new THREE.Vector3(0.0, yRidge, zRidgeNorth),
        ],
        1.25,
        1.55,
        'Połać dachowa zachodnia (karpiówka)'
      )
    );

    // 3. Połać północna (kopertowa szczytowa – dla Segmentu A odbita na południe)
    group.add(
      createThickSlope(
        [
          new THREE.Vector3(xEaves, yEaves, zNorthEaves),
          new THREE.Vector3(-xEaves, yEaves, zNorthEaves),
          new THREE.Vector3(0.0, yRidge, zRidgeNorth),
        ],
        2.3,
        1.45,
        'Połać dachowa północna (kopertowa)'
      )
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
   * Wydłużone lukarny pulpitowe (wąski front nisko przy okapie, tynkowane trójkątne policzki,
   * długi daszek z blachy na rąbek stojący ściśle przycięty do kąta połaci — brak przebić do strychu!).
   */
  buildElongatedDormers(group, yEaves, yRidge, xEaves, zNorthEaves, zRidgeNorth, isSouthTwin = false) {
    const m = this.materials;
    const hRoof = yRidge - yEaves;
    const slopeEW = hRoof / xEaves;
    const slopeN = hRoof / (zRidgeNorth - zNorthEaves);
    const roofSheetMat = isSouthTwin ? m.get('dormerSheetBrown') : m.get('dormerZincSilver');
    const cheekMat = m.get('facadePlaster');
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

      // 1. Dwa trójkątne tynkowane policzki boczne ściśle dopasowane do spadku dachu (zero wystawania w dół!)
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

      // 2. Ścianka frontowa wokół pojedynczego wąskiego okna poddaszowego
      const winW = width - 0.30;      // ~0.84 m
      const winH = frontHeight - 0.28; // ~0.87 m
      const sillY = yFrontBase + 0.13;
      const headY = sillY + winH;
      const wallT = 0.10;

      // Pas podokienny + nadproże + 2 słupki boczne ścianki frontowej
      const underSill = new THREE.Mesh(
        new THREE.BoxGeometry(wallT, 0.18, width - cheekT * 2 + 0.02),
        cheekMat
      );
      underSill.position.set(-wallT * 0.5, yFrontBase + 0.04, 0);
      dGroup.add(underSill);

      const header = new THREE.Mesh(
        new THREE.BoxGeometry(wallT, Math.max(0.08, yTopFront - headY), width - cheekT * 2 + 0.02),
        cheekMat
      );
      header.position.set(-wallT * 0.5, headY + Math.max(0.08, yTopFront - headY) * 0.5, 0);
      dGroup.add(header);

      const jambW = (width - cheekT * 2 - winW) * 0.5;
      if (jambW > 0.01) {
        for (const side of [-1, 1]) {
          const jamb = new THREE.Mesh(
            new THREE.BoxGeometry(wallT, winH, jambW + 0.02),
            cheekMat
          );
          jamb.position.set(-wallT * 0.5, sillY + winH * 0.5, side * (winW * 0.5 + jambW * 0.5));
          dGroup.add(jamb);
        }
      }

      // 3. Pojedyncze okno lukarny (ościeżnica, szyba, parapet z obróbką)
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
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, winW + 0.10), roofSheetMat);
      sill.position.set(0.02, sillY - 0.01, 0);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, winH - fT * 2, winW - fT * 2),
        m.get('windowGlass')
      );
      glass.position.set(-0.03, winMidY, 0);
      glass.userData.isGlassPane = true;
      dGroup.add(frameTop, frameBot, frameL, frameR, sill, glass);

      // 4. Wydłużony daszek pulpitowy z blachy na rąbek stojący (okap frontowy 0.18 m + boczne 0.08 m)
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

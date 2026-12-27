/**
 * src/models/SurroundingsBuilder.js
 * Otoczenie działki przy działki budowlanej (10.52 × 30.13 m), zjazd do garażu (5.00 m),
 * ogrodzenie frontowe, latarnia ogrodowa "grzybek" w narożniku NE działki, ulica frontowa,
 * słup telekomunikacyjny ŻN na chodniku (do demontażu) oraz architektoniczne linie wymiarowe 3D.
 */

import * as THREE from 'three';
import { ELEVATIONS, PLOT_SPEC, BUILDING_DIMS } from '../data/houseSpec.js?v=20261227i';
import { computeGroundRenovationLayout } from '../data/interiorGroundPlanSpec.js?v=20261227i';
import { computeBasementRenovationLayout } from '../data/interiorBasementPlanSpec.js?v=20261227i';
import { computeFirstFloorRenovationLayout } from '../data/interiorFirstFloorPlanSpec.js?v=20261227i';

export class SurroundingsBuilder {
  constructor(materials) {
    this.materials = materials;
    this.labelAnchors = [];
  }

  build(options = {}) {
    const surroundingsGroup = new THREE.Group();
    surroundingsGroup.name = 'Layer_Surroundings';

    const utilityPoleGroup = new THREE.Group();
    utilityPoleGroup.name = 'Layer_UtilityPole';

    const dimensionsGroup = new THREE.Group();
    dimensionsGroup.name = 'Layer_Dimensions';

    // Budujemy otoczenie Segmentu B (północnego – z uwzględnieniem ewentualnej przebudowy Z2/Z4)
    // oraz grupę bliźniaczą Segmentu A (południowego – zawsze stan bazowy 1966)
    const segBSurroundings = this.buildPlotHalf(false, options);
    segBSurroundings.name = 'Surroundings_SegmentB';
    surroundingsGroup.add(segBSurroundings);

    const segASurroundings = this.buildPlotHalf(true, { isRenovation: false, showDiff: false });
    segASurroundings.name = 'Surroundings_TwinSegmentA';
    surroundingsGroup.add(segASurroundings);

    // Ulica frontowa (wspólna wzdłuż frontu wschodniego X = +10.50 .. +19.50 m)
    const streetGroup = this.buildFrontowaStreet();
    surroundingsGroup.add(streetGroup);

    // Słup telekomunikacyjny ŻN na chodniku przed ogrodzeniem (do demontażu – ./słup do demontażu/)
    this.buildUtilityPole(utilityPoleGroup);

    // Linie wymiarowe 3D i koty wysokościowe (+ metryczne wymiary CAD wnętrza w trybie Przebudowy!)
    this.labelAnchors = [];
    this.buildArchitecturalDimensions(dimensionsGroup, options);

    return {
      surroundingsGroup,
      segBSurroundings,
      segASurroundings,
      utilityPoleGroup,
      dimensionsGroup,
      labelAnchors: this.labelAnchors,
    };
  }

  /**
   * Buduje działkę jednego segmentu (false = Segment B północny Z in [-10.52, 0],
   * true = Segment A południowy odbity lustrzanie Z in [0, +10.52]).
   */
  buildPlotHalf(isSouthTwin = false, options = {}) {
    const group = new THREE.Group();
    const m = this.materials;
    const signZ = isSouthTwin ? -1 : 1;
    const isReno = !isSouthTwin && Boolean(options.isRenovation);
    const showDiff = isReno && Boolean(options.showDiff);
    const matNew = (normalMat, accent = false) =>
      showDiff ? (accent ? m.get('diffNewAccent') : m.get('diffNewSolid')) : normalMat;

    // 1. Trawnik ogrodowy z wycięciem pod budynek, werandę, zjazd garażowy oraz studzienkę ZMIANY 2
    // Część zachodnia za werandą (ogród tylny: X od -19.63 do -8.20, Z od 0 do -10.52)
    const backLawn = new THREE.Mesh(
      new THREE.BoxGeometry(11.43, 0.16, 10.52),
      m.get('grass')
    );
    backLawn.position.set(-13.915, -0.08, signZ * -5.26);
    backLawn.receiveShadow = true;
    group.add(backLawn);

    // Pas boczny północny (X od -8.20 do +10.50, Z od -6.08 do -10.52 -> szer. 4.44 m)
    if (isReno) {
      // ZMIANA 2: Wycięcie w trawniku na studzienkę doświetlającą okna piwnicznego (X: -7.65..-6.05, Z: -7.15..-6.08)
      const addLawnPatch = (x1, x2, z1, z2) => {
        const sx = Math.abs(x2 - x1);
        const sz = Math.abs(z2 - z1);
        if (sx < 0.02 || sz < 0.02) return;
        const patch = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.16, sz), m.get('grass'));
        patch.position.set((x1 + x2) * 0.5, -0.08, signZ * ((z1 + z2) * 0.5));
        patch.receiveShadow = true;
        group.add(patch);
      };
      // Pas zewnętrzny za studzienką (Z: -10.52..-7.15, X: -8.20..+10.50)
      addLawnPatch(-8.20, 10.50, -10.52, -7.15);
      // Pas przy ścianie na zachód od studzienki (X: -8.20..-7.65, Z: -7.15..-6.08)
      addLawnPatch(-8.20, -7.65, -7.15, -6.08);
      // Pas przy ścianie na wschód od studzienki (X: -6.05..+10.50, Z: -7.15..-6.08)
      addLawnPatch(-6.05, 10.50, -7.15, -6.08);

      // ZMIANA 2: Studzienka doświetlająca okna piwnicznego (zagłębienie -0.68 m + murki oporowe + odwodnienie)
      const wellGroup = new THREE.Group();
      wellGroup.name = 'ZMIANA2_WindowWell';
      const wx1 = -7.65;
      const wx2 = -6.05;
      const wz1 = -7.15;
      const wz2 = -6.08;
      const wDepth = 0.72; // zagłębienie ok. 65-70 cm
      const wMat = matNew(m.get('wellConcrete'), false);

      // Dno studzienki ze żwirem i kratką odpływową
      const wellFloor = new THREE.Mesh(new THREE.BoxGeometry(wx2 - wx1, 0.10, wz2 - wz1), wMat);
      wellFloor.position.set((wx1 + wx2) * 0.5, -wDepth - 0.05, (wz1 + wz2) * 0.5);
      wellFloor.receiveShadow = true;
      const wellDrain = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.025, 0.22), matNew(m.get('steelBeam'), true));
      wellDrain.position.set((wx1 + wx2) * 0.5, -wDepth + 0.015, wz1 + 0.35);

      // 3 murki oporowe studzienki (północny, zachodni, wschodni) wystające 6 cm nad teren (ochrona przed wodą)
      const wallH = wDepth + 0.08;
      const wellNorth = new THREE.Mesh(new THREE.BoxGeometry(wx2 - wx1 + 0.24, wallH, 0.14), wMat);
      wellNorth.position.set((wx1 + wx2) * 0.5, -wDepth + wallH * 0.5, wz1 - 0.05);
      wellNorth.castShadow = true;
      wellNorth.userData.isObstacleCollider = true;

      const wellWest = new THREE.Mesh(new THREE.BoxGeometry(0.14, wallH, wz2 - wz1 + 0.08), wMat);
      wellWest.position.set(wx1 - 0.05, -wDepth + wallH * 0.5, (wz1 + wz2) * 0.5);
      wellWest.userData.isObstacleCollider = true;

      const wellEast = new THREE.Mesh(new THREE.BoxGeometry(0.14, wallH, wz2 - wz1 + 0.08), wMat);
      wellEast.position.set(wx2 + 0.05, -wDepth + wallH * 0.5, (wz1 + wz2) * 0.5);
      wellEast.userData.isObstacleCollider = true;

      wellGroup.add(wellFloor, wellDrain, wellNorth, wellWest, wellEast);
      group.add(wellGroup);
    } else {
      const sideLawn = new THREE.Mesh(
        new THREE.BoxGeometry(18.70, 0.16, 4.44),
        m.get('grass')
      );
      sideLawn.position.set(1.15, -0.08, signZ * -8.30);
      sideLawn.receiveShadow = true;
      group.add(sideLawn);
    }

    // Przedogródek przed kotłownią (w ZMIANIE 4 lekko zwężony na rzecz szerszego zjazdu do garażu!)
    const zRampSouth = isReno ? -2.50 : -2.70;
    const zRampNorth = isReno ? -5.80 : -5.60;
    const frontLawn = new THREE.Mesh(
      new THREE.BoxGeometry(5.00, 0.16, Math.abs(zRampSouth)),
      m.get('grass')
    );
    frontLawn.position.set(8.00, -0.08, signZ * (zRampSouth * 0.5));
    frontLawn.receiveShadow = true;
    group.add(frontLawn);

    // Uzupełnienie trawnika pod taras z 1955 r. (widoczne gdy weranda 1966 wyłączona)
    const veranda1955Patch = new THREE.Mesh(
      new THREE.BoxGeometry(2.70, 0.16, 6.08),
      m.get('grass')
    );
    veranda1955Patch.name = isSouthTwin ? 'Grass_Infill_1955_A' : 'Grass_Infill_1955_B';
    veranda1955Patch.position.set(-6.85, -0.08, signZ * -3.04);
    veranda1955Patch.receiveShadow = true;
    veranda1955Patch.visible = false;
    group.add(veranda1955Patch);

    // Wąski pas przedogródka przy narożniku NE obok zjazdu
    const northStripW = Math.abs(-6.08 - zRampNorth);
    if (northStripW > 0.05) {
      const northFrontStrip = new THREE.Mesh(
        new THREE.BoxGeometry(5.00, 0.16, northStripW),
        m.get('grass')
      );
      northFrontStrip.position.set(8.00, -0.08, signZ * ((zRampNorth - 6.08) * 0.5));
      northFrontStrip.receiveShadow = true;
      group.add(northFrontStrip);
    }

    // 2. ZJAZD DO GARAŻU (ZMIANA 4: poszerzony z 2,90 m do 3,30 m i wypłaszczony profil najazdu!)
    const rampW = Math.abs(zRampNorth - zRampSouth); // 2.90 m lub 3.30 m
    const rampCenterZ = (zRampNorth + zRampSouth) * 0.5; // -4.15 m
    if (isReno) {
      // Łagodniejszy (wypłaszczony) 2-odcinkowy zjazd: płaski odcinek przy bramie (1.15 m) + łagodny spadek do ulicy (4.20 m)
      const flatLen = 1.15;
      const flatApron = new THREE.Mesh(
        new THREE.BoxGeometry(flatLen, 0.14, rampW),
        matNew(m.get('asphalt'))
      );
      flatApron.position.set(5.50 + flatLen * 0.5, -0.92 - 0.05, signZ * rampCenterZ);
      flatApron.receiveShadow = true;
      group.add(flatApron);

      const slopeRun = 4.35; // sięga 0.5 m w stronę podjazdu przy bramie wjazdowej dla złagodzenia kąta
      const slopeLen = Math.hypot(slopeRun, 0.92);
      const slopeAngle = Math.atan2(0.92, slopeRun);
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen, 0.14, rampW),
        matNew(m.get('asphalt'))
      );
      rampMesh.position.set(5.50 + flatLen + slopeRun * 0.5, -0.46 - 0.05, signZ * rampCenterZ);
      rampMesh.rotation.z = slopeAngle;
      rampMesh.receiveShadow = true;
      rampMesh.name = 'ZMIANA 4: Poszerzony i wypłaszczony zjazd do garażu (3,30 m)';
      group.add(rampMesh);
    } else {
      const rampLength = Math.hypot(5.00, 0.92);
      const rampAngle = Math.atan2(0.92, 5.00); // nachylenie ok. 10.4°
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(rampLength, 0.14, rampW),
        m.get('asphalt')
      );
      rampMesh.position.set(8.00, -0.46 - 0.05, signZ * rampCenterZ);
      rampMesh.rotation.z = rampAngle;
      rampMesh.receiveShadow = true;
      rampMesh.name = 'Zjazd do garażu (5.00 m)';
      group.add(rampMesh);
    }

    // Mury oporowe boczne zjazdu do garażu
    for (const zWall of [zRampSouth, zRampNorth]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(5.00, 1.15, 0.20),
        matNew(m.get('concrete'))
      );
      wall.position.set(8.00, -0.42, signZ * zWall);
      wall.castShadow = true;
      wall.receiveShadow = true;
      wall.userData.isWallCollider = true;
      group.add(wall);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(5.04, 0.06, 0.26),
        m.get('plinthPlaster')
      );
      cap.position.set(8.00, 0.18, signZ * zWall);
      group.add(cap);
    }

    // Kratka ściekowa liniowa przed bramą garażową
    const drain = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.03, isReno ? 3.05 : 2.60),
      matNew(m.get('steelBeam'), true)
    );
    drain.position.set(5.68, -0.91, signZ * rampCenterZ);
    group.add(drain);

    // 3. Chodnik wejściowy od furtki (X = +10.50) do schodów wejściowych
    if (isReno) {
      const pathReno = new THREE.Mesh(
        new THREE.BoxGeometry(5.40, 0.04, 1.32),
        m.get('terrazzo')
      );
      pathReno.position.set(7.80, 0.02, signZ * -7.20);
      pathReno.receiveShadow = true;
      group.add(pathReno);
    } else {
      const pathFront = new THREE.Mesh(
        new THREE.BoxGeometry(8.80, 0.04, 1.25),
        m.get('terrazzo')
      );
      pathFront.position.set(6.10, 0.02, signZ * -7.35);
      pathFront.receiveShadow = true;
      group.add(pathFront);
    }

    // 4. Historyczne 3 kręgi szamba ("SZAMBO OOO" z planu sytuacyjnego 1966 r.) w przedogródku przed kotłownią
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18),
        m.get('concrete')
      );
      ring.position.set(7.20 + i * 0.95, 0.03, signZ * -1.35);
      ring.receiveShadow = true;
      ring.name = 'Krąg betonowy (SZAMBO 1966)';
      group.add(ring);
    }

    // 5. Ogrodzenie frontowe wzdłuż ulicy frontowej (X = +10.50 m) oraz ogrodzenia boczne
    this.buildFences(group, signZ, isSouthTwin);

    // 6. Latarnia ogrodowa typu "grzybek" w narożniku NE działki Segmentu B (wewnątrz ogrodzenia)
    if (!isSouthTwin) {
      this.buildGardenLamp(group);
    }

    // 7. Drzewa i krzewy w ogrodzie (Osiedle ogrodowe słynie ze starego drzewostanu)
    this.buildGardenVegetation(group, signZ);

    return group;
  }

  /**
   * Ogrodzenie frontowe (cokół betonowy + przęsła z siatki stalowej, brama wjazdowa i furtka)
   */
  buildFences(group, signZ, isSouthTwin = signZ < 0) {
    const m = this.materials;
    const xFence = 10.50;

    // Cokół pod przęsłami (poza bramą wjazdową Z in [-5.60, -2.70] i furtką Z in [-8.00, -6.70])
    const plinthSegments = [
      { z1: -0.05, z2: -2.70 },
      { z1: -5.60, z2: -6.70 },
      { z1: -8.00, z2: -10.52 },
    ];

    for (const seg of plinthSegments) {
      const len = Math.abs(seg.z2 - seg.z1);
      const midZ = (seg.z1 + seg.z2) / 2;

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.35, len),
        m.get('concrete')
      );
      plinth.position.set(xFence, 0.175, signZ * midZ);
      plinth.castShadow = true;
      plinth.userData.isObstacleCollider = true;
      group.add(plinth);

      // Przęsło ogrodzeniowe
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 1.15, len - 0.12),
        m.get('steelRailing')
      );
      panel.position.set(xFence, 0.92, signZ * midZ);
      panel.userData.isObstacleCollider = true;
      group.add(panel);
    }

    // Słupki ogrodzeniowe
    const postZs = [-0.05, -2.70, -5.60, -6.70, -8.00, -10.50];
    for (const zp of postZs) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 1.60, 10),
        m.get('steelRailing')
      );
      post.position.set(xFence, 0.80, signZ * zp);
      post.castShadow = true;
      post.userData.isObstacleCollider = true;
      group.add(post);
    }

    const segTag = isSouthTwin ? 'A' : 'B';
    const markGatePivot = (pivot, doorDef) => {
      pivot.userData.doorDef = doorDef;
      pivot.traverse((c) => {
        if (c !== pivot && c.isMesh) {
          c.userData.isInteractiveDoor = true;
        }
      });
    };

    // Dwuskrzydłowa brama wjazdowa nad zjazdem do Garażu I (Z od -2.70 do -5.60, oś Z = -4.15 m)
    const gatePairId = `front-drive-gate-${segTag}`;
    for (const [suffix, zBase, dirZLocal] of [
      ['S', -2.72, -signZ],
      ['N', -5.58, signZ],
    ]) {
      const gatePivot = new THREE.Group();
      gatePivot.position.set(xFence, 0.72, signZ * zBase);
      const gateLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 1.35, 1.38),
        m.get('steelRailing')
      );
      gateLeaf.position.z = dirZLocal * 0.69;
      gatePivot.add(gateLeaf);
      markGatePivot(gatePivot, {
        id: `${gatePairId}-${suffix}`,
        pairId: gatePairId,
        label: 'Brama wjazdowa na posesję',
        closedAngle: 0,
        openAngle: -dirZLocal * 1.50,
        initialOpen: false,
        materialType: 'metal',
      });
      group.add(gatePivot);
    }

    // Furtka wejściowa (Z od -6.70 do -8.00)
    const wicketPivot = new THREE.Group();
    wicketPivot.position.set(xFence, 0.75, signZ * -6.74);
    const wicket = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.40, 1.22),
      m.get('steelRailing')
    );
    const wicketDirZ = -signZ;
    wicket.position.z = wicketDirZ * 0.61;
    wicketPivot.add(wicket);
    markGatePivot(wicketPivot, {
      id: `front-wicket-${segTag}`,
      label: 'Furtka wejściowa',
      closedAngle: 0,
      openAngle: -wicketDirZ * 1.48,
      initialOpen: false,
      materialType: 'metal',
    });
    group.add(wicketPivot);

    // Ogrodzenie boczne i tylne ogrodu
    const northFence = new THREE.Mesh(
      new THREE.BoxGeometry(30.13, 1.50, 0.05),
      m.get('steelRailing')
    );
    northFence.position.set(-4.565, 0.75, signZ * -10.52);
    northFence.userData.isObstacleCollider = true;
    group.add(northFence);

    const westFence = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.50, 10.52),
      m.get('steelRailing')
    );
    westFence.position.set(-19.63, 0.75, signZ * -5.26);
    westFence.userData.isObstacleCollider = true;
    group.add(westFence);
  }

  /**
   * Zieleń ogrodowa (duże drzewa zostały usunięte, aby nie zasłaniać bryły budynku od strony ogrodu)
   */
  buildGardenVegetation(group, signZ) {
    // Brak wysokich drzew zasłaniających elewację ogrodową (zachodnią)
  }

  /**
   * Latarnia ogrodowa typu "grzybek" stojąca wewnątrz działki (w narożniku NE, na północ od chodnika wejściowego)
   */
  buildGardenLamp(group) {
    const m = this.materials;
    const { x, z, height } = PLOT_SPEC.GARDEN_LAMP_2026;

    const lampGroup = new THREE.Group();
    lampGroup.position.set(x, 0, z);
    lampGroup.name = 'Latarnia ogrodowa "grzybek" (narożnik NE działki)';

    // Dolna poszerzona tuleja cokołowa słupka (0..0.80 m)
    const baseSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.062, 0.80, 12),
      m.get('steelRailing')
    );
    baseSleeve.position.y = 0.40;
    baseSleeve.castShadow = true;
    baseSleeve.userData.isObstacleCollider = true;
    lampGroup.add(baseSleeve);

    // Smukły metalowy słupek główny (0.80..height-0.30 m)
    const shaftH = height - 1.10;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, shaftH, 12),
      m.get('steelRailing')
    );
    shaft.position.y = 0.80 + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.userData.isObstacleCollider = true;
    lampGroup.add(shaft);

    // Kielich oprawy pod kloszem
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.048, 0.09, 14),
      m.get('steelRailing')
    );
    collar.position.y = height - 0.28;
    lampGroup.add(collar);

    // Stożkowy mleczny klosz rozpraszający światło
    const diffuser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.088, 0.19, 16),
      m.get('ledWarmGlow')
    );
    diffuser.position.y = height - 0.15;
    lampGroup.add(diffuser);

    // Płaski metalowy daszek "grzybek"
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.11, 20),
      m.get('steelRailing')
    );
    cap.position.y = height - 0.01;
    cap.castShadow = true;
    lampGroup.add(cap);

    group.add(lampGroup);
  }

  /**
   * Ulica frontowa: chodnik z płyt betonowych, krawężnik i jezdnia asfaltowa
   */
  buildFrontowaStreet() {
    const group = new THREE.Group();
    group.name = 'Ulica frontowa';
    const m = this.materials;

    // Chodnik zachodni przy ogrodzeniu (X od +10.50 do +12.50)
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(2.00, 0.14, 26.0),
      m.get('concrete')
    );
    sidewalk.position.set(11.50, -0.05, 0);
    sidewalk.receiveShadow = true;
    group.add(sidewalk);

    // Krawężnik granitowy (X = +12.55)
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.20, 26.0),
      m.get('terrazzo')
    );
    curb.position.set(12.55, -0.04, 0);
    group.add(curb);

    // Jezdnia asfaltowa ulicy frontowej (X od +12.60 do +18.60)
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(6.00, 0.14, 26.0),
      m.get('asphalt')
    );
    road.position.set(15.60, -0.14, 0);
    road.receiveShadow = true;
    group.add(road);

    return group;
  }

  /**
   * Betonowy ażurowy słup telekomunikacyjny ŻN na chodniku przed ogrodzeniem (udokumentowany w ./słup do demontażu/)
   */
  buildUtilityPole(group) {
    const m = this.materials;
    const { x: xPole, z: zPole, height: hPole } = PLOT_SPEC.UTILITY_POLE_2026;

    // Ażurowy słup żelbetowy ŻN (dwie zbieżne podłużnice po stronie N/S z otworami przelotowymi w osi E-W)
    const halfSpanBottom = 0.115;
    const halfSpanTop = 0.068;
    const tiltAngle = Math.atan2(halfSpanBottom - halfSpanTop, hPole);
    const legLen = Math.hypot(hPole, halfSpanBottom - halfSpanTop);
    const halfSpanMid = (halfSpanBottom + halfSpanTop) * 0.5;

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, legLen, 0.055),
        m.get('concrete')
      );
      leg.position.set(xPole, hPole * 0.5, zPole + side * halfSpanMid);
      leg.rotation.x = -side * tiltAngle;
      leg.castShadow = true;
      leg.receiveShadow = true;
      leg.name = 'Słup telekomunikacyjny ŻN (chodnik poza działką)';
      leg.userData.isObstacleCollider = true;
      group.add(leg);
    }

    // Poprzeczki żelbetowe łączące podłużnice (tworzące charakterystyczne prostokątne otwory słupa ŻN)
    for (let yRung = 0.35; yRung <= hPole - 0.15; yRung += 0.56) {
      const t = yRung / hPole;
      const spanZ = 2 * (halfSpanBottom * (1 - t) + halfSpanTop * t);
      const rung = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.11, spanZ),
        m.get('concrete')
      );
      rung.position.set(xPole, yRung, zPole);
      rung.castShadow = true;
      group.add(rung);
    }

    // Skrzynka rozdzielcza telekomunikacyjna (OSDL 295) ze zwojem zapasu kabla światłowodowego na wys. ~4.0 m
    const fiberBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.28),
      m.get('windowFrame')
    );
    fiberBox.position.set(xPole + 0.14, 4.05, zPole);
    fiberBox.castShadow = true;
    group.add(fiberBox);

    const fiberCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.022, 8, 22),
      m.get('steelRailing')
    );
    fiberCoil.position.set(xPole + 0.11, 4.05, zPole);
    fiberCoil.rotation.y = Math.PI / 2;
    group.add(fiberCoil);

    // Stalowy wspornik (trójkątna rama pomocnicza po stronie północnej pod poprzecznikiem)
    const bracketTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 1.05),
      m.get('steelRailing')
    );
    bracketTop.position.set(xPole, hPole - 1.35, zPole - 0.42);
    group.add(bracketTop);

    const bStart = new THREE.Vector3(xPole, hPole - 2.05, zPole - 0.06);
    const bEnd = new THREE.Vector3(xPole, hPole - 1.35, zPole - 0.90);
    const bDir = new THREE.Vector3().subVectors(bEnd, bStart);
    const bracketBrace = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, bDir.length(), 0.045),
      m.get('steelRailing')
    );
    bracketBrace.position.addVectors(bStart, bEnd).multiplyScalar(0.5);
    bracketBrace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir.normalize());
    group.add(bracketBrace);

    // Podwójny poprzecznik stalowy z izolatorami ceramicznymi na szczycie (wzdłuż ulicy)
    for (const dx of [-0.09, 0.09]) {
      const crossArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.06, 1.45),
        m.get('steelRailing')
      );
      crossArm.position.set(xPole + dx, hPole - 0.26, zPole);
      group.add(crossArm);

      for (const iz of [-0.62, -0.38, -0.16, 0.16, 0.38, 0.62]) {
        const insulator = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.042, 0.13, 10),
          m.get('windowFrame')
        );
        insulator.position.set(xPole + dx, hPole - 0.16, zPole + iz);
        group.add(insulator);
      }
    }

    // Przewód przyłącza napowietrznego (ze słupa na chodniku do narożnika NE budynku pod okapem)
    const pStart = new THREE.Vector3(xPole - 0.08, hPole - 0.20, zPole + 0.35);
    const pEnd = new THREE.Vector3(5.48, ELEVATIONS.atticFloor + 0.05, -6.02);
    const cableDir = new THREE.Vector3().subVectors(pEnd, pStart);
    const cableLen = cableDir.length();
    const cableMid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);

    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, cableLen, 6),
      m.get('steelRailing')
    );
    cable.position.copy(cableMid);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableDir.clone().normalize());
    group.add(cable);
  }

  /**
   * Buduje linie wymiarowe 3D oraz rejestruje koty do projekcji HTML 2D w Viewer.js
   * (w trybie Przebudowy dodaje także dokładne metryczne wymiary CAD na podłodze kuchni, WC i wiatrołapu!).
   */
  buildArchitecturalDimensions(group, options = {}) {
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.85,
    });
    const cadInteriorLineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });

    const createDimensionBadge = (text, bgColor = 'rgba(15, 23, 42, 0.88)', borderColor = '#38bdf8', textColor = '#e0f2fe') => {
      if (typeof document === 'undefined') return null;
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 72;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = 14;
      ctx.fillStyle = bgColor;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r + 6, 8);
      ctx.lineTo(canvas.width - r - 6, 8);
      ctx.quadraticCurveTo(canvas.width - 6, 8, canvas.width - 6, r + 8);
      ctx.lineTo(canvas.width - 6, canvas.height - r - 8);
      ctx.quadraticCurveTo(canvas.width - 6, canvas.height - 8, canvas.width - r - 6, canvas.height - 8);
      ctx.lineTo(r + 6, canvas.height - 8);
      ctx.quadraticCurveTo(6, canvas.height - 8, 6, canvas.height - r - 8);
      ctx.lineTo(6, r + 8);
      ctx.quadraticCurveTo(6, 8, r + 6, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.62, 0.175, 1);
      sprite.renderOrder = 25;
      return sprite;
    };

    const addDimensionLine = (p1, p2, labelText, category = 'dim', customMat = lineMat, tickSize = 0.25, showBadge = false) => {
      const pts = [p1, p2];
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geom, customMat);
      group.add(line);

      // Krótkie kreski ograniczające (tick marks)
      const tickH = new THREE.Vector3(0, tickSize, 0);
      for (const p of [p1, p2]) {
        const tGeom = new THREE.BufferGeometry().setFromPoints([
          p.clone().sub(tickH),
          p.clone().add(tickH),
        ]);
        group.add(new THREE.Line(tGeom, customMat));
      }

      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      if (showBadge) {
        const badge = createDimensionBadge(labelText);
        if (badge) {
          badge.position.set(mid.x, mid.y + 0.14, mid.z);
          group.add(badge);
        }
      }
      this.labelAnchors.push({
        position: mid,
        text: labelText,
        category,
      });
    };

    // Metryczne linie wymiarowe CAD wnętrza parteru i piwnicy (widoczne w trybie Przebudowy po włączeniu „Wymiary 3D”)
    if (options.isRenovation) {
      const cadGround = computeGroundRenovationLayout();
      for (const dim of cadGround.dimensions3D) {
        addDimensionLine(
          new THREE.Vector3(...dim.p1),
          new THREE.Vector3(...dim.p2),
          dim.label,
          'dim',
          cadInteriorLineMat,
          0.08,
          true
        );
      }
      const cadBsm = computeBasementRenovationLayout(options.basementDropM ?? 0.40);
      for (const dim of cadBsm.dimensions3D) {
        addDimensionLine(
          new THREE.Vector3(...dim.p1),
          new THREE.Vector3(...dim.p2),
          dim.label,
          'dim',
          cadInteriorLineMat,
          0.08,
          true
        );
      }
      const cadF1 = computeFirstFloorRenovationLayout();
      for (const dim of cadF1.dimensions3D) {
        addDimensionLine(
          new THREE.Vector3(...dim.p1),
          new THREE.Vector3(...dim.p2),
          dim.label,
          'dim',
          cadInteriorLineMat,
          0.08,
          true
        );
      }
    }

    // 1. Głębokość bryły głównej: 11.00 m (X od -5.50 do +5.50 przy Z = -6.65)
    addDimensionLine(
      new THREE.Vector3(-5.50, 0.15, -6.65),
      new THREE.Vector3(5.50, 0.15, -6.65),
      '11.00 m (Bryła główna)'
    );

    // 2. Głębokość werandy ogrodowej: 2.70 m (X od -8.20 do -5.50 przy Z = -6.65)
    addDimensionLine(
      new THREE.Vector3(-8.20, 0.15, -6.65),
      new THREE.Vector3(-5.50, 0.15, -6.65),
      '2.70 m (Weranda 1966)'
    );

    // 3. Łączna głębokość zabudowy: 13.70 m (X od -8.20 do +5.50 przy Z = -7.30)
    addDimensionLine(
      new THREE.Vector3(-8.20, 0.15, -7.30),
      new THREE.Vector3(5.50, 0.15, -7.30),
      '13.70 m (Całkowita głęb. zabudowy)'
    );

    // 4. Przedogródek / Zjazd do garażu: 5.00 m (X od +5.50 do +10.50 przy Z = -6.65)
    addDimensionLine(
      new THREE.Vector3(5.50, 0.15, -6.65),
      new THREE.Vector3(10.50, 0.15, -6.65),
      '5.00 m (Przedogródek / Zjazd)'
    );

    // 5. Szerokość jednego segmentu: 6.08 m (Z od 0.00 do -6.08 przy X = +6.10)
    addDimensionLine(
      new THREE.Vector3(6.10, 0.15, 0.00),
      new THREE.Vector3(6.10, 0.15, -6.08),
      '6.08 m (Szer. segmentu B)'
    );

    // 6. Szerokość działki: 10.52 m (Z od 0.00 do -10.52 przy X = +10.85)
    addDimensionLine(
      new THREE.Vector3(10.85, 0.15, 0.00),
      new THREE.Vector3(10.85, 0.15, -10.52),
      '10.52 m (Front działki)'
    );

    // 7. Pionowa oś rzędnych wysokościowych przy narożniku NE (X = +5.95, Z = -6.35)
    addDimensionLine(
      new THREE.Vector3(5.95, ELEVATIONS.basementFloor, -6.35),
      new THREE.Vector3(5.95, ELEVATIONS.roofRidge, -6.35),
      `H = ${ELEVATIONS.roofRidge.toFixed(2)} m (Kalenica)`,
      'elev'
    );

    const elevMarkers = [
      { y: ELEVATIONS.basementFloor, label: '-0.92 m Piwnica / Garaż' },
      { y: ELEVATIONS.groundFloor, label: '±0.00 (+1.60 m) Parter' },
      { y: ELEVATIONS.firstFloor, label: '+4.70 m I Piętro (Strop Kleina)' },
      { y: ELEVATIONS.atticFloor, label: '+7.55 m Strych / Gzyms' },
    ];

    for (const em of elevMarkers) {
      this.labelAnchors.push({
        position: new THREE.Vector3(6.15, em.y, -6.35),
        text: em.label,
        category: 'elev',
      });
    }
  }
}

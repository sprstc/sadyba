/**
 * ============================================================================
 * src/models/FoundationBuilder.js
 * Konstruktor podziemia, ław fundamentowych (bankietów), garaży, cokołu
 * zewnętrznego (+1.60 m), żelbetowych schodów piwnicznych oraz kotłowni.
 * ============================================================================
 */

import * as THREE from 'three';
import { ELEVATIONS, WALL_THICKNESS, BUILDING_DIMS } from '../data/houseSpec.js?v=20261227h';
import { InteriorDesignBuilder } from './InteriorDesignBuilder.js?v=20261227h';
import { computeBasementRenovationLayout } from '../data/interiorBasementPlanSpec.js?v=20261227h';

export class FoundationBuilder {
  constructor(materialsManager) {
    this.materialsManager = materialsManager;
    this.mats = materialsManager.materials;
    this.interiorDesign = new InteriorDesignBuilder(materialsManager);
  }

  /**
   * Buduje kompletny zespół podziemia i fundamentów dla jednego segmentu.
   * @param {Object} options - { includeVeranda1966: boolean, isRenovation?: boolean, showDiff?: boolean, basementDropM?: number }
   * @returns {{ basementGroup: THREE.Group, interiorsGroup: THREE.Group, walkables: THREE.Object3D[] }}
   */
  build(options = { includeVeranda1966: true }) {
    const isReno = Boolean(options.isRenovation);
    const showDiff = Boolean(options.showDiff && isReno);
    const dropM = isReno ? (options.basementDropM ?? 0.40) : 0;
    const bsmCad = isReno ? computeBasementRenovationLayout(dropM) : null;

    const basementGroup = new THREE.Group();
    basementGroup.name = 'Layer_Basement';

    const interiorsGroup = new THREE.Group();
    interiorsGroup.name = 'Layer_Basement_Interiors';

    const walkables = [];

    const yFootBottom = ELEVATIONS.FOUNDATION_BOTTOM; // -1.55 m
    const yFloor = ELEVATIONS.BASEMENT_FLOOR;         // -0.92 m
    const yLower = yFloor - dropM;                    // -1.32 m w wariancie Przebudowa (ZMIANA 1: -40 cm)
    const yCeil = ELEVATIONS.BASEMENT_CEILING;        // +1.30 m
    const footH = yFloor - yFootBottom;               // 0.63 m

    const xFront = BUILDING_DIMS.X_FRONT_FACE;        // +5.50 m
    const xMainRear = BUILDING_DIMS.X_MAIN_REAR_FACE; // -5.50 m
    const xVeranda = BUILDING_DIMS.X_VERANDA_FACE;    // -8.20 m
    const xWestEnd = options.includeVeranda1966 ? xVeranda : xMainRear;

    const zSouth = BUILDING_DIMS.Z_PARTY_AXIS;        // 0.00 m
    const zNorth = BUILDING_DIMS.Z_NORTH_FACE;        // -6.08 m
    const tExt = WALL_THICKNESS.BASEMENT_EXT;         // 0.51 m

    const matNew = (normalMat, accent = false) =>
      showDiff ? (accent ? this.mats.diffNewAccent : this.mats.diffNewSolid) : normalMat;

    const addDemolishGhost = (sx, sy, sz, x, y, z, name = 'Wyburzenie') => {
      if (!showDiff) return;
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, this.mats.diffDemolish);
      mesh.position.set(x, y, z);
      mesh.name = `DIFF_Demolish_${name}`;
      mesh.userData.isDiffGhost = true;
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.78 })
      );
      mesh.add(edges);
      basementGroup.add(mesh);
    };

    // 1. Ławy fundamentowe (bankiety z betonu Rw=110 wg str. 10-11 obl. stat. 1955)
    // W wariancie Przebudowa (ZMIANA 1) ławy pod obniżoną strefą zachodnią są podbite pod nową posadzkę yLower!
    const footingsGroup = new THREE.Group();
    footingsGroup.name = 'Footings_1955';

    const addFooting = (x1, z1, x2, z2, width, yTopCustom = null) => {
      const lenX = Math.abs(x2 - x1);
      const lenZ = Math.abs(z2 - z1);
      const isAlongX = lenX >= lenZ;
      const sx = isAlongX ? lenX + width : width;
      const sz = isAlongX ? width : lenZ + width;
      const yTop = yTopCustom !== null ? yTopCustom : yFloor;
      const h = yTopCustom !== null ? 0.45 : footH;
      const yBot = yTop - h;
      const geo = new THREE.BoxGeometry(sx, h, sz);
      const mesh = new THREE.Mesh(geo, this.mats.foundationConcrete);
      mesh.position.set((x1 + x2) * 0.5, yBot + h * 0.5, (z1 + z2) * 0.5);
      mesh.receiveShadow = true;
      footingsGroup.add(mesh);
    };

    if (isReno) {
      const yTopEast = yFloor - 0.14;
      const yTopWest = yLower - 0.14;
      // Strefa wschodnia (garaż – oryginalny poziom posadzki)
      addFooting(xFront - 0.25, zSouth, xFront - 0.25, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_EXT, yTopEast);
      addFooting(-1.05, zNorth + 0.25, xFront, zNorth + 0.25, WALL_THICKNESS.FOUNDATION_FOOTING_INT, yTopEast);
      addFooting(-1.05, zSouth - 0.45, xFront, zSouth - 0.45, WALL_THICKNESS.FOUNDATION_CHIMNEY, yTopEast);
      // Strefa zachodnia podbita pod obniżoną posadzkę yLower (ZMIANA 1 – zero wystawania ław ponad podłogę!)
      addFooting(-1.05, zSouth, -1.05, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_INT, yTopWest);
      addFooting(xWestEnd + 0.25, zSouth, xWestEnd + 0.25, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_EXT, yTopWest);
      addFooting(xWestEnd, zNorth + 0.25, -1.05, zNorth + 0.25, WALL_THICKNESS.FOUNDATION_FOOTING_INT, yTopWest);
      addFooting(xWestEnd, zSouth - 0.45, -1.05, zSouth - 0.45, WALL_THICKNESS.FOUNDATION_CHIMNEY, yTopWest);
    } else {
      // Obwód ław zewnętrznych (szer. 69-85 cm) i ława kominowa (145 cm wg str. 11 obl. 1955)
      addFooting(xFront - 0.25, zSouth, xFront - 0.25, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_EXT);
      addFooting(xWestEnd + 0.25, zSouth, xWestEnd + 0.25, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_EXT);
      addFooting(xWestEnd, zNorth + 0.25, xFront, zNorth + 0.25, WALL_THICKNESS.FOUNDATION_FOOTING_INT);
      addFooting(xWestEnd, zSouth - 0.45, xFront, zSouth - 0.45, WALL_THICKNESS.FOUNDATION_CHIMNEY);
      addFooting(-1.05, zSouth, -1.05, zNorth, WALL_THICKNESS.FOUNDATION_FOOTING_INT);
    }
    basementGroup.add(footingsGroup);

    // 2. Posadzka podziemia (w wariancie Przebudowa część zachodnia obniżona o dropM = -40 cm – ZMIANA 1!)
    if (isReno) {
      // Część wschodnia (Garaż + strefa techniczna P.C.): oryginalna rzędna Y = -0.92 m
      const eastDepth = xFront - -1.05;
      const eastFloor = new THREE.Mesh(
        new THREE.BoxGeometry(eastDepth, 0.14, BUILDING_DIMS.SEGMENT_WIDTH),
        this.mats.basementFloor
      );
      eastFloor.position.set((xFront - 1.05) * 0.5, yFloor - 0.07, -BUILDING_DIMS.SEGMENT_WIDTH * 0.5);
      eastFloor.receiveShadow = true;
      eastFloor.userData.isFloorSlab = true;
      basementGroup.add(eastFloor);
      walkables.push(eastFloor);

      // ZMIANA 1: Część pod salonem (X od -5.50 do -1.05 m) obniżona do yLower (-1.32 m)
      // Podział posadzki na rozłączne prostokąty (zero Z-fightingu między matą siłowni a płytkami WC SW!)
      const bWc = bsmCad.wc;
      const bGym = bsmCad.gym;
      const addSubFloor = (x1, x2, z1, z2, mat, name) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, 0.14, z2 - z1), mat);
        mesh.position.set((x1 + x2) * 0.5, yLower - 0.07, (z1 + z2) * 0.5);
        mesh.receiveShadow = true;
        mesh.userData.isFloorSlab = true;
        mesh.name = name;
        basementGroup.add(mesh);
        walkables.push(mesh);
      };
      // Mata siłowni (część wschodnia obok WC + cała strefa północna przed WC)
      addSubFloor(bWc.eastOuterX, -1.05, bWc.northOuterZ, zSouth, matNew(this.mats.gymMatDark), 'ZMIANA 1: Posadzka siłowni (strefa wsch.)');
      addSubFloor(xMainRear, -1.05, zNorth, bWc.northOuterZ, matNew(this.mats.gymMatDark), 'ZMIANA 1: Posadzka siłowni (strefa płn.)');
      // Posadzka WC piwnicznego w narożniku SW (gorseciki, dokładnie w obrysie WC 165×119 cm!)
      addSubFloor(xMainRear, bWc.eastOuterX, bWc.northOuterZ, zSouth, matNew(this.mats.gorsecikiTile), 'ZMIANA 1.1: Posadzka WC piwnicznego (SW)');

      // ZMIANA 1: Część pod werandą (gabinet, X od -8.20 do -5.50 m) również obniżona do yLower
      const officeDepth = Math.abs(xMainRear - xVeranda);
      const officeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(officeDepth, 0.14, BUILDING_DIMS.SEGMENT_WIDTH - 0.16),
        matNew(this.mats.modernOakFloor)
      );
      officeFloor.position.set((xMainRear + xVeranda) * 0.5, yLower - 0.07, -BUILDING_DIMS.SEGMENT_WIDTH * 0.5);
      officeFloor.receiveShadow = true;
      officeFloor.userData.isFloorSlab = true;
      officeFloor.name = 'ZMIANA 1: Obniżona posadzka gabinetu pod werandą';
      basementGroup.add(officeFloor);
      walkables.push(officeFloor);

      // Zejście z garażu (-0.92 m) przez drzwi przesuwne PR 90/210 na obniżoną siłownię (-1.32 m) wg CAD:
      // 1) Górny podest na poziomie garażu (X: -1.89..-1.19, Z: -5.57..-4.53)
      // 2) Stopień pośredni -20 cm (X: -2.19..-1.89, zlicowany z zachodnią krawędzią regału na hantle!)
      const land = bGym.entryLanding;
      const landMesh = new THREE.Mesh(
        new THREE.BoxGeometry(land.sx, dropM, land.sz),
        matNew(this.mats.terrazzo, true)
      );
      landMesh.position.set(land.cx, yLower + dropM * 0.5, land.cz);
      landMesh.castShadow = true;
      landMesh.receiveShadow = true;
      basementGroup.add(landMesh);
      walkables.push(landMesh);

      const midSt = bGym.entryMidStep;
      const midH = dropM * 0.5;
      const midMesh = new THREE.Mesh(
        new THREE.BoxGeometry(midSt.sx, midH, midSt.sz),
        matNew(this.mats.terrazzo, true)
      );
      midMesh.position.set(midSt.cx, yLower + midH * 0.5, midSt.cz);
      midMesh.castShadow = true;
      midMesh.receiveShadow = true;
      basementGroup.add(midMesh);
      walkables.push(midMesh);

      // W trybie Diff: półprzezroczysta płaszczyzna czerwona na oryginalnym poziomie -0.92 m
      addDemolishGhost(
        Math.abs(-1.05 - xVeranda) - 0.3,
        0.04,
        BUILDING_DIMS.SEGMENT_WIDTH - 1.1,
        (-1.05 + xVeranda) * 0.5,
        yFloor - 0.02,
        -BUILDING_DIMS.SEGMENT_WIDTH * 0.5,
        'StaraPosadzkaZ1'
      );
    } else {
      const mainDepth = xFront - xMainRear;
      const floorGeo = new THREE.BoxGeometry(mainDepth, 0.14, BUILDING_DIMS.SEGMENT_WIDTH);
      const floorMesh = new THREE.Mesh(floorGeo, this.mats.basementFloor);
      floorMesh.position.set((xFront + xMainRear) * 0.5, yFloor - 0.07, -BUILDING_DIMS.SEGMENT_WIDTH * 0.5);
      floorMesh.receiveShadow = true;
      floorMesh.userData.isFloorSlab = true;
      basementGroup.add(floorMesh);
      walkables.push(floorMesh);

      // Posadzka wykończona w pomieszczeniu użytkowym pod werandą (12,48 m²: X od -8.20 do -5.50 m)
      if (options.includeVeranda1966) {
        const verandaSubDepth = Math.abs(xMainRear - xVeranda);
        const verandaSubFloorGeo = new THREE.BoxGeometry(verandaSubDepth, 0.15, BUILDING_DIMS.SEGMENT_WIDTH - 0.50);
        const verandaSubFloorMesh = new THREE.Mesh(verandaSubFloorGeo, this.mats.terrazzo);
        verandaSubFloorMesh.position.set(
          (xMainRear + xVeranda) * 0.5,
          yFloor - 0.06,
          -BUILDING_DIMS.SEGMENT_WIDTH * 0.5
        );
        verandaSubFloorMesh.receiveShadow = true;
        verandaSubFloorMesh.userData.isFloorSlab = true;
        verandaSubFloorMesh.name = 'Posadzka pomieszczenia użytkowego pod werandą (12,48 m²)';
        basementGroup.add(verandaSubFloorMesh);
        walkables.push(verandaSubFloorMesh);
      }
    }

    // 3. Zewnętrzna ściana WSCHODNIA (od ulicy frontowej, X = +5.50 m, grub. 51 cm)
    // ZMIANA 4: Poszerzenie bramy garażowej z 210×200 cm (Z: -5.20..-3.10) do 250×210 cm (Z: -5.40..-2.90)!
    const garageCMin = isReno ? -5.40 : -5.20;
    const garageCMax = isReno ? -2.90 : -3.10;
    const garageH = isReno ? 2.10 : 2.00;
    this._buildWallWithOpenings(basementGroup, {
      axis: 'Z',
      fixedCoord: xFront - tExt * 0.5,
      thickness: tExt,
      start: zNorth,
      end: zSouth,
      yBottom: yFloor,
      yTop: yCeil,
      material: this.mats.plinthPlaster,
      openings: [
        {
          cMin: garageCMin,
          cMax: garageCMax,
          yMin: yFloor,
          yMax: yFloor + garageH,
          type: 'garageDoor',
          label: isReno ? 'Brama garażowa 250×210 (ZMIANA 4)' : 'Brama Garażu I (podjazd)',
          id: 'bsm-garage-main',
          isNew: isReno,
          showDiff,
        },
        // Okno kotłowni / strefy technicznej 1.00 x 0.60 m (bez zmian)
        { cMin: -1.95, cMax: -0.95, yMin: yFloor + 1.32, yMax: yFloor + 1.92, type: 'basementWin' },
      ],
    });

    if (isReno) {
      // W Diff zaznacz wycinane ościeża boczne poszerzenia bramy (po 20 cm z każdej strony)
      addDemolishGhost(tExt + 0.04, garageH, 0.20, xFront - tExt * 0.5, yFloor + garageH * 0.5, -5.30, 'PoszerzenieBramyN');
      addDemolishGhost(tExt + 0.04, garageH, 0.20, xFront - tExt * 0.5, yFloor + garageH * 0.5, -3.00, 'PoszerzenieBramyS');
    }

    // Nadproże stalowe nad wjazdem do garażu
    const lintelLen = isReno ? 2.95 : 2.50;
    const lintelGeo = new THREE.BoxGeometry(0.24, 0.16, lintelLen);
    const lintelMesh = new THREE.Mesh(lintelGeo, matNew(this.mats.steelBeamINP, true));
    lintelMesh.position.set(xFront - tExt * 0.5, yFloor + garageH + 0.08, -4.15);
    basementGroup.add(lintelMesh);

    // 4. Zewnętrzna ściana PÓŁNOCNA (od wejścia, Z = -6.08 m, grub. 51 cm)
    // W wariancie Przebudowa (1:1 wg CAD):
    // - okno gabinetu ZMIANA 2: 120×150 cm, hp 60 cm nad yLower,
    // - okno siłowni IST: 80×60 cm, hp 124 cm nad yLower,
    // - strefa garażu (X > -1.05 m) bez zmian (poza zakresem opracowania).
    const northOpenings = isReno
      ? [
          {
            cMin: bsmCad.office.northWindow.cMin,
            cMax: bsmCad.office.northWindow.cMax,
            yMin: bsmCad.office.northWindow.yMin,
            yMax: bsmCad.office.northWindow.yMax,
            type: 'basementWinLarge',
            isNew: true,
            showDiff,
          },
          {
            cMin: bsmCad.gym.northWindow.cMin,
            cMax: bsmCad.gym.northWindow.cMax,
            yMin: bsmCad.gym.northWindow.yMin,
            yMax: bsmCad.gym.northWindow.yMax,
            type: 'basementWin',
          },
          { cMin: 0.10, cMax: 0.95, yMin: yFloor + 1.32, yMax: yFloor + 1.92, type: 'basementWin' },
        ]
      : [
          { cMin: -3.70, cMax: -2.80, yMin: yFloor + 1.32, yMax: yFloor + 1.92, type: 'basementWin' },
          { cMin: 0.10, cMax: 0.95, yMin: yFloor + 1.32, yMax: yFloor + 1.92, type: 'basementWin' },
        ];
    this._buildWallWithOpenings(basementGroup, {
      axis: 'X',
      fixedCoord: zNorth + tExt * 0.5,
      thickness: tExt,
      start: xWestEnd,
      end: xFront - tExt,
      yBottom: isReno ? yLower : yFloor,
      yTop: yCeil,
      material: this.mats.plinthPlaster,
      openings: northOpenings,
    });

    // 5. Ściana POŁUDNIOWA (dylatacyjna / kominowa, Z = 0.00 m, grub. 51 cm)
    this._buildWallWithOpenings(basementGroup, {
      axis: 'X',
      fixedCoord: zSouth - tExt * 0.5,
      thickness: tExt,
      start: xWestEnd,
      end: xFront - tExt,
      yBottom: isReno ? yLower : yFloor,
      yTop: yCeil,
      material: this.mats.basementWall,
      openings: [],
    });

    // 6. Zewnętrzna ściana ZACHODNIA (od ogrodu) i POMIESZCZENIE POD WERANDĄ
    if (options.includeVeranda1966) {
      const westWins = isReno
        ? [
            { ...bsmCad.office.westWindowNorth, type: 'basementWin' },
            { ...bsmCad.office.westWindowSouth, type: 'basementWin' },
          ]
        : [
            { cMin: -4.26, cMax: -3.36, yMin: yFloor + 1.25, yMax: yFloor + 1.85, type: 'basementWin' },
            { cMin: -2.20, cMax: -1.30, yMin: yFloor + 1.25, yMax: yFloor + 1.85, type: 'basementWin' },
          ];
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: xVeranda + 0.14,
        thickness: 0.28,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: isReno ? yLower : yFloor,
        yTop: yCeil,
        material: this.mats.plinthPlaster,
        openings: westWins,
      });

      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: xVeranda + 0.29,
        thickness: 0.02,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: isReno ? yLower : yFloor,
        yTop: yCeil,
        material: isReno ? this.mats.darkOfficeWall : this.mats.interiorWall,
        openings: westWins.map((w) => ({ ...w, type: 'openArch' })),
      });

      // Ściana między częścią pod salonem a gabinetem pod werandą (X = -5.50 m)
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: xMainRear + 0.19,
        thickness: 0.38,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: isReno ? yLower : yFloor,
        yTop: yCeil,
        material: this.mats.interiorWall,
        openings: isReno
          ? [
              // ZMIANA 6 (1:1 wg CAD): drzwi 85×206 do gabinetu wyrównane z licem zewn. ścianki WC (-1.80 m),
              // zawias od południa (hingeEnd: 'max'), otwierane czysto do wnętrza gabinetu (-X)!
              {
                cMin: bsmCad.office.doorZMin,
                cMax: bsmCad.office.doorZMax,
                yMin: yLower,
                yMax: yLower + 2.06,
                type: 'singleDoor',
                label: 'Drzwi gabinetu 85×206',
                id: 'bsm-veranda-workroom',
                hingeEnd: 'max',
                openAngle: 1.45,
                initialOpen: true,
                isNew: true,
                showDiff,
              },
            ]
          : [
              { cMin: -4.28, cMax: -2.98, yMin: yFloor, yMax: yFloor + 2.00, type: 'usableRoomDoor', label: 'Drzwi pracowni pod werandą', id: 'bsm-veranda-workroom' },
            ],
      });

      if (isReno) {
        // Ciemne biuro z LED-ami budowane jest kompleksowo w InteriorDesignBuilder.buildBasementInteriors()
      } else {
        this._buildVerandaUsableRoomInterior(interiorsGroup, yFloor);
      }
    } else {
      // Wariant 1955: ściana zachodnia na X = -5.50 m
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: xMainRear + tExt * 0.5,
        thickness: tExt,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.plinthPlaster,
        openings: [
          { cMin: -4.50, cMax: -3.70, yMin: yFloor + 1.32, yMax: yFloor + 1.92, type: 'basementWin' },
        ],
      });
    }

    // 7. Wewnętrzne ściany podziemia
    if (isReno) {
      // a) Ściana środkowa nośna (X = -1.05 m) z nowymi drzwiami przesuwnymi PR 90×210 między garażem a siłownią (ZMIANA 6)
      //    Skrzydło przesuwa się na południe (+Z) w kieszeń za regałem na hantle (60×104)!
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: -1.05,
        thickness: 0.28,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: yLower,
        yTop: yCeil,
        material: this.mats.interiorWall,
        openings: [
          {
            cMin: bsmCad.gym.entryDoorZMin,
            cMax: bsmCad.gym.entryDoorZMax,
            yMin: yFloor,
            yMax: Math.min(yCeil - 0.04, yFloor + 2.10),
            type: 'slidingDoor',
            label: 'Drzwi przesuwne Garaż ↔ Siłownia (PR 90×210)',
            id: 'bsm-garages-between',
            slideAxis: 'z',
            slideDistance: 0.94,
            railOffsetX: -0.19, // prowadnica po stronie siłowni (X = -1.24 m), chowa się za regałem na hantle!
            initialOpen: true,
            isNew: true,
            showDiff,
          },
        ],
      });

      // Wyburzone stare ściany kotłowni i schowka (duchy Diff!)
      addDemolishGhost(3.98, yCeil - yFloor, 0.25, 3.01, (yFloor + yCeil) * 0.5, -2.55, 'StaraScianaKotlowni');
      addDemolishGhost(0.22, yCeil - yFloor, 2.04, 1.02, (yFloor + yCeil) * 0.5, -1.53, 'StaraScianaKotlowniZach');
      addDemolishGhost(0.12, yCeil - yFloor, 1.50, 0.05, (yFloor + yCeil) * 0.5, -1.90, 'StarySchowek');

      // b) ZMIANA 5: Zamknięta strefa techniczna (P.C. + piec gazowy) wzdłuż ściany południowej (Z = -1.45 m, X: 1.05..4.99)
      this._buildWallWithOpenings(basementGroup, {
        axis: 'X',
        fixedCoord: -1.45,
        thickness: 0.12,
        start: 1.05,
        end: xFront - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: matNew(this.mats.gkDrywall),
        openings: [
          { cMin: 2.30, cMax: 3.20, yMin: yFloor, yMax: yFloor + 2.05, type: 'singleDoor', label: 'Drzwi strefy technicznej P.C.', id: 'bsm-tech-door', openAngle: 1.45, initialOpen: false, isNew: true, showDiff },
        ],
      });
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: 1.05,
        thickness: 0.12,
        start: -1.45,
        end: zSouth - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: matNew(this.mats.gkDrywall),
        openings: [],
      });

      // c) ZMIANA 6: Nowa ścianka przy klatce schodowej (Z = -2.65 m, X: -0.95..+1.05) z otwartym wyjściem na garaż
      this._buildWallWithOpenings(basementGroup, {
        axis: 'X',
        fixedCoord: -2.65,
        thickness: 0.12,
        start: -0.95,
        end: 1.05,
        yBottom: yFloor,
        yTop: yCeil,
        material: matNew(this.mats.gkDrywall),
        openings: [
          { cMin: -0.88, cMax: 0.02, yMin: yFloor, yMax: yFloor + 2.06, type: 'singleDoor', label: 'Drzwi schodów piwnicznych', id: 'bsm-stairs-garage', openAngle: 1.45, initialOpen: false, isNew: true, showDiff },
        ],
      });

      // d) ZMIANA 1.1 (1:1 wg CAD): Wydzielenie WC w narożniku SW siłowni (165 × 119 cm w świetle, ścianki GK 10 cm!)
      const bWc = bsmCad.wc;
      this._buildWallWithOpenings(basementGroup, {
        axis: 'X',
        fixedCoord: bWc.northWallCenterZ,
        thickness: 0.10,
        start: bsmCad.anchors.xGymWestIn,
        end: bWc.eastOuterX,
        yBottom: yLower,
        yTop: yCeil,
        material: matNew(this.mats.gkDrywall),
        openings: [
          {
            cMin: bWc.doorXMin,
            cMax: bWc.doorXMax,
            yMin: yLower,
            yMax: yLower + 2.06,
            type: 'singleDoor',
            label: 'Drzwi WC piwnicznego (80×206, SW)',
            id: 'bsm-wc-door',
            hingeEnd: 'max', // zawias od wschodu (-3.59 m), otwierane na zewnątrz (-Z) do siłowni!
            openAngle: -1.45,
            initialOpen: false,
            isNew: true,
            showDiff,
          },
        ],
      });
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: bWc.eastWallCenterX,
        thickness: 0.10,
        start: bWc.northOuterZ,
        end: zSouth - tExt,
        yBottom: yLower,
        yTop: yCeil,
        material: matNew(this.mats.gkDrywall),
        openings: [],
      });

      // ZMIANA 3: Nowe schody piwniczne 4-zabiegowe
      const stairsGroup = this._buildRenovatedBasementStairs(yFloor, ELEVATIONS.GROUND_FLOOR, matNew);
      basementGroup.add(stairsGroup);
      walkables.push(...stairsGroup.children);

      // Kompleksowe wyposażenie przebudowanej piwnicy (1:1 wg CAD w strefie siłowni, WC SW i ciemnego biura;
      // strefa wschodnia garażu / P.C. poza zakresem opracowania pozostawiona bez zmian!)
      this.interiorDesign.buildBasementInteriors(interiorsGroup, yFloor, yLower, dropM);
    } else {
      // STAN ISTNIEJĄCY (1966 / 1955)
      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: -1.05,
        thickness: 0.28,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.basementWall,
        openings: [
          { cMin: -4.75, cMax: -3.15, yMin: yFloor, yMax: yFloor + 2.00, type: 'doubleDoor', label: 'Wrota między garażami', id: 'bsm-garages-between' },
        ],
      });

      this._buildWallWithOpenings(basementGroup, {
        axis: 'X',
        fixedCoord: -2.55,
        thickness: 0.25,
        start: 1.02,
        end: xFront - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.basementWall,
        openings: [],
      });

      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: 1.02,
        thickness: 0.22,
        start: -2.55,
        end: zSouth - tExt,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.basementWall,
        openings: [
          { cMin: -2.35, cMax: -1.55, yMin: yFloor, yMax: yFloor + 2.00, type: 'singleDoor', label: 'Drzwi kotłowni', id: 'bsm-boiler-door' },
        ],
      });

      this._buildWallWithOpenings(basementGroup, {
        axis: 'Z',
        fixedCoord: 0.05,
        thickness: 0.12,
        start: -2.65,
        end: -1.15,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.basementWall,
        openings: [
          { cMin: -2.10, cMax: -1.30, yMin: yFloor, yMax: yFloor + 1.85, type: 'singleDoor', label: 'Drzwi schowka pod schodami', id: 'bsm-storage-door' },
        ],
      });

      this._buildWallWithOpenings(basementGroup, {
        axis: 'X',
        fixedCoord: -2.65,
        thickness: 0.16,
        start: -0.95,
        end: 1.02,
        yBottom: yFloor,
        yTop: yCeil,
        material: this.mats.basementWall,
        openings: [
          { cMin: -0.88, cMax: -0.08, yMin: yFloor, yMax: yFloor + 2.00, type: 'singleDoor', label: 'Drzwi piwniczne do garażu', id: 'bsm-stairs-garage' },
          { cMin: 0.14,  cMax: 0.92,  yMin: yFloor, yMax: yFloor + 2.00, type: 'openArch' },
        ],
      });

      const stairsGroup = this._buildBasementStairs(yFloor, ELEVATIONS.GROUND_FLOOR);
      basementGroup.add(stairsGroup);
      walkables.push(...stairsGroup.children);

      this._buildBoilerRoomEquipment(interiorsGroup, yFloor);
    }

    // 9. Gzyms cokołowy zewnętrzny (na rzędnej parteru Y = +1.60 m)
    this._buildPlinthWaterTable(basementGroup, xFront, xWestEnd, zNorth, zSouth);

    return { basementGroup, interiorsGroup, walkables };
  }

  /**
   * Uniwersalny generator ściany z otworami okiennymi / drzwiowymi w podziemiu.
   */
  _buildWallWithOpenings(parentGroup, cfg) {
    const { axis, fixedCoord, thickness, start, end, yBottom, yTop, material, openings } = cfg;
    const sorted = [...openings].sort((a, b) => a.cMin - b.cMin);
    const totalH = yTop - yBottom;

    const addBox = (c1, c2, y1, y2, mat = material) => {
      const len = c2 - c1;
      const h = y2 - y1;
      if (len <= 0.005 || h <= 0.005) return;
      const sx = axis === 'X' ? len : thickness;
      const sz = axis === 'Z' ? len : thickness;
      const geo = new THREE.BoxGeometry(sx, h, sz);
      const mesh = new THREE.Mesh(geo, mat);
      const cMid = (c1 + c2) * 0.5;
      const yMid = (y1 + y2) * 0.5;
      if (axis === 'X') {
        mesh.position.set(cMid, yMid, fixedCoord);
      } else {
        mesh.position.set(fixedCoord, yMid, cMid);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.isWallCollider = true;
      parentGroup.add(mesh);
    };

    let cursor = start;
    for (const op of sorted) {
      if (op.cMin > cursor) {
        addBox(cursor, op.cMin, yBottom, yTop);
      }
      // Podokiennik (sill wall)
      if (op.yMin > yBottom) {
        addBox(op.cMin, op.cMax, yBottom, op.yMin);
      }
      // Nadproże (lintel wall)
      if (op.yMax < yTop) {
        addBox(op.cMin, op.cMax, op.yMax, yTop);
      }
      // Stolarka w otworze
      this._populateBasementOpening(parentGroup, axis, fixedCoord, thickness, op);
      cursor = op.cMax;
    }
    if (cursor < end) {
      addBox(cursor, end, yBottom, yTop);
    }
  }

  _populateBasementOpening(parentGroup, axis, fixedCoord, thickness, op) {
    const cMid = (op.cMin + op.cMax) * 0.5;
    const yMid = (op.yMin + op.yMax) * 0.5;
    const width = op.cMax - op.cMin;
    const height = op.yMax - op.yMin;

    const markDoorPivot = (pivot, doorDef) => {
      pivot.userData.doorDef = doorDef;
      pivot.traverse((c) => {
        if (c !== pivot && c.isMesh) {
          c.userData.isInteractiveDoor = true;
        }
      });
    };

    if (op.type === 'basementWin' || op.type === 'basementWinLarge') {
      const winGroup = new THREE.Group();
      winGroup.userData.isWindowCollider = true;
      const isLarge = op.type === 'basementWinLarge';
      const frameMat = op.showDiff && op.isNew
        ? this.mats.diffNewAccent
        : isLarge
          ? this.mats.hsFrameDark
          : this.mats.windowFrameWhite;
      const frameT = isLarge ? 0.065 : 0.05;
      const depth = isLarge ? 0.10 : 0.08;

      // 4 listwy ramowe + przezierna tafla szkła (przepuszcza prawdziwe światło dzienne do piwnicy!)
      const topB = new THREE.Mesh(new THREE.BoxGeometry(axis === 'X' ? width : depth, frameT, axis === 'Z' ? width : depth), frameMat);
      topB.position.y = height * 0.5 - frameT * 0.5;
      const botB = new THREE.Mesh(new THREE.BoxGeometry(axis === 'X' ? width : depth, frameT, axis === 'Z' ? width : depth), frameMat);
      botB.position.y = -height * 0.5 + frameT * 0.5;
      const leftB = new THREE.Mesh(new THREE.BoxGeometry(axis === 'X' ? frameT : depth, height, axis === 'Z' ? frameT : depth), frameMat);
      leftB.position[axis === 'X' ? 'x' : 'z'] = -width * 0.5 + frameT * 0.5;
      const rightB = new THREE.Mesh(new THREE.BoxGeometry(axis === 'X' ? frameT : depth, height, axis === 'Z' ? frameT : depth), frameMat);
      rightB.position[axis === 'X' ? 'x' : 'z'] = width * 0.5 - frameT * 0.5;
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'X' ? width - frameT * 2 : 0.02, height - frameT * 2, axis === 'Z' ? width - frameT * 2 : 0.02),
        this.mats.glassClear
      );
      glass.userData.isGlassPane = true;
      winGroup.add(topB, botB, leftB, rightB, glass);
      if (axis === 'X') {
        winGroup.position.set(cMid, yMid, fixedCoord);
      } else {
        winGroup.position.set(fixedCoord, yMid, cMid);
      }
      parentGroup.add(winGroup);
    } else if (op.type === 'garageDoor') {
      // Dwuskrzydłowa brama garażowa zawiasowa (otwierana na zewnątrz na podjazd)
      const leafW = width * 0.5 - 0.02;
      const doorId = op.id || `bsm-garage-${Math.round(fixedCoord * 10)}`;
      const label = op.label || 'Brama garażowa';
      const leafGeo = new THREE.BoxGeometry(0.06, height - 0.04, leafW);
      const garageMat = op.showDiff && op.isNew ? this.mats.diffNewAccent : this.mats.garageDoorMat;

      const leftPivot = new THREE.Group();
      leftPivot.position.set(fixedCoord, yMid, op.cMin + 0.01);
      const leftLeaf = new THREE.Mesh(leafGeo, garageMat);
      leftLeaf.position.z = leafW * 0.5;
      leftPivot.add(leftLeaf);
      markDoorPivot(leftPivot, {
        id: `${doorId}-L`,
        pairId: doorId,
        label,
        closedAngle: 0,
        openAngle: 1.52,
        initialOpen: false,
        materialType: 'metal',
      });

      const rightPivot = new THREE.Group();
      rightPivot.position.set(fixedCoord, yMid, op.cMax - 0.01);
      const rightLeaf = new THREE.Mesh(leafGeo, garageMat);
      rightLeaf.position.z = -leafW * 0.5;
      rightPivot.add(rightLeaf);
      markDoorPivot(rightPivot, {
        id: `${doorId}-R`,
        pairId: doorId,
        label,
        closedAngle: 0,
        openAngle: -1.52,
        initialOpen: false,
        materialType: 'metal',
      });

      parentGroup.add(leftPivot, rightPivot);
    } else if (op.type === 'singleDoor') {
      // Jednoskrzydłowe drzwi piwniczne w pełnej ościeżnicy z klamką (klikalne w trybie Orbit oraz [E] w trybie Spaceru)
      const frameThick = Math.max(thickness + 0.02, 0.14);
      const jambMat = this.mats.darkWalnut || this.mats.doorWood;
      const topFrameGeo = new THREE.BoxGeometry(
        axis === 'X' ? width : frameThick,
        0.045,
        axis === 'Z' ? width : frameThick
      );
      const topFrame = new THREE.Mesh(topFrameGeo, jambMat);
      topFrame.position.set(
        axis === 'X' ? cMid : fixedCoord,
        op.yMax - 0.0225,
        axis === 'Z' ? cMid : fixedCoord
      );
      const jambGeo = new THREE.BoxGeometry(
        axis === 'X' ? 0.036 : frameThick,
        height,
        axis === 'Z' ? 0.036 : frameThick
      );
      const jamb1 = new THREE.Mesh(jambGeo, jambMat);
      jamb1.position.set(
        axis === 'X' ? op.cMin + 0.018 : fixedCoord,
        yMid,
        axis === 'Z' ? op.cMin + 0.018 : fixedCoord
      );
      const jamb2 = new THREE.Mesh(jambGeo, jambMat);
      jamb2.position.set(
        axis === 'X' ? op.cMax - 0.018 : fixedCoord,
        yMid,
        axis === 'Z' ? op.cMax - 0.018 : fixedCoord
      );
      parentGroup.add(topFrame, jamb1, jamb2);

      const leafW = width - 0.072;
      const hingeAtMax = op.hingeEnd === 'max';
      const dir = hingeAtMax ? -1 : 1;
      const pivotCoord = hingeAtMax ? op.cMax - 0.036 : op.cMin + 0.036;
      const leafPivot = new THREE.Group();
      leafPivot.position.set(
        axis === 'X' ? pivotCoord : fixedCoord,
        yMid,
        axis === 'Z' ? pivotCoord : fixedCoord
      );
      const leafGeo = new THREE.BoxGeometry(
        axis === 'X' ? leafW : 0.042,
        height - 0.05,
        axis === 'Z' ? leafW : 0.042
      );
      const leafMat = op.doorMat || this.mats.cashmereCabinet || this.mats.doorWood;
      const leafMesh = new THREE.Mesh(leafGeo, leafMat);
      leafMesh.position.set(
        axis === 'X' ? dir * leafW * 0.5 : 0,
        0,
        axis === 'Z' ? dir * leafW * 0.5 : 0
      );
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      const handleGeo = new THREE.BoxGeometry(
        axis === 'X' ? 0.12 : 0.11,
        0.025,
        axis === 'Z' ? 0.12 : 0.11
      );
      const handleMesh = new THREE.Mesh(handleGeo, this.mats.brushedBrass || this.mats.hsFrameDark);
      handleMesh.position.set(
        axis === 'X' ? dir * (leafW - 0.09) : 0,
        -0.05,
        axis === 'Z' ? dir * (leafW - 0.09) : 0
      );
      leafPivot.add(leafMesh, handleMesh);
      markDoorPivot(leafPivot, {
        id: op.id || `bsm-single-${axis}-${Math.round(cMid * 10)}`,
        label: op.label || 'Drzwi piwniczne',
        closedAngle: 0,
        openAngle: op.openAngle ?? 1.48,
        initialOpen: op.initialOpen ?? true,
        materialType: 'wood',
      });
      parentGroup.add(leafPivot);
    } else if (op.type === 'slidingDoor') {
      // Drzwi przesuwne naścienne PR 90×210 (przesuwane w kieszeń za regałem na hantle!)
      const frameThick = Math.max(thickness + 0.02, 0.16);
      const jambMat = this.mats.darkWalnut || this.mats.doorWood;
      const railMat = this.mats.hsFrameDark || this.mats.railingSteel;
      const topFrame = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'X' ? width : frameThick, 0.045, axis === 'Z' ? width : frameThick),
        jambMat
      );
      topFrame.position.set(axis === 'X' ? cMid : fixedCoord, op.yMax - 0.0225, axis === 'Z' ? cMid : fixedCoord);
      const jambGeo = new THREE.BoxGeometry(axis === 'X' ? 0.036 : frameThick, height, axis === 'Z' ? 0.036 : frameThick);
      const j1 = new THREE.Mesh(jambGeo, jambMat);
      j1.position.set(axis === 'X' ? op.cMin + 0.018 : fixedCoord, yMid, axis === 'Z' ? op.cMin + 0.018 : fixedCoord);
      const j2 = new THREE.Mesh(jambGeo, jambMat);
      j2.position.set(axis === 'X' ? op.cMax - 0.018 : fixedCoord, yMid, axis === 'Z' ? op.cMax - 0.018 : fixedCoord);

      // Prowadnica górna naścienna
      const slideDist = op.slideDistance ?? 0.94;
      const railOffsetX = op.railOffsetX ?? -0.19;
      const railLen = width + Math.abs(slideDist) + 0.10;
      const railMidC = cMid + slideDist * 0.5;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, railLen), railMat);
      rail.position.set(fixedCoord + railOffsetX, op.yMax + 0.02, railMidC);
      parentGroup.add(topFrame, j1, j2, rail);

      // Skrzydło przesuwne (kliknięcie lub [E] płynnie wsuwa je w kieszeń za regałem na hantle!)
      const slideGroup = new THREE.Group();
      slideGroup.position.set(fixedCoord + railOffsetX, yMid, cMid);
      const leafMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.044, height - 0.02, width + 0.04),
        op.showDiff && op.isNew ? this.mats.diffNewAccent : (this.mats.cashmereCabinet || this.mats.doorWood)
      );
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      const pullBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.025), railMat);
      pullBar.position.set(0, -0.05, -width * 0.38);
      slideGroup.add(leafMesh, pullBar);
      markDoorPivot(slideGroup, {
        id: op.id || 'bsm-sliding-door',
        label: op.label || 'Drzwi przesuwne PR 90×210',
        slideAxis: op.slideAxis || 'z',
        slideDistance: slideDist,
        initialOpen: op.initialOpen ?? true,
        materialType: 'wood',
      });
      parentGroup.add(slideGroup);
    } else if (op.type === 'doubleDoor' || op.type === 'usableRoomDoor') {
      // Ościeżnica i dwuskrzydłowe drzwi wewnętrzne (np. 160×200 cm między garażami lub 130×200 cm do pom. pod werandą)
      const frameThick = Math.max(thickness + 0.02, 0.18);
      const lintelFrame = new THREE.Mesh(
        new THREE.BoxGeometry(
          axis === 'X' ? width : frameThick,
          0.06,
          axis === 'Z' ? width : frameThick
        ),
        this.mats.windowFrameWhite
      );
      lintelFrame.position.set(
        axis === 'X' ? cMid : fixedCoord,
        op.yMax - 0.03,
        axis === 'Z' ? cMid : fixedCoord
      );
      parentGroup.add(lintelFrame);

      const leafW = width * 0.5 - 0.03;
      const mat = op.type === 'usableRoomDoor' ? this.mats.windowFrameWhite : this.mats.garageDoorMat;
      const pairId = op.id || `bsm-double-${Math.round(fixedCoord * 10)}`;
      const label = op.label || 'Drzwi dwuskrzydłowe piwnicy';
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        const zHinge = side < 0 ? op.cMin + 0.02 : op.cMax - 0.02;
        pivot.position.set(fixedCoord, yMid, zHinge);
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, height - 0.06, leafW),
          mat
        );
        leaf.position.set(0, 0, side < 0 ? leafW * 0.5 : -leafW * 0.5);
        pivot.add(leaf);
        markDoorPivot(pivot, {
          id: `${pairId}-${side < 0 ? 'N' : 'S'}`,
          pairId,
          label,
          closedAngle: 0,
          openAngle: side < 0 ? 1.45 : -1.45,
          initialOpen: true,
          materialType: 'wood',
        });
        parentGroup.add(pivot);
      }
    }
  }

  /**
   * Żelbetowe schody piwniczne w prawidłowej orientacji PÓŁNOC–POŁUDNIE (wzdłuż osi Z),
   * umieszczone bezpośrednio pod klatką schodową parteru (X in [-0.93, +0.95 m]):
   * - Z drzwi piwnicznych na parterze (Z = -1.35 m, X in [+0.14, +0.90], Y = +1.60 m)
   *   wchodzi się na górny zabieg/spocznik przy ścianie południowej (Z in [-1.35, -0.45 m]),
   * - Następnie główny bieg prosty (szer. 94 cm, X in [-0.93, +0.01 m]) schodzi
   *   NA PÓŁNOC (w kierunku -Z: od Z = -1.05 m w dół do Z = -2.62 m na rzędną Y = -0.92 m),
   *   wychodząc przez drzwi 80×200 cm (na Z = -2.65 m) do przedsionka Garażu I (19,95 m²).
   */
  _buildBasementStairs(yBottom, yTop) {
    const group = new THREE.Group();
    group.name = 'Basement_Concrete_Stairs';

    const totalRise = yTop - yBottom; // 2.52 m (14 wzniosów po 18.0 cm)
    const numTotalSteps = 14;
    const stepRise = totalRise / numTotalSteps; // 0.18 m

    // 1. Górne 4 stopnie zabiegowe/spocznikowe (prowadzące od drzwi piwnicznych X=+0.52, Z=-1.35
    //    przez narożnik południowy Z in [-1.25, -0.48] na początek biegu północno-południowego X=-0.46)
    const upperSteps = [
      // Stopień 14 (tuż za progiem drzwi z korytarza parteru na Z = -1.35 m)
      { x: 0.50, z: -1.10, sx: 0.86, sz: 0.44, yTopStep: yTop - 1 * stepRise },
      // Stopień 13 (w narożniku SE pod wysokim zabiegiem schodów dębowych)
      { x: 0.48, z: -0.68, sx: 0.88, sz: 0.44, yTopStep: yTop - 2 * stepRise },
      // Stopień 12 (przejście na stronę zachodnią przy ścianie południowej)
      { x: -0.05, z: -0.68, sx: 0.56, sz: 0.84, yTopStep: yTop - 3 * stepRise },
      // Stopień 11 (spocznik zwrotny na osi głównego biegu X in [-0.93, +0.01])
      { x: -0.46, z: -0.78, sx: 0.94, sz: 0.64, yTopStep: yTop - 4 * stepRise },
    ];

    for (const st of upperSteps) {
      const h = 0.22;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(st.sx, h, st.sz),
        this.mats.foundationConcrete
      );
      mesh.position.set(st.x, st.yTopStep - h * 0.5, st.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // 2. Główny prosty bieg żelbetowy wzdłuż osi Z (z południa Z = -1.05 m na północ Z = -2.55 m):
    //    10 stopni (nr 10 -> nr 1) o szerokości 94 cm (X od -0.93 do +0.01 m)
    const straightSteps = 10;
    const zStart = -1.08; // góra biegu prostego
    const zEnd = -2.52;   // dół biegu prostego przed drzwiami na Z = -2.65 m
    const treadDepth = Math.abs(zEnd - zStart) / straightSteps; // ~14.4 cm + podcięcie
    const xCenter = -0.46;
    const flightWidth = 0.94;

    for (let i = 0; i < straightSteps; i++) {
      // i = 0 to najniższy stopień przy Z = -2.52 m (y = yBottom + stepRise),
      // i = 9 to najwyższy stopień biegu prostego przy Z = -1.08 m (y = yBottom + 10 * stepRise)
      const stepIndexFromBottom = i + 1;
      const stepTopY = yBottom + stepIndexFromBottom * stepRise;
      const stepZ = zEnd + (i + 0.5) * treadDepth;
      const blockH = Math.min(stepTopY - yBottom, 0.32);

      const stepGeo = new THREE.BoxGeometry(flightWidth, blockH, treadDepth + 0.03);
      const stepMesh = new THREE.Mesh(stepGeo, this.mats.foundationConcrete);
      stepMesh.position.set(xCenter, stepTopY - blockH * 0.5, stepZ);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      group.add(stepMesh);
    }

    // Pochylona płyta policzkowa / spód biegu żelbetowego (płyta 8 cm pod stopniami 1..10)
    const runLenZ = Math.abs(zEnd - zStart);
    const riseStraight = straightSteps * stepRise;
    const slabLen = Math.hypot(runLenZ, riseStraight);
    const slabAngle = Math.atan2(riseStraight, runLenZ);
    const waistSlab = new THREE.Mesh(
      new THREE.BoxGeometry(flightWidth, 0.08, slabLen),
      this.mats.foundationConcrete
    );
    waistSlab.position.set(
      xCenter,
      yBottom + riseStraight * 0.5 - 0.12,
      (zStart + zEnd) * 0.5
    );
    waistSlab.rotation.x = -slabAngle;
    group.add(waistSlab);

    // Stalowa poręcz przyścienna wzdłuż biegu piwnicznego (po stronie wschodniej X = -0.02 m)
    const handrail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, slabLen, 8),
      this.mats.railingSteel
    );
    handrail.position.set(-0.03, yBottom + riseStraight * 0.5 + 0.85, (zStart + zEnd) * 0.5);
    handrail.rotation.x = Math.PI * 0.5 - slabAngle;
    group.add(handrail);

    return group;
  }

  /**
   * Wyposażenie pomieszczenia użytkowego pod werandą (12,48 m², 520 × 240 cm):
   * - Grzejnik żeliwny pod oknami zachodnimi,
   * - Drewniany stół roboczy / pracownia oraz regał przy ścianie południowej.
   */
  _buildVerandaUsableRoomInterior(group, yFloor) {
    const roomGroup = new THREE.Group();
    roomGroup.name = 'Veranda_Usable_Room_Interior';

    // 1. Grzejniki pod dwoma oknami zachodnimi (X = -7.84 m)
    for (const zRad of [-3.81, -1.75]) {
      const radiator = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.55, 0.75),
        this.mats.vaillantWhite
      );
      radiator.position.set(-7.82, yFloor + 0.45, zRad);
      radiator.castShadow = true;
      roomGroup.add(radiator);
    }

    // 2. Drewniany stół użytkowy / warsztatowy pod oknem południowo-zachodnim
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.05, 1.80),
      this.mats.oakParquet || this.mats.windowFrameWhite
    );
    tableTop.position.set(-7.30, yFloor + 0.78, -1.65);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableTop.userData.isObstacleCollider = true;
    roomGroup.add(tableTop);

    for (const dx of [-0.36, 0.36]) {
      for (const dz of [-0.80, 0.80]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.76, 0.06),
          this.mats.railingSteel
        );
        leg.position.set(-7.30 + dx, yFloor + 0.38, -1.65 + dz);
        roomGroup.add(leg);
      }
    }

    // 3. Regał użytkowy przy ścianie północnej (Z = -5.32 m)
    const shelfUnit = new THREE.Group();
    shelfUnit.position.set(-6.75, yFloor, -5.32);
    for (let s = 1; s <= 4; s++) {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(1.50, 0.03, 0.42),
        this.mats.windowFrameWhite
      );
      shelf.position.y = s * 0.42;
      shelf.userData.isObstacleCollider = true;
      shelfUnit.add(shelf);
    }
    roomGroup.add(shelfUnit);

    group.add(roomGroup);
  }

  _buildPlinthWaterTable(parentGroup, xFront, xWestEnd, zNorth, zSouth) {
    // Profilowany gzyms cokołowy oddzielający cokół podziemia (+1.60 m) od tynku parteru
    const yLedge = ELEVATIONS.GROUND_FLOOR - 0.04;
    const depth = xFront - xWestEnd + 0.08;
    const width = Math.abs(zNorth - zSouth) + 0.08;

    const northLedge = new THREE.Mesh(
      new THREE.BoxGeometry(depth, 0.08, 0.08),
      this.mats.corniceWhite
    );
    northLedge.position.set((xFront + xWestEnd) * 0.5, yLedge, zNorth - 0.03);

    const eastLedge = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, width),
      this.mats.corniceWhite
    );
    eastLedge.position.set(xFront + 0.03, yLedge, -width * 0.5 + 0.04);

    const westLedge = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, width),
      this.mats.corniceWhite
    );
    westLedge.position.set(xWestEnd - 0.03, yLedge, -width * 0.5 + 0.04);

    parentGroup.add(northLedge, eastLedge, westLedge);
  }

  /**
   * Modeluje wyposażenie kotłowni zgodnie ze zdjęciami z natury:
   * - Historyczny kocioł żeliwny C.O. w obmurowaniu z cegły szamotowej,
   * - Współczesny wiszący kocioł kondensacyjny Vaillant ecoTEC + czerwone naczynie przeponowe.
   */
  _buildBoilerRoomEquipment(group, yFloor) {
    // 1. Zabytkowy piec/kocioł żeliwny C.O. przy ścianie kominowej (południowej)
    const historicBoiler = new THREE.Group();
    historicBoiler.position.set(3.45, yFloor, -0.88);

    const brickJacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 1.18, 0.68),
      this.mats.kleinBrickPlate
    );
    brickJacket.position.y = 0.59;
    brickJacket.userData.isObstacleCollider = true;

    const ironCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 1.12, 0.72),
      this.mats.castIronBoiler
    );
    ironCore.position.y = 0.58;

    const fluePipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.95, 12),
      this.mats.castIronBoiler
    );
    fluePipe.position.set(0, 1.55, -0.1);

    historicBoiler.add(brickJacket, ironCore, fluePipe);
    group.add(historicBoiler);

    // 2. Współczesny kocioł gazowy Vaillant ecoTEC z czerwonym naczyniem wzbiorczym
    const vaillantGroup = new THREE.Group();
    vaillantGroup.position.set(4.45, yFloor + 1.25, -0.68);

    const vaillantBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.72, 0.34),
      this.mats.vaillantWhite
    );
    vaillantBody.userData.isObstacleCollider = true;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.10, 0.35),
      this.mats.railingSteel
    );
    panel.position.set(0, -0.24, 0.01);

    const vessel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.42, 16),
      this.mats.expansionVesselRed
    );
    vessel.position.set(-0.42, -0.35, 0.05);
    vessel.userData.isObstacleCollider = true;

    vaillantGroup.add(vaillantBody, panel, vessel);
    group.add(vaillantGroup);
  }

  /**
   * ZMIANA 3: Nowe ergonomiczne schody piwniczne 4-zabiegowe z dębowymi/betonowymi stopniami
   * i wcięciem w stropie nad piwnicą.
   */
  _buildRenovatedBasementStairs(yBottom, yTop, matNew) {
    const group = new THREE.Group();
    group.name = 'ZMIANA3_Basement_Stairs_4Winder';

    const totalRise = yTop - yBottom;
    const totalSteps = 14;
    const stepRise = totalRise / totalSteps;
    const treadMat = matNew(this.mats.oakStairs, true);
    const riserMat = matNew(this.mats.gkDrywall);

    // 4 wygodne stopnie zabiegowe na górze (Z: -1.35 .. -0.45 m)
    const winders = [
      { x: 0.48, z: -1.12, sx: 0.90, sz: 0.46, idx: 14 },
      { x: 0.48, z: -0.68, sx: 0.90, sz: 0.46, idx: 13 },
      { x: -0.02, z: -0.68, sx: 0.56, sz: 0.88, idx: 12 },
      { x: -0.46, z: -0.78, sx: 0.94, sz: 0.68, idx: 11 },
    ];
    for (const w of winders) {
      const topY = yBottom + w.idx * stepRise;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(w.sx, 0.045, w.sz), treadMat);
      tread.position.set(w.x, topY - 0.0225, w.z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w.sx - 0.02, 0.16, w.sz - 0.02), riserMat);
      base.position.set(w.x, topY - 0.12, w.z);
      group.add(tread, base);
    }

    // 10 prostych szerokich stopni (bieg północny Z: -1.12 .. -2.55)
    const straightN = 10;
    const zTopRun = -1.12;
    const zBotRun = -2.55;
    const runStep = Math.abs(zBotRun - zTopRun) / straightN;
    for (let i = 0; i < straightN; i++) {
      const stepTopY = yBottom + (i + 1) * stepRise;
      const sz = zBotRun + (i + 0.5) * runStep;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.045, runStep + 0.03), treadMat);
      tread.position.set(-0.46, stepTopY - 0.0225, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.92, stepRise, 0.025), riserMat);
      riser.position.set(-0.46, stepTopY - stepRise * 0.5, sz - runStep * 0.48);
      group.add(tread, riser);
    }

    // Poręcz stalowa nowoczesna
    const len = Math.hypot(Math.abs(zBotRun - zTopRun), straightN * stepRise);
    const angle = Math.atan2(straightN * stepRise, Math.abs(zBotRun - zTopRun));
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 10), this.mats.hsFrameDark);
    rail.position.set(-0.02, yBottom + (straightN * stepRise) * 0.5 + 0.88, (zTopRun + zBotRun) * 0.5);
    rail.rotation.x = Math.PI * 0.5 - angle;
    group.add(rail);

    return group;
  }

  /**
   * ZMIANA 1 & 2: Nowy gabinet pod werandą (obniżona posadzka -40 cm + duże okno 120×150 ze studzienką)
   */
  _buildRenovatedOfficeInterior(group, yLower, matNew) {
    const office = new THREE.Group();
    office.name = 'ZMIANA2_Basement_Office';

    // Biurko do pracy przy nowym dużym oknie północnym (Z = -5.15 m, X = -6.85 m)
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.045, 0.72), matNew(this.mats.oakStairs));
    deskTop.position.set(-6.85, yLower + 0.75, -5.05);
    deskTop.castShadow = true;
    deskTop.userData.isObstacleCollider = true;
    office.add(deskTop);

    for (const dx of [-0.68, 0.68]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.73, 0.66), this.mats.hsFrameDark);
      leg.position.set(-6.85 + dx, yLower + 0.365, -5.05);
      office.add(leg);
    }

    // Krzesło biurowe
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), this.mats.hsFrameDark);
    seat.position.set(-6.85, yLower + 0.46, -4.35);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.20, 0.44, 10), this.mats.railingSteel);
    ped.position.set(-6.85, yLower + 0.22, -4.35);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.05), this.mats.hsFrameDark);
    back.position.set(-6.85, yLower + 0.72, -4.14);
    office.add(seat, ped, back);

    group.add(office);
  }

  /**
   * ZMIANA 1.1, 5 i 6: Wyposażenie przebudowanej piwnicy:
   * - Zamknięta strefa techniczna (P.C. + piec gazowy + zasobnik),
   * - Nowe WC piwniczne (miska ustępowa + umywalka + pion kanalizacyjny),
   * - Strefa fitness pod salonem (bieżnia, rowerek, ławka),
   * - Stojaki rowerowe w poszerzonym garażu.
   */
  _buildRenovatedBasementInteriors(group, yFloor, yLower, matNew) {
    // 1. ZMIANA 5: Pompa ciepła (P.C.) + zasobnik C.W.U. + kocioł gazowy w strefie technicznej
    const techGroup = new THREE.Group();
    techGroup.name = 'ZMIANA5_TechZone_PC';
    const heatPump = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.62), matNew(this.mats.heatPumpGrey, true));
    heatPump.position.set(4.35, yFloor + 0.875, -0.88);
    heatPump.castShadow = true;
    heatPump.userData.isObstacleCollider = true;

    const bufferTank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.55, 18), matNew(this.mats.vaillantWhite));
    bufferTank.position.set(3.55, yFloor + 0.775, -0.88);
    bufferTank.userData.isObstacleCollider = true;

    const gasBoiler = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.34), this.mats.vaillantWhite);
    gasBoiler.position.set(1.85, yFloor + 1.38, -0.72);
    techGroup.add(heatPump, bufferTank, gasBoiler);
    group.add(techGroup);

    // 2. ZMIANA 1.1: WC w piwnicy (miska ustępowa, umywalka, pion kanalizacyjny)
    const wcGroup = new THREE.Group();
    wcGroup.name = 'ZMIANA1_1_Basement_WC';
    const toiletBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.56), matNew(this.mats.vaillantWhite, true));
    toiletBase.position.set(-2.35, yLower + 0.21, -0.85);
    const toiletTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.18), matNew(this.mats.gkDrywall));
    toiletTank.position.set(-2.35, yLower + 0.475, -0.60);
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.36), matNew(this.mats.vaillantWhite, true));
    sink.position.set(-1.55, yLower + 0.84, -0.75);
    const sewerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 12), matNew(this.mats.hsFrameDark, true));
    sewerPipe.position.set(-1.32, yLower + 1.28, -0.62);
    wcGroup.add(toiletBase, toiletTank, sink, sewerPipe);
    group.add(wcGroup);

    // 3. ZMIANA 1 & 6: Strefa fitness (bieżnia + ławka ze sztangą)
    const gymGroup = new THREE.Group();
    gymGroup.name = 'ZMIANA1_Gym_Zone';
    // Bieżnia przy ścianie północnej
    const treadDeck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.76), this.mats.hsFrameDark);
    treadDeck.position.set(-4.10, yLower + 0.07, -4.85);
    const treadConsole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 0.74), this.mats.hsFrameDark);
    treadConsole.position.set(-4.85, yLower + 0.625, -4.85);
    // Ławka treningowa
    const benchPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.25), this.mats.hsFrameDark);
    benchPad.position.set(-2.30, yLower + 0.46, -3.40);
    const benchLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.95), this.mats.railingSteel);
    benchLeg.position.set(-2.30, yLower + 0.21, -3.40);
    gymGroup.add(treadDeck, treadConsole, benchPad, benchLeg);
    group.add(gymGroup);

    // 4. Strefa rowerowa w poszerzonym garażu (2 rowery przy strefie technicznej)
    for (const bx of [1.75, 2.45]) {
      const wheelF = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 8, 16), this.mats.hsFrameDark);
      wheelF.position.set(bx, yFloor + 0.34, -2.15);
      wheelF.rotation.y = Math.PI * 0.5;
      const wheelR = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 8, 16), this.mats.hsFrameDark);
      wheelR.position.set(bx, yFloor + 0.34, -3.10);
      wheelR.rotation.y = Math.PI * 0.5;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.95), this.mats.steelLintelNew);
      frame.position.set(bx, yFloor + 0.66, -2.62);
      group.add(wheelF, wheelR, frame);
    }
  }
}

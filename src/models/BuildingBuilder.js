/**
 * ============================================================================
 * src/models/BuildingBuilder.js
 * Konstruktor architektury naziemnej:
 * - Parter (+1.60 m), Weranda ogrodowa (1966), Ganek wejściowy północny,
 * - I Piętro (+4.70 m), Taras nad werandą (15,9 m²), Gzyms podokapowy ciągniony,
 * - Poddasze użytkowe (+7.55 m, ścianki działowe 37 m² + 13 m² wg Skan 3D),
 * - Kunsztowne dębowe schody zabiegowe (18 wzniosów) i schody na poddasze,
 * - Stolarka okienna ze szprosami, drzwi przeszklone, boazeria i winorośl.
 * ============================================================================
 */

import * as THREE from 'three';
import { ELEVATIONS, WALL_THICKNESS, BUILDING_DIMS, ROOMS_SPEC, ROOF_SPEC } from '../data/houseSpec.js?v=20261227i';
import { ROOMS_SPEC_RENOVATION } from '../data/renovationSpec.js?v=20261227i';
import { computeGroundRenovationLayout } from '../data/interiorGroundPlanSpec.js?v=20261227i';
import { computeFirstFloorRenovationLayout } from '../data/interiorFirstFloorPlanSpec.js?v=20261227i';
import { InteriorDesignBuilder } from './InteriorDesignBuilder.js?v=20261227i';

export class BuildingBuilder {
  constructor(materialsManager) {
    this.materialsManager = materialsManager;
    this.mats = materialsManager.materials;
    this.interiorDesign = new InteriorDesignBuilder(materialsManager);
  }

  /**
   * Pomocnik trybu Diff: zwraca materiał „Nowy (zielony)” w trybie Diff lub normalny materiał PBR.
   */
  _matNew(normalMat, accent = false) {
    if (this._buildOptions?.isRenovation && this._buildOptions?.showDiff) {
      return accent ? this.mats.diffNewAccent : this.mats.diffNewSolid;
    }
    return normalMat;
  }

  /**
   * Pomocnik trybu Diff: dodaje półprzezroczystego czerwonego „ducha” wyburzanego elementu.
   */
  _addDemolishGhost(parent, sx, sy, sz, x, y, z, name = 'Wyburzenie') {
    if (!this._buildOptions?.isRenovation || !this._buildOptions?.showDiff) return;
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
    parent.add(mesh);
  }

  /**
   * Buduje wszystkie kondygnacje naziemne dla pojedynczego segmentu.
   * @param {Object} options - { includeVeranda1966: boolean, isRenovation?: boolean, showDiff?: boolean }
   */
  build(options = { includeVeranda1966: true }) {
    this._buildOptions = options;
    const isReno = Boolean(options.isRenovation);

    const groundFloorGroup = new THREE.Group();
    groundFloorGroup.name = 'Layer_GroundFloor';
    groundFloorGroup.userData.explodeLevel = 0.5;

    const firstFloorGroup = new THREE.Group();
    firstFloorGroup.name = 'Layer_FirstFloor';
    firstFloorGroup.userData.explodeLevel = 1.35;

    const atticWallsGroup = new THREE.Group();
    atticWallsGroup.name = 'Layer_AtticWalls';
    atticWallsGroup.userData.explodeLevel = 2.35;

    const interiorsGroup = new THREE.Group();
    interiorsGroup.name = 'Layer_Interiors';

    const vinesGroup = new THREE.Group();
    vinesGroup.name = 'Layer_Vines';
    vinesGroup.userData.explodeLevel = 1.0;

    const interactiveRooms = [];
    const walkables = [];

    // 1. PARTER (Y = +1.60 do +4.40 m)
    this._buildGroundFloor(groundFloorGroup, interiorsGroup, walkables, options);

    // 2. SCHODY PARTER -> I PIĘTRO (ZMIANA 12: w przebudowie schody 4-zabiegowe)
    const mainStairs = isReno
      ? this._buildFourWinderStairs(ELEVATIONS.GROUND_FLOOR + 0.04, ELEVATIONS.FIRST_FLOOR + 0.04, 17, true)
      : this._buildOakWinderStairs(ELEVATIONS.GROUND_FLOOR + 0.04, ELEVATIONS.FIRST_FLOOR + 0.04, 18, true);
    groundFloorGroup.add(mainStairs);
    walkables.push(...mainStairs.children);

    // 3. I PIĘTRO (Y = +4.70 do +7.28 m) + TARAS + GZYMS PODOKAPOWY
    this._buildFirstFloor(firstFloorGroup, interiorsGroup, walkables, options);

    // 4. SCHODY NA PODDASZE (ZMIANA 13: w przebudowie schody 4-zabiegowe)
    const atticStairs = isReno
      ? this._buildFourWinderStairs(ELEVATIONS.FIRST_FLOOR + 0.04, ELEVATIONS.ATTIC_FLOOR + 0.04, 15, false)
      : this._buildOakWinderStairs(ELEVATIONS.FIRST_FLOOR + 0.04, ELEVATIONS.ATTIC_FLOOR + 0.04, 14, false);
    firstFloorGroup.add(atticStairs);
    walkables.push(...atticStairs.children);

    // 5. PODDASZE / PIĘTRO 2 (ZMIANA 14: w przebudowie 2 gabinety + łazienka + GK)
    this._buildAtticFloorAndPartitions(atticWallsGroup, walkables, options, interiorsGroup);

    // 6. WINOROŚL OGRODOWA (oplatająca werandę i balustradę tarasu I piętra)
    if (options.includeVeranda1966) {
      this._buildGardenGrapevines(vinesGroup);
    }

    // 7. KLIKALNE STREFY POMIESZCZEŃ (Raycasting + obrys podświetlenia)
    this._buildInteractiveRoomVolumes(
      { groundFloorGroup, firstFloorGroup, atticWallsGroup },
      interactiveRooms,
      isReno
    );

    return {
      groundFloorGroup,
      firstFloorGroup,
      atticWallsGroup,
      interiorsGroup,
      vinesGroup,
      interactiveRooms,
      walkables,
    };
  }

  // ==========================================================================
  // PARTER (PIĘTRO 0: Y = +1.60 m .. +4.40 m)
  // ==========================================================================
  _buildGroundFloor(group, interiorsGroup, walkables, options) {
    const isReno = Boolean(options.isRenovation);
    const y0 = ELEVATIONS.GROUND_FLOOR;   // +1.60 m
    const y1 = ELEVATIONS.GROUND_CEILING; // +4.40 m
    const tExt = WALL_THICKNESS.EXT_MAIN; // 0.38 m
    const tInt = WALL_THICKNESS.INT_LOAD_BEARING; // 0.25 m
    const tPart = WALL_THICKNESS.PARTITION; // 0.12 m

    const xFront = BUILDING_DIMS.X_FRONT_FACE;        // +5.50 m
    const xMainRear = BUILDING_DIMS.X_MAIN_REAR_FACE; // -5.50 m
    const xVeranda = BUILDING_DIMS.X_VERANDA_FACE;    // -8.20 m
    const zSouth = BUILDING_DIMS.Z_PARTY_AXIS;        // 0.00 m
    const zNorth = BUILDING_DIMS.Z_NORTH_FACE;        // -6.08 m

    // Posadzki parteru (z wycięciem otworu na schody piwniczne)
    const addFloorTile = (x1, x2, z1, z2, mat) => {
      const geo = new THREE.BoxGeometry(Math.abs(x2 - x1), 0.04, Math.abs(z2 - z1));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) * 0.5, y0 + 0.02, (z1 + z2) * 0.5);
      mesh.receiveShadow = true;
      mesh.userData.isFloorSlab = true;
      group.add(mesh);
      walkables.push(mesh);
    };

    const renoLayout = isReno ? computeGroundRenovationLayout() : null;

    if (isReno) {
      // ZMIANA 7.1: Jednolita nowa posadzka dębowa + płytki gorseciki w WC (110×226) i wiatrołapie (80|38|167) wg CAD!
      const floorMat = this._matNew(this.mats.oakParquet);
      const wc = renoLayout.wc;
      const vest = renoLayout.vestibule;
      // Połączony salon z dawną werandą (bez progu!)
      addFloorTile(xVeranda + 0.25, -1.10, -5.75, -0.38, floorMat);
      // Trakt frontowy (otwarta kuchnia z wyspą) na wschód od ścianki wiatrołapu (zero Z-fightingu!)
      addFloorTile(vest.benchEastOuterX, 5.12, -5.70, wc.northOuterZ, floorMat);
      addFloorTile(wc.eastOuterX, 5.12, wc.northOuterZ, -0.38, floorMat);
      addFloorTile(wc.interior.xMin - 0.04, wc.eastOuterX, wc.northOuterZ, -0.38, this._matNew(this.mats.gorsecikiTile));
      // Otwarty hol (na południe od wiatrołapu i wokół schodów, z otworem nad schodami piwnicznymi)
      addFloorTile(-1.10, vest.benchEastOuterX, vest.southWallCenterZ, -2.85, floorMat);
      addFloorTile(1.00, vest.benchEastOuterX, -2.85, wc.northOuterZ, floorMat);
      addFloorTile(0.02, 1.00, -2.85, -1.35, floorMat);
      // Posadzka przebudowanego wiatrołapu w płytkach gorsecikach (część zewn. + otwór muru + wnęka wewn.)
      addFloorTile(vest.outerInterior.xMin, vest.outerInterior.xMax, vest.outerInterior.zMin, zNorth, this._matNew(this.mats.gorsecikiTile));
      addFloorTile(vest.northWallArchXMin, vest.northWallArchXMax, zNorth, -5.70, this._matNew(this.mats.gorsecikiTile));
      addFloorTile(vest.innerInterior.xMin, vest.innerInterior.xMax, -5.70, vest.innerInterior.zMax, this._matNew(this.mats.gorsecikiTile));
    } else {
      // Salon (klepka dębowa w jodełkę)
      addFloorTile(-5.15, -1.10, -5.70, -0.38, this.mats.oakParquet);
      // Pokój frontowy / gabinet (12,52 m² wg rzutu 1966 r. – klepka dębowa w jodełkę)
      addFloorTile(1.05, 5.12, -5.70, -2.45, this.mats.oakParquet);
      // Centralny Wiatrołap / Ganek wejściowy (1,61 m², głęb. 95 cm × szer. 170 cm wg rzutu 1966 r.)
      addFloorTile(-0.87, 0.83, -6.22, -5.27, this.mats.terrazzo);
      // Korytarz główny (7,24 m²) w układzie litery "L"
      addFloorTile(-1.10, 1.05, -5.27, -2.85, this.mats.oakParquet);
      addFloorTile(-0.95, 0.02, -2.85, -2.65, this.mats.oakParquet);
      addFloorTile(0.02, 1.05, -2.85, -1.35, this.mats.oakParquet);
      addFloorTile(1.05, 1.95, -2.45, -1.35, this.mats.oakParquet);
      // Toaleta / WC parteru (0,99 m²)
      addFloorTile(1.02, 2.22, -1.35, -0.38, this.mats.terrazzo);
      // Kuchnia (5,96 m²)
      addFloorTile(1.95, 2.22, -2.45, -1.35, this.mats.verandaMosaic);
      addFloorTile(2.22, 5.12, -2.45, -0.38, this.mats.verandaMosaic);
    }

    // Ściana zewnętrzna WSCHODNIA (od ulicy frontowej, X = +5.50 m)
    // UWAGA KONSERWATORSKA: Wszystkie okna frontowe od ulicy są wąskie jednoskrzydłowe (90×150 cm)!
    this._buildWall(group, {
      axis: 'Z',
      fixedCoord: xFront - tExt * 0.5,
      thickness: tExt,
      start: zNorth,
      end: zSouth,
      yBottom: y0,
      yTop: y1,
      material: this.mats.facadePlaster,
      openings: [
        { cMin: -4.53, cMax: -3.63, yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window1' },
        { cMin: -1.95, cMax: -1.05, yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window1' },
      ],
    });

    // Ściana zewnętrzna PÓŁNOCNA (od wejścia, Z = -6.08 m)
    this._buildWall(group, {
      axis: 'X',
      fixedCoord: zNorth + tExt * 0.5,
      thickness: tExt,
      start: xMainRear,
      end: xFront - tExt,
      yBottom: y0,
      yTop: y1,
      material: this.mats.facadePlaster,
      openings: isReno
        ? [
            { cMin: -3.95, cMax: -2.40, yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window2' },
            // ZMIANA 8: przejście w ścianie nośnej dokładnie w osi korytarza wiatrołapu (pozostawia filar 38 cm między szafami!)
            { cMin: renoLayout.vestibule.northWallArchXMin, cMax: renoLayout.vestibule.northWallArchXMax, yMin: y0, yMax: y0 + 2.35, type: 'openArch' },
            { cMin: 2.35,  cMax: 3.85,  yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window2' },
          ]
        : [
            { cMin: -3.95, cMax: -2.40, yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window2' },
            { cMin: -0.62, cMax: 0.58,  yMin: y0,        yMax: y0 + 2.18, type: 'openArch' },
            { cMin: 2.35,  cMax: 3.85,  yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window2' },
          ],
    });

    // Ściana POŁUDNIOWA (dylatacyjna / kominowa, Z = 0.00 m)
    this._buildWall(group, {
      axis: 'X',
      fixedCoord: zSouth - tExt * 0.5,
      thickness: tExt,
      start: xMainRear,
      end: xFront - tExt,
      yBottom: y0,
      yTop: y1,
      material: this.mats.interiorWall,
      openings: [],
    });

    // Ściana ZACHODNIA korpusu głównego (między Salonem a Werandą, X = -5.50 m)
    if (isReno) {
      // ZMIANA 7: Wyburzenie ściany nośnej + wykonanie podciągu (nadproża stalowego) w salonie!
      const beamH = 0.36;
      const beamMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, beamH, Math.abs((zSouth - tExt) - (zNorth + tExt))),
        this._matNew(this.mats.steelLintelNew, true)
      );
      beamMesh.position.set(xMainRear + 0.175, y1 - beamH * 0.5, ((zNorth + tExt) + (zSouth - tExt)) * 0.5);
      beamMesh.castShadow = true;
      beamMesh.receiveShadow = true;
      beamMesh.name = 'ZMIANA 7: Podciąg stalowy w ścianie nośnej salonu';
      group.add(beamMesh);

      // Filarki oporowe podciągu po bokach (po 35 cm od ścian zewnętrznych)
      for (const zPier of [zNorth + tExt + 0.18, zSouth - tExt - 0.18]) {
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, y1 - y0 - beamH, 0.36),
          this.mats.interiorWall
        );
        pier.position.set(xMainRear + 0.175, y0 + (y1 - y0 - beamH) * 0.5, zPier);
        pier.castShadow = true;
        pier.userData.isWallCollider = true;
        group.add(pier);
      }

      // W trybie Diff: czerwony duch wyburzonej ściany nośnej między salonem a werandą
      this._addDemolishGhost(
        group,
        0.35,
        y1 - y0 - beamH,
        4.60,
        xMainRear + 0.175,
        y0 + (y1 - y0 - beamH) * 0.5,
        -3.04,
        'ScianaNosnaSalonWeranda_Z7'
      );
    } else {
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: xMainRear + 0.175,
        thickness: 0.35,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: options.includeVeranda1966 ? this.mats.interiorWall : this.mats.facadePlaster,
        openings: [
          { cMin: -4.85, cMax: -2.85, yMin: y0 + 0.85, yMax: y0 + 2.35, type: 'window3' },
          { cMin: -2.40, cMax: -0.95, yMin: y0,        yMax: y0 + 2.15, type: 'glazedDoubleDoor' },
        ],
      });
    }

    // WERANDA OGRODOWA (1966) / POWIĘKSZONY SALON Z HS + TARAS DREWNIANY (PRZEBUDOWA) / TARAS 1955
    if (options.includeVeranda1966) {
      if (!isReno) {
        addFloorTile(xVeranda + 0.25, xMainRear, -5.83, -0.25, this.mats.verandaMosaic);
      }

      if (isReno) {
        // ZMIANA 11: Monumentalne okno przesuwne HS 432×240 cm (hp 0) w elewacji ogrodowej zachodniej!
        this._buildWall(group, {
          axis: 'Z',
          fixedCoord: xVeranda + 0.125,
          thickness: 0.25,
          start: zNorth,
          end: zSouth,
          yBottom: y0,
          yTop: y1,
          material: this.mats.facadePlaster,
          openings: [
            { cMin: -5.20, cMax: -0.88, yMin: y0, yMax: y0 + 2.40, type: 'hsSlidingDoor' },
          ],
        });

        // ZMIANA 7: Ściana północna dawnej werandy pełna (ocieplona, bez starego okna – miejsce na ścianę TV wg rysunku!)
        this._buildWall(group, {
          axis: 'X',
          fixedCoord: zNorth + 0.125,
          thickness: 0.25,
          start: xVeranda + 0.25,
          end: xMainRear,
          yBottom: y0,
          yTop: y1,
          material: this._matNew(this.mats.facadePlaster),
          openings: [],
        });

        // Nowy DREWNIANY TARAS ogrodowy za drzwiami HS ze schodami do ogrodu!
        const woodenTerrace = this._buildWoodenGardenTerrace(y0);
        group.add(woodenTerrace);
        walkables.push(...woodenTerrace.children);

        // W trybie Diff: duch dawnych ceglanych schodów bocznych
        this._addDemolishGhost(group, 2.30, 1.40, 1.12, xVeranda - 1.15, 0.70, -4.925, 'StareSchodyWerandy');
      } else {
        this._buildWall(group, {
          axis: 'Z',
          fixedCoord: xVeranda + 0.125,
          thickness: 0.25,
          start: zNorth,
          end: zSouth,
          yBottom: y0,
          yTop: y1,
          material: this.mats.facadePlaster,
          openings: [
            { cMin: -5.35, cMax: -4.50, yMin: y0,        yMax: y0 + 2.35, type: 'verandaGardenDoor' },
            { cMin: -4.50, cMax: -3.15, yMin: y0 + 0.80, yMax: y0 + 2.35, type: 'window2' },
            { cMin: -2.80, cMax: -0.70, yMin: y0 + 0.80, yMax: y0 + 2.35, type: 'window2' },
          ],
        });

        const verandaPipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, y1 - ELEVATIONS.GROUND_LEVEL, 10),
          this.mats.railingSteel
        );
        verandaPipe.position.set(xVeranda - 0.04, (y1 - ELEVATIONS.GROUND_LEVEL) * 0.5, -2.97);
        group.add(verandaPipe);

        this._buildWall(group, {
          axis: 'X',
          fixedCoord: zNorth + 0.125,
          thickness: 0.25,
          start: xVeranda + 0.25,
          end: xMainRear,
          yBottom: y0,
          yTop: y1,
          material: this.mats.facadePlaster,
          openings: [
            { cMin: -7.55, cMax: -5.95, yMin: y0 + 0.80, yMax: y0 + 2.35, type: 'window2' },
          ],
        });

        const gardenStairs = this._buildGardenVerandaStairs(y0);
        group.add(gardenStairs);
        walkables.push(...gardenStairs.children);
      }

      // Ściana południowa werandy (dylatacyjna, Z = 0.00 m)
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: zSouth - 0.125,
        thickness: 0.25,
        start: xVeranda + 0.25,
        end: xMainRear,
        yBottom: y0,
        yTop: y1,
        material: this.mats.facadePlaster,
        openings: [],
      });
    } else {
      // Wariant 1955: Otwarty taras parteru (4.085 × 2.00 m) ze schodkami do ogrodu
      addFloorTile(-7.50, xMainRear, -4.80, -0.38, this.mats.terraceTiles);
    }

    // GANEK WEJŚCIOWY PÓŁNOCNY / ZMIANA 8 & 10: PRZEBUDOWANY WIATROŁAP + NOWE SCHODY ZEWNĘTRZNE
    if (isReno) {
      const renoPorch = this._buildRenovatedVestibuleAndStairs(y0, y1);
      group.add(renoPorch);
      walkables.push(...renoPorch.children);
    } else {
      const northPorch = this._buildNorthEntrancePorch(y0);
      group.add(northPorch);
      walkables.push(...northPorch.children);
    }

    // ŚCIANY WEWNĘTRZNE PARTERU:
    if (isReno) {
      // 1) Główna ściana poprzeczna nośna (X = -1.08 m) z szerokim otwartym portalem do powiększonego Salonu
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: -1.08,
        thickness: tInt,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.interiorWall,
        openings: [
          { cMin: -4.78, cMax: -2.85, yMin: y0, yMax: y0 + 2.30, type: 'openArch' },
        ],
      });

      // 2) ZMIANA 8: Wewnętrzna wnęka wiatrołapu (80 cm: Z = -5.70..-4.90) z DWUSKRZYDŁOWYMI drzwiami przeszklonymi do holu!
      const vest = renoLayout.vestibule;
      const wc = renoLayout.wc;
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: vest.southWallCenterZ,
        thickness: 0.10,
        start: vest.westInnerFaceX,
        end: vest.benchEastOuterX,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [
          { cMin: vest.doubleDoorXMin, cMax: vest.doubleDoorXMax, yMin: y0, yMax: y0 + 2.22, type: 'vestibuleDoubleGlazed' },
        ],
      });
      // Ścianka wschodnia wnęki siedziska (40×80 cm, lico zewn. X = +1.36 m -> dokładnie 90 cm przejścia do wyspy!)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: vest.benchEastWallCenterX,
        thickness: 0.10,
        start: -5.70,
        end: vest.southWallCenterZ + 0.05,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [],
      });

      // 3) ZMIANA 9 & 12: Zabudowa zejścia do piwnicy + POWIĘKSZONE WC GOŚCINNE (110×226 cm w świetle wg CAD!)
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -1.48,
        thickness: 0.12,
        start: 0.02,
        end: wc.westWallCenterX + 0.04,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [
          {
            cMin: 0.12,
            cMax: 0.92,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'gf-bsm-reno',
            label: 'Drzwi zejścia do piwnicy',
            openAngle: 1.45,
            initialOpen: false,
          },
        ],
      });
      // Północna ścianka WC (Z = -2.70 m, zewn. lico -2.76 m -> dokładnie 94 cm przejścia do wyspy!)
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: wc.northWallCenterZ,
        thickness: 0.12,
        start: wc.westWallCenterX - 0.04,
        end: wc.eastOuterX,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [
          {
            cMin: wc.doorXMin,
            cMax: wc.doorXMax,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'gf-wc-reno',
            label: 'Drzwi WC gościnnego (80×206)',
            openAngle: -1.45,
            initialOpen: false,
          },
        ],
      });
      // Ścianka zachodnia WC przy klatce schodowej (X = +1.00) oraz ścianka wschodnia WC (X = +2.20, plecy dla magic corner + 44 + lodówki 101!)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: wc.westWallCenterX,
        thickness: 0.08,
        start: wc.northOuterZ,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [],
      });
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: wc.eastWallCenterX,
        thickness: 0.12,
        start: wc.northOuterZ,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this._matNew(this.mats.parisianWall),
        openings: [],
      });

      // W trybie Diff: czerwone duchy wyburzonych ścianek działowych (kuchnia, pokój frontowy, stare WC) – ZMIANA 9!
      this._addDemolishGhost(group, 0.12, y1 - y0, 3.25, 1.05, (y0 + y1) * 0.5, -4.075, 'SciankaPokojuFront_Z9');
      this._addDemolishGhost(group, 4.07, y1 - y0, 0.12, 3.08, (y0 + y1) * 0.5, -2.45, 'SciankaKuchniaPokoj_Z9');
      this._addDemolishGhost(group, 0.12, y1 - y0, 1.10, 1.95, (y0 + y1) * 0.5, -1.90, 'SciankaDrzwiKuchni_Z9');

      // 4) Hiperrealistyczne wyposażenie parteru wg projektu funkcjonalnego (Wariant B domyślny lub Wariant A)
      this.interiorDesign.buildGroundFloorInteriors(interiorsGroup, y0, y1, options);
    } else {
      // STAN ISTNIEJĄCY (1966 / 1955)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: -1.08,
        thickness: tInt,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.interiorWall,
        openings: [
          { cMin: -4.45, cMax: -2.85, yMin: y0, yMax: y0 + 2.18, type: 'salonPortalDoor' },
        ],
      });

      // Szczelny biały portal drzwi wejściowych przylegający do elewacji (Z: -6.20..-6.08),
      // zwężony czysto pomiędzy przyścienne słupy ganku (X: -0.71..+0.67) i docięty pod podbitką daszku (Y <= 3.96 m)!
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -6.14,
        thickness: 0.12,
        start: -0.71,
        end: 0.67,
        yBottom: y0,
        yTop: y0 + 2.36,
        material: this.mats.facadePlaster,
        openings: [
          { cMin: -0.57, cMax: 0.53, yMin: y0, yMax: y0 + 2.10, type: 'entryDoor' },
        ],
      });

      // Biała profilowana opaska drzwi wejściowych na licu portalu (jak na zdjęciu z natury)
      const trimMat = this.mats.moldingWhite || this.mats.windowFrameWhite;
      const trimTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.03), trimMat);
      trimTop.position.set(-0.02, y0 + 2.14, -6.21);
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.18, 0.03), trimMat);
      trimL.position.set(-0.605, y0 + 1.09, -6.21);
      const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.18, 0.03), trimMat);
      trimR.position.set(0.565, y0 + 1.09, -6.21);
      group.add(trimTop, trimL, trimR);

      // Szafy wnękowe wiatrołapu cofnięte ściśle do WNĘTRZA budynku (Z: -5.70..-5.27 – zero wystawania przez elewację!)
      for (const xSide of [-0.745, 0.705]) {
        const closetBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, y1 - y0, 0.43),
          this.mats.oakParquet
        );
        closetBox.position.set(xSide, (y0 + y1) * 0.5, -5.485);
        closetBox.castShadow = true;
        closetBox.receiveShadow = true;
        closetBox.userData.isWallCollider = true;
        group.add(closetBox);
      }

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -5.27,
        thickness: tPart,
        start: -1.08,
        end: 1.05,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [
          { cMin: -0.62, cMax: 0.58, yMin: y0, yMax: y0 + 2.05, type: 'vestibuleInnerDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 1.05,
        thickness: tPart,
        start: zNorth + tExt,
        end: -2.45,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -2.45,
        thickness: tPart,
        start: 1.05,
        end: xFront - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [
          { cMin: 1.10, cMax: 1.90, yMin: y0, yMax: y0 + 2.02, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 1.95,
        thickness: tPart,
        start: -2.45,
        end: -1.35,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [
          { cMin: -2.30, cMax: -1.50, yMin: y0, yMax: y0 + 2.02, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -1.35,
        thickness: 0.10,
        start: 0.02,
        end: 2.22,
        yBottom: y0,
        yTop: y1,
        material: this.mats.interiorWall,
        openings: [
          { cMin: 0.14, cMax: 0.90, yMin: y0, yMax: y0 + 2.02, type: 'interiorDoor' },
          { cMin: 1.15, cMax: 1.75, yMin: y0, yMax: y0 + 2.02, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 2.22,
        thickness: tPart,
        start: -1.35,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 1.02,
        thickness: tPart,
        start: -1.35,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildGroundFloorInteriors(interiorsGroup, y0, options);
    }
  }

  // ==========================================================================
  // I PIĘTRO (PIĘTRO 1: Y = +4.70 m .. +7.28 m) + TARAS + GZYMS
  // ==========================================================================
  _buildFirstFloor(group, interiorsGroup, walkables, options) {
    const isReno = Boolean(options.isRenovation);
    const y0 = ELEVATIONS.FIRST_FLOOR;   // +4.70 m
    const y1 = ELEVATIONS.FIRST_CEILING; // +7.28 m
    const tExt = WALL_THICKNESS.EXT_MAIN;
    const tInt = WALL_THICKNESS.INT_LOAD_BEARING;
    const tPart = WALL_THICKNESS.PARTITION;

    const xFront = BUILDING_DIMS.X_FRONT_FACE;        // +5.50 m
    const xMainRear = BUILDING_DIMS.X_MAIN_REAR_FACE; // -5.50 m
    const xVeranda = BUILDING_DIMS.X_VERANDA_FACE;    // -8.20 m
    const zSouth = BUILDING_DIMS.Z_PARTY_AXIS;        // 0.00 m
    const zNorth = BUILDING_DIMS.Z_NORTH_FACE;        // -6.08 m

    const addFloorTile = (x1, x2, z1, z2, mat) => {
      const geo = new THREE.BoxGeometry(Math.abs(x2 - x1), 0.04, Math.abs(z2 - z1));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) * 0.5, y0 + 0.02, (z1 + z2) * 0.5);
      mesh.receiveShadow = true;
      mesh.userData.isFloorSlab = true;
      group.add(mesh);
      walkables.push(mesh);
    };

    const f1Cad = isReno ? computeFirstFloorRenovationLayout() : null;

    if (isReno) {
      // Posadzki I piętra: matematycznie rozłączne prostokąty (zero Z-fightingu!) wg interiorFirstFloorPlanSpec.js
      const b = f1Cad.bathroom;
      const l = f1Cad.laundry;
      const r = f1Cad.eastRoom;
      addFloorTile(-5.15, -1.03, -5.70, -0.38, this.mats.oakParquet); // Sypialnia Główna + przeszklona Garderoba U
      addFloorTile(-1.03, r.wardrobeBackWallCenterX, -5.70, -2.85, this.mats.oakParquet); // Korytarz zachodni (1.54 m szer.)
      addFloorTile(r.wardrobeBackWallCenterX, b.westWallCenterX, r.doorWallCenterZ, -2.85, this.mats.oakParquet); // Korytarz przed Pokojem Wsch. i Łazienką
      addFloorTile(0.02, l.westWallCenterX, -2.85, l.northWallCenterZ, this.mats.oakParquet); // Spocznik przy schodach i pralni
      addFloorTile(l.westWallCenterX, b.westWallCenterX, -2.85, l.northWallCenterZ, this.mats.oakParquet); // Korytarz między Pralnią a Łazienką
      addFloorTile(r.wardrobeBackWallCenterX, b.westWallCenterX, -5.70, r.doorWallCenterZ, this.mats.oakParquet); // Wnęka szafy 192 i wejście Pokoju Wsch.
      addFloorTile(b.westWallCenterX, 5.12, -5.70, b.northWallCenterZ, this.mats.oakParquet); // Pokój Wschodni (część główna)
      addFloorTile(l.westWallCenterX, b.westWallCenterX, l.northWallCenterZ, -0.38, this._matNew(this.mats.gorsecikiTile)); // Pralnia 105×148 cm
      addFloorTile(b.westWallCenterX, 5.12, b.northWallCenterZ, -0.38, this._matNew(this.mats.gorsecikiTile)); // Powiększona Łazienka 287×268 cm
    } else {
      addFloorTile(-5.15, -1.03, -5.70, -0.38, this.mats.oakParquet);
      addFloorTile(-1.03, 0.02, -5.70, -3.085, this.mats.oakParquet);
      addFloorTile(0.02, 5.12, -5.70, -3.085, this.mats.oakParquet);
      addFloorTile(2.14, 5.12, -3.085, -2.29, this.mats.oakParquet);
      addFloorTile(1.03, 2.14, -3.085, -2.99, this.mats.oakParquet);
      addFloorTile(1.03, 2.14, -2.99, -1.27, this.mats.oakParquet);
      addFloorTile(0.02, 1.03, -3.085, -1.73, this.mats.oakParquet);
      addFloorTile(0.98, 1.03, -1.73, -1.27, this.mats.oakParquet);
      addFloorTile(-1.03, 0.02, -3.085, -2.19, this.mats.oakParquet);
      addFloorTile(1.03, 2.22, -1.27, -0.38, this.mats.terrazzo);
      addFloorTile(2.14, 2.22, -2.29, -1.27, this.mats.verandaMosaic);
      addFloorTile(2.22, 5.12, -2.29, -0.38, this.mats.verandaMosaic);
    }

    // Płyta i balustrada TARASU OGRODOWEGO nad werandą (15,9 m²)
    if (options.includeVeranda1966) {
      addFloorTile(xVeranda, xMainRear, zNorth, zSouth, this.mats.terraceTiles);
      this._buildTerraceBalustrade(group, xVeranda, xMainRear, zNorth, zSouth, y0);
    }

    // Ściana zewnętrzna WSCHODNIA I piętra (od ulicy frontowej)
    // UWAGA KONSERWATORSKA: Wszystkie okna frontowe od ulicy są wąskie jednoskrzydłowe (90 cm w osi parteru);
    // w trybie Przebudowy parapety skorygowane do hp 90 (y0 + 0.90 .. y0 + 2.40 m) wg CAD!
    const f1WinYMin = isReno ? f1Cad.windows.yMin : y0 + 0.78;
    const f1WinYMax = isReno ? f1Cad.windows.yMax : y0 + 2.33;
    this._buildWall(group, {
      axis: 'Z',
      fixedCoord: xFront - tExt * 0.5,
      thickness: tExt,
      start: zNorth,
      end: zSouth,
      yBottom: y0,
      yTop: y1,
      material: this.mats.facadePlaster,
      openings: [
        { cMin: -4.53, cMax: -3.63, yMin: f1WinYMin, yMax: f1WinYMax, type: 'window1' },
        { cMin: -1.95, cMax: -1.05, yMin: f1WinYMin, yMax: f1WinYMax, type: 'window1' },
      ],
    });

    // Ściana zewnętrzna PÓŁNOCNA I piętra (od wejścia)
    this._buildWall(group, {
      axis: 'X',
      fixedCoord: zNorth + tExt * 0.5,
      thickness: tExt,
      start: xMainRear,
      end: xFront - tExt,
      yBottom: y0,
      yTop: y1,
      material: this.mats.facadePlaster,
      openings: [
        { cMin: -3.95, cMax: -2.40, yMin: f1WinYMin, yMax: f1WinYMax, type: 'window2' },
        { cMin: 2.35,  cMax: 3.85,  yMin: f1WinYMin, yMax: f1WinYMax, type: 'window2' },
      ],
    });

    // Ściana POŁUDNIOWA I piętra (dylatacyjna / kominowa)
    this._buildWall(group, {
      axis: 'X',
      fixedCoord: zSouth - tExt * 0.5,
      thickness: tExt,
      start: xMainRear,
      end: xFront - tExt,
      yBottom: y0,
      yTop: y1,
      material: this.mats.interiorWall,
      openings: [],
    });

    // Ściana ZACHODNIA I piętra (od ogrodu / tarasu, X = -5.50 m)
    this._buildWall(group, {
      axis: 'Z',
      fixedCoord: xMainRear + tExt * 0.5,
      thickness: tExt,
      start: zNorth + tExt,
      end: zSouth - tExt,
      yBottom: y0,
      yTop: y1,
      material: this.mats.facadePlaster,
      openings: [
        { cMin: -3.40, cMax: -1.90, yMin: y0 + 0.05, yMax: y0 + 2.15, type: 'balconyPortfenetr' },
      ],
    });

    // ŚCIANY WEWNĘTRZNE I PIĘTRA
    if (isReno) {
      const partMat = this._matNew(this.mats.parisianWall);

      // 1) Główna ściana poprzeczna na X = -1.03 m (oddzielająca Sypialnię Główną i Garderobę od klatki i korytarza)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: -1.03,
        thickness: 0.18,
        start: zNorth + tExt,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.parisianWall,
        openings: [
          {
            cMin: -3.55,
            cMax: -2.75,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'f1-master-door',
            label: 'Drzwi Sypialni Głównej',
            openAngle: 1.42,
            initialOpen: false,
          },
        ],
      });

      // 2) PRZESZKLONA ŚCIANA LOFTOWA GARDEROBY EN-SUITE Z OTWIERANYMI SZKLANYMI DRZWIAMI (Z = -3.75 m, X: -5.15..-1.03 m)
      //    Przepuszcza światło dzienne z północnego okna hp 90 wprost do Sypialni Głównej!
      const glassFrameMat = this._matNew(this.mats.hsFrameDark, true);
      const yGlassTop = y0 + 2.38;
      const doorH = 2.34;
      const doorYMid = y0 + 0.04 + doorH * 0.5;
      // Nadproże nad przeszkleniem (miejsce na kasetę ekranu projekcyjnego!)
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(4.12, y1 - yGlassTop, 0.10),
        partMat
      );
      header.position.set(-3.09, yGlassTop + (y1 - yGlassTop) * 0.5, -3.75);
      header.userData.isWallCollider = true;
      group.add(header);
      // Górna belka ramy loftowej
      const loftRailTop = new THREE.Mesh(new THREE.BoxGeometry(4.12, 0.05, 0.065), glassFrameMat);
      loftRailTop.position.set(-3.09, yGlassTop - 0.02, -3.75);
      group.add(loftRailTop);

      // Helper do budowy stałej witryny bocznej (za bocznymi skrzydłami szaf garderoby)
      const addLoftSidelight = (x1, x2) => {
        const sw = Math.abs(x2 - x1);
        const xc = (x1 + x2) * 0.5;
        const sideGrp = new THREE.Group();
        sideGrp.position.set(xc, doorYMid, -3.75);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(sw - 0.08, doorH - 0.08, 0.018), this.mats.loftGlass);
        pane.userData.isGlassPane = true;
        pane.userData.isWindowCollider = true;
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH, 0.055), glassFrameMat);
        postL.position.x = -sw * 0.5 + 0.0225;
        const postR = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH, 0.055), glassFrameMat);
        postR.position.x = sw * 0.5 - 0.0225;
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.045, 0.055), glassFrameMat);
        botRail.position.y = -doorH * 0.5 + 0.0225;
        sideGrp.add(pane, postL, postR, botRail);
        for (const ty of [-0.42, 0.32]) {
          const trans = new THREE.Mesh(new THREE.BoxGeometry(sw - 0.06, 0.026, 0.042), glassFrameMat);
          trans.position.y = ty;
          sideGrp.add(trans);
        }
        group.add(sideGrp);
      };
      addLoftSidelight(-5.15, -3.80);
      addLoftSidelight(-2.38, -1.03);

      // DWIE INTERAKTYWNE OTWIERANE SZKLANE DRZWI DO GARDEROBY (X: -3.80..-2.38, otwierane do wnętrza garderoby -Z!)
      // Kliknij dowolne skrzydło w trybie Orbit lub podejdź / wciśnij [E] w trybie Spaceru!
      const leafW = 0.695;
      const markWardrobeDoor = (pivot, doorDef) => {
        pivot.userData.doorDef = doorDef;
        pivot.traverse((c) => {
          if (c !== pivot && c.isMesh) {
            c.userData.isInteractiveDoor = true;
          }
        });
      };
      for (const side of [-1, 1]) {
        // side = -1 -> zawias zachodni (-3.80), skrzydło rośnie w +X, openAngle = +1.48 (otwarcie na północ -Z do garderoby!)
        // side = +1 -> zawias wschodni (-2.38), skrzydło rośnie w -X, openAngle = -1.48 (otwarcie na północ -Z do garderoby!)
        const dir = -side; // +1 dla zachodniego, -1 dla wschodniego
        const hingeX = side < 0 ? -3.80 : -2.38;
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, doorYMid, -3.75);

        const gPane = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - 0.07, doorH - 0.09, 0.018),
          this.mats.loftGlass
        );
        gPane.position.x = dir * leafW * 0.5;
        gPane.userData.isGlassPane = true;

        const topR = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.042, 0.045), glassFrameMat);
        topR.position.set(dir * leafW * 0.5, doorH * 0.5 - 0.021, 0);
        const botR = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.048, 0.045), glassFrameMat);
        botR.position.set(dir * leafW * 0.5, -doorH * 0.5 + 0.024, 0);
        const stileHinge = new THREE.Mesh(new THREE.BoxGeometry(0.038, doorH, 0.045), glassFrameMat);
        stileHinge.position.x = dir * 0.019;
        const stileLatch = new THREE.Mesh(new THREE.BoxGeometry(0.038, doorH, 0.045), glassFrameMat);
        stileLatch.position.x = dir * (leafW - 0.019);

        // Szprosy loftowe poziome
        for (const ty of [-0.42, 0.32]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.05, 0.024, 0.036), glassFrameMat);
          bar.position.set(dir * leafW * 0.5, ty, 0);
          pivot.add(bar);
        }

        // Smukły mosiężny pochwyt obustronny (sygnał wizualny otwieranych drzwi!)
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.095), this.mats.brushedBrass);
        pull.position.set(dir * (leafW - 0.065), -0.08, 0);

        pivot.add(gPane, topR, botR, stileHinge, stileLatch, pull);
        markWardrobeDoor(pivot, {
          id: side < 0 ? 'f1-wardrobe-glass-W' : 'f1-wardrobe-glass-E',
          pairId: 'f1-wardrobe-glass',
          label: 'Szklane drzwi garderoby',
          closedAngle: 0,
          openAngle: dir * 1.48,
          initialOpen: false,
          materialType: 'glass',
        });
        group.add(pivot);
      }

      // 3–6) STREFA WSCHODNIA I PIĘTRA 1:1 WG CAD (interiorFirstFloorPlanSpec.js):
      //      Łazienka 287×268 + Pralnia 105×148 + Pokój Wschodni 287×254 z wnęką szafy 192×60 cm!
      const b = f1Cad.bathroom;
      const l = f1Cad.laundry;
      const r = f1Cad.eastRoom;

      // 3) Ściana oddzielająca powiększoną Łazienkę od Pokoju Wschodniego (Z = -3.11 m, gr. 10 cm)
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: b.northWallCenterZ,
        thickness: 0.10,
        start: b.westOuterX,
        end: xFront - tExt,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [],
      });

      // 4) Ściana zachodnia Łazienki (X = +2.19 m, gr. 12 cm, Z: -3.78..-0.38 m) + odcinek przy regale Pokoju Wsch.
      //    Drzwi łazienki 80×206 (Z: -2.96..-2.16): zawias od północy (cMin -> local +X), otwierane +X do wnętrza łazienki!
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: b.westWallCenterX,
        thickness: 0.12,
        start: r.doorWallCenterZ - 0.05,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [
          {
            cMin: b.doorZMin,
            cMax: b.doorZMax,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'f1-bath-reno',
            label: 'Drzwi Łazienki I piętra (80×206)',
            hingeAtPlusLocalX: true, // zawias od północy (-2.96 m), otwarcie +X wzdłuż ściany północnej łazienki!
            openAngle: 1.45,
            initialOpen: false,
          },
        ],
      });

      // 5) Pokój Wschodni: ścianka drzwiowa w osi E–W (Z = -3.73 m) z uskokiem na wnękę szafy 192×60 cm!
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: r.doorWallCenterZ,
        thickness: 0.10,
        start: r.wardrobeBackWallOuterX,
        end: b.westOuterX,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [
          {
            cMin: r.doorXMin,
            cMax: r.doorXMax,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'f1-kids-door',
            label: 'Drzwi Pokoju Wschodniego (80×206)',
            openAngle: 1.45, // zawias od zachodu (+1.32 m przy szafie), otwierane na północ (-Z) do pokoju!
            initialOpen: false,
          },
        ],
      });
      // Ścianka tylna wnęki szafy 192 cm (X = +0.65 m, od strony korytarza; zostawia 1.54 m przejścia do Sypialni!)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: r.wardrobeBackWallCenterX,
        thickness: 0.10,
        start: zNorth + tExt,
        end: r.doorWallOuterZ,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [],
      });

      // 6) ZAMKNIĘTA PRALNIA (105 × 148 cm w świetle: X: +1.08..+2.13, Z: -1.86..-0.38 m)
      //    Ścianka zachodnia przy schodach (X = +1.03 m) + ścianka północna (Z = -1.91 m) z drzwiami 80×206 na zewnątrz (-Z)!
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: l.westWallCenterX,
        thickness: 0.10,
        start: l.northOuterZ,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [],
      });
      this._buildWall(group, {
        axis: 'X',
        fixedCoord: l.northWallCenterZ,
        thickness: 0.10,
        start: l.westOuterX,
        end: b.westOuterX,
        yBottom: y0,
        yTop: y1,
        material: partMat,
        openings: [
          {
            cMin: l.doorXMin,
            cMax: l.doorXMax,
            yMin: y0,
            yMax: y0 + 2.06,
            type: 'hingedDoor',
            id: 'f1-laundry-door',
            label: 'Drzwi Pralni (80×206)',
            openAngle: 1.45, // zawias od zachodu (+1.18 m przy schodach), otwierane na zewnątrz (-Z) do korytarza!
            initialOpen: false,
          },
        ],
      });

      // W trybie Diff: czerwone duchy usuniętego osobnego WC i starych ścianek działowych I piętra
      this._addDemolishGhost(group, 0.12, y1 - y0, 0.95, 2.22, (y0 + y1) * 0.5, -0.855, 'StareWCPietro_Z13');
      this._addDemolishGhost(group, 1.30, y1 - y0, 0.12, 1.63, (y0 + y1) * 0.5, -1.27, 'FrontWCPietro_Z13');
      this._addDemolishGhost(group, 0.12, y1 - y0, 1.78, 2.14, (y0 + y1) * 0.5, -2.16, 'StaraScianaLazienki_Z13');
      this._addDemolishGhost(group, 0.12, y1 - y0, 2.54, 0.02, (y0 + y1) * 0.5, -4.43, 'StaraScianaSypialni_Z13');
      this._addDemolishGhost(group, 2.12, y1 - y0, 0.15, 0.12, (y0 + y1) * 0.5, -3.085, 'StaraScianaKorytarza_Z13');

      this.interiorDesign.buildFirstFloorInteriors(interiorsGroup, y0, y1, options);
    } else {
      // STAN ISTNIEJĄCY I PIĘTRA (1966)
      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: -1.03,
        thickness: 0.18,
        start: -3.16,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.interiorWall,
        openings: [
          { cMin: -3.042, cMax: -2.178, yMin: y0, yMax: y0 + 2.04, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -3.085,
        thickness: 0.15,
        start: -0.94,
        end: 1.18,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 0.02,
        thickness: tPart,
        start: zNorth + tExt,
        end: -3.16,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -2.99,
        thickness: tPart,
        start: 1.12,
        end: 2.14,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [
          { cMin: 1.148, cMax: 2.012, yMin: y0, yMax: y0 + 2.04, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 2.14,
        thickness: tPart,
        start: -3.05,
        end: -1.27,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [
          { cMin: -2.162, cMax: -1.398, yMin: y0, yMax: y0 + 2.04, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -2.29,
        thickness: tPart,
        start: 2.20,
        end: xFront - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'X',
        fixedCoord: -1.27,
        thickness: tPart,
        start: 0.98,
        end: 2.28,
        yBottom: y0,
        yTop: y1,
        material: this.mats.interiorWall,
        openings: [
          { cMin: 1.098, cMax: 1.802, yMin: y0, yMax: y0 + 2.04, type: 'interiorDoor' },
        ],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 2.22,
        thickness: tPart,
        start: -1.33,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      this._buildWall(group, {
        axis: 'Z',
        fixedCoord: 1.03,
        thickness: 0.10,
        start: -1.33,
        end: zSouth - tExt,
        yBottom: y0,
        yTop: y1,
        material: this.mats.partitionWall,
        openings: [],
      });

      const stairCurbWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.96, 0.40),
        this.mats.wainscotingWood
      );
      stairCurbWall.position.set(1.02, y0 + 0.48, -1.53);
      stairCurbWall.userData.isWallCollider = true;
      group.add(stairCurbWall);

      this._buildFirstFloorInteriors(interiorsGroup, y0, options);
    }

    // Klasyczny profilowany GZYMS PODOKAPOWY CIĄGNIONY (Cornice) + rynny i rury spustowe
    this._buildCrownCorniceAndGutters(group, xFront, xMainRear, zNorth, zSouth, ELEVATIONS.ATTIC_FLOOR);
  }

  // ==========================================================================
  // PODDASZE / STRYCH (PIĘTRO 2: Y = +7.55 m)
  // ==========================================================================
  _buildAtticFloorAndPartitions(group, walkables, options = {}, interiorsGroup = null) {
    const isReno = Boolean(options.isRenovation);
    const y0 = ELEVATIONS.ATTIC_FLOOR; // +7.55 m
    const xFront = BUILDING_DIMS.X_FRONT_FACE - 0.38;
    const xRear = BUILDING_DIMS.X_MAIN_REAR_FACE + 0.38;
    const zNorth = BUILDING_DIMS.Z_NORTH_FACE + 0.38;
    const zSouth = -0.38;

    const floorMat = isReno ? this._matNew(this.mats.modernOakFloor) : this.mats.atticPineFloor;

    // Posadzka poddasza (z wycięciem otworu na schody strychowe)
    const addPineFloor = (x1, x2, z1, z2, mat = floorMat) => {
      const geo = new THREE.BoxGeometry(Math.abs(x2 - x1), 0.04, Math.abs(z2 - z1));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) * 0.5, y0 + 0.02, (z1 + z2) * 0.5);
      mesh.receiveShadow = true;
      mesh.userData.isFloorSlab = true;
      group.add(mesh);
      walkables.push(mesh);
    };

    if (isReno) {
      addPineFloor(1.02, xFront, zNorth, -2.25, floorMat);
      addPineFloor(1.02, xFront, -2.25, zSouth, this._matNew(this.mats.verandaMosaic)); // Łazienka na poddaszu
      addPineFloor(xRear, 1.02, zNorth, -2.19, floorMat);
      addPineFloor(0.02, 1.02, -2.19, -1.77, floorMat);
      addPineFloor(xRear, -0.94, -2.19, zSouth, floorMat);
    } else {
      addPineFloor(1.02, xFront, zNorth, zSouth);
      addPineFloor(xRear, 1.02, zNorth, -2.19);
      addPineFloor(0.02, 1.02, -2.19, -1.77);
      addPineFloor(xRear, -0.94, -2.19, zSouth);
    }

    // Drewniana balustrada ochronna wokół otworu schodowego na poddaszu
    const addAtticStairRail = (x1, z1, x2, z2) => {
      const lenX = Math.abs(x2 - x1);
      const lenZ = Math.abs(z2 - z1);
      const isX = lenX >= lenZ;
      const railH = 0.92;
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lenX : 0.06, 0.06, isX ? 0.06 : lenZ),
        isReno ? this._matNew(this.mats.hsFrameDark, true) : this.mats.oakStairs
      );
      topBar.position.set((x1 + x2) * 0.5, y0 + railH, (z1 + z2) * 0.5);
      group.add(topBar);

      const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, railH, 0.07), isReno ? this.mats.hsFrameDark : this.mats.oakStairs);
      post1.position.set(x1, y0 + railH * 0.5, z1);
      const post2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, railH, 0.07), isReno ? this.mats.hsFrameDark : this.mats.oakStairs);
      post2.position.set(x2, y0 + railH * 0.5, z2);
      group.add(post1, post2);

      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lenX : 0.08, railH, isX ? 0.08 : lenZ),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      col.position.set((x1 + x2) * 0.5, y0 + railH * 0.5, (z1 + z2) * 0.5);
      col.userData.isObstacleCollider = true;
      group.add(col);
    };
    addAtticStairRail(-0.94, -2.19, -0.94, -0.38);
    addAtticStairRail(-0.94, -2.19, 0.02, -2.19);
    addAtticStairRail(1.02, -1.77, 1.02, -0.38);

    // Ścianka kolankowa obwodowa (zawsze poniżej połaci dachu — ok. 28 cm przy licu zewnętrznym!)
    const kneeH = isReno ? 0.28 : 0.32;
    const kneeMat = isReno ? this._matNew(this.mats.gkDrywall) : this.mats.facadePlaster;
    const addKneeWall = (x1, z1, x2, z2) => {
      const lenX = Math.abs(x2 - x1);
      const lenZ = Math.abs(z2 - z1);
      const isX = lenX >= lenZ;
      const geo = new THREE.BoxGeometry(isX ? lenX : 0.25, kneeH, isX ? 0.25 : lenZ);
      const mesh = new THREE.Mesh(geo, kneeMat);
      mesh.position.set((x1 + x2) * 0.5, y0 + kneeH * 0.5, (z1 + z2) * 0.5);
      mesh.userData.isWallCollider = true;
      group.add(mesh);
    };
    addKneeWall(xRear, zNorth, xFront, zNorth);
    addKneeWall(xFront, zNorth, xFront, 0);
    addKneeWall(xRear, zNorth, xRear, 0);

    // ZMIANA 14: Ścianki działowe GK poddasza (2 gabinety + nowa łazienka przy kominie!)
    // Wszystkie ścianki przycinane dokładnie pod połać dachu kopertowego (nigdy nie wystają na zewnątrz!)
    if (isReno) {
      const gkMat = this._matNew(this.mats.gkDrywall);
      const yRidge = ELEVATIONS.ROOF_RIDGE; // 11.60 m
      const hRoof = yRidge - y0;            // 4.05 m
      const xEaves = ROOF_SPEC.eavesX;
      const zRidgeNorth = ROOF_SPEC.ridgeNorthZ;
      const runNorth = zRidgeNorth - ROOF_SPEC.eavesNorthZ;
      const roofCeilingAt = (x, z) => {
        const yEW = yRidge - hRoof * (Math.abs(x) / xEaves);
        const yN = z >= zRidgeNorth ? yRidge : yRidge - hRoof * ((zRidgeNorth - z) / runNorth);
        return Math.min(yEW, yN) - 0.38; // ściśle pod 30 cm izolacją i płytą GK!
      };

      // Pomocnik budujący ściankę poddasza ze skośną górną krawędzią dopasowaną do połaci dachu
      const addSlopedAtticWall = (axis, fixedCoord, thickness, cStart, cEnd, openings = []) => {
        const sorted = [...openings].sort((a, b) => a.cMin - b.cMin);
        const getTopY = (c) => (axis === 'X' ? roofCeilingAt(c, fixedCoord) : roofCeilingAt(fixedCoord, c));

        const addTrapezoidSpan = (c1, c2, yBot) => {
          if (c2 - c1 <= 0.02) return;
          const samples = [];
          const steps = Math.max(1, Math.ceil((c2 - c1) / 0.35));
          for (let i = 0; i <= steps; i++) {
            const c = c1 + ((c2 - c1) * i) / steps;
            const yt = Math.max(yBot + 0.02, getTopY(c));
            samples.push({ c, yt });
          }
          const shape = new THREE.Shape();
          shape.moveTo(samples[0].c, yBot);
          shape.lineTo(samples[samples.length - 1].c, yBot);
          for (let i = samples.length - 1; i >= 0; i--) {
            shape.lineTo(samples[i].c, samples[i].yt);
          }
          shape.closePath();

          const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
          geo.translate(0, 0, -thickness * 0.5);
          const mesh = new THREE.Mesh(geo, gkMat);
          if (axis === 'X') {
            mesh.position.set(0, 0, fixedCoord);
          } else {
            // Obrót o -PI/2 wokół osi Y mapuje lokalne X -> +Z!
            mesh.rotation.y = -Math.PI * 0.5;
            mesh.position.set(fixedCoord, 0, 0);
          }
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.isWallCollider = true;
          group.add(mesh);
        };

        let cursor = cStart;
        for (const op of sorted) {
          if (op.cMin > cursor) addTrapezoidSpan(cursor, op.cMin, y0);
          const topAtMid = Math.min(getTopY(op.cMin), getTopY(op.cMax));
          const doorTop = Math.min(op.yMax, topAtMid - 0.05);
          if (topAtMid > doorTop + 0.02) {
            addTrapezoidSpan(op.cMin, op.cMax, doorTop);
          }
          this._buildJoineryInOpening(group, axis, fixedCoord, thickness, { ...op, yMax: doorTop });
          cursor = op.cMax;
        }
        if (cursor < cEnd) addTrapezoidSpan(cursor, cEnd, y0);
      };

      // Wewnętrzna ścianka kolankowa GK (cofnięta pod skos tam gdzie h ≈ 0,85 m — jak na rzucie architekta!)
      const addInsetKnee = (x1, z1, x2, z2) => {
        const lx = Math.abs(x2 - x1);
        const lz = Math.abs(z2 - z1);
        const isX = lx >= lz;
        const h = Math.max(0.25, Math.min(0.85, roofCeilingAt((x1 + x2) * 0.5, (z1 + z2) * 0.5) - y0));
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(isX ? lx : 0.12, h, isX ? 0.12 : lz),
          gkMat
        );
        mesh.position.set((x1 + x2) * 0.5, y0 + h * 0.5, (z1 + z2) * 0.5);
        mesh.userData.isWallCollider = true;
        group.add(mesh);
      };
      addInsetKnee(-3.85, -4.45, -3.85, -0.40);
      addInsetKnee(3.85, -4.45, 3.85, -0.40);
      addInsetKnee(-3.85, -4.45, 3.85, -4.45);

      // 1) Ścianka oddzielająca Gabinet Zachodni (X = -1.05 m, Z: -4.45..-0.40) z drzwiami 80×195
      addSlopedAtticWall('Z', -1.05, 0.12, -4.45, -0.40, [
        { cMin: -3.15, cMax: -2.35, yMin: y0, yMax: y0 + 1.98, type: 'interiorDoor' },
      ]);

      // 2) Ścianka oddzielająca strefę wschodnią (Gabinet Wschodni + Łazienka) na X = +1.10 m
      addSlopedAtticWall('Z', 1.10, 0.12, -4.45, -0.40, [
        { cMin: -3.20, cMax: -2.40, yMin: y0, yMax: y0 + 1.98, type: 'interiorDoor' },
        { cMin: -2.10, cMax: -1.30, yMin: y0, yMax: y0 + 1.98, type: 'interiorDoor' },
      ]);

      // 3) Ścianka między Gabinetem Wschodnim a Łazienką poddasza (Z = -2.25 m, X: +1.10..+3.85)
      addSlopedAtticWall('X', -2.25, 0.12, 1.10, 3.85, []);

      // Kompleksowe wyposażenie poddasza (pokój gościnny/pracy zdalnej, pokój nastolatka z LEGO i LED, łazienka z prysznicem!)
      if (interiorsGroup) {
        this.interiorDesign.buildAtticInteriors(interiorsGroup, y0);
      }
    }

    // Ściana południowa kominowa na poddaszu (Z = -0.15 m — ściana oddzielenia bliźniaczego)
    const southPartyAtticWall = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(xFront - xRear), 2.75, 0.32),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    southPartyAtticWall.position.set((xRear + xFront) * 0.5, y0 + 1.375, -0.15);
    southPartyAtticWall.userData.isWallCollider = true;
    group.add(southPartyAtticWall);
  }

  // ==========================================================================
  // SCHODY ZABIEGOWE DĘBOWE (DOKŁADNA REKONSTRUKCJA ZE ZDJĘĆ Z NATURY)
  // ==========================================================================
  /**
   * Rekonstrukcja schodów dębowych zabiegowych (18 wzniosów Parter->I Piętro, 16 wzniosów I Piętro->Strych):
   * - Bieg dolny prosty (7 stopni): wznosi się na POŁUDNIE (+Z, od Z = -2.89 do Z = -1.35 m)
   *   wzdłuż zachodniej ściany Salonu (X od -0.94 do +0.02 m).
   * - Słup centralny dębowy (trzon zabiegu): w punkcie (X = +0.02 m, Z = -1.35 m), biegnie
   *   przez pełną wysokość klatki schodowej (widoczny w centrum zdjęć 2 i 3).
   * - Zabieg wachlarzowy 180° (8 stopni klinowych): trójkątno-trapezowe stopnie dębowe (ExtrudeGeometry)
   *   promieniujące ze słupa centralnego do prostokątnych ścian klatki (X_west = -0.94, Z_south = -0.39, X_east = +0.98),
   *   skręcające w lewo (z kierunku +Z -> +X -> -Z).
   * - Bieg górny wyjściowy (3 stopnie): wychodzi na PÓŁNOC (-Z, od Z = -1.35 do Z = -2.01 m)
   *   po wschodniej stronie słupa (X od +0.02 do +0.98 m) prosto na Półpiętro.
   * - Kuta balustrada ze ślimacznicami (S-scrolls) i dębowym pochwytem + białe otynkowane podniebienie biegów.
   */
  _buildOakWinderStairs(yBottom, yTop, totalSteps = 18, isMainFlight = true) {
    const group = new THREE.Group();
    group.name = `Oak_Winder_Stairs_${yBottom.toFixed(1)}`;

    const totalRise = yTop - yBottom;
    const riserH = totalRise / totalSteps; // ~0.1722 m dla Parter -> I Piętro

    const xWest = -0.94;   // Lico wschodnie ściany Salonu / Sypialni Głównej
    const xPivot = 0.02;   // Oś centralnego słupa dębowego (szerokość biegu = 0.96 m)
    const xEast = 0.98;    // Lico zachodnie ściany WC
    // Na parterze bieg dolny ma 8 stopni (Z od -2.91 do -1.35 m), a bieg górny 2 stopnie (Z od -1.35 do -1.73 m, dając dokładnie 128 cm podestu I piętra!).
    // Na I piętrze schody strychowe (14×21/21 wg rzutu 1966 r., dł. 183 cm od ściany płd.) mają 4 stopnie dolne po 21 cm (Z od -2.19 do -1.35 m, nosek na -2.21 m)
    // i 2 stopnie górne po 21 cm (Z od -1.35 do -1.77 m), zostawiając pełne 80 cm przejścia (Z od -3.01 do -2.21 m) do Sypialni Głównej!
    const zStart = isMainFlight ? -2.91 : -2.19;
    const zPivot = -1.35;  // Oś słupa centralnego i początek zabiegu 180°
    const zSouth = -0.39;  // Lico wewnętrzne południowej ściany dylatacyjnej (głęb. zabiegu = 0.96 m)

    const flightW = xPivot - xWest; // 0.96 m
    const treadThickness = 0.038;
    const nosing = 0.02;

    // ------------------------------------------------------------------------
    // 1. CENTRALNY SŁUP DĘBOWY KONSTRUKCYJNY (TRZON ZABIEGU)
    // ------------------------------------------------------------------------
    const columnHeight = totalRise + 1.15;
    const centralColumn = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, columnHeight, 0.12),
      this.mats.oakStairs
    );
    centralColumn.position.set(xPivot, yBottom + columnHeight * 0.5, zPivot);
    centralColumn.castShadow = true;
    centralColumn.receiveShadow = true;
    centralColumn.userData.isWallCollider = true;
    group.add(centralColumn);

    // Pionowa bariera kolizyjna balustrady wzdłuż biegu dolnego (od zStart do słupa centralnego zPivot)
    // Chroni awatara przed wejściem z boku na schody lub wypadnięciem przez balustradę schodową
    const railBarrierLen = Math.abs(zPivot - zStart);
    const railBarrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, totalRise * 0.55 + 0.95, railBarrierLen),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    railBarrier.position.set(
      xPivot,
      yBottom + (totalRise * 0.55 + 0.95) * 0.5,
      (zStart + zPivot) * 0.5
    );
    railBarrier.userData.isObstacleCollider = true;
    group.add(railBarrier);

    // Pionowa listwa cokołowa na słupie centralnym
    const columnTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, columnHeight, 0.04),
      this.mats.wainscotingWood
    );
    columnTrim.position.set(xPivot, yBottom + columnHeight * 0.5, zPivot - 0.05);
    group.add(columnTrim);

    // ------------------------------------------------------------------------
    // 2. BIEG DOLNY PROSTY (8 STOPNI NA PARTERZE / 4 STOPNIE PO 21 CM NA I PIĘTRZE W KIERUNKU +Z)
    // ------------------------------------------------------------------------
    const nLower = isMainFlight ? 8 : 4;
    const lowerRun = (zPivot - zStart) / nLower;
    const xLowerCenter = (xWest + xPivot) * 0.5; // -0.46 m

    for (let i = 0; i < nLower; i++) {
      const stepTopY = yBottom + (i + 1) * riserH;
      const zFront = zStart + i * lowerRun;
      const zBack = zFront + lowerRun;

      // Stopnica dębowa z wyoblonym noskiem od północy (-Z)
      const treadMesh = new THREE.Mesh(
        new THREE.BoxGeometry(flightW, treadThickness, lowerRun + nosing),
        this.mats.oakStairs
      );
      treadMesh.position.set(
        xLowerCenter,
        stepTopY - treadThickness * 0.5,
        (zFront + zBack) * 0.5 - nosing * 0.5
      );
      treadMesh.castShadow = true;
      treadMesh.receiveShadow = true;
      group.add(treadMesh);

      // Pełna podstopnica dębowa (zamykająca przestrzeń między stopniami)
      const riserMesh = new THREE.Mesh(
        new THREE.BoxGeometry(flightW - 0.01, riserH, 0.022),
        this.mats.wainscotingWood
      );
      riserMesh.position.set(xLowerCenter, stepTopY - riserH * 0.5, zFront + 0.01);
      riserMesh.receiveShadow = true;
      group.add(riserMesh);
    }

    // Policzek zewnętrzny (wschodni przy X = xPivot) oraz przyścienny (zachodni przy X = xWest)
    const lowerLenZ = zPivot - zStart;
    const lowerRiseTotal = nLower * riserH;
    const lowerDiag = Math.hypot(lowerLenZ, lowerRiseTotal);
    const lowerPitch = Math.atan2(lowerRiseTotal, lowerLenZ);

    const stringerLen = isMainFlight ? lowerDiag + 0.08 : lowerDiag - 0.04;
    const stringerZMid = (zStart + zPivot) * 0.5 + (isMainFlight ? 0 : 0.03);

    const outerStringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.22, stringerLen),
      this.mats.oakStairs
    );
    outerStringer.position.set(
      xPivot - 0.01,
      yBottom + lowerRiseTotal * 0.5 - 0.02,
      stringerZMid
    );
    outerStringer.rotation.x = -lowerPitch;
    outerStringer.castShadow = true;
    group.add(outerStringer);

    const wallStringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.22, stringerLen),
      this.mats.wainscotingWood
    );
    wallStringer.position.set(
      xWest + 0.015,
      yBottom + lowerRiseTotal * 0.5 - 0.01,
      stringerZMid
    );
    wallStringer.rotation.x = -lowerPitch;
    group.add(wallStringer);

    // Białe otynkowane podniebienie (soffit) pod biegiem dolnym
    const lowerSoffit = new THREE.Mesh(
      new THREE.BoxGeometry(flightW - 0.02, 0.06, stringerLen),
      this.mats.interiorWall
    );
    lowerSoffit.position.set(
      xLowerCenter,
      yBottom + lowerRiseTotal * 0.5 - 0.11,
      stringerZMid
    );
    lowerSoffit.rotation.x = -lowerPitch;
    group.add(lowerSoffit);

    // ------------------------------------------------------------------------
    // 3. ZABIEG WACHLARZOWY 180° (8 STOPNI KLINOWYCH WOKÓŁ SŁUPA CENTRALNEGO)
    // ------------------------------------------------------------------------
    const nWinder = 8; // 4 stopnie w ćwiartce SW + 4 stopnie w ćwiartce SE (jak na zdjęciu nr 2!)
    const radiusBox = 0.96; // odległość od słupa (xPivot, zPivot) do ścian: Zach., Płd., Wsch.

    // Funkcja zwracająca punkt (x, z) na zewnętrznym obrysie ścian klatki dla kąta alpha in [0, PI]
    // alpha = 0 -> Zachód (-X), alpha = PI/2 -> Południe (+Z), alpha = PI -> Wschód (+X)
    const getWallPointAtAngle = (alpha) => {
      const c = -Math.cos(alpha);
      const s = Math.sin(alpha);
      const maxComp = Math.max(Math.abs(c), Math.abs(s), 0.0001);
      const r = radiusBox / maxComp;
      return {
        x: xPivot + c * r,
        z: zPivot + s * r,
        r,
      };
    };

    for (let w = 0; w < nWinder; w++) {
      const stepIdx = nLower + w + 1;
      const stepTopY = yBottom + stepIdx * riserH;

      // Zakres kątowy klinowego stopnia zabiegowego (z lekką zakładką noska 0.035 rad)
      const a0 = (w / nWinder) * Math.PI - 0.025;
      const a1 = ((w + 1) / nWinder) * Math.PI;

      // Budujemy dokładny wielokąt 2D stopnia zabiegowego w płaszczyźnie (X, -Z) dla ExtrudeGeometry
      const shape = new THREE.Shape();
      shape.moveTo(xPivot, -zPivot);

      const sampleAngles = [Math.max(0, a0)];
      // Jeśli stopień obejmuje narożnik południowo-zachodni (PI/4) lub południowo-wschodni (3*PI/4), dodaj wierzchołek narożnika!
      const cornerSW = Math.PI * 0.25;
      const cornerSE = Math.PI * 0.75;
      if (a0 < cornerSW && a1 > cornerSW) sampleAngles.push(cornerSW);
      if (a0 < cornerSE && a1 > cornerSE) sampleAngles.push(cornerSE);
      sampleAngles.push(a1);

      for (const ang of sampleAngles) {
        const pt = getWallPointAtAngle(ang);
        shape.lineTo(pt.x, -pt.z);
      }
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: treadThickness,
        bevelEnabled: false,
      });
      // Po obróceniu o -PI/2 wokół osi X: lokalne (x, y, z) -> (x, z_extrude, -y) = (x, y_up, z)!
      extrudeGeo.rotateX(-Math.PI / 2);

      const wedgeTread = new THREE.Mesh(extrudeGeo, this.mats.oakStairs);
      wedgeTread.position.y = stepTopY - treadThickness;
      wedgeTread.castShadow = true;
      wedgeTread.receiveShadow = true;
      group.add(wedgeTread);

      // Pełna podstopnica promieniowa (radial riser) wzdłuż krawędzi natarcia stopnia zabiegowego
      const leadAng = Math.max(0, (w / nWinder) * Math.PI);
      const outerPt = getWallPointAtAngle(leadAng);
      const riserLen = outerPt.r;
      const riserGeo = new THREE.BoxGeometry(riserLen, riserH + 0.01, 0.024);
      const riserMesh = new THREE.Mesh(riserGeo, this.mats.wainscotingWood);
      riserMesh.position.set(
        (xPivot + outerPt.x) * 0.5,
        stepTopY - riserH * 0.5,
        (zPivot + outerPt.z) * 0.5
      );
      // Kierunek od słupa do ściany: (-cos(leadAng), +sin(leadAng))
      riserMesh.rotation.y = leadAng;
      riserMesh.castShadow = true;
      riserMesh.receiveShadow = true;
      group.add(riserMesh);

      // Białe otynkowane podniebienie (soffit) pod klinem zabiegu
      const soffitGeo = new THREE.ExtrudeGeometry(shape, {
        depth: riserH + 0.05,
        bevelEnabled: false,
      });
      soffitGeo.rotateX(-Math.PI / 2);
      const soffitMesh = new THREE.Mesh(soffitGeo, this.mats.interiorWall);
      soffitMesh.position.y = stepTopY - treadThickness - riserH - 0.04;
      group.add(soffitMesh);
    }

    // ------------------------------------------------------------------------
    // 4. BIEG GÓRNY WYJŚCIOWY (POZOSTAŁE STOPNIE W KIERUNKU PÓŁNOCNYM -Z NA PÓŁPIĘTRO)
    // ------------------------------------------------------------------------
    const nUpper = totalSteps - nLower - nWinder; // 2 stopnie dla parteru (18-8-8=2, Z = -1.73 -> 128 cm podestu), 2 po 21 cm dla strychu (14-4-8=2, Z = -1.77)
    const upperRun = isMainFlight ? 0.19 : 0.21;
    const xUpperCenter = (xPivot + xEast) * 0.5; // +0.50 m

    for (let u = 0; u < nUpper; u++) {
      const stepIdx = nLower + nWinder + u + 1;
      const stepTopY = yBottom + stepIdx * riserH;
      const zFront = zPivot - u * upperRun; // krawędź wchodząca (od południa)
      const zBack = zFront - upperRun;      // krawędź wychodząca (ku północy)

      const treadMesh = new THREE.Mesh(
        new THREE.BoxGeometry(flightW, treadThickness, upperRun + nosing),
        this.mats.oakStairs
      );
      treadMesh.position.set(
        xUpperCenter,
        stepTopY - treadThickness * 0.5,
        (zFront + zBack) * 0.5 + nosing * 0.5
      );
      treadMesh.castShadow = true;
      treadMesh.receiveShadow = true;
      group.add(treadMesh);

      const riserMesh = new THREE.Mesh(
        new THREE.BoxGeometry(flightW - 0.01, riserH + 0.01, 0.022),
        this.mats.wainscotingWood
      );
      riserMesh.position.set(xUpperCenter, stepTopY - riserH * 0.5, zFront - 0.01);
      group.add(riserMesh);
    }

    // Białe otynkowane podniebienie z charakterystycznym uskokiem pod górnym biegiem
    // (dokładnie jak biały sufit nad drzwiami do piwnicy na zdjęciu nr 1, 2 i 3!)
    const upperSoffitBlock = new THREE.Mesh(
      new THREE.BoxGeometry(flightW, 0.24, Math.max(1, nUpper) * upperRun + 0.08),
      this.mats.interiorWall
    );
    upperSoffitBlock.position.set(
      xUpperCenter,
      yTop - 0.22,
      zPivot - (Math.max(1, nUpper) * upperRun) * 0.5
    );
    group.add(upperSoffitBlock);

    // ------------------------------------------------------------------------
    // 5. KUTA BALUSTRADA ZE ŚLIMACZNICAMI (S-SCROLLS) I DĘBOWYM POCHWYTEM
    // ------------------------------------------------------------------------
    const railHeight = 0.90;
    // Słupek początkowy dębowy przy stopniu nr 1 (X = xPivot, Z = zStart)
    const startPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, railHeight + 0.12, 0.075),
      this.mats.oakStairs
    );
    startPost.position.set(xPivot - 0.01, yBottom + riserH + railHeight * 0.5, zStart + 0.04);
    startPost.castShadow = true;
    group.add(startPost);

    // Głowica słupka początkowego
    const startCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 12, 12),
      this.mats.oakStairs
    );
    startCap.position.set(xPivot - 0.01, yBottom + riserH + railHeight + 0.08, zStart + 0.04);
    group.add(startCap);

    // Pochwyt dębowy profilowany wznoszący się od słupka początkowego do słupa centralnego
    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.05, lowerDiag + 0.06),
      this.mats.oakStairs
    );
    handrail.position.set(
      xPivot - 0.01,
      yBottom + lowerRiseTotal * 0.5 + railHeight,
      (zStart + zPivot) * 0.5
    );
    handrail.rotation.x = -lowerPitch;
    handrail.castShadow = true;
    group.add(handrail);

    // Kute tralki pionowe i ślimacznice S-kształtne (widoczne na zdjęciu nr 3 w lewym dolnym rogu!)
    const nBalusters = 7;
    for (let b = 0; b < nBalusters; b++) {
      const t = (b + 0.5) / nBalusters;
      const bz = zStart + t * lowerLenZ;
      const byBase = yBottom + t * lowerRiseTotal + 0.06;
      const bH = railHeight - 0.08;

      // Pręt pionowy kuty
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, bH, 8),
        this.mats.railingSteel
      );
      rod.position.set(xPivot - 0.01, byBase + bH * 0.5, bz);
      group.add(rod);

      // Dekoracyjna kuta ślimacznica (C/S-scroll) co drugi słupek
      if (b % 2 === 1) {
        const scrollUpper = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.006, 8, 16, Math.PI * 1.35),
          this.mats.railingSteel
        );
        scrollUpper.rotation.y = Math.PI * 0.5;
        scrollUpper.position.set(xPivot - 0.01, byBase + bH * 0.62, bz + 0.05);
        group.add(scrollUpper);

        const scrollLower = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.006, 8, 16, Math.PI * 1.35),
          this.mats.railingSteel
        );
        scrollLower.rotation.y = -Math.PI * 0.5;
        scrollLower.position.set(xPivot - 0.01, byBase + bH * 0.36, bz - 0.05);
        group.add(scrollLower);
      }
    }

    return group;
  }

  // ==========================================================================
  // GANEK WEJŚCIOWY PÓŁNOCNY I SCHODY OGRODOWE WERANDY
  // ==========================================================================
  _buildNorthEntrancePorch(yGroundFloor) {
    const group = new THREE.Group();
    group.name = 'North_Entrance_Porch';

    const zWall = BUILDING_DIMS.Z_NORTH_FACE; // -6.08 m
    const zOuter = BUILDING_DIMS.Z_PORCH_OUTER; // -7.43 m
    const porchDepth = Math.abs(zOuter - zWall); // 1.35 m
    const porchWidth = 1.76;
    const xCenter = -0.02; // dokładnie w centralnej osi korytarza i wiatrołapu (1,61 m²)!
    const zMid = (zWall + zOuter) * 0.5;

    // 1. Podest wejściowy murowany na rzędnej Y = +1.60 m (jasny tynk + posadzka z płytek klinkierowych)
    const landingGeo = new THREE.BoxGeometry(porchWidth, yGroundFloor, porchDepth);
    const landing = new THREE.Mesh(landingGeo, this.mats.facadePlaster);
    landing.position.set(xCenter, yGroundFloor * 0.5, zMid);
    landing.castShadow = true;
    landing.receiveShadow = true;

    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(porchWidth + 0.06, 0.06, porchDepth + 0.06),
      this.mats.clinkerStairs
    );
    topSlab.position.set(xCenter, yGroundFloor - 0.02, zMid);
    topSlab.receiveShadow = true;
    group.add(landing, topSlab);

    // 2. 9 stopni zewnętrznych wyłożonych płytkami klinkierowymi, schodzących w kierunku wschodnim (+X)
    const stepsCount = 9;
    const stepRise = yGroundFloor / stepsCount;
    const stepRun = 0.29;
    const runTotal = stepsCount * stepRun; // 2.61 m
    const xStart = xCenter + porchWidth * 0.5; // +0.86 m
    const xEnd = xStart + runTotal; // +3.47 m
    const stairWidth = 1.22; // schowane czysto za gładkim otynkowanym policzkiem północnym

    for (let i = 0; i < stepsCount; i++) {
      const h = yGroundFloor - i * stepRise;
      const sx = xStart + (i + 0.5) * stepRun;
      const stepBlock = new THREE.Mesh(
        new THREE.BoxGeometry(stepRun + 0.01, h, stairWidth),
        this.mats.clinkerStairs
      );
      stepBlock.position.set(sx, h * 0.5, zWall - 0.64);
      stepBlock.castShadow = true;
      stepBlock.receiveShadow = true;
      group.add(stepBlock);
    }

    // Gładki otynkowany trójkątny policzek zewnętrzny (północny) zlicowany z cokołem podestu (jak na zdjęciu)
    const cheekWallShape = new THREE.Shape();
    cheekWallShape.moveTo(xStart - 0.02, 0);
    cheekWallShape.lineTo(xEnd + 0.02, 0);
    cheekWallShape.lineTo(xEnd + 0.02, 0.14);
    cheekWallShape.lineTo(xStart - 0.02, yGroundFloor);
    cheekWallShape.closePath();
    const cheekWallGeo = new THREE.ExtrudeGeometry(cheekWallShape, { depth: 0.10, bevelEnabled: false });
    cheekWallGeo.translate(0, 0, -0.05);
    const cheekWall = new THREE.Mesh(cheekWallGeo, this.mats.facadePlaster);
    cheekWall.position.z = zOuter + 0.05;
    cheekWall.castShadow = true;
    cheekWall.receiveShadow = true;
    group.add(cheekWall);

    // Skośna płytkowa nakrywa (policzki) po obu stronach biegu schodów
    const slopeLen = Math.hypot(runTotal, yGroundFloor);
    const slopeAngle = -Math.atan2(yGroundFloor, runTotal);
    const zRailNorth = zOuter + 0.09; // -7.34 m (zewnętrzna krawędź północna)
    const zRailSouth = zWall - 0.11;  // -6.19 m (krawędź przy elewacji północnej)

    for (const zCheek of [zRailNorth, zRailSouth]) {
      const cheekCap = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen + 0.08, 0.065, 0.16),
        this.mats.clinkerStairs
      );
      cheekCap.position.set(xStart + runTotal * 0.5, yGroundFloor * 0.5 + 0.02, zCheek);
      cheekCap.rotation.z = slopeAngle;
      cheekCap.castShadow = true;
      cheekCap.receiveShadow = true;
      group.add(cheekCap);
    }

    // 3. Masywne drewniane balustrady ciemnobrązowe (obustronne wzdłuż schodów + wokół podestu)
    // Wiernie wg zdjęć z natury: kwadratowe słupki z daszkami piramidalnymi + podwójne równoległe pochwyty
    const woodMat = this.mats.porchWoodDark;
    const xTopPost = xStart - 0.06; // +0.80 m (wschodni narożnik podestu)
    const xWestPost = xCenter - porchWidth * 0.5 + 0.08; // -0.82 m (zachodni narożnik podestu)
    const xBotPost = xEnd + 0.04; // +3.51 m (podstawa schodów)
    const railH = 0.86;

    // Pomocnik do precyzyjnego osadzenia skośnej lub poziomej belki drewnianej w płaszczyźnie XY (stałe Z)
    const addTimberRailXY = (x1, y1, x2, y2, z, hCross, wCross) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(len, hCross, wCross), woodMat);
      beam.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, z);
      beam.rotation.z = Math.atan2(dy, dx);
      beam.castShadow = true;
      beam.receiveShadow = true;
      group.add(beam);
    };

    // Dolne masywne słupki kwadratowe z daszkami piramidalnymi u stóp schodów (po obu stronach)
    for (const zp of [zRailNorth, zRailSouth]) {
      const botPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.96, 0.16), woodMat);
      botPost.position.set(xBotPost, 0.48, zp);
      botPost.castShadow = true;
      botPost.receiveShadow = true;
      botPost.userData.isObstacleCollider = true;
      group.add(botPost);

      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.028, 0.215), woodMat);
      capBrim.position.set(xBotPost, 0.974, zp);
      capBrim.castShadow = true;
      group.add(capBrim);

      const capPyramid = new THREE.Mesh(new THREE.ConeGeometry(0.148, 0.065, 4), woodMat);
      capPyramid.position.set(xBotPost, 1.02, zp);
      capPyramid.rotation.y = Math.PI * 0.25;
      capPyramid.castShadow = true;
      group.add(capPyramid);

      // Podwójna skośna drewniana poręcz wzdłuż biegu (górny masywny pochwyt + równoległa belka dolna)
      addTimberRailXY(xTopPost, yGroundFloor + railH, xBotPost, railH, zp, 0.085, 0.095);
      addTimberRailXY(xTopPost, yGroundFloor + railH - 0.26, xBotPost, railH - 0.26, zp, 0.06, 0.065);
    }

    // 4 kwadratowe słupy drewniane ganku (cokoły balustradowe z gzymsem + słupy nośne daszku)
    const canopyPostTopY = yGroundFloor + 2.34;
    const pedestalH = 0.92;
    const upperColH = canopyPostTopY - (yGroundFloor + pedestalH);
    const porchPostCoords = [
      [xTopPost, zRailNorth],
      [xTopPost, zRailSouth],
      [xWestPost, zRailNorth],
      [xWestPost, zRailSouth],
    ];

    for (const [px, pz] of porchPostCoords) {
      // Kwadratowy cokół słupka balustradowego (Y = yGroundFloor .. +0.92 m)
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.155, pedestalH, 0.155), woodMat);
      ped.position.set(px, yGroundFloor + pedestalH * 0.5, pz);
      ped.castShadow = true;
      ped.receiveShadow = true;
      ped.userData.isObstacleCollider = true;
      group.add(ped);

      // Ozdobny kołnierz / gzyms cokołu
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), woodMat);
      collar.position.set(px, yGroundFloor + pedestalH, pz);
      collar.castShadow = true;
      group.add(collar);

      // Kwadratowy słup drewniany podtrzymujący daszek nad gankiem
      const upperCol = new THREE.Mesh(new THREE.BoxGeometry(0.11, upperColH, 0.11), woodMat);
      upperCol.position.set(px, yGroundFloor + pedestalH + upperColH * 0.5, pz);
      upperCol.castShadow = true;
      upperCol.userData.isObstacleCollider = true;
      group.add(upperCol);
    }

    // Poziome drewniane poręcze zamykające północną i zachodnią krawędź podestu ganku
    const northSpan = xTopPost - xWestPost;
    for (const [yOff, hC, wC] of [[railH, 0.085, 0.095], [railH - 0.26, 0.06, 0.065]]) {
      const nRail = new THREE.Mesh(new THREE.BoxGeometry(northSpan, hC, wC), woodMat);
      nRail.position.set((xWestPost + xTopPost) * 0.5, yGroundFloor + yOff, zRailNorth);
      nRail.castShadow = true;
      group.add(nRail);

      const westSpan = Math.abs(zRailSouth - zRailNorth);
      const wRail = new THREE.Mesh(new THREE.BoxGeometry(wC, hC, westSpan), woodMat);
      wRail.position.set(xWestPost, yGroundFloor + yOff, (zRailNorth + zRailSouth) * 0.5);
      wRail.castShadow = true;
      group.add(wRail);
    }

    // Bariery kolizyjne wokół podestu wejściowego (+1.60 m) i biegu schodów zewnętrznych
    const addPorchCollider = (cx, cz, sx, sz) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(sx, yGroundFloor + 0.95, sz),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      m.position.set(cx, (yGroundFloor + 0.95) * 0.5, cz);
      m.userData.isObstacleCollider = true;
      group.add(m);
    };
    addPorchCollider(xCenter - porchWidth * 0.5, zMid, 0.08, porchDepth);
    addPorchCollider(xCenter, zOuter, porchWidth, 0.08);
    addPorchCollider(xStart + runTotal * 0.5, zRailNorth, runTotal, 0.08);

    // 4. Prawdziwy trójspadowy daszek nad gankiem kryty dachówką karpiówką (wierzchołek przy ścianie,
    // bez 4. połaci wchodzącej w mur!), z gąsiorami, brązową podbitką, srebrną rynną i wiszącą latarenką
    const canopyOverhang = 0.22;
    const xEaveW = xCenter - porchWidth * 0.5 - canopyOverhang; // -1.12 m
    const xEaveE = xCenter + porchWidth * 0.5 + canopyOverhang; // +1.08 m (szer. okapu 2.20 m)
    const zEaveN = zOuter - canopyOverhang;                     // -7.65 m (wysięg 1.57 m)
    const yEave = yGroundFloor + 2.38;                          // +3.98 m (oparty czysto na 4 słupach)
    const yPeak = yGroundFloor + 3.48;                          // +5.08 m (40 cm poniżej parapetów I p.)
    const apexWall = new THREE.Vector3(xCenter, yPeak, zWall);

    // Ciemnobrązowa podbitka drewniana pod daszkiem + jasna listwa okapowa
    const soffitW = xEaveE - xEaveW - 0.06;
    const soffitD = Math.abs(zEaveN - zWall) - 0.04;
    const woodSoffit = new THREE.Mesh(
      new THREE.BoxGeometry(soffitW, 0.075, soffitD),
      woodMat
    );
    woodSoffit.position.set(xCenter, yEave - 0.038, (zWall + zEaveN) * 0.5);
    woodSoffit.castShadow = true;
    woodSoffit.receiveShadow = true;
    group.add(woodSoffit);

    // Pomocnik budujący grubą trójkątną połać z karpiówki z poprawnym spływem UV
    const addCanopyTri = (p0, p1, p2, uScale, vScale, name) => {
      const thickness = 0.065;
      const e1 = new THREE.Vector3().subVectors(p1, p0);
      const e2 = new THREE.Vector3().subVectors(p2, p0);
      const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (normal.y < 0) normal.negate();
      const pts = [p0, p1, p2];
      const topPts = pts.map((p) => p.clone().addScaledVector(normal, thickness));

      const positions = [
        topPts[0].x, topPts[0].y, topPts[0].z,
        topPts[1].x, topPts[1].y, topPts[1].z,
        topPts[2].x, topPts[2].y, topPts[2].z,
        pts[2].x, pts[2].y, pts[2].z,
        pts[1].x, pts[1].y, pts[1].z,
        pts[0].x, pts[0].y, pts[0].z,
      ];
      const uvs = [
        0, 0,
        uScale, 0,
        uScale * 0.5, vScale,
        uScale * 0.5, vScale,
        uScale, 0,
        0, 0,
      ];
      const indices = [0, 1, 2, 3, 4, 5];

      for (let i = 0; i < 3; i++) {
        const ni = (i + 1) % 3;
        const base = positions.length / 3;
        positions.push(
          pts[i].x, pts[i].y, pts[i].z,
          pts[ni].x, pts[ni].y, pts[ni].z,
          topPts[ni].x, topPts[ni].y, topPts[ni].z,
          topPts[i].x, topPts[i].y, topPts[i].z
        );
        uvs.push(0, 0, 0.5, 0, 0.5, 0.12, 0, 0.12);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, this.mats.roofTileKarpiowka);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = name;
      group.add(mesh);
    };

    // 3 trójkątne połacie zbiegające się w jednym szczycie przy elewacji północnej (jak na zdjęciu!)
    addCanopyTri(
      new THREE.Vector3(xEaveE, yEave, zEaveN),
      new THREE.Vector3(xEaveW, yEave, zEaveN),
      apexWall,
      1.10,
      0.95,
      'Daszek ganku – połać północna'
    );
    addCanopyTri(
      new THREE.Vector3(xEaveE, yEave, zWall),
      new THREE.Vector3(xEaveE, yEave, zEaveN),
      apexWall,
      0.85,
      0.90,
      'Daszek ganku – połać wschodnia'
    );
    addCanopyTri(
      new THREE.Vector3(xEaveW, yEave, zEaveN),
      new THREE.Vector3(xEaveW, yEave, zWall),
      apexWall,
      0.85,
      0.90,
      'Daszek ganku – połać zachodnia'
    );

    // Wyraziste ceramiczne gąsiory narożne (NE i NW) wzdłuż obu krawężnic aż do szczytu przy murze
    const addRidgeCap = (p1, p2) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const ridge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.064, dir.length() + 0.04, 10),
        this.mats.ridgeTileMat
      );
      ridge.position.addVectors(p1, p2).multiplyScalar(0.5);
      ridge.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      ridge.castShadow = true;
      group.add(ridge);
    };
    addRidgeCap(new THREE.Vector3(xEaveE, yEave + 0.06, zEaveN), new THREE.Vector3(xCenter, yPeak + 0.06, zWall));
    addRidgeCap(new THREE.Vector3(xEaveW, yEave + 0.06, zEaveN), new THREE.Vector3(xCenter, yPeak + 0.06, zWall));

    // Obróbki blacharskie przyścienne (E i W) + półokrągła jasnoszara rynna cynkowa na 3 okapach
    const gutMat = this.mats.zincFlashing;
    for (const xCorner of [xEaveE, xEaveW]) {
      const fA = new THREE.Vector3(xCorner, yEave + 0.06, zWall - 0.03);
      const fB = new THREE.Vector3(xCenter, yPeak + 0.06, zWall - 0.03);
      const fDir = new THREE.Vector3().subVectors(fB, fA);
      const flash = new THREE.Mesh(new THREE.BoxGeometry(0.055, fDir.length(), 0.06), gutMat);
      flash.position.addVectors(fA, fB).multiplyScalar(0.5);
      flash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fDir.normalize());
      group.add(flash);
    }

    const gN = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, xEaveE - xEaveW + 0.08, 10), gutMat);
    gN.rotation.z = Math.PI * 0.5;
    gN.position.set(xCenter, yEave - 0.015, zEaveN - 0.035);
    const gE = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, Math.abs(zEaveN - zWall) + 0.04, 10), gutMat);
    gE.rotation.x = Math.PI * 0.5;
    gE.position.set(xEaveE + 0.035, yEave - 0.015, (zWall + zEaveN) * 0.5);
    const gW = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, Math.abs(zEaveN - zWall) + 0.04, 10), gutMat);
    gW.rotation.x = Math.PI * 0.5;
    gW.position.set(xEaveW - 0.035, yEave - 0.015, (zWall + zEaveN) * 0.5);
    group.add(gN, gE, gW);

    // Czarna wisząca latarenka wejściowa pod drewnianą podbitką (jak na zdjęciu!)
    const lanternChain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), this.mats.railingSteel);
    lanternChain.position.set(xCenter, yEave - 0.18, zMid);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 6), this.mats.railingSteel);
    lanternCap.position.set(xCenter, yEave - 0.30, zMid);
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.16, 6), this.mats.ledWarmGlow);
    lanternGlass.position.set(xCenter, yEave - 0.41, zMid);
    group.add(lanternChain, lanternCap, lanternGlass);

    return group;
  }

  _buildGardenVerandaStairs(yGroundFloor) {
    // Schody z werandy do ogrodu bezpośrednio przed przeszklonymi drzwiami w ścianie ZACHODNIEJ
    // (X = -8.20 m, oś Z = -4.925 m, Z od -5.48 do -4.37 m), dokładnie jak na fotografii z natury:
    // - górny podest przy progu drzwiowym,
    // - stopnie wyłożone czerwoną terakotą/klinkierem z bocznymi policzkami schodzące na zachód (-X),
    // - obustronne ocynkowane (jasnoszare) poręcze z giętej rury stalowej: kotwione w ścianie werandy,
    //   2 pionowe słupki wsporcze na stronę oraz charakterystyczne zaokrąglone wygięcie w dół u stóp schodów.
    const group = new THREE.Group();
    group.name = 'Garden_Veranda_Stairs';

    const steps = 8;
    const landingDepth = 0.52;
    const totalLength = BUILDING_DIMS.GARDEN_STAIRS_LENGTH; // 2.37 m łącznie z podestem
    const runLength = totalLength - landingDepth; // 1.85 m
    const stepRun = runLength / steps;
    const landingH = yGroundFloor - 0.04; // 1.56 m
    const stepRise = landingH / steps;
    const xWall = BUILDING_DIMS.X_VERANDA_FACE; // -8.20 m
    const xStepsStart = xWall - landingDepth; // -8.72 m
    const xBottom = xWall - totalLength; // -10.57 m
    const zCenter = -4.925; // dokładnie w osi drzwi werandowych (Z od -5.35 do -4.50 m)
    const stairWidth = 1.12;

    // 1. Górny podest przed drzwiami werandy (X od -8.20 do -8.72 m)
    const landingMesh = new THREE.Mesh(
      new THREE.BoxGeometry(landingDepth, landingH, stairWidth),
      this.mats.clinkerStairs
    );
    landingMesh.position.set(xWall - landingDepth * 0.5, landingH * 0.5, zCenter);
    landingMesh.castShadow = true;
    landingMesh.receiveShadow = true;
    group.add(landingMesh);

    // 2. Stopnie schodzące na zachód (-X) do ogrodu
    for (let i = 0; i < steps; i++) {
      const h = landingH - i * stepRise;
      const sx = xStepsStart - (i + 0.5) * stepRun;
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(stepRun + 0.02, h, stairWidth),
        this.mats.clinkerStairs
      );
      stepMesh.position.set(sx, h * 0.5, zCenter);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      group.add(stepMesh);
    }

    // 3. Obustronne policzki klinkierowe + ocynkowane poręcze rurowe z giętym zejściem u dołu
    const pipeMat = this.mats.zincFlashing;
    const railH = 0.86;
    const slopeLen = Math.hypot(runLength, landingH);
    // Wektor kierunkowy w dół biegu (w kierunku -X, -Y)
    const dirX = -runLength / slopeLen;
    const dirY = -landingH / slopeLen;
    const slopeRatio = landingH / runLength;
    const xAnchor = xBottom + 0.07; // -10.50 m (punkt zakotwienia pionowej nogi u stóp schodów)

    for (const side of [-1, 1]) {
      const zRail = zCenter + side * (stairWidth * 0.5 - 0.055);

      // Skośna nakrywa policzka schodów (podstawa pod słupki poręczy, jak na zdjęciu)
      const cheekCap = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen + 0.06, 0.07, 0.11),
        this.mats.clinkerStairs
      );
      cheekCap.position.set((xStepsStart + xBottom) * 0.5, landingH * 0.5 + 0.01, zRail);
      cheekCap.rotation.z = Math.atan2(landingH, runLength);
      cheekCap.castShadow = true;
      cheekCap.receiveShadow = true;
      group.add(cheekCap);

      // Ciągła gięta rura stalowa: ściana werandy -> gładkie załamanie -> spadek wzdłuż schodów -> łuk 90° w dół
      const yTopRail = landingH + railH;
      const p0 = new THREE.Vector3(xWall + 0.03, yTopRail, zRail); // zakotwienie w ścianie werandy
      const p1 = new THREE.Vector3(xStepsStart + 0.16, yTopRail, zRail);
      const cTop = new THREE.Vector3(xStepsStart, yTopRail, zRail);
      const p2 = new THREE.Vector3(xStepsStart + 0.18 * dirX, yTopRail + 0.18 * dirY, zRail);

      const yCornerBot = yTopRail + (xAnchor - xStepsStart) * slopeRatio;
      const rBot = 0.34;
      const p3 = new THREE.Vector3(xAnchor - rBot * dirX, yCornerBot - rBot * dirY, zRail);
      const cBot = new THREE.Vector3(xAnchor, yCornerBot, zRail);
      const p4 = new THREE.Vector3(xAnchor, yCornerBot - rBot, zRail);
      const p5 = new THREE.Vector3(xAnchor, 0.05, zRail); // zakotwienie w dolnym stopniu / policzku

      const railCurve = new THREE.CurvePath();
      railCurve.add(new THREE.LineCurve3(p0, p1));
      railCurve.add(new THREE.QuadraticBezierCurve3(p1, cTop, p2));
      railCurve.add(new THREE.LineCurve3(p2, p3));
      railCurve.add(new THREE.QuadraticBezierCurve3(p3, cBot, p4));
      railCurve.add(new THREE.LineCurve3(p4, p5));

      const railMesh = new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, 44, 0.020, 10, false),
        pipeMat
      );
      railMesh.castShadow = true;
      group.add(railMesh);

      // Rozetka / kołnierz mocujący rurę do ściany werandy
      const wallFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.016, 12),
        pipeMat
      );
      wallFlange.rotation.z = Math.PI * 0.5;
      wallFlange.position.set(xWall - 0.008, yTopRail, zRail);
      group.add(wallFlange);

      // 2 pionowe słupki wsporcze z rury ocynkowanej (dzielące bieg na 3 przęsła, jak na zdjęciu)
      for (const px of [-9.15, -9.82]) {
        const pyBase = landingH * ((px - xBottom) / runLength);
        const postH = railH + 0.04;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, postH, 8),
          pipeMat
        );
        post.position.set(px, pyBase + railH * 0.5 - 0.01, zRail);
        post.castShadow = true;
        group.add(post);
      }

      // Niewidoczna bariera boczna poręczy schodów ogrodowych (chroni awatara przed spadnięciem z boku stopni)
      const sideBarrier = new THREE.Mesh(
        new THREE.BoxGeometry(totalLength, landingH + 0.90, 0.08),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      sideBarrier.position.set(xWall - totalLength * 0.5, (landingH + 0.90) * 0.5, zRail);
      sideBarrier.userData.isObstacleCollider = true;
      group.add(sideBarrier);
    }

    return group;
  }

  _buildTerraceBalustrade(group, xVeranda, xMainRear, zNorth, zSouth, yFloor) {
    const railH = 0.98;
    const depth = Math.abs(xMainRear - xVeranda);
    const width = Math.abs(zSouth - zNorth);

    // Murki słupkowe i stalowa balustrada tarasu I piętra + murek ogniowy od południa (jak na zdjęciach)
    const privacyWall = new THREE.Mesh(
      new THREE.BoxGeometry(depth, 1.75, 0.20),
      this.mats.facadePlaster
    );
    privacyWall.position.set((xVeranda + xMainRear) * 0.5, yFloor + 0.875, zSouth - 0.10);
    privacyWall.castShadow = true;
    privacyWall.userData.isWallCollider = true;
    group.add(privacyWall);

    // Niewidoczne bryły kolizyjne balustrady zachodniej i północnej tarasu I piętra (pełna wysokość 1.05 m)
    const westRailCollider = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 1.05, width),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    westRailCollider.position.set(xVeranda + 0.06, yFloor + 0.525, -width * 0.5);
    westRailCollider.userData.isObstacleCollider = true;

    const northRailCollider = new THREE.Mesh(
      new THREE.BoxGeometry(depth, 1.05, 0.10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    northRailCollider.position.set((xVeranda + xMainRear) * 0.5, yFloor + 0.525, zNorth + 0.06);
    northRailCollider.userData.isObstacleCollider = true;
    group.add(westRailCollider, northRailCollider);

    // Pochwyt zachodni i północny
    const topRailWest = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, width),
      this.mats.railingSteel
    );
    topRailWest.position.set(xVeranda + 0.06, yFloor + railH, -width * 0.5);

    const topRailNorth = new THREE.Mesh(
      new THREE.BoxGeometry(depth, 0.05, 0.05),
      this.mats.railingSteel
    );
    topRailNorth.position.set((xVeranda + xMainRear) * 0.5, yFloor + railH, zNorth + 0.06);

    group.add(topRailWest, topRailNorth);

    // Słupki pionowe balustrady
    const postGeo = new THREE.BoxGeometry(0.04, railH, 0.04);
    for (let z = zNorth + 0.1; z <= zSouth - 0.2; z += 0.95) {
      const p = new THREE.Mesh(postGeo, this.mats.railingSteel);
      p.position.set(xVeranda + 0.06, yFloor + railH * 0.5, z);
      group.add(p);
    }
    for (let x = xVeranda + 0.1; x <= xMainRear - 0.1; x += 0.90) {
      const p = new THREE.Mesh(postGeo, this.mats.railingSteel);
      p.position.set(x, yFloor + railH * 0.5, zNorth + 0.06);
      group.add(p);
    }
  }

  _buildCrownCorniceAndGutters(group, xFront, xMainRear, zNorth, zSouth, yCornice) {
    // Klasyczny trójstopniowy gzyms podokapowy ciągniony (widoczny na zdjęciach PXL_20260817_174400553.jpg)
    const depth = xFront - xMainRear;
    const width = Math.abs(zSouth - zNorth);

    const tiers = [
      { dy: -0.22, h: 0.08, out: 0.06 },
      { dy: -0.13, h: 0.10, out: 0.14 },
      { dy: -0.03, h: 0.08, out: 0.22 },
    ];

    for (const t of tiers) {
      const y = yCornice + t.dy;
      // Wschód
      const mE = new THREE.Mesh(
        new THREE.BoxGeometry(t.out, t.h, width + t.out * 2),
        this.mats.corniceWhite
      );
      mE.position.set(xFront + t.out * 0.5, y, -width * 0.5);
      // Zachód
      const mW = new THREE.Mesh(
        new THREE.BoxGeometry(t.out, t.h, width + t.out * 2),
        this.mats.corniceWhite
      );
      mW.position.set(xMainRear - t.out * 0.5, y, -width * 0.5);
      // Północ
      const mN = new THREE.Mesh(
        new THREE.BoxGeometry(depth + t.out * 2, t.h, t.out),
        this.mats.corniceWhite
      );
      mN.position.set(0, y, zNorth - t.out * 0.5);

      group.add(mE, mW, mN);
    }

    // Rury spustowe w narożnikach północno-wschodnim i północno-zachodnim
    const pipeH = yCornice - ELEVATIONS.GROUND_LEVEL;
    const pipeGeo = new THREE.CylinderGeometry(0.05, 0.05, pipeH, 10);
    const pipeNE = new THREE.Mesh(pipeGeo, this.mats.zincFlashing);
    pipeNE.position.set(xFront - 0.12, pipeH * 0.5, zNorth - 0.08);
    const pipeNW = new THREE.Mesh(pipeGeo, this.mats.zincFlashing);
    pipeNW.position.set(xMainRear + 0.12, pipeH * 0.5, zNorth - 0.08);
    group.add(pipeNE, pipeNW);
  }

  // ==========================================================================
  // UNIWERSALNY GENERATOR ŚCIAN Z OTWORAMI I STOLARKĄ
  // ==========================================================================
  _buildWall(parentGroup, cfg) {
    const { axis, fixedCoord, thickness, start, end, yBottom, yTop, material, openings } = cfg;
    const sorted = [...openings].sort((a, b) => a.cMin - b.cMin);

    const addSegment = (c1, c2, y1, y2) => {
      const len = c2 - c1;
      const h = y2 - y1;
      if (len <= 0.005 || h <= 0.005) return;
      const sx = axis === 'X' ? len : thickness;
      const sz = axis === 'Z' ? len : thickness;
      const geo = new THREE.BoxGeometry(sx, h, sz);
      const mesh = new THREE.Mesh(geo, material);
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
        addSegment(cursor, op.cMin, yBottom, yTop);
      }
      if (op.yMin > yBottom) {
        addSegment(op.cMin, op.cMax, yBottom, op.yMin);
      }
      if (op.yMax < yTop) {
        addSegment(op.cMin, op.cMax, op.yMax, yTop);
      }
      this._buildJoineryInOpening(parentGroup, axis, fixedCoord, thickness, op);
      cursor = op.cMax;
    }
    if (cursor < end) {
      addSegment(cursor, end, yBottom, yTop);
    }
  }

  /**
   * Modeluje stolarkę okienną (ramy, słupki, szprosy, szyby przezierne, parapety lastrykowe)
   * oraz stolarkę drzwiową w otworach ściennych.
   */
  _buildJoineryInOpening(parentGroup, axis, fixedCoord, thickness, op) {
    const cMid = (op.cMin + op.cMax) * 0.5;
    const yMid = (op.yMin + op.yMax) * 0.5;
    const w = op.cMax - op.cMin;
    const h = op.yMax - op.yMin;

    const joinery = new THREE.Group();
    if (axis === 'X') {
      joinery.position.set(cMid, yMid, fixedCoord);
    } else {
      joinery.position.set(fixedCoord, yMid, cMid);
      joinery.rotation.y = Math.PI * 0.5;
    }

    if (op.type === 'window1' || op.type === 'window2' || op.type === 'window3') {
      joinery.userData.isWindowCollider = true;
    }

    const markDoorPivot = (pivot, doorDef) => {
      pivot.userData.doorDef = doorDef;
      pivot.traverse((c) => {
        if (c !== pivot && c.isMesh) {
          c.userData.isInteractiveDoor = true;
        }
      });
    };

    if (op.type === 'window1' || op.type === 'window2' || op.type === 'window3') {
      const panes = op.type === 'window3' ? 3 : op.type === 'window2' ? 2 : 1;
      const frameT = 0.055;
      const depth = 0.09;

      // Ościeżnica zewnętrzna (góra, dół, boki)
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, depth), this.mats.windowFrameWhite);
      topBar.position.y = h * 0.5 - frameT * 0.5;
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, depth), this.mats.windowFrameWhite);
      botBar.position.y = -h * 0.5 + frameT * 0.5;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), this.mats.windowFrameWhite);
      leftBar.position.x = -w * 0.5 + frameT * 0.5;
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), this.mats.windowFrameWhite);
      rightBar.position.x = w * 0.5 - frameT * 0.5;
      joinery.add(topBar, botBar, leftBar, rightBar);

      // Słupki pionowe (mullions) i ślemiona poziome (transoms)
      for (let i = 1; i < panes; i++) {
        const mx = -w * 0.5 + (w / panes) * i;
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - frameT * 2, depth), this.mats.windowFrameWhite);
        mullion.position.x = mx;
        joinery.add(mullion);
      }
      const transom = new THREE.Mesh(new THREE.BoxGeometry(w - frameT * 2, 0.035, depth * 0.8), this.mats.windowFrameWhite);
      transom.position.y = h * 0.18;
      joinery.add(transom);

      // Tafla szkła architektonicznego (przezierna z obu stron!)
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(w - frameT * 2, h - frameT * 2, 0.015),
        this.mats.glassClear
      );
      glass.userData.isGlassPane = true;
      joinery.add(glass);

      // Parapet wewnętrzny i zewnętrzny z lastriko
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.10, 0.045, thickness + 0.10),
        this.mats.terrazzo
      );
      sill.position.y = -h * 0.5 - 0.01;
      joinery.add(sill);
    } else if (op.type === 'balconyPortfenetr' || op.type === 'glazedDoubleDoor') {
      // Dwuskrzydłowe drzwi balkonowe / werandowe przeszklone — pełna interaktywna stolarka zawiasowa
      const frameT = 0.045;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, 0.08), this.mats.windowFrameWhite);
      jambL.position.x = -w * 0.5 + frameT * 0.5;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, 0.08), this.mats.windowFrameWhite);
      jambR.position.x = w * 0.5 - frameT * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, 0.08), this.mats.windowFrameWhite);
      head.position.y = h * 0.5 - frameT * 0.5;
      joinery.add(jambL, jambR, head);

      const isVerandaDouble = op.type === 'glazedDoubleDoor';
      const pairId = isVerandaDouble ? 'salon-veranda-double' : 'first-terrace-double';
      const label = isVerandaDouble ? 'Drzwi Salonu i Werandy' : 'Drzwi tarasowe I piętra';
      const initOpen = isVerandaDouble ? Boolean(this._buildOptions?.includeVeranda1966) : false;

      const leafW = (w - frameT * 2) * 0.5 - 0.01;
      for (const sign of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(-sign * (w * 0.5 - frameT), 0, 0);

        const railTop = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.06, 0.05), this.mats.windowFrameWhite);
        railTop.position.set(sign * leafW * 0.5, (h - 0.06) * 0.5 - 0.03, 0);
        const railBot = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.36, 0.05), this.mats.windowFrameWhite);
        railBot.position.set(sign * leafW * 0.5, -(h - 0.06) * 0.5 + 0.18, 0);
        const stileOut = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.06, 0.05), this.mats.windowFrameWhite);
        stileOut.position.x = sign * 0.025;
        const stileIn = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.06, 0.05), this.mats.windowFrameWhite);
        stileIn.position.x = sign * (leafW - 0.025);
        const glassPane = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - 0.09, h - 0.48, 0.016),
          this.mats.glassClear
        );
        glassPane.position.set(sign * leafW * 0.5, 0.14, 0);
        glassPane.userData.isGlassPane = true;

        pivot.add(railTop, railBot, stileOut, stileIn, glassPane);
        markDoorPivot(pivot, {
          id: `${pairId}-${sign > 0 ? 'N' : 'S'}`,
          pairId,
          label,
          closedAngle: 0,
          openAngle: sign * 1.42,
          initialOpen: initOpen,
          materialType: 'glass',
        });
        joinery.add(pivot);
      }
    } else if (op.type === 'salonPortalDoor') {
      // Reprezentacyjne dwuskrzydłowe drzwi z korytarza do salonu (zawiasowe)
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, thickness + 0.04), this.mats.oakStairs);
      frameTop.position.y = h * 0.5 - 0.025;
      joinery.add(frameTop);

      const createOpenLeaf = (sign) => {
        const leafGroup = new THREE.Group();
        const leafW = w * 0.48;
        const woodFrame = new THREE.Mesh(new THREE.BoxGeometry(leafW, h - 0.06, 0.045), this.mats.oakStairs);
        woodFrame.position.x = sign * leafW * 0.5;
        const ornGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.65, h * 0.62, 0.05), this.mats.glassOrnamental);
        ornGlass.position.set(sign * leafW * 0.5, 0.1, 0);
        ornGlass.userData.isGlassPane = true;
        leafGroup.add(woodFrame, ornGlass);
        leafGroup.position.x = -sign * (w * 0.5 - 0.04);
        markDoorPivot(leafGroup, {
          id: `salon-portal-${sign > 0 ? 'N' : 'S'}`,
          pairId: 'salon-portal',
          label: 'Drzwi dwuskrzydłowe Salonu',
          closedAngle: 0,
          openAngle: sign * 1.38,
          initialOpen: true,
          materialType: 'glass',
        });
        return leafGroup;
      };
      joinery.add(createOpenLeaf(1), createOpenLeaf(-1));
    } else if (op.type === 'hsSlidingDoor') {
      // ZMIANA 11: Monumentalne okno podnoszono-przesuwne HS 432×240 cm (hp 0) w ramie aluminiowej antracytowej
      const frameT = 0.08;
      const depth = 0.16;
      const hsMat = this._matNew(this.mats.hsFrameDark, true);

      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, depth), hsMat);
      topFrame.position.y = h * 0.5 - frameT * 0.5;
      const botTrack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, depth), hsMat);
      botTrack.position.y = -h * 0.5 + 0.015;
      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), hsMat);
      leftJamb.position.x = -w * 0.5 + frameT * 0.5;
      const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), hsMat);
      rightJamb.position.x = w * 0.5 - frameT * 0.5;
      joinery.add(topFrame, botTrack, leftJamb, rightJamb);

      // Skrzydło stałe (południowa połowa: fix)
      const panelW = (w - frameT * 2) * 0.5;
      const panelH = h - frameT - 0.03;
      const fixGroup = new THREE.Group();
      fixGroup.position.set(panelW * 0.5, -0.02, -0.025);
      const fixGlass = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.12, panelH - 0.12, 0.02), this.mats.glassClear);
      fixGlass.userData.isGlassPane = true;
      const fixTop = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.06), hsMat);
      fixTop.position.y = panelH * 0.5 - 0.03;
      const fixBot = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.06), hsMat);
      fixBot.position.y = -panelH * 0.5 + 0.03;
      const fixMid = new THREE.Mesh(new THREE.BoxGeometry(0.07, panelH, 0.065), hsMat);
      fixMid.position.x = -panelW * 0.5 + 0.035;
      fixGroup.add(fixGlass, fixTop, fixBot, fixMid);
      fixGroup.userData.isWindowCollider = true;
      joinery.add(fixGroup);

      // Skrzydło czynne (północna połowa – interaktywne drzwi na drewniany taras!)
      const activePivot = new THREE.Group();
      activePivot.position.set(-w * 0.5 + frameT, -0.02, 0.025);
      const actGlass = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.12, panelH - 0.12, 0.02), this.mats.glassClear);
      actGlass.position.x = panelW * 0.5;
      actGlass.userData.isGlassPane = true;
      const actTop = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.06), hsMat);
      actTop.position.set(panelW * 0.5, panelH * 0.5 - 0.03, 0);
      const actBot = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.06, 0.06), hsMat);
      actBot.position.set(panelW * 0.5, -panelH * 0.5 + 0.03, 0);
      const actL = new THREE.Mesh(new THREE.BoxGeometry(0.065, panelH, 0.06), hsMat);
      actL.position.x = 0.0325;
      const actR = new THREE.Mesh(new THREE.BoxGeometry(0.065, panelH, 0.06), hsMat);
      actR.position.x = panelW - 0.0325;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.09), this.mats.castIronWhite);
      handle.position.set(panelW - 0.07, -0.10, 0);
      activePivot.add(actGlass, actTop, actBot, actL, actR, handle);
      markDoorPivot(activePivot, {
        id: 'hs-terrace-door',
        label: 'Drzwi tarasowe HS 432×240 (ZMIANA 11)',
        closedAngle: 0,
        openAngle: 1.45,
        initialOpen: false,
        materialType: 'glass',
      });
      joinery.add(activePivot);
    } else if (op.type === 'verandaGardenDoor') {
      // Białe, przeszklone na pełnej wysokości drzwi ogrodowe werandy (otwierane do wewnątrz werandy)
      const frameT = 0.05;
      const depth = 0.09;
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, depth), this.mats.windowFrameWhite);
      topFrame.position.y = h * 0.5 - frameT * 0.5;
      const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), this.mats.windowFrameWhite);
      leftFrame.position.x = -w * 0.5 + frameT * 0.5;
      const rightFrame = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, depth), this.mats.windowFrameWhite);
      rightFrame.position.x = w * 0.5 - frameT * 0.5;
      joinery.add(topFrame, leftFrame, rightFrame);

      const leafW = w - frameT * 2;
      const leafH = h - frameT - 0.02;
      const doorPivot = new THREE.Group();
      doorPivot.position.set(w * 0.5 - frameT, -frameT * 0.5, 0);

      const stileL = new THREE.Mesh(new THREE.BoxGeometry(0.06, leafH, 0.05), this.mats.windowFrameWhite);
      stileL.position.x = -0.03;
      const stileR = new THREE.Mesh(new THREE.BoxGeometry(0.06, leafH, 0.05), this.mats.windowFrameWhite);
      stileR.position.x = -leafW + 0.03;
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.06, 0.05), this.mats.windowFrameWhite);
      railTop.position.set(-leafW * 0.5, leafH * 0.5 - 0.03, 0);
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.08, 0.05), this.mats.windowFrameWhite);
      railBot.position.set(-leafW * 0.5, -leafH * 0.5 + 0.04, 0);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.08, 0.055, 0.05), this.mats.windowFrameWhite);
      midRail.position.set(-leafW * 0.5, -leafH * 0.5 + 0.80, 0);
      const glassPane = new THREE.Mesh(
        new THREE.BoxGeometry(leafW - 0.12, leafH - 0.14, 0.016),
        this.mats.glassClear
      );
      glassPane.position.set(-leafW * 0.5, 0, 0);
      glassPane.userData.isGlassPane = true;

      doorPivot.add(stileL, stileR, railTop, railBot, midRail, glassPane);
      markDoorPivot(doorPivot, {
        id: 'veranda-garden',
        label: 'Drzwi ogrodowe werandy',
        closedAngle: 0,
        openAngle: -1.45,
        initialOpen: false,
        materialType: 'glass',
      });
      joinery.add(doorPivot);
    } else if (op.type === 'vestibuleInnerDoor') {
      // Centralne półtoraskrzydłowe przeszklone drzwi wewnętrzne wiatrołapu (120 × 200 cm)
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, thickness + 0.04), this.mats.oakStairs);
      head.position.y = h * 0.5 - 0.025;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, thickness + 0.04), this.mats.oakStairs);
      jambL.position.x = -w * 0.5 + 0.02;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, thickness + 0.04), this.mats.oakStairs);
      jambR.position.x = w * 0.5 - 0.02;
      joinery.add(head, jambL, jambR);

      // Dostawka wschodnia (stała, stanowi część ściany przy otworze)
      const sideW = 0.32;
      const sideLeaf = new THREE.Mesh(new THREE.BoxGeometry(sideW, h - 0.06, 0.045), this.mats.oakStairs);
      sideLeaf.position.x = w * 0.5 - 0.04 - sideW * 0.5;
      sideLeaf.userData.isWallCollider = true;
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.11, h * 0.58, 0.05), this.mats.glassOrnamental);
      sideGlass.position.set(sideLeaf.position.x, 0.12, 0);
      sideGlass.userData.isGlassPane = true;
      joinery.add(sideLeaf, sideGlass);

      // Skrzydło główne (zawiasowe, otwierane szeroko do korytarza +Z)
      const mainW = w - sideW - 0.08;
      const mainPivot = new THREE.Group();
      mainPivot.position.set(-w * 0.5 + 0.04, 0, 0);
      const mainLeaf = new THREE.Mesh(new THREE.BoxGeometry(mainW, h - 0.06, 0.045), this.mats.oakStairs);
      mainLeaf.position.x = mainW * 0.5;
      const mainGlass = new THREE.Mesh(new THREE.BoxGeometry(mainW * 0.68, h * 0.60, 0.05), this.mats.glassOrnamental);
      mainGlass.position.set(mainW * 0.5, 0.12, 0);
      mainGlass.userData.isGlassPane = true;
      mainPivot.add(mainLeaf, mainGlass);
      markDoorPivot(mainPivot, {
        id: 'vestibule-inner',
        label: 'Drzwi wiatrołapu',
        closedAngle: 0,
        openAngle: -1.45,
        initialOpen: true,
        materialType: 'glass',
      });
      joinery.add(mainPivot);
    } else if (op.type === 'vestibuleDoubleGlazed') {
      // Dwuskrzydłowe przeszklone drzwi loftowe wiatrołapu (otwierane do holu – jak na rzucie CAD!)
      const frameT = 0.04;
      const frameMat = this.mats.hsFrameDark || this.mats.railingSteel;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, thickness + 0.02), frameMat);
      jambL.position.x = -w * 0.5 + frameT * 0.5;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, thickness + 0.02), frameMat);
      jambR.position.x = w * 0.5 - frameT * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, thickness + 0.02), frameMat);
      head.position.y = h * 0.5 - frameT * 0.5;
      joinery.add(jambL, jambR, head);

      const leafW = (w - frameT * 2) * 0.5 - 0.008;
      const leafH = h - frameT - 0.01;
      for (const sign of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(sign * (w * 0.5 - frameT), -frameT * 0.5, 0);
        const dirX = -sign;

        // Smukła rama + poziomy szpros + tafla szkła przeziernego
        const stileOuter = new THREE.Mesh(new THREE.BoxGeometry(0.036, leafH, 0.04), frameMat);
        stileOuter.position.x = dirX * 0.018;
        const stileInner = new THREE.Mesh(new THREE.BoxGeometry(0.036, leafH, 0.04), frameMat);
        stileInner.position.x = dirX * (leafW - 0.018);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.04, 0.04), frameMat);
        topRail.position.set(dirX * leafW * 0.5, leafH * 0.5 - 0.02, 0);
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.14, 0.04), frameMat);
        botRail.position.set(dirX * leafW * 0.5, -leafH * 0.5 + 0.07, 0);
        const midBar = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.022, 0.03), frameMat);
        midBar.position.set(dirX * leafW * 0.5, 0.05, 0);

        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - 0.072, leafH - 0.18, 0.014),
          this.mats.loftGlass || this.mats.glassClear
        );
        glass.position.set(dirX * leafW * 0.5, 0.05, 0);
        glass.userData.isGlassPane = true;

        pivot.add(stileOuter, stileInner, topRail, botRail, midBar, glass);
        markDoorPivot(pivot, {
          id: `vestibule-double-${sign < 0 ? 'W' : 'E'}`,
          pairId: 'vestibule-double-glazed',
          label: 'Dwuskrzydłowe drzwi przeszklone wiatrołapu',
          closedAngle: 0,
          openAngle: sign * 1.42, // otwierane do wnętrza holu (+Z)!
          initialOpen: false,
          materialType: 'glass',
        });
        joinery.add(pivot);
      }
    } else if (op.type === 'entryDoor' || op.type === 'gardenDoor') {
      const jambT = 0.045;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.03), this.mats.doorWood);
      jambL.position.x = -w * 0.5 + jambT * 0.5;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.03), this.mats.doorWood);
      jambR.position.x = w * 0.5 - jambT * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, jambT, thickness + 0.03), this.mats.doorWood);
      head.position.y = h * 0.5 - jambT * 0.5;
      joinery.add(jambL, jambR, head);

      const leafW = w - jambT * 2;
      const entryPivot = new THREE.Group();
      entryPivot.position.set(-w * 0.5 + jambT, -jambT * 0.5, 0);
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(leafW, h - jambT, 0.055), this.mats.doorWood);
      doorFrame.position.x = leafW * 0.5;
      const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.62, h * 0.40, 0.06), this.mats.glassClear);
      upperGlass.position.set(leafW * 0.5, h * 0.16, 0);
      upperGlass.userData.isGlassPane = true;
      entryPivot.add(doorFrame, upperGlass);
      markDoorPivot(entryPivot, {
        id: op.type === 'entryDoor' ? 'entry-main' : 'garden-door',
        label: op.type === 'entryDoor' ? 'Drzwi wejściowe' : 'Drzwi ogrodowe',
        closedAngle: 0,
        openAngle: 1.48,
        initialOpen: false,
        materialType: 'wood',
      });
      joinery.add(entryPivot);
    } else if (op.type === 'hingedDoor') {
      // Pełne, nowoczesne drzwi wewnętrzne z ościeżnicą, klamką mosiężną i zawiasem interaktywnym
      const jambT = 0.032;
      const jambMat = this.mats.moldingWhite || this.mats.windowFrameWhite;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.025), jambMat);
      jambL.position.x = -w * 0.5 + jambT * 0.5;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.025), jambMat);
      jambR.position.x = w * 0.5 - jambT * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, thickness + 0.025), jambMat);
      head.position.y = h * 0.5 - 0.02;
      joinery.add(jambL, jambR, head);

      const leafW = Math.max(0.45, w - jambT * 2 - 0.008);
      const leafH = h - 0.045;
      const plusSide = Boolean(op.hingeAtPlusLocalX);
      const dir = plusSide ? -1 : 1;
      const doorPivot = new THREE.Group();
      doorPivot.position.set(plusSide ? (w * 0.5 - jambT - 0.004) : (-w * 0.5 + jambT + 0.004), -0.02, 0);

      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, leafH, 0.042),
        this.mats.cashmereCabinet || this.mats.moldingWhite
      );
      leaf.position.x = dir * leafW * 0.5;
      leaf.castShadow = true;
      leaf.receiveShadow = true;

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.024, 0.105),
        this.mats.brushedBrass || this.mats.hsFrameDark
      );
      handle.position.set(dir * (leafW - 0.09), -0.05, 0);

      doorPivot.add(leaf, handle);
      markDoorPivot(doorPivot, {
        id: op.id || `hinged-${axis}-${Math.round(cMid * 100)}`,
        label: op.label || 'Drzwi wewnętrzne',
        closedAngle: 0,
        openAngle: op.openAngle ?? 1.45,
        initialOpen: op.initialOpen ?? false,
        materialType: 'wood',
      });
      joinery.add(doorPivot);
    } else if (op.type === 'interiorDoor') {
      // Cienka opaska ościeżnicy drewnianej (3.2 cm — zachowuje pełne światło przejść 60–80 cm)
      const jambT = 0.032;
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.025), this.mats.doorWood);
      jambL.position.x = -w * 0.5 + jambT * 0.5;
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(jambT, h, thickness + 0.025), this.mats.doorWood);
      jambR.position.x = w * 0.5 - jambT * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, thickness + 0.025), this.mats.doorWood);
      head.position.y = h * 0.5 - 0.02;
      joinery.add(jambL, jambR, head);
    }

    parentGroup.add(joinery);
  }

  // ==========================================================================
  // DETALE WNĘTRZ I WINOROŚL OGRODOWA (ZE ZDJĘĆ Z NATURY)
  // ==========================================================================
  _buildGroundFloorInteriors(group, y0, options) {
    // 1. Pionowa boazeria drewniana w klatce schodowej (wyłącznie na pełnych ścianach muru – BEZ zasłaniania drzwi!)
    // a) Pas boazerii wzdłuż dolnego biegu schodów na parterze (X = -0.945 m, Z od -2.84 do -0.39 m)
    const wainscotLower = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 2.18, 2.45),
      this.mats.wainscotingWood
    );
    wainscotLower.position.set(-0.945, y0 + 1.09, -1.615);
    group.add(wainscotLower);

    // Boazeria ściany zachodniej na I piętrze WYŁĄCZNIE wzdłuż schodów strychowych (Z od -2.17 do -0.39 m – nie zasłania drzwi Sypialni Głównej!)
    const wainscotUpperWest = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 3.02, 1.78),
      this.mats.wainscotingWood
    );
    wainscotUpperWest.position.set(-0.93, y0 + 3.69, -1.28);
    group.add(wainscotUpperWest);

    // b) Pełna boazeria ściany południowej zabiegu (Z = -0.395 m, X od -0.93 do +0.97 m) przez 2 kondygnacje
    const wainscotSouth = new THREE.Mesh(
      new THREE.BoxGeometry(1.90, 5.90, 0.02),
      this.mats.wainscotingWood
    );
    wainscotSouth.position.set(0.02, y0 + 2.95, -0.395);
    group.add(wainscotSouth);

    // c) Boazeria ściany wschodniej zabiegu WYŁĄCZNIE na ścianie WC (X = +0.975 m, Z od -1.32 do -0.40 m – nie wchodzi w korytarz!)
    const wainscotEast = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 5.90, 0.92),
      this.mats.wainscotingWood
    );
    wainscotEast.position.set(0.975, y0 + 2.95, -0.86);
    group.add(wainscotEast);

    // d) Boazeria na ścianie wschodniej korytarza parteru (X = +0.985 m, Z od -5.27 do -2.45 m – bez zasłaniania wnęki "L"!)
    const wainscotHallEast = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 2.08, 2.80),
      this.mats.wainscotingWood
    );
    wainscotHallEast.position.set(0.985, y0 + 1.04, -3.86);
    group.add(wainscotHallEast);

    // Boazeria po obu stronach centralnych drzwi wiatrołapu na ścianie północnej korytarza (Z = -5.20 m, jak na zdjęciu nr 2!)
    for (const [xW, wLen] of [[-0.84, 0.44], [0.80, 0.44]]) {
      const wainscotNorthPier = new THREE.Mesh(
        new THREE.BoxGeometry(wLen, 2.08, 0.02),
        this.mats.wainscotingWood
      );
      wainscotNorthPier.position.set(xW, y0 + 1.04, -5.20);
      group.add(wainscotNorthPier);
    }

    // Drewniana szafka pod telefon po prawej (zachodniej) stronie drzwi wiatrołapu (widoczna na zdjęciu nr 2!)
    const phoneStand = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.74, 0.36),
      this.mats.oakStairs
    );
    phoneStand.position.set(-0.80, y0 + 0.37, -4.98);
    phoneStand.userData.isObstacleCollider = true;
    group.add(phoneStand);

    // Żeberkowy grzejnik w korytarzu przy ścianie pokoju frontowego (widoczny w lewym górnym rogu zdjęcia z wnętrza!)
    const hallRadiator = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.62, 0.72),
      this.mats.wainscotingWood
    );
    hallRadiator.position.set(0.92, y0 + 0.42, -2.95);
    hallRadiator.userData.isObstacleCollider = true;
    group.add(hallRadiator);

    const markDoorPivot = (pivot, doorDef) => {
      pivot.userData.doorDef = doorDef;
      pivot.traverse((c) => {
        if (c !== pivot && c.isMesh) {
          c.userData.isInteractiveDoor = true;
        }
      });
    };

    // e) Skrzydła drzwiowe wokół wnęki "L" korytarza (zgodnie z rzutem 1966 r. i zdjęciem z wnętrza):
    // 1. Zamknięte skrzydło drzwi do piwnicy pod schodami (Z = -1.35 m, X od +0.15 do +0.89 m)
    const basementDoorPivot = new THREE.Group();
    basementDoorPivot.position.set(0.15, y0 + 0.99, -1.35);
    const basementDoorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 1.98, 0.04),
      this.mats.doorWood
    );
    basementDoorLeaf.position.x = 0.37;
    basementDoorPivot.add(basementDoorLeaf);
    markDoorPivot(basementDoorPivot, {
      id: 'gf-basement-stairs',
      label: 'Drzwi zejścia do piwnicy',
      closedAngle: 0,
      openAngle: 1.48,
      initialOpen: false,
      materialType: 'wood',
    });
    group.add(basementDoorPivot);

    // 2. Zamknięte skrzydło drzwi do WC (0,60 × 2,00 m na Z = -1.35 m, X = +1.16..+1.74 m)
    const wcDoorPivot = new THREE.Group();
    wcDoorPivot.position.set(1.16, y0 + 0.99, -1.35);
    const wcDoorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.98, 0.04),
      this.mats.doorWood
    );
    wcDoorLeaf.position.x = 0.29;
    wcDoorPivot.add(wcDoorLeaf);
    markDoorPivot(wcDoorPivot, {
      id: 'gf-wc',
      label: 'Drzwi WC (Parter)',
      closedAngle: 0,
      openAngle: 1.48,
      initialOpen: false,
      materialType: 'wood',
    });
    group.add(wcDoorPivot);

    // 3. Otwarte przeszklone skrzydło drzwi do Pokoju frontowego (12,52 m²) na Z = -2.45 m
    const studyDoorPivot = new THREE.Group();
    studyDoorPivot.position.set(1.12, y0 + 1.00, -2.48);
    const studyLeafFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.98, 0.04),
      this.mats.oakStairs
    );
    studyLeafFrame.position.x = 0.38;
    const studyLeafGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 1.32, 0.045),
      this.mats.glassOrnamental
    );
    studyLeafGlass.position.set(0.38, 0.14, 0);
    studyLeafGlass.userData.isGlassPane = true;
    studyDoorPivot.add(studyLeafFrame, studyLeafGlass);
    markDoorPivot(studyDoorPivot, {
      id: 'gf-study',
      label: 'Drzwi Pokoju frontowego',
      closedAngle: 0,
      openAngle: 1.42,
      initialOpen: true,
      materialType: 'glass',
    });
    group.add(studyDoorPivot);

    // 4. Otwarte przeszklone skrzydło drzwi do Kuchni (5,96 m²) na X = +1.95 m
    const kitchenDoorPivot = new THREE.Group();
    kitchenDoorPivot.position.set(1.98, y0 + 1.00, -2.28);
    const kitchenLeafFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.98, 0.76),
      this.mats.oakStairs
    );
    kitchenLeafFrame.position.z = 0.38;
    const kitchenLeafGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 1.32, 0.52),
      this.mats.glassOrnamental
    );
    kitchenLeafGlass.position.set(0, 0.14, 0.38);
    kitchenLeafGlass.userData.isGlassPane = true;
    kitchenDoorPivot.add(kitchenLeafFrame, kitchenLeafGlass);
    markDoorPivot(kitchenDoorPivot, {
      id: 'gf-kitchen',
      label: 'Drzwi Kuchni',
      closedAngle: 0,
      openAngle: 1.38,
      initialOpen: true,
      materialType: 'glass',
    });
    group.add(kitchenDoorPivot);

    // f) Charakterystyczne detale ze zdjęcia nr 1:
    // - Kwietnik z rośliną obok pierwszego biegu schodów i drzwi piwnicznych (X = +0.08, Z = -1.48)
    const standPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.12, 0.62, 10),
      this.mats.railingSteel
    );
    standPole.position.set(0.09, y0 + 0.31, -1.48);
    standPole.userData.isObstacleCollider = true;
    const plantBush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16, 1),
      this.mats.grapevineLeaf
    );
    plantBush.position.set(0.09, y0 + 0.70, -1.48);
    group.add(standPole, plantBush);

    // - Mały obrazek w ciemnej ramce nad drzwiami do piwnicy (Z = -1.36, Y = y0 + 2.20)
    const smallFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.25, 0.02),
      this.mats.railingSteel
    );
    smallFrame.position.set(0.54, y0 + 2.18, -1.36);
    group.add(smallFrame);

    // - Obraz w ramie nad dwuskrzydłowymi drzwiami do Salonu (X = -0.94, Z = -3.65, Y = y0 + 2.45)
    const largePainting = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.48, 0.88),
      this.mats.oakStairs
    );
    largePainting.position.set(-0.94, y0 + 2.46, -3.55);
    group.add(largePainting);

    // 2. Stół jadalniany i narożnik w Salonie (wg zdjęcia tempImagezMOwxN)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-2.85, y0, -2.55);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.90), this.mats.oakStairs);
    tableTop.position.y = 0.76;
    tableTop.userData.isObstacleCollider = true;
    tableGroup.add(tableTop);
    for (const [dx, dz] of [[-0.62, -0.38], [0.62, -0.38], [-0.62, 0.38], [0.62, 0.38]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), this.mats.oakStairs);
      leg.position.set(dx, 0.375, dz);
      tableGroup.add(leg);
    }
    group.add(tableGroup);

    // 3. Stół w Werandzie / Jadalni (wg zdjęcia tempImageEvfnly)
    if (options.includeVeranda1966) {
      const vTable = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.74, 0.85), this.mats.windowFrameWhite);
      vTable.position.set(-6.85, y0 + 0.37, -3.20);
      vTable.userData.isObstacleCollider = true;
      group.add(vTable);
    }
  }

  _buildFirstFloorInteriors(group, y0, options) {
    // 1. Wanna w Łazience (5,06 m², wzdłuż ściany południowej)
    const bathTub = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.56, 0.72),
      this.mats.windowFrameWhite
    );
    bathTub.position.set(3.45, y0 + 0.30, -0.80);
    bathTub.userData.isObstacleCollider = true;
    group.add(bathTub);

    const markDoorPivot = (pivot, doorDef) => {
      pivot.userData.doorDef = doorDef;
      pivot.traverse((c) => {
        if (c !== pivot && c.isMesh) {
          c.userData.isInteractiveDoor = true;
        }
      });
    };

    // 2. Stolarka drzwiowa i boazeria wokół korytarza I piętra (3,76 m²):
    // a) Białe drzwi do WC I piętra (0,80 m², światło 64 cm: X od +1.13 do +1.77 m) z kwadratowym okienkiem
    const wc1DoorPivot = new THREE.Group();
    wc1DoorPivot.position.set(1.13, y0 + 1.02, -1.33);
    const wc1DoorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.98, 0.04),
      this.mats.windowFrameWhite
    );
    wc1DoorLeaf.position.set(0.31, 0, 0);
    const wc1Glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, 0.05),
      this.mats.glassOrnamental
    );
    wc1Glass.position.set(0.31, 0.44, 0);
    wc1Glass.userData.isGlassPane = true;
    wc1DoorPivot.add(wc1DoorLeaf, wc1Glass);
    markDoorPivot(wc1DoorPivot, {
      id: 'f1-wc',
      label: 'Drzwi WC (I piętro)',
      closedAngle: 0,
      openAngle: 1.55,
      initialOpen: false,
      materialType: 'wood',
    });
    group.add(wc1DoorPivot);

    // b) Otwierane do wnętrza Łazienki (5,06 m²) białe przeszklone drzwi (światło 70 cm: Z od -2.13 do -1.43 m)
    const bathDoorPivot = new THREE.Group();
    bathDoorPivot.position.set(2.20, y0 + 1.02, -2.13);
    const bathLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.98, 0.68),
      this.mats.windowFrameWhite
    );
    bathLeaf.position.z = 0.34;
    const bathGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.15, 0.42),
      this.mats.glassOrnamental
    );
    bathGlass.position.set(0, 0.16, 0.34);
    bathGlass.userData.isGlassPane = true;
    bathDoorPivot.add(bathLeaf, bathGlass);
    markDoorPivot(bathDoorPivot, {
      id: 'f1-bath',
      label: 'Drzwi Łazienki',
      closedAngle: 0,
      openAngle: 1.54,
      initialOpen: true,
      materialType: 'glass',
    });
    group.add(bathDoorPivot);

    // c) Otwierane do wnętrza Sypialni Wschodniej (16,58 m²) drzwi (światło 80 cm: X od +1.18 do +1.98 m)
    const eastBedDoorPivot = new THREE.Group();
    eastBedDoorPivot.position.set(1.18, y0 + 1.02, -3.05);
    const eastBedLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 1.98, 0.04),
      this.mats.windowFrameWhite
    );
    eastBedLeaf.position.x = 0.39;
    eastBedDoorPivot.add(eastBedLeaf);
    markDoorPivot(eastBedDoorPivot, {
      id: 'f1-east-bed',
      label: 'Drzwi Sypialni wschodniej',
      closedAngle: 0,
      openAngle: 1.54,
      initialOpen: true,
      materialType: 'wood',
    });
    group.add(eastBedDoorPivot);

    // d) Białe drzwi z górnym przeszkleniem do Sypialni Głównej (25,58 m², światło 80 cm: Z od -3.01 do -2.21 m, otwierane do sypialni -X)
    const masterDoorPivot = new THREE.Group();
    masterDoorPivot.position.set(-1.12, y0 + 1.02, -2.21);
    const masterLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.98, 0.78),
      this.mats.windowFrameWhite
    );
    masterLeaf.position.z = -0.39;
    const masterGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.55, 0.50),
      this.mats.glassOrnamental
    );
    masterGlass.position.set(0, 0.45, -0.39);
    masterGlass.userData.isGlassPane = true;
    masterDoorPivot.add(masterLeaf, masterGlass);
    markDoorPivot(masterDoorPivot, {
      id: 'f1-master-bed',
      label: 'Drzwi Sypialni głównej',
      closedAngle: 0,
      openAngle: 1.54,
      initialOpen: true,
      materialType: 'glass',
    });
    group.add(masterDoorPivot);

    // e) Szafa wnękowa Sypialni Głównej (szer. 63 cm wg rzutu 1966 r.: X od -0.62 do -0.04 m przy ścianie działowej,
    //    z pełną strefą wolną 50 cm od X = -1.12 do -0.62 m za ścianą korytarza!)
    const builtInWardrobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 2.45, 2.50),
      this.mats.oakStairs
    );
    builtInWardrobe.position.set(-0.33, y0 + 1.265, -4.43);
    builtInWardrobe.castShadow = true;
    builtInWardrobe.receiveShadow = true;
    builtInWardrobe.userData.isWallCollider = true;
    group.add(builtInWardrobe);

    // f) Ciemna boazeria ścienna na pełnej ścianie północnej korytarza I piętra (Z = -3.00 m, X od -0.92 do +1.14 m)
    //    oraz wzdłuż pełnego odcinka ścianki wschodniej (X = +2.07 m, Z od -2.92 do -2.22 m)
    const f1WainscotCorridor = new THREE.Mesh(
      new THREE.BoxGeometry(2.06, 1.35, 0.02),
      this.mats.wainscotingWood
    );
    f1WainscotCorridor.position.set(0.11, y0 + 0.715, -3.00);
    const f1WainscotAlcove = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 1.15, 0.70),
      this.mats.wainscotingWood
    );
    f1WainscotAlcove.position.set(2.07, y0 + 0.615, -2.57);
    group.add(f1WainscotCorridor, f1WainscotAlcove);

    // 3. Biały żeliwny stolik ogrodowy na Tarasie I piętra (w północnej strefie wypoczynkowej – nie blokuje wyjścia z portfenetru!)
    if (options.includeVeranda1966) {
      const gardenSet = new THREE.Group();
      gardenSet.position.set(-6.85, y0 + 0.04, -4.35);
      const roundTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.03, 20), this.mats.castIronWhite);
      roundTop.position.y = 0.72;
      roundTop.userData.isObstacleCollider = true;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.70, 12), this.mats.castIronWhite);
      ped.position.y = 0.35;
      ped.userData.isObstacleCollider = true;
      gardenSet.add(roundTop, ped);
      group.add(gardenSet);
    }
  }

  _buildGardenGrapevines(vinesGroup) {
    // Pnącza winorośli (dzikiego wina) oplatające gzyms werandy i balustradę tarasu I piętra
    // Dokładnie jak na fotografiach PXL_20260815_083108470.jpg i PXL_20260814_125024786.jpg
    const yTerrace = ELEVATIONS.FIRST_FLOOR; // +4.70 m
    const xVeranda = BUILDING_DIMS.X_VERANDA_FACE; // -8.20 m
    const zNorth = BUILDING_DIMS.Z_NORTH_FACE; // -6.08 m

    const leafClusterGeo = new THREE.DodecahedronGeometry(0.32, 1);

    // Pasmo wzdłuż zachodniej balustrady tarasu i gzymsu werandy
    for (let z = -5.95; z <= -0.35; z += 0.36) {
      const c1 = new THREE.Mesh(leafClusterGeo, this.mats.grapevineLeaf);
      c1.position.set(
        xVeranda - 0.05 + Math.sin(z * 3.1) * 0.08,
        yTerrace + 0.65 + Math.cos(z * 2.7) * 0.22,
        z
      );
      c1.scale.set(0.85, 1.15, 1.1);
      c1.castShadow = true;
      vinesGroup.add(c1);

      // Kaskada opadająca na gzyms werandy
      if (Math.abs(z + 3.0) < 1.2 || z < -4.8) {
        const c2 = new THREE.Mesh(leafClusterGeo, this.mats.grapevineLeaf);
        c2.position.set(xVeranda - 0.12, yTerrace - 0.35 + Math.sin(z * 4) * 0.25, z);
        vinesGroup.add(c2);
      }
    }

    // Pasmo wzdłuż północnej balustrady tarasu nad werandą
    for (let x = xVeranda; x <= -5.55; x += 0.38) {
      const cN = new THREE.Mesh(leafClusterGeo, this.mats.grapevineLeaf);
      cN.position.set(x, yTerrace + 0.72 + Math.sin(x * 3.5) * 0.18, zNorth - 0.04);
      cN.castShadow = true;
      vinesGroup.add(cN);
    }
  }

  // ==========================================================================
  // INTERAKTYWNE STREFY POMIESZCZEŃ DO RAYCASTINGU (ROOMS_SPEC / RENOVATION)
  // ==========================================================================
  _buildInteractiveRoomVolumes(floorGroups, interactiveRooms, isReno = false) {
    const roomsList = isReno ? ROOMS_SPEC_RENOVATION : ROOMS_SPEC;
    for (const room of roomsList) {
      const { xMin, xMax, yMin, yMax, zMin, zMax } = room.bounds;
      const sx = xMax - xMin;
      const sy = yMax - yMin;
      const sz = zMax - zMin;

      // Poduszka podłogowa do klikania i podświetlania pomieszczenia
      const padGeo = new THREE.BoxGeometry(sx - 0.12, 0.12, sz - 0.12);
      const padMat = new THREE.MeshBasicMaterial({
        color: 0xd4af37,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.set((xMin + xMax) * 0.5, yMin + 0.09, (zMin + zMax) * 0.5);
      padMesh.userData.roomSpec = room;

      // Obrys krawędziowy podświetlonego pokoju
      const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx - 0.08, sy * 0.35, sz - 0.08));
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0xf0ca50,
        transparent: true,
        opacity: 0.0,
      });
      const edgesLine = new THREE.LineSegments(edgesGeo, edgesMat);
      edgesLine.position.y = (sy * 0.35) * 0.5;
      padMesh.add(edgesLine);
      padMesh.userData.highlightEdges = edgesLine;

      if (room.floorKey === 'firstFloor') {
        floorGroups.firstFloorGroup.add(padMesh);
      } else if (room.floorKey === 'atticWalls') {
        floorGroups.atticWallsGroup.add(padMesh);
      } else {
        floorGroups.groundFloorGroup.add(padMesh);
      }

      interactiveRooms.push(padMesh);
    }
  }

  // ==========================================================================
  // NOWE ELEMENTY PROJEKTU PRZEBUDOWY (TARAS DREWNIANY, WIATROŁAP, SCHODY 4-ZAB., WNĘTRZA)
  // ==========================================================================

  /**
   * ZMIANA 11 + TARAS DREWNIANY:
   * Nowy drewniany taras ogrodowy na poziomie posadzki salonu (+1,60 m, bezprogowo za drzwiami HS 432×240)
   * wraz z konstrukcją słupową, balustradą boczną oraz szerokimi schodami drewnianymi do ogrodu.
   */
  _buildWoodenGardenTerrace(yGroundFloor) {
    const group = new THREE.Group();
    group.name = 'ZMIANA11_Wooden_Garden_Terrace';

    const xWall = BUILDING_DIMS.X_VERANDA_FACE; // -8.20 m
    const deckDepth = 3.30; // X od -8.20 do -11.50 m
    const xOuter = xWall - deckDepth;
    const zNorth = -5.85;
    const zSouth = -0.25;
    const deckW = Math.abs(zSouth - zNorth); // 5.60 m
    const zMid = (zNorth + zSouth) * 0.5;

    const deckMat = this._matNew(this.mats.woodenDeck);
    const beamMat = this._matNew(this.mats.woodenDeckBeam);
    const railMat = this._matNew(this.mats.hsFrameDark, true);

    // 1. Główna płyta tarasu z deski drewnianej (Y = +1.60 m, gr. 12 cm z legarami)
    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(deckDepth, 0.08, deckW), deckMat);
    deckTop.position.set((xWall + xOuter) * 0.5, yGroundFloor - 0.02, zMid);
    deckTop.castShadow = true;
    deckTop.receiveShadow = true;
    deckTop.userData.isFloorSlab = true;
    group.add(deckTop);

    // Belka czołowa i legary obwodowe
    const fasciaW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, deckW + 0.06), beamMat);
    fasciaW.position.set(xOuter + 0.07, yGroundFloor - 0.14, zMid);
    const fasciaN = new THREE.Mesh(new THREE.BoxGeometry(deckDepth, 0.22, 0.14), beamMat);
    fasciaN.position.set((xWall + xOuter) * 0.5, yGroundFloor - 0.14, zNorth + 0.07);
    const fasciaS = new THREE.Mesh(new THREE.BoxGeometry(deckDepth, 0.22, 0.14), beamMat);
    fasciaS.position.set((xWall + xOuter) * 0.5, yGroundFloor - 0.14, zSouth - 0.07);
    group.add(fasciaW, fasciaN, fasciaS);

    // 2. Słupy nośne drewniane (14×14 cm) na stopach fundamentowych do terenu Y = 0.00
    const postH = yGroundFloor - 0.18;
    for (const px of [xWall - 0.35, xWall - 1.80, xOuter + 0.15]) {
      for (const pz of [zNorth + 0.15, zMid, zSouth - 0.15]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, postH, 0.14), beamMat);
        post.position.set(px, postH * 0.5, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    // 3. Ażurowa przysłona/balustrada boczna (północna i południowa + fragment zachodni poza schodami)
    const railH = 0.96;
    const addDeckRailing = (x1, z1, x2, z2) => {
      const lx = Math.abs(x2 - x1);
      const lz = Math.abs(z2 - z1);
      const isX = lx >= lz;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lx : 0.05, 0.05, isX ? 0.05 : lz),
        railMat
      );
      top.position.set((x1 + x2) * 0.5, yGroundFloor + railH, (z1 + z2) * 0.5);
      const mid = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lx : 0.03, 0.03, isX ? 0.03 : lz),
        railMat
      );
      mid.position.set((x1 + x2) * 0.5, yGroundFloor + railH * 0.52, (z1 + z2) * 0.5);
      const glassFill = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lx - 0.08 : 0.015, railH - 0.14, isX ? 0.015 : lz - 0.08),
        this.mats.glassClear
      );
      glassFill.position.set((x1 + x2) * 0.5, yGroundFloor + railH * 0.5, (z1 + z2) * 0.5);
      glassFill.userData.isGlassPane = true;
      group.add(top, mid, glassFill);

      // Słupki
      const steps = Math.max(2, Math.round(Math.max(lx, lz) / 1.1));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.045, railH, 0.045), railMat);
        p.position.set(x1 + (x2 - x1) * t, yGroundFloor + railH * 0.5, z1 + (z2 - z1) * t);
        group.add(p);
      }

      // Kolider balustrady
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? lx : 0.08, railH, isX ? 0.08 : lz),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      col.position.set((x1 + x2) * 0.5, yGroundFloor + railH * 0.5, (z1 + z2) * 0.5);
      col.userData.isObstacleCollider = true;
      group.add(col);
    };

    // Północna i południowa krawędź tarasu + południowy fragment zachodniej (zejście po schodach Z: -5.20..-2.40)
    addDeckRailing(xWall, zNorth + 0.05, xOuter + 0.05, zNorth + 0.05);
    addDeckRailing(xWall, zSouth - 0.05, xOuter + 0.05, zSouth - 0.05);
    addDeckRailing(xOuter + 0.05, -2.40, xOuter + 0.05, zSouth - 0.05);
    addDeckRailing(xOuter + 0.05, zNorth + 0.05, xOuter + 0.05, -5.20);

    // 4. Szerokie drewniane schody ogrodowe z tarasu do ogrodu (szer. 2,80 m, Z: -5.20..-2.40, 8 stopni)
    const stairW = 2.80;
    const stairZMid = -3.80;
    const stepsN = 8;
    const stepRun = 0.30;
    const stepRise = yGroundFloor / stepsN;
    for (let i = 0; i < stepsN; i++) {
      const topY = yGroundFloor - (i + 1) * stepRise + stepRise * 0.5;
      const sx = xOuter - (i + 0.5) * stepRun;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepRun + 0.03, 0.06, stairW), deckMat);
      tread.position.set(sx, yGroundFloor - i * stepRise - 0.03, stairZMid);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.04, stepRise, stairW - 0.06), beamMat);
      riser.position.set(sx + stepRun * 0.45, topY - 0.03, stairZMid);
      group.add(tread, riser);
    }
    // Policzki schodów tarasowych
    const stairLen = Math.hypot(stepsN * stepRun, yGroundFloor);
    const stairAng = Math.atan2(yGroundFloor, stepsN * stepRun);
    for (const sz of [stairZMid - stairW * 0.5 + 0.05, stairZMid + stairW * 0.5 - 0.05]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(stairLen, 0.22, 0.08), beamMat);
      stringer.position.set(xOuter - (stepsN * stepRun) * 0.5, yGroundFloor * 0.5 - 0.12, sz);
      stringer.rotation.z = stairAng;
      group.add(stringer);
    }

    return group;
  }

  /**
   * ZMIANA 8 i ZMIANA 10:
   * Przebudowany ciepły wiatrołap (191×246 cm) przy elewacji północnej z drzwiami wejściowymi 100×206
   * skierowanymi na wschód, szafą wnękową, tradycyjnym trójspadowym dachem krytym dachówką karpiówką
   * (spójnym z dachem głównym i wymogami konserwatorskimi) oraz przebudowanymi schodami zewnętrznymi.
   */
  _buildRenovatedVestibuleAndStairs(y0, y1) {
    const group = new THREE.Group();
    group.name = 'ZMIANA8_10_Renovated_Vestibule_And_Stairs';

    const layout = computeGroundRenovationLayout();
    const vest = layout.vestibule;
    const shell = vest.outerShell;

    const wallMat = this._matNew(this.mats.facadePlaster);
    const plinthMat = this._matNew(this.mats.plinthPlaster);
    const xWest = shell.xMin;        // -0.86 m
    const xEast = shell.xMax;        // +1.58 m (szer. zewn. 2.44 m)
    const zNorthOut = shell.zMin;    // -7.97 m (wysięg 1.89 m zewn. = 1.67 m w świetle!)
    const zWall = shell.zMax;        // -6.08 m
    const depthOut = shell.sz;       // 1.89 m
    const vestW = shell.sx;          // 2.44 m
    const vestXMid = shell.cx;

    // 1. Podbudowa / cokół pod wysuniętym wiatrołapem (Y = 0 .. +1.60 m)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(vestW, y0, depthOut), plinthMat);
    plinth.position.set(vestXMid, y0 * 0.5, (zWall + zNorthOut) * 0.5);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    plinth.userData.isWallCollider = true;
    group.add(plinth);

    // 2. Ściany zewnętrzne wysuniętego wiatrołapu (z oknem w ścianie północnej dokładnie za konsolą 80×30!)
    const hWall = y1 - y0;
    this._buildWall(group, {
      axis: 'X',
      fixedCoord: zNorthOut + 0.11,
      thickness: 0.22,
      start: xWest,
      end: xEast,
      yBottom: y0,
      yTop: y1,
      material: wallMat,
      openings: [
        {
          cMin: vest.console.cx - 0.43,
          cMax: vest.console.cx + 0.43,
          yMin: y0 + 0.90,
          yMax: y0 + 2.25,
          type: 'window1',
        },
      ],
    });

    const westVWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, hWall, depthOut), wallMat);
    westVWall.position.set(xWest + 0.11, y0 + hWall * 0.5, (zWall + zNorthOut) * 0.5);
    westVWall.castShadow = true;
    westVWall.userData.isWallCollider = true;
    group.add(westVWall);

    // Ściana wschodnia wiatrołapu (X = +1.58 m) z nowymi drzwiami zewnętrznymi PR 100×206 cm
    this._buildWall(group, {
      axis: 'Z',
      fixedCoord: xEast - 0.11,
      thickness: 0.22,
      start: zNorthOut,
      end: zWall,
      yBottom: y0,
      yTop: y1,
      material: wallMat,
      openings: [
        { cMin: vest.entryDoorZMin, cMax: vest.entryDoorZMax, yMin: y0, yMax: y0 + 2.06, type: 'entryDoor' },
      ],
    });

    // 2b. Trójspadowe zadaszenie wiatrołapu kryte dachówką karpiówką (jak u sąsiada – pod wymogi konserwatora!)
    const tileMat = this._matNew(this.mats.roofTileKarpiowka);
    const ridgeMat = this._matNew(this.mats.ridgeTileMat, true);
    const trimMat = this._matNew(this.mats.hsFrameDark, true);

    const overhang = 0.20;
    const xEaveW = xWest - overhang;      // -1.06 m
    const xEaveE = xEast + overhang;      // +1.78 m (szer. okapu 2.84 m)
    const zEaveN = zNorthOut - overhang;  // -8.17 m (wysięg 2.09 m od elewacji)
    const yEave = y1;                     // +4.40 m
    const yPeak = y1 + 0.96;              // +5.36 m (12 cm czysto poniżej parapetów I piętra +5.48 m!)
    const hipInsetX = 1.05;
    const xRidgeW = xEaveW + hipInsetX;
    const xRidgeE = xEaveE - hipInsetX;

    // Podbitka i ciemna deska okapowa pod dachem wiatrołapu
    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(xEaveE - xEaveW - 0.04, 0.10, Math.abs(zEaveN - zWall) - 0.02),
      trimMat
    );
    soffit.position.set((xEaveW + xEaveE) * 0.5, yEave - 0.05, (zWall + zEaveN) * 0.5);
    soffit.castShadow = true;
    group.add(soffit);

    // Pomocnik budujący grubą połać z dachówki karpiówki o zadanym układzie UV (spływ wody ku okapowi)
    const addVestibuleSlope = (pts, uScale, vScale, name) => {
      const thickness = 0.065;
      const e1 = new THREE.Vector3().subVectors(pts[1], pts[0]);
      const e2 = new THREE.Vector3().subVectors(pts[2], pts[0]);
      const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (normal.y < 0) normal.negate();
      const topPts = pts.map((p) => p.clone().addScaledVector(normal, thickness));

      const positions = [];
      const uvs = [];
      const indices = [];
      const pushQuad = (a, b, c, d, uM, vM) => {
        const base = positions.length / 3;
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
        uvs.push(0, 0, uM, 0, uM, vM, 0, vM);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      if (pts.length === 4) {
        pushQuad(topPts[0], topPts[1], topPts[2], topPts[3], uScale, vScale);
        pushQuad(pts[3], pts[2], pts[1], pts[0], uScale, vScale);
        for (let i = 0; i < 4; i++) {
          const ni = (i + 1) % 4;
          pushQuad(pts[i], pts[ni], topPts[ni], topPts[i], 0.5, 0.12);
        }
      } else {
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
          uScale, 0,
          uScale * 0.5, vScale,
          uScale * 0.5, vScale,
          uScale, 0,
          0, 0
        );
        indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
        for (let i = 0; i < 3; i++) {
          const ni = (i + 1) % 3;
          pushQuad(pts[i], pts[ni], topPts[ni], topPts[i], 0.5, 0.12);
        }
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, tileMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = name;
      group.add(mesh);
    };

    // 1) Główna połać północna (trapezowa)
    addVestibuleSlope(
      [
        new THREE.Vector3(xEaveE, yEave, zEaveN),
        new THREE.Vector3(xEaveW, yEave, zEaveN),
        new THREE.Vector3(xRidgeW, yPeak, zWall),
        new THREE.Vector3(xRidgeE, yPeak, zWall),
      ],
      1.15,
      0.85,
      'ZMIANA8_VestibuleRoof_North'
    );

    // 2) Połać wschodnia (trójkątna, nad drzwiami wejściowymi)
    addVestibuleSlope(
      [
        new THREE.Vector3(xEaveE, yEave, zWall),
        new THREE.Vector3(xEaveE, yEave, zEaveN),
        new THREE.Vector3(xRidgeE, yPeak, zWall),
      ],
      0.72,
      0.75,
      'ZMIANA8_VestibuleRoof_East'
    );

    // 3) Połać zachodnia (trójkątna)
    addVestibuleSlope(
      [
        new THREE.Vector3(xEaveW, yEave, zEaveN),
        new THREE.Vector3(xEaveW, yEave, zWall),
        new THREE.Vector3(xRidgeW, yPeak, zWall),
      ],
      0.72,
      0.75,
      'ZMIANA8_VestibuleRoof_West'
    );

    // Ceramiczne gąsiory narożne wzdłuż obu krawężnic dachu wiatrołapu (NE i NW)
    const addHipRidge = (p1, p2) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.062, dir.length() + 0.04, 10),
        ridgeMat
      );
      beam.position.addVectors(p1, p2).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beam.castShadow = true;
      group.add(beam);
    };
    addHipRidge(
      new THREE.Vector3(xEaveE, yEave + 0.06, zEaveN),
      new THREE.Vector3(xRidgeE, yPeak + 0.06, zWall)
    );
    addHipRidge(
      new THREE.Vector3(xEaveW, yEave + 0.06, zEaveN),
      new THREE.Vector3(xRidgeW, yPeak + 0.06, zWall)
    );

    // Ciemna obróbka blacharska przyścienna (pozioma u góry + skośne boczne przy elewacji północnej)
    const topFlashing = new THREE.Mesh(
      new THREE.BoxGeometry(xRidgeE - xRidgeW + 0.14, 0.11, 0.12),
      trimMat
    );
    topFlashing.position.set((xRidgeW + xRidgeE) * 0.5, yPeak + 0.05, zWall - 0.05);
    group.add(topFlashing);

    for (const [pA, pB] of [
      [new THREE.Vector3(xEaveE, yEave + 0.06, zWall - 0.04), new THREE.Vector3(xRidgeE, yPeak + 0.06, zWall - 0.04)],
      [new THREE.Vector3(xEaveW, yEave + 0.06, zWall - 0.04), new THREE.Vector3(xRidgeW, yPeak + 0.06, zWall - 0.04)],
    ]) {
      const fDir = new THREE.Vector3().subVectors(pB, pA);
      const sideFlash = new THREE.Mesh(new THREE.BoxGeometry(0.06, fDir.length(), 0.08), trimMat);
      sideFlash.position.addVectors(pA, pB).multiplyScalar(0.5);
      sideFlash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fDir.normalize());
      group.add(sideFlash);
    }

    // Ciemne rynny okapowe wiatrołapu (N, E, W) + rura spustowa w narożniku NW
    const gutN = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, xEaveE - xEaveW + 0.08, 8), trimMat);
    gutN.rotation.z = Math.PI * 0.5;
    gutN.position.set((xEaveW + xEaveE) * 0.5, yEave - 0.02, zEaveN - 0.03);
    const gutE = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, Math.abs(zEaveN - zWall) + 0.04, 8), trimMat);
    gutE.rotation.x = Math.PI * 0.5;
    gutE.position.set(xEaveE + 0.03, yEave - 0.02, (zWall + zEaveN) * 0.5);
    const gutW = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, Math.abs(zEaveN - zWall) + 0.04, 8), trimMat);
    gutW.rotation.x = Math.PI * 0.5;
    gutW.position.set(xEaveW - 0.03, yEave - 0.02, (zWall + zEaveN) * 0.5);
    const downPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, yEave - 0.05, 8), trimMat);
    downPipe.position.set(xWest - 0.05, (yEave - 0.05) * 0.5, zNorthOut - 0.05);
    group.add(gutN, gutE, gutW, downPipe);

    // 3. ZMIANA 10: Przebudowane schody zewnętrzne wejściowe (dopasowane do PR 100×206 z interiorGroundPlanSpec!)
    const st = vest.stairs;
    const landingDepth = st.landingDepth;
    const stairW = st.zMax - st.zMin;
    const stairMidZ = (st.zMin + st.zMax) * 0.5;
    const landing = new THREE.Mesh(
      new THREE.BoxGeometry(landingDepth, y0, stairW),
      this._matNew(this.mats.terrazzo)
    );
    landing.position.set(xEast + landingDepth * 0.5, y0 * 0.5, stairMidZ);
    landing.castShadow = true;
    landing.receiveShadow = true;
    group.add(landing);

    const stepsCount = st.stepsCount;
    const stepRise = y0 / stepsCount;
    const stepRun = st.stepRun;
    const xStepsStart = xEast + landingDepth;
    for (let i = 0; i < stepsCount; i++) {
      const h = y0 - i * stepRise;
      const sx = xStepsStart + (i + 0.5) * stepRun;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stepRun + 0.01, h, stairW),
        this._matNew(this.mats.terrazzo)
      );
      step.position.set(sx, h * 0.5, stairMidZ);
      step.castShadow = true;
      step.receiveShadow = true;
      group.add(step);
    }

    // Antracytowa balustrada stalowa ze słupkami pionowymi (pozioma na podeście + skośna wzdłuż stopni)
    const runTotal = stepsCount * stepRun;
    const zRail = st.zMin + 0.04;
    const railH = 0.92;
    const railMat = this._matNew(this.mats.hsFrameDark, true);

    // Poziomy odcinek przy podeście
    const topLandingRail = new THREE.Mesh(new THREE.BoxGeometry(landingDepth, 0.04, 0.04), railMat);
    topLandingRail.position.set(xEast + landingDepth * 0.5, y0 + railH, zRail);
    group.add(topLandingRail);

    // Skośny pochwyt wzdłuż biegu stopni
    const pRailTop = new THREE.Vector3(xStepsStart, y0 + railH, zRail);
    const pRailBot = new THREE.Vector3(xStepsStart + runTotal, railH, zRail);
    const rDir = new THREE.Vector3().subVectors(pRailBot, pRailTop);
    const slopedRail = new THREE.Mesh(new THREE.BoxGeometry(rDir.length(), 0.04, 0.04), railMat);
    slopedRail.position.addVectors(pRailTop, pRailBot).multiplyScalar(0.5);
    slopedRail.rotation.z = Math.atan2(rDir.y, rDir.x);
    group.add(slopedRail);

    // Pionowe słupki balustrady (na podeście i wzdłuż schodów)
    for (const [px, pyBase] of [
      [xEast + 0.06, y0],
      [xStepsStart, y0],
      [xStepsStart + runTotal * 0.5, y0 * 0.5],
      [xStepsStart + runTotal - 0.04, 0.04],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.032, railH, 0.032), railMat);
      post.position.set(px, pyBase + railH * 0.5, zRail);
      post.castShadow = true;
      group.add(post);
    }

    return group;
  }

  /**
   * ZMIANA 12 i ZMIANA 13:
   * Przebudowane schody wewnętrzne na ergonomiczny układ 4-zabiegowy (zamiast 8 ostrych klinów),
   * z jasnymi dębowymi stopniami i nowoczesną antracytową balustradą.
   */
  _buildFourWinderStairs(yBottom, yTop, totalSteps = 17, isMainFlight = true) {
    const group = new THREE.Group();
    group.name = isMainFlight ? 'ZMIANA12_Stairs_4Winder_GF' : 'ZMIANA13_Stairs_4Winder_FF';

    const totalRise = yTop - yBottom;
    const riserH = totalRise / totalSteps;
    const xWest = -0.94;
    const xPivot = 0.02;
    const xEast = 0.98;
    const zPivot = -1.35;
    const zStart = isMainFlight ? -2.95 : -2.45;
    const flightW = xPivot - xWest;

    const treadMat = this._matNew(this.mats.oakStairs, true);
    const riserMat = this._matNew(this.mats.gkDrywall);
    const railMat = this._matNew(this.mats.hsFrameDark, true);

    // Słup centralny
    const colH = totalRise + 1.05;
    const centralCol = new THREE.Mesh(new THREE.BoxGeometry(0.11, colH, 0.11), railMat);
    centralCol.position.set(xPivot, yBottom + colH * 0.5, zPivot);
    centralCol.userData.isWallCollider = true;
    group.add(centralCol);

    // 4-zabiegowy narożnik (4 szerokie stopnie zamiast 8 wąskich klinów!)
    const nWinder = 4;
    const nLower = isMainFlight ? 8 : 6;
    const nUpper = totalSteps - nLower - nWinder;

    // 1. Bieg dolny prosty (+Z)
    const lowerRun = (zPivot - zStart) / nLower;
    for (let i = 0; i < nLower; i++) {
      const topY = yBottom + (i + 1) * riserH;
      const zFront = zStart + i * lowerRun;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(flightW, 0.04, lowerRun + 0.02), treadMat);
      tread.position.set((xWest + xPivot) * 0.5, topY - 0.02, zFront + lowerRun * 0.5);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(flightW - 0.01, riserH, 0.022), riserMat);
      riser.position.set((xWest + xPivot) * 0.5, topY - riserH * 0.5, zFront + 0.01);
      group.add(tread, riser);
    }

    // 2. 4 szerokie stopnie zabiegowe (180° podzielone na 4 wygodne ćwiartki/trapezy!)
    const radiusBox = 0.96;
    const getWallPt = (alpha) => {
      const c = -Math.cos(alpha);
      const s = Math.sin(alpha);
      const r = radiusBox / Math.max(Math.abs(c), Math.abs(s), 0.0001);
      return { x: xPivot + c * r, z: zPivot + s * r };
    };
    for (let w = 0; w < nWinder; w++) {
      const stepIdx = nLower + w + 1;
      const topY = yBottom + stepIdx * riserH;
      const a0 = (w / nWinder) * Math.PI;
      const a1 = ((w + 1) / nWinder) * Math.PI;
      const shape = new THREE.Shape();
      shape.moveTo(xPivot, -zPivot);
      const angs = [a0];
      if (a0 < Math.PI * 0.25 && a1 > Math.PI * 0.25) angs.push(Math.PI * 0.25);
      if (a0 < Math.PI * 0.75 && a1 > Math.PI * 0.75) angs.push(Math.PI * 0.75);
      angs.push(a1);
      for (const ang of angs) {
        const pt = getWallPt(ang);
        shape.lineTo(pt.x, -pt.z);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.042, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, treadMat);
      mesh.position.y = topY - 0.042;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      const soffitGeo = new THREE.ExtrudeGeometry(shape, { depth: riserH + 0.04, bevelEnabled: false });
      soffitGeo.rotateX(-Math.PI / 2);
      const soffit = new THREE.Mesh(soffitGeo, riserMat);
      soffit.position.y = topY - 0.042 - riserH - 0.03;
      group.add(soffit);
    }

    // 3. Bieg górny prosty (-Z)
    const upperRun = 0.24;
    for (let u = 0; u < nUpper; u++) {
      const stepIdx = nLower + nWinder + u + 1;
      const topY = yBottom + stepIdx * riserH;
      const zFront = zPivot - u * upperRun;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(flightW, 0.04, upperRun + 0.02), treadMat);
      tread.position.set((xPivot + xEast) * 0.5, topY - 0.02, zFront - upperRun * 0.5);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(flightW - 0.01, riserH, 0.022), riserMat);
      riser.position.set((xPivot + xEast) * 0.5, topY - riserH * 0.5, zFront - 0.01);
      group.add(tread, riser);
    }

    // Nowoczesny pochwyt wzdłuż biegu dolnego
    const lowerLenZ = zPivot - zStart;
    const lowerRise = nLower * riserH;
    const diag = Math.hypot(lowerLenZ, lowerRise);
    const pitch = Math.atan2(lowerRise, lowerLenZ);
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, diag), railMat);
    handrail.position.set(xPivot - 0.01, yBottom + lowerRise * 0.5 + 0.90, (zStart + zPivot) * 0.5);
    handrail.rotation.x = -pitch;
    group.add(handrail);

    const railBarrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, lowerRise * 0.55 + 0.95, lowerLenZ),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    railBarrier.position.set(xPivot, yBottom + (lowerRise * 0.55 + 0.95) * 0.5, (zStart + zPivot) * 0.5);
    railBarrier.userData.isObstacleCollider = true;
    group.add(railBarrier);

    return group;
  }

  /**
   * Wyposażenie parteru po przebudowie (ZMIANA 7, 9, 11):
   * - Narożnik wypoczynkowy i stolik kawowy w powiększonym salonie,
   * - Ściana TV na ocieplonej ścianie północnej dawnej werandy,
   * - Zabudowa kuchenna wzdłuż ściany południowej + stół jadalniany na 6–8 osób.
   */
  _buildRenovatedGroundInteriors(group, y0) {
    const furn = new THREE.Group();
    furn.name = 'Renovation_GroundFloor_Interiors';

    // 1. Narożnik salonowy (L-shaped sofa) przy ścianie południowej salonu
    const sofaMat = this.mats.heatPumpGrey;
    const sofaMain = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.44, 0.95), sofaMat);
    sofaMain.position.set(-3.30, y0 + 0.24, -1.05);
    sofaMain.castShadow = true;
    sofaMain.userData.isObstacleCollider = true;
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.78, 0.22), sofaMat);
    sofaBack.position.set(-3.30, y0 + 0.42, -0.64);
    const sofaChaise = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 1.95), sofaMat);
    sofaChaise.position.set(-2.45, y0 + 0.24, -1.55);
    sofaChaise.userData.isObstacleCollider = true;

    // Stolik kawowy
    const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.38, 0.75), this.mats.oakStairs);
    coffeeTbl.position.set(-3.65, y0 + 0.21, -2.35);
    coffeeTbl.userData.isObstacleCollider = true;

    // Szafka RTV + telewizor na pełnej ścianie północnej dawnej werandy / salonu
    const tvBench = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.46, 0.45), this.mats.oakStairs);
    tvBench.position.set(-4.05, y0 + 0.25, -5.42);
    tvBench.userData.isObstacleCollider = true;
    const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.04), this.mats.hsFrameDark);
    tvScreen.position.set(-4.05, y0 + 1.25, -5.62);
    furn.add(sofaMain, sofaBack, sofaChaise, coffeeTbl, tvBench, tvScreen);

    // 2. Otwarta kuchnia (ZMIANA 9): zabudowa w kształcie L wzdłuż ściany południowej i wschodniej
    const cabMat = this.mats.gkDrywall;
    const topMat = this.mats.oakStairs;
    const kSouth = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.88, 0.62), cabMat);
    kSouth.position.set(3.15, y0 + 0.46, -0.72);
    kSouth.userData.isObstacleCollider = true;
    const kSouthTop = new THREE.Mesh(new THREE.BoxGeometry(3.78, 0.04, 0.64), topMat);
    kSouthTop.position.set(3.15, y0 + 0.92, -0.72);

    const kEast = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.88, 1.85), cabMat);
    kEast.position.set(4.78, y0 + 0.46, -1.95);
    kEast.userData.isObstacleCollider = true;
    const kEastTop = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 1.88), topMat);
    kEastTop.position.set(4.78, y0 + 0.92, -1.95);
    furn.add(kSouth, kSouthTop, kEast, kEastTop);

    // 3. Duży stół jadalniany na 6–8 osób w strefie frontowej (ZMIANA 9)
    const dTableTop = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.05, 2.05), this.mats.oakStairs);
    dTableTop.position.set(3.05, y0 + 0.77, -3.95);
    dTableTop.castShadow = true;
    dTableTop.userData.isObstacleCollider = true;
    furn.add(dTableTop);
    for (const [dx, dz] of [[-0.46, -0.92], [0.46, -0.92], [-0.46, 0.92], [0.46, 0.92]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), this.mats.hsFrameDark);
      leg.position.set(3.05 + dx, y0 + 0.38, -3.95 + dz);
      furn.add(leg);
    }

    group.add(furn);
  }

  /**
   * Wyposażenie I piętra po przebudowie:
   * - Powiększona łazienka z wanną wzdłuż ściany wschodniej (pod oknem frontowym), umywalką i WC,
   * - Zabudowa szaf w prywatnej garderobie en-suite (X: -1.03..+0.95, Z: -5.70..-4.02),
   * - Taras ogrodowy nad salonem.
   */
  _buildRenovatedFirstFloorInteriors(group, y0, options) {
    const furn = new THREE.Group();
    furn.name = 'Renovation_FirstFloor_Interiors';

    // Powiększona łazienka (X: +1.03..+5.12, Z: -2.25..-0.38): wanna wzdłuż ściany wschodniej (jak na rzucie!)
    const tub = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 1.68), this._matNew(this.mats.vaillantWhite, true));
    tub.position.set(4.68, y0 + 0.30, -1.28);
    tub.userData.isObstacleCollider = true;
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.80, 0.46), this.mats.oakStairs);
    vanity.position.set(3.05, y0 + 0.42, -1.94);
    vanity.userData.isObstacleCollider = true;
    const wc = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.54), this.mats.vaillantWhite);
    wc.position.set(2.45, y0 + 0.23, -0.78);
    furn.add(tub, vanity, wc);

    // Zabudowa szaf w prywatnej Garderobie en-suite (wzdłuż ściany wschodniej X = +0.62 m i północnej Z = -5.42 m)
    const wardEast = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.38, 1.55), this._matNew(this.mats.oakStairs));
    wardEast.position.set(0.60, y0 + 1.21, -4.86);
    wardEast.userData.isObstacleCollider = true;
    const wardSouth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.38, 0.48), this._matNew(this.mats.oakStairs));
    wardSouth.position.set(-0.28, y0 + 1.21, -4.34);
    wardSouth.userData.isObstacleCollider = true;
    furn.add(wardEast, wardSouth);

    // Stolik tarasowy na tarasie I piętra
    if (options.includeVeranda1966) {
      const gardenSet = new THREE.Group();
      gardenSet.position.set(-6.85, y0 + 0.04, -4.35);
      const roundTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.03, 20), this.mats.castIronWhite);
      roundTop.position.y = 0.72;
      roundTop.userData.isObstacleCollider = true;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.70, 12), this.mats.castIronWhite);
      ped.position.y = 0.35;
      gardenSet.add(roundTop, ped);
      furn.add(gardenSet);
    }

    group.add(furn);
  }
}

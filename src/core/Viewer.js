/**
 * src/core/Viewer.js
 * Główny silnik sceny 3D Three.js dla Cyfrowego Bliźniaka przy Segmentu Bliźniaczego (1955 / 1966 / 2026).
 * Integruje konstrukcję Segmentu B + Bliźniaka A, Heliodon, Exploded View, przekroje X/Y/Z,
 * Raycasting inspektora pomieszczeń, Miarkę 3D oraz projekcję etykiet wymiarowych.
 */

import * as THREE from 'three';
import { Octree } from 'three/addons/math/Octree.js';
import { ELEVATIONS, ROOMS_SPEC } from '../data/houseSpec.js?v=20261227j';
import { RENOVATION_CHANGES, RENOVATION_DEFAULTS, ROOMS_SPEC_RENOVATION } from '../data/renovationSpec.js?v=20261227j';
import { MaterialsManager } from '../models/Materials.js?v=20261228a';
import { FoundationBuilder } from '../models/FoundationBuilder.js?v=20261227j';
import { FloorKleinBuilder } from '../models/FloorKleinBuilder.js?v=20261227j';
import { BuildingBuilder } from '../models/BuildingBuilder.js?v=20261227j';
import { RoofTrussBuilder } from '../models/RoofTrussBuilder.js?v=20261227j';
import { SolarPVBuilder } from '../models/SolarPVBuilder.js?v=20261227j';
import { HeatPumpBuilder } from '../models/HeatPumpBuilder.js?v=20261228a';
import { HEAT_PUMP_DEFAULT_VARIANT_ID, getHeatPumpVariant } from '../data/heatPumpSimSpec.js?v=20261228a';
import { SurroundingsBuilder } from '../models/SurroundingsBuilder.js?v=20261227j';
import { HumanAvatar } from './HumanAvatar.js?v=20261227j';
import { DoorManager } from './DoorManager.js?v=20261227j';
import { SectionManager } from './SectionManager.js?v=20261227j';
import { CameraManager } from './CameraManager.js?v=20261228a';
import { SunAndAtmosphere } from './SunAndAtmosphere.js?v=20261227j';
import { batchStaticLayer } from './GeometryBatcher.js?v=20261227j';

export class Viewer {
  constructor(container, labelsContainer, callbacks = {}) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1118);
    this.scene.fog = new THREE.FogExp2(0x0c1118, 0.008);

    const isMobile =
      /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      (window.innerWidth <= 768 && 'ontouchstart' in window);
    this.isMobile = isMobile;

    const width = this.container.clientWidth || window.innerWidth || 800;
    const height = this.container.clientHeight || window.innerHeight || 600;
    const aspect = width / (height || 1);

    this.camera = new THREE.PerspectiveCamera(
      aspect < 1.0 ? 56 : 46,
      aspect,
      0.06,
      260
    );

    const rendererOptions = {
      antialias: !isMobile,
      powerPreference: isMobile ? 'default' : 'high-performance',
      alpha: false,
      stencil: false,
      depth: true,
    };

    try {
      this.renderer = new THREE.WebGLRenderer(rendererOptions);
    } catch (e1) {
      console.warn('Pierwotna inicjalizacja WebGLRenderer nie powiodła się, fallback:', e1);
      this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default' });
    }

    this._lastW = width;
    this._lastH = height;
    this.contextLost = false;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.15 : 1.5));
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x0c1118, 1);
    this.renderer.shadowMap.enabled = !isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // Cache cieni – odświeżane tylko przy zmianie słońca / geometrii / drzwi!
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.touchAction = 'none';
    this.canvas.style.backgroundColor = '#0c1118';
    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);

    // Bezpieczna obsługa utraty i przywrócenia kontekstu GPU na urządzeniach mobilnych
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.contextLost = true;
      console.warn('Three.js: WebGL Context Lost.');
    }, false);

    this.canvas.addEventListener('webglcontextrestored', () => {
      console.info('Three.js: WebGL Context Restored.');
      this.contextLost = false;
      this.renderer.render(this.scene, this.camera);
    }, false);

    this.materials = new MaterialsManager();
    this.sectionManager = new SectionManager(this.renderer);
    this.sectionManager.onChange = () => this.requestRender(false);

    this.avatar = new HumanAvatar();
    this.scene.add(this.avatar.group);

    this.cameraManager = new CameraManager(
      this.camera,
      this.canvas,
      this.avatar,
      (hudData) => {
        if (
          hudData.walkMode &&
          typeof hudData.playerY === 'number' &&
          this.sectionManager &&
          this.sectionManager.state.y < hudData.playerY + 2.1
        ) {
          this.sectionManager.setClipY(12.5);
        }
        if (this.callbacks.onWalkHudUpdate) this.callbacks.onWalkHudUpdate(hudData);
      }
    );
    this.cameraManager.onCameraActivity = () => this.requestRender(false);
    this.cameraManager.onWalkEnterRequest = () => {
      if (this._collidersDirty) {
        this.updateWalkColliders();
      }
      this.requestRender(true);
    };

    this.doorManager = new DoorManager(this.cameraManager.soundEngine);
    this.cameraManager.setDoorManager(this.doorManager);

    this.layerStates = {
      solarPV: false,
      heatPump: false,
      roofCover: true,
      roofTruss: true,
      atticWalls: true,
      firstFloor: true,
      groundFloor: true,
      kleinSlabs: true,
      basement: true,
      interiors: true,
      vines: true,
      utilityPole: true,
      surroundings: true,
      dimensions: false,
    };
    this._solarPVUserOverride = null;
    this._heatPumpUserOverride = null;
    this.heatPumpVariantId = HEAT_PUMP_DEFAULT_VARIANT_ID;
    this.heatPumpOverlays = {
      zones: true,
      isophones: true,
      pipes: true,
      variants: true,
    };
    this._heatPumpGroup = null;
    this._heatPumpOverlayGroups = null;
    this._heatPumpBuilder = new HeatPumpBuilder(this.materials);

    this.layerMap = {};
    this.interactiveRooms = [];
    this.selectedRoomId = 'g-salon';

    this.isTwinMode = false;
    this.eraMode = '1966'; // '1955' | '1966' | 'renovation'
    this.salonLayout = 'B'; // 'B' (Wypoczynek przy HS, Stół przy oknie hp 90) | 'A' (Bazowy IWO_1.00)
    this.showRenovationDiff = false;
    this.showRenovationPins = true;
    this.basementDropM = RENOVATION_DEFAULTS.basementDropM;
    this.explodeFactor = 0.0;
    this.sunPlaying = false;
    this._needsRender = true;
    this._collidersDirty = true;
    this._lastSunTelemetry = null;
    this._pinElements = new Map();
    this._pinVec = new THREE.Vector3();

    // Stan Miarki 3D
    this.measureMode = false;
    this.measurePoints = [];
    this.measureGroup = new THREE.Group();
    this.measureGroup.name = 'Measure3D_Visuals';
    this.scene.add(this.measureGroup);

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.pointerDownPos = new THREE.Vector2();

    this.clock = new THREE.Clock();

    this.setupLighting();
    this.buildSurroundingsAndDimensions();
    this.buildHouseSegments(true);
    this.rebuildHeatPumpLayer();
    this.bindInteractionEvents();
  }

  /**
   * Zgłasza potrzebę przerenderowania klatki (On-Demand Rendering) oraz opcjonalnego odświeżenia cieni.
   */
  requestRender(updateShadows = false) {
    this._needsRender = true;
    if (updateShadows && this.renderer && this.renderer.shadowMap) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  /**
   * Inicjalizacja fizycznego Heliodonu Warszawy (52.23°N), nieba proceduralnego, IBL (PMREM) i smug światła
   */
  setupLighting() {
    this.sunEngine = new SunAndAtmosphere(this.scene, this.renderer, this.isMobile);
    this.sunLight = this.sunEngine.sunLight;
    this._lastSunTelemetry = this.sunEngine.update(15.5, 'summer');
    this.requestRender(true);
  }

  /**
   * Heliodon – ustawia godzinę (4.5–21.5) i przelicza fizyczną pozycję słońca dla 52.23°N
   */
  setSunHour(hourFloat) {
    if (!this.sunEngine) return null;
    this._lastSunTelemetry = this.sunEngine.update(hourFloat, this.sunEngine.seasonKey);
    this.requestRender(true);
    if (this.callbacks.onSunUpdate) {
      this.callbacks.onSunUpdate(this._lastSunTelemetry);
    }
    return this._lastSunTelemetry;
  }

  setSunSeason(seasonKey) {
    if (!this.sunEngine) return null;
    this._lastSunTelemetry = this.sunEngine.update(this.sunEngine.hour, seasonKey);
    this.requestRender(true);
    if (this.callbacks.onSunUpdate) {
      this.callbacks.onSunUpdate(this._lastSunTelemetry);
    }
    return this._lastSunTelemetry;
  }

  setSunPlaying(enabled) {
    this.sunPlaying = Boolean(enabled);
    if (this.sunPlaying) this.requestRender(true);
  }

  setCeilingShadowInCut(enabled) {
    if (!this.sunEngine) return;
    this.sunEngine.applyCeilingShadowClipping(this.segmentBRoot, enabled);
    if (this.segmentARoot) {
      this.sunEngine.applyCeilingShadowClipping(this.segmentARoot, enabled);
    }
    this.requestRender(true);
  }

  setQualityPreset(preset) {
    if (!this.sunEngine) return;
    this.sunEngine.setQualityPreset(preset);
    this.requestRender(true);
  }

  setSalonLayout(layout) {
    const next = layout === 'A' ? 'A' : 'B';
    if (this.salonLayout === next) return;
    this.salonLayout = next;
    if (this.eraMode === 'renovation') {
      this.buildHouseSegments(true);
    }
  }

  /**
   * Buduje otoczenie działki (10.52 x 30.13 m), ulicę frontową, słup ŻN i linie wymiarowe 3D
   */
  buildSurroundingsAndDimensions() {
    this.surroundingsBuilder = new SurroundingsBuilder(this.materials);
    const {
      surroundingsGroup,
      segBSurroundings,
      segASurroundings,
      utilityPoleGroup,
      dimensionsGroup,
      labelAnchors,
    } = this.surroundingsBuilder.build({
      isRenovation: this.eraMode === 'renovation',
      showDiff: this.showRenovationDiff,
      basementDropM: this.basementDropM,
    });

    this.surroundingsGroup = surroundingsGroup;
    this.segBSurroundings = segBSurroundings;
    this.segASurroundings = segASurroundings;
    this.segASurroundings.visible = this.isTwinMode;
    this.utilityPoleGroup = utilityPoleGroup;
    this.dimensionsGroup = dimensionsGroup;
    this.labelAnchors = labelAnchors;

    this.scene.add(surroundingsGroup, utilityPoleGroup, dimensionsGroup);
  }

  /**
   * Zwalnia geometrię GPU usuwanej grupy (zapobiega wyciekom pamięci przy częstym przełączaniu wariantów).
   */
  _disposeObjectTree(root) {
    if (!root) return;
    root.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        child.geometry.dispose();
      }
    });
  }

  /**
   * Pomocniczo buduje kompletną bryłę pojedynczego segmentu dla zadanych opcji.
   */
  _buildSingleSegmentRoot(opts, rootName) {
    const root = new THREE.Group();
    root.name = rootName;

    const foundationBuilder = new FoundationBuilder(this.materials);
    const {
      basementGroup,
      interiorsGroup: basementInteriorsGroup,
    } = foundationBuilder.build(opts);
    basementGroup.userData.explodeLevel = -0.35;
    basementInteriorsGroup.userData.explodeLevel = -0.35;
    root.add(basementGroup, basementInteriorsGroup);

    const kleinBuilder = new FloorKleinBuilder(this.materials);
    const { kleinGroup } = kleinBuilder.build(opts);
    root.add(kleinGroup);

    const buildingBuilder = new BuildingBuilder(this.materials);
    const {
      groundFloorGroup,
      firstFloorGroup,
      atticWallsGroup,
      interiorsGroup,
      vinesGroup,
      interactiveRooms,
    } = buildingBuilder.build(opts);

    root.add(
      groundFloorGroup,
      firstFloorGroup,
      atticWallsGroup,
      interiorsGroup,
      vinesGroup
    );

    const roofBuilder = new RoofTrussBuilder(this.materials);
    const { roofTrussGroup, roofCoverGroup } = roofBuilder.build(opts);
    root.add(roofTrussGroup, roofCoverGroup);

    // Warstwa 3D instalacji PV / BIPV (Wariant R5 – tylko dla Segmentu B)
    let solarPVGroup = null;
    if (!opts.isSouthTwin) {
      const solarBuilder = new SolarPVBuilder(this.materials);
      solarPVGroup = solarBuilder.build(opts).solarGroup;
      root.add(solarPVGroup);
      // Scalaj każdą podgrupę osobno, aby zachować niezależny explodeLevel (dach vs I p. vs HS)!
      solarPVGroup.children.forEach((sub) => batchStaticLayer(sub));
    }

    // Optymalizacja wydajności WebGL: scalanie statycznych siatek per materiał i warstwa (-85–90% draw calls!)
    batchStaticLayer(basementGroup);
    batchStaticLayer(basementInteriorsGroup);
    batchStaticLayer(kleinGroup);
    batchStaticLayer(groundFloorGroup);
    batchStaticLayer(firstFloorGroup);
    batchStaticLayer(atticWallsGroup);
    batchStaticLayer(interiorsGroup);
    batchStaticLayer(vinesGroup);
    batchStaticLayer(roofTrussGroup);
    batchStaticLayer(roofCoverGroup);

    // Upewnij się, że stropy i dach rzucają cień nawet podczas cięcia przekrojem poziomym Y!
    if (this.sunEngine) {
      this.sunEngine.applyCeilingShadowClipping(root, this.sunEngine.ceilingCastsShadowsInCut);
    }

    root.traverse((child) => {
      if (child.userData && typeof child.userData.explodeLevel === 'number') {
        child.userData.baseY = child.position.y;
      }
    });

    return {
      root,
      groups: {
        basementGroup,
        basementInteriorsGroup,
        kleinGroup,
        groundFloorGroup,
        firstFloorGroup,
        atticWallsGroup,
        interiorsGroup,
        vinesGroup,
        roofTrussGroup,
        roofCoverGroup,
        solarPVGroup,
      },
      interactiveRooms,
    };
  }

  /**
   * Leniwie buduje sąsiedni Segment A (południowy) dopiero gdy użytkownik włączy tryb Bliźniak A+B.
   * Przekazuje isSouthTwin: true, aby dach sąsiada miał realistyczne brązowe lukarny, pas okapowy
   * i 2 okna połaciowe Velux bez dublowania anten na wspólnym kominie centralnym.
   */
  _ensureSegmentABuilt() {
    if (this.segmentARoot) return;
    const includeVeranda = this.eraMode === '1955' ? false : true;
    const segA = this._buildSingleSegmentRoot(
      {
        includeVeranda1966: includeVeranda,
        isRenovation: false,
        showDiff: false,
        isSouthTwin: true,
      },
      'SegmentA_TwinMirror'
    );
    this.segmentARoot = segA.root;
    this.segmentARoot.scale.set(1, 1, -1);
    this.segmentARoot.visible = this.isTwinMode;
    this.scene.add(this.segmentARoot);

    this.segmentARoot.traverse((child) => {
      if (child.userData && typeof child.userData.explodeLevel === 'number') {
        child.userData.baseY = child.position.y;
      }
    });

    this._rebuildLayerMap();
    this._suppressColliderRebuild = true;
    Object.entries(this.layerStates).forEach(([key, vis]) => {
      this.setLayerVisibility(key, vis);
    });
    this.setExplodedFactor(this.explodeFactor);
    this._suppressColliderRebuild = false;
  }

  _rebuildLayerMap() {
    const g = this._segBGroups;
    if (!g) return;
    const segA = this.segmentARoot;
    const getA = (n) => (segA ? segA.getObjectByName(n) : null);

    this.layerMap = {
      solarPV: [g.solarPVGroup],
      heatPump: [this._heatPumpGroup],
      roofCover: [g.roofCoverGroup, getA('Layer_RoofCover')],
      roofTruss: [g.roofTrussGroup, getA('Layer_RoofTruss')],
      atticWalls: [g.atticWallsGroup, getA('Layer_AtticWalls')],
      firstFloor: [g.firstFloorGroup, getA('Layer_FirstFloor')],
      groundFloor: [g.groundFloorGroup, getA('Layer_GroundFloor')],
      kleinSlabs: [g.kleinGroup, getA('Layer_Klein_Slabs')],
      basement: [g.basementGroup, getA('Layer_Basement')],
      interiors: [
        g.interiorsGroup,
        g.basementInteriorsGroup,
        getA('Layer_Interiors'),
        getA('Layer_Basement_Interiors'),
      ],
      vines: [g.vinesGroup, getA('Layer_Vines')],
      utilityPole: [this.utilityPoleGroup],
      surroundings: [this.surroundingsGroup],
      dimensions: [this.dimensionsGroup],
    };
  }

  /**
   * Buduje lub przebudowuje bryłę Segmentu B (Segment A budowany leniwie tylko przy Bliźniaku A+B)
   * w wybranym wariancie: '1955' | '1966' | 'renovation'.
   */
  buildHouseSegments(includeVeranda1966 = true) {
    if (this.segmentBRoot) {
      this.scene.remove(this.segmentBRoot);
      this._disposeObjectTree(this.segmentBRoot);
    }
    if (this.segmentARoot) {
      this.scene.remove(this.segmentARoot);
      this._disposeObjectTree(this.segmentARoot);
      this.segmentARoot = null;
    }

    const isRenovation = this.eraMode === 'renovation';
    const optsB = {
      includeVeranda1966: isRenovation ? true : includeVeranda1966,
      isRenovation,
      showDiff: isRenovation && this.showRenovationDiff,
      basementDropM: this.basementDropM,
      salonLayout: this.salonLayout,
    };

    const segB = this._buildSingleSegmentRoot(optsB, 'SegmentB_SegmentB');
    this.segmentBRoot = segB.root;
    this._segBGroups = segB.groups;
    this.interactiveRooms = segB.interactiveRooms;
    this.scene.add(this.segmentBRoot);

    if (this.isTwinMode) {
      this._ensureSegmentABuilt();
    }

    // Odśwież otoczenie Segmentu B (ZMIANA 2 studzienka okienna + ZMIANA 4 szerszy/wypłaszczony zjazd)
    if (this.surroundingsGroup && this.surroundingsBuilder) {
      if (this.segBSurroundings) {
        this.surroundingsGroup.remove(this.segBSurroundings);
        this._disposeObjectTree(this.segBSurroundings);
      }
      this.segBSurroundings = this.surroundingsBuilder.buildPlotHalf(false, {
        isRenovation,
        showDiff: optsB.showDiff,
      });
      this.segBSurroundings.name = 'Surroundings_SegmentB';
      batchStaticLayer(this.segBSurroundings);
      this.surroundingsGroup.add(this.segBSurroundings);

      // Odśwież warstwę wymiarów 3D (w trybie Przebudowy zawiera metryczne wymiary CAD kuchni, WC i wiatrołapu!)
      if (this.dimensionsGroup) {
        this.scene.remove(this.dimensionsGroup);
        this._disposeObjectTree(this.dimensionsGroup);
      }
      this.dimensionsGroup = new THREE.Group();
      this.dimensionsGroup.name = 'Layer_Dimensions';
      this.surroundingsBuilder.labelAnchors = [];
      this.surroundingsBuilder.buildArchitecturalDimensions(this.dimensionsGroup, {
        isRenovation,
        basementDropM: this.basementDropM,
      });
      this.labelAnchors = this.surroundingsBuilder.labelAnchors;
      this.scene.add(this.dimensionsGroup);
    }

    this._rebuildLayerMap();

    // Uzupełnienie trawnika z 1955 r. zamiast werandy z 1966 r.
    if (this.surroundingsGroup) {
      const patchB = this.surroundingsGroup.getObjectByName('Grass_Infill_1955_B');
      const patchA = this.surroundingsGroup.getObjectByName('Grass_Infill_1955_A');
      if (patchB) patchB.visible = !optsB.includeVeranda1966;
      if (patchA) patchA.visible = !optsB.includeVeranda1966;
    }

    // Przywróć aktualny stan widoczności warstw i Exploded View
    this._suppressColliderRebuild = true;
    Object.entries(this.layerStates).forEach(([key, vis]) => {
      this.setLayerVisibility(key, vis);
    });
    this.setExplodedFactor(this.explodeFactor);
    this._suppressColliderRebuild = false;

    this._syncRenovationPinElements();

    // Leniwe budowanie Octree: odśwież natychmiast tylko jeśli trwa Tryb Spaceru!
    this._collidersDirty = true;
    if (this.cameraManager && this.cameraManager.walkMode) {
      this.updateWalkColliders();
    } else {
      this._refreshDoorsList();
    }

    this.requestRender(true);
  }

  _refreshDoorsList() {
    if (!this.doorManager || !this.segmentBRoot) return;
    const doorRoots = [this.segmentBRoot];
    if (this.surroundingsGroup) doorRoots.push(this.surroundingsGroup);
    if (this.isTwinMode && this.segmentARoot) doorRoots.push(this.segmentARoot);
    this.doorManager.collectDoors(doorRoots, this.scene);
  }

  /**
   * Zbiera interaktywne drzwi oraz buduje trójkątne drzewo kolizji Octree całej sceny
   * (ściany, stropy, schody, połacie dachu, meble i teren z uwzględnieniem odbicia lustrzanego Segmentu A).
   */
  updateWalkColliders() {
    if (!this.cameraManager || !this.segmentBRoot) return;

    const t0 = performance.now();
    this.scene.updateMatrixWorld(true);

    const doorRoots = [this.segmentBRoot];
    if (this.surroundingsGroup) doorRoots.push(this.surroundingsGroup);
    if (this.isTwinMode && this.segmentARoot) doorRoots.push(this.segmentARoot);

    if (this.doorManager) {
      this.doorManager.collectDoors(doorRoots, this.scene);
    }

    const hasFlagInAncestors = (obj, flagName) => {
      let cur = obj;
      while (cur && cur !== this.scene) {
        if (cur.userData && cur.userData[flagName]) return true;
        cur = cur.parent;
      }
      return false;
    };

    const isHierarchyVisible = (obj) => {
      let cur = obj;
      while (cur && cur !== this.scene) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const isInsideLayer = (obj, layerName) => {
      let cur = obj;
      while (cur && cur !== this.scene) {
        if (cur.name === layerName) return true;
        cur = cur.parent;
      }
      return false;
    };

    const mats = this.materials.materials || {};
    const woodMats = new Set([
      mats.oakParquet,
      mats.modernOakFloor,
      mats.woodenDeck,
      mats.oakStairs,
      mats.atticPineFloor,
      mats.wainscotingWood,
      mats.doorWood,
      mats.roofTimber,
      mats.windowFrameWhite,
    ]);
    const tileMats = new Set([
      mats.terrazzo,
      mats.verandaMosaic,
      mats.terraceTiles,
      mats.clinkerStairs,
      mats.roofTileKarpiowka,
      mats.ridgeTileMat,
    ]);
    const glassMats = new Set([mats.glassClear, mats.glassOrnamental]);

    const classifySurface = (mat) => {
      if (!mat) return 'concrete';
      if (mat === mats.grass) return 'grass';
      if (woodMats.has(mat)) return 'wood';
      if (tileMats.has(mat)) return 'tile';
      return 'concrete';
    };

    const worldOctree = new Octree();
    const roots = [this.segmentBRoot];
    if (this.surroundingsGroup) roots.push(this.surroundingsGroup);
    if (this.utilityPoleGroup) roots.push(this.utilityPoleGroup);
    if (this._heatPumpGroup) roots.push(this._heatPumpGroup);
    if (this.isTwinMode && this.segmentARoot) roots.push(this.segmentARoot);

    const _v1 = new THREE.Vector3();
    const _v2 = new THREE.Vector3();
    const _v3 = new THREE.Vector3();
    const _e1 = new THREE.Vector3();
    const _e2 = new THREE.Vector3();

    const addTri = (a, b, c, surfaceType, isWindowGlass, isInvisibleCollider) => {
      _e1.subVectors(b, a);
      _e2.subVectors(c, a);
      if (_e1.cross(_e2).lengthSq() < 1e-10) return;

      const tri = new THREE.Triangle(a.clone(), b.clone(), c.clone());
      tri.surfaceType = surfaceType;
      tri.isWindowGlass = isWindowGlass;
      tri.isInvisibleCollider = isInvisibleCollider;
      worldOctree.addTriangle(tri);
    };

    for (const root of roots) {
      if (!root || !root.visible) continue;
      root.traverse((child) => {
        if (!child.isMesh || !child.geometry) return;
        if (!isHierarchyVisible(child)) return;
        if (child.userData && child.userData.roomSpec) return;
        if (hasFlagInAncestors(child, 'isDiffGhost')) return;
        if (hasFlagInAncestors(child, 'noWalkCollide')) return;
        if (isInsideLayer(child, 'Layer_Vines') || isInsideLayer(child, 'Layer_Dimensions')) return;
        if (hasFlagInAncestors(child, 'isInteractiveDoor')) return;
        if (child.geometry.type === 'TorusGeometry') return;

        const posAttr = child.geometry.attributes?.position;
        if (!posAttr || posAttr.count < 3) return;

        const mat = Array.isArray(child.material) ? child.material[0] : child.material;
        const surfaceType = classifySurface(mat);
        const isInvisibleCollider = Boolean(mat && mat.visible === false);
        const isWindowGlass = Boolean(child.userData?.isGlassPane || (mat && glassMats.has(mat)));

        const matrix = child.matrixWorld;
        const flipWinding = matrix.determinant() < 0;
        const index = child.geometry.index;

        if (index) {
          const count = index.count;
          for (let i = 0; i + 2 < count; i += 3) {
            _v1.fromBufferAttribute(posAttr, index.getX(i)).applyMatrix4(matrix);
            _v2.fromBufferAttribute(posAttr, index.getX(i + 1)).applyMatrix4(matrix);
            _v3.fromBufferAttribute(posAttr, index.getX(i + 2)).applyMatrix4(matrix);
            if (flipWinding) {
              addTri(_v1, _v3, _v2, surfaceType, isWindowGlass, isInvisibleCollider);
            } else {
              addTri(_v1, _v2, _v3, surfaceType, isWindowGlass, isInvisibleCollider);
            }
          }
        } else {
          const count = posAttr.count;
          for (let i = 0; i + 2 < count; i += 3) {
            _v1.fromBufferAttribute(posAttr, i).applyMatrix4(matrix);
            _v2.fromBufferAttribute(posAttr, i + 1).applyMatrix4(matrix);
            _v3.fromBufferAttribute(posAttr, i + 2).applyMatrix4(matrix);
            if (flipWinding) {
              addTri(_v1, _v3, _v2, surfaceType, isWindowGlass, isInvisibleCollider);
            } else {
              addTri(_v1, _v2, _v3, surfaceType, isWindowGlass, isInvisibleCollider);
            }
          }
        }
      });
    }

    // Zewnętrzna siatka bezpieczeństwa podłoża Y = -0.002 m z wycięciem na piwnice, studzienkę Z2 i pochylnie garażowe
    const xRear = this.eraMode !== '1955' ? -8.20 : -5.50;
    const isReno = this.eraMode === 'renovation';
    const xs = [-45, xRear, -7.65, -6.05, 5.50, 10.50, 45];
    const zs = [-45, -7.15, -6.08, -5.80, -2.50, 0.00, 2.70, 5.60, 6.08, 45];
    const groundY = -0.002;
    const hasBasement = Boolean(this.layerStates.basement);

    for (let xi = 0; xi < xs.length - 1; xi++) {
      const x0 = xs[xi];
      const x1 = xs[xi + 1];
      const cx = (x0 + x1) * 0.5;
      for (let zi = 0; zi < zs.length - 1; zi++) {
        const z0 = zs[zi];
        const z1 = zs[zi + 1];
        const cz = (z0 + z1) * 0.5;

        if (hasBasement) {
          const inBHouse = cx > xRear && cx < 5.50 && cz > -6.08 && cz < 0.00;
          const inBRamp = cx > 5.50 && cx < 10.50 && cz > (isReno ? -5.80 : -5.60) && cz < (isReno ? -2.50 : -2.70);
          const inBWell = isReno && cx > -7.65 && cx < -6.05 && cz > -7.15 && cz < -6.08;
          if (inBHouse || inBRamp || inBWell) continue;

          if (this.isTwinMode) {
            const inAHouse = cx > xRear && cx < 5.50 && cz > 0.00 && cz < 6.08;
            const inARamp = cx > 5.50 && cx < 10.50 && cz > 2.70 && cz < 5.60;
            if (inAHouse || inARamp) continue;
          }
        }

        const p00 = new THREE.Vector3(x0, groundY, z0);
        const p01 = new THREE.Vector3(x0, groundY, z1);
        const p11 = new THREE.Vector3(x1, groundY, z1);
        const p10 = new THREE.Vector3(x1, groundY, z0);
        addTri(p00, p01, p11, 'grass', false, false);
        addTri(p00, p11, p10, 'grass', false, false);
      }
    }

    worldOctree.build();
    this._lastOctreeBuildMs = performance.now() - t0;
    this._collidersDirty = false;

    this.cameraManager.setColliders({
      worldOctree,
      isTwinMode: this.isTwinMode,
    });
  }

  /**
   * Przełącznik: Pojedynczy Segment B vs Cały Bliźniak (Segment A + B — leniwa budowa Segmentu A!)
   */
  setTwinMode(enabled) {
    this.isTwinMode = Boolean(enabled);
    if (this.isTwinMode) {
      this._ensureSegmentABuilt();
    }
    if (this.segmentARoot) this.segmentARoot.visible = this.isTwinMode;
    if (this.segASurroundings) this.segASurroundings.visible = this.isTwinMode;
    this.setExplodedFactor(this.explodeFactor);
    this._collidersDirty = true;
    if (this.cameraManager && this.cameraManager.walkMode) {
      this.updateWalkColliders();
    }
    if (this.cameraManager) {
      this.cameraManager.setOrbitCenterForTwinMode(this.isTwinMode);
    }
    this.requestRender(true);
  }

  /**
   * Przełącznik wariantu: '1955' | '1966' (Stan obecny) | 'renovation' (Projekt przebudowy)
   */
  setEraMode(era) {
    if (this.eraMode === era) return;
    this.eraMode = era;
    // W trybie Przebudowa domyślnie pokazuj warstwę PV/BIPV (o ile użytkownik jej jawnie nie wyłączył),
    // a w stanach historycznych 1955/1966 ukrywaj ją automatycznie
    if (era === 'renovation') {
      if (this._solarPVUserOverride !== false) {
        this.layerStates.solarPV = true;
      }
      if (this._heatPumpUserOverride !== false) {
        this.layerStates.heatPump = true;
      }
    } else {
      if (this._solarPVUserOverride !== true) {
        this.layerStates.solarPV = false;
      }
      if (this._heatPumpUserOverride !== true) {
        this.layerStates.heatPump = false;
      }
    }
    this.buildHouseSegments(era !== '1955');
    if (this.callbacks.onEraChanged) {
      this.callbacks.onEraChanged(era);
    }
  }

  /**
   * Jawnie włącza/wyłącza warstwę 3D instalacji PV / BIPV (Wariant R5).
   */
  setSolarPVEnabled(enabled) {
    const next = Boolean(enabled);
    this._solarPVUserOverride = next;
    this.setLayerVisibility('solarPV', next);
  }

  /**
   * Buduje / odświeża warstwę Layer_HeatPump (Vaillant aroTHERM plus VWL 75/6 A).
   * Tylko bryła jednostki i fundament biorą udział w kolizjach spaceru; wszystkie
   * nakładki mają userData.noBatch = true i userData.noWalkCollide = true.
   */
  rebuildHeatPumpLayer() {
    if (this._heatPumpGroup) {
      this.scene.remove(this._heatPumpGroup);
      this._heatPumpGroup.traverse((child) => {
        if (child.geometry && typeof child.geometry.dispose === 'function') {
          child.geometry.dispose();
        }
        if (child.isSprite && child.material) {
          if (child.material.map) child.material.map.dispose();
          child.material.dispose();
        }
      });
      this._heatPumpGroup = null;
      this._heatPumpOverlayGroups = null;
    }

    const { heatPumpGroup, overlayGroups } = this._heatPumpBuilder.build({
      variantId: this.heatPumpVariantId,
      overlays: this.heatPumpOverlays,
    });
    heatPumpGroup.visible = Boolean(this.layerStates.heatPump);
    this._heatPumpGroup = heatPumpGroup;
    this._heatPumpOverlayGroups = overlayGroups;
    this.scene.add(heatPumpGroup);
    this._rebuildLayerMap();
    this._collidersDirty = true;
    if (this.cameraManager && this.cameraManager.walkMode) {
      this.updateWalkColliders();
    }
    this.requestRender(true);
  }

  setHeatPumpEnabled(enabled) {
    const next = Boolean(enabled);
    this._heatPumpUserOverride = next;
    if (!this._heatPumpGroup) {
      this.rebuildHeatPumpLayer();
    }
    this.setLayerVisibility('heatPump', next);
  }

  setHeatPumpVariant(variantId) {
    const target = getHeatPumpVariant(variantId);
    this.heatPumpVariantId = target.id;
    this.rebuildHeatPumpLayer();
    if (this.callbacks.onHeatPumpChanged) {
      this.callbacks.onHeatPumpChanged(target);
    }
    return target;
  }

  setHeatPumpOverlay(key, enabled) {
    if (!(key in this.heatPumpOverlays)) return;
    const next = Boolean(enabled);
    this.heatPumpOverlays[key] = next;
    if (this._heatPumpOverlayGroups && this._heatPumpOverlayGroups[key]) {
      this._heatPumpOverlayGroups[key].visible = next;
    }
    this.requestRender(false);
  }

  getActiveHeatPumpData() {
    return getHeatPumpVariant(this.heatPumpVariantId);
  }

  /**
   * Włącza/wyłącza tryb Diff (wyburzenia na czerwono / nowe elementy na zielono).
   * Jeśli użytkownik jest w stanie obecnym, automatycznie przełącza na tryb Przebudowa.
   */
  setRenovationDiff(enabled) {
    const next = Boolean(enabled);
    const eraNeedsSwitch = next && this.eraMode !== 'renovation';
    if (this.showRenovationDiff === next && !eraNeedsSwitch) return;
    this.showRenovationDiff = next;
    if (eraNeedsSwitch) {
      this.eraMode = 'renovation';
      if (this._solarPVUserOverride !== false) {
        this.layerStates.solarPV = true;
      }
      if (this._heatPumpUserOverride !== false) {
        this.layerStates.heatPump = true;
      }
    }
    this.buildHouseSegments(this.eraMode !== '1955');
    if (this.callbacks.onEraChanged) {
      this.callbacks.onEraChanged(this.eraMode);
    }
  }

  /**
   * Ustawia wartość obniżenia posadzki piwnicy w ZMIANIE 1 (0.30–0.50 m, domyślnie 0.40 m).
   */
  setBasementDrop(dropM) {
    const clamped = THREE.MathUtils.clamp(parseFloat(dropM) || 0.40, 0.30, 0.50);
    if (Math.abs(this.basementDropM - clamped) < 0.005) return;
    this.basementDropM = clamped;
    if (this.eraMode === 'renovation') {
      this.buildHouseSegments(true);
    }
  }

  /**
   * Włącza/wyłącza widoczność klikalnych pinów 3D (Z1–Z14) w trybie Przebudowa.
   */
  setRenovationPins(enabled) {
    this.showRenovationPins = Boolean(enabled);
    this._syncRenovationPinElements();
  }

  /**
   * Synchronizuje elementy DOM pinów 3D (Z1–Z14) w warstwie #labels-container.
   */
  _syncRenovationPinElements() {
    if (!this.labelsContainer) return;
    const shouldShow = this.eraMode === 'renovation' && this.showRenovationPins;

    if (!shouldShow) {
      this._pinElements.forEach((el) => {
        el.style.display = 'none';
      });
      return;
    }

    if (this._pinElements.size === 0) {
      for (const ch of RENOVATION_CHANGES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pin-3d';
        btn.setAttribute('data-change-id', ch.id);
        btn.setAttribute('title', `${ch.label}: ${ch.title}`);
        btn.innerHTML = `<span class="pin-code">${ch.code}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.callbacks.onPinClicked) {
            this.callbacks.onPinClicked(ch);
          } else {
            this.cameraManager.flyTo(ch.camPos, ch.lookAt);
          }
        });
        this.labelsContainer.appendChild(btn);
        this._pinElements.set(ch.id, btn);
      }
    }
  }

  /**
   * Aktualizuje pozycje ekranowe 2D pinów Z1–Z14 na podstawie kamery 3D i aktywnego cięcia Y.
   */
  _updateRenovationPinsProjection() {
    if (!this.labelsContainer || this._pinElements.size === 0) return;
    const active = this.eraMode === 'renovation' && this.showRenovationPins && !this.cameraManager.walkMode;
    if (!active) {
      this._pinElements.forEach((el) => {
        if (el.style.display !== 'none') el.style.display = 'none';
      });
      return;
    }

    const w = this._lastW || window.innerWidth;
    const h = this._lastH || window.innerHeight;
    const clipY = this.sectionManager ? this.sectionManager.state.y : 12.5;
    const v = this._pinVec;

    for (const ch of RENOVATION_CHANGES) {
      const el = this._pinElements.get(ch.id);
      if (!el) continue;

      // Ukryj piny powyżej aktywnego przekroju poziomego Y (z marginesem 0.55 m)
      if (clipY < 11.4 && ch.pinPos.y > clipY + 0.55) {
        el.style.display = 'none';
        continue;
      }

      v.set(ch.pinPos.x, ch.pinPos.y, ch.pinPos.z).project(this.camera);
      if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) {
        el.style.display = 'none';
        continue;
      }

      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      el.style.display = 'inline-flex';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  /**
   * Suwak Exploded View (rozstrzelenie kondygnacji i stropów Kleina w osi Y)
   */
  setExplodedFactor(factor) {
    this.explodeFactor = THREE.MathUtils.clamp(parseFloat(factor), 0, 1);
    const maxOffsetPerLevel = 2.65;

    const applyExplode = (root) => {
      if (!root) return;
      root.traverse((child) => {
        if (child.userData && typeof child.userData.explodeLevel === 'number') {
          const baseY = child.userData.baseY || 0;
          child.position.y =
            baseY + child.userData.explodeLevel * this.explodeFactor * maxOffsetPerLevel;
        }
      });
    };

    applyExplode(this.segmentBRoot);
    applyExplode(this.segmentARoot);
    if (!this._suppressColliderRebuild) {
      this._collidersDirty = true;
      if (this.cameraManager && this.cameraManager.walkMode) {
        this.updateWalkColliders();
      } else {
        this._refreshDoorsList();
      }
      this.requestRender(true);
    }
  }

  /**
   * Włącza/wyłącza widoczność wybranej warstwy konstrukcyjnej
   */
  setLayerVisibility(layerKey, visible) {
    this.layerStates[layerKey] = Boolean(visible);

    const targets = this.layerMap[layerKey];
    if (targets) {
      targets.forEach((obj) => {
        if (obj) obj.visible = Boolean(visible);
      });
    }
    if (!this._suppressColliderRebuild) {
      this._collidersDirty = true;
      if (this.cameraManager && this.cameraManager.walkMode) {
        this.updateWalkColliders();
      } else {
        this._refreshDoorsList();
      }
      this.requestRender(true);
    }
  }

  /**
   * Przełącza tryb „Rentgen Kleina” (X-Ray)
   */
  toggleXRayMode() {
    const next = !this.materials.xrayActive;
    this.materials.setXRayMode(next);
    this.requestRender(false);
    return next;
  }

  handleResize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;
    if (width === this._lastW && height === this._lastH) return;
    this._lastW = width;
    this._lastH = height;
    const aspect = width / height;
    this.camera.aspect = aspect;
    if (aspect < 1.0 && this.camera.fov < 50) {
      this.camera.fov = 56;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender(false);
  }

  bindInteractionEvents() {
    window.addEventListener('resize', () => {
      this.handleResize();
    });

    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.handleResize(), 150);
      setTimeout(() => this.handleResize(), 400);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const moveDist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (moveDist > 5 || e.button !== 0) return;
      if (this.cameraManager.walkMode) return;

      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);

      if (this.measureMode) {
        this.handleMeasureClick();
      } else {
        this.handleRoomInspectionClick();
      }
    });
  }

  handleRoomInspectionClick() {
    // 1. Priorytet: kliknięcie na interaktywne drzwi w trybie Orbit (np. szklane drzwi garderoby, pralni, HS, gabinetu)
    if (this.doorManager) {
      const doorMeshes = this.doorManager.getAllDoorMeshes();
      if (doorMeshes.length > 0) {
        const doorHits = this.raycaster.intersectObjects(doorMeshes, false);
        // Pomijamy drzwi całkowicie ukryte przez aktywny przekrój poziomy/pionowy
        const planes = this.renderer.clippingPlanes || [];
        const visibleDoorHit = doorHits.find((h) => {
          if (!this.doorManager._isHierarchyVisible(h.object, this.scene)) return false;
          for (let p = 0; p < planes.length; p++) {
            if (planes[p].distanceToPoint(h.point) < -0.02) return false;
          }
          return true;
        });
        if (visibleDoorHit) {
          const door = this.doorManager.findDoorByMesh(visibleDoorHit.object);
          if (door) {
            this.doorManager.toggleDoor(door);
            this.doorManager.activeAnimatingCount = Math.max(1, this.doorManager.activeAnimatingCount);
            this.requestRender(true);
            return;
          }
        }
      }
    }

    // 2. Inspekcja pomieszczeń (pady klikalne)
    const intersects = this.raycaster.intersectObjects(this.interactiveRooms, false);
    if (intersects.length > 0) {
      const hitMesh = intersects[0].object;
      const roomSpec = hitMesh.userData.roomSpec;
      if (roomSpec) {
        this.selectRoomById(roomSpec.id, false);
      }
    }
  }

  /**
   * Podświetla wybrane pomieszczenie w 3D i przekazuje jego metrykę do UIManager
   */
  selectRoomById(roomId, moveCamera = true) {
    const roomsList = this.eraMode === 'renovation' ? ROOMS_SPEC_RENOVATION : ROOMS_SPEC;
    const roomSpec = roomsList.find((r) => r.id === roomId);
    if (!roomSpec) return;

    this.selectedRoomId = roomId;

    // Zaktualizuj podświetlenie padów w interactiveRooms
    for (const pad of this.interactiveRooms) {
      const isSelected = pad.userData.roomSpec && pad.userData.roomSpec.id === roomId;
      pad.material.opacity = isSelected ? 0.28 : 0.0;
      if (pad.userData.highlightEdges) {
        pad.userData.highlightEdges.material.opacity = isSelected ? 0.95 : 0.0;
      }
    }

    if (moveCamera) {
      this.cameraManager.focusOnRoom(roomSpec);
    }

    if (this.callbacks.onRoomSelected) {
      this.callbacks.onRoomSelected(roomSpec);
    }
    this.requestRender(false);
  }

  setMeasureMode(enabled) {
    this.measureMode = Boolean(enabled);
    if (!this.measureMode) {
      this.clearMeasurements();
    }
    this.requestRender(false);
  }

  clearMeasurements() {
    this.measurePoints = [];
    while (this.measureGroup.children.length > 0) {
      this.measureGroup.remove(this.measureGroup.children[0]);
    }
    if (this.callbacks.onMeasureUpdate) {
      this.callbacks.onMeasureUpdate(null);
    }
    this.requestRender(false);
  }

  handleMeasureClick() {
    const targets = [this.segmentBRoot, this.surroundingsGroup];
    if (this.isTwinMode) targets.push(this.segmentARoot);

    const hits = this.raycaster.intersectObjects(targets, true);
    const validHit = hits.find(
      (h) => h.object.visible && !h.object.userData.roomSpec
    );
    if (!validHit) return;

    const pt = validHit.point.clone();

    if (this.measurePoints.length >= 2) {
      this.clearMeasurements();
    }

    this.measurePoints.push(pt);

    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    marker.position.copy(pt);
    this.measureGroup.add(marker);

    if (this.measurePoints.length === 1) {
      if (this.callbacks.onMeasureUpdate) {
        this.callbacks.onMeasureUpdate({
          statusText: 'Punkt 1 zapisany. Kliknij drugi punkt na modelu...',
          firstPointOnly: true,
        });
      }
    } else if (this.measurePoints.length === 2) {
      const [p1, p2] = this.measurePoints;
      const lineGeom = new THREE.BufferGeometry().setFromPoints([p1, p2]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xf0ca50 });
      this.measureGroup.add(new THREE.Line(lineGeom, lineMat));

      const distTotal = p1.distanceTo(p2);
      const dx = Math.abs(p2.x - p1.x);
      const dy = Math.abs(p2.y - p1.y);
      const dz = Math.abs(p2.z - p1.z);

      if (this.callbacks.onMeasureUpdate) {
        this.callbacks.onMeasureUpdate({
          statusText: 'Pomiar ukończony (kliknij ponownie, aby rozpocząć nowy):',
          total: distTotal,
          dx,
          dy,
          dz,
        });
      }
    }
    this.requestRender(false);
  }

  /**
   * Zwraca bieżące statystyki WebGL (liczba draw calls i trójkątów) do diagnostyki wydajności.
   */
  getPerfStats() {
    const info = this.renderer?.info?.render;
    return {
      calls: info ? info.calls : 0,
      triangles: info ? info.triangles : 0,
      geometries: this.renderer?.info?.memory?.geometries || 0,
    };
  }

  start() {
    const animate = () => {
      requestAnimationFrame(animate);
      if (this.contextLost) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);

      // Płynny time-lapse ruchu słońca (gdy użytkownik kliknie ▶ Animuj dzień)
      if (this.sunPlaying && this.sunEngine) {
        let nextH = this.sunEngine.hour + dt * 1.45;
        if (nextH > 21.0) nextH = 5.0;
        this.setSunHour(nextH);
      }

      const isWalking = Boolean(this.cameraManager.walkMode);
      const isOrbitAnimating = Boolean(
        this.cameraManager.transition || this.cameraManager.controls.autoRotate
      );

      let doorMoved = false;
      if (this.doorManager) {
        const before = this.doorManager.activeAnimatingCount || 0;
        this.doorManager.update(
          dt,
          this.cameraManager.playerPos,
          isWalking && !this.cameraManager.noclip
        );
        const after = this.doorManager.activeAnimatingCount || 0;
        doorMoved = before > 0 || after > 0 || isWalking;
      }

      const prevCamX = this.camera.position.x;
      const prevCamY = this.camera.position.y;
      const prevCamZ = this.camera.position.z;
      const prevRotX = this.camera.rotation.x;
      const prevRotY = this.camera.rotation.y;

      this.cameraManager.update(dt);

      const camMoved =
        Math.abs(this.camera.position.x - prevCamX) > 1e-5 ||
        Math.abs(this.camera.position.y - prevCamY) > 1e-5 ||
        Math.abs(this.camera.position.z - prevCamZ) > 1e-5 ||
        Math.abs(this.camera.rotation.x - prevRotX) > 1e-5 ||
        Math.abs(this.camera.rotation.y - prevRotY) > 1e-5;

      // Renderowanie na żądanie (On-Demand): 0% GPU gdy scena jest statyczna!
      if (this._needsRender || camMoved || isWalking || isOrbitAnimating || doorMoved || this.sunPlaying) {
        if (doorMoved || isWalking) {
          this.renderer.shadowMap.needsUpdate = true;
        }
        this._updateRenovationPinsProjection();
        this.renderer.render(this.scene, this.camera);
        this._needsRender = false;
      }
    };
    animate();
  }
}

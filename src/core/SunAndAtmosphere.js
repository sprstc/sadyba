/**
 * ============================================================================
 * src/core/SunAndAtmosphere.js
 * Fizycznie poprawny Heliodon dla Warszawy (52.23°N, 21.01°E), proceduralne
 * niebo z wypiekaną mapą środowiskową IBL (PMREMGenerator), dynamiczne światło
 * odbite wnętrz (Fake GI) oraz lekkie wolumetryczne smugi światła wpadające
 * przez okna (HS 432×240, okna północne hp 90, okna wschodnie kuchni).
 *
 * Układ współrzędnych świata 3D:
 *   +X = Wschód (ulica / kuchnia)
 *   -X = Zachód (ogród / salon / okno HS)
 *   +Z = Południe (ściana bliźniacza / komin)
 *   -Z = Północ (wejście / wiatrołap / garderoba)
 * ============================================================================
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ELEVATIONS } from '../data/houseSpec.js?v=20261227j';

const LAT_RAD = THREE.MathUtils.degToRad(52.23);

export const SEASONS = {
  summer: { key: 'summer', label: 'Lato (21.06)', declinationDeg: 23.44 },
  equinox: { key: 'equinox', label: 'Wiosna/Jesień', declinationDeg: 0.0 },
  winter: { key: 'winter', label: 'Zima (21.12)', declinationDeg: -23.44 },
};

export class SunAndAtmosphere {
  constructor(scene, renderer, isMobile = false) {
    this.scene = scene;
    this.renderer = renderer;
    this.isMobile = isMobile;

    this.hour = 15.5;
    this.seasonKey = 'summer';
    this.sunShaftsEnabled = !isMobile;
    this.ceilingCastsShadowsInCut = true;
    this.qualityPreset = isMobile ? 'performance' : 'balanced';

    this._sunDir = new THREE.Vector3(0.5, 0.7, 0.5);
    this._shaftsGroup = new THREE.Group();
    this._shaftsGroup.name = 'Layer_SunShafts';
    this._shaftEntries = [];
    this._interiorAccentLights = [];
    this._skyMesh = null;

    this._initIBL();
    this._initSkyDome();
    this._initLights();
    this._initSunShafts();

    this.update(this.hour, this.seasonKey);
  }

  /**
   * Generuje lekką mapę odbić IBL (RoomEnvironment przez PMREMGenerator) raz przy starcie.
   * Nadaje realistyczne refleksy szkłu, armaturze, olejowanemu dębowi i blatom kamiennym
   * niemal bez kosztu na klatkę (< 0.1 ms).
   */
  _initIBL() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new RoomEnvironment();
      const envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = envRT.texture;
      if ('environmentIntensity' in this.scene) {
        this.scene.environmentIntensity = 0.55;
      }
      envScene.dispose?.();
      pmrem.dispose();
    } catch (e) {
      console.warn('PMREM IBL unavailable, fallback to hemisphere light:', e);
    }
  }

  /**
   * Proceduralna kopuła nieba reagująca na porę dnia (świt, dzień, złota godzina, zmierzch).
   */
  _initSkyDome() {
    const skyGeo = new THREE.SphereGeometry(140, 24, 16);
    this._skyUniforms = {
      topColor: { value: new THREE.Color(0x1d4ed8) },
      horizonColor: { value: new THREE.Color(0x93c5fd) },
      groundColor: { value: new THREE.Color(0x0f172a) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color(0xfff4d6) },
      sunDiskIntensity: { value: 0.85 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this._skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float sunDiskIntensity;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = d.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
            : mix(horizonColor, groundColor, pow(clamp(-h * 3.0, 0.0, 1.0), 0.65));
          float sunAmt = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * pow(sunAmt, 14.0) * 0.28 * sunDiskIntensity;
          col += sunColor * pow(sunAmt, 220.0) * 1.15 * sunDiskIntensity;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this._skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this._skyMesh.name = 'SkyDome_Procedural';
    this._skyMesh.frustumCulled = false;
    this.scene.add(this._skyMesh);
  }

  /**
   * Konfiguracja świateł: Słońce z ciasnym frustum cieni (±11.5 m), światło nieba/odbicia
   * oraz dynamiczne ciepłe światła odbite (bounce) i lampy wieczorne wnętrz.
   */
  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.62);
    this.hemiLight.position.set(0, 32, 0);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xfffaf0, 0.22);
    this.scene.add(this.ambientLight);

    // Główne światło słoneczne — ciasne frustum (±11.5 m) = 4× ostrzejsze cienie okien we wnętrzach!
    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.6);
    this.sunLight.castShadow = !this.isMobile;
    this.sunLight.target.position.set(-1.0, 2.5, -3.0);
    this.scene.add(this.sunLight.target);

    const shadowSize = this.isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 2.0;
    this.sunLight.shadow.camera.far = 65.0;
    const d = 12.2;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);

    // Dynamiczne ciepłe światło odbite (Fake GI) w strefie zachodniej (Salon + HS 432×240)
    this.salonBounceLight = new THREE.PointLight(0xffdfb0, 0.45, 11.5, 1.6);
    this.salonBounceLight.position.set(-5.8, ELEVATIONS.GROUND_FLOOR + 1.9, -3.0);
    this.scene.add(this.salonBounceLight);

    // Dynamiczne ciepłe światło odbite w strefie wschodniej (Kuchnia + Wyspa)
    this.kitchenBounceLight = new THREE.PointLight(0xffe7c2, 0.42, 10.5, 1.6);
    this.kitchenBounceLight.position.set(3.2, ELEVATIONS.GROUND_FLOOR + 2.1, -2.8);
    this.scene.add(this.kitchenBounceLight);

    // Ciepłe doświetlenie I piętra (Sypialnia + Garderoba + Łazienka)
    this.firstFloorLight = new THREE.PointLight(0xffebd0, 0.45, 13.0, 1.6);
    this.firstFloorLight.position.set(-1.5, ELEVATIONS.FIRST_FLOOR + 2.1, -3.2);
    this.scene.add(this.firstFloorLight);

    // Klimatyczne światło wieczorne (włącza się automatycznie o zmierzchu/nocy!)
    const warmSpots = [
      { pos: [-5.5, ELEVATIONS.GROUND_FLOOR + 2.25, -3.0], color: 0xffd194, dist: 8.5, base: 1.0 },
      { pos: [3.1, ELEVATIONS.GROUND_FLOOR + 2.20, -3.6], color: 0xffd59e, dist: 7.5, base: 0.9 },
      { pos: [-3.2, ELEVATIONS.FIRST_FLOOR + 2.15, -2.4], color: 0xffcf91, dist: 7.5, base: 0.85 },
      { pos: [-6.6, ELEVATIONS.BASEMENT_FLOOR + 1.55, -3.5], color: 0x93c5fd, dist: 6.0, base: 0.65 }, // Chłodno-nowoczesny LED w biurze piwnicznym!
    ];
    for (const sp of warmSpots) {
      const l = new THREE.PointLight(sp.color, 0, sp.dist, 1.7);
      l.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      l.userData.baseEveningIntensity = sp.base;
      this.scene.add(l);
      this._interiorAccentLights.push(l);
    }
  }

  /**
   * Tworzy lekką proceduralną teksturę gradientową dla wolumetrycznych smug światła
   * wpadających przez okno HS 432×240 oraz główne okna parteru i piętra.
   */
  _createShaftTexture() {
    const w = 128;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const gradY = ctx.createLinearGradient(0, 0, 0, h);
    gradY.addColorStop(0.0, 'rgba(255, 240, 200, 0.36)');
    gradY.addColorStop(0.45, 'rgba(255, 232, 185, 0.14)');
    gradY.addColorStop(1.0, 'rgba(255, 224, 170, 0.0)');
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, w, h);

    // Miękkie wygaszenie boczne
    ctx.globalCompositeOperation = 'destination-in';
    const gradX = ctx.createLinearGradient(0, 0, w, 0);
    gradX.addColorStop(0.0, 'rgba(0,0,0,0)');
    gradX.addColorStop(0.18, 'rgba(0,0,0,1)');
    gradX.addColorStop(0.82, 'rgba(0,0,0,1)');
    gradX.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const bytes = new Uint8Array(imgData.data.buffer.slice(0));
    canvas.width = 0;
    canvas.height = 0;

    const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  }

  _initSunShafts() {
    const tex = this._createShaftTexture();
    this._shaftMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Definicje głównych otworów okiennych rzucających smugi do wnętrz:
    // outwardNormal wskazuje na zewnątrz elewacji (kierunek, z którego musi świecić słońce!)
    const windowSources = [
      // Parter: panoramiczne okno HS 432×240 od zachodu (-X)
      { pos: new THREE.Vector3(-8.02, ELEVATIONS.GROUND_FLOOR + 1.35, -3.04), width: 3.8, length: 4.8, outward: new THREE.Vector3(-1, 0, 0), floor: 'groundFloor' },
      // Parter: wąskie okna wschodnie kuchni (+X)
      { pos: new THREE.Vector3(5.15, ELEVATIONS.GROUND_FLOOR + 1.65, -4.08), width: 0.85, length: 3.4, outward: new THREE.Vector3(1, 0, 0), floor: 'groundFloor' },
      { pos: new THREE.Vector3(5.15, ELEVATIONS.GROUND_FLOOR + 1.65, -1.50), width: 0.85, length: 3.2, outward: new THREE.Vector3(1, 0, 0), floor: 'groundFloor' },
      // I Piętro: portfenetr tarasowy Sypialni Głównej od zachodu (-X)
      { pos: new THREE.Vector3(-5.18, ELEVATIONS.FIRST_FLOOR + 1.25, -2.65), width: 1.45, length: 3.8, outward: new THREE.Vector3(-1, 0, 0), floor: 'firstFloor' },
      // I Piętro: wąskie okno wschodnie pokoju dziecka (+X)
      { pos: new THREE.Vector3(5.15, ELEVATIONS.FIRST_FLOOR + 1.55, -4.08), width: 0.85, length: 3.2, outward: new THREE.Vector3(1, 0, 0), floor: 'firstFloor' },
      // Poddasze (Strych / ZMIANA 14): 3 lukarny pulpitowe (Wschodnia, Zachodnia, Północna)
      { pos: new THREE.Vector3(4.90, ELEVATIONS.ATTIC_FLOOR + 1.15, -2.75), width: 0.82, length: 3.6, outward: new THREE.Vector3(1, 0, 0), floor: 'atticWalls' },
      { pos: new THREE.Vector3(-4.90, ELEVATIONS.ATTIC_FLOOR + 1.15, -2.75), width: 0.82, length: 3.6, outward: new THREE.Vector3(-1, 0, 0), floor: 'atticWalls' },
      { pos: new THREE.Vector3(0.50, ELEVATIONS.ATTIC_FLOOR + 1.22, -5.45), width: 0.82, length: 3.2, outward: new THREE.Vector3(0, 0, -1), floor: 'atticWalls' },
    ];

    for (const src of windowSources) {
      const holder = new THREE.Group();
      holder.position.copy(src.pos);

      // Krzyżujące się 2 miękkie płaszczyzny (wyglądają naturalnie pod każdym kątem kamery!)
      const planeGeo = new THREE.PlaneGeometry(src.width, src.length);
      planeGeo.translate(0, -src.length * 0.5, 0);

      const m1 = new THREE.Mesh(planeGeo, this._shaftMat);
      const m2 = new THREE.Mesh(planeGeo, this._shaftMat);
      m2.rotation.y = Math.PI * 0.18;
      m1.renderOrder = 20;
      m2.renderOrder = 20;
      holder.add(m1, m2);

      this._shaftsGroup.add(holder);
      this._shaftEntries.push({ holder, outward: src.outward, floor: src.floor });
    }

    this.scene.add(this._shaftsGroup);
  }

  /**
   * Oblicza rzeczywistą pozycję słońca dla Warszawy (52.23°N) dla zadanej godziny (5.0–21.0)
   * i pory roku ('summer' | 'equinox' | 'winter').
   * Zwraca telemetrię słoneczną do wyświetlenia w UI!
   */
  update(hourFloat = this.hour, seasonKey = this.seasonKey) {
    this.hour = THREE.MathUtils.clamp(parseFloat(hourFloat), 4.5, 21.5);
    this.seasonKey = SEASONS[seasonKey] ? seasonKey : 'summer';

    const decRad = THREE.MathUtils.degToRad(SEASONS[this.seasonKey].declinationDeg);
    // Kąt godzinny H (0 w południe słoneczne 12:30 dla Warszawy w czasie letnim/średnim)
    const solarNoon = this.seasonKey === 'winter' ? 11.75 : 12.65;
    const hourAngleRad = THREE.MathUtils.degToRad((this.hour - solarNoon) * 15.0);

    // Wysokość kątowa słońca (altitude)
    const sinAlt =
      Math.sin(LAT_RAD) * Math.sin(decRad) +
      Math.cos(LAT_RAD) * Math.cos(decRad) * Math.cos(hourAngleRad);
    const altRad = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1));
    const altDeg = THREE.MathUtils.radToDeg(altRad);

    // Azymut od Północy zgodnie ze wskazówkami zegara (0°=N, 90°=E, 180°=S, 270°=W)
    const cosAz =
      (Math.sin(decRad) - Math.sin(altRad) * Math.sin(LAT_RAD)) /
      Math.max(0.0001, Math.cos(altRad) * Math.cos(LAT_RAD));
    let azFromNorth = Math.acos(THREE.MathUtils.clamp(cosAz, -1, 1));
    if (hourAngleRad > 0) {
      azFromNorth = Math.PI * 2 - azFromNorth;
    }
    const azDeg = THREE.MathUtils.radToDeg(azFromNorth);

    // Mapowanie na układ 3D modelu: +X = E (az 90°), +Z = S (az 180°), -X = W (az 270°), -Z = N (az 0°)
    const cosAlt = Math.cos(Math.max(altRad, 0.02));
    const dirX = Math.sin(azFromNorth) * cosAlt;
    const dirY = Math.sin(Math.max(altRad, -0.15));
    const dirZ = -Math.cos(azFromNorth) * cosAlt;
    this._sunDir.set(dirX, dirY, dirZ).normalize();

    const radius = 32;
    this.sunLight.position.set(
      this._sunDir.x * radius - 1.0,
      Math.max(this._sunDir.y * radius, 0.8),
      this._sunDir.z * radius - 3.0
    );

    const dayFactor = THREE.MathUtils.smoothstep(altDeg, -2, 18); // 0 w nocy -> 1 w pełnym dniu
    const goldenFactor = 1.0 - THREE.MathUtils.smoothstep(altDeg, 2, 24); // 1 przy niskim złotym słońcu
    const isAboveHorizon = altDeg > 0.5;

    // Barwa i natężenie słońca (złota godzina vs południe vs zmierzch)
    const sunColor = new THREE.Color().setHSL(
      THREE.MathUtils.lerp(0.095, 0.068, goldenFactor),
      THREE.MathUtils.lerp(0.28, 0.82, goldenFactor),
      THREE.MathUtils.lerp(0.95, 0.72, goldenFactor)
    );
    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = isAboveHorizon ? (0.85 + dayFactor * 2.15) : 0.0;

    // Światło nieba i otoczenia
    this.hemiLight.intensity = 0.24 + dayFactor * 0.52;
    this.ambientLight.intensity = 0.14 + dayFactor * 0.16;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = 0.22 + dayFactor * 0.42;
    }

    // Dynamiczne niebo i mgła
    const topCol = new THREE.Color().lerpColors(
      new THREE.Color(0x090e1a),
      new THREE.Color(0x2563eb),
      dayFactor
    );
    const horCol = new THREE.Color().lerpColors(
      new THREE.Color(0x111827),
      goldenFactor > 0.35 && isAboveHorizon ? new THREE.Color(0xfdba74) : new THREE.Color(0x93c5fd),
      Math.max(dayFactor, isAboveHorizon ? 0.45 : 0.0)
    );
    this._skyUniforms.topColor.value.copy(topCol);
    this._skyUniforms.horizonColor.value.copy(horCol);
    this._skyUniforms.sunDir.value.copy(this._sunDir);
    this._skyUniforms.sunColor.value.copy(sunColor);
    this._skyUniforms.sunDiskIntensity.value = isAboveHorizon ? 0.9 : 0.0;

    this.scene.background.copy(horCol).lerp(new THREE.Color(0x0c1118), 0.65 - dayFactor * 0.35);
    if (this.scene.fog) {
      this.scene.fog.color.copy(this.scene.background);
    }

    // Dynamiczne światło odbite (Fake GI) zależne od tego, w którą elewację świeci słońce
    const eastSun = isAboveHorizon ? Math.max(0, this._sunDir.x) : 0;
    const westSun = isAboveHorizon ? Math.max(0, -this._sunDir.x) : 0;
    const northSun = isAboveHorizon ? Math.max(0, -this._sunDir.z) : 0;

    this.kitchenBounceLight.intensity = 0.22 + eastSun * 0.95 * dayFactor;
    this.salonBounceLight.intensity = 0.24 + westSun * 1.15 * dayFactor;
    this.firstFloorLight.intensity = 0.26 + Math.max(eastSun, westSun, northSun) * 0.65 * dayFactor;

    // Lampy wnętrz (automatycznie zapalają się o zmierzchu / w pochmurnym niskim świetle)
    const eveningFactor = 1.0 - THREE.MathUtils.smoothstep(altDeg, 2, 16);
    for (const l of this._interiorAccentLights) {
      l.intensity = (l.userData.baseEveningIntensity || 0.8) * (0.22 + eveningFactor * 1.15);
    }

    // Aktualizacja wolumetrycznych smug światła (wpadają wzdłuż wektora -sunDir!)
    this._updateSunShafts(isAboveHorizon, altDeg, dayFactor, sunColor);

    // Wyznacz czytelny status dla UI (gdzie teraz wpada słońce!)
    let activeZone = 'Zmierzch / oświetlenie sztuczne';
    if (isAboveHorizon) {
      if (eastSun > 0.32) activeZone = '☀️ Kuchnia, jadalnia i pokój wschodni (Wschód)';
      else if (westSun > 0.32) activeZone = '🌇 Salon, okno HS 432×240, taras i sypialnia (Zachód)';
      else if (northSun > 0.15) activeZone = '🌤️ Wiatrołap i przeszklona garderoba (Północ)';
      else activeZone = '☀️ Światło zenitalne / południowe (wysokie słońce)';
    }

    return {
      hour: this.hour,
      seasonKey: this.seasonKey,
      altDeg,
      azDeg,
      isAboveHorizon,
      eastSun,
      westSun,
      activeZone,
    };
  }

  _updateSunShafts(isAboveHorizon, altDeg, dayFactor, sunColor) {
    if (!this._shaftsGroup) return;
    const show = this.sunShaftsEnabled && isAboveHorizon && altDeg > 2.5 && altDeg < 58;
    this._shaftsGroup.visible = show;
    if (!show) return;

    const rayDir = this._sunDir.clone().negate().normalize(); // kierunek biegu promienia do wnętrza
    const downAxis = new THREE.Vector3(0, -1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(downAxis, rayDir);

    this._shaftMat.color.copy(sunColor);
    const baseOpacity = THREE.MathUtils.clamp(0.18 + (1 - altDeg / 60) * 0.24, 0.12, 0.36) * dayFactor;
    this._shaftMat.opacity = baseOpacity;

    for (const entry of this._shaftEntries) {
      // Smuga widoczna tylko wtedy, gdy słońce świeci NA daną elewację (dot > 0.18)
      const facing = this._sunDir.dot(entry.outward);
      entry.holder.visible = facing > 0.18;
      if (entry.holder.visible) {
        entry.holder.quaternion.copy(q);
      }
    }
  }

  setSunShaftsEnabled(enabled) {
    this.sunShaftsEnabled = Boolean(enabled);
    return this.update(this.hour, this.seasonKey);
  }

  /**
   * Pozwala sterować jakością cieni i renderu ('performance' | 'balanced' | 'ultra').
   */
  setQualityPreset(preset) {
    this.qualityPreset = preset;
    if (preset === 'performance') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
      this.sunLight.castShadow = !this.isMobile;
      this._resizeShadowMap(1024);
      this.sunShaftsEnabled = false;
    } else if (preset === 'ultra') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      this.sunLight.castShadow = true;
      this._resizeShadowMap(2048);
      this.sunShaftsEnabled = true;
    } else {
      // 'balanced'
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.sunLight.castShadow = true;
      this._resizeShadowMap(2048);
      this.sunShaftsEnabled = !this.isMobile;
    }
    this.update(this.hour, this.seasonKey);
  }

  _resizeShadowMap(size) {
    if (this.sunLight.shadow.mapSize.width === size) return;
    this.sunLight.shadow.mapSize.width = size;
    this.sunLight.shadow.mapSize.height = size;
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  /**
   * Ustawia zachowanie cieni stropów i dachu przy aktywnym przekroju poziomym Y:
   * clipShadows = false sprawia, że słońce w rzucie kondygnacji wpada WYŁĄCZNIE przez okna!
   */
  applyCeilingShadowClipping(root, castShadowWhenClipped) {
    this.ceilingCastsShadowsInCut = Boolean(castShadowWhenClipped);
    if (!root) return;
    const ceilingLayerNames = new Set(['Layer_RoofCover', 'Layer_Klein_Slabs', 'Layer_SolarPV']);
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      let cur = obj;
      let isCeilingLayer = false;
      while (cur && cur !== root) {
        if (ceilingLayerNames.has(cur.name)) {
          isCeilingLayer = true;
          break;
        }
        cur = cur.parent;
      }
      if (isCeilingLayer) {
        // Szyby lukarn i świetlików NIGDY nie mogą rzucać nieprzezroczystego cienia — światło musi przez nie wpadać!
        if (obj.userData && obj.userData.isGlassPane) {
          obj.castShadow = false;
          return;
        }
        obj.castShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.clipShadows = !this.ceilingCastsShadowsInCut;
          m.needsUpdate = true;
        }
      }
    });
  }
}

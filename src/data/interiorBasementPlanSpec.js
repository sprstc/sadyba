/**
 * ============================================================================
 * src/data/interiorBasementPlanSpec.js
 * Parametryczny silnik łańcuchów wymiarowych CAD (w metrach) dla przebudowanej
 * piwnicy w zakresie projektu wnętrz (strefa zachodnia X <= -1.05 m):
 * - Siłownia (wąskie szafki 40, szafy 60×(89+89), regał na hantle 60×104,
 *   drzwi przesuwne PR 90/210 ze stopniami -40 cm, bieżnia, ławka ze sztangą,
 *   okno IST 80×60 hp 124),
 * - WC piwniczne w narożniku SW siłowni (165×119 cm: 50+97+18 × 40+79),
 * - Ciemne biuro / gabinet pod werandą (szafy 120+120×60, przejście 99,
 *   biurko 160×80 przy ścianie zachodniej między 2 oknami IST 80×60 hp 139,
 *   2 fotele + okrągły stolik przy oknie 120×150 hp 60).
 *
 * UWAGA: Strefa wschodnia (garaż + P.C., X > -1.05 m) jest „POZA ZAKRESEM
 * OPRACOWANIA” i pozostaje bez zmian!
 * ============================================================================
 */

import { BUILDING_DIMS, ELEVATIONS, WALL_THICKNESS } from './houseSpec.js?v=20261227i';

/**
 * Bezpośrednie wymiary CAD w metrach przepisane 1:1 z rzutu piwnicy projektantki:
 */
export const BASEMENT_CAD_DIMS_M = {
  // Ściany konstrukcyjne i działowe piwnicy
  wallExtThick: WALL_THICKNESS.BASEMENT_EXT, // 0.51 m (zewn. N, S, E)
  wallCenterX: -1.05,                        // ściana nośna garaż ↔ siłownia
  wallCenterThick: 0.28,                     // -> lico zach. siłowni = -1.19 m
  wallRearThick: 0.38,                       // ściana nośna siłownia ↔ gabinet (X_MAIN_REAR_FACE = -5.50 .. -5.12)
  wallVerandaThick: 0.28,                    // ściana zach. pod werandą (-8.20 .. -7.92) + 0.02 okładziny = -7.90 m
  wcPartitionThick: 0.10,                    // ścianki GK WC piwnicznego (domyka łańcuch 3.93 m z 0.0 mm błędu!)

  // Siłownia — łańcuch Wschód -> Zachód (oś X, światło 3.93 m: -1.19 .. -5.12 m)
  narrowCabDepthX: 0.40,     // wąskie szafki przy ścianie wschodniej
  southWardrobe1W: 0.89,     // pierwsza szafa południowa (89 cm)
  southWardrobe2W: 0.89,     // druga szafa południowa (89 cm)
  wcSinkZoneX: 0.50,         // strefa umywalki w WC (50 cm)
  wcToiletZoneX: 0.97,       // strefa sedesu w WC (97 cm)
  wcFrameDepthX: 0.18,       // stelaż podtynkowy WC na ścianie zachodniej (18 cm)

  // Siłownia — łańcuch Południe -> Północ (oś Z, światło 5.06 m: -0.51 .. -5.57 m)
  southWardrobeDepthZ: 0.60, // głębokość szaf południowych
  narrowMod1LenZ: 1.19,      // moduł 1 wąskich szafek / odcinek CAD 119 cm
  narrowMod2LenZ: 1.19,      // moduł 2 wąskich szafek / odcinek CAD 119 cm
  dumbbellRackDepthX: 0.60,  // głębokość regału na hantle
  dumbbellRackLenZ: 1.04,    // długość regału na hantle (104 cm)

  // WC piwniczne — łańcuch Południe -> Północ (oś Z)
  wcSinkDepthZ: 0.40,        // głębokość umywalki przy ścianie południowej (40 cm)
  wcClearNorthZ: 0.79,       // wolna przestrzeń przed umywalką (79 cm) -> razem 1.19 m
  wcDoorW: 0.80,
  wcDoorH: 2.06,

  // Drzwi PR 90/210 (przesuwne w kieszeń za regałem na hantle) + stopnie -40 cm
  entryDoorW: 0.90,
  entryDoorH: 2.10,
  landingDepthX: 0.70,       // górny podest na poziomie garażu (X: -1.89..-1.19)
  midStepRunX: 0.30,         // stopień pośredni -20 cm (X: -2.19..-1.89, równo z regałem na hantle!)

  // Gabinet pod werandą (oś X: -7.90 .. -5.50 = 2.40 m, oś Z: -5.57 .. -0.51 = 5.06 m)
  officeClosetW: 1.20,       // 2 × 120 cm = 2.40 m szaf południowych
  officeClosetDepthZ: 0.60,  // głębokość 60 cm
  officeDeskOffsetZ: 0.99,   // odstęp szafa ↔ biurko (99 cm)
  officeDeskLenZ: 1.60,      // długość biurka (160 cm)
  officeDeskDepthX: 0.80,    // głębokość blatu biurka przy ścianie zachodniej
  officeDoorW: 0.85,         // drzwi z siłowni do gabinetu
  officeDoorH: 2.06,

  // Okna piwniczne (wszystkie rzędne hp liczone od obniżonej posadzki yLower!)
  gymNorthWinW: 0.80,
  gymNorthWinH: 0.60,
  gymNorthWinHp: 1.24,       // IST 80×60, hp 124

  officeWestWinW: 0.80,
  officeWestWinH: 0.60,
  officeWestWinHp: 1.39,     // IST 80×60, hp 139 (2 okna zachodnie)

  officeNorthWinW: 1.20,
  officeNorthWinH: 1.50,
  officeNorthWinHp: 0.60,    // ZMIANA 2: 120×150, hp 60
};

function rect(xMin, xMax, zMin, zMax) {
  return {
    xMin,
    xMax,
    zMin,
    zMax,
    cx: (xMin + xMax) * 0.5,
    cz: (zMin + zMax) * 0.5,
    sx: xMax - xMin,
    sz: zMax - zMin,
  };
}

/**
 * Wylicza kompletny, matematycznie domknięty układ przebudowanej piwnicy
 * w strefie opracowania wnętrz (Siłownia + WC SW + Ciemne Biuro pod werandą).
 * @param {number} dropM - obniżenie posadzki w ZMIANIE 1 (domyślnie 0.40 m)
 */
export function computeBasementRenovationLayout(dropM = 0.40) {
  const d = BASEMENT_CAD_DIMS_M;
  const yFloor = ELEVATIONS.BASEMENT_FLOOR;   // -0.92 m
  const yLower = yFloor - dropM;              // -1.32 m
  const yCeil = ELEVATIONS.BASEMENT_CEILING;  // +1.30 m

  // Stałe lica wewnętrzne murów konstrukcyjnych z houseSpec.js:
  const zSouthIn = BUILDING_DIMS.Z_PARTY_AXIS - d.wallExtThick;   // -0.51 m
  const zNorthIn = BUILDING_DIMS.Z_NORTH_FACE + d.wallExtThick;   // -5.57 m

  const xGymEastIn = d.wallCenterX - d.wallCenterThick * 0.5;     // -1.19 m
  const xGymWestIn = BUILDING_DIMS.X_MAIN_REAR_FACE + d.wallRearThick; // -5.12 m
  const xOfficeEastIn = BUILDING_DIMS.X_MAIN_REAR_FACE;           // -5.50 m
  const xOfficeWestWallIn = BUILDING_DIMS.X_VERANDA_FACE + d.wallVerandaThick; // -7.92 m
  const xOfficeWestIn = xOfficeWestWallIn + 0.02;                 // -7.90 m (lico okładziny darkOfficeWall)

  // =========================================================================
  // 1. SIŁOWNIA + WC SW — ŁAŃCUCH E–W (0.40 + 0.89 + 0.89 + 0.10 + 0.50 + 0.97 + 0.18 = 3.93 m!)
  // =========================================================================
  const xNarrowW = xGymEastIn - d.narrowCabDepthX;                // -1.59 m
  const xWard1W = xNarrowW - d.southWardrobe1W;                   // -2.48 m
  const xWard2W = xWard1W - d.southWardrobe2W;                    // -3.37 m (lico wsch. ścianki WC!)

  const xWcEastOuter = xWard2W;                                   // -3.37 m
  const xWcEastIn = xWcEastOuter - d.wcPartitionThick;            // -3.47 m
  const xWcSinkW = xWcEastIn - d.wcSinkZoneX;                     // -3.97 m
  const xWcToiletW = xWcSinkW - d.wcToiletZoneX;                  // -4.94 m
  const xWcWestIn = xWcToiletW - d.wcFrameDepthX;                 // -5.12 m (równo z xGymWestIn!)

  // =========================================================================
  // 2. SIŁOWNIA — ŁAŃCUCH N–S (0.60 + 1.19 + 1.19 + 1.04 = 4.02 m -> 1.04 m wejście N!)
  // =========================================================================
  const zWardN = zSouthIn - d.southWardrobeDepthZ;                // -1.11 m
  const zNarrowMid = zWardN - d.narrowMod1LenZ;                   // -2.30 m
  const zNarrowN = zNarrowMid - d.narrowMod2LenZ;                 // -3.49 m
  const zDumbbellN = zNarrowN - d.dumbbellRackLenZ;               // -4.53 m

  // Szafy południowe (narożnik SE + 2 moduły 89 cm o głębokości 60 cm)
  const southWardrobeCorner = rect(xNarrowW, xGymEastIn, zWardN, zSouthIn);
  const southWardrobe1 = rect(xWard1W, xNarrowW, zWardN, zSouthIn);
  const southWardrobe2 = rect(xWard2W, xWard1W, zWardN, zSouthIn);

  // Wąskie szafki przy ścianie wschodniej (40 cm × 238 cm = 2 × 119 cm)
  const narrowCabinets = rect(xNarrowW, xGymEastIn, zNarrowN, zWardN);

  // Kieszeń na drzwi przesuwne PR 90/210 (40 cm × 104 cm między ścianą nośną a regałem na hantle)
  const slidingPocket = rect(xNarrowW, xGymEastIn, zDumbbellN, zNarrowN);

  // Regał na hantle (60 × 104 cm, zlicowany wschodnią krawędzią z wąskimi szafkami!)
  const xDumbbellW = xNarrowW - d.dumbbellRackDepthX;             // -2.19 m
  const dumbbellRack = rect(xDumbbellW, xNarrowW, zDumbbellN, zNarrowN);

  // Wejście z garażu: drzwi przesuwne PR 90/210 + podest górny (-0.92) + stopień pośredni (-1.12)
  const entryDoorZMin = -5.45;
  const entryDoorZMax = entryDoorZMin + d.entryDoorW;             // -4.55 m (90 cm)
  const entryLanding = rect(xGymEastIn - d.landingDepthX, xGymEastIn, zNorthIn, zDumbbellN); // -1.89 .. -1.19
  const entryMidStep = rect(xGymEastIn - d.landingDepthX - d.midStepRunX, xGymEastIn - d.landingDepthX, zNorthIn, zDumbbellN); // -2.19 .. -1.89

  // Sprzęt siłowni wg CAD: bieżnia w narożniku NW + ławka ze sztangą w osi E–W przy ścianie zachodniej
  const treadmill = rect(-4.94, -3.22, -5.38, -4.62);
  const benchPress = rect(-4.84, -3.44, -4.00, -2.82);

  // Okno północne siłowni: IST 80×60, hp 124
  const gymNorthWinCenterX = -3.18;
  const gymNorthWin = {
    cMin: gymNorthWinCenterX - d.gymNorthWinW * 0.5, // -3.58 m
    cMax: gymNorthWinCenterX + d.gymNorthWinW * 0.5, // -2.78 m
    yMin: yLower + d.gymNorthWinHp,                  // -0.08 m (przy dropM = 0.40)
    yMax: Math.min(yCeil - 0.06, yLower + d.gymNorthWinHp + d.gymNorthWinH), // +0.52 m
  };

  // =========================================================================
  // 3. WC PIWNICZNE (ZMIANA 1.1 — NAROŻNIK SW SIŁOWNI, 165 × 119 cm W ŚWIETLE!)
  // =========================================================================
  const zWcNorthIn = zSouthIn - d.wcSinkDepthZ - d.wcClearNorthZ; // -1.70 m (40 + 79 = 1.19 m!)
  const zWcNorthOuter = zWcNorthIn - d.wcPartitionThick;          // -1.80 m

  const wcInterior = rect(xWcWestIn, xWcEastIn, zWcNorthIn, zSouthIn);
  const wcFrame = rect(xWcWestIn, xWcToiletW, zWcNorthIn, zSouthIn);
  const wcSink = rect(xWcSinkW, xWcEastIn, zSouthIn - d.wcSinkDepthZ, zSouthIn); // 50 × 40 cm w narożniku SE WC
  const wcDoorXMax = xWcEastIn - 0.12;                            // -3.59 m (zawias od wschodu!)
  const wcDoorXMin = wcDoorXMax - d.wcDoorW;                      // -4.39 m (szer. 80 cm)

  // =========================================================================
  // 4. CIEMNE BIURO / GABINET POD WERANDĄ (X: -7.90 .. -5.50, Z: -5.57 .. -0.51)
  // =========================================================================
  const officeClosetEast = rect(xOfficeEastIn - d.officeClosetW, xOfficeEastIn, zSouthIn - d.officeClosetDepthZ, zSouthIn); // -6.70 .. -5.50
  const officeClosetWest = rect(xOfficeEastIn - 2 * d.officeClosetW, xOfficeEastIn - d.officeClosetW, zSouthIn - d.officeClosetDepthZ, zSouthIn); // -7.90 .. -6.70

  // Biurko 160×80 cm przy ścianie zachodniej, dokładnie 99 cm na północ od szaf południowych!
  const zDeskS = zSouthIn - d.officeClosetDepthZ - d.officeDeskOffsetZ; // -2.10 m
  const zDeskN = zDeskS - d.officeDeskLenZ;                             // -3.70 m
  const officeDesk = rect(xOfficeWestIn, xOfficeWestIn + d.officeDeskDepthX, zDeskN, zDeskS);

  // Drzwi siłownia ↔ gabinet: wyrównane z licem zewn. ścianki północnej WC (Z = -1.80 m), zawias od południa!
  const officeDoorZMax = zWcNorthOuter;                           // -1.80 m
  const officeDoorZMin = officeDoorZMax - d.officeDoorW;          // -2.65 m (85 cm)

  // Strefa wypoczynkowa przy oknie północnym 120×150 hp 60 (2 fotele pod kątem + okrągły stolik w trójkącie!)
  const loungeTable = rect(-7.00, -6.40, -4.62, -4.02);           // Ø 60 cm (czysto na południe od obu foteli!)
  const loungeChairEast = rect(-6.32, -5.60, -5.42, -4.70);       // fotel wschodni
  const loungeChairWest = rect(-7.80, -7.08, -5.42, -4.70);       // fotel zachodni

  // Okna gabinetu (wszystkie hp od obniżonej posadzki yLower!)
  const officeWestWinS = {
    cMin: -2.26,
    cMax: -2.26 + d.officeWestWinW, // -1.46 m (80 cm)
    yMin: yLower + d.officeWestWinHp,
    yMax: Math.min(yCeil - 0.06, yLower + d.officeWestWinHp + d.officeWestWinH),
  };
  const officeWestWinN = {
    cMin: -4.34,
    cMax: -4.34 + d.officeWestWinW, // -3.54 m (80 cm)
    yMin: yLower + d.officeWestWinHp,
    yMax: Math.min(yCeil - 0.06, yLower + d.officeWestWinHp + d.officeWestWinH),
  };
  const officeNorthWin = {
    cMin: -7.45,
    cMax: -7.45 + d.officeNorthWinW, // -6.25 m (120 cm, wyśrodkowane na studzience Z2!)
    yMin: yLower + d.officeNorthWinHp,
    yMax: Math.min(yCeil - 0.08, yLower + d.officeNorthWinHp + d.officeNorthWinH),
  };

  // =========================================================================
  // 5. METRYCZNE LINIE WYMIAROWE 3D PIWNICY (dla warstwy Layer_Dimensions)
  // =========================================================================
  const yDim = yLower + 0.08;
  const dimensions3D = [
    {
      p1: [xNarrowW, yDim, -2.30],
      p2: [xGymEastIn, yDim, -2.30],
      label: '0.40 m (Wąskie szafki)',
    },
    {
      p1: [xWard1W, yDim, -2.30],
      p2: [xNarrowW, yDim, -2.30],
      label: '0.89 m (Szafa 1)',
    },
    {
      p1: [xWard2W, yDim, -2.30],
      p2: [xWard1W, yDim, -2.30],
      label: '0.89 m (Szafa 2)',
    },
    {
      p1: [xDumbbellW, yDim, zNarrowN - 0.06],
      p2: [xNarrowW, yDim, zNarrowN - 0.06],
      label: '0.60 m (Hantle)',
    },
    {
      p1: [xDumbbellW - 0.14, yDim, zDumbbellN],
      p2: [xDumbbellW - 0.14, yDim, zNarrowN],
      label: '1.04 m (Regał hantle)',
    },
    {
      p1: [xWcWestIn, yDim, -1.45],
      p2: [xWcEastIn, yDim, -1.45],
      label: '1.65 m (WC 50+97+18)',
    },
    {
      p1: [xWcSinkW, yDim, zWcNorthIn],
      p2: [xWcSinkW, yDim, zSouthIn],
      label: '1.19 m (WC 40+79)',
    },
    {
      p1: [officeClosetWest.xMin, yDim, -1.26],
      p2: [officeClosetEast.xMax, yDim, -1.26],
      label: '2.40 m (Szafy 120+120)',
    },
    {
      p1: [-6.70, yDim, zDeskS],
      p2: [-6.70, yDim, officeClosetEast.zMin],
      label: '0.99 m (Szafa–Biurko)',
    },
    {
      p1: [-6.70, yDim, zDeskN],
      p2: [-6.70, yDim, zDeskS],
      label: '1.60 m (Biurko)',
    },
  ];

  return {
    elevations: { yFloor, yLower, yCeil, dropM },
    anchors: {
      zSouthIn,
      zNorthIn,
      xGymEastIn,
      xGymWestIn,
      xOfficeEastIn,
      xOfficeWestWallIn,
      xOfficeWestIn,
    },
    gym: {
      southWardrobeCorner,
      southWardrobe1,
      southWardrobe2,
      narrowCabinets,
      slidingPocket,
      dumbbellRack,
      entryDoorZMin,
      entryDoorZMax,
      entryLanding,
      entryMidStep,
      treadmill,
      benchPress,
      northWindow: gymNorthWin,
    },
    wc: {
      interior: wcInterior,
      frame: wcFrame,
      sink: wcSink,
      eastWallCenterX: (xWcEastIn + xWcEastOuter) * 0.5, // -3.42 m
      eastOuterX: xWcEastOuter,                          // -3.37 m
      northWallCenterZ: (zWcNorthIn + zWcNorthOuter) * 0.5, // -1.75 m
      northOuterZ: zWcNorthOuter,                        // -1.80 m
      doorXMin: wcDoorXMin,                              // -4.39 m
      doorXMax: wcDoorXMax,                              // -3.59 m
    },
    office: {
      closetEast: officeClosetEast,
      closetWest: officeClosetWest,
      desk: officeDesk,
      doorZMin: officeDoorZMin,                          // -2.65 m
      doorZMax: officeDoorZMax,                          // -1.80 m
      loungeTable,
      loungeChairEast,
      loungeChairWest,
      westWindowSouth: officeWestWinS,
      westWindowNorth: officeWestWinN,
      northWindow: officeNorthWin,
    },
    dimensions3D,
  };
}

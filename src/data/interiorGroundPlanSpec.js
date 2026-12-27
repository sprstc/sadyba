/**
 * ============================================================================
 * src/data/interiorGroundPlanSpec.js
 * Parametryczny silnik łańcuchów wymiarowych CAD (w metrach) dla przebudowanego
 * parteru: Kuchnia + Spiżarnie + Wyspa + Łazienka/WC + Wiatrołap + Schody.
 *
 * Jedyne Źródło Prawdy współdzielone przez BuildingBuilder.js (ściany, drzwi,
 * posadzki, dach wiatrołapu), InteriorDesignBuilder.js (meble, AGD, armatura)
 * oraz SurroundingsBuilder.js (3D linie wymiarowe wnętrza).
 * ============================================================================
 */

import { BUILDING_DIMS, ELEVATIONS } from './houseSpec.js?v=20261227h';

/**
 * Bezpośrednie wymiary CAD w metrach przepisane 1:1 z rzutu projektantki wnętrz:
 */
export const CAD_DIMS_M = {
  // Ściany zewnętrzne i konstrukcyjne (stałe punkty odniesienia)
  wallExtNorthThick: 0.38,
  wallVestExtThick: 0.22,
  wallPartThick: 0.12,
  wallWcWestThick: 0.08,
  wallVestInnerThick: 0.10,

  // Kuchnia — łańcuch wschód -> zachód (oś X, od lica wew. ściany wschodniej X = +5.12 m)
  eastCounterDepth: 0.60,
  miniPantryExtraW: 0.68,     // mini spiżarnia = 0.60 + 0.68 = 1.28 m szerokości (X)
  miniPantryDepthZ: 0.80,     // min 80 cm głębokości (Z)
  pmColumnW: 0.60,            // słupek P/M (piekarnik / mikrofala)
  cargoColumnW: 0.38,         // wąski słupek cargo / wysoka zabudowa
  westRunDepthX: 0.60,        // magic corner + szafka 44 cm

  // Kuchnia — równoległy łańcuch wyspy (oś X)
  kitchenAisleEast: 1.36,     // przejście między ciągiem wschodnim a wyspą
  islandBaseW: 0.60,          // podstawa szafek wyspy
  islandOverhangW: 0.30,      // nawis blatu na 3 hokery od strony zachodniej
  islandWestPassage: 0.90,    // przejście na zachód od wyspy (do osi wiatrołapu / WC)

  // Kuchnia — łańcuch południe -> północ (oś Z)
  magicCornerLenZ: 1.00,      // magic corner 100 cm
  cabinet44LenZ: 0.44,        // szafka 44 cm
  fridgeLenZ: 1.01,           // wolnostojąca lodówka side-by-side 101 cm
  fridgeDepthX: 0.72,
  islandLenZ: 2.00,           // wyspa 200 cm dosunięta do ściany północnej (pod oknem 150×150)
  islandSouthClearance: 0.94, // przejście między ścianką WC a wyspą (94 cm)

  // Łazienka / WC parteru (światło wewnętrzne)
  wcClearW: 1.10,             // 30 cm (umywalka) + 80 cm (wolna przestrzeń)
  wcFrameDepthZ: 0.20,        // zabudowa stelaża WC
  wcToiletZoneZ: 1.03,
  wcSinkW: 0.60,
  wcSinkDepthX: 0.30,
  wcDoorW: 0.80,

  // Wiatrołap — łańcuch południe -> północ (oś Z: 80 | 38 (36) | 167)
  vestInnerLenZ: 0.80,        // wnęka wewnętrzna z siedziskiem i szafą wewn.
  vestOuterLenZ: 1.67,        // wysunięcie w świetle na północ od lica elewacji
  vestBenchW: 0.40,           // siedzisko 40×80 cm we wnęce wschodniej
  vestWardrobeD: 0.60,        // szafa 60 cm po stronie zachodniej
  vestCorridorW: 1.40,        // czyste przejście między szafą a siedziskiem / drzwiami PR 100
  vestConsoleW: 0.80,         // konsola 80×30 cm pod ścianą północną
  vestConsoleD: 0.30,
  vestEntryDoorW: 1.00,       // drzwi zewnętrzne PR 100×206
  vestEntryDoorH: 2.06,
  vestDoubleDoorW: 1.34,      // dwuskrzydłowe drzwi przeszklone do holu
};

/**
 * Pomocniczy konstruktor prostokąta 2D w rzucie poziomym (X, Z).
 */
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
 * Wylicza kompletny, matematycznie spójny układ przebudowanego parteru w metrach
 * (współrzędne świata 3D zakotwiczone do stałych lic murów z BUILDING_DIMS).
 */
export function computeGroundRenovationLayout() {
  const d = CAD_DIMS_M;
  const xEastIn = BUILDING_DIMS.X_FRONT_INNER;  // +5.12 m
  const zSouthIn = BUILDING_DIMS.Z_PARTY_INNER; // -0.38 m
  const zNorthIn = BUILDING_DIMS.Z_NORTH_INNER; // -5.70 m
  const zNorthOut = BUILDING_DIMS.Z_NORTH_FACE; // -6.08 m

  // =========================================================================
  // 1. KUCHNIA — ŁAŃCUCH POŁUDNIOWY I ZACHODNI (od X = +5.12 m na zachód)
  // =========================================================================
  const xCounterW = xEastIn - d.eastCounterDepth;            // +4.52 m
  const xMiniPantryW = xCounterW - d.miniPantryExtraW;       // +3.84 m (szer. 1.28 m)
  const xPmW = xMiniPantryW - d.pmColumnW;                   // +3.24 m
  const xCargoW = xPmW - d.cargoColumnW;                     // +2.86 m
  const xWcEastOuter = xCargoW - d.westRunDepthX;            // +2.26 m (lico kuchenne ścianki WC!)

  const eastCounter = rect(xCounterW, xEastIn, zNorthIn, zSouthIn - d.miniPantryDepthZ);
  const miniPantry = rect(xMiniPantryW, xEastIn, zSouthIn - d.miniPantryDepthZ, zSouthIn);
  const pmColumn = rect(xPmW, xMiniPantryW, zSouthIn - 0.64, zSouthIn);
  const cargoColumn = rect(xCargoW, xPmW, zSouthIn - 0.64, zSouthIn);

  // Ciąg wzdłuż ściany wschodniej WC (od Z_S_IN = -0.38 m na północ)
  const zMagicN = zSouthIn - d.magicCornerLenZ;              // -1.38 m
  const zCab44N = zMagicN - d.cabinet44LenZ;                 // -1.82 m
  const zFridgeN = zCab44N - d.fridgeLenZ;                   // -2.83 m

  const magicCorner = rect(xWcEastOuter, xCargoW, zMagicN, zSouthIn);
  const cabinet44 = rect(xWcEastOuter, xCargoW, zCab44N, zMagicN);
  const fridge = rect(xWcEastOuter, xWcEastOuter + d.fridgeDepthX, zFridgeN, zCab44N);

  // =========================================================================
  // 2. WYSPA KUCHENNA (200×90 cm dosunięta do ściany północnej Z = -5.70 m)
  // =========================================================================
  const xIslandE = xCounterW - d.kitchenAisleEast;           // +3.16 m (przejście dokładnie 1.36 m!)
  const xIslandBaseW = xIslandE - d.islandBaseW;             // +2.56 m
  const xIslandTopW = xIslandBaseW - d.islandOverhangW;      // +2.26 m (równo z xWcEastOuter!)
  const zIslandN = zNorthIn;                                 // -5.70 m (dosunięta do ściany pod oknem!)
  const zIslandS = zIslandN + d.islandLenZ;                  // -3.70 m (długość dokładnie 2.00 m!)

  const islandBase = rect(xIslandBaseW, xIslandE, zIslandN, zIslandS);
  const islandTop = rect(xIslandTopW, xIslandE, zIslandN, zIslandS);

  // =========================================================================
  // 3. ŁAZIENKA / WC PARTERU (110 × 226 cm w świetle; 94 cm luzu do wyspy!)
  // =========================================================================
  const xWcEastIn = xWcEastOuter - d.wallPartThick;          // +2.14 m
  const xWcWestIn = xWcEastIn - d.wcClearW;                  // +1.04 m (światło dokładnie 1.10 m!)
  const xWcWestOuter = xWcWestIn - d.wallWcWestThick;        // +0.96 m (granica ze schodami)
  const zWcNorthOuter = zIslandS + d.islandSouthClearance;   // -2.76 m (przejście dokładnie 0.94 m!)
  const zWcNorthIn = zWcNorthOuter + d.wallPartThick;        // -2.64 m

  const wcInterior = rect(xWcWestIn, xWcEastIn, zWcNorthIn, zSouthIn);
  const wcFrame = rect(xWcWestIn + 0.20, xWcEastIn - 0.20, zSouthIn - d.wcFrameDepthZ, zSouthIn);
  const wcSink = rect(
    xWcEastIn - d.wcSinkDepthX,
    xWcEastIn,
    zSouthIn - d.wcFrameDepthZ - d.wcToiletZoneZ - d.wcSinkW, // -2.21 m
    zSouthIn - d.wcFrameDepthZ - d.wcToiletZoneZ              // -1.61 m
  );

  // =========================================================================
  // 4. WIATROŁAP (80 cm wewn. | 38 cm mur | 167 cm zewn. = 2.85 m osi N–S)
  // Łańcuch X (od wyspy na zachód wg rzutu CAD):
  //   xIslandTopW (+2.26) - 0.90 (przejście CAD!) = +1.36 m (lico zewn. ścianki siedziska!)
  //   -> ścianka 10 cm (+1.26..+1.36) -> siedzisko 40 cm (+0.86..+1.26)
  //   -> korytarz + drzwi dwuskrzydłowe (-0.355..+0.86 = 1.215 m)
  //   -> szafa zachodnia 60 cm (-0.955..-0.355), oparta o ścianę nośną X = -1.08 m!
  // =========================================================================
  const xBenchEastOuter = xIslandTopW - d.islandWestPassage; // +1.36 m (przejście wyspa–siedzisko dokładnie 0.90 m!)
  const xBenchEastIn = xBenchEastOuter - d.wallVestInnerThick; // +1.26 m
  const xVestCorridorE = xBenchEastIn - d.vestBenchW;        // +0.86 m (szer. siedziska dokładnie 0.40 m!)
  const xVestWestIn = -0.955;                                // lico wschodnie ściany nośnej X = -1.08 (gr. 0.25 m)
  const xVestCorridorW = xVestWestIn + d.vestWardrobeD;      // -0.355 m (głęb. szafy dokładnie 0.60 m!)
  const xVestWestOuter = xVestWestIn - d.wallVestExtThick;   // -1.175 m
  const xVestEastIn = xBenchEastIn;                          // +1.26 m (lico wewn. ściany drzwi PR 100)
  const xVestEastOuter = xVestEastIn + d.wallVestExtThick;   // +1.48 m (87 cm od okna 150×150 przy +2.35 m!)

  const zVestSouthIn = zNorthIn + d.vestInnerLenZ;           // -4.90 m (wnęka 80 cm w holu!)
  const zVestSouthOuter = zVestSouthIn + d.wallVestInnerThick; // -4.80 m
  const zVestNorthIn = zNorthOut - d.vestOuterLenZ;          // -7.75 m (wysunięcie 167 cm w świetle!)
  const zVestNorthOuter = zVestNorthIn - d.wallVestExtThick; // -7.97 m (lico zewn. północne!)

  const vestOuterShell = rect(xVestWestOuter, xVestEastOuter, zVestNorthOuter, zNorthOut);
  const vestOuterInterior = rect(xVestWestIn, xVestEastIn, zVestNorthIn, zNorthOut);
  const vestInnerInterior = rect(xVestWestIn, xBenchEastIn, zNorthIn, zVestSouthIn);

  const vestWardrobeOuter = rect(xVestWestIn, xVestCorridorW, zVestNorthIn, zNorthOut);
  const vestWardrobeInner = rect(xVestWestIn, xVestCorridorW, zNorthIn, zVestSouthIn);
  const vestBench = rect(xVestCorridorE, xBenchEastIn, zNorthIn, zVestSouthIn);
  const vestConsole = rect(
    (xVestCorridorW + xVestEastIn) * 0.5 - d.vestConsoleW * 0.5,
    (xVestCorridorW + xVestEastIn) * 0.5 + d.vestConsoleW * 0.5,
    zVestNorthIn,
    zVestNorthIn + d.vestConsoleD
  );

  // Drzwi wejściowe zewnętrzne PR 100×206 w ścianie wschodniej wiatrołapu
  const entryDoorZMin = zNorthOut - 1.24;                    // -7.32 m
  const entryDoorZMax = entryDoorZMin + d.vestEntryDoorW;    // -6.32 m (szer. 1.00 m)

  // Podwójne drzwi przeszklone na osi korytarza wiatrołapu (Z = -4.85 m, między szafą a siedziskiem)
  const doubleDoorXMin = xVestCorridorW + 0.025;             // -0.33 m
  const doubleDoorXMax = xVestCorridorE - 0.025;             // +0.835 m (szer. 1.165 m = 2×58 cm)

  // Schody zewnętrzne wejściowe (podest przed PR 100×206 + 9 stopni na wschód)
  const stairLandingDepth = 1.05;
  const stairStepsCount = 9;
  const stairStepRun = 0.29;
  const stairWidth = 1.36;
  const stairZMin = zNorthOut - stairWidth;                  // -7.44 m
  const stairZMax = zNorthOut;                               // -6.08 m

  // =========================================================================
  // 5. METRYCZNE LINIE WYMIAROWE WNĘTRZA 3D (dla warstwy Layer_Dimensions)
  // =========================================================================
  const yDim = ELEVATIONS.GROUND_FLOOR + 0.08;
  const dimensions3D = [
    {
      p1: [xIslandE, yDim, -4.65],
      p2: [xCounterW, yDim, -4.65],
      label: '1.36 m (Przejście kuchnia–wyspa)',
    },
    {
      p1: [xIslandTopW, yDim, -4.65],
      p2: [xIslandE, yDim, -4.65],
      label: '0.90 m (Wyspa 60+30)',
    },
    {
      p1: [xBenchEastOuter, yDim, -4.65],
      p2: [xIslandTopW, yDim, -4.65],
      label: '0.90 m (Przejście zach.)',
    },
    {
      p1: [xIslandE + 0.22, yDim, zIslandN],
      p2: [xIslandE + 0.22, yDim, zIslandS],
      label: '2.00 m (Dł. wyspy)',
    },
    {
      p1: [xIslandTopW - 0.15, yDim, zIslandS],
      p2: [xIslandTopW - 0.15, yDim, zWcNorthOuter],
      label: '0.94 m (Wyspa–WC)',
    },
    {
      p1: [xWcWestIn, yDim, -1.25],
      p2: [xWcEastIn, yDim, -1.25],
      label: '1.10 m (Szer. WC)',
    },
    {
      p1: [(xVestCorridorW + xVestCorridorE) * 0.5, yDim, zVestNorthIn],
      p2: [(xVestCorridorW + xVestCorridorE) * 0.5, yDim, zNorthOut],
      label: '1.67 m (Wiatrołap zewn.)',
    },
    {
      p1: [(xVestCorridorW + xVestCorridorE) * 0.5, yDim, zNorthIn],
      p2: [(xVestCorridorW + xVestCorridorE) * 0.5, yDim, zVestSouthIn],
      label: '0.80 m (Wnęka wiatrołapu)',
    },
  ];

  return {
    anchors: { xEastIn, zSouthIn, zNorthIn, zNorthOut },
    kitchen: {
      eastCounter,
      miniPantry,
      pmColumn,
      cargoColumn,
      magicCorner,
      cabinet44,
      fridge,
      islandBase,
      islandTop,
      // Pozycje urządzeń w ciągu wschodnim (moduły 60 cm od mini spiżarni na północ)
      dishwasherZ: -1.48,
      sinkZ: -2.08,
      cooktopZ: -4.68,
    },
    wc: {
      interior: wcInterior,
      frame: wcFrame,
      sink: wcSink,
      eastWallCenterX: (xWcEastIn + xWcEastOuter) * 0.5, // +2.20 m
      westWallCenterX: (xWcWestOuter + xWcWestIn) * 0.5, // +1.00 m
      northWallCenterZ: (zWcNorthOuter + zWcNorthIn) * 0.5, // -2.70 m
      northOuterZ: zWcNorthOuter, // -2.76 m
      eastOuterX: xWcEastOuter,   // +2.26 m
      doorXMin: xWcWestIn + 0.14, // +1.18 m
      doorXMax: xWcWestIn + 0.14 + d.wcDoorW, // +1.98 m
    },
    vestibule: {
      outerShell: vestOuterShell,
      outerInterior: vestOuterInterior,
      innerInterior: vestInnerInterior,
      wardrobeOuter: vestWardrobeOuter,
      wardrobeInner: vestWardrobeInner,
      bench: vestBench,
      console: vestConsole,
      northWallArchXMin: xVestCorridorW, // -0.355 m (filar 38 cm po zachodniej rozdziela szafy 167 i 80 cm!)
      northWallArchXMax: xVestCorridorE, // +0.86 m (ściana nośna za siedziskiem zamyka wnękę siedziska 40×80!)
      southWallCenterZ: (zVestSouthIn + zVestSouthOuter) * 0.5, // -4.85 m
      westInnerFaceX: xVestWestIn,       // -0.955 m (opiera się bezpośrednio na ścianie nośnej X = -1.08 m)
      benchEastWallCenterX: (xBenchEastIn + xBenchEastOuter) * 0.5, // +1.31 m (lico zewn. +1.36 m)
      benchEastOuterX: xBenchEastOuter,  // +1.36 m
      doubleDoorXMin,
      doubleDoorXMax,
      entryDoorZMin,
      entryDoorZMax,
      stairs: {
        xStartLanding: xVestEastOuter, // +1.48 m
        landingDepth: stairLandingDepth,
        stepsCount: stairStepsCount,
        stepRun: stairStepRun,
        zMin: stairZMin,
        zMax: stairZMax,
      },
    },
    dimensions3D,
  };
}

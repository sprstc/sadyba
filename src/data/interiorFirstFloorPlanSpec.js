/**
 * ============================================================================
 * src/data/interiorFirstFloorPlanSpec.js
 * Parametryczny silnik łańcuchów wymiarowych CAD (w metrach) dla wschodniej
 * części przebudowanego I piętra (Łazienka + Pralnia + Pokój Wschodni):
 * - Łazienka (287 × 268 cm w świetle: wanna 80×170, ścianka 8, prysznic 80×90,
 *   WC + osobny bidet na ścianie południowej w strefie 167 cm, słupek 44×70
 *   i umywalka 40×78 na ścianie zachodniej, drzwi 80×206 otwierane +X),
 * - Pralnia (105 × 148 cm w świetle: 70 + 78, słupek Pralka + suszarka w narożniku SW,
 *   drzwi 80×206 otwierane na zewnątrz -Z przy schodach),
 * - Pokój Wschodni / Dziecka 3+ (287 × 254 cm + wnęka szafy 192 × 60 cm:
 *   47 + 120 biurko + 120 regał na ścianie południowej, łóżko 200×100 w narożniku NE,
 *   szafka nocna przy oknie wschodnim, drzwi 80×206 w ścianie E–W na Z = -3.73 m).
 * ============================================================================
 */

import { BUILDING_DIMS, ELEVATIONS } from './houseSpec.js?v=20261227i';

/**
 * Bezpośrednie wymiary CAD w metrach przepisane 1:1 z rzutu I piętra projektantki:
 */
export const FIRST_FLOOR_CAD_DIMS_M = {
  // Stałe grubości ścianek działowych I piętra
  bathLaundryWallThick: 0.12, // ścianka GK Łazienka | Pralnia (domyka 5.12 -> 0.98 z 0.0 mm błędu!)
  laundryWestWallThick: 0.10, // ścianka Pralnia | Klatka schodowa (X: +0.98 .. +1.08 m)
  bathNorthWallThick: 0.10,   // ścianka Łazienka | Pokój Wschodni
  roomDoorWallThick: 0.10,    // ścianka drzwiowa Pokoju Wschodniego w osi E–W
  wardrobeBackWallThick: 0.10,
  dwarfWallThick: 0.08,       // niska ścianka oddzielająca wannę od prysznica (8 cm!)

  // Łazienka — łańcuch E–W (80 + 167 + 40 = 2.87 m)
  tubW: 0.80,
  wcBidetZoneW: 1.67,
  vanityDepthX: 0.40,
  tallCabDepthX: 0.44,        // słupek w narożniku SW wystający o 4 cm przed umywalkę (44 cm)
  wcFrameDepthZ: 0.22,

  // Łazienka — łańcuch N–S (170 + 8 + 90 = 2.68 m)
  tubLenZ: 1.70,
  showerLenZ: 0.90,
  tallCabLenZ: 0.70,          // długość słupka / strefy pralki (70 cm)
  vanityLenZ: 0.78,           // szerokość szafki umywalkowej / wolna głębia pralni (78 cm)
  bathDoorW: 0.80,
  bathDoorH: 2.06,

  // Pralnia (105 × 148 cm w świetle)
  laundryClearW: 1.05,
  laundryDoorW: 0.80,
  laundryDoorH: 2.06,

  // Pokój Wschodni — łańcuch E–W (47 + 120 + 120 = 2.87 m — dokładnie równy łazience!)
  deskEastGapX: 0.47,
  deskW: 1.20,
  deskDepthZ: 0.65,
  bookshelfW: 1.20,
  bookshelfDepthZ: 0.38,

  // Pokój Wschodni — łóżko, szafka nocna i wnęka szafy 192 × 60 cm
  bedLenX: 2.00,
  bedW: 1.00,
  nightstandSize: 0.42,
  wardrobeLenZ: 1.92,
  wardrobeDepthX: 0.60,
  roomDoorW: 0.80,
  roomDoorH: 2.06,

  // Parapet okien I piętra (hp 90 wg CAD)
  windowHp: 0.90,
  windowH: 1.50,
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
 * Wylicza kompletny, matematycznie domknięty układ wschodniej strefy I piętra
 * (Łazienka + Pralnia + Pokój Wschodni z wnęką szafy 192 cm).
 */
export function computeFirstFloorRenovationLayout() {
  const d = FIRST_FLOOR_CAD_DIMS_M;
  const y0 = ELEVATIONS.FIRST_FLOOR;               // +4.70 m
  const xEastIn = BUILDING_DIMS.X_FRONT_INNER;     // +5.12 m
  const zSouthIn = BUILDING_DIMS.Z_PARTY_INNER;    // -0.38 m
  const zNorthIn = BUILDING_DIMS.Z_NORTH_INNER;    // -5.70 m
  const xStairEast = 0.98;                         // stałe lico wschodnie schodów na I piętrze

  // =========================================================================
  // 1. ŁAZIENKA + PRALNIA — ŁAŃCUCH E–W (0.80 + 1.67 + 0.40 + 0.12 + 1.05 + 0.10 = 4.14 m -> 0.98!)
  // =========================================================================
  const xTubW = xEastIn - d.tubW;                                // +4.32 m
  const xWcZoneW = xTubW - d.wcBidetZoneW;                       // +2.65 m
  const xBathWestIn = xWcZoneW - d.vanityDepthX;                 // +2.25 m (szer. łazienki = 2.87 m!)
  const xBathWestOuter = xBathWestIn - d.bathLaundryWallThick;   // +2.13 m (lico wsch. pralni)
  const xBathWestWallCenter = (xBathWestIn + xBathWestOuter) * 0.5; // +2.19 m

  const xLaundryWestIn = xBathWestOuter - d.laundryClearW;       // +1.08 m (szer. pralni = 1.05 m!)
  const xLaundryWestOuter = xLaundryWestIn - d.laundryWestWallThick; // +0.98 m === xStairEast!
  const xLaundryWestWallCenter = (xLaundryWestIn + xLaundryWestOuter) * 0.5; // +1.03 m

  // =========================================================================
  // 2. ŁAZIENKA — ŁAŃCUCH N–S (1.70 + 0.08 + 0.90 = 2.68 m -> Z = -3.06 m!)
  // =========================================================================
  const zTubN = zSouthIn - d.tubLenZ;                            // -2.08 m
  const zDwarfN = zTubN - d.dwarfWallThick;                      // -2.16 m
  const zBathNorthIn = zDwarfN - d.showerLenZ;                   // -3.06 m
  const zBathNorthOuter = zBathNorthIn - d.bathNorthWallThick;   // -3.16 m (lico płd. Pokoju Wschodniego!)
  const zBathNorthWallCenter = (zBathNorthIn + zBathNorthOuter) * 0.5; // -3.11 m

  const bathInterior = rect(xBathWestIn, xEastIn, zBathNorthIn, zSouthIn);
  const bathtub = rect(xTubW, xEastIn, zTubN, zSouthIn);
  const dwarfWall = rect(xTubW, xEastIn, zDwarfN, zTubN);
  const shower = rect(xTubW, xEastIn, zBathNorthIn, zDwarfN);

  // Ściana zachodnia łazienki: słupek 44×70 cm w narożniku SW + szafka umywalkowa 40×78 cm!
  const zTallCabN = zSouthIn - d.tallCabLenZ;                    // -1.08 m
  const zVanityN = zTallCabN - d.vanityLenZ;                     // -1.86 m
  const tallCabinet = rect(xBathWestIn, xBathWestIn + d.tallCabDepthX, zTallCabN, zSouthIn);
  const vanity = rect(xBathWestIn, xBathWestIn + d.vanityDepthX, zVanityN, zTallCabN);

  // Ściana południowa łazienki: stelaż podtynkowy + WC + osobny Bidet (czysto między słupkiem a wanną!)
  const zWcFrameN = zSouthIn - d.wcFrameDepthZ;                  // -0.60 m
  const wcFrame = rect(tallCabinet.xMax, xTubW, zWcFrameN, zSouthIn);
  const toilet = rect(3.60, 4.00, zWcFrameN - 0.54, zWcFrameN);
  const bidet = rect(2.94, 3.32, zWcFrameN - 0.52, zWcFrameN);

  // Drzwi łazienki (80×206 w ścianie zachodniej X = +2.19, zawias od północy cMin = -2.96, otwierane +X!)
  const bathDoorZMin = zBathNorthIn + 0.10;                      // -2.96 m
  const bathDoorZMax = bathDoorZMin + d.bathDoorW;               // -2.16 m

  // =========================================================================
  // 3. PRALNIA (105 × 148 cm W ŚWIETLE: 70 + 78 = 1.48 m)
  // =========================================================================
  const zLaundryNorthIn = zVanityN;                              // -1.86 m (0.70 + 0.78 = 1.48 m!)
  const zLaundryNorthOuter = zLaundryNorthIn - d.laundryWestWallThick; // -1.96 m
  const zLaundryNorthWallCenter = (zLaundryNorthIn + zLaundryNorthOuter) * 0.5; // -1.91 m

  const laundryInterior = rect(xLaundryWestIn, xBathWestOuter, zLaundryNorthIn, zSouthIn);
  const washerDryer = rect(xLaundryWestIn + 0.01, xLaundryWestIn + 0.63, zSouthIn - 0.66, zSouthIn - 0.04);
  const laundryDoorXMin = xLaundryWestIn + 0.10;                 // +1.18 m (zawias od zachodu przy schodach!)
  const laundryDoorXMax = laundryDoorXMin + d.laundryDoorW;      // +1.98 m (otwierane na zewnątrz -Z!)

  // =========================================================================
  // 4. POKÓJ WSCHODNI / DZIECKA 3+ (47 + 120 + 120 = 2.87 m + WNĘKA SZAFY 192 × 60 cm!)
  // =========================================================================
  const xDeskE = xEastIn - d.deskEastGapX;                       // +4.65 m
  const xDeskW = xDeskE - d.deskW;                               // +3.45 m
  const xShelfW = xDeskW - d.bookshelfW;                         // +2.25 m === xBathWestIn (0.0 mm błędu!)

  const desk = rect(xDeskW, xDeskE, zBathNorthOuter - d.deskDepthZ, zBathNorthOuter); // Z: -3.81 .. -3.16
  const bookshelf = rect(xShelfW, xDeskW, zBathNorthOuter - d.bookshelfDepthZ, zBathNorthOuter); // Z: -3.54 .. -3.16

  // Łóżko 200 × 100 cm w narożniku NE + szafka nocna 42 × 42 cm przy ścianie wschodniej
  const bed = rect(xEastIn - d.bedLenX, xEastIn, zNorthIn, zNorthIn + d.bedW); // X: 3.12..5.12, Z: -5.70..-4.70
  const nightstand = rect(xEastIn - d.nightstandSize, xEastIn, bed.zMax + 0.04, bed.zMax + 0.04 + d.nightstandSize); // Z: -4.66..-4.24

  // Wnęka na szafę 192 × 60 cm cofnięta w korytarz + drzwi 80 × 206 w ścianie E–W (Z = -3.73 m)!
  const zWardrobeS = zNorthIn + d.wardrobeLenZ;                  // -3.78 m (dł. dokładnie 1.92 m!)
  const zRoomDoorWallOuter = zWardrobeS + d.roomDoorWallThick;   // -3.68 m
  const zRoomDoorWallCenter = (zWardrobeS + zRoomDoorWallOuter) * 0.5; // -3.73 m

  const roomDoorXMax = xBathWestOuter - 0.01;                    // +2.12 m
  const roomDoorXMin = roomDoorXMax - d.roomDoorW;               // +1.32 m (zawias przy szafie, otwierane -Z!)
  const xWardrobeE = roomDoorXMin - 0.02;                        // +1.30 m (front szafy równo z ościeżnicą drzwi!)
  const xWardrobeW = xWardrobeE - d.wardrobeDepthX;              // +0.70 m (głęb. dokładnie 0.60 m!)
  const xWardrobeBackWallOuter = xWardrobeW - d.wardrobeBackWallThick; // +0.60 m (1.54 m korytarza do Sypialni!)
  const xWardrobeBackWallCenter = (xWardrobeW + xWardrobeBackWallOuter) * 0.5; // +0.65 m

  const wardrobe = rect(xWardrobeW, xWardrobeE, zNorthIn, zWardrobeS);

  // =========================================================================
  // 5. METRYCZNE LINIE WYMIAROWE 3D I PIĘTRA (dla warstwy Layer_Dimensions)
  // =========================================================================
  const yDim = y0 + 0.10;
  const dimensions3D = [
    { p1: [xTubW, yDim, -1.65], p2: [xEastIn, yDim, -1.65], label: '0.80 m (Wanna)' },
    { p1: [xWcZoneW, yDim, -1.65], p2: [xTubW, yDim, -1.65], label: '1.67 m (WC + Bidet)' },
    { p1: [xBathWestIn, yDim, -1.65], p2: [xWcZoneW, yDim, -1.65], label: '0.40 m (Umywalka)' },
    { p1: [xTubW - 0.14, yDim, zTubN], p2: [xTubW - 0.14, yDim, zSouthIn], label: '1.70 m (Dł. wanny)' },
    { p1: [xTubW - 0.14, yDim, zBathNorthIn], p2: [xTubW - 0.14, yDim, zDwarfN], label: '0.90 m (Prysznic)' },
    { p1: [xLaundryWestIn, yDim, -1.35], p2: [xBathWestOuter, yDim, -1.35], label: '1.05 m (Pralnia)' },
    { p1: [xDeskE, yDim, -4.05], p2: [xEastIn, yDim, -4.05], label: '0.47 m' },
    { p1: [xDeskW, yDim, -4.05], p2: [xDeskE, yDim, -4.05], label: '1.20 m (Biurko)' },
    { p1: [xShelfW, yDim, -4.05], p2: [xDeskW, yDim, -4.05], label: '1.20 m (Regał)' },
    { p1: [bed.xMin, yDim, -4.55], p2: [bed.xMax, yDim, -4.55], label: '2.00 m (Łóżko)' },
    { p1: [bed.xMin - 0.18, yDim, bed.zMin], p2: [bed.xMin - 0.18, yDim, bed.zMax], label: '1.00 m (Szer. łóżka)' },
    { p1: [wardrobe.xMax + 0.16, yDim, wardrobe.zMin], p2: [wardrobe.xMax + 0.16, yDim, wardrobe.zMax], label: '1.92 m (Szafa wnękowa)' },
  ];

  return {
    anchors: { xEastIn, zSouthIn, zNorthIn, xStairEast, y0 },
    windows: {
      hp: d.windowHp,
      height: d.windowH,
      yMin: y0 + d.windowHp,
      yMax: y0 + d.windowHp + d.windowH,
    },
    bathroom: {
      interior: bathInterior,
      bathtub,
      dwarfWall,
      shower,
      wcFrame,
      toilet,
      bidet,
      tallCabinet,
      vanity,
      westWallCenterX: xBathWestWallCenter,   // +2.19 m
      westOuterX: xBathWestOuter,             // +2.13 m
      northWallCenterZ: zBathNorthWallCenter, // -3.11 m
      northOuterZ: zBathNorthOuter,           // -3.16 m
      doorZMin: bathDoorZMin,                 // -2.96 m
      doorZMax: bathDoorZMax,                 // -2.16 m
    },
    laundry: {
      interior: laundryInterior,
      washerDryer,
      westWallCenterX: xLaundryWestWallCenter,   // +1.03 m
      westOuterX: xLaundryWestOuter,             // +0.98 m
      northWallCenterZ: zLaundryNorthWallCenter, // -1.91 m
      northOuterZ: zLaundryNorthOuter,           // -1.96 m
      doorXMin: laundryDoorXMin,                 // +1.18 m
      doorXMax: laundryDoorXMax,                 // +1.98 m
    },
    eastRoom: {
      desk,
      bookshelf,
      bed,
      nightstand,
      wardrobe,
      doorWallCenterZ: zRoomDoorWallCenter,       // -3.73 m
      doorWallOuterZ: zRoomDoorWallOuter,         // -3.68 m
      doorXMin: roomDoorXMin,                     // +1.32 m
      doorXMax: roomDoorXMax,                     // +2.12 m
      wardrobeBackWallCenterX: xWardrobeBackWallCenter, // +0.65 m
      wardrobeBackWallOuterX: xWardrobeBackWallOuter,   // +0.60 m
    },
    dimensions3D,
  };
}

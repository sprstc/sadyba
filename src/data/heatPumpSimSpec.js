/**
 * ============================================================================
 * src/data/heatPumpSimSpec.js
 * Zweryfikowane dane symulacji 3D posadowienia pompy ciepła
 * Vaillant aroTHERM plus VWL 75/6 A S2 (R290) dla Segmentu B.
 *
 * Źródło: sim_acoustics_risk.json + sim_hydraulics_cost.json (ISO 9613-2,
 * WT §138 Dz.U. 2026 poz. 1579, R290 1,00 m, Darcy-Weisbach DN32, CAPEX 2026).
 * ============================================================================
 */

export const HEAT_PUMP_UNIT_SPEC = {
  "model": "Vaillant aroTHERM plus VWL 75/6 A S2",
  "refrigerant": "R290 (propane, A3, heavier than air)",
  "widthM": 1.1,
  "depthM": 0.45,
  "heightM": 0.965,
  "massKg": 133.0,
  "plinthHeightM": 0.2,
  "r290ZoneM": 1.0,
  "lwaDayMaxDb": 54.0,
  "lwaDefrostDb": 55.0,
  "lwaSummerAcDb": 52.0,
  "lwaNightSilentDb": 45.5,
  "limitDayDb": 50.0,
  "limitNightDb": 40.0
};

export const HEAT_PUMP_WT_CORRIDOR = {
  "xMin": -16.63,
  "xMax": 7.5,
  "zMin": -7.52,
  "zMax": -3.0,
  "zMinBuffered314m2": -7.2,
  "plotBounds": {
    "xWest": -19.63,
    "xEast": 10.5,
    "zNorth": -10.52,
    "zSouth": 0.0
  }
};

export const HEAT_PUMP_INDOOR_UNIT_XYZ = [4.42, 0.0, -0.88];

export const HEAT_PUMP_DEFAULT_VARIANT_ID = "W4B_OPT";

export const HEAT_PUMP_VARIANTS = [
  {
    "id": "W4B_OPT",
    "shortLabel": "OPT★",
    "title": "W4B OPT – Kieszeń NW (Pareto)",
    "rank": 1,
    "isWinner": true,
    "isRunnerUp": false,
    "verdict": "PASS",
    "wtPass": true,
    "r290Pass": true,
    "circPass": true,
    "score": 68.4,
    "scoresBreakdown": {
      "acoustics_35pct": 61.9,
      "cost_ease_30pct": 59.7,
      "circulation_aesthetics_20pct": 94.0,
      "efficiency_service_15pct": 66.6,
      "weighted_total_100": 68.4
    },
    "x": -9.53,
    "y": 0.2,
    "z": -6.42,
    "exhaustDir": "N",
    "unitBox": {
      "x_min": -10.08,
      "x_max": -8.98,
      "z_min": -6.645,
      "z_max": -6.195,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -11.08,
      "x_max": -7.98,
      "z_min": -7.645,
      "z_max": -5.195,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 3.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 0.92,
      "r50DayM": 0.77,
      "r40DefrostM": 2.75
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 3.88,
      "distancesM": {
        "south_z0": 6.195,
        "north_nominal_z_neg1052": 3.875,
        "north_buffered_314m2_z_neg1020": 3.555,
        "west_x_neg1963": 9.55,
        "east_x_pos1050": 19.48
      }
    },
    "r290": {
      "verdict": "PASS",
      "fails": [],
      "warns": []
    },
    "circulation": {
      "verdict": "PASS",
      "northPassageM": 3.88,
      "northPassageBufferedM": 3.56,
      "fails": []
    },
    "acoustics": {
      "dayMaxBoundaryDb": 35.4,
      "defrostBoundaryDb": 36.4,
      "acBoundaryDb": 33.4,
      "nightBoundaryDb": 26.9,
      "nightSouth6Db": 18.1,
      "daySouth6Db": 26.6,
      "nightNorth46BiDb": 26.9,
      "dayNorth46BiDb": 35.4,
      "nightOkreznaDb": 9.1,
      "nightMasterBedDb": 20.7,
      "nightChildBedDb": 16.5,
      "nightOfficeWinDb": 30.3,
      "dayOfficeWinDb": 38.8,
      "dayTerraceHsDb": 30.6,
      "nightTerraceHsDb": 22.1,
      "maxWinNightDb": 30.3,
      "maxWinDayDb": 38.8
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 28.2,
      "exteriorLengthM": 19.95,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -9.53,
          0.25,
          -6.42
        ],
        [
          -9.53,
          -0.9,
          -6.42
        ],
        [
          -9.53,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 14.26,
      "dpMajorKpa": 10.84,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 17.74,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 153.7,
      "annualKwh": 691.5,
      "pctOf7kw": 2.2
    },
    "condensate": {
      "pitCenterXz": [
        -9.53,
        -7.8
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.64
    },
    "capexPln": 18096,
    "capexDeltaVsWinnerPln": 0,
    "notePl": "Zwycięzca (Pareto NW): spełnia WT §138 (3,56 m z buforem 314 m²), R290 (Z2 1,21 m), ukryty pod tarasem (+1,17 m < +1,60 m), rura w wykopie płn. przez garaż — zero prac w biurze i siłowni."
  },
  {
    "id": "W4B",
    "shortLabel": "W4B",
    "title": "W4B – Kieszeń NW przy tarasie",
    "rank": 2,
    "isWinner": false,
    "isRunnerUp": true,
    "verdict": "PASS",
    "wtPass": true,
    "r290Pass": true,
    "circPass": true,
    "score": 68.3,
    "scoresBreakdown": {
      "acoustics_35pct": 61.7,
      "cost_ease_30pct": 59.8,
      "circulation_aesthetics_20pct": 93.0,
      "efficiency_service_15pct": 67.6,
      "weighted_total_100": 68.3
    },
    "x": -9.45,
    "y": 0.2,
    "z": -6.55,
    "exhaustDir": "N",
    "unitBox": {
      "x_min": -10.0,
      "x_max": -8.9,
      "z_min": -6.775,
      "z_max": -6.325,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -11.0,
      "x_max": -7.9,
      "z_min": -7.775,
      "z_max": -5.325,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 3.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 0.92,
      "r50DayM": 0.77,
      "r40DefrostM": 2.75
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 3.75,
      "distancesM": {
        "south_z0": 6.325,
        "north_nominal_z_neg1052": 3.745,
        "north_buffered_314m2_z_neg1020": 3.425,
        "west_x_neg1963": 9.63,
        "east_x_pos1050": 19.4
      }
    },
    "r290": {
      "verdict": "PASS",
      "fails": [],
      "warns": []
    },
    "circulation": {
      "verdict": "PASS",
      "northPassageM": 3.75,
      "northPassageBufferedM": 3.42,
      "fails": []
    },
    "acoustics": {
      "dayMaxBoundaryDb": 35.7,
      "defrostBoundaryDb": 36.7,
      "acBoundaryDb": 33.7,
      "nightBoundaryDb": 27.2,
      "nightSouth6Db": 17.9,
      "daySouth6Db": 26.4,
      "nightNorth46BiDb": 27.2,
      "dayNorth46BiDb": 35.7,
      "nightOkreznaDb": 9.2,
      "nightMasterBedDb": 20.8,
      "nightChildBedDb": 16.5,
      "nightOfficeWinDb": 30.5,
      "dayOfficeWinDb": 39.0,
      "dayTerraceHsDb": 30.3,
      "nightTerraceHsDb": 21.8,
      "maxWinNightDb": 30.5,
      "maxWinDayDb": 39.0
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 27.99,
      "exteriorLengthM": 19.74,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -9.45,
          0.25,
          -6.55
        ],
        [
          -9.45,
          -0.9,
          -6.55
        ],
        [
          -9.45,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 14.18,
      "dpMajorKpa": 10.76,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 17.82,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 152.8,
      "annualKwh": 687.5,
      "pctOf7kw": 2.18
    },
    "condensate": {
      "pitCenterXz": [
        -9.45,
        -7.8
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.59
    },
    "capexPln": 17995,
    "capexDeltaVsWinnerPln": -101,
    "notePl": "Wicemistrz: spełnia WT §138 i R290; -101 zł tańszy i daje większy luz serwisowy za parownikiem (0,48 m vs 0,35 m dla W4B_OPT)."
  },
  {
    "id": "W5",
    "shortLabel": "W5",
    "title": "W5 – Głęboki ogród zachodni",
    "rank": 3,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "PASS",
    "wtPass": true,
    "r290Pass": true,
    "circPass": true,
    "score": 55.6,
    "scoresBreakdown": {
      "acoustics_35pct": 74.3,
      "cost_ease_30pct": 23.5,
      "circulation_aesthetics_20pct": 70.0,
      "efficiency_service_15pct": 57.1,
      "weighted_total_100": 55.6
    },
    "x": -15.0,
    "y": 0.2,
    "z": -5.25,
    "exhaustDir": "W",
    "unitBox": {
      "x_min": -15.225,
      "x_max": -14.775,
      "z_min": -5.8,
      "z_max": -4.7,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -16.225,
      "x_max": -13.775,
      "z_min": -6.8,
      "z_max": -3.7,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 2.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 0.75,
      "r50DayM": 0.63,
      "r40DefrostM": 2.24
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 4.41,
      "distancesM": {
        "south_z0": 4.7,
        "north_nominal_z_neg1052": 4.72,
        "north_buffered_314m2_z_neg1020": 4.4,
        "west_x_neg1963": 4.405,
        "east_x_pos1050": 25.275
      }
    },
    "r290": {
      "verdict": "PASS",
      "fails": [],
      "warns": []
    },
    "circulation": {
      "verdict": "PASS",
      "northPassageM": 4.72,
      "northPassageBufferedM": 4.4,
      "fails": []
    },
    "acoustics": {
      "dayMaxBoundaryDb": 32.6,
      "defrostBoundaryDb": 33.6,
      "acBoundaryDb": 30.6,
      "nightBoundaryDb": 24.1,
      "nightSouth6Db": 23.0,
      "daySouth6Db": 31.5,
      "nightNorth46BiDb": 23.0,
      "dayNorth46BiDb": 31.5,
      "nightOkreznaDb": 7.1,
      "nightMasterBedDb": 11.4,
      "nightChildBedDb": 0.5,
      "nightOfficeWinDb": 20.7,
      "dayOfficeWinDb": 29.2,
      "dayTerraceHsDb": 30.6,
      "nightTerraceHsDb": 22.1,
      "maxWinNightDb": 20.7,
      "maxWinDayDb": 29.2
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 34.84,
      "exteriorLengthM": 26.59,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -15.0,
          0.25,
          -5.25
        ],
        [
          -15.0,
          -0.9,
          -5.25
        ],
        [
          -15.0,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 16.81,
      "dpMajorKpa": 13.39,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 15.19,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 181.9,
      "annualKwh": 818.8,
      "pctOf7kw": 2.6
    },
    "condensate": {
      "pitCenterXz": [
        -15.55,
        -5.25
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 6.88
    },
    "capexPln": 23303,
    "capexDeltaVsWinnerPln": 5207,
    "notePl": "Legalny (Q=2, najcichszy przy domu), ale długa rura 34,84 m podnosi CAPEX (+5 207 zł vs W4B_OPT) i zajmuje głębię ogrodu."
  },
  {
    "id": "W4A",
    "shortLabel": "W4A",
    "title": "W4A – Ściana płn. między Z2 a sił.",
    "rank": 4,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "FAIL",
    "wtPass": true,
    "r290Pass": false,
    "circPass": true,
    "score": 66.4,
    "scoresBreakdown": {
      "acoustics_35pct": 57.6,
      "cost_ease_30pct": 71.9,
      "circulation_aesthetics_20pct": 72.0,
      "efficiency_service_15pct": 68.2,
      "weighted_total_100": 66.4
    },
    "x": -4.8,
    "y": 0.2,
    "z": -6.85,
    "exhaustDir": "N",
    "unitBox": {
      "x_min": -5.35,
      "x_max": -4.25,
      "z_min": -7.075,
      "z_max": -6.625,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -6.35,
      "x_max": -3.25,
      "z_min": -8.075,
      "z_max": -5.625,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 4.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 1.06,
      "r50DayM": 0.89,
      "r40DefrostM": 3.17
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 3.44,
      "distancesM": {
        "south_z0": 6.625,
        "north_nominal_z_neg1052": 3.445,
        "north_buffered_314m2_z_neg1020": 3.125,
        "west_x_neg1963": 14.28,
        "east_x_pos1050": 14.75
      }
    },
    "r290": {
      "verdict": "FAIL",
      "fails": [
        "Gym N window (80x60) (0.86m)",
        "Window well ZMIANA 2 (outer walls) (0.58m)"
      ],
      "warns": []
    },
    "circulation": {
      "verdict": "PASS",
      "northPassageM": 3.44,
      "northPassageBufferedM": 3.12,
      "fails": []
    },
    "acoustics": {
      "dayMaxBoundaryDb": 37.6,
      "defrostBoundaryDb": 38.6,
      "acBoundaryDb": 35.6,
      "nightBoundaryDb": 29.1,
      "nightSouth6Db": 13.1,
      "daySouth6Db": 21.6,
      "nightNorth46BiDb": 29.1,
      "dayNorth46BiDb": 37.6,
      "nightOkreznaDb": 10.5,
      "nightMasterBedDb": 25.1,
      "nightChildBedDb": 13.5,
      "nightOfficeWinDb": 33.3,
      "dayOfficeWinDb": 41.8,
      "dayTerraceHsDb": 22.0,
      "nightTerraceHsDb": 13.5,
      "maxWinNightDb": 33.3,
      "maxWinDayDb": 41.8
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 23.04,
      "exteriorLengthM": 14.79,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -4.8,
          0.25,
          -6.85
        ],
        [
          -4.8,
          -0.9,
          -6.85
        ],
        [
          -4.8,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 12.28,
      "dpMajorKpa": 8.86,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 19.72,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 131.7,
      "annualKwh": 592.6,
      "pctOf7kw": 1.88
    },
    "condensate": {
      "pitCenterXz": [
        -4.8,
        -7.8
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.25
    },
    "capexPln": 15604,
    "capexDeltaVsWinnerPln": -2492,
    "notePl": "FAIL R290: szczelina 2,35 m między Z2 (-5,93 m) a oknem siłowni (-3,58 m) uniemożliwia strefę 1,00 m (faktycznie 0,58 m / 0,86 m)."
  },
  {
    "id": "W2",
    "shortLabel": "W2",
    "title": "W2 – Narożnik NE przy wejściu",
    "rank": 5,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "FAIL",
    "wtPass": true,
    "r290Pass": false,
    "circPass": false,
    "score": 58.4,
    "scoresBreakdown": {
      "acoustics_35pct": 68.4,
      "cost_ease_30pct": 65.4,
      "circulation_aesthetics_20pct": 18.0,
      "efficiency_service_15pct": 74.6,
      "weighted_total_100": 58.4
    },
    "x": 5.6,
    "y": 0.2,
    "z": -6.55,
    "exhaustDir": "E",
    "unitBox": {
      "x_min": 5.375,
      "x_max": 5.825,
      "z_min": -7.1,
      "z_max": -6.0,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": 4.375,
      "x_max": 6.825,
      "z_min": -8.1,
      "z_max": -5.0,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 4.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 1.06,
      "r50DayM": 0.89,
      "r40DefrostM": 3.17
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 3.42,
      "distancesM": {
        "south_z0": 6.0,
        "north_nominal_z_neg1052": 3.42,
        "north_buffered_314m2_z_neg1020": 3.1,
        "west_x_neg1963": 25.005,
        "east_x_pos1050": 4.675
      }
    },
    "r290": {
      "verdict": "FAIL",
      "fails": [
        "Sunken garage ramp ZMIANA 4 (walls) (0.10m)"
      ],
      "warns": []
    },
    "circulation": {
      "verdict": "FAIL",
      "northPassageM": 3.42,
      "northPassageBufferedM": 3.1,
      "fails": [
        "Collides with Main building mass",
        "Collides with Front walkway from gate"
      ]
    },
    "acoustics": {
      "dayMaxBoundaryDb": 36.9,
      "defrostBoundaryDb": 37.9,
      "acBoundaryDb": 34.9,
      "nightBoundaryDb": 28.4,
      "nightSouth6Db": 24.1,
      "daySouth6Db": 32.6,
      "nightNorth46BiDb": 28.4,
      "dayNorth46BiDb": 36.9,
      "nightOkreznaDb": 10.4,
      "nightMasterBedDb": 13.1,
      "nightChildBedDb": 24.8,
      "nightOfficeWinDb": 13.2,
      "dayOfficeWinDb": 21.7,
      "dayTerraceHsDb": 9.2,
      "nightTerraceHsDb": 0.7,
      "maxWinNightDb": 24.8,
      "maxWinDayDb": 33.3
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 14.84,
      "exteriorLengthM": 6.59,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          5.6,
          0.25,
          -6.55
        ],
        [
          5.6,
          -0.9,
          -6.55
        ],
        [
          5.6,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 9.13,
      "dpMajorKpa": 5.7,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 22.87,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 96.8,
      "annualKwh": 435.5,
      "pctOf7kw": 1.38
    },
    "condensate": {
      "pitCenterXz": [
        5.6,
        -7.8
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.25
    },
    "capexPln": 14843,
    "capexDeltaVsWinnerPln": -3253,
    "notePl": "FAIL kolizja & R290: koliduje z korpusem domu/chodnikiem wejściowym oraz strefą R290 przy zjeździe Z4 (0,10 m)."
  },
  {
    "id": "W1",
    "shortLabel": "W1",
    "title": "W1 – Front SE przed kotłownią",
    "rank": 6,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "FAIL",
    "wtPass": false,
    "r290Pass": false,
    "circPass": true,
    "score": 54.9,
    "scoresBreakdown": {
      "acoustics_35pct": 28.2,
      "cost_ease_30pct": 91.0,
      "circulation_aesthetics_20pct": 24.0,
      "efficiency_service_15pct": 86.3,
      "weighted_total_100": 54.9
    },
    "x": 6.2,
    "y": 0.2,
    "z": -1.45,
    "exhaustDir": "E",
    "unitBox": {
      "x_min": 5.975,
      "x_max": 6.425,
      "z_min": -2.0,
      "z_max": -0.9,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": 4.975,
      "x_max": 7.425,
      "z_min": -3.0,
      "z_max": 0.1,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 4.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 1.06,
      "r50DayM": 0.89,
      "r40DefrostM": 3.17
    },
    "wt": {
      "verdict": "FAIL",
      "minNominalM": 0.9,
      "distancesM": {
        "south_z0": 0.9,
        "north_nominal_z_neg1052": 8.52,
        "north_buffered_314m2_z_neg1020": 8.2,
        "west_x_neg1963": 25.605,
        "east_x_pos1050": 4.075
      }
    },
    "r290": {
      "verdict": "FAIL",
      "fails": [
        "Boiler/Tech E window (100x60) (0.47m)",
        "Sunken garage ramp ZMIANA 4 (walls) (0.40m)",
        "Front septic ring 1 (1966) (0.35m)"
      ],
      "warns": []
    },
    "circulation": {
      "verdict": "PASS",
      "northPassageM": 8.52,
      "northPassageBufferedM": 8.2,
      "fails": []
    },
    "acoustics": {
      "dayMaxBoundaryDb": 44.8,
      "defrostBoundaryDb": 45.8,
      "acBoundaryDb": 42.8,
      "nightBoundaryDb": 36.3,
      "nightSouth6Db": 36.3,
      "daySouth6Db": 44.8,
      "nightNorth46BiDb": 21.3,
      "dayNorth46BiDb": 29.8,
      "nightOkreznaDb": 9.1,
      "nightMasterBedDb": 1.0,
      "nightChildBedDb": 4.6,
      "nightOfficeWinDb": 7.6,
      "dayOfficeWinDb": 16.1,
      "dayTerraceHsDb": 6.8,
      "nightTerraceHsDb": -1.7,
      "maxWinNightDb": 7.6,
      "maxWinDayDb": 16.1
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 7.43,
      "exteriorLengthM": 2.69,
      "wallCoreM": 0.51,
      "indoorCeilingM": 4.23,
      "coreXyz": [
        5.5,
        -0.58,
        -2.22
      ],
      "polylineXyz": [
        [
          6.2,
          0.25,
          -1.45
        ],
        [
          6.2,
          -0.9,
          -1.45
        ],
        [
          6.2,
          -0.9,
          -2.22
        ],
        [
          5.5,
          -0.58,
          -2.22
        ],
        [
          4.99,
          -0.58,
          -2.22
        ],
        [
          4.84,
          1.12,
          -2.22
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 5.93,
      "dpMajorKpa": 2.86,
      "dpMinorKpa": 3.07,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 26.07,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 50.0,
      "annualKwh": 225.0,
      "pctOf7kw": 0.71
    },
    "condensate": {
      "pitCenterXz": [
        7.22,
        -1.45
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.25
    },
    "capexPln": 11350,
    "capexDeltaVsWinnerPln": -6746,
    "notePl": "FAIL WT §138 (0,90 m od płd. granicy), R290 (okno kotłowni 0,47 m, zjazd 0,40 m, szambo 0,35 m), defrost 45,8 dB(A) nocą i widoczny od ulicy."
  },
  {
    "id": "W3",
    "shortLabel": "W3",
    "title": "W3 – Centrum płn. przy Z8",
    "rank": 7,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "FAIL",
    "wtPass": true,
    "r290Pass": false,
    "circPass": false,
    "score": 53.0,
    "scoresBreakdown": {
      "acoustics_35pct": 45.2,
      "cost_ease_30pct": 65.5,
      "circulation_aesthetics_20pct": 42.0,
      "efficiency_service_15pct": 60.9,
      "weighted_total_100": 53.0
    },
    "x": -1.8,
    "y": 0.2,
    "z": -6.55,
    "exhaustDir": "N",
    "unitBox": {
      "x_min": -2.35,
      "x_max": -1.25,
      "z_min": -6.775,
      "z_max": -6.325,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -3.35,
      "x_max": -0.25,
      "z_min": -7.775,
      "z_max": -5.325,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 8.0,
    "cavityPenaltyDb": 0.0,
    "isophones": {
      "r40NightM": 1.5,
      "r50DayM": 1.26,
      "r40DefrostM": 4.49
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 3.75,
      "distancesM": {
        "south_z0": 6.325,
        "north_nominal_z_neg1052": 3.745,
        "north_buffered_314m2_z_neg1020": 3.425,
        "west_x_neg1963": 17.28,
        "east_x_pos1050": 11.75
      }
    },
    "r290": {
      "verdict": "FAIL",
      "fails": [
        "Gym N window (80x60) (0.49m)"
      ],
      "warns": []
    },
    "circulation": {
      "verdict": "FAIL",
      "northPassageM": 3.75,
      "northPassageBufferedM": 3.42,
      "fails": [
        "Collides with Vestibule ZMIANA 8 roof eave"
      ]
    },
    "acoustics": {
      "dayMaxBoundaryDb": 39.9,
      "defrostBoundaryDb": 40.9,
      "acBoundaryDb": 37.9,
      "nightBoundaryDb": 31.4,
      "nightSouth6Db": 6.3,
      "daySouth6Db": 14.8,
      "nightNorth46BiDb": 31.4,
      "dayNorth46BiDb": 39.9,
      "nightOkreznaDb": 13.4,
      "nightMasterBedDb": 28.3,
      "nightChildBedDb": 13.6,
      "nightOfficeWinDb": 29.3,
      "dayOfficeWinDb": 37.8,
      "dayTerraceHsDb": 20.0,
      "nightTerraceHsDb": 11.5,
      "maxWinNightDb": 29.3,
      "maxWinDayDb": 37.8
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 20.34,
      "exteriorLengthM": 12.09,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -1.8,
          0.25,
          -6.55
        ],
        [
          -1.8,
          -0.9,
          -6.55
        ],
        [
          -1.8,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 11.24,
      "dpMajorKpa": 7.82,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 20.76,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 120.2,
      "annualKwh": 540.9,
      "pctOf7kw": 1.72
    },
    "condensate": {
      "pitCenterXz": [
        -1.8,
        -7.8
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 1.25
    },
    "capexPln": 15499,
    "capexDeltaVsWinnerPln": -2597,
    "notePl": "FAIL R290 i kolizja: zachodzi na okap wiatrołapu Z8, okno siłowni 0,49 m oraz wpada w pułapkę akustyczną Q=8."
  },
  {
    "id": "W6",
    "shortLabel": "W6",
    "title": "W6 – Pod tarasem drewnianym Z11",
    "rank": 8,
    "isWinner": false,
    "isRunnerUp": false,
    "verdict": "FAIL",
    "wtPass": true,
    "r290Pass": true,
    "circPass": false,
    "score": 14.3,
    "scoresBreakdown": {
      "acoustics_35pct": 10.0,
      "cost_ease_30pct": 6.0,
      "circulation_aesthetics_20pct": 34.0,
      "efficiency_service_15pct": 14.6,
      "weighted_total_100": 14.3
    },
    "x": -9.85,
    "y": 0.2,
    "z": -4.5,
    "exhaustDir": "N",
    "unitBox": {
      "x_min": -10.4,
      "x_max": -9.3,
      "z_min": -4.725,
      "z_max": -4.275,
      "y_min": 0.2,
      "y_max": 1.165
    },
    "r290Box": {
      "x_min": -11.4,
      "x_max": -8.3,
      "z_min": -5.725,
      "z_max": -3.275,
      "y_min": 0.0,
      "y_max": 1.165
    },
    "qFactor": 8.0,
    "cavityPenaltyDb": 3.0,
    "isophones": {
      "r40NightM": 2.12,
      "r50DayM": 1.79,
      "r40DefrostM": 6.34
    },
    "wt": {
      "verdict": "PASS",
      "minNominalM": 4.28,
      "distancesM": {
        "south_z0": 4.275,
        "north_nominal_z_neg1052": 5.795,
        "north_buffered_314m2_z_neg1020": 5.475,
        "west_x_neg1963": 9.23,
        "east_x_pos1050": 19.8
      }
    },
    "r290": {
      "verdict": "PASS",
      "fails": [],
      "warns": []
    },
    "circulation": {
      "verdict": "FAIL",
      "northPassageM": 5.79,
      "northPassageBufferedM": 5.47,
      "fails": [
        "Placed underneath wooden terrace deck Z11 (severe recirculation & access)"
      ]
    },
    "acoustics": {
      "dayMaxBoundaryDb": 39.4,
      "defrostBoundaryDb": 40.4,
      "acBoundaryDb": 37.4,
      "nightBoundaryDb": 30.9,
      "nightSouth6Db": 28.4,
      "daySouth6Db": 36.9,
      "nightNorth46BiDb": 30.9,
      "dayNorth46BiDb": 39.4,
      "nightOkreznaDb": 15.9,
      "nightMasterBedDb": 18.8,
      "nightChildBedDb": 8.0,
      "nightOfficeWinDb": 41.5,
      "dayOfficeWinDb": 50.0,
      "dayTerraceHsDb": 43.3,
      "nightTerraceHsDb": 34.8,
      "maxWinNightDb": 41.5,
      "maxWinDayDb": 50.0
    },
    "pipe": {
      "routeType": "exterior_north_trench_to_garage",
      "totalLengthM": 30.44,
      "exteriorLengthM": 22.19,
      "wallCoreM": 0.51,
      "indoorCeilingM": 7.74,
      "coreXyz": [
        4.65,
        -0.58,
        -6.08
      ],
      "polylineXyz": [
        [
          -9.85,
          0.25,
          -4.5
        ],
        [
          -9.85,
          -0.9,
          -4.5
        ],
        [
          -9.85,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.9,
          -8.55
        ],
        [
          4.65,
          -0.58,
          -6.08
        ],
        [
          4.65,
          -0.58,
          -5.57
        ],
        [
          4.65,
          1.12,
          -5.57
        ],
        [
          4.65,
          1.12,
          -0.88
        ],
        [
          4.42,
          1.12,
          -0.88
        ],
        [
          4.42,
          0.0,
          -0.88
        ]
      ]
    },
    "hydraulics": {
      "dpTotalKpa": 15.12,
      "dpMajorKpa": 11.7,
      "dpMinorKpa": 3.42,
      "pumpHeadAvailKpa": 60.0,
      "marginAfterManifoldKpa": 16.88,
      "velocityMs": 0.623
    },
    "heatLoss": {
      "meanW": 163.2,
      "annualKwh": 734.5,
      "pctOf7kw": 2.33
    },
    "condensate": {
      "pitCenterXz": [
        -12.1,
        -5.0
      ],
      "pitDiameterM": 0.6,
      "pitDepthM": -1.2,
      "footingClearanceM": 3.43
    },
    "capexPln": 24228,
    "capexDeltaVsWinnerPln": 6132,
    "notePl": "FAIL pod tarasem Z11: prześwit tylko 0,185 m pod deską (recyrkulacja zimna -15..-25% COP, oblodzenie, hałas w biurze 41,5 dB nocą)."
  }
];

export function getHeatPumpVariant(id) {
  return (
    HEAT_PUMP_VARIANTS.find((v) => v.id === id) ||
    HEAT_PUMP_VARIANTS.find((v) => v.id === HEAT_PUMP_DEFAULT_VARIANT_ID) ||
    HEAT_PUMP_VARIANTS[0]
  );
}

// Which Sketchfab cars the game keeps, and what each one really is. Chosen 2026-12-19 from all 319 fitted cars: kept
// are the high-poly, realistic ones (at least ~45k triangles in the source, wheels split out so they can turn, not a
// "low poly" model; checked by eye on the fitter's previews and the game's contact sheet); everything else, and the
// game's own stock bodies, is gone. A car a save or another player still names is mapped to a similar kept one (REMAP).
//
// Each entry: id -> [type, length, often, tier, mass, power, torque, layout, top, gears]
//   type    the game's kind (sedan, suv, pickup, sports, van, police)
//   length  the real car's length in metres: the model is scaled to it (the fitter guessed most of them by kind)
//   often   how often it turns up on the streets and in the lots (1 everyday; 0.05 a rare classic or import; 0 only at
//           the dealers: concept cars, race cars, military trucks)
//   tier    0 economy, 1 everyday, 2 luxury, 3 exotic (null: keep the catalogue's)
//   mass    kg, at the kerb      power  kW      torque  N m      top  km/h (as sold; a limiter counts)
//   layout  engine and driven wheels: FF front/front, FR front/rear, F4 front/all, MR mid/rear, M4 mid/all, RR rear/rear,
//           R4 rear/all, EF / ER / E4 electric front / rear / all
//   gears   forward gears (default: 6; electric 1)
// Real makers and models appear here and in the credits only (STYLE.md); the game shows its made-up showroom names.
//   node tools/sketchfab/roster.mjs   applies it to assets/sf/catalog.json and assets/sf/CREDITS.md, and lists the files to delete
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROSTER = {
  'audi-r8-e17e43': ['sports', 4.43, 0.4, 3, 1560, 397, 540, 'M4', 316, 7],
  'bmw-x3-m40i-3e916a': ['suv', 4.72, 1, 2, 1900, 285, 500, 'F4', 250, 8],
  'suzuki-swift-218c3c': ['sedan', 3.84, 1, 0, 900, 66, 120, 'FF', 180, 5],
  '2021-cupra-formentor-6c8f7e': ['suv', 4.45, 0.6, 1, 1550, 228, 400, 'F4', 250, 7],
  'land-rover-defender-7c482f': ['suv', 4.0, 0.3, 1, 1900, 90, 300, 'F4', 145, 5],
  'bmw-m4-csl-2023-26d059': ['sports', 4.80, 0.3, 3, 1625, 405, 650, 'FR', 307, 8],
  'bmw-m6-gran-coupe-f13215': ['sports', 5.01, 0.5, 2, 1875, 412, 680, 'FR', 305, 7],
  '1985-toyota-sprinter-trueno-ae86-c847e7': ['sports', 4.20, 0.3, 0, 940, 96, 149, 'FR', 200, 5],
  '2019-chevrolet-blazer-premier-1d47b3': ['suv', 4.86, 1, 1, 1850, 230, 366, 'F4', 210, 9],
  '2022-mercedes-amg-project-one-f43c29': ['sports', 4.76, 0.03, 3, 1695, 782, 1000, 'M4', 352, 8],
  '2024-honda-elevate-zx-cvt-0e4eb2': ['suv', 4.31, 0.6, 0, 1200, 89, 145, 'FF', 180, 1],
  'kia-sportage-98a844': ['suv', 4.48, 1, 1, 1550, 135, 237, 'FF', 195, 6],
  '2015-ford-f150-king-ranch-edition-79ebd5': ['pickup', 5.89, 1, 1, 2250, 287, 524, 'F4', 180, 6],
  'porsche-gt3-rs-e738ea': ['sports', 4.55, 0.15, 3, 1430, 382, 470, 'RR', 312, 7],
  'mercedes-benz-a45-amg-2018-9482f2': ['sedan', 4.36, 0.6, 2, 1555, 280, 475, 'F4', 250, 7],
  'jeep-grand-cherokee-trackhawk-f80245': ['suv', 4.85, 0.6, 2, 2430, 527, 868, 'F4', 290, 8],
  'mazda-rx-7-45cb02': ['sports', 4.28, 0.3, 1, 1280, 188, 294, 'FR', 250, 5],
  'land-rover-defender-110-df39d8': ['suv', 5.02, 0.8, 2, 2250, 294, 550, 'F4', 191, 8],
  'ford-mustang-1965-5f4e39': ['sports', 4.61, 0.15, 0, 1300, 168, 380, 'FR', 190, 4],
  'ford-model-a-pickup-230811': ['pickup', 4.0, 0.05, 0, 1000, 30, 175, 'FR', 105, 3],
  'lamborghini-venevo-5884f9': ['sports', 5.02, 0.02, 3, 1450, 552, 690, 'M4', 355, 7],
  '2023-lamborghini-urus-performante-23dd77': ['suv', 5.12, 0.3, 3, 2150, 490, 850, 'F4', 306, 8],
  '2024-chevrolet-silverado-ev-rst-73a1f1': ['pickup', 5.92, 0.6, 1, 3900, 495, 1064, 'E4', 180, 1],
  'porsche-924-carrera-gtr-3dd07b': ['sports', 4.32, 0, 3, 945, 276, 380, 'FR', 290, 5],
  'volkswagen-passat-3d-scan-c839fb': ['sedan', 4.77, 0.6, 1, 1500, 125, 280, 'FF', 220, 6],
  'willy-jeep-b635f6': ['suv', 3.36, 0, 0, 1040, 45, 140, 'F4', 105, 3],
  'pickup-truck-e22f5c': ['pickup', 4.9, 0.2, 0, 1600, 80, 290, 'FR', 130, 4],
  'bmw-m5-e34-10a956': ['sedan', 4.72, 0.3, 2, 1700, 250, 400, 'FR', 250, 5],
  'nissan-titan-4x4-pickup-truck-580766': ['pickup', 5.79, 1, 1, 2500, 298, 560, 'F4', 180, 7],
  'nissan-skyline-gt-r-c110-kenmeri-73-1a950b': ['sports', 4.46, 0.05, 2, 1145, 118, 177, 'FR', 200, 5],
  'maserati-levante-custom-3366df': ['suv', 5.00, 0.4, 2, 2100, 316, 580, 'F4', 264, 8],
  'lexus-lc-500-3f6118': ['sports', 4.77, 0.5, 2, 1935, 351, 540, 'FR', 270, 10],
  'nissan-skyline-gtr-r35-7b142e': ['sports', 4.71, 0.4, 3, 1750, 419, 637, 'F4', 315, 6],
  'bmw-i8-liberty-walk-a10933': ['sports', 4.69, 0.1, 2, 1535, 275, 570, 'M4', 250, 6],
  '2023-hyundai-creta-3cc28d': ['suv', 4.32, 0.6, 0, 1250, 85, 144, 'FF', 175, 1],
  '2021-ram-1500-trx-4fad9b': ['pickup', 5.92, 0.5, 2, 2900, 523, 881, 'F4', 190, 8],
  'toyota-land-cruiser-j200-2017-374e85': ['suv', 4.95, 0.8, 2, 2600, 280, 544, 'F4', 210, 8],
  'mclaren-spider-10b474': ['sports', 4.53, 0.1, 3, 1450, 478, 678, 'MR', 329, 7],
  '2021-lamborghini-countach-lpi-800-4-d76b94': ['sports', 4.87, 0.02, 3, 1595, 588, 720, 'M4', 355, 7],
  'rolls-royce-ghost-1f614e': ['sedan', 5.40, 0.3, 3, 2490, 420, 780, 'FR', 250, 8],
  'toyota-corolla-levin-ae92-gt-apex-kouki-66dcba': ['sports', 4.25, 0.3, 0, 1000, 103, 147, 'FF', 200, 5],
  '2025-lamborghini-urus-se-cc1133': ['suv', 5.12, 0.3, 3, 2500, 588, 950, 'F4', 312, 8],
  'porsche-911-gt2-rs-with-angle-eyes-414193': ['sports', 4.55, 0.1, 3, 1470, 515, 750, 'RR', 340, 7],
  '2025-automobili-pininfarina-b95-e24bc5': ['sports', 4.60, 0, 3, 2000, 1340, 2340, 'E4', 300, 1],
  '2020-ferrari-roma-cbc0c1': ['sports', 4.66, 0.3, 3, 1570, 456, 760, 'FR', 320, 8],
  'free-1975-porsche-911-930-turbo-8568d9': ['sports', 4.29, 0.1, 2, 1140, 191, 343, 'RR', 250, 4],
  'dodge-viper-srt-free-b4234b': ['sports', 4.46, 0.2, 3, 1520, 481, 813, 'FR', 331, 6],
  '2019-automobili-pininfarina-battista-e6b0ea': ['sports', 4.91, 0.02, 3, 1900, 1400, 2300, 'E4', 350, 1],
  'porsche-911-gt3-78d5c4': ['sports', 4.56, 0.3, 3, 1430, 368, 470, 'RR', 318, 7],
  'honda-civic-type-r-98-free-asset-b9604d': ['sports', 4.18, 0.5, 0, 1070, 136, 160, 'FF', 225, 5],
  '2020-apollo-intensa-emozione-orange-drag-de6ff4': ['sports', 5.18, 0, 3, 1250, 582, 760, 'MR', 335, 6],
  'porsche-911-gt3-593c83': ['sports', 4.56, 0.3, 3, 1430, 368, 460, 'RR', 318, 7],
  'chevrolet-impala-highway-patrol-016e93': ['police', 5.09, 1, 1, 1650, 174, 298, 'FF', 210, 6],
  '2020-bmw-m8-coupe-f69bc7': ['sports', 4.87, 0.3, 3, 1885, 441, 750, 'F4', 305, 8],
  '2018-jaguar-xe-sv-project-8-9242af': ['sports', 4.80, 0.05, 3, 1745, 441, 700, 'F4', 322, 8],
  '2006-land-rover-range-rover-supercharged-277cf5': ['suv', 4.95, 0.6, 2, 2600, 294, 560, 'F4', 225, 6],
  'vaz-2108-rally-4b78b2': ['sports', 4.0, 0, 0, 900, 120, 200, 'FF', 200, 5],
  'aston-martin-db11-0ce56f': ['sports', 4.74, 0.2, 3, 1770, 447, 700, 'FR', 322, 8],
  'lincoln-navigator-2023-8f72b0': ['suv', 5.33, 0.8, 2, 2650, 328, 691, 'F4', 180, 10],
  'toyota-supra-mk4-a80-61d402': ['sports', 4.52, 0.3, 1, 1500, 239, 427, 'FR', 250, 6],
  'ferrari-gtc4-lusso-d6b6ae': ['sports', 4.92, 0.1, 3, 1920, 507, 697, 'F4', 335, 7],
  'dodge-charger-srt-police-c6d525': ['police', 5.10, 1, 1, 1950, 276, 536, 'FR', 240, 8],
  'bmw-m3-e92-stance-c35a14': ['sports', 4.62, 0.3, 2, 1580, 309, 400, 'FR', 250, 7],
  '67-mustang-high-poly-4223fc': ['sports', 4.67, 0.15, 1, 1400, 239, 576, 'FR', 200, 4],
  'cadillac-xt6-luxury-2023-free-b6a0be': ['suv', 5.05, 1, 2, 1950, 231, 367, 'F4', 210, 9],
  'audi-a90-3c21f5': ['sports', 4.90, 0, 3, 1800, 450, 700, 'F4', 300, 7],
  '2020-porsche-718-cayman-gt4-357999': ['sports', 4.46, 0.2, 2, 1420, 309, 420, 'MR', 304, 6],
  'nissan-fairlady-z-s30-240z-1978-0d9286': ['sports', 4.40, 0.1, 0, 1200, 112, 221, 'FR', 200, 5],
  '2013-jaguar-c-x75-concept-f6abd4': ['sports', 4.65, 0, 3, 1350, 630, 1000, 'M4', 354, 7],
  'mercedes-benz-g-class-g63-amg-fa70ea': ['suv', 4.87, 0.4, 3, 2560, 430, 850, 'F4', 220, 9],
  '1982-mercedes-w201-9b2ea3': ['sedan', 4.42, 0.3, 1, 1150, 90, 172, 'FR', 195, 4],
  'honda-s800-fa6c61': ['sports', 3.34, 0.03, 0, 720, 52, 66, 'FR', 160, 4],
  'ford-mustang-shelby-2012-b60b3a': ['sports', 4.78, 0.4, 2, 1745, 410, 690, 'FR', 280, 6],
  '65-chevy-malibu-170df9': ['sports', 5.03, 0.1, 1, 1450, 224, 488, 'FR', 200, 4],
  'lincoln-continental-mark-v-09587f': ['sedan', 5.85, 0.1, 2, 2200, 119, 455, 'FR', 190, 3],
  'uaz-469-un-e87770': ['suv', 4.03, 0, 0, 1650, 55, 170, 'F4', 115, 4],
  'free-2010-chevrolet-silverado-z71-4x4-2ad964': ['pickup', 5.84, 1, 1, 2400, 235, 454, 'F4', 180, 6],
  'hyundai-ix35-tucson-e239ad': ['suv', 4.41, 1, 0, 1500, 120, 200, 'FF', 190, 6],
  'mitsubishi-lancer-evolution-police-detro-ab29b0': ['police', 4.50, 0.6, 1, 1550, 217, 422, 'F4', 250, 6],
  'triumph-spitfire-mkiii-9c5c1a': ['sports', 3.73, 0.05, 0, 750, 56, 101, 'FR', 155, 4],
  'lamborghini-gallardo-2010-ff0eb2': ['sports', 4.35, 0.1, 3, 1410, 419, 540, 'M4', 325, 6],
  'polski-fiat-fiat-126p-edc1b9': ['sedan', 3.05, 0.02, 0, 600, 18, 39, 'RR', 105, 4],
  'lada-zhiguli-riva-105862': ['sedan', 4.12, 0.02, 0, 1030, 54, 116, 'FR', 150, 5],
  'mersedes-benz-e-class-w212-820387': ['sedan', 4.87, 1, 2, 1700, 200, 350, 'FR', 250, 7],
  'suzuki-esteem-1998-saul-goodman-version-72f366': ['sedan', 4.23, 0.4, 0, 1000, 63, 127, 'FF', 175, 4],
  '1985-chevy-silverado-739e91': ['pickup', 4.83, 0.4, 0, 1800, 120, 373, 'FR', 160, 4],
  '2020-dodge-challenger-srt-super-stock-aa90fb': ['sports', 5.03, 0.3, 2, 2000, 607, 959, 'FR', 270, 8],
  'uaz-452-classic-bukhanochka-7d032b': ['van', 4.36, 0.02, 0, 1850, 55, 170, 'F4', 105, 4],
  'mazda-rx-7-fc3s-akagi-s-white-comet-rema-de2dd3': ['sports', 4.33, 0.2, 1, 1250, 151, 270, 'FR', 240, 5],
  '1987-ferrari-f40-80b0cd': ['sports', 4.36, 0.02, 3, 1100, 352, 577, 'MR', 324, 5],
  'satsuma-gt-datsun-100a-23c953': ['sedan', 3.83, 0.03, 0, 700, 46, 80, 'FF', 150, 4],
  '2008-mazda-furai-6d1939': ['sports', 4.60, 0, 3, 675, 336, 380, 'MR', 300, 6],
  'mclaren-mp4-12c-ultimate-80f19f': ['sports', 4.51, 0.1, 3, 1434, 441, 600, 'MR', 333, 7],
  'subaru-impreza-7fb429': ['sports', 4.34, 0.4, 1, 1260, 206, 352, 'F4', 245, 6],
  'aston-martin-v8-vantage-v600-limitededit-4f2d9b': ['sports', 4.75, 0.02, 3, 1990, 447, 819, 'FR', 322, 6],
  'chrysler-town-country-2005-0ff1d5': ['van', 5.09, 1, 1, 1950, 160, 332, 'FF', 185, 4],
  '2017-honda-civic-si-custom-7cfbf4': ['sedan', 4.52, 0.8, 1, 1310, 152, 260, 'FF', 220, 6],
  'bmw-e34-stance-style-ffe1a3': ['sedan', 4.72, 0.3, 1, 1500, 155, 305, 'FR', 235, 5],
  'hongqi-h9-bbcbdc': ['sedan', 5.14, 0.2, 2, 1950, 185, 380, 'FR', 230, 7],
  '2020-hyundai-santa-fe-tm-380t-htrac-chin-0b21aa': ['suv', 4.77, 1, 1, 1800, 175, 380, 'F4', 205, 8],
  'free-porsche-911-rwb-993-523206': ['sports', 4.40, 0.1, 2, 1400, 300, 450, 'RR', 270, 6],
  '2021-hyundai-encino-ev-51da19': ['sedan', 4.18, 0.8, 1, 1690, 150, 395, 'EF', 167, 1],
  'lamborghini-huracan-f4004e': ['sports', 4.46, 0.15, 3, 1422, 449, 560, 'M4', 325, 7],
  'nissan-240z-rocket-bunny-2e8630': ['sports', 4.25, 0.1, 1, 1100, 200, 300, 'FR', 230, 5],
  'mercedes-benz-190-004b5e': ['sedan', 4.43, 0.3, 1, 1300, 173, 245, 'FR', 250, 5],
  'free-bmw-m3-e30-ac3c70': ['sports', 4.35, 0.2, 1, 1200, 147, 240, 'FR', 235, 5],
  '2021-bmw-m4-competition-d3f07b': ['sports', 4.79, 0.5, 2, 1725, 375, 650, 'FR', 290, 8],
  'porsche-911-597734': ['sports', 4.52, 0.5, 2, 1580, 331, 530, 'RR', 306, 8],
  'free-dodge-challenger-srt-38a1fd': ['sports', 5.03, 0.5, 2, 2000, 527, 881, 'FR', 315, 8],
  '1965-ford-mustang-convertible-05f2a2': ['sports', 4.61, 0.1, 0, 1350, 168, 380, 'FR', 190, 4],
  'day-200-international-pickup-truck-3031d1': ['pickup', 5.3, 0.05, 0, 1700, 70, 300, 'FR', 110, 4],
  '2025-honda-cr-v-1-5-vtec-turbo-cvt-91c667': ['suv', 4.69, 1, 1, 1600, 140, 243, 'FF', 200, 1],
  '2018-audi-pb18-e-tron-concept-thx-1-6k-cf783d': ['sports', 4.53, 0, 3, 1550, 500, 830, 'E4', 300, 1],
  '1975-triumph-tr6-481f41': ['sports', 4.04, 0.05, 0, 1150, 79, 193, 'FR', 175, 4],
  'bollinger-motors-b1-583bbb': ['suv', 3.86, 0.05, 2, 2300, 460, 900, 'E4', 160, 1],
  '2001-toyota-yaris-443fd4': ['sedan', 3.61, 1, 0, 900, 50, 100, 'FF', 155, 5],
  'oldsmobile-280549': ['sedan', 5.4, 0.1, 0, 1800, 130, 400, 'FR', 170, 3],
  '2006-toyota-alphard-6eec19': ['van', 4.80, 0.8, 1, 1900, 206, 336, 'FF', 180, 6],
  'mercedes-benz-300-sl-gullwing-505241': ['sports', 4.52, 0.02, 3, 1300, 160, 275, 'FR', 260, 4],
  'lexus-sc300-1993-2070ca': ['sports', 4.85, 0.4, 1, 1580, 168, 285, 'FR', 230, 5],
  '2022-apollo-project-evo-fd92ce': ['sports', 5.0, 0, 3, 1300, 600, 760, 'MR', 335, 6],
  '1956-chevrolet-bel-air-nomad-efd82e': ['sedan', 5.0, 0.05, 0, 1600, 153, 366, 'FR', 175, 3],
  '2020-hyundai-ix25-2022-hyundai-creta-fa88bb': ['suv', 4.30, 0.6, 0, 1250, 85, 144, 'FF', 175, 6],
  '1986-chevrolet-m1009-d2a462': ['suv', 4.69, 0, 0, 2200, 101, 325, 'F4', 130, 3],
  'chevrolet-colorado-zr2-7dd251': ['pickup', 5.40, 0.8, 1, 2100, 230, 373, 'F4', 180, 8],
  'volkswagen-typ-82-3784a9': ['sedan', 3.74, 0, 0, 725, 18, 67, 'RR', 80, 4],
  '1968-chevrolet-c-10-pickup-056fac': ['pickup', 4.76, 0.2, 0, 1650, 116, 407, 'FR', 160, 3],
  'fictional-supercar-v12-goblin-0a20e4': ['sports', 4.70, 0.02, 3, 1500, 500, 700, 'MR', 330, 7],
  'toyota-gt-apex-trueno-ae86-stock-jdm-552435': ['sports', 4.20, 0.3, 0, 940, 96, 149, 'FR', 200, 5],
  'rayback-mohawk-300followers-special-2c5ea0': ['sports', 4.60, 0.02, 2, 1500, 400, 600, 'FR', 300, 6],
  'toyota-crown-super-deluxe-mild-hybrid-6e357d': ['sedan', 4.82, 0.2, 1, 1550, 147, 280, 'FR', 200, 6],
  'almost-1948-mercury-f9d327': ['sedan', 5.2, 0.03, 0, 1600, 74, 271, 'FR', 140, 3],
  '1955-buick-special-downloadable-1a6d42': ['sedan', 5.15, 0.05, 0, 1700, 140, 380, 'FR', 165, 2],
  'soviet-car-vaz-2103-zhiguli-0afaec': ['sedan', 4.04, 0.02, 0, 1030, 52, 104, 'FR', 150, 4],
  'jeep-kj-renegade-painted-13c4d0': ['suv', 4.50, 0.6, 0, 1850, 157, 319, 'F4', 180, 4],
  'my-range-rover-b93466': ['suv', 4.45, 0.1, 1, 1800, 114, 251, 'F4', 160, 4],
  'triumph-dolomite-sprint-f80961': ['sedan', 4.11, 0.02, 0, 1000, 95, 168, 'FR', 185, 4],
  'chevrolet-camaro-zl1-4b58ae': ['sports', 4.78, 0.5, 2, 1750, 485, 881, 'FR', 318, 10],
  'aston-martin-vulcan-707342': ['sports', 4.81, 0, 3, 1350, 611, 780, 'FR', 322, 6],
  'mclaren-600lt-23d876': ['sports', 4.60, 0.1, 3, 1356, 441, 620, 'MR', 328, 7],
  'oldsmobile-cutlass-supreme-sedan-71-78f76d': ['sedan', 5.30, 0.1, 0, 1700, 175, 475, 'FR', 190, 3],
  'peugeot-3008-4f7c73': ['suv', 4.45, 0.2, 1, 1400, 96, 240, 'FF', 190, 6],
  'nissan-z-proto-db9a5f': ['sports', 4.38, 0.3, 2, 1600, 298, 475, 'FR', 250, 6],
  '2018-bmw-m5-30fa0c': ['sedan', 4.97, 0.6, 2, 1855, 441, 750, 'F4', 305, 8],
  'mercury-grand-marquis-free-0f9e62': ['sedan', 5.38, 1, 0, 1800, 167, 373, 'FR', 195, 4],
  'chevrolet-caprice-station-wagon-1998-ee2fd8': ['sedan', 5.50, 0.3, 0, 2000, 127, 380, 'FR', 190, 4],
  'nissan-skyline-r34-gt-r-ff8fb2': ['sports', 4.60, 0.2, 2, 1540, 206, 392, 'F4', 250, 6],
  'free-1950s-american-postal-van-based-on--10fccc': ['van', 3.6, 0.05, 0, 1250, 56, 180, 'FR', 105, 3],
  'porsche-911-930-turbo-1975-de1ffd': ['sports', 4.29, 0.1, 2, 1140, 191, 343, 'RR', 250, 4],
  'mercedes-maybach-vision-6-8445af': ['sports', 5.70, 0, 3, 2800, 550, 1500, 'E4', 250, 1],
  'plymouth-fury-1958-christine-draft-941b53': ['sedan', 5.30, 0.02, 0, 1700, 216, 461, 'FR', 190, 3],
  '700-follower-special-van-downloadable-6a6c3f': ['van', 4.90, 0.05, 0, 1700, 70, 260, 'FR', 120, 3],
  '1965-ford-mustang-7e93cc': ['sports', 4.61, 0.15, 0, 1300, 168, 380, 'FR', 190, 4],
  '1992-nissan-silvia-s13-6fa8f1': ['sports', 4.47, 0.3, 1, 1200, 151, 274, 'FR', 235, 5],
  '2007-koenigsegg-ccx-no-roof-423b64': ['sports', 4.29, 0.02, 3, 1180, 601, 920, 'MR', 395, 6],
  'mazda-miata-mx-5-na-d51fcd': ['sports', 3.97, 0.6, 0, 960, 85, 136, 'FR', 195, 5],
  'american-muscle-car-35d0e4': ['sports', 4.90, 0.2, 1, 1600, 280, 560, 'FR', 230, 4],
  '1998-toyota-tacoma-pikes-peak-4bce0e': ['sports', 5.16, 0, 2, 1200, 600, 800, 'F4', 230, 6],
  '1962-willys-jeep-pick-up-433946': ['pickup', 4.7, 0.03, 0, 1500, 79, 240, 'F4', 110, 3],
  '1936-cord-812-look-alike-3d-model-982052': ['sedan', 4.95, 0.02, 2, 1700, 93, 265, 'FF', 145, 4],
  'fiat-nuova-500f-0d1548': ['sedan', 2.97, 0.05, 0, 500, 13, 30, 'RR', 95, 4],
  'volvo-pv654-sedan-free-v2-65f8f2': ['sedan', 4.45, 0.02, 1, 1300, 63, 200, 'FR', 120, 3],
  'vaz-2105-bce152': ['sedan', 4.13, 0.02, 0, 995, 47, 92, 'FR', 145, 4],
  'bmw-inspired-1930s-saloon-car-879bf4': ['sedan', 4.6, 0.02, 1, 1300, 37, 100, 'FR', 110, 3],
  'hummer-h3-278c15': ['suv', 4.74, 0.6, 1, 2150, 180, 328, 'F4', 165, 4],
};
// the old stock bodies (and any car a save names that isn't kept): the nearest kept car of the same kind and price
export const STOCK = { 'q-sedan': 'sedan', 'q-compact': 'sedan', 'q-taxi': 'sedan', 'q-suv': 'suv', 'q-sports': 'sports', 'q-police': 'police', truck: 'pickup', van: 'van', delivery: 'van', 'q-ambulance': 'van', 'garbage-truck': 'van', 'q-bus': 'van', 'q-schoolbus': 'van' };

// what a car of this layout, kind and spec needs for the physics (src/carphys.js reads these from the catalogue `ph`)
// old: a car from before driver aids (no ABS, traction or stability control: src/carphys.js). By the year in its title,
// else these, else (left out) by its gearbox and top speed (four gears or fewer and under 200 km/h)
const OLD = { 'mercedes-benz-300-sl': 1, 'american-muscle': 1, '65-chevy': 1, '67-mustang': 1, 'hummer-h3': 0, 'jeep-kj': 0, 'mercury-grand-marquis': 0 };
export function oldOf(id, title) {
  const y = (String(title).match(/\b(19[2-9]\d|20[0-2]\d)\b/) || [])[1]; if (y) return +y < 1990 ? 1 : 0;
  for (const [k, v] of Object.entries(OLD)) if (id.startsWith(k)) return v;
  return undefined;
}
// cars whose fitting (fit.py) named the wrong material Body, the one the game paints: the right one(s) by their own
// names (src/sf.js swaps them as the model loads). Found on the contact sheet (a white truck with red wheel arches)
export const PAINT = { '2015-ford-f150-king-ranch-edition-79ebd5': ['ford_blue', 'beige_ford'], '2019-automobili-pininfarina-battista-e6b0ea': 'untitledPininfarina_Battista_2020Paint_Material1' };
export function physOf(type, kg, kW, Nm, layout, kmh, gears) { // gears: 1 on a combustion car is a CVT
  const ev = layout[0] === 'E';
  return { m: kg, kw: kW, nm: Nm, lay: layout, top: Math.round(kmh / 3.6 * 10) / 10, g: gears || (ev ? 1 : 6) };
}

// a dropped car -> the kept car of the same kind and price tier that shares the most words of its title (the maker, the
// model: an R32 Skyline goes to the R34), everyday cars first. Lengths don't count: the dropped ones' are the fitter's guesses.
const WORD = /[a-z0-9]{3,}/g, NOISE = new Set(['free', 'low', 'poly', 'lowpoly', 'model', 'car', 'cars', 'the', 'version', 'downloadable', 'game', 'prop', 'cop', 'cruiser', 'police', 'taxi', 'custom', 'updated', 'new', 'with']);
const words = n => new Set((n.toLowerCase().match(WORD) || []).filter(w => !NOISE.has(w) && !/^(19|20)\d\d$/.test(w)));
export function remapOf(e, kept) {
  const we = words(e.n); let best = null, bd = 1e9;
  for (const k of kept) {
    if (k.fw === 0) continue;
    let shared = 0; for (const w of words(k.n)) if (we.has(w)) shared++;
    const d = (k.t === e.t ? 0 : 100) + Math.abs((k.tier | 0) - (e.tier | 0)) * 2 - shared * 3 + (1 - k.fw) * 1.5;
    if (d < bd) { bd = d; best = k; }
  }
  return best && best.id;
}

export function applyRoster(cars) {
  const kept = [], gone = [];
  for (const e of cars) {
    const R = ROSTER[e.id]; if (!R) { gone.push(e); continue; }
    const [t, L, fw, tier, kg, kW, Nm, lay, kmh, gears] = R, s = Math.round(L / e.L * 1000) / 1000;
    const r2 = v => Math.round(v * 100) / 100;
    const ph = physOf(t, kg, kW, Nm, lay, kmh, gears), old = oldOf(e.id, e.n); if (old !== undefined) ph.old = old;
    kept.push({ ...e, t, tier: tier ?? e.tier, s, L: r2(e.L * s), W: r2(e.W * s), H: r2(e.H * s), r: r2(e.r * s), fw, ph, v: ph.top, ac: e.ac, ...(PAINT[e.id] ? { pm: PAINT[e.id] } : {}) });
  }
  const remap = {};
  for (const e of gone) remap[e.id] = remapOf({ ...e, L: e.L }, kept);
  const stock = {};
  for (const [name, t] of Object.entries(STOCK)) stock[name] = kept.filter(k => k.t === t && k.fw >= 0.5).map(k => k.id);
  return { kept, gone, remap, stock };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = 'assets/sf/catalog.json', C = JSON.parse(readFileSync(file, 'utf8'));
  const missing = Object.keys(ROSTER).filter(id => !C.cars.some(e => e.id === id) && !(C.remap && C.remap[id] === undefined && false));
  const { kept, gone, remap, stock } = applyRoster(C.cars);
  const old = C.remap || {}; // remaps from an earlier pass point at kept cars still (or follow on)
  for (const [k, v] of Object.entries(old)) if (!remap[k]) remap[k] = ROSTER[v] ? v : remap[v] || v;
  writeFileSync(file, JSON.stringify({ ...C, v: 2, cars: kept, remap, stock }));
  // the credits keep only what still ships
  const credits = 'assets/sf/CREDITS.md';
  if (existsSync(credits)) {
    let md = readFileSync(credits, 'utf8'); const drop = new Set(gone.map(e => e.f));
    md = md.split('\n').filter(l => { const m = l.match(/^\| `([^`]+)`/); return !(m && drop.has(m[1])); }).join('\n');
    md = md.replace(/## Cars \(\d+\)/, `## Cars (${kept.length})`);
    writeFileSync(credits, md);
  }
  console.log(`kept ${kept.length}, dropped ${gone.length}${missing.length ? `, not in the catalogue: ${missing.join(' ')}` : ''}`);
  for (const e of gone) console.log('rm', 'assets/sf/' + e.f);
}

// Old Poway, the civic centre and Poway Road (zones 2, 3, 4 of docs/ZONES.md): what is so here and nowhere else. See docs/TOWNS.md, docs/towns/old-poway.md.
import { DEALERS } from './old-poway/dealers.js'; import { APRONS } from './old-poway/carparks.js';
import { preview } from './old-poway/parts.js';
import { raise } from './old-poway/raise.js';
import { depot } from './old-poway/depot.js';
import { loop } from './old-poway/rail.js';
import { train } from './old-poway/trainrun.js';
import { barn } from './old-poway/barn.js';
import { museumRoom } from './old-poway/museumroom.js';
import { temple, templeGrounds } from './old-poway/temple.js'; import { templeRoom } from './old-poway/templeroom.js'; import { oilChange, otter } from './old-poway/roadlast.js';
import { ipaiHouse, ipaiGrounds } from './old-poway/ipai.js';
import { ipaiRoom } from './old-poway/ipairoom.js';
import { hall, bandstand, plaza, museum, parking, nelson, porter, pottery, walks, market } from './old-poway/green.js';
import { mercantile, rowN, rowS, packing, clinic, lot } from './old-poway/midland.js';
import { libraryRoom } from './old-poway/libraryroom.js';
import { canopy } from './old-poway/librarycourt.js';
import { library, sheriff, pool, courts } from './old-poway/civic.js';
import { libraryGarden } from './old-poway/librarygarden.js';
import { cityHall } from './old-poway/cityhall.js';
import { court } from './old-poway/citycourt.js';
import { councilRoom } from './old-poway/councilroom.js';
import { officesRoom } from './old-poway/cityoffices.js';
import { commCenter } from './old-poway/commcenter.js';
import { ballroom } from './old-poway/ballroom.js';
import { commLobby, mirrorRoom } from './old-poway/commrooms.js';
import { cinemaRoom, DUG as CINEMA } from './old-poway/cinema.js';
import { sheriffRoom } from './old-poway/sheriffroom.js';
import { fire } from './old-poway/firestation.js';
import { bayRoom } from './old-poway/firebay.js';
import { lobbyRoom } from './old-poway/firelobby.js';
import { postOffice } from './old-poway/postoffice.js';
import { postRoom } from './old-poway/postroom.js';
import { insides } from './ring/inside.js';
import { beds } from './old-poway/beds.js';
import { atLibrary, atCityHall, atSheriff, atFire } from './old-poway/people.js';
import { west, westB, westLot, yard, station, teller, village, town, star, bucks, auto } from './old-poway/roadside.js';
import { motorWorks, cottages } from './old-poway/midnorth.js'; import { fellowship, chapel, cornerHall } from './old-poway/midchurch.js'; import * as SIDE from './old-poway/sidechurch.js'; import * as WEND from './old-poway/roadwest.js'; import * as WMID from './old-poway/roadmid.js'; import * as BEND from './old-poway/roadbend.js'; import * as VILL from './old-poway/roadvillage.js'; import * as CORE from './old-poway/roadcore.js'; import * as EAST from './old-poway/roadeast.js'; import * as END from './old-poway/roadend.js'; import * as CREEK from './old-poway/roadcreek.js'; import * as NORTH from './old-poway/roadnorth.js';
import { skip, look, plan, plants, CLEAR, STAND, LOTS, oldTown, SPOTS } from './old-poway/rules.js';
import { field, totLot, dogPark, southWalks } from './old-poway/ballparks.js';
import { playground, picnic, hoops, parkWalks, parkWells } from './old-poway/parkgrounds.js';
import { creekCourt, creekGate, creekBeds, creekCorner } from './old-poway/plaza.js';
import { paint } from './old-poway/worn.js';
import { signs, signsRow } from './old-poway/signs.js';
import { duff } from './old-poway/planting.js';
import { skatePark, skateHouses, SLAB, DUG as BOWLS } from './old-poway/skatepark.js'; // the community park's skate park
import { swimCenter, DUG as POOL, DRY as NOPOOL, GROUND as POOLSIDE } from './old-poway/swimcenter.js';
import { houseTown } from './tracts.js';
import * as MAIN from './city/old-poway.js'; // the old main streets of La Mesa, Lemon Grove, El Cajon and Lakeside, built from the same kit
let HUB = {}; import('./index.js').then(m => HUB = m); /* (it imports this file: asked for later, or neither could be loaded first) */ const dug = () => preview() || !!HUB.townDug; // the game can go down into ground of a town's own (its `dug`): without that a bowl would lie buried under the lawn
const place = (id, x, z, r, fn, near, main, rooms) => ({ id, x, z, r, near: r + 25, build: C => raise(C, id, [fn].flat(), { near, main, rooms }) });
const PLACES = [{ id: 'depot', x: -126.2, z: -1074.7, r: 260, near: 330, build: C => raise(C, 'depot', [P => depot(P, 0, 0)], {}) },
    { id: 'barn', x: -132.5, z: -1178, r: 300, near: 360, build: C => raise(C, 'barn', [barn], { near: 60 }) },
    { id: 'loop', x: -185, z: -1128, r: 240, near: 300, build: C => raise(C, 'loop', [loop], { near: 125, main: 400 }) },
    { id: 'train', x: -185, z: -1128, r: 280, near: 330, build: train },
    { id: 'hall', x: -150, z: -1126, r: 420, near: 440, build: C => raise(C, 'hall', [hall, porter, nelson, pottery], { near: 60, main: 170 }) },
    { id: 'green', x: -180, z: -1112, r: 260, near: 300, build: C => raise(C, 'green', [bandstand, plaza, walks], { near: 85, main: 260 }) },
    { id: 'museum', x: -187, z: -1064, r: 420, near: 440, build: C => raise(C, 'museum', [museum, parking, (P, C) => insides(C, [museumRoom(C.museum.y, C.museum.mass)])], { near: 60, main: 180 }) },
    { id: 'market', x: -117, z: -1080, r: 260, near: 300, build: C => raise(C, 'market', [market], { near: 100, main: 260 }) },
    { id: 'signs', x: -126, z: -1105, r: 260, near: 300, build: C => raise(C, 'signs', [signs, P => duff(P, -256, -108, -1240, -1028)], { near: 95, main: 250 }) }, // what is written up about the park and on Midland Road, each with a sheet of pictures of its own
    { id: 'signs-row', x: -92, z: -975, r: 260, near: 300, build: C => raise(C, 'signs-row', [signsRow], { near: 80, main: 240 }) },
    { id: 'mercantile', x: -84, z: -1005, r: 420, near: 440, build: C => raise(C, 'mercantile', [mercantile], { near: 60, main: 180 }) },
    { id: 'row-n', x: -85, z: -969, r: 420, near: 440, build: C => raise(C, 'row-n', [rowN], { near: 55, main: 170 }) },
    { id: 'row-s', x: -92, z: -912, r: 420, near: 440, build: C => raise(C, 'row-s', [rowS], { near: 55, main: 170 }) },
    { id: 'packing', x: -58, z: -894, r: 480, near: 500, build: C => raise(C, 'packing', [packing], { near: 75, main: 200 }) },
    { id: 'clinic', x: -82, z: -1185, r: 420, near: 440, build: C => raise(C, 'clinic', [clinic], { near: 70, main: 190 }) },
    { id: 'motor-works', x: -151, z: -1308, r: 420, near: 440, build: C => raise(C, 'motor-works', [motorWorks], { near: 60, main: 180 }) },
    { id: 'fellowship', x: -168, z: -134, r: 420, near: 440, build: C => raise(C, 'fellowship', [fellowship], { near: 70, main: 200 }) }, { id: 'chapel', x: -65, z: -142, r: 420, near: 440, build: C => raise(C, 'chapel', [chapel], { near: 65, main: 190 }) }, { id: 'corner-hall', x: -142, z: -339, r: 420, near: 440, build: C => raise(C, 'corner-hall', [cornerHall], { near: 60, main: 180 }) },
    { id: 'lantern-chapel', x: -491, z: -32, r: 420, near: 440, build: C => raise(C, 'lantern-chapel', [SIDE.lanternChapel], { near: 60, main: 180 }) }, { id: 'quail-school', x: -37, z: -86, r: 420, near: 440, build: C => raise(C, 'quail-school', [SIDE.quailSchool], { near: 60, main: 180 }) }, { id: 'canyon-light', x: 1046, z: 199, r: 420, near: 440, build: C => raise(C, 'canyon-light', [SIDE.canyonLight], { near: 70, main: 200 }) }, { id: 'hill-grace', x: 1137, z: 475, r: 420, near: 440, build: C => raise(C, 'hill-grace', [SIDE.hillGrace], { near: 60, main: 180 }) }, { id: 'open-door', x: 1343, z: 454, r: 420, near: 440, build: C => raise(C, 'open-door', [SIDE.openDoor], { near: 65, main: 190 }) },
    { id: 'cottages', x: -73, z: -1287, r: 420, near: 440, build: C => raise(C, 'cottages', [cottages], { near: 65, main: 190 }) },
    { id: 'lot', x: -74, z: -1082, r: 220, near: 260, build: C => raise(C, 'lot', [lot], { near: 80, main: 220 }) },
    place('library-garden', -1008, 412, 400, [libraryGarden], 60, 190), place('library', -1013, 445, 480, [library, P => beds(P, 'library'), atLibrary, (P, C) => { canopy(C); libraryRoom(C, C.libraryFloor, C.libraryMass); }], 70, 210), place('sheriff', -1050, 535, 460, [sheriff, P => beds(P, 'sheriff'), atSheriff, (P, C) => insides(C, [sheriffRoom(C.sheriffFloor, C.sheriffMass)])], 70, 200), place('city-hall', -700, 655, 460, [cityHall, court, P => beds(P, 'city-hall'), atCityHall, (P, C) => insides(C, [councilRoom(C.councilFloor, C.councilMass), officesRoom(C.officeFloor, C.officeMass)])], 70, 200), place('fire', -588, 630, 440, [fire, atFire, (P, C) => insides(C, [bayRoom(C.fire.bays, C.fire.bayMass), lobbyRoom(C.fire.lobby, C.fire.lobbyMass)])], 70, 190),
    place('centre', -1226, 714, 440, [commCenter, P => beds(P, 'centre'), (P, C) => insides(C, [commLobby(C.commFloor, C.commFront), ballroom(C.commFloor, C.commHall), mirrorRoom(C.commFloor, C.commWest)])], 75, 200), place('pool', -1300, 762, 400, P => dug() ? swimCenter(P) : pool(P), 80, 200), place('courts', -1262, 646, 300, courts, 80, 300), place('skate', -1136, 545, 400, P => dug() && skatePark(P), 75, 200), place('playground', -1331, 620, 380, playground, 48, 170), place('picnic', -1286, 582, 380, picnic, 40, 160), place('hoops', -1327.5, 578, 380, hoops, 40, 160), place('park-walks', -1318, 612, 340, parkWalks, 70, 200), place('park-wells', -1200, 645, 340, parkWells, 90, 240), place('field-west', -1300, 836, 420, P => field(P, 0), 95, 230), place('field-east', -1190, 850, 420, P => field(P, 1), 95, 230), place('tot-lot', -1178, 781, 380, totLot, 45, 170), place('dog-park', -1292, 912, 360, dogPark, 75, 200), place('south-walks', -1240, 880, 340, southWalks, 130, 260), place('skate-houses', -1160, 566, 420, skateHouses, 60, 180),
    // Poway Road, west to east
    place('west', -2998, 911, 460, west, 60, 190, 30), place('west-b', -2940, 925, 460, westB, 65, 190), place('west-signs', -2985, 960, 420, westLot, 90, 420), place('yard', -2828, 846, 460, yard, 60, 190), place('village', -2895, 1003, 460, village, 60, 190),
    place('plaza', -2697, 800, 480, WEND.plaza, 60, 190), place('plaza-lot', -2690, 850, 420, WEND.plazaLot, 90, 320), place('south-box', -2766, 990, 460, WEND.southBox, 60, 190), place('south-row', -2722, 1018, 440, WEND.southRow, 60, 190), place('south-big', -2652, 1024, 480, WEND.southBig, 60, 190), place('south-lot', -2690, 960, 420, WEND.southLot, 90, 320),
    place('trattoria', -3090, 999, 440, WEND.trattoria, 60, 190), place('creek-bar', -2926, 1041, 440, WEND.creekBar, 60, 190), place('barre', -2977, 1015, 440, WEND.corner, 60, 190), place('clinic-court', -2852, 970, 440, WEND.clinicCourt, 60, 190), place('coffee', -2865, 897, 440, WEND.coffee, 60, 190), place('savings', -2819, 882, 440, WEND.savings, 60, 190), place('honeycomb', -2760, 947, 440, WEND.honeycomb, 60, 190),
    place('minimart', -2606, 865, 440, WEND.minimart, 60, 190), place('bottle', -2612, 1078, 440, WEND.bottleShop, 60, 190), place('creek-yards', -2785, 1050, 460, WEND.creekYards, 60, 190),
    place('corner-north', -2538, 842, 460, WMID.cornerNorth, 60, 190), place('quail-offices', -2517, 779, 440, WMID.offices, 60, 190), place('taco', -2503, 876, 440, WMID.taco, 60, 190), place('inn', -2443, 818, 460, WMID.inn, 65, 190), place('ridgeline', -2405, 856, 440, WMID.ridgeline, 60, 190),
    place('repair-row', -2355, 822, 440, WMID.repair, 60, 190), place('chicken', -2308, 805, 440, WMID.chicken, 60, 190), place('carlot', -2260, 776, 440, WMID.carlot, 65, 190), place('corner-south', -2541, 974, 460, WMID.cornerSouth, 65, 190), place('shakes', -2481, 945, 440, WMID.shakes, 60, 190),
    place('boot-vet', -2443, 932, 440, WMID.bootVet, 60, 190), place('pawn-row', -2410, 944, 440, WMID.pawnRow, 60, 190), place('steak', -2352, 916, 440, WMID.oilSteak, 65, 190), place('tile-row', -2295, 893, 440, WMID.tileRow, 60, 190), place('mid-lot', -2430, 888, 420, WMID.midLot, 90, 320),
    place('bend-cafe', -2160, 695, 440, BEND.bendCafe, 60, 190), place('tread', -2118, 740, 440, BEND.tread, 60, 190), place('gate-south', -2147, 591, 460, BEND.gateSouth, 75, 200), place('gate-mid', -2147, 504, 460, BEND.gateMid, 75, 200), place('gate-north', -2077, 425, 480, BEND.gateNorth, 90, 210), place('gate-pads', -2032, 575, 440, BEND.gatePads, 65, 190),
    place('peppers', -2046, 710, 460, BEND.peppers, 65, 190), place('kettle', -2020, 664, 440, BEND.kettle, 60, 190), place('ancla', -1977, 632, 440, BEND.ancla, 60, 190), place('bank-east', -1967, 503, 440, BEND.bankEast, 55, 190), place('plate', -1915, 592, 440, BEND.plate, 60, 190), place('dealer', -1895, 408, 460, BEND.dealer, 75, 200),
    place('encina', -1858, 524, 440, BEND.encina, 60, 190), place('parkview', -1806, 475, 440, BEND.parkview, 60, 190), place('pronto', -1706, 424, 440, BEND.pronto, 60, 190), place('bend-lot', -1990, 540, 460, BEND.bendLot, 180, 420),
    place('village-west', -1624, 402, 460, VILL.villageWest, 60, 200), place('village-east', -1545, 403, 460, VILL.villageEast, 60, 200), place('village-plaza', -1587, 406, 300, VILL.plaza, 30, 130), place('north-fork', -1400, 420, 440, VILL.northFork, 60, 190), place('clinic-row', -1314, 336, 450, VILL.clinicRow, 65, 200), place('tile-court', -1200, 428, 440, VILL.tileCourt, 60, 190),
    place('ipai', -1868, 680, 420, [ipaiHouse, ...ipaiGrounds, (P, C) => insides(C, [ipaiRoom(C.ipai.y, C.ipai.mass)])], 60, 170), // the Interpretive Center on its knoll
    place('temple', -2883, 1156, 420, [temple, templeGrounds, (P, C) => insides(C, [templeRoom(C.temple.y, C.temple.mass)])], 60, 190, 1), place('oil-change', -494, 634, 440, oilChange, 60, 190), place('otter', -2124, 664, 440, otter, 60, 190), place('paloma', -1132, 420, 440, VILL.paloma, 60, 190), place('buckaroo', -1080, 334, 420, VILL.buckaroo, 50, 170), place('dance-court', -1016, 328, 450, VILL.danceCourt, 65, 190), place('preschool', -962, 330, 440, VILL.preschool, 60, 190), place('sundown', -880, 428, 440, VILL.sundown, 60, 190), place('climb', -838, 452, 440, VILL.climb, 55, 180), place('espresso', -842, 340, 420, VILL.espresso, 55, 170), place('village-lot', -1100, 380, 420, VILL.villageLot, 380, 420),
    place('live-oak', -762, 287, 460, CORE.liveOak, 70, 200), place('long-box', -700, 327, 460, CORE.longBox, 75, 200), place('end-on', -612, 306, 460, CORE.endOn, 80, 200), place('drug-corner', -581, 333, 440, CORE.drugCorner, 55, 180), place('south-west', -586, 452, 440, CORE.southWest, 65, 190), place('credit-union', -495, 363, 420, CORE.creditUnion, 50, 170), place('lupe', -490, 443, 440, CORE.lupe, 55, 180), place('pet-depot', -480, 248, 440, CORE.petDepot, 60, 180), place('hardware', -426, 236, 470, CORE.hardware, 80, 200), place('seven-up', -367, 259, 450, CORE.sevenUp, 60, 190), place('west-side', -326, 297, 450, CORE.westSide, 60, 190), place('nine-shops', -292, 307, 450, CORE.nineShops, 60, 190), place('barn-grocer', -243, 295, 460, CORE.barnGrocer, 70, 200), place('pads-north', -318, 368, 430, CORE.padsNorth, 50, 180), place('banks-south', -402, 431, 430, CORE.banksSouth, 65, 180), place('wraps', -370, 498, 420, CORE.wraps, 55, 170), place('core-lot', -520, 370, 420, CORE.coreLot, 400, 430),
    place('golden-valley', -226, 458, 470, EAST.goldenValley, 80, 200), place('post-office', -217, 226, 440, [postOffice, (P, C) => insides(C, [postRoom(C.post.y, C.post.mass)])], 65, 180), place('midland-fuel', -197, 358, 430, EAST.midlandFuel, 55, 180), place('dentist-bank', -123, 368, 420, EAST.dentistBank, 50, 170), place('two-places', -85, 367, 420, EAST.twoPlaces, 45, 160), place('big-row', -42, 223, 480, EAST.bigRow, 105, 220), place('sheep-row', 14, 340, 450, EAST.sheepRow, 65, 190), place('red-mesa', -96, 478, 450, EAST.redMesa, 70, 190), place('valley-oak', -3, 488, 450, EAST.valleyOak, 65, 190), place('wide-canyon', 188, 486, 450, EAST.wideCanyon, 70, 190), place('rosa-row', 69, 435, 420, EAST.rosaRow, 50, 170), place('homestead', 142, 229, 480, EAST.homestead, 105, 220), place('east-lot', -40, 370, 420, EAST.eastLot, 330, 420),
    place('bumper', 319, 374, 420, END.bumper, 50, 170), place('tidewater', 382, 362, 430, END.tidewater, 55, 180), place('crossroads', 541, 354, 450, END.crossroads, 70, 190), place('six-string', 713, 370, 430, END.sixString, 50, 170), place('short-stack', 735, 340, 460, END.shortStack, 80, 200), place('silver-ridge', 836, 341, 450, END.silverRidge, 65, 190), place('spoke', 964, 345, 430, END.spoke, 60, 180), place('iron-pony', 998, 335, 430, END.ironPony, 55, 180), place('attic', 960, 460, 440, END.attic, 65, 190), place('attic-rows', 1045, 295, 420, END.atticRows, 85, 190), place('last-chance', 1077, 376, 430, END.lastChance, 50, 180), place('big-sky', 282, 470, 450, END.bigSky, 60, 190), place('sycamore', 372, 446, 440, END.sycamore, 55, 180), place('scrap-yard', 412, 453, 420, END.scrapYard, 55, 170), place('twin-shops', 512, 452, 440, END.twinShops, 75, 190), place('back-shops', 541, 510, 420, END.backShops, 105, 190), place('mid-shops', 598, 453, 430, END.midShops, 60, 180), place('last-mile', 669, 443, 430, END.lastMile, 55, 180), place('roo-row', 766, 447, 430, END.rooRow, 65, 180), place('suds-own', 860, 449, 430, END.sudsOwn, 55, 180), place('heavy-things', 1072, 460, 440, END.heavyThings, 95, 200), place('trades', 1162, 358, 430, END.trades, 85, 190), place('end-lot', 700, 410, 420, END.endLot, 500, 590),
    place('big-stores', -642, 540, 470, CREEK.bigStores, 110, 220), place('lantern-row', -497, 545, 440, CREEK.lanternRow, 65, 180), place('starlight', -435, 590, 480, [CREEK.starlight, (P, C) => insides(C, [cinemaRoom(C.cinemaFloor, C.cinemaMass)])], 75, 200), place('food-court', -382, 565, 450, CREEK.foodCourt, 65, 190), place('creek-row', -290, 538, 460, CREEK.creekRow, 85, 200), place('creek-stage', -343, 574, 380, CREEK.stage, 55, 150), place('creek-lot', -480, 515, 420, CREEK.creekLot, 270, 360), place('creek-court', -350, 553, 380, creekCourt, 48, 170), place('creek-gate', -350, 424, 380, creekGate, 48, 170), place('creek-beds', -430, 505, 400, creekBeds, 62, 200), place('creek-corner', -508, 421, 340, creekCorner, 36, 150), place('lone-oak', -2542, 1100, 430, CREEK.loneOak, 65, 180),
    // Community Road, north of Poway Road
    place('big-valley', -276, 101, 520, NORTH.bigValley, 130, 260), place('paddle', -492, 51, 430, NORTH.paddle, 60, 180), place('long-walk', -455, 17, 450, NORTH.longWalk, 75, 190), place('north-lot', -420, 100, 400, NORTH.northLot, 200, 330),
    place('teller', -2636, 873, 440, teller, 60, 190), place('station', -2615, 935, 440, station, 65, 190), place('town', -714, 463, 480, town, 65, 200), place('star', -658, 336, 460, star, 60, 190), place('bucks', -384, 365, 420, bucks, 60, 190), place('auto', -122, 305, 440, auto, 65, 190)];
// several places at once, for the drawing tools only
const together = (id, x, z, ids) => ({ id: id + '-all', x, z, r: 900, build(C) { for (const p of PLACES.filter(p => ids.includes(p.id))) { const group = new C.THREE.Group(); group.position.set(p.x - x, 0, p.z - z); C.group.add(group); const it = p.build({ ...C, group, x: p.x, z: p.z, all: true }); if (it && it.next) while (!it.next().done); } } });
// the houses between: the first tracts north of the shops (1957 to 1968), the streets behind Poway Road (1960 to 1978), the west end's (1964 to 1982). Not the old town's cottages, nor anything on ground built on by hand
const on = (q, x, z) => { let c = false; for (let i = 0, n = q.length, j = n - 2; i < n; j = i, i += 2) if (q[i + 1] > z !== q[j + 1] > z && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
const HOUSES = houseTown({ span: (x, z) => x < -900 ? [1964, 1982] : z < -100 ? [1957, 1968] : [1960, 1978], mine: (x, z) => !oldTown(x, z) && !MAIN.onMain(x, z) && !STAND.some(q => on(q, x, z)) });
const AREA = [[-900, -1700, 600, -100], [-3200, -600, -900, 1000], [-900, -100, 1000, 1200]];
export default {
  id: 'old-poway', ...HOUSES,
  boxes: [...AREA, ...SPOTS.filter(s => !AREA.some(b => s[0] >= b[0] && s[2] < b[2] && s[1] >= b[1] && s[3] < b[3])), ...MAIN.BOXES],
  regions: ['old-poway', 'town-center', 'civic-center'],
  look: (o, S) => MAIN.onMain(o.x, o.z) ? undefined : look(o, S), plan: (P, o, S) => MAIN.onMain(o.x, o.z) ? P : plan(P, o, S), skip: (f, x, z) => MAIN.skip(f, x, z) || skip(f, x, z),
  plants: (add, U) => { plants(add, U); MAIN.plants(add); }, paint,
  dug: [BOWLS, POOL, CINEMA], dry: NOPOOL, clear: [...CLEAR, SLAB.flat(), ...POOLSIDE, ...MAIN.STANDS], stand: [...STAND, ...APRONS, ...MAIN.STANDS], lots: LOTS, dealers: DEALERS, // (stand: the game's car parks lay no stall there; lots: car parks the map lacks. Both asked for in the notes, harmless until then)
  places: [...PLACES, ...MAIN.PLACES, ...(preview() ? [together('midland', -84, -960, ['mercantile', 'row-n', 'row-s', 'packing', 'market', 'signs-row']), together('park', -165, -1100, ['depot', 'barn', 'loop', 'train', 'hall', 'green', 'museum', 'market', 'signs']), together('road', -658, 380, ['town', 'star', 'bucks', 'auto']), together('west', -2850, 930, ['west', 'west-b', 'west-signs', 'yard', 'village', 'teller', 'station']), together('civic', -1000, 500, ['library-garden', 'library', 'sheriff', 'city-hall', 'fire', 'centre', 'pool', 'courts'])] : [])],
};

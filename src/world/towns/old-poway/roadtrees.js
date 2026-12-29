// The trees of Poway Road's shopping centres, off the aerial: every dark crown over about four metres, west to east. [kind, x, z, half its width, 1: it stands in a planter in the car park (roadwest.js planters() draws that)]
// (kinds after the city's manual for this road: plane, sweetgum, fern pine, crape myrtle; along the creek what grows by itself: oak, arroyo willow, gum, cottonwood)
export const ROADTREES = [
  // round the trattoria, and the bank of Garden Road
  ['eucalyptus', -3118.4, 983.8, 5.4], ['oak', -3110.8, 1011.6, 6], ['oldpepper', -3116.4, 1027.8, 7], ['schinus', -3042.6, 987.2, 5],
  // before the west centre and the corner of the old village
  ['fernpine', -3006.4, 950, 3], ['pistache', -2949.4, 913.8, 3.4], ['plane', -2948.6, 940, 4.6], ['plane', -3000.4, 1004.4, 3.6], ['pistache', -2946.4, 1023.8, 3.4], ['crape', -2921.6, 988.8, 2.4], ['crape', -2952.6, 980.6, 2.4], ['oak', -2965.6, 1037.4, 4.6], ['sweetgum', -2941.6, 961, 3], ['oak', -2938.6, 1059.2, 4], ['oak', -2928.4, 1060.4, 3.6], ['schinus', -2917.8, 1060.8, 3.8],
  // Old Coach Plaza: in the car park, by the bank, along the walk
  ['fernpine', -2718, 867.8, 3.2, 1], ['fernpine', -2742, 868.4, 2.6, 1], ['pistache', -2700.6, 849.4, 2.6, 1], ['pistache', -2766.4, 845.4, 2.6, 1], ['crape', -2664.8, 851, 2.2, 1], ['plane', -2664.6, 880.4, 5.4], ['pine', -2642.6, 843, 3.8, 1], ['pine', -2594.4, 844, 4.2], ['plane', -2603.6, 828.8, 4, 1], ['fernpine', -2595.6, 820.6, 3.2], ['sweetgum', -2595.2, 880.2, 2.6],
  ['schinus', -2740.6, 889, 3.2], ['crape', -2724.4, 888.2, 2.2], ['crape', -2706.8, 887.8, 2.4], ['sweetgum', -2690.2, 887.4, 2.6], ['schinus', -2780.6, 894.4, 3.2], ['oak', -2792, 896.2, 3.2], ['oldpepper', -2824.6, 901.2, 5], ['oak', -2850, 900.4, 4],
  // Southgate: a row by the walk, a few among the cars
  ['oak', -2748.2, 925.2, 3.6], ['plane', -2727, 924.6, 4.2], ['crape', -2709.6, 923.6, 2.3], ['plane', -2694.6, 924.4, 4.6], ['sweetgum', -2673.8, 923.8, 2.6], ['fernpine', -2659, 922.8, 2.8], ['pistache', -2649.4, 979.8, 3.2, 1], ['fernpine', -2726.8, 985.8, 2.8, 1], ['pistache', -2690.4, 951.6, 2.6, 1], ['crape', -2664.4, 948.2, 2.2, 1], ['fernpine', -2714.2, 951, 2.4, 1],
  // the creek between Southgate and the motel
  ['cottonwood', -2797.6, 944.6, 6.4], ['oak', -2804.8, 959.4, 7], ['eucalyptus', -2816.4, 955.6, 5.4], ['arroyo', -2809.2, 971.6, 4], ['oak', -2822.4, 973, 5], ['cottonwood', -2827.4, 984.4, 5.6], ['arroyo', -2833.6, 990.6, 4], ['oak', -2841.4, 998.4, 6], ['eucalyptus', -2846.8, 1010.6, 5], ['arroyo', -2850.6, 1021.4, 4], ['oak', -2779, 953, 4.2],
  // behind the big shop and by the bottle shop
  ['schinus', -2627.6, 1059, 5.4], ['eucalyptus', -2645.8, 1060.4, 4.4], ['oak', -2624, 1092.4, 4], ['oak', -2787.6, 1088.6, 5.6],
  // east of Pomerado Road, north: the offices, the motel's garden, the walk before the pumps
  ['pistache', -2545, 791.5, 2.8], ['pine', -2500, 808, 4.6], ['oak', -2506.4, 820.4, 5], ['eucalyptus', -2457.4, 797, 5.2], ['oldpepper', -2471.6, 830.4, 6.4], ['oak', -2491.6, 842.4, 4.8], ['sweetgum', -2480.4, 848.6, 3.4], ['pistache', -2491, 784, 3], ['schinus', -2429, 879.2, 3.8], ['crape', -2439.4, 881.4, 2.4], ['sweetgum', -2553.8, 879.6, 2.4], ['fernpine', -2475.6, 858.2, 2.8], ['crape', -2475.8, 879.4, 2.4], ['palm_queen', -2462, 858, 2.6], ['palm_queen', -2461.4, 875.2, 2.6],
  // south
  ['plane', -2478.4, 918.6, 3.8], ['oak', -2467.4, 922, 3.4], ['crape', -2555.6, 964, 2], ['fernpine', -2513, 969, 2.4], ['schinus', -2496.4, 995.4, 3.2], ['schinus', -2473, 994.6, 3.2], ['pistache', -2423.6, 958, 2.8], ['oak', -2395.4, 953, 4.4], ['plane', -2388.6, 924.6, 4.6], ['schinus', -2383.6, 907.4, 3.8], ['oak', -2554.6, 1057, 5], ['camphor', -2515.6, 1057, 4.4],
  ['oak', -2368.6, 917.4, 5.2], ['plane', -2360.6, 895.4, 4.2], ['oak', -2332.6, 881.6, 4.4], ['schinus', -2364.6, 859.4, 4.4], ['oldpepper', -2334.4, 845.4, 5], ['crape', -2312.4, 827.6, 2.4], ['oak', -2332.4, 766.6, 4.6], ['eucalyptus', -2284.6, 764.4, 5], ['fernpine', -2302.4, 877.6, 2.4], ['pistache', -2311.4, 921.6, 2.8], ['oak', -2261, 827, 4.4], ['schinus', -2224.4, 817.4, 3.6], ['fernpine', -2275.4, 879.4, 3.4]];

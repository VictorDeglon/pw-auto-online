// Buildings the map has no outline of, traced off the public aerial (USGS NAIP) at a quarter of a metre: corners in metres, the outside on your right as you go round.
const mid = p => [Math.round(p.reduce((s, q) => s + q[0], 0) / p.length * 10) / 10, Math.round(p.reduce((s, q) => s + q[1], 0) / p.length * 10) / 10], of = poly => ({ mid: mid(poly), poly });
export default {
  // Pomerado Road and Scripps Poway Parkway, the south-west corner (parkway.js)
  lineLong: of([[-2423.5, 2855], [-2478, 2866.5], [-2473.5, 2880.5], [-2470.5, 2879.6], [-2468, 2884.5], [-2433, 2878], [-2426.8, 2898], [-2420, 2896], [-2406.5, 2934.5], [-2400, 2932.5], [-2399.5, 2937.5], [-2386.5, 2932], [-2393.8, 2907], [-2401, 2872], [-2405.5, 2870], [-2409.5, 2863]]),
  lineWest: of([[-2549.5, 2829.8], [-2571, 2834.8], [-2561.7, 2869], [-2539.5, 2864], [-2541, 2852], [-2546, 2840.5]]),
  lineCafe: of([[-2443.2, 2818.3], [-2466.6, 2823.8], [-2462.8, 2836.8], [-2439, 2830.5]]),
  lineMart: of([[-2386.5, 2798.5], [-2407.5, 2805], [-2404, 2817], [-2383, 2810.5]]),
  lineEast: of([[-2329.3, 2926.8], [-2339.5, 2929.8], [-2341, 2931], [-2363.3, 2937], [-2358, 2950.5], [-2326, 2945.5], [-2328, 2938.5], [-2326.2, 2936.3]]),
};

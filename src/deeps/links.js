// Deepseam — the Deeps' shared layout: the world seed, and the tunnels that join regions.
//
// A tunnel that crosses a region seam is listed in BOTH regions' shapes (same points, same
// seed), so each side's field computes the identical surface at the seam and the two meshes
// meet without a crack. Keep other shapes 12 m+ away from a seam.
//
// Map (x east, z south; y up; 1 unit = 1 m). Bram's Flooded Tunnel is at the origin.
//
//                       N (-z)
//          [Drowned Shafts]        [castle on the north cliff]
//     Bram's cave -- East Crack --> GREAT CAVERN (x 60..380) -- East Gallery --> HOLLOWDEEP MINE
//                                  /                          \
//              SW Crawl --> GLOWCAP GROTTO           SE Stair --> BARROW OF THE FIRST DIGGERS
//                       S (+z)

export const WORLD_SEED = 7331;

/** S-bend from the Flooded Tunnel's east wall gap (z -1.6..0.6) down into the Great Cavern. */
export const EAST_CRACK = {
  kind: 'tunnel', id: 'east_crack', seed: 3, h: 3.6, w: 2.4, rough: 0.8,
  pts: [
    [8.6, -0.5, 0, 2.2], [15, -0.7, -0.2, 2.3], [21, 3.2, -0.8, 2.6], [26.5, 8.2, -1.8, 2.8],
    [33.5, 9.2, -3, 3], [40, 4.5, -4.4, 3], [44.5, -2.5, -5.8, 3.2], [51, -6, -7, 3.4],
    [59, -5, -7.8, 4.2], [68, -2, -8.2, 6],
  ],
};

/** Great Cavern east rim -> the Hollowdeep timber mine (seam at x = 396). */
export const EAST_GALLERY = {
  kind: 'tunnel', id: 'east_gallery', seed: 5, h: 3.8, w: 3.4, rough: 0.6,
  pts: [[352, 28, -10.5, 6], [366, 26, -11, 4], [376, 33, -11.6, 3.4], [386, 38, -12.2, 3.2], [396, 34, -12.8, 3.2], [406, 27, -13.4, 3.2], [416, 29, -14, 3.6]],
};

/** Great Cavern south-west -> the Glowcap Grotto (seam at z = 150). */
export const SW_CRAWL = {
  kind: 'tunnel', id: 'sw_crawl', seed: 7, h: 3.2, w: 2.8, rough: 1,
  pts: [[104, 112, -9, 5], [98, 124, -9.6, 3.2], [106, 134, -10.4, 2.8], [100, 144, -11.2, 2.6], [94, 150, -11.8, 2.6], [97, 160, -12.4, 2.8], [92, 170, -13, 3.4]],
};

/** Great Cavern south-east -> the Barrow (seam at z = 150). */
export const SE_STAIR = {
  kind: 'tunnel', id: 'se_stair', seed: 9, h: 3.6, w: 3.2, rough: 0.7,
  pts: [[292, 104, -13, 6], [296, 118, -14.5, 3.6], [287, 130, -16.5, 3.2], [295, 141, -18.5, 3.2], [299, 150, -20, 3.2], [292, 160, -21.5, 3.2], [296, 172, -23, 4]],
};

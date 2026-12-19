export const BASE_W = 640;
export const BASE_H = 360;
export const HORIZON_RATIO = 0.43;
export const CAM_HEIGHT = 3.0;
export const FAR_DIST = 230;
export const BOAT_DZ = 4.8;
export const BOAT_CAM_LAT = 0.975;
export const BEND_K = 0.0062;

export interface Viewport {
  width: number;
  height: number;
  centerX: number;
  horizonY: number;
  waterTop: number;
  focal: number;
}

export function createViewport(width: number, height: number): Viewport {
  const horizonY = Math.round(height * HORIZON_RATIO);
  return {
    width,
    height,
    centerX: width / 2,
    horizonY,
    waterTop: horizonY + 3,
    focal: 200 * (height / BASE_H),
  };
}

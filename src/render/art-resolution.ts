export const ART_W = 480;
export const ART_H = 270;

/** The largest whole number of device pixels for one art pixel. The minimum is 1. */
export const integerScale = (deviceWidth: number, deviceHeight: number) =>
  Math.max(1, Math.floor(Math.min(deviceWidth / ART_W, deviceHeight / ART_H)));

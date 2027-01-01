/**
 * Pre-extracted static vector geometry for Instrument Serif Regular uppercase 'D' (U+0044).
 * Sourced verbatim from InstrumentSerif-Regular.ttf (glyph ID 19, Y-flip svgY = ascender - fontY).
 * See docs/adr/0001-dom-svg-entrance-choreography.md.
 */

export const INSTRUMENT_D_METRICS = {
  unitsPerEm: 1000,
  ascender: 990,
  descender: -310,
  lineGap: 0,
  sCapHeight: 720,
  sxHeight: 510,
  advanceWidth: 530,
  lsb: 19,
  bounds: {
    xMin: 19,
    yMin: 270,
    xMax: 490,
    yMax: 990,
  },
  opticalCenter: {
    x: 254.5,
    y: 630,
  },
} as const;

export const MONOGRAM_VIEWBOX_WIDTH = INSTRUMENT_D_METRICS.advanceWidth; // 530
export const MONOGRAM_VIEWBOX_HEIGHT =
  INSTRUMENT_D_METRICS.ascender - INSTRUMENT_D_METRICS.descender; // 1300
export const INSTRUMENT_D_VIEWBOX = `0 0 ${MONOGRAM_VIEWBOX_WIDTH} ${MONOGRAM_VIEWBOX_HEIGHT}`;

export const INSTRUMENT_D_OUTLINE_PATH =
  "M34 990 Q19 990 19 979 Q19 970 32 967 L55 963 Q89 957 89 924 L89 336 Q89 315 82.5 308 Q76 301 55 297 L32 293 Q19 290 19 281 Q19 270 34 270 L236 270 Q314 270 371 315.5 Q428 361 459 443 Q490 525 490 633 Q490 742 457.5 822 Q425 902 366 946 Q307 990 226 990 Z M230 964 Q319 964 365.5 879 Q412 794 412 633 Q412 473 367.5 384.5 Q323 296 236 296 Q160 296 160 369 L160 891 Q160 931 176.5 947.5 Q193 964 230 964 Z";

// Dual interior fill centerline paths (clipped inside INSTRUMENT_D_OUTLINE_PATH)
// Stroke 1: top-left serif -> vertical stem -> bottom-left serif (~905.0 units long)
export const STEM_FILL_PATH = "M19 283 L124.5 283 L124.5 977 L19 977";
export const STEM_FILL_WIDTH = 96;

// Stroke 2: clockwise curved bowl from stem top around right apex to stem bottom (~1128.2 units long)
export const BOWL_FILL_PATH =
  "M124.5 283 L236 283 C375 283 451 440 451 633 C451 826 375 977 228 977 L124.5 977";
export const BOWL_FILL_WIDTH = 94;

// Phase 1 radiating construction line anchors in glyph SVG coordinates (viewBox 0 0 530 1300)
export const MONOGRAM_CONSTRUCTION_ANCHORS = {
  horizontals: [270, 296, 633, 964, 990],
  verticals: [19, 89, 124.5, 160, 236, 412, 490],
  diagonals: [
    // Primary framing box diagonals
    { x1: 19, y1: 270, x2: 490, y2: 990 },
    { x1: 19, y1: 990, x2: 490, y2: 270 },
    // Stem-to-apex architectural diagonals
    { x1: 124.5, y1: 270, x2: 490, y2: 633 },
    { x1: 124.5, y1: 990, x2: 490, y2: 633 },
  ],
} as const;

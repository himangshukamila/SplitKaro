// Color & Tonal Depth — Nocturnal Elegance design system
// Two complete themes: LIGHT_COLORS and DARK_COLORS
// COLORS is kept as an alias of LIGHT_COLORS for legacy imports that don't yet use useTheme.

const _LIGHT_ELEVATION = {
  AMBIENT_SHADOW: {
    shadowColor: '#1B1F3B',
    shadowOpacity: 0.12,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  NONE: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
};

const _DARK_ELEVATION = {
  AMBIENT_SHADOW: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  NONE: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
};

const _LIGHT_GLASS = {
  NAV_OVERLAY: {
    backgroundColor: 'rgba(255, 255, 255, 0.80)',
    backdropBlur: 16,
  },
  FLOATING: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    backdropBlur: 20,
  },
};

const _DARK_GLASS = {
  NAV_OVERLAY: {
    backgroundColor: 'rgba(23, 31, 51, 0.92)',
    backdropBlur: 16,
  },
  FLOATING: {
    backgroundColor: 'rgba(11, 19, 38, 0.90)',
    backdropBlur: 20,
  },
};

export const LIGHT_COLORS = {
  // Core palette
  PRIMARY: '#1B1F3B',
  PRIMARY_CONTAINER: '#4F46E5',
  ACCENT: '#4F46E5',
  PRIMARY_CTA: '#3525CD',

  // Surface hierarchy (stacked sheets, lowest → highest)
  BACKGROUND: '#F8F9FC',
  SURFACE_CONTAINER_LOW: '#F1F2F6',
  SURFACE: '#FFFFFF',
  SURFACE_CONTAINER_LOWEST: '#FFFFFF',
  SURFACE_CONTAINER_HIGH: '#E8E9ED',

  // Text
  TEXT_PRIMARY: '#1B1F3B',
  TEXT_SECONDARY: '#6B7280',
  TEXT_ON_PRIMARY: '#FFFFFF',

  // Semantic
  DUES_OWE: '#DC2626',
  DUES_OWED: '#16A34A',

  // Outline & borders ("Ghost Border")
  OUTLINE: '#6B7280',
  OUTLINE_VARIANT: '#D1D5DB',
  OUTLINE_VARIANT_20: 'rgba(209, 213, 219, 0.20)',
  OUTLINE_VARIANT_40: 'rgba(209, 213, 219, 0.40)',

  // Functional gradients
  GRADIENT_CTA_START: '#3525CD',
  GRADIENT_CTA_END: '#4F46E5',

  // Elevation & glass (embedded for useTheme consumers)
  ELEVATION: _LIGHT_ELEVATION,
  GLASS: _LIGHT_GLASS,
};

export const DARK_COLORS = {
  // Core palette — deep indigo / electric primary
  PRIMARY: '#c0c1ff',
  PRIMARY_CONTAINER: '#8083ff',
  ACCENT: '#8083ff',
  PRIMARY_CTA: '#8083ff',

  // Surface hierarchy — deep slate
  BACKGROUND: '#0b1326',
  SURFACE_CONTAINER_LOW: '#0f182b',
  SURFACE: '#171f33',
  SURFACE_CONTAINER_LOWEST: '#060e20',
  SURFACE_CONTAINER_HIGH: '#2d3449',

  // Text
  TEXT_PRIMARY: '#dae2fd',
  TEXT_SECONDARY: '#c7c4d7',
  TEXT_ON_PRIMARY: '#1000a9',

  // Semantic — desaturated to sit elegantly in dark palette
  DUES_OWE: '#ffb4ab',
  DUES_OWED: '#6dd58c',

  // Outline & borders
  OUTLINE: '#c7c4d7',
  OUTLINE_VARIANT: 'rgba(199, 196, 215, 0.30)',
  OUTLINE_VARIANT_20: 'rgba(199, 196, 215, 0.15)',
  OUTLINE_VARIANT_40: 'rgba(199, 196, 215, 0.25)',

  // Functional gradients
  GRADIENT_CTA_START: '#8083ff',
  GRADIENT_CTA_END: '#c0c1ff',

  // Elevation & glass (embedded for useTheme consumers)
  ELEVATION: _DARK_ELEVATION,
  GLASS: _DARK_GLASS,
};

// Legacy export — files that haven't been migrated yet still get light colors
export const COLORS = LIGHT_COLORS;

// Standalone legacy exports for files that import ELEVATION / GLASS directly
export const ELEVATION = _LIGHT_ELEVATION;
export const GLASS = _LIGHT_GLASS;

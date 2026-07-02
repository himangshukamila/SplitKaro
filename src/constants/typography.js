// Typography: Editorial Authority — extracted from design-references/DESIGN.md
// Font family: Inter throughout

export const FONT_FAMILY = {
  REGULAR: 'Inter-Regular',
  MEDIUM: 'Inter-Medium',
  SEMI_BOLD: 'Inter-SemiBold',
  BOLD: 'Inter-Bold',
  EXTRA_BOLD: 'Inter-ExtraBold',
  BLACK: 'Inter-Black',
};

export const TYPOGRAPHY = {
  // Display / Headlines — total balances, screen titles
  HEADLINE_LG: {
    fontFamily: FONT_FAMILY.BLACK,
    fontWeight: '900',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.02 * 32,
  },
  HEADLINE_MD: {
    fontFamily: FONT_FAMILY.BLACK,
    fontWeight: '900',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.02 * 28,
  },
  HEADLINE_SM: {
    fontFamily: FONT_FAMILY.BLACK,
    fontWeight: '900',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.02 * 24,
  },

  // Titles — card headings, section anchors
  TITLE_LG: {
    fontFamily: FONT_FAMILY.EXTRA_BOLD,
    fontWeight: '800',
    fontSize: 22,
    lineHeight: 28,
  },
  TITLE_MD: {
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 24,
  },
  TITLE_SM: {
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '700',
    fontSize: 16,
    lineHeight: 22,
  },

  // Body — descriptions, general content (150%+ line height)
  BODY_LG: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
  },
  BODY_MD: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 21,
  },
  BODY_SM: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 18,
  },

  // Labels — buttons, chips, input labels
  LABEL_LG: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 20,
  },
  LABEL_MD: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 18,
  },
  LABEL_SM: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
  },
};

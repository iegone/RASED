export const colors = {
  background: '#F4F7F6', surface: '#FFFFFF', surfaceMuted: '#F8FAF9', primary: '#137C6B', primaryDark: '#075C54',
  primarySoft: '#DDF1EC', primaryFaint: '#EFF8F5', accent: '#F5B942', accentSoft: '#FFF4D6', text: '#102A27', muted: '#667A76',
  border: '#DCE7E4', success: '#1A9B72', successSoft: '#E5F6EF', danger: '#D45858', dangerSoft: '#FDEEEE', blue: '#3977D0',
} as const;

export const shadow = {
  shadowColor: '#0B332D', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08,
  shadowRadius: 22, elevation: 3,
};

export const softShadow = {
  shadowColor: '#0B332D', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05,
  shadowRadius: 12, elevation: 2,
};

export const radius = { small: 12, medium: 16, large: 22, xlarge: 28 } as const;
export const spacing = { xsmall: 6, small: 10, medium: 16, large: 20, xlarge: 28 } as const;

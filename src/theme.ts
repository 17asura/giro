import { alpha, createTheme } from '@mui/material/styles';
import type { MotionLevel, ThemePaletteId } from './types';

export interface PaletteDefinition {
  id: ThemePaletteId;
  name: string;
  description: string;
  primary: string;
  secondary: string;
  darkBg: string;
  darkPaper: string;
  darkElevated: string;
  lightBg: string;
  lightPaper: string;
  gradientDark: string;
  gradientLight: string;
}

export const GIRO_BLUE = '#007CFF';

function normalizeHex(hex?: string | null): string | null {
  if (!hex) return null;
  const clean = hex.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(clean) ? clean.toUpperCase() : null;
}

function parseHexRgb(hex: string): [number, number, number] {
  const n = normalizeHex(hex) || GIRO_BLUE;
  return [
    parseInt(n.slice(1, 3), 16),
    parseInt(n.slice(3, 5), 16),
    parseInt(n.slice(5, 7), 16),
  ];
}

function mixHex(baseHex: string, targetHex: string, ratio: number): string {
  const [r1, g1, b1] = parseHexRgb(baseHex);
  const [r2, g2, b2] = parseHexRgb(targetHex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(r1 + (r2 - r1) * ratio);
  const g = clamp(g1 + (g2 - g1) * ratio);
  const b = clamp(b1 + (b2 - b1) * ratio);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

export function getContrastText(hex: string): string {
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68 ? '#050A14' : '#FFFFFF';
}

export const THEME_PALETTES: Record<ThemePaletteId, PaletteDefinition> = {
  azure: {
    id: 'azure',
    name: 'Azul Elétrico',
    description: 'Clássico Giro sobre obsidiana ou branco limpo',
    primary: '#007CFF',
    secondary: '#38A3FF',
    darkBg: '#000000',
    darkPaper: '#070A10',
    darkElevated: '#0B101A',
    lightBg: '#FFFFFF',
    lightPaper: '#F6F9FE',
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #4DA6FF 100%)',
    gradientLight: 'linear-gradient(135deg, #007CFF 0%, #0052CC 100%)',
  },
  arctic: {
    id: 'arctic',
    name: 'Ciano Ártico',
    description: 'Ciano glacial luminoso com contraste polar',
    primary: '#00B8D9',
    secondary: '#38E4FF',
    darkBg: '#02080E',
    darkPaper: '#07121C',
    darkElevated: '#0C1A28',
    lightBg: '#F8FDFF',
    lightPaper: '#EDF8FC',
    gradientDark: 'linear-gradient(135deg, #00B8D9 0%, #52E8FF 100%)',
    gradientLight: 'linear-gradient(135deg, #00B8D9 0%, #0084A3 100%)',
  },
  emerald: {
    id: 'emerald',
    name: 'Esmeralda Fluxo',
    description: 'Verde cibernético coerente para fluxo contínuo',
    primary: '#00C853',
    secondary: '#34D399',
    darkBg: '#020805',
    darkPaper: '#07120C',
    darkElevated: '#0C1B12',
    lightBg: '#F8FFFB',
    lightPaper: '#EFFAF3',
    gradientDark: 'linear-gradient(135deg, #00C853 0%, #4ADE80 100%)',
    gradientLight: 'linear-gradient(135deg, #00B84D 0%, #008A38 100%)',
  },
  violet: {
    id: 'violet',
    name: 'Violeta Pulsar',
    description: 'Índigo e violeta arquitetural com foco noturno',
    primary: '#7C3AED',
    secondary: '#A78BFA',
    darkBg: '#05030C',
    darkPaper: '#0A0816',
    darkElevated: '#120F24',
    lightBg: '#FCFAFF',
    lightPaper: '#F4F0FD',
    gradientDark: 'linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)',
    gradientLight: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
  },
  amber: {
    id: 'amber',
    name: 'Âmbar Cinético',
    description: 'Dourado solar de alta energia para prioridades',
    primary: '#F59E0B',
    secondary: '#FBBF24',
    darkBg: '#080602',
    darkPaper: '#110D06',
    darkElevated: '#1A1409',
    lightBg: '#FFFDF8',
    lightPaper: '#FDF6E9',
    gradientDark: 'linear-gradient(135deg, #F59E0B 0%, #FCD34D 100%)',
    gradientLight: 'linear-gradient(135deg, #EA8C00 0%, #B45309 100%)',
  },
  crimson: {
    id: 'crimson',
    name: 'Carmesim Ops',
    description: 'Coral intenso para equipas de resposta rápida',
    primary: '#F43F5E',
    secondary: '#FB7185',
    darkBg: '#090305',
    darkPaper: '#13070B',
    darkElevated: '#1D0C12',
    lightBg: '#FFF9FA',
    lightPaper: '#FEF0F3',
    gradientDark: 'linear-gradient(135deg, #F43F5E 0%, #FB7185 100%)',
    gradientLight: 'linear-gradient(135deg, #F43F5E 0%, #BE123C 100%)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Azul Cobalto',
    description: 'Cobalto executivo de alto contraste sobre tinta',
    primary: '#005CE6',
    secondary: '#38A3FF',
    darkBg: '#02040A',
    darkPaper: '#070C18',
    darkElevated: '#0D1528',
    lightBg: '#FFFFFF',
    lightPaper: '#F1F5FC',
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #0044B8 100%)',
    gradientLight: 'linear-gradient(135deg, #005CE6 0%, #003899 100%)',
  },
};

export const SELECTABLE_PALETTES: ThemePaletteId[] = [
  'azure',
  'arctic',
  'emerald',
  'violet',
  'amber',
  'crimson',
];

export const CUSTOM_ACCENT_SWATCHES = [
  '#007CFF',
  '#00B8D9',
  '#00C853',
  '#7C3AED',
  '#F59E0B',
  '#F43F5E',
  '#EC4899',
  '#14B8A6',
];

export function resolveActivePalette(
  paletteId: ThemePaletteId,
  customAccent?: string | null
): PaletteDefinition {
  const base = THEME_PALETTES[paletteId] || THEME_PALETTES.azure;
  const custom = normalizeHex(customAccent);
  if (!custom) return base;

  const secondary = mixHex(custom, '#FFFFFF', 0.28);
  const deep = mixHex(custom, '#000000', 0.28);
  return {
    id: base.id,
    name: 'Personalizada',
    description: `Cor de destaque ${custom} harmonizada`,
    primary: custom,
    secondary,
    darkBg: mixHex('#030508', custom, 0.03),
    darkPaper: mixHex('#070A10', custom, 0.055),
    darkElevated: mixHex('#0C111B', custom, 0.08),
    lightBg: mixHex('#FFFFFF', custom, 0.015),
    lightPaper: mixHex('#F5F8FD', custom, 0.045),
    gradientDark: `linear-gradient(135deg, ${custom} 0%, ${secondary} 100%)`,
    gradientLight: `linear-gradient(135deg, ${custom} 0%, ${deep} 100%)`,
  };
}

export function getPaletteGradient(
  paletteId: ThemePaletteId,
  mode: 'dark' | 'light',
  customAccent?: string | null
): string {
  const p = resolveActivePalette(paletteId, customAccent);
  return mode === 'dark' ? p.gradientDark : p.gradientLight;
}

export function buildGiroTheme(
  paletteId: ThemePaletteId,
  mode: 'dark' | 'light',
  motionLevel: MotionLevel,
  customAccent?: string | null
) {
  const palette = resolveActivePalette(paletteId, customAccent);
  const isDark = mode === 'dark';
  const gradient = isDark ? palette.gradientDark : palette.gradientLight;
  const contrastText = getContrastText(palette.primary);
  const [pr, pg, pb] = parseHexRgb(palette.primary);
  const durationBase = motionLevel === 'reduced' ? 0 : motionLevel === 'subtle' ? 140 : 210;
  const easeOut = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const surfaceBorder = isDark ? alpha(palette.primary, 0.2) : alpha(palette.primary, 0.17);
  const neutralBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(5, 10, 20, 0.08)';
  const elevatedSurface = isDark ? palette.darkElevated : '#FFFFFF';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: palette.primary,
        light: palette.secondary,
        dark: mixHex(palette.primary, '#000000', 0.24),
        contrastText,
      },
      secondary: {
        main: palette.secondary,
        contrastText: getContrastText(palette.secondary),
      },
      background: {
        default: isDark ? palette.darkBg : palette.lightBg,
        paper: isDark ? palette.darkPaper : palette.lightPaper,
      },
      text: {
        primary: isDark ? '#FFFFFF' : '#050A14',
        secondary: isDark ? '#98A6BE' : '#4A5975',
      },
      divider: surfaceBorder,
      success: { main: '#00C853' },
      warning: { main: '#FF9100' },
      error: { main: '#FF3B5C' },
      info: { main: palette.primary },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      h4: {
        fontWeight: 800,
        letterSpacing: '-0.03em',
      },
      h5: {
        fontWeight: 800,
        letterSpacing: '-0.025em',
      },
      h6: {
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      subtitle1: {
        fontWeight: 700,
        letterSpacing: '-0.015em',
      },
      subtitle2: {
        fontWeight: 700,
        letterSpacing: '-0.01em',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
    },
    transitions: {
      easing: {
        easeInOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
        easeOut,
        easeIn: 'cubic-bezier(0.23, 1, 0.32, 1)',
        sharp: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      duration: {
        shortest: durationBase * 0.5,
        shorter: durationBase * 0.7,
        short: durationBase * 0.85,
        standard: durationBase,
        complex: durationBase * 1.25,
        enteringScreen: durationBase,
        leavingScreen: Math.round(durationBase * 0.75),
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': {
            '--giro-primary': palette.primary,
            '--giro-primary-light': palette.secondary,
            '--giro-primary-rgb': `${pr}, ${pg}, ${pb}`,
            '--giro-gradient': gradient,
            '--giro-bg': isDark ? palette.darkBg : palette.lightBg,
            '--giro-paper': isDark ? palette.darkPaper : palette.lightPaper,
            '--giro-elevated': elevatedSurface,
            '--giro-border': surfaceBorder,
            '--giro-neutral-border': neutralBorder,
            colorScheme: mode,
          },
          body: {
            backgroundColor: isDark ? palette.darkBg : palette.lightBg,
            color: isDark ? '#FFFFFF' : '#050A14',
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            overflowX: 'hidden',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            fontWeight: 600,
            transition:
              motionLevel === 'reduced'
                ? 'none'
                : `transform 150ms ${easeOut}, background-color 150ms ease, border-color 150ms ease, box-shadow 180ms ease, filter 150ms ease`,
            '&:active': {
              transform: motionLevel === 'reduced' ? 'none' : 'scale(0.97)',
            },
            '&:focus-visible': {
              outline: `2px solid ${palette.primary}`,
              outlineOffset: 2,
            },
          },
          contained: {
            '&.MuiButton-colorPrimary': {
              background: gradient,
              color: contrastText,
              boxShadow: `0 6px 20px -6px ${alpha(palette.primary, 0.55)}`,
              '@media (hover: hover) and (pointer: fine)': {
                '&:hover': {
                  filter: 'brightness(1.07)',
                  transform: motionLevel === 'reduced' ? 'none' : 'translateY(-1px)',
                  boxShadow: `0 10px 26px -6px ${alpha(palette.primary, 0.65)}`,
                },
              },
              '&:active': {
                transform: motionLevel === 'reduced' ? 'none' : 'scale(0.97)',
              },
            },
          },
          outlined: {
            borderColor: isDark ? alpha(palette.primary, 0.25) : alpha(palette.primary, 0.23),
            '@media (hover: hover) and (pointer: fine)': {
              '&:hover': {
                borderColor: alpha(palette.primary, 0.55),
                backgroundColor: alpha(palette.primary, 0.06),
              },
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            transition:
              motionLevel === 'reduced'
                ? 'none'
                : `transform 140ms ${easeOut}, background-color 140ms ease, color 140ms ease`,
            '&:active': {
              transform: motionLevel === 'reduced' ? 'none' : 'scale(0.93)',
            },
            '&:focus-visible': {
              outline: `2px solid ${palette.primary}`,
              outlineOffset: 2,
            },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            transition:
              motionLevel === 'reduced'
                ? 'none'
                : `transform 140ms ${easeOut}, background-color 140ms ease`,
            '&:active': {
              transform: motionLevel === 'reduced' ? 'none' : 'scale(0.985)',
            },
            '&.Mui-selected': {
              backgroundColor: alpha(palette.primary, isDark ? 0.14 : 0.1),
              '@media (hover: hover) and (pointer: fine)': {
                '&:hover': {
                  backgroundColor: alpha(palette.primary, isDark ? 0.19 : 0.14),
                },
              },
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderColor: surfaceBorder,
          },
          outlined: {
            borderColor: surfaceBorder,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: isDark ? alpha('#000000', 0.35) : alpha('#FFFFFF', 0.85),
            transition:
              motionLevel === 'reduced'
                ? 'none'
                : 'border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: isDark ? alpha(palette.primary, 0.22) : alpha(palette.primary, 0.2),
            },
            '@media (hover: hover) and (pointer: fine)': {
              '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: alpha(palette.primary, 0.45),
              },
            },
            '&.Mui-focused': {
              boxShadow: `0 0 0 3px ${alpha(palette.primary, 0.16)}`,
              '& .MuiOutlinedInput-notchedOutline': {
                borderColor: palette.primary,
                borderWidth: 1.5,
              },
            },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 18,
            backgroundColor: elevatedSurface,
            border: `1px solid ${isDark ? alpha(palette.primary, 0.24) : alpha(palette.primary, 0.18)}`,
            boxShadow: isDark
              ? `0 28px 80px -12px rgba(0, 0, 0, 0.88), 0 0 0 1px ${alpha(palette.primary, 0.12)}`
              : `0 24px 64px -16px ${alpha('#050A14', 0.18)}`,
            '@media (max-width: 599.95px)': {
              margin: 12,
              width: 'calc(100% - 24px)',
              maxHeight: 'calc(100dvh - 24px)',
              borderRadius: 16,
            },
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 14,
            backgroundColor: elevatedSurface,
            border: `1px solid ${isDark ? alpha(palette.primary, 0.22) : alpha(palette.primary, 0.16)}`,
            backdropFilter: 'blur(18px)',
            boxShadow: isDark
              ? '0 18px 48px rgba(0, 0, 0, 0.72)'
              : `0 14px 36px ${alpha('#050A14', 0.12)}`,
          },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            marginInline: 6,
            marginBlock: 2,
            minHeight: 36,
            fontSize: '0.82rem',
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: isDark ? '#0D1524' : '#050A14',
            color: '#FFFFFF',
            border: `1px solid ${alpha(palette.primary, 0.28)}`,
            borderRadius: 8,
            fontSize: '0.72rem',
            fontWeight: 600,
            padding: '5px 10px',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            backgroundColor: alpha(palette.primary, isDark ? 0.14 : 0.12),
          },
          bar: {
            borderRadius: 999,
          },
        },
      },
    },
  });
}

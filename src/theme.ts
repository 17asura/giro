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

export const THEME_PALETTES: Record<ThemePaletteId, PaletteDefinition> = {
  azure: {
    id: 'azure',
    name: 'Giro Azul Elétrico',
    description: 'Azul elétrico puro com preto absoluto ou branco limpo',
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
    name: 'Azul Gelo & Contraste',
    description: 'Azul luminoso com ciano ártico e superfícies glaciais',
    primary: '#008CFF',
    secondary: '#00B8D9',
    darkBg: '#030812',
    darkPaper: '#091322',
    darkElevated: '#0F1C2F',
    lightBg: '#F8FBFF',
    lightPaper: '#EEF5FE',
    gradientDark: 'linear-gradient(135deg, #008CFF 0%, #38D2FF 100%)',
    gradientLight: 'linear-gradient(135deg, #008CFF 0%, #0066CC 100%)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Azul Cobalto Profundo',
    description: 'Cobalto executivo de alto contraste sobre tinta noturna',
    primary: '#005CE6',
    secondary: '#007CFF',
    darkBg: '#02040A',
    darkPaper: '#070C18',
    darkElevated: '#0D1528',
    lightBg: '#FFFFFF',
    lightPaper: '#F1F5FC',
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #0044B8 100%)',
    gradientLight: 'linear-gradient(135deg, #005CE6 0%, #003899 100%)',
  },
};

export function getPaletteGradient(paletteId: ThemePaletteId, mode: 'dark' | 'light'): string {
  const p = THEME_PALETTES[paletteId] || THEME_PALETTES.azure;
  return mode === 'dark' ? p.gradientDark : p.gradientLight;
}

export function buildGiroTheme(
  paletteId: ThemePaletteId,
  mode: 'dark' | 'light',
  motionLevel: MotionLevel
) {
  const palette = THEME_PALETTES[paletteId] || THEME_PALETTES.azure;
  const isDark = mode === 'dark';
  const gradient = isDark ? palette.gradientDark : palette.gradientLight;
  const durationBase = motionLevel === 'reduced' ? 0 : motionLevel === 'subtle' ? 140 : 210;
  const easeOut = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const surfaceBorder = isDark ? alpha(palette.primary, 0.18) : alpha(palette.primary, 0.16);
  const neutralBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(5, 10, 20, 0.08)';
  const elevatedSurface = isDark ? palette.darkElevated : '#FFFFFF';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: palette.primary,
        light: palette.secondary,
        dark: '#0047B3',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: palette.secondary,
        contrastText: '#FFFFFF',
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
      info: { main: '#007CFF' },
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
              color: '#FFFFFF',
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
              borderColor: isDark ? alpha('#007CFF', 0.2) : alpha('#007CFF', 0.18),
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
            border: `1px solid ${isDark ? alpha('#007CFF', 0.24) : alpha('#007CFF', 0.18)}`,
            boxShadow: isDark
              ? `0 28px 80px -12px rgba(0, 0, 0, 0.88), 0 0 0 1px ${alpha('#007CFF', 0.12)}`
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
            border: `1px solid ${isDark ? alpha('#007CFF', 0.22) : alpha('#007CFF', 0.16)}`,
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
            border: `1px solid ${alpha('#007CFF', 0.28)}`,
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

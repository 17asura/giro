import { alpha, createTheme } from '@mui/material/styles';
import type { MotionLevel, ThemePaletteId } from './types';

export interface PaletteDefinition {
  id: ThemePaletteId;
  name: string;
  description: string;
  primary: string;
  secondary: string;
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
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #4DA6FF 100%)',
    gradientLight: 'linear-gradient(135deg, #007CFF 0%, #0052CC 100%)',
  },
  arctic: {
    id: 'arctic',
    name: 'Azul Gelo & Contraste',
    description: 'Azul luminoso com degradé celeste de alto contraste',
    primary: '#007CFF',
    secondary: '#66B5FF',
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #7CC4FF 100%)',
    gradientLight: 'linear-gradient(135deg, #2993FF 0%, #0062D1 100%)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Azul Cobalto Profundo',
    description: 'Azul elétrico fundido com azul cobalto intenso',
    primary: '#007CFF',
    secondary: '#0052CC',
    gradientDark: 'linear-gradient(135deg, #007CFF 0%, #0047B3 100%)',
    gradientLight: 'linear-gradient(135deg, #007CFF 0%, #003D99 100%)',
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
  const durationBase = motionLevel === 'reduced' ? 0 : motionLevel === 'subtle' ? 140 : 240;

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#007CFF',
        light: '#4DA6FF',
        dark: '#0052CC',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: palette.secondary,
        contrastText: '#FFFFFF',
      },
      background: {
        default: isDark ? '#000000' : '#FFFFFF',
        paper: isDark ? '#070A10' : '#F6F9FE',
      },
      text: {
        primary: isDark ? '#FFFFFF' : '#050A14',
        secondary: isDark ? '#98A6BE' : '#4A5975',
      },
      divider: isDark ? alpha('#007CFF', 0.16) : alpha('#007CFF', 0.14),
      success: { main: '#00C853' },
      warning: { main: '#FF9100' },
      error: { main: '#FF3B5C' },
      info: { main: '#007CFF' },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      button: {
        textTransform: 'none',
        fontWeight: 600,
      },
    },
    transitions: {
      duration: {
        shortest: durationBase * 0.5,
        shorter: durationBase * 0.7,
        short: durationBase * 0.85,
        standard: durationBase,
        complex: durationBase * 1.3,
        enteringScreen: durationBase,
        leavingScreen: durationBase * 0.8,
      },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            transition: `all ${durationBase}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          },
          contained: {
            '&.MuiButton-colorPrimary': {
              background: gradient,
              color: '#FFFFFF',
              boxShadow: `0 6px 20px -4px ${alpha('#007CFF', 0.45)}`,
              '&:hover': {
                filter: 'brightness(1.08)',
                transform: motionLevel === 'reduced' ? 'none' : 'translateY(-1px)',
                boxShadow: `0 10px 26px -4px ${alpha('#007CFF', 0.6)}`,
              },
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 18,
            border: `1px solid ${isDark ? alpha('#007CFF', 0.25) : alpha('#007CFF', 0.2)}`,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
          },
        },
      },
    },
  });
}

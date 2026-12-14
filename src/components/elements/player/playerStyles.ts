export const SUBTITLE_COLOR_MAP: Record<string, string> = {
  White: '255, 255, 255',
  Blue: '0, 114, 245',
  Purple: '120, 40, 200',
  Green: '23, 201, 100',
  Yellow: '245, 165, 36',
  Red: '243, 18, 96',
  Cyan: '6, 182, 212',
  Pink: '255, 78, 205',
  Black: '0, 0, 0',
};

export const SUBTITLE_OPACITY_MAP: Record<string, number> = {
  '0%': 0,
  '25%': 0.25,
  '50%': 0.5,
  '75%': 0.75,
  '100%': 1,
};

export const SUBTITLE_TEXT_EFFECT_MAP: Record<string, string> = {
  None: 'none',
  'Drop Shadow': 'rgba(0, 0, 0, 0.85) 2px 2px 4px',
  Raised: 'rgb(34, 34, 34) 1px 1px 0px, rgb(34, 34, 34) 2px 2px 0px',
  Depressed: 'rgb(204, 204, 204) 1px 1px 0px, rgb(34, 34, 34) -1px -1px 0px',
  Outline:
    'rgb(0, 0, 0) -1px -1px 0px, rgb(0, 0, 0) 1px -1px 0px, rgb(0, 0, 0) -1px 1px 0px, rgb(0, 0, 0) 1px 1px 0px',
};

export function getSubtitleCssVars(settings: {
  fontColor: string;
  fontSize: string;
  backgroundColor: string;
  backgroundOpacity: string;
  windowColor: string;
  windowOpacity: string;
  textEffect: string;
}): React.CSSProperties {
  const fontRgb = SUBTITLE_COLOR_MAP[settings.fontColor] || '255, 255, 255';
  const bgRgb = SUBTITLE_COLOR_MAP[settings.backgroundColor] || '0, 0, 0';
  const bgAlpha = SUBTITLE_OPACITY_MAP[settings.backgroundOpacity] ?? 0;
  const winRgb = SUBTITLE_COLOR_MAP[settings.windowColor] || '0, 0, 0';
  const winAlpha = SUBTITLE_OPACITY_MAP[settings.windowOpacity] ?? 0;
  const shadow = SUBTITLE_TEXT_EFFECT_MAP[settings.textEffect] || SUBTITLE_TEXT_EFFECT_MAP.Outline;

  const fontSize = settings.fontSize || '100%';
  const bgColor = `rgba(${bgRgb}, ${bgAlpha})`;

  return {
    ['--art-subtitle-color' as string]: `rgb(${fontRgb})`,
    ['--art-subtitle-font-size' as string]: fontSize,
    ['--art-subtitle-custom-font-size' as string]: fontSize,
    ['--art-subtitle-bg-color' as string]: bgColor,
    ['--art-subtitle-background-color' as string]: bgColor,
    ['--art-subtitle-window-color' as string]: `rgba(${winRgb}, ${winAlpha})`,
    ['--art-subtitle-text-shadow' as string]: shadow,
  };
}

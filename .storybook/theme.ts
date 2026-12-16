import { create } from 'storybook/theming';

/** The catalog wears the app's own dark palette and type. */
export const pdfpipTheme = create({
  base: 'dark',
  brandTitle: 'PDFPip components',
  brandUrl: 'https://siddichandu02.github.io/pdfpip/',
  brandTarget: '_blank',
  colorPrimary: '#7c5cff',
  colorSecondary: '#7c5cff',
  appBg: '#0b0b1a',
  appContentBg: '#0b0b1a',
  appPreviewBg: '#0b0b1a',
  appBorderColor: 'rgba(255,255,255,0.1)',
  appBorderRadius: 16,
  barBg: '#13132a',
  barTextColor: '#a3a3c2',
  barSelectedColor: '#9580ff',
  textColor: '#f5f5ff',
  textMutedColor: '#a3a3c2',
  inputBg: 'rgba(255,255,255,0.06)',
  inputBorder: 'rgba(255,255,255,0.18)',
  inputTextColor: '#f5f5ff',
  inputBorderRadius: 12,
  fontBase: "'Plus Jakarta Sans Variable', ui-sans-serif, system-ui, sans-serif",
  fontCode: 'ui-monospace, SFMono-Regular, Menlo, monospace',
});

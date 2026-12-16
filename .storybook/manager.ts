import { addons } from 'storybook/manager-api';
import { pdfpipTheme } from './theme';

addons.setConfig({ theme: pdfpipTheme, sidebar: { showRoots: true } });

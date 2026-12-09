import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const dir = path.dirname(fileURLToPath(import.meta.url));

export default {
  id: 'christmas-theme',
  label: 'Christmas theme',
  description: 'Adds the Christmas theme to Settings › Appearance.',
  author: 'psjamesh',
  dir,
  requires: [],
  engines: { wranglerApi: '^2.0.0' },
  boardApi: '^2.0.0',
  defaultEnabled: true,
  board: { themes: 'styles', client: 'public/index.js', styles: 'public/styles.css' },
};

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import plugin from 'tailwindcss/plugin.js';

const palette = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./src/theme-palette.json', import.meta.url)), 'utf8'));
const rgb = hex => hex.match(/[\da-f]{2}/gi).map(x => parseInt(x, 16)).join(' ');
const token = name => 'rgb(var(--color-' + name + '-rgb) / <alpha-value>)';
const shades = (base, light, dark) => ({
  50: token('background'), 100: token('background'), 200: token('border'),
  300: token(light), 400: token(light), 500: token(base), 600: token(base),
  700: token(dark), 800: token(dark), 900: token(dark), 950: token(dark),
});
const teal = shades('primary', 'light-teal', 'primary-hover');
const neutral = {50:token('card'),100:token('background'),200:token('border'),300:token('border'),400:token('secondary'),500:token('secondary'),600:token('secondary'),700:token('text'),800:token('text'),900:token('text'),950:token('text')};
const green = shades('success', 'light-success', 'success');
const amber = {...shades('warning', 'light-warning', 'warning'),400:token('accent')};
const red = shades('danger', 'light-danger', 'danger');
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
    colors: {
      primary:token('primary'), sidebar:token('sidebar'), accent:token('accent'),
      slate:neutral, violet:teal, blue:teal, teal, cyan:teal,
      emerald:green, amber, rose:red,
    },
  } },
  plugins: [plugin(({ addBase }) => {
    const vars = Object.fromEntries(Object.entries(palette).flatMap(([name, hex]) => [
      ['--color-' + name, hex], ['--color-' + name + '-rgb', rgb(hex)],
    ]));
    const dark = {};
    for (const [name, source] of Object.entries({background:'dark-canvas', card:'dark-card', text:'dark-ink', secondary:'dark-secondary', border:'dark-border', 'primary-subtle':'dark-soft'})) {
      dark['--color-' + name] = palette[source];
      dark['--color-' + name + '-rgb'] = rgb(palette[source]);
    }
    addBase({ ':root': vars, 'html.dark': dark });
  })],
};

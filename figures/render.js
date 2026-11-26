// usage: node render.js file.svg [...]  -> writes file.png at 2x width
const fs = require('fs'); const { Resvg } = require('@resvg/resvg-js');
for (const f of process.argv.slice(2)) {
  const svg = fs.readFileSync(f, 'utf8');
  const w = +svg.match(/viewBox="0 0 (\d+)/)[1];
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: w * 2 }, font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' } }).render().asPng();
  fs.writeFileSync(f.replace(/\.svg$/, '.png'), png); console.log('wrote', f.replace(/\.svg$/, '.png'));
}

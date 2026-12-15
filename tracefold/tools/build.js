// Produce a double-clickable HTML build including all assets and font licenses.
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const samples = require('../src/samples');
const read = (p) => fs.readFileSync(p, 'utf8');
for (const [i, [, file]] of samples.scenarios.entries()) {
  fs.writeFileSync('examples/' + file + '.txt', samples.make(i));
}
let css = read('src/style.css').replace(/url\(\.\.\/(assets\/[^)]*)\)/g, (_, file) => {
  const type = file.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2';
  return 'url(data:' + type + ';base64,' + fs.readFileSync(file).toString('base64') + ')';
});
let html = read('index.html')
  .replace(/<link rel="stylesheet" href="src\/style.css"\s*\/?>/, () => '<style>' + css + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '\n</script>');
for (const font of ['geist', 'geist-mono'])
  html += '\n<!-- ' + read('assets/' + font + '-LICENSE.txt') + ' -->';
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/Tracefold.html', html);

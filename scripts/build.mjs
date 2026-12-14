import { cp, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// The served files keep the same relative URLs at the repository root and in dist.
const files = [
  'index.html', 'favicon.svg', 'og-lunyxzz-flowers.jpg', 'assets', 'styles', 'data',
  'src/app.js', 'src/flowerField.js', 'src/showcase.js'
];
await mkdir('dist/src', { recursive: true });
for (const path of files) {
  await cp(path, join('dist', path), { recursive: true });
}
console.log('Static portfolio ready in dist/');

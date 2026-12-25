// Builds the desktop apps into dist/. All three systems can be built from any of them.
// Usage: npm run build:desktop [-- win32|linux|darwin ...]
import { packager } from '@electron/packager';

const TARGETS = { win32: ['x64'], linux: ['x64'], darwin: ['arm64', 'x64'] };
const wanted = process.argv.slice(2);

for (const platform of wanted.length ? wanted : Object.keys(TARGETS)) {
  if (!TARGETS[platform]) throw new Error(`Unknown platform ${platform}; use ${Object.keys(TARGETS).join(', ')}`);
  const paths = await packager({
    dir: '.', out: 'dist', overwrite: true, asar: true, prune: true,
    platform, arch: TARGETS[platform],
    icon: 'desktop/icon', // .ico and .icns are picked per system
    appBundleId: 'com.lcycle.game',
    ignore: [/^\/(android|test|web|dist|node_modules)($|\/)/, /^\/(README\.md|capacitor\.config\.json|\.gitignore|package-lock\.json)$/],
  });
  paths.forEach((p) => console.log('built', p));
}

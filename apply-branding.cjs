// Run from the CrossBeam repository root AFTER extracting this package there.
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const write = (p,s) => fs.writeFileSync(path.join(root,p),s);
const app = JSON.parse(read('app.json'));
if (app.expo?.android?.package !== 'com.crossbeam.app') throw Error('Run from the CrossBeam repository root.');
const old = read('index.js');
let entry = old.replace('import { Platform, View } from "react-native";', 'import { View } from "react-native";').replace('useState(!Platform.isTV)', 'useState(true)');
entry = entry.replace(/\s+onLayout=\{\s*Platform\.isTV\s*\?\s*\(\) => \{\s*void SplashScreen\.hideAsync\(\)\.catch\(\(\) => \{\}\);\s*\}\s*:\s*undefined\s*\}/, '');
if (entry.includes('Platform.isTV') || !entry.includes('useState(true)')) throw Error('index.js differs from audited version; apply mobile/TV splash change manually.');
app.expo.android.adaptiveIcon.foregroundImage = './assets/adaptive-crossbeam.png';
write('index.js', entry);
write('app.json', JSON.stringify(app,null,2)+'\n');
console.log('Brand assets and both launch paths configured. Run npx expo prebuild --platform android --no-install, then inspect git diff.');

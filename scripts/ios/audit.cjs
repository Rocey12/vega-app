#!/usr/bin/env node
// Dependency-free checks. These deliberately do NOT claim to compile Swift/TSX.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {stripTypeScriptTypes} = require('node:module');
const root = path.resolve(__dirname, '../..');
const errors = [];
const files = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? files(path.join(dir,e.name)) : [path.join(dir,e.name)]);
let syntaxCount = 0;
for (const file of files(path.join(root,'src')).filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'))) {
  if (file.includes('/sandbox/generated/')) continue;
  try {stripTypeScriptTypes(fs.readFileSync(file,'utf8'), {mode:'transform'}); syntaxCount++;}
  catch (e) {errors.push(`${path.relative(root,file)}: ${e.message}`);}
}
const extensions = ['.ios.tsx','.ios.ts','.ios.js','.native.tsx','.native.ts','.native.js','.tsx','.ts','.js','.json'];
function resolve(base, spec) {
  const p = path.resolve(path.dirname(base), spec);
  const candidates = [...extensions.map(ext=>p+ext), ...extensions.map(ext=>path.join(p,'index'+ext)), p];
  return candidates.find(f => fs.existsSync(f) && fs.statSync(f).isFile());
}
const visited = new Set(), packages = new Set();
function walk(file) {
  if (visited.has(file) || !/\.[jt]sx?$/.test(file)) return;
  visited.add(file);
  const source = fs.readFileSync(file,'utf8').replace(/import\s+type[\s\S]*?from\s*['"][^'"]+['"];?/g,'');
  const specs = [...source.matchAll(/(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s*)['"]([^'"]+)['"]/g)].map(m=>m[1]);
  for (const spec of specs) {
    if (spec.startsWith('.')) {const target=resolve(file,spec); if (target) walk(target); else if (!/\.(png|jpg|jpeg|svg|webp|gif|ttf|json)$/.test(spec)) errors.push(`Unresolved ${spec} in ${path.relative(root,file)}`);}
    else packages.add(spec);
  }
}
walk(path.join(root,'index.js'));
for (const name of packages) if (name.startsWith('@expo/ui/jetpack-compose')) errors.push(`Android Compose in iOS dependency graph: ${name}`);
for (const name of ['Button','DropdownField','SearchField','MaterialDialogSurface','LoadingIndicator']) {
  const expected = path.join(root,`src/components/ui/${name}.ios.tsx`);
  if (!visited.has(expected)) errors.push(`iOS control not resolved: ${name}`);
}
for (const module of ['VegaIOS','VegaHLS','ProviderHttpModule','VegaLog']) {
  if (!fs.readFileSync(path.join(root,'native-src/ios/VegaBridge.m'),'utf8').includes(`RCT_EXTERN_MODULE(${module},`)) errors.push(`Missing native bridge ${module}`);
}
for (const method of ['pickVideo', 'pickFolder', 'restoreAccess']) {
  const bridge = fs.readFileSync(path.join(root, 'native-src/ios/VegaBridge.m'), 'utf8');
  const implementation = fs.readFileSync(path.join(root, 'native-src/ios/VegaIOS.swift'), 'utf8');
  if (!bridge.includes(`RCT_EXTERN_METHOD(${method}:`) || !implementation.includes(`@objc func ${method}(`)) errors.push(`Missing iOS file method ${method}`);
}
const mods = {};
const pluginContext = {module:{exports:{}}, require(name) {
  if (name !== 'expo/config-plugins') throw Error(name);
  return Object.fromEntries(['withPodfile','withAppDelegate','withInfoPlist'].map(name=>[name,(cfg,fn)=>{mods[name]=fn;return cfg;}]));
}};
vm.runInNewContext(fs.readFileSync(path.join(root,'plugins/with-ios-port.js'),'utf8'),pluginContext);
pluginContext.module.exports({});
const pod = mods.withPodfile({modResults:{contents:"target 'Vega' do\n use_expo_modules!\nend"}});
mods.withPodfile(pod);
if (pod.modResults.contents.split("pod 'VegaIOS'").length !== 2) errors.push('Duplicate native pod insertion');
// Realistic Expo SDK 57 AppDelegate shape: the window and the multiline
// startReactNative call must move to SceneDelegate, or binaries linked
// against the iOS 27 SDK are killed at launch (issue #743, IPA 5.6.1).
const expoAppDelegate = [
  'internal import Expo',
  'import React',
  'import ReactAppDependencyProvider',
  '@main',
  'class AppDelegate: ExpoAppDelegate {',
  '  var window: UIWindow?',
  '  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?',
  '  var reactNativeFactory: RCTReactNativeFactory?',
  '  public override func application(',
  '    _ application: UIApplication,',
  '    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil',
  '  ) -> Bool {',
  '    let delegate = ReactNativeDelegate()',
  '    let factory = ExpoReactNativeFactory(delegate: delegate)',
  '    delegate.dependencyProvider = RCTAppDependencyProvider()',
  '    reactNativeDelegate = delegate',
  '    reactNativeFactory = factory',
  '    #if os(iOS) || os(tvOS)',
  '    window = UIWindow(frame: UIScreen.main.bounds)',
  '    factory.startReactNative(',
  '      withModuleName: "main",',
  '      in: window,',
  '      launchOptions: launchOptions)',
  '    #endif',
  '    return super.application(application, didFinishLaunchingWithOptions: launchOptions)',
  '  }',
  '}',
  'class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {}',
  '',
].join('\n');
const delegate = mods.withAppDelegate({modResults:{language:'swift',contents:expoAppDelegate}});
mods.withAppDelegate(delegate);
const delegateSource = delegate.modResults.contents;
if (delegateSource.split('// Vega iOS orientation').length !== 2) errors.push('Duplicate app delegate methods');
if (delegateSource.split('class SceneDelegate: UIResponder, UIWindowSceneDelegate').length !== 2) errors.push('SceneDelegate missing or duplicated');
if (delegateSource.includes('UIWindow(frame: UIScreen.main.bounds)')) errors.push('AppDelegate still creates its own window');
if (delegateSource.split('factory.startReactNative(').length !== 2) errors.push('React Native must start exactly once, from SceneDelegate');
if (!delegateSource.includes('self.launchOptionsStorage = launchOptions')) errors.push('Launch options are not handed to SceneDelegate');
if (!delegateSource.includes('configurationForConnecting connectingSceneSession')) errors.push('Scene configuration method missing');
const plist=mods.withInfoPlist({modResults:{}}).modResults;
if (!plist.UIFileSharingEnabled || !plist.UIBackgroundModes.includes('audio') || !plist.LSApplicationQueriesSchemes.includes('infuse')) errors.push('Required iOS configuration missing');
const sceneConfigs = plist.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication || [];
if (!sceneConfigs.some(config => String(config.UISceneDelegateClassName).endsWith('.SceneDelegate'))) errors.push('UIApplicationSceneManifest SceneDelegate missing');
if (!plist.NSLocalNetworkUsageDescription || !plist.NSBonjourServices?.includes('_googlecast._tcp')) errors.push('Local-network/Cast usage configuration missing');
if (errors.length) {console.error(errors.join('\n')); process.exit(1);}
console.log(`PASS: ${syntaxCount} TypeScript files parse; ${visited.size} reachable source files audited; no runtime Jetpack Compose imports; bridge/config fixtures pass.`);
console.log('Not verified here: TSX/type checking, native compilation, real network providers, device interactions.');

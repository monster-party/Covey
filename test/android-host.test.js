import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('defines a fullscreen Android companion for Covey Server', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const activity = read('android/app/src/main/java/app/covey/display/MainActivity.java');
  const build = read('android/app/build.gradle.kts');

  assert.match(build, /applicationId = "app\.covey\.display"/);
  assert.match(build, /versionCode = 1/);
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(manifest, /android\.permission\.CHANGE_WIFI_MULTICAST_STATE/);
  assert.match(manifest, /android\.permission\.WAKE_LOCK/);
  assert.match(manifest, /android:usesCleartextTraffic="true"/);
  assert.match(activity, /_covey\._tcp\./);
  assert.match(activity, /NsdManager/);
  assert.match(activity, /FLAG_KEEP_SCREEN_ON/);
  assert.match(activity, /SYSTEM_UI_FLAG_IMMERSIVE_STICKY/);
  assert.match(activity, /setJavaScriptEnabled\(true\)/);
  assert.match(activity, /setTextZoom\(100\)/);
  assert.match(activity, /setDomStorageEnabled\(true\)/);
  assert.match(activity, /getSharedPreferences/);
  assert.match(activity, /postDelayed\(reconnect, 5000\)/);
  assert.match(activity, /showServerChooser\(\)/);
  assert.match(activity, /enter any Covey Server address below/);
});

test('hides browser-only display controls inside the Android app', () => {
  const activity = read('android/app/src/main/java/app/covey/display/MainActivity.java');
  const app = read('app.js');
  const settings = read('components/settings-dialog.js');

  assert.match(activity, /CoveyDisplay\/0\.1\.0/);
  assert.match(app, /isCoveyNativeApp = \/\\bCoveyDisplay\\\//);
  assert.match(app, /querySelectorAll\("\[data-browser-only\]"\)/);
  assert.match(app, /isCoveyNativeApp \|\|[\s\S]*?!keepScreenAwake/);
  assert.match(settings, /data-browser-only[\s\S]*?id="settings-fullscreen"/);
  assert.match(settings, /id="keep-screen-awake"[\s\S]*?data-browser-only|data-browser-only[\s\S]*?id="keep-screen-awake"/);
});

test('lets the Android app update its Covey Server from native settings', () => {
  const activity = read('android/app/src/main/java/app/covey/display/MainActivity.java');
  const app = read('app.js');
  const settings = read('components/settings-dialog.js');
  const proguard = read('android/app/proguard-rules.pro');

  assert.match(activity, /addJavascriptInterface\(new CoveyBridge\(\), "CoveyNative"\)/);
  assert.match(activity, /@JavascriptInterface[\s\S]*?getServerConfig\(\)/);
  assert.match(activity, /@JavascriptInterface[\s\S]*?updateServer\(String address, int port\)/);
  assert.match(activity, /connect\(target, true\)/);
  assert.match(activity, /if \(!isPendingUrl\(request\.getUrl\(\)\.toString\(\)\)\) return/);
  assert.match(activity, /if \(explicitServerSelection\)[\s\S]*?keep retrying/);
  assert.match(activity, /clearCache\(true\)/);
  assert.match(settings, /id="tab-server"/);
  assert.match(settings, /id="server-address"/);
  assert.match(settings, /id="server-port"/);
  assert.match(app, /\["server", "Server", "server", "Covey"\]/);
  assert.match(app, /CoveyNative\.updateServer\(address, port\)/);
  assert.match(proguard, /android\.webkit\.JavascriptInterface/);
});

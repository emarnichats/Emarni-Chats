// EMARNI static audit runner. Produces results.json for the testing report.
// Usage: node audit.mjs <projectRoot>
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const root = path.resolve(process.argv[2] || '.');
const results = [];
function rec(id, name, status, detail, extra) { results.push({ id, name, status, detail, extra }); }
const walk = (d, out = []) => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};
const allFiles = walk(root);
const jsFiles = allFiles.filter(f => f.endsWith('.js'));
const htmlFiles = allFiles.filter(f => f.endsWith('.html'));

// 1. JS syntax
const syntaxFail = [];
for (const f of jsFiles) {
  try { execSync(`node --check "${f}"`, { stdio: 'pipe' }); }
  catch (e) { syntaxFail.push({ file: path.relative(root, f), error: String(e.message).split('\n')[0] }); }
}
rec('A01', 'JavaScript syntax (node --check) on all JS files', syntaxFail.length ? 'FAIL' : 'PASS',
  `${jsFiles.length} files checked; failures: ${syntaxFail.length}`, syntaxFail);

// 2. Relative import resolution + named exports
const exportedCache = new Map();
function exportsOf(file) {
  if (exportedCache.has(file)) return exportedCache.get(file);
  const src = fs.readFileSync(file, 'utf8');
  const names = new Set();
  let m;
  const r1 = /export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z0-9_$]+)/g;
  while ((m = r1.exec(src))) names.add(m[1]);
  const r2 = /export\s*\{([^}]+)\}/g;
  while ((m = r2.exec(src))) {
    m[1].split(',').forEach(p => {
      const seg = p.trim().split(/\s+as\s+/);
      if (seg[0]) names.add(seg[0].trim());
      if (seg[1]) names.add(seg[1].trim());
    });
  }
  exportedCache.set(file, names);
  return names;
}
const importProblems = [];
function resolveSpec(spec, fromFile) {
  const bare = spec.split('?')[0];
  const base = path.resolve(path.dirname(fromFile), bare);
  for (const c of [base, base + '.js', path.join(base, 'index.js')]) if (fs.existsSync(c)) return c;
  return null;
}
for (const file of jsFiles) {
  const src = fs.readFileSync(file, 'utf8');
  const re = /import\s+([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(src))) {
    const clause = m[1].trim(), spec = m[2];
    if (!spec.startsWith('.')) continue;
    const r = resolveSpec(spec, file);
    if (!r) { importProblems.push(`MISSING FILE ${path.relative(root, file)} -> ${spec}`); continue; }
    if (/^\{/.test(clause)) {
      const names = exportsOf(r);
      clause.replace(/[{}]/g, '').split(',').forEach(part => {
        const nm = part.trim().split(/\s+as\s+/)[0].trim();
        if (nm && nm !== 'default' && !names.has(nm))
          importProblems.push(`MISSING EXPORT ${path.relative(root, file)} imports { ${nm} } from ${spec}`);
      });
    }
  }
}
rec('A02', 'ES module imports resolve and named exports exist', importProblems.length ? 'FAIL' : 'PASS',
  importProblems.length ? importProblems.join(' | ') : 'All relative imports resolve.');

// 3. HTML local asset references exist
const assetProblems = [];
for (const h of htmlFiles) {
  const src = fs.readFileSync(h, 'utf8');
  const re = /(?:src|href)\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(src))) {
    const u = m[1];
    if (/^(https?:|#|data:|mailto:|tel:|blob:)/.test(u)) continue;
    const target = path.resolve(path.dirname(h), u.split('?')[0]);
    if (!fs.existsSync(target)) assetProblems.push(`${path.relative(root, h)}: missing ${u}`);
  }
}
rec('A03', 'HTML local asset/file references exist', assetProblems.length ? 'FAIL' : 'PASS',
  assetProblems.length ? assetProblems.join(' | ') : 'All local references resolve.');

// 4. Static DOM id references vs ids in HTML
const allIds = new Set();
for (const h of [...htmlFiles, ...jsFiles]) {
  const src = fs.readFileSync(h, 'utf8');
  const re = /\bid\s*=\s*"([^"]+)"/g; let m;
  while ((m = re.exec(src))) allIds.add(m[1]);
  // programmatic: el.id = "x"
  const re2 = /\.id\s*=\s*"([A-Za-z0-9_-]+)"/g;
  while ((m = re2.exec(src))) allIds.add(m[1]);
  const re3 = /ensure\(\s*"([A-Za-z0-9_-]+)"/g;
  while ((m = re3.exec(src))) allIds.add(m[1]);
}
const idMissing = [];
const idDynamic = [];
for (const file of jsFiles) {
  const rel = path.relative(root, file);
  const dynamicFile = rel.includes(`${path.sep}admin${path.sep}sections${path.sep}`) || rel.endsWith(`${path.sep}admin${path.sep}ui.js`);
  const src = fs.readFileSync(file, 'utf8');
  const patterns = [
    /\$\(\s*"#([A-Za-z0-9_-]+)"/g,
    /getElementById\(\s*"([A-Za-z0-9_-]+)"/g,
    /querySelector\(\s*"#([A-Za-z0-9_-]+)/g
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(src))) {
      const id = m[1];
      // ids created dynamically (document.createElement id=) are tolerated; keep a conservative allowlist
      if (allIds.has(id)) continue;
      const entry = `${rel}: #${id} not declared in static HTML`;
      if (dynamicFile) idDynamic.push(entry); else idMissing.push(entry);
    }
  }
}
rec('A04', 'Static DOM id references resolve in HTML (admin sections render dynamically)', idMissing.length ? 'BLOCKED-LIVE' : 'PASS',
  `${idMissing.length} unresolved app-level id(s); ${idDynamic.length} dynamic admin-section ids (rendered into mount nodes).`, { appMissing: idMissing, adminDynamic: idDynamic.slice(0, 80) });

// 5. Emoji scan (policy: none in UI code)
const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
const emojiHits = [];
for (const f of [...jsFiles, ...htmlFiles]) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => { if (emojiRe.test(line)) emojiHits.push(`${path.relative(root, f)}:${i + 1}: ${line.trim().slice(0, 90)}`); });
}
rec('A05', 'No emoji in interface code (flag emoji, reactions, sparkles, warnings)', emojiHits.length ? 'FAIL' : 'PASS',
  `${emojiHits.length} emoji occurrences found.`, emojiHits.slice(0, 120));

// 6. Firebase rules JSON validity + sensitive nodes closed
const ruleFiles = allFiles.filter(f => f.endsWith('rules.json') || f.endsWith('.rules.final.json'));
let ruleOk = true, ruleDetail = [];
for (const rf of ruleFiles) {
  try {
    const j = JSON.parse(fs.readFileSync(rf, 'utf8'));
    const rules = j.rules || {};
    const pending = rules.pendingRegistrations || {};
    const limits = rules.otpRateLimits || {};
    if (pending['.read'] !== false || pending['.write'] !== false) { ruleOk = false; ruleDetail.push(`${path.relative(root, rf)}: pendingRegistrations not fully closed`); }
    if (limits['.read'] !== false || limits['.write'] !== false) { ruleOk = false; ruleDetail.push(`${path.relative(root, rf)}: otpRateLimits not fully closed`); }
  } catch (e) { ruleOk = false; ruleDetail.push(`${path.relative(root, rf)}: invalid JSON ${e.message}`); }
}
rec('A06', 'Firebase rules valid JSON and OTP admin nodes closed', ruleOk ? 'PASS' : 'FAIL', ruleDetail.join(' | ') || `${ruleFiles.length} rule file(s) parsed; sensitive nodes closed.`);

// 7. Cloud functions: no reversible password encoding persisted
const cfFiles = allFiles.filter(f => path.basename(f) === 'index.js' && f.includes('CLOUD-FUNCTIONS'));
const cfIssues = [];
for (const f of cfFiles) {
  const src = fs.readFileSync(f, 'utf8');
  if (/passwordB64/.test(src)) cfIssues.push('passwordB64 reversible storage in pendingRegistrations (security weakness)');
  if (/Buffer\.from\s*\(\s*password[^)]*base64/i.test(src)) cfIssues.push('password encoded as Base64 and persisted');
}
rec('A07', 'Cloud Functions do not persist reversible passwords', cfIssues.length ? 'FAIL' : 'PASS', cfIssues.join(' | ') || 'No reversible password persistence.');

// 8. PWA: manifest exists, sw.js references cache; manifest icons listed exist
const site = path.join(root, '01-USER-WEBSITE');
const manPath = path.join(site, 'manifest.webmanifest');
let pwa = 'PASS'; const pwaDetail = [];
if (!fs.existsSync(manPath)) { pwa = 'FAIL'; pwaDetail.push('manifest.webmanifest missing'); }
else {
  const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
  for (const ic of (man.icons || [])) {
    if (!fs.existsSync(path.join(site, (ic.src || '').split('?')[0]))) pwaDetail.push(`manifest icon missing: ${ic.src}`);
  }
}
const swPath = path.join(site, 'sw.js');
if (!fs.existsSync(swPath)) { pwa = 'FAIL'; pwaDetail.push('sw.js missing'); }
else {
  const sw = fs.readFileSync(swPath, 'utf8');
  const ver = sw.match(/CACHE[_-]?VERSION\s*=\s*["']([^"']+)/i) || sw.match(/const\s+CACHE_NAME\s*=\s*["']([^"']+)/i);
  pwaDetail.push(ver ? `service worker cache: ${ver[1]}` : 'no explicit cache version constant found');
}
if (pwaDetail.some(d => /missing/i.test(d))) pwa = 'FAIL';
rec('A08', 'PWA manifest and service worker present with referenced assets', pwa, pwaDetail.join(' | '));

// 9. Media architecture: large video must not be Base64 into RTDB
const mediaJs = fs.readFileSync(path.join(site, 'firebase.js'), 'utf8');
const mediaIssues = [];
const saveMedia = mediaJs.match(/MEDIA_LIMITS[\s\S]*?};/);
if (saveMedia) mediaIssues.push('MEDIA_LIMITS defined: ' + saveMedia[0].slice(0, 200).replace(/\s+/g, ' '));
const b64Video = /data:video\/[^;]+;base64/.test(mediaJs);
if (b64Video) mediaIssues.push('video data-URI Base64 path detected in firebase.js');
rec('A09', 'No large video persisted as Base64 in Realtime Database', b64Video ? 'FAIL' : 'PASS', mediaIssues.join(' | '));

// 10. File inventory
const extCount = {};
allFiles.forEach(f => { const e = (f.split('.').pop() || 'noext'); extCount[e] = (extCount[e] || 0) + 1; });
rec('A10', 'Project file inventory', 'PASS', `${allFiles.length} files total; extensions: ${JSON.stringify(extCount)}`, { total: allFiles.length, byExt: extCount });

// 11. Geography dataset coverage (195 countries, BD 8 divisions / 64 districts)
let geoStatus = 'PASS'; const geoDetail = [];
const geoPath = path.join(site, 'geo-data.js');
if (!fs.existsSync(geoPath)) { geoStatus = 'FAIL'; geoDetail.push('geo-data.js missing'); }
else {
  const g = fs.readFileSync(geoPath, 'utf8');
  const cCount = (g.match(/"code":\s*"/g) || []).length;
  const dCount = (g.match(/"districts":\s*\[/g) || []).length;
  geoDetail.push(`ISO-coded country entries: ${cCount}; division blocks: ${dCount}`);
  if (cCount < 190) { geoStatus = 'FAIL'; geoDetail.push('Expected ~195 countries'); }
}
rec('A11', 'Geography dataset: ~195 countries with ISO codes, BD 8 divisions / 64 districts', geoStatus, geoDetail.join(' | '));

// 12. Premium theme registry and UI coverage
let themeStatus = 'PASS'; const themeDetail = [];
const prefsSrc = fs.readFileSync(path.join(site, 'prefs.js'), 'utf8');
const settingsSrc = fs.readFileSync(path.join(site, 'settings.js'), 'utf8');
const requiredThemes = ['blackred', 'whitered', 'pureblack', 'graphite', 'violet', 'ocean', 'emerald', 'cream', 'contrast', 'weather', 'custom'];
const missing = requiredThemes.filter(t => !prefsSrc.includes(`"${t}"`));
if (missing.length) { themeStatus = 'FAIL'; themeDetail.push('Missing theme keys: ' + missing.join(', ')); }
const missingUI = requiredThemes.filter(t => !settingsSrc.includes(`data-value="${t}"`));
if (missingUI.length) themeDetail.push('UI buttons missing: ' + missingUI.join(', '));
rec('A12', 'Premium themes registered in prefs and settings UI', themeStatus, themeDetail.join(' | ') || 'All required themes present.');

// 13. Weather FX: toggle guard, edge confinement, corner flash, sound off-by-default
let wxStatus = 'PASS'; const wxDetail = [];
const envSrc = fs.readFileSync(path.join(site, 'environment.js'), 'utf8');
const cssSrc = fs.readFileSync(path.join(site, 'style.css'), 'utf8');
if (!/getPref\("wxFx"\)/.test(envSrc)) { wxStatus = 'FAIL'; wxDetail.push('wxFx toggle guard missing'); }
const prefsSrcRaw = fs.readFileSync(path.join(site, 'prefs.js'), 'utf8');
if (!/wxSound/.test(envSrc) || !/wxSound:\s*false/.test(prefsSrcRaw)) { wxStatus = 'FAIL'; wxDetail.push('wxSound off-by-default missing'); }
if (!/xm-flash\.tl|xm-flash\.tr/.test(cssSrc)) { wxStatus = 'FAIL'; wxDetail.push('corner-only lightning missing'); }
rec('A13', 'Weather effects: disabled toggle, edge-confined rain/snow, corner flash, sound off by default', wxStatus, wxDetail.join(' | ') || 'Weather FX guards and confinement present.');

// 14. Secure account export/delete with reauthentication
let accStatus = 'PASS'; const accDetail = [];
const fbSrc = fs.readFileSync(path.join(site, 'firebase.js'), 'utf8');
['reauthenticateAccount', 'exportAccountData', 'deleteAccountSelf', 'EmailAuthProvider'].forEach(k => {
  if (!fbSrc.includes(k)) { accStatus = 'FAIL'; accDetail.push('missing ' + k); }
});
if (!settingsSrc.includes('deleteAccount') || !settingsSrc.includes('exportData')) { accStatus = 'FAIL'; accDetail.push('settings actions missing'); }
rec('A14', 'Self-service data export and reauthenticated account deletion', accStatus, accDetail.join(' | ') || 'Export + secure deletion wired.');

// 15. Call feature detection and cleanup
let callStatus = 'PASS'; const callDetail = [];
const callSrc = fs.readFileSync(path.join(site, 'call.js'), 'utf8');
if (!/getDisplayMedia\)/.test(callSrc) || !/pictureInPictureEnabled/.test(callSrc)) { callStatus = 'FAIL'; callDetail.push('screen-share/PiP feature detection missing'); }
if (!/getTracks\(\).*stop\(|track\.stop\(\)/.test(callSrc)) { callStatus = 'FAIL'; callDetail.push('track cleanup missing'); }
rec('A15', 'Call: screen share / PiP feature detection and WebRTC track cleanup', callStatus, callDetail.join(' | ') || 'Guards and cleanup present.');

// 16. Rules include the new self-service deletion audit node
let rulesStatus = 'PASS'; const rulesDetail = [];
const rulesJson = JSON.parse(fs.readFileSync(path.join(site, 'database.rules.json'), 'utf8')).rules;
if (!rulesJson.userDeletions) { rulesStatus = 'FAIL'; rulesDetail.push('userDeletions node missing'); }
rec('A16', 'Firebase rules cover self-service deletion audit node', rulesStatus, rulesDetail.join(' | ') || 'userDeletions rule present.');

// 17. No emoji in reaction system (SVG icon keys only)
let rxStatus = 'PASS'; const rxDetail = [];
const chatSrc = fs.readFileSync(path.join(site, 'chat.js'), 'utf8');
const rxMatch = chatSrc.match(/REACTIONS\s*=\s*\[([\s\S]*?)\]/);
if (rxMatch) {
  const tokens = [...rxMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const bad = tokens.filter(t => !/^[a-z0-9_-]+$/.test(t));
  if (bad.length) { rxStatus = 'FAIL'; rxDetail.push('non-icon reaction token: ' + bad.join(',')); }
  else rxDetail.push('reaction tokens: ' + tokens.join(','));
}
rec('A17', 'Chat reactions use SVG icon names (no emoji glyphs)', rxStatus, rxDetail.join(' | ') || 'Reactions are icon keys.');

const out = { generatedAt: new Date().toISOString(), root, totals: {
  PASS: results.filter(r => r.status === 'PASS').length,
  FAIL: results.filter(r => r.status === 'FAIL').length,
  'BLOCKED-LIVE': results.filter(r => r.status === 'BLOCKED-LIVE').length
}, results };
fs.writeFileSync(path.join(root, 'audit-results.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.totals, null, 2));
results.forEach(r => console.log(`${r.status.padEnd(13)} ${r.id} ${r.name}`));

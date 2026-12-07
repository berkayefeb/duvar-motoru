// Duvar Motoru — macOS host (JXA stay-open applet).
// Shows the gallery window and renders the chosen wallpaper (an HTML page) behind the desktop icons on every screen.
// Built-in wallpapers live in the app bundle (Contents/Resources/site). Character wallpapers are made from the
// user's own pictures: every image under ~/Pictures/Duvar Motoru Karakterler/<Karakter adı>/ is converted once
// by the gallery page and stored in ~/Library/Application Support/DuvarMotoru/karakterler.
ObjC.import('Cocoa');
ObjC.import('WebKit');
ObjC.import('CoreGraphics');
ObjC.import('ServiceManagement');

var SITE = $.NSBundle.mainBundle.resourcePath.js + '/site/';
var HOME = $.NSHomeDirectory().js;
var USERDIR = HOME + '/Pictures/Duvar Motoru Karakterler/';
var STORE = HOME + '/Library/Application Support/DuvarMotoru/karakterler/';
var fm = $.NSFileManager.defaultManager;
var defs = $.NSUserDefaults.standardUserDefaults;
var wallWins = [];
var galleryWin = null, galleryView = null;
var queue = [], queueTotal = 0;
var VER = 3;                                // bump to make every picture get converted again with the current importer

// ---------- small file helpers ----------
function mkdir(p) { fm.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(p, true, $(), null); }
function exists(p) { return fm.fileExistsAtPath(p); }
function ls(p) { var a = fm.contentsOfDirectoryAtPathError(p, null); return a.isNil() ? [] : ObjC.deepUnwrap(a); }
function isDir(p) { var a = fm.attributesOfItemAtPathError(p, null); return !a.isNil() && a.objectForKey('NSFileType').js === 'NSFileTypeDirectory'; }
function readText(p) { var s = $.NSString.stringWithContentsOfFileEncodingError(p, 4, null); return s.isNil() ? null : s.js; }
function writeText(p, s) { $(s).writeToFileAtomicallyEncodingError(p, true, 4, null); }
function fileURL(p) { return $.NSURL.fileURLWithPath(p); }

function getActive() { var v = defs.stringForKey('aktif'); return (v && !v.isNil()) ? v.js : null; }
function setActive(id) { if (id) defs.setObjectForKey($(id), 'aktif'); else defs.removeObjectForKey('aktif'); defs.synchronize; }

// ---------- the user's character pictures ----------
var IMG = /\.(png|jpe?g|webp|gif|heic|avif|bmp)$/i;
function keyOf(rel) {                       // stable id for a picture, from its path inside USERDIR
  var h = 5381; for (var i = 0; i < rel.length; i++) h = ((h * 33) ^ rel.charCodeAt(i)) >>> 0;
  return rel.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + h.toString(36);
}
function sourcePictures() {                 // [{rel, name}] — name is the folder (character) name
  var out = [];
  ls(USERDIR).forEach(function (n) {
    if (n.charAt(0) === '.') return;
    var p = USERDIR + n;
    if (isDir(p)) ls(p).forEach(function (f) { if (IMG.test(f)) out.push({ rel: n + '/' + f, name: n }); });
    else if (IMG.test(n)) out.push({ rel: n, name: n.replace(/\.[^.]+$/, '') });
  });
  return out;
}
function userList() {
  return ls(STORE).filter(function (f) { return /\.meta\.json$/.test(f); }).map(function (f) {
    try { return JSON.parse(readText(STORE + f)); } catch (e) { return null; }
  }).filter(Boolean);
}
function scan() {                           // queue new pictures, forget ones whose picture was deleted
  mkdir(USERDIR); mkdir(STORE);
  var note = USERDIR + 'BURAYA RESIM AT.txt';
  if (!exists(note)) writeText(note, 'Duvar Motoru — Karakterler\n\nBu klasörün içine karakter adıyla klasör aç (örn. "Killua") ve resimlerini içine at.\nSonra Duvar Motoru galerisinde "Yenile"ye bas: her resim otomatik olarak duvar kağıdına çevrilir ve\nkarakter adının altında sıralanır. Bir resmi silersen galeriden de kalkar.\n\nİpucu: Siyah ya da şeffaf arka planlı, karakterin net göründüğü resimler en iyi sonucu verir.\n');
  var src = sourcePictures(), keys = {};
  src.forEach(function (s) { s.key = keyOf(s.rel); keys[s.key] = true; });
  userList().forEach(function (m) {
    if (!keys[m.key]) { fm.removeItemAtPathError(STORE + m.key + '.meta.json', null); fm.removeItemAtPathError(STORE + m.key + '.data.js', null); if (getActive() === m.id) { setActive(null); showWallpaper(); } }
  });
  queue = src.filter(function (s) { var t = readText(STORE + s.key + ".meta.json"); if (!t) return true; try { return (JSON.parse(t).v || 1) < VER; } catch (e) { return true; } });
  queueTotal = queue.length;
  nextImport();
}
function nextImport() {
  if (!galleryView) return;
  if (!queue.length) { js('window.importProgress && importProgress(0, 0)'); pushState(); return; }
  var s = queue.shift();
  var d = $.NSData.dataWithContentsOfFile(USERDIR + s.rel);
  if (d.isNil()) return nextImport();
  var ext = s.rel.split('.').pop().toLowerCase(), mime = ext === 'jpg' ? 'image/jpeg' : 'image/' + ext;
  js('importProgress(' + (queueTotal - queue.length) + ',' + queueTotal + '); importImage(' + JSON.stringify({ key: s.key, name: s.name, rel: s.rel, url: 'data:' + mime + ';base64,' + d.base64EncodedStringWithOptions(0).js }) + ')');
}
function saveUser(m) {                      // result of one conversion coming back from the gallery page
  var old = null; try { old = JSON.parse(readText(STORE + m.key + ".meta.json")); } catch (e) {}
  if (m.data) {
    writeText(STORE + m.key + ".data.js", 'window.PORTRAIT=' + JSON.stringify({ w: m.w, h: m.h, data: m.data }) + ';');
    // keep the effect and colour the user (or Claude) already chose for this picture
    writeText(STORE + m.key + ".meta.json", JSON.stringify({ id: "u:" + m.key, key: m.key, name: m.name, rel: m.rel, fx: (old && old.fx) || m.fx, color: (old && old.color) || m.color, v: VER, ver: Date.now() }));
    if (getActive() === "u:" + m.key) showWallpaper();
  } else {                                  // could not be decoded: remember it so it is not retried forever
    writeText(STORE + m.key + '.meta.json', JSON.stringify({ id: "u:" + m.key, key: m.key, name: m.name, rel: m.rel, failed: true, v: VER }));
  }
  nextImport();
}

// ---------- wallpaper windows ----------
function showWallpaper() {
  wallWins.forEach(function (w) { w.orderOut(null); });
  wallWins = [];
  var id = getActive();
  if (!id) return;
  var page, inject = null;
  if (id.indexOf('u:') === 0) {
    var key = id.slice(2), meta = readText(STORE + key + '.meta.json'), data = readText(STORE + key + '.data.js');
    if (!meta || !data) return;
    meta = JSON.parse(meta);
    page = SITE + 'wallpapers/_user/index.html';
    inject = data + 'window.PORTRAIT_FX=' + JSON.stringify({ type: meta.fx, color: meta.color }) + ';';
  } else page = SITE + 'wallpapers/' + id + '/index.html';
  if (!exists(page)) return;
  var screens = $.NSScreen.screens;
  for (var i = 0; i < screens.count; i++) {
    var f = screens.objectAtIndex(i).frame;
    var w = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(f, 0, 2, false);
    w.setLevel($.CGWindowLevelForKey(2));        // desktop level, under the icons
    w.setCollectionBehavior(1 | 16 | 64);         // all Spaces, stationary, not in window cycling
    w.setIgnoresMouseEvents(true);
    w.setBackgroundColor($.NSColor.blackColor);
    w.setReleasedWhenClosed(false);
    var conf = $.WKWebViewConfiguration.alloc.init;
    if (inject) conf.userContentController.addUserScript($.WKUserScript.alloc.initWithSourceInjectionTimeForMainFrameOnly($(inject), 0, true));
    var wv = $.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0, 0, f.size.width, f.size.height), conf);
    wv.loadFileURLAllowingReadAccessToURL(fileURL(page), fileURL(SITE));
    w.setContentView(wv);
    w.orderBack(null);
    wallWins.push(w);
  }
}

function loginEnabled() { try { return $.SMAppService.mainAppService.status == 1; } catch (e) { return false; } }
function setLogin(on) {
  try { if (on) $.SMAppService.mainAppService.registerAndReturnError(null); else $.SMAppService.mainAppService.unregisterAndReturnError(null); } catch (e) {}
}

function js(src) { if (galleryView) galleryView.evaluateJavaScriptCompletionHandler(src, function (r, e) {}); }
function pushState() {
  var users = userList().filter(function (m) { return !m.failed; });
  js('window.setState && setState(' + JSON.stringify({ active: getActive(), login: loginEnabled(), users: users, store: fileURL(STORE).absoluteString.js, filter: (function () { var v = defs.stringForKey("filtre"); return (v && !v.isNil()) ? v.js : null; })() }) + ')');
}

function handle(msg) {
  if (!msg || !msg.action) return;
  if (msg.action === 'set') { setActive(msg.id); showWallpaper(); }
  else if (msg.action === 'off') { setActive(null); showWallpaper(); }
  else if (msg.action === 'login') { setLogin(!!msg.on); }
  else if (msg.action === 'quit') { $.NSApp.terminate(null); return; }
  else if (msg.action === 'hello' || msg.action === 'scan') { pushState(); scan(); return; }
  else if (msg.action === 'saveUser') { saveUser(msg); return; }
  else if (msg.action === 'openFolder') { mkdir(USERDIR); $.NSWorkspace.sharedWorkspace.openURL(fileURL(USERDIR)); return; }
  else if (msg.action === 'userFx') {
    var p = STORE + msg.key + '.meta.json', t = readText(p);
    if (t) { var m = JSON.parse(t); m.fx = msg.fx; writeText(p, JSON.stringify(m)); if (getActive() === m.id) showWallpaper(); }
    return;
  }
  pushState();
}

ObjC.registerSubclass({
  name: 'DuvarMotoruHandler',
  superclass: 'NSObject',
  protocols: ['WKScriptMessageHandler'],
  methods: {
    'userContentController:didReceiveScriptMessage:': {
      types: ['void', ['id', 'id']],
      implementation: function (ucc, message) { handle(ObjC.deepUnwrap(message.body)); }
    }
  }
});
var handler = $.DuvarMotoruHandler.alloc.init;

function showGallery() {
  if (!galleryWin) {
    var conf = $.WKWebViewConfiguration.alloc.init;
    conf.userContentController.addScriptMessageHandlerName(handler, 'duvar');
    var rect = $.NSMakeRect(0, 0, 1240, 800);
    galleryWin = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(rect, 1 | 2 | 4 | 8, 2, false);
    galleryWin.setTitle('Duvar Motoru');
    galleryWin.setReleasedWhenClosed(false);
    galleryWin.setMinSize($.NSMakeSize(760, 480));
    galleryView = $.WKWebView.alloc.initWithFrameConfiguration(rect, conf);
    // read access to the home folder so character previews can load their data from Application Support
    galleryView.loadFileURLAllowingReadAccessToURL(fileURL(SITE + "gallery.html"), fileURL(HOME));
    galleryWin.setContentView(galleryView);
    galleryWin.center;
  }
  galleryWin.makeKeyAndOrderFront(null);
  $.NSApp.activateIgnoringOtherApps(true);
}

function run() {
  showWallpaper();
  // when started at login just show the wallpaper; when opened by hand, open the gallery too
  var uptime = $.NSProcessInfo.processInfo.systemUptime;
  if (uptime > 180 || !getActive()) showGallery();
}
function reopen() { showGallery(); }
var lastSig = "";
function idle() {
  // a closed gallery is thrown away completely so its live previews stop using memory
  if (galleryWin && !galleryWin.isVisible && !queue.length) {
    galleryView.loadHTMLStringBaseURL("", $());
    galleryView.configuration.userContentController.removeScriptMessageHandlerForName("duvar");
    galleryWin.setContentView($.NSView.alloc.init);
    galleryView.removeFromSuperview;
    galleryView = null; galleryWin = null;
  }
  // pick up pictures the user drops into the character folders without pressing anything
  if (galleryWin && galleryWin.isVisible && !queue.length) {
    var sig = sourcePictures().map(function (s) { return s.rel; }).join("|");
    if (sig !== lastSig) { lastSig = sig; scan(); }
  }
  return 6;
}

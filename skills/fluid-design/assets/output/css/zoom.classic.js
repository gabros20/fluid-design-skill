// fluid-design 3.1.1 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`.
// Browser-zoom compensation as a classic script. Load it first in <head>, before the stylesheet:
//   <script src="/fluid/zoom.classic.js"></script>
// Not type="module": a module runs after first paint, so a page opened zoomed would jump.
// Or paste the last line into an inline <script>; under a hash-based CSP allow
//   script-src 'sha256-EyDImgD28nwmE1zLNodx2S0CwGpuKFdu8WbGmO+H4A4='

(function installFluidZoom(env) {
  env = env || {}
  var w = env.window || window
  var doc = env.document || document
  var nav = env.navigator || navigator
  var MAC = /Mac|iPhone|iPad/.test(nav.platform || nav.userAgent)
  var NATIVE = MAC ? [1, 2, 3] : [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4]
  var TOLERANCE = 0.04

  var SAFARI = !nav.userAgentData && /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(nav.userAgent)
  var SAFARI_STEPS = [1.15, 1.25, 1.5, 1.75, 2, 2.5, 3]

  function detectSafari() {
    var ow = w.outerWidth
    var iw = w.innerWidth
    var oh = w.outerHeight
    var ih = w.innerHeight
    if (!ow || !iw || !oh || !ih || w.top !== w.self) return null
    var z = ow / iw
    if (z < 1.05) return 1
    var step = 1
    for (var i = 0; i < SAFARI_STEPS.length; i++) if (Math.abs(SAFARI_STEPS[i] - z) / SAFARI_STEPS[i] < 0.01) step = SAFARI_STEPS[i]
    if (step === 1) return 1
    var toolbar = oh - ih * step
    return toolbar >= 0 && toolbar <= 150 ? step : 1
  }

  function detect() {
    if (SAFARI) return detectSafari()
    if (!nav.userAgentData) return 1
    var ow = w.outerWidth
    var iw = w.innerWidth
    var oh = w.outerHeight
    var ih = w.innerHeight
    var dpr = w.devicePixelRatio || 1
    if (!ow || !iw || !oh || !ih || w.top !== w.self) return null
    var r = ow / iw
    var best = 1
    var bestErr = Infinity
    for (var i = 0; i < NATIVE.length; i++) {
      var z = dpr / NATIVE[i]
      var err = Math.abs(z - r) / r
      if (err < bestErr) {
        bestErr = err
        best = z
      }
    }
    if (bestErr > TOLERANCE) return 1
    best = Math.min(4, Math.max(1, best))
    if (best === 1) return 1
    var toolbar = oh - ih * best
    return toolbar >= 0 && toolbar <= 200 ? best : 1
  }

  /** @type {CSSStyleSheet | null} */
  var sheet = null
  var adopt = false
  try {
    if ('adoptedStyleSheets' in doc && typeof w.CSSStyleSheet === 'function') {
      var created = new w.CSSStyleSheet()
      adopt = typeof created.replaceSync === 'function'
      sheet = created
    }
  } catch (e) {
    adopt = false
  }
  /** @param {string} value */
  function write(value) {
    if (adopt && sheet) {
      sheet.replaceSync(':root { --fluid-zoom: ' + value + ' }')
      if (doc.adoptedStyleSheets.indexOf(sheet) < 0) doc.adoptedStyleSheets = doc.adoptedStyleSheets.concat([sheet])
    } else {
      doc.documentElement.style.setProperty('--fluid-zoom', value)
    }
  }

  var last = ''
  var tries = 0
  function apply() {
    var z = detect()
    if (z === null) {
      if (w.top === w.self && tries++ < 30) w.requestAnimationFrame(apply)
      z = 1
    }
    var value = String(Math.round(z * 1000) / 1000)
    if (value === last) return
    var first = last === ''
    last = value
    if (!adopt && first && value === '1') return
    write(value)
  }

  /** @type {MediaQueryList | null} */
  var mq = null
  function watchDpr() {
    if (mq) mq.removeEventListener('change', onDpr)
    var query = w.matchMedia('(resolution: ' + (w.devicePixelRatio || 1) + 'dppx)')
    query.addEventListener('change', onDpr)
    mq = query
  }
  function onDpr() {
    apply()
    watchDpr()
  }

  apply()
  watchDpr()
  w.addEventListener('resize', apply)
  w.addEventListener('load', apply)
  return function cleanup() {
    w.removeEventListener('resize', apply)
    w.removeEventListener('load', apply)
    if (mq) mq.removeEventListener('change', onDpr)
  }
})();

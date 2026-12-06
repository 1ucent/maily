/*!
 * Maily — preview.js
 * Renders the email inside a sandboxed iframe. The iframe is created with
 * sandbox="allow-same-origin" (no allow-scripts, no allow-forms, no
 * allow-popups, no allow-top-navigation) and the preview document also
 * carries its own CSP that forbids scripts outright.
 */
(function (global) {
  'use strict';

  var Maily = (global.Maily = global.Maily || {});

  var CSP =
    '<meta http-equiv="Content-Security-Policy" content="' +
    "default-src 'none'; " +
    "img-src 'self' data: http: https:; " +
    "style-src 'unsafe-inline'; " +
    "script-src 'none'; object-src 'none'; frame-src 'none'; " +
    "base-uri 'none'; form-action 'none'" +
    '">';

  var frame = null;
  var device = 'desktop';
  var lastHtml = '';
  var lastScroll = 0;
  var timer = null;

  function injectCsp(html) {
    if (html.indexOf('<head>') === -1) return CSP + html;
    return html.replace('<head>', '<head>' + CSP);
  }

  function readScroll() {
    try {
      return frame.contentWindow ? frame.contentWindow.scrollY || 0 : 0;
    } catch (err) {
      return 0;
    }
  }

  function apply(html, keepScroll) {
    if (!frame) return;
    lastScroll = keepScroll ? readScroll() : 0;
    lastHtml = html;
    frame.srcdoc = injectCsp(html);
  }

  function restoreScroll() {
    if (!frame || !lastScroll) return;
    try {
      if (frame.contentWindow) frame.contentWindow.scrollTo(0, lastScroll);
    } catch (err) {
      /* opaque origin: nothing to restore */
    }
  }

  function mount(element) {
    frame = element;
    if (!frame) return;
    /* Re-assert the sandbox on every mount: never trust markup for this. */
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('loading', 'eager');
    frame.addEventListener('load', restoreScroll);
    frame.addEventListener('error', function () {
      /* Failing to load remote images must never block the editor. */
    });
  }

  function render(baseplate, options) {
    var opts = options || {};
    if (!frame) return lastHtml;
    var html = Maily.email.build(baseplate, { preview: true });
    if (!opts.immediate) {
      if (timer) clearTimeout(timer);
      var pendingHtml = html;
      timer = setTimeout(function () {
        timer = null;
        apply(pendingHtml, true);
      }, 120);
      return html;
    }
    if (timer) { clearTimeout(timer); timer = null; }
    apply(html, true);
    return html;
  }

  function setDevice(next) {
    device = next === 'mobile' ? 'mobile' : 'desktop';
    if (frame && frame.parentElement) {
      frame.parentElement.setAttribute('data-device', device);
    }
    return device;
  }

  function getDevice() {
    return device;
  }

  function getHtml() {
    return lastHtml;
  }

  Maily.preview = {
    mount: mount,
    render: render,
    setDevice: setDevice,
    device: getDevice,
    html: getHtml,
    csp: CSP
  };
})(typeof window !== 'undefined' ? window : globalThis);

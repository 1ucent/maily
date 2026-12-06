/*!
 * Maily — sanitize.js
 * All user supplied content passes through this file before it is placed
 * inside the preview iframe or the exported email document.
 *
 * Threat model: a user pastes (or a tampered localStorage entry contains)
 * markup, event handlers, javascript: URLs, data: HTML documents, huge
 * strings, etc. Nothing here trusts the caller.
 */
(function (global) {
  'use strict';

  var Maily = (global.Maily = global.Maily || {});
  var util = Maily.util;
  var limits = Maily.limits;

  /* Tags that are always removed together with their content. */
  var DANGEROUS_TAGS = [
    'script', 'style', 'object', 'embed', 'iframe', 'frame', 'frameset', 'applet',
    'meta', 'link', 'base', 'form', 'input', 'button', 'select', 'textarea', 'option',
    'svg', 'math', 'noscript', 'template', 'audio', 'video', 'source', 'track', 'portal'
  ];

  /* Tags that survive rich text fields (nothing else is kept). */
  var ALLOWED_TAGS = [
    'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'ins', 'mark', 'small',
    'br', 'p', 'div', 'span', 'a', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
    'h1', 'h2', 'h3', 'h4', 'hr'
  ];

  var ENTITIES = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
    tab: '\t', newline: '\n', colon: ':', sol: '/', lpar: '(', rpar: ')',
    semi: ';', equals: '=', quest: '?', num: '#', period: '.', comma: ',',
    grave: '`', bsol: '\\', excl: '!', percnt: '%', commat: '@', dollar: '$'
  };

  function clamp(value, max) {
    return util.clamp(value, typeof max === 'number' ? max : limits.text);
  }

  function stripControl(value) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .replace(/\r\n?/g, '\n');
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"'`]/g, function (ch) {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        case '`': return '&#96;';
        default: return ch;
      }
    });
  }

  /** Decodes HTML entities without needing a DOM (used for URL checks). */
  function decodeEntities(value, passes) {
    var str = String(value == null ? '' : value);
    var rounds = typeof passes === 'number' ? passes : 3;
    for (var i = 0; i < rounds; i += 1) {
      var next = str
        .replace(/&#x([0-9a-f]+);?/gi, function (m, hex) {
          var code = parseInt(hex, 16);
          return isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
        })
        .replace(/&#(\d+);?/g, function (m, dec) {
          var code = parseInt(dec, 10);
          return isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
        })
        .replace(/&([a-z][a-z0-9]*);?/gi, function (m, name) {
          var key = name.toLowerCase();
          return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : m;
        });
      if (next === str) break;
      str = next;
    }
    return str;
  }

  /**
   * Removes script/style/object/embed/iframe blocks, inline event handlers and
   * javascript: / vbscript: / data:text/html payloads from arbitrary input.
   * Also applied to plain text fields so pasted snippets never survive
   * verbatim anywhere in the pipeline.
   */
  function stripDangerous(markup) {
    var str = String(markup == null ? '' : markup);
    var blockTags = DANGEROUS_TAGS.join('|');
    /* <script>…</script>, <style>…</style>, <object>…</object> … with content */
    str = str.replace(
      new RegExp('<\\s*(' + blockTags + ')\\b[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>', 'gi'),
      ''
    );
    /* Unclosed / self-closing variants of the same tags */
    str = str.replace(new RegExp('<\\s*\\/?\\s*(' + blockTags + ')\\b[^>]*>', 'gi'), '');
    /* Inline event handlers: onclick=…, onerror=…, onload=… */
    str = str.replace(/\son[a-z]{2,}\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    /* Attribute based script URLs */
    str = str.replace(
      /\b(href|src|action|formaction|xlink:href|data)\s*=\s*("|')?\s*(javascript|vbscript|data\s*:\s*text\/html|livescript)\s*:[^"'>\s]*\2?/gi,
      ''
    );
    /* Bare scheme tokens */
    str = str.replace(/(?:javascript|vbscript|livescript)\s*:/gi, '');
    str = str.replace(/data\s*:\s*text\/html/gi, '');
    /* CSS expression() and url(javascript:) */
    str = str.replace(/expression\s*\(/gi, '');
    str = str.replace(/url\s*\(\s*(['"]?)\s*(?:javascript|vbscript)\s*:[^)]*\)/gi, '');
    return str;
  }

  /** Plain text -> escaped, dangerous markup stripped, length capped. */
  function plain(value, max) {
    var str = clamp(stripControl(value), max);
    return escapeHtml(stripDangerous(str));
  }

  /** Plain text -> escaped with newlines preserved as <br>. */
  function plainMultiline(value, max) {
    var str = clamp(stripControl(value), max);
    return plain(str, max).replace(/\n{3,}/g, '\n\n').replace(/\n/g, '<br>');
  }

  /** Plain text normalised for storage / attributes (not HTML escaped). */
  function text(value, max) {
    return clamp(stripControl(value), max);
  }

  /**
   * URL sanitizer. Only http(s), mailto and tel are allowed.
   * Images may additionally use base64 raster data URLs.
   * Everything else (javascript:, vbscript:, data:text/html, file:, blob:,
   * relative paths) resolves to '' so the caller renders nothing.
   */
  function safeUrl(value, options) {
    var opts = options || {};
    var raw = clamp(String(value == null ? '' : value).trim(), limits.url);
    if (!raw) return '';
    var cleaned = raw.replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
    var probe = decodeEntities(cleaned).replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
    var match = /^([a-z][a-z0-9+.\-]*):/i.exec(probe);
    if (!match) return '';
    var scheme = match[1].toLowerCase();
    if (scheme === 'http' || scheme === 'https') return cleaned;
    if (!opts.image && (scheme === 'mailto' || scheme === 'tel')) return cleaned;
    if (opts.image && scheme === 'data') {
      /* Raster images only — SVG can carry script payloads. */
      return /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+\/=]+$/i.test(probe) ? probe : '';
    }
    return '';
  }

  function safeImageUrl(value) {
    return safeUrl(value, { image: true });
  }
  /* ---------------------------- rich text ---------------------------- */

  function hasDom() {
    return typeof document !== 'undefined' && !!document.createElement;
  }

  function sanitizeChildren(root) {
    var children = Array.prototype.slice.call(root.childNodes || []);
    children.forEach(function (child) {
      /* Text node: kept. Comments / CDATA / PI: dropped. */
      if (child.nodeType === 3) return;
      if (child.nodeType !== 1) {
        root.removeChild(child);
        return;
      }
      var tag = child.tagName.toLowerCase();
      if (DANGEROUS_TAGS.indexOf(tag) !== -1) {
        root.removeChild(child); /* drop element and its content */
        return;
      }
      if (ALLOWED_TAGS.indexOf(tag) === -1) {
        /* Unknown but harmless wrapper (e.g. <font>): keep text only. */
        var fragment = document.createDocumentFragment();
        while (child.firstChild) fragment.appendChild(child.firstChild);
        sanitizeChildren(fragment);
        root.replaceChild(fragment, child);
        return;
      }
      /* Strip every attribute except a validated href/title on anchors. */
      Array.prototype.slice.call(child.attributes || []).forEach(function (attr) {
        var name = attr.name.toLowerCase();
        var keep = tag === 'a' && (name === 'href' || name === 'title');
        if (!keep) child.removeAttribute(attr.name);
      });
      if (tag === 'a') {
        var href = child.getAttribute('href');
        var url = href ? safeUrl(href) : '';
        if (url) {
          child.setAttribute('href', url);
          child.setAttribute('target', '_blank');
          child.setAttribute('rel', 'noopener noreferrer');
        } else {
          child.removeAttribute('href');
        }
        var title = child.getAttribute('title');
        if (title) child.setAttribute('title', clamp(title, 160));
      }
      sanitizeChildren(child);
    });
  }

  /**
   * Allowlisted rich text. Falls back to escaped plain text when no DOM is
   * available (unit tests), so the output is always inert.
   */
  function rich(value, max) {
    var cap = typeof max === 'number' ? max : limits.richText;
    var str = clamp(stripControl(value), cap);
    if (!hasDom()) return plain(str, cap);
    var tpl = document.createElement('template'); /* inert: no script execution */
    tpl.innerHTML = str;
    sanitizeChildren(tpl.content);
    return tpl.innerHTML;
  }

  Maily.sanitize = {
    escapeHtml: escapeHtml,
    stripDangerous: stripDangerous,
    stripControl: stripControl,
    decodeEntities: decodeEntities,
    plain: plain,
    plainMultiline: plainMultiline,
    text: text,
    safeUrl: safeUrl,
    safeImageUrl: safeImageUrl,
    rich: rich,
    clamp: clamp,
    dangerousTags: DANGEROUS_TAGS,
    allowedTags: ALLOWED_TAGS
  };
})(typeof window !== 'undefined' ? window : globalThis);


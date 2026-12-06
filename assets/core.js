/*!
 * Maily — core.js
 * Shared primitives: limits, safe numeric helpers, themes, font stacks.
 * No DOM access, no storage access: this file must stay environment agnostic.
 */
(function (global) {
  'use strict';

  var Maily = (global.Maily = global.Maily || {});

  /* ------------------------------------------------------------------ *
   * Input caps. Every user supplied string is clamped to one of these
   * before it reaches the model, the preview or the exported document.
   * ------------------------------------------------------------------ */
  var limits = Object.freeze({
    name: 60,
    title: 160,
    subtitle: 220,
    text: 4000,
    richText: 4000,
    alt: 180,
    url: 2048,
    label: 40,
    ornament: 24,
    logo: 2048,
    preheader: 140,
    address: 400,
    html: 4000
  });

  function clamp(value, max) {
    var str = value == null ? '' : String(value);
    if (typeof max !== 'number' || max < 0) return str;
    return str.length > max ? str.slice(0, max) : str;
  }

  function toInt(value, fallback, min, max) {
    var num = typeof value === 'number' ? value : parseInt(value, 10);
    if (!isFinite(num)) num = fallback;
    num = Math.round(num);
    if (typeof min === 'number' && num < min) num = min;
    if (typeof max === 'number' && num > max) num = max;
    return num;
  }

  function oneOf(value, allowed, fallback) {
    return allowed.indexOf(value) === -1 ? fallback : value;
  }

  function isHex(value, allowAlpha) {
    if (typeof value !== 'string') return false;
    return allowAlpha
      ? /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
      : /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
  }

  /** Normalises a hex colour to #rrggbb (or #rrggbbaa) or returns fallback. */
  function color(value, fallback) {
    var raw = typeof value === 'string' ? value.trim() : '';
    if (!isHex(raw, true)) return fallback;
    if (raw.length === 4) {
      return '#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
    }
    if (raw.length === 5) {
      return ('#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3] + raw[4] + raw[4]).toLowerCase();
    }
    return raw.toLowerCase();
  }

  var uidCounter = 0;
  function uid(prefix) {
    uidCounter += 1;
    var random;
    try {
      if (global.crypto && typeof global.crypto.randomUUID === 'function') {
        random = global.crypto.randomUUID().replace(/-/g, '').slice(0, 10);
      }
    } catch (err) {
      random = '';
    }
    if (!random) {
      random = Math.random().toString(36).slice(2, 10) + uidCounter.toString(36);
    }
    return (prefix || 'id') + '_' + random;
  }

  function debounce(fn, wait) {
    var timer = null;
    return function debounced() {
      var args = arguments;
      var self = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(self, args);
      }, wait || 120);
    };
  }

  function formatDate(timestamp) {
    var date = new Date(timestamp || Date.now());
    if (isNaN(date.getTime())) return '';
    try {
      return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch (err) {
      return date.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function relativeDate(timestamp) {
    var then = new Date(timestamp || Date.now()).getTime();
    if (!isFinite(then)) return '';
    var diff = Date.now() - then;
    var minute = 60000;
    var hour = 60 * minute;
    var day = 24 * hour;
    if (diff < minute) return 'just now';
    if (diff < hour) return Math.floor(diff / minute) + ' min ago';
    if (diff < day) return Math.floor(diff / hour) + ' hr ago';
    if (diff < 7 * day) return Math.floor(diff / day) + ' day' + (diff < 2 * day ? '' : 's') + ' ago';
    return formatDate(then).split(',')[0];
  }

  /* ------------------------------------------------------------------ *
   * Themes. A theme seeds background / text / accent / typeface, the
   * user can override each of those colours afterwards (theme -> custom).
   * ------------------------------------------------------------------ */
  var FONTS = {
    system: {
      label: 'System sans',
      stack: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    },
    serif: {
      label: 'Serif',
      stack: "Georgia, 'Times New Roman', Times, serif"
    },
    grotesk: {
      label: 'Grotesk',
      stack: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', sans-serif"
    }
  };

  var themes = [
    { id: 'paper', label: 'Paper', bg: '#ffffff', text: '#0f172a', accent: '#4f46e5', font: 'system' },
    { id: 'cloud', label: 'Cloud', bg: '#f2f4f8', text: '#111827', accent: '#2563eb', font: 'system' },
    { id: 'midnight', label: 'Midnight', bg: '#0b1220', text: '#e7edff', accent: '#8b9dff', font: 'system' },
    { id: 'forest', label: 'Forest', bg: '#0c2a22', text: '#e6f4ec', accent: '#5ae6a5', font: 'grotesk' },
    { id: 'sand', label: 'Sand', bg: '#fbf3e5', text: '#40382c', accent: '#b45309', font: 'serif' },
    { id: 'rose', label: 'Rose', bg: '#fff1f4', text: '#43121f', accent: '#db2777', font: 'serif' },
    { id: 'mono', label: 'Mono', bg: '#ffffff', text: '#111111', accent: '#111111', font: 'grotesk' }
  ];

  function themeById(id) {
    for (var i = 0; i < themes.length; i += 1) {
      if (themes[i].id === id) return themes[i];
    }
    return null;
  }

  function fontStack(key) {
    return (FONTS[key] || FONTS.system).stack;
  }

  Maily.limits = limits;
  Maily.themes = themes;
  Maily.util = {
    clamp: clamp,
    toInt: toInt,
    oneOf: oneOf,
    isHex: isHex,
    color: color,
    uid: uid,
    debounce: debounce,
    formatDate: formatDate,
    relativeDate: relativeDate,
    themeById: themeById,
    fontStack: fontStack,
    fonts: FONTS
  };
})(typeof window !== 'undefined' ? window : globalThis);

/*!
 * Ciao — store.js
 * Everything Ciao keeps lives in this browser (localStorage). There is no
 * account, no sync and no server. Data read back from storage is treated as
 * untrusted and normalised through the same validators as live input.
 */
(function (global) {
  'use strict';

  var Ciao = (global.Ciao = global.Ciao || {});
  var util = Ciao.util;
  var S = Ciao.sanitize;

  var KEYS = {
    library: 'ciao.v1.library',
    prefs: 'ciao.v1.prefs'
  };

  /* Keys used before the Ciao rebrand; migrated once on load. */
  var LEGACY_KEYS = {
    library: 'maily.v1.library',
    prefs: 'maily.v1.prefs'
  };

  var storage = (function () {
    try {
      var probe = '__ciao_probe__';
      global.localStorage.setItem(probe, '1');
      global.localStorage.removeItem(probe);
      return global.localStorage;
    } catch (err) {
      return null; /* private mode / disabled storage: fall back to memory */
    }
  })();

  var memory = {};

  /**
   * One-time move from the pre-rebrand keys so baseplates created as “Maily”
   * survive the rename. New keys win; the old ones are cleaned up.
   */
  function migrateLegacyKeys() {
    if (!storage) return;
    Object.keys(LEGACY_KEYS).forEach(function (name) {
      try {
        var legacy = storage.getItem(LEGACY_KEYS[name]);
        if (legacy == null) return;
        if (storage.getItem(KEYS[name]) == null) storage.setItem(KEYS[name], legacy);
        storage.removeItem(LEGACY_KEYS[name]);
      } catch (err) {
        /* ignore: a failed migration must never block the editor */
      }
    });
  }

  migrateLegacyKeys();

  function readRaw(key) {
    try {
      return storage ? storage.getItem(key) : memory[key] || null;
    } catch (err) {
      return null;
    }
  }

  function writeRaw(key, value) {
    try {
      if (storage) storage.setItem(key, value);
      else memory[key] = value;
      return true;
    } catch (err) {
      memory[key] = value;
      return false;
    }
  }

  function removeRaw(key) {
    try {
      if (storage) storage.removeItem(key);
      delete memory[key];
    } catch (err) {
      delete memory[key];
    }
  }
  function readJson(key, fallback) {
    var raw = readRaw(key);
    if (!raw) return fallback;
    try {
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (err) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      return writeRaw(key, JSON.stringify(value));
    } catch (err) {
      return false;
    }
  }

  var LOGO_POSITIONS = ['top', 'bottom'];
  var ALIGNMENTS = ['left', 'center', 'right'];

  function defaultSettings() {
    return {
      bg: '#ffffff',
      text: '#0f172a',
      accent: '#4f46e5',
      font: 'system',
      width: 600,
      preheader: '',
      logo: { src: '', size: 96, position: 'top', align: 'left', offset: 0 }
    };
  }

  function normalizeLogo(input) {
    var src = input && typeof input === 'object' ? input : {};
    return {
      src: S.safeImageUrl(src.src),
      size: util.toInt(src.size, 96, 24, 200),
      position: util.oneOf(src.position, LOGO_POSITIONS, 'top'),
      align: util.oneOf(src.align, ALIGNMENTS, 'left'),
      offset: util.toInt(src.offset, 0, 0, 100)
    };
  }

  function normalizeSettings(input) {
    var src = input && typeof input === 'object' ? input : {};
    var base = defaultSettings();
    return {
      bg: util.color(src.bg, base.bg),
      text: util.color(src.text, base.text),
      accent: util.color(src.accent, base.accent),
      font: util.fonts[src.font] ? src.font : base.font,
      width: util.toInt(src.width, base.width, 480, 680),
      preheader: S.text(src.preheader, Ciao.limits.preheader),
      logo: normalizeLogo(src.logo)
    };
  }

  function normalizeBlocks(input) {
    if (!Array.isArray(input)) return [];
    return input.map(function (block) {
      return Ciao.modules.sanitizeBlock(block);
    }).filter(Boolean);
  }

  /** Turns anything into a safe, complete baseplate object. */
  function normalize(input) {
    var src = input && typeof input === 'object' ? input : {};
    var now = Date.now();
    var themeId = typeof src.theme === 'string' ? src.theme : 'paper';
    if (themeId !== 'custom' && !util.themeById(themeId)) themeId = 'paper';
    return {
      id: typeof src.id === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(src.id) ? src.id : util.uid('bp'),
      name: (S.text(src.name, Ciao.limits.name) || '').trim() || 'Untitled baseplate',
      theme: themeId,
      createdAt: util.toInt(src.createdAt, now, 0, 9007199254740991),
      updatedAt: util.toInt(src.updatedAt, now, 0, 9007199254740991),
      settings: normalizeSettings(src.settings),
      blocks: normalizeBlocks(src.blocks)
    };
  }

  function loadLibrary() {
    var raw = readJson(KEYS.library, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalize).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  }

  function persist(items) {
    writeJson(KEYS.library, items);
    return items;
  }

  function list() {
    return loadLibrary();
  }

  function get(id) {
    var found = loadLibrary().filter(function (bp) { return bp.id === id; })[0];
    return found || null;
  }

  function save(baseplate) {
    var bp = normalize(baseplate);
    bp.updatedAt = Date.now();
    var items = loadLibrary();
    var index = -1;
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].id === bp.id) { index = i; break; }
    }
    if (index === -1) items.unshift(bp);
    else items[index] = bp;
    persist(items);
    return bp;
  }

  function remove(id) {
    persist(loadLibrary().filter(function (bp) { return bp.id !== id; }));
    return list();
  }

  function duplicate(id) {
    var original = get(id);
    if (!original) return null;
    var copy = normalize(original);
    copy.id = util.uid('bp');
    copy.name = (original.name + ' copy').slice(0, Ciao.limits.name);
    copy.createdAt = Date.now();
    copy.blocks = original.blocks.map(function (block) {
      var clone = {};
      Object.keys(block).forEach(function (key) { clone[key] = block[key]; });
      clone.id = util.uid('blk');
      return Ciao.modules.sanitizeBlock(clone);
    });
    return save(copy);
  }

  /** Creates a brand new baseplate from a built-in template (not persisted). */
  function fromTemplate(templateId, overrides) {
    var built = Ciao.templates.build(templateId);
    var tpl = built.template;
    var theme = util.themeById(tpl.theme) || util.themeById('paper');
    var extra = overrides || {};
    return normalize({
      id: util.uid('bp'),
      name: extra.name || tpl.name,
      theme: theme.id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      settings: {
        bg: theme.bg,
        text: theme.text,
        accent: theme.accent,
        font: theme.font,
        width: 600,
        preheader: tpl.preheader || '',
        logo: extra.logo || defaultSettings().logo
      },
      blocks: built.blocks
    });
  }

  var DEFAULT_PREFS = { previewOpen: true, device: 'desktop', lastId: '' };

  function loadPrefs() {
    var raw = readJson(KEYS.prefs, {});
    if (!raw || typeof raw !== 'object') raw = {};
    return {
      previewOpen: typeof raw.previewOpen === 'boolean' ? raw.previewOpen : DEFAULT_PREFS.previewOpen,
      device: raw.device === 'mobile' ? 'mobile' : 'desktop',
      lastId: typeof raw.lastId === 'string' ? raw.lastId : ''
    };
  }

  function savePrefs(patch) {
    var prefs = loadPrefs();
    Object.keys(patch || {}).forEach(function (key) { prefs[key] = patch[key]; });
    writeJson(KEYS.prefs, prefs);
    return prefs;
  }

  Ciao.store = {
    keys: KEYS,
    normalize: normalize,
    defaultSettings: defaultSettings,
    list: list,
    get: get,
    save: save,
    remove: remove,
    duplicate: duplicate,
    fromTemplate: fromTemplate,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    isPersistent: !!storage
  };
})(typeof window !== 'undefined' ? window : globalThis);

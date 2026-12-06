/*!
 * Maily — app.js
 * UI glue: tabs, library, editor, drag reorder, drag-to-align spacing,
 * logo settings, themes, preview wiring and export.
 */
(function (global) {
  'use strict';

  var Maily = global.Maily;
  var util = Maily.util;
  var S = Maily.sanitize;
  var store = Maily.store;
  var modules = Maily.modules;

  function $(id) { return document.getElementById(id); }
  function on(el, type, handler, options) {
    if (el) el.addEventListener(type, handler, options || false);
  }
  function closest(el, selector) {
    return el && el.closest ? el.closest(selector) : null;
  }

  var ICON = {
    grip: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10l6 6 6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 011-1h10"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    drag: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><circle cx="9" cy="7" r="1.3"/><circle cx="15" cy="7" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="17" r="1.3"/><circle cx="15" cy="17" r="1.3"/></svg>'
  };

  var state = {
    view: 'home',
    bp: null,
    selectedId: null,
    open: Object.create(null),
    prefs: store.loadPrefs(),
    dragId: null,
    saveTimer: null,
    toastTimer: null
  };

  var el = {};

  function cacheElements() {
    [
      'view-home', 'view-create', 'tab-home', 'tab-create',
      'home-title', 'home-lede', 'library-grid', 'home-empty',
      'btn-new-top', 'btn-new-home', 'btn-new-empty',
      'create-layout', 'bp-name', 'save-state', 'btn-done',
      'theme-grid', 'theme-name', 'input-bg', 'hex-bg', 'input-text', 'hex-text',
      'input-accent', 'hex-accent', 'select-font', 'input-width', 'width-value',
      'logo-preview', 'logo-url', 'logo-file', 'logo-clear', 'logo-size', 'logo-size-value',
      'logo-offset', 'logo-offset-value', 'logo-position', 'logo-align', 'input-preheader',
      'module-list', 'module-empty', 'module-palette', 'module-count',
      'btn-insert-compliance', 'btn-copy', 'btn-download',
      'preview-frame', 'preview-canvas', 'preview-device', 'btn-preview-toggle',
      'btn-preview-close', 'btn-preview-open', 'toast',
      'dlg-templates', 'template-list', 'dlg-prompt', 'prompt-form', 'prompt-title',
      'prompt-label', 'prompt-input', 'dlg-confirm', 'confirm-form', 'confirm-title', 'confirm-text'
    ].forEach(function (id) {
      el[id] = $(id);
    });
  }

  /* ------------------------------------------------------------------ toast */
  function toast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.hidden = false;
    /* force reflow so the transition restarts on rapid messages */
    void el.toast.offsetWidth;
    el.toast.classList.add('is-visible');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.toast.classList.remove('is-visible');
      state.toastTimer = setTimeout(function () { el.toast.hidden = true; }, 220);
    }, 2600);
  }

  /* ------------------------------------------------------------------ views */
  function setView(view) {
    state.view = view === 'create' ? 'create' : 'home';
    var isCreate = state.view === 'create';
    el['view-home'].hidden = isCreate;
    el['view-create'].hidden = !isCreate;
    el['tab-home'].setAttribute('aria-selected', String(!isCreate));
    el['tab-create'].setAttribute('aria-selected', String(isCreate));
    el['tab-home'].tabIndex = isCreate ? -1 : 0;
    el['tab-create'].tabIndex = isCreate ? 0 : -1;
    if (!isCreate) renderHome();
    if (global.location.hash !== (isCreate ? '#create' : '#home')) {
      try {
        global.history.replaceState(null, '', isCreate ? '#create' : '#home');
      } catch (err) { /* file:// may refuse history updates */ }
    }
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function boot() {
    cacheElements();
    buildStaticControls();
    bindGlobalEvents();
    hydrateFromUrl();
  }

  function hydrateFromUrl() {
    var wantsCreate = global.location.hash === '#create';
    if (!wantsCreate) {
      renderHome();
      setView('home');
      return;
    }
    var lastId = store.loadPrefs().lastId;
    var bp = lastId ? store.get(lastId) : null;
    if (bp) {
      openEditor(bp, { silentRoute: true });
    } else {
      renderHome();
      setView('home');
    }
  }

  /* ------------------------------------------------------------------- home */
  function previewLineOf(bp) {
    for (var i = 0; i < bp.blocks.length; i += 1) {
      var block = bp.blocks[i];
      if ((block.type === 'title' || block.type === 'subtitle' || block.type === 'text') &&
        block.text && String(block.text).trim()) {
        return String(block.text).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      }
    }
    return 'Empty baseplate — open it to add your first module.';
  }

  function cardFor(bp) {
    var theme = util.themeById(bp.theme);
    var themeLabel = theme ? theme.label : 'Custom';
    var count = bp.blocks.length;
    var article = document.createElement('article');
    article.className = 'bp-card';
    article.setAttribute('data-id', bp.id);
    article.innerHTML =
      '<div class="bp-card-top">' +
      '<div class="bp-swatch" style="background:' + bp.settings.bg + ';color:' + bp.settings.text + ';">' +
      '<i></i><i></i><i></i></div>' +
      '<div style="min-width:0;flex:1;">' +
      '<h2 class="bp-card-name" title="' + S.escapeHtml(bp.name) + '">' + S.escapeHtml(bp.name) + '</h2>' +
      '<p class="bp-meta">' + count + ' module' + (count === 1 ? '' : 's') +
      '<span class="sep"></span>' + S.escapeHtml(themeLabel) +
      '<span class="sep"></span>' + S.escapeHtml(util.relativeDate(bp.updatedAt)) + '</p>' +
      '</div></div>' +
      '<p class="bp-preview-line">' + S.escapeHtml(previewLineOf(bp)) + '</p>' +
      '<div class="bp-card-actions">' +
      '<button class="btn btn-primary open" type="button" data-action="open">Open</button>' +
      '<button class="btn btn-ghost btn-icon" type="button" data-action="duplicate" title="Duplicate" aria-label="Duplicate ' + S.escapeHtml(bp.name) + '">' + ICON.copy + '</button>' +
      '<button class="btn btn-ghost btn-icon" type="button" data-action="rename" title="Rename" aria-label="Rename ' + S.escapeHtml(bp.name) + '">' + ICON.pencil + '</button>' +
      '<button class="btn btn-ghost btn-icon" type="button" data-action="delete" title="Delete" aria-label="Delete ' + S.escapeHtml(bp.name) + '">' + ICON.trash + '</button>' +
      '</div>';
    return article;
  }

  function renderHome() {
    var items = store.list();
    var has = items.length > 0;
    el['library-grid'].hidden = !has;
    el['home-empty'].hidden = has;
    if (has) {
      el['home-title'].textContent = 'Your baseplates';
      el['home-lede'].textContent =
        'Open a baseplate to keep editing, duplicate one as a starting point, or create something new. ' +
        'Everything lives in this browser.';
    } else {
      el['home-title'].textContent = 'Create a baseplate';
      el['home-lede'].textContent =
        'A baseplate is your own slidable list of modules. Reorder anything, restyle it, and export ' +
        'clean email HTML that works in every inbox.';
    }
    el['library-grid'].innerHTML = '';
    if (!has) return;
    items.forEach(function (bp) {
      el['library-grid'].appendChild(cardFor(bp));
    });
  }

  function handleLibraryClick(event) {
    var button = closest(event.target, '[data-action]');
    if (!button) return;
    var card = closest(button, '.bp-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var bp = store.get(id);
    if (!bp) return;
    var action = button.getAttribute('data-action');

    if (action === 'open') {
      openEditor(bp);
      return;
    }
    if (action === 'duplicate') {
      var copy = store.duplicate(id);
      if (copy) {
        renderHome();
        toast('Duplicated as “' + copy.name + '”');
      }
      return;
    }
    if (action === 'rename') {
      promptRename(bp);
      return;
    }
    if (action === 'delete') {
      removeBaseplate(bp);
    }
  }

  function promptRename(bp) {
    askText({
      title: 'Rename baseplate',
      label: 'Baseplate name',
      value: bp.name
    }).then(function (name) {
      if (name == null || !String(name).trim()) return;
      bp.name = S.text(name, Maily.limits.name).trim();
      store.save(bp);
      renderHome();
      if (state.bp && state.bp.id === bp.id) {
        state.bp.name = bp.name;
        el['bp-name'].value = bp.name;
        syncPreview();
      }
      toast('Renamed.');
    });
  }

  function removeBaseplate(bp) {
    confirmAction({
      title: 'Delete “' + bp.name + '”?',
      text: 'This removes the baseplate from this browser. It cannot be undone.'
    }).then(function (ok) {
      if (!ok) return;
      store.remove(bp.id);
      if (state.bp && state.bp.id === bp.id) {
        state.bp = null;
        el['module-list'].innerHTML = '';
        if (state.view === 'create') setView('home');
      }
      if (store.loadPrefs().lastId === bp.id) store.savePrefs({ lastId: '' });
      renderHome();
      toast('Baseplate deleted.');
    });
  }

  /* ---------------------------------------------------------------- dialogs */
  function askText(options) {
    var dialog = el['dlg-prompt'];
    return new Promise(function (resolve) {
      if (!dialog || typeof dialog.showModal !== 'function') {
        resolve(global.prompt(options.label || 'Name', options.value || ''));
        return;
      }
      el['prompt-title'].textContent = options.title || 'Rename';
      el['prompt-label'].textContent = options.label || 'Name';
      el['prompt-input'].value = options.value || '';
      dialog.returnValue = '';
      on(dialog, 'close', function () {
        resolve(dialog.returnValue === 'ok' ? el['prompt-input'].value : null);
      }, { once: true });
      dialog.showModal();
      setTimeout(function () {
        el['prompt-input'].focus();
        el['prompt-input'].select();
      }, 30);
    });
  }

  function confirmAction(options) {
    var dialog = el['dlg-confirm'];
    return new Promise(function (resolve) {
      if (!dialog || typeof dialog.showModal !== 'function') {
        resolve(global.confirm(options.title || 'Are you sure?'));
        return;
      }
      el['confirm-title'].textContent = options.title || 'Are you sure?';
      el['confirm-text'].textContent = options.text || '';
      dialog.returnValue = '';
      on(dialog, 'close', function () {
        resolve(dialog.returnValue === 'ok');
      }, { once: true });
      dialog.showModal();
    });
  }

  function templateThumb(tpl) {
    var theme = util.themeById(tpl.theme) || util.themeById('paper');
    return '<div class="template-thumb" style="background:' + theme.bg + ';color:' + theme.text + ';">' +
      '<i class="t-title"></i><i class="t-sub"></i>' +
      '<i class="t-line"></i><i class="t-line short"></i>' +
      '<i class="t-accent" style="background:' + theme.accent + ';"></i>' +
      '</div>';
  }

  function openTemplatePicker() {
    var list = Maily.templates.list();
    el['template-list'].innerHTML = list.map(function (tpl) {
      return '<button type="button" class="template-card" data-template="' + S.escapeHtml(tpl.id) + '">' +
        templateThumb(tpl) +
        '<span class="template-name">' + S.escapeHtml(tpl.name) + '</span>' +
        '<span class="template-tagline">' + S.escapeHtml(tpl.tagline) + '</span>' +
        '<span class="template-flag">Compliance footer included</span>' +
        '</button>';
    }).join('');
    if (el['dlg-templates'] && typeof el['dlg-templates'].showModal === 'function') {
      el['dlg-templates'].returnValue = '';
      el['dlg-templates'].showModal();
    }
  }

  function createFromTemplate(templateId) {
    var bp = store.save(store.fromTemplate(templateId));
    store.savePrefs({ lastId: bp.id });
    if (el['dlg-templates'] && el['dlg-templates'].open) el['dlg-templates'].close('created');
    openEditor(bp);
    toast('Baseplate created — slide the modules around.');
  }

  /* ----------------------------------------------------------------- editor */
  function openEditor(baseplate) {
    state.bp = store.normalize(baseplate);
    state.selectedId = null;
    state.open = Object.create(null);
    store.savePrefs({ lastId: state.bp.id });
    el['bp-name'].value = state.bp.name;
    setView('create');
    syncEditorUI();
    renderBlocks();
    syncPreview(true);
    setSaveState(store.isPersistent ? 'Saved locally' : 'Saved in this tab only', 'saved');
    if (state.previewOpen === false) setPreviewOpen(false, { silent: true });
  }

  function setSaveState(text, kind) {
    if (!el['save-state']) return;
    el['save-state'].textContent = text;
    el['save-state'].setAttribute('data-state', kind || 'idle');
  }

  function scheduleSave() {
    if (!state.bp) return;
    setSaveState('Saving…', 'saving');
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () {
      state.saveTimer = null;
      var saved = store.save(state.bp);
      state.bp.name = saved.name;
      state.bp.updatedAt = saved.updatedAt;
      setSaveState(store.isPersistent ? 'Saved locally' : 'Saved in this tab only', 'saved');
    }, 400);
  }

  function themeLabelOf(id) {
    var theme = util.themeById(id);
    return theme ? theme.label : 'Custom';
  }

  function syncThemeUI() {
    if (!state.bp) return;
    var settings = state.bp.settings;
    Array.prototype.forEach.call(el['theme-grid'].querySelectorAll('[data-theme]'), function (button) {
      button.setAttribute('aria-checked', String(button.getAttribute('data-theme') === state.bp.theme));
    });
    if (el['theme-name']) el['theme-name'].textContent = themeLabelOf(state.bp.theme);

    [['bg', 'input-bg', 'hex-bg'], ['text', 'input-text', 'hex-text'], ['accent', 'input-accent', 'hex-accent']]
      .forEach(function (pair) {
        var value = settings[pair[0]];
        if (el[pair[1]]) el[pair[1]].value = value;
        if (el[pair[2]]) el[pair[2]].value = value;
      });

    if (el['select-font']) el['select-font'].value = settings.font;
    if (el['input-width']) el['input-width'].value = String(settings.width);
    if (el['width-value']) el['width-value'].textContent = settings.width + 'px';
    if (el['input-preheader']) el['input-preheader'].value = settings.preheader;
    syncLogoUI();
  }

  function syncLogoUI() {
    if (!state.bp) return;
    var logo = state.bp.settings.logo;
    if (el['logo-url'] && document.activeElement !== el['logo-url']) {
      el['logo-url'].value = logo.src.indexOf('data:') === 0 ? '' : logo.src;
    }
    if (el['logo-size']) el['logo-size'].value = String(logo.size);
    if (el['logo-size-value']) el['logo-size-value'].textContent = logo.size + 'px';
    if (el['logo-offset']) el['logo-offset'].value = String(logo.offset);
    if (el['logo-offset-value']) el['logo-offset-value'].textContent = logo.offset + '%';

    Array.prototype.forEach.call(el['logo-position'].querySelectorAll('[data-position]'), function (button) {
      button.setAttribute('aria-checked', String(button.getAttribute('data-position') === logo.position));
    });
    Array.prototype.forEach.call(el['logo-align'].querySelectorAll('[data-align]'), function (button) {
      button.setAttribute('aria-checked', String(button.getAttribute('data-align') === logo.align));
    });

    if (el['logo-preview']) {
      el['logo-preview'].innerHTML = logo.src
        ? '<img src="' + S.escapeHtml(logo.src) + '" alt="Brand logo preview">'
        : '<span>Logo</span>';
    }
  }

  function syncEditorUI() {
    if (!state.bp) return;
    syncThemeUI();
    updateModuleCount();
  }

  function applyTheme(themeId) {
    var theme = util.themeById(themeId);
    if (!theme || !state.bp) return;
    state.bp.theme = theme.id;
    state.bp.settings.bg = theme.bg;
    state.bp.settings.text = theme.text;
    state.bp.settings.accent = theme.accent;
    state.bp.settings.font = theme.font;
    syncEditorUI();
    syncPreview();
    scheduleSave();
  }

  function setSettingColor(key, hex) {
    if (!state.bp) return;
    state.bp.settings[key] = hex;
    state.bp.theme = 'custom';
    syncThemeUI();
    syncPreview();
    scheduleSave();
  }

  function setLogo(patch) {
    if (!state.bp) return;
    var merged = Object.assign({}, state.bp.settings.logo, patch);
    state.bp.settings.logo = store.normalize({ settings: { logo: merged } }).settings.logo;
    syncLogoUI();
    syncPreview();
    scheduleSave();
  }

  function buildStaticControls() {
    el['theme-grid'].innerHTML = Maily.themes.map(function (theme) {
      return '<button type="button" class="theme-option" role="radio" aria-checked="false" data-theme="' +
        S.escapeHtml(theme.id) + '">' +
        '<span class="theme-swatch" style="background:' + theme.bg + ';color:' + theme.text + ';">' +
        '<i></i><i></i><em style="background:' + theme.accent + ';"></em></span>' +
        '<span class="theme-label">' + S.escapeHtml(theme.label) + '</span>' +
        '</button>';
    }).join('');

    el['select-font'].innerHTML = Object.keys(util.fonts).map(function (key) {
      return '<option value="' + S.escapeHtml(key) + '">' + S.escapeHtml(util.fonts[key].label) + '</option>';
    }).join('');

    el['module-palette'].innerHTML = modules.list().map(function (def) {
      return '<button type="button" class="palette-btn" data-add="' + S.escapeHtml(def.type) + '">' +
        '<span class="module-badge">' + def.icon + '</span>' +
        '<span class="palette-labels"><span class="palette-name">' + S.escapeHtml(def.label) + '</span>' +
        '<span class="palette-blurb">' + S.escapeHtml(def.blurb) + '</span></span>' +
        '</button>';
    }).join('');

    el['preview-canvas'].setAttribute('data-device', state.prefs.device);
    Maily.preview.mount(el['preview-frame']);
    Maily.preview.setDevice(state.prefs.device);
    setPreviewOpen(state.previewOpen !== false, { silent: true });
  }

  /* ----------------------------------------------------------------- blocks */
  function findBlock(blockId) {
    if (!state.bp) return null;
    for (var i = 0; i < state.bp.blocks.length; i += 1) {
      if (state.bp.blocks[i].id === blockId) return state.bp.blocks[i];
    }
    return null;
  }

  function blockCardEl(blockId) {
    return el['module-list'].querySelector('[data-block-id="' + blockId + '"]');
  }

  function renderBlocks() {
    if (!state.bp) return;
    el['module-list'].innerHTML = '';
    state.bp.blocks.forEach(function (block, index) {
      el['module-list'].appendChild(cardForBlock(block, index));
    });
    updateModuleCount();
  }

  function cardForBlock(block, index) {
    var def = modules.get(block.type);
    if (!def) return document.createElement('li');
    var expanded = !!state.open[block.id];
    var isFirst = index === 0;
    var isLast = index === state.bp.blocks.length - 1;
    var alignPill = def.alignable
      ? '<span class="align-pill" data-align-pill>' + S.escapeHtml(block.align) + '</span>'
      : '';

    var li = document.createElement('li');
    li.className = 'module-card';
    li.setAttribute('data-block-id', block.id);
    li.setAttribute('data-selected', String(expanded));
    li.innerHTML =
      '<div class="module-head">' +
      '<button type="button" class="module-grip" aria-label="Drag to reorder ' + S.escapeHtml(def.label) + '" title="Drag to reorder">' + ICON.grip + '</button>' +
      '<button type="button" class="module-select" aria-expanded="' + String(expanded) + '" aria-controls="body-' + block.id + '">' +
      '<span class="module-badge">' + def.icon + '</span>' +
      '<span class="module-labels"><span class="module-name">' + S.escapeHtml(def.label) + alignPill + '</span>' +
      '<span class="module-summary">' + S.escapeHtml(modules.summary(block)) + '</span></span>' +
      '</button>' +
      '<div class="module-tools">' +
      '<button type="button" class="tool" data-action="up" title="Move up" aria-label="Move ' + S.escapeHtml(def.label) + ' up"' + (isFirst ? ' disabled' : '') + '>' + ICON.up + '</button>' +
      '<button type="button" class="tool" data-action="down" title="Move down" aria-label="Move ' + S.escapeHtml(def.label) + ' down"' + (isLast ? ' disabled' : '') + '>' + ICON.down + '</button>' +
      '<button type="button" class="tool" data-action="delete" title="Remove module" aria-label="Remove ' + S.escapeHtml(def.label) + '">' + ICON.trash + '</button>' +
      '</div></div>' +
      '<div class="module-body" id="body-' + block.id + '"' + (expanded ? '' : ' hidden') + '>' +
      buildSpacingHTML(block, def) +
      def.fields.map(function (field) { return buildFieldHTML(block, field); }).join('') +
      '</div>';

    wireCard(li, block, def);
    return li;
  }

  function updateSummary(blockId) {
    var block = findBlock(blockId);
    var card = blockCardEl(blockId);
    if (!block || !card) return;
    var summary = card.querySelector('.module-summary');
    if (summary) summary.textContent = modules.summary(block);
    var pill = card.querySelector('[data-align-pill]');
    if (pill && block.align) pill.textContent = block.align;
    var chip = card.querySelector('[data-spacing-chip] .chip-text');
    if (chip) chip.textContent = modules.summary(block);
  }

  function toggleBlock(blockId, force) {
    var card = blockCardEl(blockId);
    var open = typeof force === 'boolean' ? force : !state.open[blockId];
    state.open[blockId] = open;
    if (!card) return;
    var body = card.querySelector('.module-body');
    var button = card.querySelector('.module-select');
    if (body) body.hidden = !open;
    if (button) button.setAttribute('aria-expanded', String(open));
    card.setAttribute('data-selected', String(open));
    state.selectedId = open ? blockId : (state.selectedId === blockId ? null : state.selectedId);
  }

  function updateModuleCount() {
    var count = state.bp ? state.bp.blocks.length : 0;
    if (el['module-count']) el['module-count'].textContent = count + ' module' + (count === 1 ? '' : 's');
    if (el['module-empty']) el['module-empty'].hidden = count !== 0;
  }

  /* ------------------------------------------------------------- field editor */
  function maxOf(field) {
    if (typeof field.max === 'function') return field.max();
    if (typeof field.max === 'number') return field.max;
    return Maily.limits.text;
  }

  function fieldId(block, field) {
    return 'fld-' + block.id + '-' + field.key;
  }

  function buildFieldHTML(block, field) {
    if (typeof field.when === 'function' && !field.when(block)) return '';
    var id = fieldId(block, field);
    var label = S.escapeHtml(field.label);
    var hint = field.help ? '<span class="field-help">' + S.escapeHtml(field.help) + '</span>' : '';

    if (field.kind === 'textarea') {
      return '<div class="field"><label for="' + id + '">' + label + '</label>' +
        '<textarea id="' + id + '" data-field-key="' + field.key + '" rows="' + (field.rows || 3) +
        '" maxlength="' + maxOf(field) + '">' + S.escapeHtml(block[field.key] || '') + '</textarea>' +
        (hint ? '' : '') + '</div>';
    }

    if (field.kind === 'text' || field.kind === 'url') {
      return '<div class="field"><label for="' + id + '">' + label + '</label>' +
        '<input type="' + (field.kind === 'url' ? 'url' : 'text') + '" id="' + id + '" data-field-key="' +
        field.key + '" value="' + S.escapeHtml(block[field.key] || '') + '" placeholder="' +
        S.escapeHtml(field.placeholder || '') + '" maxlength="' + maxOf(field) + '" spellcheck="false">' +
        '</div>';
    }

    if (field.kind === 'range') {
      var value = util.toInt(block[field.key], field.min, field.min, field.max);
      return '<div class="field"><label for="' + id + '">' + label +
        ' <output data-output-for="' + field.key + '">' + value + (field.unit || '') + '</output></label>' +
        '<input type="range" id="' + id + '" data-field-key="' + field.key + '" data-unit="' +
        S.escapeHtml(field.unit || '') + '" min="' + field.min + '" max="' + field.max + '" step="' +
        (field.step || 1) + '" value="' + value + '"></div>';
    }

    if (field.kind === 'select') {
      var options = (field.options || []).map(function (option) {
        var selected = String(block[field.key]) === String(option.value) ? ' selected' : '';
        return '<option value="' + S.escapeHtml(option.value) + '"' + selected + '>' +
          S.escapeHtml(option.label) + '</option>';
      }).join('');
      return '<div class="field"><label for="' + id + '">' + label + '</label>' +
        '<select id="' + id + '" data-field-key="' + field.key + '">' + options + '</select></div>';
    }

    if (field.kind === 'color') {
      var current = util.isHex(block[field.key]) ? util.color(block[field.key], '#000000') : '';
      return '<div class="field"><label for="' + id + '">' + label + '</label>' +
        '<div class="color-input">' +
        '<input type="color" id="' + id + '" data-field-key="' + field.key + '" value="' +
        (current || '#4f46e5') + '">' +
        '<input type="text" class="hex" data-color-hex="' + field.key + '" maxlength="7" spellcheck="false" value="' +
        (current || '') + '" placeholder="theme" aria-label="' + label + ' hex value">' +
        '</div></div>';
    }

    if (field.kind === 'toggle') {
      return '<label class="toggle"><input type="checkbox" data-field-key="' + field.key + '"' +
        (block[field.key] ? ' checked' : '') + '><span>' + label + '</span></label>' +
        (hint ? hint : '');
    }

    return '';
  }

  function buildSpacingHTML(block, def) {
    if (!def.alignable) return '';
    var zones = modules.alignments.map(function (align) {
      return '<button type="button" class="align-zone" role="radio" data-align="' + align + '" aria-checked="' +
        String(block.align === align) + '">' +
        '<span class="zone-bars" aria-hidden="true"><i></i><i></i></span>' +
        align.charAt(0).toUpperCase() + align.slice(1) + '</button>';
    }).join('');
    return '<div class="spacing">' +
      '<div class="spacing-label"><span>Spacing</span><span data-align-label>' +
      S.escapeHtml(block.align || 'left') + '</span></div>' +
      '<button type="button" class="spacing-chip" data-spacing-chip ' +
      'aria-label="Drag this onto Left, Center or Right to change the spacing">' +
      ICON.drag + '<span class="chip-text">' + S.escapeHtml(modules.summary(block)) + '</span></button>' +
      '<div class="align-zones" role="radiogroup" aria-label="Horizontal spacing">' + zones + '</div>' +
      '</div>';
  }

  function updateBlock(blockId, patch, options) {
    var block = findBlock(blockId);
    if (!block || !patch) return;
    Object.keys(patch).forEach(function (key) { block[key] = patch[key]; });
    var clean = modules.sanitizeBlock(block);
    if (!clean) return;
    /* Keep the same object identity so open inputs stay wired. */
    Object.keys(clean).forEach(function (key) { block[key] = clean[key]; });
    updateSummary(blockId);
    syncPreview();
    scheduleSave();
    if (options && options.refresh) refreshCard(blockId, options.focusKey);
  }

  function refreshCard(blockId, focusKey) {
    var block = findBlock(blockId);
    var card = blockCardEl(blockId);
    if (!block || !card) {
      renderBlocks();
      return;
    }
    var replacement = cardForBlock(block, state.bp.blocks.indexOf(block));
    card.replaceWith(replacement);
    if (focusKey) {
      var next = replacement.querySelector('[data-field-key="' + focusKey + '"]');
      if (next) next.focus();
    }
  }

  function wireFields(card, block, def) {
    Array.prototype.forEach.call(card.querySelectorAll('[data-field-key]'), function (input) {
      var key = input.getAttribute('data-field-key');

      if (input.type === 'checkbox') {
        on(input, 'change', function () {
          var patch = {};
          patch[key] = input.checked;
          updateBlock(block.id, patch, { refresh: true, focusKey: key });
        });
        return;
      }

      if (input.type === 'range') {
        on(input, 'input', function () {
          var value = parseInt(input.value, 10);
          if (!isFinite(value)) return;
          var out = card.querySelector('[data-output-for="' + key + '"]');
          if (out) out.textContent = value + (input.getAttribute('data-unit') || '');
          var patch = {};
          patch[key] = value;
          updateBlock(block.id, patch);
        });
        return;
      }

      if (input.tagName === 'SELECT') {
        on(input, 'change', function () {
          var patch = {};
          patch[key] = input.value;
          updateBlock(block.id, patch, { refresh: true, focusKey: key });
        });
        return;
      }

      if (input.type === 'color') {
        on(input, 'input', function () {
          var hex = util.color(input.value, '');
          if (!hex) return;
          var hexInput = card.querySelector('[data-color-hex="' + key + '"]');
          if (hexInput) hexInput.value = hex;
          var patch = {};
          patch[key] = hex;
          updateBlock(block.id, patch);
        });
        return;
      }

      on(input, 'input', function () {
        var max = parseInt(input.getAttribute('maxlength'), 10);
        if (isFinite(max) && input.value.length > max) input.value = input.value.slice(0, max);
        var patch = {};
        patch[key] = input.value;
        updateBlock(block.id, patch);
      });

      if (input.type === 'url') {
        on(input, 'blur', function () {
          var live = findBlock(block.id);
          if (!live) return;
          if (input.value.trim() && !live[key]) {
            toast('Only http(s) links are allowed in that field.');
            input.value = '';
          }
        });
      }
    });

    Array.prototype.forEach.call(card.querySelectorAll('[data-color-hex]'), function (input) {
      var key = input.getAttribute('data-color-hex');
      on(input, 'change', function () {
        var raw = String(input.value).trim();
        if (!raw) {
          var reset = {};
          reset[key] = '';
          updateBlock(block.id, reset, { refresh: true });
          return;
        }
        if (raw.charAt(0) !== '#') raw = '#' + raw;
        var hex = util.color(raw, '');
        if (!hex) {
          toast('Use a hex colour like #4f46e5.');
          input.value = '';
          return;
        }
        input.value = hex;
        var patch = {};
        patch[key] = hex;
        updateBlock(block.id, patch, { refresh: true });
      });
    });
  }

  function wireCard(card, block, def) {
    var select = card.querySelector('.module-select');
    on(select, 'click', function () { toggleBlock(block.id); });

    Array.prototype.forEach.call(card.querySelectorAll('.tool'), function (button) {
      on(button, 'click', function () {
        var action = button.getAttribute('data-action');
        if (action === 'delete') removeBlock(block.id);
        else moveBlockBy(block.id, action === 'up' ? -1 : 1);
      });
    });

    wireFields(card, block, def);
    wireSpacing(card, block, def);
    wireReorderDrag(card, block);
  }

  /* ------------------------------------------------- drag to set the spacing */
  function setAlign(blockId, align) {
    var block = findBlock(blockId);
    if (!block || modules.alignments.indexOf(align) === -1) return;
    updateBlock(blockId, { align: align });
    var card = blockCardEl(blockId);
    if (!card) return;
    Array.prototype.forEach.call(card.querySelectorAll('.align-zone'), function (zone) {
      zone.setAttribute('aria-checked', String(zone.getAttribute('data-align') === align));
    });
    var label = card.querySelector('[data-align-label]');
    if (label) label.textContent = align;
  }

  function wireSpacing(card, block, def) {
    if (!def.alignable) return;
    var zones = Array.prototype.slice.call(card.querySelectorAll('.align-zone'));
    var chip = card.querySelector('[data-spacing-chip]');

    zones.forEach(function (zone) {
      on(zone, 'click', function () { setAlign(block.id, zone.getAttribute('data-align')); });
      on(zone, 'keydown', function (event) {
        var dir = 0;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') dir = 1;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') dir = -1;
        if (!dir) return;
        event.preventDefault();
        var next = zones[(zones.indexOf(zone) + dir + zones.length) % zones.length];
        next.focus();
        setAlign(block.id, next.getAttribute('data-align'));
      });
    });

    if (!chip) return;

    on(chip, 'keydown', function (event) {
      var current = findBlock(block.id);
      if (!current) return;
      var dir = 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') dir = 1;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') dir = -1;
      if (!dir) return;
      event.preventDefault();
      var index = modules.alignments.indexOf(current.align);
      setAlign(block.id, modules.alignments[(index + dir + modules.alignments.length) % modules.alignments.length]);
    });

    on(chip, 'pointerdown', function (event) {
      if (typeof event.button === 'number' && event.button !== 0) return;
      event.preventDefault();
      startSpacingDrag(event, block, zones);
    });
  }

  function startSpacingDrag(startEvent, block, zones) {
    var ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.textContent = modules.summary(block) || 'Module';
    document.body.appendChild(ghost);
    var active = null;

    function zoneAt(x, y) {
      var node = document.elementFromPoint(x, y);
      var zone = node && node.closest ? node.closest('.align-zone') : null;
      return zone && zones.indexOf(zone) !== -1 ? zone : null;
    }

    function position(ev) {
      ghost.style.left = ev.clientX + 'px';
      ghost.style.top = ev.clientY + 'px';
      var zone = zoneAt(ev.clientX, ev.clientY);
      if (zone === active) return;
      if (active) active.classList.remove('is-target');
      active = zone;
      if (active) active.classList.add('is-target');
    }

    function finish(ev) {
      document.removeEventListener('pointermove', position);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', finish);
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (active) {
        var align = active.getAttribute('data-align');
        active.classList.remove('is-target');
        setAlign(block.id, align);
        toast('Spacing: ' + align);
      }
    }

    position(startEvent);
    document.addEventListener('pointermove', position);
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
  }

  /* ------------------------------------------------------- reorder by drag */
  function clearDropMarkers() {
    Array.prototype.forEach.call(el['module-list'].children, function (child) {
      child.classList.remove('drop-before', 'drop-after');
    });
  }

  function wireReorderDrag(card, block) {
    var grip = card.querySelector('.module-grip');
    if (!grip) return;

    on(grip, 'pointerdown', function () {
      card.setAttribute('draggable', 'true');
      /* Native DnD only arms while the grip is held. */
      setTimeout(function () {
        if (state.dragId !== block.id) card.removeAttribute('draggable');
      }, 6000);
    });

    on(card, 'dragstart', function (event) {
      state.dragId = block.id;
      state.dropAfter = false;
      card.classList.add('is-dragging');
      try {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', block.id);
      } catch (err) { /* older browsers */ }
    });

    on(card, 'dragend', function () {
      state.dragId = null;
      card.classList.remove('is-dragging');
      card.removeAttribute('draggable');
      clearDropMarkers();
    });

    on(card, 'dragover', function (event) {
      if (!state.dragId || state.dragId === block.id) return;
      event.preventDefault();
      try { event.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
      var rect = card.getBoundingClientRect();
      var after = event.clientY > rect.top + rect.height / 2;
      clearDropMarkers();
      card.classList.add(after ? 'drop-after' : 'drop-before');
      state.dropAfter = after;
    });

    on(card, 'dragleave', function (event) {
      if (event.relatedTarget && card.contains(event.relatedTarget)) return;
      card.classList.remove('drop-before', 'drop-after');
    });

    on(card, 'drop', function (event) {
      event.preventDefault();
      var sourceId = state.dragId;
      var after = state.dropAfter;
      state.dragId = null;
      clearDropMarkers();
      if (!sourceId || sourceId === block.id) return;
      moveBlockTo(sourceId, block.id, after);
    });
  }

  function moveBlockTo(sourceId, targetId, after) {
    if (!state.bp) return;
    var blocks = state.bp.blocks.slice();
    var from = -1;
    blocks.forEach(function (item, index) { if (item.id === sourceId) from = index; });
    if (from === -1) return;
    var moving = blocks.splice(from, 1)[0];
    var to = -1;
    blocks.forEach(function (item, index) { if (item.id === targetId) to = index; });
    if (to === -1) blocks.push(moving);
    else blocks.splice(after ? to + 1 : to, 0, moving);
    state.bp.blocks = blocks;
    renderBlocks();
    syncPreview();
    scheduleSave();
  }

  function moveBlockBy(blockId, delta) {
    if (!state.bp) return;
    var blocks = state.bp.blocks;
    var index = -1;
    blocks.forEach(function (item, i) { if (item.id === blockId) index = i; });
    var next = index + delta;
    if (index === -1 || next < 0 || next >= blocks.length) return;
    var swap = blocks[index];
    blocks[index] = blocks[next];
    blocks[next] = swap;
    renderBlocks();
    syncPreview();
    scheduleSave();
  }

  function removeBlock(blockId) {
    if (!state.bp) return;
    var before = state.bp.blocks.length;
    state.bp.blocks = state.bp.blocks.filter(function (item) { return item.id !== blockId; });
    if (state.bp.blocks.length === before) return;
    delete state.open[blockId];
    if (state.selectedId === blockId) state.selectedId = null;
    renderBlocks();
    syncPreview();
    scheduleSave();
    toast('Module removed.');
  }

  function addBlock(type) {
    if (!state.bp) return;
    var block = modules.create(type);
    if (!block) return;
    state.bp.blocks.push(block);
    state.open[block.id] = true;
    renderBlocks();
    syncPreview(true);
    scheduleSave();
    var card = blockCardEl(block.id);
    if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function insertComplianceFooter() {
    if (!state.bp) return;
    var block = modules.create('text', {
      text: Maily.templates.complianceText,
      size: 12,
      muted: true,
      align: 'center'
    });
    if (!block) return;
    state.bp.blocks.push(block);
    state.open[block.id] = true;
    renderBlocks();
    syncPreview(true);
    scheduleSave();
    var card = blockCardEl(block.id);
    if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast('Compliance footer added — fill the placeholders in your sender.');
  }

  function syncPreview(immediate) {
    if (!state.bp) return;
    Maily.preview.render(state.bp, { immediate: !!immediate });
  }

  function setPreviewOpen(open, options) {
    state.previewOpen = !!open;
    el['create-layout'].setAttribute('data-preview', open ? 'open' : 'closed');
    el['btn-preview-toggle'].setAttribute('aria-expanded', String(open));
    el['btn-preview-open'].hidden = open;
    if (el['btn-preview-close']) el['btn-preview-close'].hidden = !open;
    if (open) syncPreview(true);
    if (!options || !options.silent) store.savePrefs({ previewOpen: !!open });
  }

  /* ----------------------------------------------------------------- export */
  function exportHtml() {
    return Maily.email.buildForExport(state.bp);
  }

  function missingPlaceholders(html) {
    var missing = [];
    if (!/\{\{\s*unsubscribe_link\s*\}\}/i.test(html)) missing.push('{{Unsubscribe_Link}}');
    if (!/\{\{\s*physical_address\s*\}\}/i.test(html)) missing.push('{{Physical_Address}}');
    return missing;
  }

  function copyToClipboard(text) {
    return new Promise(function (resolve, reject) {
      function legacy() {
        try {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', 'readonly');
          area.style.position = 'fixed';
          area.style.top = '-1000px';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          var ok = document.execCommand && document.execCommand('copy');
          document.body.removeChild(area);
          if (ok) resolve();
          else reject(new Error('copy-failed'));
        } catch (err) {
          reject(err);
        }
      }
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(resolve, legacy);
      } else {
        legacy();
      }
    });
  }

  function handleCopy() {
    if (!state.bp) return;
    var html = exportHtml();
    copyToClipboard(html).then(function () {
      var missing = missingPlaceholders(html);
      if (missing.length) {
        toast('Copied — note: no ' + missing.join(' or ') + ' placeholder in this email.');
      } else {
        toast('Copied clean, sanitised HTML.');
      }
    }).catch(function () {
      toast('Copy failed — use “Download .html” instead.');
    });
  }

  function handleDownload() {
    if (!state.bp) return;
    var html = exportHtml();
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = Maily.email.slug(state.bp) + '.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    var missing = missingPlaceholders(html);
    toast(missing.length
      ? 'Downloaded — remember to add ' + missing.join(' and ') + '.'
      : 'Downloaded ' + link.download);
  }

  /* ------------------------------------------------------------------- logo */
  function bindLogoControls() {
    on(el['logo-url'], 'change', function () {
      var value = String(el['logo-url'].value || '').trim();
      if (!value) {
        setLogo({ src: '' });
        return;
      }
      var src = S.safeImageUrl(value);
      if (!src) {
        toast('Use an http(s) image link (PNG, JPG, GIF or WebP).');
        el['logo-url'].value = '';
        return;
      }
      setLogo({ src: src });
      toast('Logo added.');
    });

    on(el['logo-clear'], 'click', function () {
      el['logo-url'].value = '';
      setLogo({ src: '' });
      toast('Logo removed.');
    });

    on(el['logo-file'], 'change', function () {
      var file = el['logo-file'].files && el['logo-file'].files[0];
      el['logo-file'].value = '';
      if (!file) return;
      if (!/^image\/(png|jpeg|gif|webp)$/i.test(file.type)) {
        toast('Use a PNG, JPG, GIF or WebP image.');
        return;
      }
      if (file.size > 400 * 1024) {
        toast('That image is over 400 KB — use a hosted image link instead.');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var src = S.safeImageUrl(String(reader.result));
        if (!src) {
          toast('That file could not be used as a logo.');
          return;
        }
        setLogo({ src: src });
        toast('Logo added.');
      };
      reader.onerror = function () { toast('Could not read that file.'); };
      reader.readAsDataURL(file);
    });

    on(el['logo-size'], 'input', function () {
      setLogo({ size: util.toInt(el['logo-size'].value, 96, 24, 200) });
    });

    on(el['logo-offset'], 'input', function () {
      setLogo({ offset: util.toInt(el['logo-offset'].value, 0, 0, 100) });
    });

    on(el['logo-position'], 'click', function (event) {
      var button = closest(event.target, '[data-position]');
      if (!button) return;
      var position = button.getAttribute('data-position');
      setLogo({ position: position });
      toast('Logo moved to the ' + position + ' of the email.');
    });

    on(el['logo-align'], 'click', function (event) {
      var button = closest(event.target, '[data-align]');
      if (!button) return;
      setLogo({ align: button.getAttribute('data-align') });
    });
  }

  function bindColorPair(key, colorId, hexId) {
    var colorInput = $(colorId);
    var hexInput = $(hexId);
    on(colorInput, 'input', function () {
      var hex = util.color(colorInput.value, '');
      if (hex) setSettingColor(key, hex);
    });
    on(hexInput, 'change', function () {
      var raw = String(hexInput.value || '').trim();
      if (raw.charAt(0) !== '#') raw = '#' + raw;
      var hex = util.color(raw, '');
      if (!hex) {
        toast('Use a hex colour like #4f46e5.');
        syncThemeUI();
        return;
      }
      setSettingColor(key, hex);
    });
  }

  function setDevice(device) {
    var next = Maily.preview.setDevice(device);
    el['preview-canvas'].setAttribute('data-device', next);
    Array.prototype.forEach.call(el['preview-device'].querySelectorAll('[data-device]'), function (button) {
      button.setAttribute('aria-checked', String(button.getAttribute('data-device') === next));
    });
    store.savePrefs({ device: next });
    if (next === 'mobile') toast('Mobile preview — the email stacks at 390px.');
  }

  /* ------------------------------------------------------------------- flow */
  function flushSave() {
    if (!state.bp) return;
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
    }
    var saved = store.save(state.bp);
    state.bp.name = saved.name;
    state.bp.updatedAt = saved.updatedAt;
    store.savePrefs({ lastId: state.bp.id });
    setSaveState(store.isPersistent ? 'Saved locally' : 'Saved in this tab only', 'saved');
  }

  function goHome() {
    flushSave();
    setView('home');
  }

  function openCreateView() {
    if (!state.bp) return;
    setView('create');
    syncEditorUI();
    renderBlocks();
    syncPreview(true);
  }

  function bindGlobalEvents() {
    on(el['tab-home'], 'click', goHome);

    on(el['tab-create'], 'click', function () {
      if (state.bp) openCreateView();
      else openTemplatePicker();
    });

    [el['btn-new-top'], el['btn-new-home'], el['btn-new-empty']].forEach(function (button) {
      on(button, 'click', openTemplatePicker);
    });

    on(el['template-list'], 'click', function (event) {
      var button = closest(event.target, '[data-template]');
      if (button) createFromTemplate(button.getAttribute('data-template'));
    });

    on(el['library-grid'], 'click', handleLibraryClick);
    on(el['btn-done'], 'click', goHome);

    on(el['theme-grid'], 'click', function (event) {
      var button = closest(event.target, '[data-theme]');
      if (button) applyTheme(button.getAttribute('data-theme'));
    });

    bindColorPair('bg', 'input-bg', 'hex-bg');
    bindColorPair('text', 'input-text', 'hex-text');
    bindColorPair('accent', 'input-accent', 'hex-accent');

    on(el['select-font'], 'change', function () {
      if (!state.bp) return;
      state.bp.settings.font = util.fonts[el['select-font'].value] ? el['select-font'].value : 'system';
      syncPreview();
      scheduleSave();
    });

    on(el['input-width'], 'input', function () {
      if (!state.bp) return;
      var width = util.toInt(el['input-width'].value, 600, 480, 680);
      state.bp.settings.width = width;
      if (el['width-value']) el['width-value'].textContent = width + 'px';
      syncPreview();
      scheduleSave();
    });

    on(el['input-preheader'], 'input', function () {
      if (!state.bp) return;
      state.bp.settings.preheader = S.text(el['input-preheader'].value, Maily.limits.preheader);
      syncPreview();
      scheduleSave();
    });

    on(el['bp-name'], 'input', function () {
      if (!state.bp) return;
      state.bp.name = S.text(el['bp-name'].value, Maily.limits.name);
      scheduleSave();
    });

    on(el['bp-name'], 'blur', function () {
      if (!state.bp) return;
      if (!String(el['bp-name'].value).trim()) {
        state.bp.name = 'Untitled baseplate';
        el['bp-name'].value = state.bp.name;
        scheduleSave();
      }
    });

    bindLogoControls();

    on(el['module-palette'], 'click', function (event) {
      var button = closest(event.target, '[data-add]');
      if (button) addBlock(button.getAttribute('data-add'));
    });

    on(el['btn-insert-compliance'], 'click', insertComplianceFooter);
    on(el['btn-copy'], 'click', handleCopy);
    on(el['btn-download'], 'click', handleDownload);

    on(el['btn-preview-toggle'], 'click', function () {
      setPreviewOpen(!state.previewOpen);
      if (state.previewOpen) syncPreview(true);
    });
    on(el['btn-preview-close'], 'click', function () { setPreviewOpen(false); });
    on(el['btn-preview-open'], 'click', function () { setPreviewOpen(true); });

    on(el['preview-device'], 'click', function (event) {
      var button = closest(event.target, '[data-device]');
      if (button) setDevice(button.getAttribute('data-device'));
    });

    on(el['prompt-input'], 'keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (el['dlg-prompt'].open) el['dlg-prompt'].close('ok');
      }
    });

    on(document, 'keydown', function (event) {
      var meta = event.ctrlKey || event.metaKey;
      if (meta && (event.key === 's' || event.key === 'S') && state.view === 'create' && state.bp) {
        event.preventDefault();
        flushSave();
        toast('Saved to this browser.');
      }
      if (event.key === 'Escape' && state.previewOpen && state.view === 'create' &&
        global.matchMedia && global.matchMedia('(max-width: 960px)').matches) {
        setPreviewOpen(false);
      }
    });

    on(global, 'hashchange', function () {
      var wantsCreate = global.location.hash === '#create';
      if (wantsCreate && state.bp) openCreateView();
      if (!wantsCreate && state.view === 'create') goHome();
    });

    on(global, 'beforeunload', function () {
      if (state.bp && state.saveTimer) flushSave();
    });
  }

  function boot() {
    var narrow = !!(global.matchMedia && global.matchMedia('(max-width: 960px)').matches);
    state.previewOpen = state.prefs.previewOpen !== false && !narrow;
    cacheElements();
    buildStaticControls();
    bindGlobalEvents();
    hydrateFromUrl();
  }

  boot();
})(typeof window !== 'undefined' ? window : globalThis);


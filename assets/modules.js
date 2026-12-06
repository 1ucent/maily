/*!
 * Maily — modules.js
 * The six Maily modules. Each entry owns three things:
 *   1. defaults()  — a fresh block
 *   2. sanitize()  — validation/clamping of stored or pasted data
 *   3. render()    — the email-safe HTML for that block
 * The editor UI is generated from `fields`, so a module can be changed in
 * one place and the controls, the preview and the export all follow.
 */
(function (global) {
  'use strict';

  var Maily = (global.Maily = global.Maily || {});
  var util = Maily.util;
  var S = Maily.sanitize;

  var ALIGNMENTS = ['left', 'center', 'right'];

  function esc(value) {
    return S.escapeHtml(value);
  }

  function alignOf(value) {
    return util.oneOf(value, ALIGNMENTS, 'left');
  }

  function idOf(value) {
    var id = typeof value === 'string' ? value : '';
    return /^[a-zA-Z0-9_-]{1,48}$/.test(id) ? id : util.uid('blk');
  }

  function colorOf(value, fallback) {
    return util.color(value, fallback);
  }

  function clampText(value, max) {
    return S.text(value, max);
  }

  function td(html, align, padding, extra) {
    return (
      '<tr><td align="' + align + '" class="mly-pad" style="padding:' + padding +
      ';text-align:' + align + ';' + (extra || '') + '">' + html + '</td></tr>'
    );
  }

  function fontOf(ctx) {
    return util.fontStack(ctx.font);
  }

  function previewOnly(ctx) {
    return !!(ctx && ctx.preview);
  }

  var icons = {
    title: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M8 19h8"/></svg>',
    subtitle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h16"/><path d="M4 13h11"/><path d="M4 18h7"/></svg>',
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 10h16"/><path d="M4 14h13"/><path d="M4 18h9"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="10.5" r="1.4"/><path d="M4.5 16.5l4.7-4.2 3.6 3.2 2.6-2.2 4.1 3.4"/></svg>',
    spacer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14"/><path d="M5 20h14"/><path d="M12 8v8"/><path d="M9 10.5L12 7.5l3 3"/><path d="M9 13.5l3 3 3-3"/></svg>',
    divider: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h5"/><path d="M16 12h5"/><circle cx="12" cy="12" r="1.5"/></svg>'
  };

  var registry = {};

  /* ------------------------------- TITLE ------------------------------- */
  registry.title = {
    type: 'title',
    label: 'Title',
    blurb: 'The big line at the top.',
    icon: icons.title,
    alignable: true,
    fields: [
      { key: 'text', kind: 'textarea', label: 'Title', rows: 2, max: function () { return Maily.limits.title; } }
    ],
    defaults: function () {
      return { id: util.uid('blk'), type: 'title', text: 'Your headline goes here', align: 'left' };
    },
    sanitize: function (block) {
      return {
        id: idOf(block && block.id),
        type: 'title',
        text: clampText(block && block.text, Maily.limits.title),
        align: alignOf(block && block.align)
      };
    },
    render: function (block, ctx) {
      var align = alignOf(block.align);
      var html =
        '<h1 style="margin:0;font-family:' + fontOf(ctx) + ';font-size:31px;line-height:1.22;' +
        'font-weight:700;letter-spacing:-0.02em;color:' + ctx.textColor + ';">' +
        S.plain(block.text, Maily.limits.title) + '</h1>';
      return td(html, align, '18px 40px 6px 40px');
    }
  };

  /* ------------------------------ SUBTITLE ----------------------------- */
  registry.subtitle = {
    type: 'subtitle',
    label: 'Subtitle',
    blurb: 'A supporting line under the title.',
    icon: icons.subtitle,
    alignable: true,
    fields: [
      { key: 'text', kind: 'textarea', label: 'Subtitle', rows: 2, max: function () { return Maily.limits.subtitle; } }
    ],
    defaults: function () {
      return { id: util.uid('blk'), type: 'subtitle', text: 'A short line that supports the headline', align: 'left' };
    },
    sanitize: function (block) {
      return {
        id: idOf(block && block.id),
        type: 'subtitle',
        text: clampText(block && block.text, Maily.limits.subtitle),
        align: alignOf(block && block.align)
      };
    },
    render: function (block, ctx) {
      var align = alignOf(block.align);
      var html =
        '<div style="font-family:' + fontOf(ctx) + ';font-size:17px;line-height:1.5;' +
        'font-weight:400;color:' + ctx.textColor + ';opacity:0.72;">' +
        S.plain(block.text, Maily.limits.subtitle) + '</div>';
      return td(html, align, '0 40px 10px 40px');
    }
  };

  /* -------------------------------- TEXT ------------------------------- */
  registry.text = {
    type: 'text',
    label: 'Normal text',
    blurb: 'Body copy. Bold, italic and links optional.',
    icon: icons.text,
    alignable: true,
    fields: [
      { key: 'text', kind: 'textarea', label: 'Text', rows: 5, max: function () { return Maily.limits.text; } },
      { key: 'size', kind: 'range', label: 'Text size', min: 12, max: 22, step: 1, unit: 'px' },
      { key: 'rich', kind: 'toggle', label: 'Allow bold / italic / links', help: 'Sanitised: only safe inline tags survive.' },
      { key: 'muted', kind: 'toggle', label: 'Small print style' }
    ],
    defaults: function () {
      return {
        id: util.uid('blk'), type: 'text',
        text: 'Write your message here. Keep it short, useful and human.',
        align: 'left', size: 15, rich: false, muted: false
      };
    },
    sanitize: function (block) {
      var src = block || {};
      return {
        id: idOf(src.id),
        type: 'text',
        text: clampText(src.text, src.rich ? Maily.limits.richText : Maily.limits.text),
        align: alignOf(src.align),
        size: util.toInt(src.size, 15, 11, 24),
        rich: !!src.rich,
        muted: !!src.muted
      };
    },
    render: function (block, ctx) {
      var align = alignOf(block.align);
      var size = util.toInt(block.size, 15, 11, 24);
      var inner = block.rich
        ? S.rich(block.text, Maily.limits.richText)
        : S.plainMultiline(block.text, Maily.limits.text);
      if (!inner) {
        if (!previewOnly(ctx)) return '';
        inner = '<span style="opacity:0.45;">Empty text module</span>';
      }
      var html =
        '<div class="mly-body" style="font-family:' + fontOf(ctx) + ';font-size:' + size + 'px;' +
        'line-height:1.7;color:' + ctx.textColor + ';opacity:' + (block.muted ? '0.62' : '1') + ';">' +
        inner + '</div>';
      return td(html, align, '10px 40px 10px 40px');
    }
  };

  /* ------------------------------- IMAGE ------------------------------- */
  registry.image = {
    type: 'image',
    label: 'Image',
    blurb: 'Any hosted image, by link.',
    icon: icons.image,
    alignable: true,
    fields: [
      { key: 'src', kind: 'url', label: 'Image link', placeholder: 'https://…/photo.jpg', max: function () { return Maily.limits.url; } },
      { key: 'alt', kind: 'text', label: 'Alt text', placeholder: 'Describe the image', max: function () { return Maily.limits.alt; } },
      { key: 'href', kind: 'url', label: 'Link (optional)', placeholder: 'https://…', max: function () { return Maily.limits.url; } },
      { key: 'widthPct', kind: 'range', label: 'Width', min: 25, max: 100, step: 5, unit: '%' },
      { key: 'radius', kind: 'range', label: 'Corner radius', min: 0, max: 28, step: 2, unit: 'px' }
    ],
    defaults: function () {
      return {
        id: util.uid('blk'), type: 'image', src: '', alt: '', href: '',
        align: 'center', widthPct: 100, radius: 8
      };
    },
    sanitize: function (block) {
      var src = block || {};
      return {
        id: idOf(src.id),
        type: 'image',
        src: S.safeImageUrl(src.src),
        alt: clampText(src.alt, Maily.limits.alt),
        href: S.safeUrl(src.href),
        align: alignOf(src.align),
        widthPct: util.toInt(src.widthPct, 100, 25, 100),
        radius: util.toInt(src.radius, 8, 0, 28)
      };
    },
    render: function (block, ctx) {
      var align = alignOf(block.align);
      var width = util.toInt(block.widthPct, 100, 25, 100);
      var radius = util.toInt(block.radius, 8, 0, 28);
      var src = S.safeImageUrl(block.src);
      if (!src) {
        if (!previewOnly(ctx)) return '';
        return td(
          '<div style="border:2px dashed rgba(127,127,127,0.45);border-radius:' + radius + 'px;' +
          'padding:34px 16px;font-family:' + fontOf(ctx) + ';font-size:13px;color:' + ctx.textColor +
          ';opacity:0.55;text-align:center;">Image slot — add a hosted image link</div>',
          align, '12px 40px'
        );
      }
      var img =
        '<img src="' + esc(src) + '" alt="' + esc(block.alt) + '" ' +
        'style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:' + radius + 'px;' +
        'outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;" class="mly-img">';
      var href = S.safeUrl(block.href);
      if (href) {
        img = '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" ' +
          'style="text-decoration:none;display:block;">' + img + '</a>';
      }
      var inner =
        '<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="' + width + '%" ' +
        'align="' + align + '" style="width:' + width + '%;max-width:100%;"><tr><td>' + img + '</td></tr></table>';
      return td(inner, align, '12px 40px');
    }
  };

  /* ------------------------------- SPACER ------------------------------ */
  registry.spacer = {
    type: 'spacer',
    label: 'Spacer',
    blurb: 'Vertical breathing room.',
    icon: icons.spacer,
    alignable: false,
    fields: [
      { key: 'height', kind: 'range', label: 'Height', min: 4, max: 160, step: 2, unit: 'px' }
    ],
    defaults: function () {
      return { id: util.uid('blk'), type: 'spacer', height: 32 };
    },
    sanitize: function (block) {
      return {
        id: idOf(block && block.id),
        type: 'spacer',
        height: util.toInt(block && block.height, 32, 4, 160)
      };
    },
    render: function (block) {
      var height = util.toInt(block.height, 32, 4, 160);
      return '<tr><td class="mly-spacer" height="' + height + '" style="height:' + height + 'px;line-height:' +
        height + 'px;font-size:0;mso-line-height-rule:exactly;">&nbsp;</td></tr>';
    }
  };

  /* ------------------------------ DIVIDER ------------------------------ */
  var DIVIDER_STYLES = ['solid', 'dashed', 'dotted', 'double', 'ornament'];

  registry.divider = {
    type: 'divider',
    label: 'Divider',
    blurb: 'A rule, or your own ornament.',
    icon: icons.divider,
    alignable: true,
    fields: [
      {
        key: 'style', kind: 'select', label: 'Style',
        options: DIVIDER_STYLES.map(function (value) {
          return { value: value, label: value.charAt(0).toUpperCase() + value.slice(1) };
        })
      },
      {
        key: 'thickness', kind: 'range', label: 'Thickness', min: 1, max: 8, step: 1, unit: 'px',
        when: function (block) { return block.style !== 'ornament'; }
      },
      {
        key: 'widthPct', kind: 'range', label: 'Width', min: 10, max: 100, step: 5, unit: '%',
        when: function (block) { return block.style !== 'ornament'; }
      },
      { key: 'color', kind: 'color', label: 'Divider colour' },
      {
        key: 'ornament', kind: 'text', label: 'Custom ornament', placeholder: '✦ ✦ ✦',
        max: function () { return Maily.limits.ornament; },
        when: function (block) { return block.style === 'ornament'; }
      }
    ],
    defaults: function () {
      return {
        id: util.uid('blk'), type: 'divider', style: 'solid', thickness: 2,
        widthPct: 100, color: '', ornament: '✦ ✦ ✦', align: 'center'
      };
    },
    sanitize: function (block) {
      var src = block || {};
      return {
        id: idOf(src.id),
        type: 'divider',
        style: util.oneOf(src.style, DIVIDER_STYLES, 'solid'),
        thickness: util.toInt(src.thickness, 2, 1, 8),
        widthPct: util.toInt(src.widthPct, 100, 10, 100),
        color: util.isHex(src.color) ? util.color(src.color, '') : '',
        ornament: clampText(src.ornament, Maily.limits.ornament),
        align: alignOf(src.align)
      };
    },
    render: function (block, ctx) {
      var align = alignOf(block.align);
      var color = colorOf(block.color, ctx.accent);
      var style = util.oneOf(block.style, DIVIDER_STYLES, 'solid');

      if (style === 'ornament') {
        var ornament = S.plain(block.ornament, Maily.limits.ornament).trim() || '✦ ✦ ✦';
        var ornamentHtml =
          '<div style="font-family:' + fontOf(ctx) + ';font-size:15px;letter-spacing:0.45em;' +
          'color:' + color + ';line-height:1.6;">' + ornament + '</div>';
        return td(ornamentHtml, align, '12px 40px 12px 40px');
      }

      var width = util.toInt(block.widthPct, 100, 10, 100);
      var thick = util.toInt(block.thickness, 2, 1, 8);
      var borderStyle = style === 'double' ? 'double' : style;
      var line =
        '<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="' + width + '%" ' +
        'align="' + align + '" style="width:' + width + '%;"><tr>' +
        '<td style="border-top:' + thick + 'px ' + borderStyle + ' ' + color + ';font-size:0;' +
        'line-height:0;height:' + thick + 'px;">&nbsp;</td></tr></table>';
      return td(line, align, '14px 40px 14px 40px');
    }
  };

  /* ------------------------------ public API --------------------------- */
  var ORDER = ['title', 'subtitle', 'text', 'image', 'spacer', 'divider'];

  function get(type) {
    return Object.prototype.hasOwnProperty.call(registry, type) ? registry[type] : null;
  }

  /** Validates any block coming from storage, a template or the UI. */
  function sanitizeBlock(block) {
    if (!block || typeof block !== 'object') return null;
    var def = get(block.type);
    if (!def) return null;
    return def.sanitize(block);
  }

  function create(type, props) {
    var def = get(type);
    if (!def) return null;
    var base = def.defaults();
    if (props && typeof props === 'object') {
      Object.keys(base).forEach(function (key) {
        if (key === 'id') return;
        if (Object.prototype.hasOwnProperty.call(props, key)) base[key] = props[key];
      });
    }
    base.type = type;
    return def.sanitize(base);
  }

  /** Renders one block. Sanitises first, so no caller can bypass safety. */
  function renderBlock(block, ctx) {
    var def = get(block && block.type);
    if (!def) return '';
    return def.render(def.sanitize(block), ctx);
  }

  /** Short human label used by accordions and the drag chip. */
  function summary(block) {
    if (!block) return '';
    switch (block.type) {
      case 'title':
      case 'subtitle':
        return String(block.text || '').trim() || '(empty)';
      case 'text':
        return String(block.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || '(empty)';
      case 'image':
        return block.src ? 'Linked image' : 'Image slot';
      case 'spacer':
        return block.height + 'px space';
      case 'divider':
        return block.style === 'ornament' ? 'Ornament divider' : block.style + ' rule';
      default:
        return '';
    }
  }

  Maily.modules = {
    order: ORDER,
    alignments: ALIGNMENTS,
    list: function () {
      return ORDER.map(function (type) { return registry[type]; });
    },
    get: get,
    create: create,
    sanitizeBlock: sanitizeBlock,
    renderBlock: renderBlock,
    summary: summary
  };
})(typeof window !== 'undefined' ? window : globalThis);

/*!
 * Ciao — email.js
 * Single source of truth for the email document. The sandboxed preview and
 * the exported file are produced by the exact same builder, so what you see
 * is what you copy. No DOM required (unit testable in Node).
 */
(function (global) {
  'use strict';

  var Ciao = (global.Ciao = global.Ciao || {});
  var util = Ciao.util;
  var S = Ciao.sanitize;

  /** #rrggbb -> rgba(r,g,b,a) so borders can use the theme colour safely. */
  function alpha(hex, opacity) {
    var value = util.color(hex, '#000000');
    if (value.length === 9) value = value.slice(0, 7);
    var r = parseInt(value.slice(1, 3), 16);
    var g = parseInt(value.slice(3, 5), 16);
    var b = parseInt(value.slice(5, 7), 16);
    var a = Math.max(0, Math.min(1, typeof opacity === 'number' ? opacity : 0.1));
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function logoRow(bp) {
    var logo = bp.settings.logo;
    var src = S.safeImageUrl(logo.src);
    if (!src) return '';
    var width = bp.settings.width;
    var size = util.toInt(logo.size, 96, 24, 200);
    var align = util.oneOf(logo.align, ['left', 'center', 'right'], 'left');
    var offset = util.toInt(logo.offset, 0, 0, 100);
    var shift = Math.round((offset / 100) * width * 0.45);
    var padding = logo.position === 'bottom'
      ? '22px 40px 28px ' + (40 + shift) + 'px'
      : '30px 40px 6px ' + (40 + shift) + 'px';
    var img =
      '<img src="' + S.escapeHtml(src) + '" alt="Brand logo" width="' + size + '" ' +
      'style="display:block;width:' + size + 'px;max-width:100%;height:auto;border:0;outline:none;' +
      'text-decoration:none;" class="ciao-logo">';
    return (
      '<tr><td align="' + align + '" class="ciao-logo-cell" style="padding:' + padding + ';">' +
      '<table role="presentation" border="0" cellpadding="0" cellspacing="0" align="' + align +
      '" style="border-collapse:collapse;"><tr><td>' + img + '</td></tr></table>' +
      '</td></tr>'
    );
  }

  function preheaderRow(bp) {
    var text = S.text(bp.settings.preheader, Ciao.limits.preheader);
    if (!text.trim()) return '';
    var filler = new Array(16).join('&nbsp;&zwnj;');
    return (
      '<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;' +
      'opacity:0;overflow:hidden;mso-hide:all;color:' + bp.settings.bg + ';">' +
      S.escapeHtml(text) + filler + '</div>'
    );
  }

  function styleBlock(bp) {
    var accent = bp.settings.accent;
    return (
      '<style type="text/css">' +
      'body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}' +
      'table{border-collapse:collapse;}' +
      'img{-ms-interpolation-mode:bicubic;border:0;outline:none;text-decoration:none;}' +
      '.ciao-body a{color:' + accent + ';text-decoration:underline;}' +
      '.ciao-body a:hover{opacity:.8;}' +
      '@media only screen and (max-width:620px){' +
      '.ciao-shell{width:100%!important;max-width:100%!important;}' +
      '.ciao-pad{padding-left:24px!important;padding-right:24px!important;}' +
      'h1{font-size:27px!important;line-height:1.26!important;}' +
      '}' +
      '</style>'
    );
  }


  /**
   * Builds the complete email document.
   * @param {object} baseplate  anything; it is normalised first
   * @param {object} [options] { preview:boolean }
   * @returns {string} sanitised HTML
   */
  function build(baseplate, options) {
    var opts = options || {};
    var bp = Ciao.store.normalize(baseplate);
    var settings = bp.settings;
    var ctx = {
      font: settings.font,
      textColor: settings.text,
      accent: settings.accent,
      width: settings.width,
      preview: !!opts.preview
    };
    var font = util.fontStack(settings.font);
    var rows = bp.blocks.map(function (block) {
      return Ciao.modules.renderBlock(block, ctx);
    }).join('');
    var logo = logoRow(bp);
    var shellBorder = '1px solid ' + alpha(settings.text, settings.bg === '#ffffff' ? 0.09 : 0.16);

    return (
      '<!DOCTYPE html>' +
      '<html lang="en"><head>' +
      '<meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="x-apple-disable-message-reformatting">' +
      '<meta name="generator" content="Ciao by Novaris — modular email builder">' +
      '<title>' + S.escapeHtml(bp.name) + '</title>' +
      styleBlock(bp) +
      '</head>' +
      '<body style="margin:0;padding:0;background-color:' + settings.bg + ';">' +
      preheaderRow(bp) +
      '<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" ' +
      'style="background-color:' + settings.bg + ';border-collapse:collapse;">' +
      '<tr><td align="center" style="padding:28px 12px 40px 12px;">' +
      '<table role="presentation" class="ciao-shell" width="' + settings.width + '" border="0" ' +
      'cellpadding="0" cellspacing="0" align="center" style="width:' + settings.width + 'px;' +
      'max-width:' + settings.width + 'px;background-color:' + settings.bg + ';border:' + shellBorder + ';' +
      'border-radius:18px;font-family:' + font + ';">' +
      (settings.logo.position === 'top' ? logo : '') +
      rows +
      (settings.logo.position === 'bottom' ? logo : '') +
      '<tr><td height="26" style="height:26px;font-size:0;line-height:26px;">&nbsp;</td></tr>' +
      '</table>' +
      '</td></tr></table>' +
      '</body></html>'
    );
  }

  function buildForExport(baseplate) {
    return build(baseplate, { preview: false });
  }

  /** Filename-safe slug for downloads. */
  function slug(baseplate) {
    var name = baseplate && baseplate.name ? baseplate.name : 'ciao-email';
    return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) ||
      'ciao-email';
  }

  Ciao.email = {
    build: build,
    buildForExport: buildForExport,
    slug: slug,
    alpha: alpha
  };
})(typeof window !== 'undefined' ? window : globalThis);

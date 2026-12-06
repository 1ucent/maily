/*
 * Maily — tools/selftest.mjs
 * Zero-dependency checks for the security guardrails and the email builder.
 * Run with: node tools/selftest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(process.argv[2] || '.');
const read = (name) => fs.readFileSync(path.join(root, 'assets', name), 'utf8');

['core.js', 'sanitize.js', 'modules.js', 'templates.js', 'store.js', 'email.js'].forEach((file) => {
  // eslint-disable-next-line no-new-func
  new Function(read(file))();
});

const M = globalThis.Maily;
const S = M.sanitize;

let passed = 0;
function check(label, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + label);
}

console.log('Maily self-test');

check('escapes plain text', () => {
  assert.equal(S.plain('<b>hi</b>'), '&lt;b&gt;hi&lt;/b&gt;');
});

check('removes <script> blocks from plain text', () => {
  assert.ok(!/<script/i.test(S.plain('<script>alert(1)</script>')));
  assert.ok(!/alert\(1\)/.test(S.plain('<script>alert(1)</script>')));
});

check('strips inline event handlers', () => {
  const out = S.plain('<img src=x onerror=alert(1)><div onclick="x()">hi</div>');
  assert.ok(!/onerror/i.test(out));
  assert.ok(!/onclick/i.test(out));
});

check('blocks javascript: / vbscript: / data: URLs', () => {
  ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', ' vbscript:msgbox(1)',
    '&#106;avascript:alert(1)', '&#x6a;avascript:alert(1)', 'data:text/html,<script>x</script>',
    '//evil.example/x', 'file:///etc/passwd', 'blob:https://x/y'].forEach((bad) => {
    assert.equal(S.safeUrl(bad), '', 'should reject ' + bad);
  });
});

check('allows only safe URL schemes', () => {
  assert.equal(S.safeUrl('https://example.com/a.png?b=1#c'), 'https://example.com/a.png?b=1#c');
  assert.equal(S.safeUrl('http://example.com'), 'http://example.com');
  assert.equal(S.safeUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
  assert.equal(S.safeUrl('tel:+15551234'), 'tel:+15551234');
});

check('image URLs: raster data URLs only, never SVG', () => {
  assert.equal(S.safeImageUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), '');
  assert.ok(S.safeImageUrl('data:image/png;base64,iVBORw0KGgo=').startsWith('data:image/png'));
  assert.equal(S.safeImageUrl('javascript:alert(1)'), '');
});

check('rich text falls back to inert markup without a DOM', () => {
  const out = S.rich('<b>keep</b><script>alert(1)</script><a href="javascript:alert(1)">x</a>');
  assert.ok(!/<script/i.test(out));
  assert.ok(!/javascript:/i.test(out));
});

check('caps input lengths', () => {
  assert.equal(S.text('a'.repeat(9000), M.limits.name).length, M.limits.name);
  assert.ok(S.plain('b'.repeat(9000), 50).length <= 50);
});


check('normalises hostile baseplates', () => {
  const bp = M.store.normalize({
    name: '<script>alert(1)</script>',
    theme: 'not-a-theme',
    settings: {
      bg: 'red; background-image:url(javascript:alert(1))',
      text: '#000000',
      accent: '#4f46e5',
      width: 99999,
      logo: { src: 'javascript:alert(1)', size: 9999, offset: -20, position: 'middle', align: 'evil' }
    },
    blocks: [
      { type: 'title', text: 'Hello', align: 'evil' },
      { type: 'image', src: 'javascript:alert(1)', href: 'javascript:alert(2)' },
      { type: 'divider', color: 'url(javascript:1)' },
      { type: 'nope' },
      null
    ]
  });
  assert.equal(bp.theme, 'paper');
  assert.equal(bp.settings.bg, '#ffffff');
  assert.equal(bp.settings.width, 680);
  assert.equal(bp.settings.logo.src, '');
  assert.equal(bp.settings.logo.size, 200);
  assert.equal(bp.settings.logo.offset, 0);
  assert.equal(bp.settings.logo.position, 'top');
  assert.equal(bp.settings.logo.align, 'left');
  assert.equal(bp.blocks.length, 3);
  assert.equal(bp.blocks[0].align, 'left');
  assert.equal(bp.blocks[1].src, '');
  assert.equal(bp.blocks[1].href, '');
  assert.equal(bp.blocks[2].color, '');
});

check('exports never contain scripts, handlers or javascript: URLs', () => {
  const bp = M.store.normalize({
    name: 'XSS test',
    blocks: [
      { type: 'title', text: '<script>alert(1)</script>' },
      { type: 'text', text: '<img src=x onerror=alert(1)>', rich: true },
      { type: 'image', src: 'https://example.com/a.png', href: 'javascript:alert(1)', alt: '"><script>' },
      { type: 'divider', style: 'ornament', ornament: '<svg onload=alert(1)>' }
    ]
  });
  const html = M.email.buildForExport(bp);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(!/<script/i.test(html), 'no script tag');
  assert.ok(!/javascript:/i.test(html), 'no javascript: url');
  assert.ok(!/onerror\s*=/i.test(html), 'no onerror handler');
  assert.ok(!/onload\s*=/i.test(html), 'no onload handler');
  assert.ok(!/<iframe|<object|<embed/i.test(html), 'no embedded frames/objects');
});

check('compliance footer is optional, never forced into templates', () => {
  M.templates.list().forEach((tpl) => {
    const html = M.email.buildForExport(M.store.fromTemplate(tpl.id));
    assert.ok(!html.includes('{{Unsubscribe_Link}}'), tpl.id + ': no forced unsubscribe placeholder');
    assert.ok(!html.includes('{{Physical_Address}}'), tpl.id + ': no forced address placeholder');
  });
  const bp = M.store.fromTemplate('blank');
  bp.blocks = [M.modules.create('text', M.templates.complianceSpec())];
  const html = M.email.buildForExport(bp);
  assert.ok(html.includes('{{Unsubscribe_Link}}'), 'opt-in unsubscribe placeholder');
  assert.ok(html.includes('{{Physical_Address}}'), 'opt-in address placeholder');
});

check('theme + colour settings reach the exported document', () => {
  const bp = M.store.fromTemplate('blank');
  bp.blocks = [M.modules.create('title', { text: 'Theme test' })];
  bp.settings.bg = '#0b1220';
  bp.settings.text = '#e7edff';
  bp.settings.accent = '#8b9dff';
  bp.settings.width = 640;
  const html = M.email.buildForExport(bp);
  assert.ok(html.includes('background-color:#0b1220'));
  assert.ok(html.includes('#e7edff'));
  assert.ok(html.includes('#8b9dff'));
  assert.ok(html.includes('width:640px'));
});

check('logo position, alignment and slide-right offset render', () => {
  const bp = M.store.fromTemplate('blank');
  bp.blocks = [
    M.modules.create('title', { text: 'Hello' }),
    M.modules.create('text', M.templates.complianceSpec())
  ];
  bp.settings.logo = {
    src: 'https://example.com/logo.png', size: 96, position: 'bottom', align: 'right', offset: 100
  };
  const html = M.email.buildForExport(bp);
  assert.ok(html.includes('https://example.com/logo.png'));
  assert.ok(html.includes('align="right"'));
  assert.ok(/padding:22px 40px 28px \d+px/.test(html), 'bottom padding with offset');
  assert.ok(html.indexOf('logo.png') > html.indexOf('{{Unsubscribe_Link}}'), 'logo after blocks');
});

check('spacing (alignment) is applied per module', () => {
  const bp = M.store.fromTemplate('blank');
  bp.blocks = [
    M.modules.create('title', { text: 'Centered', align: 'center' }),
    M.modules.create('text', { text: 'Right', align: 'right' })
  ];
  const html = M.email.buildForExport(bp);
  assert.ok(html.includes('align="center"'));
  assert.ok(html.includes('align="right"'));
  assert.ok(html.includes('text-align:right'));
});

check('module sanitisation is idempotent', () => {
  const once = M.modules.create('divider', { style: 'ornament', ornament: '✦ ✦', thickness: 4, widthPct: 60 });
  const twice = M.modules.sanitizeBlock(once);
  assert.deepEqual(twice, once);
});

check('builder survives empty and broken input', () => {
  assert.ok(M.email.buildForExport(null).startsWith('<!DOCTYPE html>'));
  assert.ok(M.email.buildForExport({ blocks: 'nope', settings: 5 }).startsWith('<!DOCTYPE html>'));
  assert.equal(M.modules.sanitizeBlock({ type: 'ghost' }), null);
});

check('download slug is safe', () => {
  assert.equal(M.email.slug({ name: '../../etc passwd!' }), 'etc-passwd');
});

console.log('\n' + passed + ' checks passed.');

/*!
 * Maily — templates.js
 * Built-in baseplates. Every one of them ships with the CAN-SPAM style
 * footer placeholders {{Unsubscribe_Link}} and {{Physical_Address}} so a
 * user cannot forget them when exporting to their own sender.
 */
(function (global) {
  'use strict';

  var Maily = (global.Maily = global.Maily || {});

  var COMPLIANCE_TEXT =
    'You are receiving this email because you subscribed.\n' +
    '{{Unsubscribe_Link}} · {{Physical_Address}}';

  function compliance(extra) {
    var props = {
      type: 'text',
      text: COMPLIANCE_TEXT,
      size: 12,
      muted: true,
      align: 'center',
      rich: false
    };
    if (extra) {
      Object.keys(extra).forEach(function (key) { props[key] = extra[key]; });
    }
    return props;
  }

  var templates = [
    {
      id: 'blank',
      name: 'Blank baseplate',
      tagline: 'Nothing but a compliant footer. Build it your way.',
      theme: 'paper',
      preheader: '',
      blocks: [compliance()]
    },
    {
      id: 'announcement',
      name: 'Announcement',
      tagline: 'Headline, short body, one rule.',
      theme: 'paper',
      preheader: 'A short, clear announcement.',
      blocks: [
        { type: 'title', text: 'Something worth telling you', align: 'left' },
        { type: 'subtitle', text: 'One clean line that sets up the story.', align: 'left' },
        { type: 'spacer', height: 18 },
        { type: 'text', text: 'Hi there,\n\nWe shipped something new and we think you will like it. Two sentences of context, one clear next step.', size: 15, align: 'left' },
        { type: 'divider', style: 'solid', thickness: 1, widthPct: 100, align: 'left' },
        { type: 'text', text: 'Read the full update →', size: 15, align: 'left', rich: false },
        compliance()
      ]
    },
    {
      id: 'newsletter',
      name: 'Newsletter',
      tagline: 'Stacked sections, ornament divider, image slot.',
      theme: 'cloud',
      preheader: 'Your monthly dispatch, in five minutes.',
      blocks: [
        { type: 'title', text: 'The Monthly Dispatch', align: 'center' },
        { type: 'subtitle', text: 'Issue #12 — ideas, links and one small win.', align: 'center' },
        { type: 'divider', style: 'ornament', ornament: '✦ ✦ ✦', align: 'center' },
        { type: 'text', text: 'This month we looked at how small teams keep shipping while everything else is on fire.', size: 15, align: 'left' },
        { type: 'image', src: '', alt: 'Header image', widthPct: 100, radius: 10, align: 'center' },
        { type: 'spacer', height: 20 },
        { type: 'title', text: 'Three things worth your time', align: 'left' },
        { type: 'text', text: '1. A tool that removes one meeting a week.\n2. A short essay on focus.\n3. A template we keep reusing.', size: 15, align: 'left' },
        { type: 'divider', style: 'solid', thickness: 1, widthPct: 100, align: 'center' },
        { type: 'text', text: 'Thanks for reading — reply to this email and tell us what to cover next.', size: 15, align: 'left' },
        compliance()
      ]
    },
    {
      id: 'launch',
      name: 'Product launch',
      tagline: 'Dark theme, big image, single call to action.',
      theme: 'midnight',
      preheader: 'It is here.',
      blocks: [
        { type: 'title', text: 'Meet the new Maily', align: 'center' },
        { type: 'subtitle', text: 'Modular email, built in minutes.', align: 'center' },
        { type: 'image', src: '', alt: 'Product screenshot', widthPct: 100, radius: 14, align: 'center' },
        { type: 'spacer', height: 18 },
        { type: 'text', text: 'Drag modules around, pick your colours, export clean HTML that works in every inbox.', size: 16, align: 'center' },
        { type: 'divider', style: 'dotted', thickness: 2, widthPct: 60, align: 'center' },
        { type: 'text', text: 'Available today for everyone on your team.', size: 14, align: 'center', muted: true },
        compliance()
      ]
    },
    {
      id: 'event',
      name: 'Event invite',
      tagline: 'Warm palette, details stacked and scannable.',
      theme: 'sand',
      preheader: 'You are invited.',
      blocks: [
        { type: 'title', text: 'You are invited', align: 'left' },
        { type: 'subtitle', text: 'Thursday, 6pm — Studio 4, Lisbon', align: 'left' },
        { type: 'divider', style: 'solid', thickness: 3, widthPct: 25, align: 'left' },
        { type: 'text', text: 'An evening of short talks about building calm software, followed by food and a very informal demo corner.', size: 15, align: 'left' },
        { type: 'spacer', height: 14 },
        { type: 'text', text: 'Doors 18:00 · Talks 18:30 · Dinner 20:00', size: 14, align: 'left', muted: true },
        compliance()
      ]
    }
  ];

  function find(id) {
    for (var i = 0; i < templates.length; i += 1) {
      if (templates[i].id === id) return templates[i];
    }
    return null;
  }

  /** Materialises a template into fresh, sanitised blocks. */
  function build(id) {
    var tpl = find(id) || templates[0];
    var blocks = tpl.blocks.map(function (spec) {
      return Maily.modules.create(spec.type, spec);
    }).filter(Boolean);
    return { template: tpl, blocks: blocks };
  }

  Maily.templates = {
    list: function () { return templates.slice(); },
    find: find,
    build: build,
    complianceSpec: compliance,
    complianceText: COMPLIANCE_TEXT
  };
})(typeof window !== 'undefined' ? window : globalThis);

var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

// Inline SVG icons and the hero illustration, built with createElementNS (no innerHTML)
(function () {
  var NS = 'http://www.w3.org/2000/svg';

  // Create an SVG element with attributes and children
  function s(tag, attrs, kids) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }

  // 24x24 line icons: list of path strings
  var PATHS = {
    matches: ['M4 6h16', 'M4 12h10', 'M4 18h7', 'M17 15l2 2 3-4'],
    profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6'],
    whatif: ['M9 3h6', 'M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3', 'M7.5 15h9'],
    top3: ['M8 21h8', 'M12 17v4', 'M7 4h10v5a5 5 0 0 1-10 0V4z', 'M17 5h3v2a3 3 0 0 1-3 3', 'M7 5H4v2a3 3 0 0 0 3 3'],
    employer: ['M4 8h16v11H4z', 'M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2', 'M4 13h16'],
    logout: ['M10 4H5v16h5', 'M15 8l4 4-4 4', 'M19 12H9'],
    globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3 12h18', 'M12 3c2.5 2.6 3.7 5.6 3.7 9S14.500 18.400 12 21c-2.500-2.600-3.700-5.600-3.700-9S9.500 5.600 12 3z'],
    data: ['M5 6c0-1.700 3.100-3 7-3s7 1.300 7 3-3.100 3-7 3-7-1.300-7-3z', 'M5 6v6c0 1.700 3.100 3 7 3s7-1.300 7-3V6', 'M5 12v6c0 1.700 3.100 3 7 3s7-1.300 7-3v-6'],
    check: ['M5 12.500l4.500 4.500L19 7.500'],
    x: ['M6 6l12 12', 'M18 6L6 18'],
    trendUp: ['M4 17l6-6 4 4 6-7', 'M15 8h5v5'],
    upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 16v4h16v-4'],
    star: ['M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900L12 3z'],
    archive: ['M3 5h18v4H3z', 'M5 9v10h14V9', 'M10 13h4'],
    plus: ['M12 5v14', 'M5 12h14'],
    arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
    shield: ['M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6l7-3z', 'M9 12l2.200 2.200L15.500 10'],
    chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
    book: ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z', 'M5 17a3 3 0 0 1 3-3h11'],
    sparkle: ['M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800L12 3z', 'M19 17v4', 'M17 19h4'],
    users: ['M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', 'M2.500 20c0-3 2.900-5 6.500-5s6.500 2 6.500 5', 'M16 4.200a3.500 3.500 0 0 1 0 6.600', 'M18 15.300c2 .7 3.500 2.200 3.500 4.700'],
    inbox: ['M4 13l2-8h12l2 8', 'M4 13v6h16v-6', 'M4 13h5l1 2h4l1-2h5'],
    flag: ['M5 21V4', 'M5 4h11l-2 4 2 4H5']
  };

  // Make an icon element (aria-hidden: always paired with text or a label)
  function icon(name, size) {
    var svg = s('svg', { viewBox: '0 0 24 24', width: size || 20, height: size || 20, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'icon' });
    (PATHS[name] || []).forEach(function (d) { svg.appendChild(s('path', { d: d })); });
    return svg;
  }

  // Logo mark: a bridge arch over water
  function logo(size) {
    return s('svg', { viewBox: '0 0 32 32', width: size || 28, height: size || 28, 'aria-hidden': 'true', focusable: 'false' }, [
      s('rect', { width: '32', height: '32', rx: '8', fill: 'var(--brand)' }),
      s('path', { d: 'M5 20c3-9 19-9 22 0', fill: 'none', stroke: '#fff', 'stroke-width': '2.400', 'stroke-linecap': 'round' }),
      s('path', { d: 'M4 21h24', stroke: 'var(--sand-200)', 'stroke-width': '2.400', 'stroke-linecap': 'round' }),
      s('path', { d: 'M10 21v-3.500M16 21v-5M22 21v-3.500', stroke: '#fff', 'stroke-width': '1.800', 'stroke-linecap': 'round' }),
      s('path', { d: 'M6 25.500c3 1.500 5 1.500 8 0s5-1.500 8 0 4 1 4 1', fill: 'none', stroke: 'var(--accent-soft)', 'stroke-width': '1.600', 'stroke-linecap': 'round' })
    ]);
  }

  // Hero illustration: a bridge joining "learning" and "jobs" with skill nodes (original artwork)
  function hero() {
    var node = function (x, y, r, fill, delay) { return s('circle', { cx: x, cy: y, r: r, fill: fill, class: 'art-node', style: 'animation-delay:' + delay + 's' }); };
    return s('svg', { viewBox: '0 0 520 360', class: 'hero-art', role: 'img', 'aria-hidden': 'true', focusable: 'false' }, [
      s('defs', {}, [
        s('linearGradient', { id: 'sky', x1: '0', y1: '0', x2: '0', y2: '1' }, [s('stop', { offset: '0', 'stop-color': 'var(--sand-100)' }), s('stop', { offset: '1', 'stop-color': 'var(--sand-50)' })]),
        s('linearGradient', { id: 'sea', x1: '0', y1: '0', x2: '0', y2: '1' }, [s('stop', { offset: '0', 'stop-color': 'var(--brand-soft)' }), s('stop', { offset: '1', 'stop-color': 'var(--brand-tint)' })])
      ]),
      s('rect', { width: '520', height: '360', rx: '24', fill: 'url(#sky)' }),
      s('circle', { cx: '410', cy: '86', r: '34', fill: 'var(--accent-soft)' }),
      s('circle', { cx: '410', cy: '86', r: '20', fill: 'var(--accent)' }),
      s('path', { d: 'M0 250 L70 190 L120 225 L190 160 L260 235 L330 175 L400 230 L460 195 L520 240 V300 H0 Z', fill: 'var(--sand-200)', opacity: '0.7' }),
      s('rect', { x: '0', y: '270', width: '520', height: '90', fill: 'url(#sea)' }),
      s('path', { d: 'M20 300c30-10 50 10 80 0s50 10 80 0 50 10 80 0 50 10 80 0 50 10 80 0', fill: 'none', stroke: 'var(--brand)', 'stroke-width': '2', opacity: '0.35', 'stroke-linecap': 'round' }),
      s('path', { d: 'M30 262 C130 120 390 120 490 262', fill: 'none', stroke: 'var(--brand)', 'stroke-width': '10', 'stroke-linecap': 'round' }),
      s('rect', { x: '18', y: '256', width: '484', height: '14', rx: '7', fill: 'var(--brand-deep)' }),
      s('path', { d: 'M110 256V196M170 256V162M230 256V148M290 256V148M350 256V162M410 256V196', stroke: 'var(--brand)', 'stroke-width': '4', 'stroke-linecap': 'round' }),
      s('rect', { x: '40', y: '214', width: '64', height: '42', rx: '8', fill: '#fff', stroke: 'var(--sand-200)' }),
      s('path', { d: 'M52 230h40M52 240h28', stroke: 'var(--brand)', 'stroke-width': '3', 'stroke-linecap': 'round' }),
      s('rect', { x: '416', y: '214', width: '64', height: '42', rx: '8', fill: '#fff', stroke: 'var(--sand-200)' }),
      s('path', { d: 'M428 230h40M428 240h22', stroke: 'var(--accent)', 'stroke-width': '3', 'stroke-linecap': 'round' }),
      node(170, 162, 9, 'var(--accent)', 0), node(230, 148, 9, 'var(--brand)', 0.3), node(290, 148, 9, 'var(--accent)', 0.6), node(350, 162, 9, 'var(--brand)', 0.9),
      s('rect', { x: '205', y: '84', width: '110', height: '40', rx: '20', fill: '#fff', stroke: 'var(--sand-200)' }),
      s('path', { d: 'M222 104l6 6 12-14', fill: 'none', stroke: 'var(--met)', 'stroke-width': '3.500', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      s('rect', { x: '250', y: '98', width: '50', height: '12', rx: '6', fill: 'var(--brand-soft)' }),
      s('rect', { x: '250', y: '98', width: '38', height: '12', rx: '6', fill: 'var(--brand)' })
    ]);
  }

  // Small empty-state illustration
  function empty() {
    return s('svg', { viewBox: '0 0 120 90', width: '120', height: '90', 'aria-hidden': 'true', focusable: 'false' }, [
      s('rect', { x: '14', y: '22', width: '92', height: '56', rx: '10', fill: 'var(--sand-100)', stroke: 'var(--sand-200)' }),
      s('rect', { x: '26', y: '36', width: '52', height: '7', rx: '3.500', fill: 'var(--sand-200)' }),
      s('rect', { x: '26', y: '50', width: '68', height: '7', rx: '3.500', fill: 'var(--sand-200)' }),
      s('rect', { x: '26', y: '64', width: '36', height: '7', rx: '3.500', fill: 'var(--sand-200)' }),
      s('circle', { cx: '88', cy: '24', r: '14', fill: 'var(--accent-soft)', stroke: 'var(--accent)', 'stroke-width': '2' }),
      s('path', { d: 'M82 24h12', stroke: 'var(--accent)', 'stroke-width': '2.500', 'stroke-linecap': 'round' })
    ]);
  }

  SB.icons = { icon: icon, logo: logo, hero: hero, empty: empty };
})();

/* LEAF-Arena dashboard: hash-routed views, one SVG line chart per view with a metric toggle. No dependencies.
   Shared pieces are exposed on window.LEAF for the view modules. */
(function () {
  const DOMAINS = [{ id: 'eventfore', label: 'EventFore' }];
  const renderers = {};            // domain id -> render(main, params) ; filled by register()

  const $ = (s, el) => (el || document).querySelector(s);
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const k in attrs || {}) { if (k === 'class') el.className = attrs[k]; else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]); else el.setAttribute(k, attrs[k]); }
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const svgEl = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs || {}) el.setAttribute(k, attrs[k]); return el; };

  function lineChart(container, pool, data, cfg) {
    const metric = cfg.metric, series = cfg.series, days = cfg.days;
    container.innerHTML = '';
    const W = container.clientWidth || 1100, H = container.clientHeight || 440;
    const m = { l: 56, r: cfg.rightMargin || 190, t: 16, b: 34 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
    const vals = series.flatMap(s => s.points.map(p => p[metric.id])).filter(v => v != null);
    const [y0, y1, step] = cfg.yRange(vals);
    const x = i => m.l + (days.length > 1 ? i / (days.length - 1) : 0.5) * iw;
    const y = v => m.t + (1 - (v - y0) / (y1 - y0)) * ih;
    const grid = svgEl('g', { class: 'grid' }), axis = svgEl('g', { class: 'axis' });
    const ticks = Math.max(1, Math.round((y1 - y0) / step));
    for (let k = 0; k <= ticks; k++) {
      const v = y0 + (y1 - y0) * k / ticks, yy = y(v);
      grid.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy }));
      const t = svgEl('text', { x: m.l - 10, y: yy + 4, 'text-anchor': 'end' }); t.textContent = cfg.tickFmt(v); axis.append(t);
    }
    if (cfg.refLines) cfg.refLines({ grid, axis, svgEl, x, y, m, W, iw, ih });
    // x labels: cfg.xTicks = show exactly that many, evenly spaced, always including the first and the last day.
    const want = cfg.xTicks, keep = new Set();
    if (want && days.length > want) for (let k = 0; k < want; k++) keep.add(Math.round(k * (days.length - 1) / (want - 1)));
    const showTick = i => want ? (days.length <= want || keep.has(i))
      : (days.length <= 14 || i % Math.ceil(days.length / 12) === 0 || i === days.length - 1);
    days.forEach((d, i) => { if (showTick(i)) { const t = svgEl('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }); t.textContent = d.slice(5); axis.append(t); } });
    svg.append(grid, axis);
    if (pool.first_live_day && cfg.divider) {
      const i = days.indexOf(pool.first_live_day);
      if (i > 0) { const g = svgEl('g', { class: 'divider' }); const xx = (x(i - 1) + x(i)) / 2; g.append(svgEl('line', { x1: xx, x2: xx, y1: m.t, y2: m.t + ih })); const t = svgEl('text', { x: xx + 6, y: m.t + 12 }); t.textContent = cfg.divider.right; g.append(t); const t2 = svgEl('text', { x: xx - 6, y: m.t + 12, 'text-anchor': 'end' }); t2.textContent = cfg.divider.left; g.append(t2); svg.append(g); }
    }
    const ends = [];
    for (const s of series) {
      const md = cfg.models[cfg.key(s)], col = md.color;
      const pts = s.points.map(p => [days.indexOf(p.day), p[metric.id]]).filter(([, v]) => v != null);
      if (!pts.length) continue;
      const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      const g = svgEl('g', { class: 'series' }); const path = svgEl('path', { d, stroke: col });
      const dash = cfg.dash && cfg.dash(s); if (dash) path.setAttribute('stroke-dasharray', dash);
      g.append(path); svg.append(g);
      const [li, lv] = pts[pts.length - 1];
      ends.push({ s, md, col, px: x(li), py: y(lv), v: lv });
    }
    ends.sort((a, b) => a.py - b.py);
    for (let k = 1; k < ends.length; k++) if (ends[k].py - ends[k - 1].py < 22) ends[k].py = ends[k - 1].py + 22;
    for (const e of ends) {
      const truePy = y(e.v);
      const g = svgEl('g', { class: 'endcap' });
      g.append(svgEl('circle', { class: 'ring', cx: e.px, cy: truePy, r: 8 }));
      g.append(svgEl('circle', { cx: e.px, cy: truePy, r: 5, fill: e.col }));
      svg.append(g);
      const fo = svgEl('foreignObject', { x: e.px + 14, y: e.py - 13, width: m.r - 16, height: 26 });
      const div = document.createElement('div'); div.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
      div.style.cssText = 'display:flex;align-items:center;gap:7px;font:800 14px var(--mono);color:#141922;white-space:nowrap';
      const ico = document.createElement('span'); ico.style.cssText = `flex:0 0 20px;width:20px;height:20px;border-radius:50%;display:inline-grid;place-items:center;background:${e.col}`;
      const img = document.createElement('img'); img.src = 'assets/icons/' + e.md.icon; img.style.cssText = 'width:11px;height:11px;filter:invert(1)'; ico.append(img);
      div.append(ico, document.createTextNode(cfg.endLabel(e.s, e.v)));
      fo.append(div); svg.append(fo);
    }
    const hover = svgEl('g', { class: 'hover', style: 'display:none' });
    const vline = svgEl('line', { y1: m.t, y2: m.t + ih }); hover.append(vline);
    const dots = series.map(s => { const c = svgEl('circle', { r: 6, fill: cfg.models[cfg.key(s)].color }); hover.append(c); return c; });
    svg.append(hover);
    const tip = h('div', { class: 'tip' });
    container.append(svg, tip);
    const rect = svgEl('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent' }); svg.append(rect);
    rect.addEventListener('mousemove', ev => {
      const bb = svg.getBoundingClientRect(); const sx = (ev.clientX - bb.left) * (W / bb.width);
      const i = Math.max(0, Math.min(days.length - 1, Math.round((sx - m.l) / (iw / Math.max(1, days.length - 1)))));
      const day = days[i]; hover.style.display = ''; vline.setAttribute('x1', x(i)); vline.setAttribute('x2', x(i));
      tip.innerHTML = ''; tip.append(h('div', { class: 'd' }, day));
      series.forEach((s, k) => {
        const p = s.points.find(q => q.day === day); const v = p ? p[metric.id] : null;
        if (v == null) { dots[k].style.display = 'none'; return; }
        dots[k].style.display = ''; dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(v));
        const md = cfg.models[cfg.key(s)];
        tip.append(h('div', { class: 'r' }, h('span', { class: 'sw', style: `background:${md.color}` }), h('span', { class: 'n' }, md.name), h('span', { class: 'v' }, cfg.tipValue(p, v))));
      });
      const p = series[0] && series[0].points.find(q => q.day === day); const foot = p && cfg.tipFooter && cfg.tipFooter(p);
      if (foot) tip.append(h('div', { class: 'd', style: 'margin:6px 0 0' }, foot));
      tip.style.display = 'block';
      const left = (ev.clientX - bb.left) + 14, flip = left + 250 > bb.width;
      tip.style.left = (flip ? (ev.clientX - bb.left) - 264 : left) + 'px'; tip.style.top = Math.max(0, (ev.clientY - bb.top) - 20) + 'px';
    });
    rect.addEventListener('mouseleave', () => { hover.style.display = 'none'; tip.style.display = 'none'; });
  }

  /* Generic legend: cfg {series, models, key, metric, hidden, onToggle, dash?} */
  function legend(cfg) {
    const el = h('div', { class: 'legend' });
    for (const s of cfg.series) {
      const key = cfg.key(s), md = cfg.models[key]; const last = s.last;
      const dash = cfg.dash && cfg.dash(s);
      // cfg.hideVal / md.paper are both optional: without them this renders exactly as before, so the other
      // views that share this legend are untouched.
      const item = h('div', { class: 'item' + (cfg.hidden[key] ? ' off' : ''), onclick: () => cfg.onToggle(key) },
        h('span', { class: 'ico', style: `background:${md.color}` }, h('img', { src: 'assets/icons/' + md.icon, alt: '' })),
        dash ? h('span', { class: 'dashkey', style: `border-top:2.5px dashed ${md.color}` }) : null,
        h('span', { class: 'name' }, md.name),
        cfg.hideVal ? null
          : h('span', { class: 'val' }, last && last[cfg.metric.id] != null ? cfg.metric.fmt(last[cfg.metric.id]) : '–'));
      if (!(cfg.hideVal && md.paper)) { el.append(item); continue; }
      // The paper link is a SIBLING of .item, not a child: it sits outside the toggle target entirely, so no
      // click of it can ever select/deselect the series, and it stays legible when the series is dimmed.
      const link = h('a', { href: md.paper, target: '_blank', rel: 'noopener',
        title: 'Paper: ' + md.paper, 'aria-label': md.name + ' paper',
        style: 'display:inline-flex;align-items:center;padding:4px;border-radius:6px;color:var(--faint);line-height:0' });
      link.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
        + ' stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
        + '<polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
      link.onmouseenter = () => { link.style.color = '#2a78d6'; };
      link.onmouseleave = () => { link.style.color = 'var(--faint)'; };
      el.append(h('span', { style: 'display:inline-flex;align-items:center;gap:1px' }, item, link));
    }
    return el;
  }

  function timeline(steps, title) {
    const wrap = h('div', { class: 'card timeline-card' }, h('h3', { class: 'sec-h' }, title));
    const tl = h('div', { class: 'timeline' });
    steps.forEach(st => tl.append(h('div', { class: 'tl-step ' + st.k }, h('div', { class: 'tl-time' }, st.t), h('div', { class: 'tl-node' }), h('div', { class: 'tl-title' }, st.title), st.body ? h('div', { class: 'tl-body' }, st.body) : null)));
    wrap.append(tl); return wrap;
  }
  // o.dim marks a de-emphasised option: it stays usable but is rendered in a lighter tone than the rest, and the
  // others are darkened from the default muted grey. Options without `dim` render exactly as before.
  const seg = (cls, options, current, onPick) => h('div', { class: cls }, ...options.map(o => {
    const on = o.id === current;
    const style = o.dim ? `color:var(--${on ? 'muted' : 'faint'});font-weight:600` : (on ? '' : 'color:var(--text)');
    const at = { class: on ? 'on' : '', onclick: () => onPick(o.id) };
    if (style) at.style = style;
    return h('button', at, o.label);
  }));

  function route() {
    const [id, q] = (location.hash || '#eventfore').slice(1).split('?');
    const dom = DOMAINS.find(d => d.id === id) || DOMAINS[0];
    route.current = dom.id;
    document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('active', a.dataset.id === dom.id));
    const main = $('main'); main.innerHTML = '';
    if (renderers[dom.id]) renderers[dom.id](main, new URLSearchParams(q || ''));
    else main.append(h('div', { class: 'placeholder' }, h('div', {}, h('h3', {}, 'Data not available yet.'))));
  }
  window.LEAF = { h, svgEl, lineChart, legend, seg, timeline, register: (id, fn) => { renderers[id] = fn; }, DOMAINS };

  document.addEventListener('DOMContentLoaded', () => {
    const nav = $('nav.tabs'); DOMAINS.forEach(d => nav.append(h('a', { href: '#' + d.id, 'data-id': d.id }, d.label)));
    const data = window.LEAF_DATA && window.LEAF_DATA.eventfore; if (data) $('.asof').textContent = 'As of ' + data.generated_at_pt + ' PT';
    window.addEventListener('hashchange', () => { const [id] = (location.hash || '#eventfore').slice(1).split('?'); if (id !== route.current) route(); }); route();
  });
})();

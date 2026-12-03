/* LEAF-Arena · EventFore view (Polymarket paper trading, living benchmark). */
(function () {
  const L = window.LEAF; if (!L) return;
  const { h } = L;
  // Frictionless sits last and is marked `dim`: it is a diagnostic (raw prediction accuracy without execution),
  // not the headline number, so it is de-emphasised in the toggle and is no longer the landing metric.
  const METRICS = [
    { id: 'pnl', label: 'PnL (USD)', fmt: v => (v >= 0 ? '+' : '') + v.toFixed(0) + ' $' },
    { id: 'pnl_per_bet', label: 'PnL per bet', fmt: v => (v >= 0 ? '+' : '') + v.toFixed(2) + ' $' },
    { id: 'bh_return', label: 'Buy-and-hold return', fmt: v => (v * 100).toFixed(2) + ' %' },
    { id: 'fl_return', label: 'Frictionless return', fmt: v => (v * 100).toFixed(2) + ' %', dim: true }];
  const PCT = id => id === 'bh_return' || id === 'fl_return';
  const st = { metric: 'pnl', hidden: {} };
  const niceStep = (range, target) => { const raw = range / target; const p = Math.pow(10, Math.floor(Math.log10(raw || 1))); const m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };

  let yStep = 1;
  function cfg(data, metric) {
    const series = data.series.filter(s => s.points.length && !st.hidden[s.model]);
    const yRange = vals => {
      let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
      if (!isFinite(hi) || hi === lo) { hi = lo + (PCT(metric.id) ? 0.05 : 100); }
      const step = niceStep(hi - lo, 5); yStep = step;
      return [Math.floor((lo - (hi - lo) * 0.05) / step) * step, Math.ceil((hi + (hi - lo) * 0.05) / step) * step, step];
    };
    return {
      metric, days: data.days, models: data.models, key: s => s.model, series, yRange,
      tickFmt: v => PCT(metric.id) ? (v * 100).toFixed(Math.abs(yStep) < 0.01 ? 1 : 0) + '%' : v.toFixed(0),
      refLines: ({ grid, svgEl, y, m, W }) => { const yy = y(0); grid.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy, stroke: '#b9c0cc' })); },
      rightMargin: 250,
      xTicks: 8,                      // 8 evenly spaced dates incl. first and last; 3 cycles/day crowds the axis fast
      endLabel: (s, v) => `${data.models[s.model].short} ${metric.fmt(v)}`,
      tipValue: (p, v) => metric.fmt(v) + ` (open ${p.n_open}, closed ${p.n_closed})`,
      // 'pad' rows are the zero baseline a method gets for the cycles before it launched (and carry null ts), 'carry'
      // repeats the last value for a cycle the method did not run.
      tipFooter: p => (p.kind === 'pad' ? 'before this method launched'
        : p.kind === 'carry' ? 'no run this cycle · carried forward'
          : 'after the 8 h Predict+Trade cycle') + (p.ts ? ' · ' + p.ts.slice(0, 16).replace('T', ' ') + ' UTC' : ''),
    };
  }

  function leaderboard(data) {
    // Sorted by total PnL, except that an ablation is pinned directly under the method it ablates - the pair is
    // only meaningful read side by side, and PnL would otherwise scatter them.
    const PINNED = { 'seer-pp-ablation': 'seer-pp' };
    const rows = [...data.leaderboard].sort((a, b) => (b.total_pnl || 0) - (a.total_pnl || 0));
    for (const [child, parent] of Object.entries(PINNED)) {
      const ci = rows.findIndex(r => r.model === child);
      if (ci < 0) continue;
      const [row] = rows.splice(ci, 1);
      const pi = rows.findIndex(r => r.model === parent);
      rows.splice(pi < 0 ? rows.length : pi + 1, 0, row);
    }
    if (!rows.length) return null;
    const f0 = v => v == null ? '–' : v.toFixed(0), f2 = v => v == null ? '–' : (v >= 0 ? '+' : '') + v.toFixed(2);
    // Column groups: bets | open book (#Open / Unrealized $) | held to resolution (#Closed / Realized $ / Win rate) | early exits.
    // Identities: #Open + #Early Liquidated + #Closed = #Bets; Total PnL = Unrealized + Early Liquidation Loss + Realized.
    const SEP = 'border-left:2px solid #111;padding-left:12px';            // vertical dividers before #Open, #Closed and #Early Liquidated
    const br = (a, b) => h('span', {}, a, h('br'), b);                      // two-line header
    const COLS = [['Method'], ['#Bets'], ['Invested $'], ['#Open', SEP], ['Unrealized $'],
      ['#Closed', SEP], ['Realized $'], ['Win rate'], [br('#Early', 'Liquidated'), SEP + ';white-space:nowrap'], ['Loss $']];
    const t = h('table', { class: 'pt' }, h('thead', {}, h('tr', {}, ...COLS.map(([c, style]) => h('th', style ? { style } : {}, c)))));
    const tb = h('tbody');
    for (const r of rows) {
      const md = data.models[r.model];
      tb.append(h('tr', {},
        h('td', { style: 'white-space:nowrap' }, h('span', { class: 'ico', style: `display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:${md.color};vertical-align:middle;margin-right:8px` }, h('img', { src: 'assets/icons/' + md.icon, alt: '', style: 'width:11px;height:11px;filter:invert(1)' })),
          md.paper ? h('a', { href: md.paper, target: '_blank', rel: 'noopener', title: md.paper,
                              style: 'color:#2a78d6;text-decoration:none;font-weight:700' }, md.name)
                   : md.name),
        h('td', {}, f0(r.n_buys)), h('td', {}, f0(r.buy_cost)), h('td', { style: SEP }, f0(r.n_open)), h('td', {}, f2(r.unrealized_pnl)),
        h('td', { style: SEP }, f0(r.n_closed)), h('td', {}, f2(r.realized_pnl)),
        h('td', {}, r.n_closed ? (100 * r.n_wins / r.n_closed).toFixed(0) + ' %' : '–'),
        h('td', { style: SEP }, f0(r.n_early)), h('td', {}, f2(r.early_pnl))));
    }
    t.append(tb);
    return h('div', { class: 'picks' }, h('h3', { class: 'sec-h' }, 'Leaderboard'), h('div', { class: 'note', style: 'margin:-4px 0 10px' },
      'With transaction costs and order-book (CLOB) execution: every fill walks the live book and pays spread, slippage and fees; open positions are marked at the bid. ' +
      'Realized $ · #Closed · Win rate count only legs held to resolution. #Early Liquidated / Loss $ = legs sold before resolution (agent SELL, opposite signal, liquidation review), fully or partially, and the realized PnL of the shares sold; an unsold remainder stays in Unrealized $. ' +
      '#Open + #Early Liquidated + #Closed = #Bets; total PnL (chart metric "PnL (USD)") = Unrealized + Realized + Loss.'),
      h('div', { class: 'tabbox' }, t));
  }

  const STEPS = [
    { t: 'T−1h', k: 'events', title: 'Events Retrieval' },
    { t: 'T+0', k: 'data', title: 'Pull CLOB (incl. live odds)' },
    { t: 'T+25s', k: 'predict', title: 'Forecast' },
    { t: 'T+2m', k: 'market', title: 'Buying Agent' },
    { t: 'T+7h', k: 'events', title: 'Next Cycle (Events Retrieval)' }];

  // ---- open holdings of one method (data.holdings).
  // A standalone section under the pipeline timeline. Self-contained - it appends its own
  // card and touches nothing above it. Compact headers, 8 rows a page, sorted by net unrealised PnL descending.
  const hstate = { page: 0 };
  const PER = 8;

  // Copy the FULL rationale. Costs nothing to load: `why` is already in eventfore.js (the table only clamps it
  // visually), so this adds no payload and no library - one <button> per visible row, 8 at a time.
  // navigator.clipboard needs a secure context; fall back to the execCommand textarea trick over plain HTTP.
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise((res, rej) => {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } finally { ta.remove(); }
    });
  }

  // Inline SVG, not a glyph: ⧉ / 📋 render as an empty box wherever the font lacks them (the headless renderer here
  // does exactly that, and so will some user machines). currentColor lets the states below recolour it.
  const ICON_COPY = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<rect x="9" y="9" width="12" height="12" rx="2"/>'
    + '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const ICON_OK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M20 6 9 17l-5-5"/></svg>';

  function copyBtn(txt) {
    const base = 'position:absolute;top:4px;right:4px;width:24px;height:22px;padding:0;display:flex;'
      + 'align-items:center;justify-content:center;border:1px solid var(--line);border-radius:6px;'
      + 'background:#fff;cursor:pointer;';
    const b = h('button', { title: 'Copy the full rationale', 'aria-label': 'Copy the full rationale',
      style: base + 'color:var(--faint);opacity:.65' });
    b.innerHTML = ICON_COPY;
    b.onmouseenter = () => { b.style.opacity = '1'; };
    b.onmouseleave = () => { b.style.opacity = '.65'; };
    b.onclick = () => {
      copyText(txt).then(() => {
        b.innerHTML = ICON_OK; b.style.cssText = base + 'color:#1a9d5a;border-color:#1a9d5a;opacity:1';
      }).catch(() => {
        b.style.cssText = base + 'color:#d6453d;border-color:#d6453d;opacity:1';
      }).finally(() => setTimeout(() => {
        b.innerHTML = ICON_COPY; b.style.cssText = base + 'color:var(--faint);opacity:.65';
      }, 1200));
    };
    return b;
  }

  const ymd = s => (s || '').slice(0, 10) || '–';      // '2026-11-23T11:35:39Z' -> '2026-11-23'

  function holdings(data) {
    const hd = data.holdings;
    if (!hd || !hd.rows || !hd.rows.length) return null;
    const rows = hd.rows;
    const pages = Math.ceil(rows.length / PER);
    const wrap = h('div', { class: 'card' });
    const money = v => (v >= 0 ? '+' : '−') + '$' + Math.abs(v).toFixed(1);
    // only methods that emit a confidence score get the column; for the others it would be 100% em-dashes
    const hasConf = rows.some(r => r.conf != null);
    const draw = () => {
      wrap.innerHTML = '';
      const COLS = ['Question', 'F-odds', 'Entry / $', 'Opened', 'Rationale', ...(hasConf ? ['Conf'] : []), 'C-odds', 'PnL'];
      const t = h('table', { class: 'pt' }, h('thead', {}, h('tr', {}, ...COLS.map(c => h('th', {}, c)))));
      const tb = h('tbody');
      for (const r of rows.slice(hstate.page * PER, hstate.page * PER + PER)) {
        const lab = r.candidate + ' · ' + r.side;
        tb.append(h('tr', {},
          h('td', { style: 'max-width:240px', title: r.question || '' },
            r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener', style: 'font-weight:700;color:#2a78d6;text-decoration:none' }, lab)
              : h('span', { style: 'font-weight:700' }, lab),
            h('div', { style: 'color:var(--faint);font-size:12px;margin-top:2px' }, (r.question || '').slice(0, 48))),
          h('td', { style: 'white-space:nowrap;font:700 13px var(--mono)' }, r.odds == null ? '–' : r.odds.toFixed(3)),
          h('td', { style: 'white-space:nowrap' }, r.price == null ? '–' : r.price.toFixed(3),
            h('span', { style: 'color:var(--faint)' }, ' / $' + (r.cost || 0).toFixed(0))),
          h('td', { style: 'white-space:nowrap;font:600 13px var(--mono);color:var(--muted)' }, ymd(r.opened)),
          // position:relative + right padding so the copy button can sit in the corner without overlapping the text.
          // Set inline, not in style.css: .why is shared with other views that must not grow a button.
          h('td', { class: 'why', title: r.why || '', style: 'max-width:520px;position:relative;padding-right:34px' },
            h('div', { class: 'clamp', style: '-webkit-line-clamp:2' }, r.why || ''),
            ...(r.why ? [copyBtn(r.why)] : [])),
          ...(hasConf ? [h('td', { style: 'text-align:center;font-weight:800' }, r.conf == null ? '–' : r.conf)] : []),
          h('td', { style: 'white-space:nowrap;font:700 13px var(--mono)' }, r.odds_now == null ? '–' : r.odds_now.toFixed(3)),
          h('td', { style: 'white-space:nowrap;font-weight:800;color:' + ((r.pnl || 0) >= 0 ? '#1a9d5a' : '#d6453d') }, money(r.pnl || 0))));
      }
      t.append(tb);
      const go = i => { hstate.page = Math.max(0, Math.min(pages - 1, i)); draw(); };
      const btn = (label, i, on, dis) => {
        // NB: h() calls setAttribute for every key, so a `disabled: null` would still set disabled="null" and kill
        // the button (a boolean attribute only has to be present). Only add the key when it really is disabled.
        const at = {
          onclick: () => { if (!dis) go(i); },
          style: 'min-width:32px;height:30px;margin:0 3px;padding:0 9px;border-radius:8px;border:1px solid var(--line);'
            + 'font:700 13px inherit;cursor:' + (dis ? 'default' : 'pointer') + ';'
            + (on ? 'background:#2a78d6;color:#fff;border-color:#2a78d6' : 'background:#fff;color:' + (dis ? 'var(--faint)' : 'inherit'))
        };
        if (dis) at.disabled = 'disabled';
        return h('button', at, label);
      };
      const nums = [];
      for (let i = 0; i < pages; i++) {
        if (i === 0 || i === pages - 1 || Math.abs(i - hstate.page) <= 1) nums.push(i);
        else if (nums[nums.length - 1] !== '…') nums.push('…');
      }
      const pager = h('div', { style: 'display:flex;align-items:center;justify-content:center;gap:2px;padding:12px 0 2px' },
        btn('‹', hstate.page - 1, false, hstate.page === 0),
        ...nums.map(i => i === '…' ? h('span', { style: 'padding:0 4px;color:var(--faint)' }, '…') : btn(String(i + 1), i, i === hstate.page, false)),
        btn('›', hstate.page + 1, false, hstate.page === pages - 1));
      wrap.append(
        h('h3', { class: 'sec-h', style: 'margin-top:0' }, hd.name + ' · Current Holdings'),
        h('div', { class: 'note', style: 'margin:-4px 0 10px' },
          rows.length + ' open positions. Net PnL = value at the current best bid − entry cost (entry cost already '
          + 'includes spread, slippage and fee). Sorted by PnL, 8 per page. F-odds = the odds quoted in the forecast prompt, C-odds = the current mid \u2014 both on the side actually held.'),
        h('div', { class: 'tabbox' }, t), pager);
    };
    draw();
    return wrap;
  }

  // ---- Execution rules + open-participation call. Sits between the leaderboard card and the pipeline timeline.
  // CONTACT: set this to the real address; while it is '' the page shows a neutral placeholder instead of a mailto.
  const CONTACT = ['mingtiant@google.com', 'wtd3gz@virginia.edu'];

  function rulesCard() {
    const li = (k, v) => h('li', { style: 'margin:0 0 7px' }, h('b', {}, k), ' ', v);
    // a formula set off from the prose: bold, monospace, tinted panel - the execution rule people actually check
    const fml = txt => h('div', { style: 'margin:6px 0 5px;padding:7px 10px;background:var(--panel-2);border-radius:7px;'
      + 'font:800 13.5px var(--mono);color:var(--ink);white-space:nowrap;overflow-x:auto' }, txt);
    const sub = (...kids) => h('div', { style: 'color:var(--faint);font-size:13px;margin:0 0 2px' }, ...kids);
    const sec = (title, kids) => h('div', {},
      h('div', { style: 'font-weight:800;margin:0 0 8px' }, title), kids);
    // one flex column; the right-hand one stacks two sections, which is what keeps the two columns a similar height
    const col = (...kids) => h('div', { style: 'flex:1 1 340px;min-width:320px;display:flex;flex-direction:column;gap:20px' }, ...kids);
    const ul = kids => h('ul', { style: 'margin:0;padding-left:18px;font-size:14px;line-height:1.5' }, kids);
    const mail = a => h('a', { href: 'mailto:' + a, style: 'font-weight:700;color:#2a78d6;text-decoration:none' }, a);
    const mails = CONTACT.length
      ? [mail(CONTACT[0]), ...CONTACT.slice(1).flatMap(a => [' or ', mail(a)])]
      : [h('span', { style: 'font-weight:700;color:var(--faint)' }, '(contact address to be announced)')];
    return h('div', { class: 'card' },
      h('h3', { class: 'sec-h', style: 'margin-top:0' }, 'How a Forecast Becomes a Trade — and How to Join us 🚀'),
      h('div', { class: 'note', style: 'margin:-4px 0 14px' },
        'Every method on this board is executed by one shared engine based on the live Polymarket order book (CLOB). '
        + 'The ',
        h('b', { style: 'color:#9b1c1c' }, 'primary goal is to evaluate event forecasting capability'),
        ', so we adopt a uniform trading strategy and run paper trading on real-time order-book conditions.'),
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:28px' },
        col(sec('Execution rules (identical for every method)', ul([
          li('Real order-book execution, not mid-price assumptions.',
            ["Every buy order fills sequentially across the live order book—starting from the best ask and moving "
             + "upward through available price levels—paying each level's exact price. As a result, the entry price is "
             + 'always the size-weighted average of the levels consumed, never the quoted mid-price. Execution is '
             + 'governed by two hard limits:',
             fml('price limit = best ask + min( 2¢ , 10% × best ask )'),
             sub(h('b', {}, 'Price protection:'), ' No shares above this limit are ever bought. The 10% × best ask '
               + 'term specifically protects low-priced contracts, where a flat 2¢ buffer would otherwise mean '
               + 'overpaying by 20% on a 10¢ ask.'),
             fml('fill = min( available liquidity under the limit , $200 )'),
             sub(h('b', {}, 'Size cap & minimum fill:'), ' $200 is a cap, not a target. Limited liquidity yields a '
               + 'smaller position, and if less than $10 is available within the limit, the order is skipped rather '
               + 'than chasing worse prices.'),
             sub(h('b', {}, 'Worked example:'), ' At a 0.790 best ask (0.810 limit), a $200 order fills 41 shares at '
               + '0.790 and 209 at 0.800, averaging 0.7984 (0.8¢ slippage).')])]))),
        col(
          sec('Guards & costs', ul([
            li('Liquidity guards:', 'Orders are skipped if the spread exceeds 5¢ (or 20% of the ask), the ask sits '
              + 'outside 2–98¢, or the live ask has moved >15 points from the forecast-time quote.'),
            li('Costs & valuation:', 'Spread, slippage, and Polymarket fees (shares × rate × p × (1−p)) are charged '
              + 'at entry, and open positions are marked at the best bid (liquidation value).')])),
          sec('Join us — run your own method 🚀', h('div', { style: 'font-size:14px;line-height:1.55' },
            h('p', { style: 'margin:0' }, h('b', {}, 'The board is open.'), ' Email us at ', ...mails,
              ', and we will issue you a UUID for a virtual account. You can use this UUID to upload your buy/sell '
              + 'decisions; in the future, we will also introduce web login so you can trade directly on the site.'))))));
  }

  function render(main) {
    const data = window.LEAF_DATA && window.LEAF_DATA.eventfore;
    if (!data || !data.days || !data.days.length) {
      main.append(h('div', { class: 'hero' }, h('h1', {}, 'EventFore'), h('p', {}, 'no NAV marks yet')),
        h('div', { class: 'placeholder' }, h('div', {}, h('h3', {}, 'EventFore · frictionless return'), 'Data not available yet.')));
      return;
    }
    const gh = !data.repo ? null : (() => {
      const a = h('a', { href: data.repo, target: '_blank', rel: 'noopener', title: data.repo,
        style: 'display:inline-flex;align-items:center;margin-left:11px;color:var(--text);vertical-align:-2px' });
      a.innerHTML = '<svg width="24" height="24" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27s-1.36.09-2 .27c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.46-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>';
      a.onmouseenter = () => { a.style.color = 'var(--accent)'; };
      a.onmouseleave = () => { a.style.color = 'var(--text)'; };
      return a;
    })();
    main.append(h('div', { class: 'hero' }, h('h1', {}, data.hero, gh), h('p', {}, `(As of ${data.generated_at_pt} PT)`)));
    main.append(rulesCard());                // first module on the page, above the chart
    const card = h('div', { class: 'card' }); main.append(card);
    const draw = () => {
      const metric = METRICS.find(m => m.id === st.metric);
      card.innerHTML = '';
      const head = h('div', { class: 'card-head' },
        h('div', { class: 'title' }, h('h2', {}, 'Polymarket · Politics / Economy / Tech')));
      const c = cfg(data, metric);
      // hideVal: the per-method number is already on the chart's end labels; show the paper link instead
      const lg = L.legend({ series: data.series.filter(s => s.points.length), models: data.models, key: s => s.model, metric, hidden: st.hidden,
        hideVal: true, onToggle: key => { st.hidden[key] = !st.hidden[key]; draw(); } });
      const row2 = h('div', { class: 'row2' }, lg, L.seg('seg', METRICS, st.metric, id => { st.metric = id; history.replaceState(null, '', `#eventfore?metric=${id}`); draw(); }));
      const chart = h('div', { class: 'chart' });
      const note = h('div', { class: 'note' }, metric.id === 'fl_return'
        ? 'Frictionless: Every contract a method signals is bought for a flat $200 at the mid-price shown in the prompt. Open positions are valued at the current mid-price until they resolve at their final settlement value.'
        : 'One point per 8 h cycle (UTC). Unrealized PnL is marked at the best bid, so freshly opened positions start below zero by the bid-ask spread and fee; realized PnL comes from settlements (1 / 0 per share) and sells.');
      card.append(head, row2, chart, note, leaderboard(data));
      requestAnimationFrame(() => L.lineChart(chart, {}, data, c));
    };
    draw();
    const tl = L.timeline(STEPS, 'Live Pipeline · One 8-Hour Cycle (UTC)');
    tl.querySelector('.timeline').style.gridTemplateColumns = `repeat(${STEPS.length}, 1fr)`;
    main.append(tl);
    const hold = holdings(data);              // standalone section directly below the pipeline timeline
    if (hold) main.append(hold);
    window.addEventListener('resize', draw, { passive: true });
  }

  L.register('eventfore', (main, params) => { if (params && METRICS.some(m => m.id === params.get('metric'))) st.metric = params.get('metric'); render(main); });
})();

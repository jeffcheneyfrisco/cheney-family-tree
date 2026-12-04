(function () {
  'use strict';
  var T = window.TREE;
  var P = T.P, SRC = T.SRC, DOCS = T.DOCS, SIDE = T.SIDE;
  var ALL_IDS = Object.keys(P);
  var CONF = { confirmed: 'Confirmed', probable: 'Probable', conflict: 'Open flag', chart: 'Chart only' };
  var RING = { confirmed: '#3F7D4E', probable: '#B8862B', conflict: '#A8432F', chart: '#8F8677' };
  var RULE = '#CDB892', BRANCH = '#8B6B47', INK2 = '#6B5B45';
  var GEN_J = ['Jeff', 'Parents', 'Grandparents', 'Great-grandparents', '2nd great-grandparents', '3rd great-grandparents'];
  var GEN_P = ['', 'Parents', 'Grandparents', 'Great-grandparents', '2nd great-grandparents', '3rd great-grandparents'];
  var PADT = 34;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style') e.setAttribute('style', v);
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c === null || c === undefined || c === false) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }

  function initials(n) {
    var w = n.replace(/\(.*?\)/g, ' ').split(/\s+/).filter(function (x) { return /^[A-Z]/.test(x); });
    if (!w.length) return '?';
    return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }
  function yearOf(t) { var m = (t || '').match(/\b(1[6-9]\d\d|20[0-2]\d)\b/); return m ? parseInt(m[1], 10) : null; }

  // ---------- documents per person
  function docsFor(id) {
    var out = [], p = P[id];
    function add(d) { if (DOCS[d] && out.indexOf(d) < 0) out.push(d); }
    (T.MORE[id] || []).forEach(add);
    ((p && p.dc) || []).forEach(function (d) { add(T.OLD[d] || d); });
    return out.map(function (d, i) { return [d, i]; }).sort(function (a, b) {
      var ka = DOCS[a[0]].k === 'photo' ? 0 : 1, kb = DOCS[b[0]].k === 'photo' ? 0 : 1;
      return ka !== kb ? ka - kb : a[1] - b[1];
    }).map(function (x) { return x[0]; });
  }
  var DOC_PEOPLE = {};
  ALL_IDS.forEach(function (id) { docsFor(id).forEach(function (d) { (DOC_PEOPLE[d] = DOC_PEOPLE[d] || []).push(id); }); });
  function docKind(k) { return k === 'photo' ? 'Photograph' : k === 'fs' ? 'FamilySearch' : 'Binder'; }
  function thumbSrc(f) { return 'img/thumb/' + f + '.jpg'; }
  function fullSrc(f) { return 'img/full/' + f + '.jpg'; }

  // ---------- medal
  function medal(id, size, conf) {
    var face = T.FACE[id];
    var m = h('div', { class: 'medal', style: 'width:' + size + 'px;height:' + size + 'px;border-color:' + (conf ? RING[conf] : RULE) });
    var inner = h('div', { style: 'font-size:' + Math.round(size * 0.34) + 'px' });
    if (face) inner.appendChild(h('img', { src: thumbSrc(face), alt: '', loading: 'lazy', style: 'object-position:' + (T.FACE_POS[id] || '50% 25%') }));
    else inner.textContent = id === 'jeff' ? 'J' : (P[id] ? initials(P[id].n) : '');
    m.appendChild(inner);
    return m;
  }

  // ---------- tree layout
  function buildTree(focus, G) {
    var SW = G >= 5 ? 118 : 136, CW = G >= 5 ? 106 : 118, RH = 180, S = Math.pow(2, G);
    var L = { nodes: [], W: S * SW + 40, H: PADT + G * RH + 200, SW: SW, CW: CW, RH: RH, S: S, G: G };
    function parentsOf(n) {
      if (n.kind === 'root' && focus === 'jeff') {
        return [
          P.c2 ? { id: 'c2', kind: 'person' } : { id: 'f', kind: 'side' },
          P.c3 ? { id: 'c3', kind: 'person' } : { id: 'm', kind: 'side' }
        ];
      }
      if (n.kind === 'side') return SIDE[n.id].par.map(function (x) { return { id: x, kind: 'person' }; });
      var p = P[n.id];
      if (!p || !p.par) return [];
      return p.par.map(function (x) { return { id: x, kind: 'person' }; });
    }
    var root = { key: 'r', id: focus, kind: 'root', g: 0, i: 0, pk: null };
    L.nodes.push(root);
    (function add(n) {
      if (n.g >= G) return;
      parentsOf(n).forEach(function (q, k) {
        if (q.kind === 'person' && !P[q.id]) return;
        var c = { key: n.key + k, id: q.id, kind: q.kind, g: n.g + 1, i: n.i * 2 + k, pk: n.key };
        L.nodes.push(c); add(c);
      });
    })(root);
    return L;
  }

  var state = { view: 'tree', focus: 'jeff', G: (window.innerWidth < 700 ? 3 : 4), sel: '', tf: { x: 0, y: 0, s: 0.4 }, L: null };
  var vp = $('#vp'), stage = $('#stage');
  var ptrs = {}, drag = { moved: 0, dist: 0 };

  function xAt(g, i) { var L = state.L; return 20 + ((i + 0.5) * (L.S * L.SW)) / Math.pow(2, g); }
  function yAt(g) { return PADT + (state.G - g) * state.L.RH; }

  function renderTree() {
    var L = state.L = buildTree(state.focus, state.G), G = state.G;
    stage.innerHTML = '';
    stage.style.width = L.W + 'px'; stage.style.height = L.H + 'px';
    var svg = s('svg', { width: L.W, height: L.H });
    var byKey = {}; L.nodes.forEach(function (n) { byKey[n.key] = n; });
    function top(n) { return n.kind === 'side' ? yAt(n.g) + 46 : yAt(n.g); }
    function bottom(n) { return n.kind === 'side' ? yAt(n.g) + 104 : n.kind === 'root' && state.focus === 'jeff' ? yAt(n.g) + 128 : yAt(n.g) + 146; }
    for (var g = 0; g <= G; g++) {
      var lab = state.focus === 'jeff' ? GEN_J[g] : (g === 0 ? '' : GEN_P[g]);
      if (lab) { var t = s('text', { x: 14, y: yAt(g) - 10, fill: INK2, 'font-size': 15, 'font-style': 'italic', 'font-family': 'Georgia,serif' }); t.textContent = lab; svg.appendChild(t); }
    }
    var rx = xAt(0, 0), rb = yAt(0) + (state.focus === 'jeff' ? 128 : 146);
    [-1, 1].forEach(function (sg) {
      svg.appendChild(s('path', { d: 'M ' + (rx + sg * 8) + ' ' + rb + ' C ' + (rx + sg * 14) + ' ' + (rb + 26) + ', ' + (rx + sg * 50) + ' ' + (rb + 30) + ', ' + (rx + sg * 110) + ' ' + (rb + 44), fill: 'none', stroke: BRANCH, 'stroke-opacity': 0.7, 'stroke-width': 7, 'stroke-linecap': 'round' }));
      svg.appendChild(s('path', { d: 'M ' + (rx + sg * 4) + ' ' + rb + ' C ' + (rx + sg * 6) + ' ' + (rb + 30) + ', ' + (rx + sg * 24) + ' ' + (rb + 40) + ', ' + (rx + sg * 46) + ' ' + (rb + 58), fill: 'none', stroke: BRANCH, 'stroke-opacity': 0.55, 'stroke-width': 4, 'stroke-linecap': 'round' }));
    });
    L.nodes.filter(function (n) { return n.pk; }).forEach(function (n) {
      var c = byKey[n.pk], cx = xAt(c.g, c.i), ct = top(c), px = xAt(n.g, n.i), pb = bottom(n);
      var w = Math.max(1.6, 8.5 - n.g * 1.5);
      svg.appendChild(s('path', { d: 'M ' + cx + ' ' + ct + ' C ' + cx + ' ' + (ct - 60) + ', ' + px + ' ' + (pb + 60) + ', ' + px + ' ' + pb, fill: 'none', stroke: BRANCH, 'stroke-opacity': 0.78, 'stroke-width': w, 'stroke-linecap': 'round' }));
    });
    L.nodes.forEach(function (n) {
      if (n.kind !== 'person' || n.i % 2 !== 0) return;
      var m = L.nodes.filter(function (o) { return o.pk === n.pk && o.i === n.i + 1 && o.kind === 'person'; })[0];
      if (!m) return;
      var y = yAt(n.g) + 34;
      svg.appendChild(s('line', { x1: xAt(n.g, n.i) + L.CW / 2, y1: y, x2: xAt(m.g, m.i) - L.CW / 2, y2: y, stroke: RULE, 'stroke-width': 2, 'stroke-dasharray': '2 4' }));
    });
    stage.appendChild(svg);
    L.nodes.forEach(function (n) {
      var x = xAt(n.g, n.i), y = yAt(n.g);
      if (n.kind === 'side') {
        var sd = SIDE[n.id];
        stage.appendChild(h('div', { class: 'node side', style: 'left:' + (x - L.CW / 2 - 6) + 'px;top:' + (y + 46) + 'px;width:' + (L.CW + 12) + 'px;height:58px' }, [h('b', { text: sd.label }), h('small', { text: sd.sub })]));
        return;
      }
      if (n.kind === 'root' && n.id === 'jeff') {
        stage.appendChild(h('div', { class: 'node rootcard', style: 'left:' + (x - 60) + 'px;top:' + (y + 6) + 'px;width:120px;height:120px' }, [medal('jeff', 76, null), h('span', { text: 'Jeff' })]));
        return;
      }
      var p = P[n.id], nd = docsFor(n.id).length;
      var b = h('button', {
        class: 'node pcard' + (state.sel === n.id ? ' on' : ''), 'data-id': n.id, 'aria-label': p.n + (p.y ? ', ' + p.y : ''),
        style: 'left:' + (x - L.CW / 2) + 'px;top:' + y + 'px;width:' + L.CW + 'px;height:146px',
        onclick: function () { if (drag.moved > 6) return; openPerson(n.id); }
      }, [medal(n.id, 62, p.living ? null : p.c), h('span', { class: 'nm', text: p.n }), p.y ? h('span', { class: 'yr', text: p.y }) : null, nd ? h('span', { class: 'im', text: nd === 1 ? '1 image' : nd + ' images' }) : null]);
      stage.appendChild(b);
    });
    fit();
  }

  function applyTf() { var t = state.tf; stage.style.transform = 'translate(' + t.x + 'px,' + t.y + 'px) scale(' + t.s + ')'; }
  function zoomAt(t, mx, my, f) {
    var ns = Math.min(2, Math.max(0.12, t.s * f)), k = ns / t.s;
    return { s: ns, x: mx - (mx - t.x) * k, y: my - (my - t.y) * k };
  }
  function fit() {
    var L = state.L, w = vp.clientWidth, hh = vp.clientHeight;
    if (!w || !hh) return;
    var sc = Math.min(w / L.W, hh / L.H) * 0.96;
    sc = Math.max(sc, 0.28);
    state.tf = { s: sc, x: (w - L.W * sc) / 2, y: (hh - L.H * sc) / 2 };
    applyTf();
  }
  vp.addEventListener('wheel', function (e) {
    e.preventDefault();
    var r = vp.getBoundingClientRect();
    state.tf = zoomAt(state.tf, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0016)); applyTf();
  }, { passive: false });
  vp.addEventListener('pointerdown', function (e) {
    if (!Object.keys(ptrs).length) drag.moved = 0;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ks = Object.keys(ptrs);
    if (ks.length === 2) drag.dist = Math.hypot(ptrs[ks[0]].x - ptrs[ks[1]].x, ptrs[ks[0]].y - ptrs[ks[1]].y);
  });
  vp.addEventListener('pointermove', function (e) {
    var prev = ptrs[e.pointerId]; if (!prev) return;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ks = Object.keys(ptrs);
    if (ks.length === 1) {
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 4) { state.tf.x += dx; state.tf.y += dy; applyTf(); }
    } else if (ks.length === 2) {
      var a = ptrs[ks[0]], b = ptrs[ks[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = vp.getBoundingClientRect();
      var f = drag.dist > 0 ? d / drag.dist : 1; drag.dist = d; drag.moved += 20;
      state.tf = zoomAt(state.tf, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, f); applyTf();
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { vp.addEventListener(ev, function (e) { delete ptrs[e.pointerId]; }); });
  $('#zin').onclick = function () { state.tf = zoomAt(state.tf, vp.clientWidth / 2, vp.clientHeight / 2, 1.3); applyTf(); };
  $('#zout').onclick = function () { state.tf = zoomAt(state.tf, vp.clientWidth / 2, vp.clientHeight / 2, 1 / 1.3); applyTf(); };
  $('#zfit').onclick = fit;
  $('#zhome').onclick = function () { state.focus = 'jeff'; $('#zhome').hidden = true; renderTree(); };
  $('#gens').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    state.G = parseInt(b.getAttribute('data-g'), 10);
    Array.prototype.forEach.call($('#gens').children, function (x) { x.classList.toggle('on', x === b); });
    renderTree();
  });
  window.addEventListener('resize', function () { if (state.view === 'tree') fit(); });

  // legend + find
  var legend = $('#legend');
  ['confirmed', 'probable', 'conflict', 'chart'].forEach(function (c) {
    legend.appendChild(h('span', null, [h('i', { class: 'dot', style: 'border-color:' + RING[c] }), CONF[c]]));
  });
  var findSel = $('#find');
  ALL_IDS.slice().sort(function (a, b) { return P[a].n.localeCompare(P[b].n); }).forEach(function (id) {
    findSel.appendChild(h('option', { value: id, text: P[id].y ? P[id].n + ' (' + P[id].y + ')' : P[id].n }));
  });
  findSel.onchange = function () { if (findSel.value) { openPerson(findSel.value); findSel.value = ''; } };

  // ---------- drawer
  var drawer = $('#drawer'), scrim = $('#scrim'), dbody = $('#dbody');
  function badge(c) { return h('span', { class: 'badge ' + c, text: CONF[c] }); }
  function srcLink(k) {
    var x = SRC[k]; if (!x) return null;
    return x.href ? h('a', { href: x.href, target: '_blank', rel: 'noopener noreferrer', text: x.t }) : h('span', { text: x.t });
  }
  function relBtns(ids) { return h('div', { class: 'rel' }, ids.filter(function (x) { return P[x]; }).map(function (x) { return h('button', { text: P[x].n, onclick: function () { openPerson(x); } }); })); }
  function openPerson(id) {
    if (!P[id]) return;
    state.sel = id;
    Array.prototype.forEach.call(stage.querySelectorAll('.pcard'), function (b) { b.classList.toggle('on', b.getAttribute('data-id') === id); });
    var p = P[id], pd = docsFor(id);
    var kids = ALL_IDS.filter(function (x) { return (P[x].par || []).indexOf(id) >= 0; });
    dbody.innerHTML = '';
    if (p.living) {
      dbody.appendChild(h('div', { class: 'dhead' }, [medal(id, 96, null), h('div', { style: 'min-width:0' }, [
        h('h3', { text: p.n }), h('div', { class: 'y', text: 'Personal details are not shown' })])]));
      var actsL = h('div', { class: 'acts' });
      if (p.par) actsL.appendChild(h('button', { class: 'btn primary', text: "Show this person's ancestors", onclick: function () { state.focus = id; $('#zhome').hidden = false; setView('tree'); renderTree(); closeDrawer(); vp.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }));
      actsL.appendChild(h('button', { class: 'btn', text: 'Close', onclick: closeDrawer }));
      dbody.appendChild(actsL);
      var dlL = h('dl', { class: 'props' });
      function propL(k, v) { dlL.appendChild(h('dt', { text: k })); dlL.appendChild(h('dd', null, [v])); }
      if (p.sp && P[p.sp]) propL('Spouse', relBtns([p.sp]));
      if (p.par) propL('Parents', relBtns(p.par));
      dbody.appendChild(dlL);
      drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); scrim.hidden = false; drawer.scrollTop = 0;
      setHash('p=' + id);
      return;
    }
    dbody.innerHTML = '';
    dbody.appendChild(h('div', { class: 'dhead' }, [medal(id, 96, p.c), h('div', { style: 'min-width:0' }, [
      h('h3', { text: p.n }), h('div', { class: 'y', text: p.y }),
      h('div', { class: 'b' }, [badge(p.c), pd.length ? (pd.length === 1 ? '1 image' : pd.length + ' images') : null])])]));
    var acts = h('div', { class: 'acts' });
    if (p.par) acts.appendChild(h('button', { class: 'btn primary', text: "Show this person's ancestors", onclick: function () { state.focus = id; $('#zhome').hidden = false; setView('tree'); renderTree(); closeDrawer(); vp.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }));
    acts.appendChild(h('button', { class: 'btn', text: 'Close', onclick: closeDrawer }));
    dbody.appendChild(acts);
    var dl = h('dl', { class: 'props' });
    function prop(k, v) { dl.appendChild(h('dt', { text: k })); dl.appendChild(h('dd', null, [v])); }
    if (p.a) prop('Also written as', p.a);
    if (p.sp && P[p.sp]) prop('Spouse', relBtns([p.sp]));
    if (p.par) prop('Parents', relBtns(p.par));
    if (kids.length) prop('Child in this tree', relBtns(kids));
    if (p.kids) prop('Other children (deceased)', p.kids);
    if (dl.children.length) dbody.appendChild(dl);
    if (pd.length) dbody.appendChild(h('div', { class: 'thumbs' }, pd.map(function (d) {
      return h('button', { onclick: function () { openLb(pd, d, 0); } }, [h('img', { src: thumbSrc(DOCS[d].p[0].f), alt: DOCS[d].t, loading: 'lazy' }), h('span', { text: DOCS[d].t })]);
    })));
    if (p.fl && p.fl.length) dbody.appendChild(h('div', { class: 'flag' }, [h('b', { text: p.fl.length === 1 ? 'Open question' : 'Open questions' })].concat(p.fl.map(function (t) { return h('div', { text: t }); }))));
    var items = [];
    if (p.b) items.push({ yr: yearOf(p.b), label: 'Born', text: p.b, src: '' });
    (p.f || []).forEach(function (f) { items.push({ yr: yearOf(f[0]) !== null ? yearOf(f[0]) : yearOf(f[1]), label: f[0], text: f[1], src: f[2] || '', c: f[3] }); });
    if (p.d) items.push({ yr: yearOf(p.d), label: 'Died', text: p.d, src: '' });
    if (p.bu) items.push({ yr: p.d ? yearOf(p.d) : null, label: 'Buried', text: p.bu, src: '' });
    items = items.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) {
      var ay = a.t.yr === null ? 99999 : a.t.yr, by = b.t.yr === null ? 99999 : b.t.yr; return ay !== by ? ay - by : a.i - b.i;
    }).map(function (x) { return x.t; });
    if (items.length) {
      var tl = h('div', { class: 'tl' }, [h('h4', { text: 'Life and records' })]);
      items.forEach(function (t, i) {
        var srcs = h('div', { class: 'src' });
        t.src.split(',').forEach(function (k) { var e = k && srcLink(k); if (e) srcs.appendChild(e); });
        tl.appendChild(h('div', { class: 'ti' }, [
          h('div', { class: 'y', text: t.yr === null ? '' : String(t.yr) }),
          h('div', { class: 'l' }, [h('i', { style: 'border-color:' + (t.c ? RING[t.c] : RULE) }), i < items.length - 1 ? h('u') : null]),
          h('div', { class: 'c' }, [h('div', null, [h('span', { class: 'lab', text: t.label }), t.c ? badge(t.c) : null]), h('div', { text: t.text }), srcs.children.length ? srcs : null])]));
      });
      dbody.appendChild(tl);
    }
    var seen = {}, links = [];
    (p.f || []).forEach(function (f) { (f[2] || '').split(',').forEach(function (k) { if (k && SRC[k] && SRC[k].href && !seen[k]) { seen[k] = 1; links.push(k); } }); });
    if (links.length) {
      var sb = h('div', { class: 'srcs' });
      links.forEach(function (k) { sb.appendChild(h('div', null, [srcLink(k), ' ', h('small', { text: SRC[k].site || '' })])); });
      dbody.appendChild(h('div', { class: 'tl' }, [h('h4', { text: 'Sources' }), sb]));
    }
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); scrim.hidden = false; drawer.scrollTop = 0;
    setHash('p=' + id);
  }
  function closeDrawer() { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true; state.sel = ''; Array.prototype.forEach.call(stage.querySelectorAll('.pcard.on'), function (b) { b.classList.remove('on'); }); setHash(state.view === 'tree' ? '' : state.view); }
  $('#dclose').onclick = closeDrawer; scrim.onclick = closeDrawer;

  // ---------- lightbox
  var lb = $('#lb'), lbs = { list: [], di: 0, pi: 0 };
  function openLb(list, d, pi) { lbs = { list: list, di: Math.max(0, list.indexOf(d)), pi: pi || 0 }; lb.hidden = false; document.body.style.overflow = 'hidden'; showLb(); }
  function showLb() {
    var d = lbs.list[lbs.di], doc = DOCS[d], pg = doc.p[lbs.pi];
    $('#lbtitle').textContent = doc.t;
    var img = h('img', { src: fullSrc(pg.f), alt: pg.c || doc.t, onclick: function () { img.classList.toggle('big'); } });
    var box = $('#lbimg'); box.innerHTML = ''; box.appendChild(img); box.scrollTop = 0;
    $('#lbfull').href = fullSrc(pg.f);
    var total = 0, at = 0; lbs.list.forEach(function (x, i) { if (i < lbs.di) at += DOCS[x].p.length; total += DOCS[x].p.length; }); at += lbs.pi + 1;
    $('#lbpos').textContent = (doc.p.length > 1 ? 'Page ' + (lbs.pi + 1) + ' of ' + doc.p.length + '  ·  ' : '') + 'Item ' + (lbs.di + 1) + ' of ' + lbs.list.length;
    var cap = $('#lbcap'); cap.innerHTML = '';
    if (pg.c) cap.appendChild(h('div', { style: 'font-weight:600;margin-bottom:4px', text: pg.c }));
    cap.appendChild(h('div', { text: doc.w }));
    var pp = $('#lbppl'); pp.innerHTML = '';
    (DOC_PEOPLE[d] || []).forEach(function (id) { pp.appendChild(h('button', { text: P[id].n, onclick: function () { closeLb(); setView('tree'); openPerson(id); } })); });
    var one = lbs.list.length === 1 && doc.p.length === 1; $('#lbprev').hidden = one; $('#lbnext').hidden = one;
  }
  function stepLb(dir) {
    var doc = DOCS[lbs.list[lbs.di]];
    var pi = lbs.pi + dir;
    if (pi >= 0 && pi < doc.p.length) { lbs.pi = pi; }
    else { lbs.di = (lbs.di + dir + lbs.list.length) % lbs.list.length; lbs.pi = dir > 0 ? 0 : DOCS[lbs.list[lbs.di]].p.length - 1; }
    showLb();
  }
  function closeLb() { lb.hidden = true; document.body.style.overflow = ''; }
  $('#lbprev').onclick = function () { stepLb(-1); }; $('#lbnext').onclick = function () { stepLb(1); }; $('#lbclose').onclick = closeLb;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!lb.hidden) closeLb(); else if (drawer.classList.contains('open')) closeDrawer(); }
    else if (!lb.hidden && e.key === 'ArrowRight') stepLb(1);
    else if (!lb.hidden && e.key === 'ArrowLeft') stepLb(-1);
  });

  // ---------- documents view
  var dfilter = 'all';
  function renderDocs() {
    var f = $('#docfilter'); f.innerHTML = '';
    [['all', 'All'], ['photo', 'Photographs'], ['binder', 'Binder'], ['fs', 'FamilySearch']].forEach(function (o) {
      f.appendChild(h('button', { class: 'chip' + (dfilter === o[0] ? ' on' : ''), text: o[1], onclick: function () { dfilter = o[0]; renderDocs(); } }));
    });
    var g = $('#docgrid'); g.innerHTML = '';
    var list = T.DOC_ORDER.filter(function (d) { return dfilter === 'all' || DOCS[d].k === dfilter; });
    list.forEach(function (d) {
      var doc = DOCS[d], ppl = DOC_PEOPLE[d] || [];
      g.appendChild(h('div', { class: 'dcard' }, [
        h('button', { class: 'th', 'aria-label': 'Open ' + doc.t, onclick: function () { openLb(list, d, 0); } }, [h('img', { src: thumbSrc(doc.p[0].f), alt: doc.t, loading: 'lazy' }), doc.p.length > 1 ? h('span', { class: 'pg', text: doc.p.length + ' pages' }) : null]),
        h('div', { class: 't', text: doc.t }), h('div', { class: 'k', text: docKind(doc.k) }),
        h('div', { class: 'pp' }, ppl.slice(0, 4).map(function (id) { return h('button', { text: P[id].n, onclick: function () { setView('tree'); openPerson(id); } }); }).concat(ppl.length > 4 ? [h('span', { style: 'font-size:11px;color:#6B5B45;align-self:center', text: 'and ' + (ppl.length - 4) + ' more' })] : []))]));
    });
  }

  // ---------- flags
  var flagged = ALL_IDS.filter(function (id) { return P[id].fl && P[id].fl.length; });
  function renderFlags() {
    var box = $('#flaglist'); box.innerHTML = '';
    flagged.forEach(function (id) {
      P[id].fl.forEach(function (t) {
        box.appendChild(h('div', { class: 'fl' }, [h('button', { class: 'who', text: P[id].n, onclick: function () { setView('tree'); openPerson(id); } }), h('span', { class: 'yrs', text: P[id].y }), ' ', badge(P[id].c), h('div', { text: t })]));
      });
    });
  }

  // ---------- about
  function renderAbout() {
    var a = $('#about');
    [
      'This is a working family tree built from a family binder, public records on FamilySearch and Find a Grave, and a few cemetery and county web pages. Every fact on a person\'s page names its source. Where the records disagree, the page says so and shows an open question instead of picking quietly.',
      'People who have died are shown with the records found for them. Living relatives are left off, except that one living parent is named on the tree, with no dates or other personal details. Nobody\'s contact details are here.',
      'The ring on each card shows how firm the facts are: Confirmed (a record or two agree), Probable (a record points that way), Open flag (records conflict), and Chart only (the date comes from the binder chart alone and has not been checked).',
      'Several lines are chart-only farther back, so treat the oldest generations as leads, not conclusions. The binder\'s John Curtis Cheney line, for example, runs back to a chart of Cheneys in Massachusetts, but the link to the Mississippi Cheneys is not proven.',
      'Not yet seen: binder charts 4 to 9, most of the Estes pension pages, and the second page of the Satterwhite will. The FamilySearch records are mostly index pages; only a few original images have been read. The typed ancestor charts themselves are not reproduced here.',
      'The Satterwhite will names enslaved people, as many wills of that era do. It is shown as written, as a record.',
      'This page is unlisted and asks search engines not to index it, but anyone with the link can open it.'
    ].forEach(function (t) { a.appendChild(h('p', { text: t })); });
  }

  // ---------- map
  var map = null, lineLayers = {}, curLine = 'all';
  var LL = { MA: [42.3, -72.1], OH: [40.3, -82.8], VA: [37.5, -78.8], KY: [37.8, -85.7], NC: [35.6, -79.4], TN: [35.8, -86.4], SC: [33.9, -80.9], GA: [32.7, -83.4], AL: [32.8, -86.8], MS: [32.7, -89.7], TX: [32.1, -94.8] };
  function renderChips() {
    var c = $('#linechips'); c.innerHTML = '';
    [{ k: 'all', n: 'All lines', col: INK2 }].concat(T.LINES.map(function (l) { return { k: l.k, n: l.n, col: l.col }; })).forEach(function (o) {
      c.appendChild(h('button', { class: 'chip' + (curLine === o.k ? ' on' : ''), style: curLine === o.k ? 'border-color:' + o.col : '', onclick: function () { curLine = o.k; renderChips(); styleLines(); renderMapInfo(); } }, [h('i', { style: 'background:' + o.col }), o.n]));
    });
  }
  function renderMapInfo() {
    var box = $('#mapinfo'); box.innerHTML = '';
    var l = T.LINES.filter(function (x) { return x.k === curLine; })[0];
    if (!l) { box.appendChild(h('p', { text: "Father's side: Cheney, Waldo, Wallace and Hudspeth, ending in Mississippi. Mother's side: Crim, Mims, Estes, Wade, Banks, Parr and Bynum, ending in Rusk County, Texas. Pick a line to see its stops and people." })); return; }
    l.stops.forEach(function (st) { box.appendChild(h('div', { class: 'stop' }, [h('b', { text: T.STATES[st.s].n }), h('span', null, [st.t, ' ', st.dash ? badge('chart') : null])])); });
    box.appendChild(h('div', { class: 'rel', style: 'margin-top:12px' }, l.ppl.filter(function (id) { return P[id]; }).map(function (id) { return h('button', { text: P[id].n, onclick: function () { setView('tree'); openPerson(id); } }); })));
  }
  function styleLines() {
    Object.keys(lineLayers).forEach(function (k) {
      var on = curLine === 'all' || curLine === k;
      lineLayers[k].forEach(function (ly) { ly.setStyle(ly.isDot ? { fillOpacity: on ? 1 : 0.2, opacity: on ? 1 : 0.2, radius: on ? 7 : 4 } : { opacity: on ? 0.9 : 0.12, weight: on ? 4 : 2 }); if (on && curLine !== 'all') ly.bringToFront(); });
    });
  }
  function initMap() {
    if (map || typeof L === 'undefined') { if (map) { map.invalidateSize(); } return; }
    map = L.map('map', { scrollWheelZoom: false }).setView([34.6, -85.5], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(map);
    T.LINES.forEach(function (l, li) {
      var off = ((li % 6) - 2.5) * 0.12, layers = lineLayers[l.k] = [];
      var pts = l.stops.map(function (st) { return [LL[st.s][0] + off, LL[st.s][1] + off * 0.6]; });
      for (var j = 0; j < pts.length - 1; j++) {
        var dashed = l.stops[j].dash || l.stops[j + 1].dash;
        var pl = L.polyline([pts[j], pts[j + 1]], { color: l.col, weight: 4, opacity: 0.9, dashArray: dashed ? '8 8' : null }).addTo(map);
        pl.bindTooltip(l.n + ': ' + T.STATES[l.stops[j].s].n + ' to ' + T.STATES[l.stops[j + 1].s].n, { sticky: true });
        layers.push(pl);
      }
      l.stops.forEach(function (st, j) {
        var dot = L.circleMarker(pts[j], { radius: 7, color: '#F4ECDA', weight: 2, fillColor: l.col, fillOpacity: 1 }).addTo(map);
        dot.isDot = true; dot.bindTooltip(l.n + ' · ' + T.STATES[st.s].n + ': ' + st.t, { direction: 'top' });
        dot.on('click', function () { curLine = l.k; renderChips(); styleLines(); renderMapInfo(); });
        layers.push(dot);
      });
    });
    map.fitBounds([[31.5, -96], [42.8, -71.5]], { padding: [20, 20] });
    styleLines();
  }

  // ---------- views + hash
  function setHash(v) { try { history.replaceState(null, '', v ? '#' + v : location.pathname + location.search); } catch (e) { } }
  function setView(v) {
    state.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-view') === v); });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (x) { x.hidden = x.id !== 'view-' + v; });
    if (v === 'tree') setTimeout(fit, 0);
    if (v === 'map') setTimeout(function () { initMap(); renderChips(); renderMapInfo(); if (map) map.invalidateSize(); }, 0);
    if (drawer.classList.contains('open') && v !== 'tree') closeDrawer();
    if (!drawer.classList.contains('open')) setHash(v === 'tree' ? '' : v);
  }
  $('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setView(b.getAttribute('data-view')); });
  $('#c-docs').textContent = T.DOC_ORDER.length; $('#c-flags').textContent = flagged.length;

  Array.prototype.forEach.call($('#gens').children, function (x) { x.classList.toggle('on', parseInt(x.getAttribute('data-g'), 10) === state.G); });
  renderTree(); renderDocs(); renderFlags(); renderAbout();
  var hash = location.hash.replace('#', '');
  if (/^p=/.test(hash) && P[hash.slice(2)]) openPerson(hash.slice(2));
  else if (['docs', 'map', 'flags', 'about'].indexOf(hash) >= 0) setView(hash);
  window.__tree = { state: state, openPerson: openPerson, setView: setView };
})();

// ============================================================
//  캠페인 단건 리포트 빌더 (campreport.js)
//  - 캠페인 상세의 📄 리포트 버튼 → openCampaignReport(id) 로 진입
//  - 블록 켜기/끄기·순서, 가로/세로, 광고비 공개, 이미지 첨부(소재/발송문구),
//    인사이트 AI 자동생성(캐시), 발송 타겟 원문, 블록 단위 페이지 분할
//  - 출력: PDF(인쇄) + PPT(PptxGenJS, 요소별 편집개체)
//  - 숫자는 기존 계산함수(_rptCalcKPI/_campAdcost 등) 재사용, 이미지는 DB 저장 안 함(A안)
// ============================================================
(function () {
  'use strict';

  var CR = {
    camp: null, blocks: [], imgs: [], showCost: false, orient: 'land',
    titleText: '', kpi: null, compare: null, bench: null, targetRaw: '',
    insightText: '', insightLoading: false, insightErr: null
  };
  var IMG_TYPES = ['소재', '발송문구'];
  var PREF_KEY = 'campReportPrefs';
  var INSIGHT_KEY = 'campReportInsight:';
  var DEFAULT_BLOCKS = [
    { id: 'header',  name: '헤더',              tag: '제목·발송정보' },
    { id: 'kpi',     name: 'KPI 카드',          tag: '핵심 지표' },
    { id: 'compare', name: '직전 캠페인 대비',    tag: '비교' },
    { id: 'bench',   name: '카테고리 벤치마크',   tag: '평균대비' },
    { id: 'insight', name: '인사이트 & 제안',     tag: 'AI·편집' },
    { id: 'target',  name: '발송 타겟 (원문)',    tag: '텍스트' },
    { id: 'images',  name: '이미지 (소재·발송문구)', tag: '첨부' }
  ];
  var PAGE = { land: { w: 1123, h: 794 }, port: { w: 794, h: 1123 } };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]; }); }
  function fmt(n) { return n != null ? Number(n).toLocaleString() : '—'; }
  function won(n) { return (n != null && n > 0) ? Math.round(n / 10000).toLocaleString() + '만원' : '—'; }
  function avg(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; }
  function shortDate(d) { d = (d || '').slice(0, 10); var p = d.split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) : d; }

  // ───────── 진입 ─────────
  window.openCampaignReport = function (id) {
    var c = (typeof DATA !== 'undefined') && DATA.find(function (x) { return x.id === id; });
    if (!c) { if (window.toast) toast('⚠ 캠페인을 찾을 수 없습니다', 'warn'); return; }
    CR.camp = c;
    CR.titleText = (typeof _cName === 'function') ? _cName(c) : (c.content || '캠페인');
    CR.imgs = [];
    // DA 소재 이미지 자동 프리필
    if (Array.isArray(c.daImage)) c.daImage.forEach(function (src) { if (src) CR.imgs.push({ type: '소재', src: src, w: 0, h: 0 }); });
    else if (c.daImage) CR.imgs.push({ type: '소재', src: c.daImage, w: 0, h: 0 });
    // 이미지를 따로 보관하는 캠페인(2026-12-02~)은 받아서 채운 뒤 다시 그림
    if (!CR.imgs.length && c.daImageCount > 0 && window._campImagesGet) {
      window._campImagesGet(c).then(function (arr) {
        if (CR.camp !== c) return;
        arr.forEach(function (src) { if (src) CR.imgs.push({ type: '소재', src: src, w: 0, h: 0 }); });
        if (arr.length) paginate();
      }).catch(function () { if (window.toast) toast('⚠ 소재 이미지를 불러오지 못했습니다', 'warn'); });
    }

    loadPrefs();
    buildData();
    renderShell();
    autoInsight(false);
    // 브라우저 뒤로가기를 '닫기'와 동일하게 — 히스토리 항목 하나 쌓고 popstate로 닫는다
    _crHistArmed = true;
    try { history.pushState({ crReport: 1 }, '', location.hash); } catch (e) {}
    window.addEventListener('popstate', _crPop);
  };

  // ───────── 데이터 계산(기존 함수 재사용) ─────────
  function buildData() {
    var c = CR.camp;
    CR.kpi = (typeof _rptCalcKPI === 'function') ? _rptCalcKPI([c]) : fallbackKpi(c);
    CR.compare = calcCompare(c);
    CR.bench = calcBench(c);
    CR.targetRaw = targetRaw(c);
  }
  function fallbackKpi(c) {
    var qty = c.qty || 0, actual = c.actual || 0, clicks = (c.clicks != null ? c.clicks : null), db = c.db || 0;
    var base = actual || qty, ctr = (clicks != null && base > 0) ? clicks / base * 100 : null;
    var ad = (typeof _campAdcost === 'function') ? _campAdcost(c) : 0;
    return { count: 1, qty: qty, actual: actual, clicks: clicks || 0, hasClicks: clicks != null, ctr: ctr, db: db, adCost: ad, cpm: (base > 0 && ad > 0) ? ad / base * 1000 : null, cpc: null, cpa: null, opsSet: [c.ops].filter(Boolean) };
  }
  function calcCompare(c) {
    var seller = c.seller || c.adv || '', brand = c.content || '', d = c.date || '';
    var comps = DATA.filter(function (x) {
      return x.id !== c.id && (x.seller || x.adv || '') === seller && (x.content || '') === brand && (x.date || '') < d;
    });
    if (!comps.length) return null;
    comps.sort(function (a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; });
    var prev = comps[0];
    var pk = (typeof _rptCalcKPI === 'function') ? _rptCalcKPI([prev]) : fallbackKpi(prev);
    function pct(cur, prv) { if (cur == null || prv == null || prv === 0) return null; return (cur - prv) / prv * 100; }
    return {
      label: '직전 캠페인(' + shortDate(prev.date) + ' · ' + (prev.media || '') + ' ' + (prev.product || '') + ') 대비',
      items: [
        { k: '실발송', val: pct(CR.kpi.actual, pk.actual) },
        { k: '클릭수', val: CR.kpi.hasClicks && pk.hasClicks ? pct(CR.kpi.clicks, pk.clicks) : null },
        { k: 'CTR', val: pct(CR.kpi.ctr, pk.ctr) },
        { k: '광고비', val: pct(CR.kpi.adCost, pk.adCost), cost: true },
        { k: 'DB 등록', val: pct(CR.kpi.db, pk.db) }
      ]
    };
  }
  function calcBench(c) {
    var cat = (typeof _getCat === 'function') ? _getCat(c) : c.cat;
    if (!cat) return null;
    var catAll = DATA.filter(function (x) { return x.status !== '삭제' && ((typeof _getCat === 'function') ? _getCat(x) : x.cat) === cat; });
    if (catAll.length < 2) return null;
    var out = [];
    // 카테고리 가중 평균(Σ/Σ) — 캠페인별 비율의 단순평균은 분모(발송) 작은 건에서 폭발하므로 합계끼리 나눈다
    var sReach = 0, sClicks = 0, sConv = 0, sAdc = 0, hasR = false, hasC = false, hasV = false;
    catAll.forEach(function (x) {
      var m = (typeof _perfMetrics === 'function') ? _perfMetrics(x) : { reach: null, clicks: null, conv: null };
      if (m.reach  != null) { sReach  += m.reach;  hasR = true; }
      if (m.clicks != null) { sClicks += m.clicks; hasC = true; }
      if (m.conv   != null) { sConv   += m.conv;   hasV = true; }
      sAdc += (typeof _campAdcost === 'function') ? _campAdcost(x) : 0;
    });
    var aCtr = (hasC && sReach > 0) ? sClicks / sReach * 100 : null;      // CTR = Σ클릭 ÷ Σ발송
    var aDbr = (hasV && sReach > 0) ? sConv / sReach * 100 : null;        // DB 등록률 = ΣDB ÷ Σ발송
    var aCpm = (hasR && sReach > 0 && sAdc > 0) ? sAdc / sReach * 1000 : null;
    if (aCtr != null && CR.kpi.ctr != null) out.push(benchCard('CTR', CR.kpi.ctr, aCtr, '%', 2, true));
    var myDbr = (CR.kpi.actual > 0 && CR.kpi.db > 0) ? CR.kpi.db / CR.kpi.actual * 100 : null;
    if (aDbr != null && myDbr != null) out.push(benchCard('DB 등록률', myDbr, aDbr, '%', 2, true));
    if (aCpm != null && CR.kpi.cpm != null) out.push(benchCard('CPM', CR.kpi.cpm, aCpm, '원', 0, false));
    return out.length ? { cat: cat, cards: out } : null;
  }
  function benchCard(label, my, av, unit, digits, higherBetter) {
    var diff = (av && av !== 0) ? (my - av) / av * 100 : null;
    var good = diff == null ? null : (higherBetter ? diff >= 0 : diff <= 0);
    var vStr = unit === '원' ? Math.round(my).toLocaleString() + unit : my.toFixed(digits) + unit;
    var aStr = unit === '원' ? Math.round(av).toLocaleString() + unit : av.toFixed(digits) + unit;
    var dStr = diff == null ? '' : (diff >= 0 ? '▲' : '▼') + ' ' + Math.abs(diff).toFixed(1) + '%';
    return { l: label, v: vStr, d: '평균 ' + aStr + (dStr ? ' · ' + dStr : ''), good: good };
  }
  function targetRaw(c) {
    var t = (c.target || '').trim(), dt = (c.dtarget || '').trim();
    var out = t;
    if (dt) out += (out ? '\n\n[디타겟]\n' : '') + dt;
    return out || '(입력된 타겟 조건이 없습니다)';
  }

  // ───────── 블록 렌더 ─────────
  function rHeader() {
    var c = CR.camp;
    return '<div class="cr-rhead"><div style="min-width:0"><div class="cr-rtitle" contenteditable="true" spellcheck="false" id="cr-titlebox">' + esc(CR.titleText) + '</div>' +
      '<div class="cr-rperiod">발송 ' + esc(c.date || '—') + ' · ' + esc(c.media || '') + ' ' + esc(c.product || '') + ' · 캠페인 성과 리포트</div></div>' +
      '<div class="cr-rmeta">광고주 <b>' + esc((typeof _cCompany === 'function') ? _cCompany(c) : (c.seller || c.adv || '')) + '</b><br>담당자 <b>' + esc(c.ops || '—') + '</b></div></div>';
  }
  function kpiCards() {
    var k = CR.kpi;
    var cards = [
      { l: '발송예약수량', v: k.qty ? fmt(k.qty) + '건' : '—', c: 'green' },
      { l: '실발송수량', v: k.actual ? fmt(k.actual) + '건' : '—', c: 'green' },
      { l: '클릭수', v: k.hasClicks ? fmt(k.clicks) + '건' : '—', c: 'purple' },
      { l: '클릭률 (CTR)', v: k.ctr != null ? k.ctr.toFixed(2) + '%' : '—', c: 'purple' },
      { l: 'DB 등록수', v: k.db ? fmt(k.db) + '건' : '—', c: 'orange' },
      { l: '총 광고비', v: won(k.adCost), c: 'blue', cost: true },
      { l: 'CPM', v: k.cpm != null ? Math.round(k.cpm).toLocaleString() + '원' : '—', c: 'orange', cost: true, s: '1,000건당 비용' }
    ];
    return cards.filter(function (x) { return CR.showCost || !x.cost; });
  }
  function rKpi() {
    var cards = kpiCards(), cols = Math.min(cards.length, 5);
    var h = '<div class="cr-kpi-grid" style="grid-template-columns:repeat(' + cols + ',1fr)">';
    cards.forEach(function (k) { h += '<div class="cr-kpi kc-' + k.c + '"><div class="l">' + esc(k.l) + '</div><div class="v">' + esc(k.v) + '</div>' + (k.s ? '<div class="s">' + esc(k.s) + '</div>' : '') + '</div>'; });
    return h + '</div>';
  }
  function rCompare() {
    if (!CR.compare) return '';
    var items = CR.compare.items.filter(function (m) { return CR.showCost || !m.cost; });
    var h = '<div class="cr-cmp"><div class="cr-cmp-t">' + esc(CR.compare.label) + '</div><div class="cr-cmp-row">';
    items.forEach(function (m) {
      var cls = m.val == null ? 'cr-na' : (m.val >= 0 ? 'cr-up' : 'cr-dn');
      var txt = m.val == null ? '—' : (m.val >= 0 ? '▲ ' : '▼ ') + Math.abs(m.val).toFixed(1) + '%';
      h += '<div class="cr-cmp-i">' + esc(m.k) + '<b class="' + cls + '">' + txt + '</b></div>';
    });
    return h + '</div></div>';
  }
  function rBench() {
    if (!CR.bench) return '';
    var h = '<div><div class="cr-sec-t">카테고리 벤치마크 <span class="mut">' + esc(CR.bench.cat) + ' 평균 대비</span></div><div class="cr-bench">';
    CR.bench.cards.forEach(function (b) {
      var cls = b.good == null ? '' : (b.good ? 'cr-up' : 'cr-dn');
      h += '<div class="cr-bench-c"><div class="l">' + esc(b.l) + '</div><div class="v">' + esc(b.v) + '</div><div class="d ' + cls + '">' + esc(b.d) + '</div></div>';
    });
    return h + '</div></div>';
  }
  function rInsight() {
    var h = '<div><div class="cr-sec-t">인사이트 & 다음 캠페인 제안';
    if (CR.insightLoading) {
      h += '<span class="cr-ins-state">⏳ AI 생성 중…</span></div><div class="cr-ins-box cr-ins-loading">캠페인 숫자를 분석해 코멘트를 쓰고 있어요…</div></div>';
      return h;
    }
    h += '<button class="cr-regen" data-regen="1">✨ 다시 생성</button><span class="cr-ins-hint">✎ 직접 수정 가능</span></div>';
    if (CR.insightErr) {
      h += '<div class="cr-ins-box cr-ins-err">생성 실패: ' + esc(CR.insightErr) + ' — [✨ 다시 생성]을 눌러보세요.</div></div>';
      return h;
    }
    h += '<div class="cr-ins-box" contenteditable="true" spellcheck="false" id="cr-insbox">' + esc(CR.insightText) + '</div></div>';
    return h;
  }
  function rTarget() {
    return '<div><div class="cr-sec-t">발송 타겟 <span class="mut">입력 원문</span></div><div class="cr-target">' + esc(CR.targetRaw) + '</div></div>';
  }
  function rImages() {
    var h = '<div>', any = false;
    IMG_TYPES.forEach(function (ty) {
      var g = CR.imgs.filter(function (im) { return im.type === ty; });
      if (!g.length) return;
      any = true;
      h += '<div class="cr-img-group"><div class="cr-sec-t">' + esc(ty) + '</div><div class="cr-img-grid">';
      g.forEach(function (im) { h += '<div class="cr-img-card"><img src="' + im.src + '" alt=""></div>'; });
      h += '</div></div>';
    });
    if (!any) h += '<div class="cr-sec-t">소재 · 발송문구 이미지</div><div class="cr-img-ph">＋ 왼쪽 "이미지 추가"로 넣으면 선택한 항목(소재 / 발송문구)별로 여기에 표시됩니다.</div>';
    return h + '</div>';
  }
  var R = { header: rHeader, kpi: rKpi, compare: rCompare, bench: rBench, insight: rInsight, target: rTarget, images: rImages };

  // ───────── 셸 ─────────
  function renderShell() {
    var ov = document.getElementById('cr-overlay');
    ov.innerHTML =
      '<div class="cr-wrap">' +
        '<aside class="cr-editor">' +
          '<div class="cr-ed-top">' +
            '<div class="cr-row"><h2>📄 캠페인 리포트</h2><button class="btn btn-ghost btn-sm" data-close="1">✕ 닫기</button></div>' +
            '<div class="cr-dl"><button class="btn btn-outline btn-sm" data-dl="pdf" style="flex:1">🖨 PDF 저장</button>' +
              '<button class="btn btn-primary btn-sm" data-dl="ppt" style="flex:1">📊 PPT 저장</button></div>' +
          '</div>' +
          '<div class="cr-sec"><p class="cr-sec-h">용지 방향</p>' +
            '<div class="cr-seg" id="cr-seg"><button data-o="land">가로</button><button data-o="port">세로</button></div>' +
            '<div class="cr-fit ok" id="cr-fit"><span id="cr-fit-ico">✓</span><span id="cr-fit-txt">1페이지</span></div></div>' +
          '<div class="cr-sec"><p class="cr-sec-h">블록 구성 · 순서</p><div id="cr-blocklist"></div></div>' +
          '<div class="cr-sec"><p class="cr-sec-h">🖼 이미지 첨부</p>' +
            '<button class="cr-addbtn" id="cr-addimg">＋ 이미지 추가</button>' +
            '<input type="file" id="cr-imgfile" accept="image/*" multiple style="display:none">' +
            '<div id="cr-imglist"></div></div>' +
          '<div class="cr-sec"><p class="cr-sec-h">표시 옵션</p>' +
            '<label class="cr-opt"><input type="checkbox" id="cr-opt-cost"><span class="cr-sw"></span>' +
            '<span>광고비 공개<span class="hint"> · 총광고비·CPM</span></span></label></div>' +
        '</aside>' +
        '<main class="cr-stage">' +
          '<div class="cr-stage-bar"><span class="mock">미리보기 · 이미지는 저장 안 됨(출력물에만 포함)</span><span class="sp"></span><span class="cr-pageinfo" id="cr-pageinfo">A4 가로</span></div>' +
          '<div class="cr-scaler"><div id="cr-pages"></div></div>' +
        '</main>' +
      '</div>' +
      '<div class="cr-paper" id="cr-measurer"><div class="cr-pad" id="cr-measpad"></div></div>';

    ov.style.display = 'block';
    // 방향·옵션 UI 반영
    [].forEach.call(document.querySelectorAll('#cr-seg button'), function (b) { b.classList.toggle('on', b.dataset.o === CR.orient); });
    document.getElementById('cr-opt-cost').checked = CR.showCost;

    bindEvents();
    renderBlockList();
    renderImgList();
    paginate();
    window.addEventListener('resize', paginate);
  }

  function renderBlockList() {
    var el = document.getElementById('cr-blocklist'); el.innerHTML = '';
    CR.blocks.forEach(function (b, i) {
      var row = document.createElement('div'); row.className = 'cr-blk' + (b.on ? '' : ' off');
      row.innerHTML = '<div class="cr-ord"><button ' + (i === 0 ? 'disabled' : '') + ' data-up="' + i + '">▲</button><button ' + (i === CR.blocks.length - 1 ? 'disabled' : '') + ' data-dn="' + i + '">▼</button></div>' +
        '<span class="nm">' + esc(b.name) + '</span><span class="tg">' + esc(b.tag) + '</span>' +
        '<button class="cr-eye' + (b.on ? ' on' : '') + '" data-eye="' + i + '">' + (b.on ? '👁' : '🚫') + '</button>';
      el.appendChild(row);
    });
  }
  function renderImgList() {
    var el = document.getElementById('cr-imglist'); el.innerHTML = '';
    if (!CR.imgs.length) { el.innerHTML = '<div class="cr-img-empty">첨부된 이미지가 없습니다.</div>'; return; }
    CR.imgs.forEach(function (im, i) {
      var row = document.createElement('div'); row.className = 'cr-imgrow';
      var opts = IMG_TYPES.map(function (t) { return '<option' + (t === im.type ? ' selected' : '') + '>' + t + '</option>'; }).join('');
      row.innerHTML = '<img src="' + im.src + '" alt=""><select data-t="' + i + '">' + opts + '</select><button class="del" data-del="' + i + '">✕</button>';
      el.appendChild(row);
    });
  }

  // ───────── 이벤트 ─────────
  function bindEvents() {
    var ov = document.getElementById('cr-overlay');
    ov.onclick = function (e) {
      var t = e.target;
      if (t.dataset.close) return closeReport();
      if (t.dataset.dl === 'pdf') return exportPDF();
      if (t.dataset.dl === 'ppt') return exportPPT();
      if (t.dataset.o) { CR.orient = t.dataset.o; [].forEach.call(document.querySelectorAll('#cr-seg button'), function (b) { b.classList.toggle('on', b.dataset.o === CR.orient); }); savePrefs(); return paginate(); }
      if (t.dataset.eye != null) { CR.blocks[+t.dataset.eye].on = !CR.blocks[+t.dataset.eye].on; savePrefs(); renderBlockList(); return paginate(); }
      if (t.dataset.up != null) { var i = +t.dataset.up, x = CR.blocks[i]; CR.blocks[i] = CR.blocks[i - 1]; CR.blocks[i - 1] = x; savePrefs(); renderBlockList(); return paginate(); }
      if (t.dataset.dn != null) { var j = +t.dataset.dn, y = CR.blocks[j]; CR.blocks[j] = CR.blocks[j + 1]; CR.blocks[j + 1] = y; savePrefs(); renderBlockList(); return paginate(); }
      if (t.dataset.regen) return autoInsight(true);
      if (t.id === 'cr-addimg') return document.getElementById('cr-imgfile').click();
      if (t.dataset.del != null) { CR.imgs.splice(+t.dataset.del, 1); renderImgList(); return paginate(); }
    };
    ov.addEventListener('change', function (e) {
      if (e.target.id === 'cr-opt-cost') { CR.showCost = e.target.checked; savePrefs(); paginate(); }
      else if (e.target.dataset && e.target.dataset.t != null) { CR.imgs[+e.target.dataset.t].type = e.target.value; paginate(); }
    });
    document.getElementById('cr-imgfile').addEventListener('change', onImgFiles);
    // 인사이트/제목 편집: 입력 중엔 재배치 안 함, 포커스 빠질 때 저장+재분할
    var pages = document.getElementById('cr-pages');
    pages.addEventListener('input', function (e) {
      if (e.target.id === 'cr-insbox') CR.insightText = e.target.innerText;
      else if (e.target.id === 'cr-titlebox') CR.titleText = e.target.innerText;
    });
    pages.addEventListener('focusout', function (e) {
      if (e.target.id === 'cr-insbox') { CR.insightText = e.target.innerText; try { localStorage.setItem(INSIGHT_KEY + CR.camp.id, CR.insightText); } catch (x) {} paginate(); }
      else if (e.target.id === 'cr-titlebox') { CR.titleText = e.target.innerText; paginate(); }
    });
    // ESC 닫기
    document.addEventListener('keydown', escClose);
  }
  function escClose(e) { if (e.key === 'Escape' && document.getElementById('cr-overlay').style.display === 'block') closeReport(); }
  var _crHistArmed = false;
  function _crTeardown() {
    var ov = document.getElementById('cr-overlay');
    if (ov) ov.style.display = 'none';
    window.removeEventListener('resize', paginate);
    document.removeEventListener('keydown', escClose);
    window.removeEventListener('popstate', _crPop);
    _crHistArmed = false;
  }
  function _crPop() { _crTeardown(); }   // 브라우저 뒤로가기 → 닫기(상세가 드러남)
  function closeReport() {               // 닫기 버튼 / ESC
    if (_crHistArmed) history.back();     // → popstate → _crTeardown
    else _crTeardown();
  }

  function onImgFiles(e) {
    Array.prototype.slice.call(e.target.files || []).forEach(function (f) {
      if (!f.type || f.type.indexOf('image/') !== 0) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var MAX = 1200, sc = Math.min(1, MAX / Math.max(img.width, img.height));
          var cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          CR.imgs.push({ type: IMG_TYPES[0], src: cv.toDataURL('image/jpeg', 0.82), w: cv.width, h: cv.height });
          renderImgList(); paginate();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(f);
    });
    e.target.value = '';
  }

  // ───────── 인사이트 AI ─────────
  function statsPayload() {
    var c = CR.camp, k = CR.kpi;
    return {
      광고주: (typeof _cCompany === 'function') ? _cCompany(c) : (c.seller || c.adv || ''),
      브랜드: c.content || '', 캠페인: CR.titleText,
      발송일시: c.date || '', 매체: c.media || '', 상품: c.product || '', 카테고리: (typeof _getCat === 'function') ? _getCat(c) : c.cat,
      발송예약수량: k.qty, 실발송수량: k.actual,
      클릭수: k.hasClicks ? k.clicks : null, 클릭률_CTR_percent: k.ctr != null ? +k.ctr.toFixed(2) : null,
      DB등록수: k.db, 총광고비_원: k.adCost, CPM_원: k.cpm != null ? Math.round(k.cpm) : null,
      직전캠페인대비: CR.compare ? { 기준: CR.compare.label, 증감: CR.compare.items.map(function (it) { return { 지표: it.k, 증감percent: it.val == null ? null : +it.val.toFixed(1) }; }) } : null,
      카테고리벤치마크: CR.bench ? { 카테고리: CR.bench.cat, 항목: CR.bench.cards.map(function (b) { return { 지표: b.l, 내값: b.v, 비고: b.d }; }) } : null
    };
  }
  function autoInsight(force) {
    var c = CR.camp, key = INSIGHT_KEY + c.id;
    if (!force) {
      var cached = null; try { cached = localStorage.getItem(key); } catch (x) {}
      if (cached) { CR.insightText = cached; CR.insightLoading = false; CR.insightErr = null; paginate(); return; }
    }
    if (!window._fbFns || !window._fbFns.httpsCallable) { CR.insightErr = 'AI 호출 불가(로그인/함수 미연결)'; CR.insightLoading = false; paginate(); return; }
    CR.insightLoading = true; CR.insightErr = null; paginate();
    var bz = window._busyStart ? window._busyStart('AI 인사이트를 만드는 중…', 12000, 0) : null;
    var bzDone = function () { if (bz) { bz.done(); bz = null; } };
    try {
      window._fbFns.httpsCallable('generateReportInsight')({ stats: statsPayload() }).then(function (r) {
        bzDone();
        var txt = (r && r.data && r.data.text) || '';
        CR.insightText = txt || '• 인사이트를 생성하지 못했습니다. [✨ 다시 생성]을 눌러주세요.';
        CR.insightLoading = false;
        try { localStorage.setItem(key, CR.insightText); } catch (x) {}
        paginate();
      }).catch(function (err) {
        bzDone();
        CR.insightLoading = false;
        var code = (err && err.code) ? String(err.code) : '';
        var msg = (err && err.message) || '';
        var hint;
        if (/not.?found/i.test(code) || /not.?found/i.test(msg)) hint = 'AI 인사이트 함수(generateReportInsight)가 아직 서버에 배포되지 않았어요. 관리자에게 firebase 함수 배포를 요청하세요.';
        else if (/unauthenticated/i.test(code)) hint = '로그인 인증이 만료됐어요. 새로고침 후 다시 로그인해 보세요.';
        else if (/unavailable|network/i.test(code) || /network/i.test(msg)) hint = 'AI 서버 연결 실패(네트워크/일시 장애). 잠시 후 다시 시도하세요.';
        else if (/resource-exhausted/i.test(code)) hint = 'AI 호출 한도를 초과했어요. 잠시 후 다시 시도하세요.';
        else if (/internal/i.test(code)) hint = '서버 내부 오류예요(함수 미배포이거나 API 키 문제일 수 있음).';
        else hint = msg || '알 수 없는 오류';
        CR.insightErr = hint + (code ? ' [' + code + ']' : '');
        paginate();
      });
    } catch (e) { bzDone(); CR.insightLoading = false; CR.insightErr = 'AI 호출 오류'; paginate(); }
  }

  // ───────── 페이지 분할(블록 단위) ─────────
  function onBlocksHtml() { return CR.blocks.filter(function (b) { return b.on; }).map(function (b) { return R[b.id](); }).filter(function (h) { return h; }); }
  function paginate() {
    var p = PAGE[CR.orient];
    document.getElementById('cr-measurer').style.width = p.w + 'px';
    var measpad = document.getElementById('cr-measpad');
    var htmls = onBlocksHtml();
    var hs = htmls.map(function (html) { measpad.innerHTML = html; var el = measpad.firstElementChild; return el ? el.offsetHeight : 0; });
    var usable = p.h - 56, gap = 14, pages = [], cur = [], curH = 0;
    for (var i = 0; i < htmls.length; i++) {
      var add = (cur.length ? gap : 0) + hs[i];
      if (cur.length && curH + add > usable) { pages.push(cur); cur = []; curH = 0; add = hs[i]; }
      cur.push(htmls[i]); curH += add;
    }
    if (cur.length) pages.push(cur);
    if (!pages.length) pages.push(['<div class="cr-empty">표시할 블록이 없습니다. 왼쪽에서 블록을 켜주세요.</div>']);
    renderPages(pages, p); updateFit(pages.length);
  }
  function renderPages(pages, p) {
    var avail = document.querySelector('.cr-scaler').clientWidth;
    var scale = Math.min(1, avail / p.w);
    var host = document.getElementById('cr-pages'); host.innerHTML = '';
    pages.forEach(function (pb, idx) {
      var slot = document.createElement('div'); slot.className = 'cr-slot';
      slot.style.width = (p.w * scale) + 'px'; slot.style.height = (p.h * scale) + 'px';
      var paper = document.createElement('div'); paper.className = 'cr-paper';
      paper.style.width = p.w + 'px'; paper.style.height = p.h + 'px'; paper.style.transform = 'scale(' + scale + ')';
      paper.innerHTML = '<div class="cr-pad">' + pb.join('') + '</div>';
      slot.appendChild(paper);
      if (pages.length > 1) { var no = document.createElement('div'); no.className = 'cr-pageno'; no.textContent = (idx + 1) + ' / ' + pages.length; slot.appendChild(no); }
      host.appendChild(slot);
    });
  }
  function updateFit(n) {
    var fit = document.getElementById('cr-fit');
    fit.className = 'cr-fit ' + (n > 1 ? 'over' : 'ok');
    document.getElementById('cr-fit-ico').textContent = n > 1 ? '▤' : '✓';
    document.getElementById('cr-fit-txt').textContent = n > 1 ? (n + '페이지 (블록 단위 분할)') : '1페이지';
    document.getElementById('cr-pageinfo').textContent = 'A4 ' + (CR.orient === 'land' ? '가로' : '세로') + ' · ' + n + 'p';
  }

  // ───────── 설정 저장(localStorage) ─────────
  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({
        order: CR.blocks.map(function (b) { return b.id; }),
        on: CR.blocks.reduce(function (o, b) { o[b.id] = b.on; return o; }, {}),
        orient: CR.orient, showCost: CR.showCost
      }));
    } catch (x) {}
  }
  function loadPrefs() {
    // 기본값
    CR.blocks = DEFAULT_BLOCKS.map(function (b) { return { id: b.id, name: b.name, tag: b.tag, on: true }; });
    CR.orient = 'land'; CR.showCost = false;
    var raw = null; try { raw = localStorage.getItem(PREF_KEY); } catch (x) {}
    if (!raw) return;
    try {
      var p = JSON.parse(raw);
      if (Array.isArray(p.order)) {
        CR.blocks.sort(function (a, b) { var ia = p.order.indexOf(a.id), ib = p.order.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      }
      if (p.on) CR.blocks.forEach(function (b) { if (p.on[b.id] != null) b.on = !!p.on[b.id]; });
      if (p.orient === 'land' || p.orient === 'port') CR.orient = p.orient;
      if (typeof p.showCost === 'boolean') CR.showCost = p.showCost;
    } catch (x) {}
  }

  // ───────── PDF(인쇄) ─────────
  function exportPDF() {
    if (window._usageLogDownload) _usageLogDownload('캠페인리포트PDF');
    var old = document.getElementById('cr-print'); if (old) old.remove();
    var size = CR.orient === 'land' ? 'A4 landscape' : 'A4 portrait';
    var wrap = document.createElement('div'); wrap.id = 'cr-print';
    var blocks = onBlocksHtml().map(function (h) { return '<div class="cr-pblock">' + h + '</div>'; }).join('');
    wrap.innerHTML = '<style>@page{size:' + size + ';margin:12mm}</style><div class="cr-pad" style="max-width:none">' + blocks + '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('cr-print-mode');
    var cleanup = function () { document.body.classList.remove('cr-print-mode'); var n = document.getElementById('cr-print'); if (n) n.remove(); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    setTimeout(function () { window.print(); }, 60);
  }

  // ───────── PPT(PptxGenJS, 요소별 편집개체) ─────────
  function exportPPT() {
    if (typeof PptxGenJS === 'undefined') { window._libLoad('pptx').then(exportPPT, window._libFail('pptx')); return; }
    // 진행 막대를 먼저 칠한 뒤 만든다(2026-12-02) — 만드는 동안은 화면이 멈춤
    var bz = window._busyStart ? window._busyStart('PPT 파일을 만드는 중…', 4000, 0) : null;
    requestAnimationFrame(function () { setTimeout(function () {
      try { buildPPT(bz); }
      catch (e) { console.error('[리포트] PPT 만들기 실패:', e); if (bz) bz.done(); if (window.toast) toast('⚠ PPT 만들기 실패', 'warn'); }
    }, 0); });
  }
  function buildPPT(bz) {
    var land = CR.orient === 'land';
    var W = land ? 11.69 : 8.27, H = land ? 8.27 : 11.69, M = 0.45, FONT = '맑은 고딕';
    var pptx = new PptxGenJS();
    pptx.defineLayout({ name: 'RPT', width: W, height: H }); pptx.layout = 'RPT';
    var slide = pptx.addSlide(), y = M;
    function nl() { slide = pptx.addSlide(); y = M; }
    function ensure(h) { if (y + h > H - M) nl(); }
    function card(x, yy, w, h, label, val, accent) {
      slide.addShape(pptx.ShapeType.roundRect, { x: x, y: yy, w: w, h: h, rectRadius: 0.04, fill: { color: 'FCFDFE' }, line: { color: 'E6EAEF', width: 0.5 } });
      slide.addShape(pptx.ShapeType.rect, { x: x, y: yy, w: w, h: 0.045, fill: { color: accent } });
      slide.addText(label, { x: x + 0.08, y: yy + 0.07, w: w - 0.16, h: 0.2, fontSize: 8, color: '73808F', fontFace: FONT });
      slide.addText(val, { x: x + 0.08, y: yy + 0.26, w: w - 0.16, h: 0.32, fontSize: 13, bold: true, color: '1A2633', fontFace: FONT });
    }
    var ACC = { blue: '2F6FB0', green: '2E9E63', purple: '7A57C4', orange: 'D4821F' };
    var CW = W - M * 2;

    CR.blocks.filter(function (b) { return b.on; }).forEach(function (b) {
      if (b.id === 'header') {
        ensure(0.9);
        slide.addText(CR.titleText || '', { x: M, y: y, w: CW * 0.68, h: 0.4, fontSize: 20, bold: true, color: '13202E', fontFace: FONT });
        var c = CR.camp;
        slide.addText('발송 ' + (c.date || '') + ' · ' + (c.media || '') + ' ' + (c.product || '') + ' · 캠페인 성과 리포트', { x: M, y: y + 0.42, w: CW * 0.68, h: 0.25, fontSize: 10, color: '5A6676', fontFace: FONT });
        slide.addText([{ text: '광고주 ' + ((typeof _cCompany === 'function') ? _cCompany(c) : (c.seller || c.adv || '')) + '\n', options: {} }, { text: '담당자 ' + (c.ops || '—'), options: {} }], { x: M + CW * 0.68, y: y, w: CW * 0.32, h: 0.6, fontSize: 9.5, align: 'right', color: '6A7686', fontFace: FONT });
        slide.addShape(pptx.ShapeType.line, { x: M, y: y + 0.78, w: CW, h: 0, line: { color: '185FA5', width: 2 } });
        y += 0.95;
      } else if (b.id === 'kpi') {
        var cards = kpiCards(); ensure(0.95);
        var cols = Math.min(cards.length, 5), gap = 0.12, cw = (CW - gap * (cols - 1)) / cols, ch = 0.72;
        cards.forEach(function (k, i) {
          var row = Math.floor(i / cols), col = i % cols;
          if (col === 0 && row > 0) { ensure(ch + 0.1); }
          card(M + col * (cw + gap), y + row * (ch + 0.1), cw, ch, k.l, k.v, ACC[k.c] || '999999');
        });
        var rows = Math.ceil(cards.length / cols);
        y += rows * (ch + 0.1) + 0.05;
      } else if (b.id === 'compare' && CR.compare) {
        var items = CR.compare.items.filter(function (m) { return CR.showCost || !m.cost; });
        ensure(0.75);
        slide.addShape(pptx.ShapeType.roundRect, { x: M, y: y, w: CW, h: 0.66, rectRadius: 0.04, fill: { color: 'EEF5FC' }, line: { color: 'CFE0F1', width: 0.5 } });
        slide.addText(CR.compare.label, { x: M + 0.12, y: y + 0.07, w: CW - 0.24, h: 0.2, fontSize: 9, bold: true, color: '1B4A78', fontFace: FONT });
        var parts = items.map(function (m) {
          var t = m.val == null ? '—' : (m.val >= 0 ? '▲ ' : '▼ ') + Math.abs(m.val).toFixed(1) + '%';
          var col = m.val == null ? '9AA6B2' : (m.val >= 0 ? '1F8A4C' : 'C0392B');
          return [{ text: m.k + '  ', options: { color: '44515F' } }, { text: t + '    ', options: { color: col, bold: true } }];
        });
        slide.addText([].concat.apply([], parts), { x: M + 0.12, y: y + 0.3, w: CW - 0.24, h: 0.28, fontSize: 11, fontFace: FONT });
        y += 0.76;
      } else if (b.id === 'bench' && CR.bench) {
        ensure(1.0);
        slide.addText('카테고리 벤치마크 · ' + CR.bench.cat + ' 평균 대비', { x: M, y: y, w: CW, h: 0.24, fontSize: 11, bold: true, color: '1C2834', fontFace: FONT });
        y += 0.3;
        var bc = CR.bench.cards, bcols = Math.min(bc.length, 4) || 1, bgap = 0.12, bw = (CW - bgap * (bcols - 1)) / bcols, bh = 0.72;
        bc.forEach(function (bb, i) { card(M + i * (bw + bgap), y, bw, bh, bb.l, bb.v, bb.good === false ? 'C0392B' : '2E9E63'); slide.addText(bb.d, { x: M + i * (bw + bgap) + 0.08, y: y + 0.5, w: bw - 0.16, h: 0.18, fontSize: 7.5, color: bb.good === false ? 'C0392B' : '1F8A4C', fontFace: FONT }); });
        y += bh + 0.15;
      } else if (b.id === 'insight' && !CR.insightLoading && !CR.insightErr) {
        var lines = (CR.insightText || '').split('\n').filter(function (x) { return x.trim(); });
        var ih = Math.max(0.5, 0.26 + lines.length * 0.26); ensure(ih + 0.3);
        slide.addText('인사이트 & 다음 캠페인 제안', { x: M, y: y, w: CW, h: 0.24, fontSize: 11, bold: true, color: '1C2834', fontFace: FONT });
        y += 0.3;
        slide.addShape(pptx.ShapeType.roundRect, { x: M, y: y, w: CW, h: ih, rectRadius: 0.04, fill: { color: 'FBFAF4' }, line: { color: 'ECE6CF', width: 0.5 } });
        slide.addText(lines.join('\n'), { x: M + 0.12, y: y + 0.08, w: CW - 0.24, h: ih - 0.16, fontSize: 10.5, color: '4B5563', fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.2 });
        y += ih + 0.15;
      } else if (b.id === 'target') {
        var tl = (CR.targetRaw || '').split('\n').length;
        var th = Math.max(0.5, 0.2 + tl * 0.22); ensure(th + 0.3);
        slide.addText('발송 타겟 (입력 원문)', { x: M, y: y, w: CW, h: 0.24, fontSize: 11, bold: true, color: '1C2834', fontFace: FONT });
        y += 0.3;
        slide.addShape(pptx.ShapeType.roundRect, { x: M, y: y, w: CW, h: th, rectRadius: 0.04, fill: { color: 'FCFDFE' }, line: { color: 'E6EAEF', width: 0.5 } });
        slide.addText(CR.targetRaw || '', { x: M + 0.12, y: y + 0.08, w: CW - 0.24, h: th - 0.16, fontSize: 10, color: '36414D', fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.25 });
        y += th + 0.15;
      } else if (b.id === 'images') {
        IMG_TYPES.forEach(function (ty) {
          var g = CR.imgs.filter(function (im) { return im.type === ty; });
          if (!g.length) return;
          ensure(0.3 + 1.5);
          slide.addText(ty, { x: M, y: y, w: CW, h: 0.24, fontSize: 11, bold: true, color: '1C2834', fontFace: FONT });
          y += 0.3;
          var icols = 3, igap = 0.15, iw = (CW - igap * (icols - 1)) / icols, ihh = 1.5;
          g.forEach(function (im, i) {
            var col = i % icols, row = Math.floor(i / icols);
            if (col === 0 && row > 0) ensure(ihh + 0.12);
            var ix = M + col * (iw + igap), iy = y + row * (ihh + 0.12);
            var dim = fitBox(im.w, im.h, iw, ihh);
            slide.addImage({ data: im.src, x: ix + (iw - dim.w) / 2, y: iy + (ihh - dim.h) / 2, w: dim.w, h: dim.h });
          });
          y += Math.ceil(g.length / icols) * (ihh + 0.12) + 0.1;
        });
      }
    });

    var fname = 'campaign_report_' + (CR.camp.id || Date.now()) + '.pptx';
    pptx.writeFile({ fileName: fname }).then(function () { if (bz) bz.done(); if (window.toast) toast('✓ PPT 저장됨', 'ok'); if (window._usageLogDownload) _usageLogDownload('캠페인리포트PPT'); }).catch(function (e) { if (bz) bz.done(); console.error('[리포트] PPT 저장 실패:', e); if (window.toast) toast('⚠ PPT 저장 실패', 'warn'); });
  }
  function fitBox(w, h, bw, bh) {
    if (!w || !h) return { w: bw, h: bh };
    var s = Math.min(bw / w, bh / h);
    return { w: w * s, h: h * s };
  }
})();

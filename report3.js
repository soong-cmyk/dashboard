// ══════════════════════════════════════════
// 3본부 조직개편 전후 비교 리포트 — 숨은 화면(#report-3bonbu), 메뉴 없음, 로그인 필요 (2026-11-27)
// 숫자는 2026-11-27 추출본으로 고정: Firestore reports/3bonbu-20261127 의 payload(JSON 문자열)에 계산 결과를 저장해 두고 그리기만 한다.
// 화면·그리기 코드는 claude.ai 아티팩트 리포트와 같은 코드(작은 dash 대역으로 실행). d3는 이 화면을 열 때만 불러온다.
// ══════════════════════════════════════════
(function () {
  const R3_DOC = '3bonbu-20261127';
  const R3_COLORS = ['#3b5bdb', '#f59f00', '#12b886', '#868e96'];
  let r3Data = null, r3Loading = false, r3Built = false;
  const r3Fns = new Map();
  const r3Root = () => document.getElementById('screen-report-3bonbu');
  // 아티팩트의 dash.* 대역
  const dash = {
    colors: R3_COLORS,
    data: (id) => (r3Data && r3Data[id] ? { status: 'ok', data: r3Data[id] } : { status: r3Data ? 'error' : 'loading', data: null }),
    draw: (name, fn) => {
      if (fn) r3Fns.set(name, fn);
      const f = r3Fns.get(name), root = r3Root();
      if (!f || !root) return;
      root.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { f(el); } catch (e) { console.error('[report3]', name, e); } });
    },
  };
  const r3DrawAll = () => r3Fns.forEach((_, n) => dash.draw(n));

  function r3LoadD3() {
    if (window.d3) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js';
      sc.crossOrigin = 'anonymous';
      sc.onload = res; sc.onerror = () => rej(new Error('d3 불러오기 실패'));
      document.head.appendChild(sc);
    });
  }

  function r3Build() {
    const root = r3Root();
    if (!root || r3Built) return;
    r3Built = true;
    const st = document.createElement('style');
    st.textContent = ".r3 { --color-fg: var(--text); --color-fg-muted: var(--text2); --color-bg: var(--bg); --color-panel: var(--surface); --color-border-line: var(--border);\n  --color-ok: var(--green); --color-bad: var(--red);\n  --cds-font-size-caption: 12px; --cds-font-size-body: 13.5px; --cds-font-size-heading: 16px; --cds-font-size-title: 26px; --cds-font-weight-medium: 600;\n  --cds-gap-xs: 4px; --cds-gap-sm: 8px; --cds-gap-md: 12px; --cds-gap-lg: 16px; --cds-gap-xl: 24px;\n  --cds-pad-xs: 4px; --cds-pad-sm: 8px; --cds-pad-md: 12px; --cds-pad-lg: 16px; --cds-pad-xl: 24px; --cds-radius: var(--radius);\n  --cds-chart-muted: #c3cadf; --cds-chart-grid: #eef0f6; --cds-chart-axis: var(--border2); --cds-chart-reference: var(--text3);\n  --cds-text-secondary: var(--text2); --cds-surface-popover: var(--surface); --cds-border: var(--border); --cds-shadow-popover: var(--shadow-md);\n  --font-anthropic-sans: inherit; --font-anthropic-serif: inherit; padding-bottom: 40px; }\n/* 대시보드 공통 표 스타일 덮어쓰기(행 전체 손가락 커서·호버색·대문자 머리글) */\n.r3 tbody tr { cursor: default; border-bottom: 0; }\n.r3 tbody tr:hover { background: none; }\n.r3 tbody tr.r3-brow { cursor: pointer; }\n.r3 thead th { background: none; text-transform: none; letter-spacing: 0; font-size: 12px; }\n.r3 { max-width: 1200px; margin-inline: auto; display: flex; flex-direction: column; gap: var(--cds-gap-xl); font-family: var(--font-anthropic-sans); color: var(--color-fg); }\n.r3 h1 { font-family: var(--font-anthropic-serif); font-weight: 400; font-size: var(--cds-font-size-title); margin: 0; text-wrap: balance; }\n.r3 h2 { font-size: var(--cds-font-size-heading); font-weight: var(--cds-font-weight-medium); margin: 0 0 var(--cds-gap-xs); text-wrap: balance; }\n.r3 h3 { font-size: var(--cds-font-size-body); font-weight: var(--cds-font-weight-medium); margin: 0 0 var(--cds-gap-xs); }\n.r3-sub { color: var(--color-fg-muted); font-size: var(--cds-font-size-caption); margin: var(--cds-gap-xs) 0 0; }\n.r3-seg { display: flex; flex-wrap: wrap; gap: var(--cds-gap-xs); align-items: center; position: sticky; top: 0; z-index: 5; background: var(--color-bg); padding: var(--cds-pad-sm) 0; margin: calc(-1 * var(--cds-pad-sm)) 0; border-bottom: 1px solid var(--color-border-line); }\n@media print { .r3-seg { position: static; border-bottom: 0; } }\n.r3-seg-l { font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); margin-right: var(--cds-gap-xs); }\n.r3-seg button { font: inherit; font-size: var(--cds-font-size-body); padding: 6px 14px; border-radius: 999px; border: 1px solid var(--color-border-line); background: var(--color-bg); color: var(--color-fg); cursor: pointer; }\n.r3-seg button.on { background: var(--color-fg); color: var(--color-bg); border-color: var(--color-fg); }\n.r3-seg button:focus-visible { outline: 2px solid var(--color-fg); outline-offset: 2px; }\n.r3-sum { background: var(--color-panel); border: 1px solid var(--color-border-line); border-radius: var(--cds-radius); padding: var(--cds-pad-lg); }\n.r3-sum ul { margin: var(--cds-gap-xs) 0 0; padding-left: 1.2em; display: flex; flex-direction: column; gap: 6px; line-height: 1.6; }\n.r3-sum b { font-variant-numeric: tabular-nums; }\n.r3-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--cds-gap-md); }\n.r3-card { background: var(--color-panel); border: 1px solid var(--color-border-line); border-radius: var(--cds-radius); padding: var(--cds-pad-lg); min-width: 0; }\n.r3-tl { font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); }\n.r3-pair { display: flex; align-items: baseline; gap: var(--cds-gap-sm); flex-wrap: wrap; margin-top: var(--cds-gap-xs); }\n.r3-big { font-family: var(--font-anthropic-serif); font-weight: 400; font-size: var(--cds-font-size-title); font-variant-numeric: tabular-nums; }\n.r3-pre { color: var(--color-fg-muted); font-variant-numeric: tabular-nums; font-size: var(--cds-font-size-caption); }\n.r3-unit { font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); }\n.r3-chg { font-size: var(--cds-font-size-caption); font-weight: var(--cds-font-weight-medium); font-variant-numeric: tabular-nums; margin-top: var(--cds-gap-xs); }\n.r3-good { color: var(--color-ok); } .r3-bad { color: var(--color-bad); } .r3-flat { color: var(--color-fg-muted); }\n.r3-grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--cds-gap-md); }\n.r3-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: var(--cds-gap-md); }\n.r3-chart { position: relative; min-height: 120px; }\n.r3-chart.tall { min-height: 240px; }\n.r3-chart svg { display: block; width: 100%; overflow: visible; }\n.r3-chart .tick text, .r3-chart .r3-lbl { fill: var(--cds-text-secondary); font-size: var(--cds-font-size-caption); font-family: var(--font-anthropic-sans); }\n.r3-chart .r3-val { fill: var(--color-fg); font-size: var(--cds-font-size-caption); font-family: var(--font-anthropic-sans); font-variant-numeric: tabular-nums; }\n.r3-chart .r3-cat { fill: var(--color-fg); font-size: var(--cds-font-size-caption); font-family: var(--font-anthropic-sans); }\n.r3-chart .r3-cat.on { font-weight: 700; }\n.r3-chart .domain, .r3-chart .tick line { stroke: var(--cds-chart-axis); }\n.r3-chart .r3-gridl line { stroke: var(--cds-chart-grid); }\n.r3-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); margin-bottom: var(--cds-gap-sm); }\n.r3-legend span { display: inline-flex; align-items: center; gap: 5px; }\n.r3-sw { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }\n.r3-tip { position: absolute; pointer-events: none; background: var(--cds-surface-popover); border: 1px solid var(--cds-border); box-shadow: var(--cds-shadow-popover); border-radius: var(--cds-radius); padding: 6px 10px; font-size: var(--cds-font-size-caption); white-space: nowrap; font-variant-numeric: tabular-nums; z-index: 2; }\n.r3-tablewrap { overflow-x: auto; }\n.r3 table { border-collapse: collapse; width: 100%; font-size: var(--cds-font-size-body); font-variant-numeric: tabular-nums; }\n.r3 th, .r3 td { padding: 7px 10px; border-bottom: 1px solid var(--color-border-line); text-align: right; white-space: nowrap; }\n.r3 th:first-child, .r3 td:first-child { text-align: left; }\n.r3 thead th { font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); font-weight: var(--cds-font-weight-medium); vertical-align: bottom; }\n.r3 th.r3-grp { text-align: left; background: var(--color-bg); font-weight: 700; font-size: var(--cds-font-size-body); color: var(--color-fg); padding-top: 28px; padding-bottom: 8px; border-bottom: 2px solid var(--color-fg); }\n.r3 tr:first-child > th.r3-grp { padding-top: 12px; }\n.r3-dim { color: var(--color-fg-muted); font-size: var(--cds-font-size-caption); }\n.r3-cellbar { height: 5px; border-radius: 3px; margin: 4px 0 0 auto; max-width: 100%; }\n.r3-badge { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: var(--cds-font-size-caption); font-weight: var(--cds-font-weight-medium); }\n.r3-badge.r3-good { background: color-mix(in srgb, var(--color-ok) 15%, transparent); }\n.r3-badge.r3-bad { background: color-mix(in srgb, var(--color-bad) 15%, transparent); }\n.r3-badge.r3-good::before { content: \"▲ \"; }\n.r3-badge.r3-bad::before { content: \"▼ \"; }\n.r3-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: var(--cds-gap-xs); }\n.r3-chip { font-size: var(--cds-font-size-caption); padding: 3px 9px; border-radius: 999px; border: 1px solid var(--color-border-line); background: var(--color-bg); }\n.r3-count { font-family: var(--font-anthropic-serif); font-size: var(--cds-font-size-title); font-weight: 400; font-variant-numeric: tabular-nums; }\n.r3-seg button.r3-method-btn { margin-left: auto; border-color: transparent; background: transparent; color: var(--color-fg-muted); font-size: var(--cds-font-size-caption); }\n.r3-seg button.r3-method-btn:hover { color: var(--color-fg); border-color: var(--color-border-line); }\n.r3-dialog { width: min(720px, calc(100vw - 32px)); max-height: min(80vh, 760px); overflow: auto; padding: var(--cds-pad-lg); border: 1px solid var(--cds-border); border-radius: var(--cds-radius); background: var(--cds-surface-popover); color: var(--color-fg); box-shadow: var(--cds-shadow-popover); font-family: var(--font-anthropic-sans); }\n.r3-dialog::backdrop { background: rgba(0, 0, 0, 0.35); }\n.r3-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: var(--cds-gap-sm); margin-bottom: var(--cds-gap-sm); }\n.r3-dialog h2 { font-size: var(--cds-font-size-heading); font-weight: var(--cds-font-weight-medium); margin: 0; }\n.r3-dialog ul { margin: 0; padding-left: 1.2em; font-size: var(--cds-font-size-body); line-height: 1.7; display: flex; flex-direction: column; gap: 4px; }\n.r3-x { font: inherit; border: 1px solid var(--color-border-line); background: transparent; color: var(--color-fg); border-radius: 999px; width: 30px; height: 30px; cursor: pointer; }\n@media print { .r3-method-btn { display: none; } }\n.r3-brow { cursor: pointer; }\n.r3-brow:hover td { background: color-mix(in srgb, var(--color-fg) 4%, transparent); }\n.r3-brow:focus-visible { outline: 2px solid var(--color-fg); outline-offset: -2px; }\n.r3-brow td:first-child::before { content: \"▸\"; display: inline-block; width: 1.1em; color: var(--color-fg-muted); }\n.r3-brow.open td:first-child::before { content: \"▾\"; }\n.r3-detail > td { background: var(--color-bg); padding: var(--cds-pad-md) var(--cds-pad-lg); white-space: normal; text-align: left; }\n.r3-detail .r3-chart { min-height: 110px; }\n.r3-mini { font-size: var(--cds-font-size-caption); }\n.r3-mini th, .r3-mini td { padding: 4px 8px; }\n.r3-mini tbody th { text-align: left; color: var(--color-fg-muted); font-weight: var(--cds-font-weight-medium); }\n.r3-note { font-size: var(--cds-font-size-caption); color: var(--color-fg-muted); margin: var(--cds-gap-xs) 0 0; line-height: 1.6; }";
    document.head.appendChild(st);
    root.innerHTML = "<div class=\"r3\">\n  <header id=\"top\">\n    <h1>3본부 조직개편 전후 비교</h1>\n    <p class=\"r3-sub\">개편 전 2026년 1~8월 · 개편 후 9~10월 · 11월은 성과 입력이 끝나지 않아 평균 비교에서 뺐습니다 · 3본부 인원이 한 번이라도 담당한 브랜드와 지정 금융 브랜드, 45개의 전체 캠페인(쿠팡·네이버·야놀자 제외) · 기간 길이가 달라 모든 금액·건수는 합계가 아닌 월평균</p>\n  </header>\n\n  <div class=\"r3-seg\" id=\"cat-picker\" role=\"group\" aria-label=\"카테고리 선택\">\n    <span class=\"r3-seg-l\">카테고리</span>\n    <button type=\"button\" class=\"on\" data-grp=\"전체\">전체</button>\n    <button type=\"button\" data-grp=\"교육\">교육</button>\n    <button type=\"button\" data-grp=\"금융\">금융</button>\n    <button type=\"button\" data-grp=\"기타\">기타</button>\n    <button type=\"button\" class=\"r3-method-btn\" id=\"method-open\" aria-haspopup=\"dialog\">ⓘ 계산 기준</button>\n  </div>\n\n  <section class=\"r3-sum\" id=\"summary\">\n    <h2>핵심 요약 · <span data-draw=\"sumGrp\">—</span></h2>\n    <ul>\n      <li>월평균 취급고 <b data-draw=\"sAmtChg\">—</b> (<span data-draw=\"sAmtPre\">—</span> → <span data-draw=\"sAmtPost\">—</span>백만원), 매출이익 <b data-draw=\"sPrfChg\">—</b> (<span data-draw=\"sPrfPre\">—</span> → <span data-draw=\"sPrfPost\">—</span>백만원).</li>\n      <li>이익률(매출이익 ÷ 취급고)은 <b data-draw=\"sRatePre\">—</b>% → <b data-draw=\"sRatePost\">—</b>%.</li>\n      <li>문자광고 CTR은 <b data-draw=\"sCtrPre\">—</b>% → <b data-draw=\"sCtrPost\">—</b>% (<span data-draw=\"sCtrChg\">—</span>).</li>\n      <li>취급고가 가장 많이 늘어난 브랜드는 <b data-draw=\"sTopUp\">—</b>, 가장 많이 줄어든 브랜드는 <b data-draw=\"sTopDown\">—</b>.</li>\n      <li>개편 후 새로 집행을 시작한 브랜드 <b data-draw=\"sNew\">—</b>개, 9~11월 집행이 없는 브랜드 <b data-draw=\"sStop\">—</b>개.</li>\n    </ul>\n    <p class=\"r3-note\">교육은 1~3월(신학기)에 월 500~650백만원대로 집행이 몰려 개편 전 평균이 높게 잡힙니다. 감소 폭을 볼 때 함께 고려해 주세요.</p>\n    <p class=\"r3-note\" id=\"fin-note\" hidden>금융은 취급고의 대부분인 실시간 발송·LMS에 클릭·DB가 거의 입력되지 않아, CTR·DB등록수는 CPA 등 일부 캠페인만 반영됩니다.</p>\n  </section>\n\n  <section class=\"r3-tiles\" id=\"tiles\">\n    <div class=\"r3-card\" id=\"tile-amt\">\n      <div class=\"r3-tl\">월평균 취급고</div>\n      <div class=\"r3-pair\"><span class=\"r3-big dash-skeleton\" data-draw=\"tAmtPost\">—</span><span class=\"r3-unit\">백만원</span></div>\n      <div class=\"r3-pre\">개편 전 <span data-draw=\"tAmtPre\">—</span>백만원</div>\n      <div class=\"r3-chg\" data-draw=\"tAmtChg\">—</div>\n    </div>\n    <div class=\"r3-card\" id=\"tile-prf\">\n      <div class=\"r3-tl\">월평균 매출이익</div>\n      <div class=\"r3-pair\"><span class=\"r3-big dash-skeleton\" data-draw=\"tPrfPost\">—</span><span class=\"r3-unit\">백만원</span></div>\n      <div class=\"r3-pre\">개편 전 <span data-draw=\"tPrfPre\">—</span>백만원</div>\n      <div class=\"r3-chg\" data-draw=\"tPrfChg\">—</div>\n    </div>\n    <div class=\"r3-card\" id=\"tile-ctr\">\n      <div class=\"r3-tl\">문자광고 CTR (클릭 ÷ 실발송)</div>\n      <div class=\"r3-pair\"><span class=\"r3-big dash-skeleton\" data-draw=\"tCtrPost\">—</span><span class=\"r3-unit\">%</span></div>\n      <div class=\"r3-pre\">개편 전 <span data-draw=\"tCtrPre\">—</span>%</div>\n      <div class=\"r3-chg\" data-draw=\"tCtrChg\">—</div>\n    </div>\n    <div class=\"r3-card\" id=\"tile-db\">\n      <div class=\"r3-tl\">월평균 DB등록수</div>\n      <div class=\"r3-pair\"><span class=\"r3-big dash-skeleton\" data-draw=\"tDbPost\">—</span><span class=\"r3-unit\">건</span></div>\n      <div class=\"r3-pre\">개편 전 <span data-draw=\"tDbPre\">—</span>건</div>\n      <div class=\"r3-chg\" data-draw=\"tDbChg\">—</div>\n    </div>\n    <div class=\"r3-card\" id=\"tile-n\">\n      <div class=\"r3-tl\">월평균 캠페인 수</div>\n      <div class=\"r3-pair\"><span class=\"r3-big dash-skeleton\" data-draw=\"tNPost\">—</span><span class=\"r3-unit\">건</span></div>\n      <div class=\"r3-pre\">개편 전 <span data-draw=\"tNPre\">—</span>건</div>\n      <div class=\"r3-chg\" data-draw=\"tNChg\">—</div>\n    </div>\n  </section>\n\n  <section id=\"category\">\n    <h2>카테고리별 개편 전후</h2>\n    <div class=\"r3-legend\" data-draw=\"pairLegend\"></div>\n    <div class=\"r3-grid3\">\n      <div class=\"r3-card\" id=\"pair-amt\"><h3>월평균 취급고 <span class=\"r3-dim\">백만원</span></h3><div class=\"r3-chart\" data-draw=\"pairAmt\" data-source=\"catcmp\"></div></div>\n      <div class=\"r3-card\" id=\"pair-prf\"><h3>월평균 매출이익 <span class=\"r3-dim\">백만원</span></h3><div class=\"r3-chart\" data-draw=\"pairPrf\" data-source=\"catcmp\"></div></div>\n      <div class=\"r3-card\" id=\"pair-ctr\"><h3>문자광고 CTR <span class=\"r3-dim\">%</span></h3><div class=\"r3-chart\" data-draw=\"pairCtr\" data-source=\"catcmp\"></div></div>\n    </div>\n    <div class=\"r3-tablewrap\" style=\"margin-top: var(--cds-gap-md);\">\n      <table data-source=\"catcmp\" data-row-key=\"grp\">\n        <thead><tr>\n          <th data-field=\"grp\">카테고리</th>\n          <th data-field=\"amtPre\">개편 전 취급고<br><span class=\"r3-dim\">월평균 백만원</span></th>\n          <th data-field=\"amtPost\">개편 후 취급고</th>\n          <th data-field=\"amtChg\">증감</th>\n          <th data-field=\"prfPre\">개편 전 매출이익</th>\n          <th data-field=\"prfPost\">개편 후 매출이익</th>\n          <th data-field=\"prfChg\">증감</th>\n          <th data-field=\"ctrPre\">개편 전 CTR %</th>\n          <th data-field=\"ctrPost\">개편 후 CTR %</th>\n          <th data-field=\"ctrChg\">증감</th>\n          <th data-field=\"dbPre\">개편 전 DB<br><span class=\"r3-dim\">월평균 건</span></th>\n          <th data-field=\"dbPost\">개편 후 DB</th>\n        </tr></thead>\n        <tbody data-draw=\"catTable\"></tbody>\n      </table>\n    </div>\n    <p class=\"r3-note\">금융의 CTR·DB는 CPA 등 일부 캠페인만 반영됩니다(실시간 발송·LMS는 클릭·DB 미입력).</p>\n  </section>\n\n  <section id=\"drivers\">\n    <h2>무엇이 취급고를 움직였나</h2>\n    <p class=\"r3-note\">개편 전 대비 개편 후 월평균 취급고 증감이 큰 브랜드, 늘어난 쪽과 줄어든 쪽 각 5개 · 위에서 고른 카테고리 기준 · 단위 백만원</p>\n    <div class=\"r3-card\" id=\"drivers-card\">\n      <div class=\"r3-chart tall\" data-draw=\"driverChart\" data-source=\"brands\" data-field=\"amtDiffM\"></div>\n    </div>\n  </section>\n\n  <section id=\"trend\">\n    <h2>월별 추이</h2>\n    <div class=\"r3-grid2\">\n      <div class=\"r3-card\" id=\"chart-amt-card\">\n        <h3>취급고 <span class=\"r3-dim\">백만원</span></h3>\n        <div class=\"r3-chart tall\" data-draw=\"chartAmt\" data-source=\"monthly\" data-field=\"amtMil\"></div>\n        <p class=\"r3-note\">점선 오른쪽이 개편 후 · 11월*(흐림)은 27일까지 입력분, 평균 비교에서 제외</p>\n      </div>\n      <div class=\"r3-card\" id=\"chart-ctr-card\">\n        <h3>문자광고 CTR <span class=\"r3-dim\">%</span></h3>\n        <div class=\"r3-chart tall\" data-draw=\"chartCtr\" data-source=\"monthly\" data-field=\"ctr\"></div>\n        <p class=\"r3-note\">점선 오른쪽이 개편 후 · 11월*은 입력 중</p>\n      </div>\n    </div>\n    <div class=\"r3-tablewrap\" style=\"margin-top: var(--cds-gap-md);\">\n      <table data-source=\"monthly\" data-row-key=\"grp,m\">\n        <thead><tr>\n          <th data-field=\"m\">월</th>\n          <th data-field=\"amtMil\">취급고<br><span class=\"r3-dim\">백만원</span></th>\n          <th data-field=\"prfMil\">매출이익<br><span class=\"r3-dim\">백만원</span></th>\n          <th data-field=\"prfRate\">이익률<br><span class=\"r3-dim\">%</span></th>\n          <th data-field=\"ctr\">문자 CTR<br><span class=\"r3-dim\">%</span></th>\n          <th data-field=\"db\">DB등록수<br><span class=\"r3-dim\">건</span></th>\n          <th data-field=\"n\">캠페인 수</th>\n          <th data-field=\"brandsN\">집행 브랜드 수</th>\n        </tr></thead>\n        <tbody data-draw=\"monthTable\"></tbody>\n      </table>\n    </div>\n  </section>\n\n  <section id=\"mix\">\n    <h2>상품 구성은 바뀌었나</h2>\n    <p class=\"r3-note\">월평균 취급고의 상품별 비중 · 위에서 고른 카테고리 기준</p>\n    <div class=\"r3-card\" id=\"mix-card\">\n      <div class=\"r3-legend\" data-draw=\"mixLegend\"></div>\n      <div class=\"r3-chart\" data-draw=\"mixChart\" data-source=\"mix\" data-field=\"share\"></div>\n    </div>\n  </section>\n\n  <section id=\"activity\">\n    <h2>브랜드 들고 남</h2>\n    <div class=\"r3-grid2\">\n      <div class=\"r3-card\" id=\"new-brands\">\n        <div class=\"r3-tl\">개편 후(9~11월) 새로 집행을 시작한 브랜드</div>\n        <div class=\"r3-count\" data-draw=\"newCount\">—</div>\n        <div class=\"r3-chips\" data-draw=\"newList\"></div>\n      </div>\n      <div class=\"r3-card\" id=\"stop-brands\">\n        <div class=\"r3-tl\">개편 전엔 집행했지만 9~11월 집행이 없는 브랜드</div>\n        <div class=\"r3-count\" data-draw=\"stopCount\">—</div>\n        <div class=\"r3-chips\" data-draw=\"stopList\"></div>\n      </div>\n    </div>\n    <p class=\"r3-note\">위에서 고른 카테고리 기준. 개편 전 취급고가 큰 순서.</p>\n  </section>\n\n  <section id=\"brands\">\n    <h2>브랜드별 비교</h2>\n    <p class=\"r3-note\">행을 누르면 그 브랜드의 월별 흐름이 펼쳐집니다. 위에서 고른 카테고리만 보입니다. 3본부 담당 비중은 그 브랜드 캠페인 중 지금 3본부 인원이 담당한 건의 비율이에요.</p>\n    <div class=\"r3-tablewrap\">\n      <table data-source=\"brands\" data-row-key=\"key\">\n        <thead><tr>\n          <th data-field=\"key\">매출처 · 브랜드</th>\n          <th data-field=\"amtPreM\">개편 전 취급고<br><span class=\"r3-dim\">월평균 백만원</span></th>\n          <th data-field=\"amtPostM\">개편 후 취급고<br><span class=\"r3-dim\">월평균 백만원</span></th>\n          <th data-field=\"amtChg\">증감</th>\n          <th data-field=\"ctrPre\">개편 전 CTR %</th>\n          <th data-field=\"ctrPost\">개편 후 CTR %</th>\n          <th data-field=\"dbPre\">개편 전 DB<br><span class=\"r3-dim\">월평균 건</span></th>\n          <th data-field=\"dbPost\">개편 후 DB<br><span class=\"r3-dim\">월평균 건</span></th>\n          <th data-field=\"share3\">3본부 담당 %</th>\n        </tr></thead>\n        <tbody data-draw=\"brandTable\"></tbody>\n      </table>\n    </div>\n  </section>\n\n  <dialog id=\"method\" class=\"r3-dialog\" aria-labelledby=\"method-title\">\n    <div class=\"r3-dialog-head\"><h2 id=\"method-title\">계산 기준</h2><button type=\"button\" class=\"r3-x\" id=\"method-close\" aria-label=\"닫기\">✕</button></div>\n    <ul>\n      <li>개편 시점: 2026년 9월 1일. 개편 전 = 1~8월, 개편 후 = 9·10월.</li>\n      <li>브랜드 범위: 2026년 1~11월 집행 캠페인 중 담당자가 지금 3본부 소속인 캠페인이 1건이라도 있는 브랜드. 그 브랜드의 캠페인은 다른 본부 담당 건도 모두 포함합니다.</li>\n      <li>금융 추가: 메리츠 장기 TM(메조미디어·마더브레인), 메리츠화재 타겟메시지·메리츠 타겟메시지, 메리츠화재 펫보험(팀민트), 한화손해보험(플레이디), DB손해보험 펫보험, 메조미디어 전 브랜드는 3본부 담당 이력과 상관없이 넣고 금융으로 분류했습니다.</li>\n      <li>제외: 쿠팡·네이버·야놀자(CPS).</li>\n      <li>같은 브랜드로 묶음(리포트에서만, 원본 데이터는 그대로): 메리츠 장기 TM은 대행사가 메조미디어에서 마더브레인으로 바뀐 같은 브랜드라 하나로, 메리츠화재의 '메리츠 타겟메시지'는 '타겟메시지'와 같은 브랜드로 봤습니다.</li>\n      <li>월 기준: 집행일(발송일). 삭제된 캠페인은 뺐습니다.</li>\n      <li>취급고: 정산 화면과 같은 실청구액(VAT 별도). 월평균은 개편 전 1~8월 합계 ÷ 8, 개편 후 9·10월 합계 ÷ 2입니다. 11월은 성과 입력(특히 CPA DB등록수)이 끝나지 않아 비교에서 뺐습니다. 캠페인 수·DB등록수도 같은 방식입니다.</li>\n      <li>매출이익: 정산 화면과 같은 이익(매출수익 − 대행수수료, 수기 입력값 우선). 이익률 = 매출이익 ÷ 취급고.</li>\n      <li>CTR: 문자류(LMS·MMS·카톡MSG·PUSH·실시간 발송) 중 실발송과 클릭이 모두 입력된 캠페인의 전체 클릭 ÷ 전체 실발송. DA·CPA·CPS·퍼미션콜은 클릭 정의가 달라 뺐습니다.</li>\n      <li>DB등록수: 입력된 DB등록수의 합(CPA와 DB를 받는 문자 캠페인). 금융은 실시간 발송·LMS에 DB·클릭이 거의 입력되지 않아 CPA 위주로만 잡힙니다. 메리츠화재 펫보험 3월 CPA 2건(C-2026-0391, C-2026-0435)은 DB등록수 칸에 금액이 들어가 있어 DB 집계에서만 뺐습니다.</li>\n      <li>상품 구성: 문자(LMS·MMS·카톡MSG·PUSH), 실시간 발송, CPA, 기타(DA·CPS·퍼미션콜).</li>\n      <li>브랜드 들고 남: 새로 시작 = 1~8월 집행이 없고 9~11월에 있음. 집행 없음 = 1~8월에 있고 9~11월에 없음.</li>\n      <li>카테고리: 매출처관리의 브랜드 카테고리. 교육·금융 외(병의원·뷰티·건기식·기타 등)는 기타로 묶었습니다.</li>\n      <li>3본부 소속은 지금 기준이라, 개편 때 옮겨 온 사람의 1~8월 캠페인도 들어갑니다. KPI의 3본부 매출(매출귀속본부 기준)과는 범위가 다릅니다.</li>\n    </ul>\n  </dialog>\n</div>";
    window.r3Grp = '전체'; // 고른 카테고리(처음엔 전체) — 아티팩트 계산 스크립트 첫 줄에 있던 값
    // ── 버튼(카테고리·계산 기준) ──
    // 계산 기준 모달
    document.querySelectorAll('#method-open').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#method').forEach((d) => { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); });
    }));
    document.querySelectorAll('#method-close').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#method').forEach((d) => { if (d.close) d.close(); else d.removeAttribute('open'); });
    }));
    document.querySelectorAll('#method').forEach((d) => d.addEventListener('click', (ev) => { if (ev.target === d && d.close) d.close(); }));
    
    // 카테고리 버튼 — 고른 카테고리로 다시 그림
    document.querySelectorAll('#cat-picker button[data-grp]').forEach((b) => {
      b.addEventListener('click', () => {
        window.r3Grp = b.dataset.grp;
        document.querySelectorAll('#cat-picker button[data-grp]').forEach((x) => x.classList.toggle('on', x === b));
        document.querySelectorAll('#fin-note').forEach((n) => { n.hidden = window.r3Grp !== '금융'; });
        (window.r3Draws || []).forEach((n) => dash.draw(n));
      });
    });
    // ── 그리기(아티팩트와 같은 코드) ──
    const fmt2 = (v) => (v == null ? '—' : v.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    const fmt1 = (v) => (v == null ? '—' : v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
    const fmt0 = (v) => (v == null ? '—' : Math.round(v).toLocaleString('ko-KR'));
    const signed = (v, f, unit) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v)) + unit);
    const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
    window.r3Draws = [];
    // 카테고리 버튼에 따라 다시 그릴 그림 등록
    function draw(name, fn) { window.r3Draws.push(name); dash.draw(name, fn); }
    function mark(el, src, field, where) { el.setAttribute('data-source', src); el.setAttribute('data-field', field); if (where) el.setAttribute('data-where', where); }
    
    function catRow() {
      const d = dash.data('catcmp');
      if (d.status !== 'ok' || !d.data) return null;
      return d.data.find((r) => r.grp === window.r3Grp) || null;
    }
    function cell(name, field, f) {
      draw(name, (el) => {
        const r = catRow();
        el.classList.remove('dash-skeleton');
        if (!r) { el.textContent = '—'; return; }
        mark(el, 'catcmp', field, 'grp=' + encodeURIComponent(r.grp));
        el.textContent = f(r[field]);
      });
    }
    function signedCell(name, field, f, unit) {
      draw(name, (el) => {
        const r = catRow();
        if (!r || r[field] == null) { el.textContent = '—'; return; }
        mark(el, 'catcmp', field, 'grp=' + encodeURIComponent(r.grp));
        el.textContent = signed(r[field], f, unit);
        el.className = r[field] > 0 ? 'r3-good' : r[field] < 0 ? 'r3-bad' : '';
      });
    }
    function chg(name, field, unit, f) {
      draw(name, (el) => {
        const r = catRow();
        if (!r || r[field] == null) { el.textContent = r ? '비교할 값 없음' : '—'; el.className = 'r3-chg r3-flat'; return; }
        const v = r[field];
        el.className = 'r3-chg ' + (v === 0 ? 'r3-flat' : v > 0 ? 'r3-good' : 'r3-bad');
        el.replaceChildren();
        const s = document.createElement('span');
        mark(s, 'catcmp', field, 'grp=' + encodeURIComponent(r.grp));
        s.textContent = signed(v, f, unit);
        el.append(s, document.createTextNode(' 개편 전 대비'));
      });
    }
    
    // 핵심 요약
    draw('sumGrp', (el) => { el.textContent = window.r3Grp === '전체' ? '전체 브랜드' : window.r3Grp; });
    signedCell('sAmtChg', 'amtChg', fmt1, '%'); cell('sAmtPre', 'amtPre', fmt1); cell('sAmtPost', 'amtPost', fmt1);
    signedCell('sPrfChg', 'prfChg', fmt1, '%'); cell('sPrfPre', 'prfPre', fmt1); cell('sPrfPost', 'prfPost', fmt1);
    cell('sRatePre', 'ratePre', fmt1); cell('sRatePost', 'ratePost', fmt1);
    cell('sCtrPre', 'ctrPre', fmt2); cell('sCtrPost', 'ctrPost', fmt2); signedCell('sCtrChg', 'ctrChg', fmt2, '%p');
    function brandRows() {
      const d = dash.data('brands');
      if (d.status !== 'ok' || !d.data) return null;
      return d.data.filter((r) => window.r3Grp === '전체' || r.grp === window.r3Grp);
    }
    function topBrand(name, dir) {
      draw(name, (el) => {
        const rows = brandRows();
        el.replaceChildren();
        if (!rows) { el.textContent = '—'; return; }
        const pick = rows.filter((r) => (dir > 0 ? r.amtDiffM > 0 : r.amtDiffM < 0)).sort((a, b) => dir * (b.amtDiffM - a.amtDiffM))[0];
        if (!pick) { el.textContent = '없음'; return; }
        const v = document.createElement('span');
        mark(v, 'brands', 'amtDiffM', 'key=' + encodeURIComponent(pick.key));
        v.textContent = signed(pick.amtDiffM, fmt1, '백만원');
        el.append(document.createTextNode(bname(pick) + ' ('), v, document.createTextNode('/월)'));
      });
    }
    topBrand('sTopUp', 1); topBrand('sTopDown', -1);
    // 같은 브랜드명이 매출처(대행사)만 달리 여럿이면 매출처를 붙여 구분
    function bname(r) {
      const d = dash.data('brands');
      const dup = d.status === 'ok' && d.data && d.data.filter((x) => x.brand === r.brand).length > 1;
      return dup ? `${r.brand}(${r.adv})` : r.brand;
    }
    const isNew = (r) => r.nPre === 0 && (r.nPost + r.nNov) > 0;
    const isStop = (r) => r.nPre > 0 && (r.nPost + r.nNov) === 0;
    draw('sNew', (el) => { const rows = brandRows(); el.textContent = rows ? String(rows.filter(isNew).length) : '—'; });
    draw('sStop', (el) => { const rows = brandRows(); el.textContent = rows ? String(rows.filter(isStop).length) : '—'; });
    
    // 카드
    cell('tAmtPost', 'amtPost', fmt1); cell('tAmtPre', 'amtPre', fmt1); chg('tAmtChg', 'amtChg', '%', fmt1);
    cell('tPrfPost', 'prfPost', fmt1); cell('tPrfPre', 'prfPre', fmt1); chg('tPrfChg', 'prfChg', '%', fmt1);
    cell('tCtrPost', 'ctrPost', fmt2); cell('tCtrPre', 'ctrPre', fmt2); chg('tCtrChg', 'ctrChg', '%p', fmt2);
    cell('tDbPost', 'dbPost', fmt0); cell('tDbPre', 'dbPre', fmt0); chg('tDbChg', 'dbChg', '%', fmt1);
    cell('tNPost', 'nPost', fmt1); cell('tNPre', 'nPre', fmt1); chg('tNChg', 'nChg', '%', fmt1);
    
    // 카테고리 전후: 카테고리마다 막대 두 개를 위아래로(같은 축) — 길이 차이를 바로 비교
    function legend(el, items) {
      el.replaceChildren();
      items.forEach(([label, color]) => {
        const s = document.createElement('span'); const sw = document.createElement('i');
        sw.className = 'r3-sw'; sw.style.background = color;
        s.append(sw, document.createTextNode(label)); el.append(s);
      });
    }
    dash.draw('pairLegend', (el) => legend(el, [['개편 전 (1~8월 월평균)', 'var(--cds-chart-muted)'], ['개편 후 (9·10월 월평균)', dash.colors[0]]]));
    function pairChart(name, fPre, fPost, f) {
      draw(name, (el) => {
        const d = dash.data('catcmp');
        el.replaceChildren();
        if (d.status === 'error') { el.textContent = '불러오지 못했어요.'; return; }
        if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
        const rows = d.data.filter((r) => r.grp !== '전체');
        const W = el.clientWidth || 260, rowH = 50, labW = 34, valW = 48, H = rows.length * rowH;
        const max = d3.max(rows, (r) => Math.max(r[fPre] || 0, r[fPost] || 0)) || 1;
        const x = d3.scaleLinear().domain([0, max]).range([labW, Math.max(labW + 20, W - valW)]);
        const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
          .attr('aria-label', '카테고리별 개편 전후 비교 막대');
        rows.forEach((r, i) => {
          const y0 = i * rowH + 6;
          svg.append('text').attr('class', 'r3-cat' + (r.grp === window.r3Grp ? ' on' : '')).attr('x', 0).attr('y', y0 + 17).text(r.grp);
          [[fPre, 'var(--cds-chart-muted)', 0], [fPost, dash.colors[0], 18]].forEach(([fld, col, dy]) => {
            const v = r[fld];
            svg.append('rect').attr('x', labW).attr('y', y0 + dy).attr('height', 14).attr('rx', 3)
              .attr('width', v == null ? 0 : Math.max(1, x(v) - labW)).style('fill', col);
            svg.append('text').attr('class', 'r3-val').attr('x', (v == null ? labW : x(v)) + 5).attr('y', y0 + dy + 11)
              .text(v == null ? '값 없음' : f(v));
          });
        });
      });
    }
    pairChart('pairAmt', 'amtPre', 'amtPost', fmt1);
    pairChart('pairPrf', 'prfPre', 'prfPost', fmt1);
    pairChart('pairCtr', 'ctrPre', 'ctrPost', fmt2);
    
    // 증감 기여 브랜드
    draw('driverChart', (el) => {
      const rows0 = brandRows();
      el.replaceChildren();
      if (!rows0) { el.textContent = dash.data('brands').status === 'error' ? '불러오지 못했어요.' : '—'; return; }
      const ups = rows0.filter((r) => r.amtDiffM > 0).sort((a, b) => b.amtDiffM - a.amtDiffM).slice(0, 5);
      const downs = rows0.filter((r) => r.amtDiffM < 0).sort((a, b) => a.amtDiffM - b.amtDiffM).slice(0, 5);
      const rows = [...ups, ...downs];
      if (!rows.length) { el.textContent = '변화가 있는 브랜드가 없어요.'; return; }
      const W = el.clientWidth || 320, rowH = 26, labW = Math.min(170, W * 0.36), pad = 64, H = rows.length * rowH + (ups.length && downs.length ? 10 : 0) + 6;
      const m = d3.max(rows, (r) => Math.abs(r.amtDiffM)) || 1;
      const x = d3.scaleLinear().domain([-m, m]).range([labW + pad, W - pad]);
      const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
        .attr('aria-label', '개편 전 대비 월평균 취급고 증감이 큰 브랜드');
      svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', H).style('stroke', 'var(--cds-chart-axis)');
      const tip = document.createElement('div'); tip.className = 'r3-tip'; tip.hidden = true; el.append(tip);
      rows.forEach((r, i) => {
        const y = i * rowH + (i >= ups.length && ups.length ? 10 : 0) + 4;
        svg.append('text').attr('class', 'r3-cat').attr('x', 0).attr('y', y + 13).text(short(bname(r), Math.max(6, Math.floor(labW / 12))));
        const x0 = x(Math.min(0, r.amtDiffM)), x1 = x(Math.max(0, r.amtDiffM));
        svg.append('rect').attr('x', x0).attr('y', y).attr('width', Math.max(1, x1 - x0)).attr('height', 16).attr('rx', 3)
          .style('fill', r.amtDiffM > 0 ? 'var(--color-ok)' : 'var(--color-bad)');
        svg.append('text').attr('class', 'r3-val').attr('x', r.amtDiffM > 0 ? x1 + 5 : x0 - 5).attr('y', y + 12)
          .attr('text-anchor', r.amtDiffM > 0 ? 'start' : 'end').text(signed(r.amtDiffM, fmt1, ''));
        svg.append('rect').attr('x', 0).attr('y', y - 4).attr('width', W).attr('height', rowH).style('fill', 'transparent')
          .on('pointerenter pointermove', (ev) => {
            tip.hidden = false;
            tip.textContent = `${r.key} · ${fmt1(r.amtPreM)} → ${fmt1(r.amtPostM)}백만원/월 · 3본부 담당 ${r.share3}%`;
            const [px, py] = d3.pointer(ev, el);
            tip.style.left = Math.min(Math.max(0, px - tip.offsetWidth / 2), el.clientWidth - tip.offsetWidth) + 'px';
            tip.style.top = Math.max(0, py - 34) + 'px';
          })
          .on('pointerleave', () => { tip.hidden = true; });
      });
    });
    
    // 월별 차트
    function monthChart(name, field, kind, f) {
      draw(name, (el) => {
        const d = dash.data('monthly');
        el.replaceChildren();
        if (d.status === 'error') { el.textContent = '월별 데이터를 불러오지 못했어요.'; return; }
        if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
        const rows = d.data.filter((r) => r.grp === window.r3Grp);
        const W = el.clientWidth || 320, H = 220, m = { t: 18, r: 10, b: 26, l: 40 };
        const x = d3.scaleBand().domain(rows.map((r) => r.m)).range([m.l, W - m.r]).padding(0.25);
        const vals = rows.map((r) => r[field]).filter((v) => v != null);
        const y = d3.scaleLinear().domain([0, (d3.max(vals) || 1) * 1.15]).nice().range([H - m.b, m.t]);
        const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
          .attr('aria-label', (kind === 'bar' ? '월별 취급고' : '월별 문자광고 CTR') + ', 1~11월, 9월부터 개편 후');
        svg.append('g').attr('class', 'r3-gridl').attr('transform', `translate(${m.l},0)`)
          .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
        svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
        svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((v) => v + '월' + (v === 11 ? '*' : '')).tickSizeOuter(0));
        const cut = (x(8) + x.bandwidth() + x(9)) / 2;
        svg.append('line').attr('x1', cut).attr('x2', cut).attr('y1', m.t - 8).attr('y2', H - m.b)
          .style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
        svg.append('text').attr('class', 'r3-lbl').attr('x', cut + 4).attr('y', m.t - 6).text('조직개편');
        const col = dash.colors[0];
        if (kind === 'bar') {
          svg.append('g').selectAll('rect').data(rows).join('rect')
            .attr('x', (r) => x(r.m)).attr('width', x.bandwidth())
            .attr('y', (r) => y(r[field] || 0)).attr('height', (r) => Math.max(0, y(0) - y(r[field] || 0)))
            .attr('rx', 3).style('fill', col).style('opacity', (r) => (r.m === 11 ? 0.25 : r.m >= 9 ? 1 : 0.55));
        } else {
          const line = d3.line().defined((r) => r[field] != null).x((r) => x(r.m) + x.bandwidth() / 2).y((r) => y(r[field]));
          svg.append('path').datum(rows).attr('d', line).style('fill', 'none').style('stroke', col).attr('stroke-width', 2);
          svg.append('g').selectAll('circle').data(rows.filter((r) => r[field] != null)).join('circle')
            .attr('cx', (r) => x(r.m) + x.bandwidth() / 2).attr('cy', (r) => y(r[field])).attr('r', 4)
            .style('fill', col).style('stroke', 'var(--color-panel)').attr('stroke-width', 2).style('opacity', (r) => (r.m === 11 ? 0.4 : 1));
        }
        if (W >= 480) {
          svg.append('g').selectAll('text').data(rows.filter((r) => r[field] != null)).join('text').attr('class', 'r3-lbl')
            .attr('x', (r) => x(r.m) + x.bandwidth() / 2).attr('y', (r) => y(r[field]) - 6).attr('text-anchor', 'middle').text((r) => f(r[field]));
        }
        const tip = document.createElement('div'); tip.className = 'r3-tip'; tip.hidden = true; el.append(tip);
        svg.append('g').selectAll('rect').data(rows).join('rect')
          .attr('x', (r) => x(r.m) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b)
          .style('fill', 'transparent')
          .on('pointerenter pointermove', (ev, r) => {
            tip.hidden = false;
            tip.textContent = `${r.m}월 · ${kind === 'bar' ? '취급고 ' + fmt1(r[field]) + '백만원' + (r.m === 11 ? '(27일까지 입력분)' : '') : 'CTR ' + (r[field] == null ? '없음' : fmt2(r[field]) + '%')} · 캠페인 ${r.n}건`;
            const [px] = d3.pointer(ev, el);
            tip.style.left = Math.min(Math.max(0, px - tip.offsetWidth / 2), el.clientWidth - tip.offsetWidth) + 'px';
            tip.style.top = '0px';
          })
          .on('pointerleave', () => { tip.hidden = true; });
      });
    }
    monthChart('chartAmt', 'amtMil', 'bar', fmt1);
    monthChart('chartCtr', 'ctr', 'line', fmt2);
    
    function td(text, cls) { const c = document.createElement('td'); c.textContent = text; if (cls) c.className = cls; return c; }
    function chgCls(v) { return v == null || v === 0 ? 'r3-flat' : v > 0 ? 'r3-good' : 'r3-bad'; }
    function chgTd(v, f, unit) {
      const c = document.createElement('td');
      if (v == null) { c.textContent = '—'; return c; }
      const s = document.createElement('span'); s.className = 'r3-badge ' + chgCls(v); s.textContent = signed(v, f, unit);
      c.append(s); return c;
    }
    function barTd(text, v, max) {
      const c = td(text);
      if (v != null && max > 0 && v > 0) {
        const b = document.createElement('div'); b.className = 'r3-cellbar';
        b.style.width = Math.max(2, v / max * 100) + '%'; b.style.background = dash.colors[0];
        c.append(b);
      }
      return c;
    }
    function errRow(tb, n) { const tr = document.createElement('tr'); const c = td('불러오지 못했어요'); c.colSpan = n; tr.append(c); tb.append(tr); }
    
    draw('monthTable', (tb) => {
      const d = dash.data('monthly');
      tb.replaceChildren();
      if (d.status === 'error') { errRow(tb, 8); return; }
      if (d.status !== 'ok' || !d.data) return;
      const rows = d.data.filter((r) => r.grp === window.r3Grp);
      const aMax = d3.max(rows, (r) => r.amtMil) || 0;
      rows.forEach((r) => {
        const tr = document.createElement('tr');
        tr.setAttribute('data-key', encodeURIComponent(r.grp) + ',' + r.m);
        const mc = td(r.m === 11 ? '11월 (27일까지·입력 중)' : r.m + '월');
        tr.append(mc, barTd(fmt1(r.amtMil), r.amtMil, aMax), td(fmt1(r.prfMil)), td(fmt1(r.prfRate)), td(fmt2(r.ctr)), td(fmt0(r.db)), td(fmt0(r.n)), td(fmt0(r.brandsN)));
        if (r.m === 11) tr.className = 'r3-dim';
        if (r.m === 9) tr.style.borderTop = '2px solid var(--cds-chart-reference)';
        tb.append(tr);
      });
    });
    
    draw('catTable', (tb) => {
      const d = dash.data('catcmp');
      tb.replaceChildren();
      if (d.status === 'error') { errRow(tb, 12); return; }
      if (d.status !== 'ok' || !d.data) return;
      d.data.forEach((r) => {
        const tr = document.createElement('tr');
        tr.append(td(r.grp), td(fmt1(r.amtPre)), td(fmt1(r.amtPost)), chgTd(r.amtChg, fmt1, '%'),
          td(fmt1(r.prfPre)), td(fmt1(r.prfPost)), chgTd(r.prfChg, fmt1, '%'),
          td(fmt2(r.ctrPre)), td(fmt2(r.ctrPost)), chgTd(r.ctrChg, fmt2, '%p'), td(fmt0(r.dbPre)), td(fmt0(r.dbPost)));
        if (r.grp === '전체') tr.style.fontWeight = '600';
        if (r.grp === window.r3Grp && r.grp !== '전체') tr.style.background = 'color-mix(in srgb, var(--color-fg) 5%, transparent)';
        tb.append(tr);
      });
    });
    
    // 상품 구성: 개편 전/후 100% 막대 두 줄
    const MIX_GROUPS = ['문자', '실시간 발송', 'CPA', '기타'];
    const MIX_LABEL = { '문자': '문자(LMS·MMS·카톡·PUSH)', '실시간 발송': '실시간 발송', 'CPA': 'CPA', '기타': '기타(DA·CPS·퍼미션콜)' };
    dash.draw('mixLegend', (el) => legend(el, MIX_GROUPS.map((g, i) => [MIX_LABEL[g], dash.colors[i]])));
    draw('mixChart', (el) => {
      const d = dash.data('mix');
      el.replaceChildren();
      if (d.status === 'error') { el.textContent = '불러오지 못했어요.'; return; }
      if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
      const W = el.clientWidth || 320, labW = 56, rowH = 40, H = rowH * 2;
      const x = d3.scaleLinear().domain([0, 100]).range([labW, W]);
      const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', '개편 전후 상품별 취급고 비중');
      const tip = document.createElement('div'); tip.className = 'r3-tip'; tip.hidden = true; el.append(tip);
      ['개편 전', '개편 후'].forEach((p, i) => {
        const y = i * rowH + 6;
        svg.append('text').attr('class', 'r3-cat').attr('x', 0).attr('y', y + 16).text(p);
        let acc = 0;
        MIX_GROUPS.forEach((g, gi) => {
          const r = d.data.find((z) => z.grp === window.r3Grp && z.period === p && z.pg === g);
          const s = r ? r.share : 0;
          if (s <= 0) return;
          const x0 = x(acc), x1 = x(acc + s);
          svg.append('rect').attr('x', x0 + 1).attr('y', y).attr('width', Math.max(0, x1 - x0 - 2)).attr('height', 24).attr('rx', 3).style('fill', dash.colors[gi])
            .on('pointerenter pointermove', (ev) => {
              tip.hidden = false; tip.textContent = `${p} · ${MIX_LABEL[g]} ${fmt1(s)}% (월 ${fmt1(r.amtMil)}백만원)`;
              const [px, py] = d3.pointer(ev, el);
              tip.style.left = Math.min(Math.max(0, px - tip.offsetWidth / 2), el.clientWidth - tip.offsetWidth) + 'px';
              tip.style.top = Math.max(0, py - 34) + 'px';
            })
            .on('pointerleave', () => { tip.hidden = true; });
          if (x1 - x0 > 40) svg.append('text').attr('x', (x0 + x1) / 2).attr('y', y + 16).attr('text-anchor', 'middle')
            .style('fill', 'var(--color-bg)').style('font-size', 'var(--cds-font-size-caption)').style('pointer-events', 'none').text(Math.round(s) + '%');
          acc += s;
        });
      });
    });
    
    // 브랜드 들고 남
    function chips(name, test) {
      draw(name, (el) => {
        const rows = brandRows();
        el.replaceChildren();
        if (!rows) return;
        const list = rows.filter(test).sort((a, b) => b.total - a.total);
        if (!list.length) { const c = document.createElement('span'); c.className = 'r3-dim'; c.textContent = '없음'; el.append(c); return; }
        list.forEach((r) => {
          const c = document.createElement('span'); c.className = 'r3-chip';
          c.textContent = bname(r);
          c.title = r.key; el.append(c);
        });
      });
    }
    chips('newList', isNew); chips('stopList', isStop);
    draw('newCount', (el) => { const rows = brandRows(); el.textContent = rows ? rows.filter(isNew).length + '개' : '—'; });
    draw('stopCount', (el) => { const rows = brandRows(); el.textContent = rows ? rows.filter(isStop).length + '개' : '—'; });
    
    window.r3Open = window.r3Open || new Set();
    // 브랜드 행을 펼치면 보이는 월별 흐름
    function brandDetail(r) {
      const tr = document.createElement('tr'); tr.className = 'r3-detail';
      const c = document.createElement('td'); c.colSpan = 9; tr.append(c);
      const bm = dash.data('brandMonthly');
      if (bm.status !== 'ok' || !bm.data) { c.textContent = bm.status === 'error' ? '월별 흐름을 불러오지 못했어요.' : '—'; return tr; }
      const rows = bm.data.filter((x) => x.key === r.key);
      const info = document.createElement('p'); info.className = 'r3-note'; info.style.margin = '0 0 var(--cds-gap-sm)';
      info.textContent = '상품 구성(1~10월 취급고): ' + (rows[0] ? rows[0].mix : '—') + ' · 3본부 담당 ' + r.share3 + '%';
      const box = document.createElement('div'); box.className = 'r3-chart';
      box.setAttribute('data-source', 'brandMonthly'); box.setAttribute('data-field', 'amtM');
      const wrap = document.createElement('div'); wrap.className = 'r3-tablewrap';
      const t = document.createElement('table'); t.className = 'r3-mini';
      const head = document.createElement('tr'); head.append(document.createElement('th'));
      rows.forEach((x) => { const th = document.createElement('th'); th.textContent = x.m + '월' + (x.m === 11 ? '*' : ''); head.append(th); });
      const thead = document.createElement('thead'); thead.append(head); t.append(thead);
      const tbody = document.createElement('tbody');
      [['취급고(백만원)', (x) => fmt1(x.amtM)], ['문자 CTR %', (x) => fmt2(x.ctr)], ['DB등록수', (x) => fmt0(x.db)], ['캠페인 수', (x) => (x.n ? String(x.n) : '—')]].forEach(([label, f]) => {
        const row = document.createElement('tr'); const th = document.createElement('th'); th.textContent = label; row.append(th);
        rows.forEach((x) => {
          const d = td(f(x));
          if (x.m === 11) d.className = 'r3-dim';
          if (x.m === 9) d.style.borderLeft = '2px solid var(--cds-chart-reference)';
          row.append(d);
        });
        tbody.append(row);
      });
      t.append(tbody); wrap.append(t);
      const foot = document.createElement('p'); foot.className = 'r3-note'; foot.textContent = '점선 오른쪽이 개편 후 · 11월*은 27일까지 입력분';
      c.append(info, box, wrap, foot);
      // 그래프는 칸이 페이지에 붙은 뒤 너비를 재서 그림
      requestAnimationFrame(() => {
        if (!box.isConnected) return;
        const W = box.clientWidth || 320, H = 110, m = { t: 14, r: 6, b: 18, l: 6 };
        const x = d3.scaleBand().domain(rows.map((z) => z.m)).range([m.l, W - m.r]).padding(0.25);
        const y = d3.scaleLinear().domain([0, (d3.max(rows, (z) => z.amtM) || 1) * 1.2]).range([H - m.b, m.t]);
        const svg = d3.select(box).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role', 'img').attr('aria-label', r.brand + ' 월별 취급고');
        svg.append('g').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickFormat((v) => v + '월').tickSizeOuter(0));
        const cut = (x(8) + x.bandwidth() + x(9)) / 2;
        svg.append('line').attr('x1', cut).attr('x2', cut).attr('y1', 2).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
        svg.append('g').selectAll('rect').data(rows).join('rect')
          .attr('x', (z) => x(z.m)).attr('width', x.bandwidth()).attr('y', (z) => y(z.amtM)).attr('height', (z) => Math.max(0, y(0) - y(z.amtM)))
          .attr('rx', 2).style('fill', dash.colors[0]).style('opacity', (z) => (z.m === 11 ? 0.25 : z.m >= 9 ? 1 : 0.55));
        if (W >= 480) svg.append('g').selectAll('text').data(rows.filter((z) => z.amtM > 0)).join('text').attr('class', 'r3-lbl')
          .attr('x', (z) => x(z.m) + x.bandwidth() / 2).attr('y', (z) => y(z.amtM) - 3).attr('text-anchor', 'middle').text((z) => fmt1(z.amtM));
      });
      return tr;
    }
    
    draw('brandTable', (tb) => {
      const d = dash.data('brands');
      tb.replaceChildren();
      if (d.status === 'error') { errRow(tb, 9); return; }
      if (d.status !== 'ok' || !d.data) return;
      const groups = window.r3Grp === '전체' ? ['교육', '금융', '기타'] : [window.r3Grp];
      groups.forEach((g) => {
        const rows = d.data.filter((r) => r.grp === g);
        if (!rows.length) return;
        const h = document.createElement('tr'); const th = document.createElement('th');
        th.colSpan = 9; th.className = 'r3-grp'; th.textContent = `${g} · ${rows.length}개 브랜드`; h.append(th); tb.append(h);
        rows.forEach((r) => {
          const tr = document.createElement('tr');
          const open = window.r3Open.has(r.key);
          tr.className = 'r3-brow' + (open ? ' open' : '');
          tr.tabIndex = 0;
          tr.setAttribute('aria-expanded', open ? 'true' : 'false');
          tr.setAttribute('data-key', encodeURIComponent(r.key));
          const toggle = () => { if (window.r3Open.has(r.key)) window.r3Open.delete(r.key); else window.r3Open.add(r.key); dash.draw('brandTable'); };
          tr.onclick = toggle;
          tr.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } };
          let chgCell;
          if (r.amtChg != null) chgCell = chgTd(r.amtChg, fmt1, '%');
          else chgCell = td(r.nPre && !r.nPost ? '개편 후 없음' : (!r.nPre && r.nPost ? '개편 후 시작' : '—'), 'r3-dim');
          tr.append(td(r.key), td(fmt1(r.amtPreM)), td(fmt1(r.amtPostM)), chgCell,
            td(fmt2(r.ctrPre)), td(fmt2(r.ctrPost)), td(fmt0(r.dbPre)), td(fmt0(r.dbPost)), td(r.share3 + '%'));
          tb.append(tr);
          if (open) tb.append(brandDetail(r));
        });
      });
    });
  }

  async function r3Enter() {
    const root = r3Root();
    if (!root) return;
    if (!r3Data && !r3Loading) {
      r3Loading = true;
      root.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--text3);font-size:13px;">리포트를 불러오는 중…</div>';
      try {
        await Promise.all([r3LoadD3(), (async () => {
          // 고정 숫자라 바뀌지 않음 — 이 브라우저에 저장된 사본(캐시)이 있으면 서버를 기다리지 않고 바로 씀
          let doc = null;
          try { doc = await window._db.collection('reports').doc(R3_DOC).get({ source: 'cache' }); } catch (e) { doc = null; }
          if (!doc || !doc.exists) doc = await window._db.collection('reports').doc(R3_DOC).get();
          if (!doc.exists) throw new Error('리포트 데이터가 없습니다');
          r3Data = JSON.parse(doc.data().payload);
        })()]);
      } catch (e) {
        console.error('[report3]', e);
        root.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--red);font-size:13px;">리포트를 불러오지 못했어요. 새로고침해 주세요.</div>';
        r3Loading = false;
        return;
      }
      r3Loading = false;
      root.innerHTML = '';
      r3Built = false;
    }
    if (!r3Data) return;
    if (!r3Built) r3Build();
    requestAnimationFrame(r3DrawAll); // 화면이 보인 뒤 너비를 재서 그림
  }
  window.r3Enter = r3Enter;
  // 주소가 리포트면 d3를 바로 받기 시작(첫 진입 대기 줄이기)
  if (location.hash === '#report-3bonbu') r3LoadD3().catch(() => {});
  // 창 크기가 바뀌면 다시 그림(차트가 너비에 맞춰 그려짐)
  let _rt = null;
  window.addEventListener('resize', () => { clearTimeout(_rt); _rt = setTimeout(() => { if (r3Built && r3Root()?.classList.contains('active')) r3DrawAll(); }, 200); });
  // 새로고침하면 화면이 이 파일보다 먼저 열릴 수 있음 — 로드 끝에 한 번 더
  if (r3Root()?.classList.contains('active')) r3Enter();
})();

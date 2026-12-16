/* ──────────────────────────────────────────────────────────────────────────
 * AI 데이터 질의 챗봇 (클라) — 설계: AI_QUERY_CHATBOT.md
 *
 * A안: 도구 실행(집계)은 여기(클라)서 기존 함수(_stlAmt·_campKpiMonth·_campTurnover 등)로 하고,
 *      Claude 왕복만 Cloud Functions(aiQuery)에 위임한다. 에이전트 루프(tool_use→실행→재호출)도 여기서.
 *
 * ⚠️ 가드레일: 도구는 DATA(캠페인)만 읽는다. USERS/userAuth(평문 pw 등)는 절대 안 건드린다.
 *    출력은 화이트리스트(아래 각 executor가 고른 필드)만 반환 — 민감필드 유출 불가.
 * ────────────────────────────────────────────────────────────────────────── */

// ── 상태 ──
let _aiMessages = [];                 // Anthropic 포맷 대화(사용자/어시스턴트/도구결과)
let _aiConvId = _aiNewConvId();
let _aiTurn = 0;
let _aiBusy = false;
let _aiLastTables = [];               // 이번 질문에서 집계 도구가 만든 표(엑셀로 받기용, 2026-12-03)
const _aiTableStore = [];             // 화면에 그린 표들(버튼 번호 → 행)
let _aiAutoTried = false;             // 최초 로그인 1회 자동 열기 시도 여부(세션 내)
const _AI_WINDOW_TURNS = 5;           // 슬라이딩 윈도우: 최근 N개 사용자 텍스트 턴만 유지

function _aiNewConvId() { return 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6); }

// ── 공통 필터 (queryCampaigns / listCampaigns 공유) ──
// 기존 KPI 화면과 동일한 규칙: 삭제 제외, 월=_campKpiMonth(CPA만 정산월), 본부/팀=_kpiOpsMatch.
function _aiCampMonthMatch(c, a) {
  const m = _campKpiMonth(c); // 'YYYY-MM'
  if (a.month) return m === a.month;
  if (Array.isArray(a.monthRange) && a.monthRange.length === 2) return m >= a.monthRange[0] && m <= a.monthRange[1];
  if (a.year) return m.startsWith(a.year);
  return true;
}
// 이름 느슨하게 비교(2026-12-03): 'TMAP'↔'Tmap', '헬로 100'↔'헬로100', '주식회사 키즈노트'↔'키즈노트'
function _aiLoose(v) { return String(v || '').replace(/주식회사|\(주\)|㈜|\s/g, '').toLowerCase(); }
function _aiNameHit(name, want) { const a = _aiLoose(name), b = _aiLoose(want); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); }
function _aiFilterCampaigns(a) {
  a = a || {};
  const mediaList = Array.isArray(a.mediaList) ? a.mediaList.filter(Boolean) : null;
  return DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!_aiCampMonthMatch(c, a)) return false;
    if (a.product && c.product !== a.product) return false;
    if (a.media && !_aiNameHit(c.media, a.media)) return false;
    if (mediaList && mediaList.length && !mediaList.some(m => _aiNameHit(c.media, m))) return false;
    if (a.mediaCategory && _aiMediaCat(c.media) !== a.mediaCategory) return false;
    if (a.advertiser && (c.seller || c.adv) !== a.advertiser) return false;
    if (a.brand && c.content !== a.brand) return false;
    if (a.category && (_getCat(c) || '') !== a.category) return false; // 광고 카테고리(브랜드 업종)
    if (a.manager && c.ops !== a.manager) return false;
    if (a.status && c.status !== a.status) return false;
    if (a.bonbu || a.team) {
      const u = USERS.find(x => x.name === (c.ops || ''));
      if (!_kpiOpsMatch(u, a.bonbu, a.team)) return false;
    }
    if (a.perfEntered != null) {
      if (!!_stlPerfEntered(c) !== !!a.perfEntered) return false;
    }
    return true;
  });
}
function _aiTeamLabel(c) {
  const u = USERS.find(x => x.name === (c.ops || ''));
  return u ? `${u.bonbu || '?'} ${_kpiTeamOf(u)}` : '(소속미상)';
}
// 캠페인의 매체 구분(멤버십/통신사/카드사/버티컬) — MEDIA_DATA에서 매체명으로 조회. 미등록/미태깅은 null.
function _aiMediaCat(name) {
  const m = (typeof MEDIA_DATA !== 'undefined' ? MEDIA_DATA : []).find(x => x.company === name);
  return (m && m.category) ? m.category : null;
}

// ── 도구 ①: queryCampaigns (집계) ──
function _aiToolQueryCampaigns(a) {
  a = a || {};
  const camps = _aiFilterCampaigns(a);
  const groupBy = a.groupBy || 'none';
  const KEYS = {
    team: _aiTeamLabel,
    month: c => _campKpiMonth(c),
    advertiser: c => (c.seller || c.adv || '(미지정)'),
    media: c => (c.media || '(미지정)'),
    mediaCategory: c => (_aiMediaCat(c.media) || '(미지정)'),
    category: c => (_getCat(c) || '(미지정)'),
    product: c => (c.product || '(미지정)'),
    none: () => '전체',
  };
  // 여러 기준으로 동시에 나누기(2026-12-03): groupBy 다음에 thenBy(최대 2개) — 예: 월 × 카테고리 × 광고주
  const dims = [groupBy, ...(Array.isArray(a.thenBy) ? a.thenBy : [])].filter((d, i, arr) => d !== 'none' && KEYS[d] && arr.indexOf(d) === i).slice(0, 3);
  const keyFn = dims.length ? (c => dims.map(d => KEYS[d](c)).join(' | ')) : (() => '전체');

  // 성과(발송·클릭·전환)는 상품군별로 따로 집계 — 성과분석 '매체 추천' 탭과 같은 규칙(2026-11-19).
  //  · 상품마다 발송 칸 뜻이 달라(CPA는 c.actual=노출수, DA는 daImp) 섞어 더하면 CTR이 무의미해짐
  //  · 비율은 분자·분모가 둘 다 입력된 캠페인끼리만(미입력을 0으로 섞으면 CTR·전환율↓, CPA↑로 왜곡)
  const blankPerf = () => ({ n: 0, sent: 0, clicks: 0, conversions: 0, ctrSent: 0, ctrClicks: 0, cvClicks: 0, cvConv: 0, cpaTurn: 0, cpaConv: 0 });
  const PERF_KEYS = ['n', 'sent', 'clicks', 'conversions', 'ctrSent', 'ctrClicks', 'cvClicks', 'cvConv', 'cpaTurn', 'cpaConv'];
  const groups = {};
  const blank = g => ({ group: g, count: 0, turnover: 0, agencyFee: 0, netSales: 0, cost: 0, margin: 0, perf: {} });
  camps.forEach(c => {
    const k = keyFn(c);
    const g = groups[k] || (groups[k] = blank(k));
    const amt = _stlAmt(c);
    const turn = _campTurnover(c);
    g.count++;
    g.turnover += turn;
    g.agencyFee += amt.agFee || 0;
    g.netSales += _campNetSales(c);
    g.cost += amt.buyAmt || 0;
    g.margin += amt.prf || 0;
    const pc = _aiPcPerf(c);
    if (pc && (pc.매체유입 != null || pc.동의건 != null)) {   // 퍼미션콜: 매체유입·동의건 따로 합산(12-16)
      const q = g.pc || (g.pc = { n: 0, inflow: 0, agree: 0, rInflow: 0, rAgree: 0 });
      q.n++; q.inflow += pc.매체유입 || 0; q.agree += pc.동의건 || 0;
      if (pc.매체유입 > 0 && pc.동의건 != null) { q.rInflow += pc.매체유입; q.rAgree += pc.동의건; }
    }
    const pg = _aiPerfGroup(c);
    if (!pg) return;                                    // CPS·퍼미션콜: 발송·클릭·전환 지표 없음
    const pm = _perfMetrics(c);
    if (pm.reach == null && pm.clicks == null && pm.conv == null) return;   // 성과 미입력
    const p = g.perf[pg] || (g.perf[pg] = blankPerf());
    p.n++;
    if (pm.reach  != null) p.sent        += pm.reach;
    if (pm.clicks != null) p.clicks      += pm.clicks;
    if (pm.conv   != null) p.conversions += pm.conv;
    if (pm.reach > 0 && pm.clicks != null) { p.ctrSent += pm.reach; p.ctrClicks += pm.clicks; }
    if (pm.clicks > 0 && pm.conv  != null) { p.cvClicks += pm.clicks; p.cvConv    += pm.conv; }   // 전환율=클릭 대비(12-14 통일)
    if (pm.conv != null)                   { p.cpaTurn += turn;     p.cpaConv   += pm.conv; }
  });
  const finishPerf = p => ({
    sent: p.sent, clicks: p.clicks, conversions: p.conversions,
    ctr:      p.ctrSent > 0 ? +(p.ctrClicks / p.ctrSent * 100).toFixed(2) : null, // CTR=클릭÷발송
    convRate: p.cvClicks > 0 ? +(p.cvConv / p.cvClicks * 100).toFixed(2)    : null, // 전환율=전환÷클릭(12-14, 성과분석과 같은 클릭 대비)
    cpa:      p.cpaConv > 0 ? Math.round(p.cpaTurn / p.cpaConv)             : null, // CPA=취급고÷전환
    성과입력건수: p.n,
  });
  const finish = g => {
    const out = {
      group: g.group, count: g.count,
      turnover: Math.round(g.turnover), agencyFee: Math.round(g.agencyFee),
      netSales: Math.round(g.netSales), cost: Math.round(g.cost), margin: Math.round(g.margin),
      marginRate: g.turnover > 0 ? +(g.margin / g.turnover * 100).toFixed(1) : 0,
    };
    if (g.pc) out.퍼미션콜성과 = { 매체유입: g.pc.inflow, 동의건: g.pc.agree, 동의율: g.pc.rInflow > 0 ? +(g.pc.rAgree / g.pc.rInflow * 100).toFixed(1) : null, 입력건수: g.pc.n };
    const pgs = Object.keys(g.perf);
    if (pgs.length === 1) Object.assign(out, { 성과기준: pgs[0] }, finishPerf(g.perf[pgs[0]]));   // 상품군 하나면 바로 표시
    else if (pgs.length > 1) out.상품군별성과 = Object.fromEntries(pgs.map(k => [k, finishPerf(g.perf[k])])); // 섞이면 합치지 않고 나눠서
    return out;
  };
  const DIM_LABEL = { team: '팀', month: '월', advertiser: '광고주', media: '매체', mediaCategory: '매체구분', category: '카테고리', product: '상품' };
  let rows = Object.values(groups).map(finish);
  if (dims.length > 1) {
    // 기준별 칸으로 풀어 줌 + 월이 있으면 월 순, 그다음 취급고 큰 순
    rows.forEach(r => { const parts = String(r.group).split(' | '); dims.forEach((d, i) => { r[DIM_LABEL[d]] = parts[i]; }); });
    rows.sort((x, y) => (dims[0] === 'month' ? String(x.group).localeCompare(String(y.group)) : 0) || y.turnover - x.turnover);
  }
  const ROW_CAP = 400, rowTotal = rows.length;
  if (rows.length > ROW_CAP) rows = rows.slice(0, ROW_CAP);
  // 월 평균(2026-12-08, 사용자 결정) — 챗봇이 합계를 직접 나누지 않게 도구가 계산. 월로만 나눈 집계일 때.
  //  · 기본: 집행이 있었던 달만으로 나눔(중간에 시작한 상품을 0원 달로 깎지 않게) — 몇 달인지 함께
  //  · 기간 안에 0원 달이 있으면 '기간 전체로 나눈 값'도 같이(연간 계획용)
  //  · 이번 달(진행 중)·미래 달은 평균에서 뺌
  let monthAvg = null;
  if (dims.length === 1 && dims[0] === 'month') {
    const nowYm = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7);
    const all = Object.values(groups).filter(g => /^\d{4}-\d{2}$/.test(g.group));
    const exec = all.filter(g => g.group < nowYm && g.count > 0).sort((x, y) => x.group.localeCompare(y.group));
    const live = all.filter(g => g.group >= nowYm).map(g => g.group).sort();
    if (exec.length) {
      const sum = k => exec.reduce((s, g) => s + g[k], 0);
      const per = (k, n) => Math.round(sum(k) / n);
      const ymAdd = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
      const span = (f, t) => (+t.slice(0, 4) - +f.slice(0, 4)) * 12 + (+t.slice(5, 7) - +f.slice(5, 7)) + 1;
      let from = exec[0].group, to = exec[exec.length - 1].group;
      if (Array.isArray(a.monthRange) && a.monthRange.length === 2) [from, to] = a.monthRange;
      else if (a.year) { from = `${a.year}-01`; to = `${a.year}-12`; }
      const lastDone = ymAdd(nowYm, -1);
      if (to > lastDone) to = lastDone;
      const spanN = from <= to ? span(from, to) : exec.length;
      monthAvg = {
        기준: '집행이 있었던 달만', 기준월수: exec.length, 집행월: exec.map(g => g.group),
        취급고: per('turnover', exec.length), 대행료: per('agencyFee', exec.length), 매출: per('netSales', exec.length),
        매입: per('cost', exec.length), 매출이익: per('margin', exec.length), 건수: +(sum('count') / exec.length).toFixed(1),
        ...(spanN > exec.length ? { 기간전체: { 기간: `${from}~${to}`, 월수: spanN, 취급고: per('turnover', spanN), 매출: per('netSales', spanN), 매출이익: per('margin', spanN), 건수: +(sum('count') / spanN).toFixed(1) } } : {}),
        ...(live.length ? { 제외: `${live.join(', ')}은(는) 진행 중이거나 아직 오지 않은 달이라 평균에서 뺌` } : {}),
        안내: '평균을 물으면 이 값만 쓴다(직접 나누지 말 것). 첫 문장에 "집행이 있었던 N개월 기준"을 밝히고, 기간전체가 있으면 "기간 전체 M개월로 나누면 ○○원"을 한 줄, 제외가 있으면 그것도 밝힌다.',
      };
    }
  }
  _aiLastTables.push({ title: dims.map(d => DIM_LABEL[d]).join('×') || '합계', dims: dims.map(d => DIM_LABEL[d]), rows: dims.length ? rows : [finish(Object.values(groups)[0] || blank('전체'))], monthAvg });
  // 합계
  const tot = blank('합계');
  Object.values(groups).forEach(g => {
    ['count', 'turnover', 'agencyFee', 'netSales', 'cost', 'margin'].forEach(k => tot[k] += g[k]);
    Object.entries(g.perf).forEach(([pg, p]) => { const t = tot.perf[pg] || (tot.perf[pg] = blankPerf()); PERF_KEYS.forEach(k => t[k] += p[k]); });
    if (g.pc) { const t = tot.pc || (tot.pc = { n: 0, inflow: 0, agree: 0, rInflow: 0, rAgree: 0 }); Object.keys(t).forEach(k => t[k] += g.pc[k]); }
  });
  return {
    groupBy, thenBy: dims.slice(1), rows: groupBy === 'none' ? undefined : rows, total: finish(tot),
    ...(monthAvg ? { 월평균: monthAvg, 그래프: '이 월별 결과는 답변 아래 [📈 그래프로 보기] 버튼으로 막대·선 그래프로 볼 수 있다. 그래프를 원하면 버튼을 안내.' } : {}),
    ...(rowTotal > ROW_CAP ? { 잘림: `행이 ${rowTotal}개라 취급고 큰 순 ${ROW_CAP}개만 담음. 답변 아래 엑셀 버튼으로 받을 수 있는 것도 이 ${ROW_CAP}개` } : {}),
    엑셀: '이 집계 결과는 답변 아래 [📥 엑셀로 받기] 버튼으로 사용자가 바로 받을 수 있다. 엑셀을 원하면 표를 길게 다시 쓰지 말고 핵심만 요약하고 버튼 안내.',
    참고: '취급고=실청구액(VAT별도), 매출=취급고−대행료, 마진=매출이익(대시보드 KPI 용어 "매출이익"으로 부를 것), 마진율=이익율. 금액 원. ' +
      '성과(발송·클릭·전환·CTR·전환율·CPA)는 상품군(문자/DA·IPTV/CPA)별로만 집계한다 — 상품군 하나면 그 행에 바로(성과기준=상품군), 여러 개가 섞이면 상품군별성과에 나눠 담았으니 서로 더하거나 평균내지 말 것. ' +
      '발송=문자는 실발송, DA·IPTV·CPA는 노출. 전환=DB등록(문자·CPA)/전환(DA). CTR=클릭÷발송, 전환율=전환÷클릭(클릭 대비), CPA=취급고÷전환이며 각 비율은 두 값이 모두 입력된 캠페인끼리만 계산(미입력 제외). CPS는 성과지표 없음. 퍼미션콜은 발송·클릭·전환 대신 매체유입·동의건이 성과(퍼미션콜성과: 매체유입·동의건·동의율=동의÷매체유입) — 다른 상품의 전환과 더하지 말 것. 성과 미입력 건은 금액 0.',
  };
}
// 퍼미션콜 성과(2026-12-16) — 발송·클릭·전환이 아니라 매체유입(pcInflow)·동의건(pcAgree)이 성과다(캠페인 상세 화면과 같은 계산).
// 예전엔 도구에 이 칸이 없어서 챗봇이 '퍼미션콜은 DB(전환)가 입력돼 있지 않다'고 잘못 답했음(C-2026-2371 매체유입 1,218 입력돼 있었음).
function _aiPcPerf(c) {
  if (c.product !== '퍼미션콜') return null;
  const num = v => (v == null || v === '') ? null : +v;
  const inflow = num(c.pcInflow), agree = num(c.pcAgree);
  return {
    매체유입: inflow, 동의건: agree,
    동의율: (inflow > 0 && agree != null) ? +(agree / inflow * 100).toFixed(1) : null, // 동의÷매체유입(%) — 정산 퍼미션콜 탭 CVR
    광고주단가: num(c.pcAdvUnit), OHC비용: num(c.pcOhcCost), DNU단가: num(c.pcDnuUnit),
  };
}
// 성과 상품군 — 성과분석 매체 추천 탭과 같은 구분. CPS·퍼미션콜은 발송·클릭·전환 지표가 없어 null(퍼미션콜은 _aiPcPerf로 따로)
function _aiPerfGroup(c) {
  if (c.product === 'DA' || c.product === 'IPTV') return 'DA·IPTV';
  if (c.product === 'CPA') return 'CPA';
  if (c.product === 'CPS' || c.product === '퍼미션콜') return null;
  return _mlyIsSend(c) ? '문자' : null;
}

// ── 도구 ②: listCampaigns (명단) ──
// 캠페인에 연결된 세금계산서(묶음번호·발행상태) — 광고주(매출)/매체(매입·수수료) 따로(2026-12-03)
function _aiCampTax(c) {
  const all = (typeof TAX_DATA !== 'undefined' ? TAX_DATA : []);
  // 수정발행: 전액 취소(마이너스로 0)된 묶음은 '없음'으로, 플러스(새 최종금액)로 대체된 원본은 수정발행 번호를 붙여 '있음'으로
  // (예전엔 대체된 원본을 통째로 빼서 — 수정발행은 캠페인 연결이 없어 — 발행한 캠페인이 '미발행'으로 보였음, 2026-12-04)
  const ci = (typeof _taxCorrIndex === 'function') ? _taxCorrIndex() : null;
  const out = { 광고주: [], 매체: [] };
  const seen = new Set();
  all.forEach(t => {
    if (t.campaignId !== c.id) return;
    const g = t.groupId != null ? t.groupId : t.id;
    if (ci && ci.cancelled(g)) return;
    const kind = t.taxType === 'media' ? '매체' : '광고주';
    const key = kind + g; if (seen.has(key)) return; seen.add(key);
    let last = g; if (ci) { const s = new Set([g]); while (ci.next.has(last) && !s.has(ci.next.get(last))) { last = ci.next.get(last); s.add(last); } }
    out[kind].push(`T${g} ${t.company || ''} ${t.taxStatus === '완료' ? '발행완료' : '등록·미발행'}${last !== g ? ` (수정발행 T${last})` : ''}`);
  });
  return out;
}
function _aiToolListCampaigns(a) {
  a = a || {};
  const withTax = !!(a.withTax || a.taxMissing);
  const limit = Math.min(Math.max(+a.limit || (withTax ? 100 : 20), 1), withTax ? 200 : 50);
  let camps = _aiFilterCampaigns(a).slice().sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const taxOf = new Map();
  if (withTax) camps.forEach(c => taxOf.set(c.id, _aiCampTax(c)));
  if (a.taxMissing) camps = camps.filter(c => !taxOf.get(c.id)[a.taxMissing === '매체' ? '매체' : '광고주'].length);
  const rows = camps.slice(0, limit).map(c => { const pm = _perfMetrics(c); const r = {
    id: c.id, 캠페인: _cName(c), 상품: c.product, 발송일시: c.date || null, 종료일: c.dateEnd || null,
    담당: c.ops || null, 광고주: c.seller || c.adv || null, 브랜드: c.content || null, 매체: c.media || null, 매체구분: _aiMediaCat(c.media), 카테고리: _getCat(c) || null,
    상태: c.status || null, 취급고: Math.round(_campTurnover(c)), 성과입력: _stlPerfEntered(c),
    발송노출: pm.reach ?? null, 클릭: pm.clicks ?? null, CTR: pm.ctr ?? null, 전환: pm.conv ?? null,
  }; const pc = _aiPcPerf(c); if (pc) r.퍼미션콜성과 = pc; if (withTax) r.세금계산서 = taxOf.get(c.id); return r; });
  return { total: camps.length, shown: rows.length, rows,
    ...(rows.length < camps.length ? { 잘림: `조건에 맞는 ${camps.length}건 중 ${rows.length}건만 담음 — 나머지를 보지 않고 '없다'고 단정하지 말 것(조건을 좁히거나 limit을 늘려 다시 조회)` } : {}),
    ...(withTax ? { 세금계산서_참고: '세금계산서.광고주=매출(발행) 계산서, 세금계산서.매체=매체 쪽 계산서(매입·대행수수료 청구). 빈 배열이면 이 캠페인에 연결된 계산서가 없음. "등록·미발행"은 등록만 되고 아직 발행 전' } : {}) };
}

// ── 도구 ③: getCampaign (단건 상세 + 발송문구/추출링크) ──
function _aiToolGetCampaign(a) {
  a = a || {};
  let c = null;
  if (a.campaignId) c = DATA.find(x => x.id === a.campaignId && x.status !== '삭제');
  if (!c) {
    const cand = DATA.filter(x => x.status !== '삭제'
      && (!a.advertiser || (x.seller || x.adv) === a.advertiser)
      && (!a.date || x.date === a.date)
      && (!a.brand || x.content === a.brand)
      && (!a.media || x.media === a.media)
      && (!a.product || x.product === a.product));
    if (cand.length === 1) c = cand[0];
    else if (cand.length > 1) return { 복수건: cand.length, 후보: cand.slice(0, 10).map(x => ({ id: x.id, 캠페인: _cName(x), 발송일: x.date, 매체: x.media, 담당: x.ops })) };
    else return { 없음: true, 안내: '조건에 맞는 캠페인을 못 찾음' };
  }
  const amt = _stlAmt(c);
  const pm = _perfMetrics(c);
  const msg = c.msgFinal || c.msg || '';
  const links = msg.match(/https?:\/\/[^\s"'<>]+/g) || [];
  // 토큰 절감: 링크는 이미 추출링크로 따로 주므로, 긴 발송문구는 1000자에서 자른다(대개 그 안에 다 들어감)
  const msgOut = msg.length > 1000 ? msg.slice(0, 1000) + '…(이하 생략)' : msg;
  return {
    id: c.id, 캠페인: _cName(c), 상품: c.product, 발송일시: c.date || null, 종료일: c.dateEnd || null,
    담당: c.ops || null, 광고주: c.seller || c.adv || null, 브랜드: c.content || null, 매체: c.media || null, 카테고리: _getCat(c) || null,
    상태: c.status || null,
    발송노출: pm.reach ?? null, 클릭: pm.clicks ?? null, CTR: pm.ctr ?? null, 전환: pm.conv ?? null,
    ...(c.product === '퍼미션콜' ? { 퍼미션콜성과: _aiPcPerf(c), 퍼미션콜_참고: '퍼미션콜은 발송·클릭·전환 대신 매체유입·동의건이 성과. 취급고=광고주단가×동의건' } : {}),
    타겟조건: c.target || null,
    취급고: Math.round(_campTurnover(c)), 대행료: Math.round(amt.agFee || 0), 매출: Math.round(_campNetSales(c)), 마진: Math.round(amt.prf || 0),
    성과입력완료: _stlPerfEntered(c),
    발송문구: msgOut || null, 추출링크: links,
  };
}

// ── 도구 ④: summarizeProjectLogs (프로젝트일지 조회·요약) ──
// 일지(projectLogs)는 PL_LOGS 구독이 '프로젝트일지 화면'을 열어야 시작되므로, 챗봇을 다른 화면에서
// 열었을 때 PL_LOGS가 비어있을 수 있다. 그래서 메모리 배열에 기대지 않고 Firestore에서 날짜 범위로
// 직접 .get() 한다(요청 날짜만 읽어 가벼움). 비동기라 _aiRun 루프가 await로 실행한다.
async function _aiToolSummarizeProjectLogs(a) {
  a = a || {};
  if (!window._db) return { error: '데이터 연결이 안 돼 있어요.' };
  // 기본 '오늘'은 사용자 로컬(KST) 기준 — 일지 logDate(작성폼이 로컬 날짜로 찍음)와 맞춘다.
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hasDate = !!(a.date || (Array.isArray(a.dateRange) && a.dateRange.length === 2));
  // 브랜드/키워드로 찾을 땐 날짜가 없으면 전체 기간을 본다(안 그러면 오늘치만 봐서 과거 일지가 다 누락됨)
  const wide = !hasDate && !!(a.brand || a.keyword);
  let start, end;
  if (Array.isArray(a.dateRange) && a.dateRange.length === 2) { start = a.dateRange[0]; end = a.dateRange[1]; }
  else if (a.date) { start = end = a.date; }
  else { start = end = today; }
  if (start > end) { const t = start; start = end; end = t; }
  let snap;
  try {
    let q = window._db.collection('projectLogs');
    if (!wide) q = q.where('logDate', '>=', start).where('logDate', '<=', end);
    snap = await q.get();
  } catch (e) { return { error: String(e?.message || e) }; }
  let logs = snap.docs.map(x => x.data());
  if (a.bonbu) logs = logs.filter(l => (l.bonbu || '') === a.bonbu);
  if (a.team) logs = logs.filter(l => (l.dept || '') === a.team);
  if (a.writer) logs = logs.filter(l => (l.writer || '') === a.writer);
  if (a.advertiser) logs = logs.filter(l => (l.seller || '') === a.advertiser);
  if (a.brand) logs = logs.filter(l => (l.content || '') === a.brand);
  if (a.keyword) {
    const kw = String(a.keyword).toLowerCase();
    logs = logs.filter(l => {
      const body = (l.detail || []).map(x => (x.label || '') + ' ' + (x.text || '')).join(' ');
      const hay = [l.content, l.seller, l.summary, l.media, l.writer, body].map(x => String(x || '')).join(' ').toLowerCase();
      return hay.includes(kw);
    });
  }
  if (a.logType) logs = logs.filter(l => (l.logType || '') === a.logType);
  if (a.scope) logs = logs.filter(l => (l.scope || '') === a.scope);
  // 최신순(내림차순) — 잘릴 때 오래된 것이 아니라 최신 일지가 남도록
  logs.sort((x, y) => (y.logDate || '').localeCompare(x.logDate || '') || (y.createdAt || '').localeCompare(x.createdAt || ''));
  const total = logs.length;
  const limit = Math.min(Math.max(+a.limit || 100, 1), 300);
  const rows = logs.slice(0, limit).map(l => {
    const body = (l.detail || []).filter(x => (x.text || '').trim())
      .map(x => (x.label ? x.label + ': ' : '') + x.text.trim()).join(' / ');
    return {
      일자: l.logDate || null, 작성자: l.writer || null, 본부: l.bonbu || null, 팀: l.dept || null,
      구분: l.logType || null, 분류: l.scope || null,
      광고주: l.seller || null, 브랜드: l.content || null, 매체: l.media || null,
      제목: l.summary || null, 진척률: l.progress == null ? null : l.progress,
      내용: body ? (body.length > 300 ? body.slice(0, 300) + '…' : body) : null,
      공동작업자: (l.collaborators || []).map(c => c.name).filter(Boolean),
    };
  });
  return { 기간: wide ? '전체기간' : (start === end ? start : `${start}~${end}`), 총건수: total, shown: rows.length, rows };
}

// ── 도구 ⑤: searchCampaignTargets (타겟조건 문구 검색 — '재료'만 제공, 판단은 AI) ──
// "자녀연생 타겟 가능한 매체" 류 질문용. 매체의 타겟팅 '지원' 정보는 DB에 없으므로, 과거 캠페인의
// 타겟조건(c.target/dtarget) 글자를 긁어와 AI가 해석하게 한다. 이 도구는 판정하지 않고 재료만 준다:
//   - keyword 주면 그 글자 포함 캠페인, 없으면 preset으로 연령/자녀 관련 패턴을 가진 캠페인을 모은다.
//   - 각 캠페인의 타겟조건 문구·카테고리·등록연월일·매체를 그대로 돌려줘, AI가 '등록연월일 기준 나이환산 +
//     단서 있을 때만 자녀/본인 판정 + 추정 꼬리표' 규칙(프롬프트)으로 해석하게 한다.
// 연령/자녀 추정 패턴(preset 'ageChild'): 'NN년생', 'N세', 연령/나이/자녀/아이/초등~고등/유아/키즈/학부모 등.
const _AI_AGE_CHILD_RE = /\d{2,4}\s*년\s*생|\d{1,2}\s*세|연령|나이|자녀|아이|우리\s*아이|초등|중등|중학|고등|유아|영유아|미취학|키즈|학부모|엄마|아빠/;
function _aiToolSearchCampaignTargets(a) {
  a = a || {};
  const kw = (a.keyword || '').trim();
  const camps = DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!_aiCampMonthMatch(c, a)) return false;
    if (a.media && c.media !== a.media) return false;
    if (a.mediaCategory && _aiMediaCat(c.media) !== a.mediaCategory) return false;
    if (a.advertiser && (c.seller || c.adv) !== a.advertiser) return false;
    if (a.brand && c.content !== a.brand) return false;
    if (a.cat && (c.cat || '') !== a.cat) return false;
    if (a.product && c.product !== a.product) return false;
    if (a.bonbu || a.team) { const u = USERS.find(x => x.name === (c.ops || '')); if (!_kpiOpsMatch(u, a.bonbu, a.team)) return false; }
    const hay = [c.target, c.dtarget, c.promo].filter(Boolean).join(' ');
    if (kw) return hay.includes(kw);
    if (a.preset === 'all') return true;
    return _AI_AGE_CHILD_RE.test(hay); // 기본: 연령/자녀 관련 패턴
  });
  const limit = Math.min(Math.max(+a.limit || 40, 1), 100);
  const sorted = camps.slice().sort((x, y) => (y.date || y.regDate || '').localeCompare(x.date || x.regDate || ''));
  const rows = sorted.slice(0, limit).map(c => ({
    id: c.id, 캠페인: _cName(c), 상품: c.product || null, 카테고리: c.cat || null,
    등록연월일: c.regDate || null, 집행일: c.date || null,
    광고주: c.seller || c.adv || null, 브랜드: c.content || null, 매체: c.media || null, 매체구분: _aiMediaCat(c.media),
    타겟조건: c.target || null, DA타겟: c.dtarget || null,
  }));
  // 매체별 집계 — '매칭된 전체'를 담고(상위 40행에 안 들어간 매체도 포함), 각 매체의 예시 타겟문구를
  // 최대 3개까지 붙인다. 그래서 "어떤 매체가 되나"를 건수+예시로 빠짐없이 답할 수 있다(40행 캡과 무관).
  const byMedia = {};
  camps.forEach(c => {
    const m = c.media || '(미지정)';
    const g = byMedia[m] || (byMedia[m] = { 매체: m, 구분: _aiMediaCat(c.media), 건수: 0, 예시타겟: [] });
    g.건수++;
    const t = (c.target || c.dtarget || '').trim();
    if (t && g.예시타겟.length < 3 && !g.예시타겟.includes(t)) g.예시타겟.push(t);
  });
  const mediaCounts = Object.values(byMedia).sort((x, y) => y.건수 - x.건수);
  const byCat = {};
  camps.forEach(c => { const k = _aiMediaCat(c.media) || '(미지정)'; byCat[k] = (byCat[k] || 0) + 1; });
  const catCounts = Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([구분, 건수]) => ({ 구분, 건수 }));
  return {
    총건수: camps.length, 매체수: mediaCounts.length, shown: rows.length,
    구분별_건수: catCounts, 매체별: mediaCounts, rows,
    참고: '매체별은 매칭된 전체 매체를 담았다(각 매체의 예시타겟 포함) — "어떤 매체가 되나"는 이걸로 빠짐없이 답할 것. rows는 상위 일부 상세 예시일 뿐. 매체의 타겟팅 "지원" 여부가 아니라 "과거 그 타겟으로 실제 집행한 이력"이다(=그 타겟팅이 실제로 됐다는 사실). 나이 환산은 등록연월일 기준.',
  };
}

// ── 도구 ⑥: listMedia (매체 명부 — 매체관리/MEDIA_DATA 직접 조회) ──
// 다른 도구는 전부 캠페인(DATA) 기반이라 '캠페인이 있는 매체'만 보인다. 이건 등록된 매체 자체를
// 캠페인 유무와 무관하게 읽어, 구분별 개수·목록·활성여부를 돌려준다. "버티컬 매체 몇 개" 류 전용.
function _aiToolListMedia(a) {
  a = a || {};
  const all = (typeof MEDIA_DATA !== 'undefined' ? MEDIA_DATA : []);
  const list = all.filter(m => {
    if (a.type && (m.type || '매체사') !== a.type) return false;
    if (a.category && (m.category || '') !== a.category) return false;
    if (a.activeOnly && m.active === false) return false;
    if (a.q) { const q = String(a.q).toLowerCase(); if (!((m.company || '') + ' ' + (m.invoiceTo || '')).toLowerCase().includes(q)) return false; }
    return true;
  });
  const byCat = {};
  list.forEach(m => { const k = m.category || '(미지정)'; byCat[k] = (byCat[k] || 0) + 1; });
  const catCounts = Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([구분, 개수]) => ({ 구분, 개수 }));
  if (a.groupByCategory) return { 총매체수: list.length, 구분별_개수: catCounts };
  const limit = Math.min(Math.max(+a.limit || 100, 1), 300);
  const rows = list.slice(0, limit).map(m => ({
    매체: m.company || null, 구분: m.category || null, 유형: m.type || '매체사',
    활성: m.active !== false, 단가: m.unit || null, 매입처: m.invoiceTo || null,
  }));
  return { 총매체수: list.length, 구분별_개수: catCounts, shown: rows.length, rows };
}

// 매출처/광고주 명부 조회 (SELLER_DATA = 광고주/대행사/랩사)
function _aiToolListSellers(a) {
  a = a || {};
  const all = (typeof SELLER_DATA !== 'undefined' ? SELLER_DATA : []);
  const list = all.filter(s => {
    if (a.type && (s.type || '') !== a.type) return false;
    if (a.company && (s.company || '') !== a.company) return false;
    if (a.cat) { const has = (s.brands || []).some(b => (b.cat || '') === a.cat); if (!has) return false; }
    if (a.q) { const q = String(a.q).toLowerCase(); const hay = ((s.company || '') + ' ' + (s.brands || []).map(b => (b.name || b || '') + ' ' + (b.cat || '')).join(' ')).toLowerCase(); if (!hay.includes(q)) return false; }
    return true;
  });
  const byType = {};
  list.forEach(s => { const k = s.type || '(미지정)'; byType[k] = (byType[k] || 0) + 1; });
  const typeCounts = Object.entries(byType).sort((x, y) => y[1] - x[1]).map(([유형, 개수]) => ({ 유형, 개수 }));
  if (a.groupByType) return { 총업체수: list.length, 유형별_개수: typeCounts };
  const limit = Math.min(Math.max(+a.limit || 100, 1), 300);
  const rows = list.slice(0, limit).map(s => {
    const brands = (s.brands || []).map(b => ({ 브랜드: b.name || b || null, 카테고리: b.cat || null }));
    const r = { 업체: s.company || null, 유형: s.type || null, 브랜드수: brands.length, 브랜드: brands };
    if (s.type === '대행사' || s.type === '랩사') r.수수료율 = (s.agrate != null ? s.agrate : null);
    return r;
  });
  return { 총업체수: list.length, 유형별_개수: typeCounts, shown: rows.length, rows };
}

// 세금계산서 조회 (TAX_DATA). 저장된 값을 그대로 보고(발행완료=스냅샷, 미완료=라이브 재계산 _taxRefSupplyAmt)
function _aiToolQueryTax(a) {
  a = a || {};
  const all = (typeof TAX_DATA !== 'undefined' ? TAX_DATA : []);
  // 수정발행: 플러스(새 최종금액)로 대체된 원본은 제외, 마이너스(차감)면 원본·수정발행 둘 다 넣어 순액(2026-12-04)
  const ci = (typeof _taxCorrIndex === 'function') ? _taxCorrIndex() : null;
  const superseded = ci ? { has: g => !ci.counted(g) } : new Set(all.filter(t => t.correctionOf != null).map(t => t.correctionOf));
  const typeMap = { '광고주': 'adv', '매체': 'media', '매체사': 'media' };
  const wantType = a.taxType ? (typeMap[a.taxType] || a.taxType) : null;
  const supplyOf = (typeof _taxRefSupplyAmt === 'function') ? _taxRefSupplyAmt : (t => t.supplyAmt || 0);
  const list = all.filter(t => {
    if (superseded.has(t.groupId != null ? t.groupId : t.id)) return false;
    if (wantType && (t.taxType || 'adv') !== wantType) return false;
    if (a.company && !_aiNameHit(t.company, a.company)) return false;
    if (a.createdBy && (t.createdBy || '') !== a.createdBy) return false;
    if (a.month && (t.month || '') !== a.month) return false;
    if (a.status === '완료' && t.taxStatus !== '완료') return false;
    if (a.status === '미완료' && t.taxStatus === '완료') return false;
    if (a.paid === '완료' && t.paid !== '완료') return false;
    if (a.paid === '미입금' && t.paid === '완료') return false;
    return true;
  });
  const sum = arr => arr.reduce((s, t) => s + (supplyOf(t) || 0), 0);
  const total = { 건수: list.length, 공급가액: sum(list), 부가세포함: list.reduce((s, t) => s + (t.vatAmt || Math.round(supplyOf(t) * 1.1)), 0) };
  const gb = a.groupBy;
  const keyFn = gb === 'month' ? (t => t.month || '(미지정)')
    : gb === 'company' ? (t => t.company || '(미지정)')
    : gb === 'taxType' ? (t => (t.taxType === 'media' ? '매체(매입)' : '광고주(매출)'))
    : null;
  let groups = null;
  if (keyFn) {
    const m = {};
    list.forEach(t => { const k = keyFn(t); (m[k] = m[k] || []).push(t); });
    groups = Object.entries(m).map(([키, arr]) => ({ 키, 건수: arr.length, 공급가액: sum(arr) })).sort((x, y) => y.공급가액 - x.공급가액);
  }
  const limit = Math.min(Math.max(+a.limit || 50, 1), 200);
  const rows = list.slice(0, limit).map(t => ({
    묶음: 'T' + (t.groupId != null ? t.groupId : t.id), 연결캠페인: t.campaignId || null, 작성자: t.createdBy || null,
    발행구분: t.taxType === 'media' ? '매체(매입)' : '광고주(매출)',
    업체: t.company || null, 상호: t.bizName || null, 집행월: t.month || null,
    품목: t.content || null, 공급가액: supplyOf(t), 부가세포함: t.vatAmt || Math.round(supplyOf(t) * 1.1),
    발행상태: t.taxStatus === '완료' ? '발행완료' : '미발행', 입금: t.paid === '완료' ? '완료' : '미입금',
  }));
  return { 합계: total, 구분: groups, shown: rows.length, rows,
    ...(rows.length < list.length ? { 잘림: `조건에 맞는 ${list.length}줄 중 ${rows.length}줄만 담음 — 여기 없다고 '없다'고 단정하지 말 것(company·createdBy·taxType으로 좁히거나 limit을 늘려 다시 조회). 캠페인별로 계산서를 뗐는지 보려면 listCampaigns의 withTax/taxMissing이 정확함` } : {}),
    참고: '수정발행 금액이 플러스면 원본을 대체(원본은 합계에서 뺌), 마이너스면 원본에서 차감(둘 다 합계에 → 순액, 원본과 같은 금액의 마이너스는 전액 취소). 한 묶음(T번호)은 여러 줄(대행수수료 합계 줄 + 캠페인별 줄)로 되어 있다. 미완료 건의 공급가액은 연결 캠페인의 현재 정산값(라이브), 발행완료 건은 발행 당시 스냅샷. 아예 등록 안 된 미발행 예정분은 집계에 없음.' };
}

const _AI_TOOLS = { queryCampaigns: _aiToolQueryCampaigns, listCampaigns: async x => { if ((x?.withTax || x?.taxMissing) && typeof _taxEnsureFull === 'function') await _taxEnsureFull(); return _aiToolListCampaigns(x); }, getCampaign: _aiToolGetCampaign, summarizeProjectLogs: _aiToolSummarizeProjectLogs, searchCampaignTargets: _aiToolSearchCampaignTargets, listMedia: _aiToolListMedia, listSellers: _aiToolListSellers, queryTax: async x => { if (typeof _taxEnsureFull === 'function') await _taxEnsureFull(); return _aiToolQueryTax(x); } }; // 세금계산서는 필요할 때만 불러오므로 전부 받은 뒤 조회

// ── 슬라이딩 윈도우 ──
function _aiTrimmed() {
  const starts = [];
  _aiMessages.forEach((m, i) => { if (m.role === 'user' && typeof m.content === 'string') starts.push(i); });
  if (starts.length <= _AI_WINDOW_TURNS) return _aiMessages;
  return _aiMessages.slice(starts[starts.length - _AI_WINDOW_TURNS]);
}

// ── 질의 로그 (aiQueries) ──
function _aiLog(d) {
  try {
    if (!window._db) return;
    const id = 'aiq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    window._db.collection('aiQueries').doc(id).set({
      id,
      userId: (typeof currentUser !== 'undefined' && currentUser?.id) || null,
      userName: (typeof currentUser !== 'undefined' && currentUser?.name) || null,
      bonbu: (typeof currentUser !== 'undefined' && currentUser?.bonbu) || null,
      dept: (typeof currentUser !== 'undefined' && currentUser?.dept) || null,
      question: d.question || '',
      answer: d.answer || null,
      conversationId: _aiConvId, turnIndex: _aiTurn++,
      toolCalled: d.toolCalled || null,
      toolArgs: d.toolArgs ? JSON.parse(JSON.stringify(d.toolArgs)) : null,
      resolved: !!d.resolved, noToolMatch: !!d.noToolMatch,
      // '미답변'은 '도구 안 씀'이 아니라 봇이 실제로 못 답한 경우 — 프롬프트가 답변불가 시 붙이는 '📝' 마커로 판정
      unanswered: (d.answer || '').includes('📝'),
      adminRequest: !!d.adminRequest,
      tokensIn: d.tokensIn || 0, tokensOut: d.tokensOut || 0,
      error: d.error || null,
      createdAt: new Date().toISOString(), logDate: new Date().toISOString().slice(0, 10),
    });
  } catch (e) { console.warn('[aichat] 로그 저장 실패', e); }
}

// ── '@관리자' 요청 전달 (인앱 알림만, Claude 미사용) ──
// isAdmin 사용자 각각에게 notifications 문서 생성. inAppOnly:true 라 notifyToSlack이 슬랙은 건너뜀.
async function _aiSendAdminRequest(rawText) {
  const content = rawText.replace(/@관리자/g, '').trim();
  if (!content) return '요청 내용을 같이 적어주세요. 예: "@관리자 매체별 집행 리포트도 보고 싶어요"';
  const admins = (typeof USERS !== 'undefined' ? USERS : []).filter(u => u && u.isAdmin && u.id);
  if (!window._db || !admins.length) {
    _aiLog({ question: rawText, answer: '(전달 실패)', adminRequest: true, error: 'no-admin-or-db' });
    return '지금은 요청을 전달할 수 없어요. (관리자 계정/연결 상태를 확인해주세요)';
  }
  const from = (typeof currentUser !== 'undefined' && currentUser?.name) || '사용자';
  const body = `[챗봇 요청] ${from}: ${content}`;
  const now = new Date().toISOString();
  try {
    await Promise.all(admins.map(a => {
      const id = 'notif_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      return window._db.collection('notifications').doc(id).set({
        id, toUserId: a.id, type: 'ai_request', body,
        meta: { from: (typeof currentUser !== 'undefined' && currentUser?.id) || null, request: content },
        inAppOnly: true, createdAt: now, read: false,
      });
    }));
  } catch (e) {
    console.error('[aichat] 관리자 요청 전달 실패', e);
    _aiLog({ question: rawText, answer: '(전달 실패)', adminRequest: true, error: String(e?.message || e) });
    return '전달 중 오류가 발생했어요. 잠시 후 다시 시도해주세요.';
  }
  const reply = '관리자에게 전달 완료됐어요 ✅';
  _aiLog({ question: rawText, answer: reply, adminRequest: true, resolved: true });
  return reply;
}

// ── 에이전트 루프 ──
async function _aiRun(userText) {
  _aiLastTables = [];
  _aiMessages.push({ role: 'user', content: userText });
  let guard = 0, lastTool = null, lastArgs = null, tin = 0, tout = 0;
  if (!window._fbFns) { _aiLog({ question: userText, error: 'no-functions' }); return '서버 연결이 안 돼 있어요(로그인 후 다시 시도).'; }
  const call = window._fbFns.httpsCallable('aiQuery');

  while (guard++ < 6) {
    let res;
    try {
      res = await call({ messages: _aiTrimmed() });
    } catch (e) {
      console.error('[aichat] aiQuery 실패', e);
      _aiLog({ question: userText, toolCalled: lastTool, toolArgs: lastArgs, error: String(e?.message || e) });
      return 'AI 호출에 실패했어요. 잠시 후 다시 시도해주세요.';
    }
    const { stop_reason, content, usage } = res.data || {};
    tin += usage?.input_tokens || 0; tout += usage?.output_tokens || 0;
    _aiMessages.push({ role: 'assistant', content: content || [] });

    // stop_reason에 의존하지 않고 content에 tool_use가 있으면 실행한다
    // (max_tokens 등으로 잘려 stop_reason이 'tool_use'가 아니어도 도구 호출을 놓치지 않게).
    const toolBlocks = (content || []).filter(b => b.type === 'tool_use');
    if (toolBlocks.length) {
      const results = [];
      for (const b of toolBlocks) {
        lastTool = b.name; lastArgs = b.input || {};
        let out;
        try { out = await (_AI_TOOLS[b.name] || (() => ({ error: 'unknown tool: ' + b.name })))(b.input || {}); }
        catch (e) { out = { error: String(e?.message || e) }; }
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out) });
      }
      _aiMessages.push({ role: 'user', content: results });
      continue;
    }

    let text = (content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (!text) text = '답을 만들지 못했어요. 질문을 조금 더 구체적으로(광고주·월·상품 등) 바꿔서 다시 시도해주세요.';
    // 출력 상한에 걸려 답이 중간에 잘린 경우(stop_reason='max_tokens') — 사용자에게 안내 꼬리말을
    // 붙여, 문장이 뚝 끊긴 채로 끝나지 않게 한다(범위를 좁혀 다시 물으면 전체를 볼 수 있음).
    if (stop_reason === 'max_tokens') text += '\n\n⚠️ 답변이 길어 일부가 잘렸어요. 범위를 좁혀(기간·본부·상품 등) 다시 물어보면 전체를 볼 수 있어요.';
    _aiLog({ question: userText, answer: text, toolCalled: lastTool, toolArgs: lastArgs, resolved: !!lastTool, noToolMatch: !lastTool, tokensIn: tin, tokensOut: tout });
    return text;
  }
  const loopMsg = '응답을 완성하지 못했어요. 질문을 조금 더 구체적으로 해주세요.';
  _aiLog({ question: userText, answer: loopMsg, toolCalled: lastTool, toolArgs: lastArgs, error: 'loop-limit' });
  return loopMsg;
}

/* ───────────────────────────── 위젯 UI ───────────────────────────── */
function _aiEsc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m])); }
// 집계 도구 결과 → 엑셀 행(한글 머리글)
function _aiAggRowsForXlsx(tb) {
  const head = [...tb.dims, '건수', '취급고', '대행료', '매출', '매입', '매출이익', '이익율(%)'];
  const rows = tb.rows.map(r => [...tb.dims.map(d => r[d] ?? (tb.dims.length === 1 ? r.group : '')), r.count, r.turnover, r.agencyFee, r.netSales, r.cost, r.margin, r.marginRate]);
  return [head, ...rows];
}
function _aiTableXlsx(i) {
  const tb = _aiTableStore[i];
  if (!tb) return;
  const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  _xlsxDownload(tb.rows, `AI질의_${String(tb.title || '표').replace(/[\\/:*?"<>|×]/g, '_')}_${ymd}.xlsx`);
}
// ── 월별 집계 그래프(2026-12-08, 사용자 요청) ──
// 한 번에 지표 하나(축 하나 — 금액과 비율을 한 그림에 겹치지 않음): 금액·건수는 막대, 이익율은 선.
// 금액 지표엔 월평균(집행월 기준)을 점선으로. 값 글자는 가장 큰 달·마지막 달만, 나머지는 마우스를 올리면.
// 진행 중인 이번 달은 옅게. 표·엑셀이 같은 답변에 있으니 표 보기는 그쪽으로.
const _aiChartStore = [];
const _AI_CHART_METRICS = [
  { k: 'turnover', label: '취급고', avg: '취급고' }, { k: 'netSales', label: '매출', avg: '매출' },
  { k: 'margin', label: '매출이익', avg: '매출이익' }, { k: 'marginRate', label: '이익율', pct: true }, { k: 'count', label: '건수', avg: '건수', unit: '건' },
];
function _aiChartToggle(btn, i) {
  const host = btn.closest('.aic-a');
  let box = host.querySelector(`.aic-chart[data-ci="${i}"]`);
  if (box) { box.remove(); btn.textContent = '📈 그래프로 보기'; return; }
  box = document.createElement('div');
  box.className = 'aic-chart'; box.dataset.ci = i;
  host.appendChild(box);
  btn.textContent = '📈 그래프 닫기';
  _aiChartDraw(box, i, 'turnover');
  _aiScroll();
}
function _aiChartCompact(v) {
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1e8) return s + (a / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억';
  if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString() + '만';
  return s + Math.round(a).toLocaleString();
}
function _aiChartDraw(box, i, metric) {
  const st = _aiChartStore[i]; if (!st) return;
  const m = _AI_CHART_METRICS.find(x => x.k === metric) || _AI_CHART_METRICS[0];
  const nowYm = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7);
  // 집행이 없던 달도 축에 둔다(빈칸) — 건너뛰면 시간 간격이 숨겨져 추이가 왜곡됨
  const byYm = new Map(st.rows.map(r => [String(r.group), r]));
  const yms = [...byYm.keys()].filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const fullYms = [];
  if (yms.length) { let d = new Date(+yms[0].slice(0, 4), +yms[0].slice(5, 7) - 1, 1); const end = yms[yms.length - 1];
    for (let guard = 0; guard < 120; guard++) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; fullYms.push(k); if (k >= end) break; d = new Date(d.getFullYear(), d.getMonth() + 1, 1); } }
  const pts = fullYms.map(ym => { const r = byYm.get(ym); return { ym, v: r ? (+r[m.k] || 0) : 0, empty: !r, live: ym >= nowYm }; });
  const multiYear = new Set(pts.map(p => p.ym.slice(0, 4))).size > 1;
  const xl = ym => multiYear ? `${ym.slice(2, 4)}.${+ym.slice(5, 7)}` : `${+ym.slice(5, 7)}월`;
  const fmt = v => m.pct ? `${(+v).toFixed(1)}%` : m.unit ? `${Math.round(v).toLocaleString()}${m.unit}` : `${Math.round(v).toLocaleString()}원`;
  const fmtAxis = v => m.pct ? `${Math.round(v)}%` : m.unit ? Math.round(v).toLocaleString() : _aiChartCompact(v);
  const avgV = (!m.pct && st.avg && st.avg[m.avg] != null) ? st.avg[m.avg] : null;
  const W = 520, H = 210, L = 46, R = 12, T = 22, B = 26, pw = W - L - R, ph = H - T - B;
  const vals = pts.filter(p => !p.empty).map(p => p.v);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals, avgV || 0);
  if (hi === lo) hi = lo + 1;
  // 깔끔한 눈금(1·2·2.5·5 × 10ⁿ) — 149만·299만 같은 어색한 값 대신 100만·200만
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const tick = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= raw) || 10 * mag;
  hi = Math.ceil(hi / tick) * tick; lo = Math.floor(lo / tick) * tick;
  if (hi - (Math.max(0, ...vals, avgV || 0)) < tick * 0.15) hi += tick; // 맨 위 값 글자 자리
  const y = v => T + (hi - v) / (hi - lo) * ph;
  const step = pw / pts.length, cx = k => L + step * (k + 0.5);
  let g = '';
  for (let v = lo; v <= hi + tick / 2; v += tick) {
    const yy = y(v);
    g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#eef0f4"/><text x="${L - 6}" y="${yy + 3.5}" text-anchor="end" font-size="10" fill="#8a91a0">${fmtAxis(v)}</text>`;
  }
  g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#c9ced8"/>`;
  const every = pts.length > 14 ? 2 : 1;
  pts.forEach((p, k) => { if (k % every === 0 || k === pts.length - 1) g += `<text x="${cx(k)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#8a91a0">${xl(p.ym)}</text>`; });
  // 값 글자: 가장 큰 달 + 마지막 달만
  const realK = pts.map((p, k) => p.empty ? -1 : k).filter(k => k >= 0);
  let maxK = realK[0]; realK.forEach(k => { if (pts[k].v > pts[maxK].v) maxK = k; });
  const labelK = new Set([maxK, realK[realK.length - 1]]);
  const color = 'var(--accent,#3b5bdb)';
  if (m.pct) {
    // 집행 없던 달에서 선을 끊는다(0%로 이어 그리면 거짓 하락)
    let d = '', pen = false;
    pts.forEach((p, k) => { if (p.empty) { pen = false; return; } d += `${pen ? 'L' : 'M'}${cx(k)},${y(p.v)} `; pen = true; });
    g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
    pts.forEach((p, k) => {
      if (p.empty) return;
      g += `<circle cx="${cx(k)}" cy="${y(p.v)}" r="4" fill="${color}" stroke="#fff" stroke-width="2" ${p.live ? 'opacity=".45"' : ''}/>`;
      if (labelK.has(k)) g += `<text x="${cx(k)}" y="${y(p.v) - 9}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#343a46">${fmt(p.v)}</text>`;
    });
  } else {
    const bw = Math.min(26, step * 0.62), r = 4;
    pts.forEach((p, k) => {
      const x0 = cx(k) - bw / 2, y0 = y(0), y1 = y(p.v), hgt = Math.abs(y0 - y1);
      if (hgt < 0.5) return;
      const up = p.v >= 0, rr = Math.min(r, hgt, bw / 2);
      // 바닥(0선)에 붙은 쪽은 각지게, 끝쪽만 둥글게
      const dPath = up
        ? `M${x0},${y0} V${y1 + rr} Q${x0},${y1} ${x0 + rr},${y1} H${x0 + bw - rr} Q${x0 + bw},${y1} ${x0 + bw},${y1 + rr} V${y0} Z`
        : `M${x0},${y0} V${y1 - rr} Q${x0},${y1} ${x0 + rr},${y1} H${x0 + bw - rr} Q${x0 + bw},${y1} ${x0 + bw},${y1 - rr} V${y0} Z`;
      g += `<path d="${dPath}" fill="${color}" ${p.live ? 'opacity=".4"' : ''}/>`;
      if (labelK.has(k)) g += `<text x="${cx(k)}" y="${up ? y1 - 5 : y1 + 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#343a46">${fmtAxis(p.v)}</text>`;
    });
    if (avgV != null) {
      const ya = y(avgV);
      g += `<line x1="${L}" x2="${W - R}" y1="${ya}" y2="${ya}" stroke="#343a46" stroke-width="1" stroke-dasharray="4 3" opacity=".55"/>`
        + `<text x="${W - R}" y="${ya - 4}" text-anchor="end" font-size="10" fill="#343a46">월평균 ${fmtAxis(avgV)}</text>`;
    }
  }
  // 마우스 올림 영역(막대보다 넓게, 칸 전체)
  pts.forEach((p, k) => { g += `<rect class="aic-hit" data-k="${k}" x="${L + step * k}" y="${T}" width="${step}" height="${ph}" fill="transparent"/>`; });
  const chips = _AI_CHART_METRICS.map(x => `<button type="button" class="aic-chip${x.k === m.k ? ' on' : ''}" onclick="_aiChartDraw(this.closest('.aic-chart'),${i},'${x.k}')">${x.label}</button>`).join('');
  const avgNote = (st.avg && !m.pct) ? `<div class="aic-chart-note">점선 = 월평균(집행이 있었던 ${st.avg.기준월수}개월 기준${st.avg.제외 ? ' · 진행 중인 달 제외' : ''})${pts.some(p => p.live) ? ' · 옅은 막대 = 진행 중인 달' : ''}</div>` : (pts.some(p => p.live) ? `<div class="aic-chart-note">옅은 표시 = 진행 중인 달</div>` : '');
  box.innerHTML = `<div class="aic-chart-head"><b>월별 ${m.label}</b><span class="aic-chips">${chips}</span></div>
    <div class="aic-chart-plot"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="월별 ${m.label} 그래프">${g}</svg><div class="aic-tip" style="display:none;"></div></div>${avgNote}`;
  const plot = box.querySelector('.aic-chart-plot'), tip = box.querySelector('.aic-tip'), svg = plot.querySelector('svg');
  svg.querySelectorAll('.aic-hit').forEach(h => {
    h.addEventListener('mousemove', e => {
      const p = pts[+h.dataset.k];
      tip.innerHTML = `<b>${p.ym.slice(0, 4)}년 ${+p.ym.slice(5, 7)}월${p.live ? ' (진행 중)' : ''}</b><br>${p.empty ? '집행 없음' : `${m.label} ${fmt(p.v)}`}`;
      tip.style.display = '';
      const rc = plot.getBoundingClientRect();
      let x = e.clientX - rc.left + 12; if (x + 150 > rc.width) x = e.clientX - rc.left - 150;
      tip.style.left = x + 'px'; tip.style.top = Math.max(0, e.clientY - rc.top - 34) + 'px';
      h.setAttribute('fill', 'rgba(59,91,219,.06)');
    });
    h.addEventListener('mouseleave', () => { tip.style.display = 'none'; h.setAttribute('fill', 'transparent'); });
  });
}
// 답변 속 마크다운 표(| a | b |)를 진짜 표로 그리고 엑셀 버튼을 단다(2026-12-03, 예전엔 글자 그대로 보였음)
function _aiMdTables(text) {
  const lines = String(text).split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const isRow = l => /^\s*\|.*\|\s*$/.test(l || '');
    const isSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l || '');
    if (isRow(lines[i]) && isSep(lines[i + 1])) {
      const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
      const rows = [cells(lines[i])];
      i += 2;
      while (i < lines.length && isRow(lines[i])) rows.push(cells(lines[i++]));
      i--;
      out.push({ table: rows });
    } else out.push({ line: lines[i] });
  }
  return out;
}
function _aiCellVal(v) {
  const t = String(v).replace(/\*\*/g, '').trim();
  const n = t.replace(/[,원%건\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(n) ? +n : t;
}
function _aiFmt(text) {
  // 안전 렌더: 이스케이프 후 내부 딥링크·**굵게**·줄바꿈 + 마크다운 표는 표로
  const parts = _aiMdTables(text);
  if (parts.some(p => p.table)) {
    let html = '', buf = [];
    const flush = () => { if (buf.length) { html += _aiFmtText(buf.join('\n')) + '<br>'; buf = []; } };
    parts.forEach(p => {
      if (p.line != null) { buf.push(p.line); return; }
      flush();
      const i = _aiTableStore.push({ title: '답변표', rows: p.table.map(r => r.map(_aiCellVal)) }) - 1;
      html += `<div class="aic-tblwrap"><table class="aic-tbl"><thead><tr>${p.table[0].map(c => `<th>${_aiFmtText(c)}</th>`).join('')}</tr></thead><tbody>${p.table.slice(1).map(r => `<tr>${r.map(c => `<td>${_aiFmtText(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <button type="button" class="aic-xlsx" onclick="_aiTableXlsx(${i})">📥 이 표 엑셀로 받기</button>`;
    });
    flush();
    return html.replace(/(<br>)+$/, '');
  }
  return _aiFmtText(text);
}
function _aiFmtText(text) {
  let h = _aiEsc(text);
  // 캠페인 등 내부 딥링크: [표시](#detail/ID) → 일반클릭=같은 탭(hashchange가 openDetail 호출),
  // Ctrl/Shift/휠클릭=새 탭(딥링크 initRoute 복원). href는 내부 해시(detail/edit/pljump/taxjump)만 허용.
  h = h.replace(/\[([^\]\n]+)\]\(#(detail|edit|pljump|taxjump)\/([A-Za-z0-9\-_]+)\)/g,
    (m, label, kind, id) => `<a href="#${kind}/${id}" class="aic-link">${label}</a>`);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  h = h.replace(/\n/g, '<br>');
  return h;
}

function _aiInjectStyle() {
  if (document.getElementById('aic-style')) return;
  const s = document.createElement('style');
  s.id = 'aic-style';
  s.textContent = `
.aic-launch{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));z-index:90;width:52px;height:52px;border-radius:50%;border:none;cursor:pointer;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-size:21px;box-shadow:var(--shadow-md);display:none;align-items:center;justify-content:center;}
.aic-dot{position:absolute;top:-1px;right:-1px;width:13px;height:13px;border-radius:50%;background:#ff5630;border:2px solid #fff;display:none;animation:aicpop .25s ease;}
@keyframes aicpop{from{transform:scale(0)}to{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.aic-dot{animation:none}}
.aic-chat{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));z-index:95;width:380px;max-width:calc(100vw - 32px);height:560px;max-height:calc(100vh - 40px);background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-md);display:none;flex-direction:column;overflow:hidden;}
.aic-rz{position:absolute;top:0;left:0;width:20px;height:20px;cursor:nwse-resize;z-index:6;}
.aic-rz::before{content:'';position:absolute;top:6px;left:6px;width:7px;height:7px;border-top:2px solid var(--text3);border-left:2px solid var(--text3);border-radius:3px 0 0 0;opacity:.55;}
.aic-rz:hover::before{opacity:1;border-color:var(--accent);}
.aic-head{padding:13px 15px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:9px;background:var(--surface);}
.aic-head .ic{width:30px;height:30px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;}
.aic-head .t{font-size:13.5px;font-weight:700;}
.aic-head .s{font-size:10.5px;color:var(--text3);}
.aic-head .sp{margin-left:auto;display:flex;gap:6px;}
.aic-hbtn{font-size:11px;font-weight:600;color:var(--text2);background:var(--surface2);border:1px solid var(--border);border-radius:6px;padding:4px 9px;cursor:pointer;}
.aic-hbtn:hover{border-color:var(--accent);color:var(--accent);}
.aic-ctx{font-size:10px;color:var(--text3);background:var(--surface2);border-bottom:1px solid var(--border);padding:5px 15px;}
.aic-body{flex:1;overflow-y:auto;padding:15px;display:flex;flex-direction:column;gap:11px;background:var(--bg);}
.aic-msg{max-width:90%;}
.aic-msg.u{align-self:flex-end;}
.aic-msg.a{align-self:flex-start;width:100%;}
.aic-u{background:var(--accent);color:#fff;border-radius:14px 14px 4px 14px;padding:9px 13px;font-size:13px;line-height:1.5;white-space:pre-wrap;word-break:break-word;}
.aic-a{background:var(--surface);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:12px;padding:11px 13px;font-size:13px;line-height:1.6;color:var(--text);word-break:break-word;}
.aic-a .mut{color:var(--text3);}
.aic-new{background:#eaf7ef;border:1px solid #b7e1c7;border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:12.5px;line-height:1.55;color:var(--text);}
.aic-tblwrap{overflow-x:auto;margin:6px 0 4px;}
.aic-tbl{border-collapse:collapse;font-size:12px;white-space:nowrap;}
.aic-tbl th,.aic-tbl td{border:1px solid var(--border);padding:3px 7px;text-align:left;}
.aic-tbl th{background:var(--surface2);font-weight:600;}
.aic-xlsx{font-size:11.5px;font-weight:600;color:#1f7a4d;background:#eaf7ef;border:1px solid #b7e1c7;border-radius:6px;padding:4px 9px;cursor:pointer;margin:2px 0;}
.aic-xlsx:hover{background:#d9f0e2;}
.aic-chartbtn{font-size:11.5px;font-weight:600;color:var(--accent,#3b5bdb);background:var(--accent-light,#eef1fd);border:1px solid var(--accent-mid,#b4c3f3);border-radius:6px;padding:4px 9px;cursor:pointer;margin:2px 0;}
.aic-chartbtn:hover{filter:brightness(.97);}
.aic-chart{margin-top:10px;border:1px solid var(--border,#e3e6ec);border-radius:8px;padding:10px 10px 8px;background:var(--surface,#fff);}
.aic-chart-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;font-size:12.5px;color:var(--text,#1f2430);}
.aic-chips{margin-left:auto;display:flex;gap:4px;flex-wrap:wrap;}
.aic-chip{font-size:11px;border:1px solid var(--border,#e3e6ec);background:var(--surface,#fff);color:var(--text2,#4a5161);border-radius:12px;padding:2px 8px;cursor:pointer;}
.aic-chip.on{background:var(--accent,#3b5bdb);border-color:var(--accent,#3b5bdb);color:#fff;font-weight:700;}
.aic-chart-plot{position:relative;}
.aic-tip{position:absolute;pointer-events:none;background:#1f2430;color:#fff;font-size:11.5px;line-height:1.45;padding:5px 8px;border-radius:6px;white-space:nowrap;z-index:2;box-shadow:0 2px 8px rgba(0,0,0,.18);}
.aic-chart-note{font-size:10.5px;color:var(--text3,#8a91a0);margin-top:2px;}
.aic-link{color:var(--accent);text-decoration:none;border-bottom:1px dashed var(--accent);cursor:pointer;font-weight:500;}
.aic-link:hover{text-decoration:none;border-bottom-style:solid;}
.aic-sugg{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;}
.aic-sug{font-size:11.5px;color:var(--text2);background:var(--surface2);border:1px solid var(--border);border-radius:14px;padding:5px 10px;cursor:pointer;}
.aic-sug:hover{border-color:var(--accent);color:var(--accent);}
.aic-qs-label{margin-top:12px;font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.04em;}
.aic-qs{display:flex;flex-direction:column;gap:6px;margin-top:6px;}
.aic-q{display:grid;grid-template-columns:22px 1fr auto;align-items:center;gap:8px;width:100%;text-align:left;font:inherit;font-size:12.5px;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:9px;padding:8px 10px;cursor:pointer;}
.aic-q:hover,.aic-q:focus-visible{border-color:var(--accent);background:var(--accent-light);outline:none;}
.aic-q:hover .aic-qa,.aic-q:focus-visible .aic-qa{color:var(--accent);}
.aic-qi{font-size:14px;text-align:center;}.aic-qt{min-width:0;}.aic-qa{color:var(--text3);font-size:13px;}
.aic-more{margin-top:10px;}.aic-more summary{cursor:pointer;color:var(--accent);font-size:12px;font-weight:600;}
.aic-typing{display:flex;gap:4px;align-items:center;padding:3px 1px;}
.aic-typing i{width:6px;height:6px;border-radius:50%;background:var(--text3);animation:aicbl 1s infinite;}
.aic-typing i:nth-child(2){animation-delay:.2s}.aic-typing i:nth-child(3){animation-delay:.4s}
@keyframes aicbl{0%,60%,100%{opacity:.25}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){.aic-typing i{animation:none;opacity:.6}}
.aic-foot{padding:11px 13px;border-top:1px solid var(--border);background:var(--surface);display:flex;gap:8px;align-items:flex-end;}
.aic-foot textarea{flex:1;min-width:0;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);padding:9px 12px;border-radius:7px;font-size:13px;font-family:inherit;outline:none;resize:none;line-height:1.45;max-height:112px;overflow-y:auto;}
.aic-foot textarea:focus{border-color:var(--accent);}
.aic-foot .send{background:var(--accent);color:#fff;border:none;border-radius:7px;width:40px;height:38px;flex:none;font-size:15px;cursor:pointer;}
.aic-foot .send:disabled{opacity:.4;cursor:default;}
`;
  document.head.appendChild(s);
}

function _AIC_FACE_SVG(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" focusable="false" style="display:block;">
    <path d="M9 4h14a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7h-8l-6 5v-5.2A7 7 0 0 1 2 17v-6a7 7 0 0 1 7-7z" fill="#fff"/>
    <circle cx="11.5" cy="13" r="2.1" fill="#5b4bd6"/><circle cx="20.5" cy="13" r="2.1" fill="#5b4bd6"/>
    <path d="M11.5 17.6q4.5 3.6 9 0" fill="none" stroke="#5b4bd6" stroke-width="2" stroke-linecap="round"/>
    <circle cx="8.6" cy="17.2" r="1.3" fill="#ffb3c7"/><circle cx="23.4" cy="17.2" r="1.3" fill="#ffb3c7"/>
  </svg>`;
}
function _aiBuild() {
  if (document.getElementById('aic-chat')) return;
  _aiInjectStyle();

  const launch = document.createElement('button');
  launch.className = 'aic-launch';
  launch.id = 'aic-launch';
  launch.title = '캠페인 Assistant (beta)';
  // 웃는 말풍선 아이콘(2026-12-03, 사용자 선택) — 이모지와 달리 어느 PC에서나 같은 모양
  launch.innerHTML = _AIC_FACE_SVG(30) + '<span class="aic-dot" id="aic-dot"></span>';
  launch.onclick = _aiOpen;
  document.body.appendChild(launch);


  const chat = document.createElement('div');
  chat.className = 'aic-chat';
  chat.id = 'aic-chat';
  chat.innerHTML = `
    <div class="aic-rz" id="aic-rz" title="드래그로 크기 조절"></div>
    <div class="aic-head">
      <span class="ic">${_AIC_FACE_SVG(20)}</span>
      <div><div class="t">캠페인 Assistant (beta)</div><div class="s">캠페인·정산 조회</div></div>
      <div class="sp">
        <button class="aic-hbtn" id="aic-new">+ 새 대화</button>
        <button class="aic-hbtn" id="aic-min">—</button>
      </div>
    </div>
    <div class="aic-ctx" id="aic-ctx">새 대화 · 최근 5턴 기억</div>
    <div class="aic-body" id="aic-thread"></div>
    <div class="aic-foot">
      <textarea id="aic-in" placeholder="질문…  (Shift+Enter 줄바꿈)" rows="1" autocomplete="off"></textarea>
      <button class="send" id="aic-send">➤</button>
    </div>`;
  document.body.appendChild(chat);

  document.getElementById('aic-new').onclick = _aiReset;
  document.getElementById('aic-min').onclick = _aiClose;
  document.getElementById('aic-send').onclick = _aiSubmit;
  const _aicIn = document.getElementById('aic-in');
  // Enter=전송, Shift+Enter=줄바꿈. IME 조합 중(e.isComposing)엔 전송하지 않는다(한글 입력 중 보호).
  _aicIn.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); _aiSubmit(); }
  });
  // 여러 줄 입력 시 높이 자동 확장(최대 높이는 CSS max-height가 제한, 넘으면 스크롤)
  _aicIn.addEventListener('input', () => { _aicIn.style.height = 'auto'; _aicIn.style.height = _aicIn.scrollHeight + 'px'; });

  _aiInitResize(chat);
  _aiSeed();
}

// 챗봇 창은 우하단 고정이라, 좌상단(↖) 모서리를 끌어 너비·높이를 함께 키운다. 크기는 localStorage에 기억.
function _aiInitResize(chat) {
  try {
    const s = JSON.parse(localStorage.getItem('aic-size') || 'null');
    if (s && s.w && s.h) { chat.style.width = s.w + 'px'; chat.style.height = s.h + 'px'; }
  } catch (e) {}
  const handle = document.getElementById('aic-rz');
  if (!handle) return;
  let sx, sy, sw, sh, dragging = false;
  const onMove = e => {
    if (!dragging) return;
    const dx = sx - e.clientX, dy = sy - e.clientY; // 좌상단 방향(왼쪽·위)으로 끌면 양수 → 커짐
    const maxW = Math.min(window.innerWidth - 32, 920);
    const maxH = Math.min(window.innerHeight - 40, 920);
    chat.style.width = Math.max(320, Math.min(maxW, sw + dx)) + 'px';
    chat.style.height = Math.max(380, Math.min(maxH, sh + dy)) + 'px';
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.body.style.userSelect = '';
    try { localStorage.setItem('aic-size', JSON.stringify({ w: chat.offsetWidth, h: chat.offsetHeight })); } catch (e) {}
  };
  handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    dragging = true;
    sx = e.clientX; sy = e.clientY; sw = chat.offsetWidth; sh = chat.offsetHeight;
    document.body.style.userSelect = 'none';
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  });
}

// 새 기능 알림: 기능이 바뀔 때 AI_NEW_FEATURE 값만 바꾸면 모두에게 다시 빨간 점이 뜬다
const AI_NEW_FEATURE = 'excel-20261203';
function _aiNewFeatureKey() { return '_aicNew_' + AI_NEW_FEATURE + '_' + (typeof currentUser !== 'undefined' && currentUser ? currentUser.id : ''); }
function _aiNewFeatureUnseen() { try { return !localStorage.getItem(_aiNewFeatureKey()); } catch (e) { return false; } }
function _aiNewFeatureSeen() { try { localStorage.setItem(_aiNewFeatureKey(), '1'); } catch (e) {} }
function _aiOpen() {
  _aiNewFeatureSeen();
  document.getElementById('aic-chat').style.display = 'flex';
  document.getElementById('aic-launch').style.display = 'none';
  const dot = document.getElementById('aic-dot'); if (dot) dot.style.display = 'none';  // 열면 완료 표시 해제
  setTimeout(() => document.getElementById('aic-in')?.focus(), 50);
}
function _aiClose() {
  document.getElementById('aic-chat').style.display = 'none';
  document.getElementById('aic-launch').style.display = 'flex';
}
function _aiReset() {
  _aiMessages = []; _aiConvId = _aiNewConvId(); _aiTurn = 0;
  document.getElementById('aic-thread').innerHTML = '';
  document.getElementById('aic-ctx').textContent = '새 대화 · 최근 5턴 기억';
  _aiSeed();
}
function _aiScroll() { const t = document.getElementById('aic-thread'); if (t) t.scrollTop = t.scrollHeight; }

function _aiSeed() {
  const t = document.getElementById('aic-thread');
  const d = document.createElement('div');
  d.className = 'aic-msg a';
  // 첫 화면(2026-12-08, 사용자 확정 — 미리보기 비교 후): 짧은 안내 + 예시 질문 3개(세로) + 할 수 있는 일은 접어 둠.
  // 예전엔 설명 6묶음이 창을 채워 예시 버튼이 스크롤 아래에 있었다.
  const _newNote = new Date() < new Date('2026-12-31T23:59:59') ? `<div class="aic-new">🆕 "내 캠페인"이라고만 해도 알아들어요. 월별로 물으면 그래프도 그려 드려요.</div>` : '';
  d.innerHTML = `<div class="aic-a">${_newNote}안녕하세요 👋 캠페인·정산·일지 데이터를 물어보세요.
    <div class="aic-qs-label">이렇게 물어보세요</div>
    <div class="aic-qs">${_aiSuggestChips()}</div>
    <details class="aic-more">
      <summary>무엇을 물어볼 수 있나요?</summary>
      <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">
        <div><b>📊 숫자 집계</b> — 취급고·대행료·매출·매출이익·발송량을 본부/팀/월/광고주/매체/상품별로<br><span class="mut">예: "10월 1본부 CPA 취급고", "르노 월별 매출이익 추이", "매체별 매출"</span></div>
        <div><b>📋 캠페인 목록</b> — 조건에 맞는 캠페인 명단<br><span class="mut">예: "내가 성과 안 넣은 캠페인", "온리원 10월 캠페인", "ㅇㅇㅇ 담당 캠페인"</span></div>
        <div><b>🔍 캠페인 상세</b> — 개별 캠페인의 성과지표·발송문구·문구 속 링크<br><span class="mut">예: "이 캠페인 랜딩 링크 알려줘", "이 캠페인 성과 어때?"</span></div>
        <div><b>📝 일지 요약</b> — 프로젝트일지를 날짜·본부·작성자별로 묶어 보고형식으로<br><span class="mut">예: "오늘 우리 팀 일지 정리해줘", "이번 주 2본부 일지 요약"</span></div>
        <div><b>🎯 타겟 캠페인 찾기</b> — 타겟조건 문구로 과거 캠페인·매체 찾기(추정)<br><span class="mut">예: "자녀연생 타겟으로 집행한 매체", "15년생 타겟 캠페인" — 매체 '지원'이 아닌 과거 집행 기록 기반 추정</span></div>
        <div><b>💡 성과 원인 추정</b> — 동종 평균과 비교한 가설<br><span class="mut">단, 사실이 아닌 데이터 기반 추정이에요(소재·시장 등 DB 밖 원인은 모름)</span></div>
      </div>
    </details>
    <div class="mut" style="margin-top:9px;padding-top:8px;border-top:1px solid var(--border);font-size:11px;line-height:1.5;">ℹ️ 월 기준은 집행월(CPA만 정산월)이에요 · "잘 나가는 광고주"처럼 모호하면 기준을 되물어요</div>
    <div style="margin-top:6px;">💡 관리자에게 요청·건의가 있으면 메시지에 <b>@관리자</b>를 붙여 보내세요</div>
  </div>`;
  t.appendChild(d);
  d.querySelectorAll('.aic-q').forEach(el => el.onclick = () => { document.getElementById('aic-in').value = el.dataset.q; _aiSubmit(); });
}

// 처음 화면 예시 질문 버튼(2026-12-08, 사용자 결정) — 질의 로그에서 실제로 잘 답한 질문을 본떠, 누르면 바로 물어봄.
// 이번 달·지난달 이름은 오늘 기준으로, "내 ○○"는 질문한 사람 담당 기준(서버 aiQuery가 질문자를 앎). 관리자 계정은 담당이 없어 전사 기준 예시.
function _aiSuggestChips() {
  const now = new Date(), m = now.getMonth() + 1, pm = m === 1 ? 12 : m - 1, y = now.getFullYear();
  const admin = typeof currentUser !== 'undefined' && currentUser?.isAdmin;
  // 3개만(사용자 확정) — 나머지 예시(성과 미입력·일지 정리)는 '무엇을 물어볼 수 있나요?' 안에
  const list = admin ? [
    ['📊', `${m}월 본부별 취급고·매출이익`, `${m}월 본부별 취급고랑 매출이익 알려줘`],
    ['🧾', `${pm}월 계산서 안 뗀 캠페인`, `${pm}월 캠페인 중에 광고주 계산서 안 뗀 거 보여줘`],
    ['📈', `${y}년 월별 매출과 월 평균`, `${y}년 월별 매출이랑 월 평균 보여줘`],
  ] : [
    ['📊', `${m}월 내 캠페인 성과 요약`, `${m}월 내 캠페인 성과 요약해줘`],
    ['🧾', `${pm}월 내 캠페인 중 계산서 안 뗀 것`, `${pm}월 내 캠페인 중에 광고주 계산서 안 뗀 거 보여줘`],
    ['📈', '올해 내 월별 매출과 월 평균', '올해 내 캠페인 월별 매출이랑 월 평균 보여줘'],
  ];
  return list.map(([ic, label, q]) => `<button type="button" class="aic-q" data-q="${_aiEsc(q)}"><span class="aic-qi">${ic}</span><span class="aic-qt">${_aiEsc(label)}</span><span class="aic-qa">→</span></button>`).join('');
}
function _aiAddUser(text) {
  const t = document.getElementById('aic-thread');
  const d = document.createElement('div');
  d.className = 'aic-msg u';
  d.innerHTML = `<div class="aic-u">${_aiEsc(text)}</div>`;
  t.appendChild(d); _aiScroll();
}
function _aiAddTyping() {
  const t = document.getElementById('aic-thread');
  const d = document.createElement('div');
  d.className = 'aic-msg a'; d.id = 'aic-typing';
  d.innerHTML = `<div class="aic-a" style="border-left-color:var(--border);"><div class="aic-typing"><i></i><i></i><i></i></div></div>`;
  t.appendChild(d); _aiScroll();
}
function _aiAddBot(text, tables) {
  const tp = document.getElementById('aic-typing'); if (tp) tp.remove();
  const t = document.getElementById('aic-thread');
  const d = document.createElement('div');
  d.className = 'aic-msg a';
  // 집계 원본(도구 결과) 엑셀 버튼 — AI가 표를 줄여 써도 원본 전체를 받을 수 있게
  const btns = (tables || []).map(tb => {
    const i = _aiTableStore.push({ title: tb.title, rows: _aiAggRowsForXlsx(tb) }) - 1;
    // 월로만 나눈 집계는 그래프 버튼도(2026-12-08, 사용자 요청)
    const isMonthly = tb.dims && tb.dims.length === 1 && tb.dims[0] === '월' && tb.rows.length >= 2;
    const ci = isMonthly ? _aiChartStore.push({ rows: tb.rows.slice().sort((x, y) => String(x.group).localeCompare(String(y.group))), avg: tb.monthAvg }) - 1 : -1;
    return `<button type="button" class="aic-xlsx" onclick="_aiTableXlsx(${i})">📥 엑셀로 받기 (${_aiEsc(tb.title)} ${tb.rows.length}줄)</button>`
      + (ci >= 0 ? `<button type="button" class="aic-chartbtn" onclick="_aiChartToggle(this,${ci})">📈 그래프로 보기</button>` : '');
  }).join('');
  d.innerHTML = `<div class="aic-a">${_aiFmt(text)}${btns ? `<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${btns}</div>` : ''}</div>`;
  t.appendChild(d); _aiScroll();
  // 최소화(접힌) 상태에서 답변이 완료되면 런처 아이콘에 빨간 점 표시
  const chat = document.getElementById('aic-chat');
  if (chat && chat.style.display !== 'flex') {
    const dot = document.getElementById('aic-dot'); if (dot) dot.style.display = 'block';
  }
}

async function _aiSubmit() {
  if (_aiBusy) return;
  const input = document.getElementById('aic-in');
  const text = (input.value || '').trim();
  if (!text) return;
  input.value = '';
  input.style.height = 'auto'; // 전송 후 한 줄 높이로 복귀
  _aiBusy = true;
  document.getElementById('aic-send').disabled = true;
  _aiAddUser(text);
  // '@관리자'가 들어오면 데이터 질의가 아니라 관리자에게 요청 전달(인앱 알림) — Claude 안 거침(토큰 0)
  if (/@관리자/.test(text)) {
    _aiAddTyping();
    let r;
    try { r = await _aiSendAdminRequest(text); } catch (e) { r = '전달 중 오류가 발생했어요: ' + (e?.message || e); }
    _aiAddBot(r);
    _aiBusy = false;
    document.getElementById('aic-send').disabled = false;
    document.getElementById('aic-in').focus();
    return;
  }
  _aiAddTyping();
  let answer;
  try { answer = await _aiRun(text); }
  catch (e) { answer = '오류가 발생했어요: ' + (e?.message || e); }
  _aiAddBot(answer, _aiLastTables.filter(t => t.rows && t.rows.length > 1));
  const nUser = _aiMessages.filter(m => m.role === 'user' && typeof m.content === 'string').length;
  document.getElementById('aic-ctx').textContent = `대화 진행 중 · ${nUser}턴 (최근 5턴 기억)`;
  _aiBusy = false;
  document.getElementById('aic-send').disabled = false;
  document.getElementById('aic-in').focus();
}

// ── 초기화: 로그인 상태일 때만 런처 노출 ──
function _aiInit() {
  _aiBuild();
  // currentUser 는 로그인 성공 후 세팅됨 — 떠다니는 버튼을 그때만 보인다.
  setInterval(() => {
    const launch = document.getElementById('aic-launch');
    const chat = document.getElementById('aic-chat');
    if (!launch || !chat) return;
    const loggedIn = (typeof currentUser !== 'undefined' && !!currentUser);
    const chatOpen = chat.style.display === 'flex';
    if (!loggedIn) { launch.style.display = 'none'; if (chatOpen) chat.style.display = 'none'; return; }
    // 새 기능 알림 빨간 점(2026-12-03, 성과분석 메뉴의 N처럼) — 로그인한 사람이 아직 안 열어 봤으면 표시, 열면 사라짐
    if (!chatOpen && _aiNewFeatureUnseen()) { const dot = document.getElementById('aic-dot'); if (dot) dot.style.display = 'block'; }
    // 최초 로그인(이 브라우저에서 처음)엔 챗을 한 번 열어 사용법을 보여준다 — 프로젝트일지 온보딩과 동일 패턴.
    if (!_aiAutoTried) {
      _aiAutoTried = true;
      let seen = false;
      try { seen = !!localStorage.getItem('_aicSeen'); } catch (e) {}
      if (!seen) { try { localStorage.setItem('_aicSeen', '1'); } catch (e) {} _aiOpen(); return; }
    }
    // 로그인 + 챗 닫힘이면 항상 아이콘 노출(인라인 style 초기값 '' 때문에 안 뜨던 버그 수정)
    launch.style.display = chatOpen ? 'none' : 'flex';
  }, 1200);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _aiInit);
else _aiInit();

/* ───────────────────────── 질의 로그 화면 (admin 전용) ─────────────────────────
 * goScreen('aiquery') → _aiqRenderScreen() 호출(script.js). aiQueries 컬렉션을 읽어
 * 질문 원문·도구·미답변 여부를 표로 보여준다. "미답변만" 필터가 다음에 만들 도구 로드맵. */
let _aiqRows = [];
const _aiqFilter = { scope: 'all', user: '', q: '' };

/* ── 챗봇 규칙(aiRules) — 배포 없이 챗봇 동작을 보정. 질의로그 화면 상단에서 관리(관리자 전용) ── */
let _aiRules = [];              // 저장된 규칙들
let _aiRuleSuggestions = [];    // AI가 제안한 규칙 초안(승인 전)
let _aiRulesBusy = false;       // 추천 요청 중

async function _aiRulesLoad() {
  if (!window._db) return;
  try {
    const snap = await window._db.collection('aiRules').orderBy('createdAt', 'desc').get();
    _aiRules = snap.docs.map(d => d.data());
  } catch (e) { console.warn('[aichat] aiRules 로드 실패', e); _aiRules = []; }
}
async function _aiRulesAdd(text, source) {
  text = (text || '').trim();
  if (!text) return;
  const id = 'rule_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  const doc = {
    id, text, enabled: true, source: source || 'manual',
    createdBy: (typeof currentUser !== 'undefined' && currentUser?.id) || null,
    createdByName: (typeof currentUser !== 'undefined' && currentUser?.name) || '—',
    createdAt: new Date().toISOString(),
  };
  try { await window._db.collection('aiRules').doc(id).set(doc); _aiRules.unshift(doc); }
  catch (e) { alert('규칙 저장 실패: ' + (e?.message || e)); }
}
async function _aiRulesToggle(id) {
  const r = _aiRules.find(x => x.id === id); if (!r) return;
  r.enabled = !r.enabled;
  try { await window._db.collection('aiRules').doc(id).update({ enabled: r.enabled }); }
  catch (e) { r.enabled = !r.enabled; alert('변경 실패: ' + (e?.message || e)); }
  _aiqDraw();
}
async function _aiRulesDelete(id) {
  if (!confirm('이 규칙을 삭제할까요?')) return;
  try { await window._db.collection('aiRules').doc(id).delete(); _aiRules = _aiRules.filter(x => x.id !== id); }
  catch (e) { alert('삭제 실패: ' + (e?.message || e)); }
  _aiqDraw();
}
async function _aiRulesSuggest() {
  if (_aiRulesBusy) return;
  if (!window._fbFns) { alert('서버 연결이 없어요.'); return; }
  _aiRulesBusy = true; _aiqDraw();
  // 샘플: 미답변 우선 + 최근 전체. 같은 질문은 한 번만.
  const seen = new Set(); const pick = [];
  const push = r => { const q = (r.question || '').trim(); if (q && !seen.has(q)) { seen.add(q); pick.push({ question: q, answer: (r.answer || '').slice(0, 400), unanswered: _aiqUnanswered(r) }); } };
  _aiqRows.filter(_aiqUnanswered).forEach(push);
  _aiqRows.forEach(push);
  try {
    const res = await window._fbFns.httpsCallable('suggestAiRules')({
      adminId: (typeof currentUser !== 'undefined' && currentUser?.id) || null,
      samples: pick.slice(0, 50),
      existingRules: _aiRules.map(r => r.text),
    });
    _aiRuleSuggestions = (res.data && res.data.suggestions) || [];
    if (!_aiRuleSuggestions.length) alert('추천할 규칙을 찾지 못했어요. (로그가 적거나 이미 규칙에 반영됨)');
  } catch (e) {
    const code = (e && e.code) || '';
    alert(code === 'functions/permission-denied' ? '관리자만 사용할 수 있어요.' : '추천 실패: ' + (e?.message || e));
  }
  _aiRulesBusy = false; _aiqDraw();
}
function _aiRulesPanelHtml() {
  const list = _aiRules.length ? _aiRules.map(r => `
    <div style="display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-top:1px solid var(--border);">
      <input type="checkbox" ${r.enabled ? 'checked' : ''} data-rule-toggle="${_aiEsc(r.id)}" style="margin-top:2px;cursor:pointer;" title="켜기/끄기">
      <div style="flex:1;font-size:12.5px;line-height:1.5;${r.enabled ? '' : 'opacity:.4;text-decoration:line-through;'}">${_aiEsc(r.text)}
        <span style="font-size:10px;color:var(--text3);white-space:nowrap;"> · ${r.source === 'suggested' ? 'AI제안' : '직접'} · ${_aiEsc(r.createdByName || '')}</span></div>
      <button data-rule-del="${_aiEsc(r.id)}" style="color:var(--warn);background:none;border:none;cursor:pointer;font-size:12px;">삭제</button>
    </div>`).join('') : '<div style="padding:10px 0;color:var(--text3);font-size:12px;">아직 규칙이 없어요. 아래에 직접 추가하거나 "로그로 규칙 추천받기"를 눌러보세요.</div>';

  const sugg = _aiRuleSuggestions.length ? `
    <div style="margin-top:10px;padding:10px 12px;background:var(--surface2);border-radius:8px;">
      <div style="font-size:12px;font-weight:700;margin-bottom:4px;">💡 AI 추천 규칙 — '저장' 눌러 반영, '버림'으로 제거</div>
      ${_aiRuleSuggestions.map((s, i) => `
        <div style="display:flex;gap:8px;align-items:flex-start;padding:5px 0;">
          <div style="flex:1;font-size:12.5px;line-height:1.5;">${_aiEsc(s)}</div>
          <button class="btn btn-primary btn-sm" data-rule-accept="${i}">저장</button>
          <button class="btn btn-outline btn-sm" data-rule-reject="${i}">버림</button>
        </div>`).join('')}
    </div>` : '';

  return `
    <div class="table-card" style="padding:14px 16px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;">
        <span style="font-weight:700;font-size:14px;">📌 챗봇 규칙</span>
        <span style="font-size:11px;color:var(--text3);">저장하면 배포 없이 챗봇에 바로 반영돼요(켜진 것만)</span>
        <button class="btn btn-outline btn-sm" id="airule-suggest" style="margin-left:auto;" ${_aiRulesBusy ? 'disabled' : ''}>${_aiRulesBusy ? '분석 중…' : '✨ 로그로 규칙 추천받기'}</button>
      </div>
      ${list}
      ${sugg}
      <div style="display:flex;gap:8px;margin-top:10px;">
        <input id="airule-input" placeholder="새 규칙을 한 줄로… (예: 학년 표기는 연생과 같은 축으로 본다)" style="flex:1;min-width:0;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);padding:8px 11px;border-radius:7px;font-size:12.5px;outline:none;">
        <button class="btn btn-primary btn-sm" id="airule-add">+ 추가</button>
      </div>
    </div>`;
}
function _aiRulesWire(host) {
  const addBtn = document.getElementById('airule-add');
  const inp = document.getElementById('airule-input');
  if (addBtn) addBtn.onclick = async () => { const t = inp ? inp.value : ''; if (!t.trim()) return; await _aiRulesAdd(t, 'manual'); _aiqDraw(); };
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addBtn && addBtn.onclick(); } });
  const sg = document.getElementById('airule-suggest');
  if (sg) sg.onclick = _aiRulesSuggest;
  host.querySelectorAll('[data-rule-toggle]').forEach(el => el.onchange = () => _aiRulesToggle(el.dataset.ruleToggle));
  host.querySelectorAll('[data-rule-del]').forEach(el => el.onclick = () => _aiRulesDelete(el.dataset.ruleDel));
  host.querySelectorAll('[data-rule-accept]').forEach(el => el.onclick = async () => { const i = +el.dataset.ruleAccept; const s = _aiRuleSuggestions[i]; if (s != null) { await _aiRulesAdd(s, 'suggested'); _aiRuleSuggestions.splice(i, 1); _aiqDraw(); } });
  host.querySelectorAll('[data-rule-reject]').forEach(el => el.onclick = () => { _aiRuleSuggestions.splice(+el.dataset.ruleReject, 1); _aiqDraw(); });
}

function _aiqFmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return _aiEsc(iso);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function _aiqRenderScreen() {
  const host = document.getElementById('aiq-screen');
  if (!host) return;
  if (!(typeof currentUser !== 'undefined' && currentUser && currentUser.isAdmin)) {
    host.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--text3);font-size:13px;">관리자 전용 화면입니다.</div>';
    return;
  }
  if (!window._db) { host.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--text3);">DB 연결이 없습니다.</div>'; return; }
  host.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--text3);font-size:13px;">불러오는 중…</div>';
  try {
    const snap = await window._db.collection('aiQueries').orderBy('createdAt', 'desc').limit(500).get();
    _aiqRows = snap.docs.map(d => d.data());
  } catch (e) {
    console.error('[aichat] aiQueries 로드 실패', e);
    host.innerHTML = '<div style="padding:60px 20px;text-align:center;color:var(--warn);font-size:13px;">로그를 불러오지 못했어요: ' + _aiEsc(e?.message || e) + '</div>';
    return;
  }
  await _aiRulesLoad();
  _aiqDraw();
}

// '미답변' 판정: 봇이 도구를 썼냐가 아니라 '실제로 못 답했냐'. 프롬프트가 답변불가 시 붙이는 '📝' 마커로 본다.
// (신규 로그엔 unanswered 필드가 있고, 그 전 로그는 답변 본문으로 재판정, 아주 옛 로그는 noToolMatch로 폴백)
function _aiqUnanswered(r) {
  if (typeof r.unanswered === 'boolean') return r.unanswered;
  if (r.answer) return r.answer.includes('📝');
  return !!r.noToolMatch;
}

function _aiqDraw() {
  const host = document.getElementById('aiq-screen');
  if (!host) return;
  const users = [...new Set(_aiqRows.map(r => r.userName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const total = _aiqRows.length;
  const unanswered = _aiqRows.filter(_aiqUnanswered).length;

  const adminReqCount = _aiqRows.filter(r => r.adminRequest).length;
  let rows = _aiqRows.slice();
  if (_aiqFilter.scope === 'unanswered') rows = rows.filter(_aiqUnanswered);
  else if (_aiqFilter.scope === 'request') rows = rows.filter(r => r.adminRequest);
  if (_aiqFilter.user) rows = rows.filter(r => r.userName === _aiqFilter.user);
  if (_aiqFilter.q) { const q = _aiqFilter.q.toLowerCase(); rows = rows.filter(r => (r.question || '').toLowerCase().includes(q)); }

  const bar = `
    <div class="filter-bar" style="margin-bottom:14px;">
      <span class="f-label">범위</span>
      <select class="f-sel" id="aiq-scope">
        <option value="all"${_aiqFilter.scope === 'all' ? ' selected' : ''}>전체</option>
        <option value="unanswered"${_aiqFilter.scope === 'unanswered' ? ' selected' : ''}>🔴 미답변만</option>
        <option value="request"${_aiqFilter.scope === 'request' ? ' selected' : ''}>📨 관리자요청만</option>
      </select>
      <span class="f-div"></span>
      <span class="f-label">사용자</span>
      <select class="f-sel" id="aiq-user">
        <option value="">전체</option>
        ${users.map(u => `<option value="${_aiEsc(u)}"${_aiqFilter.user === u ? ' selected' : ''}>${_aiEsc(u)}</option>`).join('')}
      </select>
      <span class="f-div"></span>
      <input class="f-search" id="aiq-q" placeholder="질문 검색…" value="${_aiEsc(_aiqFilter.q)}" style="min-width:160px;">
      <span class="f-reset" id="aiq-reset">초기화</span>
      <div style="margin-left:auto;display:flex;align-items:center;gap:10px;">
        <span style="font-size:12px;color:var(--text2);">총 <b style="color:var(--text);">${total}</b>건 · 미답변 <b style="color:var(--warn);">${unanswered}</b>건 · 요청 <b style="color:var(--accent);">${adminReqCount}</b>건</span>
        <button class="btn btn-outline btn-sm" id="aiq-refresh">↻ 새로고침</button>
      </div>
    </div>`;

  const body = rows.length ? rows.map(r => {
    const status = r.error ? '<span style="color:var(--warn);">⚠️ 오류</span>'
      : r.adminRequest ? '<span style="color:var(--accent);font-weight:700;">📨 관리자요청</span>'
      : _aiqUnanswered(r) ? '<span style="color:var(--warn);font-weight:700;">🔴 미답변</span>'
      : r.toolCalled ? '<span style="color:var(--ok,#2b8a3e);">✅ 처리</span>'
      : '<span style="color:var(--text3);">💬 응답</span>';
    // 목록에선 질문 30자·도구 인자 한 줄까지만(…), 전체는 줄을 눌러 보는 상세에서(2026-12-07, 사용자 요청). 마우스를 올리면 전체가 말풍선으로
    const qFull = (r.question || '').replace(/\s+/g, ' ').trim();
    const qShort = qFull.length > 30 ? qFull.slice(0, 30) + '…' : qFull;
    const argsFull = r.toolArgs ? JSON.stringify(r.toolArgs) : '';
    const args = argsFull ? `<div title="${_aiEsc(argsFull)}" style="font-size:10.5px;color:var(--text3);margin-top:2px;font-family:ui-monospace,monospace;max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_aiEsc(argsFull)}</div>` : '';
    return `<tr data-aiqid="${_aiEsc(r.id)}" style="cursor:pointer;">
      <td class="td-dim" style="white-space:nowrap;font-variant-numeric:tabular-nums;">${_aiqFmtTime(r.createdAt)}</td>
      <td style="white-space:nowrap;">${_aiEsc(r.userName || '—')}<div style="font-size:10px;color:var(--text3);">${_aiEsc([r.bonbu, r.dept].filter(Boolean).join(' '))}</div></td>
      <td style="min-width:220px;"><span title="${_aiEsc(qFull)}">${_aiEsc(qShort)}</span>${args}</td>
      <td class="td-dim" style="white-space:nowrap;">${_aiEsc(r.toolCalled || '—')}</td>
      <td style="white-space:nowrap;">${status}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text3);padding:40px;">${total === 0 ? '아직 질의 로그가 없습니다.' : '조건에 맞는 로그가 없습니다.'}</td></tr>`;

  const table = `
    <div class="table-card">
      <div class="tbl-wrap" style="overflow-x:auto;">
        <table>
          <thead><tr>
            <th>시각</th><th>사용자</th><th>질문</th><th>도구</th><th>상태</th>
          </tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </div>`;

  host.innerHTML = _aiRulesPanelHtml() + bar + table;
  _aiRulesWire(host);

  document.getElementById('aiq-scope').onchange = e => { _aiqFilter.scope = e.target.value; _aiqDraw(); };
  document.getElementById('aiq-user').onchange = e => { _aiqFilter.user = e.target.value; _aiqDraw(); };
  document.getElementById('aiq-q').oninput = e => { _aiqFilter.q = e.target.value; _aiqDraw(); };
  document.getElementById('aiq-reset').onclick = () => { _aiqFilter.scope = 'all'; _aiqFilter.user = ''; _aiqFilter.q = ''; _aiqDraw(); };
  document.getElementById('aiq-refresh').onclick = () => _aiqRenderScreen();
  host.querySelectorAll('tr[data-aiqid]').forEach(tr => tr.onclick = () => _aiqOpenDetail(tr.dataset.aiqid));
  // 검색 입력 후 재렌더되면 포커스가 날아가니 복원
  const qEl = document.getElementById('aiq-q');
  if (qEl && _aiqFilter.q) { qEl.focus(); qEl.setSelectionRange(qEl.value.length, qEl.value.length); }
}

// 행 클릭 → 질문·답변·메타 상세 모달 (답변이 잘 됐는지 확인용)
function _aiqOpenDetail(id) {
  const r = _aiqRows.find(x => x.id === id);
  if (!r) return;
  let ov = document.getElementById('aiq-detail-modal');
  if (!ov) { ov = document.createElement('div'); ov.className = 'modal-overlay'; ov.id = 'aiq-detail-modal'; ov.style.zIndex = '9100'; document.body.appendChild(ov); }
  const status = r.error ? `<span style="color:var(--warn);">⚠️ 오류 (${_aiEsc(r.error)})</span>`
    : r.adminRequest ? '<span style="color:var(--accent);font-weight:700;">📨 관리자 요청(인앱 알림 전송)</span>'
    : _aiqUnanswered(r) ? '<span style="color:var(--warn);font-weight:700;">🔴 미답변(기록됨)</span>'
    : r.toolCalled ? '<span style="color:var(--ok,#2b8a3e);">✅ 도구로 처리</span>' : '<span style="color:var(--text3);">💬 응답</span>';
  const metaRow = (k, v) => `<div style="display:flex;gap:10px;font-size:12px;padding:3px 0;"><span style="color:var(--text3);min-width:68px;flex-shrink:0;">${k}</span><span style="color:var(--text);word-break:break-all;">${v}</span></div>`;
  const answerHtml = r.answer
    ? `<div style="font-size:13px;line-height:1.65;color:var(--text);background:var(--surface2);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:7px;padding:12px 14px;white-space:pre-wrap;">${_aiFmt(r.answer)}</div>`
    : `<div style="font-size:12px;color:var(--text3);padding:12px 14px;background:var(--surface2);border:1px dashed var(--border2);border-radius:7px;">이 질문은 답변 저장 기능 추가 전에 기록되어 답변 내용이 없습니다.</div>`;
  ov.innerHTML = `
    <div class="modal" style="width:620px;max-width:96vw;">
      <div class="modal-head"><span class="modal-title">💬 질의 상세</span><button class="modal-close" onclick="_aiqCloseDetail()">✕</button></div>
      <div class="modal-body" style="max-height:70vh;overflow-y:auto;background:var(--bg);">
        <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border);">
          ${metaRow('사용자', `${_aiEsc(r.userName || '—')} <span style="color:var(--text3);font-size:11px;">${_aiEsc([r.bonbu, r.dept].filter(Boolean).join(' '))}</span>`)}
          ${metaRow('시각', _aiEsc(r.createdAt || ''))}
          ${metaRow('도구', _aiEsc(r.toolCalled || '— (도구 미사용)'))}
          ${r.toolArgs ? metaRow('조건', `<span style="font-family:ui-monospace,monospace;font-size:11px;">${_aiEsc(JSON.stringify(r.toolArgs))}</span>`) : ''}
          ${metaRow('상태', status)}
          ${metaRow('토큰', `입력 ${r.tokensIn || 0} · 출력 ${r.tokensOut || 0}`)}
        </div>
        <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.04em;text-transform:uppercase;margin-bottom:5px;">질문</div>
        <div style="font-size:13.5px;font-weight:600;margin-bottom:16px;">${_aiEsc(r.question || '')}</div>
        <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.04em;text-transform:uppercase;margin-bottom:5px;">AI 답변</div>
        ${answerHtml}
      </div>
      <div class="modal-foot"><button class="btn btn-primary" onclick="_aiqCloseDetail()">닫기</button></div>
    </div>`;
  ov.style.display = 'flex';
}
function _aiqCloseDetail() { const ov = document.getElementById('aiq-detail-modal'); if (ov) ov.style.display = 'none'; }

// 새로고침하면 화면(질의 로그)이 이 파일보다 먼저 열려 goScreen의 _aiqRenderScreen 호출이 건너뛰어졌다 — 로드 끝에 한 번 더(2026-11-27)
if (document.getElementById('screen-aiquery')?.classList.contains('active')) _aiqRenderScreen();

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
function _aiFilterCampaigns(a) {
  a = a || {};
  return DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!_aiCampMonthMatch(c, a)) return false;
    if (a.product && c.product !== a.product) return false;
    if (a.media && c.media !== a.media) return false;
    if (a.advertiser && (c.seller || c.adv) !== a.advertiser) return false;
    if (a.brand && c.content !== a.brand) return false;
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

// ── 도구 ①: queryCampaigns (집계) ──
function _aiToolQueryCampaigns(a) {
  a = a || {};
  const camps = _aiFilterCampaigns(a);
  const groupBy = a.groupBy || 'none';
  const keyFn = {
    team: _aiTeamLabel,
    month: c => _campKpiMonth(c),
    advertiser: c => (c.seller || c.adv || '(미지정)'),
    media: c => (c.media || '(미지정)'),
    product: c => (c.product || '(미지정)'),
    none: () => '전체',
  }[groupBy] || (() => '전체');

  const groups = {};
  const blank = g => ({ group: g, count: 0, turnover: 0, agencyFee: 0, netSales: 0, cost: 0, margin: 0, sent: 0, clicks: 0, conversions: 0 });
  camps.forEach(c => {
    const k = keyFn(c);
    const g = groups[k] || (groups[k] = blank(k));
    const amt = _stlAmt(c);
    g.count++;
    g.turnover += _campTurnover(c);
    g.agencyFee += amt.agFee || 0;
    g.netSales += _campNetSales(c);
    g.cost += amt.buyAmt || 0;
    g.margin += amt.prf || 0;
    g.sent += c.sent || 0;
    g.clicks += c.clicks || 0;
    g.conversions += (c.product === 'CPA' && c.db != null) ? c.db : 0;
  });
  const finish = g => ({
    group: g.group, count: g.count,
    turnover: Math.round(g.turnover), agencyFee: Math.round(g.agencyFee),
    netSales: Math.round(g.netSales), cost: Math.round(g.cost), margin: Math.round(g.margin),
    marginRate: g.turnover > 0 ? +(g.margin / g.turnover * 100).toFixed(1) : 0,
    sent: g.sent, clicks: g.clicks, conversions: g.conversions,
    ctr: g.sent > 0 ? +(g.clicks / g.sent * 100).toFixed(2) : null,
  });
  const rows = Object.values(groups).map(finish);
  // 합계
  const tot = blank('합계');
  Object.values(groups).forEach(g => { ['count', 'turnover', 'agencyFee', 'netSales', 'cost', 'margin', 'sent', 'clicks', 'conversions'].forEach(k => tot[k] += g[k]); });
  return {
    groupBy, rows: groupBy === 'none' ? undefined : rows, total: finish(tot),
    참고: '취급고=실청구액(VAT별도), 매출=취급고−대행료, 마진=이익. 금액 원. 성과 미입력 건은 금액 0.',
  };
}

// ── 도구 ②: listCampaigns (명단) ──
function _aiToolListCampaigns(a) {
  a = a || {};
  const limit = Math.min(Math.max(+a.limit || 20, 1), 50);
  const camps = _aiFilterCampaigns(a).slice().sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const rows = camps.slice(0, limit).map(c => ({
    id: c.id, 캠페인: _cName(c), 상품: c.product, 발송일: c.date || null, 종료일: c.dateEnd || null,
    담당: c.ops || null, 광고주: c.seller || c.adv || null, 브랜드: c.content || null, 매체: c.media || null,
    상태: c.status || null, 취급고: Math.round(_campTurnover(c)), 성과입력: _stlPerfEntered(c),
  }));
  return { total: camps.length, shown: rows.length, rows };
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
  const msg = c.msgFinal || c.msg || '';
  const links = msg.match(/https?:\/\/[^\s"'<>]+/g) || [];
  return {
    id: c.id, 캠페인: _cName(c), 상품: c.product, 발송일: c.date || null, 종료일: c.dateEnd || null,
    담당: c.ops || null, 광고주: c.seller || c.adv || null, 브랜드: c.content || null, 매체: c.media || null,
    상태: c.status || null,
    발송량: c.sent ?? null, 클릭: c.clicks ?? null, CTR: c.ctr ?? null, 전환DB수: c.product === 'CPA' ? (c.db ?? null) : null,
    타겟조건: c.target || null,
    취급고: Math.round(_campTurnover(c)), 대행료: Math.round(amt.agFee || 0), 매출: Math.round(_campNetSales(c)), 마진: Math.round(amt.prf || 0),
    성과입력완료: _stlPerfEntered(c),
    발송문구: msg || null, 추출링크: links,
  };
}

const _AI_TOOLS = { queryCampaigns: _aiToolQueryCampaigns, listCampaigns: _aiToolListCampaigns, getCampaign: _aiToolGetCampaign };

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
      conversationId: _aiConvId, turnIndex: _aiTurn++,
      toolCalled: d.toolCalled || null,
      toolArgs: d.toolArgs ? JSON.parse(JSON.stringify(d.toolArgs)) : null,
      resolved: !!d.resolved, noToolMatch: !!d.noToolMatch,
      tokensIn: d.tokensIn || 0, tokensOut: d.tokensOut || 0,
      error: d.error || null,
      createdAt: new Date().toISOString(), logDate: new Date().toISOString().slice(0, 10),
    });
  } catch (e) { console.warn('[aichat] 로그 저장 실패', e); }
}

// ── 에이전트 루프 ──
async function _aiRun(userText) {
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

    if (stop_reason === 'tool_use') {
      const results = [];
      for (const b of (content || [])) {
        if (b.type !== 'tool_use') continue;
        lastTool = b.name; lastArgs = b.input || {};
        let out;
        try { out = (_AI_TOOLS[b.name] || (() => ({ error: 'unknown tool: ' + b.name })))(b.input || {}); }
        catch (e) { out = { error: String(e?.message || e) }; }
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out) });
      }
      _aiMessages.push({ role: 'user', content: results });
      continue;
    }

    const text = (content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    _aiLog({ question: userText, toolCalled: lastTool, toolArgs: lastArgs, resolved: !!lastTool, noToolMatch: !lastTool, tokensIn: tin, tokensOut: tout });
    return text || '(빈 응답)';
  }
  _aiLog({ question: userText, toolCalled: lastTool, toolArgs: lastArgs, error: 'loop-limit' });
  return '응답을 완성하지 못했어요. 질문을 조금 더 구체적으로 해주세요.';
}

/* ───────────────────────────── 위젯 UI ───────────────────────────── */
function _aiEsc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m])); }
function _aiFmt(text) {
  // 안전 렌더: 이스케이프 후 **굵게**·줄바꿈만. (마크다운 표는 그대로 텍스트로 보임)
  let h = _aiEsc(text);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  h = h.replace(/\n/g, '<br>');
  return h;
}

function _aiInjectStyle() {
  if (document.getElementById('aic-style')) return;
  const s = document.createElement('style');
  s.id = 'aic-style';
  s.textContent = `
.aic-launch{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));z-index:9000;width:52px;height:52px;border-radius:50%;border:none;cursor:pointer;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-size:21px;box-shadow:var(--shadow-md);display:none;align-items:center;justify-content:center;}
.aic-chat{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));z-index:9001;width:380px;max-width:calc(100vw - 32px);height:560px;max-height:calc(100vh - 40px);background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-md);display:none;flex-direction:column;overflow:hidden;}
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
.aic-sugg{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;}
.aic-sug{font-size:11.5px;color:var(--text2);background:var(--surface2);border:1px solid var(--border);border-radius:14px;padding:5px 10px;cursor:pointer;}
.aic-sug:hover{border-color:var(--accent);color:var(--accent);}
.aic-typing{display:flex;gap:4px;align-items:center;padding:3px 1px;}
.aic-typing i{width:6px;height:6px;border-radius:50%;background:var(--text3);animation:aicbl 1s infinite;}
.aic-typing i:nth-child(2){animation-delay:.2s}.aic-typing i:nth-child(3){animation-delay:.4s}
@keyframes aicbl{0%,60%,100%{opacity:.25}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){.aic-typing i{animation:none;opacity:.6}}
.aic-foot{padding:11px 13px;border-top:1px solid var(--border);background:var(--surface);display:flex;gap:8px;}
.aic-foot input{flex:1;min-width:0;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);padding:9px 12px;border-radius:7px;font-size:13px;font-family:inherit;outline:none;}
.aic-foot input:focus{border-color:var(--accent);}
.aic-foot .send{background:var(--accent);color:#fff;border:none;border-radius:7px;width:40px;font-size:15px;cursor:pointer;}
.aic-foot .send:disabled{opacity:.4;cursor:default;}
`;
  document.head.appendChild(s);
}

function _aiBuild() {
  if (document.getElementById('aic-chat')) return;
  _aiInjectStyle();

  const launch = document.createElement('button');
  launch.className = 'aic-launch';
  launch.id = 'aic-launch';
  launch.title = '데이터 질문';
  launch.textContent = '✦';
  launch.onclick = _aiOpen;
  document.body.appendChild(launch);

  const chat = document.createElement('div');
  chat.className = 'aic-chat';
  chat.id = 'aic-chat';
  chat.innerHTML = `
    <div class="aic-head">
      <span class="ic">✦</span>
      <div><div class="t">데이터 질문</div><div class="s">캠페인·정산 조회</div></div>
      <div class="sp">
        <button class="aic-hbtn" id="aic-new">+ 새 대화</button>
        <button class="aic-hbtn" id="aic-min">—</button>
      </div>
    </div>
    <div class="aic-ctx" id="aic-ctx">새 대화 · 최근 5턴 기억</div>
    <div class="aic-body" id="aic-thread"></div>
    <div class="aic-foot">
      <input id="aic-in" placeholder="질문…" autocomplete="off">
      <button class="send" id="aic-send">➤</button>
    </div>`;
  document.body.appendChild(chat);

  document.getElementById('aic-new').onclick = _aiReset;
  document.getElementById('aic-min').onclick = _aiClose;
  document.getElementById('aic-send').onclick = _aiSubmit;
  document.getElementById('aic-in').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) _aiSubmit(); });

  _aiSeed();
}

function _aiOpen() {
  document.getElementById('aic-chat').style.display = 'flex';
  document.getElementById('aic-launch').style.display = 'none';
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
  d.innerHTML = `<div class="aic-a">안녕하세요 👋 캠페인·정산 데이터를 물어보세요.<br><span class="mut">예: "10월 1본부 CPA 취급고?", "성과 안 넣은 캠페인", "르노 월별 마진 추이"</span>
    <div class="aic-sugg">
      <span class="aic-sug" data-q="10월 1본부 CPA 취급고 얼마야?">10월 1본부 CPA 취급고?</span>
      <span class="aic-sug" data-q="성과 아직 안 넣은 캠페인 보여줘">성과 안 넣은 캠페인</span>
    </div></div>`;
  t.appendChild(d);
  d.querySelectorAll('.aic-sug').forEach(el => el.onclick = () => { document.getElementById('aic-in').value = el.dataset.q; _aiSubmit(); });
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
function _aiAddBot(text) {
  const tp = document.getElementById('aic-typing'); if (tp) tp.remove();
  const t = document.getElementById('aic-thread');
  const d = document.createElement('div');
  d.className = 'aic-msg a';
  d.innerHTML = `<div class="aic-a">${_aiFmt(text)}</div>`;
  t.appendChild(d); _aiScroll();
}

async function _aiSubmit() {
  if (_aiBusy) return;
  const input = document.getElementById('aic-in');
  const text = (input.value || '').trim();
  if (!text) return;
  input.value = '';
  _aiBusy = true;
  document.getElementById('aic-send').disabled = true;
  _aiAddUser(text);
  _aiAddTyping();
  let answer;
  try { answer = await _aiRun(text); }
  catch (e) { answer = '오류가 발생했어요: ' + (e?.message || e); }
  _aiAddBot(answer);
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
    if (!loggedIn) { launch.style.display = 'none'; chat.style.display = 'none'; return; }
    if (chat.style.display !== 'flex' && launch.style.display === 'none') launch.style.display = 'flex';
  }, 1200);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _aiInit);
else _aiInit();

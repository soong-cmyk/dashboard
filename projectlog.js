// ══════════════════════════════════════════════════════════
// 프로젝트로그 (projectlog.js)
//
// 목적: 광고주·프로젝트(브랜드)·캠페인·매체·내부업무에 대한 정성 기록 축적
//       기존 '캠페인 수정 이력(history)'은 시스템 자동 기록,
//       프로젝트로그는 사람이 판단해서 쓰는 맥락 기록
//
// 참조: script.js 전역 변수·함수 사용
//       DATA, SELLER_DATA, MEDIA_DATA, USERS, currentUser,
//       _campAdcost, _cName, _escHtml, toast, openModal, closeModal
//
// 제약: 기존 컬렉션 쓰기 금지 (PL_WRITABLE 참조)
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// 안전 가드 — 쓰기 가능 컬렉션 화이트리스트
// 이 파일의 모든 Firestore 접근은 _plDb() 를 거친다.
// 기존 컬렉션 접근 시 데이터 변경 대신 에러가 발생한다.
// ══════════════════════════════════════════════════════════
const PL_WRITABLE = ['projectLogs', 'projectLogHistory', 'projectLogDeleted', 'projectLogImages',
                      'projectLogComments', 'projectGoals', 'projectLogTasks',
                      'quickWriteEvents', // 빠른 작성(베타)·이어쓰기 AI 사람별 사용 기록 (2026-11-23)
                      'projectLogDrafts']; // 일지 작성 임시저장 — 사람당 문서 1개(아이디), 본인 것만 읽음 (2026-12-07)

function _plDb(name) {
  if (!PL_WRITABLE.includes(name)) {
    throw new Error(`🔴 projectlog.js는 '${name}' 컬렉션에 접근할 수 없습니다`);
  }
  if (!window._db) throw new Error('Firestore 미초기화');
  const col = window._db.collection(name);
  return name === 'projectLogs' ? _plLogsCol(col) : col;
}
// '바뀐 것만 받기'(2026-12-02)를 위해 projectLogs에 쓰는 모든 곳을 한 군데서 감싼다:
//  · set/update에 syncAt(서버 시각)을 붙임 — 다른 사람 화면이 'syncAt이 마지막으로 본 시각 이후'인 일지만 받는다
//  · searchText(검색용 사본)는 저장하지 않음 — 받은 뒤 화면에서 만든다(_plBuildSearchText). 용량 약 8% 절약
//  · delete 때 projectLogTombstones/{id}에 '지웠다' 표시 — 바뀐 것만 받는 쪽은 지운 걸 알 방법이 따로 없어서
function _plSyncStamp(data) {
  const o = { ...data };
  delete o.searchText;
  o.syncAt = firebase.firestore.FieldValue.serverTimestamp();
  return o;
}
function _plLogsCol(col) {
  const wrapDoc = ref => new Proxy(ref, {
    get(t, p) {
      if (p === 'set') return (data, opts) => t.set(_plSyncStamp(data), opts);
      if (p === 'update') return data => t.update(_plSyncStamp(data));
      if (p === 'delete') return () => t.delete().then(r => {
        window._db.collection('projectLogTombstones').doc(t.id)
          .set({ id: t.id, syncAt: firebase.firestore.FieldValue.serverTimestamp() })
          .catch(e => console.error('[projectlog] 삭제 표시 저장 실패:', e));
        return r;
      });
      const v = t[p];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
  return new Proxy(col, {
    get(t, p) {
      if (p === 'doc') return (...a) => wrapDoc(t.doc(...a));
      const v = t[p];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

// ══════════════════════════════════════════════════════════
// 상수
// ══════════════════════════════════════════════════════════

const PL_LOG_TYPES = ['운영', '요청', '제안', '이슈', '대응', '결과', '계약', '보상', '피드백', '회고', '자료', '시스템제약'];
// 작성 모달 유형 선택 — 예전엔 "새로 시작할 때 실제로 쓰는 5개"로 좁혔었는데(대응/결과는 이어쓰기
// 때만 보임), 이어쓰기가 아니어도 대응/결과부터 바로 쓰고 싶다는 요청으로 이어쓰기 전용 목록을
// 없애고 작성 화면 처음부터 전부 보여준다(2026-09-15, 사용자 요청 — 계약/보상 신규 추가도 같이).
// "시스템제약"은 뜻이 더 와닿는 "매체정보"로 표시만 바꾸고, 저장되는 값(logType)은 기존과 동일하게
// "시스템제약"을 그대로 써서 매체 지식 자동 집계 등 기존 로직과 어긋나지 않게 한다(2026-09-10, 사용자 요청).
// 피드백/회고/자료는 여전히 존재하는 값이지만(기존 데이터·엑셀 업로드는 그대로) 실무에서 새로
// 고르는 용도로는 안 쓰여서 이 목록엔 안 넣는다.
const PL_LOG_TYPES_FILTER = ['운영', '요청', '제안', '이슈', '대응', '결과', '계약', '보상', '시스템제약', '특기사항'];
const PL_LOG_TYPE_DISPLAY = { 시스템제약: '매체정보' };
function _plTypeLabel(t) { return PL_LOG_TYPE_DISPLAY[t] || t; }
// 유형 select용 <option> 목록 — 고정 유형(PL_LOG_TYPES_FILTER)에, 지금 값이 그 목록에 없으면
// (예: 엑셀 업로드 등으로 들어온 레거시 유형) 그 값도 끼워넣어 선택이 조용히 다른 값으로
// 바뀌지 않게 한다.
function _plTypeSelectOptions(currentType) {
  let opts = PL_LOG_TYPES_FILTER.map(t => `<option value="${t}" ${currentType === t ? 'selected' : ''}>${_plTypeLabel(t)}</option>`).join('');
  if (currentType && !PL_LOG_TYPES_FILTER.includes(currentType)) {
    opts += `<option value="${_escHtml(currentType)}" selected>${_escHtml(currentType)}</option>`;
  }
  return opts;
}

const PL_TYPE_COLOR = {
  운영:   { bg: '#eceef0', fg: '#495057' },
  요청:   { bg: '#e3fafc', fg: '#0b7285' },
  제안:   { bg: '#e7f5ff', fg: '#1864ab' },
  이슈:   { bg: '#fff5f5', fg: '#c92a2a' },
  대응:   { bg: '#fff4e6', fg: '#d9480f' },
  결과:   { bg: '#ebfbee', fg: '#2b8a3e' },
  계약:   { bg: '#fff0f6', fg: '#a61e4d' },
  보상:   { bg: '#f4fce3', fg: '#5c940d' },
  피드백: { bg: '#f8f0fc', fg: '#9c36b5' },
  회고:   { bg: '#f3f0ff', fg: '#5f3dc4' },
  자료:   { bg: '#e6fcf5', fg: '#0ca678' },
  시스템제약: { bg: '#fff9db', fg: '#997404' },
  특기사항: { bg: '#fff3bf', fg: '#92400e' },
  회의:   { bg: '#f3f0ff', fg: '#7048e8' }, // 회의록(kind:'meeting') 전용 — 작성 창 유형 목록엔 없음(2026-12-10)
};

const PL_SUMMARY_PH = {
  운영:   '예) 8월 소재 2종 전달, 방학 선물 문구 확정',
  요청:   '예) 국민카드 준회원 타겟 조회 가능 범위 문의',
  제안:   '예) 8월 문자 10만건 부킹 제안 — 단가 50만원 기준',
  이슈:   '예) 0709 캠페인 모수 부족 → 조건 확장 필요',
  대응:   '예) 발송시간 14시→11시 변경 협의 완료',
  결과:   '예) 발송 49,800 / CTR 1.8%',
  계약:   '예) 8월 계약서 서명 완료, 단가 50만원 확정',
  보상:   '예) 발송 미달분 20만건 보상 다음달 이월 합의',
  피드백: '예) CTR 개선은 인정, 발송량 미달 보완 요청',
  회고:   '예) 부킹 전 모수 확인 누락 → D-14 사전조회 원칙',
  자료:   '예) 공용드라이브 : 업무폴더 D:\\단비교육',
  시스템제약: '예) KT는 동일 광고주 주 1회 발송만 허용',
  특기사항: '예) 발송 전 QA 필수 · 링크 트래킹 설정 확인',
};

const PL_DRAFT_KEY = 'pl_draft_' + (currentUser?.id || 'anon');

// ══════════════════════════════════════════════════════════
// 상태
// ══════════════════════════════════════════════════════════

// PL_LOGS는 여러 구독(최근 N개월 기본 + 필요할 때 여는 광고주/매체/전체 구독)의 결과를 합친 파생 배열이다.
// 원본은 _plLogsMap(id→doc)에 쌓이고, 구독이 새로 들어올 때마다 PL_LOGS를 다시 정렬해서 만든다.
let PL_LOGS = [];
let _plLogsMap = new Map();
let PL_STATE = {
  tab: 'date',                // 'date' | 'log' | 'advertiser' | 'campaign' | 'media' | 'internal' | 'mine'
  advDetailCompany: null,    // 광고주 탭에서 상세 화면으로 드릴다운했을 때만 값 존재
  mediaDetailCompany: null,  // 매체 탭에서 상세 화면으로 드릴다운했을 때만 값 존재
  internalDetailClient: null, // 내부업무 탭에서 상세 화면으로 드릴다운했을 때만 값 존재
};
let _plWatchStarted = false;
let _plExpanded = new Set();
let _plPage = 1;
const PL_PAGE_SIZE = 30;
// 회의록(맨 끝 '회의록' 절) 상태 — 파일 위쪽에 둠: 파일을 읽는 도중 화면이 그려지면(plRenderActiveTab → 내 할 일 건수)
// 아래쪽 let/const는 아직 초기화 전이라 오류가 나고 파일 나머지가 통째로 멈췄음(2026-12-11)
const PL_MTG_GEN_LABELS = new Set(['일시·장소', '참석', '요약', '조건', '할 일']);
const PL_MTG_TMP_TTL = 7 * 864e5;
let _plMtg = null;          // 작성·수정 중인 회의록
let _plMtgPartyCache = [];  // 상대 회사 검색 결과
let _plMtgUserCache = [];   // 우리 쪽 참석자 검색 결과
let _plMtgTmpT = null;
let _plMtgOfferItems = [];
let _plMtgLinkCtx = null, _plMtgLinkCache = [];
let _plTodoOpenByTab = { mine: false /* 회의록 진입점 숨김(12-14) 동안 꺼 둠 — 원래 true */, meeting: false }, _plTodoShowDone = false; // '내 할 일' 펼침 — 나의 일지는 처음부터 켜짐, 회의록 탭은 꺼짐(12-11 사용자 요청)
let _plMtgWatchStarted = false;
let _plMtgSel = null, _plMtgViewKey = '', _plMtgShowN = 60, _plMtgMobileView = false;
const PL_MTG_SHOW_STEP = 60;
let _plMtgUploads = {}; // 회의록 첨부파일 올리는 중 { 키: { name, pct, d } }
let _plTui = null, _plTuiP = null, _plTuiSeq = 0; // 회의록 내용 편집기(Toast UI) 인스턴스·불러오기 약속·마운트 순번
const PL_MD_BULLET = /^(\s*)([-*•·]|ㄴ)\s+/;
const PL_MD_NUM = /^(\s*)(\d+)[.)]\s+/;
const PL_MD_CSS = `.md-gap{height:.7em}.md-hr{border:none;border-top:1px solid #e3e6f0;margin:10px 0}.md-h{font-weight:700;margin:10px 0 4px}.md-h1{font-size:1.25em}.md-h2{font-size:1.12em}.md-h3{font-size:1.02em}.md-li{display:flex;gap:7px}.md-mk{flex-shrink:0;color:#5c6380;min-width:.8em}.md-num{min-width:1.4em;text-align:right}.md-p,.md-li>span:last-child{white-space:pre-wrap;overflow-wrap:anywhere}.md-q{border-left:3px solid #cdd1e0;padding:2px 10px;color:#5c6380;margin:2px 0}.md-done>span:last-child{text-decoration:line-through;color:#9da3bc}.md-task.on{color:#2f9e44}`;

// toISOString()은 UTC로 변환한 뒤 자르기 때문에 한국(UTC+9)에서는 자정~오전9시 사이거나
// 날짜 연산(하루 이동 등) 뒤에 호출하면 로컬 날짜가 하루 밀리거나 당겨질 수 있다.
// 날짜 "문자열"이 필요한 곳은 전부 이 로컬 기준 포맷터를 쓴다 (타임스탬프 용도의 순수 toISOString()은 그대로 둠).
function _plFmtDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function _plFmtHHMM(iso) {
  const t = new Date(iso);
  return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
}
// createdAt/changedAt은 toISOString()(UTC)로 저장되므로, 표시 시 new Date()로 로컬(한국)시간 변환 필수.
// 문자열을 그대로 잘라 쓰면 UTC가 그대로 노출돼 실제보다 9시간 느리게 보인다.
function _plFmtDateTimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const y = String(d.getFullYear()).slice(2);
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${y}.${mo}.${day} ${hh}:${mi}`;
}
function _plTodayStr() { return _plFmtDateLocal(new Date()); }
// '일지' 탭 데이트피커 기본값 — 원래 캠페인 목록처럼 "이번 달"이었는데, 월초마다 목록이 비는 문제로
// "오늘 기준 30일 전 ~ 종료일 없음"으로 바꿨다(2026-10-23, 사용자 요청). 종료일을 비워 앞날짜로 미리
// 적어둔 일지도 보이게 하고, 라벨은 "~ 계속"으로 표시한다(데이트피커 openEnd 옵션과 같은 문구).
const PL_LOG_DEFAULT_DAYS = 30;
const PL_OPEN_END_LABEL = '계속';
function _plDefaultLogRange() {
  const d = new Date();
  d.setDate(d.getDate() - PL_LOG_DEFAULT_DAYS);
  const from = _plFmtDateLocal(d);
  return { from, to: '', label: `${from.replace(/-/g, '.')}. ~ ${PL_OPEN_END_LABEL}` };
}

// ── 클릭 고정 말풍선 (script.js의 tax-memo-bubble과 같은 패턴 — projectlog 전용으로 독립 구현) ──
// 호버로 미리보기, 클릭하면 고정(sticky)돼서 안 사라지고, 바깥(.pl-bubble-cell 밖)을 클릭하면 닫힘
function _plBubbleEl() {
  let b = document.getElementById('pl-bubble');
  if (!b) {
    b = document.createElement('div');
    b.id = 'pl-bubble';
    b.style.cssText = 'display:none;position:fixed;z-index:9999;max-width:300px;padding:8px 12px;background:#333;color:#fff;font-size:12px;border-radius:6px;line-height:1.5;word-break:break-all;box-shadow:0 4px 16px rgba(0,0,0,.3);';
    document.body.appendChild(b);
  }
  return b;
}
function _plBubblePos(el, b, dx, dy) {
  const r = el.getBoundingClientRect();
  const bw = 300;
  let top = r.bottom + 6 + (dy || 0);
  let left = r.left + (dx || 0);
  if (left + bw > window.innerWidth - 8) left = window.innerWidth - bw - 8;
  if (left < 8) left = 8;
  if (top < 8) top = 8;
  b.style.top = top + 'px';
  b.style.left = left + 'px';
}
function plShowBubble(el, text, dx, dy) {
  if (!text) return;
  const b = _plBubbleEl();
  if (b.dataset.sticky === '1') return;
  b.dataset.sticky = '0';
  b.style.pointerEvents = 'none';
  b.textContent = text;
  b.style.display = 'block';
  _plBubblePos(el, b, dx, dy);
}
function plShowBubbleSticky(el, text, dx, dy) {
  if (!text) return;
  const b = _plBubbleEl();
  b.dataset.sticky = '1';
  b.style.pointerEvents = 'auto';
  b.innerHTML = `<span onclick="event.stopPropagation();plHideBubble()" style="position:absolute;top:5px;right:8px;cursor:pointer;font-size:14px;color:#bbb;line-height:1;padding:2px;">✕</span><span style="display:block;padding-right:20px;">${_escHtml(text)}</span>`;
  b.style.display = 'block';
  _plBubblePos(el, b, dx, dy);
}
function plHideBubble() {
  const b = document.getElementById('pl-bubble');
  if (!b) return;
  b.style.display = 'none';
  b.dataset.sticky = '0';
  b.innerHTML = '';
}
document.addEventListener('click', e => {
  const b = document.getElementById('pl-bubble');
  if (!b || b.dataset.sticky !== '1') return;
  if (!e.target.closest('.pl-bubble-cell')) plHideBubble();
});
// 대상 검색 콤보(pl-tgt-list-N) — 리스트 바깥을 클릭하면 닫는다. onmousedown으로 항목을 고르면
// 그 안에서 이미 display:none 처리되므로 여기선 "그냥 바깥 클릭"만 신경 쓰면 된다.
document.addEventListener('click', e => {
  document.querySelectorAll('[id^="pl-tgt-list-"]').forEach(list => {
    if (list.style.display === 'none') return;
    if (!e.target.closest('.combo-wrap')?.contains(list)) list.style.display = 'none';
  });
});

// ══════════════════════════════════════════════════════════
// 데이터 구독
// ══════════════════════════════════════════════════════════

// 일지가 계속 쌓이면 컬렉션 전체를 매번 구독하는 게 부담스러워져서(초기로딩 느려짐·Firestore 읽기비용 증가),
// 기본은 최근 몇 개월만 실시간 구독하고, 광고주상세/매체상세처럼 "그 대상의 전체 이력"이 꼭 필요한 화면에
// 들어갈 때만 그 범위를 추가로 구독한다. 자유 텍스트 검색은 범위를 특정할 수 없어서 그때는 전체를 연다.
const PL_RECENT_MONTHS = 2;
function _plRecentCutoff() {
  const d = new Date();
  d.setMonth(d.getMonth() - PL_RECENT_MONTHS);
  return d.toISOString().slice(0, 10);
}
let _plLogsLoadMarked = false; // 처음 불러오는 중 표시용(script.js _loadStart)
// _plApplySnapshot은 서버 확인(_fbMarkSynced)을 하므로 이걸 쓰는 구독은 전부 메타데이터 알림도 받는다(2026-12-07).
// 빠지면 서버 확인이 안 와서 저장이 막힐 수 있다 — check-refs.js D항목이 검사.
function _plMeta() { return typeof _FB_META !== 'undefined' ? _FB_META : { includeMetadataChanges: true }; }
function _plApplySnapshot(snap) {
  if (window._loadDone) window._loadDone('projectLogs');
  if (typeof _fbMarkSynced === 'function') _fbMarkSynced('projectLogs', snap);
  if (typeof _fbMetaOnly === 'function' && _fbMetaOnly(snap)) return; // 데이터 변화 없는 메타데이터 알림
  snap.docChanges().forEach(ch => {
    if (ch.type === 'removed') _plLogsMap.delete(ch.doc.id);
    else _plLogsMap.set(ch.doc.id, _plPrepLog(ch.doc.data()));
  });
  _plRebuildLogs();
  if (_plSyncReady) _plCacheSaveSoon();
}
// 받은 일지 손질: 검색용 사본은 여기서 만들고(저장 안 함), 서버 시각(syncAt) 최댓값을 기억해 다음 접속 때 그 뒤 것만 받는다
function _plPrepLog(l) {
  l.searchText = _plBuildSearchText(l);
  const ts = _plTsMs(l.syncAt);
  if (ts > _plSyncMaxTs) _plSyncMaxTs = ts;
  return l;
}
function _plTsMs(v) {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  return v.seconds != null ? v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6) : 0;
}

// ══ 일지 '바뀐 것만 받기' (2026-12-02, 사용자 요청) ══
// 예전엔 일지 메뉴를 열 때마다 약 2,070건을 서버에서 처음부터 다시 받았다. 이제
//  ① 한 번 받은 일지 전체를 이 브라우저 저장소(IndexedDB 'dash-cache')에 두고, 열면 거기서 바로 그린다
//  ② 서버에는 '마지막으로 본 서버 시각(syncAt) 이후 바뀐 일지'와 '그 뒤 지운 일지 표시'만 구독한다(실시간 반영도 이걸로)
//  ③ 하루에 한 번(20시간 지나면)은 전체를 다시 받아 저장소를 새로 맞춘다 — 예전 코드 탭·일괄 도구처럼
//     syncAt 없이 쓴 변경이나 '지웠다' 표시 없이 지운 것을 놓치지 않게
// 저장소를 못 쓰는 브라우저면 예전 방식(_plWatchLogsStaged: 최근 1주일 → 진행중 → 2개월)으로 받는다.
// 로그아웃하면 저장소를 지운다(script.js logout).
const PL_CACHE_DB = 'dash-cache', PL_CACHE_KEY = 'projectLogs.v1', PL_FULL_EVERY_MS = 20 * 3600e3;
let _plSyncP = null, _plSyncReady = false, _plSyncMaxTs = 0, _plFullAt = 0, _plSaveT = null;
function _plIdb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(PL_CACHE_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function _plIdbGet(k) {
  const db = await _plIdb();
  return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function _plIdbPut(k, v) {
  const db = await _plIdb();
  return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
}
window._plCacheClear = () => new Promise(res => {
  try { const r = indexedDB.deleteDatabase(PL_CACHE_DB); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch (e) { res(); }
  setTimeout(res, 800);
});
function _plCacheSaveSoon() { clearTimeout(_plSaveT); _plSaveT = setTimeout(_plCacheSave, 1500); }
async function _plCacheSave() {
  try {
    const logs = [..._plLogsMap.values()].map(l => { const o = { ...l }; delete o.searchText; o.syncAt = _plTsMs(o.syncAt) || null; return o; });
    await _plIdbPut(PL_CACHE_KEY, { v: 1, maxTs: _plSyncMaxTs, fullAt: _plFullAt, logs });
  } catch (e) { console.error('[projectlog] 일지 저장소 쓰기 실패:', e); }
}
function _plSyncMarkReady() {
  if (!_plSyncReady) {
    _plSyncReady = true;
    _plFullyWatching = true; // 전체가 이 브라우저에 있으니 광고주·매체·날짜별 추가 구독은 필요 없음
  }
  _plRebuildLogs();
  if (window._loadDone) window._loadDone('projectLogs');
}
async function _plFullFetch() {
  const t0 = Date.now();
  const snap = await _plDb('projectLogs').get();
  _plLogsMap.clear();
  snap.forEach(d => _plLogsMap.set(d.id, _plPrepLog(d.data())));
  _plFullAt = t0;
  if (typeof _fbMarkSynced === 'function') _fbMarkSynced('projectLogs', snap); // 서버에서 전체를 받았으면 그 자체로 최신 확인
  _plSyncMarkReady();
  _plCacheSaveSoon();
}
function _plSyncListen() {
  // 서버 시각을 본 적 있으면 그 5분 전부터, 없으면(아직 syncAt 붙은 일지가 없음) 이 PC 시각 기준 하루 전부터 — 시계가 틀려도 놓치지 않게
  const since = _plSyncMaxTs ? _plSyncMaxTs - 5 * 60e3 : Date.now() - 24 * 3600e3;
  const ts = firebase.firestore.Timestamp.fromMillis(since);
  // 메타데이터 알림(_FB_META)도 받아야 한다 — 캐시에 있던 결과와 서버 결과가 같으면 서버 확인은 '데이터 변화 없는 알림'이라,
  // 이게 없으면 fromCache:false가 영영 안 와서 _fbSynced.projectLogs가 안 켜지고 일지 저장이 막혔다
  // (12-04 저녁 서동국 일지 저장 7번 실패 — 저녁엔 다른 사람 일지 변경이 없어 계속 막힘. 11-24 같은 버그를 12-02 이 구독에서 다시 만듦).
  _plDb('projectLogs').where('syncAt', '>', ts)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 바뀐 일지 구독 오류', err));
  window._db.collection('projectLogTombstones').where('syncAt', '>', ts).onSnapshot(snap => {
    let changed = false;
    snap.docChanges().forEach(ch => {
      if (ch.type === 'removed') return;
      const cur = _plLogsMap.get(ch.doc.id);
      // 지운 뒤 같은 id로 다시 만든 일지(특기사항 일지 등)는 지우지 않음
      if (cur && _plTsMs(cur.syncAt) <= _plTsMs(ch.doc.data().syncAt)) { _plLogsMap.delete(ch.doc.id); changed = true; }
    });
    if (changed) { _plRebuildLogs(); _plCacheSaveSoon(); }
  }, err => console.error('[projectlog] 지운 일지 구독 오류', err));
}
// 저장 직전 서버 확인(_fbIdGuard가 부름) — 구독 알림을 기다리지 않고 '마지막으로 본 시각 이후 바뀐 일지'를 서버에서 직접 받아
// 번호 계산용 목록을 맞춘 뒤 최신 확인으로 친다. 서버에 닿기만 하면 저장이 막히지 않게(2026-12-07).
window._plServerCatchUp = async () => {
  const since = _plSyncMaxTs ? _plSyncMaxTs - 5 * 60e3 : Date.now() - 24 * 3600e3;
  const snap = await _plDb('projectLogs').where('syncAt', '>', firebase.firestore.Timestamp.fromMillis(since)).get({ source: 'server' });
  snap.forEach(d => _plLogsMap.set(d.id, _plPrepLog(d.data())));
  _plRebuildLogs();
  if (typeof _fbMarkSynced === 'function') _fbMarkSynced('projectLogs', snap);
};
function _plSyncStart() {
  if (_plSyncP) return _plSyncP;
  if (!window._db || typeof indexedDB === 'undefined') return Promise.reject(new Error('저장소 없음'));
  _plSyncP = (async () => {
    let cache = null;
    try { cache = await _plIdbGet(PL_CACHE_KEY); } catch (e) { console.error('[projectlog] 일지 저장소 읽기 실패:', e); }
    if (cache && cache.v === 1 && Array.isArray(cache.logs)) {
      cache.logs.forEach(l => _plLogsMap.set(l.id, _plPrepLog(l)));
      _plSyncMaxTs = Math.max(_plSyncMaxTs, cache.maxTs || 0);
      _plFullAt = cache.fullAt || 0;
      _plSyncMarkReady(); // 저장소에 있던 것으로 바로 그림
    }
    if (!_plFullAt || Date.now() - _plFullAt > PL_FULL_EVERY_MS) await _plFullFetch(); // 처음이거나 하루 지남 — 전체 다시(저장소가 있으면 화면은 이미 떠 있음)
    _plSyncListen();
  })();
  _plSyncP.catch(() => { _plSyncP = null; });
  return _plSyncP;
}
// 이어쓰기 체인을 거슬러 올라가다 최근 구독 범위 밖이라 아직 안 불러온 이전 기록을 만나면 그 기록만
// ID로 따로 구독한다 — 일지 탭이 체인의 마지막 기록만 보여주게 되면서(_plCollapseChains) 이전 기록을 볼
// 방법이 펼침 타임라인뿐이라, 2개월보다 긴 체인의 '↩ 이전 N건' 숫자와 타임라인이 잘리지 않게(2026-10-23).
// 불러오면 다시 그려지고, 그 기록의 이전 기록도 같은 방식으로 이어서 불러온다.
let _plWatchedLogIds = new Set();
function _plEnsureLogLoaded(id) {
  if (!id || _plFullyWatching || _plLogsMap.has(id) || _plWatchedLogIds.has(id) || !window._db) return;
  _plWatchedLogIds.add(id);
  _plDb('projectLogs').doc(id).onSnapshot(doc => {
    if (doc.exists) _plLogsMap.set(doc.id, doc.data());
    else _plLogsMap.delete(doc.id);
    _plRebuildLogs();
  }, err => console.error('[projectlog] 이전 기록 구독 오류', err));
}
// 처음 열 때 구독이 30개 넘게(최근 2개월 + 진행중 + 옛 진행중의 이어쓰기 10개씩 29개 …) 각자 따로 도착해서,
// 도착할 때마다 화면 전체를 다시 그리느라 로딩이 오래 걸렸다(2026-11-30). 목록(PL_LOGS)은 바로 갱신하고
// 화면 다시 그리기만 짧게 모아서 한 번에 한다.
let _plRenderTimer = null;
function _plRebuildLogs() {
  PL_LOGS = [..._plLogsMap.values()].sort((a, b) => (b.logDate || '').localeCompare(a.logDate || '')
                                                  || (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (_plRenderTimer) return;
  _plRenderTimer = setTimeout(() => { _plRenderTimer = null; _plRenderAfterLogs(); }, 80);
}
function _plRenderAfterLogs() {
  if (document.getElementById('screen-projectlog')?.classList.contains('active')) {
    if (typeof plRenderActiveTab === 'function') plRenderActiveTab();
  }
  // 캠페인 상세화면이 열려 있으면 인라인 일지도 같이 갱신 (새 일지 저장·이어쓰기 등 실시간 반영)
  if (document.getElementById('screen-detail')?.classList.contains('active') &&
      document.querySelector('.d-camplog-mount') &&
      typeof currentDetailId !== 'undefined' && currentDetailId) {
    _plRenderInlineCampLog(currentDetailId);
  }
}
// 단계별로 받기(2026-12-02, 사용자 요청 — 처음 열 때 약 2,070건을 한꺼번에 받느라 오래 걸렸음)
//  ① 최근 1주일 일지 → 받자마자 화면에 표시
//  ② 이전부터 진행중(진척률 100% 미만, 기간 무관) + 그걸 이어쓴 기록
//  ③ 최근 2개월 중 나머지(1주일보다 오래된 것)
// 다음 단계는 앞 단계의 서버 응답이 온 뒤(최대 1.5초 기다림)에 시작 — 같은 연결에서 큰 응답이 작은 응답을 밀지 않게.
// ②·③을 받는 동안은 오른쪽 위 '업데이트 중'(0.4초 넘을 때만)으로 알림.
const PL_FIRST_DAYS = 7;
function _plFirstCutoff() {
  const d = new Date();
  d.setDate(d.getDate() - PL_FIRST_DAYS);
  return d.toISOString().slice(0, 10);
}
// 첫 서버 응답(캐시 말고)이 오거나 ms가 지나면 next()를 한 번만 부른다
function _plAfterFirstServer(ms, next) {
  let fired = false;
  const go = () => { if (!fired) { fired = true; next(); } };
  setTimeout(go, ms);
  return snap => { if (snap && snap.metadata && !snap.metadata.fromCache) go(); };
}
function _plWatchLogs() {
  if (_plWatchStarted || !window._db) return;
  _plWatchStarted = true;
  if (_plSyncReady) { _plRebuildLogs(); return; } // 접속 직후 미리 받아 둠(_plSyncStart) — 바로 그림
  if (window._loadStart && !_plLogsLoadMarked) { _plLogsLoadMarked = true; window._loadStart('projectLogs'); }
  _plSyncStart().catch(e => {
    console.error('[projectlog] 바뀐 것만 받기 실패 — 예전 방식으로 받음:', e);
    _plWatchLogsStaged();
  });
}
function _plWatchLogsStaged() {
  const meta = typeof _FB_META !== 'undefined' ? _FB_META : {};
  const weekCut = _plFirstCutoff(), recentCut = _plRecentCutoff();
  let restPending = true;
  const busy = d => { if (typeof _miniN !== 'undefined' && typeof _loadApply === 'function') { _miniN = Math.max(0, _miniN + d); _loadApply(); } };
  busy(+1); // ②·③ 끝날 때까지
  // ③ 2개월 중 1주일보다 오래된 나머지
  const stage3 = () => {
    if (weekCut <= recentCut) { if (restPending) { restPending = false; busy(-1); } return; }
    try {
      _plDb('projectLogs').where('logDate', '>=', recentCut).where('logDate', '<', weekCut)
        .onSnapshot(meta, snap => {
          _plApplySnapshot(snap);
          if (restPending && !snap.metadata.fromCache) { restPending = false; busy(-1); }
        }, err => { console.error('[projectlog] 나머지 구독 오류', err); if (restPending) { restPending = false; busy(-1); } });
    } catch (e) { console.error('[projectlog] 나머지 구독 실패', e); if (restPending) { restPending = false; busy(-1); } }
  };
  // ② 이전부터 진행중 → 응답 오면 ③
  const stage2 = () => _plWatchOpenLogs(_plAfterFirstServer(1500, stage3));
  // ① 최근 1주일 → 응답 오면 ②
  try {
    const onFirst = _plAfterFirstServer(1500, stage2);
    _plDb('projectLogs').where('logDate', '>=', weekCut)
      .onSnapshot(meta, snap => { _plApplySnapshot(snap); onFirst(snap); }, err => { console.error('[projectlog] 구독 오류', err); onFirst({ metadata: { fromCache: false } }); });
  } catch (e) {
    console.error('[projectlog] 구독 실패', e);
    stage2();
  }
}
// '일지' 탭 맨 위 "이전부터 진행중" 묶음은 기간과 상관없이 끝나지 않은 일지를 전부 보여줘야 해서,
// 최근 구독 범위(PL_RECENT_MONTHS) 밖이라도 진척률 100% 미만인 일지는 따로 전체 기간에서 구독한다
// (2026-10-22, 사용자 요청). 진척률이 없는(null) 일지는 쿼리에 안 잡히지만 _plLogOpen에서도 진행중이 아니다.
// 다만 진행중 판단은 "이어쓰기로 다음 기록에 넘어갔는지"도 봐야 하는데, 옛 일지를 이어쓴 기록이 이미
// 100%로 끝나 있으면 위 쿼리에도 최근 범위에도 안 잡혀 옛 일지가 계속 진행중으로 보인다 — 그래서
// 최근 범위 밖 진행중 일지에 대해서는 그 일지를 이어쓴 기록(continuedFromId)도 같이 구독한다.
let _plOpenWatchStarted = false;
let _plWatchedContinueOf = new Set();
function _plWatchOpenLogs(onSnap) {
  if (_plOpenWatchStarted || !window._db) { if (onSnap) onSnap({ metadata: { fromCache: false } }); return; }
  _plOpenWatchStarted = true;
  // 서버 응답 시점을 알아야 다음 단계를 시작하므로 메타데이터 알림도 받음(_plApplySnapshot이 메타만인 건 거름)
  _plDb('projectLogs').where('progress', '<', 100).onSnapshot(typeof _FB_META !== 'undefined' ? _FB_META : {}, snap => {
    _plApplySnapshot(snap);
    if (onSnap) onSnap(snap);
    if (_plFullyWatching) return;
    const cutoff = _plRecentCutoff();
    const ids = snap.docs.map(d => d.data())
      .filter(l => (l.logDate || '') < cutoff && !_plWatchedContinueOf.has(l.id))
      .map(l => l.id);
    ids.forEach(id => _plWatchedContinueOf.add(id));
    // in 쿼리는 값 개수 제한이 있어 10개씩 나눠 구독한다
    for (let i = 0; i < ids.length; i += 10) {
      _plDb('projectLogs').where('continuedFromId', 'in', ids.slice(i, i + 10))
        .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 이어쓰기 구독 오류', err));
    }
  }, err => { console.error('[projectlog] 진행중 구독 오류', err); if (onSnap) onSnap({ metadata: { fromCache: false } }); });
}
let _plWatchedCompanies = new Set();
let _plWatchedMedia = new Set();
let _plFullyWatching = false;
// 광고주상세(G화면)는 ①연간요약 등에서 그 광고주의 전체 이력이 있어야 정확히 계산되므로, 진입 시 그 범위를
// 통째로 별도 구독한다(이미 전체를 보고 있으면 또 열 필요 없음). 한 번 연 구독은 세션 동안 유지.
function _plEnsureCompanyLoaded(company) {
  if (!company || _plFullyWatching || _plWatchedCompanies.has(company) || !window._db) return;
  _plWatchedCompanies.add(company);
  _plDb('projectLogs').where('seller', '==', company)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 광고주별 구독 오류', err));
}
function _plEnsureMediaLoaded(media) {
  if (!media || _plFullyWatching || _plWatchedMedia.has(media) || !window._db) return;
  _plWatchedMedia.add(media);
  _plDb('projectLogs').where('media', '==', media)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 매체별 구독 오류', err));
  // 매체를 여러 개 등록한 로그는 media가 아니라 refMediaNames 배열에 들어있을 수 있어 별도로
  // 구독해야 필터에서 놓치지 않는다(2026-09-16, 매체 복수 등록 기능 추가하며 같이 대응).
  _plDb('projectLogs').where('refMediaNames', 'array-contains', media)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 매체별(참조) 구독 오류', err));
}
// 캠페인 상세화면 인라인 일지는 그 캠페인에 걸린 일지를 "등록일 이후 전부" 보여줘야 하므로,
// 최근 N개월 구독(_plWatchLogs)으로는 부족하다 — 이 캠페인 범위만 전체 기간을 별도로 구독한다.
// 직접 등록(campaignId)과 참조로 걸린 것(refCampaignIds 배열) 둘 다 끌어온다. 세션 동안 유지.
let _plWatchedCampaigns = new Set();
function _plEnsureCampaignLoaded(campaignId) {
  if (!campaignId || _plFullyWatching || _plWatchedCampaigns.has(campaignId) || !window._db) return;
  _plWatchedCampaigns.add(campaignId);
  _plDb('projectLogs').where('campaignId', '==', campaignId)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 캠페인별 구독 오류', err));
  _plDb('projectLogs').where('refCampaignIds', 'array-contains', campaignId)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 캠페인별(참조) 구독 오류', err));
}
// 자유 텍스트 검색은 광고주/매체로 범위를 좁힐 수 없어서(어느 필드에 매칭될지 모름) 이 시점엔 전체를 연다.
function _plEnsureFullyLoaded() {
  if (_plFullyWatching || !window._db) return;
  _plFullyWatching = true;
  _plDb('projectLogs').onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 전체 구독 오류', err));
}
let _plWatchedDates = new Set();
// 일자별 탭은 최근 구독 범위보다 예전 날짜로도 자유롭게 넘어갈 수 있어서, 그 날짜가 범위 밖이면 그 하루치만 따로 구독한다.
function _plEnsureDateLoaded(dateStr) {
  if (!dateStr || _plFullyWatching || dateStr >= _plRecentCutoff() || _plWatchedDates.has(dateStr) || !window._db) return;
  _plWatchedDates.add(dateStr);
  _plDb('projectLogs').where('logDate', '==', dateStr)
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[projectlog] 날짜별 구독 오류', err));
}

// ── 댓글 구독 (로그와 분리 — 로그 목록 전체 리렌더를 피하기 위함) ──
let PL_COMMENTS = [];
let _plWatchCommentsStarted = false;
// 인라인 수정 중인 댓글 id 집합 — "수정/삭제" 버튼을 누른 댓글만 여기 담겨 입력창으로 바뀐다.
let _plCommentEditing = new Set();

function _plWatchComments() {
  if (_plWatchCommentsStarted || !window._db) return;
  _plWatchCommentsStarted = true;
  try {
    _plDb('projectLogComments').onSnapshot(snap => {
      PL_COMMENTS = snap.docs.map(d => d.data());
      _plRerenderOpenComments();
      _plUpdateCommentBadges();
      // '나의 일지' 탭의 "멘션"/"댓글 단 일지" 목록은 어떤 로그가 포함되는지 자체가 PL_COMMENTS로
      // 결정되는데, 여기서 목록을 다시 그려주지 않으면 화면을 이미 연 채로 새 댓글·멘션이 들어와도
      // 반영이 안 된다(2026-09-18, 사용자 리포트 — 멘션된 일지가 목록에 안 보임).
      if (PL_STATE.tab === 'mine' && document.getElementById('screen-projectlog')?.classList.contains('active')) {
        _plRenderMineBody();
      }
    }, err => console.error('[projectlog] 댓글 구독 오류', err));
  } catch (e) {
    console.error('[projectlog] 댓글 구독 실패', e);
  }
}

// 내부업무 프로젝트의 "미리 만들어둔 테스크" — 테스크는 원래 PL_LOGS.content에 찍힌 문자열일
// 뿐 마스터데이터가 아니라서, 로그 하나 없이 이름만 미리 등록해두려면 별도로 보관할 곳이 필요하다.
// 실제 테스크 목록(_plInternalClientRows)은 이 목록과 PL_LOGS의 content를 합쳐서 만든다.
let PL_INTERNAL_TASKS = [];
let _plWatchInternalTasksStarted = false;
function _plWatchInternalTasks() {
  if (_plWatchInternalTasksStarted || !window._db) return;
  _plWatchInternalTasksStarted = true;
  try {
    _plDb('projectLogTasks').onSnapshot(snap => {
      PL_INTERNAL_TASKS = snap.docs.map(d => d.data());
      if (document.getElementById('pl-internal-tbody')) _plRenderInternalListBody();
      if (document.getElementById('pl-tab-content')?.dataset.plTab === 'internal-detail') plRenderInternalTab();
    }, err => console.error('[projectlog] 내부업무 테스크 구독 오류', err));
  } catch (e) {
    console.error('[projectlog] 내부업무 테스크 구독 실패', e);
  }
}
// 접힌 행의 💬 뱃지 — 목록 전체를 다시 그리면 열려있는 댓글 입력창의 타이핑 중인 내용이 날아가므로,
// 뱃지 span만 id로 찾아 부분 교체한다(목록 전체 리렌더를 피하는 이유는 위 _plWatchComments 주석과 동일).
function _plCommentBadgeHtml(logId) {
  const cnt = PL_COMMENTS.filter(c => c.logId === logId).length;
  return cnt ? ` <span class="form-hint" style="font-weight:700;">💬${cnt}</span>` : '';
}
function _plUpdateCommentBadges() {
  document.querySelectorAll('[id^="pl-cmt-badge-"]').forEach(el => {
    const logId = el.id.slice('pl-cmt-badge-'.length);
    el.innerHTML = _plCommentBadgeHtml(logId);
  });
}
function _plRerenderOpenComments() {
  document.querySelectorAll('[data-pl-comments-for]').forEach(el => {
    const logId = el.dataset.plCommentsFor;
    el.innerHTML = _plCommentsHtml(logId);
  });
}

// ── 광고주/브랜드 연간 목표 구독 (매출처관리와 분리 — 연도별 문서, 매출 기준) ──
let PL_GOALS = [];
let _plWatchGoalsStarted = false;

function _plWatchGoals() {
  if (_plWatchGoalsStarted || !window._db) return;
  _plWatchGoalsStarted = true;
  try {
    _plDb('projectGoals').onSnapshot(snap => {
      PL_GOALS = snap.docs.map(d => d.data());
      if (document.getElementById('screen-projectlog')?.classList.contains('active') && _plGCompany) {
        if (typeof _plGRenderAnnual === 'function') _plGRenderAnnual();
        if (typeof _plGRenderMonthly === 'function') _plGRenderMonthly();
      }
      // KPI/매출현황의 "KPI 달성률(평균)" 행과, 본부·팀별 KPI 상세의 "광고주별 KPI 달성률(평균)"
      // 행, 본부별 매출 현황 탭의 광고주 월별목표 리스트가 이 데이터를 쓰므로, 그 화면이 열려있으면
      // 같이 갱신 — renderKpiOrgTable을 빼먹으면, 화면 처음 열렸을 때 이 구독이 늦게 도착해서
      // PL_GOALS가 비어있는 채로 이미 한 번 그려진 표가 본부 접기/펼치기로 다시 그릴 때까지
      // "—"로 남아있는 문제가 있었다(2026-09-03, 사용자가 실사례로 재현).
      if (document.getElementById('screen-kpi')?.classList.contains('active')) {
        if (typeof renderKpiGrandTable === 'function') renderKpiGrandTable();
        if (typeof renderKpiOrgTable === 'function') renderKpiOrgTable();
        if (typeof _kpiActiveTab !== 'undefined' && _kpiActiveTab === 'orgsales' && typeof renderKpiOrgSales === 'function') renderKpiOrgSales();
      }
    }, err => console.error('[projectlog] 목표 구독 오류', err));
  } catch (e) {
    console.error('[projectlog] 목표 구독 실패', e);
  }
}
function _plGoalDocId(company, brand, year) {
  return `pg_${encodeURIComponent(company)}_${encodeURIComponent(brand || '_company')}_${year}`;
}
function _plGetGoal(company, brand, year) {
  return PL_GOALS.find(g => g.seller === company && (g.brand || '') === (brand || '') && g.year === year);
}
// 연간 매출 목표는 더 이상 여기서 직접 입력받지 않는다 — 월별 목표(_plSaveMonthlyGoal)
// 12개월 합으로 자동 계산해서 보여준다(2026-08-28, 두 값이 따로 놀던 문제를 없앰). DB등록수
// 목표는 실제로 어디서도 달성률 등으로 쓰이지 않는 죽은 값이라 함께 폐지 — 이제 이 연간
// 문서엔 광고주 KPI(연 단위로만 존재하는 값)만 남는다.
async function _plSaveGoal(company, brand, year, advKpiDescRaw) {
  const id = _plGoalDocId(company, brand, year);
  const advKpiDesc = brand ? (advKpiDescRaw || '').trim() : ''; // 광고주 KPI는 브랜드 단위 개념
  try {
    if (!advKpiDesc) {
      // 빈값이면 문서를 아예 지워서 "미입력" 상태로 되돌림
      await _plDb('projectGoals').doc(id).delete();
      return;
    }
    await _plDb('projectGoals').doc(id).set({
      id, seller: company, brand: brand || null, year, advKpiDesc,
      updatedAt: new Date().toISOString(), updatedBy: currentUser?.name || '',
    });
  } catch (e) {
    console.error('[projectlog] 목표 저장 실패', e);
    throw e;
  }
}
// 브랜드의 그 해 연간 매출 목표 = 월별 목표 12개월 합(_plGBrandMonths 재사용).
function _plGBrandAnnualTarget(company, brand, year) {
  return _plGBrandMonths(company, brand, year).reduce((s, m) => s + m.target, 0);
}

// ── 브랜드별 월간 목표 (매출) — 연간 목표(_plSaveGoal)와 별개 문서. ②월간요약에서 인라인 입력 ──
function _plMonthlyGoalDocId(company, brand, ym) {
  return `pgmo_${encodeURIComponent(company)}_${encodeURIComponent(brand || '')}_${ym}`;
}
function _plGetMonthlyGoal(company, brand, ym) {
  return PL_GOALS.find(g => g.kind === 'monthly' && g.seller === company && (g.brand || '') === (brand || '') && g.ym === ym);
}
// value=매출 KPI(매출 목표, 숫자) · monthKpi=광고주 월 KPI(자유 텍스트 메모) · advKpiRate=광고주 월 KPI 달성률
// (계산식 없이 담당자가 직접 입력하는 숫자, %) — 셋 다 비어있으면 문서를 지워 "미입력"으로 되돌린다.
async function _plSaveMonthlyGoal(company, brand, ym, valueRaw, monthKpiRaw, advKpiRateRaw) {
  const id = _plMonthlyGoalDocId(company, brand, ym);
  const value = +valueRaw || 0;
  const monthKpi = (monthKpiRaw || '').trim();
  const advKpiRate = (advKpiRateRaw === '' || advKpiRateRaw == null) ? null : (+advKpiRateRaw || 0);
  try {
    if (!value && !monthKpi && advKpiRate == null) { await _plDb('projectGoals').doc(id).delete(); return; }
    await _plDb('projectGoals').doc(id).set({
      id, kind: 'monthly', seller: company, brand: brand || null, ym, value,
      monthKpi: monthKpi || null, advKpiRate,
      updatedAt: new Date().toISOString(), updatedBy: currentUser?.name || '',
    });
  } catch (e) {
    console.error('[projectlog] 월간 목표 저장 실패', e);
    throw e;
  }
}
// ══════════════════════════════════════════════════════════
// 진입점 (goScreen('projectlog') 에서 호출)
// ══════════════════════════════════════════════════════════

let _plPendingTab = null; // 내부 네비게이션이 특정 탭을 지정하고 싶을 때만 사용 (예: D모달의 "프로젝트로그에서 보기")

function plInit() {
  _plInjectStyles();
  _plWatchLogs();
  _plWatchComments();
  _plWatchGoals();
  _plWatchInternalTasks();
  // 사이드바 메뉴로 진입할 때 기본으로 보이는 탭 — '일지 NEW' 비교 시안을 기본으로 둔다
  // (2026-09-16, 사용자 요청). 일자별/일지 탭 자체는 여전히 다 볼 수 있고, 처음 들어왔을 때
  // 보이는 탭만 다름. 내부에서 특정 탭 지정 시(_plPendingTab)에는 그 탭이 항상 우선.
  PL_STATE.tab = _plPendingTab || 'lognew';
  PL_STATE.advDetailCompany = null;
  _plPendingTab = null;
  // 메뉴에 다시 들어올 때마다 일자별 탭이 지난번에 보던 날짜·필터에 머물러 있지 않고 항상 오늘부터
  // 보이도록 초기화한다.
  _plDateTabDate = _plTodayStr();
  _plDateOrgFilter = '';
  _plDateWriterFilters = [];
  _plLogWriterFilters = [];
  _plRenderShell();
  // 프로젝트일지 메뉴 첫 방문 시 한 번만 자동으로 사용법 안내 — 이후엔 "❓도움말" 버튼으로만
  // 다시 볼 수 있다(2026-09-17, 사용자 요청).
  if (!localStorage.getItem('_plOnboardingSeen')) _plOpenOnboarding();
}

// ══════════════════════════════════════════════════════════
// 화면 셸 — view-tabs + 탭별 콘텐츠 영역
// ══════════════════════════════════════════════════════════

function _plRenderShell() {
  const container = document.getElementById('screen-projectlog');
  if (!container) return;
  if (!container.dataset.plReady) {
    container.innerHTML = `
      <div class="filter-bar" style="margin-bottom:10px;">
        <div class="view-tabs">
          <button class="view-tab" id="pl-vt-date" onclick="plSwitchTab('date')">일자별</button>
          <button class="view-tab" id="pl-vt-lognew" onclick="plSwitchTab('lognew')">일지</button>
          <button class="view-tab" id="pl-vt-advertiser" onclick="plSwitchTab('advertiser')">광고주</button>
          <button class="view-tab" id="pl-vt-media" onclick="plSwitchTab('media')">매체</button>
          <button class="view-tab" id="pl-vt-campaign" onclick="plSwitchTab('campaign')" style="display:none;">캠페인</button>
          <button class="view-tab" id="pl-vt-internal" onclick="plSwitchTab('internal')">내부업무</button>
          <!-- 회의록 진입점 숨김(2026-12-14 사용자 요청) — 다시 열 때 이 줄과 아래 '회의록 진입점' 주석 4곳을 같이 되살릴 것
          <button class="view-tab" id="pl-vt-meeting" onclick="plSwitchTab('meeting')">회의록</button> -->
        </div>
        <div class="view-tabs">
          <button class="view-tab" id="pl-vt-mine" onclick="plSwitchTab('mine')">나의 일지</button>
        </div>
        <button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="_plOpenOnboarding()">❓도움말</button>
        <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="help.html#log" target="_blank" rel="noopener">📖 기능 안내</a>
        <button class="btn btn-outline btn-sm" id="pl-btn-xlsx" style="display:none;" onclick="plOpenXlsxImport()">📥 엑셀 업로드</button>
        <!-- 빠른 작성(베타) 버튼 — 11/23 숨겼다가 2026-11-24 다시 표시(서버 정상 동작 확인) -->
        <button class="btn btn-sm pl-qw-open" onclick="plOpenQuickWrite()" title="메모하듯 쓰면 AI가 일지 형식으로 정리해요">✨ 빠른 작성 <span class="pl-qw-beta">베타</span></button>
        <button class="btn btn-primary btn-sm" onclick="plOpenWrite()">+ 일지 작성</button>
      </div>
      <div id="pl-tab-content"></div>
    `;
    container.dataset.plReady = '1';
  }
  // 엑셀 업로드는 대량 쓰기라 관리자·지정 사용자만 노출 — 2026-09-11, 사용자 요청으로 잠시 숨김
  // (권한 조건은 그대로 두고 버튼만 강제로 숨김 — 다시 켤 때 이 줄만 지우면 됨).
  const xlsxBtn = document.getElementById('pl-btn-xlsx');
  if (xlsxBtn) xlsxBtn.style.display = 'none'; // (currentUser?.isAdmin || currentUser?.id === 'soongeun') ? '' : 'none';
  // '일자별' 탭은 younghyun 전용(관리자는 항상 예외 — pl-btn-xlsx와 동일한 관례) — 그 외
  // 사용자는 탭 버튼을 아예 숨기고, 기본 진입 탭이었던 'date'였으면(PL_STATE 기본값) '일지'
  // 탭으로 대신 진입시킨다(2026-09-10, 사용자 요청).
  const dateBtn = document.getElementById('pl-vt-date');
  if (dateBtn) dateBtn.style.display = _plCanViewDateTab() ? '' : 'none';
  if (PL_STATE.tab === 'date' && !_plCanViewDateTab()) PL_STATE.tab = 'lognew';
  _plUpdateTabButtons();
  plRenderActiveTab();
}
function _plCanViewDateTab() { return !!currentUser?.isAdmin || ['younghyun', 'janghwan', 'soongeun', 'wonjoon'].includes(currentUser?.id); }
function _plUpdateTabButtons() {
  ['advertiser', 'campaign', 'lognew', 'media', 'date', 'mine', 'internal', 'meeting'].forEach(t => {
    document.getElementById(`pl-vt-${t}`)?.classList.toggle('active', PL_STATE.tab === t);
  });
}
// 일지 표에서 광고주/매체/내부 상세로 드릴다운할 때 goScreen과 같은 방식으로 스크롤을 맨 위로
// 올린다 — 화면 전환이 아니라 탭 안에서만 내용이 바뀌는 거라 goScreen의 scrollTop=0이 안 타서,
// 목록 아래쪽에서 누르면 상세 화면이 스크롤된 채로(위쪽 헤더가 안 보이는 채로) 열렸다
// (2026-09-11, 사용자 리포트).
function _plScrollContentTop() {
  window.scrollTo({ top: 0, behavior: 'instant' });
  const contentEl = document.querySelector('.content');
  if (contentEl) contentEl.scrollTop = 0;
}
function plRenderActiveTab() {
  if (PL_STATE.tab === 'advertiser') plRenderAdvertiserTab();
  else if (PL_STATE.tab === 'campaign') plRenderCampaignTab();
  else if (PL_STATE.tab === 'media') plRenderMediaTab();
  else if (PL_STATE.tab === 'date') plRenderDateTab();
  else if (PL_STATE.tab === 'mine') plRenderMineTab();
  else if (PL_STATE.tab === 'internal') plRenderInternalTab();
  else if (PL_STATE.tab === 'meeting') plRenderMeetingTab();
  else if (PL_STATE.tab === 'lognew') plRenderLogNewTab();
  // old 일지 탭 삭제(2026-09-21) 이후의 안전망 — 과거 세션의 history.state.plTab이 'log'로
  // 남아있다가 뒤로가기 등으로 복원돼도 지금 쓰는 탭으로 대체한다.
  else plRenderLogNewTab();
  // '내 할 일' 건수·열린 목록(일지가 바뀌면 여기로 옴). 여기서 오류가 나도 탭 화면은 그대로 그려지게
  try { if (typeof _plMtgTodoRefresh === 'function') _plMtgTodoRefresh(); } catch (e) { console.error('[회의록] 내 할 일 갱신 실패', e); }
  // 표가 좁은 화면/확대 배율에서 컬럼이 잘려 보이는 대신, 정산·KPI 화면과 같은 방식(플로팅
  // 가로스크롤바)으로 화면 하단에 스크롤바를 띄운다 — 탭이 뭐든 렌더 직후 한 번씩 동기화
  // (2026-09-10, 사용자 요청).
  setTimeout(() => { _plFitFrame(); _plSyncFakeScroll(); }, 0);
}
/** 프로젝트일지 표 플로팅 가로스크롤바 동기화 (정산의 _stlSyncFakeScroll과 동일 패턴) */
function _plSyncFakeScroll() {
  const fake  = document.getElementById('pl-fake-scroll');
  const inner = document.getElementById('pl-fake-inner');
  if (!fake || !inner) return;
  const wrap = document.querySelector('#pl-tab-content .table-wrap');
  if (!wrap || !document.getElementById('screen-projectlog')?.classList.contains('active')) { fake.style.display = 'none'; return; }
  // 목록 틀(_plFitFrame) 안에선 표 자체 가로스크롤바가 화면 안에 보이므로 떠 있는 바는 필요 없다.
  if (_plFrameOn()) { fake.style.display = 'none'; return; }
  // 스크롤할 게 없으면(표가 화면 폭 안에 다 들어오면) 굳이 안 보여준다.
  if (wrap.scrollWidth <= wrap.clientWidth + 1) { fake.style.display = 'none'; return; }
  // display:none 상태에선 clientWidth=0이므로 먼저 표시 후 너비 계산
  fake.style.display = '';
  // fake는 .main 전체 너비, wrap은 .content 패딩 안쪽 너비 → 차이만큼 inner 너비 보정
  const widthDiff = fake.clientWidth - wrap.clientWidth;
  inner.style.width = (wrap.scrollWidth + widthDiff) + 'px';
  fake.onscroll = () => { wrap.scrollLeft = fake.scrollLeft; };
  wrap.onscroll = () => { fake.scrollLeft = wrap.scrollLeft; };
}
window.addEventListener('resize', () => {
  if (document.getElementById('screen-projectlog')?.classList.contains('active')) _plSyncFakeScroll();
});

// ── 목록 표 틀 — 화면 전체가 아니라 표 틀 안에서만 스크롤(2026-12-07, 사용자 요청) ──
// 표 하나짜리 목록(일지·나의 일지·광고주·매체·내부업무 목록)만. 상세 화면(요약+여러 표)은 전체 스크롤 그대로.
// 틀 높이 = 화면 맨 아래까지 — 틀 아래 페이지 번호·여백까지 화면 안에 들어오게 넘친 만큼 줄인다.
const _PL_FRAME_TABS = new Set(['lognew', 'mine', 'advertiser', 'media', 'internal', 'meeting']);
function _plFrameOn() {
  const tab = document.getElementById('pl-tab-content');
  return !!tab && _PL_FRAME_TABS.has(tab.dataset.plTab) && window.innerWidth > 768
    && !!document.getElementById('screen-projectlog')?.classList.contains('active');
}
function _plFitFrame() {
  const tab = document.getElementById('pl-tab-content');
  const content = document.querySelector('.content');
  if (!tab || !content) return;
  const wrap = _plFrameOn() ? tab.querySelector('.table-wrap') : null;
  tab.querySelectorAll('.table-wrap.pl-frame').forEach(w => { if (w !== wrap) { w.classList.remove('pl-frame'); w.style.height = ''; } });
  if (!wrap) return;
  wrap.classList.add('pl-frame');
  const top = wrap.getBoundingClientRect().top - content.getBoundingClientRect().top + content.scrollTop;
  let h = content.clientHeight - top;
  wrap.style.height = Math.max(240, h) + 'px';
  const over = content.scrollHeight - content.clientHeight;
  if (over > 0) { h -= over; wrap.style.height = Math.max(240, h) + 'px'; }
}
// 페이지를 넘기면 틀 안 스크롤을 맨 위로
function _plFrameToTop() { const w = document.querySelector('#pl-tab-content .pl-frame'); if (w) w.scrollTop = 0; }
let _plFitRaf = 0;
function _plFitFrameSoon() { cancelAnimationFrame(_plFitRaf); _plFitRaf = requestAnimationFrame(_plFitFrame); }
window.addEventListener('resize', _plFitFrameSoon);
// 행·필터·페이지 번호가 바뀌어 탭 내용 크기가 변하면 다시 맞춘다(행 그리는 함수가 여럿이라 한곳에서 감시).
(function _plWatchFrame() {
  const tab = document.getElementById('pl-tab-content');
  if (!tab) { setTimeout(_plWatchFrame, 300); return; }
  if (typeof ResizeObserver === 'function') new ResizeObserver(_plFitFrameSoon).observe(tab);
})();

// ══════════════════════════════════════════════════════════
// C-2. 나의 일지 — 작성한 일지 + 댓글에서 멘션된 일지, 두 섹션으로 분리
// ══════════════════════════════════════════════════════════

const _PL_MINE_THEAD = `<tr>
          <th style="width:22px;"></th><th style="width:78px;">작성일</th><th style="width:60px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr>`;
// 작성기록이 많아지면 두 표를 세로로 쌓아둔 게 스크롤이 너무 길어져서, 서브탭으로 하나씩만 보여준다.
let _plMineSubTab = 'written'; // 'written' | 'involved' | 'commented'
// 서브탭별 페이지 번호(전역 하나로 두면 탭 전환 시 엉뚱한 페이지가 뜬다). 필터·검색·토글·서브탭 전환 때 1로 리셋.
let _plMinePage = { written: 1, involved: 1, commented: 1 };
// 알림 '일지 보기 →' 점프 대상 — 접기로 숨었거나 다른 페이지에 있어도 그 기록(또는 대표 행)이 보이게,
// 다음 _plRenderMineBody 한 번이 해당 페이지로 이동+펼침 처리한 뒤 비운다. _plMineFocusRep엔 실제로
// 화면에 뜨는 대표 행 id가 담겨, 스크롤 대상(접혀 숨은 원본 대신 대표 행)으로 쓰인다.
let _plMineFocusId = null;
let _plMineFocusRep = null;
// "내가 작성한 일지" 탭 전용 필터 — 남이 댓글 단 것만. 새로고침·메뉴 재진입 시 리셋(작성자
// 필터처럼 localStorage에 남기지 않음 — 매번 걸어두면 새 댓글 놓치기 쉬움).
let _plMineCommentedOnly = false;
// "내가 작성한 일지" 탭 전용 필터 — 진짜 미완료(=진행중, _plLogOpen)인 것만 보이게/안 보이게.
let _plMineOpenOnly = false;
// "내가 작성한 일지" 탭 — 내가 공동작업자로 걸린 일지도 함께 보일지(기본 ON). 공동작업자는 멘션과 달리
// '내 일'이라 작성 탭에 합치되, 토글로 끌 수 있게 한다(2026-10-29, 사용자 요청).
let _plMineInclCollab = true;
function _plBuildMineTabSkeleton(content) {
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:14px;">
      <div class="view-tabs">
        <button class="view-tab${_plMineSubTab === 'written' ? ' active' : ''}" id="pl-mine-vt-written" onclick="_plMineSwitchSubTab('written')">내가 작성한 일지</button>
        <button class="view-tab${_plMineSubTab === 'involved' ? ' active' : ''}" id="pl-mine-vt-involved" onclick="_plMineSwitchSubTab('involved')">멘션</button>
        <button class="view-tab${_plMineSubTab === 'commented' ? ' active' : ''}" id="pl-mine-vt-commented" onclick="_plMineSwitchSubTab('commented')">댓글 단 일지</button>
      </div>
      <div class="combo-wrap" style="width:120px;">
        <input type="text" class="f-search" id="pl-mine-f-seller" placeholder="🔍 광고주" style="width:120px;">
        <div class="combo-list" id="pl-mine-f-seller-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:120px;">
        <input type="text" class="f-search" id="pl-mine-f-project" placeholder="🔍 프로젝트" style="width:120px;">
        <div class="combo-list" id="pl-mine-f-project-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:100px;">
        <input type="text" class="f-search" id="pl-mine-f-media" placeholder="🔍 매체" style="width:100px;">
        <div class="combo-list" id="pl-mine-f-media-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:160px;">
        <input type="text" class="f-search" id="pl-mine-search" placeholder="검색어" style="width:160px;padding-right:22px;" oninput="_plMineFilterChanged()">
        <span class="combo-clear" onmousedown="event.preventDefault();_clearSearchInput('pl-mine-search', _plMineFilterChanged)">✕</span>
      </div>
    </div>
    <div id="pl-todo-panel" style="display:none;"></div>
    <div class="table-card">
      <div class="table-header"><span class="card-title" id="pl-mine-title">내가 작성한 일지</span><span class="table-count" id="pl-mine-count"></span><button class="btn btn-outline btn-sm pl-progress-btn${_plMineOpenOnly ? ' pl-toggle-on' : ''}" id="pl-mine-progress-toggle" onclick="_plMineToggleOpenOnly()" style="display:${_plMineSubTab === 'written' ? '' : 'none'};" onmouseenter="_plShowFixedTip(this,'이어쓰기로 이미 이어진 옛 기록은 제외하고, 진짜 미완료(=진행중)인 것만 보여줍니다')" onmouseleave="_plHideFixedTip()">🔴 진행중 <b id="pl-mine-open-cnt">—</b>건</button><button class="btn btn-outline btn-sm${_plMineInclCollab ? ' pl-toggle-on' : ''}" id="pl-mine-collab-toggle" onclick="_plMineToggleInclCollab()" style="display:${_plMineSubTab === 'written' ? '' : 'none'};" onmouseenter="_plShowFixedTip(this,'내가 작성한 일지에 더해, 내가 공동작업자로 지정된 일지도 함께 보여줍니다')" onmouseleave="_plHideFixedTip()">👥 공동작업자 포함</button><button class="btn btn-outline btn-sm${_plMineCommentedOnly ? ' pl-toggle-on' : ''}" id="pl-mine-commented-toggle" onclick="_plMineToggleCommentedOnly()" style="display:${_plMineSubTab === 'written' ? '' : 'none'};">💬 댓글 있는 것만</button><!-- 회의록 진입점 숨김(2026-12-14): 나의 일지 '✅ 내 할 일' 버튼 — 되살릴 때 _plTodoOpenByTab.mine도 true로
<button class="btn btn-outline btn-sm" id="pl-todo-btn" onclick="plToggleMyTodos()" title="회의록 액션 아이템 중 내가 담당인 것 — 위에 펼쳐 보기">✅ 내 할 일 <span id="pl-todo-cnt"></span></button> --></div>
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
        <thead>${_PL_MINE_THEAD}</thead>
        <tbody id="pl-mine-tbody"></tbody>
      </table></div>
      <div class="pagination" id="pl-mine-pagination" style="justify-content:flex-end;gap:12px;"></div>
    </div>
  `;
  _plComboSetup('pl-mine-f-seller',  'pl-mine-f-seller-list',  _plSellerNamesWithInternalRecent,  _plMineFilterChanged);
  _plComboSetup('pl-mine-f-project', 'pl-mine-f-project-list', _plProjectNamesRecent, _plMineFilterChanged);
  _plComboSetup('pl-mine-f-media',   'pl-mine-f-media-list',   _plMediaNamesRecent,   _plMineFilterChanged);
}
// 필터·검색이 바뀌면 현재 서브탭 페이지를 1로 되돌리고 다시 그린다(페이지 이동만 _plMineGoPage가 유지).
function _plMineFilterChanged() { _plMinePage[_plMineSubTab] = 1; _plRenderMineBody(); }
function _plMineGoPage(p) { _plMinePage[_plMineSubTab] = p; _plRenderMineBody(); _plFrameToTop(); }
function _plMineSwitchSubTab(tab) {
  _plMineSubTab = tab;
  _plMinePage[tab] = 1;
  document.getElementById('pl-mine-vt-written')?.classList.toggle('active', tab === 'written');
  document.getElementById('pl-mine-vt-involved')?.classList.toggle('active', tab === 'involved');
  document.getElementById('pl-mine-vt-commented')?.classList.toggle('active', tab === 'commented');
  const commentedToggle = document.getElementById('pl-mine-commented-toggle');
  if (commentedToggle) commentedToggle.style.display = tab === 'written' ? '' : 'none';
  const collabToggle = document.getElementById('pl-mine-collab-toggle');
  if (collabToggle) collabToggle.style.display = tab === 'written' ? '' : 'none';
  const progressToggle = document.getElementById('pl-mine-progress-toggle');
  if (progressToggle) progressToggle.style.display = tab === 'written' ? '' : 'none';
  _plRenderMineBody();
}
function _plMineToggleInclCollab() {
  _plMineInclCollab = !_plMineInclCollab;
  document.getElementById('pl-mine-collab-toggle')?.classList.toggle('pl-toggle-on', _plMineInclCollab);
  _plMineFilterChanged();
}
function _plMineToggleCommentedOnly() {
  _plMineCommentedOnly = !_plMineCommentedOnly;
  document.getElementById('pl-mine-commented-toggle')?.classList.toggle('pl-toggle-on', _plMineCommentedOnly);
  _plMineFilterChanged();
}
function _plMineToggleOpenOnly() {
  _plMineOpenOnly = !_plMineOpenOnly;
  document.getElementById('pl-mine-progress-toggle')?.classList.toggle('pl-toggle-on', _plMineOpenOnly);
  _plMineFilterChanged();
}
// 이어쓰기로 이미 다음 기록이 만들어진 옛 기록은(진척률 값이 그때 그대로 남아있어 실제 최신
// 진행상황을 반영 못 함) "미완료로 남은 일"에서 제외하고, 진짜 미완료(진척률<100)인 것만 골라
// 진척률 낮은 순으로 맨 위에, 나머지(완료·진척률 없음·이미 이어진 것)는 원래 순서 그대로 뒤에 붙인다.
// PL_LOGS가 스냅샷으로 갱신될 때마다 무효화되는 캐시 — 여러 행을 렌더링할 때마다(뱃지 등) 매번
// 전체를 훑지 않도록 한다(2026-09-09, 상태값을 없애고 이 판정을 뱃지·필터·버튼 조건으로도 쓰게 되면서 호출이 잦아짐).
let _plContinuedIdCache = null, _plContinuedIdCacheFor = null;
function _plContinuedIdSet() {
  if (_plContinuedIdCacheFor !== PL_LOGS) {
    _plContinuedIdCache = new Set(PL_LOGS.filter(l => l.continuedFromId).map(l => l.continuedFromId));
    _plContinuedIdCacheFor = PL_LOGS;
  }
  return _plContinuedIdCache;
}
// "진행중" 여부를 더 이상 별도 상태값(state)으로 관리하지 않고 진척률 하나로만 판단한다 — 유형을
// 가리지 않고(운영·결과 등도 포함) 100% 미만이면 진행중, 100%거나 이어쓰기로 다음 기록에 이미
// 이어졌으면(옛 진척률이 박제돼있어 못 믿음) 끝난 것으로 본다(2026-09-09, 상태 드롭다운을 없애고
// 진척률로 통일해달라는 요청 — 처음엔 이슈/요청에만 좁혀놨었는데, "운영은 안 잡히냐"는 지적에 유형
// 제한을 없앰).
function _plLogOpen(log) {
  if (!log) return false;
  if (log.progress == null || log.progress >= 100) return false;
  return !_plContinuedIdSet().has(log.id);
}
// 대응 기록/완료 처리(스레드로 원본에 묶이는 정식 대응 흐름)는 이슈·요청에서만 의미가 있다 —
// 운영·결과 등은 "열려있어도" 이어쓰기로 계속 쓰면 되지 별도 대응 스레드가 필요 없다.
function _plIsOpenIssue(log) {
  return !!log && ['이슈', '요청'].includes(log.logType) && _plLogOpen(log);
}
function _plSortByIncompleteProgress(logs) {
  const continuedIds = _plContinuedIdSet();
  const incomplete = [], rest = [];
  logs.forEach(l => {
    if (l.progress != null && l.progress < 100 && !continuedIds.has(l.id)) incomplete.push(l);
    else rest.push(l);
  });
  incomplete.sort((a, b) => a.progress - b.progress);
  return [...incomplete, ...rest];
}
function _plRenderMineBody() {
  // 최근 구독 범위보다 오래된 내 이력도 다 보여야 하는 탭이라 전체를 열어둔다.
  _plEnsureFullyLoaded();
  const myId = currentUser?.id;
  // "일지" 탭 검색어(pl-search)와 완전히 같은 매칭 로직(_plTokenMatchNormalized) 재사용 — 동작이 갈리지 않게.
  const q = (document.getElementById('pl-mine-search')?.value || '').trim();
  // 광고주·프로젝트·매체 필터는 "일지" 탭(_plGetFiltered)과 같은 기준으로 추가 — 서브탭 3개 전부에 공통 적용.
  // 기간 필터는 일부러 안 둔다 — "멘션"/"댓글 단 일지"는 멘션·댓글이 달린 시점이 중요한데, 원본 일지의
  // 작성일(logDate) 기준으로 걸러버리면 옛날에 쓴 일지가 최근에 멘션돼도 안 보이는 문제가 있었다
  // (2026-09-18, 사용자 리포트). "내가 작성한 일지" 탭도 일관성을 위해 함께 뺐다.
  const fSeller = _plStripInternalSuffix(document.getElementById('pl-mine-f-seller')?.value.trim() || '');
  const fProject = document.getElementById('pl-mine-f-project')?.value.trim() || '';
  const fMedia = document.getElementById('pl-mine-f-media')?.value.trim() || '';
  const matchesQ = l => {
    if (!_plTokenMatchNormalized(_plNormalizeSearch(l.searchText || ''), q)) return false;
    if (fSeller && l.seller !== fSeller) return false;
    if (fProject && l.content !== fProject) return false;
    if (fMedia && l.media !== fMedia) return false;
    return true;
  };

  // "내가 작성한 것"(책임 소재)과 "남이 나를 끌어들인 것"(댓글 멘션 — 참고로 챙길 것)을
  // 서로 겹치지 않게 나눈다. 내가 쓴 일지에 남이 나를 멘션했더라도 작성 쪽에만 표시.
  const othersCommentedIds = new Set(PL_COMMENTS.filter(c => c.writerId !== myId).map(c => c.logId));
  // 내가 작성한 것 + (토글 ON이면) 내가 공동작업자로 걸린 것. 공동작업자는 멘션과 달리 '내 일'이라 이 탭에 포함.
  let writtenLogs = PL_LOGS.filter(l => (l.writerId === myId
    || (_plMineInclCollab && (l.collaborators || []).some(c => c.id === myId))) && matchesQ(l));
  if (_plMineCommentedOnly) writtenLogs = writtenLogs.filter(l => othersCommentedIds.has(l.id));
  if (_plMineOpenOnly) writtenLogs = writtenLogs.filter(l => _plLogOpen(l));
  // 일지 탭의 "🔴 진행중 N건"과 같은 방식 — 다른 필터와 무관하게 내가 쓴 전체 기준으로 보여준다.
  const mineOpenCntEl = document.getElementById('pl-mine-open-cnt');
  if (mineOpenCntEl) mineOpenCntEl.textContent = PL_LOGS.filter(l => l.writerId === myId && _plLogOpen(l)).length;
  const mentionLogIds = new Set(PL_COMMENTS.filter(c => (c.mentions || []).some(m => m.id === myId)).map(c => c.logId));
  const involvedLogs = PL_LOGS.filter(l => l.writerId !== myId && mentionLogIds.has(l.id) && matchesQ(l));
  // 내가 댓글을 단 일지 — 멘션 여부와 무관하게 댓글 작성자 기준. 내가 쓴 일지는 "작성" 쪽에만 표시.
  const commentedLogIds = new Set(PL_COMMENTS.filter(c => c.writerId === myId).map(c => c.logId));
  const commentedLogs = PL_LOGS.filter(l => l.writerId !== myId && commentedLogIds.has(l.id) && matchesQ(l));

  // '일지' 탭과 같은 이어쓰기 접기를 서브탭 3개 모두에 적용(재정렬 없이 접기만). 멘션/댓글 서브탭은
  // 같은 체인에 더 뒤의 멘션/댓글 기록이 '그 목록에도' 있을 때만 이전 것이 숨으므로, 내가 멘션된 기록이
  // 접혀서 사라지는 일은 없다. 탭 버튼 건수도 접힌 기준으로 맞춘다.
  const writtenC = _plApplyChainCollapse(writtenLogs);
  const involvedC = _plApplyChainCollapse(involvedLogs);
  const commentedC = _plApplyChainCollapse(commentedLogs);

  // 탭 버튼에도 건수를 같이 보여줘서, 안 보고 있는 쪽이 몇 건인지도 바로 알 수 있게
  const writtenBtn = document.getElementById('pl-mine-vt-written');
  if (writtenBtn) writtenBtn.textContent = `내가 작성한 일지 (${writtenC.list.length})`;
  const involvedBtn = document.getElementById('pl-mine-vt-involved');
  if (involvedBtn) involvedBtn.textContent = `멘션 (${involvedC.list.length})`;
  const commentedBtn = document.getElementById('pl-mine-vt-commented');
  if (commentedBtn) commentedBtn.textContent = `댓글 단 일지 (${commentedC.list.length})`;

  const activeC = _plMineSubTab === 'involved' ? involvedC : _plMineSubTab === 'commented' ? commentedC : writtenC;
  const active = activeC.list;
  const chainInfo = activeC.info;
  const ctx = _plMineSubTab === 'involved' ? 'minemention' : _plMineSubTab === 'commented' ? 'minecommented' : 'mine';
  const titleEl = document.getElementById('pl-mine-title');
  if (titleEl) titleEl.textContent = _plMineSubTab === 'involved' ? '멘션된 일지'
    : _plMineSubTab === 'commented' ? '내가 댓글 단 일지' : '내가 작성한 일지';

  // 알림 '일지 보기 →' 점프: 대상이 접혀 숨었으면 그 체인의 대표 행으로 바꿔, 그게 있는 페이지로 이동+펼침.
  if (_plMineFocusId) {
    let repId = _plMineFocusId;
    if (!active.some(l => l.id === repId)) {
      const cm = _plChainMaps();
      const focusLog = cm.byId.get(_plMineFocusId);
      if (focusLog) {
        const chainIds = _plChainAllIds(focusLog, cm.byId, cm.children);
        const rep = active.find(l => chainIds.has(l.id));
        if (rep) repId = rep.id;
      }
    }
    const idx = active.findIndex(l => l.id === repId);
    if (idx >= 0) {
      _plMinePage[_plMineSubTab] = Math.floor(idx / PL_PAGE_SIZE) + 1;
      _plExpanded.add(repId);
    }
    _plMineFocusRep = repId;
    _plMineFocusId = null;
  }

  const totalPages = Math.max(1, Math.ceil(active.length / PL_PAGE_SIZE));
  _plMinePage[_plMineSubTab] = Math.min(Math.max(1, _plMinePage[_plMineSubTab] || 1), totalPages);
  const page = _plMinePage[_plMineSubTab];
  const pageItems = active.slice((page - 1) * PL_PAGE_SIZE, page * PL_PAGE_SIZE);

  const tbody = document.getElementById('pl-mine-tbody');
  if (tbody) {
    const emptyMsg = '조건에 맞는 일지가 없습니다.';
    tbody.innerHTML = pageItems.length
      ? pageItems.map(l => _plRenderLogRowNew(l, q, ctx, { chainHtml: _plLatestChainBadgeHtml(l, chainInfo.get(l.id)) })).join('')
      : `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);font-size:13px;">${emptyMsg}</td></tr>`;
  }
  const cntEl = document.getElementById('pl-mine-count');
  if (cntEl) cntEl.innerHTML = `<b>${active.length}</b>건`;
  const pagEl = document.getElementById('pl-mine-pagination');
  if (pagEl) pagEl.innerHTML = _plPaginationHtml(active.length, page, totalPages, '_plMineGoPage', PL_PAGE_SIZE);
}
function plRenderMineTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (content.dataset.plTab !== 'mine') {
    _plBuildMineTabSkeleton(content);
    content.dataset.plTab = 'mine';
  }
  _plRenderMineBody();
}

// ══════════════════════════════════════════════════════════
// C-3. 내부업무 — 프로젝트(자유입력, 마스터데이터 없음)별 드릴다운.
// 매출·목표 개념이 없는 데이터라 광고주 탭처럼 무겁게 만들지 않고, 목록 → 클릭 시
// 그 프로젝트의 로그 전체를 보여주는 단순 아카이브 형태로 둔다.
// ══════════════════════════════════════════════════════════

function _plInternalClientRows() {
  const byClient = new Map();
  PL_LOGS.filter(l => l.scope === 'internal' && l.seller).forEach(l => {
    if (!byClient.has(l.seller)) byClient.set(l.seller, []);
    byClient.get(l.seller).push(l);
  });
  return [...byClient.entries()].map(([client, logs]) => {
    // 로그에 실제로 찍힌 테스크명 + 로그 없이 미리 등록만 해둔 테스크명(PL_INTERNAL_TASKS)을 합친다.
    const placeholderNames = PL_INTERNAL_TASKS.filter(t => t.client === client).map(t => t.name);
    const tasks = [...new Set([...logs.map(l => l.content).filter(Boolean), ...placeholderNames])]
      .sort((a, b) => a.localeCompare(b, 'ko'));
    const lastDate = logs.reduce((max, l) => (l.logDate || '') > max ? (l.logDate || '') : max, '');
    return { client, count: logs.length, tasks, taskCount: tasks.length, lastDate };
  }).sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || ''));
}
function _plBuildInternalTabSkeleton(content) {
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:14px;">
      <input type="text" class="f-search" id="pl-internal-search" placeholder="🔍 프로젝트 검색" style="width:200px;" oninput="_plRenderInternalListBody()">
      <span class="table-count" style="margin-left:auto;" id="pl-internal-count"></span>
    </div>
    <div class="table-card">
      <div class="table-wrap"><table class="pl-lgt" style="width:100%;">
        <thead><tr><th>프로젝트</th><th>태스크</th><th style="width:110px;">테스크 수</th><th style="width:90px;">기록 건수</th><th style="width:100px;">최근 작성일</th></tr></thead>
        <tbody id="pl-internal-tbody"></tbody>
      </table></div>
    </div>
  `;
}
function _plRenderInternalListBody() {
  const q = (document.getElementById('pl-internal-search')?.value || '').trim().toLowerCase();
  let rows = _plInternalClientRows();
  if (q) rows = rows.filter(r => r.client.toLowerCase().includes(q));
  const tbody = document.getElementById('pl-internal-tbody');
  if (tbody) {
    tbody.innerHTML = rows.length ? rows.map(r => {
      const taskTags = r.tasks.map(t => `<span class="tag pl-brand">${_escHtml(t)}</span>`).join(' ') || '<span class="td-dim">—</span>';
      return `
      <tr class="pl-lg-head" style="cursor:pointer;" onclick="_plOpenInternalDetail('${_escHtml(r.client)}')">
        <td>${_escHtml(r.client)}</td>
        <td>${taskTags}</td>
        <td class="td-c">${r.taskCount || '—'}</td>
        <td class="td-c">${r.count}</td>
        <td class="f-mono td-num">${_escHtml((r.lastDate || '').slice(2).replace(/-/g, '.'))}</td>
      </tr>
    `;
    }).join('') : `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text3);font-size:13px;">내부업무 기록이 없습니다.</td></tr>`;
  }
  const cntEl = document.getElementById('pl-internal-count');
  if (cntEl) cntEl.innerHTML = `<b>${rows.length}</b>곳`;
}
function _plOpenInternalDetail(client) {
  PL_STATE.tab = 'internal';
  PL_STATE.internalDetailClient = client;
  _plUpdateTabButtons();
  plRenderActiveTab();
  _plScrollContentTop();
  // 광고주/매체 상세와 동일하게 히스토리를 쌓아둬야 브라우저 뒤로가기로도 목록으로 돌아간다
  // (popstate 핸들러가 이 state를 받아 internalDetailClient를 초기화함).
  history.pushState({ screen: 'projectlog-detail', plTab: 'internal' }, '', '#projectlog');
}
function _plInternalBackToList() {
  PL_STATE.internalDetailClient = null;
  plRenderInternalTab();
  _plScrollContentTop();
}
function _plWriteFromInternal(client) {
  plOpenWrite({ scope: 'internal', seller: client, content: null, campaignId: null, media: null, product: null });
}
// 광고주 상세 "③ 일간 기록"의 프로젝트(브랜드) 필터와 같은 패턴 — 다른 프로젝트로 넘어가면 초기화.
let _plInternalDetailLastClient = null;
let _plInternalDetailTaskFilter = '';
let _plInternalDetailWriterFilter = '';
let _plInternalDetailStatusFilter = '';
let _plInternalDetailPage = 1;
// 내부업무 상세 — 접힌(대표) 행 id → 이 프로젝트 안에 있는 그 체인의 모든 기록 id. '광고주로 이동'에서
// 접혀 숨은 이전 기록까지 체인을 통째로 선택해 옮기도록(체인이 내부/광고주로 쪼개지지 않게) 쓴다.
let _plInternalChainOf = {};
let _plInternalAllIds = [];
function _plInternalDetailTaskFilterChange(val) {
  _plInternalDetailTaskFilter = val;
  _plInternalDetailPage = 1;
  plRenderInternalTab();
}
function _plInternalDetailWriterFilterChange(val) {
  _plInternalDetailWriterFilter = val;
  _plInternalDetailPage = 1;
  plRenderInternalTab();
}
function _plInternalDetailStatusFilterChange(val) {
  _plInternalDetailStatusFilter = val;
  _plInternalDetailPage = 1;
  plRenderInternalTab();
}
function _plInternalDetailGoPage(p) { _plInternalDetailPage = p; plRenderInternalTab(); }

// ── 일지 "광고주로 이동" (내부업무 프로젝트 → 광고주 일괄 재분류) 상태 ──
// 선택된 일지들의 scope/seller/content만 바꿔치기(레코드 이사 아님). 테스크명은 상세 맨 위에 보존.
let _plMoveSel = new Set();      // 이동 대상으로 체크된 일지 id
let _plMoveTarget = null;        // 모달에서 고른 목적지 — _plBlockSearchResults의 결과 객체({type,label,seller,content,media})
let _plMoveSearchCache = [];     // 현재 검색 결과(인덱스로 _plMovePick 참조)
let _plMoveSearchQuery = '';     // "+ 새 내부 업무로 추가"용 현재 입력어
let _plMoveMedia = '';           // 함께 지정할 매체(선택) — 광고주/브랜드로 옮길 때만 적용
let _plMoveMediaCache = [];
function _plRenderInternalDetail(content, client) {
  if (_plInternalDetailLastClient !== client) {
    _plInternalDetailLastClient = client;
    _plInternalDetailTaskFilter = '';
    _plInternalDetailWriterFilter = '';
    _plInternalDetailStatusFilter = '';
    _plInternalDetailPage = 1;
    _plMoveSel = new Set(); // 다른 프로젝트로 넘어가면 이동 선택도 초기화
  }
  const allLogs = PL_LOGS.filter(l => l.scope === 'internal' && l.seller === client);
  // 필터를 바꾸거나 이동이 끝나 목록에서 빠진 id는 선택에서 정리(테스크·작성자 필터 중에도 선택은 유지).
  { const allIds = new Set(allLogs.map(l => l.id)); _plMoveSel.forEach(id => { if (!allIds.has(id)) _plMoveSel.delete(id); }); }
  const tasks = _plInternalClientRows().find(r => r.client === client)?.tasks || [];
  const writers = [...new Set(allLogs.map(l => l.writer).filter(w => w && !_isSystemUserName(w)))].sort((a, b) => a.localeCompare(b, 'ko'));
  const filteredLogs = allLogs
    .filter(l => !_plInternalDetailTaskFilter || (l.content || '') === _plInternalDetailTaskFilter)
    .filter(l => !_plInternalDetailWriterFilter || l.writer === _plInternalDetailWriterFilter)
    .filter(l => !_plInternalDetailStatusFilter || (_plInternalDetailStatusFilter === 'open' ? _plLogOpen(l) : !_plLogOpen(l)))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  // 이어쓰기 접기(대표 행만 표시) + 페이지네이션. 접혀 숨은 기록도 '이동'에선 체인째 함께 옮겨야 하므로,
  // 각 대표 행 id에 그 체인의 (이 프로젝트 안) 전체 기록 id를 매핑해 둔다.
  const { list: collapsed, info: chainInfo } = _plApplyChainCollapse(filteredLogs);
  { const cm = _plChainMaps(); const allIdSet = new Set(allLogs.map(l => l.id));
    _plInternalChainOf = {}; _plInternalAllIds = allLogs.map(l => l.id);
    collapsed.forEach(l => { _plInternalChainOf[l.id] = [..._plChainAllIds(l, cm.byId, cm.children)].filter(id => allIdSet.has(id)); });
  }
  const totalPages = Math.max(1, Math.ceil(collapsed.length / PL_PAGE_SIZE));
  _plInternalDetailPage = Math.min(Math.max(1, _plInternalDetailPage), totalPages);
  const logs = collapsed.slice((_plInternalDetailPage - 1) * PL_PAGE_SIZE, _plInternalDetailPage * PL_PAGE_SIZE);
  const allSelected = allLogs.length > 0 && allLogs.every(l => _plMoveSel.has(l.id));
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:14px;">
      <span class="pl-x" style="font-size:13px;color:var(--accent);cursor:pointer;" onclick="_plInternalBackToList()">← 내부업무 목록</span>
      <span style="font-weight:700;font-size:14px;margin-left:10px;">${_escHtml(client)}</span>
      <button class="btn btn-outline btn-sm" onclick="openInternalEditModal('${_escHtml(client)}')">✎ 수정</button>
      <button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="_plWriteFromInternal('${_escHtml(client)}')">+ 이 프로젝트로 기록</button>
    </div>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;padding:8px 12px;background:var(--bg2,#f7f8fa);border:1px solid var(--border);border-radius:8px;flex-wrap:wrap;">
      <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;user-select:none;">
        <input type="checkbox" id="pl-move-all" ${allSelected ? 'checked' : ''} onclick="_plMoveToggleAll(this)"> 전체선택
      </label>
      <span style="font-size:12.5px;color:var(--text2);"><b id="pl-move-count">${_plMoveSel.size}</b>건 선택</span>
      <span style="font-size:11.5px;color:var(--text3);">선택한 일지를 다른 광고주·매체·내부업무로 옮길 때 사용</span>
      <button class="btn btn-primary btn-sm" id="pl-move-btn" style="margin-left:auto;" ${_plMoveSel.size ? '' : 'disabled'} onclick="_plMoveOpenModal()">→ 일지 이동</button>
    </div>
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">기록 ${collapsed.length}건</span>
        <select class="f-sel" onchange="_plInternalDetailTaskFilterChange(this.value)">
          <option value="">테스크 전체</option>${tasks.map(t => `<option value="${_escHtml(t)}" ${_plInternalDetailTaskFilter === t ? 'selected' : ''}>${_escHtml(t)}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plInternalDetailWriterFilterChange(this.value)">
          <option value="">작성자 전체</option>${writers.map(w => `<option value="${_escHtml(w)}" ${_plInternalDetailWriterFilter === w ? 'selected' : ''}>${_escHtml(w)}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plInternalDetailStatusFilterChange(this.value)">
          <option value="" ${_plInternalDetailStatusFilter === '' ? 'selected' : ''}>전체보기</option>
          <option value="open" ${_plInternalDetailStatusFilter === 'open' ? 'selected' : ''}>🔴 진행중</option>
          <option value="done" ${_plInternalDetailStatusFilter === 'done' ? 'selected' : ''}>완료만</option>
        </select>
      </div>
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" id="pl-internal-detail-table" style="width:100%;">
        <thead><tr>
          <th style="width:30px;"></th><th style="width:78px;">작성일</th><th style="width:60px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr></thead>
        <tbody>${logs.length ? logs.map(l => _plRenderLogRowNew(l, '', 'internal', { chainHtml: _plLatestChainBadgeHtml(l, chainInfo.get(l.id)) })).join('') : `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);">기록이 없습니다.</td></tr>`}</tbody>
      </table></div>
      <div class="pagination" id="pl-internal-detail-pagination" style="justify-content:flex-end;gap:12px;">${_plPaginationHtml(collapsed.length, _plInternalDetailPage, totalPages, '_plInternalDetailGoPage', PL_PAGE_SIZE)}</div>
    </div>
  `;
}

// ── 일지 "이동" — 내부업무 프로젝트 일지를 선택해 다른 대상으로 일괄 재분류 ──────
// 레코드를 옮기는 게 아니라 scope/seller/content/media만 바꿔치기한다. 저장/검색텍스트/이력은 plSaveEdit과
// 동일한 방식. 목적지는 작성·수정 모달과 같은 공용 대상 검색기(_plBlockSearchResults)를 그대로 써서
// 광고주/브랜드·매체 전반·(다른) 내부업무까지 전부 고를 수 있다(2026-11-04, 광고주/브랜드 전용 → 범용화).
// 원래 분류(내부 프로젝트/테스크 등)는 사라지므로 상세 맨 위에 "(이전 분류: ○○○)"로 보존한다.
function _plMoveToggle(id, cb) {
  // 접힌 대표 행을 체크하면 그 체인의 (이 프로젝트 안) 모든 기록을 함께 선택/해제 — 이어쓰기로 이어진
  // 기록 일부만 광고주로 옮겨 체인이 두 탭으로 쪼개지는 것을 막는다.
  const members = _plInternalChainOf[id] || [id];
  members.forEach(m => { if (cb.checked) _plMoveSel.add(m); else _plMoveSel.delete(m); });
  _plMoveSyncBar();
}
function _plMoveToggleAll(cb) {
  _plInternalAllIds.forEach(id => { if (cb.checked) _plMoveSel.add(id); else _plMoveSel.delete(id); });
  document.querySelectorAll('#pl-internal-detail-table .pl-move-chk').forEach(ch => { ch.checked = cb.checked; });
  _plMoveSyncBar();
}
function _plMoveSyncBar() {
  const cntEl = document.getElementById('pl-move-count');
  if (cntEl) cntEl.textContent = _plMoveSel.size;
  const btn = document.getElementById('pl-move-btn');
  if (btn) btn.disabled = _plMoveSel.size === 0;
  // 화면의 체크박스는 대표 행만 있으므로, 각 박스 상태는 그 체인이 모두 선택됐는지로 맞춘다.
  document.querySelectorAll('#pl-internal-detail-table .pl-move-chk').forEach(ch => {
    const members = _plInternalChainOf[ch.dataset.id] || [ch.dataset.id];
    ch.checked = members.every(m => _plMoveSel.has(m));
  });
  const allCb = document.getElementById('pl-move-all');
  if (allCb) allCb.checked = _plInternalAllIds.length > 0 && _plInternalAllIds.every(id => _plMoveSel.has(id));
}
function _plMoveOpenModal() {
  if (_plMoveSel.size === 0) return;
  _plMoveTarget = null; _plMoveSearchCache = []; _plMoveSearchQuery = ''; _plMoveMedia = ''; _plMoveMediaCache = [];
  const client = PL_STATE.internalDetailClient || '';
  let ov = document.getElementById('pl-move-overlay');
  if (!ov) { ov = document.createElement('div'); ov.id = 'pl-move-overlay'; document.body.appendChild(ov); }
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,17,24,.5);display:flex;align-items:center;justify-content:center;z-index:10050;padding:16px;';
  ov.innerHTML = `
    <div style="background:var(--card,#fff);border:1px solid var(--border);border-radius:14px;box-shadow:0 10px 40px rgba(20,22,40,.25);width:100%;max-width:440px;overflow:visible;">
      <div style="padding:16px 18px;border-bottom:1px solid var(--border);font-size:15px;font-weight:700;">일지 이동</div>
      <div style="padding:18px;display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;flex-direction:column;gap:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--text2);">현재 소속</span>
          <div style="background:var(--bg2,#f7f8fa);border:1px solid var(--border);border-radius:8px;padding:9px 12px;font-size:13px;">
            <span class="tag pl-inner">내부</span> <b>${_escHtml(client)}</b>
          </div>
        </div>
        <div style="background:var(--purple-bg,#f1eefc);color:var(--accent);font-weight:700;border-radius:8px;padding:9px 12px;font-size:13px;text-align:center;">선택된 일지 ${_plMoveSel.size}건</div>
        <div style="text-align:center;color:var(--text3);font-size:18px;margin:-4px 0;">↓</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--text2);">새로운 분류</span>
          <div class="combo-wrap" style="position:relative;">
            <input type="text" class="f-sel" id="pl-move-tgt-in" placeholder="광고주·브랜드·매체·내부업무 검색" autocomplete="off" style="width:100%;font-weight:700;"
              oninput="_plMoveSearch(this.value)" onfocus="_plMoveSearch(this.value)"
              onkeydown="_plComboKeyNav(event,'pl-move-tgt-list')"
              onblur="setTimeout(()=>{const l=document.getElementById('pl-move-tgt-list');if(l)l.style.display='none';},150)">
            <div class="combo-list" id="pl-move-tgt-list" style="display:none;"></div>
          </div>
          <span style="font-size:11.5px;color:var(--text3);">광고주·브랜드, 매체 전반, 다른 내부업무 어디로든 옮길 수 있습니다.</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <span style="font-size:12px;font-weight:700;color:var(--text2);">매체 <span style="font-weight:400;color:var(--text3);">(선택)</span></span>
          <div class="combo-wrap" style="position:relative;">
            <input type="text" class="f-sel" id="pl-move-media-in" placeholder="매체 검색 (선택 안 하면 없음)" autocomplete="off" style="width:100%;"
              oninput="_plMoveMediaSearch(this.value)" onfocus="_plMoveMediaSearch(this.value)"
              onkeydown="_plComboKeyNav(event,'pl-move-media-list')"
              onblur="setTimeout(()=>{const l=document.getElementById('pl-move-media-list');if(l)l.style.display='none';},150)">
            <div class="combo-list" id="pl-move-media-list" style="display:none;"></div>
          </div>
          <span style="font-size:11.5px;color:var(--text3);">광고주·브랜드로 옮길 때 함께 지정됩니다(매체 전반·내부로 옮기면 무시).</span>
        </div>
        <div style="background:var(--orange-bg,#fdf3e6);border:1px solid rgba(180,83,9,.25);border-radius:8px;padding:10px 12px;font-size:12px;color:var(--orange,#b45309);">
          🏷️ 각 일지의 원래 분류는 삭제되지 않고 상세 맨 위에 <b>(이전 분류: ○○○)</b> 로 보존됩니다.
        </div>
      </div>
      <div style="display:flex;gap:9px;justify-content:flex-end;padding:14px 18px;border-top:1px solid var(--border);">
        <button class="btn btn-outline btn-sm" onclick="_plMoveCloseModal()">취소</button>
        <button class="btn btn-primary btn-sm" id="pl-move-confirm" onclick="_plMoveConfirm()">이동하기</button>
      </div>
    </div>`;
}
function _plMoveCloseModal() { const ov = document.getElementById('pl-move-overlay'); if (ov) ov.remove(); }
// 목적지 검색 — 작성·수정 모달과 같은 공용 대상 검색기 재사용. 입력어가 기존 내부업무와 안 겹치면
// "+ 새 내부 업무로 추가"도 제시(수정 모달 _plEditSearch와 동일 취지).
function _plMoveSearch(val) {
  _plMoveSearchQuery = (val || '').trim();
  const list = document.getElementById('pl-move-tgt-list'); if (!list) return;
  _plComboNavIndex['pl-move-tgt-list'] = -1;
  const results = _plBlockSearchResults(val);
  _plMoveSearchCache = results;
  let html = results.map((r, ri) =>
    `<div class="combo-item" onmousedown="_plMovePick(${ri})">${_escHtml(r.label)} <span class="pl-ctype">${_escHtml(r.sub)}</span></div>`
  ).join('');
  const q = _plMoveSearchQuery;
  if (q && !results.some(r => r.type === 'internal' && r.label === q)) {
    html += `<div class="combo-add" onmousedown="_plMovePickNewInternal()">＋ "${_escHtml(q)}" 새 내부 업무로 추가</div>`;
  }
  if (!html) { list.style.display = 'none'; return; }
  list.innerHTML = html;
  list.style.display = 'block';
}
function _plMovePick(ri) {
  const r = _plMoveSearchCache[ri]; if (!r) return;
  _plMoveTarget = r;
  const inp = document.getElementById('pl-move-tgt-in'); if (inp) inp.value = r.label;
  const list = document.getElementById('pl-move-tgt-list'); if (list) list.style.display = 'none';
}
function _plMovePickNewInternal() {
  const q = _plMoveSearchQuery; if (!q) return;
  _plMoveTarget = { type: 'internal', label: q, seller: q, content: null };
  const inp = document.getElementById('pl-move-tgt-in'); if (inp) inp.value = q;
  const list = document.getElementById('pl-move-tgt-list'); if (list) list.style.display = 'none';
}
// 함께 지정할 매체(선택) — MEDIA_DATA에서 검색. 맨 위에 "매체 없음"으로 해제도 가능.
function _plMoveMediaSearch(val) {
  const list = document.getElementById('pl-move-media-list'); if (!list) return;
  _plComboNavIndex['pl-move-media-list'] = -1;
  const q = (val || '').trim();
  const names = MEDIA_DATA.map(m => m.company).filter(Boolean);
  _plMoveMediaCache = q ? names.filter(n => _plTokenMatch(n, q)) : names;
  const clearItem = `<div class="combo-item pl-muted" onmousedown="_plMoveMediaPick(-1)">매체 없음</div>`;
  list.innerHTML = clearItem + (_plMoveMediaCache.length
    ? _plMoveMediaCache.slice(0, 50).map((n, i) => `<div class="combo-item" onmousedown="_plMoveMediaPick(${i})">${_escHtml(n)}</div>`).join('')
    : '<div class="combo-item" style="color:var(--text3);cursor:default;">검색 결과 없음</div>');
  list.style.display = 'block';
}
function _plMoveMediaPick(i) {
  _plMoveMedia = i < 0 ? '' : (_plMoveMediaCache[i] || '');
  const inp = document.getElementById('pl-move-media-in'); if (inp) inp.value = _plMoveMedia;
  const list = document.getElementById('pl-move-media-list'); if (list) list.style.display = 'none';
}
// 이동 전 원래 분류 라벨 — 상세 맨 위에 "(이전 분류: ○○)"로 박제해 재분류 흔적을 남긴다.
function _plMoveOrigLabel(o) {
  if (o.scope === 'internal') return `내부 ${o.seller || ''}${o.content ? ' / ' + o.content : ''}`.trim();
  if (o.scope === 'media' || (o.media && !o.seller)) return `매체 ${o.media || ''}`.trim();
  return `${o.seller || ''}${o.content ? ' / ' + o.content : ''}`.trim();
}
async function _plMoveConfirm() {
  if (!_plMoveTarget) { toast('옮길 대상을 먼저 선택해주세요', 'err'); document.getElementById('pl-move-tgt-in')?.focus(); return; }
  const ids = [..._plMoveSel];
  if (!ids.length) return;
  const t = _plMoveTarget;
  const btn = document.getElementById('pl-move-confirm');
  if (btn) { btn.disabled = true; btn.textContent = '이동 중…'; }
  let moved = 0;
  try {
    for (const id of ids) {
      const orig = PL_LOGS.find(l => l.id === id);
      if (!orig) continue;
      let detail = (orig.detail || []).map(x => ({ label: x.label || '', text: x.text }));
      const origLabel = _plMoveOrigLabel(orig);
      if (origLabel) detail = [{ label: '', text: `(이전 분류: ${origLabel})` }, ...detail]; // 원래 분류 보존
      // 매체 전반으로 옮기면 그 매체가 본체, 광고주/브랜드로 옮기면 함께 고른 매체(선택)를 붙인다. 내부는 매체 없음.
      const media = t.type === 'media' ? (t.media || null)
        : (t.type === 'advertiser' || t.type === 'project') ? (_plMoveMedia || null)
        : null;
      const updated = Object.assign({}, orig, {
        scope: t.type, seller: t.seller || null, content: t.content || null,
        media, refMedia: [], campaignId: null, product: null,
        detail, updatedAt: new Date().toISOString(),
      });
      updated.searchText = _plBuildSearchText(updated);
      const changes = _plDiffFields(orig, updated);
      await _plDb('projectLogs').doc(id).set(updated);
      if (changes.length) {
        await _plDb('projectLogHistory').add({ logId: id, changedBy: currentUser?.name || '', changedAt: new Date().toISOString(), changes });
      }
      Object.assign(orig, updated); // 스냅샷 반영 전이라도 즉시 목록에서 빠지도록 로컬도 갱신
      moved++;
    }
    _plMoveSel = new Set();
    const destMedia = (t.type === 'advertiser' || t.type === 'project') && _plMoveMedia ? ` · 매체 ${_plMoveMedia}` : '';
    _plMoveCloseModal();
    toast(`✓ ${moved}건을 [${t.label}${destMedia}]로 이동했습니다`, 'ok');
    plRenderInternalTab();
  } catch (e) {
    console.error('[projectlog] 일지 이동 실패', e);
    toast('이동 중 오류가 발생했습니다', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '이동하기'; }
  }
}

// ── 내부업무 프로젝트/테스크 일괄 수정 모달 ──────────────────────────
// 매출처 수정 모달과 같은 UX(제목 입력 + 하위 목록 표 + 추가)를 내부업무에 맞게 재구성.
// - 제목(프로젝트명) 변경: 이 프로젝트의 로그 전부(seller)와 테스크 placeholder 전부(client)를 일괄 변경
// - 테스크 행 이름 변경: 그 테스크명을 쓰는 로그 전부(content)와 매칭되는 placeholder를 일괄 변경
// - 테스크 행 추가: 로그 없이 이름만 미리 등록 — PL_INTERNAL_TASKS(projectLogTasks)에 저장
// - 테스크 행 삭제(×): 로그를 지우는 게 아니라 그 테스크를 쓰는 로그들을 "미분류"(content:null)로 되돌리고,
//   미리 등록해둔 placeholder였으면 그것만 지운다.
let _plInternalEditDraft = null;
// 편집 모드로 전환된 행의 _key 집합 — 댓글 인라인 수정과 같은 패턴(평소엔 텍스트+"수정/삭제",
// 누르면 [입력창][수정][×]로 바뀜). 배열 splice로 행이 지워지면 인덱스가 밀리므로 인덱스 대신
// 각 행에 붙인 고유 _key로 추적한다.
let _plInternalEditRowEditing = new Set();
function openInternalEditModal(client) {
  const row = _plInternalClientRows().find(r => r.client === client);
  const names = row?.tasks || [];
  _plInternalEditRowEditing = new Set();
  _plInternalEditDraft = {
    origClient: client,
    client,
    originalNames: names.slice(),
    tasks: names.map(name => ({ name, _origName: name, _key: _plUid() })),
  };
  if (!document.getElementById('modalInternalEdit')) _plBuildInternalEditModalShell();
  _plInternalEditRenderModal();
  openModal('modalInternalEdit');
}
function _plUid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
function _plBuildInternalEditModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modalInternalEdit';
  overlay.innerHTML = `
    <div class="modal" style="width:480px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">프로젝트 수정</span>
        <button class="modal-close" onclick="closeModal('modalInternalEdit')">✕</button>
      </div>
      <div class="modal-body">
        <label class="form-label">프로젝트명</label>
        <input type="text" class="form-input" id="pl-ie-client" oninput="_plInternalEditClientInput(this.value)" style="margin-bottom:14px;width:100%;">
        <label class="form-label">테스크 목록</label>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input type="text" class="form-input" id="pl-ie-task-input" placeholder="테스크명 입력" style="flex:1;"
            onkeydown="if(event.key==='Enter'){event.preventDefault();_plInternalEditAddTask();}">
          <button class="btn btn-primary btn-sm" onclick="_plInternalEditAddTask()">추가</button>
        </div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;">
          <tbody id="pl-ie-task-list"></tbody>
        </table>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" onclick="closeModal('modalInternalEdit')">취소</button>
        <span id="pl-ie-save-btn-wrap" class="tooltip-up" style="display:inline-block;"><button class="btn btn-primary" id="pl-ie-save-btn" onclick="saveInternalEdit()">저장</button></span>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}
function _plInternalEditRenderModal() {
  const d = _plInternalEditDraft;
  if (!d) return;
  const titleEl = document.getElementById('pl-ie-client');
  if (titleEl) titleEl.value = d.client;
  const listEl = document.getElementById('pl-ie-task-list');
  if (!listEl) return;
  listEl.innerHTML = d.tasks.length ? d.tasks.map(t => {
    if (_plInternalEditRowEditing.has(t._key)) {
      return `<tr style="border-bottom:1px solid var(--border);">
        <td style="padding:2px;" colspan="2">
          <div style="display:flex;gap:6px;align-items:center;">
            <input type="text" class="form-input" id="pl-ie-task-edit-${t._key}" value="${_escHtml(t.name)}" style="flex:1;font-size:12px;padding:5px 6px;"
              onkeydown="if(event.key==='Enter'&&!event.isComposing){event.stopPropagation();_plInternalEditConfirmRename('${t._key}');}else if(event.key==='Escape'){event.stopPropagation();_plInternalEditCancelRow('${t._key}');}">
            <span class="pl-x" onclick="_plInternalEditConfirmRename('${t._key}')">저장</span>
            <span class="pl-x" onclick="_plInternalEditRemoveTask('${t._key}')">×</span>
          </div>
        </td>
      </tr>`;
    }
    return `<tr style="border-bottom:1px solid var(--border);">
      <td style="padding:5px 4px;font-size:12px;">${_escHtml(t.name)}</td>
      <td style="padding:5px 4px;text-align:right;white-space:nowrap;width:70px;">
        <span class="pl-x" onclick="_plInternalEditToggleRow('${t._key}')">수정/삭제</span>
      </td>
    </tr>`;
  }).join('') : `<tr><td style="color:var(--text3);font-size:12px;padding:8px 4px;">테스크 없음</td></tr>`;
  _plInternalEditSyncSaveBtn();
}
// 매출처 수정 모달의 "브랜드명 입력창에 뭐라도 쳐져 있으면 저장 비활성화"와 같은 패턴 —
// 여기서는 "테스크 행이 편집 모드로 열려있으면"(아직 저장 안 누름) 그 상태에 해당한다.
function _plInternalEditSyncSaveBtn() {
  const hasPending = _plInternalEditRowEditing.size > 0;
  const btn  = document.getElementById('pl-ie-save-btn');
  const wrap = document.getElementById('pl-ie-save-btn-wrap');
  if (btn) btn.disabled = hasPending;
  if (wrap) {
    if (hasPending) wrap.setAttribute('data-tooltip', '수정사항을 저장해주세요');
    else wrap.removeAttribute('data-tooltip');
  }
}
function _plInternalEditClientInput(val) {
  if (_plInternalEditDraft) _plInternalEditDraft.client = val;
}
function _plInternalEditToggleRow(key) {
  _plInternalEditRowEditing.add(key);
  _plInternalEditRenderModal();
  setTimeout(() => {
    const inp = document.getElementById(`pl-ie-task-edit-${key}`);
    if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
  }, 0);
}
function _plInternalEditCancelRow(key) {
  _plInternalEditRowEditing.delete(key);
  _plInternalEditRenderModal();
}
function _plInternalEditConfirmRename(key) {
  const t = _plInternalEditDraft?.tasks.find(x => x._key === key);
  const input = document.getElementById(`pl-ie-task-edit-${key}`);
  if (!t || !input) return;
  const val = input.value.trim();
  if (!val) { toast('테스크명을 입력해주세요', 'err'); return; }
  t.name = val;
  _plInternalEditRowEditing.delete(key);
  _plInternalEditRenderModal();
}
function _plInternalEditAddTask() {
  const inp = document.getElementById('pl-ie-task-input');
  const val = (inp?.value || '').trim();
  if (!val) return;
  if (_plInternalEditDraft.tasks.some(t => t.name === val)) { toast('이미 있는 테스크입니다', 'warn'); return; }
  _plInternalEditDraft.tasks.push({ name: val, _origName: null, _key: _plUid() });
  inp.value = '';
  _plInternalEditRenderModal();
}
function _plInternalEditRemoveTask(key) {
  const t = _plInternalEditDraft.tasks.find(x => x._key === key);
  if (!t) return;
  if (!confirm(`"${t.name}" 테스크를 삭제(미분류로 되돌리기)하시겠습니까?`)) return;
  const idx = _plInternalEditDraft.tasks.findIndex(x => x._key === key);
  if (idx !== -1) _plInternalEditDraft.tasks.splice(idx, 1);
  _plInternalEditRowEditing.delete(key);
  _plInternalEditRenderModal();
}
async function saveInternalEdit() {
  const d = _plInternalEditDraft;
  if (!d) return;
  const newClient = (d.client || '').trim();
  if (!newClient) { toast('프로젝트명을 입력해주세요', 'err'); return; }
  const saveBtn = document.querySelector('#modalInternalEdit .btn-primary');
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '저장 중…'; }
  try {
    // 1) 프로젝트명 변경 — 이 프로젝트의 로그 전부 + 테스크 placeholder 전부의 client를 갱신.
    //    이후 단계는 전부 newClient 기준으로 조회해야 한다(제목이 이미 바뀐 상태이므로).
    if (newClient !== d.origClient) {
      const logsToRename = PL_LOGS.filter(l => l.scope === 'internal' && l.seller === d.origClient);
      await Promise.all(logsToRename.map(l => _plDb('projectLogs').doc(l.id).update({ seller: newClient })));
      const placeholdersToRename = PL_INTERNAL_TASKS.filter(t => t.client === d.origClient);
      await Promise.all(placeholdersToRename.map(t => _plDb('projectLogTasks').doc(t.id).update({ client: newClient })));
    }
    // 2) 테스크 이름 변경 — _origName이 있고 지금 이름과 다른 것들
    const renamed = d.tasks.filter(t => t._origName && t._origName !== t.name);
    for (const t of renamed) {
      const logsToRename = PL_LOGS.filter(l => l.scope === 'internal' && l.seller === newClient && l.content === t._origName);
      await Promise.all(logsToRename.map(l => _plDb('projectLogs').doc(l.id).update({ content: t.name })));
      const placeholdersToRename = PL_INTERNAL_TASKS.filter(x => x.client === newClient && x.name === t._origName);
      await Promise.all(placeholdersToRename.map(x => _plDb('projectLogTasks').doc(x.id).update({ name: t.name })));
    }
    // 3) 새 테스크 추가 — _origName이 없는 것들(로그 없이 미리 등록)
    const added = d.tasks.filter(t => !t._origName);
    for (const t of added) {
      const ref = _plDb('projectLogTasks').doc();
      await ref.set({ id: ref.id, client: newClient, name: t.name, createdAt: new Date().toISOString() });
    }
    // 4) 삭제(=미분류로 되돌림) — 원래 있었는데 지금 목록엔 없는 이름들
    const currentOrigNames = new Set(d.tasks.map(t => t._origName).filter(Boolean));
    const removedNames = d.originalNames.filter(name => !currentOrigNames.has(name));
    for (const name of removedNames) {
      const logsToUnclassify = PL_LOGS.filter(l => l.scope === 'internal' && l.seller === newClient && l.content === name);
      await Promise.all(logsToUnclassify.map(l => _plDb('projectLogs').doc(l.id).update({ content: null })));
      const placeholdersToDelete = PL_INTERNAL_TASKS.filter(x => x.client === newClient && x.name === name);
      await Promise.all(placeholdersToDelete.map(x => _plDb('projectLogTasks').doc(x.id).delete()));
    }
    closeModal('modalInternalEdit');
    if (PL_STATE.internalDetailClient === d.origClient) PL_STATE.internalDetailClient = newClient;
    plRenderInternalTab();
    toast('저장했습니다', 'ok');
  } catch (e) {
    console.error('[projectlog] 내부업무 프로젝트 수정 실패', e);
    toast('수정 중 오류가 발생했습니다', 'err');
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '저장'; }
  }
}

function plRenderInternalTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (PL_STATE.internalDetailClient) {
    content.dataset.plTab = 'internal-detail';
    _plRenderInternalDetail(content, PL_STATE.internalDetailClient);
    return;
  }
  if (content.dataset.plTab !== 'internal') {
    _plBuildInternalTabSkeleton(content);
    content.dataset.plTab = 'internal';
  }
  _plRenderInternalListBody();
}

// ══════════════════════════════════════════════════════════
// D. 캠페인 상세 → 로그 모달 (index.html 캠페인 상세 버튼, H 목록 행 클릭에서 호출)
// ══════════════════════════════════════════════════════════

let _plCampLogCurrentId = null;

function plOpenCampaignLogs(campaignId) {
  if (!campaignId) return;
  const c = DATA.find(x => x.id === campaignId);
  if (c) {
    _plRenderCampaignLogModal(campaignId, c, false, false);
    openModal('pl-modal-camplog');
    return;
  }
  // DATA에서 못 찾음 — 삭제된 캠페인. deleted_campaigns 1회성 조회 (전역 배열 없음)
  _plRenderCampaignLogModal(campaignId, null, true, false);
  openModal('pl-modal-camplog');
  if (!window._db) { _plRenderCampaignLogModal(campaignId, null, true, true); return; }
  window._db.collection('deleted_campaigns').doc(campaignId).get().then(snap => {
    const dc = snap.exists ? snap.data() : null;
    _plRenderCampaignLogModal(campaignId, dc, true, !snap.exists);
  }).catch(e => {
    console.error('[projectlog] 삭제된 캠페인 조회 실패', e);
    _plRenderCampaignLogModal(campaignId, null, true, true);
  });
}

function _plBuildCampLogModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-camplog';
  overlay.innerHTML = `
    <div class="modal" style="width:1000px;max-width:96vw;">
      <div class="modal-head">
        <div>
          <div class="modal-title">✎ 캠페인 일지</div>
          <div class="pl-cl-badges" style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center;"></div>
        </div>
        <button class="modal-close" onclick="closeModal('pl-modal-camplog')">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:11px;">
          <span class="table-count pl-cl-count"></span>
          <button class="btn btn-primary btn-sm pl-cl-writebtn" style="margin-left:auto;" onclick="_plWriteFromCampLog()">+ 일지 작성</button>
        </div>
        <div class="table-card" style="box-shadow:none;margin-bottom:0;">
          <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
            <thead><tr>
              <th style="width:22px;"></th><th style="width:74px;">작성일</th><th style="width:60px;">유형</th>
              <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
            </tr></thead>
            <tbody class="pl-cl-tbody"></tbody>
          </table></div>
        </div>
        <p class="form-hint pl-cl-note" style="margin-top:12px;"></p>
      </div>
      <div class="modal-foot">
        <span class="form-hint">프로젝트일지 메뉴에서도 동일하게 조회·수정 가능</span>
        <div style="margin-left:auto;display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="_plGoToLogTabFromCamp()">프로젝트일지에서 보기 →</button>
          <button class="btn btn-ghost btn-sm" onclick="closeModal('pl-modal-camplog')">닫기</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

// ── 프로젝트일지 메뉴 안내 모달 — 실제 화면에서 쓰는 클래스(.pl-lgnew-qaicon, .btn 등)를 그대로
// 재사용해 미리보기를 만든다. 스크린샷/GIF 대신 이 방식을 쓰면 버튼 디자인이 바뀌어도 안내
// 문구가 따로 낡지 않는다(2026-09-17, 사용자 요청). 첫 방문 때 한 번 자동으로 뜨고(_plRenderShell
// 쪽에서 localStorage 플래그로 체크), 이후엔 "❓도움말" 버튼으로 언제든 다시 볼 수 있다.
function _plOpenOnboarding() {
  if (!document.getElementById('pl-modal-onboarding')) _plBuildOnboardingModalShell();
  localStorage.setItem('_plOnboardingSeen', '1');
  openModal('pl-modal-onboarding');
}
function _plBuildOnboardingModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-onboarding';
  const guideRow = (n, desc, previewHtml) => `
    <div style="display:flex;gap:14px;padding:16px 0;${n > 1 ? 'border-top:1px solid var(--border);' : ''}">
      <div style="flex-shrink:0;width:26px;height:26px;border-radius:50%;background:var(--accent-light);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">${n}</div>
      <div style="min-width:0;flex:1;">
        <div style="font-size:13.5px;line-height:1.6;margin-bottom:10px;">${desc}</div>
        <div style="background:var(--surface2);border:1px dashed var(--border2);border-radius:8px;padding:12px 14px;">${previewHtml}</div>
      </div>
    </div>`;
  // "일지를 클릭하면 나오는" 버튼이라는 게 뭘 말하는지, 버튼만 덩그러니 있으면 감이 안 온다는
  // 피드백 — 클릭 대상이 되는 가짜 일지 행을 버튼 위에 같이 그린다. ㄴ하위내용도 같이 넣어 실제
  // 행 모양과 더 비슷하게 하고, 연결 문구("클릭하면 ↓")는 굳이 없어도 될 것 같다는 피드백으로
  // 뺐다(2026-09-17, 사용자 요청).
  const fakeLogRow = `<div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:8px 10px;margin-bottom:10px;">
    <div style="display:flex;align-items:center;gap:8px;font-size:12.5px;">
      <span style="color:var(--text3);font-size:10px;">▸</span>
      <span class="pl-lgnew-type pl-lgtxt-운영" style="font-weight:800;flex-shrink:0;">운영</span>
      <span style="color:var(--text);">신규 캠페인 추가 셋팅 요청</span>
      <span style="margin-left:auto;color:var(--text2);font-size:11.5px;flex-shrink:0;">진척률 40%</span>
    </div>
    <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text2);margin-top:4px;padding-left:30px;">
      <span style="color:var(--text3);">ㄴ</span>기존랜딩 5064 신용점수 900점 미만 + 병원 약국 결제기반
    </div>
  </div>`;
  // 강조 버튼 옆에 클릭 동작처럼 보이는 손가락 커서를 겹쳐 그린다 — "여기를 누르라"는 뜻을
  // 시각적으로 바로 알아보게(2026-09-17, 사용자 요청).
  const withCursor = (html) => `<span style="position:relative;display:inline-block;">${html}<span style="position:absolute;right:-8px;bottom:-12px;font-size:17px;transform:rotate(-12deg);">👆</span></span>`;
  // 실제 화면에선 펼친 일지 하단에 이어쓰기·수정/삭제 버튼이 항상 같이 뜬다(둘 중 하나만 뜨는 게
  // 아님) — 그래서 안내에도 둘 다 같이 보여주고, 이번 규칙에 해당하는 쪽만 파란색(주 버튼)으로
  // 강조하고 손가락 커서도 그쪽에만 붙인다(2026-09-17, 사용자 요청).
  const footBtns = (highlight) => `<div style="display:flex;gap:6px;justify-content:flex-end;">
    ${highlight === 'continue'
      ? withCursor(`<button class="btn btn-primary btn-sm" style="pointer-events:none;">↩ 이어쓰기</button>`)
      : `<button class="btn btn-outline btn-sm" style="pointer-events:none;">↩ 이어쓰기</button>`}
    ${highlight === 'edit'
      ? withCursor(`<button class="btn btn-primary btn-sm" style="pointer-events:none;">수정/삭제</button>`)
      : `<button class="btn btn-outline btn-sm" style="pointer-events:none;">수정/삭제</button>`}
  </div>`;
  overlay.innerHTML = `
    <div class="modal" style="width:760px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">📖 프로젝트일지 이렇게 써주세요</span>
      </div>
      <div class="modal-body">
        ${guideRow(1, '<b>당일 작성된 일지</b>에 하위 내용을 추가할 때는 <b>+ 버튼</b>을 씁니다.',
          `<div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:8px 10px;">
            <div style="display:flex;align-items:center;gap:8px;font-size:12.5px;">
              <span style="color:var(--text3);font-size:10px;">▸</span>
              <span class="pl-lgnew-type pl-lgtxt-운영" style="font-weight:800;flex-shrink:0;">운영</span>
              <span style="color:var(--text);">신규 캠페인 추가 셋팅 요청</span>
              <span style="margin-left:auto;color:var(--text2);font-size:11.5px;flex-shrink:0;">진척률 40%</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text2);margin-top:4px;padding-left:30px;">
              <span style="color:var(--text3);">ㄴ</span>기존랜딩 5064 신용점수 900점 미만 + 병원 약국 결제기반
              ${withCursor(`<span class="pl-lgnew-qaicon" style="margin-left:4px;border-color:var(--accent);border-style:solid;color:#fff;background:var(--accent);">＋</span>`)}
            </div>
          </div>`)}
        ${guideRow(2, '<b>당일 작성한 일지</b>의 내용·진척률 수정이 필요한 경우에는, 일지를 클릭하면 나오는 <b>"수정/삭제"</b> 버튼을 씁니다.',
          `${fakeLogRow}${footBtns('edit')}`)}
        ${guideRow(3, '<b>이전 날짜</b>에 작성된 미완료 일지에 이어지는 새로운 진행 내용을 남길 때는, 일지를 클릭하면 나오는 <b>"이어쓰기"</b> 기능을 씁니다 <br/> — 오늘 날짜로 별도 일지가 만들어지고, 진척률도 그 일지 기준으로 새로 추적됩니다.',
          `${fakeLogRow}
          <div style="font-size:11px;font-weight:700;color:var(--text2);margin:2px 0 6px;">🔗 관련 기록</div>
          <div class="tl" style="margin-bottom:12px;">
            <div class="tl-node is-self is-open">
              <div class="tl-dot"></div>
              <div class="tl-card">
                <div class="tl-top"><span class="tl-date">09.15</span><span class="badge pl-lg-이슈">이슈</span><span class="tl-prog">40%</span><span class="tl-writer">김영현</span></div>
                <div class="tl-text">신규 캠페인 추가 셋팅 요청</div>
                <div class="tl-sub"><span class="tl-sub-l">ㄴ</span><span>기존랜딩 5064 신용점수 900점 미만 + 병원 약국 결제기반</span></div>
              </div>
            </div>
          </div>
          ${footBtns('continue')}`)}
      </div>
      <div class="modal-foot">
        <span class="form-hint" style="color:#333;">이 안내는 화면 상단 "❓도움말" 버튼으로 언제든 다시 볼 수 있어요</span>
        <button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="closeModal('pl-modal-onboarding')">확인</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

// ── 진척률 기준 확인 모달 — 작성가이드(help.html#progress, 2026-11-28 새 도움말) "04 진척률 기준"
// 섹션과 같은 내용을 앱 안에서도 바로 볼 수 있게 모달로 제공한다(2026-09-17, 사용자 요청).
// 가이드 문서를 고치면 이쪽 데이터도 같이 맞춰줘야 두 곳이 어긋나지 않는다.
const PL_PROGRESS_GUIDE = {
  '분양': [
    ['광고주 문의 접수 · 매체 제안 · 매체 진행 가능 여부 · 일정 · 모수 확인', 40],
    ['광고주에 안내 · 확정 받고 부킹 진행', 50],
    ['문구 검수(본 광고주 확인·수정) 및 최종 문구 확정', 70],
    ['테스트문자', 80],
    ['발송(당일 정상발송 체크)', 90],
    ['결과보고', 100],
  ],
  '결과확인가능': [
    ['광고주 문의 접수 · 매체 믹스 제안', 20],
    ['매체 확정 및 매체 진행 가능 여부 · 일정 · 모수 확인', 30],
    ['일정 · 모수 확정 후 부킹', 40],
    ['문구 검수(본 광고주 확인·수정) 및 최종 문구 확정', 60],
    ['테스트문자', 70],
    ['발송(당일 정상발송 체크)', 80],
    ['결과보고1(유입까지의 성과)', 90],
    ['결과보고2(광고주 실제 성과 반영)', 100],
  ],
  '결과확인불가': [
    ['광고주 문의 접수 · 매체 믹스 제안', 20],
    ['매체 확정 및 매체 진행 가능 여부 · 일정 · 모수 확인', 30],
    ['일정 · 모수 확정 후 부킹', 40],
    ['문구 검수(본 광고주 확인·수정) 및 최종 문구 확정', 60],
    ['테스트문자', 70],
    ['발송(당일 정상발송 체크)', 80],
    ['결과보고1(유입까지의 성과)', 100],
  ],
};
const PL_PROGRESS_GUIDE_LABEL = { '분양': '분양 기준', '결과확인가능': '결과 확인 가능', '결과확인불가': '결과 확인 불가' };

// ── 작성 도우미 (2026-11-23, 사용자 요청 "일지 작성 번거로움 개선" 1번안) ──
// 저장 구조는 그대로 두고 입력 화면에만 붙는 도우미 3가지:
//  ① ㄴ 하위줄 안내 문구(상대 반응·결과 / 다음 할 일) — _plDetailRowsHtml
//  ② 진척률 단계 선택 — 위 PL_PROGRESS_GUIDE 표에서 단계를 고르면 진척률 숫자를 채워준다.
//     광고주 일지(advertiser/project/campaign)의 운영·제안 유형에서만 보이고, 기준표는 브랜드 업종이
//     '분양'이면 분양, 아니면 일반(결과확인가능 + 확인불가 마무리 단계)을 쓴다. 매체·내부업무 일지나
//     요청·이슈 등 다른 유형은 지금처럼 숫자만 직접 입력. 숫자 칸은 그대로 남아 직접 입력도 항상 가능.
//  ③ '매체정보' 제안 — 운영 유형인데 본문에 '불가/정책/운영 안 함' 같은 말이 있으면 매체정보(저장값
//     '시스템제약')로 바꿀지 묻는다. 막지 않고 "그냥 둘게요"로 닫을 수 있다.
// 도우미가 쓰는 임시값(stageIdx/stageStd/mediaTipOff)은 저장 코드가 필드를 골라 담으므로 저장되지 않는다.
const PL_STAGE_TABLES = {
  '분양': PL_PROGRESS_GUIDE['분양'],
  '일반': [
    ...PL_PROGRESS_GUIDE['결과확인가능'].slice(0, 6),
    ['결과보고1(유입까지의 성과)', 90],
    ['결과보고1 — 광고주 실제 성과 확인 불가 건(마무리)', 100],
    ['결과보고2(광고주 실제 성과 반영)', 100],
  ],
};
const PL_STAGE_SCOPES = ['advertiser', 'project', 'campaign'];
const PL_STAGE_TYPES = ['운영', '제안'];
// ctxKey: 'w'=작성 모달 항목(a=bi,b=ii) / 'e'=수정 모달 본문 / 'x'=수정 모달 추가항목(a=ei)
function _plCtxItem(ctxKey, a, b) {
  if (ctxKey === 'w') return _plDraft.blocks[a]?.items[b] || null;
  if (ctxKey === 'e') return _plEditDraft || null;
  if (ctxKey === 'x') return _plEditDraft?.extraItems?.[a] || null;
  return null;
}
function _plCtxTarget(ctxKey, a) {
  return ctxKey === 'w' ? (_plDraft.blocks[a] || null) : (_plEditDraft || null);
}
// 브랜드 업종으로 기준표 자동 선택 — 캠페인 일지는 그 캠페인 카테고리, 아니면 광고주+브랜드의 업종
function _plStageStdAuto(t) {
  if (!t || typeof _getCat !== 'function') return '일반';
  let cat = '';
  const camp = t.campaignId ? DATA.find(c => c.id === t.campaignId) : null;
  if (camp) cat = _getCat(camp);
  else if (t.seller && t.content) cat = _getCat({ seller: t.seller, content: t.content });
  return cat === '분양' ? '분양' : '일반';
}
function _plStageEligible(t, it) {
  return !!(t && it && PL_STAGE_SCOPES.includes(t.scope) && PL_STAGE_TYPES.includes(it.logType) && !it.resolveChecked);
}
function _plStageStd(t, it) { return it.stageStd || _plStageStdAuto(t); }
// 지금 진척률 숫자에 맞는 단계 — 고른 단계가 그대로면 그것, 아니면 숫자가 같은 첫 단계, 없으면 '직접 입력'
function _plStageSelected(table, it) {
  const p = String(it.progress ?? '').trim();
  if (p === '') return '';
  if (it.stageIdx != null && table[it.stageIdx] && String(table[it.stageIdx][1]) === p) return String(it.stageIdx);
  const i = table.findIndex(s => String(s[1]) === p);
  return i >= 0 ? String(i) : 'manual';
}
// 단계 줄이 보이는 항목은 진척률 숫자 칸(pctHtml)을 윗줄(.pl-irow)에서 빼서 이 줄 오른쪽 끝에 붙이고,
// 윗줄 요약 칸이 오른쪽 끝까지 차게 한다(2026-11-23, 사용자 요청). 단계 줄이 없으면 숫자 칸은 윗줄 그대로.
function _plStageOn(ctxKey, a, b) { return _plStageEligible(_plCtxTarget(ctxKey, a), _plCtxItem(ctxKey, a, b)); }
function _plStageRowHtml(ctxKey, a, b, pctHtml) {
  const t = _plCtxTarget(ctxKey, a), it = _plCtxItem(ctxKey, a, b);
  if (!_plStageEligible(t, it)) return '';
  const std = _plStageStd(t, it), table = PL_STAGE_TABLES[std];
  const sel = _plStageSelected(table, it);
  const other = std === '분양' ? '일반' : '분양';
  const opts = table.map((s, i) => `<option value="${i}"${sel === String(i) ? ' selected' : ''}>${_escHtml(s[0])} · ${s[1]}%</option>`).join('');
  return `<div class="pl-stage-row">
    <span class="pl-stage-l">진척률 단계</span>
    <select id="pl-stage-${ctxKey}-${a}-${b}" class="pl-mini pl-stage-sel" onchange="_plStagePick('${ctxKey}',${a},${b},this.value)">
      <option value=""${sel === '' ? ' selected' : ''}>(진척률 제안) 단계를 고르면 진척률이 채워져요</option>${opts}
      <option value="manual"${sel === 'manual' ? ' selected' : ''}>직접 입력</option>
    </select>
    <span class="pl-stage-std" title="${it.stageStd ? '직접 바꾼 기준표' : '브랜드 업종으로 자동 선택'}">${std} 기준표</span>
    <button type="button" class="pl-stage-swap" onclick="_plStageSwap('${ctxKey}',${a},${b})">${other} 기준표로</button>
    ${pctHtml || ''}
  </div>`;
}
function _plStagePick(ctxKey, a, b, val) {
  const it = _plCtxItem(ctxKey, a, b);
  if (!it) return;
  if (val === 'manual' || val === '') {
    it.stageIdx = null;
    const el = document.getElementById(`pl-pct-${ctxKey}-${a}-${b}`);
    if (el && val === 'manual') { el.focus(); el.select(); }
    return;
  }
  const t = _plCtxTarget(ctxKey, a);
  const s = PL_STAGE_TABLES[_plStageStd(t, it)][Number(val)];
  if (!s) return;
  it.stageIdx = Number(val);
  it.progress = String(s[1]);
  const el = document.getElementById(`pl-pct-${ctxKey}-${a}-${b}`);
  if (el) el.value = it.progress;
}
function _plStageSwap(ctxKey, a, b) {
  const it = _plCtxItem(ctxKey, a, b);
  if (!it) return;
  it.stageStd = _plStageStd(_plCtxTarget(ctxKey, a), it) === '분양' ? '일반' : '분양';
  it.stageIdx = null;
  _plDetailCtxRerender(ctxKey);
}
// 진척률 숫자를 직접 고치면 단계 select도 그 숫자에 맞게(없으면 '직접 입력') 맞춰준다 — 리렌더 없이 DOM만.
function _plStageSyncFromInput(ctxKey, a, b) {
  const sel = document.getElementById(`pl-stage-${ctxKey}-${a}-${b}`);
  const it = _plCtxItem(ctxKey, a, b);
  if (!sel || !it) return;
  it.stageIdx = null;
  sel.value = _plStageSelected(PL_STAGE_TABLES[_plStageStd(_plCtxTarget(ctxKey, a), it)], it);
}

// ③ 매체정보 제안
const PL_MEDIA_TIP_RE = /불가|운영\s*안\s*함|운영하지\s*않|정책|제한/;
function _plMediaTipShow(ctxKey, a, b) {
  const t = _plCtxTarget(ctxKey, a), it = _plCtxItem(ctxKey, a, b);
  if (!t || !it || it.mediaTipOff || it.logType !== '운영' || t.scope === 'internal') return false;
  const text = [it.summary || '', ...(it.detail || []).map(d => (d && d.text) || '')].join(' ');
  return PL_MEDIA_TIP_RE.test(text);
}
function _plMediaTipHtml(ctxKey, a, b) {
  return `<div class="pl-mtip" id="pl-mtip-${ctxKey}-${a}-${b}"${_plMediaTipShow(ctxKey, a, b) ? '' : ' hidden'}>
    <span>💡 다른 건에도 해당되는 매체 이야기라면 <b>'매체정보'</b>로 남겨 보세요. 매체별로 모여서 다른 분들도 제안 전에 볼 수 있어요.</span>
    <span class="pl-mtip-btns"><button type="button" class="pl-mtip-no" onclick="_plMediaTipOff('${ctxKey}',${a},${b})">그냥 둘게요</button><button type="button" class="pl-mtip-yes" onclick="_plMediaTipApply('${ctxKey}',${a},${b})">매체정보로 바꾸기</button></span>
  </div>`;
}
function _plMediaTipSync(ctxKey, a, b) {
  const el = document.getElementById(`pl-mtip-${ctxKey}-${a}-${b}`);
  if (el) el.hidden = !_plMediaTipShow(ctxKey, a, b);
}
function _plMediaTipOff(ctxKey, a, b) {
  const it = _plCtxItem(ctxKey, a, b);
  if (it) it.mediaTipOff = true;
  _plMediaTipSync(ctxKey, a, b);
}
function _plMediaTipApply(ctxKey, a, b) {
  const it = _plCtxItem(ctxKey, a, b);
  if (!it) return;
  it.logType = '시스템제약'; // 화면 표시는 '매체정보'(PL_LOG_TYPE_DISPLAY), 저장값은 기존 그대로
  _plDetailCtxRerender(ctxKey);
}
let _plProgressGuideTab = '분양';
function _plOpenProgressGuide() {
  if (!document.getElementById('pl-modal-progress')) _plBuildProgressGuideModalShell();
  _plProgressGuideTab = '분양';
  _plRenderProgressGuideBody();
  openModal('pl-modal-progress');
}
function _plProgressGuideSwitchTab(tab) {
  _plProgressGuideTab = tab;
  _plRenderProgressGuideBody();
}
function _plRenderProgressGuideBody() {
  const tabsEl = document.getElementById('pl-progress-tabs');
  if (tabsEl) {
    tabsEl.innerHTML = Object.keys(PL_PROGRESS_GUIDE_LABEL).map(k =>
      `<button class="view-tab${k === _plProgressGuideTab ? ' active' : ''}" onclick="_plProgressGuideSwitchTab('${k}')">${PL_PROGRESS_GUIDE_LABEL[k]}</button>`
    ).join('');
  }
  const bodyEl = document.getElementById('pl-progress-body');
  if (!bodyEl) return;
  const rows = PL_PROGRESS_GUIDE[_plProgressGuideTab];
  bodyEl.innerHTML = `
    <table>
      <thead><tr><th style="width:44px;">단계</th><th>내용</th><th style="width:100px;">진척률</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => `<tr>
          <td class="f-mono" style="color:var(--text2);white-space:nowrap;">${i + 1}</td>
          <td style="white-space:normal;">${_escHtml(r[0])}</td>
          <td style="white-space:nowrap;">
            <span class="prog-wrap" style="width:44px;display:inline-block;vertical-align:middle;"><span class="prog-fill" style="width:${r[1]}%;background:var(--green);"></span></span>
            <span class="f-mono" style="font-size:12px;margin-left:6px;vertical-align:middle;">${r[1]}%</span>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>`;
}
function _plBuildProgressGuideModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-progress';
  overlay.style.zIndex = '210'; // 일지 작성·수정 창(100) 위에 뜨게 — 창 안 '📊 진척률 기준' 버튼에서 열림(12-11)
  overlay.innerHTML = `
    <div class="modal" style="width:640px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">📊 진척률 기준 확인</span>
        <button class="modal-close" onclick="closeModal('pl-modal-progress')">✕</button>
      </div>
      <div class="modal-body">
        <p class="form-hint" style="margin:0 0 14px;">업무 유형별로 아래 기준에 맞춰 진척률을 기재합니다. 상황에 따라 세부 단계가 달라질 수 있으니 참고용 기준으로 활용해주세요.</p>
        <div class="view-tabs" id="pl-progress-tabs" style="margin-bottom:14px;width:fit-content;"></div>
        <div class="table-wrap" id="pl-progress-body"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="closeModal('pl-modal-progress')">확인</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

// isRef: 이 캠페인이 로그의 주 소속(campaignId)이 아니라 참조 태그(refCampaignIds)로만 걸린 경우 —
// 원래 어디에 작성된 로그인지 짧은 배지로 알려준다(위계 없이 동등한 참조라는 걸 보여주되 출처는 명시).
function _plRenderCampaignLogRow(log, isRef, ctx) {
  ctx = ctx || 'camp';
  const isOpen = _plExpanded.has(log.id);
  const arrow = isOpen ? '▾' : '▸';
  const dateShort = (log.logDate || '').slice(2).replace(/-/g, '.');
  const starHtml = log.important ? '<span class="pl-star">★</span> ' : '';
  const cmtBadgeHtml = `<span id="pl-cmt-badge-${log.id}">${_plCommentBadgeHtml(log.id)}</span>`;
  // 상태 배지(진행중/완료)는 '일지' 탭과 같은 이유로 없앴다 — 진척률 칸이 이미 있어 중복이고,
  // 색을 최소화한다(2026-09-16, "상태배지 통일").
  const originLabel = log.content ? `${log.seller || ''} / ${log.content}` : (log.seller || '');
  const refNoteHtml = isRef ? ` <span class="tag pl-ref" style="cursor:default;" data-tooltip="${_escHtml(originLabel)}에서 작성됨">📍 참조</span>` : '';
  const progHtml = log.progress != null
    ? `<span class="prog-wrap" style="width:40px;display:inline-block;vertical-align:middle;"><span class="prog-fill" style="width:${Math.max(0, Math.min(100, log.progress))}%;background:var(--green);"></span></span> <span class="f-mono" style="font-size:10.5px;vertical-align:middle;">${log.progress}</span>`
    : '<span class="td-dim">—</span>';
  // "+ㄴ 추가"도 '일지' 탭과 같은 아이콘 버튼으로 통일 — 이 모달은 원래 하위기록(ㄴ)을 아예
  // 보여주지 않고 추가할 방법도 없었는데, 이번에 같이 맞춘다(2026-09-16, "추가버튼 통일").
  const detailItems = (log.detail || []).filter(d => (d.text || '').trim());
  // align-self:flex-end — ㄴ 마커/본문은 그대로 위쪽(center) 기준을 유지하되, 아이콘만 내용이
  // 길어 줄바꿈돼도 마지막 줄 바닥에 붙게 자기 자신만 별도로 정렬한다(2026-09-16, 사용자 요청).
  const quickAddIconHtml = `<span class="pl-lgnew-qaicon" style="align-self:flex-end;" onclick="event.stopPropagation();_plQuickAddStart('${log.id}','${ctx}')" onmouseenter="_plShowFixedTip(this,'ㄴ 추가')" onmouseleave="_plHideFixedTip()">＋</span>`;
  const quickAddFormHtml = _plQuickAdd === log.id ? _plQuickAddTailHtml(log.id, ctx) : '';
  const subLinesHtml = detailItems.map((d, i) =>
    `<div style="font-size:12px;color:var(--text2);padding:1px 0;display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
      <span style="flex-shrink:0;align-self:flex-start;"><span style="color:var(--text3);">ㄴ</span>${d.label ? ` <b>${_escHtml(d.label)}</b>` : ''}</span>
      <span style="white-space:pre-line;">${_escHtml(d.text)}</span>
      ${i === detailItems.length - 1 ? quickAddIconHtml : ''}
    </div>`
  ).join('') + quickAddFormHtml;
  const rowHtml = `<tr class="pl-lg-head" onclick="_plToggleRowGuarded(event,'${log.id}','${ctx}')" style="cursor:pointer;">
    <td class="pl-lg-arrow">${arrow}</td>
    <td class="f-mono td-num">${dateShort}</td>
    <td><span class="badge pl-lg-${log.logType}">${_escHtml(_plTypeLabel(log.logType))}</span></td>
    <td>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="white-space:pre-line;overflow-wrap:break-word;">${starHtml}${_escHtml(log.summary || '')}</span>
        ${refNoteHtml}${cmtBadgeHtml}${detailItems.length ? '' : quickAddIconHtml}
      </div>
      ${subLinesHtml}
    </td>
    <td class="td-c">${progHtml}</td>
    <td><span class="pl-lgnew-mi">${_escHtml(log.writer || '—')}</span></td>
  </tr>`;
  return rowHtml + (isOpen ? _plRenderDetailRow(log, 6) : '');
}
function _plCampLogSectionRowHtml(label, count) {
  return `<tr><td colspan="6" class="card-title" style="padding:8px 9px 4px;background:transparent;border-bottom:none;">${_escHtml(label)} (${count})</td></tr>`;
}

let _plCampLogLastData = null;
let _plCampLogLastIsDeleted = false;
let _plCampLogLastNotFound = false;

function _plRenderCampaignLogModal(campaignId, campaignData, isDeleted, notFound) {
  _plCampLogCurrentId = campaignId;
  _plCampLogLastData = campaignData;
  _plCampLogLastIsDeleted = !!isDeleted;
  _plCampLogLastNotFound = !!notFound;
  if (!document.getElementById('pl-modal-camplog')) _plBuildCampLogModalShell();
  _plFillCampLog(document.getElementById('pl-modal-camplog'), campaignId, campaignData, isDeleted, notFound, 'camp');
}

// 캠페인 일지 목록 본문 렌더 — 모달(ctx='camp')과 캠페인 상세화면 인라인(ctx='dcamp')이 공유한다.
// root 안의 .pl-cl-* 요소(배지/건수/표/안내문)만 채우므로, 같은 구조를 가진 어떤 컨테이너에도 그릴 수 있다.
function _plFillCampLog(root, campaignId, campaignData, isDeleted, notFound, ctx) {
  if (!root) return;
  ctx = ctx || 'camp';
  _plCampLogCurrentId = campaignId;

  const badgeEl = root.querySelector('.pl-cl-badges');
  if (badgeEl) {
    if (notFound || !campaignData) {
      badgeEl.innerHTML = `<span class="tag f-mono">${_escHtml(campaignId)}</span>`;
    } else {
      const c = campaignData;
      const seller = c.seller || c.adv || '';
      const dateShort = (c.date || '').slice(2, 10).replace(/-/g, '.');
      const delBadge = isDeleted ? `<span class="tag" style="background:var(--red-bg);border-color:#ffc9c9;color:var(--red);">삭제됨</span>` : '';
      badgeEl.innerHTML = `
        <span class="form-hint">${_escHtml(seller)}</span>
        ${c.content ? `<span class="tag pl-brand">${_escHtml(c.content)}</span>` : ''}
        <span class="tag f-mono">${_escHtml(campaignId)} · ${_escHtml(dateShort)}</span>
        ${c.media ? `<span class="tag pl-media">${_escHtml(c.media)}</span>` : ''}
        ${c.product ? `<span class="tag">${_escHtml(c.product)}</span>` : ''}
        ${delBadge}`;
    }
  }

  const sortLogs = arr => arr.slice().sort((a, b) => {
    // 특기사항(기존 c.note에서 이관된 일지)은 등록일이 보통 가장 오래돼 밑으로 가라앉으므로,
    // 날짜와 무관하게 항상 목록 맨 위로 고정한다.
    const pa = a.logType === '특기사항' ? 0 : 1, pb = b.logType === '특기사항' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return (b.logDate || '').localeCompare(a.logDate || '') || (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  const directLogs = sortLogs(PL_LOGS.filter(l => l.campaignId === campaignId));
  // 참조 캠페인 — 로그 문서 자체가 다른 곳(주로 광고주/프로젝트 전반)에 등록됐지만, 이 캠페인도
  // refCampaignIds에 태그돼있는 것들. 문서는 하나뿐이라 P2/P3처럼 여러 캠페인 상세에서 같은 로그가
  // 각자 "참조로 걸린 일지" 섹션에 나타나는 것이지, 목록이 중복 생성되는 게 아니다.
  const refLogs = sortLogs(PL_LOGS.filter(l => (l.refCampaignIds || []).includes(campaignId)));
  const logs = [...directLogs, ...refLogs];
  const openCnt = logs.filter(_plLogOpen).length;
  const countEl = root.querySelector('.pl-cl-count');
  if (countEl) countEl.innerHTML = `이 캠페인의 일지 <b>${logs.length}</b>건${refLogs.length ? ` (참조 ${refLogs.length})` : ''}${openCnt ? ` · <span style="color:var(--red);">진행중 ${openCnt}</span>` : ''}`;
  const tbody = root.querySelector('.pl-cl-tbody');
  if (tbody) {
    if (!logs.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);font-size:13px;">등록된 일지가 없습니다.</td></tr>`;
    } else {
      const directHtml = directLogs.length
        ? (refLogs.length ? _plCampLogSectionRowHtml('직접 등록된 일지', directLogs.length) : '') + directLogs.map(l => _plRenderCampaignLogRow(l, false, ctx)).join('')
        : '';
      const refHtml = refLogs.length
        ? _plCampLogSectionRowHtml('참조로 걸린 일지', refLogs.length) + refLogs.map(l => _plRenderCampaignLogRow(l, true, ctx)).join('')
        : '';
      tbody.innerHTML = directHtml + refHtml;
    }
  }

  const writeBtn = root.querySelector('.pl-cl-writebtn');
  if (writeBtn) writeBtn.style.display = isDeleted ? 'none' : '';

  const noteEl = root.querySelector('.pl-cl-note');
  if (noteEl) {
    noteEl.textContent = notFound
      ? '캠페인 정보를 찾을 수 없습니다. 일지 기록만 표시됩니다.'
      : (isDeleted ? '삭제된 캠페인입니다. 일지는 조회만 가능하며 새로 작성할 수 없습니다.'
        : (ctx === 'dcamp' ? '' : '[+ 일지 작성] 클릭 시 블록 대상이 이 캠페인으로 이미 선택된 상태로 열립니다.'));
  }
}

// ── 캠페인 상세화면 인라인 일지 (특기사항 자리) ──
// 캠페인 일지 모달과 같은 본문(_plFillCampLog)을 상세화면 안의 .d-camplog-mount 에 그대로 그린다.
// 상품별로 일반/CPA 는 dGridBottom 특기사항 카드, DA/IPTV 는 소재&타겟 카드에 각각 mount가 있고,
// 지금 화면에 보이는(offsetParent!=null) mount 하나에만 렌더한다.
let _plInlineCampId = null;
function _plCampLogInlineInnerHtml() {
  return `
    <div class="pl-cl-badges" style="display:none;"></div>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
      <span class="table-count pl-cl-count"></span>
      <button class="btn btn-primary btn-sm pl-cl-writebtn" style="margin-left:auto;" onclick="_plWriteFromCampLog()">+ 일지 작성</button>
    </div>
    <div class="table-card" style="box-shadow:none;margin-bottom:0;">
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
        <thead><tr>
          <th style="width:22px;"></th><th style="width:74px;">작성일</th><th style="width:60px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr></thead>
        <tbody class="pl-cl-tbody"></tbody>
      </table></div>
    </div>
    <p class="form-hint pl-cl-note" style="margin-top:10px;"></p>`;
}
function _plRenderInlineCampLog(campaignId) {
  _plInjectStyles();
  // 프로젝트일지 메뉴를 한 번도 안 열었으면 PL_LOGS가 비어 있다 — 상세화면에서도 바로 보이도록
  // 로그·댓글 구독을 여기서 켠다(둘 다 시작 가드가 있어 중복 호출 안전). 데이터가 도착하면
  // _plRebuildLogs 훅이 이 인라인 뷰를 다시 그린다.
  _plWatchLogs();
  _plWatchComments();
  // 이 캠페인에 걸린 일지는 등록일 이후 전부 보여야 하므로 캠페인 범위 전체 기간을 별도 구독
  _plEnsureCampaignLoaded(campaignId);
  const mounts = [...document.querySelectorAll('.d-camplog-mount')].filter(m => m.offsetParent !== null);
  if (!mounts.length) return;
  _plInlineCampId = campaignId;
  const c = campaignId ? DATA.find(x => x.id === campaignId) : null;
  mounts.forEach(mount => {
    if (!mount.dataset.built) { mount.innerHTML = _plCampLogInlineInnerHtml(); mount.dataset.built = '1'; }
    _plFillCampLog(mount, campaignId, c, false, !campaignId, 'dcamp');
  });
}
function _plScrollToInlineCampLog() {
  const m = [...document.querySelectorAll('.d-camplog-mount')].find(x => x.offsetParent !== null);
  if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function _plWriteFromCampLog() {
  const c = DATA.find(x => x.id === _plCampLogCurrentId);
  if (!c) return;
  plOpenWrite({
    scope: 'campaign', seller: c.seller || c.adv || null, content: c.content || null,
    campaignId: c.id, media: c.media || null, product: c.product || null,
  });
  // 캠페인 일지 모달(pl-modal-camplog) 위에 겹쳐 떠야 하는데, 두 모달 다 같은 z-index(.modal-overlay
  // 공통값)라 DOM 순서로 쌓인다 — write 모달 DOM이 camplog 모달보다 먼저 만들어져 있던 경우(예:
  // 이전에 다른 경로로 먼저 열어본 적 있음) 순서상 뒤로 깔려버렸다. body 맨 끝으로 옮겨서 항상
  // 위에 그려지게 강제한다(2026-09-15, 사용자 리포트).
  const writeOverlay = document.getElementById('pl-modal-write');
  if (writeOverlay) document.body.appendChild(writeOverlay);
}
function _plGoToLogTabFromCamp() {
  closeModal('pl-modal-camplog');
  _plPendingTab = 'lognew';
  // skipPush=false로 goScreen을 부르면 location.hash가 바뀌면서 hashchange 리스너가
  // goScreen('projectlog', true)를 한 번 더 실행시켜, 그 두 번째 plInit()이 이미 소비된
  // _plPendingTab을 못 보고 'date'로 덮어써버린다(다른 화면에서 넘어올 때만 재현되는 버그였음).
  goScreen('projectlog', true);
}

// plOpenWrite() 는 "3-2. 로그 작성 화면" 섹션, plOpenEdit() 는 "3-4. 로그 수정 화면" 섹션에서 구현.

// ══════════════════════════════════════════════════════════
// 신규 스타일 주입 (style.css 는 수정하지 않음)
// ══════════════════════════════════════════════════════════

function _plInjectStyles() {
  if (document.getElementById('pl-styles')) return;
  const badgeCss = Object.entries(PL_TYPE_COLOR).map(([k, v]) =>
    `.pl-lg-${k}{background:${v.bg};color:${v.fg};}`
  ).join('\n');
  // '일지 NEW' 탭의 유형 컬럼용 — 배지(알약+배경) 대신 색만 입힌 텍스트로 표시(2026-09-16, 제안1 채택).
  const typeTxtCss = Object.entries(PL_TYPE_COLOR).map(([k, v]) =>
    `.pl-lgtxt-${k}{color:${v.fg};}`
  ).join('\n');
  const css = `
${badgeCss}
${typeTxtCss}
.pg-btn.disabled{opacity:.35;cursor:default;pointer-events:none;}
.pl-progress-btn{background:#fff;border-color:#ffc9c9;color:var(--red);}
.pl-progress-btn.pl-toggle-on{outline:2px solid var(--accent);background:var(--accent-light);}
/* 보기 전용 모달 — ㄴ추가/✕삭제/파일첨부/링크추가 등 조작 버튼은 아예 안 보이게(눌러도 반응 없는 게 더 헷갈림) */
#pl-e-block.pl-readonly .pl-subadd,
#pl-e-block.pl-readonly .pl-x,
#pl-e-block.pl-readonly .pl-add,
#pl-e-block.pl-readonly .pl-edit-addbtn,
#pl-e-block.pl-readonly .pl-edit-rmbtn,
#pl-e-block.pl-readonly .pl-paste-zone{display:none;}
.pl-st-open{display:inline-block;background:var(--red-bg);color:var(--red);border:1px solid #ffc9c9;padding:1px 7px;border-radius:4px;font-size:10px;font-weight:800;}
.pl-st-done{display:inline-block;background:var(--green-bg);color:var(--green);border:1px solid #b2f2bb;padding:1px 7px;border-radius:4px;font-size:10px;font-weight:800;}
.pl-star{color:#f08c00;font-size:11px;}
.pl-click{color:var(--accent);font-weight:700;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px;cursor:pointer;}
.tag.pl-brand{background:var(--purple-bg);border-color:#d9d2f7;color:var(--accent2);}
.tag.pl-media{background:var(--blue-bg);border-color:#c5e2f7;color:#1971c2;}
.tag.pl-inner{background:#f1f3f5;border-color:#dee2e6;color:#495057;}
.tag.pl-ref{background:var(--blue-bg);border-color:#c5e2f7;color:#1971c2;}
/* 일지/나의일지 표의 "매체" 칸(6번째 컬럼) — 참조 캠페인 여러 개라 매체명이 나열되면(예: "하나카드·신한카드")
   컬럼이 넓어지던 것을 120px로 고정. 넘치는 부분은 평소엔 말줄임표로 숨기고, 그 칸에 마우스를 올렸을 때만
   원래 폭 제한을 풀어서 옆 컬럼 위로 잠깐 드러나 보이게 한다. */
/* '일지' 탭 광고주 컬럼(3번째) — 너비 고정 + 말줄임표, 전체 이름은 hover 시 화면에 고정된
   말풍선(.pl-fixed-tip)으로 보여준다(2026-09-10, 사용자 요청). */
#pl-tab-content .pl-lgt td:nth-child(3){width:150px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
/* '일지' 탭 프로젝트 컬럼(4번째) — 광고주 컬럼과 동일한 방식(2026-09-16, 사용자 요청). */
#pl-tab-content .pl-lgt td:nth-child(4){width:150px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pl-fixed-tip{position:fixed;z-index:99999;background:#fff;color:#111;font-size:11.5px;font-weight:400;padding:5px 11px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 4px 12px rgba(0,0,0,.15);white-space:nowrap;pointer-events:none;}
#pl-tab-content .pl-lgt td:nth-child(6){max-width:120px;overflow:hidden;}
#pl-tab-content .pl-lgt td:nth-child(6) .tag{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;vertical-align:middle;}
#pl-tab-content .pl-lgt td:nth-child(6):hover{overflow:visible;}
#pl-tab-content .pl-lgt td:nth-child(6):hover .tag{max-width:none;position:relative;z-index:5;}
/* '일지' 탭 내용 컬럼(8번째) — 너비 제한 없으면 긴 줄바꿈 없는 텍스트가 표를 옆으로 밀어서
   맨 오른쪽 진척률·작성자 컬럼이 화면 밖으로 나가버렸다(2026-09-11, 사용자 요청) — 잘라내지
   않고(overflow-wrap) 줄바꿈만 강제해서 항상 오른쪽 컬럼들이 보이게 한다. */
#pl-tab-content .pl-lgt td:nth-child(8){max-width:480px;overflow-wrap:break-word;}
.pl-reftags{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:6px 8px;background:var(--surface2);border:1px dashed var(--border2);border-radius:var(--radius-sm);}
.pl-reftags input{border:none;background:transparent;font-size:11.5px;outline:none;flex:1;min-width:120px;color:var(--text2);}
/* 일자별 뷰 '매체 전반' 카드 앞머리 배지 — 세금계산서 뷰의 매체=보라 색상 규칙을 그대로 재사용 */
.tag.pl-scope-media{background:rgba(124,58,237,.1);color:#7c3aed;}
.tag.pl-muted{background:#f1f3f5;border-color:#dee2e6;color:var(--text3);}
.pl-lg-arrow{width:22px;text-align:center;color:var(--text3);font-size:10px;}
.pl-lg-det td{background:var(--surface2);border-bottom:1px solid var(--border);}
.pl-detbox{padding:10px 14px 10px 8px;border-left:3px solid var(--border);margin:3px 0 7px;}
.pl-lgsub{display:grid;grid-template-columns:auto auto 1fr;gap:4px 8px;font-size:12.5px;line-height:1.7;align-items:baseline;}
.pl-detfoot{display:flex;justify-content:space-between;align-items:center;margin-top:9px;padding-top:8px;border-top:1px dashed var(--border);gap:10px;flex-wrap:wrap;}
.pl-expand-bar{display:flex;gap:5px;margin-left:auto;}
.pl-toggle-on{background:var(--accent-light)!important;border-color:var(--accent)!important;color:var(--accent)!important;}
.pl-mark{background:var(--yellow-bg);padding:0 0 0 2px;border-radius:2px;}
.pl-thumb{width:34px;height:24px;border-radius:4px;background:linear-gradient(135deg,#dde3f0,#c6cfe0);border:1px solid var(--border);display:inline-flex;align-items:center;justify-content:center;font-size:9px;color:#6b7590;font-weight:700;}
/* 이슈 스레드·이어쓰기 흐름 타임라인 — 점+세로선, 줄 구분(카드 없음) */
.tl{position:relative;padding-left:24px;}
.tl::before{content:"";position:absolute;left:8px;top:4px;bottom:4px;width:2px;background:var(--border2);}
.tl-node{position:relative;padding-bottom:12px;}
.tl-node:last-child{padding-bottom:0;}
.tl-dot{position:absolute;left:-24px;top:2px;width:18px;height:18px;border-radius:50%;background:var(--surface);border:2.5px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;color:var(--text3);z-index:1;}
.tl-node.is-open .tl-dot{border-color:var(--accent);background:var(--accent);color:#fff;}
.tl-node.is-done .tl-dot{border-color:var(--green);background:var(--green);color:#fff;}
.tl-node.is-self .tl-dot{border-color:var(--accent2);color:var(--accent2);background:var(--accent-light);font-weight:800;}
.tl-card{padding:2px 0 10px;border-bottom:1px solid var(--border);}
.tl-node:last-child .tl-card{border-bottom:none;padding-bottom:0;}
.tl-node.is-self .tl-card{background:var(--accent-light);border-radius:6px;padding:6px 8px 10px;margin-top:-2px;}
.tl-top{display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap;}
.tl-date{font-family:ui-monospace,monospace;font-size:10px;color:var(--text3);}
.tl-prog{margin-left:auto;font-family:ui-monospace,monospace;font-size:10.5px;font-weight:700;color:var(--text2);}
.tl-writer{font-size:10.5px;color:var(--text3);}
.tl-text{font-size:12.3px;color:var(--text);}
.tl-sub{font-size:11px;color:var(--text2);padding:1px 0 1px 2px;display:flex;gap:4px;}
.tl-sub-l{flex-shrink:0;color:var(--text3);}
/* 캠페인 관련 기록 — 서로 무관한 묶음이 여러 개일 때(관련일지 1/2/3) */
.pl-relgroup{margin-bottom:16px;}
.pl-relgroup:last-child{margin-bottom:0;}
.pl-relgroup-label{font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:7px;}
.pl-relgroup-count{color:var(--text3);font-weight:600;}
/* '일지 NEW' 비교 탭 — 광고주/프로젝트/캠페인/매체를 "내용" 칸 안에 |구분선으로 나열
   (라벨 텍스트 없이 순서·스타일로만 구분, 2026-09-16).
   display:flex를 쓰지 않고 일반 인라인 흐름으로 둔다 — flex는 줄 위쪽 여백(half-leading) 계산이
   일반 텍스트와 달라서, 같은 폰트크기를 써도 다른 칸의 일반 텍스트와 세로 위치가 미묘하게
   어긋났다. 일반 인라인은 자동으로 줄바꿈되고 baseline 정렬도 기본값이라 flex가 애초에 필요 없었다. */
.pl-lgnew-meta{font-size:11.5px;margin-bottom:4px;color:var(--text2);}
.pl-lgnew-mi{white-space:nowrap;}
.pl-lgnew-sep{color:var(--text3);opacity:.5;margin:0 7px;}
/* 작성일·진척률·작성자는 데이터 길이가 사실상 고정이라 최소폭으로 묶어두고, 나머지는 전부
   "내용" 칸이 가져가게 한다 — table-layout:fixed로 바꾸면 폭을 지정 안 한 칸(내용)이 남는
   공간을 전부 가져간다(auto 레이아웃에선 나머지 칸에도 여유폭이 비례 배분돼 새지고 있었음). */
.pl-lgt-new{table-layout:fixed;}
/* 6번째 칸(작성자) — 유형 컬럼이 추가되면서 열 순서가 arrow/작성일/유형/내용/진척률/작성자로 밀렸다(2026-09-16).
   말줄임(ellipsis)은 텍스트를 직접 담은 .pl-lgnew-mi 쪽에 줘야 적용된다. */
.pl-lgt-new td:nth-child(6) .pl-lgnew-mi{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
/* "+ㄴ 추가" 트리거는 원형 아이콘 버튼(옵션2)으로 마지막 줄 오른쪽 끝에 붙지만, 눌러서 뜨는
   입력폼은 그 자리가 아니라 맨 아래 줄에 따로 뜬다 — 버튼 위치에 입력창이 생기면 어색하다는
   피드백(2026-09-16). 폼은 구 테이블 기준 margin-left:22px 없이 왼쪽에 바로 붙는다. */
.pl-lgt-new .pl-quickadd-form{margin:4px 0 0 0;}
.pl-lgnew-qaicon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;border:1px dashed var(--border2);color:var(--text3);font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;transition:.12s;}
.pl-lgnew-qaicon:hover{border-color:var(--accent);border-style:solid;color:#fff;background:var(--accent);}
/* 펼친 일지 하단의 이어쓰기·수정/삭제 버튼 — 마우스 올리면 파란색으로(2026-09-17, 사용자 요청).
   .btn-outline:hover는 전역이라 다른 곳의 outline 버튼까지 다 바뀌므로, 이 두 버튼에만 붙는
   pl-detfoot-btn 클래스로 좁혀서 override한다. */
.pl-detfoot-btn:hover{background:var(--accent);color:#fff;border-color:var(--accent);}
/* 로그 한 건 = <tr> 두 개(row1: 토글/작성일/유형/제목+상태/진척률/작성자 한 줄, row2: 태그줄+ㄴ코멘트).
   시각적으로는 한 행처럼 붙어 보이게 사이 테두리를 없애고 위아래 패딩을 좁힌 뒤, hover도 두 행이
   함께 켜지도록 인접 형제 선택자(+)와 :has()로 양방향 연결한다(2026-09-16). */
.pl-lgnew-row1{border-bottom:none;}
.pl-lgnew-row1>td{padding-bottom:3px;}
.pl-lgnew-row2>td{padding-top:0;}
.pl-lgnew-row1:hover+.pl-lgnew-row2{background:#f5f7ff;}
.pl-lgnew-row1:has(+.pl-lgnew-row2:hover){background:#f5f7ff;}
/* 유형 전용 컬럼 — 배지(알약+배경) 대신 색글자만(위 pl-lgtxt-* 규칙과 짝) — 배지 폭에 맞춰
   내용/ㄴ추가의 시작점을 조정해야 했던 문제가 컬럼 분리로 사라졌다(2026-09-16). */
.pl-lgnew-type{font-size:12px;font-weight:800;white-space:nowrap;}
/* 첨부만 무채색 트레이로 — 이어쓰기는 원래 파란 라벨 그대로 두고 댓글 앞에 배치한다.
   "진행중" 라벨은 아예 없앴다(2026-09-16), 소급 표시도 폐지(2026-09-21). */
.pl-lgnew-tray{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--text3);}
/* 이어쓰기 항목의 "이전 기록" 읽기전용 참조 카드 */
.pl-ref-card{background:var(--surface2);border:1px dashed var(--border2);border-radius:8px;padding:9px 12px;margin-bottom:8px;}
.pl-ref-label{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;color:var(--text3);text-transform:uppercase;letter-spacing:.03em;margin-bottom:5px;}
.pl-ref-top{display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap;font-size:11px;color:var(--text3);}
.pl-ref-prog{margin-left:auto;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:var(--text2);}
.pl-ref-text{font-size:12.5px;color:var(--text2);}
.pl-ref-sub{font-size:11.5px;color:var(--text2);padding:2px 0 0 2px;display:flex;gap:4px;}
.pl-ref-sub-l{flex-shrink:0;color:var(--text3);}
.pl-camp-sub{font-size:10.5px;color:var(--text3);margin-top:1px;font-variant-numeric:tabular-nums;}
.pl-camp-sub-inline{font-size:10.5px;color:var(--text3);font-variant-numeric:tabular-nums;margin-left:4px;white-space:nowrap;}
#pl-tab-content .table-wrap.pl-frame{overflow:auto;}
#pl-tab-content .table-wrap.pl-frame thead th{position:sticky;top:0;z-index:6;}
.pl-tmp-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#eef4ff;border:1px solid #c7d7fe;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;}
#screen-projectlog .combo-list,#pl-modal-write .combo-list,#pl-modal-edit .combo-list,#pl-modal-camplog .combo-list{z-index:99999;}
.combo-item.pl-combo-active{background:var(--accent-light);}
.pl-jump-flash{animation:plJumpFlash 1.5s ease;}
@keyframes plJumpFlash{0%,100%{background:transparent;}20%,60%{background:var(--accent-light);}}
.combo-item .pl-ctype{float:right;font-size:10.5px;color:var(--text3);font-weight:600;}

/* ── 작성 화면: 블록 구조 ── */
.pl-block{border:1px solid var(--border2);border-radius:var(--radius);margin-bottom:12px;overflow:hidden;background:var(--surface);}
.pl-bhead{display:flex;align-items:center;gap:8px;padding:10px 13px;background:var(--surface2);border-bottom:1px solid var(--border);flex-wrap:wrap;}
.pl-tgt{background:#fff;border:1.5px solid var(--border2);border-radius:6px;padding:6px 10px 6px 28px;font-size:13.5px;font-weight:800;color:var(--text);outline:none;min-width:320px;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239da3bc' stroke-width='2.5'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M21 21l-4.3-4.3'/%3E%3C/svg%3E");
  background-repeat:no-repeat;background-position:9px center;}
.pl-tgt:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-light);}
.pl-tgt.empty{font-weight:600;color:#b6bccf;}
.pl-bbody{padding:10px 13px;}
.pl-item{border-bottom:2px dashed var(--border2);padding:18px 0;}
/* "+ 매체/캠페인 추가"로 새 그룹이 시작되는 항목은 "+ 항목 추가"로 이어붙인 것과 위쪽 경계를 다르게 줘서 구분한다. */
.pl-item.pl-newgroup{border-top:3px solid var(--accent);padding-top:14px;margin-top:-2px;}
.pl-item:last-of-type{border-bottom:none;}
.pl-irow{display:grid;grid-template-columns:82px 1fr 72px 24px;gap:8px;align-items:center;}
.pl-media-row{margin-bottom:6px;}
.pl-sub{display:grid;grid-template-columns:22px 108px 1fr 24px;gap:6px;align-items:center;margin-top:6px;}
.pl-m{text-align:center;color:var(--text3);font-size:12px;}
.pl-l{color:var(--text2);font-weight:700;white-space:nowrap;}
.pl-subadd{margin-top:5px;margin-left:22px;font-size:11.5px;color:var(--accent);font-weight:700;cursor:pointer;}
/* 일지/일자별 뷰의 접힌(토글 안 한) 행에서도 ㄴ 내용 바로 밑에 보이는 "+ ㄴ 추가" — 버튼이 아니라 글씨로 */
.pl-quickadd{margin:2px 0 0 22px;font-size:11.5px;color:var(--accent);font-weight:700;cursor:pointer;display:inline-block;}
.pl-quickadd:hover{text-decoration:underline;}
.pl-quickadd-form{display:flex;align-items:center;gap:6px;margin:3px 0 0 22px;}
.pl-quickadd-form .pl-mini{width:auto;flex:1;min-width:120px;max-width:670px;}
.pl-quickadd-form .pl-x{font-size:11.5px;}
.pl-add{text-align:center;border:1px dashed var(--border2);border-radius:var(--radius-sm);padding:8px;color:var(--text3);font-size:12px;font-weight:700;cursor:pointer;margin-top:8px;}
.pl-add.block{padding:11px;border-color:var(--accent);color:var(--accent);background:var(--accent-light);}
/* "+ 항목 추가"(같은 그룹에 이어쓰기)와 계위를 구분하기 위해, 새 그룹 시작(매체·캠페인)은 강조색
   테두리를 줘서 한 단계 더 무게감을 준다. */
.pl-add.pl-add-group{border-color:var(--accent);color:var(--accent);margin-top:10px;}
.pl-x{text-align:center;color:var(--text3);cursor:pointer;font-size:12px;}
.pl-mini{background:var(--surface2);border:1px solid var(--border);border-radius:6px;padding:6px 8px;font-size:12px;color:var(--text);width:100%;outline:none;}
.pl-pct{text-align:right;font-family:'JetBrains Mono',Consolas,monospace;padding-right:16px;}
.pl-pct-wrap{position:relative;}
.pl-pct-wrap::after{content:'*';position:absolute;top:-3px;right:-2px;color:var(--red);font-size:12px;font-weight:700;}
.pl-pct-wrap .pl-pct-suffix{position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:11px;color:var(--text3);pointer-events:none;}
.pl-pct-wrap.pl-pct-locked input{background:var(--green-bg);border-color:var(--green);color:var(--green);font-weight:700;}
.pl-resolve-row{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:700;cursor:pointer;color:var(--text2);border:1px dashed var(--border2);border-radius:6px;padding:5px 8px;margin-top:5px;}
.pl-resolve-row.checked{color:var(--red);border-color:var(--red);background:rgba(214,69,69,.08);}
/* 작성 도우미 — 진척률 단계 선택 / 매체정보 제안 (2026-11-23) */
.pl-stage-row{display:flex;align-items:center;flex-wrap:nowrap;gap:6px;margin:5px 32px 2px 22px;font-size:11.5px;color:var(--text3);min-width:0;}
.pl-stage-row > span,.pl-stage-row > button{white-space:nowrap;flex:0 0 auto;}
.pl-stage-row .pl-stage-l{font-weight:700;color:var(--text2);}
/* select는 남는 폭만 차지하고(최대 240px) 좁으면 더 줄어든다 — 줄바꿈 없이 한 줄 유지(2026-11-23) */
.pl-stage-row .pl-stage-sel{width:auto;flex:0 1 240px;min-width:90px;max-width:240px;text-overflow:ellipsis;}
.pl-stage-swap{background:none;border:1px solid var(--border);border-radius:5px;padding:2px 7px;font-size:11px;color:var(--text2);cursor:pointer;}
.pl-stage-swap:hover{border-color:var(--accent);color:var(--accent);}
.pl-irow.pl-irow-nopct{grid-template-columns:82px 1fr 24px;}
.pl-stage-row .pl-pct-wrap{flex:0 0 72px;width:72px;margin-left:auto;}
.pl-mtip[hidden]{display:none;}
.pl-mtip{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 10px;margin:6px 0 2px 22px;padding:7px 10px;border:1px solid rgba(214,160,40,.55);background:rgba(240,190,60,.12);border-radius:6px;font-size:11.5px;color:var(--text);}
.pl-mtip-btns{display:flex;gap:5px;margin-left:auto;}
.pl-mtip button{border-radius:5px;padding:3px 9px;font-size:11px;cursor:pointer;border:1px solid var(--border);background:var(--surface);color:var(--text2);}
.pl-mtip button.pl-mtip-yes{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:700;}
/* 빠른 작성(베타) (2026-11-23) */
.pl-qw-open{border:1px solid #9b7be0;color:#6f45c9;background:rgba(124,77,220,.08);font-weight:700;}
.pl-qw-open:hover{background:rgba(124,77,220,.15);}
.pl-qw-beta{font-size:10px;font-weight:700;padding:0 5px;border-radius:999px;background:#7c4ddc;color:#fff;margin-left:3px;vertical-align:1px;}
.pl-qw-cont{margin:6px 0 2px 22px;padding:7px 10px;border:1px dashed var(--accent);border-radius:6px;background:var(--accent-light);font-size:12px;}
.pl-qw-cont.linked{border-style:solid;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.pl-qw-cont.linked .pl-qw-mini{margin-left:auto;}
.pl-qw-cont-t{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-weight:700;color:var(--accent);margin-bottom:4px;}
.pl-qw-cont-t .pl-qw-mini{margin-left:auto;font-weight:400;}
.pl-qw-cont-row{display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid var(--border);min-width:0;}
.pl-qw-cont-row:first-of-type{border-top:0;}
.pl-qw-cont-row .f-mono{font-size:11px;color:var(--text3);flex:0 0 auto;}
.pl-qw-cont-sum{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pl-split-row{display:flex;flex-wrap:wrap;gap:5px;margin:5px 0 0 22px;}
.pl-split-btn{border:1px dashed var(--border2);background:none;color:var(--text3);border-radius:5px;padding:2px 9px;font-size:11px;cursor:pointer;}
.pl-split-btn:hover{border-color:var(--accent);color:var(--accent);}
.pl-cont-ai{margin:6px 0;padding:8px 10px;border:1px solid #9b7be0;background:rgba(124,77,220,.06);border-radius:6px;}
.pl-cont-ai-t{font-size:12px;font-weight:700;color:#6f45c9;margin-bottom:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.pl-cont-ai.done{font-size:12px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.pl-cont-ai.done .pl-qw-mini{margin-left:auto;}
.pl-qw-prog{margin-top:10px;padding:10px 12px;border:1px solid #9b7be0;border-radius:8px;background:rgba(124,77,220,.06);}
.pl-qw-prog-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#6f45c9;margin-bottom:6px;}
.pl-qw-prog-top .f-mono{font-weight:400;color:var(--text3);font-size:11.5px;}
.pl-qw-prog-bar{height:8px;border-radius:999px;background:var(--surface2);border:1px solid var(--border);overflow:hidden;}
.pl-qw-prog-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#9b7be0,#7c4ddc);transition:width .2s linear;}
.pl-qw-prog-hint{font-size:11px;color:var(--text3);margin-top:6px;}
@media (prefers-reduced-motion:reduce){.pl-qw-prog-fill{transition:none;}}
.pl-qw-fail{margin-top:10px;padding:10px 12px;border:1px solid rgba(214,69,69,.5);border-radius:8px;background:rgba(214,69,69,.07);}
.pl-qw-fail-t{font-weight:700;color:var(--red);font-size:13px;}
.pl-qw-fail-msg{font-size:12px;color:var(--text);margin:4px 0 8px;white-space:pre-line;}
.pl-qw-fail-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.pl-cont-ai.failed{border-color:rgba(214,69,69,.5);background:rgba(214,69,69,.05);}
.pl-qw-guide{margin:0 0 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface2);padding:6px 10px;font-size:12px;}
.pl-qw-guide summary{cursor:pointer;font-weight:700;color:var(--text2);}
.pl-qw-guide ul{margin:6px 0 2px;padding-left:18px;line-height:1.7;color:var(--text);}
.pl-qw-guide code{background:var(--surface);border:1px solid var(--border);border-radius:4px;padding:0 4px;font-size:11.5px;}
.pl-qw-err{margin-top:8px;padding:8px 10px;border-radius:6px;background:rgba(214,69,69,.08);border:1px solid rgba(214,69,69,.4);color:var(--red);font-size:12px;}
.pl-qw-banner{margin:0 0 10px;padding:8px 12px;border-radius:8px;border:1px solid #9b7be0;background:rgba(124,77,220,.08);font-size:12px;color:var(--text);}
.pl-qw-banner b{color:#6f45c9;}
.pl-qw-bar{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;margin:0 0 8px;padding:7px 10px;border-radius:6px;font-size:12px;}
.pl-qw-bar.need{background:rgba(240,190,60,.16);border:1px solid rgba(214,160,40,.6);}
.pl-qw-bar.ok{background:var(--green-bg);border:1px solid var(--green);color:var(--text);}
.pl-qw-bar .pl-qw-q{font-weight:700;color:#a8710f;}
.pl-qw-acts{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-left:auto;}
.pl-qw-mini{border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:5px;padding:2px 9px;font-size:11.5px;cursor:pointer;}
.pl-qw-mini.yes{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:700;}
.pl-qw-bar.ok .pl-qw-mini{margin-left:auto;}
.pl-qw-fld{position:relative;display:flex;min-width:0;}
.pl-qw-chip{position:absolute;top:-7px;left:4px;font-size:9px;font-weight:700;line-height:14px;padding:0 5px;border-radius:999px;background:#7c4ddc;color:#fff;pointer-events:none;z-index:1;}
.pl-qw-chip.edited{background:var(--text3);}
.pl-opt{display:flex;align-items:center;gap:7px;margin-top:9px;padding-top:9px;border-top:1px dashed var(--border);font-size:11.5px;color:var(--text3);cursor:pointer;flex-wrap:wrap;}
.pl-opt b{color:var(--accent);font-weight:700;}
.pl-dot{display:inline-block;width:7px;height:7px;border-radius:50%;}
.pl-dot-g{background:var(--green);}
.pl-dot-o{background:var(--yellow);}
.pl-dot-r{background:var(--red);}
.pl-g-monthly-tbl th,.pl-g-monthly-tbl td{padding:8px 9px;font-size:11.5px;}
`;
  const style = document.createElement('style');
  style.id = 'pl-styles';
  style.textContent = css;
  document.head.appendChild(style);
}

// ══════════════════════════════════════════════════════════
// 3-3. 로그 탭 — 필터·검색·아코디언 목록
// ══════════════════════════════════════════════════════════

function _plNormalizeSearch(s) {
  return (s || '').toLowerCase().replace(/[\s\-_.,·/()[\]{}]/g, '');
}
// 공백으로 끊은 각 토큰이 전부 haystack에 있으면 매칭 (AND) — "2026 단비"처럼 여러 조건을 한번에 검색할 수 있게
function _plTokenMatch(hay, rawQuery) {
  const tokens = (rawQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const h = (hay || '').toLowerCase();
  return tokens.every(t => h.includes(t));
}
// log.searchText 는 저장 시 이미 정규화(공백·기호 제거)돼 있으므로, 토큰도 같은 방식으로 정규화해서 비교
function _plTokenMatchNormalized(hayNormalized, rawQuery) {
  const tokens = (rawQuery || '').trim().split(/\s+/).map(_plNormalizeSearch).filter(Boolean);
  if (!tokens.length) return true;
  return tokens.every(t => hayNormalized.includes(t));
}

function _plSellerNames() {
  return [...new Set(SELLER_DATA.map(s => s.company).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
}
function _plProjectNames() {
  const set = new Set();
  SELLER_DATA.forEach(s => (s.brands || []).forEach(b => { if (b.name) set.add(b.name); }));
  DATA.forEach(c => { if (c.content) set.add(c.content); });
  set.add('브랜드 미지정');
  return [...set].sort((a, b) => a.localeCompare(b, 'ko'));
}
function _plMediaNames() {
  return [...new Set(MEDIA_DATA.map(m => m.company).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
}
// {name, isActive} 목록 — 이름만 필요한 옛 호출부와의 호환을 위해 배열 자체에 toString을
// 얹어 "이름만 꺼내 쓰면" 그냥 이름 문자열처럼 동작하게 하지 않고, 호출부에서 .name을 명시
// 쓰도록 바꿨다(2026-09-11, 퇴사자를 드롭다운 맨 끝+"(퇴사자)" 표시로 구분해야 해서 문자열
// 배열로는 부족해짐 — 값(이름)과 화면 표시를 분리해야 필터링은 그대로, 표시만 달라짐).
function _plWriterNames() {
  const byName = new Map();
  USERS.forEach(u => { if (u.name && !byName.has(u.name) && !_isSystemUserName(u.name)) byName.set(u.name, u.isActive !== false); });
  return [...byName.entries()].map(([name, isActive]) => ({ name, isActive }))
    .sort((a, b) => (a.isActive === b.isActive ? 0 : a.isActive ? -1 : 1) || a.name.localeCompare(b.name, 'ko'));
}
// 이름 목록을 "최근에 일지가 작성된 순"으로 정렬 — 필터 콤보에서 자주 찾는 항목이 위로 오도록.
// 일지가 한 번도 없는 이름은 맨 뒤로 밀리되, 그 안에서는 가나다순 유지.
function _plSortByRecentLog(names, fieldFn) {
  const lastDate = {};
  PL_LOGS.forEach(l => {
    const key = fieldFn(l);
    if (key && (!lastDate[key] || l.logDate > lastDate[key])) lastDate[key] = l.logDate;
  });
  return names.slice().sort((a, b) => {
    const da = lastDate[a], db = lastDate[b];
    if (da && db) return db.localeCompare(da);
    if (da) return -1;
    if (db) return 1;
    return a.localeCompare(b, 'ko');
  });
}
function _plSellerNamesRecent()  { return _plSortByRecentLog(_plSellerNames(),  l => l.seller); }
function _plProjectNamesRecent() { return _plSortByRecentLog(_plProjectNames(), l => l.content); }
function _plMediaNamesRecent()   { return _plSortByRecentLog(_plMediaNames(),   l => l.media); }

// 광고주 필터에서 내부업무로 등록한 프로젝트도 같이 찾을 수 있게 — 실제 값(log.seller)은
// 그대로 두고 표시에만 "(내부)" 접미사를 붙인다(2026-09-21, 사용자 요청). 필터에 적용할 때는
// _plStripInternalSuffix로 접미사를 떼고 원래 이름으로 비교해야 한다.
function _plInternalClientNames() {
  const set = new Set();
  PL_LOGS.forEach(l => { if (l.scope === 'internal' && l.seller) set.add(l.seller); });
  (typeof PL_INTERNAL_TASKS !== 'undefined' ? PL_INTERNAL_TASKS : []).forEach(t => { if (t.client) set.add(t.client); });
  return [...set];
}
function _plSellerNamesWithInternal() {
  const internal = _plInternalClientNames().map(n => `${n} (내부)`);
  return [..._plSellerNames(), ...internal].sort((a, b) => a.localeCompare(b, 'ko'));
}
function _plSellerNamesWithInternalRecent() {
  return _plSortByRecentLog(_plSellerNamesWithInternal(), l => (l.scope === 'internal' && l.seller) ? `${l.seller} (내부)` : l.seller);
}
function _plStripInternalSuffix(v) { return (v || '').replace(/\s*\(내부\)$/, ''); }

function plSwitchTab(name) {
  // 히스토리 복원(#projectlog, plTab:'date')이나 직접 호출로 우회 진입하는 것도 막는다.
  if (name === 'date' && !_plCanViewDateTab()) name = 'lognew';
  PL_STATE.tab = name;
  // 탭 버튼을 누르면(지금 그 탭의 상세화면을 보고 있던 중이어도) 항상 그 탭의 목록 초기화면으로
  // 돌아간다 — 광고주/매체/내부업무 전부 동일하게. 상세화면 진입은 plOpenAdvertiserDetail 등
  // 별도 함수가 담당하고 plSwitchTab을 거치지 않으므로, 여기서 무조건 초기화해도 안전하다.
  PL_STATE.advDetailCompany = null;
  PL_STATE.mediaDetailCompany = null;
  PL_STATE.internalDetailClient = null;
  if (name !== 'date') _plInlineEditId = null; // 다른 탭으로 나가면 인라인 수정 상태도 같이 정리
  _plUpdateTabButtons();
  plRenderActiveTab();
  // 현재 스택 맨 위 항목에 탭 정보를 갱신 — 상세 진입 후 뒤로가기 시 이 탭의 목록으로 복원하기 위함 (새 항목을 쌓지는 않음)
  history.replaceState({ screen: 'projectlog', plTab: name }, '', '#projectlog');
}

// onChange: 값이 바뀔 때마다(입력 중 · 목록에서 선택) 호출되는 콜백. 호출부가 자기 화면에 맞는
// 리렌더 함수를 넘겨준다 (이전엔 _plRenderRows()로 고정돼 있어서 H·일자별탭 등 다른 화면에서 쓰면
// 정작 자기 화면은 안 갱신되고 로그탭 DOM만 건드리려던 버그가 있었음).
function _plComboSetup(inputId, listId, sourceFn, onChange) {
  const input = document.getElementById(inputId);
  const list  = document.getElementById(listId);
  if (!input || !list) return;
  const change = typeof onChange === 'function' ? onChange : () => {};
  const render = () => {
    const q = input.value.trim().toLowerCase();
    const items = sourceFn().filter(v => !q || v.toLowerCase().includes(q)); // .combo-list가 자체 스크롤(max-height)이라 개수 제한 불필요
    _plComboNavIndex[listId] = -1;
    if (!items.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
    list.innerHTML = items.map((v, i) => `<div class="combo-item" data-i="${i}">${_escHtml(v)}</div>`).join('');
    list.style.display = 'block';
    // .filter-bar가 overflow-x:auto라, CSS 스펙상 overflow-y도 덩달아 auto로 계산돼 절대위치 드롭다운이
    // 잘려 보인다(모달의 overflow:auto 클리핑과 같은 문제) — position:fixed로 바꿔서 스크롤 상자 밖으로 뺀다.
    _plFloatCombo(input, list);
    list.querySelectorAll('.combo-item').forEach((el, i) => {
      el.addEventListener('mousedown', () => {
        input.value = items[i];
        list.style.display = 'none';
        change();
      });
    });
  };
  input.addEventListener('focus', render);
  input.addEventListener('input', () => { render(); change(); });
  input.addEventListener('keydown', e => _plComboKeyNav(e, listId));
  input.addEventListener('blur', () => setTimeout(() => { list.style.display = 'none'; }, 150));
}

// 일지 탭 작성자 필터 — "나의 일지 > 작성자 모아보기"와 같은 다중 선택 방식이지만, 저건 개인
// 대시보드라 localStorage로 다음에 또 볼 걸 기억해두는 반면, 이건 그때그때 훑어보는 일반 목록
// 필터라 새로고침(또는 메뉴 재진입)하면 리셋되도록 의도적으로 메모리에만 둔다(localStorage 안 씀).
let _plLogWriterFilters = [];
function _plLogRenderWriterChips() {
  const el = document.getElementById('pl-f-writer-chips');
  if (!el) return;
  el.innerHTML = _plLogWriterFilters.map(name =>
    `<span class="tag">${_escHtml(name)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plLogWriterRemove('${_escHtml(name)}')">✕</span></span>`
  ).join('');
}
function _plLogWriterSearchInput(inputEl) {
  const list = document.getElementById('pl-f-writer-list');
  if (!list) return;
  const already = new Set(_plLogWriterFilters);
  const q = (inputEl.value || '').trim().toLowerCase();
  const matched = _plWriterNames().filter(u => !already.has(u.name) && (!q || u.name.toLowerCase().includes(q)));
  _plComboNavIndex['pl-f-writer-list'] = -1;
  if (!matched.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = matched.map(u => `<div class="combo-item" onmousedown="_plLogWriterPick('${_escHtml(u.name)}')">${_escHtml(u.name)}${u.isActive === false ? ' <span style="color:var(--text3);">(퇴사자)</span>' : ''}</div>`).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
// 작성자 필터 칩처럼 콤보 목록 클릭 한 단계 건너서 호출되는 공용 핸들러용 — '일지' 탭 리렌더.
function _plRenderLogOrNew() {
  _plRenderNewRows();
}
function _plLogWriterPick(name) {
  if (!_plLogWriterFilters.includes(name)) _plLogWriterFilters.push(name);
  const input = document.getElementById('pl-f-writer');
  if (input) input.value = '';
  const list = document.getElementById('pl-f-writer-list');
  if (list) list.style.display = 'none';
  _plLogRenderWriterChips();
  _plPage = 1;
  _plRenderLogOrNew();
}
function _plLogWriterRemove(name) {
  _plLogWriterFilters = _plLogWriterFilters.filter(n => n !== name);
  _plLogRenderWriterChips();
  _plPage = 1;
  _plRenderLogOrNew();
}

// opts.ignoreDate — 기간만 빼고 나머지 필터를 적용(맨 위 "이전부터 진행중" 묶음용)
// 검색어가 있으면 기간도 무시한다 — 검색은 원래 전체 일지를 불러온 뒤(_plEnsureFullyLoaded) 화면에서만
// 기간으로 걸러내고 있었는데, 지난 기록을 찾으려면 기간을 일일이 넓혀야 해서(2026-10-22, 사용자 요청).
// opts.ignoreQuery — 검색어만 빼고 적용(이어쓰기 묶어 보기에서 체인의 마지막 기록이 다른 필터에 맞는지 확인용)
function _plGetFiltered(opts) {
  const q      = opts?.ignoreQuery ? '' : (document.getElementById('pl-search')?.value || '');
  const ignoreDate = !!opts?.ignoreDate || !!q.trim();
  const dFrom  = ignoreDate ? '' : (document.getElementById('pl-date-from')?.value || '');
  const dTo    = ignoreDate ? '' : (document.getElementById('pl-date-to')?.value   || '');
  const seller  = _plStripInternalSuffix(document.getElementById('pl-f-seller')?.value.trim()  || '');
  const project = document.getElementById('pl-f-project')?.value.trim() || '';
  const media  = document.getElementById('pl-f-media')?.value.trim()   || '';
  const type   = document.getElementById('pl-f-type')?.value  || '';
  const org    = document.getElementById('pl-f-org')?.value   || '';
  // '일지 NEW' 탭은 진행중 토글 버튼 대신 전체보기/진행중/완료만 드롭다운(<select>)을 쓴다 —
  // 같은 id(pl-f-open)를 두 탭이 공유하므로 요소 종류로 분기한다(2026-09-16, 사용자 요청).
  const openEl = document.getElementById('pl-f-open');
  const openOnly = openEl && openEl.tagName !== 'SELECT' && openEl.classList.contains('pl-toggle-on');
  const doneOnly = openEl && openEl.tagName === 'SELECT' && openEl.value === 'done';
  const openSelVal = openEl && openEl.tagName === 'SELECT' && openEl.value === 'open';
  const { bonbu, team } = _parseOrgFilter(org);

  return PL_LOGS.filter(log => {
    if (!_plTokenMatchNormalized(_plNormalizeSearch(log.searchText || ''), q)) return false;
    if (dFrom && (log.logDate || '') < dFrom) return false;
    if (dTo   && (log.logDate || '') > dTo)   return false;
    if (seller  && log.seller  !== seller)  return false;
    if (project && log.content !== project) return false;
    if (media   && log.media !== media && !(log.refMediaNames || []).includes(media)) return false;
    if (type    && log.logType !== type)    return false;
    if (_plLogWriterFilters.length && !_plLogWriterFilters.includes(log.writer)) return false;
    if ((openOnly || openSelVal) && !_plLogOpen(log)) return false;
    // '완료만' = 진척률 100%인 기록만(2026-11-25) — 예전엔 _plLogOpen 반대(진척률 빈 일지·이어쓰기로 넘어간 중간 기록 포함)라 40%·70%도 보였음
    if (doneOnly && !(log.progress != null && log.progress >= 100)) return false;
    if (bonbu || team) {
      const u = USERS.find(u => u.name === log.writer);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    return true;
  });
}

// 화면 어디든 안 잘리는 말풍선 — 공용 [data-tooltip](style.css)는 ::after가 부모 기준
// position:absolute라, 조상에 overflow:hidden/auto가 있으면 잘리거나(overflow-x:auto가 걸린
// .filter-bar처럼 overflow-y도 강제로 auto가 돼버리는 CSS 스펙 규칙 때문에) 안 보이는 상태로도
// 스크롤 영역에 잡혀 원치 않는 세로 스크롤바가 생기는 문제가 있었다(2026-09-10, 나의 일지 필터바
// 리포트로 발견). body에 직접 붙는 고정 위치 말풍선으로 대체 — 어떤 조상의 overflow와도 무관하다.
let _plFixedTip = null;
function _plShowFixedTip(el, text) {
  _plHideFixedTip();
  if (!text) return;
  // .pl-fixed-tip 스타일은 plInit(프로젝트일지 진입) 때만 주입돼서, KPI처럼 다른 화면에서 먼저 쓰면
  // position:fixed가 없어 말풍선이 화면 맨 아래 왼쪽에 붙어 나왔다(2026-10-19). 띄울 때 확보한다(중복 주입 안 함).
  _plInjectStyles();
  const tip = document.createElement('div');
  tip.className = 'pl-fixed-tip';
  tip.textContent = text;
  document.body.appendChild(tip);
  const r = el.getBoundingClientRect();
  tip.style.left = Math.round(r.left) + 'px';
  tip.style.top = Math.round(r.bottom + 6) + 'px';
  _plFixedTip = tip;
}
function _plHideFixedTip() {
  if (_plFixedTip) { _plFixedTip.remove(); _plFixedTip = null; }
}
function _plHighlight(text, rawQuery) {
  const esc = _escHtml(text || '');
  // 필터(_plTokenMatchNormalized)가 공백으로 끊은 토큰을 AND로 매칭하므로, 하이라이트도 전체 문자열을 통째로
  // 찾지 않고 토큰별로 따로 찾아야 한다 — 안 그러면 "단비 이벤트"처럼 두 단어로 검색했을 때 내용에 "이벤트"만
  // 있어도(공백을 사이에 둔 정확한 문자열이 없으므로) 아무것도 표시되지 않는다.
  const tokens = q => q.trim().split(/\s+/).filter(Boolean);
  const escTokens = tokens(rawQuery || '').map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escTokens.length) return esc;
  try {
    return esc.replace(new RegExp(`(${escTokens.join('|')})`, 'gi'), '<span class="pl-mark">$1</span>');
  } catch (e) { return esc; }
}

// 행 전체가 펼침/접힘 토글 영역이라, 내용을 드래그로 선택(복사)하려다 마우스를 떼는 순간 그 자리에서
// click 이벤트가 그대로 또 발생해 카드가 접혀버리는 문제가 있었다 — 드래그해서 뭔가 선택된 상태로
// 클릭이 끝났으면 그건 "선택하려던 것"으로 보고 토글을 건너뛴다.
function _plToggleRowGuarded(event, id, ctx) {
  const sel = window.getSelection ? String(window.getSelection()) : '';
  if (sel.trim()) return;
  _plToggleRow(id, ctx);
}
function _plToggleRow(id, ctx) {
  if (_plExpanded.has(id)) _plExpanded.delete(id); else _plExpanded.add(id);
  _plRerenderByCtx(ctx);
}
// _plToggleRow와 "+ㄴ 추가" 미니폼(quick-add)이 공통으로 쓰는, ctx별로 맞는 화면만 다시 그리는 디스패처.
function _plRerenderByCtx(ctx) {
  if (ctx === 'gdaily') { _plGRenderDaily(); return; }
  if (ctx === 'mediadaily') { plRenderMediaTab(); return; }
  if (ctx === 'dcamp') { _plRenderInlineCampLog(_plInlineCampId); return; }
  if (ctx === 'camp') { _plRenderCampaignLogModal(_plCampLogCurrentId, _plCampLogLastData, _plCampLogLastIsDeleted, _plCampLogLastNotFound); return; }
  if (ctx === 'date') { _plRenderDateBody(); return; }
  if (ctx === 'mine' || ctx === 'minemention' || ctx === 'minecommented') { _plRenderMineBody(); return; }
  if (ctx === 'internal') { plRenderInternalTab(); return; }
  if (ctx === 'meeting') { _plRenderMeetingRows(); return; }
  // old 일지 탭(ctx==='log') 삭제(2026-09-21) 이후의 안전망 — 매칭되는 ctx가 없으면 지금 쓰는
  // '일지' 탭 렌더러로 대체한다.
  _plRenderNewRows();
}
function _plExpandAll(on, renderFn) {
  if (on) PL_LOGS.forEach(l => _plExpanded.add(l.id));
  else _plExpanded.clear();
  (renderFn || _plRenderNewRows)();
}
function _plGExpandAll(on) {
  if (on) PL_LOGS.forEach(l => _plExpanded.add(l.id));
  else _plExpanded.clear();
  _plGRenderDaily();
}
function _plToggleBtn(id, renderFn) {
  document.getElementById(id)?.classList.toggle('pl-toggle-on');
  _plPage = 1;
  (renderFn || _plRenderNewRows)();
}
function _plGoPageNew(p) { _plPage = p; _plRenderNewRows(); _plFrameToTop(); }

function plResetLogFilter(renderFn) {
  ['pl-search', 'pl-f-seller', 'pl-f-project', 'pl-f-media', 'pl-f-writer'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  // 기간은 비우지 않고 기본값(30일 전 ~ 계속)으로 되돌린다 — 데이트피커로는 종료일을 다시 비울 수 없어서
  // 기본 상태로 돌아가는 방법이 초기화뿐이다(2026-10-23)
  const _r = _plDefaultLogRange();
  const fromEl = document.getElementById('pl-date-from'); if (fromEl) fromEl.value = _r.from;
  const toEl   = document.getElementById('pl-date-to');   if (toEl)   toEl.value   = _r.to;
  const drpLbl = document.getElementById('pl-drp-label');
  if (drpLbl) { drpLbl.textContent = _r.label; delete drpLbl.dataset.searchSaved; }
  const typeEl = document.getElementById('pl-f-type'); if (typeEl) typeEl.value = '';
  const orgEl  = document.getElementById('pl-f-org');  if (orgEl)  orgEl.value  = '';
  const openEl = document.getElementById('pl-f-open');
  if (openEl) { openEl.classList.remove('pl-toggle-on'); openEl.value = ''; }
  _plLogWriterFilters = [];
  _plLogRenderWriterChips();
  _plPage = 1;
  (renderFn || _plRenderNewRows)();
}

// 알림의 "일지 보기 →" 지름길 — "나의 일지" 탭에서 해당 로그를 찾아 펼치고 스크롤한다. 알림을 받는
// 사람은 항상 작성자·멘션 대상 중 하나라(알림 발송 로직 자체가 이 둘에게만 감), 그 로그는
// 100% "나의 일지"의 두 섹션 중 하나에 있다는 게 보장된다 — "일지" 탭(페이지네이션 필요)보다 단순하다.
// 최근 구독 범위보다 오래된 로그일 수 있어 전체를 미리 열어두고(_plEnsureFullyLoaded), 렌더 후 실제로
// 그 행이 DOM에 나타났는지 확인하며 도착할 때까지 짧게 재시도한다(댓글 멘션 목록은 별도 구독이라 로그
// 자체보다 늦게 도착할 수 있어서, PL_LOGS 존재 여부만으로는 부족함).
async function plJumpToLog(logId) {
  if (!logId) return;
  const onScreen = document.getElementById('screen-projectlog')?.classList.contains('active');
  // skipPush=true 필수 — false로 부르면 location.hash 변경이 hashchange 리스너를 다시 트리거해
  // goScreen('projectlog', true)가 한 번 더 실행되고, 그때는 _plPendingTab이 이미 null로 소비돼서
  // 'date' 탭(오늘)으로 덮어써버린다. 다른 화면에 있다가 점프할 때만 재현되던 버그.
  if (!onScreen) { _plPendingTab = 'mine'; goScreen('projectlog', true); }
  else { plSwitchTab('mine'); }
  _plEnsureFullyLoaded();
  const searchEl = document.getElementById('pl-mine-search');
  if (searchEl) searchEl.value = '';
  let tries = 0, viewOpened = false;
  const tryScroll = () => {
    // 휴대폰에선 목록 표가 좁아 펼친 행을 읽기 어렵다 — 슬랙/🔔 바로가기로 오면 읽기 전용 '확인' 창을
    // 바로 띄운다(모바일에선 아래에서 올라오는 시트). 목록 이동·강조는 뒤에서 그대로 진행(2026-11-30).
    if (!viewOpened && window.matchMedia?.('(max-width: 768px)').matches && PL_LOGS.some(l => l.id === logId)) {
      viewOpened = true;
      _plOpenIssueView(logId);
    }
    // 서브탭 하나만 렌더되므로, 로그가 로딩된 뒤에는 그게 속한 쪽(작성/관련·멘션)으로 미리 전환해둬야
    // 엉뚱한 탭을 보고 있다가 못 찾는 일이 없다.
    const log = PL_LOGS.find(l => l.id === logId);
    // 회의록(할 일 담당자는 작성자·참석자가 아닐 수 있어 '나의 일지'에 없음)은 회의록 탭에서 펼쳐 보여줌(2026-12-11)
    if (log && _plIsMeeting(log)) { plMtgGoTo(logId); return; }
    if (log) {
      _plMineSubTab = (log.writerId === currentUser?.id) ? 'written' : 'involved';
      document.getElementById('pl-mine-vt-written')?.classList.toggle('active', _plMineSubTab === 'written');
      document.getElementById('pl-mine-vt-involved')?.classList.toggle('active', _plMineSubTab === 'involved');
    }
    _plExpanded.add(logId);
    // 접기로 대상이 숨었으면 대표 행으로, 다른 페이지에 있으면 그 페이지로 이동시킨다(_plRenderMineBody가 처리).
    _plMineFocusId = logId;
    _plRenderMineBody();
    const rowEl = document.getElementById(`pl-row-${_plMineFocusRep || logId}`);
    if (!rowEl) {
      if (++tries < 15) { setTimeout(tryScroll, 300); }
      else if (!viewOpened) toast('일지를 찾을 수 없습니다(삭제되었을 수 있습니다)', 'err');
      return;
    }
    setTimeout(() => {
      rowEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
      rowEl.classList.add('pl-jump-flash');
      setTimeout(() => rowEl.classList.remove('pl-jump-flash'), 1500);
    }, 60);
  };
  setTimeout(tryScroll, 200);
}

// 페이지가 많을 때(예: 26페이지) 10개씩 그룹으로 나눠 보여준다: <1~10> / <11~20> ... — script.js 캠페인 목록의
// pg-btns(PG_WIN=10, prevPageGroup/nextPageGroup)과 동일한 패턴. ‹/›는 한 페이지가 아니라 그룹 전체를 넘긴다.
function _plPageBtnsHtml(page, totalPages, goFn) {
  if (totalPages <= 1) return '';
  const PG_WIN = 10;
  const curGroup = Math.ceil(page / PG_WIN);
  const totalGroups = Math.ceil(totalPages / PG_WIN);
  const groupStart = (curGroup - 1) * PG_WIN + 1;
  const groupEnd = Math.min(curGroup * PG_WIN, totalPages);
  let mid = '';
  for (let p = groupStart; p <= groupEnd; p++) {
    mid += `<span class="pg-btn${p === page ? ' active' : ''}" onclick="${goFn}(${p})">${p}</span>`;
  }
  const prevBtn = `<span class="pg-btn${curGroup <= 1 ? ' disabled' : ''}"${curGroup > 1 ? ` onclick="${goFn}(${groupStart - 1})"` : ''}>‹</span>`;
  const nextBtn = `<span class="pg-btn${curGroup >= totalGroups ? ' disabled' : ''}"${curGroup < totalGroups ? ` onclick="${goFn}(${groupEnd + 1})"` : ''}>›</span>`;
  return `${prevBtn}${mid}${nextBtn}`;
}
function _plBuildPagination(total, page, totalPages, goFn) {
  const start = total === 0 ? 0 : (page - 1) * PL_PAGE_SIZE + 1;
  const end   = Math.min(page * PL_PAGE_SIZE, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, goFn || '_plGoPage')}</div>`;
}

// 삭제는 수정보다 되돌리기 어려운(연결된 이슈 스레드가 끊기는 등) 액션이라 작성자·관리자로 좁게 유지.
function _plCanDeleteLog(log) {
  return !!(currentUser?.isAdmin || log.writerId === currentUser?.id);
}
// 수정은 팀이 같이 관리하는 기록이라는 전제로 로그인한 사람 전부에게 개방 — 누가 뭘 바꿨는지는
// 삭제와 달리 변경 이력(projectLogHistory)에 필드 단위로 항상 남으니 사고 나면 추적 가능.
function _plCanEditLog(log) {
  return !!currentUser;
}

// 링크 태그는 원본 URL을 그대로 onclick에 박아넣으면 따옴표 포함 시 마크업이 깨질 수 있어,
// logId+인덱스로 찾아서 여는 방식(다른 _pl* 콤보 함수들과 동일 패턴)을 쓴다.
function _plNormalizeLinkUrl(url) {
  url = (url || '').trim();
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : 'https://' + url;
}
function _plOpenDetailLink(logId, li) {
  const log = PL_LOGS.find(x => x.id === logId);
  const url = _plNormalizeLinkUrl(log?.links?.[li]?.url || log?.links?.[li]?.label);
  if (!url) return;
  window.open(url, '_blank', 'noopener');
}
// 경로에 따옴표·백슬래시가 섞여있을 수 있어(공유폴더 UNC 경로) onclick에 그대로 박아넣지 않고
// logId로 찾아서 읽는다 — _plOpenDetailLink와 동일한 이유.
function _plCopyAttachPath(logId) {
  const log = PL_LOGS.find(x => x.id === logId);
  const val = (log?.attachPath || '').trim();
  if (!val) return;
  navigator.clipboard?.writeText(val).then(() => toast('경로를 복사했습니다', 'ok')).catch(() => toast('복사에 실패했습니다', 'err'));
}

// imageCount는 이 필드가 생기기 전에 저장된 과거 로그엔 없다(undefined) — 이미지는 별도 컬렉션이라
// 실제 개수를 알려면 조회가 필요한데, 목록의 모든 항목을 미리 조회하면 느려지므로 개수를 모르는
// 항목만 백그라운드로 조회해 배지를 채워 넣는다. 한 번 조회한 로그는 재조회하지 않는다.
// 같은 로그가 요약줄(pl-imgcnt-)과 펼친 상세박스(pl-detimgcnt-)에 동시에 떠 있을 수 있어 둘 다 갱신한다.
const _plImageCountFetched = new Set();
function _plEnsureImageCountBadge(logId) {
  if (_plImageCountFetched.has(logId)) return;
  _plImageCountFetched.add(logId);
  _plGetLogImages(logId).then(images => {
    const log = PL_LOGS.find(x => x.id === logId);
    if (log) log.imageCount = images.length;
    ['pl-imgcnt-', 'pl-detimgcnt-'].forEach(prefix => {
      const el = document.getElementById(`${prefix}${logId}`);
      if (el) el.textContent = `🖼️${images.length || ''}`;
    });
  });
}
// 상세 박스 본체 — 로그 탭 테이블 행뿐 아니라 일자별 뷰의 인라인 펼침에서도 그대로 재사용한다.
// 두 화면이 서로 다른 UI(모달 vs 펼침)를 쓰면 헷갈린다는 피드백에 따라, 펼쳤을 때 보이는 모습을 통일했다.
// compact=true(일자별 뷰 전용) — 요약·하위기록·이슈/해결 역링크는 접힌 줄에 이미 나와 있어 중복이라 빼고,
// 이미지·링크·수정버튼(.pl-detfoot)과 댓글만 보여준다.
function _plDetailBoxHtml(log, q, compact, readOnly) {
  const links = (log.links || []).map((l, li) => `<span class="tag" style="cursor:pointer;" onclick="event.stopPropagation();_plOpenDetailLink('${log.id}',${li})" title="새 탭에서 열기">🔗 ${_escHtml(l.label || l.url || '')}</span>`).join(' ');
  if (log.hasImages && log.imageCount == null) _plEnsureImageCountBadge(log.id);
  const imgNote = log.hasImages ? `<span id="pl-detimgcnt-${log.id}" class="pl-thumb" style="cursor:zoom-in;" onclick="event.stopPropagation();_plOpenLogImages('${log.id}')" title="첨부 이미지 — 클릭하여 보기">🖼️${log.imageCount || ''}</span>` : '';
  // hover 없이도 어떤 캠페인인지 바로 알 수 있게 "c-2026-0000(매체명 상품명)" 형태로 풀어서 표기.
  const refCampHtml = (log.refCampaignIds || []).map(cid => {
    const c = DATA.find(x => x.id === cid);
    const sub = c ? `(${[c.media, c.product].filter(Boolean).join(' ')})` : '';
    return `<span class="tag pl-ref" style="cursor:pointer;" onclick="event.stopPropagation();openCalPreview(DATA.findIndex(d=>d.id==='${_escHtml(cid)}'))">🔗 ${_escHtml(cid)}${_escHtml(sub)}</span>`;
  }).join(' ');
  const attachParts = [log.attachPath, log.attachName].filter(Boolean).map(_escHtml).join(' / ');
  const attachPathHtml = attachParts
    ? `<span class="tag">📁 ${attachParts}${log.attachPath ? ` <span class="pl-x" style="display:inline;margin-left:2px;" onclick="event.stopPropagation();_plCopyAttachPath('${log.id}')">경로복사</span>` : ''}</span>`
    : '';
  // 공동작업자 — 작성자 외 공동 담당자. 펼친 상세에서도 누가 함께인지 바로 보이게 첨부 트레이 줄에 같이 표시.
  const collabHtml = (log.collaborators || []).length
    ? `<span class="tag">👥 ${(log.collaborators || []).map(c => _escHtml(c.name)).join(', ')}</span>` : '';
  const hasAttach = links || imgNote || refCampHtml || attachPathHtml || collabHtml;
  const color = (PL_TYPE_COLOR[log.logType] || {}).fg || 'var(--border)';
  // 목록의 삭제 버튼은 없애고 수정 모달 안의 삭제 버튼으로 통일 — 수정/삭제 모달 하나로 합쳐서 진입점을 단순화
  // compact(일자별 뷰)는 모달을 열지 않고 그 자리에서 바로 수정 폼으로 바뀌는 인라인 수정을 쓴다.
  const editBtnHtml = readOnly ? '' : `<button class="btn btn-outline btn-sm pl-detfoot-btn" onclick="event.stopPropagation();${compact ? `_plDateStartInlineEdit('${log.id}')` : `plOpenEdit('${log.id}')`}">수정/삭제</button>`;
  // 이어쓰기 버튼 하나로 통합 — 예전엔 "+ 대응 기록"(이슈 전용, 완료 체크박스 있는 수정모달)과
  // "↩ 이어쓰기"(작성모달, 완료 체크박스 없음) 두 개였는데, _plContinueFromLog가 이미 열린 이슈면
  // 알아서 대응 기록 모달로 라우팅해주므로 버튼을 굳이 나눌 이유가 없었다(2026-09-10, 통합안 반영).
  // 이어쓰기는 내가 새 기록을 남기는 것뿐이라 원본 수정 권한과 무관하게 readOnly로 막지 않는다.
  const willOpenResponse = !!_plContinueOpenIssue(log);
  const continueBtnHtml = (_plIsMeeting(log) && log.scope === 'meeting') ? '' : `<button class="btn btn-outline btn-sm pl-detfoot-btn" onclick="event.stopPropagation();plOpenContinueFromLog('${log.id}')">${willOpenResponse ? '💬 대응 작성하기' : '↩ 이어쓰기'}</button>`;
  const detfootHtml = `<div class="pl-detfoot">
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">${imgNote}${links}${refCampHtml}${attachPathHtml}${collabHtml}${!hasAttach ? '<span class="form-hint">첨부 없음</span>' : ''}</div>
      <div style="display:flex;gap:6px;">${continueBtnHtml}${editBtnHtml}</div>
    </div>`;
  const commentsHtml = `<div data-pl-comments-for="${log.id}" onclick="event.stopPropagation();">${_plCommentsHtml(log.id)}</div>`;
  const mtgHtml = _plIsMeeting(log) ? _plMtgDetailExtraHtml(log) : '';
  // 이슈 스레드(threadId, 방사형)와 이어쓰기 체인(continuedFromId, 선형)을 더 이상 구분하지 않고
  // 하나의 시간순 타임라인으로 합쳐서 보여준다(2026-09-10, 통합안 반영 — 순수 이어쓰기만 있는
  // 기록에서 두 섹션에 같은 내용이 중복으로 뜨던 문제도 같이 해소됨).
  // 캠페인에 등록된 기록(scope=campaign)은 이어쓰기/threadId로 명시적으로 안 이어져 있어도 같은
  // campaignId를 공유하면 "관련 기록"에 같이 모아 보여준다 — 캠페인은 원래 짧고 유한한 단위라
  // 이어쓰기를 깜빡했어도 묶어 보여주는 게 안전하다(광고주/프로젝트/매체 단위는 범위가 너무 넓어져서
  // 제외, 2026-09-16 아이데이션). 묶음이 여러 개면(서로 무관한 흐름들) "관련일지 N"으로 동등하게
  // 나열하고, 하나로만 묶이면(지금까지의 이어쓰기/스레드 관계와 동일) 번호 없이 기존처럼 보여준다.
  const relatedHtml = (log.scope === 'campaign' && log.campaignId)
    ? _plCampaignRelatedHtml(log)
    : (() => {
        const relatedNodes = _plRelatedNodes(log);
        return relatedNodes.length ? `<div style="margin-bottom:12px;">
            <div class="form-hint" style="font-weight:700;margin-bottom:6px;">🔗 관련 기록</div>
            <div class="tl">${relatedNodes.map(n => _plThreadNodeHtml(n, log.id)).join('')}</div>
          </div>` : '';
      })();
  if (compact) {
    // 일자별 뷰는 작성자를 카드 어디에도 안 보여주는 유일한 화면이라(수정 모달에서만 확인 가능했음),
    // 펼쳤을 때 이 한 줄로 누가·언제 썼는지 + 수정 모달과 같은 이력 보기를 바로 확인할 수 있게 한다.
    const metaHtml = `<div class="form-hint" style="margin-bottom:8px;">${_escHtml(log.writer || '')} · ${_escHtml(log.bonbu || '')} ${_escHtml(log.dept || '')} · <span class="f-mono">${_escHtml(log.logDate || '')}${log.createdAt ? ' ' + _plFmtHHMM(log.createdAt) : ''}</span>
      <span class="pl-x" style="margin-left:6px;" onclick="event.stopPropagation();plOpenHistoryModal('${log.id}')">이력 보기</span>
    </div>`;
    return `<div class="pl-detbox" style="border-left-color:${color};">${metaHtml}${mtgHtml}${relatedHtml}${detfootHtml}${commentsHtml}</div>`;
  }
  // 요약(summary)·하위기록(subRows)은 목록 행(_plRenderLogRowNew)의 <td>에 이미 그대로 보이므로
  // (접힌 상태에서도 다 보이게 만든 subLinesHtml), 펼침 상세박스에서는 반복해서 보여주지 않는다
  // — 여기서만 볼 수 있는 것(스레드/이어쓰기 링크·첨부·댓글)만 남긴다(2026-08-28, 사용자 지적).
  return `<div class="pl-detbox" style="border-left-color:${color};">
    ${mtgHtml}
    ${relatedHtml}
    ${detfootHtml}
    ${commentsHtml}
  </div>`;
}
// 같은 캠페인(campaignId)에 걸린 기록들을 이어쓰기/threadId로 실제 연결된 것끼리만 묶어(연결
// 안 된 건 각자 1건짜리 묶음) 그룹 목록을 만든다 — 그래프 연결요소 찾기(BFS)와 동일한 방식.
// 그룹 순서는 각 그룹의 첫 기록 시각순.
function _plCampaignLogGroups(campaignId) {
  const logs = PL_LOGS.filter(l => l.campaignId === campaignId);
  const byId = new Map(logs.map(l => [l.id, l]));
  const adj = new Map(logs.map(l => [l.id, []]));
  logs.forEach(l => {
    if (l.continuedFromId && byId.has(l.continuedFromId)) {
      adj.get(l.id).push(l.continuedFromId);
      adj.get(l.continuedFromId).push(l.id);
    }
    if (l.threadId && byId.has(l.threadId)) {
      adj.get(l.id).push(l.threadId);
      adj.get(l.threadId).push(l.id);
    }
  });
  const seen = new Set();
  const groups = [];
  logs.forEach(l => {
    if (seen.has(l.id)) return;
    const stack = [l.id], comp = [];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      comp.push(byId.get(id));
      (adj.get(id) || []).forEach(n => { if (!seen.has(n)) stack.push(n); });
    }
    comp.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    groups.push(comp);
  });
  groups.sort((a, b) => (a[0].createdAt || '').localeCompare(b[0].createdAt || ''));
  return groups;
}
// 캠페인 로그의 "관련 기록" — 묶음이 1개뿐이면(전부 서로 연결된 경우) 기존과 똑같이 번호 없이
// 보여주고, 묶음이 여러 개면(서로 무관한 흐름들이 같은 캠페인에 섞여 있는 경우) "관련일지 N"으로
// 동등하게 나열한다 — 어느 게 "진짜 흐름"이고 어느 게 "참고용"인지 우열을 매기지 않는다
// (2026-09-16, 사용자 요청).
function _plCampaignRelatedHtml(log) {
  const groups = _plCampaignLogGroups(log.campaignId);
  if (groups.length <= 1) {
    const nodes = groups[0] || [];
    if (nodes.length <= 1) return '';
    return `<div style="margin-bottom:12px;">
      <div class="form-hint" style="font-weight:700;margin-bottom:6px;">🔗 관련 기록</div>
      <div class="tl">${nodes.map(n => _plThreadNodeHtml(n, log.id)).join('')}</div>
    </div>`;
  }
  return `<div style="margin-bottom:12px;">
    <div class="form-hint" style="font-weight:700;margin-bottom:6px;">🔗 관련 기록</div>
    ${groups.map((g, gi) => `
      <div class="pl-relgroup">
        <div class="pl-relgroup-label">관련일지 ${gi + 1} <span class="pl-relgroup-count">· ${g.length}건</span></div>
        <div class="tl">${g.map(n => _plThreadNodeHtml(n, log.id)).join('')}</div>
      </div>`).join('')}
  </div>`;
}
// 관련 기록 노드 목록 — threadId 관계(과거 대응/해결 데이터, 방사형)와 continuedFromId 체인(이어쓰기,
// 선형)을 구분하지 않고 하나로 합친다. threadId 관계가 없으면 그냥 이 로그의 이어쓰기 체인 그대로,
// 있으면 이슈+대응/해결 전부에 각자의 이어쓰기 체인까지 따라가 합친 뒤 시간순으로 정렬한다.
function _plRelatedNodes(log) {
  const origin = log.threadId ? PL_LOGS.find(l => l.id === log.threadId) : log;
  if (!origin) return _plContinueChainNodes(log);
  const children = PL_LOGS.filter(l => l.threadId === origin.id).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  const base = [origin, ...children];
  if (base.length <= 1) return _plContinueChainNodes(log);
  const nodeIds = new Set(base.map(n => n.id));
  const extra = [];
  base.forEach(n => {
    _plContinueChainNodes(n).forEach(c => {
      if (!nodeIds.has(c.id)) { nodeIds.add(c.id); extra.push(c); }
    });
  });
  const nodes = [...base, ...extra].sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  return nodes.length > 1 ? nodes : [];
}
// 이어쓰기 체인 노드 목록 — continuedFromId를 따라 맨 처음 기록까지 거슬러 올라간 뒤, 거기서부터
// 이어진 모든 기록을 시간순으로 모은다(예전엔 앞뒤 한 칸씩만 보여줬는데, 전체 흐름을 한 번에 보여주도록
// 확장). 실수로 같은 기록에서 두 번 이어쓴 경우(가지가 갈라짐)도 전부 포함한다.
function _plContinueChainNodes(log) {
  let head = log;
  const seen = new Set();
  while (head.continuedFromId && !seen.has(head.id)) {
    seen.add(head.id);
    const prev = PL_LOGS.find(l => l.id === head.continuedFromId);
    if (!prev) { _plEnsureLogLoaded(head.continuedFromId); break; }
    head = prev;
  }
  const chain = [head];
  const chainIds = new Set([head.id]);
  let frontier = [head];
  while (frontier.length) {
    const nextFrontier = [];
    frontier.forEach(node => {
      PL_LOGS.filter(l => l.continuedFromId === node.id).forEach(n => {
        if (!chainIds.has(n.id)) { chainIds.add(n.id); chain.push(n); nextFrontier.push(n); }
      });
    });
    frontier = nextFrontier;
  }
  chain.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  return chain.length > 1 ? chain : [];
}
// 스레드/체인 공용 노드 렌더러 — 체크(✓)는 "이 기록"(펼친 카드 자신) 전용, 그 외는 색으로만
// 구분한다(파란 채움=최신/진행중, 초록 채움=완료, 빈 회색=지나간 단계). 자기 자신이 아닌 노드는
// 클릭하면 _plOpenIssueView로 그 기록의 내용을 바로 확인할 수 있다(2026-09-10, 미리보기로 확정).
function _plThreadNodeHtml(n, selfId) {
  const self = n.id === selfId;
  const cls = ['tl-node'];
  if (self) cls.push('is-self');
  if (_plLogOpen(n)) cls.push('is-open');
  if (n.progress != null && n.progress >= 100) cls.push('is-done');
  const dateShort = _escHtml((n.logDate || '').slice(2).replace(/-/g, '.'));
  const progHtml = n.progress != null ? `<span class="tl-prog">${n.progress}%</span>` : '';
  const subHtml = (n.detail || []).filter(d => (d.text || '').trim()).map(d =>
    `<div class="tl-sub"><span class="tl-sub-l">ㄴ${d.label ? ' ' + _escHtml(d.label) : ''}</span><span style="white-space:pre-line;">${_escHtml(d.text)}</span></div>`
  ).join('');
  // 관련 기록 타임라인은 자기 자신(self) 카드만 클릭해도 내용을 그대로 볼 수 있고, 나머지는
  // 클릭해야 _plOpenIssueView로 그 기록의 상세(첨부·댓글)를 볼 수 있어서, 굳이 안 눌러봐도 "이 기록에
  // 첨부/댓글이 있다"는 것만 미리 알 수 있게 작은 표시를 붙인다(2026-09-23, 사용자 리포트 — 타임라인
  // 카드만 봐서는 댓글이 달려있는지 전혀 알 수 없었음).
  const attachGlyphsN = (n.hasImages ? '🖼️' : '') + ((n.links && n.links.length) ? '🔗' : '') + ((n.attachPath || n.attachName) ? '📁' : '');
  const attachHtmlN = attachGlyphsN ? ` <span class="form-hint" title="첨부 있음">${attachGlyphsN}</span>` : '';
  const cmtBadgeHtmlN = ` <span id="pl-cmt-badge-${n.id}">${_plCommentBadgeHtml(n.id)}</span>`;
  const clickAttr = self ? '' : ` style="cursor:pointer;" onclick="event.stopPropagation();_plOpenIssueView('${n.id}')"`;
  return `<div class="${cls.join(' ')}">
    <div class="tl-dot">${self ? '✓' : ''}</div>
    <div class="tl-card"${clickAttr}>
      <div class="tl-top"><span class="tl-date">${dateShort}</span><span class="badge pl-lg-${n.logType}">${_escHtml(_plTypeLabel(n.logType))}</span>${progHtml}<span class="tl-writer">${_escHtml(n.writer || '')}</span>${attachHtmlN}${cmtBadgeHtmlN}</div>
      <div class="tl-text">${_escHtml(n.summary || '')}</div>${subHtml}
    </div>
  </div>`;
}
function _plRenderDetailRow(log, colspan, q) {
  colspan = colspan || 10;
  return `<tr class="pl-lg-det"><td colspan="${colspan}">${_plDetailBoxHtml(log, q)}</td></tr>`;
}
// 대응/해결 기록에서 원본 이슈를 "확인"만 하고 싶을 때 수정 모달(작성 폼)을 여는 대신 쓰는 읽기 전용
// 요약 모달 — 이슈 원문 + 그 이슈에 달린 모든 대응/해결 타임라인(_plDetailBoxHtml의 🔗 관련 기록 섹션)을
// 한 화면에서 보여준다. 실제로 손대야 하면 하단 "이슈 수정" 버튼으로 수정 모달로 넘어간다.
// 이슈 자신뿐 아니라 그 밑에 달린 대응/해결 기록을 "확인"만 할 때도 재사용 — 로그 종류에 따라
// 제목만 다르게 표시하고(이슈/대응/해결), 나머지(읽기 전용 상세박스+수정 버튼)는 동일하게 동작한다.
function _plOpenIssueView(logId) {
  const log = PL_LOGS.find(l => l.id === logId);
  if (!log) return;
  if (!document.getElementById('pl-modal-issueview')) _plBuildIssueViewModalShell();
  const typeLabel = log.threadId ? (log.isResolution ? '해결' : '대응') : (log.logType || '이슈');
  const titleEl = document.getElementById('pl-iv-title');
  if (titleEl) titleEl.textContent = `🔍 ${typeLabel} 확인`;
  // _plDetailBoxHtml은 목록 행(_plRenderLogRowNew)의 <td>에 이미 요약·하위기록이 보인다고 전제하고
  // 그 둘을 일부러 빼고 스레드/이어쓰기 링크·첨부·댓글만 그린다 — 근데 이 "보기" 모달은 행 없이
  // 단독으로 뜨는 화면이라, 그대로 쓰면 정작 그 기록의 내용은 하나도 안 보이고 이어쓰기 링크 같은
  // 부가 정보만 보였다(2026-09-09, 사용자 리포트: "보기"를 눌렀는데 내용 대신 "이어서 쓴 기록"만
  // 나옴). 여기서만 요약+하위기록(ㄴ 추가)을 직접 그려서 앞에 붙인다.
  const ivSubLinesHtml = (log.detail || []).filter(d => (d.text || '').trim()).map(d =>
    `<div style="font-size:12.5px;color:var(--text2);padding:2px 0;display:flex;gap:4px;">
      <span style="flex-shrink:0;"><span style="color:var(--text3);">ㄴ</span>${d.label ? ` <b>${_escHtml(d.label)}</b>` : ''}</span>
      <span style="white-space:pre-line;">${_escHtml(d.text)}</span>
    </div>`
  ).join('');
  const ivProgHtml = log.progress != null ? ` <span class="f-mono" style="font-size:11px;color:var(--text2);">· 진척률 ${log.progress}%</span>` : '';
  // 대상(광고주/프로젝트/캠페인/매체) 라인 — 목록 행과 같은 공용 _plLogCellParts로 그려 일관성 유지.
  // 단독 모달이라 목록처럼 행에 대상이 안 보여서, 어느 대상의 기록인지 상단에 같이 보여준다(2026-11-04, 사용자 요청).
  const { sellerCell, projCell, campCell, mediaCell } = _plLogCellParts(log);
  const ivMetaHtml = `<div class="pl-lgnew-meta" style="margin-bottom:6px;">
    <span class="pl-lgnew-mi">${sellerCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${projCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${campCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${mediaCell}</span>
  </div>`;
  const ivContentHtml = `<div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border);">
    ${ivMetaHtml}
    <div style="font-size:13.5px;font-weight:600;margin-bottom:5px;"><span class="badge pl-lg-${log.logType}" style="margin-right:4px;vertical-align:middle;">${_escHtml(log.logType || '')}</span>${log.important ? '<span class="pl-star">★</span> ' : ''}${_escHtml(log.summary || '')}${ivProgHtml}</div>
    ${ivSubLinesHtml}
  </div>`;
  document.getElementById('pl-iv-body').innerHTML = ivContentHtml + _plDetailBoxHtml(log, '', false, true);
  const editBtn = document.getElementById('pl-iv-editbtn');
  if (editBtn) editBtn.onclick = () => { closeModal('pl-modal-issueview'); plOpenEdit(logId); };
  openModal('pl-modal-issueview');
}
function _plBuildIssueViewModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-issueview';
  overlay.innerHTML = `
    <div class="modal" style="width:640px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title" id="pl-iv-title">🔍 이슈 확인</span>
        <button class="modal-close" onclick="closeModal('pl-modal-issueview')">✕</button>
      </div>
      <div class="modal-body" style="background:var(--bg);max-height:70vh;overflow-y:auto;" id="pl-iv-body"></div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="pl-iv-editbtn">✎ 수정</button>
        <button class="btn btn-primary" onclick="closeModal('pl-modal-issueview')">닫기</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}


// ── 댓글 UI (로그 아코디언 공통 — 로그탭·G·D 전부 공유) ──
// "@이름"으로 등장하는 부분을 강조 표시 — 긴 이름부터 매칭해야 짧은 이름이 긴 이름의 일부를 잘못 잡아채지 않는다.
function _plHighlightMentions(text) {
  let html = _escHtml(text || '');
  const names = [...new Set(USERS.map(u => u.name).filter(Boolean))].sort((a, b) => b.length - a.length);
  names.forEach(name => {
    const marker = '@' + _escHtml(name);
    if (html.includes(marker)) html = html.split(marker).join(`<span style="color:var(--accent);font-weight:700;">${marker}</span>`);
  });
  return html;
}
// 댓글 텍스트에서 "@이름"을 실제 USERS와 대조해 멘션 대상을 뽑는다 — 드롭다운으로 골랐든 직접 타이핑했든
// 결과는 마지막 텍스트 하나로 판단하므로(별도 상태를 안 두므로) 수정/삭제해도 항상 최신 텍스트와 일치한다.
function _plParseMentions(text) {
  const names = [...new Set(USERS.map(u => u.name).filter(Boolean))].sort((a, b) => b.length - a.length);
  let remaining = text || '';
  const found = [];
  const seen = new Set();
  names.forEach(name => {
    const marker = '@' + name;
    if (remaining.includes(marker)) {
      const u = USERS.find(x => x.name === name);
      if (u && !seen.has(u.id)) { seen.add(u.id); found.push({ id: u.id, name }); }
      remaining = remaining.split(marker).join('');
    }
  });
  return found;
}
// 멘션 검색 결과 정렬 — 사용자관리 목록(_renderUserMgmtList, script.js)과 동일하게
// 직급 → 본부 → 팀 → 이름(가나다) 순으로 맞춘다.
function _plCompareUsersOrg(a, b) {
  const bonbuIdx = u => { const i = ORG_STRUCTURE.findIndex(o => o.bonbu === u.bonbu); return i < 0 ? 99 : i; };
  const deptIdx = u => { const o = ORG_STRUCTURE.find(o => o.bonbu === u.bonbu); if (!o) return 99; const i = o.teams.indexOf(u.dept); return i < 0 ? 99 : i; };
  const rankIdx = u => RANK_LEVEL[u.rank || '일반'] ?? 99;
  return rankIdx(a) - rankIdx(b) || bonbuIdx(a) - bonbuIdx(b) || deptIdx(a) - deptIdx(b) || (a.name || '').localeCompare(b.name || '', 'ko');
}
// 댓글 입력창의 "@" 멘션 자동완성 — 검색 콤보와 같은 언어(combo-list)를 재사용
function _plCommentMentionInput(logId, inputEl) {
  const listId = `pl-cm-mention-list-${logId}`;
  const list = document.getElementById(listId);
  if (!list) return;
  const pos = inputEl.selectionStart;
  const m = inputEl.value.slice(0, pos).match(/@([^\s@]*)$/);
  _plComboNavIndex[listId] = -1;
  if (!m) { list.style.display = 'none'; return; }
  const q = m[1].toLowerCase();
  // 퇴사자는 멘션해봤자 알림도 안 가고 로그인도 못 하니 목록에서 뺀다(2026-09-11, 사용자 요청).
  const matched = USERS.filter(u => u.name && u.isActive !== false && u.name.toLowerCase().includes(q)).sort(_plCompareUsersOrg);
  if (!matched.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = matched.map(u => `<div class="combo-item" onmousedown="_plCommentMentionPick('${logId}','${u.id}')">${_escHtml(u.name)}</div>`).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
function _plCommentMentionPick(logId, userId) {
  const input = document.getElementById(`pl-cm-in-${logId}`);
  const list = document.getElementById(`pl-cm-mention-list-${logId}`);
  const u = USERS.find(x => x.id === userId);
  if (!input || !u) return;
  const pos = input.selectionStart;
  const val = input.value;
  const m = val.slice(0, pos).match(/@([^\s@]*)$/);
  if (!m) return;
  const inserted = `@${u.name} `;
  input.value = val.slice(0, m.index) + inserted + val.slice(pos);
  const newPos = m.index + inserted.length;
  input.focus();
  input.setSelectionRange(newPos, newPos);
  if (list) list.style.display = 'none';
}
function _plCommentsHtml(logId) {
  const comments = PL_COMMENTS.filter(c => c.logId === logId).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  const rows = comments.map(c => {
    const canDel = !!(currentUser?.isAdmin || c.writerId === currentUser?.id);
    const when = _plFmtDateTimeLocal(c.createdAt);
    if (canDel && _plCommentEditing.has(c.id)) {
      // 등록 입력창과 같이 textarea — Enter 저장, Shift+Enter 줄바꿈(한 줄 input이라 줄바꿈이 안 됐음, 2026-10-20)
      return `<div style="display:flex;gap:6px;align-items:flex-start;padding:4px 0;font-size:12px;">
        <textarea class="pl-mini" id="pl-cm-edit-${c.id}" maxlength="500" rows="1"
          style="flex:1;resize:vertical;font-family:inherit;line-height:1.4;overflow:hidden;"
          oninput="_plAutoGrowTextarea(this)"
          onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();event.stopPropagation();plSaveCommentEdit('${c.id}');}else if(event.key==='Escape'){event.stopPropagation();_plCommentCancelEdit('${c.id}');}">${_escHtml(c.content)}</textarea>
        <span class="pl-x" onclick="plSaveCommentEdit('${c.id}')">[저장]</span>
        <span class="pl-x" onclick="plDeleteComment('${c.id}')">[삭제]</span>
      </div>`;
    }
    // 남의 댓글에만 "↪ 답글달기"를 보여준다 — 내 댓글엔 굳이 필요 없고(수정/삭제만), 눌리면 입력창에
    // "@작성자 "를 채워서 그대로 멘션으로 이어지게 한다. 내용 바로 뒤에 붙여서 어느 댓글에 다는
    // 답글인지 한눈에 이어지게 한다 — 수정/삭제(행 맨 끝)와는 다른 위치(2026-09-11, 사용자 요청).
    const isOthers = c.writerId !== currentUser?.id;
    const replyHtml = isOthers ? ` <span class="pl-x" style="padding-left:10px;" onclick="_plCommentReply('${logId}','${_escHtml(c.writer || '').replace(/'/g, "&#39;")}')">[↪ 답글달기]</span>` : '';
    return `<div style="display:flex;gap:8px;align-items:baseline;padding:4px 0;font-size:12px;">
      <span style="font-weight:700;color:var(--text2);white-space:nowrap;">${_escHtml(c.writer || '')}</span>
      <span class="form-hint f-mono" style="white-space:nowrap;">${_escHtml(when)}</span>
      <span style="flex:1;white-space:pre-wrap;word-break:break-word;">${_plHighlightMentions(c.content)}${replyHtml}</span>
      ${canDel ? `<span class="pl-x" onclick="_plCommentToggleEdit('${c.id}')">수정/삭제</span>` : ''}
    </div>`;
  }).join('');
  return `<div style="border-top:1px dashed var(--border);margin-top:9px;padding-top:8px;max-width:960px;">
    <div class="form-hint" style="font-weight:700;margin-bottom:4px;">💬 댓글 ${comments.length}</div>
    ${rows}
    <div style="display:flex;gap:6px;margin-top:6px;">
      <div class="combo-wrap" style="flex:1;">
        <textarea class="pl-mini" id="pl-cm-in-${logId}" placeholder="댓글을 입력하세요 (@이름으로 멘션)" maxlength="500" rows="1"
          style="width:100%;resize:vertical;font-family:inherit;line-height:1.4;overflow:hidden;"
          oninput="_plCommentMentionInput('${logId}',this);_plAutoGrowTextarea(this)"
          onkeydown="if(_plComboKeyNav(event,'pl-cm-mention-list-${logId}'))return;if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();plAddComment('${logId}');}"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-cm-mention-list-${logId}');if(l)l.style.display='none';},150)"></textarea>
        <div class="combo-list" id="pl-cm-mention-list-${logId}" style="display:none;"></div>
        <div style="font-size:10.5px;color:var(--text3);margin-top:2px;">Enter로 등록 · <span style="color:var(--red);">Shift+Enter로 줄바꿈</span></div>
      </div>
      <button class="btn btn-outline btn-sm" style="flex-shrink:0;" onclick="plAddComment('${logId}')">등록</button>
    </div>
  </div>`;
}
// "답글 달기" — 댓글 입력창에 "@작성자 "를 채워 바로 멘션으로 이어지게 한다. 이미 같은 멘션이
// 앞에 있으면 중복으로 덧붙이지 않는다(같은 댓글에 여러 번 눌러도 한 번만 붙게).
function _plCommentReply(logId, writerName) {
  const input = document.getElementById(`pl-cm-in-${logId}`);
  if (!input || !writerName) return;
  const marker = '@' + writerName + ' ';
  if (!input.value.startsWith(marker)) input.value = marker + input.value;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}
// 알림 본문에 쓸 "대상" 표기 — 광고주/프로젝트, 매체, 내부업무 등 scope별로 자연스럽게
function _plNotifySubject(log) {
  if (log.scope === 'project' && log.content) return `${log.seller || ''} / ${log.content}`;
  if (log.scope === 'campaign') return `${log.seller || ''} / ${log.content || '브랜드 미지정'} / ${log.campaignId || ''}`;
  return log.seller || log.media || '';
}

async function plAddComment(logId) {
  const input = document.getElementById(`pl-cm-in-${logId}`);
  if (!input) return;
  const content = input.value.trim();
  if (!content) return;
  if (content.length > 500) { toast('댓글은 500자까지 입력할 수 있습니다', 'err'); return; }
  try {
    const mentions = _plParseMentions(content);
    const ref = _plDb('projectLogComments').doc();
    await ref.set({ id: ref.id, logId, writer: currentUser?.name || '', writerId: currentUser?.id || '', content, mentions, createdAt: new Date().toISOString() });
    input.value = '';
    input.style.height = ''; // textarea로 바뀌면서 여러 줄로 늘어나있던 높이를 초기 1줄로 되돌림
    const mentionListEl = document.getElementById(`pl-cm-mention-list-${logId}`);
    if (mentionListEl) mentionListEl.style.display = 'none';
    const log = PL_LOGS.find(l => l.id === logId);
    const notified = new Set([currentUser?.id]);
    // 알림 ① 댓글 — 로그 작성자 본인 댓글이 아닐 때만
    if (log && log.writerId && !notified.has(log.writerId)) {
      const subject = _plNotifySubject(log);
      _fbSaveNotification(log.writerId, 'pl_comment', `${currentUser?.name || ''}님이 "${subject}" 일지에 댓글을 남겼습니다: ${content}`, { logId, actorName: currentUser?.name });
      notified.add(log.writerId);
    }
    // 알림 ⑤ 멘션 — 댓글 알림을 이미 받은 사람(작성자·본인)에게는 중복 발송하지 않음
    mentions.filter(m => !notified.has(m.id)).forEach(m => {
      const subject = log ? _plNotifySubject(log) : '';
      _fbSaveNotification(m.id, 'pl_mention', `${currentUser?.name || ''}님이 "${subject}" 일지 댓글에서 회원님을 멘션했습니다: ${content}`, { logId, actorName: currentUser?.name });
      notified.add(m.id);
    });
  } catch (e) {
    console.error('[projectlog] 댓글 등록 실패', e);
    toast('댓글 등록 중 오류가 발생했습니다', 'err');
  }
}
// 댓글 하나가 속한 로그의 댓글 영역만 다시 그린다 — 목록 전체를 다시 그리면 다른 곳에서
// 타이핑 중이던 내용이 날아가므로(_plRerenderOpenComments 주석과 동일한 이유).
function _plCommentReRender(commentId) {
  const c = PL_COMMENTS.find(x => x.id === commentId);
  if (!c) return;
  const el = document.querySelector(`[data-pl-comments-for="${c.logId}"]`);
  if (el) el.innerHTML = _plCommentsHtml(c.logId);
}
function _plCommentToggleEdit(commentId) {
  _plCommentEditing.add(commentId);
  _plCommentReRender(commentId);
  setTimeout(() => {
    const inp = document.getElementById(`pl-cm-edit-${commentId}`);
    if (inp) { _plAutoGrowTextarea(inp); inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
  }, 0);
}
function _plCommentCancelEdit(commentId) {
  _plCommentEditing.delete(commentId);
  _plCommentReRender(commentId);
}
async function plSaveCommentEdit(commentId) {
  const input = document.getElementById(`pl-cm-edit-${commentId}`);
  // 원래 조용히 return만 하고 끝나서 실패해도 아무 표시가 안 됐음 — 인풋을 못 찾는 상황이면
  // 콘솔에라도 남겨서 다음에 똑같은 문제가 생기면 바로 원인을 알 수 있게 한다(2026-09-01).
  if (!input) { console.error('[projectlog] 댓글 수정 입력창을 찾을 수 없음', commentId); toast('수정창을 찾을 수 없습니다. 다시 시도해주세요', 'err'); return; }
  const content = input.value.trim();
  if (!content) { toast('내용을 입력해주세요', 'err'); return; }
  if (content.length > 500) { toast('댓글은 500자까지 입력할 수 있습니다', 'err'); return; }
  try {
    const mentions = _plParseMentions(content);
    await _plDb('projectLogComments').doc(commentId).update({ content, mentions });
  } catch (e) {
    console.error('[projectlog] 댓글 수정 실패', e);
    toast('수정 중 오류가 발생했습니다', 'err');
    return;
  }
  // onSnapshot 재렌더링 타이밍에 기대지 않고 여기서 직접 편집모드를 끝내고 다시 그린다 —
  // 로컬 캐시 echo가 이 지점보다 먼저 도착하면 그때는 아직 _plCommentEditing에 commentId가
  // 남아있어 "편집모드 그대로, 내용만 저장된 값"으로 다시 그려지고 그 뒤로 아무도 다시 안 그려서
  // 저장은 됐는데 화면은 편집모드에 멈춰있는 것처럼 보이는 경쟁 상태가 있었다(2026-09-01).
  _plCommentEditing.delete(commentId);
  _plCommentReRender(commentId);
}
async function plDeleteComment(commentId) {
  const c = PL_COMMENTS.find(x => x.id === commentId);
  if (!c) return;
  if (!(currentUser?.isAdmin || c.writerId === currentUser?.id)) { toast('삭제 권한이 없습니다', 'err'); return; }
  if (!confirm('이 댓글을 삭제하시겠습니까?')) return;
  try {
    await _plDb('projectLogComments').doc(commentId).delete();
    _plCommentEditing.delete(commentId);
  } catch (e) {
    console.error('[projectlog] 댓글 삭제 실패', e);
    toast('삭제 중 오류가 발생했습니다', 'err');
  }
}

// 이 캠페인에 걸린 일지 전부 — 직접 등록(campaignId)뿐 아니라 참조 태그(refCampaignIds)로만 걸린
// 것도 포함한다. "기록 유무" 필터·정렬·카운트가 참조만 있는 캠페인을 "기록없음"으로 잘못 보여주면
// 캠페인 상세 로그 모달(참조로 걸린 일지 섹션)과 어긋나므로, 캠페인 목록 탭도 이 기준을 같이 쓴다.
function _plCampaignLogsAll(campaignId) {
  return PL_LOGS.filter(l => l.campaignId === campaignId || (l.refCampaignIds || []).includes(campaignId));
}

// 참조 캠페인 배지 — 목록/상세 어디서든 "이 로그가 이 캠페인들에도 참조로 걸려있다"를 짧게 보여주고,
// 마우스를 올리면 어떤 캠페인인지 풀네임(id+매체+상품)으로 확인 가능. 네이티브 title 대신 이 코드베이스의
// 공용 말풍선(style.css의 [data-tooltip])을 쓴다 — title은 브라우저에 따라 안 뜨는 경우가 있었음.
function _plRefCampBadgeHtml(log) {
  const ids = log.refCampaignIds || [];
  if (!ids.length) return '';
  const tip = ids.map(id => {
    const c = DATA.find(x => x.id === id);
    return c ? `${id} (${[c.media, c.product].filter(Boolean).join(' ')})` : id;
  }).join(', ');
  return ` <span class="tag pl-ref" style="cursor:default;" data-tooltip="참조 캠페인: ${_escHtml(tip)}">🔗${ids.length}</span>`;
}
// "이어쓰기" 체인 힌트 배지 — 표·일자별 뷰의 접힌 행에서는 계단식으로 그리지 않고(정렬·필터가
// 걸리면 체인끼리 인접하지 않을 수 있어서) 존재만 짧게 알려준다. 실제 이전/다음 기록 링크는
// 펼쳤을 때 _plDetailBoxHtml 안에서 확인한다.
function _plContinueChainBadgeHtml(log) {
  const hasPrev = !!log.continuedFromId;
  const hasNext = PL_LOGS.some(l => l.continuedFromId === log.id);
  if (!hasPrev && !hasNext) return '';
  const tip = hasPrev && hasNext ? '이어쓰기 체인의 일부 — 펼치면 이전·다음 기록 링크가 보입니다'
    : hasPrev ? '이어쓰기 체인의 일부 — 펼치면 이전 기록 링크가 보입니다'
    : '이어쓰기 체인의 일부 — 펼치면 다음 기록 링크가 보입니다';
  return ` <span class="tag pl-ref" style="cursor:default;" data-tooltip="${_escHtml(tip)}">↩</span>`;
}
// 참조 캠페인들의 매체로 "매체" 표기를 판단한다(직접 입력한 매체가 없을 때만 호출됨) — 전부 같은
// 매체면 그 이름 하나로, 서로 다르면 하나로 대표할 수 없으니 매체명을 다 나열해서 보여준다. 일지 view
// 표의 매체 칸(_plRefCampMediaCellHtml)과 일자별 뷰의 매체 태그(_plDateItemHtml)가 이 판단을 공유한다.
function _plResolveRefMedia(log) {
  const ids = log.refCampaignIds || [];
  if (!ids.length) return null;
  const medias = [...new Set(ids.map(id => DATA.find(c => c.id === id)?.media).filter(Boolean))];
  if (!medias.length) return null;
  return {
    name: medias.join('·'),
    tooltip: medias.length === 1 ? `참조 캠페인 ${ids.length}건에서 판단` : '참조 캠페인마다 매체가 달라 전부 표시',
  };
}
function _plRefCampMediaCellHtml(log) {
  const r = _plResolveRefMedia(log);
  return r ? `<span class="tag pl-media" data-tooltip="${_escHtml(r.tooltip)}">${_escHtml(r.name)}</span>` : '<span class="td-dim">매체사 정보 없음</span>';
}

// 날짜 문자열(YYYY-MM-DD...)의 요일 — script.js의 전역 DAY_KO(['일'...'토'])를 그대로 재사용.
// new Date(y,m-1,d)로 로컬 기준 직접 조립해서, 문자열 파싱 방식에 따라 요일이 하루 밀리는 걸 방지한다.
function _plDowLabel(dateStr) {
  if (!dateStr || dateStr.length < 10) return '';
  const y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7), d = +dateStr.slice(8, 10);
  if (!y || !m || !d) return '';
  return DAY_KO[new Date(y, m - 1, d).getDay()];
}
// 캠페인 ID 밑에 붙는 작은 발송 정보 — DA·IPTV는 "일시" 하나로 표현이 안 되는 노출기간 상품이라
// date~dateEnd를 기간으로 보여주고(CPA도 dateEnd가 있으면 같은 기간형), 그 외는 date를 그대로
// 보여주되 시각이 없는 상품(CPS·퍼미션콜·실시간 발송 등)은 날짜만, 있으면(LMS·MMS·PUSH·카플친
// 등) 시:분까지 보여준다 — script.js의 발송일시/노출기간/발송기간 라벨 분기(1437행 등)와 같은 기준.
// 날짜가 있는 자리엔 전부 "MM.DD (요일)" 형태로 붙인다 — 시:분이 있으면 요일 뒤에 이어붙인다:
// "09.10 (목) 11:00" (2026-09-10, 사용자가 예시로 준 형식대로 확정).
// inline=true면 줄바꿈되는 <div> 대신 인라인 <span>으로 반환한다 — '일지 NEW' 탭의 메타 라인은
// 광고주/프로젝트/캠페인/매체 전부가 한 줄에 있어야 해서, 발송일시 때문에 그 줄이 꺾이면 안 된다
// (2026-09-16, 사용자 요청).
function _plCampSendInfoHtml(c, inline) {
  if (!c || !c.date) return '';
  const shortDate = s => (s || '').slice(5, 10).replace('-', '.');
  const withDow = s => { const dow = _plDowLabel(s); return dow ? `${shortDate(s)} (${dow})` : shortDate(s); };
  const isDA = ['DA', 'IPTV'].includes(c.product);
  const tag = inline ? 'span' : 'div';
  const cls = inline ? 'pl-camp-sub-inline' : 'pl-camp-sub';
  if (isDA || (c.product === 'CPA' && c.dateEnd)) {
    const from = withDow(c.date);
    const to = c.dateEnd ? withDow(c.dateEnd) : '';
    return `<${tag} class="${cls}">${isDA ? '노출' : '발송'} ${from}${to ? '~' + to : ''}</${tag}>`;
  }
  const hasTime = c.date.length > 10;
  return `<${tag} class="${cls}">${withDow(c.date)}${hasTime ? ' ' + c.date.slice(11, 16) : ''}</${tag}>`;
}
// 로그가 이 매체를 (직접 또는 참조로) 갖고 있는지 — 매체를 여러 개 등록할 수 있게 되면서
// (2026-09-16) 단순 log.media === company 비교로는 refMediaNames에만 들어있는 경우를 놓친다.
// 매체 탭 집계/필터 등 PL_LOGS를 매체명으로 매칭하는 모든 곳이 이 함수를 거쳐야 한다.
function _plLogHasMedia(log, company) {
  return log.media === company || (log.refMediaNames || []).includes(company);
}
// 매체 태그 1개 또는 여러 개(refMediaNames) 렌더링 — 캠페인의 🔗 참조 배지처럼, 매체도 이제
// 여러 개 등록할 수 있어(2026-09-16) 개수와 무관하게 같은 스타일의 클릭 가능한 태그로 나열한다.
function _plMediaTagsHtml(names) {
  return names.map(m => `<span class="tag pl-media pl-click" onclick="event.stopPropagation();plOpenMediaDetail('${_escHtml(m)}')">${_escHtml(m)}</span>`).join(' ');
}
// 광고주/프로젝트/캠페인/매체 칸 — '일지'(구) 표와 '일지 NEW'(신) 표가 똑같이 쓴다. scope별
// 분기(내부업무/매체 전반/그 외)와 각 칸의 링크·태그 스타일은 한 곳에서만 정의해야 두 표가
// 어긋나지 않는다(2026-09-16, '일지 NEW' 비교 탭 추가하며 공용 함수로 분리).
function _plLogCellParts(log) {
  let sellerCell, projCell, campCell, mediaCell;
  if (log.scope === 'meeting') {
    // 회의록 — 상대가 아직 대시보드에 없는 회사(이름만 저장, 2026-12-10)
    const names = ((log.meeting || {}).parties || []).map(p => _escHtml(p.name || '')).filter(Boolean).join(', ');
    sellerCell = `<span>${names || '상대 회사 없음'}</span> <span class="tag" style="background:#fff3bf;color:#8a5a00;">미등록</span>`;
    projCell = '<span class="td-dim">회의록</span>';
    campCell = '<span class="td-dim">—</span>';
    mediaCell = '<span class="td-dim">—</span>';
  } else if (log.scope === 'internal') {
    // 내부업무 탭에서는 이 값(log.seller)을 "프로젝트"라고 부른다(_plInternalClientRows 기준) —
    // 일지 탭에서도 같은 대상으로 바로 드릴다운할 수 있게 링크를 건다(2026-09-11, 사용자 요청).
    sellerCell = log.seller ? `<span class="pl-click" onclick="event.stopPropagation();_plOpenInternalDetail('${_escHtml(log.seller)}')">${_escHtml(log.seller)}</span> <span class="tag pl-inner">내부</span>` : '<span class="td-dim">대상 정보 없음</span> <span class="tag pl-inner">내부</span>';
    projCell = log.content ? `<span class="tag">${_escHtml(log.content)}</span>` : '<span class="td-dim">프로젝트 정보 없음</span>';
    campCell = '<span class="td-dim">캠페인 정보 없음</span>';
    mediaCell = '<span class="td-dim">매체사 정보 없음</span>';
  } else if (log.scope === 'media') {
    sellerCell = '<span class="td-dim">광고주 정보 없음</span>';
    projCell = '<span class="td-dim">프로젝트 정보 없음</span>';
    campCell = '<span class="td-dim">매체 전반</span>';
    mediaCell = log.media ? `<span class="tag pl-media pl-click" onclick="event.stopPropagation();plOpenMediaDetail('${_escHtml(log.media)}')">${_escHtml(log.media)}</span>` : '<span class="td-dim">매체사 정보 없음</span>';
  } else {
    // 광고주/매체 탭으로 바로 드릴다운 — 목록에서 회사명을 다시 검색해 찾아갈 필요 없이 여기서 바로
    // 이동한다(2026-09-10, 사용자 요청). 내부업무(scope='internal')의 seller는 실제 매출처가 아니라
    // 담당 대상 이름이라 여기 대상이 아님.
    sellerCell = log.seller ? `<span class="pl-click" onclick="event.stopPropagation();plOpenAdvertiserDetail('${_escHtml(log.seller)}')">${_escHtml(log.seller)}</span>` : '<span class="td-dim">광고주 정보 없음</span>';
    projCell = log.content ? `<span class="tag pl-brand">${_escHtml(log.content)}</span>` : '<span class="tag pl-muted">브랜드 미지정</span>';
    if (log.scope === 'campaign' && log.campaignId) {
      const _camp = DATA.find(d => d.id === log.campaignId);
      campCell = `<span class="pl-click f-mono td-num" onclick="event.stopPropagation();openCalPreview(DATA.findIndex(d=>d.id==='${_escHtml(log.campaignId)}'))">${_escHtml(log.campaignId)}</span>${_plCampSendInfoHtml(_camp)}`;
    } else if (log.scope === 'project') {
      campCell = `<span class="td-dim">프로젝트 전반</span>${_plRefCampBadgeHtml(log)}`;
    } else {
      campCell = `<span class="td-dim">광고주 전반</span>${_plRefCampBadgeHtml(log)}`;
    }
    // 직접 입력한 매체가 없으면 참조 캠페인들의 매체로 판단해서 채운다(_plRefCampMediaCellHtml).
    // 매체를 여러 개 등록했으면(refMediaNames) 전부 태그로 나열한다(2026-09-16).
    if (log.media) mediaCell = _plMediaTagsHtml([log.media]);
    else if (log.refMediaNames && log.refMediaNames.length) mediaCell = _plMediaTagsHtml(log.refMediaNames);
    else mediaCell = _plRefCampMediaCellHtml(log);
  }
  return { sellerCell, projCell, campCell, mediaCell };
}
// 광고주/프로젝트/캠페인/매체를 각자의 컬럼 대신 "내용" 칸 안에 "라벨: 값" 한 줄로 모으고,
// 유형 배지는 내용 텍스트 맨 앞으로 옮겨서 내용이 쓸 수 있는 폭을 넓힌 행 렌더러(2026-09-16).
// extra.dateNoteHtml — 작성일 아래에 덧붙일 한 줄, extra.rowBg — 행 배경색("이전부터 진행중" 묶음용)
function _plRenderLogRowNew(log, q, ctx, extra) {
  ctx = ctx || 'lognew';
  const rowBgStyle = extra?.rowBg ? `background:${extra.rowBg};` : '';
  const isOpen = _plExpanded.has(log.id);
  const arrow = isOpen ? '▾' : '▸';
  const dateShort = (log.logDate || '').slice(2).replace(/-/g, '.');
  // '나의 일지'에서, 내가 쓴 건 아니지만 공동작업자로 걸려 이 목록에 들어온 행을 👥로 구분 표시.
  const collabBadge = (ctx === 'mine' && log.writerId !== currentUser?.id && (log.collaborators || []).some(c => c.id === currentUser?.id))
    ? `<span title="공동작업자로 참여 중인 일지" style="margin-right:3px;">👥</span>` : '';

  const { sellerCell: _sellerCellBase, projCell, campCell: _campCellBase, mediaCell } = _plLogCellParts(log);
  // 내부업무는 "이름 + 내부 태그배지" 대신 "(내부)이름" 평문 한 줄로 — 라벨 텍스트를 없애고
  // |구분선만 쓰는 이 메타 라인에서는 태그 배지 하나 더 얹는 것보다 이게 더 짧고 읽기 쉽다
  // (2026-09-16, 사용자 요청).
  const sellerCell = log.scope === 'internal'
    ? (log.seller
        ? `<span class="pl-click" onclick="event.stopPropagation();_plOpenInternalDetail('${_escHtml(log.seller)}')">(내부)${_escHtml(log.seller)}</span>`
        : '<span class="td-dim">(내부) 대상 정보 없음</span>')
    : _sellerCellBase;
  // 캠페인의 발송일시(_plCampSendInfoHtml)는 구 표에선 캠페인ID 아래 두 번째 줄로 꺾여도 되지만,
  // 이 메타 라인은 광고주|프로젝트|캠페인|매체 전부가 한 줄이어야 하므로 인라인으로 바꿔 붙인다
  // (2026-09-16, 사용자 요청).
  const campCell = (log.scope === 'campaign' && log.campaignId)
    ? `<span class="pl-click f-mono td-num" onclick="event.stopPropagation();openCalPreview(DATA.findIndex(d=>d.id==='${_escHtml(log.campaignId)}'))">${_escHtml(log.campaignId)}</span>${_plCampSendInfoHtml(DATA.find(d => d.id === log.campaignId), true)}`
    : _campCellBase;
  // 라벨 텍스트("광고주:" 등) 없이 |구분선만으로 나열 — 어떤 값인지는 순서(광고주·프로젝트·
  // 캠페인·매체 고정)와 스타일(링크색·태그배지)로 구분한다(2026-09-16, 사용자 요청).
  // 이어쓰기·진행중·댓글 등 부가 배지는 태그줄이 아니라 "내용"(제목) 줄에 붙는다 — 아래
  // rowHtml에서 title div와 함께 조립(2026-09-16, 사용자 정정: 태그줄 아님, 내용줄).
  const metaHtml = `<div class="pl-lgnew-meta">
    <span class="pl-lgnew-mi">${sellerCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${projCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${campCell}</span>
    <span class="pl-lgnew-sep">|</span>
    <span class="pl-lgnew-mi">${mediaCell}</span>
  </div>`;

  const contentHtml = _plHighlight(log.summary, q);
  const starHtml  = log.important ? '<span class="pl-star">★</span> ' : '';
  const cmtBadgeHtml = `<span id="pl-cmt-badge-${log.id}">${_plCommentBadgeHtml(log.id)}</span>`;
  // 완료 배지에 이어 "진행중" 라벨도 아예 없앴다 — 색 신호를 이 줄에서 완전히 뺀다(2026-09-16, 사용자 요청).
  if (log.hasImages && log.imageCount == null) _plEnsureImageCountBadge(log.id);
  const attachIconsHtml = (log.hasImages ? `<span id="pl-imgcnt-${log.id}" style="cursor:zoom-in;" onclick="event.stopPropagation();_plOpenLogImages('${log.id}')" title="첨부 이미지 — 클릭하여 보기">🖼️${log.imageCount || ''}</span>` : '')
    + ((log.links && log.links.length) ? `<span title="링크 ${log.links.length}개">🔗️ ${log.links.length}</span>` : '')
    + ((log.attachPath || log.attachName) ? `<span title="첨부 경로: ${_escHtml(log.attachPath || log.attachName || '')}">📁</span>` : '');
  // 이어쓰기는 원래대로 파란 라벨 유지, 댓글보다 앞에 온다(2026-09-16, 사용자 요청으로 순서 교체).
  // 소급 표시는 폐지(2026-09-21, 사용자 요청) — 첨부만 무채색 트레이로 뺀다.
  const chainHtml = extra?.chainHtml != null ? extra.chainHtml : _plContinueChainBadgeHtml(log);
  const trayHtml = attachIconsHtml
    ? `<span class="pl-lgnew-tray">${attachIconsHtml}</span>` : '';
  // "+ㄴ 추가" 트리거는 텍스트 링크 대신 원형 아이콘 버튼(옵션2) — 마지막으로 작성된 줄(ㄴ 추가
  // 항목이 있으면 그 마지막 줄, 없으면 제목줄)의 오른쪽 끝에 붙는다. 다만 눌렀을 때 뜨는 입력폼은
  // 그 자리에 끼워넣지 않고 맨 아래 줄로 따로 뺀다 — 버튼 위치에 입력창이 나오면 어색하다는
  // 사용자 피드백(2026-09-16, 미리보기 https://claude.ai/artifact/K3JQxxVTMx68YksM85VDHc 옵션2 채택).
  const detailItems = (log.detail || []).filter(d => (d.text || '').trim());
  // 툴팁은 CSS ::after/절대위치 대신 body에 직접 붙는 고정위치 말풍선(_plShowFixedTip)을 쓴다 —
  // 표를 감싼 .table-wrap의 overflow 때문에 위쪽 tr(태그줄)에 완전히 가려 안 보이던 문제
  // (z-index로는 해결이 안 됨, 조상 overflow가 아예 잘라내므로) — 2026-09-16.
  // align-self:flex-end — ㄴ 마커/본문은 그대로 위쪽(center) 기준을 유지하되, 아이콘만 내용이
  // 길어 줄바꿈돼도 마지막 줄 바닥에 붙게 자기 자신만 별도로 정렬한다(2026-09-16, 사용자 요청).
  const quickAddIconHtml = `<span class="pl-lgnew-qaicon" style="align-self:flex-end;" onclick="event.stopPropagation();_plQuickAddStart('${log.id}','${ctx}')" onmouseenter="_plShowFixedTip(this,'ㄴ 추가')" onmouseleave="_plHideFixedTip()">＋</span>`;
  const quickAddFormHtml = _plQuickAdd === log.id ? _plQuickAddTailHtml(log.id, ctx) : '';
  const subLinesHtml = detailItems.map((d, i) =>
    `<div style="font-size:12px;color:var(--text2);padding:1px 0;display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
      <span style="flex-shrink:0;align-self:flex-start;"><span style="color:var(--text3);">ㄴ</span>${d.label ? ` <b>${_plHighlight(d.label, q)}</b>` : ''}</span>
      <span style="white-space:pre-line;">${_plHighlight(d.text, q)}</span>
      ${i === detailItems.length - 1 ? quickAddIconHtml : ''}
    </div>`
  ).join('') + quickAddFormHtml;

  const progHtml = log.progress != null
    ? `<span class="prog-wrap" style="width:46px;display:inline-block;vertical-align:middle;"><span class="prog-fill" style="width:${Math.max(0, Math.min(100, log.progress))}%;background:var(--green);"></span></span> <span class="f-mono" style="font-size:10.5px;vertical-align:middle;">${log.progress}%</span>`
    : '<span class="td-dim">—</span>';

  // 유형은 배지(알약+배경) 대신 전용 컬럼 + 색글자로 — 값이 로그당 1개뿐이라 컬럼 구조에 자연스럽고,
  // "내용"/"ㄴ 추가"가 배지 폭에 맞춰 시작점을 조정해야 했던 문제도 통째로 사라진다(2026-09-16).
  const typeCellHtml = `<span class="pl-lgnew-type pl-lgtxt-${log.logType}">${_escHtml(_plTypeLabel(log.logType))}</span>`;

  // 태그줄(광고주/프로젝트/캠페인/매체)은 혼자 위쪽 행에 두고, 화살표·작성일·유형·제목+부가배지·
  // 진척률·작성자는 아래쪽 행에서 "한 줄"에 맞춘다 — 정렬 기준이 태그줄이 아니라 제목줄이어야
  // 한다는 사용자 판단(제목이 실제 내용을 담고 있어 스캔할 때 더 중요함)에 따라 6칸을 전부
  // 제목이 있는 행으로 옮겼다. 제목이 길어 줄바꿈되더라도 vertical-align:top이라 첫 줄 기준으로
  // 맞는다(2026-09-16, 사용자 요청).
  // 내부업무 상세 목록(ctx==='internal')에서만 맨 앞 칸에 "이동" 선택용 체크박스를 끼운다.
  const selCell = ctx === 'internal'
    ? `<td style="vertical-align:top;text-align:center;padding-top:3px;"><input type="checkbox" class="pl-move-chk" data-id="${log.id}" ${_plMoveSel.has(log.id) ? 'checked' : ''} onclick="event.stopPropagation();_plMoveToggle('${log.id}',this)"></td>`
    : '<td></td>';
  const rowHtml = `<tr class="pl-lgnew-row1" onclick="_plToggleRowGuarded(event,'${log.id}','${ctx}')" style="cursor:pointer;${rowBgStyle}">
    ${selCell}
    <td></td>
    <td></td>
    <td style="vertical-align:top;">${metaHtml}</td>
    <td></td>
    <td></td>
  </tr>
  <tr id="pl-row-${log.id}" class="pl-lg-head pl-lgnew-row2" onclick="_plToggleRowGuarded(event,'${log.id}','${ctx}')" style="cursor:pointer;${rowBgStyle}">
    <td class="pl-lg-arrow" style="vertical-align:top;">${arrow}</td>
    <td style="vertical-align:top;"><span class="pl-lgnew-mi" style="font-size:11.5px;color:var(--text2);">${dateShort}</span>${extra?.dateNoteHtml || ''}</td>
    <td style="vertical-align:top;">${typeCellHtml}</td>
    <td style="vertical-align:top;">
      <div style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;flex-wrap:wrap;">
        <span style="white-space:pre-line;overflow-wrap:break-word;min-width:0;">${starHtml}${contentHtml}</span>
        ${chainHtml}${cmtBadgeHtml}${trayHtml}${detailItems.length ? '' : quickAddIconHtml}
      </div>
      ${subLinesHtml}
    </td>
    <td class="td-c" style="vertical-align:top;">${progHtml}</td>
    <td style="vertical-align:top;"><span class="pl-lgnew-mi" style="font-size:11.5px;">${collabBadge}${_escHtml(log.writer || '—')}</span></td>
  </tr>`;

  return rowHtml + (isOpen ? _plRenderDetailRow(log, 6, q) : '');
}

function _plRenderNewRows() {
  const searchVal = (document.getElementById('pl-search')?.value || '').trim();
  const dateFromVal = document.getElementById('pl-date-from')?.value || '';
  const sellerFilterVal = _plStripInternalSuffix(document.getElementById('pl-f-seller')?.value.trim() || '');
  const mediaFilterVal = document.getElementById('pl-f-media')?.value.trim() || '';
  if (sellerFilterVal) _plEnsureCompanyLoaded(sellerFilterVal);
  if (mediaFilterVal) _plEnsureMediaLoaded(mediaFilterVal);
  if (searchVal || (dateFromVal && dateFromVal < _plRecentCutoff())) _plEnsureFullyLoaded();

  const q = (document.getElementById('pl-search')?.value || '').trim();
  const { list: filtered, info: chainInfo } = _plCollapseChains(_plGetFiltered(), !!q);
  if (typeof _usageNoteResult === 'function') _usageNoteResult('projectlog', '검색창', filtered.length, q);

  const typeCounts = {};
  filtered.forEach(l => { typeCounts[l.logType] = (typeCounts[l.logType] || 0) + 1; });
  const topTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([t, n]) => `${_plTypeLabel(t)} ${n}`).join(' · ');
  const cntEl = document.getElementById('pl-log-count');
  if (cntEl) cntEl.innerHTML = `<b>${filtered.length}</b>건${topTypes ? ' · ' + _escHtml(topTypes) : ''}`;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PL_PAGE_SIZE));
  _plPage = Math.min(Math.max(1, _plPage), totalPages);
  const pageItems = filtered.slice((_plPage - 1) * PL_PAGE_SIZE, _plPage * PL_PAGE_SIZE);

  // 검색 중에는 기간이 무시되므로 기간 표시도 그에 맞게 바꾸고, 검색어를 지우면 원래 표시로 되돌린다
  const drpLabel = document.getElementById('pl-drp-label');
  if (drpLabel) {
    if (searchVal) {
      // 검색 중에 기간을 다시 고르면 데이트피커가 라벨을 새 기간으로 바꿔두므로 그 값을 새로 보관한다
      if (drpLabel.textContent !== '전체 기간 검색 중') drpLabel.dataset.searchSaved = drpLabel.textContent;
      drpLabel.textContent = '전체 기간 검색 중';
    } else if (drpLabel.dataset.searchSaved != null) {
      drpLabel.textContent = drpLabel.dataset.searchSaved;
      delete drpLabel.dataset.searchSaved;
    }
  }

  const carried = _plCarriedOpenLogs();
  if (cntEl && carried.length) cntEl.insertAdjacentHTML('beforeend', ` <span style="color:var(--orange);">+ 이전부터 진행중 ${carried.length}</span>`);

  const tbody = document.getElementById('pl-log-tbody');
  if (tbody) {
    const listHtml = pageItems.length
      ? pageItems.map(log => _plRenderLogRowNew(log, q, 'lognew', { chainHtml: _plLatestChainBadgeHtml(log, chainInfo.get(log.id)) })).join('')
      : `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--text3);font-size:13px;">조건에 맞는 일지가 없습니다.</td></tr>`;
    tbody.innerHTML = (carried.length && _plPage === 1) ? _plCarriedGroupHtml(carried, q) + listHtml : listHtml;
  }

  const pagEl = document.getElementById('pl-log-pagination');
  if (pagEl) pagEl.innerHTML = _plBuildPagination(filtered.length, _plPage, totalPages, '_plGoPageNew');
}

// ── '일지' 탭 이어쓰기 묶어 보기 ──
// 이어쓰기로 연결된 일지가 목록에 전부 따로 보여 어느 게 최신인지, 어디에 이어써야 하는지 헷갈린다는
// 의견(2026-10-23, 사용자 요청) — 일지 탭에서만 체인당 마지막 기록만 남기고 이전 기록은 펼침(타임라인)으로 본다.
//  · 기간 보기: 선택한 조건(기간 포함) 안에 있는 기록 중 가장 마지막 것만 남긴다. 그 뒤에 기간 밖에서
//    이어쓰기됐으면 '→ 이어짐' 표시(예: 9월을 보면 9월의 마지막 기록 + 10월에 이어졌다는 표시).
//  · 검색: 검색어가 이전 기록에만 있어도 그 체인의 마지막 기록을 보여주고 '이전 기록에서 일치' 표시.
//    마지막 기록이 다른 필터(광고주·유형·작성자 등)에 안 맞으면 일치한 기록을 그대로 보여준다.
//  · 한 기록을 두 갈래로 이어쓴 경우엔 갈래마다 마지막 기록을 남긴다.
// 2026-11-04: 접기를 광고주 상세·매체 상세·내부업무·나의 일지 탭에도 확대 적용(사용자 요청, 일관성). 그 탭들은
// _plApplyChainCollapse(재정렬 없이 접기만)를 쓰고, 검색-리프 서페이싱은 '일지' 탭 전용으로 남겨둔다.
// '일자별' 탭만 "그날 한 일"을 날짜별로 보는 화면이라 접지 않고 그대로 전부 보여준다.
function _plChainMaps() {
  const byId = new Map(PL_LOGS.map(l => [l.id, l]));
  const children = new Map();
  PL_LOGS.forEach(l => {
    if (!l.continuedFromId) return;
    if (!children.has(l.continuedFromId)) children.set(l.continuedFromId, []);
    children.get(l.continuedFromId).push(l);
  });
  return { byId, children };
}
function _plAncestorCount(log, byId) {
  let n = 0, cur = log;
  const seen = new Set([log.id]);
  while (cur.continuedFromId && byId.has(cur.continuedFromId) && !seen.has(cur.continuedFromId)) {
    cur = byId.get(cur.continuedFromId);
    seen.add(cur.id);
    n++;
  }
  if (cur.continuedFromId && !byId.has(cur.continuedFromId)) _plEnsureLogLoaded(cur.continuedFromId);
  return n;
}
function _plDescendants(log, children) {
  const out = [], seen = new Set([log.id]);
  let frontier = [log];
  while (frontier.length) {
    const next = [];
    frontier.forEach(n => (children.get(n.id) || []).forEach(c => {
      if (seen.has(c.id)) return;
      seen.add(c.id); out.push(c); next.push(c);
    }));
    frontier = next;
  }
  return out;
}
function _plCollapseChains(filtered, isSearch) {
  const { byId, children } = _plChainMaps();
  const info = new Map();
  const sortDesc = (a, b) => (b.logDate || '').localeCompare(a.logDate || '') || (b.createdAt || '').localeCompare(a.createdAt || '');
  let pool = filtered;
  if (isSearch) {
    // 일치한 기록을 그 체인의 마지막 기록(들)로 바꾼다 — 마지막 기록도 검색어 외 필터는 맞아야 한다
    const passOther = new Set(_plGetFiltered({ ignoreDate: true, ignoreQuery: true }).map(l => l.id));
    const matched = new Set(filtered.map(l => l.id));
    const out = new Map();
    filtered.forEach(l => {
      const leaves = _plDescendants(l, children).filter(d => !(children.get(d.id) || []).length && passOther.has(d.id));
      if (!leaves.length) { out.set(l.id, l); return; }
      leaves.forEach(d => {
        out.set(d.id, d);
        if (!matched.has(d.id)) info.set(d.id, { viaPrev: true });
      });
    });
    pool = [...out.values()];
  }
  // 목록 안에 자기보다 뒤에 이어진 기록이 있으면 숨긴다
  const poolIds = new Set(pool.map(l => l.id));
  const superseded = new Set();
  pool.forEach(l => {
    let cur = l;
    const seen = new Set([l.id]);
    while (cur.continuedFromId && byId.has(cur.continuedFromId) && !seen.has(cur.continuedFromId)) {
      cur = byId.get(cur.continuedFromId);
      seen.add(cur.id);
      if (poolIds.has(cur.id)) superseded.add(cur.id);
    }
  });
  const list = pool.filter(l => !superseded.has(l.id)).sort(sortDesc);
  list.forEach(l => {
    const desc = _plDescendants(l, children);
    const nextDate = desc.map(d => d.logDate || '').sort().pop();
    const prev = _plAncestorCount(l, byId);
    info.set(l.id, { ...(info.get(l.id) || {}), prevCount: prev, nextDate: desc.length ? nextDate : null });
  });
  return { list, info };
}
// 체인 배지 — '↩ 이전 N건'(앞에 쌓인 기록 수), '→ 이어짐 MM.DD'(기간 밖에서 이어쓰기됨), 검색 시 '이전 기록에서 일치'.
// 배지는 행 안에 있어서 누르면 행이 펼쳐지고 이어쓰기 타임라인이 보인다.
function _plLatestChainBadgeHtml(log, info) {
  if (!info) {
    const { byId, children } = _plChainMaps();
    info = { prevCount: _plAncestorCount(log, byId), nextDate: (children.get(log.id) || []).length ? _plDescendants(log, children).map(d => d.logDate || '').sort().pop() : null };
  }
  let html = '';
  if (info.prevCount) html += ` <span class="tag pl-ref" data-tooltip="이어쓰기로 쌓인 이전 기록 ${info.prevCount}건 — 누르면 흐름이 펼쳐집니다">↩ 이전 ${info.prevCount}건</span>`;
  if (info.nextDate) html += ` <span class="tag" style="color:var(--text2);" data-tooltip="이 기록은 이후에 이어쓰기됐습니다 — 최신 기록 ${_escHtml(info.nextDate)}">→ 이어짐 ${_escHtml(info.nextDate.slice(5).replace('-', '.'))}</span>`;
  if (info.viaPrev) html += ` <span class="form-hint" style="color:var(--text2);">🔎 이전 기록에서 일치</span>`;
  return html;
}

// ── 공용: '일지' 탭과 같은 이어쓰기 접기를 다른 탭(광고주·매체·내부업무·나의 일지)에서도 쓰기 위한 헬퍼 ──
// _plCollapseChains는 '일지' 탭 전용 검색-리프 서페이싱(_plGetFiltered 재조회)과 고정 정렬(logDate 내림차순)이
// 묶여 있어 다른 탭에 그대로 못 쓴다. 이 함수는 접기 규칙(목록 안에 더 뒤 기록이 있으면 이전 기록을 숨김)만
// 적용하고 재정렬은 하지 않아 호출부의 정렬·순서를 보존한다. 각 남은 기록의 체인 배지 info(prevCount/nextDate)도 돌려준다.
function _plApplyChainCollapse(list) {
  const { byId, children } = _plChainMaps();
  const poolIds = new Set(list.map(l => l.id));
  const superseded = new Set();
  list.forEach(l => {
    let cur = l;
    const seen = new Set([l.id]);
    while (cur.continuedFromId && byId.has(cur.continuedFromId) && !seen.has(cur.continuedFromId)) {
      cur = byId.get(cur.continuedFromId);
      seen.add(cur.id);
      if (poolIds.has(cur.id)) superseded.add(cur.id);
    }
  });
  const out = list.filter(l => !superseded.has(l.id));
  const info = new Map();
  out.forEach(l => {
    const desc = _plDescendants(l, children);
    const nextDate = desc.map(d => d.logDate || '').sort().pop();
    info.set(l.id, { prevCount: _plAncestorCount(l, byId), nextDate: desc.length ? nextDate : null });
  });
  return { list: out, info };
}
// 한 로그가 속한 이어쓰기 체인의 모든 기록 id(루트까지 거슬러 올라간 뒤 전체 자손) — 접혀서 숨은 기록을
// 대표 행으로 되짚거나(알림 점프), 체인을 통째로 선택(내부업무 '광고주로 이동')할 때 쓴다.
function _plChainAllIds(log, byId, children) {
  let root = log; const seenUp = new Set([log.id]);
  while (root.continuedFromId && byId.has(root.continuedFromId) && !seenUp.has(root.continuedFromId)) {
    root = byId.get(root.continuedFromId); seenUp.add(root.id);
  }
  const ids = new Set([root.id]); const stack = [root];
  while (stack.length) {
    const n = stack.pop();
    (children.get(n.id) || []).forEach(c => { if (!ids.has(c.id)) { ids.add(c.id); stack.push(c); } });
  }
  return ids;
}
// 탭별 페이지네이션 HTML — _plBuildPagination은 PL_PAGE_SIZE 고정이라, 페이지 크기를 받는 범용 버전.
function _plPaginationHtml(total, page, totalPages, goFn, pageSize) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, goFn)}</div>`;
}

// ── '일지' 탭 맨 위 "이전부터 진행중" 묶음 ──
// 기본 기간이 이번 달이라 지난달 이전에 쓰고 아직 안 끝난 일지가 월이 바뀌면 안 보이던 문제(2026-10-22,
// 사용자 요청) — 선택한 기간의 시작일보다 앞에 쓰인 진행중 일지를 기간과 상관없이 맨 위에 접어서 보여준다.
// 기간 외 필터(검색어·광고주·매체·유형·작성자·본부팀)는 그대로 적용하고, '완료만'을 고르면 숨긴다.
const PL_CARRY_STALE_DAYS = 30;
let _plCarryExpanded = false;
function _plToggleCarry() { _plCarryExpanded = !_plCarryExpanded; _plRenderNewRows(); }
// 마지막 활동일 = 일지 작성일과 그 일지에 달린 마지막 댓글 날짜 중 늦은 날
function _plLastActivityDate(log) {
  let last = log.logDate || '';
  PL_COMMENTS.forEach(c => {
    if (c.logId !== log.id || !c.createdAt) return;
    const d = _plFmtDateLocal(new Date(c.createdAt));
    if (d > last) last = d;
  });
  return last;
}
function _plCarriedOpenLogs() {
  const dFrom = document.getElementById('pl-date-from')?.value || '';
  // 검색 중에는 아래 목록이 전체 기간이라 묶음에 같은 일지가 겹쳐 보이므로 숨긴다
  if ((document.getElementById('pl-search')?.value || '').trim()) return [];
  if (!dFrom || document.getElementById('pl-f-open')?.value === 'done') return [];
  return _plGetFiltered({ ignoreDate: true })
    .filter(l => (l.logDate || '') < dFrom && _plLogOpen(l))
    .map(l => ({ log: l, last: _plLastActivityDate(l) }))
    .sort((a, b) => b.last.localeCompare(a.last));
}
function _plCarriedGroupHtml(items, q) {
  const today = _plTodayStr();
  const daysSince = d => Math.round((Date.parse(today) - Date.parse(d)) / 864e5);
  const staleCnt = items.filter(x => daysSince(x.last) >= PL_CARRY_STALE_DAYS).length;
  const head = `<tr onclick="_plToggleCarry()" style="cursor:pointer;">
    <td colspan="6" style="background:var(--orange-bg);border-bottom:1px solid var(--border);padding:9px 12px;font-size:13px;">
      <b>${_plCarryExpanded ? '▾' : '▸'} 📌 이전부터 진행중 ${items.length}건</b>
      ${staleCnt ? `<span style="margin-left:8px;color:var(--orange);font-size:12px;">· ${PL_CARRY_STALE_DAYS}일 이상 활동 없음 ${staleCnt}건</span>` : ''}
      <span style="margin-left:8px;color:var(--text3);font-size:12px;">선택한 기간 전에 작성됐고 아직 안 끝난 일지</span>
    </td></tr>`;
  if (!_plCarryExpanded) return head;
  const rows = items.map(({ log, last }) => {
    const n = daysSince(last);
    const note = n >= PL_CARRY_STALE_DAYS
      ? `<div style="font-size:11px;color:var(--orange);margin-top:2px;">⏸ ${n}일째 활동 없음</div>`
      : `<div style="font-size:11px;color:var(--text3);margin-top:2px;">최근 활동 ${_escHtml(last.slice(2).replace(/-/g, '.'))}</div>`;
    return _plRenderLogRowNew(log, q, 'lognew', { dateNoteHtml: note, rowBg: 'var(--orange-bg)', chainHtml: _plLatestChainBadgeHtml(log) });
  }).join('');
  const divider = `<tr><td colspan="6" style="background:var(--surface2);padding:7px 12px;font-size:12px;color:var(--text2);font-weight:600;">선택한 기간의 일지</td></tr>`;
  return head + rows + divider;
}

// '일지' 탭 스켈레톤 — 필터바(검색어/기간/광고주/매체/유형/작성자) + 6컬럼 표.
function _plBuildLogNewTabSkeleton(container) {
  const _r = _plDefaultLogRange();
  container.innerHTML = `
    <div class="filter-bar" style="margin-bottom:12px;overflow:visible;">
      <div id="pl-drp-trigger" onclick="drpOpen({trigger:'pl-drp-trigger',from:'pl-date-from',to:'pl-date-to',label:'pl-drp-label',onApply:'_plDrpApplyNew',openEnd:PL_OPEN_END_LABEL})" style="display:flex;align-items:center;gap:6px;cursor:pointer;padding:4px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:13px;color:var(--text1);white-space:nowrap;user-select:none;">
        <span id="pl-drp-label">${_r.label}</span>
      </div>
      <input type="hidden" id="pl-date-from" value="${_r.from}">
      <input type="hidden" id="pl-date-to" value="${_r.to}">
      <div class="combo-wrap" style="width:120px;">
        <input type="text" class="f-search" id="pl-f-seller" placeholder="🔍 광고주" style="width:120px;padding-right:22px;">
        <span class="combo-clear" onmousedown="event.preventDefault();_clearSearchInput('pl-f-seller', _plLogFilterChange)">✕</span>
        <div class="combo-list" id="pl-f-seller-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:110px;">
        <input type="text" class="f-search" id="pl-f-project" placeholder="🔍 브랜드" style="width:110px;padding-right:22px;">
        <span class="combo-clear" onmousedown="event.preventDefault();_clearSearchInput('pl-f-project', _plLogFilterChange)">✕</span>
        <div class="combo-list" id="pl-f-project-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:100px;">
        <input type="text" class="f-search" id="pl-f-media" placeholder="🔍 매체" style="width:100px;padding-right:22px;">
        <span class="combo-clear" onmousedown="event.preventDefault();_clearSearchInput('pl-f-media', _plLogFilterChange)">✕</span>
        <div class="combo-list" id="pl-f-media-list" style="display:none;"></div>
      </div>
      <div class="combo-wrap" style="width:160px;">
        <input type="text" class="f-search" id="pl-search" placeholder="검색어" style="width:160px;padding-right:22px;" oninput="_plPage=1;_plRenderNewRows();">
        <span class="combo-clear" onmousedown="event.preventDefault();_plPage=1;_clearSearchInput('pl-search', _plRenderNewRows)">✕</span>
      </div>
      <select class="f-sel" id="pl-f-type" onchange="_plPage=1;_plRenderNewRows();"><option value="">유형 전체</option></select>
      <select class="f-sel" id="pl-f-org" onchange="_plPage=1;_plRenderNewRows();"><option value="">본부/팀 전체</option></select>
      <div class="combo-wrap" id="pl-f-writer-wrap" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <div id="pl-f-writer-chips" style="display:inline-flex;gap:3px;flex-wrap:wrap;"></div>
        <input type="text" class="f-search" id="pl-f-writer" placeholder="🔍 작성자 추가" style="width:100px;"
          oninput="_plLogWriterSearchInput(this)" onfocus="_plLogWriterSearchInput(this)"
          onkeydown="_plComboKeyNav(event,'pl-f-writer-list')"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-f-writer-list');if(l)l.style.display='none';},150)">
        <div class="combo-list" id="pl-f-writer-list" style="display:none;"></div>
      </div>
      <span class="f-reset" onclick="plResetLogFilter(_plRenderNewRows)">초기화</span>
    </div>

    <div class="table-card">
      <div class="table-header">
        <span class="card-title">일지</span>
        <span class="table-count" id="pl-log-count">0건</span>
        <select class="f-sel" id="pl-f-open" onchange="_plPage=1;_plRenderNewRows();">
          <option value="">전체보기</option>
          <option value="open">🔴 진행중</option>
          <option value="done">완료만</option>
        </select>
        <div class="pl-expand-bar">
          <button class="btn btn-outline btn-sm" onclick="_plExpandAll(true,_plRenderNewRows)">전체 펼침</button>
          <button class="btn btn-ghost btn-sm" onclick="_plExpandAll(false,_plRenderNewRows)">요약만</button>
        </div>
      </div>
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
        <thead><tr>
          <th style="width:22px;"></th><th style="width:120px;">작성일</th><th style="width:70px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr></thead>
        <tbody id="pl-log-tbody"></tbody>
      </table></div>
      <div class="pagination" id="pl-log-pagination"></div>
    </div>
  `;

  // 검색칸 ✕ 버튼(인라인 onmousedown)이 전역 이름으로 부르므로 window에 둔다 — 지역 const였을 때 ✕가 'not defined'로 동작 안 함
  const _plLogFilterChange = window._plLogFilterChange = () => { _plPage = 1; _plRenderNewRows(); };
  _plComboSetup('pl-f-seller',  'pl-f-seller-list',  _plSellerNamesWithInternalRecent,  _plLogFilterChange);
  _plComboSetup('pl-f-project', 'pl-f-project-list', _plProjectNamesRecent, _plLogFilterChange);
  _plComboSetup('pl-f-media',   'pl-f-media-list',   _plMediaNamesRecent,   _plLogFilterChange);
  _plLogRenderWriterChips();

  const typeSel = document.getElementById('pl-f-type');
  if (typeSel) typeSel.innerHTML = '<option value="">유형 전체</option>' + PL_LOG_TYPES_FILTER.map(t => `<option value="${t}">${_plTypeLabel(t)}</option>`).join('');
  const orgSel = document.getElementById('pl-f-org');
  if (orgSel) orgSel.innerHTML = '<option value="">본부/팀 전체</option>' + _buildOrgSelectHTML();
}
// '일지' 탭의 _plDrpApply와 동일하되 리렌더 대상만 다름.
function _plDrpApplyNew() { _plPage = 1; _plRenderNewRows(); }
function plRenderLogNewTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (content.dataset.plTab !== 'lognew') {
    _plBuildLogNewTabSkeleton(content);
    content.dataset.plTab = 'lognew';
  }
  _plRenderNewRows();
}

// ══════════════════════════════════════════════════════════
// 3-2. 로그 작성 화면 — 블록 구조
// ══════════════════════════════════════════════════════════

let _plDraft = { blocks: [] };
let _plSearchCache = {};

// 매체·이미지·링크는 항목(item) 단위로 붙는다 — 항목 하나가 저장되면 각자 독립된 로그 문서가 되므로,
// 블록에 걸어두면 한 블록 안의 서로 다른 항목들이 매체·링크를 강제로 공유하게 되어 실제 저장 결과와 안 맞았음
function _plEmptyItem() {
  return { logType: '운영', summary: '', progress: '', detail: [{ label: '', text: '' }, { label: '', text: '' }], media: null, campaignId: null, refCampaigns: [], links: [], images: [], collaborators: [], optOpen: false, continuedFromId: null, attachPath: '', attachName: '' };
}
function _plEmptyBlock(extra) {
  const block = Object.assign({
    scope: null, seller: null, content: null, campaignId: null, media: null, product: null,
    items: [_plEmptyItem()], searchQuery: '',
  }, extra || {});
  // 캠페인 하나로 프리필된 블록(캠페인 상세의 "+일지작성" 등)은 시작 항목에도 그 캠페인을 명시적으로
  // 걸어둔다 — 항목별 campaignId가 유일한 기준이 되게 해서(블록 scope로 암묵 추론 안 함), 이후
  // "+ 매체·캠페인 추가"로 다른 캠페인/매체 항목을 섞어도 서로 안 헷갈린다.
  if (block.scope === 'campaign' && block.campaignId) block.items[0].campaignId = block.campaignId;
  return block;
}

// ── 진입점 — 모달을 닫으면(X버튼/ESC 모두) draft가 비워지므로, 여기서는 항상 새 draft로 시작한다.
function plOpenWrite(prefill, skipFocus) {
  if (prefill) {
    _plDraft = { blocks: [_plEmptyBlock(prefill)] };
  } else if (!_plDraft.blocks.length) {
    _plDraft = { blocks: [_plEmptyBlock()] };
  }

  if (!document.getElementById('pl-modal-write')) _plBuildWriteModalShell();

  const dateEl = document.getElementById('pl-w-date');
  if (dateEl) dateEl.value = _plTodayStr();
  const whoEl = document.getElementById('pl-w-who');
  if (whoEl) whoEl.textContent = `${currentUser?.name || ''} · ${currentUser?.bonbu || ''} ${currentUser?.dept || ''} (자동)`;

  _plRenderWriteModal();
  _plRenderWriteContinuePanel();
  openModal('pl-modal-write');
  _plTmpOfferOnOpen(); // 이전 임시저장이 있으면 '이어서 쓰기 / 버리기' 제안(2026-12-07)

  // 대상이 이미 정해진 프리필(캠페인/광고주 상세발)이면 바로 내용 입력칸에, 아니면 대상 검색창에 포커스.
  // skipFocus는 이어쓰기 진입(plOpenContinueFromLog)처럼 이후 코드가 대상을 자동으로 채울 때 쓴다 —
  // 대상 검색창에 포커스가 가면 onfocus로 콤보 제안 목록이 뜨는데, 어차피 곧바로 채워질 값이라
  // 그 목록이 잠깐 떴다 사라지는 게 불필요하고 거슬린다(2026-09-10, 사용자 리포트).
  if (skipFocus) return;
  setTimeout(() => {
    if (prefill) {
      document.querySelector('#pl-w-blocks .pl-irow input.pl-mini:not(.pl-pct)')?.focus();
    } else {
      document.getElementById('pl-tgt-0')?.focus();
    }
  }, 0);
}
function plCloseWrite() {
  // draft 비우기는 _plBuildWriteModalShell의 MutationObserver가 닫히는 경로(X버튼/ESC) 상관없이 처리한다.
  // 쓴 내용이 있으면 한 번 확인(2026-12-07) — 임시저장돼 있어 닫아도 다시 열면 이어 쓸 수 있다고 알려 준다.
  if (_plTmpHasContent(_plDraft) && !confirm('작성 중인 내용이 있어요. 창을 닫을까요?\n\n닫아도 임시저장돼 있어서, 일지 작성을 다시 열면 이어서 쓸 수 있어요.')) return;
  if (_plTmpHasContent(_plDraft)) _plTmpSaveNow();
  closeModal('pl-modal-write');
}

// ══════════════════════════════════════════════════════════
// 일지 작성 임시저장 (2026-12-07, 사용자 요청) — 버튼 없이 자동
// ══════════════════════════════════════════════════════════
// 계기: 12-04 서동국 님 긴 일지가 저장 실패 후 새로고침으로 사라짐("많이 썼는데 저장 안 됐다" 불평 다수).
//  · 입력을 멈추고 2초 뒤 브라우저(localStorage, 인터넷 끊겨도 남음)+서버(projectLogDrafts/{아이디}, 다른 PC에서 이어 쓰기) 저장
//    + 알림(12-07 사용자 요청: 30초마다가 아니라 '멈추면'). 쉬지 않고 계속 입력하면 30초마다 한 번은 저장
//  · 저장 실패·창 닫기 순간엔 둘 다 바로. 저장 성공하면 둘 다 지움. 7일 지나면 안 보여 줌
//  · 작성 창을 열면 둘 중 최근 것을 '이어서 쓰기 / 버리기'로 제안
//  · 붙여 넣은 이미지는 크기 때문에 빼고 장수만 기억(다시 붙여 넣어야 함)
const PL_TMP_TTL = 7 * 864e5;
const PL_TMP_IDLE_MS = 2000;   // 입력 멈춤으로 보는 시간
const PL_TMP_MAX_WAIT = 30000; // 계속 입력할 때 최대 저장 간격
let _plTmpLocalT = null, _plTmpServerT = null, _plTmpServerAt = 0, _plTmpServerDirty = false;
let _plTmpOffer = null; // 열 때 제안 중인 이전 임시저장 { data, from }
function _plTmpKey() { return 'pl_tmp_' + (currentUser?.id || 'anon'); }
function _plTmpHasContent(d) {
  return !!(d && d.blocks && d.blocks.some(b => (b.items || []).some(it =>
    (it.summary || '').trim() || (it.detail || []).some(x => (x.text || '').trim()))));
}
function _plTmpSnapshot() {
  let imgCount = 0;
  const blocks = JSON.parse(JSON.stringify(_plDraft.blocks, (k, v) => {
    if (k === 'images') { imgCount += Array.isArray(v) ? v.filter(Boolean).length : 0; return undefined; }
    return v;
  }));
  return { v: 1, at: Date.now(), logDate: document.getElementById('pl-w-date')?.value || '', blocks, imgCount };
}
function _plTmpWriteLocal(snap) {
  try { localStorage.setItem(_plTmpKey(), JSON.stringify(snap)); } catch (e) { console.warn('[임시저장] 브라우저 저장 실패', e); }
}
function _plTmpToast(at) {
  const t = document.getElementById('toast');
  if (t && t.style.display !== 'none' && /\b(err|warn)\b/.test(t.className)) return; // 경고·오류 알림은 덮지 않음
  const d = new Date(at), pad = n => String(n).padStart(2, '0');
  toast(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} 프로젝트일지 자동 임시저장`, 'ok', 2000);
}
let _plTmpBgUnshown = 0; // 계속 입력 중 조용히 저장한 시각 — 멈췄을 때 알림으로 보여 줌
async function _plTmpWriteServer(snap, quiet) {
  if (!window._db || !currentUser?.id) return;
  _plTmpServerAt = Date.now(); _plTmpServerDirty = false;
  try {
    const p = _plDb('projectLogDrafts').doc(currentUser.id).set({
      uid: currentUser.id, name: currentUser.name || '', at: snap.at, logDate: snap.logDate,
      imgCount: snap.imgCount, data: JSON.stringify(snap.blocks), // 중첩 배열 제약·undefined 문제 없게 글자로
      savedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(p, 8000, '일지 임시저장') : p);
    // 알림(2026-12-07, 사용자 요청) — quiet: false=입력 멈춤(알림) · 'bg'=계속 입력 중 30초 저장(알림은 멈췄을 때) · true=실패·닫기(알림 없음)
    if (quiet === 'bg') _plTmpBgUnshown = snap.at;
    else if (!quiet) _plTmpToast(snap.at);
  } catch (e) { _plTmpServerDirty = true; console.warn('[임시저장] 서버 저장 실패(브라우저엔 남음)', e && (e.code || e.message)); }
}
// 입력·변경마다 부름 — 멈추고 2초 뒤 저장(_plTmpLocalT), 계속 입력 중이면 30초마다(_plTmpServerT)
function _plTmpFlush(quiet) {
  if (quiet) { clearTimeout(_plTmpServerT); _plTmpServerT = null; } // 멈춤 타이머는 그대로 둬서 멈추면 알림이 뜨게
  else { clearTimeout(_plTmpLocalT); clearTimeout(_plTmpServerT); _plTmpLocalT = null; _plTmpServerT = null; }
  if (!_plTmpServerDirty || !_plTmpHasContent(_plDraft)) {
    // 멈췄는데 새로 바뀐 건 없고 직전에 조용히 저장했다면 그 저장을 알림으로
    if (!quiet && _plTmpBgUnshown) { _plTmpToast(_plTmpBgUnshown); _plTmpBgUnshown = 0; }
    return;
  }
  const snap = _plTmpSnapshot();
  _plTmpWriteLocal(snap);
  _plTmpWriteServer(snap, quiet ? 'bg' : false);
}
function _plTmpSaveSoon() {
  if (!document.getElementById('pl-modal-write')?.classList.contains('open')) return;
  if (!_plTmpHasContent(_plDraft)) return;
  if (_plTmpOffer) _plTmpSetAside(); // 이전 임시저장을 고르지 않고 새로 쓰기 시작 → 이전 것은 이 브라우저에 따로 보관
  _plTmpServerDirty = true;
  clearTimeout(_plTmpLocalT);
  _plTmpBgUnshown = 0;
  _plTmpLocalT = setTimeout(() => _plTmpFlush(false), PL_TMP_IDLE_MS);                   // 멈춤 → 저장 + 알림
  if (!_plTmpServerT) _plTmpServerT = setTimeout(() => _plTmpFlush(true), PL_TMP_MAX_WAIT); // 계속 입력 중 → 조용히 저장(알림 없음, 사용자 요청)
}
// 저장 실패·창 닫기 — 기다리지 않고 둘 다
function _plTmpSaveNow() {
  if (!_plTmpHasContent(_plDraft)) return;
  if (_plTmpOffer) _plTmpSetAside();
  clearTimeout(_plTmpLocalT); clearTimeout(_plTmpServerT); _plTmpServerT = null;
  const snap = _plTmpSnapshot();
  _plTmpWriteLocal(snap);
  _plTmpWriteServer(snap, true); // 저장 실패·닫기 때는 그쪽 안내가 중요해서 알림 안 띄움
}
function _plTmpClear() {
  clearTimeout(_plTmpLocalT); clearTimeout(_plTmpServerT); _plTmpServerT = null; _plTmpServerDirty = false;
  try { localStorage.removeItem(_plTmpKey()); } catch (e) {}
  if (window._db && currentUser?.id) _plDb('projectLogDrafts').doc(currentUser.id).delete().catch(e => console.warn('[임시저장] 서버 삭제 실패', e && (e.code || e.message)));
}
// 브라우저·서버 중 최근 것(7일 안, 내용 있는 것)
async function _plTmpLoad() {
  let local = null, server = null;
  try { local = JSON.parse(localStorage.getItem(_plTmpKey()) || 'null'); } catch (e) {}
  if (window._db && currentUser?.id) {
    try {
      const p = _plDb('projectLogDrafts').doc(currentUser.id).get();
      const doc = await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(p, 4000, '임시저장 불러오기') : p);
      if (doc.exists) { const d = doc.data(); server = { v: 1, at: d.at, logDate: d.logDate, imgCount: d.imgCount || 0, blocks: JSON.parse(d.data || '[]') }; }
    } catch (e) { console.warn('[임시저장] 서버 불러오기 실패(브라우저 것만 봄)', e && (e.code || e.message)); }
  }
  const ok = s => s && s.at && Date.now() - s.at < PL_TMP_TTL && _plTmpHasContent(s);
  const cands = [local && ok(local) ? { data: local, from: 'local' } : null, server && ok(server) ? { data: server, from: 'server' } : null].filter(Boolean);
  if (!cands.length) return null;
  cands.sort((a, b) => b.data.at - a.data.at);
  return cands[0];
}
// 작성 창 열 때 — 이전 임시저장이 있으면 맨 위에 제안
async function _plTmpOfferOnOpen() {
  _plTmpOffer = null; _plTmpRenderBar();
  const found = await _plTmpLoad();
  if (!found || !document.getElementById('pl-modal-write')?.classList.contains('open')) return;
  if (_plTmpHasContent(_plDraft)) {
    // 이미 쓰기 시작했으면(열자마자 입력) 제안 대신 이전 것을 따로 보관만
    if (JSON.stringify(found.data.blocks) !== JSON.stringify(_plTmpSnapshot().blocks)) { _plTmpOffer = found; _plTmpSetAside(); }
    return;
  }
  _plTmpOffer = found;
  _plTmpRenderBar();
}
function _plTmpRenderBar(msg) {
  const bar = document.getElementById('pl-w-tmpbar');
  if (!bar) return;
  const o = _plTmpOffer;
  const aside = (() => { try { return JSON.parse(localStorage.getItem(_plTmpKey() + '_prev') || 'null'); } catch (e) { return null; } })();
  if (o) {
    const d = o.data, items = d.blocks.reduce((s, b) => s + (b.items || []).filter(it => (it.summary || '').trim()).length, 0);
    const when = new Date(d.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const first = (d.blocks.flatMap(b => b.items || []).find(it => (it.summary || '').trim())?.summary || '').slice(0, 40);
    bar.innerHTML = `<div class="pl-tmp-bar">💾 <b>작성 중이던 일지가 있어요</b> <span class="form-hint">${when} · 항목 ${items}건${first ? ' · “' + _escHtml(first) + '”' : ''}${o.from === 'server' ? ' · 다른 PC/브라우저에서 쓰던 것' : ''}</span>
      <span style="margin-left:auto;display:flex;gap:6px;"><button class="btn btn-primary btn-sm" onclick="_plTmpRestore()">이어서 쓰기</button><button class="btn btn-outline btn-sm" onclick="_plTmpDiscard()">버리기</button></span></div>`;
    bar.style.display = '';
  } else if (aside && Date.now() - aside.at < PL_TMP_TTL) {
    bar.innerHTML = `<div class="pl-tmp-bar" style="background:var(--surface2);">${msg || '이전 임시저장은 이 브라우저에 따로 보관해 뒀어요.'}
      <span style="margin-left:auto;display:flex;gap:6px;"><button class="btn btn-outline btn-sm" onclick="_plTmpRestoreAside()">이전 것 불러오기(지금 내용과 바꿈)</button><button class="btn btn-ghost btn-sm" onclick="_plTmpDropAside()">보관본 지우기</button></span></div>`;
    bar.style.display = '';
  } else { bar.innerHTML = ''; bar.style.display = 'none'; }
}
function _plTmpApply(data) {
  _plDraft = { blocks: data.blocks };
  const dateEl = document.getElementById('pl-w-date');
  if (dateEl && data.logDate) dateEl.value = data.logDate;
  _plRenderWriteModal();
  if (data.imgCount) toast(`붙여 넣었던 이미지 ${data.imgCount}장은 임시저장에 안 남아요 — 다시 붙여 넣어 주세요`, 'warn', 7000);
}
function _plTmpRestore() {
  const o = _plTmpOffer; if (!o) return;
  _plTmpOffer = null;
  _plTmpApply(o.data);
  _plTmpRenderBar();
}
function _plTmpDiscard() {
  _plTmpOffer = null;
  _plTmpClear();
  _plTmpRenderBar();
}
// 이전 임시저장을 고르지 않고 새로 쓰기 시작 — 덮어쓰기 전에 이 브라우저 보관함(_prev)으로 옮김
function _plTmpSetAside() {
  const o = _plTmpOffer; _plTmpOffer = null;
  if (o) { try { localStorage.setItem(_plTmpKey() + '_prev', JSON.stringify(o.data)); } catch (e) {} }
  _plTmpRenderBar('새로 쓰기 시작해서, 이전 임시저장은 이 브라우저에 따로 보관해 뒀어요.');
}
function _plTmpRestoreAside() {
  let a = null; try { a = JSON.parse(localStorage.getItem(_plTmpKey() + '_prev') || 'null'); } catch (e) {}
  if (!a) return;
  if (_plTmpHasContent(_plDraft) && !confirm('지금 쓰고 있는 내용이 이전 임시저장으로 바뀌어요. 계속할까요?')) return;
  const cur = _plTmpHasContent(_plDraft) ? _plTmpSnapshot() : null;
  _plTmpApply(a);
  try { if (cur) localStorage.setItem(_plTmpKey() + '_prev', JSON.stringify(cur)); else localStorage.removeItem(_plTmpKey() + '_prev'); } catch (e) {}
  _plTmpSaveNow();
  _plTmpRenderBar(cur ? '방금 쓰던 내용은 이 브라우저에 따로 보관해 뒀어요.' : undefined);
}
function _plTmpDropAside() {
  try { localStorage.removeItem(_plTmpKey() + '_prev'); } catch (e) {}
  _plTmpRenderBar();
}

function _plBuildWriteModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-write';
  overlay.innerHTML = `
    <div class="modal" style="width:1100px;max-width:96vw;">
      <div class="modal-head">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="modal-title">✎ 일지 작성</span>
          <!-- 회의록 진입점 숨김(2026-12-14): 일지 작성 창의 '진행 기록 | 회의록' 전환
          <div class="pl-kind-tog"><button type="button" class="on">진행 기록</button><button type="button" onclick="plWriteToMeeting()">회의록</button></div> -->
          <span class="form-hint" id="pl-w-who"></span>
          <input type="date" max="9999-12-31" class="form-input f-mono" id="pl-w-date" style="width:150px;font-weight:700;" onmousedown="event.preventDefault();this.focus();try{this.showPicker&&this.showPicker()}catch(e){console.error('[projectlog] showPicker 실패',e);}">
        </div>
        <button type="button" class="btn btn-outline btn-sm" style="margin-left:auto;margin-right:8px;" onclick="_plOpenProgressGuide()">📊 진척률 기준</button>
        <button class="modal-close" onclick="plCloseWrite()">✕</button>
      </div>
      <div style="display:flex;min-height:0;">
        <div class="modal-body" style="background:var(--bg);max-height:70vh;overflow-y:auto;flex:1;min-width:0;">
          <div id="pl-w-tmpbar" style="display:none;"></div>
          <div id="pl-w-blocks"></div>
          <div class="pl-add block" onclick="_plAddBlock()">＋ 블록 추가 <span class="form-hint" style="font-weight:400;">— 광고주 · 프로젝트 · 매체 · 내부 업무</span></div>
        </div>
        <div style="width:300px;flex-shrink:0;border-left:1px solid var(--border);background:var(--surface2);max-height:70vh;overflow-y:auto;padding:14px;">
          <div style="font-size:12px;font-weight:700;margin-bottom:2px;">📋 나의 미완료 일지</div>
          <div class="form-hint" style="margin-bottom:10px;">진척률 100% 미만</div>
          <div id="pl-w-continue-list"></div>
        </div>
      </div>
      <div class="modal-foot">
        <span class="form-hint" id="pl-w-hint">항목 8건이 개별 기록으로 저장됩니다</span>
        <div style="margin-left:auto;display:flex;gap:8px;">
          <button class="btn btn-primary btn-sm" onclick="plSaveLog()">저장</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  // 임시저장 — 칸에 입력할 때마다(인라인 핸들러가 _plDraft를 고친 뒤 버블링으로 옴). 클릭으로 바뀌는 건 _plRenderWriteModal에서
  overlay.addEventListener('input', () => _plTmpSaveSoon());
  overlay.addEventListener('change', () => _plTmpSaveSoon());
  // 이미지 붙여넣기 대상 항목 추적 — 항목 내부 아무 입력에나 포커스가 가면 갱신 (매번 새로 그려지는 DOM이라 위임으로 한 번만 등록)
  document.getElementById('pl-w-blocks')?.addEventListener('focusin', e => {
    const itemEl = e.target.closest('.pl-item');
    if (!itemEl) return;
    _plLastFocusedItem = { bi: +itemEl.dataset.bi, ii: +itemEl.dataset.ii };
  });
  // 닫히는 경로가 X버튼(plCloseWrite)만이 아니라 ESC(전역 핸들러가 .modal-overlay를 직접 닫음)도
  // 있어서, 어느 경로로 닫히든 draft가 비워지도록 class 변화를 직접 감시한다(2026-09-10, 사용자
  // 요청 — 예전엔 닫아도 내용이 남아있던 걸 의도적으로 남겨뒀었는데, 저장 안 할 거면 비우는 게 맞다고 함).
  new MutationObserver(() => {
    if (overlay.classList.contains('open')) return;
    // 빠른 작성으로 정리까지 했는데 저장 안 하고 닫으면 'abandon' 한 줄(무엇을 남기고 닫았는지 포함)
    if (_plQw && _plQw.requested && !_plQw.saved && _plDraft.blocks.some(b => b.qw)) {
      _plQwLog('abandon', {
        durationSec: Math.round((Date.now() - (_plQw.startedAt || Date.now())) / 1000),
        unconfirmedBlocks: _plDraft.blocks.filter(b => b.qw && !b.qw.confirmed).length,
      });
      _plQw = null;
    }
    // 이어쓰기 AI로 채웠는데 저장 안 하고 닫음
    const contSessions = new Set();
    _plDraft.blocks.forEach(b => b.items.forEach(it => { if (it.qwCont && !it.qwContSaved && it.qwContSession) contSessions.add(it.qwContSession); }));
    contSessions.forEach(sessionId => {
      _plQwLog('cont_abandon', { sessionId, durationSec: Math.round((Date.now() - (_plQwContStarts[sessionId] || Date.now())) / 1000) });
      delete _plQwContStarts[sessionId];
    });
    _plDraft = { blocks: [] };
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });
}

function _plRenderWriteModal() {
  const el = document.getElementById('pl-w-blocks');
  if (!el) return;
  // 빠른 작성(베타)으로 채워진 초안이면 맨 위에 안내 — 블록마다 대상 확인(노란 칸) + AI 추천값 확인
  const qwBanner = _plDraft.blocks.some(b => b.qw)
    ? `<div class="pl-qw-banner">✨ <b>AI가 정리한 내용</b>이에요. 블록마다 <b>노란 칸의 대상</b>을 확인해야 저장돼요. <span class="pl-qw-chip" style="position:static;">AI</span> 표시가 붙은 유형·진척률은 추천값이니 맞는지 봐 주세요.</div>`
    : '';
  el.innerHTML = qwBanner + _plDraft.blocks.map((b, bi) => _plRenderBlockHtml(b, bi)).join('');
  const hintEl = document.getElementById('pl-w-hint');
  const totalItems = _plDraft.blocks.reduce((s, b) => s + b.items.filter(it => (it.summary || '').trim()).length, 0);
  if (hintEl) hintEl.textContent = `항목 ${totalItems}건이 개별 기록으로 저장됩니다 · 쓰는 내용은 자동으로 임시저장돼요`;
  // 항목별 대상(매체/캠페인) 검색창(#pl-med-${bi}-${ii})은 인라인 oninput/onfocus로 직접 바인딩돼있어
  // (_plItemTargetSearchInput/_plItemTargetPick) 여기서 별도로 다시 걸어줄 게 없다.
  _plGrowDetailTextareas();
  _plTmpSaveSoon(); // 블록·항목 추가, 유형 선택처럼 클릭으로 바뀐 것도 임시저장
}

// ── 블록 대상 표시/검색 ──
function _plBlockTargetLabel(block) {
  if (!block.scope) return '';
  if (block.scope === 'campaign') return block.seller || '';
  if (block.scope === 'media') return block.media || '';
  return block.seller || '';
}
function _plBlockSubLabel(block) {
  // 프로젝트·캠페인은 아래 secondary select에 이미 같은 정보가 보이므로 여기서 중복 표시하지 않음
  if (block.scope === 'media') return '매체 전반';
  if (block.scope === 'advertiser') return '광고주 전반';
  return '';
}

function _plBlockSearchResults(query) {
  const q = (query || '').trim();
  if (!q) return [];
  // 캠페인은 여기(대상 검색)에서는 안 고른다 — 광고주/프로젝트까지만 정하고, 캠페인은 항목별 대상
  // 검색창(_plItemTargetField)에서 이 블록의 광고주/프로젝트로 좁혀서 고르게 한다(_plItemTargetSearchResults).
  const advResults = [], projResults = [], mediaResults = [], internalResults = [];
  SELLER_DATA.forEach(s => {
    if (_plTokenMatch(s.company, q)) {
      advResults.push({ type: 'advertiser', label: s.company, sub: '광고주 전반', seller: s.company });
    }
  });
  SELLER_DATA.forEach(s => {
    (s.brands || []).forEach(b => {
      if (b.name && _plTokenMatch(`${s.company} ${b.name}`, q)) {
        projResults.push({ type: 'project', label: `${s.company} / ${b.name}`, sub: '프로젝트', seller: s.company, content: b.name });
      }
    });
  });
  const unbrandedSellers = new Set(DATA.filter(c => !c.content && (c.seller || c.adv)).map(c => c.seller || c.adv));
  unbrandedSellers.forEach(seller => {
    if (_plTokenMatch(`${seller} 브랜드 미지정`, q)) {
      projResults.push({ type: 'project', label: `${seller} / 브랜드 미지정`, sub: '프로젝트', seller, content: '브랜드 미지정' });
    }
  });
  MEDIA_DATA.forEach(m => {
    if (_plTokenMatch(m.company, q)) {
      mediaResults.push({ type: 'media', label: m.company, sub: '매체 전반', media: m.company });
    }
  });
  // 내부 업무는 (프로젝트, 테스크) 조합별로 따로 잡아서 — 테스크명만으로도 검색되게
  const internalMap = new Map();
  PL_LOGS.filter(l => l.scope === 'internal' && l.seller)
    .sort((a, b) => (b.logDate || '').localeCompare(a.logDate || ''))
    .forEach(l => {
      const key = `${l.seller}::${l.content || ''}`;
      if (!internalMap.has(key)) internalMap.set(key, { seller: l.seller, content: l.content || '', date: l.logDate });
    });
  internalMap.forEach(({ seller, content, date }) => {
    if (_plTokenMatch(`${seller} ${content}`, q)) {
      const label = content ? `${seller} / ${content}` : seller;
      internalResults.push({ type: 'internal', label, sub: `내부 · 최근 ${date || '—'}`, seller, content: content || null });
    }
  });
  const results = [...advResults, ...projResults, ...mediaResults, ...internalResults];
  return results.slice(0, 30);
}

function _plBlockSearch(bi, query) {
  const block = _plDraft.blocks[bi];
  if (block) block.searchQuery = query;
  const list = document.getElementById(`pl-tgt-list-${bi}`);
  if (!list) return;
  _plComboNavIndex[`pl-tgt-list-${bi}`] = -1;
  const results = _plBlockSearchResults(query);
  _plSearchCache[bi] = results;
  let html = results.map((r, ri) =>
    `<div class="combo-item" onmousedown="_plBlockPick(${bi},${ri})">${_escHtml(r.label)} <span class="pl-ctype">${_escHtml(r.sub)}</span></div>`
  ).join('');
  const trimmed = (query || '').trim();
  if (trimmed) {
    // 검색에 안 걸리면 세 갈래로 새로 만들 수 있게 — 내부업무는 즉석 추가(마스터데이터 없음),
    // 광고주/매체사는 매출처관리·매체관리에 정식 등록해야 하는 데이터라 등록 모달을 띄운다.
    if (!results.some(r => r.type === 'internal' && r.label === trimmed)) {
      html += `<div class="combo-add" onmousedown="_plBlockPickNewInternal(${bi})">＋ "${_escHtml(trimmed)}" 새 내부 업무로 추가</div>`;
    }
    html += `<div class="combo-add" onmousedown="_plBlockPickNewSeller(${bi})">＋ "${_escHtml(trimmed)}" 광고주로 추가 (매출처 등록)</div>`;
    html += `<div class="combo-add" onmousedown="_plBlockPickNewMedia(${bi})">＋ "${_escHtml(trimmed)}" 매체사로 추가 (매체 등록)</div>`;
  }
  if (!html) { list.style.display = 'none'; return; }
  list.innerHTML = html;
  list.style.display = 'block';
}
function _plBlockPick(bi, ri) {
  const r = (_plSearchCache[bi] || [])[ri];
  const block = _plDraft.blocks[bi];
  if (!r || !block) return;
  block.scope = r.type;
  block.seller = r.seller || null;
  block.content = r.content || null;
  block.campaignId = r.campaignId || null;
  block.media = r.media || null;
  block.product = r.product || null;
  // 캠페인을 대상 검색에서 직접 골랐으면(이미 작성 중이던 항목들도) 그 캠페인을 명시적으로 걸어둔다.
  if (block.scope === 'campaign' && block.campaignId) {
    // it.media를 같이 채우면 캠페인이 걸린 항목인데도 매체가 남아있는 것처럼 취급돼(_plItemMediaList),
    // "캠페인 추가 검색" 결과가 매체와 상호배타 규칙 때문에 0건으로 막혀버렸다(2026-09-17, 사용자 리포트).
    block.items.forEach(it => { if (it.campaignId == null) { it.campaignId = block.campaignId; it.media = null; it.refMedia = []; } });
  }
  _plQwAfterTarget(block); // 빠른 작성 블록이면 사람이 대상을 고른 것 = 확인 처리
  const list = document.getElementById(`pl-tgt-list-${bi}`);
  if (list) list.style.display = 'none';
  _plRenderWriteModal();
}
function _plBlockPickNewInternal(bi) {
  const block = _plDraft.blocks[bi];
  if (!block) return;
  const q = (block.searchQuery || '').trim();
  if (!q) return;
  block.scope = 'internal'; block.seller = q; block.content = null;
  block.campaignId = null; block.media = null; block.product = null;
  _plQwAfterTarget(block);
  const list = document.getElementById(`pl-tgt-list-${bi}`);
  if (list) list.style.display = 'none';
  _plRenderWriteModal();
}
// 광고주/매체사는 마스터데이터(SELLER_DATA/MEDIA_DATA)라 즉석 추가 대신 정식 등록 모달을 띄운다.
// 저장되면 script.js의 saveSeller()/saveMedia()가 _plHandlePendingNewTarget()을 호출해 이 블록에 자동 반영.
let _plPendingNewTarget = null;
function _plBlockPickNewSeller(bi) {
  const block = _plDraft.blocks[bi];
  const q = (block?.searchQuery || '').trim();
  if (!q) return;
  const list = document.getElementById(`pl-tgt-list-${bi}`);
  if (list) list.style.display = 'none';
  // 입력한 이름이 이미 등록된 광고주와 정확히 같으면, 신규 등록 화면을 띄우는 대신 그 광고주를
  // 그대로 골라준다 — 안 그러면 빈 등록화면에서 실수로 저장할 경우 기존 브랜드 목록이 같은
  // 이름으로 덮어써져 사라진다(2026-09-21, 실사고 직전까지 갔던 문제 방지).
  if (block && SELLER_DATA.some(s => s.company === q)) {
    block.scope = 'advertiser'; block.seller = q; block.content = null;
    block.campaignId = null; block.media = null; block.product = null;
    _plQwAfterTarget(block);
    _plRenderWriteModal();
    return;
  }
  _plPendingNewTarget = { bi, kind: 'seller' };
  openSellerModal(null, '광고주');
  const companyEl = document.getElementById('sel-company');
  if (companyEl) companyEl.value = q;
}
function _plBlockPickNewMedia(bi) {
  const block = _plDraft.blocks[bi];
  const q = (block?.searchQuery || '').trim();
  if (!q) return;
  const list = document.getElementById(`pl-tgt-list-${bi}`);
  if (list) list.style.display = 'none';
  if (block && MEDIA_DATA.some(m => m.company === q)) {
    block.scope = 'media'; block.seller = null; block.content = null;
    block.campaignId = null; block.media = q; block.product = null;
    _plQwAfterTarget(block);
    _plRenderWriteModal();
    return;
  }
  _plPendingNewTarget = { bi, kind: 'media' };
  openMediaModal(null);
  const companyEl = document.getElementById('med-company');
  if (companyEl) companyEl.value = q;
}
function _plHandlePendingNewTarget(kind, company) {
  if (!_plPendingNewTarget || _plPendingNewTarget.kind !== kind || !company) return;
  const block = _plDraft.blocks[_plPendingNewTarget.bi];
  _plPendingNewTarget = null;
  if (!block) return;
  if (kind === 'seller') {
    block.scope = 'advertiser'; block.seller = company; block.content = null;
    block.campaignId = null; block.media = null; block.product = null;
  } else if (kind === 'media') {
    block.scope = 'media'; block.seller = null; block.content = null;
    block.campaignId = null; block.media = company; block.product = null;
  }
  _plQwAfterTarget(block);
  if (document.getElementById('pl-modal-write')?.classList.contains('open')) _plRenderWriteModal();
}

// 브랜드 select에서 "＋ 새로운 브랜드 등록"을 고르면 값 반영 대신 이 블록의 매출처를
// 그대로 들고 '매출처 수정' 모달을 열어 브랜드를 추가하게 한다. 셀렉트 선택 자체는 취소해야
// 하므로(block.content를 그 문자열로 바꾸면 안 됨) 다시 그려서 원래 선택값으로 되돌린다.
function _plBlockBrandSelectChange(bi, value) {
  if (value === '__new_brand__') {
    const block = _plDraft.blocks[bi];
    const idx = block ? SELLER_DATA.findIndex(s => s.company === block.seller) : -1;
    if (idx !== -1) openSellerModal(idx);
    _plRenderWriteModal();
    return;
  }
  _plBlockSetProject(bi, value);
}
// 브랜드 검색 콤보 — 광고주 검색창(_plBlockSearch/_plBlockPick)과 같은 패턴, 목록만 이 블록
// 매출처의 브랜드로 좁힌다. 선택/신규등록 반영은 기존 _plBlockBrandSelectChange를 그대로 쓴다.
let _plBlockBrandSearchCache = {};
function _plBlockBrandSearchResults(bi, query) {
  const block = _plDraft.blocks[bi];
  if (!block) return [];
  const seller = SELLER_DATA.find(s => s.company === block.seller);
  const brandNames = (seller?.brands || []).map(b => b.name).filter(Boolean);
  const q = (query || '').trim();
  return [...brandNames, '브랜드 미지정'].filter(v => !q || _plTokenMatch(v, q));
}
function _plBlockBrandSearchInput(bi, inputEl) {
  const listId = `pl-brand-list-${bi}`;
  const list = document.getElementById(listId);
  if (!list) return;
  _plComboNavIndex[listId] = -1;
  const results = _plBlockBrandSearchResults(bi, inputEl.value);
  _plBlockBrandSearchCache[bi] = results;
  let html = results.map((v, i) => `<div class="combo-item" onmousedown="_plBlockBrandPick(${bi},${i})">${_escHtml(v)}</div>`).join('');
  html += `<div class="combo-add" onmousedown="_plBlockBrandAddNew(${bi})">＋ 새로운 브랜드 등록</div>`;
  list.innerHTML = html;
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
function _plBlockBrandPick(bi, i) {
  const v = (_plBlockBrandSearchCache[bi] || [])[i];
  if (v == null) return;
  const list = document.getElementById(`pl-brand-list-${bi}`);
  if (list) list.style.display = 'none';
  _plBlockBrandSelectChange(bi, v);
}
function _plBlockBrandAddNew(bi) {
  const list = document.getElementById(`pl-brand-list-${bi}`);
  if (list) list.style.display = 'none';
  _plBlockBrandSelectChange(bi, '__new_brand__');
}
function _plBlockSetProject(bi, value) {
  const block = _plDraft.blocks[bi];
  if (!block) return;
  block.content = value || null;
  // 이미 고른 캠페인이 새 브랜드와 안 맞으면 초기화
  if (block.campaignId) {
    const c = DATA.find(x => x.id === block.campaignId);
    if (!c || (c.content || null) !== (block.content || null)) {
      block.campaignId = null; block.media = null; block.product = null;
    }
  }
  block.scope = block.campaignId ? 'campaign' : (value ? 'project' : 'advertiser');
  _plQwAfterTarget(block);
  _plRenderWriteModal();
}
function _plInternalTaskInput(bi, val) {
  const block = _plDraft.blocks[bi];
  if (block) block.content = val;
  const list = document.getElementById(`pl-task-list-${bi}`);
  if (!list) return;
  _plComboNavIndex[`pl-task-list-${bi}`] = -1;
  const raw = (val || '').trim();
  const q = raw.toLowerCase();
  const tasks = [...new Set(PL_LOGS.filter(l => l.scope === 'internal' && l.seller === block.seller && l.content).map(l => l.content))];
  const matched = q ? tasks.filter(t => t.toLowerCase().includes(q)) : tasks;
  const exact = tasks.some(t => t.toLowerCase() === q);
  // 입력값이 기존 테스크와 정확히 일치하지 않는 "새 이름"이면 맨 위에 "＋ 새 테스크로 추가"를 둔다 —
  // _plComboKeyNav가 Enter/Tab에 첫 항목을 고르므로, 이게 없으면 Enter가 '테스크 미지정'을 골라
  // 방금 친 새 테스크가 빈값으로 날아갔다(2026-11-04, 사용자 리포트). 텍스트에 따옴표가 섞여도
  // 깨지지 않게 등록 핸들러가 입력창 값을 직접 읽는다.
  const addHtml = (raw && !exact)
    ? `<div class="combo-add" onmousedown="_plInternalTaskAddNew(${bi})">＋ "${_escHtml(raw)}" 새 테스크로 추가</div>`
    : '';
  // 특정 테스크 없이 프로젝트 전체에 대한 기록도 쓸 수 있다는 걸 보여주려고, 검색어와 무관하게
  // 고정 — 브랜드 선택의 "브랜드 미지정"과 같은 취지. content를 빈 문자열로 두면
  // .filter(Boolean) 기준으로 "테스크 없음" 취급되어 목록/태그에도 안 잡힌다(2026-09-02).
  const pinnedHtml = `<div class="combo-item" style="color:var(--text3);" onmousedown="_plInternalTaskPick(${bi},'')">테스크 미지정</div>`;
  list.innerHTML = addHtml + pinnedHtml + matched.slice(0, 10).map(t => `<div class="combo-item" onmousedown="_plInternalTaskPick(${bi},'${_escHtml(t)}')">${_escHtml(t)}</div>`).join('');
  list.style.display = 'block';
}
// "＋ 새 테스크로 추가" — 입력창의 현재 값을 그대로 테스크로 확정(onmousedown에 사용자 텍스트를 끼워넣지 않아 따옴표 안전).
function _plInternalTaskAddNew(bi) {
  const input = document.getElementById(`pl-task-${bi}`);
  _plInternalTaskPick(bi, (input?.value || '').trim());
}
function _plInternalTaskPick(bi, val) {
  const block = _plDraft.blocks[bi];
  if (block) block.content = val;
  const list = document.getElementById(`pl-task-list-${bi}`);
  if (list) list.style.display = 'none';
  const input = document.getElementById(`pl-task-${bi}`);
  if (input) input.value = val;
}

function _plBlockSecondaryControl(block, bi) {
  // 광고주 > 브랜드(프로젝트)까지는 블록 헤더에서 좁혀나간다.
  if (block.scope === 'advertiser' || block.scope === 'project' || block.scope === 'campaign') {
    // 브랜드가 많은 광고주는 드롭다운을 끝까지 스크롤해야 해서, 광고주 검색창(#pl-tgt-N)과 같은
    // 검색형 콤보로 바꿨다(2026-09-17, 사용자 요청). 선택/신규등록 처리는 기존 _plBlockBrandSelectChange
    // 그대로 재사용 — 목록 구성만 바뀌었다.
    const brandSelect = `<div class="combo-wrap" style="position:relative;">
      <input type="text" class="f-sel" style="font-weight:700;" id="pl-brand-${bi}"
        value="${_escHtml(block.content || '')}" placeholder="브랜드 선택 (검색)" title="클릭하면 다시 검색"
        oninput="_plBlockBrandSearchInput(${bi}, this)" onfocus="_plBlockBrandSearchInput(${bi}, this)"
        onkeydown="_plComboKeyNav(event,'pl-brand-list-${bi}')"
        onblur="setTimeout(()=>{const l=document.getElementById('pl-brand-list-${bi}');if(l)l.style.display='none';},150)">
      <div class="combo-list" id="pl-brand-list-${bi}" style="display:none;"></div>
    </div>`;

    // 캠페인 연결은 항목별 칩(pl-media-row)으로 일원화 — 헤더 캠페인 select는 제거했다(방향 B,
    // 2026-10-28). 캠페인 상세 "+일지작성"으로 프리필된 캠페인은 첫 항목의 🔗 칩으로 보이고,
    // 바꾸려면 칩을 지우고 항목 검색에서 다시 고른다. 블록 헤더에선 광고주>브랜드까지만 좁힌다.
    // (이전엔 캠페인 scope일 때 헤더에 캠페인 select를 같이 띄워 같은 캠페인이 헤더·항목 두 곳에
    //  중복 노출되는 문제가 있었다.)
    return brandSelect;
  }
  if (block.scope === 'internal') {
    return `<div class="combo-wrap" style="position:relative;">
      <input type="text" class="f-sel" style="font-weight:700;width:140px;" id="pl-task-${bi}" value="${_escHtml(block.content || '')}" placeholder="테스크"
        oninput="_plInternalTaskInput(${bi}, this.value)" onfocus="_plInternalTaskInput(${bi}, this.value)"
        onkeydown="_plComboKeyNav(event,'pl-task-list-${bi}')">
      <div class="combo-list" id="pl-task-list-${bi}" style="display:none;"></div>
    </div>`;
  }
  return '';
}
function _plRenderBlockHtml(block, bi) {
  // 빠른 작성에서 AI가 뽑은 대상 이름을 등록 목록에서 못 찾으면 대상 칸이 비어 이름이 사라진 것처럼
  // 보였다(2026-11-23, 사용자 리포트 "밀크티가 사라져서 헷갈려") — 그 이름을 검색창에 넣어 두어
  // 보이게 하고, 누르면 바로 그 단어로 검색되게 한다. 고르기 전까지 대상은 여전히 미선택(저장 불가).
  const targetLabel = _plBlockTargetLabel(block) || (block.qw && !block.scope ? (block.qw.from || '') : '');
  const subLabel = _plBlockSubLabel(block);
  const isInternal = block.scope === 'internal';
  // media scope만 매체가 블록 자체(그 매체 전반)라 그룹핑이 의미 없음. campaign scope도 이제는 항목마다
  // 다른 캠페인/매체를 섞어 쓸 수 있어서(항목별 campaignId), 여기 포함해서 그룹핑을 허용한다.
  // 연속된 항목의 그룹 키(매체 또는 캠페인)가 같으면 행을 생략해서 "그룹 하나에 항목 여러 개"로 묶어 보인다.
  const groupableMedia = block.scope !== 'media';
  let prevGroupKey;
  const itemsHtml = block.items.map((it, ii) => {
    // 그룹 키 = 캠페인이 연결돼있으면 캠페인, 아니면 매체값 — 이게 바뀌면 새 그룹 행을 보여준다.
    // it.newMediaGroup: "+ 매체·캠페인 추가"로 만든 항목은 직전 항목과 그룹 키가 우연히 같아도(둘 다 미입력 등)
    // 강제로 새 그룹 행을 보여준다.
    const groupKey = it.campaignId ? `camp:${it.campaignId}` : `media:${it.media || ''}`;
    const showMediaRow = !groupableMedia ? (ii === 0) : (ii === 0 || groupKey !== prevGroupKey || it.newMediaGroup);
    if (groupableMedia) prevGroupKey = groupKey;
    return _plRenderItemHtml(block, bi, ii, it, showMediaRow);
  }).join('');
  return `<div class="pl-block" data-bi="${bi}">
    <div class="pl-bhead">
      <div class="combo-wrap" style="position:relative;">
        <input type="text" class="pl-tgt${block.scope ? '' : ' empty'}" id="pl-tgt-${bi}"
          value="${_escHtml(targetLabel)}" placeholder="광고주·프로젝트·매체(전반)·내부업무 검색" title="클릭하면 다시 검색"
          oninput="_plBlockSearch(${bi}, this.value)" onfocus="_plBlockSearch(${bi}, this.value)"
          onkeydown="_plComboKeyNav(event,'pl-tgt-list-${bi}')">
        <div class="combo-list" id="pl-tgt-list-${bi}" style="display:none;"></div>
      </div>
      ${_plBlockSecondaryControl(block, bi)}
      ${isInternal ? '<span class="tag pl-inner">내부 업무</span>' : ''}
      ${subLabel ? `<span class="form-hint">${_escHtml(subLabel)}</span>` : ''}
      <span class="pl-x" style="margin-left:auto;" onclick="_plRemoveBlock(${bi})">✕ 블록 삭제</span>
    </div>
    <div class="pl-bbody">
      ${_plQwBlockBarHtml(block, bi)}
      ${itemsHtml}
      <div class="pl-add" onclick="_plAddItem(${bi})">＋ 항목 추가${groupableMedia ? ' (같은 매체/캠페인)' : ''}</div>
      ${groupableMedia ? `<div class="pl-add pl-add-group" onclick="_plAddMediaGroup(${bi})">＋ 매체/캠페인 추가</div>` : ''}
    </div>
  </div>`;
}

// 항목의 대상 칸 — scope='media'는 블록 자체가 이미 그 매체를 가리키므로 "전반" 표시만. 그 외에는
// 매체 여러 개 또는 캠페인 여러 개를 한 검색창에서 고른다. 매체·캠페인은 상호배타적이지만, 둘 다
// 몇 개를 고르느냐로 단일값/배열 필드가 자동으로 바뀐다(캠페인: campaignId↔refCampaigns, 매체:
// media↔refMedia — 2026-09-16, 매체도 캠페인과 같은 방식으로 복수 등록 가능하게 확장). 1개는
// 단일 필드에 직접등록, 2개 이상은 배열 필드로 이동. 이 규칙은 뺄 때도 똑같이 적용되어(_plItemSetCamps/
// _plItemSetMedia), 2개 중 하나를 지워 1개만 남으면 다시 단일값으로 전환된다.
function _plItemCampsList(it) {
  return it.campaignId ? [it.campaignId] : (it.refCampaigns || []);
}
function _plItemSetCamps(it, ids) {
  if (!ids.length) {
    // 캠페인을 다 지웠을 때 it.media가 예전에 남아있으면(아래 1개 분기가 예전엔 여기 채워뒀었음)
    // 매체 칩이 갑자기 남아있는 것처럼 보이는 버그가 있었다 — 여기서도 같이 비운다(2026-09-17, 사용자 리포트).
    it.campaignId = null; it.refCampaigns = []; it.media = null; it.refMedia = [];
  } else if (ids.length === 1) {
    // 캠페인을 직접등록하면 매체는 저장 시점에 그 캠페인 것으로 자동판단되므로(plSaveLog의 itemCamp.media)
    // 여기서 it.media를 채워둘 필요가 없다 — 채워두면 나중에 이 캠페인을 지웠을 때 매체만 남는 문제가 생긴다.
    it.campaignId = ids[0]; it.refCampaigns = [];
    it.media = null; it.refMedia = [];
  } else {
    it.campaignId = null; it.refCampaigns = ids;
    it.media = null; it.refMedia = []; // 화면 표시용 매체는 저장/조회 시점에 참조 캠페인들로부터 자동판단(_plResolveRefMedia)
  }
}
// 참조 캠페인(2개 이상)은 광고주/프로젝트 단계 블록에서만 허용한다 — scope==='campaign' 블록은
// 이미 그 자체가 캠페인 하나(block.campaignId)로 좁혀진 상태라, 항목이 참조 다중선택으로 빠지면
// plSaveLog에서 scope가 block.scope('campaign')로 남으면서 campaignId는 block의 원래 캠페인을
// 가리키는 채로 refCampaignIds만 따로 도는 모순된 문서가 만들어진다. scope==='internal'도 같은 이유로 제외.
function _plItemMultiCampEligible(block) {
  return block.scope === 'advertiser' || block.scope === 'project';
}
// 매체도 캠페인처럼 여러 개 등록 가능 — 1개는 it.media(단일값), 2개 이상은 it.refMedia(배열)에
// 담는다. campaignId/refCampaigns와 완전히 같은 구조(2026-09-16, 사용자 요청 "매체도 캠페인처럼").
function _plItemMediaList(it) {
  return it.media ? [it.media] : (it.refMedia || []);
}
function _plItemSetMedia(it, names) {
  if (!names.length) {
    it.media = null; it.refMedia = [];
  } else if (names.length === 1) {
    it.media = names[0]; it.refMedia = [];
  } else {
    it.media = null; it.refMedia = names;
  }
}
function _plItemTargetField(block, bi, ii, it) {
  // 블록 대상(#pl-tgt-N)을 아직 안 골랐으면 항목 검색창 자체를 잠근다 — 대상 선택 전에 매체/캠페인부터
  // 고르고 저장을 눌렀다가 "대상을 선택해주세요" 경고를 뒤늦게 마주치는 문제가 있었다(2026-09-17,
  // 사용자 문의 — '매체 전반'을 쓰려던 사람이 여기부터 채우려다 저장이 막힘). 매체를 원하면 위쪽
  // 대상 검색창에서 먼저 매체를 골라야 블록 자체가 그 매체를 가리키게 된다.
  if (!block.scope) {
    return `<span class="form-hint" style="font-size:11.5px;">먼저 위에서 광고주·매체(전반)·내부업무를 선택하세요</span>`;
  }
  if (block.scope === 'media') {
    return `<span class="form-hint" style="font-size:11px;">전반</span>`;
  }
  const camps = _plItemCampsList(it);
  const medias = _plItemMediaList(it);
  // 매체를 하나 이상 골랐고 캠페인은 안 골랐으면(상호배타) 캠페인과 똑같이 칩+검색창을 계속 보여줘
  // 더 추가할 수 있게 한다(2026-09-16, 사용자 요청 — 기존엔 여기서 검색창 없이 잠겼었음).
  if (medias.length && !camps.length) {
    const mediaChipsHtml = medias.map((m, mi) =>
      `<span class="tag pl-media">${_escHtml(m)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plItemTargetRemoveMedia(${bi},${ii},${mi})" title="선택 해제">✕</span></span>`
    ).join('');
    return `<div class="pl-reftags combo-wrap">
      ${mediaChipsHtml}
      <input type="text" id="pl-med-${bi}-${ii}" placeholder="🔍 관련 매체 추가 검색" autocomplete="off"
        oninput="_plItemTargetSearchInput(${bi},${ii},this)" onfocus="_plItemTargetSearchInput(${bi},${ii},this)"
        onkeydown="_plComboKeyNav(event,'pl-med-list-${bi}-${ii}')"
        onblur="setTimeout(()=>{const l=document.getElementById('pl-med-list-${bi}-${ii}');if(l)l.style.display='none';},150)">
      <div class="combo-list" id="pl-med-list-${bi}-${ii}" style="display:none;"></div>
    </div>`;
  }
  const multiEligible = _plItemMultiCampEligible(block);
  // 호버해야만 보이던 날짜/매체/상품 정보를 툴팁 대신 라벨에 그대로 풀어 쓴다 —
  // "09.15 롯데카드 LMS (C-2026-1728)" 형태(2026-09-17, 사용자 요청).
  const chipsHtml = camps.map((cid, ci) => {
    const c = DATA.find(x => x.id === cid);
    const sub = c ? `${(c.date || '').slice(5, 10).replace('-', '.')} ${c.media || ''} ${c.product || ''}`.replace(/\s+/g, ' ').trim() : '';
    const label = sub ? `${sub} (${cid})` : cid;
    return `<span class="tag pl-ref">🔗 ${_escHtml(label)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plItemTargetRemoveCamp(${bi},${ii},${ci})">✕</span></span>`;
  }).join('');
  // 캠페인을 이미 하나 골랐고 더 추가할 수 없는 블록은 검색창을 접는다. 단 campaign scope(캠페인
  // 상세 진입)는 "하나 더 추가 → 참조로 전환"을 허용하려고 검색창을 계속 열어둔다(_plItemTargetPick에서
  // 2개째를 고르는 순간 블록을 브랜드 단계로 강등하고 둘 다 참조로 바꾼다, 2026-10-28).
  if (camps.length && !multiEligible && block.scope !== 'campaign') {
    return `<div class="pl-reftags combo-wrap">${chipsHtml}</div>`;
  }
  const ph = camps.length ? '🔍 관련 캠페인 추가 검색' : '🔍 관련 매체 또는 캠페인 검색';
  return `<div class="pl-reftags combo-wrap">
    ${chipsHtml}
    <input type="text" id="pl-med-${bi}-${ii}" placeholder="${ph}" autocomplete="off"
      oninput="_plItemTargetSearchInput(${bi},${ii},this)" onfocus="_plItemTargetSearchInput(${bi},${ii},this)"
      onkeydown="_plComboKeyNav(event,'pl-med-list-${bi}-${ii}')"
      onblur="setTimeout(()=>{const l=document.getElementById('pl-med-list-${bi}-${ii}');if(l)l.style.display='none';},150)">
    <div class="combo-list" id="pl-med-list-${bi}-${ii}" style="display:none;"></div>
  </div>`;
}
function _plItemTargetRemoveMedia(bi, ii, mi) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  const medias = _plItemMediaList(it);
  medias.splice(mi, 1);
  _plItemSetMedia(it, medias);
  _plRenderWriteModal();
}
function _plItemTargetRemoveCamp(bi, ii, ci) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  if (!it) return;
  const camps = _plItemCampsList(it);
  camps.splice(ci, 1);
  _plItemSetCamps(it, camps);
  // 캠페인 상세 "+일지작성"으로 들어온(scope==='campaign') 블록에서 그 원래 캠페인을 블록 어디서도
  // 더 안 쓰게 되면, 블록을 브랜드(광고주/프로젝트) 단계로 강등한다 — 그래야 "브랜드 단계 작성"과
  // 완전히 같아져서 (1) 캠페인 복수 참조(multiEligible)가 가능해지고 (2) 숨은 block.campaignId
  // 폴백으로 원래 캠페인에 다시 붙는 일이 없어진다(2026-10-28). 예전 헤더 캠페인 select의
  // "선택 해제"가 하던 강등을, select 제거(방향 B) 후 칩 삭제 경로로 옮긴 것.
  if (block && block.scope === 'campaign' && block.campaignId
      && !block.items.some(x => _plItemCampsList(x).includes(block.campaignId))) {
    block.campaignId = null; block.media = null; block.product = null;
    block.scope = block.content ? 'project' : 'advertiser';
  }
  _plRenderWriteModal();
}

// ── 항목 / ㄴ 하위줄 ──
function _plRenderItemHtml(block, bi, ii, it, showMediaRow) {
  const ph = PL_SUMMARY_PH[it.logType] || '';
  const typeSelHtml = `<select class="pl-mini" style="font-weight:700;" onchange="_plItemTypeChange(${bi},${ii},this.value)">${_plTypeSelectOptions(it.logType)}</select>`;
  // 빠른 작성으로 채워진 항목은 유형·진척률에 'AI'(그대로) / '수정'(사람이 바꿈) 표시
  const typeFieldHtml = it.qwOrig ? `<div class="pl-qw-fld">${typeSelHtml}${_plQwItemChip(it, 'type')}</div>` : typeSelHtml;
  // 새 그룹이 시작되는 항목(showMediaRow)은 "+ 항목 추가"로 이어붙인 항목과 구분되게 위쪽 경계를 다르게
  // 준다 — 첫 항목(ii===0)은 바로 위가 블록 헤더라 이미 경계가 있으니 제외.
  const isNewGroup = showMediaRow && ii > 0;
  const stageOn = _plStageOn('w', bi, ii);
  const pctHtml = `<div class="pl-pct-wrap${it.resolveChecked ? ' pl-pct-locked' : ''}"><input type="text" id="pl-pct-w-${bi}-${ii}" class="pl-mini pl-pct" placeholder="진척률" value="${it.progress ?? ''}" ${it.resolveChecked ? 'disabled' : ''}
        oninput="_plItemField(${bi},${ii},'progress',this.value);_plStageSyncFromInput('w',${bi},${ii})"><span class="pl-pct-suffix">%</span>${_plQwItemChip(it, 'progress')}</div>`;
  // 대상 칸(매체/캠페인)은 항목마다 서로 다를 수 있어(참조 캠페인은 항목별로 독립) showMediaRow와
  // 무관하게 항상 보여준다 — showMediaRow는 위쪽 구분선(isNewGroup) 표시에만 쓰인다.
  // 참조 원본 카드(pl-ref-card, 이어쓰기 대상)가 있으면 대상 칸(pl-media-row)보다 먼저 보이게
  // 순서를 바꾼다 — "무엇을 이어쓰는지"가 매체/캠페인 검색창보다 먼저 눈에 들어와야 함(2026-09-16, 사용자 요청).
  return `<div class="pl-item${isNewGroup ? ' pl-newgroup' : ''}" data-bi="${bi}" data-ii="${ii}">
    ${_plRefLogCardHtml(it.refLog)}
    ${_plContAiHtml(bi, ii, it)}
    ${_plQwContSuggestHtml(block, bi, ii, it)}
    <div class="pl-media-row">${_plItemTargetField(block, bi, ii, it)}</div>
    <div class="pl-irow${stageOn ? ' pl-irow-nopct' : ''}">
      ${typeFieldHtml}
      <input type="text" class="pl-mini" maxlength="60" placeholder="${_escHtml(ph)}" value="${_escHtml(it.summary || '')}"
        oninput="_plItemField(${bi},${ii},'summary',this.value);_plMediaTipSync('w',${bi},${ii})">
      ${stageOn ? '' : pctHtml}
      <span class="pl-x" onclick="_plRemoveItem(${bi},${ii})">✕</span>
    </div>
    ${_plStageRowHtml('w', bi, ii, pctHtml)}
    ${_plDetailRowsHtml(it.detail, 'w', bi, ii)}
    ${_plMediaTipHtml('w', bi, ii)}
    ${_plSplitRowHtml(block, bi, ii, it)}
    ${_plItemResolveHtml(bi, ii, it)}
    ${_plRenderItemAttachSection(bi, ii, it)}
  </div>`;
}
// 이어쓰기 항목(it.refLog 있음)에만 보이는 "완료 처리" 체크박스 — 수정 모달의 대응 기록 체크박스와
// 같은 개념이지만, continuedFromId 체인은 _plLogOpen이 "다음에 이어진 기록이 있으면 이전 건 자동으로
// 닫힘 처리"하므로 별도로 원본 문서를 덮어쓸 필요 없이 이 항목 자신의 진척률만 100으로 채우면 된다
// (2026-09-10, 통합안 반영 — threadId 쪽의 isResolution+원본 갱신 로직보다 훨씬 단순함).
function _plItemResolveHtml(bi, ii, it) {
  if (!it.refLog) return '';
  return `<label class="pl-resolve-row${it.resolveChecked ? ' checked' : ''}">
    <input type="checkbox" ${it.resolveChecked ? 'checked' : ''} onchange="_plItemToggleResolve(${bi},${ii})"> 이 기록으로 완료 처리
  </label>`;
}
function _plItemToggleResolve(bi, ii) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  it.resolveChecked = !it.resolveChecked;
  if (it.resolveChecked) it.progress = 100;
  _plRenderWriteModal();
}

// 이어쓰기로 만들어진 항목(it.refLog)에만 보이는, 이전 기록의 읽기전용 참조 카드 — 새 항목은
// 이제 빈 칸에서 시작하므로, "무엇을 이어쓰는지" 잊지 않도록 위에 고정으로 띄워둔다.
function _plRefLogCardHtml(refLog) {
  if (!refLog) return '';
  const dateShort = _escHtml((refLog.logDate || '').slice(2).replace(/-/g, '.'));
  const progHtml = refLog.progress != null ? `<span class="pl-ref-prog">${refLog.progress}%</span>` : '';
  const subHtml = (refLog.detail || []).filter(d => (d.text || '').trim()).map(d =>
    `<div class="pl-ref-sub"><span class="pl-ref-sub-l">ㄴ${d.label ? ' ' + _escHtml(d.label) : ''}</span><span style="white-space:pre-line;">${_escHtml(d.text)}</span></div>`
  ).join('');
  return `<div class="pl-ref-card">
    <div class="pl-ref-label">🔒 이전 기록 · 참고용, 수정 불가 <span style="color:var(--red);">* 해당 일지의 가장 최신 기록을 불러옵니다.</span></div>
    <div class="pl-ref-top"><span class="f-mono">${dateShort}</span><span class="badge pl-lg-${refLog.logType}">${_escHtml(_plTypeLabel(refLog.logType || ''))}</span>${progHtml}</div>
    <div class="pl-ref-text">${_escHtml(refLog.summary || '')}</div>${subHtml}
  </div>`;
}
// ── ㄴ 상세내용 입력: 항목당 textarea 1개, 줄바꿈 하나 = ㄴ 항목 하나 ──
// 예전엔 ㄴ마다 textarea를 만들고 "ㄴ 추가" 버튼으로 늘렸는데, 한 textarea에 여러 줄을 쓰는 방식으로
// 바꿨다(2026-10-27, 사용자 요청). 저장 모델(detail:[{label,text}])은 그대로라 기존 일지의 표시·
// 라벨은 안 깨진다 — 입력 UI만 바뀜. label은 새로 입력받지 않고(거의 안 쓰여 폐지), 과거에 라벨이
// 붙어 저장된 기록을 수정 화면에서 열면 "라벨: 내용" 형태의 텍스트로 합쳐 보여줘(데이터 유실 없이)
// 저장 시 text로 흡수된다.
// ㄴ 상세내용: 한 줄 = ㄴ 항목 1개. Enter로 다음 ㄴ 줄 추가, 빈 줄에서 Backspace로 삭제.
// 작성 모달(ctx='w', a=bi,b=ii) / 수정 모달 본문(ctx='e') / 수정 모달 추가항목(ctx='x', a=ei)이 공유한다.
// 저장 모델(detail:[{label,text}])은 그대로. 과거 라벨은 "라벨: 내용" 텍스트로 합쳐 보여 유실 없이 흡수.
function _plDetailCtxArr(ctxKey, a, b) {
  let it = null;
  if (ctxKey === 'w') it = _plDraft.blocks[a]?.items[b];
  else if (ctxKey === 'e') it = _plEditDraft;
  else if (ctxKey === 'x') it = _plEditDraft?.extraItems?.[a];
  if (!it) return null;
  if (!it.detail) it.detail = [];
  return it.detail;
}
function _plDetailCtxRerender(ctxKey) {
  if (ctxKey === 'w') _plRenderWriteModal();
  else _plEditRerender();
}
// ① 하위줄 안내 문구 — 첫 줄은 상대 반응·결과, 둘째 줄은 다음 할 일(2026-11-23). 새 항목은 빈 줄 2개로
// 시작한다(_plEmptyItem). 빈 줄은 저장 시 걸러지므로 안 쓰면 그냥 무시된다.
const PL_DETAIL_PH = ['상대 반응·결과 (예: 삼성 약 7만 / 하나 미회신)', '다음 할 일 (예: 하나카드 내일 재요청, 금요일까지 광고주 안내)'];
function _plDetailRowsHtml(detail, ctxKey, a, b) {
  const rows = (detail && detail.length) ? detail : [{ label: '', text: '' }];
  return rows.map((d, di) => {
    const id = `pl-dt-${ctxKey}-${a}-${b}-${di}`;
    const text = d.label ? `${d.label}: ${d.text || ''}` : (d.text || '');
    const ph = PL_DETAIL_PH[di] || '상세 내용';
    return `<div class="pl-sub" style="grid-template-columns:22px 1fr 24px;align-items:start;"><span class="pl-m" style="margin-top:7px;">ㄴ</span>
      <textarea id="${id}" class="pl-mini pl-dt-ta" rows="${Math.max(1, String(text).split('\n').length)}" placeholder="${_escHtml(ph)}" title="Enter=다음 ㄴ 줄 추가, Shift+Enter=줄바꿈"
        style="resize:none;font-family:inherit;line-height:1.4;overflow:hidden;"
        oninput="_plDetailRowInput('${ctxKey}',${a},${b},${di},this.value);_plAutoGrowTextarea(this)"
        onkeydown="_plDetailRowKey(event,'${ctxKey}',${a},${b},${di})">${_escHtml(text)}</textarea>
      <span class="pl-x" style="margin-top:7px;" onclick="_plDetailRowRemove('${ctxKey}',${a},${b},${di})">✕</span>
    </div>`;
  }).join('');
}
function _plDetailRowFocus(ctxKey, a, b, di) {
  setTimeout(() => {
    const el = document.getElementById(`pl-dt-${ctxKey}-${a}-${b}-${di}`);
    if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
  }, 0);
}
function _plDetailRowInput(ctxKey, a, b, di, val) {
  const arr = _plDetailCtxArr(ctxKey, a, b);
  if (!arr) return;
  arr[di] = { label: '', text: val };
  _plMediaTipSync(ctxKey, a, b);
}
function _plDetailRowKey(e, ctxKey, a, b, di) {
  const arr = _plDetailCtxArr(ctxKey, a, b);
  if (!arr) return;
  if (e.key === 'Enter' && !e.shiftKey) {
    // Enter → 새 ㄴ 항목 추가 (Shift+Enter는 기본동작 유지 = textarea 내부 줄바꿈)
    e.preventDefault();
    arr.splice(di + 1, 0, { label: '', text: '' });
    _plDetailCtxRerender(ctxKey);
    _plDetailRowFocus(ctxKey, a, b, di + 1);
  } else if (e.key === 'Backspace' && !(arr[di] && arr[di].text) && arr.length > 1) {
    e.preventDefault();
    arr.splice(di, 1);
    _plDetailCtxRerender(ctxKey);
    _plDetailRowFocus(ctxKey, a, b, Math.max(0, di - 1));
  }
}
function _plDetailRowRemove(ctxKey, a, b, di) {
  const arr = _plDetailCtxArr(ctxKey, a, b);
  if (!arr) return;
  if (arr.length > 1) arr.splice(di, 1); else arr[0] = { label: '', text: '' };
  _plDetailCtxRerender(ctxKey);
}

// d.label(하위기록 카테고리)은 더 이상 새로 입력되지 않는다(라벨 선택 UI 폐지, 2026-09-10). 과거에
// 라벨이 붙어 저장된 기록만 값이 남아있고, 수정 화면에서 열면 _plDetailRowsHtml이 "라벨: 내용"으로
// 합쳐 보여준 뒤 저장 시 text로 흡수한다(데이터 유실 없음). 구 입력 함수들(_plRenderSubHtml/
// _plEditSubHtml/_plSubField/_plAddSub 등)은 textarea 통합(2026-10-27) 후 삭제됨(2026-10-28).

// ── 필드 갱신 (구조 변경 없음 → 리렌더 없이 값만 갱신) ──
function _plItemField(bi, ii, field, val) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  it[field] = val;
}

// ── 구조 변경 (항목/ㄴ/블록 추가·삭제 → 리렌더) ──
function _plItemTypeChange(bi, ii, val) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  it.logType = val;
  // 이슈/회고를 고르면 "상황/원인/영향" 등 3개짜리 ㄴ 추가 줄을 자동으로 만들어주던 동작을
  // 없앴다 — 작성 화면엔 라벨 선택 UI 자체가 없어져서(2026-09-10) 왜 빈 칸 3개가 갑자기
  // 생기는지 알 수 없었고, 필요하면 "ㄴ 추가"로 직접 만들면 된다(2026-09-10, 사용자 요청).
  _plRenderWriteModal();
}
// 항목/매체·캠페인/블록 추가 버튼을 눌렀을 때 새로 생긴 게 뭔지 눈에 잘 안 띈다는 피드백 —
// 알림 "일지 보기 →" 점프에 쓰던 것과 같은 스크롤+반짝임(pl-jump-flash)을 재사용한다.
function _plFlashScrollTo(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('pl-jump-flash');
  setTimeout(() => el.classList.remove('pl-jump-flash'), 1500);
}
function _plAddItem(bi) {
  const block = _plDraft.blocks[bi];
  if (!block) return;
  const newItem = _plEmptyItem();
  // 직전 항목과 같은 매체/캠페인으로 이어서 작성하는 경우가 흔해서, 그 값을 그대로 이어받는다
  // (다르면 아래 "+ 매체·캠페인 추가"로 새 그룹을 시작하면 됨). 직전 항목이 참조 캠페인 여러 개
  // 상태였으면 그 목록도 같이 이어받아야 "이어쓰기"가 빈 대상으로 시작되지 않는다.
  const lastItem = block.items[block.items.length - 1];
  if (lastItem) {
    newItem.media = lastItem.media;
    newItem.campaignId = lastItem.campaignId;
    newItem.refCampaigns = [...(lastItem.refCampaigns || [])];
  }
  block.items.push(newItem);
  const newIi = block.items.length - 1;
  _plRenderWriteModal();
  _plFlashScrollTo(`#pl-w-blocks .pl-item[data-bi="${bi}"][data-ii="${newIi}"]`);
}
// "+ 매체/캠페인 추가" — 새 그룹의 시작 항목만 비운 채로 밀어넣는다. 실제 매체/캠페인 선택은 그
// 항목 자신의 대상 칸(_plItemTargetField → _plItemTargetSearchInput)에서 검색해서 고른다.
function _plAddMediaGroup(bi) {
  const block = _plDraft.blocks[bi];
  if (!block) return;
  const newItem = _plEmptyItem();
  newItem.newMediaGroup = true;
  block.items.push(newItem);
  const newIi = block.items.length - 1;
  _plRenderWriteModal();
  _plFlashScrollTo(`#pl-w-blocks .pl-item[data-bi="${bi}"][data-ii="${newIi}"]`);
}
// ── 항목의 대상 칸 검색 — 매체명과 이 블록의 광고주/프로젝트에 속한 캠페인을 하나의 검색으로 같이
// 보여준다. 매체·캠페인은 상호배타적이라, 한쪽을 하나라도 골랐으면 다른 쪽은 결과에서 아예 뺀다
// (_plItemTargetSearchResults) — 이미 고른 매체/캠페인도 중복 선택 안 되게 결과에서 제외한다.
let _plItemTargetSearchCache = {};
function _plItemTargetSearchResults(block, it, query) {
  const q = (query || '').trim();
  const camps = _plItemCampsList(it);
  const medias = _plItemMediaList(it);
  const alreadyCamp = new Set(camps);
  const alreadyMedia = new Set(medias);
  // 매체는 캠페인을 아직 안 고른 항목에서만(상호배타), 그리고 뭔가 입력했을 때만 섞어 보여준다 —
  // 빈 포커스의 기본 목록은 캠페인만 깔끔하게 보여준다.
  const mediaResults = (camps.length || !q) ? [] : _plMediaNames()
    .filter(m => !alreadyMedia.has(m))
    .filter(m => _plTokenMatch(m, q))
    .map(m => ({ type: 'media', label: m, sub: '매체', media: m }));
  // 캠페인 범위: 빈 포커스 → 이 블록의 광고주·브랜드 캠페인(기본 목록). 입력하면 → 전체 캠페인에서 검색
  // (관련 캠페인은 이 브랜드가 아닐 수 있으므로, 2026-10-28). 전체검색 결과는 라벨에 광고주·브랜드도 붙여 구분한다.
  const pool = q
    ? DATA
    : DATA.filter(c => (c.seller || c.adv) === block.seller && (c.content || null) === (block.content || null));
  const campResults = medias.length ? [] : pool
    .filter(c => c.status !== '삭제' && !alreadyCamp.has(c.id))
    .filter(c => !q || _plTokenMatch(`${c.id} ${c.seller || c.adv || ''} ${c.content || ''} ${c.media || ''} ${c.product || ''} ${(c.date || '').slice(0, 10)}`, q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map(c => {
      const sub = `${(c.date || '').slice(5, 10).replace('-', '.')} ${c.media || ''} ${c.product || ''}`.replace(/\s+/g, ' ').trim();
      // 전체검색일 때만 출처(광고주·브랜드)를 앞에 붙여 다른 브랜드 캠페인을 구분할 수 있게 한다.
      const owner = q ? `${c.seller || c.adv || ''}·${c.content || ''} `.replace(/\s+/g, ' ') : '';
      return { type: 'campaign', label: `${owner}${sub}${sub ? ' ' : ''}(${c.id})`.trim(), sub: '캠페인', campaignId: c.id };
    });
  return [...mediaResults, ...campResults].slice(0, 30);
}
function _plItemTargetSearchInput(bi, ii, inputEl) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  const listId = `pl-med-list-${bi}-${ii}`;
  const list = document.getElementById(listId);
  if (!block || !it || !list) return;
  // 빈 입력(포커스만)에서도 기본 목록(이 브랜드 캠페인)을 보여준다 — 예전엔 아무것도 안 떠서
  // 검색창이 죽은 것처럼 보였다(2026-10-28). 입력하면 전체 캠페인/매체로 넓혀 검색된다.
  const results = _plItemTargetSearchResults(block, it, inputEl.value);
  _plItemTargetSearchCache[`${bi}-${ii}`] = results;
  _plComboNavIndex[listId] = -1;
  if (!results.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = results.map((r, i) =>
    `<div class="combo-item" onmousedown="_plItemTargetPick(${bi},${ii},${i})">${_escHtml(r.label)}<span class="pl-ctype">${_escHtml(r.sub)}</span></div>`
  ).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
function _plItemTargetPick(bi, ii, i) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  const r = (_plItemTargetSearchCache[`${bi}-${ii}`] || [])[i];
  if (!block || !it || !r) return;
  if (r.type === 'media') {
    _plItemSetMedia(it, [..._plItemMediaList(it), r.media]);
    it.campaignId = null; it.refCampaigns = [];
  } else if (_plItemMultiCampEligible(block)) {
    _plItemSetCamps(it, [..._plItemCampsList(it), r.campaignId]);
  } else if (block.scope === 'campaign' && _plItemCampsList(it).length >= 1) {
    // 캠페인 상세 진입(campaign scope)에서 이미 캠페인이 있는데 '하나 더' 고른 경우:
    // 2개 이상이 되는 순간 블록을 브랜드(광고주/프로젝트) 단계로 강등하고, 캠페인들을 모두 참조로
    // 전환한다 — 이러면 block.campaignId 폴백 충돌(원래 캠페인이 campaignId와 refCampaignIds에
    // 동시에 박혀 중복 표시)이 안 생긴다. 하나로 다시 줄이면(_plItemSetCamps) 자동으로 직접등록으로
    // 돌아간다(2026-10-28, 사용자 요청: "1개=해당 캠페인 일지, 2개 이상=참조").
    block.campaignId = null; block.media = null; block.product = null;
    block.scope = block.content ? 'project' : 'advertiser';
    _plItemSetCamps(it, [..._plItemCampsList(it), r.campaignId]);
  } else {
    // 참조 다중선택이 안 되는 블록(media 등)에서는 새로 고른 캠페인 하나로 그대로 교체.
    // 매체는 채워두지 않는다 — 저장 시점에 캠페인 것으로 자동판단되고, 채워두면 이 캠페인을 나중에
    // 지웠을 때 매체 칩만 남는 문제가 생긴다(2026-09-17, 사용자 리포트).
    it.campaignId = r.campaignId; it.refCampaigns = [];
    it.media = null; it.refMedia = [];
  }
  const list = document.getElementById(`pl-med-list-${bi}-${ii}`);
  if (list) list.style.display = 'none';
  _plRenderWriteModal();
}
function _plRemoveItem(bi, ii) {
  const block = _plDraft.blocks[bi];
  if (!block) return;
  block.items.splice(ii, 1);
  if (!block.items.length) block.items.push(_plEmptyItem());
  _plRenderWriteModal();
}
function _plAddBlock() {
  _plDraft.blocks.push(_plEmptyBlock());
  const newBi = _plDraft.blocks.length - 1;
  _plRenderWriteModal();
  _plFlashScrollTo(`#pl-w-blocks .pl-block[data-bi="${newBi}"]`);
}
function _plRemoveBlock(bi) {
  _plDraft.blocks.splice(bi, 1);
  if (!_plDraft.blocks.length) _plDraft.blocks.push(_plEmptyBlock());
  _plRenderWriteModal();
}

// ── 작성 모달 오른쪽 패널: 내가 최근에 쓴 미완료(진척률 100% 미만) 일지 — 어제 하다 만 일을
// 오늘 또 까먹고 새로 이슈화하는 대신, 보면서 바로 "이어쓰기"로 이어 쓸 수 있게 해준다.
function _plContinueCandidates() {
  // 이미 "이어쓰기"로 다음 기록이 만들어진 로그는 더 이상 미완료 후보가 아니다 — 그날그날의 기록을
  // 덮어쓰지 않고 각자 별개 문서로 남기는 방식이라(진척률도 옛 값 그대로), 최신 진행 상황은 그 다음
  // 기록이 대신하므로 옛 것은 여기서 빠져야 "같은 일이 두 번" 뜨지 않는다.
  // 기간 제한(예전엔 최근 2주)은 두지 않는다 — 몇 달 전에 시작해놓고 잊어버린 일도 계속 눈에
  // 띄어야 이 패널의 목적("깜빡한 미완료 일 다시 이어쓰기")에 맞는다(2026-09-14, 사용자 요청).
  const continuedIds = _plContinuedIdSet();
  return PL_LOGS.filter(l => {
    if (l.writerId !== currentUser?.id) return false;
    if (l.progress == null || l.progress >= 100) return false; // 이슈·요청 자신이 이미 완료(=진척률 100)면 여기서 걸러짐
    if (continuedIds.has(l.id)) return false;
    if (l.threadId) {
      const issue = PL_LOGS.find(x => x.id === l.threadId);
      if (issue && !_plIsOpenIssue(issue)) return false; // 원본 이슈가 이미 닫혀서 더 이어갈 게 없음
    }
    return true;
  }).slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
// 로그 자신이 진행중 이슈·요청이면 그 로그를, 대응/해결 기록이면 threadId가 가리키는 원본 이슈를 반환.
// 원본이 이미 완료 처리됐으면(더 이상 대응을 받지 않으므로) null.
function _plContinueOpenIssue(log) {
  const issue = log.threadId ? PL_LOGS.find(l => l.id === log.threadId) : log;
  return _plIsOpenIssue(issue) ? issue : null;
}
function _plRenderWriteContinuePanel() {
  const el = document.getElementById('pl-w-continue-list');
  if (!el) return;
  const logs = _plContinueCandidates();
  el.innerHTML = logs.length ? logs.map(l => {
    const isOpenIssue = !!_plContinueOpenIssue(l);
    const contBtnLabel = isOpenIssue ? '💬 대응 작성하기' : '↩ 이어쓰기';
    return `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:8px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
        <span class="f-mono" style="font-size:10.5px;color:var(--text3);">${_escHtml((l.logDate || '').slice(2).replace(/-/g, '.'))}</span>
        <span style="font-size:11px;font-weight:700;color:var(--accent);">${l.progress}%</span>
      </div>
      <div style="font-size:12px;font-weight:600;margin-bottom:3px;"><span class="badge pl-lg-${l.logType}" style="margin-right:4px;vertical-align:middle;">${_escHtml(_plTypeLabel(l.logType))}</span>${_plDateBlockLabel({ scope: l.scope, seller: l.seller, content: l.content, campaignId: l.campaignId, media: l.media })}</div>
      <div style="font-size:11.5px;color:var(--text2);margin-bottom:6px;white-space:pre-line;">${_escHtml(l.summary || '')}</div>
      <button class="btn btn-outline btn-sm" style="width:100%;" onclick="_plContinueFromLog('${l.id}')">${contBtnLabel}</button>
    </div>
  `;}).join('') : `<div style="text-align:center;padding:24px 0;color:var(--text3);font-size:12px;">해당 조건의 일지가 없습니다.</div>`;
}
// 이미 다른 기록으로 이어써진(=체인의 끝이 아닌) 옛 기록에서 또 이어쓰면, 같은 조상에서 갈라지는
// 곁가지가 생겨서 서로 무관한 형제 브랜치까지 "관련 기록" 타임라인에 같이 뜨는 혼란이 생긴다
// (2026-09-10, 494에서 다시 이어써서 495→496 가지와 497 가지가 갈라진 실제 사례로 발견) — 항상 그
// 체인의 실제 최신 기록으로 자동 이동시켜서 곁가지 자체가 생기지 않게 막는다.
function _plContinueTarget(log) {
  if (!log || !_plContinuedIdSet().has(log.id)) return log;
  const chain = _plContinueChainNodes(log);
  const tail = chain[chain.length - 1];
  if (tail && tail.id !== log.id) {
    toast(`이미 이어써진 기록입니다 — 최신 기록(${_escHtml(tail.logDate || '')} ${_escHtml(tail.summary || '')})에서 이어씁니다`, 'ok');
    return tail;
  }
  return log;
}
function _plContinueFromLog(logId) {
  const log = _plContinueTarget(PL_LOGS.find(l => l.id === logId));
  if (!log) return;
  const block = _plEmptyBlock({
    scope: log.scope, seller: log.seller || null, content: log.content || null,
    campaignId: log.campaignId || null, product: log.product || null,
    media: log.scope === 'media' ? (log.media || null) : null,
  });
  // 이슈/요청을 이어쓰면 새 이슈를 또 만드는 게 아니라 그에 대한 대응이므로 기본 유형을 '대응'으로
  // 맞춰준다 — 그 외(운영 등)는 원래 유형을 그대로 이어간다. 예전엔 이슈를 이어쓰면 threadId로 묶이는
  // 별도의 "대응 작성하기" 모달(수정 모달 재사용)로 갔었는데, 이어쓰기 모달 하나로 통일하면서 그 모달이
  // 하던 역할(유형 기본값, 완료 체크박스, 원본 작성자 알림)을 여기 이어쓰기 경로가 그대로 이어받는다
  // (2026-09-14, 사용자 요청 — "모달은 이어쓰기로 통일하되, 이슈 쪽에 있던 기능은 그대로 유지").
  block.items[0].logType = ['이슈', '요청'].includes(log.logType) ? '대응' : (log.logType || '운영');
  // 예전엔 이전 내용(요약·하위기록·진척률)을 그대로 입력창에 불러와서 그 위에 고쳐 쓰게 했는데,
  // 이전/새 내용이 같은 입력창에 섞여 헷갈린다는 지적으로 방식을 바꿨다 — 이전 기록은 읽기전용
  // 참조(refLog)로만 보여주고, 새 항목은 완전히 빈 칸에서 시작한다(2026-09-10, 미리보기로 확정).
  block.items[0].refLog = { logDate: log.logDate, logType: log.logType, progress: log.progress, summary: log.summary, writer: log.writer, detail: log.detail };
  if (log.scope !== 'media') block.items[0].media = log.media || null;
  // 원본이 참조 캠페인 여러 개에 걸려있었으면 그것도 그대로 이어받는다 — 안 그러면 이어쓰기할 때마다
  // 조용히 빠져서, 원본이 참조로 걸려있던 캠페인 상세에는 최신 진행상황이 안 보이게 된다.
  block.items[0].refCampaigns = [...(log.refCampaignIds || [])];
  // 공동작업자도 이어받는다 — "건(이어쓰기 체인)" 단위로 따라다니게. 이어쓰는 사람이 추가·제외 가능.
  block.items[0].collaborators = (log.collaborators || []).map(c => ({ id: c.id, name: c.name }));
  // 이 항목이 어느 로그를 이어쓴 것인지 표시 — plSaveLog에서 저장 문서의 continuedFromId로 반영되고,
  // "나의 미완료 일지"가 원본을 후보에서 빼는 기준이자, 상세 펼침의 "이전/이어서 쓴 기록" 링크의 근거가 된다.
  block.items[0].continuedFromId = log.id;
  // 맨 첫 블록이 아직 아무것도 안 채워진 빈 블록이면(대상 미지정 + 기본값 그대로) 그 자리를 채우고,
  // 아니면 뒤에 새 블록으로 붙인다 — 빈 블록을 그대로 둔 채 이어쓰기 블록이 그 다음에 나오면 저장할 때
  // 안 쓸 빈 블록까지 같이 검증에 걸리거나 헷갈리기 때문(2026-09-09, 사용자 요청).
  const fillsFirst = _plBlockIsEmpty(_plDraft.blocks[0]);
  if (fillsFirst) _plDraft.blocks[0] = block;
  else _plDraft.blocks.push(block);
  _plRenderWriteModal();
  toast('이전 기록을 불러왔습니다 — 오늘 내용을 이어서 작성하세요', 'ok');
  setTimeout(() => {
    const blocks = document.querySelectorAll('#pl-w-blocks > .pl-block');
    (fillsFirst ? blocks[0] : blocks[blocks.length - 1])?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 0);
}
// 블록이 대상 미지정(scope 없음) + 항목 1개 + 그 항목이 기본값 그대로인지 — 사용자가 아직 아무것도
// 입력 안 한 "빈 블록"인지 판단. 이어쓰기가 새 블록을 뒤에 붙이는 대신 이 자리를 채울지 결정하는 데 쓴다.
function _plBlockIsEmpty(block) {
  if (!block || block.scope) return false;
  if (!block.items || block.items.length !== 1) return false;
  const it = block.items[0];
  return !(it.summary || '').trim()
    && (it.progress === '' || it.progress == null)
    && !(it.detail && it.detail.some(d => (d.text || '').trim()))
    && !(it.links && it.links.length)
    && !(it.images && it.images.length)
    && !it.media && !it.campaignId;
}
// 로그를 펼친 자리(pl-detfoot)의 "↩ 이어쓰기" 버튼 진입점 — 작성 모달이 열려있지 않은 상태에서
// 호출되므로, 먼저 작성 모달을 새로 띄운 뒤 _plContinueFromLog와 동일한 동작을 이어서 수행한다.
function plOpenContinueFromLog(logId) {
  const log = _plContinueTarget(PL_LOGS.find(l => l.id === logId));
  if (!log) { toast('일지를 찾을 수 없습니다', 'err'); return; }
  plOpenWrite(null, true);
  _plContinueFromLog(log.id);
}

// ── 접힘 영역: 이미지 · 링크 (매체는 위 .pl-irow로 이동, 항목 단위) ──
function _plItemToggleCollapse(bi, ii) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  it.optOpen = !it.optOpen;
  _plRenderWriteModal();
}
function _plAddLink(bi, ii) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  if (!it.links) it.links = [];
  it.links.push({ label: '', url: '' });
  _plRenderWriteModal();
}
function _plRemoveLink(bi, ii, li) {
  _plDraft.blocks[bi]?.items[ii]?.links.splice(li, 1);
  _plRenderWriteModal();
}
function _plLinkField(bi, ii, li, val) {
  const l = _plDraft.blocks[bi]?.items[ii]?.links[li];
  if (!l) return;
  l.label = val; l.url = val;
}

// 하위 기록(ㄴ) 내용 textarea 자동 높이조절 — 타이핑 중 줄이 늘거나 줄면 그때그때 맞춰준다.
// 처음 열었을 때(이미 여러 줄인 기존 내용을 수정하는 경우 등)는 rows 속성을 내용의 줄 수로 미리
// 계산해서 렌더링하므로, 이 함수는 그 이후의 변화만 담당하면 된다.
function _plAutoGrowTextarea(el) {
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}
// 렌더 직후 ㄴ 상세 textarea들을 내용 높이에 맞춰 한 번 펼친다 — rows로 초기값을 대략 잡지만, 줄바꿈
// 없이 길게 wrap되는 줄은 rows만으로는 아랫부분이 잘리므로 실제 scrollHeight로 맞춘다. rAF로 레이아웃 후 실행.
function _plGrowDetailTextareas() {
  requestAnimationFrame(() => {
    document.querySelectorAll('textarea.pl-dt-ta').forEach(_plAutoGrowTextarea);
  });
}

// ── 이름 검색 콤보 공용 유틸 ──
// 모달 본체(.modal)와 .modal-body가 둘 다 overflow-y:auto라 절대위치 드롭다운은 스크롤 상자 경계에서
// 잘려버린다. position:fixed로 바꾸고 입력창 위치를 직접 계산해서 붙이면 그 어떤 조상의 overflow에도
// 안 잘린다(조상에 transform이 없는 한 fixed의 containing block은 뷰포트이므로).
function _plFloatCombo(inputEl, listEl) {
  const r = inputEl.getBoundingClientRect();
  listEl.style.position = 'fixed';
  listEl.style.left = r.left + 'px';
  listEl.style.top = (r.bottom + 3) + 'px';
  listEl.style.width = r.width + 'px';
  listEl.style.right = 'auto';
}
// ↓/↑로 항목을 옮기고 Enter로 확정. 목록이 안 열려 있거나 방향키로 아무 것도 안 골랐으면 false를 돌려줘서
// 호출부가 원래 하던 동작(댓글 등록 등)을 그대로 하게 한다.
let _plComboNavIndex = {};
function _plComboKeyNav(event, listId) {
  const list = document.getElementById(listId);
  if (!list || list.style.display !== 'block') return false;
  // .combo-add("+ 새 라벨로 추가" 등)도 같이 순회 대상에 넣어서 방향키/Tab/Enter로 고를 수 있게 한다.
  const items = [...list.querySelectorAll('.combo-item, .combo-add')];
  if (!items.length) return false;
  if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) return false;
  if (event.key === 'Escape') { list.style.display = 'none'; _plComboNavIndex[listId] = -1; event.preventDefault(); return true; }
  let idx = _plComboNavIndex[listId] ?? -1;
  if (event.key === 'Enter' || event.key === 'Tab') {
    // 리스트가 열려있는 동안은 방향키로 아무 것도 안 골랐어도(idx<0) 첫 항목을 고른 것으로 취급한다.
    // (전엔 idx<0일 때 Enter를 그냥 흘려보내서, 댓글 입력창처럼 뒤에 체이닝된 onkeydown이 그 Enter를
    // "등록" 같은 별개 동작으로 오인해 실행해버리는 문제가 있었음 — 리스트가 열려있는 한 Enter/Tab은
    // 항상 콤보 선택으로 소비한다.)
    items[idx < 0 ? 0 : idx].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    event.preventDefault();
    return true;
  }
  idx = event.key === 'ArrowDown' ? Math.min(idx + 1, items.length - 1) : Math.max(idx - 1, 0);
  _plComboNavIndex[listId] = idx;
  items.forEach((el, i) => el.classList.toggle('pl-combo-active', i === idx));
  items[idx].scrollIntoView({ block: 'nearest' });
  event.preventDefault();
  return true;
}

// ── 항목 이미지 — 정산(계산서) 이미지 첨부와 같은 방식(리사이즈·압축 후 base64) 재사용 ──
function _plItemAddImage(bi, ii, dataUrl) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  const tmpImg = new Image();
  tmpImg.onload = () => {
    const MAX_W = 1400;
    const scale = tmpImg.width > MAX_W ? MAX_W / tmpImg.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(tmpImg.width * scale);
    canvas.height = Math.round(tmpImg.height * scale);
    canvas.getContext('2d').drawImage(tmpImg, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.82);
    if (!it.images) it.images = [];
    it.images.push(compressed);
    _plRenderWriteModal();
  };
  tmpImg.src = dataUrl;
}
function _plItemImgFileSelect(bi, ii, input) {
  const files = Array.from(input.files || []);
  files.forEach(file => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = ev => _plItemAddImage(bi, ii, ev.target.result);
    reader.readAsDataURL(file);
  });
  input.value = '';
}
function _plItemImgRemove(bi, ii, idx) {
  _plDraft.blocks[bi]?.items[ii]?.images.splice(idx, 1);
  _plRenderWriteModal();
}
function _plItemOpenLightbox(bi, ii, idx) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it) return;
  openLightbox(idx, it.images);
}
// 붙여넣기(Ctrl+V) 대상 항목 추적 — 여러 항목이 있을 때 마지막으로 포커스된 항목에 붙여넣음
let _plLastFocusedItem = null;
document.addEventListener('paste', e => {
  const writeModal = document.getElementById('pl-modal-write');
  const editModal = document.getElementById('pl-modal-edit');
  const toWrite = writeModal && writeModal.classList.contains('open') && _plLastFocusedItem;
  const toEdit = !toWrite && editModal && editModal.classList.contains('open') && _plEditDraft;
  if (!toWrite && !toEdit) return;
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of Array.from(items)) {
    if (!item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (!file) continue;
    const reader = new FileReader();
    if (toWrite) {
      const { bi, ii } = _plLastFocusedItem;
      reader.onload = ev => _plItemAddImage(bi, ii, ev.target.result);
    } else {
      reader.onload = ev => _plEditAddImage(ev.target.result);
    }
    reader.readAsDataURL(file);
    break;
  }
});

function _plRenderItemAttachSection(bi, ii, it) {
  const arrow = it.optOpen ? '▾' : '▸';
  let inner = '';
  if (it.optOpen) {
    const linksHtml = (it.links || []).map((l, li) =>
      `<span class="tag">🔗 <input type="text" style="border:none;background:none;width:120px;font-size:11px;outline:none;" value="${_escHtml(l.label || l.url || '')}" placeholder="링크명/URL" oninput="_plLinkField(${bi},${ii},${li},this.value)"><span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plRemoveLink(${bi},${ii},${li})">✕</span></span>`
    ).join(' ');
    const imgsHtml = (it.images || []).map((src, i) => `
      <div style="position:relative;display:inline-block;">
        <img src="${src}" onclick="_plItemOpenLightbox(${bi},${ii},${i})" style="width:44px;height:36px;object-fit:cover;border-radius:4px;border:1px solid var(--border);cursor:zoom-in;">
        <span onclick="_plItemImgRemove(${bi},${ii},${i})" style="position:absolute;top:-5px;right:-5px;width:15px;height:15px;border-radius:50%;background:#e53;color:#fff;font-size:9px;line-height:15px;text-align:center;cursor:pointer;">✕</span>
      </div>`).join('');

    inner = `<div style="padding:8px 4px 2px;display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="form-hint" style="width:36px;">이미지</span>${imgsHtml}
        <label class="tag" style="cursor:pointer;border-style:dashed;color:var(--text3);">🖼️ 첨부<input type="file" accept="image/*" multiple style="display:none;" onchange="_plItemImgFileSelect(${bi},${ii},this)"></label>
        <span class="pl-paste-zone" tabindex="0" style="border:1px dashed var(--border2);border-radius:5px;padding:3px 9px;font-size:11px;color:var(--text3);cursor:text;outline:none;" onfocus="_plLastFocusedItem={bi:${bi},ii:${ii}}" onclick="this.focus()">여기 클릭 후 Ctrl+V</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span class="form-hint" style="width:36px;">링크</span>${linksHtml}<span class="tag" style="cursor:pointer;border-style:dashed;color:var(--text3);" onclick="_plAddLink(${bi},${ii})">＋ 링크</span></div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="form-hint" style="width:36px;">경로</span>
        <input type="text" class="pl-mini" style="flex:1;min-width:200px;max-width:420px;" placeholder="공유폴더 경로 (예: \\\\192.168.0.250\\공유폴더\\...)" value="${_escHtml(it.attachPath || '')}" oninput="_plItemField(${bi},${ii},'attachPath',this.value)">
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="form-hint" style="width:36px;">파일명</span>
        <input type="text" class="pl-mini" style="flex:1;min-width:160px;max-width:320px;" placeholder="파일명" value="${_escHtml(it.attachName || '')}" oninput="_plItemField(${bi},${ii},'attachName',this.value)">
      </div>
      ${_plCollabRowHtml(bi, ii, it)}
    </div>`;
  }
  // 접힌 영역 요약에 공동작업자 인원수도 같이 보여줘, 접힌 상태에서도 걸려있는지 바로 알 수 있게.
  const collabCnt = (it.collaborators || []).length;
  const collabHint = collabCnt ? ` · 👥 공동작업자 ${collabCnt}` : '';
  return `<div class="pl-opt" onclick="_plItemToggleCollapse(${bi},${ii})"><span>${arrow}</span><b>이미지 · 링크 · 첨부경로 · 공동작업자</b><span>— ${it.optOpen ? '펼침' : '접힘 · 필요할 때만'}${collabHint}</span></div>${inner}`;
}
// 공동작업자(collaborators) 선택 UI — 작성 모달의 각 항목(bi/ii) 접힘영역에 들어간다. 작성자 본인·
// 퇴사자·이미 고른 사람은 검색에서 뺀다. 수정 모달은 라벨 스타일이 달라 별도 인라인 마크업을 쓴다.
// 공동작업자는 "작성자 외에 이 건을 함께 담당하는 사람" — 멘션(수동적 참조)과 달리 '나의 일지'에 포함된다.
function _plCollabRowHtml(bi, ii, it) {
  const listId = `pl-collab-list-${bi}-${ii}`;
  const chips = (it.collaborators || []).map((c, ci) =>
    `<span class="tag">👤 ${_escHtml(c.name)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plCollabRemove(${bi},${ii},${ci})">✕</span></span>`
  ).join(' ');
  return `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
    <span class="form-hint" style="width:36px;line-height:1.15;">공동<br>작업자</span>${chips}
    <span class="combo-wrap" style="width:150px;">
      <input type="text" class="pl-mini" style="width:150px;" placeholder="＋ 이름으로 검색" autocomplete="off"
        onfocus="_plCollabSearchInput(${bi},${ii},this)"
        oninput="_plCollabSearchInput(${bi},${ii},this)"
        onkeydown="if(_plComboKeyNav(event,'${listId}'))return;"
        onblur="setTimeout(()=>{const l=document.getElementById('${listId}');if(l)l.style.display='none';},150)">
      <div class="combo-list" id="${listId}" style="display:none;"></div>
    </span>
  </div>`;
}
function _plCollabMatches(q, chosenIds) {
  const chosen = new Set(chosenIds || []);
  return USERS.filter(u => u.name && u.isActive !== false && u.id !== currentUser?.id
    && !chosen.has(u.id) && u.name.toLowerCase().includes(q)).sort(_plCompareUsersOrg).slice(0, 20);
}
function _plCollabItemHtml(onmousedown, u) {
  return `<div class="combo-item" onmousedown="event.preventDefault();${onmousedown}">${_escHtml(u.name)}<span class="form-hint" style="margin-left:6px;">${_escHtml([u.bonbu, u.dept].filter(Boolean).join(' '))}</span></div>`;
}
function _plCollabSearchInput(bi, ii, inputEl) {
  const it = _plDraft.blocks[bi]?.items[ii];
  const listId = `pl-collab-list-${bi}-${ii}`;
  const list = document.getElementById(listId);
  if (!it || !list) return;
  // 검색어가 비어도(포커스 직후) 고를 수 있는 사람 전체를 보여준다 — q=''면 _plCollabMatches가 전원 반환.
  const q = (inputEl.value || '').trim().toLowerCase();
  const matched = _plCollabMatches(q, (it.collaborators || []).map(c => c.id));
  _plComboNavIndex[listId] = -1;
  if (!matched.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = matched.map(u => _plCollabItemHtml(`_plCollabPick(${bi},${ii},'${u.id}')`, u)).join('');
  list.style.display = 'block';
  // 접힘영역·모달 본문의 overflow에 잘리지 않게 position:fixed로 띄우고(멘션 콤보와 동일) 모달보다 위로 올린다.
  _plFloatCombo(inputEl, list);
  list.style.zIndex = '10050';
}
function _plCollabPick(bi, ii, userId) {
  const it = _plDraft.blocks[bi]?.items[ii];
  const u = USERS.find(x => x.id === userId);
  if (!it || !u) return;
  if (!it.collaborators) it.collaborators = [];
  if (!it.collaborators.some(c => c.id === u.id)) it.collaborators.push({ id: u.id, name: u.name });
  _plRenderWriteModal();
}
function _plCollabRemove(bi, ii, ci) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it || !it.collaborators) return;
  it.collaborators.splice(ci, 1);
  _plRenderWriteModal();
}

// ── 유효성 검사 · 저장 ──
function _plValidateDraft() {
  const errors = [];
  const dateEl = document.getElementById('pl-w-date');
  if (!dateEl || !dateEl.value) errors.push('작성일을 입력해주세요.');

  _plDraft.blocks.forEach((b, bi) => {
    const validItems = b.items.filter(it => (it.summary || '').trim());
    if (!validItems.length) return; // 내용이 모두 빈 블록은 저장 시 자동 제외 — 검증 스킵
    if (!b.scope) { errors.push(`블록 ${bi + 1}: 대상을 선택해주세요.`); return; }
    // 빠른 작성(베타): AI가 찾은 대상은 사람이 노란 칸에서 확인해야 저장된다
    if (b.qw && !b.qw.confirmed) { errors.push(`블록 ${bi + 1}: AI가 찾은 대상(${_plQwBlockLabel(b)})이 맞는지 노란 칸에서 확인해주세요.`); return; }
    if (b.scope === 'campaign' && !b.campaignId) errors.push(`블록 ${bi + 1}: 캠페인이 선택되지 않았습니다.`);
    if (b.scope === 'media' && !b.media) errors.push(`블록 ${bi + 1}: 매체를 선택해주세요.`);
    if (b.scope === 'project' && (!b.seller || !b.content)) errors.push(`블록 ${bi + 1}: 광고주·프로젝트를 확인해주세요.`);
    if (b.scope === 'internal' && !b.seller) errors.push(`블록 ${bi + 1}: 프로젝트를 입력해주세요.`);
    validItems.forEach((it, ii) => {
      if (!it.logType) errors.push(`블록 ${bi + 1} 항목 ${ii + 1}: 유형을 선택해주세요.`);
      if ((it.summary || '').length > 60) errors.push(`블록 ${bi + 1} 항목 ${ii + 1}: 내용은 60자 이하로 입력해주세요.`);
      if (it.progress === '' || it.progress == null) {
        errors.push(`블록 ${bi + 1} 항목 ${ii + 1}: 진척률을 입력해주세요.`);
      } else {
        const p = Number(it.progress);
        if (isNaN(p) || p < 0 || p > 100) errors.push(`블록 ${bi + 1} 항목 ${ii + 1}: 진척률은 0~100 사이여야 합니다.`);
      }
    });
  });

  const hasAny = _plDraft.blocks.some(b => b.items.some(it => (it.summary || '').trim()));
  if (!hasAny) errors.push('저장할 항목이 없습니다.');
  return errors;
}

function _plNextLogIdSeq() {
  const year = new Date().getFullYear();
  const prefix = `PL-${year}-`;
  let max = 0;
  PL_LOGS.forEach(l => {
    if ((l.id || '').startsWith(prefix)) {
      const n = parseInt((l.id || '').slice(prefix.length)) || 0;
      if (n > max) max = n;
    }
  });
  let n = max;
  return () => { n += 1; return prefix + n; };
}

function _plLogHistoryCreate(logId) {
  return _plDb('projectLogHistory').add({
    logId, changedBy: currentUser?.name || '', changedAt: new Date().toISOString(),
    changes: [{ field: '_create', label: '최초 작성', before: '', after: '' }],
  });
}

// ── 로그 이미지 — 정산(계산서) 이미지 첨부와 동일한 패턴: 리사이즈·압축 후 base64로 Firestore 저장, 문서ID=logId ──
async function _plSaveLogImages(logId, images) {
  try {
    if (images && images.length) {
      await _plDb('projectLogImages').doc(logId).set({ images, updatedAt: new Date().toISOString() });
    } else {
      await _plDb('projectLogImages').doc(logId).delete();
    }
  } catch (e) {
    console.error('[projectlog] 이미지 저장 실패', e);
  }
}
async function _plGetLogImages(logId) {
  try {
    const snap = await _plDb('projectLogImages').doc(logId).get();
    return snap.exists ? (snap.data().images || []) : [];
  } catch (e) {
    console.error('[projectlog] 이미지 조회 실패', e);
    return [];
  }
}
async function _plOpenLogImages(logId) {
  const images = await _plGetLogImages(logId);
  if (!images.length) { toast('첨부된 이미지가 없습니다', 'warn'); return; }
  openLightbox(0, images);
}

// 이어쓰기 체인을 continuedFromId 역방향으로 끝까지 거슬러 올라가 맨 처음 기록(=원래 이슈/작성자)을
// 찾는다 — 알림은 체인 중 누구를 이어쓰든 항상 이 root의 작성자에게 가야 한다(예전 threadId 방식이
// 대응이 몇 번이든 항상 원본 이슈 작성자 한 명에게 알림을 보내던 것과 동일한 동작).
function _plChainRootLog(log) {
  let head = log;
  const seen = new Set();
  while (head && head.continuedFromId && !seen.has(head.id)) {
    seen.add(head.id);
    const prev = PL_LOGS.find(l => l.id === head.continuedFromId);
    if (!prev) { _plEnsureLogLoaded(head.continuedFromId); break; }
    head = prev;
  }
  return head;
}
async function plSaveLog() {
  const errors = _plValidateDraft();
  if (errors.length) { alert(errors[0]); return; }
  if (typeof _fbIdGuard === 'function' && !(await _fbIdGuard(['projectLogs']))) { _plTmpSaveNow(); return; } // 번호 겹침 방지 — 막히면 임시저장은 바로

  const saveBtn = document.querySelector('#pl-modal-write .modal-foot .btn-primary');
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '저장 중…'; }

  try {
    const nextId = _plNextLogIdSeq();
    // 항목추가로 한 번에 여러 건을 저장할 때, createdAt이 전부 똑같으면 목록 정렬(createdAt 내림차순)이
    // 둘을 구분 못 해서 안정정렬 때문에 저장 순서 그대로(오래된 게 위) 나와버린다 — 항목마다 1ms씩 밀어서 방지
    const nowBase = Date.now();
    let _seq = 0;
    const nextNow = () => new Date(nowBase + (_seq++)).toISOString();
    const logDate = document.getElementById('pl-w-date')?.value || _plTodayStr();
    const savedDocs = [];

    _plDraft.blocks.forEach(block => {
      const validItems = block.items.filter(it => (it.summary || '').trim());
      validItems.forEach(it => {
        const detail = (it.detail || []).filter(d => (d.text || '').trim()).map(d => ({ label: d.label || '', text: d.text.trim() }));
        const progress = (it.progress === '' || it.progress == null) ? null : Math.max(0, Math.min(100, parseInt(it.progress, 10) || 0));
        const images = (it.images || []).filter(Boolean);
        const now = nextNow();
        // 항목에 캠페인이 개별로 연결돼있으면(블록 자체는 광고주/프로젝트 단계) 그 항목만 캠페인 로그로
        // 저장한다 — 하나의 블록(같은 광고주/프로젝트) 안에서 캠페인별로 여러 건을 섞어 쓸 수 있게 하기 위함.
        const itemCamp = it.campaignId ? DATA.find(c => c.id === it.campaignId) : null;
        const doc = {
          id: nextId(),
          logDate, writer: currentUser?.name || '', writerId: currentUser?.id || '',
          bonbu: currentUser?.bonbu || '', dept: currentUser?.dept || '',
          scope: itemCamp ? 'campaign' : block.scope, seller: block.seller || null, content: block.content || null,
          campaignId: it.campaignId || block.campaignId || null,
          media: itemCamp ? (itemCamp.media || null) : (it.media || block.media || null),
          product: itemCamp ? (itemCamp.product || null) : (block.product || null),
          // 참조 캠페인 — 이 로그의 주 소속(scope)은 그대로 두고, 여기 담긴 캠페인들의 상세 화면 일지 탭에
          // "참조로 걸린 일지"로 같이 나타나게 하는 태그. 캠페인을 정확히 1개만 고른 항목(itemCamp)은
          // 직접등록으로 전환되므로(_plItemSetCamps) refCampaigns가 항상 비어있다.
          refCampaignIds: itemCamp ? [] : (it.refCampaigns || []).filter(Boolean),
          // 참조 매체 — refCampaignIds와 같은 방식. 캠페인이 직접등록된 항목(itemCamp)은 매체가
          // 그 캠페인 것으로 고정되므로 참조 매체도 항상 비어있다(2026-09-16).
          refMediaNames: itemCamp ? [] : (it.refMedia || []).filter(Boolean),
          logType: it.logType || '운영',
          state: null,
          summary: it.summary.trim().slice(0, 60), detail,
          progress,
          important: false, shared: false,
          hasImages: images.length > 0, imageCount: images.length, links: (it.links || []).filter(l => (l.label || l.url || '').trim()),
          attachPath: (it.attachPath || '').trim() || null, attachName: (it.attachName || '').trim() || null,
          // 공동작업자 — 작성자 외에 이 건을 함께 담당하는 사람. '나의 일지'에 포함되고 처음 걸릴 때 1회 알림.
          collaborators: (it.collaborators || []).filter(c => c && c.id).map(c => ({ id: c.id, name: c.name })),
          threadId: null, createdAt: now, updatedAt: now,
          // "이어쓰기"로 만들어진 항목이면 원본 로그 id — _plContinueCandidates가 원본을 미완료
          // 후보에서 빼는 기준이자, 상세 펼침의 "이전/이어서 쓴 기록" 링크의 근거가 된다.
          continuedFromId: it.continuedFromId || null,
        };
        // 빠른 작성(베타)으로 만든 블록이면 측정용 표시 — 일지 화면에는 쓰이지 않는 필드
        if (block.qw) {
          doc.aiAssist = it.qwOrig
            ? { quickWrite: true, sessionId: _plQw?.sessionId || null, targetChanged: !!block.qw.changed, editedFields: _plQwEditedFields(it), contLinked: !!it.qwContLinked }
            : { quickWrite: true, sessionId: _plQw?.sessionId || null, targetChanged: !!block.qw.changed, manualItem: true, editedFields: [] };
        } else if (it.qwCont && it.qwOrig) {
          // 이어쓰기 칸 안 'AI로 정리'로 채운 항목
          doc.aiAssist = { continueAI: true, sessionId: it.qwContSession || null, editedFields: _plQwEditedFields(it) };
        }
        doc.searchText = _plBuildSearchText(doc);
        // 빠른 작성·이어쓰기 AI: AI가 처음 채운 값(qwOrig)·AI가 찾은 대상(qw.from)을 사용 기록용으로 같이 넘김(저장 문서엔 안 들어감, 2026-12-08)
        savedDocs.push({ doc, images, qwOrig: it.qwOrig || null, qwFrom: block.qw ? (block.qw.from || '') : null });
      });
    });

    if (!savedDocs.length) { alert('저장할 내용이 없습니다.'); return; }

    for (const { doc, images } of savedDocs) {
      // 12초 안에 서버가 받았다는 답이 없으면 기다림을 끊는다(2026-11-30) — 예전엔 '저장 중…'에서 끝없이 멈춤
      await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(_plDb('projectLogs').doc(doc.id).set(doc), 12000, '일지 저장') : _plDb('projectLogs').doc(doc.id).set(doc));
      await _plLogHistoryCreate(doc.id);
      if (images.length) await _plSaveLogImages(doc.id, images);
    }

    // 다른 사람이 내 기록을 이어쓰면 원본(체인 맨 처음) 작성자에게 알림 — 예전엔 이슈/대응(threadId)
    // 전용이었는데, 대응 작성하기 모달을 없애고 이어쓰기 모달 하나로 합치면서 이어쓰기 전체로
    // 넓혔다(2026-09-14, 사용자 요청 — "모달은 이어쓰기로 통일하되, 이슈 쪽에 있던 기능(알림)은
    // 그대로 유지"). 진척률 100으로 이어쓰면 완료 처리로, 아니면 일반 이어쓰기로 문구를 나눈다.
    savedDocs.forEach(({ doc }) => {
      if (!doc.continuedFromId) return;
      const parent = PL_LOGS.find(l => l.id === doc.continuedFromId);
      if (!parent) return;
      const root = _plChainRootLog(parent);
      if (!root.writerId || root.writerId === currentUser?.id) return;
      const subject = _plNotifySubject(root);
      if (doc.progress != null && doc.progress >= 100) {
        _fbSaveNotification(root.writerId, 'pl_resolved', `${currentUser?.name || ''}님이 "${subject}" ${root.logType} 일지를 완료 처리했습니다.`, { logId: root.id, actorName: currentUser?.name });
      } else {
        _fbSaveNotification(root.writerId, 'pl_response', `${currentUser?.name || ''}님이 "${subject}" 일지에 이어서 기록했습니다: ${doc.summary}`, { logId: root.id, actorName: currentUser?.name });
      }
    });

    // 공동작업자 알림 — 새로 작성한 일지라 걸린 공동작업자는 모두 "처음 걸린" 상태(본인 제외). 1회 발송.
    savedDocs.forEach(({ doc }) => {
      const subject = _plNotifySubject(doc);
      (doc.collaborators || []).forEach(c => {
        if (!c.id || c.id === currentUser?.id) return;
        _fbSaveNotification(c.id, 'pl_collab', `${currentUser?.name || ''}님이 "${subject}" 일지의 공동작업자로 회원님을 지정했습니다.`, { logId: doc.id, actorName: currentUser?.name });
      });
    });

    localStorage.removeItem(PL_DRAFT_KEY); // 이전 버전에서 남아있을 수 있는 임시저장 정리
    _plTmpClear(); // 저장 성공 — 임시저장(브라우저·서버) 지움
    // 측정 기록은 일지가 이미 저장된 뒤라, 여기서 무슨 일이 있어도 "저장 중 오류"로 번지면 안 된다(중복 저장 위험)
    try {
      if (_plQw && _plDraft.blocks.some(b => b.qw)) _plQwAfterSave(savedDocs, _plDraft.blocks);
      _plQwAfterContSave(savedDocs);
    } catch (e) { console.error('[빠른작성] 저장 기록 실패', e); }
    _plDraft.blocks.forEach(b => b.items.forEach(it => { if (it.qwCont) it.qwContSaved = true; }));
    _plDraft = { blocks: [] };
    closeModal('pl-modal-write');
    toast(`✓ 일지 ${savedDocs.length}건 저장되었습니다`, 'ok');
    // 저장 후 '일지' 탭으로 튕기지 않고 보던 화면을 그대로 유지한다(2026-11-06, 사용자 요청).
    // plRenderActiveTab()은 현재 PL_STATE.tab(+상세화면 상태)을 그대로 다시 그리므로,
    // 방금 저장한 일지가 그 뷰에 반영되면서도 작성 전 보던 맥락에서 벗어나지 않는다.
    // 탭이 바뀌지 않으니 탭 버튼 활성화 표시도 손댈 필요가 없다.
    plRenderActiveTab();
  } catch (e) {
    if (e?.fbTimeout) {
      // 창은 닫지 않아 쓴 내용이 남는다. 저장 요청은 이 브라우저에 대기 중일 수 있어, 새로고침 뒤 연결되면 들어갈 수 있음
      if (typeof _fbStuckReport === 'function') _fbStuckReport('일지 저장', 12000);
      _plTmpSaveNow();
      toast('12초 동안 서버가 응답하지 않았어요. 새로고침(F5)한 뒤 일지가 저장됐는지 먼저 확인해 주세요(다시 저장하면 두 번 들어갈 수 있어요). 쓴 내용은 임시저장돼 있어서, 일지 작성을 다시 열면 이어서 쓸 수 있어요.', 'err', 12000);
      return;
    }
    console.error('[projectlog] 저장 실패', e);
    _plTmpSaveNow();
    toast('저장 중 오류가 발생했어요. 쓴 내용은 임시저장돼 있어서, 새로고침해도 일지 작성을 다시 열면 이어서 쓸 수 있어요.', 'err', 9000);
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '저장'; }
  }
}

// ══════════════════════════════════════════════════════════
// 3-2b. 빠른 작성 (베타) — 줄글 메모 → AI 정리 → 기존 작성 모달에서 확인·저장 (2026-11-23)
// ══════════════════════════════════════════════════════════
// 흐름: 메모 한 칸(여러 광고주 가능) → Cloud Function structureProjectLog가 블록/항목으로 정리 →
// 대상 이름은 AI가 '쓰인 그대로'만 뽑고, 등록된 광고주·브랜드·매체와의 매칭은 여기서 등록 목록으로
// 결정한다(이름 지어내기 방지) → _plDraft에 채워 기존 작성 모달을 연다 → 블록마다 노란 칸에서 대상을
// 사람이 확인해야 저장된다(_plValidateDraft). 저장 경로·검사는 기존 그대로(plSaveLog).
// 측정: quickWriteEvents에 사람별 이벤트를 한 줄씩(관리자 계정 제외), 저장 일지엔 aiAssist 필드.
let _plQw = null; // 현재 빠른 작성 세션 { sessionId, startedAt, requested, saved, memo }
const PL_QW_STAGE_PCT = {
  '분양': { inquiry: 40, check: 40, booking: 50, copy: 70, test: 80, send: 90, report1: 100, report2: 100 },
  '일반': { inquiry: 20, check: 30, booking: 40, copy: 60, test: 70, send: 80, report1: 90, report2: 100 },
};
// PL_STAGE_TABLES의 몇 번째 단계인지 — 단계 줄 select가 AI 추천 단계를 가리키게
const PL_QW_STAGE_IDX = {
  '분양': { inquiry: 0, check: 0, booking: 1, copy: 2, test: 3, send: 4, report1: 5, report2: 5 },
  '일반': { inquiry: 0, check: 1, booking: 2, copy: 3, test: 4, send: 5, report1: 6, report2: 8 },
};

// 실제 비용 — 서버가 돌려준 usage(토큰)와 모델로 계산해 사용 기록에 남긴다. 단가는 Anthropic 공식 가격
// (100만 토큰당 USD, 2026-11 기준). 서버 모델을 바꾸면 여기 단가도 같이 확인할 것.
const PL_QW_PRICE = {
  'claude-sonnet-5-5': { in: 2, out: 10 },
  'claude-haiku-5-5': { in: 0.10, out: 0.50 },
  'claude-opus-5-5': { in: 4, out: 20 },
};
function _plQwCost(usage, model) {
  if (!usage) return {};
  const inTok = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
  const outTok = usage.output_tokens || 0;
  const p = PL_QW_PRICE[model];
  return {
    model: model || null, inputTokens: inTok, outputTokens: outTok,
    costUsd: p ? Math.round(((inTok * p.in + outTok * p.out) / 1e6) * 1e6) / 1e6 : null,
  };
}
function _plQwLog(event, extra) {
  if (!currentUser || currentUser.isAdmin) return; // 관리자 계정은 기록하지 않음(사용자 결정)
  // 기록은 부가 기능 — 어떤 이유로 실패해도(허용 목록 누락, 연결 끊김, 값 오류) 정리·저장 흐름을 절대 멈추지
  // 않는다. 예전엔 허용 목록(PL_WRITABLE) 누락으로 여기서 예외가 나서 일반 계정의 정리가 안 되고, 저장 직후
  // 예외로 "저장 중 오류"가 떠 중복 저장 위험까지 있었다(2026-11-23, 사용자 콘솔 리포트).
  try {
    const now = new Date();
    const rec = Object.assign({
      sessionId: _plQw?.sessionId || null, event,
      userId: currentUser.id || '', userName: currentUser.name || '',
      bonbu: currentUser.bonbu || '', dept: currentUser.dept || '',
      at: now.toISOString(), date: _plTodayStr(),
    }, extra || {});
    // Firestore는 undefined 값이 있으면 저장을 거부한다 — JSON 왕복으로 undefined 칸을 걸러냄
    _plDb('quickWriteEvents').add(JSON.parse(JSON.stringify(rec))).catch(e => console.error('[빠른작성] 기록 실패', e));
  } catch (e) { console.error('[빠른작성] 기록 실패', e); }
}

function plOpenQuickWrite() {
  if (!document.getElementById('pl-modal-qw')) _plBuildQwModalShell();
  _plQw = { sessionId: `QW-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, startedAt: Date.now(), requested: false, saved: false, memo: '' };
  const ta = document.getElementById('pl-qw-memo');
  if (ta) ta.value = '';
  _plQwSetBusy(false);
  _plQwSetErr('');
  _plQwProgHide();
  openModal('pl-modal-qw');
  _plQwLog('open');
  setTimeout(() => document.getElementById('pl-qw-memo')?.focus(), 0);
}
function _plBuildQwModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-qw';
  overlay.innerHTML = `
    <div class="modal" style="width:760px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">✨ 빠른 작성 <span class="pl-qw-beta">베타</span></span>
        <button class="modal-close" onclick="closeModal('pl-modal-qw')">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-hint" style="margin-bottom:8px;line-height:1.6;">엑셀에 쓰던 대로 <b>[대상] 제목 → 아래 줄에 내용</b>으로 쓰면 대상별로 잘 나눠져요. 여러 광고주·매체를 한 번에 써도 돼요.<br>
          정리된 내용은 늘 쓰던 작성 화면에서 열리고, <b>블록마다 대상을 직접 확인</b>해야 저장돼요.</div>
        <details class="pl-qw-guide">
          <summary>✍️ 잘 나눠지게 쓰는 요령</summary>
          <ul>
            <li><b>대상마다 제목 줄</b>을 먼저 쓰세요. <code>[메리츠화재 장기TM]</code>, <code>1. 랜드로버 평촌 (브리티시오토)</code>처럼요. 다음 제목이 나올 때까지 아래 줄은 모두 그 대상 내용이에요.</li>
            <li><b>브랜드명은 매출처관리에 등록된 이름</b>으로 쓰세요. 약칭·별명은 못 찾을 수 있어요. 같은 브랜드를 여러 광고주가 쓰면 <code>(광고주명)</code>을 괄호로 붙이면 바로 정해져요.</li>
            <li><b>매체 자체 이야기</b>(정산·광고비 지급·계산서·매체 정책)는 <code>[매체 SKT비즈챗]</code>처럼 앞에 <b>매체</b>를 붙이세요.</li>
            <li><b>내부 업무</b>는 <code>[내부]</code> 제목 아래 쓰세요(사내교육, 월 마감 등).</li>
            <li><b>한 줄에 한 건</b>: <code>-</code>로 시작. 상대 반응이나 다음 할 일은 아래 줄에 <code>ㄴ</code>로 쓰면 하위줄이 돼요.</li>
            <li><b>끝난 일은 "완료"</b>, 진행 중이면 <b>"회신 대기", "예정"</b>처럼 상태를 써 주세요. 진척률을 정하는 데 써요.</li>
            <li><code>[○○ 매니저]</code> 같은 이름 줄은 안 써도 돼요(작성자는 자동).</li>
          </ul>
        </details>
        <textarea id="pl-qw-memo" class="form-input" rows="12" maxlength="4000" style="width:100%;resize:vertical;line-height:1.7;font-family:inherit;"
          placeholder="[랜드로버 평촌 (브리티시오토)]&#10;- 12/15 집행 희망, 하나카드 모수 체크 후 안내 완료&#10;  ㄴ 회신 대기중 (약 19만)&#10;&#10;[메리츠화재 펫보험]&#10;- 롯데카드 11월 5만건 부킹, 실발송 18,600건 확인 → 실정산 예정&#10;&#10;[매체 SKT비즈챗]&#10;- 11월 정산 이상여부 체크, 12월 광고비 지급내역 업데이트 완료&#10;&#10;[내부]&#10;- 11월 월 마감 정산서 업데이트 완료"></textarea>
        <div id="pl-qw-err" class="pl-qw-err" style="display:none;"></div>
        <div id="pl-qw-prog" class="pl-qw-prog" style="display:none;">
          <div class="pl-qw-prog-top"><span id="pl-qw-prog-stage">메모를 보내는 중…</span><span id="pl-qw-prog-time" class="f-mono"></span></div>
          <div class="pl-qw-prog-bar"><div class="pl-qw-prog-fill" id="pl-qw-prog-fill" style="width:0%;"></div></div>
          <div class="pl-qw-prog-hint">메모가 길면 30초 넘게 걸릴 수 있어요. 창을 닫지 말고 기다려 주세요.</div>
        </div>
        <div id="pl-qw-fail" class="pl-qw-fail" style="display:none;">
          <div class="pl-qw-fail-t">⚠ 정리하지 못했어요</div>
          <div id="pl-qw-fail-msg" class="pl-qw-fail-msg"></div>
          <div class="pl-qw-fail-acts"><button type="button" class="btn btn-primary btn-sm" onclick="plQwRun()">다시 시도</button><span class="form-hint">쓴 메모는 그대로 남아 있어요. 계속 실패하면 메모를 두세 번에 나눠 보세요.</span></div>
        </div>
      </div>
      <div class="modal-foot">
        <span class="form-hint" id="pl-qw-status">메모 길이에 따라 몇 초~30초 정도 걸려요</span>
        <div style="margin-left:auto;display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="closeModal('pl-modal-qw')">취소</button>
          <button class="btn btn-primary btn-sm" id="pl-qw-go" onclick="plQwRun()">AI로 정리하기</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  // 정리 요청 없이 닫으면 'close' 한 줄 — 닫는 경로(X/취소/ESC) 상관없이
  new MutationObserver(() => {
    if (overlay.classList.contains('open')) return;
    if (_plQw && !_plQw.requested && !_plQw.closedLogged) { _plQw.closedLogged = true; _plQwLog('close'); }
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });
}
// ── AI 정리 진행 표시 (2026-11-24, 사용자 요청 "기다리기 지루함 / 실패하면 실패 화면") ──
// 서버는 진행률을 알려주지 않으므로 메모 길이로 예상 시간을 잡고, 막대는 95%까지 점점 느려지며 차오르다가
// 결과가 오면 100%로 채운다. 단계 문구는 진행 정도에 따라 바뀐다.
function _plProgExpectedSec(memoLen) { return Math.min(90, 6 + (memoLen || 0) / 60); }
function _plProgPct(elapsedSec, expectedSec) {
  return Math.min(95, 95 * (1 - Math.exp(-elapsedSec / Math.max(1, expectedSec * 0.6))));
}
function _plProgStage(pct, cont) {
  if (pct < 12) return '메모를 보내는 중…';
  if (pct < 45) return cont ? 'AI가 이전 기록과 비교하는 중…' : 'AI가 대상별로 나누는 중…';
  if (pct < 80) return '항목·하위줄·진척률을 정리하는 중…';
  return '거의 다 됐어요 · 결과를 맞추는 중…';
}
let _plQwProgTimer = null;
function _plQwProgStart(memoLen) {
  const prog = document.getElementById('pl-qw-prog'), fail = document.getElementById('pl-qw-fail');
  if (fail) fail.style.display = 'none';
  if (!prog) return;
  prog.style.display = '';
  const t0 = Date.now(), exp = _plProgExpectedSec(memoLen);
  const tick = () => {
    const sec = (Date.now() - t0) / 1000, pct = _plProgPct(sec, exp);
    const fill = document.getElementById('pl-qw-prog-fill'), st = document.getElementById('pl-qw-prog-stage'), tm = document.getElementById('pl-qw-prog-time');
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (st) st.textContent = _plProgStage(pct, false);
    if (tm) tm.textContent = `${Math.floor(sec)}초`;
  };
  clearInterval(_plQwProgTimer);
  tick();
  _plQwProgTimer = setInterval(tick, 200);
}
function _plQwProgDone() {
  clearInterval(_plQwProgTimer); _plQwProgTimer = null;
  const fill = document.getElementById('pl-qw-prog-fill'), st = document.getElementById('pl-qw-prog-stage');
  if (fill) fill.style.width = '100%';
  if (st) st.textContent = '정리 완료! 작성 화면을 여는 중…';
}
function _plQwProgFail(msg) {
  clearInterval(_plQwProgTimer); _plQwProgTimer = null;
  const prog = document.getElementById('pl-qw-prog'), fail = document.getElementById('pl-qw-fail'), m = document.getElementById('pl-qw-fail-msg');
  if (prog) prog.style.display = 'none';
  if (m) m.textContent = msg || '';
  if (fail) fail.style.display = '';
}
function _plQwProgHide() {
  clearInterval(_plQwProgTimer); _plQwProgTimer = null;
  ['pl-qw-prog', 'pl-qw-fail'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}
function _plQwSetBusy(busy) {
  const btn = document.getElementById('pl-qw-go'), st = document.getElementById('pl-qw-status'), ta = document.getElementById('pl-qw-memo');
  if (btn) { btn.disabled = busy; btn.textContent = busy ? '정리하는 중…' : 'AI로 정리하기'; }
  if (st) st.textContent = busy ? 'AI가 정리하고 있어요' : '메모 길이에 따라 몇 초~30초 정도 걸려요';
  if (ta) ta.disabled = busy;
}
// Firebase 오류를 사람이 읽을 수 있는 문장으로 — 함수 미배포·네트워크는 'internal'만, 제한시간 초과는 deadline-exceeded
function _plQwFriendlyErr(e, raw) {
  const code = String(e?.code || '');
  if (/deadline-exceeded/.test(code) || /deadline/i.test(raw)) return '응답이 너무 오래 걸려 멈췄어요. 메모를 두세 번에 나눠서 다시 시도해 주세요.';
  if (/^internal$/i.test(String(raw).trim())) return '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';
  if (/unavailable/.test(code)) return 'AI 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';
  return raw;
}
function _plQwSetErr(msg) {
  const el = document.getElementById('pl-qw-err');
  if (!el) return;
  el.textContent = msg || '';
  el.style.display = msg ? '' : 'none';
}
async function plQwRun() {
  const memo = (document.getElementById('pl-qw-memo')?.value || '').trim();
  if (!memo) { _plQwSetErr('메모를 먼저 써 주세요.'); return; }
  if (!window._fbFns) { _plQwSetErr('서버에 연결되지 않았어요. 새로고침 후 다시 시도해 주세요.'); return; }
  if (!_plQw) plOpenQuickWrite();
  _plQw.requested = true; _plQw.memo = memo;
  const runSession = _plQw.sessionId;
  _plQwSetErr(''); _plQwSetBusy(true);
  _plQwProgStart(memo.length);
  _plQwLog('request', { memoLen: memo.length });
  const t0 = Date.now();
  let blocks, cost = {};
  try {
    // 서버 제한시간(120초)에 맞춰 기다림 — 기본값(70초)이면 긴 메모에서 화면이 먼저 포기한다
    const res = await window._fbFns.httpsCallable('structureProjectLog', { timeout: 125000 })({ memo, today: _plTodayStr() });
    blocks = res?.data?.blocks || [];
    cost = _plQwCost(res?.data?.usage, res?.data?.model);
    if (!blocks.length) throw Object.assign(new Error('정리할 내용을 찾지 못했어요. 조금 더 구체적으로 써 주세요.'), { details: res?.data });
  } catch (e) {
    const raw = e?.message || String(e);
    const msg = _plQwFriendlyErr(e, raw);
    // 잘림·해석 실패도 AI는 이미 호출됐으므로 서버가 details로 준 사용량을 비용으로 기록
    _plQwLog('fail', Object.assign({ error: `${raw}`.slice(0, 300), ms: Date.now() - t0, memo }, _plQwCost(e?.details?.usage, e?.details?.model)));
    _plQwSetBusy(false);
    _plQwProgFail(msg);
    return;
  }
  // 기다리다 창을 닫았으면 결과로 작성 화면을 갑자기 열지 않는다(비용·결과는 기록)
  const qwOpen = document.getElementById('pl-modal-qw')?.classList.contains('open');
  if (!qwOpen || !_plQw || _plQw.sessionId !== runSession) {
    _plQwLog('done', { ...cost, sessionId: runSession, ms: Date.now() - t0, memo, aiResult: blocks, discarded: true });
    _plQwSetBusy(false); _plQwProgHide();
    return;
  }
  _plQwProgDone();
  await new Promise(r => setTimeout(r, 350)); // 100% 막대를 잠깐 보여주고 넘어감
  const draftBlocks = blocks.map(_plQwBuildBlock);
  _plQwLog('done', {
    ...cost,
    ms: Date.now() - t0, memo, aiResult: blocks,
    blockCount: draftBlocks.length, itemCount: draftBlocks.reduce((n, b) => n + b.items.length, 0),
    matched: draftBlocks.map(b => ({ from: b.qw.from, kind: b.qw.kind, cands: b.qw.cands.map(c => c.label) })),
  });
  _plQwSetBusy(false);
  closeModal('pl-modal-qw');
  _plDraft = { blocks: draftBlocks };
  plOpenWrite(null, true);
}

// ── 대상 매칭: AI가 뽑은 이름 → 등록된 광고주/브랜드/매체 후보 ──
function _plQwNorm(s) { return String(s || '').toLowerCase().replace(/[\s·.,()\[\]\-_/'"]/g, ''); }
// 영문 한 글자를 한글 읽기로 바꾼 비교도 같이 한다 — 등록명 '밀크T'를 메모에 '밀크티'로 쓰는 경우
// (2026-11-23, 사용자 리포트). 원래 비교에 '추가'로만 쓰므로 기존에 맞던 건 그대로 맞고, 후보는 어차피
// 사람이 노란 칸에서 확인한다.
const PL_QW_LATIN_KO = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '알', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '지' };
function _plQwLatinKo(s) { return String(s || '').replace(/[a-z]/g, ch => PL_QW_LATIN_KO[ch] || ch); }
function _plQwNameScoreRaw(n, q) {
  if (!n || !q || q.length < 2) return 0;
  if (n === q) return 3;
  if (n.length >= 2 && (n.includes(q) || q.includes(n))) return 2;
  return 0;
}
function _plQwNameScore(name, q) {
  const n = _plQwNorm(name);
  return Math.max(_plQwNameScoreRaw(n, q), _plQwNameScoreRaw(_plQwLatinKo(n), _plQwLatinKo(q)));
}
function _plQwCandsFor(target) {
  // 작성 요령의 "[매체 ○○]", "[내부]" 표기가 이름에 딸려 오면 떼고 비교
  const q = _plQwNorm(String(target?.text || '').replace(/^\s*(매체|내부)\s*[)\]:]?\s*/, ''));
  const advQ = _plQwNorm(target?.advertiser);
  const adv = [], media = [];
  SELLER_DATA.forEach(s => {
    const sellerOk = !advQ || _plQwNameScore(s.company, advQ) > 0;
    (s.brands || []).forEach(b => {
      const sc = _plQwNameScore(b.name, q);
      if (sc && sellerOk) adv.push({ score: sc + (advQ ? 1 : 0), scope: 'project', seller: s.company, content: b.name, label: `${s.company} › ${b.name}` });
    });
    const cs = _plQwNameScore(s.company, q);
    if (cs) adv.push({ score: cs - 0.5, scope: 'advertiser', seller: s.company, content: null, label: `${s.company} (광고주 전반)` });
  });
  MEDIA_DATA.forEach(m => {
    const sc = _plQwNameScore(m.company, q);
    if (sc) media.push({ score: sc, scope: 'media', media: m.company, label: `매체 ${m.company}` });
  });
  const sortTop = arr => arr.sort((a, b) => b.score - a.score).filter((c, i, all) => all.findIndex(x => x.label === c.label) === i).slice(0, 6);
  if (target?.kind === 'internal') {
    const name = (target.text || '').trim();
    if (!name) return [];
    // 이미 쓰고 있는 내부업무 프로젝트 이름이 있으면 그 이름으로(같은 일이 이름만 달리 새로 생기지 않게)
    const existing = [...new Set((typeof PL_LOGS !== 'undefined' ? PL_LOGS : []).filter(l => l.scope === 'internal' && l.seller).map(l => l.seller))]
      .map(s => ({ s, sc: _plQwNameScore(s, q) })).filter(x => x.sc >= 2).sort((a, b) => b.sc - a.sc).slice(0, 4)
      .map(x => ({ score: x.sc, scope: 'internal', seller: x.s, content: null, label: `내부업무 · ${x.s}` }));
    if (existing.length) return existing.some(c => c.score >= 3) ? existing.filter(c => c.score >= 3) : existing;
    return [{ score: 1, scope: 'internal', seller: name, content: null, label: `내부업무 · ${name} (새 프로젝트)` }];
  }
  // 정확히 같은 이름이 있으면 그것만(부분일치 후보는 접는다) — 같은 점수끼리는 모두 후보로
  // "천재교과서 밀크티"처럼 광고주명+브랜드명을 같이 쓰면 그 광고주의 브랜드가 맞으므로 '광고주 전반' 후보는 뺀다
  const brandSellers = new Set(adv.filter(c => c.scope === 'project').map(c => c.seller));
  for (let i = adv.length - 1; i >= 0; i--) if (adv[i].scope === 'advertiser' && brandSellers.has(adv[i].seller)) adv.splice(i, 1);
  const primary = sortTop(target?.kind === 'media' ? media : adv);
  const list = primary.length ? primary : sortTop(target?.kind === 'media' ? adv : media); // 종류를 잘못 짚은 경우 대비
  if (!list.length) return [];
  const best = list[0].score;
  return best >= 3 ? list.filter(c => c.score >= 3) : list;
}
function _plQwTargetSig(b) { return [b.scope || '', b.seller || '', b.content || '', b.media || ''].join('|'); }
function _plQwApplyCand(block, c) {
  block.scope = c.scope; block.seller = c.seller || null; block.content = c.content || null;
  block.media = c.media || null; block.campaignId = null; block.product = null;
}
function _plQwMatchMedias(names) {
  const out = [];
  (names || []).forEach(n => {
    const q = _plQwNorm(n);
    let hit = MEDIA_DATA.find(m => _plQwNameScore(m.company, q) >= 3) || MEDIA_DATA.find(m => _plQwNameScore(m.company, q) >= 2);
    if (hit && !out.includes(hit.company)) out.push(hit.company);
  });
  return out;
}
// AI 결과 블록 → 작성 모달 블록
function _plQwBuildBlock(ab) {
  const block = _plEmptyBlock();
  const cands = _plQwCandsFor(ab.target);
  if (cands.length === 1) _plQwApplyCand(block, cands[0]);
  block.qw = { from: ab.target?.text || '', kind: ab.target?.kind || 'advertiser', cands, confirmed: false, changed: false };
  block.items = (ab.items || []).map(ai => {
    const it = _plEmptyItem();
    it.logType = ai.type === '매체정보' ? '시스템제약' : (ai.type || '운영');
    it.summary = (ai.summary || '').slice(0, 60);
    const det = (ai.details || []).map(t => ({ label: '', text: t }));
    while (det.length < 2) det.push({ label: '', text: '' });
    it.detail = det;
    if (block.scope !== 'media') _plItemSetMedia(it, _plQwMatchMedias(ai.medias));
    it.qwStage = ai.stage || null;
    it.qwProgress = ai.progress;
    it.progress = '';
    return it;
  });
  if (!block.items.length) block.items = [_plEmptyItem()];
  _plQwApplyStages(block, true);
  return block;
}
// 기준표(분양/일반)가 대상에 따라 달라지므로, 대상이 정해지거나 바뀔 때 AI 추천 진척률을 다시 매긴다.
// 사람이 이미 진척률을 고친 항목은 건드리지 않는다.
function _plQwApplyStages(block, initial) {
  block.items.forEach(it => _plQwApplyStageItem(block, it, initial));
}
// floor: 이어쓰기 AI는 이전 기록 진척률보다 낮게 채우지 않는다
function _plQwApplyStageItem(block, it, initial, floor) {
  const std = _plStageStdAuto(block);
  {
    if (!it.qwOrig && !initial) return;
    const untouched = initial || String(it.progress ?? '') === String(it.qwOrig?.progress ?? '');
    if (!untouched) return;
    let pct = '', idx = null;
    if (it.qwStage && block.scope !== 'media' && PL_STAGE_TYPES.includes(it.logType)) {
      pct = PL_QW_STAGE_PCT[std][it.qwStage]; idx = PL_QW_STAGE_IDX[std][it.qwStage];
    } else if (it.qwProgress != null) {
      pct = it.qwProgress;
    } else if (it.qwStage) {
      pct = PL_QW_STAGE_PCT[std][it.qwStage];
    }
    if (floor != null && pct !== '' && pct != null && Number(pct) < Number(floor)) { pct = floor; idx = null; }
    it.progress = pct === '' || pct == null ? '' : String(pct);
    it.stageIdx = idx; it.stageStd = undefined;
    it.qwOrig = {
      logType: initial ? it.logType : (it.qwOrig?.logType ?? it.logType),
      progress: it.progress,
      summary: initial ? it.summary : (it.qwOrig?.summary ?? it.summary),
      detail: initial ? _plQwDetailText(it) : (it.qwOrig?.detail ?? _plQwDetailText(it)),
    };
  }
}
function _plQwDetailText(it) { return (it.detail || []).map(d => (d && d.text || '').trim()).filter(Boolean).join('\n'); }
function _plQwEditedFields(it) {
  const o = it.qwOrig;
  if (!o) return [];
  const f = [];
  if (it.logType !== o.logType) f.push('유형');
  if (String(it.progress ?? '') !== String(o.progress ?? '')) f.push('진척률');
  if ((it.summary || '').trim() !== (o.summary || '').trim()) f.push('내용');
  if (_plQwDetailText(it) !== o.detail) f.push('하위줄');
  return f;
}
// 사람이 블록 대상을 바꾸거나(검색창·브랜드) 노란 칸 버튼으로 고르면 호출 — 확인 처리 + 진척률 기준표 재계산
function _plQwAfterTarget(block) {
  if (!block || !block.qw || !block.scope) return;
  const sig = _plQwTargetSig(block);
  const wasConfirmed = block.qw.confirmed;
  block.qw.confirmed = true;
  // AI가 찾은 후보(1개면 그것, 여러 개면 그중 하나)를 그대로 골랐으면 '바꿈' 아님, 그 밖의 대상이면 바꿈
  block.qw.changed = !block.qw.cands.some(c => _plQwTargetSig(c) === sig);
  if (!wasConfirmed) _plQwLog('target', { from: block.qw.from, label: _plQwBlockLabel(block), changed: block.qw.changed });
  // 이어쓰기 후보에 연결해 둔 항목이 있는데 대상이 바뀌어 그 일지와 대상이 달라졌으면 연결을 푼다
  block.items.forEach(it => {
    if (!it.qwContLinked) return;
    const log = PL_LOGS.find(l => l.id === it.qwContLinked.logId);
    if (log && _plQwLogMatchesBlock(block, log)) return;
    _plQwLog('cont_unlink', { logId: it.qwContLinked.logId, summary: it.summary || '', reason: 'target_changed' });
    it.refLog = null; it.continuedFromId = null; it.qwContLinked = null; it.resolveChecked = false;
  });
  block.items.forEach(it => { it.qwContDismiss = false; it.qwSuggestLogged = false; });
  _plQwApplyStages(block, false);
}
function _plQwBlockLabel(b) {
  if (b.scope === 'media') return `매체 ${b.media || ''}`;
  if (b.scope === 'internal') return `내부업무 · ${b.seller || ''}`;
  return `${b.seller || ''}${b.content ? ' › ' + b.content : ''}`;
}
function plQwConfirm(bi) {
  const block = _plDraft.blocks[bi];
  if (!block?.qw || !block.scope) return;
  _plQwAfterTarget(block);
  _plRenderWriteModal();
}
function plQwPickCand(bi, ci) {
  const block = _plDraft.blocks[bi];
  const c = block?.qw?.cands[ci];
  if (!c) return;
  _plQwApplyCand(block, c);
  _plQwAfterTarget(block);
  _plRenderWriteModal();
}
function plQwReopen(bi) {
  const block = _plDraft.blocks[bi];
  if (block?.qw) { block.qw.confirmed = false; _plRenderWriteModal(); }
}
function _plQwBlockBarHtml(block, bi) {
  const q = block.qw;
  if (!q) return '';
  const from = _escHtml(q.from || '');
  if (q.confirmed) {
    return `<div class="pl-qw-bar ok">✓ 대상 확인됨 <b>${_escHtml(_plQwBlockLabel(block))}</b>${q.split ? ' <span class="form-hint">(분리한 블록)</span>' : (q.changed ? ' <span class="form-hint">(직접 바꿈)</span>' : '')}
      <button type="button" class="pl-qw-mini" onclick="plQwReopen(${bi})">다시 확인</button></div>`;
  }
  if (q.split && !block.scope) {
    return `<div class="pl-qw-bar need"><span class="pl-qw-q">대상 선택 필요</span> 분리한 항목이에요. 위 검색창에서 이 항목의 대상을 골라 주세요.</div>`;
  }
  if (block.scope && (q.cands.length <= 1 || q.cands.some(c => _plQwTargetSig(c) === _plQwTargetSig(block)))) {
    return `<div class="pl-qw-bar need"><span class="pl-qw-q">확인 필요</span> 메모의 "${from}"에서 찾은 대상: <b>${_escHtml(_plQwBlockLabel(block))}</b>
      <span class="pl-qw-acts"><button type="button" class="pl-qw-mini yes" onclick="plQwConfirm(${bi})">맞아요</button><span class="form-hint">아니면 위 검색창에서 다른 대상을 고르세요</span></span></div>`;
  }
  if (q.cands.length > 1) {
    return `<div class="pl-qw-bar need"><span class="pl-qw-q">확인 필요</span> 메모의 "${from}"과 맞는 대상이 ${q.cands.length}곳이에요.
      <span class="pl-qw-acts">${q.cands.map((c, ci) => `<button type="button" class="pl-qw-mini" onclick="plQwPickCand(${bi},${ci})">${_escHtml(c.label)}</button>`).join('')}<span class="form-hint">또는 위 검색창에서 고르세요</span></span></div>`;
  }
  return `<div class="pl-qw-bar need"><span class="pl-qw-q">확인 필요</span> 메모의 "${from}"을 등록된 광고주·브랜드·매체에서 찾지 못했어요. 위 대상 칸("${from}")을 눌러 검색하거나 다른 이름으로 찾아 골라 주세요.</div>`;
}
function _plQwItemChip(it, field) {
  if (!it.qwOrig) return '';
  const same = field === 'type' ? it.logType === it.qwOrig.logType : String(it.progress ?? '') === String(it.qwOrig.progress ?? '');
  if (field === 'progress' && String(it.qwOrig.progress ?? '') === '') return '';
  return `<span class="pl-qw-chip${same ? '' : ' edited'}">${same ? 'AI' : '수정'}</span>`;
}
// 저장 직후 — 일지 문서 aiAssist는 plSaveLog가 넣고, 여기선 사람별 기록(quickWriteEvents)만
// 사용 기록용 'AI가 처음 채운 값' — 고친 칸이 있는 항목만(용량 아끼기). 사용현황 '빠른 작성'에서 AI → 최종으로 보여 줌(2026-12-08, 사용자 요청)
function _plQwOrigForLog(s) {
  const o = s.qwOrig, ed = (s.doc.aiAssist && s.doc.aiAssist.editedFields) || [];
  const out = {};
  if (o && ed.length) out.orig = { logType: o.logType, progress: o.progress === '' || o.progress == null ? null : +o.progress, summary: o.summary || '', detail: o.detail ? String(o.detail).split('\n') : [] };
  if (s.doc.aiAssist && s.doc.aiAssist.targetChanged && s.qwFrom != null) out.targetFrom = s.qwFrom;
  return out;
}
function _plQwAfterSave(savedDocs, blocksSnapshot) {
  if (!_plQw) return;
  _plQw.saved = true;
  const items = savedDocs.filter(s => s.doc.aiAssist && s.doc.aiAssist.quickWrite).map(s => ({
    id: s.doc.id, target: _plQwBlockLabel(s.doc.scope === 'campaign' ? Object.assign({}, s.doc, { scope: 'project' }) : s.doc)
      + (s.doc.scope === 'campaign' && s.doc.campaignId ? ` (${s.doc.campaignId})` : ''),
    logType: s.doc.logType, summary: s.doc.summary, progress: s.doc.progress,
    detail: (s.doc.detail || []).map(d => d.text), editedFields: s.doc.aiAssist.editedFields || [],
    targetChanged: !!s.doc.aiAssist.targetChanged, manualItem: !!s.doc.aiAssist.manualItem,
    continued: !!s.doc.continuedFromId, resolved: !!s.doc.continuedFromId && s.doc.progress >= 100,
    ..._plQwOrigForLog(s),
  }));
  _plQwLog('save', {
    logCount: items.length,
    targetChangedBlocks: blocksSnapshot.filter(b => b.qw && b.qw.changed).length,
    editedCount: items.reduce((n, x) => n + x.editedFields.length, 0),
    durationSec: Math.round((Date.now() - (_plQw.startedAt || Date.now())) / 1000),
    items,
  });
  _plQw = null;
}

// ── 블록에서 항목 분리 (2026-11-23) — 한 블록에 잘못 묶인 항목을 떼어 내 새 블록으로 ──
// 매체가 붙은 항목은 "그 매체 일지로" 바로 분리(사람이 고른 것이라 확인됨), 아니면 빈 새 블록으로 옮겨
// 위 검색창에서 대상을 고르게 한다. 일반 작성에서도 쓰고, 빠른 작성 블록이면 사용 기록에 'split'을 남긴다.
// 이어쓰기 항목(refLog)은 대상이 이전 기록에 묶여 있어 분리하지 않는다.
function _plSplitRowHtml(block, bi, ii, it) {
  if (!block || block.items.length < 2 || it.refLog || !block.scope) return '';
  const medias = block.scope !== 'media' ? _plItemMediaList(it) : [];
  return `<div class="pl-split-row">${medias.map((m, mi) =>
      `<button type="button" class="pl-split-btn" onclick="_plSplitItem(${bi},${ii},${mi})">↗ 매체 ${_escHtml(m)} 일지로 분리</button>`).join('')}
    <button type="button" class="pl-split-btn" onclick="_plSplitItem(${bi},${ii},-1)">↗ 다른 대상으로 분리</button></div>`;
}
function _plCloneItem(it) {
  return Object.assign({}, it, {
    detail: (it.detail || []).map(d => Object.assign({}, d)), refMedia: [...(it.refMedia || [])],
    refCampaigns: [...(it.refCampaigns || [])], links: [...(it.links || [])], images: [...(it.images || [])],
    collaborators: [...(it.collaborators || [])],
  });
}
function _plSplitItem(bi, ii, mi) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  if (!it) return;
  const medias = _plItemMediaList(it);
  const media = mi >= 0 ? medias[mi] : null;
  block.items.splice(ii, 1);
  let nb;
  if (media) {
    // 매체 일지로: 블록 자체가 그 매체가 되므로 항목의 매체·캠페인 연결은 비운다
    const moved = _plCloneItem(it);
    moved.media = null; moved.refMedia = []; moved.campaignId = null; moved.refCampaigns = [];
    // "대홍기획/다우기술"처럼 매체가 여럿이면 나머지 매체 몫은 원래 자리에 남긴다(한 번 더 누르면 됨)
    const rest = medias.filter(m => m !== media);
    if (rest.length) { const keep = _plCloneItem(it); _plItemSetMedia(keep, rest); block.items.splice(ii, 0, keep); }
    nb = _plEmptyBlock({ scope: 'media', media });
    nb.items = [moved];
  } else {
    nb = _plEmptyBlock();
    nb.items = [it];
  }
  if (block.qw) {
    nb.qw = { from: media || '', kind: media ? 'media' : '', cands: [], confirmed: !!media, changed: true, split: true };
    _plQwLog('split', { from: _plQwBlockLabel(block), to: media ? `매체 ${media}` : '(대상 미정)', summary: it.summary || '' });
    _plQwApplyStages(nb, false);
  }
  _plDraft.blocks.splice(bi + 1, 0, nb);
  _plRenderWriteModal();
  _plFlashScrollTo(`#pl-w-blocks .pl-block[data-bi="${bi + 1}"]`);
  if (!media) setTimeout(() => document.getElementById(`pl-tgt-${bi + 1}`)?.focus(), 350);
}

// ── 빠른 작성 결과에 '이어쓰기 후보' 제시 (2026-11-23) ──
// 빠른 작성으로만 쓰면 이전 일지와 연결이 끊겨(미완료 목록에 옛 건이 남고, 경과 링크·원작성자 알림이 없음)
// 이어쓰기가 무력해진다는 우려 → 대상 확인이 끝난 블록의 항목마다 '같은 대상의 내 미완료 일지'를 찾아
// 보여주고, 사람이 [이어서 쓰기]를 눌러야만 연결한다(기존 _plContinueFromLog와 같은 값을 채움 → 저장·
// 알림·미완료 목록 처리는 기존 경로 그대로). AI를 쓰지 않으며 저장을 막지 않는다.
// 일지 l이 블록 대상과 같은 대상인지 — 광고주·브랜드는 seller+content(캠페인 일지 포함), 매체·내부업무는 각자
function _plQwLogMatchesBlock(block, l) {
  if (!block || !l) return false;
  if (block.scope === 'media') return l.scope === 'media' && l.media === block.media;
  if (block.scope === 'internal') return l.scope === 'internal' && l.seller === block.seller;
  if (l.scope === 'media' || l.scope === 'internal') return false;
  return l.seller === block.seller && (l.content || null) === (block.content || null);
}
function _plQwContCands(block, it) {
  if (!block || !block.scope || typeof _plContinueCandidates !== 'function') return [];
  const usedIds = new Set();
  _plDraft.blocks.forEach(b => b.items.forEach(x => { if (x !== it && x.continuedFromId) usedIds.add(x.continuedFromId); }));
  const same = l => !usedIds.has(l.id) && _plQwLogMatchesBlock(block, l);
  const medias = new Set(_plItemMediaList(it));
  const mediaHit = l => medias.size && [l.media, ...(l.refMediaNames || [])].some(m => m && medias.has(m)) ? 1 : 0;
  return _plContinueCandidates().filter(same)
    .sort((a, b) => (mediaHit(b) - mediaHit(a)) || (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 3);
}
function _plQwContSuggestHtml(block, bi, ii, it) {
  if (!block?.qw || !block.qw.confirmed || !it.qwOrig || it.qwCont) return '';
  if (it.refLog && it.qwContLinked) {
    return `<div class="pl-qw-cont linked">🔗 위 이전 기록에 <b>이어서 쓰는 중</b>이에요. 저장하면 이전 기록은 미완료 목록에서 빠져요.
      <button type="button" class="pl-qw-mini" onclick="plQwUnlinkCont(${bi},${ii})">연결 취소</button></div>`;
  }
  if (it.refLog || it.qwContDismiss) return '';
  const cands = _plQwContCands(block, it);
  if (!cands.length) return '';
  if (!it.qwSuggestLogged) {
    it.qwSuggestLogged = true;
    _plQwLog('cont_suggest', { target: _plQwBlockLabel(block), summary: it.summary || '', candCount: cands.length, candIds: cands.map(c => c.id) });
  }
  it.qwContCandIds = cands.map(c => c.id);
  return `<div class="pl-qw-cont"><div class="pl-qw-cont-t">🔗 이어쓰기 후보 <span class="form-hint">이 내용이 아래 일지의 후속이면 연결하세요</span>
      <button type="button" class="pl-qw-mini" onclick="plQwSkipCont(${bi},${ii})">새 일지로</button></div>
    ${cands.map((l, ci) => `<div class="pl-qw-cont-row"><span class="f-mono">${_escHtml((l.logDate || '').slice(5).replace('-', '/'))}</span>
      <span class="badge pl-lg-${l.logType}">${_escHtml(_plTypeLabel(l.logType || ''))}</span>
      <span class="pl-qw-cont-sum">${_escHtml(l.summary || '')}</span><span class="f-mono">${l.progress}%</span>
      <button type="button" class="pl-qw-mini yes" onclick="plQwLinkCont(${bi},${ii},${ci})">이어서 쓰기</button></div>`).join('')}
  </div>`;
}
function plQwLinkCont(bi, ii, ci) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  const id = it?.qwContCandIds?.[ci];
  const log = id ? _plContinueTarget(PL_LOGS.find(l => l.id === id)) : null;
  if (!log || !_plQwLogMatchesBlock(block, log)) { _plRenderWriteModal(); return; } // 후보 목록이 오래됐으면(대상 변경 직후) 다시 그림
  it.refLog = { logDate: log.logDate, logType: log.logType, progress: log.progress, summary: log.summary, writer: log.writer, detail: log.detail };
  it.continuedFromId = log.id;
  it.qwContLinked = { logId: log.id };
  // 캠페인 일지를 이어쓰면 같은 캠페인으로(블록이 광고주/프로젝트 단계일 때), 공동작업자도 이어받음 — _plContinueFromLog와 동일
  if (log.campaignId && _plItemMultiCampEligible(block) && !_plItemCampsList(it).length) _plItemSetCamps(it, [log.campaignId]);
  if (!(it.collaborators || []).length) it.collaborators = (log.collaborators || []).map(c => ({ id: c.id, name: c.name }));
  // 이슈·요청을 이어쓰면 기본 유형은 '대응'(기존 이어쓰기 규칙) — AI 추천을 사람이 아직 안 바꿨을 때만
  if (['이슈', '요청'].includes(log.logType) && it.logType === it.qwOrig?.logType) { it.logType = '대응'; it.qwOrig.logType = '대응'; }
  _plQwLog('cont_link', { target: _plQwBlockLabel(block), summary: it.summary || '', logId: log.id, logSummary: log.summary || '', logProgress: log.progress });
  _plRenderWriteModal();
}
function plQwUnlinkCont(bi, ii) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (!it?.qwContLinked) return;
  _plQwLog('cont_unlink', { logId: it.qwContLinked.logId, summary: it.summary || '' });
  it.refLog = null; it.continuedFromId = null; it.qwContLinked = null; it.resolveChecked = false;
  _plRenderWriteModal();
}
function plQwSkipCont(bi, ii) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  if (!it) return;
  it.qwContDismiss = true;
  _plQwLog('cont_skip', { target: _plQwBlockLabel(block), summary: it.summary || '', candIds: it.qwContCandIds || [] });
  _plRenderWriteModal();
}

// ── 이어쓰기 칸 안 '줄글 → AI 정리' (2026-11-23) ──
// 대상은 이전 기록으로 이미 정해져 있어 대상 확인이 없다. 이전 기록을 참고해 내용·유형·진척률을 채우고,
// 끝난 것 같으면 "완료 처리" 체크를 '제안'만 한다(완료 처리는 원본을 닫고 알림이 가므로 AI가 체크하지 않음).
// 이어쓰기 칸 'AI로 정리' 표시 여부 — 사용자 요청으로 숨김(2026-11-24, 빠른 작성 버튼과 함께). true로 바꾸면 다시 보임
const PL_CONT_AI_ENABLED = false;
function _plContAiHtml(bi, ii, it) {
  if (!PL_CONT_AI_ENABLED) return '';
  // 빠른 작성으로 이미 채운 항목을 이어쓰기 후보에 연결한 경우엔 AI 정리 칸을 또 띄우지 않는다
  if (!it.refLog || (it.qwOrig && !it.contAi)) return '';
  const st = it.contAi || {};
  if (st.done) {
    return `<div class="pl-cont-ai done">✨ AI가 아래 칸을 채웠어요. <span class="pl-qw-chip" style="position:static;">AI</span> 표시 칸이 맞는지 봐 주세요.${st.resolve ? ' <b>이 기록으로 끝난 것 같아요</b> — 맞으면 아래 "완료 처리"를 체크하세요.' : ''}
      <button type="button" class="pl-qw-mini" onclick="_plContAiReset(${bi},${ii})">다시 쓰기</button></div>`;
  }
  if (st.busy) {
    // 진행 막대 — 다시 그려져도 시작 시각 기준으로 이어서 차오르게(타이머는 토큰으로 요소를 찾음)
    const sec = (Date.now() - (st.startedAt || Date.now())) / 1000, exp = _plProgExpectedSec((st.memo || '').length);
    const pct = _plProgPct(sec, exp);
    return `<div class="pl-cont-ai">
      <div class="pl-qw-prog" style="margin:0;">
        <div class="pl-qw-prog-top"><span id="pl-cont-st-${st.tok}">${_plProgStage(pct, true)}</span><span id="pl-cont-tm-${st.tok}" class="f-mono">${Math.floor(sec)}초</span></div>
        <div class="pl-qw-prog-bar"><div class="pl-qw-prog-fill" id="pl-cont-fill-${st.tok}" style="width:${pct.toFixed(1)}%;"></div></div>
      </div>
    </div>`;
  }
  return `<div class="pl-cont-ai${st.err ? ' failed' : ''}">
    ${st.err ? `<div class="pl-qw-fail-t" style="margin-bottom:4px;">⚠ 정리하지 못했어요</div>` : ''}
    <div class="pl-cont-ai-t">✨ 줄글로 쓰고 AI로 정리 <span class="pl-qw-beta">베타</span> <span class="form-hint">직접 쓰려면 비워 두고 아래 칸에 바로 쓰세요</span></div>
    <textarea id="pl-cont-${bi}-${ii}" class="pl-mini" rows="2" maxlength="2000" style="width:100%;resize:vertical;font-family:inherit;line-height:1.5;"
      placeholder="예) 신청서 받아서 국민카드에 넘김. 문구 검수 끝났고 12/4 오전 10시 발송 확정. 테스트 문자는 내일 받기로 함"
      oninput="(_plDraft.blocks[${bi}].items[${ii}].contAi=Object.assign(_plDraft.blocks[${bi}].items[${ii}].contAi||{}, {memo:this.value}))">${_escHtml(st.memo || '')}</textarea>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px;">
      <button type="button" class="pl-qw-mini yes" onclick="plContAiRun(${bi},${ii})">${st.err ? '다시 시도' : 'AI로 정리해서 아래 칸 채우기'}</button>
      ${st.err ? `<span style="color:var(--red);font-size:11.5px;">${_escHtml(st.err)}</span>` : ''}
    </div>
  </div>`;
}
function _plContAiReset(bi, ii) {
  const it = _plDraft.blocks[bi]?.items[ii];
  if (it) { it.contAi = { memo: it.contAi?.memo || '' }; _plRenderWriteModal(); }
}
async function plContAiRun(bi, ii) {
  const block = _plDraft.blocks[bi];
  const it = block?.items[ii];
  if (!it || !it.refLog) return;
  const memo = (document.getElementById(`pl-cont-${bi}-${ii}`)?.value || '').trim();
  if (!memo) { it.contAi = { err: '메모를 먼저 써 주세요.' }; _plRenderWriteModal(); return; }
  if (!window._fbFns) { it.contAi = { memo, err: '서버에 연결되지 않았어요. 새로고침 후 다시 시도해 주세요.' }; _plRenderWriteModal(); return; }
  const sessionId = `QWC-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  it.qwContSession = sessionId; _plQwContStarts[sessionId] = Date.now();
  const tok = sessionId.slice(-12).replace(/[^A-Za-z0-9]/g, '');
  it.contAi = { memo, busy: true, startedAt: Date.now(), tok };
  _plRenderWriteModal();
  // 진행 막대 갱신 — 모달이 다시 그려져도 토큰으로 요소를 찾아 이어서 채운다
  const exp = _plProgExpectedSec(memo.length);
  const progTimer = setInterval(() => {
    if (!it.contAi || !it.contAi.busy) { clearInterval(progTimer); return; }
    const sec = (Date.now() - it.contAi.startedAt) / 1000, pct = _plProgPct(sec, exp);
    const fill = document.getElementById(`pl-cont-fill-${tok}`), stEl = document.getElementById(`pl-cont-st-${tok}`), tm = document.getElementById(`pl-cont-tm-${tok}`);
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (stEl) stEl.textContent = _plProgStage(pct, true);
    if (tm) tm.textContent = `${Math.floor(sec)}초`;
  }, 200);
  _plQwLog('cont_request', { sessionId, memoLen: memo.length });
  const ref = it.refLog;
  const prev = {
    logType: ref.logType, progress: ref.progress, summary: ref.summary || '',
    detail: (ref.detail || []).map(d => d.text || '').filter(Boolean), target: _plQwBlockLabel(block),
  };
  const t0 = Date.now();
  let res;
  try {
    res = (await window._fbFns.httpsCallable('structureProjectLog', { timeout: 125000 })({ mode: 'continue', memo, today: _plTodayStr(), prev }))?.data || {};
    if (!(res.items || []).length) throw Object.assign(new Error('정리할 내용을 찾지 못했어요. 조금 더 구체적으로 써 주세요.'), { details: res });
  } catch (e) {
    clearInterval(progTimer);
    const raw = e?.message || String(e);
    const msg = _plQwFriendlyErr(e, raw);
    _plQwLog('cont_fail', Object.assign({ sessionId, error: raw.slice(0, 300), ms: Date.now() - t0, memo }, _plQwCost(e?.details?.usage, e?.details?.model)));
    it.contAi = { memo, err: msg };
    if (_plDraft.blocks[bi]?.items[ii] === it) _plRenderWriteModal();
    return;
  }
  clearInterval(progTimer);
  if (_plDraft.blocks[bi]?.items[ii] !== it) return; // 그새 모달이 닫혔거나 항목이 바뀜
  const floor = ref.progress != null ? Number(ref.progress) : null;
  const fill = (target, ai) => {
    target.logType = ai.type === '매체정보' ? '시스템제약' : (ai.type || '운영');
    target.summary = (ai.summary || '').slice(0, 60);
    const det = (ai.details || []).map(t => ({ label: '', text: t }));
    while (det.length < 2) det.push({ label: '', text: '' });
    target.detail = det;
    if (block.scope !== 'media' && !target.campaignId) { const m = _plQwMatchMedias(ai.medias); if (m.length) _plItemSetMedia(target, m); }
    target.qwStage = ai.stage || null; target.qwProgress = ai.progress; target.progress = '';
    target.qwCont = true; target.qwContSession = sessionId;
  };
  fill(it, res.items[0]);
  _plQwApplyStageItem(block, it, true, floor);
  // 이전 건과 무관한 다른 건이 섞여 있었으면 같은 블록에 새 항목으로(이어쓰기 아님)
  res.items.slice(1).forEach((ai, k) => {
    const extra = _plEmptyItem();
    extra.media = it.media; extra.refMedia = [...(it.refMedia || [])];
    fill(extra, ai);
    _plQwApplyStageItem(block, extra, true, null);
    block.items.splice(ii + 1 + k, 0, extra);
  });
  it.contAi = { memo, done: true, resolve: !!res.resolve };
  _plQwLog('cont_done', Object.assign({ sessionId, ms: Date.now() - t0, memo, aiResult: res.items, resolveSuggested: !!res.resolve,
    prev: { summary: prev.summary, progress: prev.progress }, target: prev.target, itemCount: res.items.length }, _plQwCost(res.usage, res.model)));
  _plRenderWriteModal();
}
// 이어쓰기 AI로 채운 항목을 저장했을 때 — 세션별로 'save' 한 줄(mode: continue)
function _plQwAfterContSave(savedDocs) {
  const bySession = {};
  savedDocs.forEach(sd => {
    const a = sd.doc.aiAssist;
    if (!a || !a.continueAI || !a.sessionId) return;
    (bySession[a.sessionId] = bySession[a.sessionId] || []).push(Object.assign({}, sd.doc, { _qwExtra: _plQwOrigForLog(sd) }));
  });
  Object.entries(bySession).forEach(([sessionId, docs]) => {
    const items = docs.map(d => ({
      id: d.id, target: _plQwBlockLabel(d.scope === 'campaign' ? Object.assign({}, d, { scope: 'project' }) : d),
      logType: d.logType, summary: d.summary, progress: d.progress, detail: (d.detail || []).map(x => x.text),
      editedFields: d.aiAssist.editedFields || [], continued: !!d.continuedFromId, resolved: d.progress >= 100 && !!d.continuedFromId,
      ...(d._qwExtra || {}),
    }));
    _plQwLog('save', {
      sessionId, mode: 'continue', logCount: items.length, targetChangedBlocks: 0,
      editedCount: items.reduce((n, x) => n + x.editedFields.length, 0),
      durationSec: Math.round((Date.now() - (_plQwContStarts[sessionId] || Date.now())) / 1000), items,
    });
    delete _plQwContStarts[sessionId];
  });
}
const _plQwContStarts = {}; // 이어쓰기 AI 세션 시작 시각(걸린 시간 기록용, 저장 문서에는 안 넣음)

// ── 1회성 이관: 기존 특기사항(c.note) → logType '특기사항' 일지 ─────────────────
// 각 캠페인의 특기사항을 캠페인 일지로 옮긴다. 콘솔에서 실행하는 관리자 1회성 작업.
//   migrateCampaignNotes()               → 미리보기(저장 안 함)
//   migrateCampaignNotes({ commit:true }) → 실제 저장
// 특징:
//  - 문서ID = note_<campaignId> 로 고정 → 재실행해도 중복 생성 없이 덮어쓴다.
//  - 이미 이관된 캠페인(migratedFrom:'note')은 건너뛴다 → 이관 후 사람이 고친 일지를 덮지 않음.
//  - logDate = 등록일(regDate). 목록에서는 _plFillCampLog 정렬이 '특기사항'을 맨 위로 올린다.
//  - 작성자는 캠페인 등록자(c.regUser, =USERS.id)로 귀속.
async function migrateCampaignNotes({ commit = false } = {}) {
  if (!window._db) { console.error('Firestore 미초기화 — 로그인 후 실행하세요'); return; }
  const clean = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/\r/g, '').replace(/^'+/, '').trim();

  // 이미 이관된 캠페인(덮어쓰기 방지)
  const snap = await _plDb('projectLogs').where('migratedFrom', '==', 'note').get();
  const done = new Set(snap.docs.map(d => (d.data() || {}).campaignId).filter(Boolean));

  const withNote = DATA.filter(c => clean(c.note));
  const targets = withNote.filter(c => !done.has(c.id));
  console.log(`특기사항 보유 캠페인 ${withNote.length}건 · 이미 이관 ${done.size}건 · 이번 대상 ${targets.length}건`);
  if (!targets.length) { console.log('이관할 대상이 없습니다.'); return; }

  if (!commit) {
    console.table(targets.slice(0, 30).map(c => ({
      id: c.id,
      캠페인: (typeof _cName === 'function' ? _cName(c) : c.id),
      등록일: c.regDate || '',
      특기사항: clean(c.note).replace(/\n/g, ' / ').slice(0, 50),
    })));
    console.log(`위는 미리보기(최대 30건 표시, 대상은 총 ${targets.length}건).\n실제 저장: migrateCampaignNotes({ commit: true })`);
    return;
  }

  let saved = 0, failed = 0;
  for (let i = 0; i < targets.length; i += 400) {
    const chunk = targets.slice(i, i + 400);
    const batch = window._db.batch();
    chunk.forEach(c => {
      const note = clean(c.note);
      const lines = note.split('\n').map(s => s.trim()).filter(Boolean);
      const first = lines[0] || '(특기사항)';
      // 첫 줄 = 제목(summary), 나머지 줄 = ㄴ 하위항목(detail). 첫 줄을 detail에 또 넣지 않아 중복을 막는다.
      const detail = lines.slice(1).map(t => ({ label: '', text: t }));
      const u = USERS.find(x => x.id === c.regUser);
      const logDate = (c.regDate || c.date || '').slice(0, 10) || _plTodayStr();
      let createdAt;
      try { createdAt = c.regDate ? new Date(c.regDate.replace(' ', 'T')).toISOString() : new Date().toISOString(); }
      catch (e) { createdAt = new Date().toISOString(); }
      const doc = {
        id: `note_${c.id}`,
        logDate, writer: u ? u.name : (c.regUser || '(이관)'), writerId: u ? u.id : '',
        bonbu: u ? (u.bonbu || '') : '', dept: u ? (u.dept || '') : '',
        scope: 'campaign', seller: c.seller || null, content: c.content || null,
        campaignId: c.id, media: c.media || null, product: c.product || null,
        refCampaignIds: [], refMediaNames: [],
        logType: '특기사항', state: null,
        summary: first.slice(0, 60), detail, progress: null,
        important: false, shared: false,
        hasImages: false, imageCount: 0, links: [],
        attachPath: null, attachName: null,
        threadId: null, createdAt, updatedAt: createdAt,
        continuedFromId: null, migratedFrom: 'note',
      };
      doc.searchText = (typeof _plBuildSearchText === 'function') ? _plBuildSearchText(doc) : '';
      batch.set(window._db.collection('projectLogs').doc(doc.id), doc);
    });
    try { await batch.commit(); saved += chunk.length; console.log(`  …${saved}/${targets.length} 저장`); }
    catch (e) { failed += chunk.length; console.error('배치 저장 실패', e); }
  }
  console.log(`✓ 이관 완료 — 저장 ${saved}건, 실패 ${failed}건`);
  console.log('캠페인 상세를 다시 열면 특기사항이 일지 맨 위에 보입니다. 입력 필드 제거는 그 다음 단계입니다.');
}

// ── 1회성 정리: 내용이 '-' 한 글자뿐인 특기사항 일지 삭제 ─────────────────────
// 캠페인 특기사항(note_<id>, logType '특기사항') 중 알맹이 없이 '-'만 적힌 건을 지운다. 콘솔 관리자 작업.
//   cleanupDashNotes()                     → 미리보기(삭제 안 함)
//   cleanupDashNotes({ commit:true })      → 실제 삭제
//   cleanupDashNotes({ loose:true })       → '-'·'—'·'·' 등 대시류/공백만인 것(알맹이 없음)까지 대상
// 판정은 저장 인코딩과 무관하게 _plNoteDocToText로 되읽은 '보이는 텍스트' 기준.
async function cleanupDashNotes({ commit = false, loose = false } = {}) {
  if (!window._db) { console.error('Firestore 미초기화 — 로그인 후 실행하세요'); return; }
  const snap = await _plDb('projectLogs').where('logType', '==', '특기사항').get();
  const isTarget = (txt) => {
    const t = (txt || '').trim();
    if (loose) return t === '' || /^[-—–ㅡ·\s]+$/.test(t); // 대시류/가운뎃점/공백만 (알맹이 없음)
    return t === '-'; // 기본: 정확히 '-' 한 글자
  };
  const targets = snap.docs
    .map(d => ({ id: d.id, data: d.data() }))
    .filter(x => isTarget(_plNoteDocToText(x.data)));
  console.log(`특기사항 일지 ${snap.size}건 중 삭제 대상 ${targets.length}건 (기준: ${loose ? "대시류/공백만" : "정확히 '-'"})`);
  if (!targets.length) { console.log('삭제할 대상이 없습니다.'); return; }

  if (!commit) {
    console.table(targets.slice(0, 50).map(x => ({
      문서: x.id,
      campaignId: x.data.campaignId || '',
      캠페인: (typeof _cName === 'function' && DATA.find(c => c.id === x.data.campaignId))
        ? _cName(DATA.find(c => c.id === x.data.campaignId)) : (x.data.content || x.data.seller || ''),
      내용: JSON.stringify(_plNoteDocToText(x.data)),
    })));
    console.log(`위는 미리보기(최대 50건 표시, 대상 총 ${targets.length}건).\n실제 삭제: cleanupDashNotes({ commit: true })`);
    return;
  }

  let deleted = 0, failed = 0;
  for (let i = 0; i < targets.length; i += 400) {
    const chunk = targets.slice(i, i + 400);
    const batch = window._db.batch();
    chunk.forEach(x => batch.delete(window._db.collection('projectLogs').doc(x.id)));
    try { await batch.commit(); deleted += chunk.length; console.log(`  …${deleted}/${targets.length} 삭제`); }
    catch (e) { failed += chunk.length; console.error('배치 삭제 실패', e); }
  }
  console.log(`✓ 정리 완료 — 삭제 ${deleted}건, 실패 ${failed}건`);
}

// ── 캠페인 등록/수정 폼의 '특기사항' ↔ 캠페인당 1건 '특기사항' 일지(note_<campaignId>) ──
// 폼에 쓴 특기사항을 c.note가 아니라 logType '특기사항' 일지로 자동 등록/갱신한다(2026-10-28, 사용자 요청).
// 문서 id를 note_<campaignId>로 고정 → 캠페인당 1건, 재저장은 갱신(이관 도구 migrateCampaignNotes와 같은 규칙).
// summary/detail 인코딩도 이관 도구와 동일하게 맞춰 _plNoteDocToText로 되읽기가 일관되게 한다.
function _plNoteDocToText(d) {
  if (!d) return '';
  const det = (d.detail || []).map(x => (x.label ? `${x.label}: ${x.text || ''}` : (x.text || '')));
  // 구형(이관·초기 폼): detail에 첫 줄(=summary)까지 들어있어 중복 → detail만으로 복원해 중복 제거.
  if (det.length && d.summary && det[0] === d.summary) return det.join('\n');
  // 신형: 제목(summary) + ㄴ 하위항목(detail)
  const out = d.summary ? [d.summary] : [];
  out.push(...det);
  return out.join('\n');
}
// 캠페인의 현재 특기사항 텍스트를 Firestore에서 직접 읽어온다(수정폼 프리필용). Promise<string>.
async function _plGetCampaignNoteText(campaignId) {
  if (!window._db || !campaignId) return '';
  try {
    const snap = await _plDb('projectLogs').doc(`note_${campaignId}`).get();
    return snap.exists ? _plNoteDocToText(snap.data()) : '';
  } catch (e) { console.error('[projectlog] 특기사항 조회 실패', e); return ''; }
}
// 특기사항 저장: 비어있으면 기존 일지 삭제, 내용이 있으면 생성/갱신(작성자·작성일은 기존 값 보존).
async function _plUpsertCampaignNote(campaignId, rawText, camp) {
  if (!window._db || !campaignId) return;
  const clean = String(rawText || '').replace(/\r/g, '').trim();
  const ref = _plDb('projectLogs').doc(`note_${campaignId}`);
  let existing = null;
  try { const snap = await ref.get(); if (snap.exists) existing = snap.data(); } catch (e) {}
  if (!clean) { // 비우면 특기사항 일지 삭제(있을 때만)
    if (existing) { try { await ref.delete(); } catch (e) { console.error('[projectlog] 특기사항 삭제 실패', e); } }
    return;
  }
  const c = camp || DATA.find(x => x.id === campaignId) || {};
  const lines = clean.split('\n').map(s => s.trim()).filter(Boolean);
  const first = lines[0] || '(특기사항)';
  // 첫 줄 = 제목(summary), 나머지 줄 = ㄴ 하위항목(detail) — 첫 줄 중복 방지(2026-10-29)
  const detail = lines.slice(1).map(t => ({ label: '', text: t }));
  const nowIso = new Date().toISOString();
  const u = currentUser;
  const doc = {
    id: `note_${campaignId}`,
    logDate: existing?.logDate || (c.regDate || c.date || '').slice(0, 10) || _plTodayStr(),
    writer: existing?.writer || u?.name || '', writerId: existing?.writerId || u?.id || '',
    bonbu: existing?.bonbu || u?.bonbu || '', dept: existing?.dept || u?.dept || '',
    scope: 'campaign', seller: c.seller || null, content: c.content || null,
    campaignId, media: c.media || null, product: c.product || null,
    refCampaignIds: [], refMediaNames: [],
    logType: '특기사항', state: null,
    summary: first.slice(0, 60), detail, progress: null,
    important: false, shared: false,
    hasImages: false, imageCount: 0, links: [],
    attachPath: null, attachName: null,
    threadId: null,
    createdAt: existing?.createdAt || nowIso, updatedAt: nowIso,
    continuedFromId: null, migratedFrom: existing?.migratedFrom || 'note',
  };
  doc.searchText = (typeof _plBuildSearchText === 'function') ? _plBuildSearchText(doc) : '';
  try { await ref.set(doc); } catch (e) { console.error('[projectlog] 특기사항 저장 실패', e); }
}

// ── 1-3. 삭제 (projectLogDeleted 로 이관 후 원본 삭제) ──
async function plDeleteLog(logId) {
  const log = PL_LOGS.find(l => l.id === logId);
  if (!log) return;
  if (!_plCanDeleteLog(log)) { toast('삭제 권한이 없습니다', 'err'); return; }
  // 이슈를 지우면 threadId로 연결된 대응/해결 기록들이 원본 없는 고아 참조로 남는다 — 그걸 막기 위해
  // 하위 기록이 하나라도 있으면 삭제 자체를 막는다. 지우려면 대응/해결부터 먼저 지워야 한다(방사형 구조라
  // 대응 기록은 그 자체로 leaf라서, 순서대로 지우면 고아가 생길 여지가 없다).
  const children = PL_LOGS.filter(l => l.threadId === logId);
  if (children.length) { alert(`이 이슈에 대응·해결 기록이 ${children.length}건 연결되어 있어 삭제할 수 없습니다.\n먼저 하위 기록부터 삭제해주세요.`); return; }
  // 이어쓰기 체인(continuedFromId)도 같은 이유로 막아야 한다 — 이 가드가 없으면 크래시는 안 나지만
  // (_plContinueChainNodes가 못 찾은 지점에서 조용히 역추적을 멈춤) 그 이전 역사가 타임라인에서
  // 통째로 안 보이게 된다(2026-09-14, 이슈/이어쓰기 통합 전 점검하다 발견 — 지금까진 이슈만
  // threadId 가드로 보호받고 있었고 일반 이어쓰기 체인엔 이 보호가 아예 없었음).
  const continuedBy = PL_LOGS.filter(l => l.continuedFromId === logId);
  if (continuedBy.length) { alert(`이 기록을 이어쓴 기록이 ${continuedBy.length}건 있어 삭제할 수 없습니다.\n먼저 이어쓴 기록부터 삭제해주세요.`); return; }
  // 한 일지 문서를 여러 캠페인이 공유하는 경우(직접 등록 campaignId + 참조 refCampaignIds가 합쳐
  // 2개 이상), 어느 캠페인의 "참조로 걸린 일지"에서 지우든 문서 자체가 사라져 연결된 모든 캠페인에서
  // 함께 없어진다. 이 사실을 모르고 지우는 사고를 막기 위해 경고를 한 번 더 띄운다(2026-10-28, 사용자 요청).
  const affectedCamps = [...new Set([log.campaignId, ...(log.refCampaignIds || [])].filter(Boolean))];
  if (affectedCamps.length >= 2) {
    const campLabel = cid => { const c = DATA.find(x => x.id === cid); return c ? `${cid} (${c.content || c.seller || ''})`.replace(/\s+\)$/, ')').trim() : cid; };
    const listStr = affectedCamps.map(c => `· ${campLabel(c)}`).join('\n');
    const msg = `⚠️ 이 일지는 여러 캠페인에 함께 연결되어 있습니다.\n\n${listStr}\n\n`
      + `이 일지는 문서 하나를 여러 캠페인이 공유하는 형태라, 지금 삭제하면 참조로 걸린 다른 캠페인`
      + `(다른 캠페인 상세에서 작성된 일지 포함)에서도 똑같이 사라집니다.\n\n그래도 삭제하시려면 '확인' 버튼을 눌러주세요.`;
    if (!confirm(msg)) return;
  } else {
    if (!confirm('이 일지를 삭제하시겠습니까?')) return;
  }
  try {
    const archived = Object.assign({}, log, {
      deletedAt: new Date().toISOString(),
      deletedBy: currentUser?.name || '',
    });
    await _plDb('projectLogDeleted').doc(`del_${logId}_${Date.now()}`).set(archived);
    await _plDb('projectLogs').doc(logId).delete();
    if (log.meeting?.files?.length) _plMtgFileDelPaths(log.meeting.files.map(f => f.path)); // 회의록 첨부파일도 같이 지움(사용자 확정 12-11)
    _plExpanded.delete(logId);
    toast('✓ 삭제되었습니다', 'ok');
  } catch (e) {
    console.error('[projectlog] 삭제 실패', e);
    toast('삭제 중 오류가 발생했습니다', 'err');
  }
}

// ══════════════════════════════════════════════════════════
// 3-4. 로그 수정 화면
// ══════════════════════════════════════════════════════════

let _plEditDraft = null;
let _plEditSearchCache = [];

const PL_FIELD_LABELS = {
  scope: '대상 유형', seller: '광고주', content: '프로젝트', campaignId: '캠페인', media: '매체', product: '상품',
  logType: '유형', summary: '내용', progress: '진척률', state: '상태', attachPath: '첨부경로', attachName: '첨부 파일명',
  logDate: '작성일',
};

// plOpenEdit(모달)과 _plDateStartInlineEdit(일자별 뷰 인라인)가 공유하는 draft 구성 — 필드 목록이
// 어긋나면 둘 중 하나만 최신이 아닌 상태로 갈리기 쉬워서 한 곳으로 모아둠.
function _plBuildEditDraft(log) {
  return {
    id: log.id, logDate: log.logDate, writer: log.writer, writerId: log.writerId,
    bonbu: log.bonbu, dept: log.dept, createdAt: log.createdAt,
    scope: log.scope, seller: log.seller, content: log.content,
    campaignId: log.campaignId, media: log.media, product: log.product,
    logType: log.logType, summary: log.summary || '', progress: log.progress,
    detail: (log.detail || []).map(d => ({ label: d.label || '', text: d.text || '' })),
    links: (log.links || []).map(l => Object.assign({}, l)),
    refCampaigns: [...(log.refCampaignIds || [])],
    refMedia: [...(log.refMediaNames || [])],
    collaborators: (log.collaborators || []).map(c => ({ id: c.id, name: c.name })),
    attachPath: log.attachPath || '', attachName: log.attachName || '',
    images: [],
    important: !!log.important, shared: !!log.shared,
    // 이어쓰기로 만들어진 로그(continuedFromId 있음)면 수정 모달에도 "완료 처리" 체크박스를
    // 보여주기 위한 값 — 이어쓰기 작성 화면(_plItemResolveHtml)과 같은 개념.
    continuedFromId: log.continuedFromId || null,
    state: null, searchQuery: '',
    extraItems: [], // "+ 항목 추가" — 같은 대상으로 별도 새 로그가 될 항목들(기본줄+하위기록만)
  };
}
async function plOpenEdit(logId) {
  const log = PL_LOGS.find(l => l.id === logId);
  if (!log) { toast('일지를 찾을 수 없습니다', 'err'); return; }
  if (_plIsMeeting(log)) { plOpenMeeting(logId); return; } // 회의록은 회의록 창에서 고침(칸이 다름)
  _plEditDraft = _plBuildEditDraft(log);
  if (!document.getElementById('pl-modal-edit')) _plBuildEditModalShell();
  _plRenderEditModal();
  openModal('pl-modal-edit');
  // 이미지는 별도 컬렉션이라 모달을 먼저 열고 백그라운드로 불러온 뒤 도착하면 다시 그린다
  if (log.hasImages) {
    const images = await _plGetLogImages(logId);
    if (_plEditDraft && _plEditDraft.id === logId) {
      _plEditDraft.images = images;
      _plRenderEditModal();
    }
  }
}

// ── 일자별 뷰 전용 — 모달 없이 그 카드 자리에서 바로 수정 ──
let _plInlineEditId = null;
async function _plDateStartInlineEdit(logId) {
  const log = PL_LOGS.find(l => l.id === logId);
  if (!log) { toast('일지를 찾을 수 없습니다', 'err'); return; }
  if (_plIsMeeting(log)) { plOpenMeeting(logId); return; }
  if (!_plCanEditLog({ writerId: log.writerId })) { toast('수정 권한이 없습니다', 'err'); return; }
  _plEditDraft = _plBuildEditDraft(log);
  _plEditDraft.__inline = true;
  _plInlineEditId = logId;
  _plRenderDateBody();
  if (log.hasImages) {
    const images = await _plGetLogImages(logId);
    if (_plEditDraft && _plEditDraft.id === logId && _plEditDraft.__inline) {
      _plEditDraft.images = images;
      _plRenderDateBody();
    }
  }
}
function _plDateCancelInlineEdit() {
  _plInlineEditId = null;
  _plRenderDateBody();
}
// 대상(광고주/프로젝트/캠페인/매체)은 인라인에서는 읽기 전용으로만 보여준다 — 검색해서 바꾸는 UI는
// 모달 전용 id(#pl-e-tgt 등)에 묶여있어 여기서 그대로 재사용하면 충돌하고, 대상을 바꾸는 건 애초에
// 자주 있는 일도 아니라서 필요하면 "수정" 대신 기존 모달로 열도록 남겨둔다.
function _plDateInlineTargetLabel() {
  const d = _plEditDraft;
  if (d.scope === 'campaign') return `${_escHtml(d.seller || '')} &gt; ${_escHtml(d.content || '브랜드 미지정')} &gt; ${_escHtml(d.campaignId || '')}`;
  if (d.scope === 'media') return `${_escHtml(d.media || '')} <span class="form-hint">(매체 전반)</span>`;
  if (d.scope === 'internal') return `${_escHtml(d.seller || '')}${d.content ? ' &gt; ' + _escHtml(d.content) : ''} <span class="tag pl-inner">내부</span>`;
  if (d.scope === 'project') return `${_escHtml(d.seller || '')} &gt; ${_escHtml(d.content || '')}`;
  return `${_escHtml(d.seller || '')} <span class="form-hint">(광고주 전반)</span>`;
}
// 수정 모달과 같은 조립 함수(_plEditItemHtml/_plEditExtraItemsHtml/_plEditMetaHtml)를 그대로 재사용 —
// 이 함수들은 HTML 문자열만 만들어서 반환하는 역할이라 모달이 아니라 카드 안에 꽂아도 그대로 동작한다.
function _plDateInlineEditHtml() {
  const d = _plEditDraft;
  const canDel = _plCanDeleteLog({ writerId: d.writerId });
  return `<div class="pl-block" style="border:1.5px dashed var(--accent);border-radius:8px;overflow:hidden;margin-top:4px;">
    <div class="pl-bhead" style="background:var(--accent-light);">
      <b style="font-size:12.5px;">${_plDateInlineTargetLabel()}</b>
      <span class="form-hint" style="margin-left:auto;">✎ 인라인 수정 중</span>
    </div>
    <div class="pl-bbody">
      ${_plEditItemHtml()}
      ${_plEditExtraItemsHtml()}<div class="pl-add" onclick="_plEditAddExtraItem()">＋ 항목 추가 <span class="form-hint" style="font-weight:400;">— 같은 대상으로 새 로그 별도 생성</span></div>
      ${_plEditMetaHtml()}
    </div>
    <div class="modal-foot" style="position:static;">
      ${canDel ? `<span class="pl-x" onclick="plDeleteLogFromEdit()" style="color:var(--red);">삭제</span>` : '<span></span>'}
      <div style="margin-left:auto;display:flex;gap:8px;">
        <button class="btn btn-outline btn-sm" onclick="_plDateCancelInlineEdit()">취소</button>
        <button class="btn btn-primary btn-sm" id="pl-di-savebtn" onclick="plSaveEdit()">저장</button>
      </div>
    </div>
  </div>`;
}

function _plBuildEditModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-edit';
  overlay.innerHTML = `
    <div class="modal" style="width:920px;max-width:96vw;">
      <div class="modal-head">
        <div>
          <div class="modal-title" style="display:flex;align-items:center;gap:8px;"><span id="pl-e-title">✎ 일지 수정</span></div>
          <div id="pl-e-badges" style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap;align-items:center;"></div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" style="margin-left:auto;margin-right:8px;" onclick="_plOpenProgressGuide()">📊 진척률 기준</button>
        <button class="modal-close" onclick="closeModal('pl-modal-edit')">✕</button>
      </div>
      <div class="modal-body" style="background:var(--bg);max-height:70vh;overflow-y:auto;">
        <div id="pl-e-block"></div>
      </div>
      <div class="modal-foot">
        <span id="pl-e-delbtn-head"></span>
        <span class="form-hint" id="pl-e-foothint">변경 이력이 자동 기록됩니다 (삭제는 작성자·관리자만 가능)</span>
        <div style="margin-left:auto;display:flex;gap:8px;" id="pl-e-footbtns"></div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

function _plEditTargetLabel() {
  const d = _plEditDraft;
  if (!d.scope) return '';
  if (d.scope === 'media') return d.media || '';
  return d.seller || '';
}
function _plEditSecondaryControl() {
  const d = _plEditDraft;
  if (d.scope === 'advertiser' || d.scope === 'project' || d.scope === 'campaign') {
    const seller = SELLER_DATA.find(s => s.company === d.seller);
    const brandNames = (seller?.brands || []).map(b => b.name).filter(Boolean);
    const brandOpts = ['', ...brandNames, '브랜드 미지정'].map(v => {
      const val = v || '';
      const label = v || '브랜드 선택 (선택)';
      return `<option value="${_escHtml(val)}" ${(d.content || '') === val ? 'selected' : ''}>${_escHtml(label)}</option>`;
    }).join('');
    const brandSelect = `<select class="f-sel" style="font-weight:700;" onchange="_plEditSetProject(this.value)">${brandOpts}</select>`;

    const camps = DATA.filter(c => (c.seller || c.adv) === d.seller && c.status !== '삭제'
      && (!d.content || (c.content || null) === (d.content || null)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const campOpts = [`<option value="">캠페인 선택 (선택)</option>`, ...camps.map(c => {
      const dateShort = (c.date || '').slice(5, 10).replace('-', '.');
      const label = `${c.id} · ${dateShort} ${c.media || ''} ${c.product || ''}`;
      return `<option value="${_escHtml(c.id)}" ${c.id === d.campaignId ? 'selected' : ''}>${_escHtml(label)}</option>`;
    })].join('');
    const campSelect = `<select class="f-sel" style="font-weight:700;min-width:190px;" onchange="_plEditSetCampaign(this.value)">${campOpts}</select>`;

    return brandSelect + campSelect;
  }
  if (d.scope === 'internal') {
    return `<div class="combo-wrap" style="position:relative;">
      <input type="text" class="f-sel" style="font-weight:700;width:140px;" id="pl-e-task" value="${_escHtml(d.content || '')}" placeholder="테스크"
        oninput="_plEditTaskInput(this.value)" onfocus="_plEditTaskInput(this.value)"
        onkeydown="_plComboKeyNav(event,'pl-e-task-list')">
      <div class="combo-list" id="pl-e-task-list" style="display:none;"></div>
    </div>`;
  }
  return '';
}
function _plEditSetCampaign(campaignId) {
  const d = _plEditDraft;
  if (!campaignId) {
    d.campaignId = null; d.media = null; d.refMedia = []; d.product = null;
    d.scope = d.content ? 'project' : 'advertiser';
    _plEditRerender();
    return;
  }
  const c = DATA.find(x => x.id === campaignId);
  if (!c) return;
  d.campaignId = c.id;
  d.content = c.content || d.content || null;
  d.media = c.media || null; d.refMedia = [];
  d.product = c.product || null;
  d.scope = 'campaign';
  _plEditRerender();
}
function _plEditSetProject(value) {
  const d = _plEditDraft;
  d.content = value || null;
  if (d.campaignId) {
    const c = DATA.find(x => x.id === d.campaignId);
    if (!c || (c.content || null) !== (d.content || null)) {
      d.campaignId = null; d.media = null; d.refMedia = []; d.product = null;
    }
  }
  d.scope = d.campaignId ? 'campaign' : (value ? 'project' : 'advertiser');
  _plEditRerender();
}
function _plEditTaskInput(val) {
  _plEditDraft.content = val;
  const list = document.getElementById('pl-e-task-list');
  if (!list) return;
  _plComboNavIndex['pl-e-task-list'] = -1;
  const raw = (val || '').trim();
  const q = raw.toLowerCase();
  const tasks = [...new Set(PL_LOGS.filter(l => l.scope === 'internal' && l.seller === _plEditDraft.seller && l.content).map(l => l.content))];
  const matched = q ? tasks.filter(t => t.toLowerCase().includes(q)) : tasks;
  const exact = tasks.some(t => t.toLowerCase() === q);
  // 작성 모달 테스크 콤보(_plInternalTaskInput)와 동일 — 새 이름이면 "＋ 새 테스크로 추가"를 맨 위에 둬서
  // Enter/Tab이 '테스크 미지정' 대신 새 테스크 등록을 고르게 한다(2026-11-04).
  const addHtml = (raw && !exact)
    ? `<div class="combo-add" onmousedown="_plEditTaskAddNew()">＋ "${_escHtml(raw)}" 새 테스크로 추가</div>`
    : '';
  const pinnedHtml = `<div class="combo-item" style="color:var(--text3);" onmousedown="_plEditTaskPick('')">테스크 미지정</div>`;
  list.innerHTML = addHtml + pinnedHtml + matched.slice(0, 10).map(t => `<div class="combo-item" onmousedown="_plEditTaskPick('${_escHtml(t)}')">${_escHtml(t)}</div>`).join('');
  list.style.display = 'block';
}
function _plEditTaskAddNew() {
  const input = document.getElementById('pl-e-task');
  _plEditTaskPick((input?.value || '').trim());
}
function _plEditTaskPick(val) {
  _plEditDraft.content = val;
  const list = document.getElementById('pl-e-task-list'); if (list) list.style.display = 'none';
  const input = document.getElementById('pl-e-task'); if (input) input.value = val;
}

function _plEditSearch(query) {
  _plEditDraft.searchQuery = query;
  const list = document.getElementById('pl-e-tgt-list');
  if (!list) return;
  _plComboNavIndex['pl-e-tgt-list'] = -1;
  const results = _plBlockSearchResults(query);
  _plEditSearchCache = results;
  let html = results.map((r, ri) =>
    `<div class="combo-item" onmousedown="_plEditPick(${ri})">${_escHtml(r.label)} <span class="pl-ctype">${_escHtml(r.sub)}</span></div>`
  ).join('');
  const trimmed = (query || '').trim();
  if (trimmed && !results.some(r => r.type === 'internal' && r.label === trimmed)) {
    html += `<div class="combo-add" onmousedown="_plEditPickNewInternal()">＋ "${_escHtml(trimmed)}" 새 내부 업무로 추가</div>`;
  }
  if (!html) { list.style.display = 'none'; return; }
  list.innerHTML = html;
  list.style.display = 'block';
}
function _plEditPick(ri) {
  const r = _plEditSearchCache[ri];
  if (!r) return;
  const d = _plEditDraft;
  d.scope = r.type; d.seller = r.seller || null; d.content = r.content || null;
  d.campaignId = r.campaignId || null; d.media = r.media || null; d.product = r.product || null;
  const list = document.getElementById('pl-e-tgt-list'); if (list) list.style.display = 'none';
  _plEditRerender();
}
function _plEditPickNewInternal() {
  const q = (_plEditDraft.searchQuery || '').trim();
  if (!q) return;
  const d = _plEditDraft;
  d.scope = 'internal'; d.seller = q; d.content = null; d.campaignId = null; d.media = null; d.product = null;
  const list = document.getElementById('pl-e-tgt-list'); if (list) list.style.display = 'none';
  _plEditRerender();
}

// ── 참조 캠페인·매체(수정) — 작성 화면의 항목별 "매체 또는 캠페인" 검색과 같은 기능을 수정
// 모달/일자별 인라인 수정에서도 쓸 수 있게 한다(등록폼 바뀌면 수정 화면도 같이 맞추는 규칙).
// 대상은 _plEditDraft 하나뿐이라 bi/ii 없이 전역 draft를 직접 다룬다. 인라인 수정 중엔 목록 id가
// 모달용과 겹치므로 따로 쓴다(_plEditTgtListId). 매체는 작성 화면과 똑같이 1개면 d.media(단일값),
// 2개 이상이면 d.refMedia(배열)로 저장되어 최종 문서 형태가 어느 모달에서 편집했든 같아진다 —
// 캠페인 쪽은 기존처럼 항상 참조(d.refCampaigns)로만 쌓인다(직접 캠페인은 별도 드롭다운의 몫,
// 2026-09-16, 사용자 요청 "매체도 캠페인처럼 복수 등록").
function _plEditRefCampEligible() {
  const d = _plEditDraft;
  return !!d && (d.scope === 'advertiser' || d.scope === 'project') && !d.campaignId;
}
function _plEditMediaList(d) {
  return d.media ? [d.media] : (d.refMedia || []);
}
function _plEditSetMedia(d, names) {
  if (!names.length) { d.media = null; d.refMedia = []; }
  else if (names.length === 1) { d.media = names[0]; d.refMedia = []; }
  else { d.media = null; d.refMedia = names; }
}
let _plEditRefCampSearchCache = [];
function _plEditRefCampSearchResults(query) {
  const d = _plEditDraft;
  const q = (query || '').trim();
  const camps = d.refCampaigns || [];
  const medias = _plEditMediaList(d);
  const alreadyCamp = new Set(camps);
  const alreadyMedia = new Set(medias);
  const mediaResults = camps.length ? [] : _plMediaNames()
    .filter(m => !alreadyMedia.has(m))
    .filter(m => !q || _plTokenMatch(m, q))
    .map(m => ({ type: 'media', label: m, sub: '매체', media: m }));
  const campResults = medias.length ? [] : DATA.filter(c => (c.seller || c.adv) === d.seller
      && (c.content || null) === (d.content || null) && c.status !== '삭제' && !alreadyCamp.has(c.id))
    .filter(c => !q || _plTokenMatch(`${c.id} ${c.media || ''} ${c.product || ''} ${(c.date || '').slice(0, 10)}`, q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map(c => {
      const sub = `${(c.date || '').slice(5, 10).replace('-', '.')} ${c.media || ''} ${c.product || ''}`.replace(/\s+/g, ' ').trim();
      return { type: 'campaign', label: sub ? `${sub} (${c.id})` : c.id, sub: '캠페인', campaignId: c.id };
    });
  return [...mediaResults, ...campResults].slice(0, 30);
}
function _plEditRefCampListId() { return _plEditDraft?.__inline ? 'pl-di-ref-list' : 'pl-e-ref-list'; }
function _plEditRefCampSearchInput(inputEl) {
  const listId = _plEditRefCampListId();
  const list = document.getElementById(listId);
  if (!list || !_plEditDraft) return;
  if (!inputEl.value.trim()) { list.style.display = 'none'; list.innerHTML = ''; return; }
  const results = _plEditRefCampSearchResults(inputEl.value);
  _plEditRefCampSearchCache = results;
  _plComboNavIndex[listId] = -1;
  if (!results.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = results.map((r, i) => `<div class="combo-item" onmousedown="_plEditRefCampPick(${i})">${_escHtml(r.label)}<span class="pl-ctype">${_escHtml(r.sub)}</span></div>`).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
function _plEditRefCampPick(i) {
  const d = _plEditDraft;
  const r = _plEditRefCampSearchCache[i];
  if (!r || !d) return;
  if (r.type === 'media') {
    _plEditSetMedia(d, [..._plEditMediaList(d), r.media]);
  } else {
    if (!d.refCampaigns) d.refCampaigns = [];
    if (!d.refCampaigns.includes(r.campaignId)) d.refCampaigns.push(r.campaignId);
  }
  const list = document.getElementById(_plEditRefCampListId());
  if (list) list.style.display = 'none';
  _plEditRerender();
}
function _plEditRefCampRemove(ri) {
  _plEditDraft.refCampaigns.splice(ri, 1);
  _plEditRerender();
}
function _plEditMediaRemove(mi) {
  const d = _plEditDraft;
  const medias = _plEditMediaList(d);
  medias.splice(mi, 1);
  _plEditSetMedia(d, medias);
  _plEditRerender();
}
function _plEditRefCampFieldHtml() {
  const d = _plEditDraft;
  const medias = _plEditMediaList(d);
  const camps = d.refCampaigns || [];
  const listId = _plEditRefCampListId();
  // 매체를 하나 이상 골랐고 참조 캠페인은 없으면(상호배타) 매체 칩+추가검색만 보여준다.
  if (medias.length && !camps.length) {
    const mediaChipsHtml = medias.map((m, mi) =>
      `<span class="tag pl-media">${_escHtml(m)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plEditMediaRemove(${mi})">✕</span></span>`
    ).join('');
    return `<div class="pl-media-row"><div class="pl-reftags combo-wrap">
      ${mediaChipsHtml}
      <input type="text" placeholder="🔍 관련 매체 추가 검색" autocomplete="off"
        oninput="_plEditRefCampSearchInput(this)" onfocus="_plEditRefCampSearchInput(this)"
        onkeydown="_plComboKeyNav(event,'${listId}')"
        onblur="setTimeout(()=>{const l=document.getElementById('${listId}');if(l)l.style.display='none';},150)">
      <div class="combo-list" id="${listId}" style="display:none;"></div>
    </div></div>`;
  }
  // 호버 툴팁 대신 라벨에 날짜/매체/상품을 그대로 풀어 쓴다 — 작성 모달과 동일한 형식(2026-09-17).
  const tagsHtml = camps.map((cid, ri) => {
    const c = DATA.find(x => x.id === cid);
    const sub = c ? `${(c.date || '').slice(5, 10).replace('-', '.')} ${c.media || ''} ${c.product || ''}`.replace(/\s+/g, ' ').trim() : '';
    const label = sub ? `${sub} (${cid})` : cid;
    return `<span class="tag pl-ref">🔗 ${_escHtml(label)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plEditRefCampRemove(${ri})">✕</span></span>`;
  }).join('');
  const ph = camps.length ? '🔗 관련 캠페인 추가 검색' : '🔍 관련 매체 또는 캠페인 검색 (선택, 여러 개)';
  return `<div class="pl-media-row"><div class="pl-reftags combo-wrap">
    ${tagsHtml}
    <input type="text" placeholder="${ph}" autocomplete="off"
      oninput="_plEditRefCampSearchInput(this)" onfocus="_plEditRefCampSearchInput(this)"
      onkeydown="_plComboKeyNav(event,'${listId}')"
      onblur="setTimeout(()=>{const l=document.getElementById('${listId}');if(l)l.style.display='none';},150)">
    <div class="combo-list" id="${listId}" style="display:none;"></div>
  </div></div>`;
}
function _plEditItemHtml() {
  const d = _plEditDraft;
  const typeOpts = _plTypeSelectOptions(d.logType);
  const ph = PL_SUMMARY_PH[d.logType] || '';
  const stageOn = _plStageOn('e', 0, 0);
  const pctHtml = `<div class="pl-pct-wrap${d.resolveChecked ? ' pl-pct-locked' : ''}"><input type="text" id="pl-pct-e-0-0" class="pl-mini pl-pct" placeholder="진척률" value="${d.progress ?? ''}" ${d.resolveChecked ? 'disabled' : ''} oninput="_plEditField('progress',this.value);_plStageSyncFromInput('e',0,0)"><span class="pl-pct-suffix">%</span></div>`;
  return `<div class="pl-item">
    ${d.refLog ? _plRefLogCardHtml(d.refLog) : ''}
    ${_plEditRefCampEligible() ? _plEditRefCampFieldHtml() : ''}
    <div class="pl-irow${stageOn ? ' pl-irow-nopct' : ''}">
      <select class="pl-mini" style="font-weight:700;" onchange="_plEditTypeChange(this.value)">${typeOpts}</select>
      <input type="text" class="pl-mini" maxlength="60" placeholder="${_escHtml(ph)}" value="${_escHtml(d.summary || '')}" oninput="_plEditField('summary',this.value);_plMediaTipSync('e',0,0)">
      ${stageOn ? '' : pctHtml}
      <span></span>
    </div>
    ${_plStageRowHtml('e', 0, 0, pctHtml)}
    ${_plDetailRowsHtml(d.detail, 'e', 0, 0)}
    ${_plMediaTipHtml('e', 0, 0)}
  </div>`;
}
// ── "+ 항목 추가" — 수정 중인 로그와 같은 대상(광고주/프로젝트/캠페인/매체)으로, 별도의 새 로그가 될
// 항목을 여기서 같이 입력할 수 있게 한다. 기본줄+하위기록만(첨부는 없음) — 저장 시 원본 수정과 별개로
// 새 로그 문서로 생성된다(plSaveEdit).
function _plEditExtraItemsHtml() {
  return (_plEditDraft.extraItems || []).map((it, ei) => _plEditExtraItemHtml(ei, it)).join('');
}
function _plEditExtraItemHtml(ei, it) {
  const typeOpts = _plTypeSelectOptions(it.logType);
  const ph = PL_SUMMARY_PH[it.logType] || '';
  const stageOn = _plStageOn('x', ei, 0);
  const pctHtml = `<div class="pl-pct-wrap"><input type="text" id="pl-pct-x-${ei}-0" class="pl-mini pl-pct" placeholder="진척률" value="${it.progress ?? ''}" oninput="_plEditExtraField(${ei},'progress',this.value);_plStageSyncFromInput('x',${ei},0)"><span class="pl-pct-suffix">%</span></div>`;
  return `<div class="pl-item pl-newgroup">
    <div class="pl-irow${stageOn ? ' pl-irow-nopct' : ''}">
      <select class="pl-mini" style="font-weight:700;" onchange="_plEditExtraTypeChange(${ei},this.value)">${typeOpts}</select>
      <input type="text" class="pl-mini" maxlength="60" placeholder="${_escHtml(ph)}" value="${_escHtml(it.summary || '')}" oninput="_plEditExtraField(${ei},'summary',this.value);_plMediaTipSync('x',${ei},0)">
      ${stageOn ? '' : pctHtml}
      <span class="pl-x" onclick="_plEditRemoveExtraItem(${ei})">✕</span>
    </div>
    ${_plStageRowHtml('x', ei, 0, pctHtml)}
    ${_plDetailRowsHtml(it.detail, 'x', ei, 0)}
    ${_plMediaTipHtml('x', ei, 0)}
  </div>`;
}
function _plEditExtraField(ei, field, val) { const it = _plEditDraft?.extraItems[ei]; if (it) it[field] = val; }
function _plEditExtraTypeChange(ei, val) {
  const it = _plEditDraft?.extraItems[ei];
  if (!it) return;
  it.logType = val;
  _plEditRerender();
}
function _plEditAddExtraItem() {
  if (!_plEditDraft.extraItems) _plEditDraft.extraItems = [];
  _plEditDraft.extraItems.push(_plEmptyItem());
  _plEditRerender();
}
function _plEditRemoveExtraItem(ei) { _plEditDraft.extraItems.splice(ei, 1); _plEditRerender(); }

function _plEditField(field, val) { if (_plEditDraft) _plEditDraft[field] = val; }
function _plEditTypeChange(val) {
  _plEditDraft.logType = val;
  _plEditRerender();
}

function _plEditToggleFlag(field) {
  _plEditDraft[field] = !_plEditDraft[field];
  _plEditRerender();
}
// 완료 처리 체크 시 진척률 입력을 100으로 즉시 채우고 잠근다 — 화면엔 다른 숫자가 남아있으면
// "왜 입력한 값이랑 다르게 저장됐지" 하고 헷갈리게 된다(2026-09-10, 통합안 반영).
function _plEditToggleResolve() {
  _plEditDraft.resolveChecked = !_plEditDraft.resolveChecked;
  if (_plEditDraft.resolveChecked) _plEditDraft.progress = 100;
  _plEditRerender();
}
function _plEditMetaHtml() {
  const d = _plEditDraft;
  // 이슈/요청의 진행중·완료는 더 이상 별도 상태값 드롭다운으로 직접 고르지 않는다 — 진척률
  // 하나로만 판단한다(_plLogOpen): 100% 미만이면 진행중, 100%면 완료. 다시 열어야 하면(재오픈)
  // 진척률을 100 밑으로 낮추는 걸로 표현하면 되므로 별도 컨트롤이 필요 없다(2026-09-09, 사용자 요청 —
  // "모든 화면에서 상태값 dropbox를 없애고 진척률 기준으로 판단").
  // "표시"(★중요/🔗공유) 토글은 작성 화면엔 아예 없어서 등록 시엔 못 켜고 수정할 때만 켤 수
  // 있던 비대칭이 있었고, 그 자체도 잘 안 쓰여서 통째로 제거했다(2026-09-10, 사용자 요청).
  return `<div style="border-top:1px solid var(--border);margin-top:10px;padding-top:12px;">
    <div class="fg"><label class="form-label">작성 정보</label>
      <div class="form-hint" style="padding-top:8px;">${_escHtml(d.writer || '')} · ${_escHtml(d.bonbu || '')} ${_escHtml(d.dept || '')} · <span style="white-space:nowrap;">작성일 <input type="date" max="9999-12-31" class="form-input f-mono" style="width:140px;display:inline-block;padding:3px 6px;font-size:12px;" value="${_escHtml(d.logDate || '')}" onchange="_plEditField('logDate', this.value)" title="작성일을 바꿀 수 있어요(수정 이력에 남음)"></span>${d.createdAt ? ` <span class="f-mono" title="처음 등록한 시각">· 등록 ${_plFmtHHMM(d.createdAt)}</span>` : ''}
        <span class="pl-x" style="margin-left:6px;" onclick="plOpenHistoryModal('${d.id}')">이력 보기</span>
      </div>
    </div>
    ${_plEditAttachHtml()}
  </div>`;
}

function _plEditAttachHtml() {
  const d = _plEditDraft;
  let mediaField;
  if (d.scope === 'campaign') {
    mediaField = `<span class="form-hint">${_escHtml(d.media || '—')} (캠페인에서 자동)</span>`;
  } else {
    const mediaOpts = ['', ..._plMediaNames()].map(m =>
      `<option value="${_escHtml(m)}" ${(d.media || '') === m ? 'selected' : ''}>${m || '매체 선택'}</option>`
    ).join('');
    mediaField = `<select class="f-sel" style="width:140px;" onchange="_plEditField('media',this.value||null)">${mediaOpts}</select>`;
  }
  const linksHtml = (d.links || []).map((l, li) =>
    `<span class="tag">🔗 <input type="text" style="border:none;background:none;width:120px;font-size:11px;outline:none;" value="${_escHtml(l.label || l.url || '')}" placeholder="링크명/URL" oninput="_plEditLinkField(${li},this.value)"><span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plEditRemoveLink(${li})">✕</span></span>`
  ).join(' ');
  const imgsHtml = (d.images || []).map((src, i) => `
    <div style="position:relative;display:inline-block;">
      <img src="${src}" onclick="_plEditOpenLightbox(${i})" style="width:44px;height:36px;object-fit:cover;border-radius:4px;border:1px solid var(--border);cursor:zoom-in;">
      <span class="pl-edit-rmbtn" onclick="_plEditImgRemove(${i})" style="position:absolute;top:-5px;right:-5px;width:15px;height:15px;border-radius:50%;background:#e53;color:#fff;font-size:9px;line-height:15px;text-align:center;cursor:pointer;">✕</span>
    </div>`).join('');
  return `<div style="margin-top:12px;display:flex;flex-direction:column;gap:8px;">
    <div style="display:flex;align-items:center;gap:8px;"><label class="form-label" style="width:70px;">매체</label>${mediaField}</div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <label class="form-label" style="width:70px;">이미지</label>${imgsHtml}
      <label class="tag pl-edit-addbtn" style="cursor:pointer;border-style:dashed;color:var(--text3);">🖼️ 첨부<input type="file" accept="image/*" multiple style="display:none;" onchange="_plEditImgFileSelect(this)"></label>
      <span class="pl-paste-zone" tabindex="0" style="border:1px dashed var(--border2);border-radius:5px;padding:3px 9px;font-size:11px;color:var(--text3);cursor:text;outline:none;" onclick="this.focus()">여기 클릭 후 Ctrl+V</span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><label class="form-label" style="width:70px;">링크</label>${linksHtml}<span class="tag pl-edit-addbtn" style="cursor:pointer;border-style:dashed;color:var(--text3);" onclick="_plEditAddLink()">＋ 링크</span></div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <label class="form-label" style="width:70px;">경로</label>
      <input type="text" class="pl-mini" style="flex:1;min-width:200px;max-width:420px;" placeholder="공유폴더 경로 (예: \\\\192.168.0.250\\공유폴더\\...)" value="${_escHtml(d.attachPath || '')}" oninput="_plEditField('attachPath',this.value)">
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <label class="form-label" style="width:70px;">파일명</label>
      <input type="text" class="pl-mini" style="flex:1;min-width:160px;max-width:320px;" placeholder="파일명" value="${_escHtml(d.attachName || '')}" oninput="_plEditField('attachName',this.value)">
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <label class="form-label" style="width:70px;">공동작업자</label>
      ${(d.collaborators || []).map((c, ci) => `<span class="tag">👤 ${_escHtml(c.name)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plEditCollabRemove(${ci})">✕</span></span>`).join(' ')}
      <span class="combo-wrap" style="width:150px;">
        <input type="text" class="pl-mini" style="width:150px;" placeholder="＋ 이름으로 검색" autocomplete="off"
          onfocus="_plEditCollabSearchInput(this)"
          oninput="_plEditCollabSearchInput(this)"
          onkeydown="if(_plComboKeyNav(event,'pl-ecollab-list'))return;"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-ecollab-list');if(l)l.style.display='none';},150)">
        <div class="combo-list" id="pl-ecollab-list" style="display:none;"></div>
      </span>
    </div>
  </div>`;
}
function _plEditCollabSearchInput(inputEl) {
  const d = _plEditDraft;
  const list = document.getElementById('pl-ecollab-list');
  if (!d || !list) return;
  const q = (inputEl.value || '').trim().toLowerCase();
  const matched = _plCollabMatches(q, (d.collaborators || []).map(c => c.id));
  _plComboNavIndex['pl-ecollab-list'] = -1;
  if (!matched.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = matched.map(u => _plCollabItemHtml(`_plEditCollabPick('${u.id}')`, u)).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
  list.style.zIndex = '10050';
}
function _plEditCollabPick(userId) {
  const d = _plEditDraft;
  const u = USERS.find(x => x.id === userId);
  if (!d || !u) return;
  if (!d.collaborators) d.collaborators = [];
  if (!d.collaborators.some(c => c.id === u.id)) d.collaborators.push({ id: u.id, name: u.name });
  _plEditRerender();
}
function _plEditCollabRemove(ci) {
  if (!_plEditDraft || !_plEditDraft.collaborators) return;
  _plEditDraft.collaborators.splice(ci, 1);
  _plEditRerender();
}
function _plEditAddLink() { if (!_plEditDraft.links) _plEditDraft.links = []; _plEditDraft.links.push({ label: '', url: '' }); _plEditRerender(); }
function _plEditRemoveLink(li) { _plEditDraft.links.splice(li, 1); _plEditRerender(); }
function _plEditLinkField(li, val) { const l = _plEditDraft.links[li]; if (!l) return; l.label = val; l.url = val; }
function _plEditAddImage(dataUrl) {
  const d = _plEditDraft;
  if (!d) return;
  const tmpImg = new Image();
  tmpImg.onload = () => {
    const MAX_W = 1400;
    const scale = tmpImg.width > MAX_W ? MAX_W / tmpImg.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(tmpImg.width * scale);
    canvas.height = Math.round(tmpImg.height * scale);
    canvas.getContext('2d').drawImage(tmpImg, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.82);
    if (!d.images) d.images = [];
    d.images.push(compressed);
    _plEditRerender();
  };
  tmpImg.src = dataUrl;
}
function _plEditImgFileSelect(input) {
  const files = Array.from(input.files || []);
  files.forEach(file => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = ev => _plEditAddImage(ev.target.result);
    reader.readAsDataURL(file);
  });
  input.value = '';
}
function _plEditImgRemove(idx) {
  _plEditDraft.images.splice(idx, 1);
  _plEditRerender();
}
function _plEditOpenLightbox(idx) {
  openLightbox(idx, _plEditDraft.images);
}
// 필드 조작(토글/추가/삭제 등) 후 다시 그릴 때 이걸 거쳐야, 일자별 뷰 인라인 수정 중이면 모달이 아니라
// 그 자리(카드)를 다시 그린다 — _plEditDraft.__inline이 인라인 수정 여부의 유일한 판단 기준.
function _plEditRerender() {
  if (_plEditDraft?.__inline) { _plRenderDateBody(); _plGrowDetailTextareas(); }
  else _plRenderEditModal();
}

function _plRenderEditModal() {
  const d = _plEditDraft;
  if (!d) return;
  const badgeEl = document.getElementById('pl-e-badges');
  if (badgeEl) {
    const stateBadge = _plLogOpen(d) ? '<span class="pl-st-open">진행중</span>' : ((d.progress != null && d.progress >= 100) ? '<span class="pl-st-done">완료</span>' : '');
    const starBadge = d.important ? '<span class="pl-star">★</span>' : '';
    const sellerTag = d.seller ? `<span class="tag">${_escHtml(d.seller)}</span>` : '';
    const projTag = d.content ? `<span class="tag pl-brand">${_escHtml(d.content)}</span>` : '';
    const camp = d.campaignId ? DATA.find(c => c.id === d.campaignId) : null;
    const campTag = d.campaignId ? `<span class="tag f-mono">${_escHtml(d.campaignId)}${camp ? ' · ' + _escHtml((camp.date || '').slice(5, 10).replace('-', '.')) : ''}</span>` : '';
    const mediaTag = _plEditMediaList(d).map(m => `<span class="tag pl-media">${_escHtml(m)}</span>`).join('');
    badgeEl.innerHTML = `<span class="badge pl-lg-${d.logType}">${_escHtml(_plTypeLabel(d.logType))}</span>${stateBadge}${starBadge}${sellerTag}${projTag}${campTag}${mediaTag}`;
  }
  const blockEl = document.getElementById('pl-e-block');
  if (blockEl) {
    blockEl.innerHTML = `<div class="pl-block">
      <div class="pl-bhead">
        <div class="combo-wrap" style="position:relative;">
          <input type="text" class="pl-tgt${_plEditTargetLabel() ? '' : ' empty'}" id="pl-e-tgt"
            value="${_escHtml(_plEditTargetLabel())}" placeholder="🔍 검색" title="클릭하면 다시 검색"
            oninput="_plEditSearch(this.value)" onfocus="_plEditSearch(this.value)"
            onkeydown="_plComboKeyNav(event,'pl-e-tgt-list')">
          <div class="combo-list" id="pl-e-tgt-list" style="display:none;"></div>
        </div>
        ${_plEditSecondaryControl()}
        ${d.scope === 'internal' ? '<span class="tag pl-inner">내부 업무</span>' : ''}
      </div>
      <div class="pl-bbody">
        ${_plEditItemHtml()}
        ${_plEditExtraItemsHtml()}<div class="pl-add" onclick="_plEditAddExtraItem()">＋ 항목 추가 <span class="form-hint" style="font-weight:400;">— 같은 대상으로 새 로그 별도 생성</span></div>
        ${_plEditMetaHtml()}
      </div>
    </div>`;
  }
  // 수정 권한 없으면(작성자·관리자가 아니면) 조회만 가능하도록 잠금 — 저장 버튼 숨김 + 입력요소 전부 비활성화
  const canEdit = _plCanEditLog({ writerId: d.writerId });
  const footEl = document.getElementById('pl-e-footbtns');
  // 완료 처리 체크박스 — 이어쓰기로 만들어진 로그(continuedFromId 있음)를 수정할 때 보여준다.
  // 이어쓰기 체인은 원본 갱신이 필요한 threadId 관계가 없어서, 그냥 이 로그 자신의 진척률을
  // 100으로 채우는 것만으로 충분하다(plSaveEdit이 progress를 그대로 저장).
  const showResolveCheck = !!d.continuedFromId;
  const saveLabel = d.resolveChecked ? '완료 처리' : '저장';
  const resolveCheckHtml = showResolveCheck ? `<label style="display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;cursor:pointer;color:${d.resolveChecked ? 'var(--red)' : 'var(--text2)'};">
      <input type="checkbox" ${d.resolveChecked ? 'checked' : ''} onchange="_plEditToggleResolve()"> 이 기록으로 완료 처리
    </label>` : '';
  if (footEl) footEl.innerHTML = canEdit ? `${resolveCheckHtml}<button class="btn btn-primary btn-sm" onclick="plSaveEdit()">${saveLabel}</button>` : '';
  const delHeadEl = document.getElementById('pl-e-delbtn-head');
  if (delHeadEl) {
    const canDel = _plCanDeleteLog({ writerId: d.writerId });
    delHeadEl.innerHTML = canDel ? `<button class="btn btn-danger btn-sm" onclick="plDeleteLogFromEdit()">삭제</button>` : '';
  }
  const titleEl = document.getElementById('pl-e-title');
  if (titleEl) titleEl.textContent = d.resolveChecked ? '✓ 완료 처리' : (canEdit ? '✎ 일지 수정' : '👁 일지 보기');
  const hintEl = document.getElementById('pl-e-foothint');
  if (hintEl) hintEl.textContent = canEdit ? '변경 이력이 자동 기록됩니다 (삭제는 작성자·관리자만 가능)' : '';
  if (!canEdit && blockEl) {
    // "ㄴ 추가" 같은 컨트롤은 <button>이 아니라 onclick 달린 <span>/<div>라 disabled로는 안 막혀서,
    // 블록 전체를 pointer-events:none으로 눌러 어떤 요소든 클릭 자체가 안 먹히게 하고,
    // 조작 전용 버튼들(ㄴ추가·✕삭제·첨부·링크추가 등)은 pl-readonly 클래스로 아예 안 보이게 한다.
    blockEl.style.pointerEvents = 'none';
    blockEl.classList.add('pl-readonly');
    blockEl.querySelectorAll('input, select, textarea, button').forEach(el => { el.disabled = true; });
  } else if (blockEl) {
    blockEl.style.pointerEvents = '';
    blockEl.classList.remove('pl-readonly');
  }
  _plGrowDetailTextareas();
}

async function plDeleteLogFromEdit() {
  if (!_plEditDraft) return;
  const wasInline = !!_plEditDraft.__inline;
  await plDeleteLog(_plEditDraft.id);
  if (wasInline) { _plInlineEditId = null; _plRenderDateBody(); }
  else closeModal('pl-modal-edit');
}

// ── 변경 이력 diff ──
function _plDetailToStr(detail) {
  return (detail || []).filter(d => (d.text || '').trim()).map(d => `${d.label || ''}: ${d.text}`).join('\n');
}
function _plDiffFields(orig, updated) {
  const changes = [];
  const simpleFields = ['logDate', 'scope', 'seller', 'content', 'campaignId', 'media', 'product', 'logType', 'summary', 'progress', 'attachPath', 'attachName'];
  simpleFields.forEach(f => {
    const b = orig[f]; const a = updated[f];
    if ((b ?? '') !== (a ?? '')) {
      changes.push({ field: f, label: PL_FIELD_LABELS[f] || f, before: b == null ? '' : String(b), after: a == null ? '' : String(a) });
    }
  });
  const bDetail = _plDetailToStr(orig.detail);
  const aDetail = _plDetailToStr(updated.detail);
  if (bDetail !== aDetail) changes.push({ field: 'detail', label: '하위 기록', before: bDetail, after: aDetail });
  if (!!orig.important !== !!updated.important) changes.push({ field: 'important', label: '중요', before: orig.important ? '예' : '아니오', after: updated.important ? '예' : '아니오' });
  if (!!orig.shared !== !!updated.shared) changes.push({ field: 'shared', label: '공유', before: orig.shared ? '예' : '아니오', after: updated.shared ? '예' : '아니오' });
  const bCollab = (orig.collaborators || []).map(c => c.name).join(', ');
  const aCollab = (updated.collaborators || []).map(c => c.name).join(', ');
  if (bCollab !== aCollab) changes.push({ field: 'collaborators', label: '공동작업자', before: bCollab, after: aCollab });
  return changes;
}

// ── 수정 이력 모달 — projectLogHistory에는 계속 쌓이고 있었지만 지금까지 이걸 보여주는 화면이 없었음 ──
function _plBuildHistoryModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-history';
  overlay.innerHTML = `
    <div class="modal sm" style="width:480px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">🕘 수정 이력</span>
        <button class="modal-close" onclick="closeModal('pl-modal-history')">✕</button>
      </div>
      <div class="modal-body" id="pl-history-body" style="max-height:60vh;overflow-y:auto;"></div>
    </div>`;
  document.body.appendChild(overlay);
}
async function plOpenHistoryModal(logId) {
  if (!document.getElementById('pl-modal-history')) _plBuildHistoryModalShell();
  const bodyEl = document.getElementById('pl-history-body');
  if (bodyEl) bodyEl.innerHTML = '<div class="form-hint" style="padding:20px;text-align:center;">불러오는 중…</div>';
  openModal('pl-modal-history');
  try {
    const snap = await _plDb('projectLogHistory').where('logId', '==', logId).get();
    const entries = snap.docs.map(d => d.data()).sort((a, b) => (b.changedAt || '').localeCompare(a.changedAt || ''));
    if (!bodyEl) return;
    if (!entries.length) { bodyEl.innerHTML = '<div class="form-hint" style="padding:20px;text-align:center;">이력이 없습니다.</div>'; return; }
    bodyEl.innerHTML = entries.map(e => {
      const when = _plFmtDateTimeLocal(e.changedAt);
      const changesHtml = (e.changes || []).map(c => {
        if (c.field === '_create') return `<div style="font-size:12px;color:var(--text2);">${_escHtml(c.label)}</div>`;
        // '하위 기록'은 여러 줄(ㄴ 항목별 \n)이라 화살표로 한 줄에 이어붙이면 줄바꿈이 뭉개져
        // 읽기 힘들다 — 변경 전/후를 줄바꿈 살려서 따로 보여준다(2026-09-18, 사용자 리포트).
        if (c.field === 'detail') {
          return `<div style="font-size:12px;color:var(--text2);">
            <b>${_escHtml(c.label)}</b>
            <div style="margin:4px 0 0 10px;white-space:pre-wrap;"><span style="color:var(--text3);">변경 전</span><br>${_escHtml(c.before || '(없음)')}</div>
            <div style="margin:6px 0 0 10px;white-space:pre-wrap;"><span style="color:var(--text3);">변경 후</span><br>${_escHtml(c.after || '(없음)')}</div>
          </div>`;
        }
        return `<div style="font-size:12px;color:var(--text2);"><b>${_escHtml(c.label)}</b>: ${_escHtml(c.before || '(없음)')} → ${_escHtml(c.after || '(없음)')}</div>`;
      }).join('');
      return `<div style="padding:8px 0;border-bottom:1px dashed var(--border);">
        <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${_escHtml(e.changedBy || '—')} <span class="form-hint f-mono" style="font-weight:400;">${_escHtml(when)}</span></div>
        ${changesHtml}
      </div>`;
    }).join('');
  } catch (err) {
    console.error('[projectlog] 이력 조회 실패', err);
    if (bodyEl) bodyEl.innerHTML = '<div class="form-hint" style="padding:20px;text-align:center;color:var(--red);">불러오기 실패</div>';
  }
}

async function plSaveEdit() {
  const d = _plEditDraft;
  if (!d) return;
  if (!d.scope) { alert('대상을 선택해주세요.'); return; }
  if (!(d.summary || '').trim()) { alert('내용을 입력해주세요.'); return; }
  if ((d.summary || '').length > 60) { alert('내용은 60자 이하로 입력해주세요.'); return; }
  if (d.progress === '' || d.progress == null) { alert('진척률을 입력해주세요.'); return; }
  {
    const p = Number(d.progress);
    if (isNaN(p) || p < 0 || p > 100) { alert('진척률은 0~100 사이여야 합니다.'); return; }
  }
  // "+ 항목 추가"로 만든 것 중 내용이 있는 것만 검증(빈 건 저장 시 조용히 건너뜀 — 일지 작성과 동일한 규칙)
  const validExtras = (d.extraItems || []).filter(it => (it.summary || '').trim());
  // 추가 항목은 새 번호로 저장되므로 캐시만 받은 직후엔 막는다(원본 수정만 할 때는 막지 않음)
  if (validExtras.length && typeof _fbIdGuard === 'function' && !(await _fbIdGuard(['projectLogs']))) return;
  for (const it of validExtras) {
    if ((it.summary || '').length > 60) { alert('추가 항목의 내용은 60자 이하로 입력해주세요.'); return; }
    if (it.progress === '' || it.progress == null) { alert('추가 항목의 진척률을 입력해주세요.'); return; }
    const p2 = Number(it.progress);
    if (isNaN(p2) || p2 < 0 || p2 > 100) { alert('추가 항목의 진척률은 0~100 사이여야 합니다.'); return; }
  }

  const orig = PL_LOGS.find(l => l.id === d.id);
  if (!orig) { toast('원본을 찾을 수 없습니다', 'err'); return; }
  // 작성일 수정(2026-11-25 요청) — 형식만 확인, 비우면 원래 날짜 유지
  const newDate = /^d{4}-d{2}-d{2}$/.test(d.logDate || '') ? d.logDate : orig.logDate;

  const saveBtn = document.querySelector(d.__inline ? '#pl-di-savebtn' : '#pl-modal-edit .btn-primary');
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '저장 중…'; }

  try {
    const detail = (d.detail || []).filter(x => (x.text || '').trim()).map(x => ({ label: x.label || '', text: x.text.trim() }));
    const progress = (d.progress === '' || d.progress == null) ? null : Math.max(0, Math.min(100, parseInt(d.progress, 10) || 0));
    const images = (d.images || []).filter(Boolean);
    const updated = Object.assign({}, orig, {
      scope: d.scope, seller: d.seller || null, content: d.content || null,
      campaignId: d.campaignId || null, media: d.media || null, product: d.product || null,
      logType: d.logType, summary: d.summary.trim().slice(0, 60), detail, progress,
      state: null, important: !!d.important, shared: !!d.shared,
      links: (d.links || []).filter(l => (l.label || l.url || '').trim()),
      attachPath: (d.attachPath || '').trim() || null, attachName: (d.attachName || '').trim() || null,
      // 대상을 캠페인/매체/내부로 바꿨는데 참조 태그가 남아있으면(필드 자체는 이미 숨겨짐) 저장 시점에 정리
      refCampaignIds: (d.scope === 'advertiser' || d.scope === 'project') ? (d.refCampaigns || []).filter(Boolean) : [],
      refMediaNames: (d.scope === 'advertiser' || d.scope === 'project') ? (d.refMedia || []).filter(Boolean) : [],
      collaborators: (d.collaborators || []).filter(c => c && c.id).map(c => ({ id: c.id, name: c.name })),
      hasImages: images.length > 0, imageCount: images.length,
      logDate: newDate,
      updatedAt: new Date().toISOString(),
    });
    updated.searchText = _plBuildSearchText(updated);

    const changes = _plDiffFields(orig, updated);
    await _plDb('projectLogs').doc(d.id).set(updated);
    if (!!orig.hasImages !== !!updated.hasImages || images.length) await _plSaveLogImages(d.id, images);
    if (changes.length) {
      await _plDb('projectLogHistory').add({
        logId: d.id, changedBy: currentUser?.name || '', changedAt: new Date().toISOString(), changes,
      });
    }
    // 알림 ②③ — 본인이 아닌 다른 사람이 수정했을 때만. 진척률이 100%를 넘어가 진행중→완료로
    // 전환됐으면 그걸 우선(더 구체적인 알림) — state 필드 대신 _plLogOpen으로 판정(2026-09-09).
    if (orig.writerId && orig.writerId !== currentUser?.id) {
      const subject = _plNotifySubject(updated);
      if (_plLogOpen(orig) && !_plLogOpen(updated)) {
        _fbSaveNotification(orig.writerId, 'pl_resolved', `${currentUser?.name || ''}님이 "${subject}" ${updated.logType} 일지를 완료 처리했습니다.`, { logId: d.id, actorName: currentUser?.name });
      } else if (changes.length) {
        _fbSaveNotification(orig.writerId, 'pl_edit', `${currentUser?.name || ''}님이 "${subject}" 일지를 수정했습니다.`, { logId: d.id, actorName: currentUser?.name });
      }
    }
    // 공동작업자 알림 — 이번 수정으로 "새로 추가된" 사람에게만 1회(기존에 이미 걸려있던 사람·본인·원작성자 제외).
    {
      const origIds = new Set((orig.collaborators || []).map(c => c.id));
      const subject = _plNotifySubject(updated);
      (updated.collaborators || []).forEach(c => {
        if (!c.id || origIds.has(c.id) || c.id === currentUser?.id || c.id === orig.writerId) return;
        _fbSaveNotification(c.id, 'pl_collab', `${currentUser?.name || ''}님이 "${subject}" 일지의 공동작업자로 회원님을 지정했습니다.`, { logId: d.id, actorName: currentUser?.name });
      });
    }
    // "+ 항목 추가"로 만든 것들 — 수정한 로그와 같은 대상(scope/seller/content/campaignId/media/product)으로
    // 별도의 새 로그 문서를 만든다(일지 작성 저장과 동일한 방식).
    if (validExtras.length) {
      const nextId = _plNextLogIdSeq();
      const nowBase = Date.now();
      let _seq = 0;
      const nextNow = () => new Date(nowBase + (_seq++)).toISOString();
      for (const it of validExtras) {
        const exDetail = (it.detail || []).filter(x => (x.text || '').trim()).map(x => ({ label: x.label || '', text: x.text.trim() }));
        const exProgress = Math.max(0, Math.min(100, parseInt(it.progress, 10) || 0));
        const now = nextNow();
        const newDoc = {
          id: nextId(),
          logDate: orig.logDate, writer: currentUser?.name || '', writerId: currentUser?.id || '',
          bonbu: currentUser?.bonbu || '', dept: currentUser?.dept || '',
          scope: updated.scope, seller: updated.seller || null, content: updated.content || null,
          campaignId: updated.campaignId || null, media: updated.media || null, product: updated.product || null,
          logType: it.logType || '운영',
          state: null,
          summary: it.summary.trim().slice(0, 60), detail: exDetail, progress: exProgress,
          important: false, shared: false,
          hasImages: false, imageCount: 0, links: [],
          collaborators: (updated.collaborators || []).map(c => ({ id: c.id, name: c.name })),
          threadId: null, createdAt: now, updatedAt: now,
        };
        newDoc.searchText = _plBuildSearchText(newDoc);
        await _plDb('projectLogs').doc(newDoc.id).set(newDoc);
        await _plLogHistoryCreate(newDoc.id);
      }
    }
    if (d.__inline) { _plInlineEditId = null; _plRenderDateBody(); }
    else closeModal('pl-modal-edit');
    toast(validExtras.length ? `✓ 수정 + 새 항목 ${validExtras.length}건 저장되었습니다` : '✓ 수정되었습니다', 'ok');
  } catch (e) {
    console.error('[projectlog] 수정 저장 실패', e);
    toast('저장 중 오류가 발생했습니다', 'err');
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '저장'; }
  }
}

// ── 접힌 행에서 바로 뜨는 "+ ㄴ 추가" 미니폼 — 전체 수정 폼(모달/인라인)을 열지 않고, 입력창 하나 +
// 저장 버튼만 그 자리에서 보여준다. 한 번에 하나만 열 수 있어(logId 하나만 기억) id 충돌 걱정이 없다.
// detail만 바뀐 문서를 plSaveEdit과 동일한 방식(_plDiffFields)으로 저장·이력기록하므로 이력에도 남는다.
let _plQuickAdd = null; // 지금 미니폼이 열려있는 log id
// 일지/나의일지 표(_plRenderLogRowNew)와 일자별 뷰(_plDateItemHtml)가 공유하는, ㄴ내용 목록 맨 아래 붙는
// 꼬리 — 평소엔 "+ ㄴ 추가" 글씨 링크, 그 로그의 미니폼이 열려있으면 입력창+저장 버튼으로 바뀐다.
function _plQuickAddTailHtml(logId, ctx) {
  if (_plQuickAdd === logId) {
    return `<div class="pl-quickadd-form" onclick="event.stopPropagation()">
      <span style="color:var(--text3);font-size:12px;">ㄴ</span>
      <input type="text" class="pl-mini" id="pl-qa-input" placeholder="내용을 입력하세요"
        onkeydown="if(event.key==='Enter'){event.preventDefault();_plQuickAddSave('${logId}','${ctx}');}else if(event.key==='Escape'){_plQuickAddCancel('${ctx}');}">
      <button class="btn btn-primary btn-sm" id="pl-qa-savebtn" onclick="_plQuickAddSave('${logId}','${ctx}')">저장</button>
      <span class="pl-x" onclick="_plQuickAddCancel('${ctx}')">취소</span>
    </div>`;
  }
  return `<span class="pl-quickadd" onclick="event.stopPropagation();_plQuickAddStart('${logId}','${ctx}')">＋ ㄴ 추가</span>`;
}
function _plQuickAddStart(logId, ctx) {
  _plQuickAdd = logId;
  _plRerenderByCtx(ctx);
  document.getElementById('pl-qa-input')?.focus();
}
function _plQuickAddCancel(ctx) {
  _plQuickAdd = null;
  _plRerenderByCtx(ctx);
}
async function _plQuickAddSave(logId, ctx) {
  const text = (document.getElementById('pl-qa-input')?.value || '').trim();
  if (!text) { toast('내용을 입력해주세요', 'err'); return; }
  const orig = PL_LOGS.find(l => l.id === logId);
  if (!orig) { toast('일지를 찾을 수 없습니다', 'err'); return; }
  const btn = document.getElementById('pl-qa-savebtn');
  if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
  try {
    const detail = [...(orig.detail || []), { label: '', text }];
    const updated = Object.assign({}, orig, { detail, updatedAt: new Date().toISOString() });
    updated.searchText = _plBuildSearchText(updated);
    const changes = _plDiffFields(orig, updated);
    await _plDb('projectLogs').doc(logId).set(updated);
    if (changes.length) {
      await _plDb('projectLogHistory').add({ logId, changedBy: currentUser?.name || '', changedAt: new Date().toISOString(), changes });
    }
    if (orig.writerId && orig.writerId !== currentUser?.id && changes.length) {
      _fbSaveNotification(orig.writerId, 'pl_edit', `${currentUser?.name || ''}님이 "${_plNotifySubject(updated)}" 일지를 수정했습니다.`, { logId, actorName: currentUser?.name });
    }
    _plQuickAdd = null;
    _plRerenderByCtx(ctx);
    toast('✓ 추가되었습니다', 'ok');
  } catch (e) {
    console.error('[projectlog] ㄴ 빠른 추가 실패', e);
    toast('저장 중 오류가 발생했습니다', 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '저장'; }
  }
}

// ── 1-1. searchText 생성 (스펙 원문 그대로) ──
function _plBuildSearchText(log) {
  return [
    log.summary,
    ...(log.detail || []).map(d => `${d.label} ${d.text}`),
    log.seller, log.content, log.media, log.product, log.writer, log.attachName,
    log.campaignId,
    ...(log.refCampaignIds || []),
    ...(log.refMediaNames || []),
    ...(log.collaborators || []).map(c => c.name),
    ...(log.meeting ? [log.meeting.place, log.meeting.raw, ...(log.meeting.external || []), ...(log.meeting.mentions || []), ...(log.meeting.parties || []).map(p => p.name)] : [])
  ].filter(Boolean).join(' ')
   .toLowerCase()
   .replace(/[\s\-_.,·/()[\]{}]/g, '');
}

// ══════════════════════════════════════════════════════════
// F. 광고주 목록
// ══════════════════════════════════════════════════════════

let PL_ADV_YEAR = String(new Date().getFullYear());

function _plAdvSellerCat(s) {
  const camps = DATA.filter(c => (c.seller || c.adv) === s.company).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (camps.length) return camps[0].cat || '';
  return (s.brands && s.brands[0] && s.brands[0].cat) || '';
}
function _plAdvLastLog(company) {
  return PL_LOGS.filter(l => l.seller === company).reduce((max, l) => (!max || (l.logDate || '') > (max.logDate || '')) ? l : max, null);
}
function _plAdvRecordDotClass(lastDate) {
  if (!lastDate) return 'pl-dot-r';
  const days = (Date.now() - new Date(lastDate).getTime()) / 86400000;
  if (days <= 7) return 'pl-dot-g';
  if (days <= 30) return 'pl-dot-o';
  return 'pl-dot-r';
}

function _plAdvFiltered() {
  const q = document.getElementById('pl-adv-search')?.value || '';
  const type = document.getElementById('pl-adv-type')?.value || '';
  const cat = document.getElementById('pl-adv-cat')?.value || '';
  const recFilter = document.getElementById('pl-adv-record')?.value || '';
  let list = SELLER_DATA.filter(s => {
    if (type && s.type !== type) return false;
    if (q) {
      const hay = [s.company, ...(s.brands || []).map(b => b.name), _plAdvSellerCat(s)].join(' ');
      if (!_plTokenMatch(hay, q)) return false;
    }
    if (cat && _plAdvSellerCat(s) !== cat) return false;
    return true;
  });
  if (recFilter) {
    list = list.filter(s => {
      const lastLog = _plAdvLastLog(s.company);
      const cnt = PL_LOGS.filter(l => l.seller === s.company).length;
      const days = lastLog ? (Date.now() - new Date(lastLog.logDate).getTime()) / 86400000 : Infinity;
      if (recFilter === 'recent7') return days <= 7;
      if (recFilter === 'over30') return days > 30;
      if (recFilter === 'none') return cnt === 0;
      return true;
    });
  }
  const sortSel = document.getElementById('pl-adv-sort')?.value || 'recent';
  list = list.slice().sort((a, b) => {
    if (sortSel === 'name') return a.company.localeCompare(b.company, 'ko');
    const la = _plAdvLastLog(a.company)?.logDate || '';
    const lb = _plAdvLastLog(b.company)?.logDate || '';
    return lb.localeCompare(la);
  });
  return list;
}

function _plRenderAdvertiserRow(s, q) {
  const camps = DATA.filter(c => (c.seller || c.adv) === s.company && c.status !== '삭제');
  const yearCamps = camps.filter(c => (c.date || '').startsWith(PL_ADV_YEAR));
  const adcost = yearCamps.reduce((sum, c) => sum + _campTurnover(c), 0);
  const logs = PL_LOGS.filter(l => l.seller === s.company);
  const lastLog = _plAdvLastLog(s.company);
  const cat = _plAdvSellerCat(s);
  const dotCls = _plAdvRecordDotClass(lastLog?.logDate);
  const hasActive = camps.some(c => c.status !== '성과입력완료');
  const highlightRow = hasActive && logs.length === 0;
  const brandTags = (s.brands || []).map(b => {
    const hit = q && b.name.toLowerCase().includes(q.toLowerCase());
    return `<span class="tag pl-brand">${hit ? _plHighlight(b.name, q) : _escHtml(b.name)}</span>`;
  }).join(' ') || '<span class="td-dim">—</span>';
  return `<tr style="cursor:pointer;${highlightRow ? 'background:#fffaf7;' : ''}" onclick="_plCameFromKpi=false;plOpenAdvertiserDetail('${_escHtml(s.company)}')">
    <td><span class="pl-dot ${dotCls}"></span></td>
    <td class="td-bold"><span class="pl-click">${_escHtml(s.company)}</span></td>
    <td><span class="tag">${_escHtml(s.type || '—')}</span></td>
    <td class="td-dim">${_escHtml(cat || '—')}</td>
    <td>${brandTags}</td>
    <td class="td-num td-r">${adcost ? _fmtMoney(adcost) : '—'}</td>
    <td class="td-num td-r">${camps.length || '—'}</td>
    <td class="td-num td-r">${logs.length || '—'}</td>
    <td class="${lastLog ? 'f-mono td-num' : 'td-dim'}">${lastLog ? _escHtml(lastLog.logDate.slice(2).replace(/-/g, '.')) : '없음'}</td>
  </tr>`;
}

function _plBuildAdvertiserTabSkeleton(content) {
  const cats = [...new Set(SELLER_DATA.map(s => _plAdvSellerCat(s)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:12px;">
      <input type="text" class="f-search" id="pl-adv-search" placeholder="광고주 · 브랜드 · 업종" style="width:220px;" oninput="_plRenderAdvertiserRows()">
      <select class="f-sel" id="pl-adv-type" onchange="_plRenderAdvertiserRows()"><option value="">유형 전체</option><option value="광고주">광고주</option><option value="대행사">대행사</option><option value="랩사">랩사</option></select>
      <select class="f-sel" id="pl-adv-cat" onchange="_plRenderAdvertiserRows()"><option value="">업종 전체</option>${cats.map(c => `<option value="${_escHtml(c)}">${_escHtml(c)}</option>`).join('')}</select>
      <select class="f-sel" id="pl-adv-record" onchange="_plRenderAdvertiserRows()">
        <option value="">기록 상태 전체</option><option value="recent7">최근 7일 내</option><option value="over30">30일 초과</option><option value="none">⚠ 기록 없음</option>
      </select>
      <select class="f-sel" id="pl-adv-sort" style="margin-left:auto;" onchange="_plRenderAdvertiserRows()"><option value="recent">정렬: 최근 기록순</option><option value="name">정렬: 이름순</option></select>
    </div>
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">광고주</span>
        <span class="table-count" id="pl-adv-count"></span>
      </div>
      <div class="table-wrap"><table style="width:100%;">
        <thead><tr>
          <th style="width:26px;"></th><th>광고주</th><th style="width:70px;">유형</th><th style="width:80px;">업종</th>
          <th>프로젝트</th><th class="td-r" style="width:110px;">${_escHtml(PL_ADV_YEAR)} 취급고</th>
          <th class="td-r" style="width:60px;">캠페인</th><th class="td-r" style="width:56px;">기록</th><th style="width:80px;">최근 기록</th>
        </tr></thead>
        <tbody id="pl-adv-tbody"></tbody>
      </table></div>
    </div>
  `;
}
function _plRenderAdvertiserRows() {
  const q = (document.getElementById('pl-adv-search')?.value || '').trim();
  const list = _plAdvFiltered();
  const countEl = document.getElementById('pl-adv-count');
  if (countEl) countEl.innerHTML = `검색 <b>${list.length}</b>건 · 전체 <b>${SELLER_DATA.length}</b>개`;
  const tbody = document.getElementById('pl-adv-tbody');
  if (tbody) tbody.innerHTML = list.length ? list.map(s => _plRenderAdvertiserRow(s, q)).join('') : `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3);font-size:13px;">조건에 맞는 광고주가 없습니다.</td></tr>`;
}

// 다른 화면(KPI 등)에서 이 광고주 상세로 바로 진입하기 위한 지름길 — plJumpToLog와 같은 이유로
// 이미 프로젝트일지 화면이면 goScreen을 다시 부르지 않고(불필요한 초기화 방지), 아니면
// skipPush=true로 goScreen('projectlog')만 부른 뒤 바로 plOpenAdvertiserDetail로 덮어쓴다.
// KPI 화면에서 넘어온 경우에만 광고주 상세 헤더에 "← KPI로 돌아가기"를 보여주기 위한 표시 —
// 화면을 나가도 KPI 쪽 상태(본부 선택/연도/탭)는 그냥 JS 변수라 그대로 남아있어서, 되돌아갈
// 때 goScreen('kpi')만 다시 불러도 보던 화면 그대로 복원된다(2026-08-28).
let _plCameFromKpi = false;
function plGoToAdvertiserDetail(company) {
  if (!company) return;
  _plCameFromKpi = !!document.getElementById('screen-kpi')?.classList.contains('active');
  const onScreen = document.getElementById('screen-projectlog')?.classList.contains('active');
  if (!onScreen) { _plPendingTab = 'advertiser'; goScreen('projectlog', true); }
  plOpenAdvertiserDetail(company);
}
function _plBackToKpi() {
  _plCameFromKpi = false;
  goScreen('kpi');
}
function plOpenAdvertiserDetail(company) {
  PL_STATE.tab = 'advertiser';
  PL_STATE.advDetailCompany = company;
  _plUpdateTabButtons();
  _plEnsureCompanyLoaded(company); // ①연간요약 등은 이 광고주의 전체 이력이 있어야 정확해서 진입 시 별도 구독
  plRenderActiveTab();
  _plScrollContentTop();
  history.pushState({ screen: 'projectlog-detail', plTab: 'advertiser' }, '', '#projectlog');
}
function plBackToAdvertiserList() {
  PL_STATE.advDetailCompany = null;
  plRenderActiveTab();
  _plScrollContentTop();
}

function plRenderAdvertiserTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (PL_STATE.advDetailCompany) {
    content.dataset.plTab = 'advertiser-detail';
    _plRenderAdvertiserDetail(content, PL_STATE.advDetailCompany);
    return;
  }
  if (content.dataset.plTab !== 'advertiser') {
    _plBuildAdvertiserTabSkeleton(content);
    content.dataset.plTab = 'advertiser';
  }
  _plRenderAdvertiserRows();
}

// ══════════════════════════════════════════════════════════
// G. 광고주 상세
// ══════════════════════════════════════════════════════════

let _plGCompany = null;
let _plGState = { year: String(new Date().getFullYear()), month: '', dayProject: '', dayType: '', dayMedia: '', dayWriter: '', daySearch: '', dayOpenOnly: false, dayProgressSort: false, dayPage: 1, monthPage: 1 };
const PL_G_DAY_PAGE_SIZE = 10;

function _plCurrentYm() { return _plTodayStr().slice(0, 7); }

function _plCompressMonths(months) {
  if (!months.length) return '—';
  const nums = months.map(m => parseInt(m, 10)).sort((a, b) => a - b);
  const ranges = [];
  let start = nums[0], prev = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) { prev = nums[i]; continue; }
    ranges.push(start === prev ? String(start).padStart(2, '0') : `${String(start).padStart(2, '0')}~${String(prev).padStart(2, '0')}`);
    start = prev = nums[i];
  }
  ranges.push(start === prev ? String(start).padStart(2, '0') : `${String(start).padStart(2, '0')}~${String(prev).padStart(2, '0')}`);
  return ranges.join(',');
}

function _plGAnnualRows(company, year) {
  const seller = SELLER_DATA.find(s => s.company === company);
  const camps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제' && _campKpiMonth(c).startsWith(year));
  const brandNames = (seller?.brands || []).map(b => b.name);
  const campBrands = [...new Set(camps.map(c => c.content || ''))];
  const allKeys = [...new Set([...brandNames, ...campBrands])];
  if (!allKeys.length) allKeys.push('');
  return allKeys.map(brand => {
    const bcamps = camps.filter(c => (c.content || '') === brand);
    const months = [...new Set(bcamps.map(c => (c.date || '').slice(5, 7)))].filter(Boolean);
    const products = [...new Set(bcamps.map(c => c.product).filter(Boolean))];
    const prodLabel = products.length === 0 ? '—' : products.join('·');
    const adcost = bcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const qty = bcamps.reduce((s, c) => s + (c.qty || 0), 0);
    const actual = bcamps.reduce((s, c) => s + (c.actual || 0), 0);
    const profit = bcamps.reduce((s, c) => s + _campProfit(c), 0);
    const profitRate = adcost > 0 ? (profit / adcost * 100) : 0;
    const logCnt = PL_LOGS.filter(l => l.seller === company && (l.content || '') === brand).length;
    const target = _plGBrandAnnualTarget(company, brand, year);
    // PM은 수기 지정하지 않고, 이 프로젝트(브랜드)에 캠페인을 등록한 담당자를 그대로 집계 —
    // 직급 높은순 → 가나다순으로 정렬(2026-08-28: 별도 PM 입력란 폐지, 담당자 목록으로 대체).
    const opsNames = [...new Set(bcamps.map(c => c.ops).filter(Boolean))];
    opsNames.sort((a, b) => {
      const ra = RANK_LEVEL[USERS.find(u => u.name === a)?.rank] ?? 99;
      const rb = RANK_LEVEL[USERS.find(u => u.name === b)?.rank] ?? 99;
      return ra !== rb ? ra - rb : a.localeCompare(b, 'ko');
    });
    const ops = opsNames.join('·');
    return { brand: brand || '브랜드 미지정', brandKey: brand, months: _plCompressMonths(months), prodLabel, adcost, qty, actual, profit, profitRate, logCnt, target, ops };
  }).filter(r => r.adcost || r.qty || r.actual || r.logCnt)
    .sort((a, b) => a.brand.localeCompare(b.brand, 'ko')); // 광고예산 내림차순 대신 가나다순(2026-08-28)
}
function _plGIssueReview(company, brandKey, year) {
  const noteTypes = ['이슈', '회고', '피드백', '자료'];
  const items = PL_LOGS.filter(l => l.seller === company && l.scope === 'project' && (l.content || '') === (brandKey || '')
    && (l.logDate || '').startsWith(year) && noteTypes.includes(l.logType));
  const pick = t => items.filter(l => l.logType === t).sort((a, b) => (b.logDate || '').localeCompare(a.logDate || ''));
  return { issues: pick('이슈'), reviews: pick('회고'), feedback: pick('피드백'), data: pick('자료') };
}
function _plWriteFromProject(company, brandKey) {
  plOpenWrite({ scope: 'project', seller: company, content: brandKey || null, campaignId: null, media: null, product: null });
}
// 연도 × 브랜드 × 상품 그룹핑 — 3순위: 상품별 서브행
function _plGProductRows(company, brandKey, year) {
  const camps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
    && (c.content || '') === (brandKey || '') && _campKpiMonth(c).startsWith(year));
  const products = [...new Set(camps.map(c => c.product).filter(Boolean))];
  return products.map(product => {
    const pcamps = camps.filter(c => c.product === product);
    const months = [...new Set(pcamps.map(c => (c.date || '').slice(5, 7)))].filter(Boolean);
    const adcost = pcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const qty = pcamps.reduce((s, c) => s + (c.qty || 0), 0);
    const actual = pcamps.reduce((s, c) => s + (c.actual || 0), 0);
    const profit = pcamps.reduce((s, c) => s + _campProfit(c), 0);
    const profitRate = adcost > 0 ? (profit / adcost * 100) : 0;
    const ops = [...new Set(pcamps.map(c => c.ops).filter(Boolean))].join('·');
    return { product, months: _plCompressMonths(months), adcost, qty, actual, profitRate, ops };
  });
}
// 상품별 서브행 — 부모(브랜드) 행과 같은 표 안에 이어지는 진짜 <tr>. 브랜드명 칸은 부모 행에서
// rowspan으로 이 행들까지 덮으므로 여기서는 그 칸(프로젝트 열)을 아예 렌더링하지 않는다.
// PM은 컬럼이 아니라 부모 행의 브랜드명 아래 표시(_plGRenderAnnual)하므로 여기선 담당자만 전용 칸.
// 연간목표(매출)는 브랜드 단위 값이라 상품별 행엔 아예 해당사항이 없어 컬럼 자체를 두지 않음(브랜드 상세 패널의 KPI 카드에서만 표시)
function _plGSubRowsHtml(productRows) {
  return productRows.map(r => `<tr class="pl-g-subrow" style="background:var(--surface2);">
    <td class="td-dim f-mono">${_escHtml(r.months)}</td>
    <td class="td-dim">${_escHtml(r.product)}</td>
    <td class="td-num td-r">${r.adcost ? _fmtMoney(r.adcost) : '—'}</td>
    <td class="td-num td-r">${r.qty ? _fmtMoney(r.qty) : '—'}</td>
    <td class="td-num td-r">${r.actual ? _fmtMoney(r.actual) : '—'}</td>
    <td class="td-dim">${r.adcost ? r.profitRate.toFixed(1) + '%' : '-'}</td>
    <td class="td-dim">${r.ops ? _escHtml(r.ops) : '—'}</td>
    <td></td>
  </tr>`).join('');
}
// 이슈사항·리뷰회고·광고주피드백·관련자료 — 2x2 그리드, 항목별 색상칩(PL_TYPE_COLOR 재사용)으로
// 한눈에 구분되게 하고, 칸마다 높이를 제한해(스크롤) 브랜드가 여러 개일 때 화면을 과하게 차지하지 않도록 함.
// "+ 일지 작성"은 여기서 빼고 브랜드명 옆(_plGRenderAnnual의 head 행)으로 옮김.
function _plGBrandDetailRow(company, brandKey, brandLabel, year, colspan) {
  const { issues, reviews, feedback, data } = _plGIssueReview(company, brandKey, year);
  const fmtLine = l => `<div style="font-size:11.5px;padding:2px 0;display:flex;gap:5px;white-space:nowrap;overflow:hidden;" title="${_escHtml(l.summary || '')}">
    <span class="f-mono form-hint" style="flex-shrink:0;">${_escHtml((l.logDate || '').slice(2).replace(/-/g, '.'))}</span>
    <span style="overflow:hidden;text-overflow:ellipsis;">${_escHtml(l.summary || '')}</span>
  </div>`;
  const cell = (label, color, items, lineFmt) => `<div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;">
    <span style="display:inline-block;background:${color.bg};color:${color.fg};font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:20px;">${_escHtml(label)}${items.length ? ' · ' + items.length : ''}</span>
    <div style="margin-top:5px;max-height:76px;overflow-y:auto;">
      ${items.length ? items.map(lineFmt || fmtLine).join('') : '<div class="form-hint" style="font-size:11.5px;">—</div>'}
    </div>
  </div>`;
  // 매출 KPI 카드는 위 "월별 목표" 표로 흡수돼 중복이라 삭제. DB등록수 목표/실적도
  // 이 화면에서는 더 이상 안 보여준다(사용자 확인 완료, 2026-08-27).
  // 광고주 KPI(advKpiDesc)는 지금까지 KPI 메뉴에서만 보이고 광고주 상세엔 표시되는 곳이
  // 없었다 — 이슈사항 등과 같은 카드 UI로 여기에도 추가한다(사용자 확인, 2026-08-28).
  const advKpiDesc = (_plGetGoal(company, brandKey, year)?.advKpiDesc || '').trim();
  const advKpiEditBtn = _plCanEditGoal()
    ? `<span class="pl-x" style="font-size:10px;color:var(--accent);cursor:pointer;margin-left:4px;" onclick="plOpenGoalModal()">✎ 수정</span>`
    : '';
  const advKpiCell = `<div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;">
    <span style="display:inline-block;background:var(--accent-light);color:var(--accent);font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:20px;">광고주 연간 KPI</span>${advKpiEditBtn}
    <div style="margin-top:5px;max-height:76px;overflow-y:auto;font-size:11.5px;${advKpiDesc ? '' : 'color:var(--text3);'}">${advKpiDesc ? _escHtml(advKpiDesc) : '미입력'}</div>
  </div>`;
  return `<tr class="pl-g-brand-detail">
    <td></td>
    <td colspan="${colspan - 1}" style="background:var(--surface);border-top:1px solid var(--border);padding:10px 14px;">
      ${_plGBrandMonthlyHtml(company, brandKey, brandLabel, year)}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;">
        ${advKpiCell}
        ${cell('이슈사항', PL_TYPE_COLOR['이슈'], issues)}
        ${cell('리뷰·회고', PL_TYPE_COLOR['회고'], reviews)}
        ${cell('광고주 피드백', PL_TYPE_COLOR['피드백'], feedback)}
        ${cell('관련자료', PL_TYPE_COLOR['자료'], data)}
      </div>
    </td>
  </tr>`;
}
function _plGYearOptions() {
  const years = _yearOptRange(_plGState.year ? [_plGState.year] : []);   // 연도 공통 규칙(2025~올해+1, script.js) + 보고 있는 연도
  return years.map(y => `<option value="${y}" ${String(y) === String(_plGState.year) ? 'selected' : ''}>${y}년</option>`).join('');
}
function _plGYearChange(y) { _plGState.year = y; _plGRenderAnnual(); }

function _plGRenderAnnual() {
  const el = document.getElementById('pl-g-annual');
  if (!el) return;
  const year = _plGState.year;
  const rows = _plGAnnualRows(_plGCompany, year);
  const totalAdcost = rows.reduce((s, r) => s + r.adcost, 0);
  const totalQty = rows.reduce((s, r) => s + r.qty, 0);
  const totalActual = rows.reduce((s, r) => s + r.actual, 0);
  const totalProfit = rows.reduce((s, r) => s + r.profit, 0);
  const totalProfitRate = totalAdcost > 0 ? (totalProfit / totalAdcost * 100) : 0;
  // "전체 목표"는 이제 별도 입력값이 아니라 브랜드별 연간 목표(=월별 목표 12개월 합)의 합계.
  const totalTargetAll = rows.reduce((s, r) => s + r.target, 0);
  const COLS = 9; // 프로젝트 + 집행월 + 광고상품 + 광고예산 + 요청수량 + 발송수량 + 수익율 + 담당자 + 기록 (목표·달성률은 브랜드 상세 패널의 KPI 카드로 이동)
  const totalRow = rows.length ? `<tr class="grp-row">
    <td colspan="3" style="text-align:right;border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;">합계 (${_escHtml(_plGCompany)} 전체)</td>
    <td class="td-num td-r" style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;">${totalAdcost ? _fmtMoney(totalAdcost) : '—'}</td>
    <td class="td-num td-r" style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;">${totalQty ? _fmtMoney(totalQty) : '—'}</td>
    <td class="td-num td-r" style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;">${totalActual ? _fmtMoney(totalActual) : '—'}</td>
    <td class="td-dim" style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;">${totalAdcost ? totalProfitRate.toFixed(1) + '%' : '-'}</td>
    <td style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;"></td>
    <td style="border-top:1px solid var(--border2);border-bottom:2px solid var(--border2);padding:12px 14px;"></td>
  </tr>` : '';
  // 합계 행 바로 아래에, 브랜드별 펼침표와 같은 형식으로 광고주 전체의 월별 추이표를 붙인다.
  const totalMonthlyRow = rows.length ? `<tr class="pl-g-brand-detail">
    <td></td>
    <td colspan="${COLS - 1}" style="background:var(--surface);border-bottom:2px solid var(--border2);padding:10px 14px;">
      ${_plGCompanyMonthlyHtml(_plGCompany, year)}
    </td>
  </tr>` : '';
  // 브랜드가 많아 스크롤이 길어져도 컬럼명을 다시 확인할 수 있도록, 브랜드 그룹이 시작될 때마다 미니 헤더 행을 끼워넣는다.
  // <thead>는 테이블당 하나만 허용되고 소스 위치와 무관하게 항상 맨 위에 그려지므로(위 합계행 이동 때와 동일한 이유),
  // 진짜 <thead>가 아니라 헤더처럼 보이는 <tr>을 <tbody> 안에 반복해서 넣는 방식으로 구현.
  // 숫자 컬럼(매출·요청수량·발송수량·기록)은 데이터 셀이 td-r로 오른쪽 정렬되므로, 헤더도 같은
  // 정렬로 맞춰야 위아래가 수직으로 이어져 보인다 — 안 맞으면 헤더는 좌측, 데이터는 우측이라 어긋나 보임.
  const miniHeadStyle = 'background:var(--surface2);padding:8px 14px;text-align:left;font-size:10.5px;font-weight:700;color:var(--text2);letter-spacing:.05em;text-transform:uppercase;border-bottom:1px solid var(--border);white-space:nowrap;';
  const miniHeadStyleR = miniHeadStyle.replace('text-align:left', 'text-align:right');
  const miniHeadRow = `<tr>
    <th style="${miniHeadStyle}">프로젝트</th>
    <th style="${miniHeadStyle}">집행월</th>
    <th style="${miniHeadStyle}">광고상품</th>
    <th class="td-r" style="${miniHeadStyleR}">취급고</th>
    <th class="td-r" style="${miniHeadStyleR}">요청수량</th>
    <th class="td-r" style="${miniHeadStyleR}">발송수량</th>
    <th style="${miniHeadStyle}">수익율</th>
    <th style="${miniHeadStyle}">담당자</th>
    <th class="td-r" style="${miniHeadStyleR}">기록</th>
  </tr>`;
  // 브랜드 단위로 표(head+상품행)와 상세 패널(월별목표~관련자료)이 바로 이어지도록 한 번에 렌더링
  const bodyRows = rows.map((r, ri) => {
    const productRows = _plGProductRows(_plGCompany, r.brandKey, year);
    const rowspan = 1 + productRows.length;
    const prodLabel = productRows.length ? '전체' : r.prodLabel;
    const sep = ri > 0 ? 'border-top:2px solid var(--border2);' : ''; // 첫 브랜드는 위쪽 합계행의 2px 테두리와 겹치므로 제외
    const head = `${miniHeadRow}<tr class="pl-lg-head">
      <td class="td-bold" rowspan="${rowspan}" style="vertical-align:top;${sep}">
        <div style="display:flex;align-items:center;gap:4px;">
          <span>${_escHtml(r.brand)}</span>
          <button class="btn-icon" title="${_escHtml(r.brand)} 일지 작성" onclick="_plWriteFromProject('${_escHtml(_plGCompany)}','${_escHtml(r.brandKey)}')"
            style="border:none;background:none;color:var(--accent);cursor:pointer;font-size:13px;line-height:1;padding:1px 3px;flex-shrink:0;">+</button>
        </div>
      </td>
      <td class="td-dim f-mono" style="${sep}">${_escHtml(r.months)}</td>
      <td class="td-dim" style="${sep}">${_escHtml(prodLabel)}</td>
      <td class="td-num td-r" style="${sep}">${r.adcost ? _fmtMoney(r.adcost) : '—'}</td>
      <td class="td-num td-r" style="${sep}">${r.qty ? _fmtMoney(r.qty) : '—'}</td>
      <td class="td-num td-r" style="${sep}">${r.actual ? _fmtMoney(r.actual) : '—'}</td>
      <td class="td-dim" style="${sep}">${r.adcost ? r.profitRate.toFixed(1) + '%' : '-'}</td>
      <td class="td-dim" style="${sep}">${r.ops ? _escHtml(r.ops) : '—'}</td>
      <td class="td-num td-r" style="${sep}">${r.logCnt || '—'}</td>
    </tr>`;
    return head + _plGSubRowsHtml(productRows) + _plGBrandDetailRow(_plGCompany, r.brandKey, r.brand, year, COLS);
  }).join('');

  el.innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">① 연간 요약 — ${_escHtml(year)}년</span>
        ${totalTargetAll ? `<span style="font-size:11.5px;color:var(--text2);background:var(--surface2);border:1px solid var(--border);border-radius:20px;padding:3px 10px;margin-left:10px;">전체 목표 <b>${_fmtMoney(totalTargetAll)}</b> · 실적 ${_fmtMoney(totalAdcost)} (${(totalAdcost / totalTargetAll * 100).toFixed(1)}%)</span>` : ''}
        ${_plCanEditGoal() ? `<button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="plOpenGoalModal()">🎯 목표 설정</button>` : ''}
      </div>
      ${rows.length ? _plGTrendChartHtml(_plGCompany, year) : ''}
      <div class="table-wrap"><table style="width:100%;">
        <thead><tr><th>프로젝트</th><th>집행월</th><th>광고상품</th><th class="td-r">취급고</th><th class="td-r">요청수량</th><th class="td-r">발송수량</th><th>수익율</th><th>담당자</th><th class="td-r">기록</th></tr></thead>
        <tbody>${totalRow}${totalMonthlyRow}${bodyRows || `<tr><td colspan="${COLS}" style="text-align:center;padding:24px;color:var(--text3);">${_escHtml(year)}년 캠페인이 없습니다.</td></tr>`}</tbody>
      </table></div>
    </div>`;
}

// ── 목표 설정 모달 (광고주 전체 + 브랜드별, 연도 단위) ──
function _plCanEditGoal() {
  return !!(currentUser?.isAdmin || RANK_LEVEL[currentUser?.rank || '일반'] <= 4);
}
let _plGoalModalYear = null; // G화면의 연도 선택기와는 별개 — 모달 안에서만 오가는 연도

function _plBuildGoalModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-goal';
  overlay.innerHTML = `
    <div class="modal" style="width:640px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">🎯 <span id="pl-goal-company"></span> ·
          <select id="pl-goal-year-sel" class="f-sel" style="width:auto;padding:3px 6px;font-size:13px;font-weight:700;" onchange="_plGoalYearChange(this.value)"></select>
          목표</span>
        <button class="modal-close" onclick="closeModal('pl-modal-goal')">✕</button>
      </div>
      <div class="modal-body" id="pl-goal-body"></div>
      <div class="modal-foot">
        <button class="btn btn-primary btn-sm" onclick="_plSaveGoalModal()">저장</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}
function _plGoalYearOptions() {
  const years = _yearOptRange(_plGoalModalYear ? [_plGoalModalYear] : []);   // 연도 공통 규칙(2025~올해+1, script.js) + 선택 연도
  return years.map(y => `<option value="${y}" ${String(y) === String(_plGoalModalYear) ? 'selected' : ''}>${y}년</option>`).join('');
}
function plOpenGoalModal() {
  if (!_plGCompany) return;
  if (!_plCanEditGoal()) { toast('목표 설정 권한이 없습니다', 'err'); return; }
  if (!document.getElementById('pl-modal-goal')) _plBuildGoalModalShell();
  _plGoalModalYear = _plGState.year;
  const companyEl = document.getElementById('pl-goal-company');
  if (companyEl) companyEl.textContent = _plGCompany;
  const yearSelEl = document.getElementById('pl-goal-year-sel');
  if (yearSelEl) yearSelEl.innerHTML = _plGoalYearOptions();
  _plRenderGoalModalBody();
  openModal('pl-modal-goal');
}
function _plGoalYearChange(y) {
  _plGoalModalYear = y;
  _plRenderGoalModalBody();
}
function _plRenderGoalModalBody() {
  const year = _plGoalModalYear;
  const seller = SELLER_DATA.find(s => s.company === _plGCompany);
  // 연간요약 표와 순서를 맞추기 위해 같은 기준(가나다순)으로 정렬
  const brandNames = (seller?.brands || []).map(b => b.name)
    .sort((a, b) => a.localeCompare(b, 'ko'));
  const totalTargetAll = brandNames.reduce((s, b) => s + _plGBrandAnnualTarget(_plGCompany, b, year), 0);
  const brandRows = brandNames.length ? brandNames.map((b, bi) => {
    const g = _plGetGoal(_plGCompany, b, year);
    const brandTarget = _plGBrandAnnualTarget(_plGCompany, b, year);
    return `<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px;">
      <div style="font-size:12.5px;font-weight:600;margin-bottom:7px;">${_escHtml(b)}</div>
      <div style="display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap;">
        <div style="flex:1;min-width:180px;">
          <label style="font-size:9.5px;color:var(--text3);display:block;margin-bottom:2px;">광고주 연간 KPI (${_escHtml(year)}년)</label>
          <input type="text" class="form-input pl-goal-brand-advkpi" data-brand="${_escHtml(b)}" placeholder="예) 전환 500건 이상" value="${_escHtml(g?.advKpiDesc || '')}" style="width:100%;">
        </div>
        <div style="width:220px;flex-shrink:0;">
          <label style="font-size:9.5px;color:var(--text3);display:block;margin-bottom:2px;">취급고 목표(월별 합)</label>
          <div style="display:flex;align-items:center;gap:6px;">
            <div class="form-input auto" style="border:none;width:100%;">${brandTarget ? _fmtMoney(brandTarget) : '미입력'}</div>
            <button type="button" class="btn btn-outline btn-sm" style="white-space:nowrap;padding:6px 10px;font-size:11.5px;" onclick="_plOpenMonthlyGoalModalFor('${_escHtml(_plGCompany)}','${_escHtml(year)}','${_escHtml(b)}','${_escHtml(b)}')">월별 입력 →</button>
          </div>
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="form-hint">매출처관리에 등록된 브랜드가 없습니다.</div>';
  const body = document.getElementById('pl-goal-body');
  if (body) body.innerHTML = `
    <div class="form-label" style="margin-bottom:6px;">광고주 전체 목표(취급고) — 브랜드별 월별 목표의 합</div>
    <div class="form-input auto" style="border:none;margin-bottom:16px;width:100%;">${totalTargetAll ? _fmtMoney(totalTargetAll) : '미입력'}</div>
    <div class="form-label" style="margin-bottom:6px;">브랜드별 목표(취급고) · 광고주 연간 KPI</div>
    ${brandRows}
    <div class="form-hint" style="margin-top:8px;">광고주 연간 KPI는 비워두고 저장하면 삭제됩니다. ${_escHtml(year)}년에만 적용됩니다.</div>
  `;
}
async function _plSaveGoalModal() {
  if (!_plCanEditGoal()) { toast('목표 설정 권한이 없습니다', 'err'); return; }
  const company = _plGCompany;
  const year = _plGoalModalYear;
  const btn = document.querySelector('#pl-modal-goal .modal-foot .btn-primary');
  if (btn) btn.disabled = true;
  try {
    const advKpiInputs = [...document.querySelectorAll('.pl-goal-brand-advkpi')];
    for (const inp of advKpiInputs) {
      await _plSaveGoal(company, inp.dataset.brand, year, inp.value);
    }
    toast('✓ 목표가 저장되었습니다', 'ok');
    closeModal('pl-modal-goal');
    _plGRenderAnnual();
  } catch (e) {
    toast('저장 중 오류가 발생했습니다', 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// 브랜드 하나의 12개월치 목표/실적 — ①연간요약의 브랜드별 펼침 영역(_plGBrandDetailRow) 안에 표시
function _plGBrandMonths(company, brandKey, year) {
  const yearCamps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
    && _campKpiMonth(c).startsWith(year) && (c.content || '') === (brandKey || ''));
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const mcamps = yearCamps.filter(c => _campKpiMonth(c).startsWith(ym));
    const adcost = mcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const net = mcamps.reduce((s, c) => s + _campNetSales(c), 0); // 매출 = 취급고 − 대행수수료
    const g = _plGetMonthlyGoal(company, brandKey, ym);
    months.push({ ym, adcost, net, target: g?.value || 0, monthKpi: g?.monthKpi || '', advKpiRate: g?.advKpiRate });
  }
  return months;
}
// KPI/매출현황 메뉴의 표와 같은 형식(구분 | 연간합계 | 월별) — 매출/매출KPI는 script.js의
// _fmtKpi, 매출KPI달성률은 같은 화면의 _kpiRateHtml(목표 대비 ▲▼)을 그대로 재사용해 표기를 통일한다.
// 수정은 행마다가 아니라 표 하나에 "✎ 수정" 버튼 하나로만(→ plOpenMonthlyGoalModal).
// opts.showInfoColumn: "본부별 매출 현황" 탭처럼 여러 광고주/브랜드 표가 한 화면에 쭉 나열될
// 때, 표마다 위에 따로 붙던 광고주명/브랜드명 대신 표 맨 왼쪽에 식별 정보 열을 넣어 표 하나만
// 봐도 어떤 광고주 얘기인지 알 수 있게 한다(광고주 상세 화면 자체에선 이미 문맥이 있으니 안 씀).
function _plOpenMonthlyGoalModalFor(company, year, brandKey, brandLabel) {
  _plGCompany = company;
  _plGState.year = year;
  plOpenMonthlyGoalModal(brandKey, brandLabel);
}

function _plGBrandMonthlyHtml(company, brandKey, brandLabel, year, opts) {
  const months = _plGBrandMonths(company, brandKey, year);
  const nd = '<span style="color:var(--text3)">—</span>';
  const totalAdcost = months.reduce((s, m) => s + m.adcost, 0);
  const totalNet = months.reduce((s, m) => s + m.net, 0);
  const totalTarget = months.reduce((s, m) => s + m.target, 0);
  // brandOnly: KPI "본부별 매출 현황" 2단 리스트에서, 광고주 단위로 묶어 광고주명은 광고주
  // 헤더 줄에 한 번만 보여주고 그 아래 브랜드별로 표를 쌓을 때 쓴다 — 그래서 정보열 1행에
  // 있던 "광고주 브랜드" 이름만 "구분" 헤더 칸(브랜드명)으로 옮기고, 담당자·계약시작일·
  // "광고주 KPI"/"광고주 KPI 수기입력" 안내는 기존처럼 정보열에 그대로 유지한다
  // (2026-08-28: 처음엔 이 정보열 전체를 지웠다가 사용자 지적으로 원복 — 사용자가 승인한
  // 건 "행마다 브랜드명 반복 제거" 뿐, 담당자/계약일/KPI 안내를 지우라는 뜻이 아니었다).
  const brandOnly = !!(opts && opts.brandOnly);

  // table-layout:fixed + 헤더에 고정 width — 이 표가 여러 광고주에 걸쳐 쭉 나열될 때(brandOnly)
  // 값이 없어서 "—"만 있는 칸 때문에 표마다 컬럼 폭이 제각각으로 줄어드는 걸 막고, 항상 같은
  // 폭으로 나란히 정렬되게 한다.
  const INFO_W = 150, LBL_W = 120, YR_W = 90, MO_W = 76;
  const tableWidth = (brandOnly ? INFO_W : 0) + LBL_W + YR_W + MO_W * months.length;

  const thStyle = 'padding:6px 8px;border:1px solid var(--border);background:var(--surface);font-weight:600;font-size:10px;color:var(--text2);text-align:center;white-space:nowrap;overflow:hidden;';
  const tdLbl   = 'padding:6px 10px;border:1px solid var(--border);background:var(--surface);font-weight:600;font-size:11px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  const tdVal   = 'padding:6px 8px;border:1px solid var(--border);background:var(--surface);text-align:right;font-size:11.5px;white-space:nowrap;overflow:hidden;';
  const tdTxt   = 'padding:6px 8px;border:1px solid var(--border);background:var(--surface);text-align:left;font-size:11px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  const tdYr    = 'padding:6px 8px;border:1px solid var(--border);background:#fff9e6;text-align:right;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;';
  const tdInfo  = 'padding:6px 10px;border:1px solid var(--border);background:var(--surface2);text-align:left;font-size:11px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

  const heads = months.map(m => `<th style="${thStyle}width:${MO_W}px;">${parseInt(m.ym.slice(5, 7), 10)}월</th>`).join('');

  // 취급고·매출 셀 클릭 → 그 칸에 집계된 캠페인 목록 모달(_kpiOpenCellCamps). ym='' 이면 연간합계.
  const _cc = _escHtml(company), _cb = _escHtml(brandKey || ''), _cy = _escHtml(year);
  const cell = (styleStr, metric, ym, inner) =>
    `<td style="${styleStr}cursor:pointer;" title="클릭하면 집계된 캠페인 목록이 열립니다" onclick="_kpiOpenCellCamps('${_cc}','${_cb}','${_cy}','${ym}','${metric}')">${inner}</td>`;

  const editBtn = _plCanEditGoal()
    ? `<span class="pl-x" style="font-size:11px;color:var(--accent);cursor:pointer;" onclick="_plOpenMonthlyGoalModalFor('${_escHtml(company)}','${_escHtml(year)}','${_escHtml(brandKey)}','${_escHtml(brandLabel)}')">✎ 수정</span>`
    : '';

  // 말풍선 설명 — 이 표 하나에 "자동 계산"과 "수기 입력"이 섞여 있어서(매출 KPI 달성률은
  // 자동, 광고주 월 KPI 달성률은 수기), 이름만 보면 둘이 같은 종류로 오해하기 쉽다는 지적으로
  // 정보열·라벨열 8칸에 hover 설명을 단다(2026-09-11, 사용자와 [행,열]로 문구까지 합의 후 반영).
  const _tip = (text) => `onmouseenter="_plShowFixedTip(this,'${_escHtml(text).replace(/'/g, "&#39;")}')" onmouseleave="_plHideFixedTip()"`;

  let infoCells = ['', '', '', '', '', ''];
  let infoHead = '';
  let lblHeadContent = editBtn;
  if (brandOnly) {
    const opsNames = [...new Set(DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
      && (c.content || '') === (brandKey || '') && _campKpiMonth(c).startsWith(year)).map(c => c.ops).filter(Boolean))].join(', ');
    // 계약 시작 연월(YYYY-MM) — 브랜드 단위 값, 매출처관리에서 브랜드 등록 시 입력(조회 전용, 2026-08-28).
    const brandRec = SELLER_DATA.find(s => s.company === company)?.brands?.find(b => (b.name || b) === brandKey);
    const contractDisp = brandRec?.contractYm
      ? brandRec.contractYm.split('-').join('.')
      : '<span style="color:var(--text3)">미입력</span>';
    // 광고주 KPI(advKpiDesc) — 브랜드+연도 단위 자유 텍스트, "🎯 목표 설정" 모달(_plSaveGoal의
    // projectGoals 연간 문서)에 함께 저장. "광고주 KPI 수기입력" 칸은 그 값 자체를 보여준다.
    const advKpiDesc = (_plGetGoal(company, brandKey, year)?.advKpiDesc || '').trim();
    const advKpiEditBtn = _plCanEditGoal()
      ? `<span class="pl-x" style="font-size:10px;color:var(--accent);cursor:pointer;margin-left:6px;" onclick="_plOpenGoalModalFor('${_escHtml(company)}','${_escHtml(year)}')" title="🎯 목표 설정 모달에서 수정">✎ 수정</span>`
      : '';
    // 1행(브랜드명)만 "구분" 헤더 칸으로 옮겼으니 정보열 1행은 비워두고, 나머지 2~5행은
    // 기존 그대로(담당자 / 계약시작일 / "광고주 KPI" / "광고주 KPI 수기입력").
    const opsLabel = `담당자: ${opsNames || '—'}`;
    infoCells = [
      `<td style="${tdInfo}"></td>`,
      `<td style="${tdInfo}"></td>`,
      `<td style="${tdInfo}" onmousemove="showMemoBubbleAtMouse(event,'${_escHtml(opsLabel)}')" onmouseleave="hideMemoBubble()">${opsNames ? `담당자: ${_escHtml(opsNames)}` : `담당자: ${nd}`}</td>`,
      `<td style="${tdInfo}" ${_tip('매출처관리 화면에서 입력할 수 있습니다')}>계약 시작: ${contractDisp}</td>`,
      // "광고주 연간 KPI"(제목)와 그 수기입력 내용은 이어지는 한 쌍이라, 둘 사이 경계선을
      // 지우고 왼쪽에 강조선을 같이 둘러서 하나로 묶인 것처럼 보이게 한다(2026-08-28, 사용자
      // 요청). 실제 표 행("광고주 월 KPI"/"광고주 월 KPI 달성률")은 서로 다른 월별 데이터를
      // 담고 있어 행 자체를 합칠 수는 없다 — "연간"/"월"로 이름을 구분해 헷갈리지 않게 했다
      // (2026-09-11, 라벨이 겹쳐 보인다는 리포트로 재확인 후 이름 자체를 분리).
      `<td style="${tdInfo}font-weight:700;border-bottom:none;border-left:3px solid var(--accent);background:var(--accent-light);" ${_tip('연 1회 입력하는 자유 텍스트 목표 설명 — 브랜드 전체에 1년간 적용됩니다')}>광고주 연간 KPI${advKpiEditBtn}</td>`,
      `<td style="${tdInfo}border-top:none;border-left:3px solid var(--accent);">${advKpiDesc ? _escHtml(advKpiDesc) : '<span style="color:var(--text3)">미입력</span>'}</td>`,
    ];
    infoHead = `<th style="${thStyle}width:${INFO_W}px;text-align:left;"><span style="font-weight:800;">${_escHtml(brandKey || '(브랜드 미지정)')}</span></th>`;
    lblHeadContent = editBtn;
  }
  // brandOnly(여러 표가 나열)일 땐 표끼리 폭이 어긋나지 않게 고정 px, 광고주 상세 화면(단독
  // 표시)일 땐 카드 배경을 없앤 만큼 가로 100%를 채운다.
  const tableWidthStyle = brandOnly ? `width:${tableWidth}px;` : 'width:100%;';

  const tableHtml = `<div style="overflow-x:auto;">
    <table class="kpi-tbl" style="${tableWidthStyle}table-layout:fixed;">
      <thead><tr>
        ${infoHead}
        <th style="${thStyle}text-align:left;width:${LBL_W}px;">${lblHeadContent}</th>
        <th style="${thStyle}background:#fff9e6;width:${YR_W}px;">연간합계</th>
        ${heads}
      </tr></thead>
      <tbody>
        <tr>
          ${infoCells[0]}
          <td style="${tdLbl}" ${_tip('월별 취급고(실청구액, 대행수수료 차감 전) 합계입니다')}>취급고</td>
          ${cell(tdYr, 'turnover', '', _fmtKpi(totalAdcost))}
          ${months.map(m => cell(tdVal, 'turnover', m.ym, _fmtKpi(m.adcost))).join('')}
        </tr>
        <tr>
          ${infoCells[1]}
          <td style="${tdLbl}" ${_tip('취급고 − 대행수수료(실청구액 × 대행료율)입니다')}>매출</td>
          ${cell(tdYr, 'net', '', _fmtKpi(totalNet))}
          ${months.map(m => cell(tdVal, 'net', m.ym, _fmtKpi(m.net))).join('')}
        </tr>
        <tr>
          ${infoCells[2]}
          <td style="${tdLbl}" ${_tip('이 브랜드의 취급고 목표(월별 입력값의 합)입니다')}>취급고 KPI</td>
          <td style="${tdYr}">${_fmtKpi(totalTarget)}</td>
          ${months.map(m => `<td style="${tdVal}">${_fmtKpi(m.target)}</td>`).join('')}
        </tr>
        <tr>
          ${infoCells[3]}
          <td style="${tdLbl}" ${_tip('취급고 ÷ 취급고 KPI로 자동 계산됩니다')}>취급고 KPI 달성률</td>
          <td style="${tdYr}text-align:center;">${_kpiRateHtml(totalAdcost, totalTarget)}</td>
          ${months.map(m => `<td style="${tdVal}text-align:center;">${_kpiRateHtml(m.adcost, m.target)}</td>`).join('')}
        </tr>
        <tr>
          ${infoCells[4]}
          <td style="${tdLbl}" ${_tip('월별로 따로 입력하는 메모입니다 — 왼쪽의 광고주 연간 KPI와는 별개 항목')}>광고주 월 KPI</td>
          <td style="${tdYr}text-align:center;">${nd}</td>
          ${months.map(m => `<td style="${tdTxt}" title="${_escHtml(m.monthKpi)}">${m.monthKpi ? _escHtml(m.monthKpi) : nd}</td>`).join('')}
        </tr>
        <tr>
          ${infoCells[5]}
          <td style="${tdLbl}" ${_tip('수기로 입력하는 값입니다 — 취급고 KPI 달성률처럼 자동 계산되지 않고, 매달 직접 입력합니다')}>광고주 월 KPI 달성률</td>
          <td style="${tdYr}text-align:center;">${nd}</td>
          ${months.map(m => `<td style="${tdVal}text-align:center;">${m.advKpiRate != null ? m.advKpiRate + '%' : nd}</td>`).join('')}
        </tr>
      </tbody>
    </table>
    </div>`;

  // 카드 배경·"월별 목표" 라벨 없이 표만 두고, 표 사이/아래 간격만 margin-bottom으로 유지
  // ("✎ 수정"은 위에서 "구분" 헤더 칸 안으로 옮겨 별도 라벨줄이 필요 없다).
  return `<div style="margin-bottom:14px;">${tableHtml}</div>`;
}
// 광고주 전체(모든 브랜드 합산)의 12개월치 — ①연간요약 "합계(광고주 전체)" 행 아래 펼침 영역에 표시.
// 브랜드별 _plGBrandMonths와 같은 기준으로 집계하되, 월별 목표는 그 광고주의 모든 브랜드 월별 목표의 합.
function _plGCompanyMonths(company, year) {
  const seller = SELLER_DATA.find(s => s.company === company);
  const yearCamps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
    && _campKpiMonth(c).startsWith(year));
  // 월별 목표는 브랜드 단위로 저장되므로, 연간요약 행과 동일한 브랜드 집합(매출처 등록 브랜드 ∪ 캠페인 브랜드)으로 합산.
  const brandNames = (seller?.brands || []).map(b => b.name);
  const campBrands = [...new Set(yearCamps.map(c => c.content || ''))];
  const allKeys = [...new Set([...brandNames, ...campBrands])];
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const mcamps = yearCamps.filter(c => _campKpiMonth(c).startsWith(ym));
    const adcost = mcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const net = mcamps.reduce((s, c) => s + _campNetSales(c), 0); // 매출 = 취급고 − 대행수수료
    const target = allKeys.reduce((s, b) => s + (_plGetMonthlyGoal(company, b, ym)?.value || 0), 0);
    const profit = mcamps.reduce((s, c) => s + _campProfit(c), 0); // 매출이익 — 월별 추이 그래프 선(2026-12-01)
    months.push({ ym, adcost, net, target, profit });
  }
  return months;
}
// ── 광고주 월별 추이 그래프 (2026-12-01, 사용자 요청 — 표만 있어 눈에 안 들어옴) ──
// ① 연간 요약 카드 머리 바로 아래. 막대 = 취급고(왼쪽 눈금), 선 = 매출이익(오른쪽 눈금), 주황 가로선 = 그 달 취급고 목표(입력된 달만).
// 기준은 아래 월별표와 같은 _plGCompanyMonths(집행월, CPA는 정산월). 마우스를 올리면 취급고·매출·매출이익·이익율·목표·달성률.
function _plGShortWon(v) {
  const a = Math.abs(v), sign = v < 0 ? '-' : '';
  if (a >= 1e8) return sign + (a / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억';
  if (a >= 1e4) return sign + Math.round(a / 1e4).toLocaleString() + '만';
  return sign + Math.round(a).toLocaleString();
}
function _plGTrendTip(el, text) {
  _plShowFixedTip(el, text);
  if (_plFixedTip) { _plFixedTip.style.whiteSpace = 'pre-line'; _plFixedTip.style.lineHeight = '1.6'; }
}
function _plGTrendChartHtml(company, year) {
  const months = _plGCompanyMonths(company, year);
  if (!months.some(m => m.adcost || m.profit || m.target)) return '';
  const W = 1100, H = 250, L = 64, R = 64, T = 22, B = 30, pw = W - L - R, ph = H - T - B;
  const nice = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
  const maxT = nice(Math.max(...months.map(m => Math.max(m.adcost, m.target))) / 4) * 4;
  const pVals = months.map(m => m.profit);
  const pMaxRaw = Math.max(0, ...pVals), pMinRaw = Math.min(0, ...pVals);
  const pStep = nice(Math.max(pMaxRaw - pMinRaw, 1) / 4);
  const pMin = Math.floor(pMinRaw / pStep) * pStep, pMax = pMin + pStep * 4 >= pMaxRaw ? pMin + pStep * 4 : Math.ceil(pMaxRaw / pStep) * pStep;
  const X = i => L + pw * (i + 0.5) / 12, bw = pw / 12 * 0.56;
  const YT = v => T + ph - (v / maxT) * ph;
  const YP = v => T + ph - ((v - pMin) / (pMax - pMin)) * ph;
  const barFill = '#91c7f5', barStroke = '#5aa6e6', lineC = 'var(--green,#2f9e44)', tgtC = '#e8590c';
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const y = T + ph - ph * k / 4;
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="var(--border)" stroke-width="1"/>`;
    g += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text3)">${_plGShortWon(maxT * k / 4)}</text>`;
    g += `<text x="${W - R + 8}" y="${y + 4}" font-size="11" fill="${lineC}">${_plGShortWon(pMin + (pMax - pMin) * k / 4)}</text>`;
  }
  g += `<text x="${L - 8}" y="${T - 8}" text-anchor="end" font-size="10.5" fill="var(--text3)">취급고</text>`;
  g += `<text x="${W - R + 8}" y="${T - 8}" font-size="10.5" fill="${lineC}">매출이익</text>`;
  months.forEach((m, i) => {
    if (m.adcost > 0) g += `<rect x="${X(i) - bw / 2}" y="${YT(m.adcost)}" width="${bw}" height="${YT(0) - YT(m.adcost)}" rx="3" fill="${barFill}" stroke="${barStroke}" stroke-width="1"/>`;
    if (m.target > 0) g += `<line x1="${X(i) - bw / 2 - 5}" x2="${X(i) + bw / 2 + 5}" y1="${YT(m.target)}" y2="${YT(m.target)}" stroke="${tgtC}" stroke-width="2.5"/>`;
    g += `<text x="${X(i)}" y="${H - 9}" text-anchor="middle" font-size="11.5" fill="var(--text2)">${i + 1}월</text>`;
  });
  if (pMin < 0) g += `<line x1="${L}" x2="${W - R}" y1="${YP(0)}" y2="${YP(0)}" stroke="${lineC}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`;
  g += `<polyline points="${months.map((m, i) => `${X(i)},${YP(m.profit)}`).join(' ')}" fill="none" stroke="${lineC}" stroke-width="2.2"/>`;
  months.forEach((m, i) => { g += `<circle cx="${X(i)}" cy="${YP(m.profit)}" r="3.5" fill="${lineC}"/>`; });
  months.forEach((m, i) => {
    const rate = m.adcost ? (m.profit / m.adcost * 100).toFixed(1) + '%' : '—';
    const ach = m.target ? (m.adcost / m.target * 100).toFixed(1) + '%' : '—';
    const tip = `${i + 1}월\n취급고  ${_fmtMoney(m.adcost)}\n매출  ${_fmtMoney(m.net)}\n매출이익  ${_fmtMoney(m.profit)} (이익율 ${rate})\n목표  ${m.target ? _fmtMoney(m.target) : '미입력'} · 달성률 ${ach}`;
    g += `<rect x="${X(i) - pw / 24}" y="${T}" width="${pw / 12}" height="${ph}" fill="transparent" style="cursor:default;" onmouseenter="_plGTrendTip(this,'${_escHtml(tip).replace(/'/g, '&#39;').replace(/\n/g, '\\n')}')" onmouseleave="_plHideFixedTip()"/>`;
  });
  const lg = (sw, label) => `<span style="display:inline-flex;align-items:center;gap:6px;">${sw}${label}</span>`;
  return `<div style="padding:12px 16px 4px;border-bottom:1px solid var(--border);">
    <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--text2);margin-bottom:4px;">
      ${lg(`<i style="width:12px;height:10px;background:${barFill};border:1px solid ${barStroke};border-radius:2px;display:inline-block;"></i>`, '취급고 (막대)')}
      ${lg(`<i style="width:16px;border-top:2px solid ${lineC};display:inline-block;"></i>`, '매출이익 (선)')}
      ${lg(`<i style="width:14px;border-top:2.5px solid ${tgtC};display:inline-block;"></i>`, '취급고 목표')}
      <span style="margin-left:auto;color:var(--text3);font-size:11px;">막대에 마우스를 올리면 그 달 숫자</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${_escHtml(year)}년 월별 취급고와 매출이익" style="display:block;">${g}</svg>
  </div>`;
}
// 광고주 전체 월별표 — 브랜드별 표(_plGBrandMonthlyHtml)와 같은 모양이되, 숫자 4행만(취급고/매출/
// 취급고 KPI/취급고 KPI 달성률). 광고주 월 KPI·달성률은 브랜드별 수기값이라 합산 의미가 없어 제외.
function _plGCompanyMonthlyHtml(company, year) {
  const months = _plGCompanyMonths(company, year);
  const nd = '<span style="color:var(--text3)">—</span>';
  const totalAdcost = months.reduce((s, m) => s + m.adcost, 0);
  const totalNet = months.reduce((s, m) => s + m.net, 0);
  const totalTarget = months.reduce((s, m) => s + m.target, 0);
  const LBL_W = 120, YR_W = 90, MO_W = 76;
  const thStyle = 'padding:6px 8px;border:1px solid var(--border);background:var(--surface);font-weight:600;font-size:10px;color:var(--text2);text-align:center;white-space:nowrap;overflow:hidden;';
  const tdLbl   = 'padding:6px 10px;border:1px solid var(--border);background:var(--surface);font-weight:600;font-size:11px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  const tdVal   = 'padding:6px 8px;border:1px solid var(--border);background:var(--surface);text-align:right;font-size:11.5px;white-space:nowrap;overflow:hidden;';
  const tdYr    = 'padding:6px 8px;border:1px solid var(--border);background:#fff9e6;text-align:right;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;';
  const heads = months.map(m => `<th style="${thStyle}width:${MO_W}px;">${parseInt(m.ym.slice(5, 7), 10)}월</th>`).join('');
  const _tip = (text) => `onmouseenter="_plShowFixedTip(this,'${_escHtml(text).replace(/'/g, "&#39;")}')" onmouseleave="_plHideFixedTip()"`;
  const tableHtml = `<div style="overflow-x:auto;">
    <table class="kpi-tbl" style="width:100%;table-layout:fixed;">
      <thead><tr>
        <th style="${thStyle}text-align:left;width:${LBL_W}px;"></th>
        <th style="${thStyle}background:#fff9e6;width:${YR_W}px;">연간합계</th>
        ${heads}
      </tr></thead>
      <tbody>
        <tr>
          <td style="${tdLbl}" ${_tip('모든 브랜드의 월별 취급고(실청구액, 대행수수료 차감 전) 합계입니다')}>취급고</td>
          <td style="${tdYr}">${_fmtKpi(totalAdcost)}</td>
          ${months.map(m => `<td style="${tdVal}">${_fmtKpi(m.adcost)}</td>`).join('')}
        </tr>
        <tr>
          <td style="${tdLbl}" ${_tip('모든 브랜드의 월별 매출(취급고 − 대행수수료) 합계입니다')}>매출</td>
          <td style="${tdYr}">${_fmtKpi(totalNet)}</td>
          ${months.map(m => `<td style="${tdVal}">${_fmtKpi(m.net)}</td>`).join('')}
        </tr>
        <tr>
          <td style="${tdLbl}" ${_tip('이 광고주의 모든 브랜드 취급고 목표(월별 입력값)의 합입니다')}>취급고 KPI</td>
          <td style="${tdYr}">${_fmtKpi(totalTarget)}</td>
          ${months.map(m => `<td style="${tdVal}">${_fmtKpi(m.target)}</td>`).join('')}
        </tr>
        <tr>
          <td style="${tdLbl}" ${_tip('취급고 ÷ 취급고 KPI로 자동 계산됩니다')}>취급고 KPI 달성률</td>
          <td style="${tdYr}text-align:center;">${_kpiRateHtml(totalAdcost, totalTarget)}</td>
          ${months.map(m => `<td style="${tdVal}text-align:center;">${_kpiRateHtml(m.adcost, m.target)}</td>`).join('')}
        </tr>
      </tbody>
    </table>
    </div>`;
  return `<div style="margin-bottom:4px;">
    <div style="font-size:11px;font-weight:700;color:var(--text2);margin-bottom:6px;">📊 ${_escHtml(company)} 전체 · 월별 추이</div>
    ${tableHtml}
  </div>`;
}
// "본부별 매출 현황" 탭 표의 ✎에서, 표에 있는 광고주로 _plGCompany를 맞춰준 뒤 그 광고주의
// "🎯 목표 설정" 모달을 연다 — 광고주 상세 화면 밖에서도 같은 모달 재사용.
function _plOpenGoalModalFor(company, year) {
  _plGCompany = company;
  if (year) _plGState.year = year;
  plOpenGoalModal();
}
// ── 브랜드 월별 목표 입력 모달 (④의 ✎에서 진입) ──
// "🎯 목표 설정" 모달의 "월별 입력 →"에서도 열릴 수 있어(그 모달 위에 겹쳐 뜸) modalSeller 등과
// 같은 z-index 200으로 올려둔다.
let _plMonthlyGoalModalBrand = null;
let _plMonthlyGoalModalYear = null;
function _plBuildMonthlyGoalModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-monthlygoal';
  overlay.style.zIndex = '200';
  overlay.innerHTML = `
    <div class="modal" style="width:620px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">🎯 <span id="pl-mg-brand"></span> ·
          <select id="pl-mg-year-sel" class="f-sel" style="width:auto;padding:3px 6px;font-size:13px;font-weight:700;" onchange="_plMonthlyGoalYearChange(this.value)"></select>
          월별 목표</span>
        <button class="modal-close" onclick="closeModal('pl-modal-monthlygoal')">✕</button>
      </div>
      <div class="modal-body" id="pl-mg-body" style="max-height:60vh;overflow-y:auto;"></div>
      <div class="modal-foot">
        <button class="btn btn-primary btn-sm" onclick="_plSaveMonthlyGoalModal()">저장</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}
function _plMonthlyGoalYearOptions() {
  const years = _yearOptRange(_plMonthlyGoalModalYear ? [_plMonthlyGoalModalYear] : []);   // 연도 공통 규칙(2025~올해+1, script.js) + 선택 연도
  return years.map(y => `<option value="${y}" ${String(y) === String(_plMonthlyGoalModalYear) ? 'selected' : ''}>${y}년</option>`).join('');
}
function _plMonthlyGoalYearChange(y) {
  _plMonthlyGoalModalYear = y;
  _plRenderMonthlyGoalModalBody();
}
function plOpenMonthlyGoalModal(brandKey, brandLabel) {
  if (!_plGCompany) return;
  if (!_plCanEditGoal()) { toast('목표 설정 권한이 없습니다', 'err'); return; }
  _plMonthlyGoalModalBrand = brandKey;
  _plMonthlyGoalModalYear = _plGState.year;
  if (!document.getElementById('pl-modal-monthlygoal')) _plBuildMonthlyGoalModalShell();
  const brandEl = document.getElementById('pl-mg-brand');
  if (brandEl) brandEl.textContent = brandLabel;
  const yearSelEl = document.getElementById('pl-mg-year-sel');
  if (yearSelEl) yearSelEl.innerHTML = _plMonthlyGoalYearOptions();
  _plRenderMonthlyGoalModalBody();
  openModal('pl-modal-monthlygoal');
}
function _plRenderMonthlyGoalModalBody() {
  const brandKey = _plMonthlyGoalModalBrand;
  const year = _plMonthlyGoalModalYear;
  const bodyEl = document.getElementById('pl-mg-body');
  if (bodyEl) {
    const headStyle = 'font-size:9.5px;color:var(--text3);font-weight:700;text-transform:uppercase;letter-spacing:.03em;';
    let rows = `<div style="display:grid;grid-template-columns:34px 1fr 1fr 1fr;gap:8px;padding:0 2px 4px;">
      <span></span><span style="${headStyle}">취급고 KPI</span><span style="${headStyle}">광고주 월 KPI</span><span style="${headStyle}">광고주 월 KPI 달성률</span>
    </div>`;
    for (let m = 1; m <= 12; m++) {
      const ym = `${year}-${String(m).padStart(2, '0')}`;
      const g = _plGetMonthlyGoal(_plGCompany, brandKey, ym);
      rows += `<div style="display:grid;grid-template-columns:34px 1fr 1fr 1fr;gap:8px;align-items:center;margin-bottom:6px;">
        <label style="font-size:11.5px;font-weight:600;color:var(--text2);">${m}월</label>
        <input type="number" class="form-input pl-mg-input" data-ym="${ym}" value="${g?.value || ''}" placeholder="미입력" style="font-size:12px;padding:6px 8px;">
        <input type="text" class="form-input pl-mg-kpi-input" data-ym="${ym}" value="${_escHtml(g?.monthKpi || '')}" placeholder="메모" style="font-size:12px;padding:6px 8px;">
        <input type="number" class="form-input pl-mg-adv-input" data-ym="${ym}" value="${g?.advKpiRate ?? ''}" placeholder="%" style="font-size:12px;padding:6px 8px;">
      </div>`;
    }
    bodyEl.innerHTML = rows + `<div class="form-hint" style="margin-top:6px;">전부 비워두고 저장하면 그 달 값이 삭제됩니다. 취급고 KPI 달성률은 취급고 KPI 대비 자동 계산되어 여기서 따로 입력하지 않습니다.</div>`;
  }
}
async function _plSaveMonthlyGoalModal() {
  if (!_plCanEditGoal()) { toast('목표 설정 권한이 없습니다', 'err'); return; }
  const brandKey = _plMonthlyGoalModalBrand;
  const btn = document.querySelector('#pl-modal-monthlygoal .modal-foot .btn-primary');
  if (btn) btn.disabled = true;
  try {
    const inputs = [...document.querySelectorAll('.pl-mg-input')];
    for (const inp of inputs) {
      const ym = inp.dataset.ym;
      const kpiInp = document.querySelector(`.pl-mg-kpi-input[data-ym="${ym}"]`);
      const advInp = document.querySelector(`.pl-mg-adv-input[data-ym="${ym}"]`);
      await _plSaveMonthlyGoal(_plGCompany, brandKey, ym, inp.value, kpiInp?.value, advInp?.value);
    }
    toast('✓ 월별 목표가 저장되었습니다', 'ok');
    closeModal('pl-modal-monthlygoal');
    _plGRenderAnnual();
    _plGRenderMonthly();
    // "🎯 목표 설정" 모달이 이 모달 아래에 열려있는 채였다면(월별 입력 → 링크로 진입한 경우),
    // 방금 바뀐 월별 합계가 그 모달의 읽기전용 매출 목표에도 바로 반영되게 다시 그린다.
    if (document.getElementById('pl-modal-goal')?.classList.contains('open')) _plRenderGoalModalBody();
  } catch (e) {
    toast('저장 중 오류가 발생했습니다', 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}
function _plGMonthlyRows(company, ym) {
  const camps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제' && _campKpiMonth(c).startsWith(ym));
  const keys = [...new Set(camps.map(c => c.content || ''))];
  return keys.map(brand => {
    const bcamps = camps.filter(c => (c.content || '') === brand);
    const products = [...new Set(bcamps.map(c => c.product).filter(Boolean))];
    const medias = [...new Set(bcamps.map(c => c.media).filter(Boolean))];
    const adcost = bcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const qty = bcamps.reduce((s, c) => s + (c.qty || 0), 0);
    const actual = bcamps.reduce((s, c) => s + (c.actual || 0), 0);
    const dbTotal = bcamps.reduce((s, c) => s + (c.db || 0), 0);
    const statusCounts = {};
    bcamps.forEach(c => { statusCounts[c.status || '—'] = (statusCounts[c.status || '—'] || 0) + 1; });
    const statusLabel = Object.entries(statusCounts).map(([s, n]) => `${s} ${n}`).join('\n');
    const target = _plGetMonthlyGoal(company, brand, ym)?.value || 0;
    return {
      brand: brand || '브랜드 미지정', brandKey: brand,
      prodLabel: products.length ? products.join('·') : '—',
      mediasShort: medias.slice(0, 2).join(', ') + (medias.length > 2 ? '...' : '') || '—',
      mediasFull: medias.join(', '), mediasMore: medias.length > 2,
      adcost, qty, actual, dbTotal, statusLabel, target,
    };
  }).sort((a, b) => b.adcost - a.adcost);
}
// ①연간요약의 _plGProductRows와 동일 패턴 — 연 단위 대신 월(ym) 단위로 상품별 집계
function _plGMonthlyProductRows(company, brandKey, ym) {
  const camps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
    && (c.content || '') === (brandKey || '') && _campKpiMonth(c).startsWith(ym));
  const products = [...new Set(camps.map(c => c.product).filter(Boolean))];
  return products.map(product => {
    const pcamps = camps.filter(c => c.product === product);
    const medias = [...new Set(pcamps.map(c => c.media).filter(Boolean))];
    const adcost = pcamps.reduce((s, c) => s + _campTurnover(c), 0);
    const qty = pcamps.reduce((s, c) => s + (c.qty || 0), 0);
    const actual = pcamps.reduce((s, c) => s + (c.actual || 0), 0);
    const dbTotal = pcamps.reduce((s, c) => s + (c.db || 0), 0);
    const statusCounts = {};
    pcamps.forEach(c => { statusCounts[c.status || '—'] = (statusCounts[c.status || '—'] || 0) + 1; });
    const statusLabel = Object.entries(statusCounts).map(([s, n]) => `${s} ${n}`).join('\n');
    return {
      product,
      mediasShort: medias.slice(0, 2).join(', ') + (medias.length > 2 ? '...' : '') || '—',
      mediasFull: medias.join(', '), mediasMore: medias.length > 2,
      adcost, qty, actual, dbTotal, statusLabel,
    };
  });
}
// 상품별 서브행 — 프로젝트(브랜드) 칸은 부모 행에서 rowspan으로 덮으므로 여기선 렌더링하지 않음(①연간요약의 _plGSubRowsHtml과 동일 패턴)
function _plGMonthlySubRowsHtml(productRows, monthLabel) {
  return productRows.map(r => `<tr class="pl-g-subrow" style="background:var(--surface2);">
    <td class="td-dim f-mono">${_escHtml(monthLabel)}</td>
    <td class="td-dim">${_escHtml(r.product)}</td>
    <td class="td-dim${r.mediasMore ? ' pl-bubble-cell' : ''}"${r.mediasMore ? ` style="cursor:pointer;" onmouseenter="plShowBubble(this,'${_escHtml(r.mediasFull)}',100,-30)" onmouseleave="if(document.getElementById('pl-bubble')?.dataset.sticky!=='1')plHideBubble()" onclick="event.stopPropagation();plShowBubbleSticky(this,'${_escHtml(r.mediasFull)}',100,-30)"` : ''}>${_escHtml(r.mediasShort)}</td>
    <td></td>
    <td class="td-num td-r">${r.adcost ? _fmtMoney(r.adcost) : '—'}</td>
    <td></td>
    <td class="td-num td-r">${r.qty ? _fmtMoney(r.qty) : '—'}</td>
    <td class="td-num td-r">${r.actual ? _fmtMoney(r.actual) : '—'}</td>
    <td style="white-space:pre-line;font-size:12px;">${_escHtml(r.statusLabel)}</td>
    <td class="td-dim">${r.dbTotal ? 'DB ' + _fmtMoney(r.dbTotal) : '—'}</td>
  </tr>`).join('');
}
function _plGMonthChange(v) { _plGState.month = v; _plGState.monthPage = 1; _plGRenderMonthly(); }
const PL_G_MONTH_PAGE_SIZE = 6;
function _plGMonthGoPage(p) { _plGState.monthPage = p; _plGRenderMonthly(); }
function _plGMonthPaginationHtml(total, page, totalPages) {
  const start = total === 0 ? 0 : (page - 1) * PL_G_MONTH_PAGE_SIZE + 1;
  const end = Math.min(page * PL_G_MONTH_PAGE_SIZE, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, '_plGMonthGoPage')}</div>`;
}

// ③일간기록처럼 페이지네이션으로 높이를 고정 — 브랜드가 많아도 표가 뷰포트를 벗어나 스크롤을 만들지 않도록 함
function _plGRenderMonthly() {
  const el = document.getElementById('pl-g-monthly');
  if (!el) return;
  const ym = _plGState.month;
  const rows = _plGMonthlyRows(_plGCompany, ym);
  const totalPages = Math.max(1, Math.ceil(rows.length / PL_G_MONTH_PAGE_SIZE));
  _plGState.monthPage = Math.min(Math.max(1, _plGState.monthPage), totalPages);
  const pageRows = rows.slice((_plGState.monthPage - 1) * PL_G_MONTH_PAGE_SIZE, _plGState.monthPage * PL_G_MONTH_PAGE_SIZE);
  const monthLabel = _plCompressMonths([ym.slice(5, 7)]);
  const COLS = 11; // 프로젝트 + 집행월 + 광고상품 + 매체사 + 목표(매출) + 매출 + 달성률 + 요청수량 + 발송수량 + 캠페인상태 + DB등록수
  const bodyRows = pageRows.map(r => {
    const productRows = _plGMonthlyProductRows(_plGCompany, r.brandKey, ym);
    const rowspan = 1 + productRows.length;
    const prodLabel = productRows.length ? '전체' : r.prodLabel;
    const head = `<tr>
      <td class="td-bold" rowspan="${rowspan}" style="vertical-align:top;">${_escHtml(r.brand)}</td>
      <td class="td-dim f-mono">${_escHtml(monthLabel)}</td>
      <td class="td-dim">${_escHtml(prodLabel)}</td>
      <td class="td-dim${r.mediasMore ? ' pl-bubble-cell' : ''}"${r.mediasMore ? ` style="cursor:pointer;" onmouseenter="plShowBubble(this,'${_escHtml(r.mediasFull)}',100,-30)" onmouseleave="if(document.getElementById('pl-bubble')?.dataset.sticky!=='1')plHideBubble()" onclick="event.stopPropagation();plShowBubbleSticky(this,'${_escHtml(r.mediasFull)}',100,-30)"` : ''}>${_escHtml(r.mediasShort)}</td>
      <td class="${r.target ? 'td-num td-r' : 'td-dim'}">${r.target ? _fmtMoney(r.target) : '미입력'}</td>
      <td class="td-num td-r">${r.adcost ? _fmtMoney(r.adcost) : '—'}</td>
      <td class="td-dim">${(() => {
        if (!r.target) return '-';
        const rate = r.adcost / r.target * 100;
        const c = rate >= 90 ? 'var(--green)' : rate >= 70 ? 'var(--yellow)' : 'var(--red)';
        return `<span style="font-weight:700;color:${c};">${rate.toFixed(1)}%</span>`;
      })()}</td>
      <td class="td-num td-r">${r.qty ? _fmtMoney(r.qty) : '—'}</td>
      <td class="td-num td-r">${r.actual ? _fmtMoney(r.actual) : '—'}</td>
      <td style="white-space:pre-line;font-size:12px;">${_escHtml(r.statusLabel)}</td>
      <td class="td-dim">${r.dbTotal ? 'DB ' + _fmtMoney(r.dbTotal) : '—'}</td>
    </tr>`;
    return head + _plGMonthlySubRowsHtml(productRows, monthLabel);
  }).join('');
  el.innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">② 월간 요약</span>
        <input type="month" max="9999-12" class="f-date" id="pl-g-month" value="${_escHtml(ym)}" onchange="_plGMonthChange(this.value)" onmousedown="event.preventDefault();this.focus();try{this.showPicker&&this.showPicker()}catch(e){console.error('[projectlog] showPicker 실패',e);}">
      </div>
      <div class="table-wrap" style="overflow-y:hidden;"><table class="pl-g-monthly-tbl" style="width:100%;">
        <thead><tr><th>프로젝트</th><th>집행월</th><th>광고상품</th><th>매체사</th><th class="td-r">목표(취급고)</th><th class="td-r">취급고</th><th>달성률</th><th class="td-r">요청수량</th><th class="td-r">발송수량</th><th>캠페인 상태</th><th>DB등록수</th></tr></thead>
        <tbody>${bodyRows || `<tr><td colspan="${COLS}" style="text-align:center;padding:24px;color:var(--text3);">해당 월 캠페인이 없습니다.</td></tr>`}</tbody>
      </table></div>
      ${rows.length ? `<div class="pagination" style="justify-content:flex-end;gap:12px;">${_plGMonthPaginationHtml(rows.length, _plGState.monthPage, totalPages)}</div>` : ''}
    </div>`;
}

function _plGDailyFiltered(company) {
  let logs = PL_LOGS.filter(l => l.seller === company);
  if (_plGState.dayProject) logs = logs.filter(l => (l.content || '브랜드 미지정') === _plGState.dayProject);
  if (_plGState.dayType) logs = logs.filter(l => l.logType === _plGState.dayType);
  if (_plGState.dayMedia) logs = logs.filter(l => _plLogHasMedia(l, _plGState.dayMedia));
  if (_plGState.dayWriter) logs = logs.filter(l => l.writer === _plGState.dayWriter);
  // "일지" 탭 검색창(pl-search)과 완전히 같은 매칭 로직(_plTokenMatchNormalized) 재사용 — 동작이 갈리지 않게.
  const q = _plGState.daySearch.trim();
  if (q) logs = logs.filter(l => _plTokenMatchNormalized(_plNormalizeSearch(l.searchText || ''), q));
  if (_plGState.dayOpenOnly) logs = logs.filter(_plLogOpen);
  if (_plGState.dayProgressSort) logs = _plSortByIncompleteProgress(logs);
  return logs;
}
function _plGDayFilter(field, val) {
  if (field === 'project') _plGState.dayProject = val;
  if (field === 'type') _plGState.dayType = val;
  if (field === 'media') _plGState.dayMedia = val;
  if (field === 'writer') _plGState.dayWriter = val;
  _plGState.dayPage = 1;
  _plGRenderDaily();
}
function _plGDayToggleOpen() {
  _plGState.dayOpenOnly = !_plGState.dayOpenOnly;
  _plGState.dayPage = 1;
  _plGRenderDaily();
}
function _plGDayToggleProgressSort() {
  _plGState.dayProgressSort = !_plGState.dayProgressSort;
  _plGState.dayPage = 1;
  _plGRenderDaily();
}
// 검색창은 표 본문만 다시 그린다 — 카드 전체를 innerHTML로 갈면 입력창이 새로 만들어져 한글 조합이 끊긴다.
// 타이핑마다 결과 행 수가 바뀌어 표가 줄면 페이지 높이가 줄면서 브라우저가 스크롤을 끌어올려 화면이
// 출렁인다 — 검색 중엔 표 영역이 지금까지 가장 컸던 높이 밑으로 줄지 않게 붙잡고, 검색어를 비우면 푼다.
function _plGDaySearchInput(val) {
  _plGState.daySearch = val;
  _plGState.dayPage = 1;
  const wrap = document.getElementById('pl-g-day-tbody')?.closest('.table-wrap');
  if (wrap) wrap.style.minHeight = val.trim() ? Math.max(wrap.offsetHeight, parseFloat(wrap.style.minHeight) || 0) + 'px' : '';
  _plGRenderDailyBody();
}
function _plGDayGoPage(p) { _plGState.dayPage = p; _plGRenderDaily(); }
function _plGDayPaginationHtml(total, page, totalPages) {
  const start = total === 0 ? 0 : (page - 1) * PL_G_DAY_PAGE_SIZE + 1;
  const end = Math.min(page * PL_G_DAY_PAGE_SIZE, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, '_plGDayGoPage')}</div>`;
}

function _plGRenderDaily() {
  const el = document.getElementById('pl-g-daily');
  if (!el) return;
  const allLogs = PL_LOGS.filter(l => l.seller === _plGCompany);
  const projects = [...new Set(allLogs.map(l => l.content || '브랜드 미지정'))];
  const medias = [...new Set(allLogs.map(l => l.media).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const writers = [...new Set(allLogs.map(l => l.writer).filter(w => w && !_isSystemUserName(w)))].sort((a, b) => a.localeCompare(b, 'ko'));

  el.innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">③ 일간 기록</span>
        <span class="table-count" id="pl-g-day-count"></span>
        <div class="combo-wrap" style="width:160px;">
          <input type="text" class="f-search" id="pl-g-day-search" placeholder="검색어" style="width:160px;padding-right:22px;" value="${_escHtml(_plGState.daySearch)}" oninput="_plGDaySearchInput(this.value)">
          <span class="combo-clear" onmousedown="event.preventDefault();_clearSearchInput('pl-g-day-search', () => _plGDaySearchInput(''))">✕</span>
        </div>
        <select class="f-sel" onchange="_plGDayFilter('project',this.value)">
          <option value="">프로젝트 전체</option>${projects.map(p => `<option value="${_escHtml(p)}" ${_plGState.dayProject === p ? 'selected' : ''}>${_escHtml(p)}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plGDayFilter('type',this.value)">
          <option value="">유형 전체</option>${PL_LOG_TYPES.map(t => `<option value="${t}" ${_plGState.dayType === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plGDayFilter('media',this.value)">
          <option value="">매체 전체</option>${medias.map(m => `<option value="${_escHtml(m)}" ${_plGState.dayMedia === m ? 'selected' : ''}>${_escHtml(m)}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plGDayFilter('writer',this.value)">
          <option value="">작성자 전체</option>${writers.map(w => `<option value="${_escHtml(w)}" ${_plGState.dayWriter === w ? 'selected' : ''}>${_escHtml(w)}</option>`).join('')}
        </select>
        <button class="btn btn-outline btn-sm${_plGState.dayOpenOnly ? ' pl-toggle-on' : ''}" onclick="_plGDayToggleOpen()">🔴 진행중</button>
        <button class="btn btn-outline btn-sm${_plGState.dayProgressSort ? ' pl-toggle-on' : ''}" onclick="_plGDayToggleProgressSort()" data-tooltip="이어쓰기로 이미 이어진 옛 기록은 제외하고, 진짜 미완료인 것만 진척률 낮은 순으로 맨 위에 모읍니다">📊 미완료 낮은순</button>
        <button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="_plGExpandAll(true)">전체 펼침</button>
        <button class="btn btn-ghost btn-sm" onclick="_plGExpandAll(false)">요약만</button>
      </div>
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
        <thead><tr>
          <th style="width:22px;"></th><th style="width:78px;">작성일</th><th style="width:60px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr></thead>
        <tbody id="pl-g-day-tbody"></tbody>
      </table></div>
      <div class="pagination" id="pl-g-day-pagination" style="justify-content:flex-end;gap:12px;"></div>
    </div>`;
  _plGRenderDailyBody();
}

// 건수·표 본문·페이지네이션만 갱신 — 헤더(필터·검색창)는 그대로 둔다.
function _plGRenderDailyBody() {
  const { list: filtered, info: chainInfo } = _plApplyChainCollapse(_plGDailyFiltered(_plGCompany));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PL_G_DAY_PAGE_SIZE));
  _plGState.dayPage = Math.min(Math.max(1, _plGState.dayPage), totalPages);
  const pageItems = filtered.slice((_plGState.dayPage - 1) * PL_G_DAY_PAGE_SIZE, _plGState.dayPage * PL_G_DAY_PAGE_SIZE);
  const q = _plGState.daySearch.trim();
  const emptyMsg = q ? '조건에 맞는 기록이 없습니다.' : '기록이 없습니다.';
  const cntEl = document.getElementById('pl-g-day-count');
  if (cntEl) cntEl.innerHTML = `전체 <b>${filtered.length}</b>건`;
  const tbody = document.getElementById('pl-g-day-tbody');
  if (tbody) tbody.innerHTML = pageItems.length ? pageItems.map(l => _plRenderLogRowNew(l, q, 'gdaily', { chainHtml: _plLatestChainBadgeHtml(l, chainInfo.get(l.id)) })).join('') : `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);">${emptyMsg}</td></tr>`;
  const pagEl = document.getElementById('pl-g-day-pagination');
  if (pagEl) pagEl.innerHTML = _plGDayPaginationHtml(filtered.length, _plGState.dayPage, totalPages);
}

function _plWriteFromAdvertiser(company) {
  plOpenWrite({ scope: 'advertiser', seller: company, content: null, campaignId: null, media: null, product: null });
}

function _plRenderAdvertiserDetail(content, company) {
  if (_plGCompany !== company) {
    _plGCompany = company;
    _plGState = { year: String(new Date().getFullYear()), month: _plCurrentYm(), dayProject: '', dayType: '', dayMedia: '', dayWriter: '', daySearch: '', dayOpenOnly: false, dayProgressSort: false, dayPage: 1, monthPage: 1, campView: false };
  }
  const seller = SELLER_DATA.find(s => s.company === company);
  content.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <button class="btn btn-ghost btn-sm" onclick="plBackToAdvertiserList()">← 광고주 목록</button>
      ${_plCameFromKpi ? `<button class="btn btn-ghost btn-sm" onclick="_plBackToKpi()">← KPI로 돌아가기</button>` : ''}
      <span style="font-size:16px;font-weight:800;">${_escHtml(company)}</span>
      ${seller ? `<span class="tag">${_escHtml(seller.type || '')}</span>` : ''}
      <button class="btn btn-outline btn-sm" id="pl-g-camp-toggle" onclick="_plGToggleCampView()">📋 캠페인 보기</button>
      <select class="f-sel" id="pl-g-year" style="margin-left:auto;" onchange="_plGYearChange(this.value)">${_plGYearOptions()}</select>
      <button class="btn btn-primary btn-sm" onclick="_plWriteFromAdvertiser('${_escHtml(company)}')">+ 일지 작성</button>
    </div>
    <div id="pl-g-main">
      <div id="pl-g-annual"></div>
      <div id="pl-g-monthly" style="margin-top:16px;"></div>
      <div id="pl-g-daily" style="margin-top:16px;"></div>
    </div>
    <div id="pl-g-camp" style="display:none;"></div>
  `;
  _plGRenderAnnual();
  _plGRenderMonthly();
  _plGRenderDaily();
  _plGApplyCampViewState();
}

// ─ 광고주 상세 안의 "캠페인 보기" — ①②③(연간·월간·일간)과 ④캠페인 화면을 완전히 갈아끼운다 (탭 아님) ─
let _plGCampState = { page: 1 };

function _plGToggleCampView() {
  _plGState.campView = !_plGState.campView;
  _plGApplyCampViewState();
}

function _plGApplyCampViewState() {
  const mainEl = document.getElementById('pl-g-main');
  const campEl = document.getElementById('pl-g-camp');
  const toggleBtn = document.getElementById('pl-g-camp-toggle');
  if (!mainEl || !campEl) return;
  const on = !!_plGState.campView;
  mainEl.style.display = on ? 'none' : '';
  campEl.style.display = on ? '' : 'none';
  if (toggleBtn) toggleBtn.textContent = on ? '← 연간·월간·일간으로' : '📋 캠페인 보기';
  if (!on) return;
  if (campEl.dataset.built !== '1') {
    _plGBuildCampSkeleton(campEl, _plGCompany);
    campEl.dataset.built = '1';
  }
  _plGRenderCampRows(_plGCompany);
}

function _plGCampBrandOptionsHtml(company) {
  const brands = [...new Set(DATA.filter(c => (c.seller || c.adv || '') === company && c.content).map(c => c.content))].sort();
  return brands.map(b => `<option value="${_escHtml(b)}">${_escHtml(b)}</option>`).join('');
}
function _plGCampMediaOptionsHtml(company) {
  const medias = [...new Set(DATA.filter(c => (c.seller || c.adv || '') === company && c.media).map(c => c.media))].sort();
  return medias.map(m => `<option value="${_escHtml(m)}">${_escHtml(m)}</option>`).join('');
}
function _plGCampProductOptionsHtml(company) {
  const prods = [...new Set(DATA.filter(c => (c.seller || c.adv || '') === company && c.product).map(c => c.product))].sort();
  return prods.map(p => `<option value="${_escHtml(p)}">${_escHtml(p)}</option>`).join('');
}
function _plGCampOpsOptionsHtml(company) {
  const opsNames = [...new Set(DATA.filter(c => (c.seller || c.adv || '') === company && c.ops).map(c => c.ops))].sort((a, b) => a.localeCompare(b, 'ko'));
  return opsNames.map(o => `<option value="${_escHtml(o)}">${_escHtml(o)}</option>`).join('');
}

function _plGBuildCampSkeleton(campEl, company) {
  const companyAttr = _escHtml(company);
  campEl.innerHTML = `
    <div class="filter-bar" style="margin-bottom:12px;overflow:visible;">
      <select class="f-sel" id="pl-gcamp-brand" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">브랜드 전체</option>${_plGCampBrandOptionsHtml(company)}</select>
      <select class="f-sel" id="pl-gcamp-media" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">매체 전체</option>${_plGCampMediaOptionsHtml(company)}</select>
      <select class="f-sel" id="pl-gcamp-product" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">상품 전체</option>${_plGCampProductOptionsHtml(company)}</select>
      <select class="f-sel" id="pl-gcamp-status" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">상태 전체</option>${_plStatusOptionsHtml()}</select>
      <select class="f-sel" id="pl-gcamp-record" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">기록 전체</option><option value="has">기록있음</option><option value="none">기록없음</option></select>
      <select class="f-sel" id="pl-gcamp-org" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">본부/팀 전체</option>${_buildOrgSelectHTML()}</select>
      <select class="f-sel" id="pl-gcamp-ops" onchange="_plGCampState.page=1;_plGRenderCampRows('${companyAttr}');"><option value="">담당자 전체</option>${_plGCampOpsOptionsHtml(company)}</select>
      <select class="f-sel" id="pl-gcamp-sort" style="margin-left:auto;" onchange="_plGRenderCampRows('${companyAttr}');"><option value="recent">정렬: 최근 기록순</option><option value="date">정렬: 발송일순</option></select>
    </div>
    <div class="table-card">
      <div class="table-header"><span class="card-title">캠페인</span><span class="table-count" id="pl-gcamp-count"></span></div>
      <div class="table-wrap"><table style="width:100%;">
        <thead><tr>
          <th style="width:90px;">캠페인ID</th><th style="width:90px;">브랜드</th><th style="width:80px;">매체</th><th style="width:60px;">상품</th>
          <th style="width:70px;">발송일</th><th style="width:90px;">상태</th><th style="width:70px;">담당자</th><th style="width:76px;"></th><th style="width:76px;"></th>
        </tr></thead>
        <tbody id="pl-gcamp-tbody"></tbody>
      </table></div>
      <div class="pagination" id="pl-gcamp-pagination" style="justify-content:flex-end;gap:12px;"></div>
    </div>
  `;
}

function _plGCampFiltered(company) {
  const brand = document.getElementById('pl-gcamp-brand')?.value || '';
  const media = document.getElementById('pl-gcamp-media')?.value || '';
  const product = document.getElementById('pl-gcamp-product')?.value || '';
  const status = document.getElementById('pl-gcamp-status')?.value || '';
  const record = document.getElementById('pl-gcamp-record')?.value || '';
  const ops = document.getElementById('pl-gcamp-ops')?.value || '';
  const { bonbu, team } = _parseOrgFilter(document.getElementById('pl-gcamp-org')?.value || '');
  let list = DATA.filter(c => {
    if (c.status === '삭제') return false;
    if ((c.seller || c.adv || '') !== company) return false;
    if (brand && (c.content || '') !== brand) return false;
    if (media && c.media !== media) return false;
    if (product && c.product !== product) return false;
    if (status && c.status !== status) return false;
    if (ops && c.ops !== ops) return false;
    if (bonbu || team) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    if (record) {
      const cnt = _plCampaignLogsAll(c.id).length;
      if (record === 'has' && cnt === 0) return false;
      if (record === 'none' && cnt > 0) return false;
    }
    return true;
  });
  const sortSel = document.getElementById('pl-gcamp-sort')?.value || 'recent';
  list = list.slice().sort((a, b) => {
    if (sortSel === 'date') return (b.date || '').localeCompare(a.date || '');
    const la = _plCampaignLogsAll(a.id).reduce((m, l) => (!m || (l.logDate || '') > m) ? l.logDate : m, '');
    const lb = _plCampaignLogsAll(b.id).reduce((m, l) => (!m || (l.logDate || '') > m) ? l.logDate : m, '');
    return (lb || '').localeCompare(la || '');
  });
  return list;
}

function _plGCampRow(c) {
  const logs = _plCampaignLogsAll(c.id);
  const statusColor = (typeof STATUS_COLORS !== 'undefined' ? STATUS_COLORS[c.status] : null) || '#999';
  const dateShort = (c.date || '').slice(2, 10).replace(/-/g, '.');
  const idx = DATA.indexOf(c);
  return `<tr>
    <td class="f-mono td-num">${_escHtml(c.id)}</td>
    <td>${c.content ? `<span class="tag pl-brand">${_escHtml(c.content)}</span>` : '<span class="tag pl-muted">브랜드 미지정</span>'}</td>
    <td class="td-dim">${_escHtml(c.media || '—')}</td>
    <td class="td-dim">${_escHtml(c.product || '—')}</td>
    <td class="f-mono td-num">${dateShort}</td>
    <td><span class="badge" style="background:${statusColor}22;color:${statusColor};">${_escHtml(c.status || '—')}</span></td>
    <td class="td-dim">${_escHtml(c.ops || '—')}</td>
    <td><button class="btn btn-outline btn-sm" onclick="openCalPreview(${idx})">🔍 간략보기</button></td>
    <td><button class="btn btn-outline btn-sm" onclick="plOpenCampaignLogs('${_escHtml(c.id)}')">✎ 일지${logs.length ? ` (${logs.length})` : ''}</button></td>
  </tr>`;
}

function _plGCampGoPage(p) { _plGCampState.page = p; _plGRenderCampRows(_plGCompany); }

function _plGCampPaginationHtml(total, page, totalPages) {
  const start = total === 0 ? 0 : (page - 1) * PL_CAMP_PAGE_SIZE + 1;
  const end = Math.min(page * PL_CAMP_PAGE_SIZE, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, '_plGCampGoPage')}</div>`;
}

function _plGRenderCampRows(company) {
  const filtered = _plGCampFiltered(company);
  const countEl = document.getElementById('pl-gcamp-count');
  const totalAll = DATA.filter(c => c.status !== '삭제' && (c.seller || c.adv || '') === company).length;
  if (countEl) countEl.innerHTML = `검색 <b>${filtered.length}</b>건 · 전체 <b>${totalAll}</b>개`;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PL_CAMP_PAGE_SIZE));
  _plGCampState.page = Math.min(Math.max(1, _plGCampState.page), totalPages);
  const pageItems = filtered.slice((_plGCampState.page - 1) * PL_CAMP_PAGE_SIZE, _plGCampState.page * PL_CAMP_PAGE_SIZE);
  const tbody = document.getElementById('pl-gcamp-tbody');
  if (tbody) tbody.innerHTML = pageItems.length ? pageItems.map(_plGCampRow).join('') : `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3);">조건에 맞는 캠페인이 없습니다.</td></tr>`;
  const pagEl = document.getElementById('pl-gcamp-pagination');
  if (pagEl) pagEl.innerHTML = _plGCampPaginationHtml(filtered.length, _plGCampState.page, totalPages);
}

// ══════════════════════════════════════════════════════════
// H. 캠페인 목록 (신규 — 목업 없음)
// ══════════════════════════════════════════════════════════

let _plCampTabState = { page: 1 };
const PL_CAMP_PAGE_SIZE = 20;

function _plProductOptionsHtml() {
  const prods = [...new Set(DATA.map(c => c.product).filter(Boolean))].sort();
  return prods.map(p => `<option value="${_escHtml(p)}">${_escHtml(p)}</option>`).join('');
}
function _plStatusOptionsHtml() {
  return Object.keys(typeof STATUS_COLORS !== 'undefined' ? STATUS_COLORS : {}).map(s => `<option value="${_escHtml(s)}">${_escHtml(s)}</option>`).join('');
}

function _plCampFiltered() {
  const q = document.getElementById('pl-camp-search')?.value || '';
  const seller = document.getElementById('pl-camp-seller')?.value.trim() || '';
  const media = document.getElementById('pl-camp-media')?.value.trim() || '';
  const product = document.getElementById('pl-camp-product')?.value || '';
  const dFrom = document.getElementById('pl-camp-from')?.value || '';
  const dTo = document.getElementById('pl-camp-to')?.value || '';
  const status = document.getElementById('pl-camp-status')?.value || '';
  const record = document.getElementById('pl-camp-record')?.value || '';
  let list = DATA.filter(c => {
    if (c.status === '삭제') return false;
    const sellerName = c.seller || c.adv || '';
    if (q) {
      const hay = `${c.id} ${sellerName} ${c.content || ''} ${c.date || ''} ${c.media || ''} ${c.product || ''} ${_cName(c)}`;
      if (!_plTokenMatch(hay, q)) return false;
    }
    if (seller && sellerName !== seller) return false;
    if (media && c.media !== media) return false;
    if (product && c.product !== product) return false;
    if (dFrom && (c.date || '') < dFrom) return false;
    if (dTo && (c.date || '') > dTo) return false;
    if (status && c.status !== status) return false;
    if (record) {
      const cnt = _plCampaignLogsAll(c.id).length;
      if (record === 'has' && cnt === 0) return false;
      if (record === 'none' && cnt > 0) return false;
    }
    return true;
  });
  const sortSel = document.getElementById('pl-camp-sort')?.value || 'recent';
  list = list.slice().sort((a, b) => {
    if (sortSel === 'date') return (b.date || '').localeCompare(a.date || '');
    const la = _plCampaignLogsAll(a.id).reduce((m, l) => (!m || (l.logDate || '') > m) ? l.logDate : m, '');
    const lb = _plCampaignLogsAll(b.id).reduce((m, l) => (!m || (l.logDate || '') > m) ? l.logDate : m, '');
    return (lb || '').localeCompare(la || '');
  });
  return list;
}

function _plRenderCampaignRow(c) {
  const sellerName = c.seller || c.adv || '—';
  const logs = _plCampaignLogsAll(c.id);
  const lastLog = logs.reduce((m, l) => (!m || (l.logDate || '') > (m.logDate || '')) ? l : m, null);
  const statusColor = (typeof STATUS_COLORS !== 'undefined' ? STATUS_COLORS[c.status] : null) || '#999';
  const dateShort = (c.date || '').slice(2, 10).replace(/-/g, '.');
  return `<tr style="cursor:pointer;" onclick="plOpenCampaignLogs('${c.id}')">
    <td class="f-mono td-num">${_escHtml(c.id)}</td>
    <td class="td-bold">${_escHtml(sellerName)}</td>
    <td>${c.content ? `<span class="tag pl-brand">${_escHtml(c.content)}</span>` : '<span class="tag pl-muted">브랜드 미지정</span>'}</td>
    <td class="td-dim">${_escHtml(c.media || '—')}</td>
    <td class="td-dim">${_escHtml(c.product || '—')}</td>
    <td class="f-mono td-num">${dateShort}</td>
    <td><span class="badge" style="background:${statusColor}22;color:${statusColor};">${_escHtml(c.status || '—')}</span></td>
    <td class="td-num td-r">${logs.length || '—'}</td>
    <td class="${lastLog ? 'f-mono td-num' : 'td-dim'}">${lastLog ? _escHtml(lastLog.logDate.slice(2).replace(/-/g, '.')) : '—'}</td>
  </tr>`;
}

function _plBuildCampaignTabSkeleton(content) {
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:12px;overflow:visible;">
      <input type="text" class="f-search" id="pl-camp-search" placeholder="캠페인ID·광고주·브랜드·매체" style="width:190px;" oninput="_plCampTabState.page=1;_plRenderCampaignRows();">
      <div class="combo-wrap" style="width:110px;"><input type="text" class="f-search" id="pl-camp-seller" placeholder="🔍 광고주" style="width:110px;"><div class="combo-list" id="pl-camp-seller-list" style="display:none;"></div></div>
      <div class="combo-wrap" style="width:100px;"><input type="text" class="f-search" id="pl-camp-media" placeholder="🔍 매체" style="width:100px;"><div class="combo-list" id="pl-camp-media-list" style="display:none;"></div></div>
      <select class="f-sel" id="pl-camp-product" onchange="_plCampTabState.page=1;_plRenderCampaignRows();"><option value="">상품 전체</option>${_plProductOptionsHtml()}</select>
      <input type="date" max="9999-12-31" class="f-date" id="pl-camp-from" onchange="_plCampTabState.page=1;_plRenderCampaignRows();" onmousedown="event.preventDefault();this.focus();try{this.showPicker&&this.showPicker()}catch(e){console.error('[projectlog] showPicker 실패',e);}">
      <span class="form-hint">~</span>
      <input type="date" max="9999-12-31" class="f-date" id="pl-camp-to" onchange="_plCampTabState.page=1;_plRenderCampaignRows();" onmousedown="event.preventDefault();this.focus();try{this.showPicker&&this.showPicker()}catch(e){console.error('[projectlog] showPicker 실패',e);}">
      <select class="f-sel" id="pl-camp-status" onchange="_plCampTabState.page=1;_plRenderCampaignRows();"><option value="">상태 전체</option>${_plStatusOptionsHtml()}</select>
      <select class="f-sel" id="pl-camp-record" onchange="_plCampTabState.page=1;_plRenderCampaignRows();"><option value="">기록 전체</option><option value="has">기록있음</option><option value="none">기록없음</option></select>
      <select class="f-sel" id="pl-camp-sort" style="margin-left:auto;" onchange="_plRenderCampaignRows();"><option value="recent">정렬: 최근 기록순</option><option value="date">정렬: 발송일순</option></select>
    </div>
    <div class="table-card">
      <div class="table-header"><span class="card-title">캠페인</span><span class="table-count" id="pl-camp-count"></span></div>
      <div class="table-wrap"><table style="width:100%;">
        <thead><tr>
          <th style="width:90px;">캠페인ID</th><th style="width:110px;">광고주</th><th style="width:90px;">브랜드</th><th style="width:80px;">매체</th><th style="width:60px;">상품</th>
          <th style="width:70px;">발송일</th><th style="width:90px;">상태</th><th class="td-r" style="width:56px;">기록</th><th style="width:80px;">최근기록</th>
        </tr></thead>
        <tbody id="pl-camp-tbody"></tbody>
      </table></div>
      <div class="pagination" id="pl-camp-pagination" style="justify-content:flex-end;gap:12px;"></div>
    </div>
  `;
  const _plCampFilterChange = () => { _plCampTabState.page = 1; _plRenderCampaignRows(); };
  _plComboSetup('pl-camp-seller', 'pl-camp-seller-list', _plSellerNames, _plCampFilterChange);
  _plComboSetup('pl-camp-media', 'pl-camp-media-list', _plMediaNames, _plCampFilterChange);
}
function _plCampPaginationHtml(total, page, totalPages) {
  const start = total === 0 ? 0 : (page - 1) * PL_CAMP_PAGE_SIZE + 1;
  const end = Math.min(page * PL_CAMP_PAGE_SIZE, total);
  return `<span class="pg-info">${start}~${end} / ${total}건</span><div class="pg-btns">${_plPageBtnsHtml(page, totalPages, '_plCampGoPage')}</div>`;
}
function _plCampGoPage(p) { _plCampTabState.page = p; _plRenderCampaignRows(); }

function _plRenderCampaignRows() {
  const filtered = _plCampFiltered();
  const countEl = document.getElementById('pl-camp-count');
  if (countEl) countEl.innerHTML = `검색 <b>${filtered.length}</b>건 · 전체 <b>${DATA.filter(c => c.status !== '삭제').length}</b>개`;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PL_CAMP_PAGE_SIZE));
  _plCampTabState.page = Math.min(Math.max(1, _plCampTabState.page), totalPages);
  const pageItems = filtered.slice((_plCampTabState.page - 1) * PL_CAMP_PAGE_SIZE, _plCampTabState.page * PL_CAMP_PAGE_SIZE);
  const tbody = document.getElementById('pl-camp-tbody');
  if (tbody) tbody.innerHTML = pageItems.length ? pageItems.map(_plRenderCampaignRow).join('') : `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3);">조건에 맞는 캠페인이 없습니다.</td></tr>`;
  const pagEl = document.getElementById('pl-camp-pagination');
  if (pagEl) pagEl.innerHTML = _plCampPaginationHtml(filtered.length, _plCampTabState.page, totalPages);
}

function plRenderCampaignTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (content.dataset.plTab !== 'campaign') {
    _plBuildCampaignTabSkeleton(content);
    content.dataset.plTab = 'campaign';
  }
  // 이 탭은 "기록없음 캠페인 찾기"처럼 전체를 훑어보는 용도라 최근 구독 범위만으론 기록 개수가 부정확해짐 — 전체 구독 필요
  _plEnsureFullyLoaded();
  _plRenderCampaignRows();
}

// ══════════════════════════════════════════════════════════
// 매체 탭 — 매체 지식 (시스템 제약·매체 회신 라벨 자동 집계)
// 스펙 1단계 3-2절 "시스템 제약 · 매체 회신 라벨은 3단계 매체 지식 화면에
// 자동 집계된다"는 문장이 이 탭의 설계 근거.
// ══════════════════════════════════════════════════════════

function _plMediaLastLog(company) {
  return PL_LOGS.filter(l => _plLogHasMedia(l, company)).reduce((max, l) => (!max || (l.logDate || '') > (max.logDate || '')) ? l : max, null);
}
function _plMediaFiltered() {
  const q = document.getElementById('pl-med-search')?.value || '';
  const recFilter = document.getElementById('pl-med-record')?.value || '';
  let list = MEDIA_DATA.filter(m => !q || _plTokenMatch(m.company, q));
  if (recFilter) {
    list = list.filter(m => {
      const lastLog = _plMediaLastLog(m.company);
      const cnt = PL_LOGS.filter(l => _plLogHasMedia(l, m.company)).length;
      const days = lastLog ? (Date.now() - new Date(lastLog.logDate).getTime()) / 86400000 : Infinity;
      if (recFilter === 'recent7') return days <= 7;
      if (recFilter === 'over30') return days > 30;
      if (recFilter === 'none') return cnt === 0;
      return true;
    });
  }
  const sortSel = document.getElementById('pl-med-sort')?.value || 'recent';
  list = list.slice().sort((a, b) => {
    if (sortSel === 'name') return (a.company || '').localeCompare(b.company || '', 'ko');
    const la = _plMediaLastLog(a.company)?.logDate || '';
    const lb = _plMediaLastLog(b.company)?.logDate || '';
    return lb.localeCompare(la);
  });
  return list;
}
function _plMediaLabelCount(company, label) {
  let n = 0;
  PL_LOGS.filter(l => _plLogHasMedia(l, company)).forEach(l => (l.detail || []).forEach(d => {
    if (d.label === label && (d.text || '').trim()) n++;
  }));
  return n;
}
// 시스템제약은 하위기록 라벨이 아니라 로그 유형 자체라 상위(logType) 기준으로 센다 — 매체회신은 여전히 하위기록 라벨 기준.
function _plMediaConstraintCount(company) {
  return PL_LOGS.filter(l => _plLogHasMedia(l, company) && l.logType === '시스템제약').length;
}
function _plRenderMediaRow(m) {
  const camps = DATA.filter(c => c.media === m.company && c.status !== '삭제');
  const logs = PL_LOGS.filter(l => _plLogHasMedia(l, m.company));
  const constraintCnt = _plMediaConstraintCount(m.company);
  const replyCnt = _plMediaLabelCount(m.company, '매체 회신');
  const lastLog = _plMediaLastLog(m.company);
  const dotCls = _plAdvRecordDotClass(lastLog?.logDate);
  return `<tr style="cursor:pointer;" onclick="plOpenMediaDetail('${_escHtml(m.company)}')">
    <td><span class="pl-dot ${dotCls}"></span></td>
    <td class="td-bold"><span class="pl-click">${_escHtml(m.company)}</span></td>
    <td class="td-dim">${_escHtml(m.contact || '—')}</td>
    <td class="td-num td-r">${camps.length || '—'}</td>
    <td class="td-num td-r">${logs.length || '—'}</td>
    <td class="td-num td-r">${constraintCnt || '—'}</td>
    <td class="td-num td-r">${replyCnt || '—'}</td>
    <td class="${lastLog ? 'f-mono td-num' : 'td-dim'}">${lastLog ? _escHtml(lastLog.logDate.slice(2).replace(/-/g, '.')) : '없음'}</td>
  </tr>`;
}
function _plBuildMediaTabSkeleton(content) {
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:12px;">
      <input type="text" class="f-search" id="pl-med-search" placeholder="매체명" style="width:200px;" oninput="_plRenderMediaRows()">
      <select class="f-sel" id="pl-med-record" onchange="_plRenderMediaRows()">
        <option value="">기록 상태 전체</option><option value="recent7">최근 7일 내</option><option value="over30">30일 초과</option><option value="none">⚠ 기록 없음</option>
      </select>
      <select class="f-sel" id="pl-med-sort" style="margin-left:auto;" onchange="_plRenderMediaRows()"><option value="recent">정렬: 최근 기록순</option><option value="name">정렬: 이름순</option></select>
    </div>
    <div class="table-card">
      <div class="table-header"><span class="card-title">매체</span><span class="table-count" id="pl-med-count"></span></div>
      <div class="table-wrap"><table style="width:100%;">
        <thead><tr>
          <th style="width:26px;"></th><th>매체명</th><th style="width:110px;">담당자</th>
          <th class="td-r" style="width:60px;">캠페인</th><th class="td-r" style="width:56px;">기록</th>
          <th class="td-r" style="width:76px;">매체정보</th><th class="td-r" style="width:70px;">매체회신</th><th style="width:80px;">최근 기록</th>
        </tr></thead>
        <tbody id="pl-med-tbody"></tbody>
      </table></div>
    </div>
  `;
}
function _plRenderMediaRows() {
  const list = _plMediaFiltered();
  const countEl = document.getElementById('pl-med-count');
  if (countEl) countEl.innerHTML = `검색 <b>${list.length}</b>건 · 전체 <b>${MEDIA_DATA.length}</b>개`;
  const tbody = document.getElementById('pl-med-tbody');
  if (tbody) tbody.innerHTML = list.length ? list.map(_plRenderMediaRow).join('') : `<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text3);font-size:13px;">조건에 맞는 매체가 없습니다.</td></tr>`;
}

function plOpenMediaDetail(company) {
  PL_STATE.tab = 'media';
  PL_STATE.mediaDetailCompany = company;
  _plUpdateTabButtons();
  _plEnsureMediaLoaded(company); // 매체지식(시스템제약·매체회신)은 전체 이력을 봐야 해서 진입 시 별도 구독
  plRenderActiveTab();
  _plScrollContentTop();
  history.pushState({ screen: 'projectlog-detail', plTab: 'media' }, '', '#projectlog');
}
function plBackToMediaList() {
  PL_STATE.mediaDetailCompany = null;
  plRenderActiveTab();
  _plScrollContentTop();
}
function _plWriteFromMedia(company) {
  plOpenWrite({ scope: 'media', seller: null, content: null, campaignId: null, media: company, product: null });
}
// 시스템제약은 로그 유형 자체라 요약(summary)이 곧 내용 — _plMediaKnowledgeHtml(하위기록 라벨 기준)과는 별도 집계
function _plMediaConstraintHtml(company) {
  const items = PL_LOGS.filter(l => _plLogHasMedia(l, company) && l.logType === '시스템제약')
    .slice().sort((a, b) => (b.logDate || '').localeCompare(a.logDate || ''));
  if (!items.length) return '<div class="form-hint" style="padding:4px 0;">없음</div>';
  return items.map(l => {
    const ctxParts = [l.seller, l.content, l.campaignId].filter(Boolean);
    const ctx = ctxParts.length ? `<span class="form-hint"> — ${_escHtml(ctxParts.join(' / '))}</span>` : '';
    return `<div style="font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--border);">
      <span class="f-mono form-hint">${_escHtml((l.logDate || '').slice(2).replace(/-/g, '.'))}</span> ${_escHtml(l.summary || '')}${ctx}
    </div>`;
  }).join('');
}
let _plMCompany = null;
let _plMState = { seller: '', type: '', writer: '', page: 1 };
function _plMediaDetailFiltered(company) {
  let logs = PL_LOGS.filter(l => _plLogHasMedia(l, company));
  if (_plMState.seller) logs = logs.filter(l => l.seller === _plMState.seller);
  if (_plMState.type) logs = logs.filter(l => l.logType === _plMState.type);
  if (_plMState.writer) logs = logs.filter(l => l.writer === _plMState.writer);
  return logs.slice().sort((a, b) => (b.logDate || '').localeCompare(a.logDate || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}
function _plMDetailFilter(field, val) {
  if (field === 'seller') _plMState.seller = val;
  if (field === 'type') _plMState.type = val;
  if (field === 'writer') _plMState.writer = val;
  _plMState.page = 1;
  _plMRenderAllLogs();
}
function _plMGoPage(p) { _plMState.page = p; _plMRenderAllLogs(); }
function _plMRenderAllLogs() {
  const el = document.getElementById('pl-m-alllogs');
  if (!el) return;
  const company = _plMCompany;
  const allLogs = PL_LOGS.filter(l => _plLogHasMedia(l, company));
  const sellers = [...new Set(allLogs.map(l => l.seller).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const writers = [...new Set(allLogs.map(l => l.writer).filter(w => w && !_isSystemUserName(w)))].sort((a, b) => a.localeCompare(b, 'ko'));
  const { list: logs, info: chainInfo } = _plApplyChainCollapse(_plMediaDetailFiltered(company));
  const totalPages = Math.max(1, Math.ceil(logs.length / PL_PAGE_SIZE));
  _plMState.page = Math.min(Math.max(1, _plMState.page || 1), totalPages);
  const pageItems = logs.slice((_plMState.page - 1) * PL_PAGE_SIZE, _plMState.page * PL_PAGE_SIZE);
  el.innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <span class="card-title">전체 일지</span>
        <span class="table-count"><b>${logs.length}</b>건</span>
        <select class="f-sel" onchange="_plMDetailFilter('seller',this.value)">
          <option value="">광고주 전체</option>${sellers.map(s => `<option value="${_escHtml(s)}" ${_plMState.seller === s ? 'selected' : ''}>${_escHtml(s)}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plMDetailFilter('type',this.value)">
          <option value="">유형 전체</option>${PL_LOG_TYPES.map(t => `<option value="${t}" ${_plMState.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
        <select class="f-sel" onchange="_plMDetailFilter('writer',this.value)">
          <option value="">작성자 전체</option>${writers.map(w => `<option value="${_escHtml(w)}" ${_plMState.writer === w ? 'selected' : ''}>${_escHtml(w)}</option>`).join('')}
        </select>
      </div>
      <div class="table-wrap"><table class="pl-lgt pl-lgt-new" style="width:100%;">
        <thead><tr>
          <th style="width:22px;"></th><th style="width:78px;">작성일</th><th style="width:60px;">유형</th>
          <th>내용</th><th style="width:120px;">진척률</th><th style="width:120px;">작성자</th>
        </tr></thead>
        <tbody>${pageItems.length ? pageItems.map(l => _plRenderLogRowNew(l, '', 'mediadaily', { chainHtml: _plLatestChainBadgeHtml(l, chainInfo.get(l.id)) })).join('') : `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3);">기록이 없습니다.</td></tr>`}</tbody>
      </table></div>
      <div class="pagination" id="pl-m-pagination" style="justify-content:flex-end;gap:12px;">${_plPaginationHtml(logs.length, _plMState.page, totalPages, '_plMGoPage', PL_PAGE_SIZE)}</div>
    </div>`;
}
function _plRenderMediaDetail(content, company) {
  if (_plMCompany !== company) { _plMCompany = company; _plMState = { seller: '', type: '', writer: '', page: 1 }; }
  const m = MEDIA_DATA.find(x => x.company === company);
  content.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <button class="btn btn-ghost btn-sm" onclick="plBackToMediaList()">← 매체 목록</button>
      <span style="font-size:16px;font-weight:800;">${_escHtml(company)}</span>
      ${m?.contact ? `<span class="form-hint">담당 ${_escHtml(m.contact)}${m.tel ? ' · ' + _escHtml(m.tel) : ''}</span>` : ''}
      <button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="_plWriteFromMedia('${_escHtml(company)}')">+ 일지 작성</button>
    </div>
    <div class="table-card" style="margin-bottom:14px;">
      <div class="table-header"><span class="card-title">⚠ 매체정보</span><span class="form-hint">일지 작성 시 이 매체를 지정하고, 유형을 <b>매체정보</b>로 선택하면 여기 모입니다.</span></div>
      <div class="card-body" style="padding:10px 18px;">
        ${_plMediaConstraintHtml(company)}
      </div>
    </div>
    <div id="pl-m-alllogs"></div>
  `;
  _plMRenderAllLogs();
}
function plRenderMediaTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (PL_STATE.mediaDetailCompany) {
    content.dataset.plTab = 'media-detail';
    _plRenderMediaDetail(content, PL_STATE.mediaDetailCompany);
    return;
  }
  if (content.dataset.plTab !== 'media') {
    _plBuildMediaTabSkeleton(content);
    content.dataset.plTab = 'media';
  }
  _plRenderMediaRows();
}

// ══════════════════════════════════════════════════════════
// 일자별 탭 — 하루치 로그를 작성자 → 대상(블록) 단위로 묶어
// 원래 일일업무보고 형식(목업 E)처럼 보여주는 뷰
// ══════════════════════════════════════════════════════════

let _plDateTabDate = _plTodayStr();

function _plDateBlockLabel(b) {
  if (b.scope === 'campaign') {
    const c = DATA.find(x => x.id === b.campaignId);
    const mediaProduct = c ? `${_escHtml(c.media || '')} ${_escHtml(c.product || '')}` : '';
    const campIdx = DATA.findIndex(d => d.id === b.campaignId);
    const campIdTag = campIdx >= 0
      ? `<span class="pl-click f-mono" style="font-weight:600;" onclick="event.stopPropagation();openCalPreview(${campIdx})">(${_escHtml(b.campaignId || '')})</span>`
      : `<span style="font-weight:600;">(${_escHtml(b.campaignId || '')})</span>`;
    return `${_escHtml(b.seller || '')} &gt; ${_escHtml(b.content || '브랜드 미지정')} &gt; ${mediaProduct}${mediaProduct ? ' ' : ''}${campIdTag}`;
  }
  if (b.scope === 'media') return `<span class="tag pl-scope-media">매체</span> ${_escHtml(b.media || '')}`;
  if (b.scope === 'internal') return `<span class="tag pl-inner">내부</span> ${_escHtml(b.seller || '')}${b.content ? ' &gt; ' + _escHtml(b.content) : ''}`;
  if (b.scope === 'project') return `${_escHtml(b.seller || '')} &gt; ${_escHtml(b.content || '')}`;
  return `${_escHtml(b.seller || '')} <span class="form-hint">(광고주 전반)</span>`;
}
// "일지" 탭 테이블 행과 동일한 상호작용으로 통일 — 클릭하면 펼쳐지고, 펼친 내용(_plDetailBoxHtml)에
// 링크·댓글·수정 버튼이 다 들어있다. 링크/댓글 아이콘은 "몇 개 있는지" 힌트만 주고(탭 테이블 행과 동일하게
// 클릭 불가), 이미지만 라이트박스로 바로 열리는 지름길을 유지한다(탭 테이블 행의 🖼️와 동일한 예외).
function _plDateItemHtml(l, hideMediaTag) {
  // 인라인 수정 중인 항목은 원본 요약 줄(더미)을 아예 그리지 않는다 — 수정 폼 자체에 이미 같은
  // 내용이 입력값으로 남아있어서, 위에 원본을 또 보여주면 같은 정보가 두 번 겹쳐 보이기만 함.
  if (_plInlineEditId === l.id) {
    return `<div style="padding:4px 0;">${_plDateInlineEditHtml()}</div>`;
  }
  const isOpen = _plExpanded.has(l.id);
  const arrow = isOpen ? '▾' : '▸';
  const starHtml = l.important ? '<span class="pl-star" style="vertical-align:middle;">★</span> ' : '';
  const progText = l.progress != null ? ` <span class="form-hint" style="vertical-align:middle;">(${l.progress}%)</span>` : '';
  // 매체는 항목(item) 단위로 선택되는 값이지만, 카드 안에서 이미 매체별 소그룹 헤더로 보여주고 있으면
  // (hideMediaTag) 항목마다 또 반복해서 보여줄 필요가 없어 생략한다. scope='media'는 카드 제목이 매체명 자체라 생략.
  // 직접 입력한 매체가 없으면 참조 캠페인들의 매체로 판단해서 채운다 — 일지 view 표(_plRefCampMediaCellHtml)와
  // 동일한 판단 로직(_plResolveRefMedia)을 공유.
  let mediaHtml = '';
  if (l.scope !== 'media' && !hideMediaTag) {
    if (l.media) {
      mediaHtml = `<span class="tag pl-media" style="margin-right:4px;vertical-align:middle;">${_escHtml(l.media)}</span>`;
    } else {
      const r = _plResolveRefMedia(l);
      if (r) mediaHtml = `<span class="tag pl-media" style="margin-right:4px;vertical-align:middle;" data-tooltip="${_escHtml(r.tooltip)}">${_escHtml(r.name)}</span>`;
    }
  }
  const subHtml = (l.detail || []).filter(d => (d.text || '').trim()).map(d =>
    // 본문이 여러 줄일 때 2번째 줄부터도 "ㄴ+라벨" 뒤(1번째 줄 시작 위치)에서 이어지도록 flex로 분리.
    `<div style="padding-left:20px;font-size:12px;color:var(--text2);display:flex;gap:4px;">
      <span style="flex-shrink:0;">ㄴ${d.label ? ` <b>${_escHtml(d.label)}</b>` : ''}</span>
      <span style="white-space:pre-line;">${_escHtml(d.text)}</span>
    </div>`
  ).join('') + _plQuickAddTailHtml(l.id, 'date');
  if (l.hasImages && l.imageCount == null) _plEnsureImageCountBadge(l.id);
  const attachIconsHtml = (l.hasImages ? `<span id="pl-imgcnt-${l.id}" style="cursor:zoom-in;font-size:11px;margin-left:4px;vertical-align:middle;" onclick="event.stopPropagation();_plOpenLogImages('${l.id}')" title="첨부 이미지 — 클릭하여 보기">🖼️${l.imageCount || ''}</span>` : '')
    + ((l.links && l.links.length) ? `<span style="font-size:11px;margin-left:4px;vertical-align:middle;" title="링크 ${l.links.length}개">🔗${l.links.length}</span>` : '')
    + ((l.attachPath || l.attachName) ? `<span style="font-size:11px;margin-left:4px;vertical-align:middle;" title="첨부 경로: ${_escHtml(l.attachPath || l.attachName || '')}">📁</span>` : '')
    + `<span id="pl-cmt-badge-${l.id}" style="vertical-align:middle;">${_plCommentBadgeHtml(l.id)}</span>`;
  return `<div style="padding:4px 0;">
    <div style="display:flex;align-items:flex-start;gap:4px;cursor:pointer;" onclick="_plToggleRowGuarded(event,'${l.id}','date')">
      <span style="flex-shrink:0;font-size:10px;color:var(--text3);width:12px;">${arrow}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;display:flex;align-items:flex-start;gap:8px;">
          <span style="flex:1;min-width:0;">${starHtml}<span class="badge pl-lg-${l.logType}" style="margin-right:4px;vertical-align:middle;">${_escHtml(_plTypeLabel(l.logType))}</span>${mediaHtml}${_escHtml(l.summary || '')}${_plContinueChainBadgeHtml(l)}${progText}${attachIconsHtml}</span>
          <span style="flex-shrink:0;font-size:11.5px;color:var(--text2);">${_escHtml(l.writer || '—')}</span>
        </div>
        ${subHtml}
      </div>
    </div>
    ${isOpen ? `<div style="padding-left:16px;">${_plDetailBoxHtml(l, '', true)}</div>` : ''}
  </div>`;
}
let _plDateOrgFilter = '';
// 일지 탭과 동일한 다중 선택(칩) 작성자 필터 — localStorage에 남기지 않아 새로고침·메뉴 재진입 시
// 리셋된다(plInit에서도 매번 비움, 아래 참고).
let _plDateWriterFilters = [];

function _plDateFilteredLogs(dateStr) {
  let logs = PL_LOGS.filter(l => l.logDate === dateStr);
  // "일지" 탭 검색창(pl-search)과 완전히 같은 매칭 로직(_plTokenMatchNormalized) 재사용 — 동작이 갈리지 않게.
  const q = document.getElementById('pl-date-search')?.value || '';
  if (q.trim()) logs = logs.filter(l => _plTokenMatchNormalized(_plNormalizeSearch(l.searchText || ''), q));
  if (_plDateWriterFilters.length) logs = logs.filter(l => _plDateWriterFilters.includes(l.writer));
  const { bonbu, team } = _parseOrgFilter(_plDateOrgFilter);
  if (bonbu || team) {
    logs = logs.filter(l => {
      const u = USERS.find(u => u.name === l.writer);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
      return true;
    });
  }
  return logs;
}
function _plDateRenderWriterChips() {
  const el = document.getElementById('pl-date-writer-chips');
  if (!el) return;
  el.innerHTML = _plDateWriterFilters.map(name =>
    `<span class="tag">${_escHtml(name)}<span class="pl-x" style="display:inline;margin-left:2px;" onclick="_plDateWriterRemove('${_escHtml(name)}')">✕</span></span>`
  ).join('');
}
function _plDateWriterSearchInput(inputEl) {
  const list = document.getElementById('pl-date-writer-list');
  if (!list) return;
  const already = new Set(_plDateWriterFilters);
  const q = (inputEl.value || '').trim().toLowerCase();
  const matched = _plWriterNames().filter(u => !already.has(u.name) && (!q || u.name.toLowerCase().includes(q)));
  _plComboNavIndex['pl-date-writer-list'] = -1;
  if (!matched.length) { list.style.display = 'none'; list.innerHTML = ''; return; }
  list.innerHTML = matched.map(u => `<div class="combo-item" onmousedown="_plDateWriterPick('${_escHtml(u.name)}')">${_escHtml(u.name)}${u.isActive === false ? ' <span style="color:var(--text3);">(퇴사자)</span>' : ''}</div>`).join('');
  list.style.display = 'block';
  _plFloatCombo(inputEl, list);
}
function _plDateWriterPick(name) {
  if (!_plDateWriterFilters.includes(name)) _plDateWriterFilters.push(name);
  const input = document.getElementById('pl-date-writer');
  if (input) input.value = '';
  const list = document.getElementById('pl-date-writer-list');
  if (list) list.style.display = 'none';
  _plDateRenderWriterChips();
  _plRenderDateBody();
}
function _plDateWriterRemove(name) {
  _plDateWriterFilters = _plDateWriterFilters.filter(n => n !== name);
  _plDateRenderWriterChips();
  _plRenderDateBody();
}
function _plDateResetFilter() {
  _plDateOrgFilter = '';
  _plDateWriterFilters = [];
  const orgEl = document.getElementById('pl-date-org');
  if (orgEl) orgEl.value = '';
  const searchEl = document.getElementById('pl-date-search');
  if (searchEl) searchEl.value = '';
  _plDateRenderWriterChips();
  _plRenderDateBody();
}
function _plDateOrgChange(v) {
  _plDateOrgFilter = v;
  _plRenderDateBody();
}
// 카드 = 대분류(광고주/프로젝트/캠페인/매체/내부) 하나. 매체는 카드를 쪼개는 기준이 아니라 카드 안의
// 소그룹 기준으로 내려서, 같은 프로젝트를 여러 매체로 동시에 진행 중이어도(혹은 같은 본부 여러 명이
// 같은 프로젝트를 나눠 맡아도) 카드 하나에 모인다. 작성자는 항목 줄 오른쪽 끝에 표시(2026-10-23, 사용자 요청 —
// 예전엔 이 화면에 안 보이고 수정 모달에서만 확인).
function _plDateGroupedData(dateStr) {
  const logs = _plDateFilteredLogs(dateStr);
  // PL_LOGS 자체는 최신순(createdAt 내림차순)이라, 그 순서 그대로 묶으면 "가장 나중에 쓴 게 위로" 온다.
  // 일자별 뷰는 그날 하루를 시간순으로 읽는 일지라, 미리 오름차순으로 뒤집어야 카드·매체 소그룹 둘 다
  // "먼저 등장한 게 위, 늦게 쓴 게 아래"로 나온다(나머지 화면은 PL_LOGS의 원래 내림차순을 그대로 씀).
  const logsAsc = logs.slice().sort((x, y) => (x.createdAt || '').localeCompare(y.createdAt || ''));
  const byBlock = new Map();
  logsAsc.forEach(l => {
    // advertiser/project/campaign은 전부 "같은 프로젝트"라는 상위 정체성 하나로 합친다(campaignId는
    // 카드 키에서 뺌) — 프로젝트 전반 로그와 그 프로젝트의 여러 캠페인 로그가 예전엔 캠페인마다 카드가
    // 따로 떨어져서 같은 프로젝트명이 반복됐는데, 이제 카드 하나 안에서 캠페인별 소그룹으로만 나뉜다.
    // scope='media'는 seller/content가 항상 비어있어서(매체 자체가 대상) media를 키에 넣어야 서로 다른
    // 매체가 한 카드로 뭉치지 않는다.
    const family = (l.scope === 'advertiser' || l.scope === 'project' || l.scope === 'campaign') ? 'proj' : l.scope;
    const key = `${family}::${l.seller || ''}::${l.content || ''}::${family === 'media' ? (l.media || '') : ''}`;
    if (!byBlock.has(key)) byBlock.set(key, { family, seller: l.seller, content: l.content, media: l.media, byGroup: new Map() });
    const block = byBlock.get(key);
    // 소그룹 키 = 캠페인이 있으면 캠페인 단위로, 없으면 매체 단위로 나눈다 — "매체 미지정"·"신한카드"
    // 같은 프로젝트 전반 항목과 "국민카드 캠페인" 같은 특정 캠페인 항목이 섞여도 각자 구분되게.
    const groupKey = l.campaignId ? `camp:${l.campaignId}` : `media:${l.media || ''}`;
    if (!block.byGroup.has(groupKey)) block.byGroup.set(groupKey, { campaignId: l.campaignId || null, media: l.media || null, items: [] });
    block.byGroup.get(groupKey).items.push(l);
  });
  return [...byBlock.values()].map(block => ({
    family: block.family, seller: block.seller, content: block.content, media: block.media,
    // 소그룹이 하나뿐이고 캠페인도 매체도 없으면 소그룹 헤더를 보여줄 이유가 없다 — 카드 제목에 이미
    // 나와있거나(매체 스코프) 굳이 나눌 필요가 없는 경우라 렌더링 쪽에서 mediaGroups.length로 판단.
    mediaGroups: [...block.byGroup.values()],
  }));
}
// 소그룹 헤더용 매체 라벨 — 직접 입력한 매체(m.media)가 있으면 그대로. 없으면(참조 캠페인만 있는
// 로그들이 모인 그룹) 그 안의 모든 로그가 참조한 캠페인들의 매체를 전부 모아 판단한다 — "매체 미지정"은
// 정말 매체를 전혀 알 수 없을 때만 남긴다(_plResolveRefMedia와 같은 '·' 구분자 관례를 그대로 씀).
function _plDateGroupMediaLabel(m) {
  if (m.media) return m.media;
  const ids = new Set();
  m.items.forEach(l => (l.refCampaignIds || []).forEach(id => ids.add(id)));
  const medias = [...new Set([...ids].map(id => DATA.find(c => c.id === id)?.media).filter(Boolean))];
  return medias.length ? medias.join('·') : '매체 미지정';
}
// 카드(블록) 제목 — 캠페인은 이제 카드 단위가 아니라 소그룹 단위라(_plDateSubGroupLabelHtml) 여기선
// "광고주 > 프로젝트"까지만 보여준다. _plDateBlockLabel(나의 미완료 일지 패널에서 재사용 중)은 단일
// 로그의 캠페인까지 보여줘야 해서 별도로 남겨두고 여긴 건드리지 않는다.
function _plDateGroupBlockTitle(b) {
  if (b.family === 'media') return `<span class="tag pl-scope-media">매체</span> ${_escHtml(b.media || '')}`;
  if (b.family === 'internal') return `<span class="tag pl-inner">내부</span> ${_escHtml(b.seller || '')}${b.content ? ' &gt; ' + _escHtml(b.content) : ''}`;
  if (b.content) return `${_escHtml(b.seller || '')} &gt; ${_escHtml(b.content)}`;
  return `${_escHtml(b.seller || '')} <span class="form-hint">(광고주 전반)</span>`;
}
// 소그룹 헤더 — 캠페인이 있으면 매체 태그 옆에 "· 상품명 (캠페인ID, 클릭 시 캠페인 미리보기)"를 붙여서
// 캠페인 단위 소그룹임을 알려준다. 캠페인이 없으면(프로젝트/광고주 전반 항목) 매체 태그만.
function _plDateSubGroupLabelHtml(m) {
  if (m.campaignId) {
    const c = DATA.find(x => x.id === m.campaignId);
    const mediaLabel = c?.media || m.media || '매체 미지정';
    const campIdx = DATA.findIndex(x => x.id === m.campaignId);
    const campIdTag = campIdx >= 0
      ? `<span class="pl-click f-mono" style="font-weight:600;font-size:11px;" onclick="event.stopPropagation();openCalPreview(${campIdx})">(${_escHtml(m.campaignId)})</span>`
      : `<span style="font-weight:600;font-size:11px;">(${_escHtml(m.campaignId)})</span>`;
    const productHtml = c?.product ? ` <span class="form-hint">· ${_escHtml(c.product)}</span>` : '';
    // 캠페인ID 뒤 발송일시는 '일지' 탭 메타 라인과 같은 인라인 형식(2026-10-23, 사용자 요청)
    return `<span class="tag pl-media">${_escHtml(mediaLabel)}</span>${productHtml} ${campIdTag}${_plCampSendInfoHtml(c, true)}`;
  }
  return `<span class="tag pl-media">${_escHtml(_plDateGroupMediaLabel(m))}</span>`;
}
function _plDateNav(delta) {
  const d = new Date(_plDateTabDate + 'T00:00:00');
  d.setDate(d.getDate() + delta);
  _plDateTabDate = _plFmtDateLocal(d);
  _plRenderDateBody();
}
function _plDateToday() {
  _plDateTabDate = _plTodayStr();
  _plRenderDateBody();
}
function _plDatePick(v) {
  if (!v) return;
  _plDateTabDate = v;
  _plRenderDateBody();
}
function _plBuildDateTabSkeleton(content) {
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:14px;overflow:visible;">
      <button class="btn btn-ghost btn-sm" onclick="_plDateNav(-1)">← 전날</button>
      <input type="date" max="9999-12-31" class="f-date f-mono" style="font-weight:700;" id="pl-date-picker" value="${_escHtml(_plDateTabDate)}" onchange="_plDatePick(this.value)" onmousedown="event.preventDefault();this.focus();try{this.showPicker&&this.showPicker()}catch(e){console.error('[projectlog] showPicker 실패',e);}">
      <button class="btn btn-ghost btn-sm" onclick="_plDateNav(1)">다음날 →</button>
      <button class="btn btn-outline btn-sm" onclick="_plDateToday()">오늘</button>
      <input type="text" class="f-search" id="pl-date-search" placeholder="검색어" style="width:160px;" oninput="_plRenderDateBody()">
      <select class="f-sel" id="pl-date-org" onchange="_plDateOrgChange(this.value)">
        <option value="">본부/팀 전체</option>${_buildOrgSelectHTML()}
      </select>
      <div class="combo-wrap" id="pl-date-writer-wrap" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <div id="pl-date-writer-chips" style="display:inline-flex;gap:3px;flex-wrap:wrap;"></div>
        <input type="text" class="f-search" id="pl-date-writer" placeholder="🔍 작성자 추가" style="width:110px;"
          oninput="_plDateWriterSearchInput(this)" onfocus="_plDateWriterSearchInput(this)"
          onkeydown="_plComboKeyNav(event,'pl-date-writer-list')"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-date-writer-list');if(l)l.style.display='none';},150)">
        <div class="combo-list" id="pl-date-writer-list" style="display:none;"></div>
      </div>
      <span class="f-reset" onclick="_plDateResetFilter()">초기화</span>
      <span class="table-count" style="margin-left:auto;" id="pl-date-count"></span>
    </div>
    <div id="pl-date-body"></div>
  `;
  const orgEl = document.getElementById('pl-date-org');
  if (orgEl) orgEl.value = _plDateOrgFilter;
  _plDateRenderWriterChips();
}
function _plRenderDateBody() {
  const bodyEl = document.getElementById('pl-date-body');
  if (!bodyEl) return;
  const pickerEl = document.getElementById('pl-date-picker');
  if (pickerEl) pickerEl.value = _plDateTabDate;
  _plEnsureDateLoaded(_plDateTabDate); // 기본 구독 범위보다 예전 날짜면 그 하루치를 따로 불러옴

  const grouped = _plDateGroupedData(_plDateTabDate);
  const totalLogs = grouped.reduce((s, b) => s + b.mediaGroups.reduce((s2, m) => s2 + m.items.length, 0), 0);
  const countEl = document.getElementById('pl-date-count');
  if (countEl) countEl.innerHTML = `이 날짜 일지 <b>${totalLogs}</b>건`;

  // 블록마다 카드를 따로 만들면 카드 패딩·테두리가 누적되어 스크롤이 과도하게 길어진다.
  // 하루치 전체를 카드 하나에 담고, 블록(광고주/프로젝트 등)은 굵은 텍스트 헤더로만 구분한다.
  bodyEl.innerHTML = `<div class="table-card"><div class="card-body">` + (grouped.length ? grouped.map((b, bi) => {
    const blockCount = b.mediaGroups.reduce((s, m) => s + m.items.length, 0);
    // 매체 스코프 블록은 헤더에 이미 매체가 나와있어 소그룹 라벨을 또 보여줄 필요가 없다.
    // 그 외에는 매체가 하나뿐이어도(항목 옆 인라인 태그 대신) 블록 헤더와 같은 계위의
    // 소그룹 라벨로 통일해서 보여준다 — 매체가 여러 개일 때와 UI 계위를 맞추기 위함.
    return `
    <div style="${bi > 0 ? 'margin-top:24px;padding-top:22px;border-top:1px solid var(--border2);' : ''}">
      <div style="font-size:14px;font-weight:700;margin-bottom:8px;">${_plDateGroupBlockTitle(b)} <span style="font-weight:400;font-size:12px;color:var(--text3);">${blockCount}건</span></div>
      ${b.mediaGroups.map((m, mi) => {
        const showSub = b.family !== 'media' && (m.media || m.campaignId || b.mediaGroups.length > 1);
        return `
        <div style="${b.mediaGroups.length > 1 && mi < b.mediaGroups.length - 1 ? 'margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);' : ''}">
          ${showSub ? `<div style="margin-bottom:4px;">${_plDateSubGroupLabelHtml(m)}</div>` : ''}
          ${m.items.map(l => _plDateItemHtml(l, showSub)).join('')}
        </div>
      `;}).join('')}
    </div>`;
  }).join('') : `<div style="text-align:center;padding:40px;color:var(--text3);font-size:13px;">조건에 맞는 일지가 없습니다.</div>`) + `</div></div>`;
}
function plRenderDateTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  if (content.dataset.plTab !== 'date') {
    _plBuildDateTabSkeleton(content);
    content.dataset.plTab = 'date';
  }
  _plRenderDateBody();
}

// ══════════════════════════════════════════════════════════
// 엑셀 업로드 — 기존 일간보고 이력을 한번에 옮겨 담기 위한 일괄 등록
// index.html 에 이미 로드된 SheetJS(XLSX 전역, xlsx.full.min.js)를 그대로 재사용.
// ══════════════════════════════════════════════════════════

const PL_XLSX_HEADERS = ['작성일', '작성자', '유형', '광고주', '프로젝트', '캠페인ID', '매체', '일지유형', '내용', '진척률', '라벨1', '내용1', '라벨2', '내용2', '라벨3', '내용3'];
const PL_XLSX_SCOPE_MAP = { '광고주': 'advertiser', '프로젝트': 'project', '캠페인': 'campaign', '매체': 'media', '내부': 'internal' };
let _plXlsxRows = [];

function _plXlsxDownloadTemplate() {
  if (typeof XLSX === 'undefined') return _libLoad('xlsx').then(() => _plXlsxDownloadTemplate(), _libFail('xlsx'));
  const example = ['2026-08-01', '신지수', '프로젝트', '단비교육', '윙크', '', 'KT', '운영', '8월 소재 2종 전달, 방학 선물 문구 확정', '80', '', '', '', '', '', ''];
  const rows = [PL_XLSX_HEADERS, example];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '프로젝트일지');
  XLSX.writeFile(wb, '프로젝트일지_업로드양식.xlsx');
  if (typeof _usageLogDownload === 'function') _usageLogDownload('일지업로드양식');
}

function _plXlsxDateStr(v) {
  if (v instanceof Date) return _plFmtDateLocal(v);
  const s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function _plXlsxValidateRow(row, rowNum) {
  const errors = [];
  const logDate = _plXlsxDateStr(row['작성일']);
  if (!logDate) errors.push('작성일 형식 오류(YYYY-MM-DD)');

  const writerName = String(row['작성자'] || '').trim();
  const user = USERS.find(u => u.name === writerName);
  if (!writerName) errors.push('작성자 없음');
  else if (!user) errors.push(`작성자 "${writerName}" 를 찾을 수 없음`);

  const scopeLabel = String(row['유형'] || '').trim();
  const scope = PL_XLSX_SCOPE_MAP[scopeLabel];
  if (!scope) errors.push(`유형은 광고주/프로젝트/캠페인/매체/내부 중 하나여야 함(입력값: "${scopeLabel}")`);

  const seller = String(row['광고주'] || '').trim() || null;
  const content = String(row['프로젝트'] || '').trim() || null;
  const campaignId = String(row['캠페인ID'] || '').trim() || null;
  const mediaInput = String(row['매체'] || '').trim() || null;

  let camp = null;
  if (scope === 'campaign') {
    if (!campaignId) errors.push('캠페인 유형인데 캠페인ID가 없음');
    else {
      camp = DATA.find(c => c.id === campaignId);
      if (!camp) errors.push(`캠페인ID "${campaignId}" 를 찾을 수 없음`);
    }
  } else if (scope === 'advertiser' || scope === 'project' || scope === 'internal') {
    if (!seller) errors.push('광고주(또는 내부업무 프로젝트)가 없음');
  } else if (scope === 'media') {
    if (!mediaInput) errors.push('매체 유형인데 매체명이 없음');
  }
  if (scope === 'project' && !content) errors.push('프로젝트 유형인데 프로젝트(브랜드)명이 없음');

  const logType = String(row['일지유형'] || '').trim();
  if (!PL_LOG_TYPES.includes(logType)) errors.push(`일지유형은 ${PL_LOG_TYPES.join('/')} 중 하나여야 함`);

  const summary = String(row['내용'] || '').trim();
  if (!summary) errors.push('내용 없음');
  if (summary.length > 60) errors.push('내용은 60자 이하');

  let progress = null;
  const progRaw = row['진척률'];
  if (progRaw !== '' && progRaw != null) {
    const p = Number(progRaw);
    if (isNaN(p) || p < 0 || p > 100) errors.push('진척률은 0~100 사이여야 함');
    else progress = Math.round(p);
  }

  const detail = [];
  for (let i = 1; i <= 3; i++) {
    const label = String(row[`라벨${i}`] || '').trim();
    const text = String(row[`내용${i}`] || '').trim();
    if (text) detail.push({ label, text });
  }
  const doc = {
    logDate, writer: user?.name || writerName, writerId: user?.id || '',
    bonbu: user?.bonbu || '', dept: user?.dept || '',
    scope: scope || null,
    seller: scope === 'media' ? null : seller,
    content: (scope === 'project' || scope === 'internal') ? content : null,
    campaignId: scope === 'campaign' ? campaignId : null,
    media: scope === 'campaign' ? (camp?.media || mediaInput || null) : (scope === 'media' ? mediaInput : mediaInput),
    product: scope === 'campaign' ? (camp?.product || null) : null,
    logType, state: null,
    summary: summary.slice(0, 60), detail, progress,
    important: false, shared: false, hasImages: false, imageCount: 0, links: [],
    threadId: null,
  };

  return { rowNum, valid: errors.length === 0, errors, doc };
}

function _plXlsxFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      await _libLoad('xlsx');
      const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
      _plXlsxRows = json.map((row, i) => _plXlsxValidateRow(row, i + 2)); // 헤더가 1행이므로 데이터는 2행부터
    } catch (err) {
      console.error('[projectlog] 엑셀 읽기 실패', err);
      toast('엑셀 파일을 읽을 수 없습니다', 'err');
      _plXlsxRows = [];
    }
    _plXlsxRenderPreview();
  };
  reader.readAsArrayBuffer(file);
}

function _plXlsxRenderPreview() {
  const el = document.getElementById('pl-xlsx-preview');
  if (!el) return;
  const total = _plXlsxRows.length;
  const validCnt = _plXlsxRows.filter(r => r.valid).length;
  const errRows = _plXlsxRows.filter(r => !r.valid);
  const errHtml = errRows.length ? `
    <div style="max-height:200px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;margin-top:8px;">
      <table style="width:100%;font-size:12px;">
        <thead><tr style="background:var(--surface2);"><th style="padding:5px 8px;text-align:left;">행</th><th style="padding:5px 8px;text-align:left;">오류</th></tr></thead>
        <tbody>${errRows.map(r => `<tr><td style="padding:4px 8px;color:var(--text3);">${r.rowNum}</td><td style="padding:4px 8px;color:var(--red);">${_escHtml(r.errors.join(', '))}</td></tr>`).join('')}</tbody>
      </table>
    </div>` : '';
  el.innerHTML = total
    ? `<div class="form-hint">총 <b>${total}</b>행 · 정상 <b style="color:var(--green);">${validCnt}</b>건 · 오류 <b style="color:var(--red);">${errRows.length}</b>건${errRows.length ? ' (오류 행은 제외하고 가져옵니다)' : ''}</div>${errHtml}`
    : '';
  const importBtn = document.getElementById('pl-xlsx-import-btn');
  if (importBtn) importBtn.disabled = validCnt === 0;
}

async function plXlsxImport() {
  const validRows = _plXlsxRows.filter(r => r.valid);
  if (!validRows.length) return;
  if (typeof _fbIdGuard === 'function' && !(await _fbIdGuard(['projectLogs']))) return; // 캐시만 받은 직후엔 번호 겹침 방지
  const btn = document.getElementById('pl-xlsx-import-btn');
  if (btn) { btn.disabled = true; btn.textContent = '가져오는 중…'; }
  try {
    const nextId = _plNextLogIdSeq();
    const nowBase = Date.now(); // 여러 건을 한 번에 저장할 때 createdAt이 겹치면 정렬이 저장 순서로 뒤집혀버림 — 1ms씩 밀어서 방지
    let _seq = 0;
    let successCnt = 0;
    for (const r of validRows) {
      const now = new Date(nowBase + (_seq++)).toISOString();
      const doc = Object.assign({}, r.doc, { id: nextId(), createdAt: now, updatedAt: now });
      doc.searchText = _plBuildSearchText(doc);
      await _plDb('projectLogs').doc(doc.id).set(doc);
      await _plLogHistoryCreate(doc.id);
      successCnt++;
    }
    toast(`✓ 일지 ${successCnt}건을 가져왔습니다`, 'ok');
    closeModal('pl-modal-xlsx');
    _plXlsxRows = [];
    plSwitchTab('lognew');
  } catch (e) {
    console.error('[projectlog] 엑셀 가져오기 실패', e);
    toast('가져오기 중 오류가 발생했습니다', 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '가져오기'; }
  }
}

function _plBuildXlsxModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'pl-modal-xlsx';
  overlay.innerHTML = `
    <div class="modal" style="width:560px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">📥 엑셀로 일지 가져오기</span>
        <button class="modal-close" onclick="closeModal('pl-modal-xlsx')">✕</button>
      </div>
      <div class="modal-body">
        <p class="form-hint" style="line-height:1.6;">
          정해진 양식의 엑셀 파일로 일지를 한번에 등록할 수 있습니다. 먼저 양식을 받아 작성한 뒤 업로드해주세요.<br>
          <b>필수 열</b>: 작성일, 작성자(이름), 유형(광고주/프로젝트/캠페인/매체/내부), 일지유형, 내용<br>
          <b>선택 열</b>: 광고주, 프로젝트, 캠페인ID, 매체, 진척률, 라벨1~3/내용1~3(하위기록)
        </p>
        <div style="display:flex;gap:8px;margin:12px 0;">
          <button class="btn btn-outline btn-sm" onclick="_plXlsxDownloadTemplate()">📄 양식 다운로드</button>
          <button class="btn btn-outline btn-sm" onclick="document.getElementById('pl-xlsx-file').click()">📁 파일 선택</button>
          <input type="file" id="pl-xlsx-file" accept=".xlsx,.xls" style="display:none;" onchange="_plXlsxFileSelect(this)">
        </div>
        <div id="pl-xlsx-preview"></div>
      </div>
      <div class="modal-foot">
        <span class="form-hint">오류 행은 제외하고 나머지만 가져옵니다</span>
        <div style="margin-left:auto;">
          <button class="btn btn-primary btn-sm" id="pl-xlsx-import-btn" onclick="plXlsxImport()" disabled>가져오기</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}
function plOpenXlsxImport() {
  _plXlsxRows = [];
  if (!document.getElementById('pl-modal-xlsx')) _plBuildXlsxModalShell();
  const fileInp = document.getElementById('pl-xlsx-file');
  if (fileInp) fileInp.value = '';
  const previewEl = document.getElementById('pl-xlsx-preview');
  if (previewEl) previewEl.innerHTML = '';
  const importBtn = document.getElementById('pl-xlsx-import-btn');
  if (importBtn) importBtn.disabled = true;
  openModal('pl-modal-xlsx');
}

// ══════════════════════════════════════════════════════════
// 새로고침 시 initRoute()(script.js)가 해시로 이 화면을 먼저 활성화시켜놓고
// plInit() 호출은 건너뛴 경우(이 스크립트가 아직 로드되기 전이었으므로) —
// 지금 로드가 끝났으니 바로 이어서 초기화한다.
// ══════════════════════════════════════════════════════════
if (document.getElementById('screen-projectlog')?.classList.contains('active')) {
  plInit();
}
// PL_GOALS(광고주/브랜드 목표)는 원래 프로젝트일지 화면에 들어가야만 구독이 시작됐는데,
// KPI/매출현황 메뉴의 "KPI 달성률(평균)" 행이 여기서 수기로 입력한 광고주 월 KPI 달성률을
// 평균내 써야 해서, 프로젝트일지를 한 번도 안 열어도 항상 로드되도록 여기서 바로 시작한다.
// 단 로그인(출입증) 뒤에 — script.js _fbWhenDataStart(보안 2단계, 2026-11-24).
if (window._fbWhenDataStart) window._fbWhenDataStart(_plWatchGoals); else _plWatchGoals();
// 일지도 접속 3초 뒤 미리 받아 둠(2026-12-02) — 저장소에 있으면 바뀐 것만, 처음이면 전체를 한 번. 메뉴를 열면 바로 그려짐
if (window._fbWhenDataStart) window._fbWhenDataStart(() => setTimeout(() => { _plSyncStart().catch(() => {}); }, 3000));

// ══════════════════════════════════════════════════════════
// 회의록 (2026-12-10, 사용자 확정 — 미리보기 https://claude.ai/artifact/6oSZi25RaEuEqHVeVVLYeu)
// ══════════════════════════════════════════════════════════
// · 프로젝트일지의 한 종류(kind:'meeting', logType:'회의'). 새 메뉴 없이 '회의록' 탭 + 작성 창(일지 작성 창에서 '회의록'으로 전환).
// · 작성 창은 게시판 글쓰기처럼 한 줄씩(12-10 사용자 요청으로 좌우 나눔 → 위아래):
//   일시(글자로 쓰면 날짜·시간 자동 인식) / 장소 / 제목 / 상대 회사 / 우리 쪽·외부 참석자 / 내용(회의록 본문=원문) / 액션 아이템.
//   2단계에서 AI가 내용을 읽어 칸을 채우고, 그 처음 값은 meeting.aiOrig에 따로 저장(사용자 결정).
// · 저장: meeting.raw(내용, 손대지 않음)·whenText·date·time·place·parties·external·todos(액션 아이템, 12-11부터 한 줄씩 입력+담당자·기한)
//   ·actions(todos 글을 줄바꿈으로 이은 사본 — 예전 형식).
//   예전 칸(summary·terms·mentions)은 지금 창엔 없지만 값이 있으면 수정 때 그대로 둔다.
// · 전 직원 공개(일지와 같음, 사용자 결정). 작성·수정 권한도 일지와 같음(삭제는 _plCanDeleteLog).
// · 상대 회사(parties): 등록된 광고주·브랜드·매체 중 첫 번째로 scope/seller/content/media를 채워 기존 광고주·매체 상세에 모이게 함.
//   대시보드에 없는 회사는 이름만(registered:false) — 전부 미등록이면 scope:'meeting'. 나중에 등록되면 '연결할까요?'(아래 '미등록 회사 연결').
//   두 번째 이후 매체는 refMediaNames(매체 상세에도 보임). 두 번째 이후 광고주는 parties에만(연결 안 함 — 12-11 사용자 결정).
// · 기존 화면(일지·광고주·매체 탭·챗봇)에서도 읽히도록 summary(제목)·detail(일시·장소·참석·할 일 줄)을 같이 만든다.
//   detail 중 회의록이 만든 줄(PL_MTG_GEN_LABELS)은 수정 때 다시 만들고, 'ㄴ 추가'로 붙인 줄은 그대로 둔다.
// · progress는 비움(null) — 액션 아이템을 '나의 미완료 일지'에 올리는 건 3단계.

function _plIsMeeting(log) { return !!log && log.kind === 'meeting'; }
function _plMtgEmpty() {
  return { id: null, whenText: '', place: '', title: '', raw: '', parties: [], external: '', internal: [],
    writerId: currentUser?.id || '', writerName: currentUser?.name || '', todos: [], files: [] };
}
// ── 액션 아이템 = 할 일 목록(2026-12-11, 사용자 확정): 한 줄씩 입력 + 줄마다 담당자(기본 작성자)·기한(선택) ──
// todo: { id, text, ownerId, ownerName, due('YYYY-MM-DD'|''), done, doneAt, doneBy } — id로 완료 표시를 이어받음(글을 고쳐도 유지)
function _plMtgTodoId() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function _plMtgNewTodo(d, text) {
  return { id: _plMtgTodoId(), text: text || '', ownerId: d?.writerId || '', ownerName: d?.writerName || '', due: '', done: false };
}
// 예전 형식(actions 글만 있음)·임시저장 → todos 채우기. 담당자 없는 예전 할 일은 작성자로
function _plMtgNormDraft(d) {
  if (!Array.isArray(d.todos)) d.todos = _plMtgActionLines(d.actions).map(t => _plMtgNewTodo(d, t));
  d.todos = d.todos.map(t => Object.assign(_plMtgNewTodo(d), t, { id: t.id || _plMtgTodoId(), ownerId: t.ownerId || d.writerId || '', ownerName: t.ownerName || (t.ownerId ? '' : d.writerName) || '' }));
  delete d.actions;
  if (!Array.isArray(d.files)) d.files = [];
  if (typeof d.actText !== 'string') d.actText = _plMtgTodosToText(d.todos, d); // 글상자에 보일 글(저장된 할 일 → '할 일 / 담당자 / 기한')
  return d;
}
function _plMtgFromLog(log) {
  const m = log.meeting || {};
  const whenText = m.whenText || [m.date || log.logDate || '', m.time || ''].filter(Boolean).join(' ');
  const d = {
    id: log.id, whenText, place: m.place || '', title: log.summary || '', raw: m.raw || '',
    parties: (m.parties || []).map(p => ({ ...p })),
    external: (m.external || []).join(', '),
    internal: (log.collaborators || []).map(c => ({ id: c.id, name: c.name })),
    writerId: log.writerId || '', writerName: log.writer || '',
    files: (m.files || []).map(f => ({ ...f })),
  };
  d.todos = (m.todos && m.todos.length) ? m.todos.map(t => ({ ...t })) : null;
  if (!d.todos) d.actions = m.actions || '';
  return _plMtgNormDraft(d);
}
function _plMtgHasContent(d) {
  return !!d && !!((d.raw || '').trim() || (d.title || '').trim() || (d.actions || '').trim() || (d.actText || '').trim() || (d.files || []).length
    || (d.todos || []).some(t => (t.text || '').trim()) || (d.parties || []).length);
}
function _plMtgSplit(s) { return String(s || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean); }
function _plMtgPartyLabel(p) { return p.type === 'project' ? `${p.seller} / ${p.content}` : (p.name || p.seller || p.media || ''); }
function _plMtgPartyKindLabel(p) {
  if (!p.registered) return p.kind === 'advertiser' ? '광고주 후보' : p.kind === 'media' ? '매체 후보' : '미등록';
  return p.type === 'media' ? '매체' : p.type === 'project' ? '브랜드' : '광고주';
}
// 액션 아이템 글 → 줄마다 1건(앞의 '-', '•', '1.', 'ㄴ' 같은 표시는 뗌)
function _plMtgActionLines(text) {
  return String(text || '').split('\n').map(x => x.replace(/^\s*(?:[-•·*ㄴ>]+|\d+[.)]|\(\d+\))\s*/, '').trim()).filter(Boolean);
}

// ── 일시 자동 인식: "26.12.08(화) 오전 10시", "2026-12-08 10:00", "12/8 14:30", "12월 8일 오후 3시 반", "오늘 3시" ──
function _plMtgParseWhen(text) {
  let s = String(text || '').trim();
  if (!s) return { date: '', time: '' };
  const today = new Date();
  const pad = n => String(n).padStart(2, '0');
  let y = null, mo = null, d = null, m;
  const rel = s.match(/(그제|어제|오늘|내일|모레)/);
  if ((m = s.match(/(\d{4}|\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/(\d{4}|\d{2})\s*([.\-/])\s*(\d{1,2})\s*\2\s*(\d{1,2})/))) { y = +m[1]; mo = +m[3]; d = +m[4]; }
  else if ((m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일?/))) { mo = +m[1]; d = +m[2]; }
  else if ((m = s.match(/(?<![\d:])(\d{1,2})\s*[./]\s*(\d{1,2})(?![\d:])/))) { mo = +m[1]; d = +m[2]; }
  else if (rel) {
    const off = { 그제: -2, 어제: -1, 오늘: 0, 내일: 1, 모레: 2 }[rel[1]];
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate() + off);
    y = t.getFullYear(); mo = t.getMonth() + 1; d = t.getDate(); m = rel;
  }
  let date = '';
  if (mo != null) {
    if (y == null) y = today.getFullYear();
    else if (y < 100) y += 2000;
    const t = new Date(y, mo - 1, d);
    if (mo >= 1 && mo <= 12 && d >= 1 && t.getMonth() === mo - 1) date = `${y}-${pad(mo)}-${pad(d)}`;
  }
  if (m) s = s.replace(m[0], ' ');
  let time = '';
  const tm = s.match(/(오전|오후|낮|저녁|밤|아침|am|pm)?\s*(\d{1,2})\s*(?::\s*(\d{2})|시\s*(?:(\d{1,2})\s*분|(반))?)/i);
  if (tm) {
    let h = +tm[2];
    const mi = tm[3] != null ? +tm[3] : tm[4] != null ? +tm[4] : tm[5] ? 30 : 0;
    const ap = (tm[1] || '').toLowerCase();
    if (/오후|저녁|밤|pm/.test(ap) && h < 12) h += 12;
    else if (/낮/.test(ap) && h < 6) h += 12;
    else if (/오전|아침|am/.test(ap) && h === 12) h = 0;
    else if (!ap && h >= 1 && h <= 7) h += 12; // 오전·오후 없이 1~7시 = 업무 회의라 오후로 봄(안내 줄에 바뀐 시간이 보여 고칠 수 있음)
    if (h >= 0 && h <= 23 && mi >= 0 && mi <= 59) time = `${pad(h)}:${pad(mi)}`;
  }
  return { date, time };
}
function _plMtgWhenHint() {
  const el = document.getElementById('pl-m-when-hint');
  if (!el || !_plMtg) return;
  const txt = (_plMtg.whenText || '').trim();
  if (!txt) { el.className = 'pl-m-hint'; el.textContent = ''; return; }
  const { date, time } = _plMtgParseWhen(txt);
  if (!date) { el.className = 'pl-m-hint bad'; el.textContent = '날짜를 못 알아봤어요'; return; }
  el.className = 'pl-m-hint ok';
  el.textContent = `→ ${_plMtgFmtWhen(date, time)}${time ? '' : ' (시간 없음)'}`;
}
// 화면 표시 형식(사용자 지정): 26.12.08(화) 10:00 — 저장은 2026-12-08 / 10:00
function _plMtgFmtWhen(date, time) {
  if (!date) return '';
  const wd = '일월화수목금토'[new Date(date + 'T00:00:00').getDay()] || '';
  return `${date.slice(2).replace(/-/g, '.')}(${wd})${time ? ' ' + time : ''}`;
}

// ── 임시저장(새 회의록만, 이 브라우저) — 긴 내용을 붙여 넣고 잃어버리지 않게 ──
function _plMtgTmpKey() { return 'pl_mtg_tmp_' + (currentUser?.id || 'anon'); }
function _plMtgTmpSoon() { if (!_plMtg || _plMtg.id) return; clearTimeout(_plMtgTmpT); _plMtgTmpT = setTimeout(_plMtgTmpSaveNow, 800); }
function _plMtgTmpSaveNow() {
  clearTimeout(_plMtgTmpT);
  if (!_plMtg || _plMtg.id) return;
  try {
    if (_plMtgHasContent(_plMtg)) localStorage.setItem(_plMtgTmpKey(), JSON.stringify({ at: Date.now(), d: _plMtg }));
  } catch (e) { console.warn('[회의록] 임시저장 실패', e); }
}
function _plMtgTmpLoad() {
  try {
    const o = JSON.parse(localStorage.getItem(_plMtgTmpKey()) || 'null');
    if (!o || !o.d || Date.now() - (o.at || 0) > PL_MTG_TMP_TTL || !_plMtgHasContent(o.d)) return null;
    return o;
  } catch (e) { return null; }
}
function _plMtgTmpClear() { clearTimeout(_plMtgTmpT); try { localStorage.removeItem(_plMtgTmpKey()); } catch (e) { /* 무시 */ } }
function _plMtgTmpBar() {
  const bar = document.getElementById('pl-m-tmpbar');
  if (!bar) return;
  const o = (_plMtg && !_plMtg.id) ? _plMtgTmpLoad() : null;
  if (!o) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
  const when = _plFmtDateTimeLocal(new Date(o.at).toISOString());
  bar.style.display = '';
  bar.innerHTML = `<div class="pl-m-tmpbar">📝 ${_escHtml(when)}에 쓰던 회의록이 있어요${o.d.title ? ` — <b>${_escHtml(o.d.title)}</b>` : ''}
    <button class="btn btn-primary btn-sm" onclick="_plMtgTmpRestore()">이어서 쓰기</button>
    <button class="btn btn-outline btn-sm" onclick="_plMtgTmpDiscard()">버리기</button></div>`;
}
function _plMtgTmpRestore() {
  const o = _plMtgTmpLoad();
  if (!o) return;
  const d = Object.assign(_plMtgEmpty(), o.d, { id: null });
  if (!Array.isArray(o.d.todos)) d.todos = null; // 12-11 이전 임시저장(액션 아이템이 글 한 칸) → 줄마다 할 일로
  _plMtg = _plMtgNormDraft(d);
  _plMtgRender();
  const bar = document.getElementById('pl-m-tmpbar'); if (bar) bar.style.display = 'none';
}
function _plMtgTmpDiscard() {
  if (!confirm('임시저장된 회의록을 버릴까요?')) return;
  _plMtgFileDelPaths((_plMtgTmpLoad()?.d?.files || []).map(f => f.path)); // 그 회의록에 올려 둔 파일도
  _plMtgTmpClear();
  _plMtgTmpBar();
}

// ── 작성 창 ──
function _plMtgBuildShell() {
  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'pl-modal-meeting';
  ov.innerHTML = `
    <div class="modal" style="width:900px;max-width:96vw;">
      <div class="modal-head">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="modal-title" id="pl-m-title">✎ 회의록 작성</span>
          <div class="pl-kind-tog" id="pl-m-kindtog"><button type="button" onclick="plMtgToWrite()">진행 기록</button><button type="button" class="on">회의록</button></div>
          <span class="form-hint" id="pl-m-who"></span>
        </div>
        <button class="modal-close" onclick="plCloseMeeting()">✕</button>
      </div>
      <div class="modal-body" style="max-height:74vh;overflow-y:auto;">
        <div id="pl-m-tmpbar" style="display:none;"></div>
        <div id="pl-m-form"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline btn-sm" id="pl-m-del" style="display:none;color:var(--red);" onclick="plMtgDelete()">삭제</button>
        <span class="form-hint">전 직원이 볼 수 있어요 · 쓰는 내용은 이 브라우저에 자동 임시저장</span>
        <div style="margin-left:auto;display:flex;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="plCloseMeeting()">취소</button>
          <button class="btn btn-primary btn-sm" id="pl-m-save" onclick="plMtgSave()">저장</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  // ESC 등 어느 길로 닫혀도: 새 회의록이면 임시저장 후 비움
  new MutationObserver(() => {
    if (ov.classList.contains('open')) return;
    if (_plMtg && !_plMtg.id) _plMtgTmpSaveNow();
    else if (_plMtg && _plMtg.id) _plMtgFileDelPaths(_plMtg._sessUp); // 저장 안 하고 닫은 수정 창 — 이번에 올린 파일은 버림
    _plTuiDestroy();
    _plMtg = null;
  }).observe(ov, { attributes: true, attributeFilter: ['class'] });
}
function plOpenMeeting(logId) {
  const log = logId ? PL_LOGS.find(l => l.id === logId) : null;
  if (logId && !log) { toast('회의록을 찾을 수 없습니다', 'err'); return; }
  _plMtg = log ? _plMtgFromLog(log) : _plMtgEmpty();
  if (!document.getElementById('pl-modal-meeting')) _plMtgBuildShell();
  document.getElementById('pl-m-title').textContent = log ? '✎ 회의록 수정' : '✎ 회의록 작성';
  document.getElementById('pl-m-kindtog').style.display = log ? 'none' : '';
  document.getElementById('pl-m-del').style.display = (log && _plCanDeleteLog(log)) ? '' : 'none';
  const who = document.getElementById('pl-m-who');
  if (who) who.textContent = log ? `${log.writer || ''} 작성 · ${log.id}` : `${currentUser?.name || ''} · ${currentUser?.bonbu || ''} ${currentUser?.dept || ''} (자동)`;
  _plMtgRender();
  openModal('pl-modal-meeting');
  _plMtgTmpBar();
  if (!log) setTimeout(() => document.getElementById('pl-m-when')?.focus(), 0);
}
function plCloseMeeting() {
  if (_plMtg && !_plMtg.id && _plMtgHasContent(_plMtg)
      && !confirm('작성 중인 회의록이 있어요. 창을 닫을까요?\n\n닫아도 이 브라우저에 임시저장돼 있어서, 회의록 작성을 다시 열면 이어서 쓸 수 있어요.')) return;
  closeModal('pl-modal-meeting');
}
// 일지 작성 창 ↔ 회의록 작성 창 전환(창 머리의 '진행 기록 | 회의록')
function plMtgToWrite() {
  if (_plMtg && _plMtgHasContent(_plMtg)) {
    if (!confirm('진행 기록 쓰기로 바꿀까요?\n\n쓰던 회의록은 이 브라우저에 임시저장돼요.')) return;
  }
  closeModal('pl-modal-meeting');
  plOpenWrite();
}
function plWriteToMeeting() {
  const has = typeof _plTmpHasContent === 'function' && _plTmpHasContent(_plDraft);
  if (has && !confirm('회의록 쓰기로 바꿀까요?\n\n쓰던 일지는 임시저장돼 있어서, 일지 작성을 다시 열면 이어서 쓸 수 있어요.')) return;
  if (has) _plTmpSaveNow();
  closeModal('pl-modal-write');
  plOpenMeeting();
}

// 칸 전체를 다시 그리는 건 상대 회사·참석자 칩이 바뀔 때만 — 글자 칸은 입력 중 다시 그리지 않음(커서 유지)
function _plMtgRender() {
  if (!_plMtg) return;
  _plTuiDestroy(); // 칸을 다시 그리면 편집기도 새로
  const el = document.getElementById('pl-m-form');
  if (el) el.innerHTML = _plMtgFormHtml();
  _plMtgWhenHint();
  _plMtgActHint();
  _plTuiMount();
}
function _plMtgRenderChips() {
  const p = document.getElementById('pl-m-parties'); if (p) p.innerHTML = _plMtgPartyChipsHtml();
  const u = document.getElementById('pl-m-internal'); if (u) u.innerHTML = _plMtgUserChipsHtml();
  _plMtgActHint();
}
// ── 액션 아이템 = 글상자 한 칸, 줄마다 '할 일 / 담당자 / 기한'(2026-12-11, 사용자 확정 — 칸 나눈 줄 입력에서 바꿈) ──
// · '/' 앞이나 뒤에 띄어쓰기가 있을 때만 나눔('A/B 테스트'는 안 나뉨). 담당자는 직원 이름과 정확히 같을 때만(뒤 '님' 무시, '나'·'본인'·'작성자' = 작성자).
// · 날짜처럼 생긴 칸은 기한(일시 칸과 같은 인식기 _plMtgParseWhen). 연도 없이 쓴 날짜가 회의일보다 한 달 넘게 앞이면 다음 해로.
// · 담당자 빼면 작성자, 기한 빼도 됨. 글상자 아래에 알아들은 결과·⚠(못 알아본 이름·같은 이름 둘 이상·남는 칸)를 바로 보여 줌.
// · 저장 때 줄마다 할 일로(meeting.todos) — 같은 글의 할 일은 아이디·완료 표시를 이어받음(글을 고치면 그 줄은 새 할 일).
function _plMtgSet(field, val) { if (!_plMtg) return; _plMtg[field] = val; if (field === 'whenText') { _plMtgWhenHint(); _plMtgActHint(); } _plMtgTmpSoon(); }
function _plMtgTodosToText(todos, d) {
  return (todos || []).filter(t => (t.text || '').trim()).map(t => {
    const parts = [t.text.trim()];
    if (t.ownerId && t.ownerId !== d.writerId && t.ownerName) parts.push(t.ownerName);
    if (t.due) parts.push(t.due.replace(/-/g, '.'));
    return parts.join(' / ');
  }).join('\n');
}
function _plMtgParseActions(text, d) {
  const items = [], warns = [];
  const base = _plMtgParseWhen(d?.whenText || '').date || _plTodayStr();
  _plMtgActionLines(text).forEach(line => {
    const parts = line.split(/\s+\/\s*|\s*\/\s+/).map(x => x.trim()).filter(Boolean);
    const it = { text: parts[0] || '', ownerId: '', ownerName: '', due: '' };
    parts.slice(1).forEach(p => {
      if (/\d|오늘|내일|모레|어제|그제/.test(p) && !it.due) {
        let { date } = _plMtgParseWhen(p);
        if (date) {
          const explicitYear = /\d{4}|년|^\s*\d{2}\s*[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}/.test(p);
          if (!explicitYear && /^\d/.test(p.trim())) {
            const t = new Date(date + 'T00:00:00'), b = new Date(base + 'T00:00:00');
            if (t < b - 31 * 864e5) date = `${t.getFullYear() + 1}${date.slice(4)}`;
          }
          it.due = date; return;
        }
      }
      const name = p.replace(/\s*님$/, '').trim();
      if (!it.ownerId && ['나', '본인', '작성자'].includes(name)) { it.ownerId = d.writerId; it.ownerName = d.writerName; return; }
      const hits = USERS.filter(u => u.name === name);
      if (!it.ownerId && hits.length === 1) { it.ownerId = hits[0].id; it.ownerName = hits[0].name; return; }
      if (hits.length > 1) warns.push(`'${name}' — 같은 이름의 직원이 ${hits.length}명이라 누군지 몰라요 (작성자로 들어감)`);
      else if (!it.ownerId) warns.push(`'${p}' — 직원 이름이나 날짜로 못 알아봤어요 (작성자로 들어감)`);
      else warns.push(`'${p}' — 남는 칸이에요 (무시됨)`);
    });
    if (it.text) items.push(it);
  });
  return { items, warns };
}
// ── 회의록 첨부파일(2026-12-11, 사용자 확정): 제안서·견적서 등. Firebase Storage meetingFiles/{폴더}/{파일이름}, 한 파일 10MB, 회의록만.
// · 저장소 규칙: 로그인한 직원만 읽기·지우기, 올리기는 10MB 이하(Storage 규칙 탭). Storage 도구는 작성 창·파일 열 때만 받음(_libLoad 'fbstorage').
// · 회의록을 지우면 파일도 지움(plDeleteLog). 수정 창에서 뺀 예전 파일은 '저장'할 때 지움(취소하면 그대로).
// · 새 회의록에 올린 파일·수정 창에서 이번에 올린 파일은 빼는 즉시 지움. 수정 창을 저장 없이 닫으면 이번에 올린 파일은 지움.
const PL_MTG_FILE_MAX = 10 * 1024 * 1024;
function _plMtgStorage() { return window._libLoad('fbstorage').then(() => firebase.storage()); }
function _plMtgFileSize(n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
function _plMtgFileIcon(name) {
  const ext = (String(name || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  if (ext === 'pdf') return '📕';
  if (['ppt', 'pptx', 'key'].includes(ext)) return '📙';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return '📗';
  if (['doc', 'docx', 'hwp', 'hwpx', 'txt'].includes(ext)) return '📘';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return '🖼';
  if (['zip', '7z', 'rar'].includes(ext)) return '🗜';
  return '📄';
}
function _plMtgFileDelPaths(paths) {
  const list = (paths || []).filter(Boolean);
  if (!list.length) return;
  _plMtgStorage().then(st => Promise.all(list.map(p => st.ref(p).delete().catch(e => {
    if (e?.code !== 'storage/object-not-found') console.warn('[회의록] 첨부파일 지우기 실패', p, e?.code || e);
  })))).catch(e => console.warn('[회의록] 첨부파일 지우기 — 저장소 도구 못 받음', e));
}
function _plMtgFilesEditHtml() {
  const d = _plMtg, esc = _escHtml;
  if (!d) return '';
  const done = (d.files || []).map((f, i) => `<div class="pl-m-file"><span>${_plMtgFileIcon(f.name)}</span><span class="pl-m-fname" title="${esc(f.name)}">${esc(f.name)}</span><span class="pl-m-fsize">${_plMtgFileSize(f.size)}</span><button type="button" class="pl-m-fdel" onclick="_plMtgFileRemove(${i})" title="빼기">✕</button></div>`).join('');
  const up = Object.values(_plMtgUploads).filter(u => u.d === d).map(u => `<div class="pl-m-file up"><span>⏳</span><span class="pl-m-fname">${esc(u.name)}</span><span class="pl-m-fup">업로드 중…</span><span class="pl-m-fbar"><span style="width:${u.pct}%"></span></span><span class="pl-m-fpct">${u.pct}%</span></div>`).join('');
  return done + up;
}
function _plMtgFilesRefresh() { const el = document.getElementById('pl-m-files'); if (el) el.innerHTML = _plMtgFilesEditHtml(); }
function _plMtgFileDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('over');
  if (e.dataTransfer?.files?.length) _plMtgFileAdd(e.dataTransfer.files);
}
function _plMtgFilePick(input) { const fs = input.files; if (fs?.length) _plMtgFileAdd(fs); input.value = ''; }
async function _plMtgFileAdd(fileList) {
  const d = _plMtg;
  if (!d) return;
  const arr = [...fileList];
  const big = arr.filter(f => f.size > PL_MTG_FILE_MAX);
  if (big.length) alert('10MB가 넘는 파일은 올릴 수 없어요.\n\n' + big.map(f => `· ${f.name} (${_plMtgFileSize(f.size)})`).join('\n'));
  const ok = arr.filter(f => f.size > 0 && f.size <= PL_MTG_FILE_MAX);
  if (!ok.length) return;
  let st;
  try { st = await _plMtgStorage(); } catch (e) { window._libFail('fbstorage')(e); return; }
  ok.forEach(f => {
    const key = _plMtgTodoId();
    const safe = f.name.replace(/[\\/#?\[\]*\u0000-\u001f]/g, '_').slice(-150) || 'file';
    const path = `meetingFiles/${key}/${safe}`;
    _plMtgUploads[key] = { name: f.name, pct: 0, d };
    const task = st.ref(path).put(f, {
      contentType: f.type || 'application/octet-stream',
      contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      customMetadata: { by: currentUser?.id || '' },
    });
    task.on('state_changed',
      s => { const u = _plMtgUploads[key]; if (u) { u.pct = s.totalBytes ? Math.floor(s.bytesTransferred / s.totalBytes * 100) : 0; _plMtgFilesRefresh(); } },
      e => {
        delete _plMtgUploads[key]; _plMtgFilesRefresh();
        console.error('[회의록] 첨부파일 올리기 실패', f.name, e);
        toast(`'${f.name}' 올리기에 실패했어요` + (e?.code === 'storage/unauthorized' ? ' (권한이 없어요 — 로그아웃 후 다시 로그인해 보세요)' : ' — 인터넷 연결을 확인하고 다시 올려 주세요'), 'err', 8000);
      },
      () => {
        delete _plMtgUploads[key];
        if (_plMtg !== d) { _plMtgFileDelPaths([path]); return; } // 다 올라가기 전에 창을 닫았으면 버림
        d.files.push({ name: f.name, path, size: f.size, type: f.type || '', by: currentUser?.name || '', at: new Date().toISOString() });
        (d._sessUp = d._sessUp || []).push(path);
        _plMtgTmpSoon();
        _plMtgFilesRefresh();
      });
  });
  _plMtgFilesRefresh();
}
function _plMtgFileRemove(i) {
  const d = _plMtg;
  const f = d?.files?.[i];
  if (!f) return;
  if (!confirm(`'${f.name}' 파일을 뺄까요?`)) return;
  d.files.splice(i, 1);
  const fresh = !d.id || (d._sessUp || []).includes(f.path); // 저장된 회의록에 없는 파일 → 바로 지움
  if (fresh) { _plMtgFileDelPaths([f.path]); d._sessUp = (d._sessUp || []).filter(p => p !== f.path); }
  _plMtgTmpSoon();
  _plMtgFilesRefresh();
}
// 파일 열기(읽기 창·나의 일지 펼침): 받을 주소를 묻는 동안 팝업이 막히지 않게 빈 창을 먼저 연다
function plMtgFileOpen(logId, i) {
  const l = PL_LOGS.find(x => x.id === logId);
  const f = l?.meeting?.files?.[i];
  if (!f) return;
  const w = window.open('', '_blank');
  if (w) { try { w.document.title = f.name; w.document.body.innerHTML = '<p style="font:14px sans-serif;color:#666;padding:20px">파일을 여는 중…</p>'; } catch (e) {} }
  _plMtgStorage().then(st => st.ref(f.path).getDownloadURL()).then(url => {
    if (w) { w.opener = null; w.location.href = url; } else location.href = url;
  }).catch(e => {
    if (w) w.close();
    console.error('[회의록] 첨부파일 열기 실패', f.path, e);
    toast(e?.code === 'storage/object-not-found' ? '파일이 지워져서 열 수 없어요' : '파일을 열지 못했어요. 다시 눌러 주세요.', 'err', 7000);
  });
}
function _plMtgFilesViewHtml(l) {
  const files = l.meeting?.files || [], esc = _escHtml;
  if (!files.length) return '';
  return `<div class="pl-mv-files">${files.map((f, i) => `<button type="button" class="pl-mv-file" onclick="event.stopPropagation();plMtgFileOpen('${esc(l.id)}',${i})" title="${esc(f.name)} 열기">${_plMtgFileIcon(f.name)} <span class="pl-mv-fname">${esc(f.name)}</span><span class="pl-mv-fsize">${_plMtgFileSize(f.size)}</span></button>`).join('')}</div>`;
}
function _plMtgActHint() {
  const el = document.getElementById('pl-m-act-hint');
  if (!el || !_plMtg) return;
  const { items, warns } = _plMtgParseActions(_plMtg.actText, _plMtg);
  if (!items.length) { el.innerHTML = ''; return; }
  const esc = _escHtml;
  el.innerHTML = `<div class="pl-m-hint ok" style="margin-bottom:2px;">→ ${items.length}건</div>`
    + items.map(t => `<div class="pl-m-actrow"><span class="pl-m-actt">· ${esc(t.text)}</span><span class="pl-m-acto">— ${t.ownerId ? esc(t.ownerName) : `${esc(_plMtg.writerName)}(작성자)`}${t.due ? ` · ~${esc(_plMtgFmtWhen(t.due, ''))}` : ''}</span></div>`).join('')
    + warns.map(w => `<div class="pl-m-hint bad">⚠ ${esc(w)}</div>`).join('');
}

// ── 내용 칸 서식(2026-12-11, 사용자 확정 A안): 저장은 글자 그대로(검색·챗봇·알림 영향 없음), 기호만 넣고 보여줄 때 꾸밈 ──
// 기호: '## 소제목' · '**굵게**' · '- 글머리'(•·*·ㄴ도) · '1. 번호'(1)도) · 앞 공백 2칸 = 한 단계 들여쓰기 · '---' 구분선 · http 주소는 링크.
// 입력 편의: 도구 줄, Ctrl+B, 목록 줄에서 Enter = 다음 항목 자동(빈 항목에서 Enter = 목록 끝), Tab/Shift+Tab = 들여쓰기.
// 바꿀 때는 execCommand('insertText')로 넣어 Ctrl+Z(되돌리기)가 그대로 먹게 함(안 되는 브라우저는 값 직접 교체).
function _plMdReplace(ta, from, to, text, selFrom, selTo) {
  ta.focus();
  ta.setSelectionRange(from, to);
  let ok = false;
  try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
  if (!ok || ta.value.slice(from, from + text.length) !== text) ta.setRangeText(text, from, to, 'end');
  ta.setSelectionRange(selFrom ?? from + text.length, selTo ?? selFrom ?? from + text.length);
  _plMtgSet('raw', ta.value);
}
function _plMdLineRange(v, s, e) {
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let le = v.indexOf('\n', e > s && v[e - 1] === '\n' ? e - 1 : e);
  if (le < 0) le = v.length;
  return [ls, le];
}
function _plMdApply(kind) {
  const ta = document.getElementById('pl-m-raw');
  if (!ta || ta.style.display === 'none') return;
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  if (kind === 'b') {
    const sel = v.slice(s, e);
    if (/^\*\*[\s\S]*\*\*$/.test(sel) && sel.length >= 4) { _plMdReplace(ta, s, e, sel.slice(2, -2), s, e - 4); return; }
    const inner = sel || '굵게';
    _plMdReplace(ta, s, e, `**${inner}**`, s + 2, s + 2 + inner.length);
    return;
  }
  if (kind === 'hr') {
    const atLineStart = s === 0 || v[s - 1] === '\n';
    const txt = `${atLineStart ? '' : '\n'}---\n`;
    _plMdReplace(ta, s, e, txt);
    return;
  }
  const [ls, le] = _plMdLineRange(v, s, e);
  const lines = v.slice(ls, le).split('\n');
  const strip = l => l.replace(/^(\s*)#{1,3}\s+/, '$1').replace(PL_MD_BULLET, '$1').replace(PL_MD_NUM, '$1');
  const has = { h: l => /^\s*#{1,3}\s+/.test(l), ul: l => PL_MD_BULLET.test(l), ol: l => PL_MD_NUM.test(l) }[kind];
  const nonEmpty = lines.filter(l => l.trim());
  const allHave = nonEmpty.length && nonEmpty.every(has);
  let n = 0;
  const out = lines.map(l => {
    if (!l.trim()) return l;
    const base = strip(l);
    if (allHave) return base; // 이미 다 그 서식이면 벗기기
    const ind = base.match(/^\s*/)[0], body = base.slice(ind.length);
    return kind === 'h' ? `## ${body}` : kind === 'ul' ? `${ind}- ${body}` : `${ind}${++n}. ${body}`;
  });
  const txt = out.join('\n');
  _plMdReplace(ta, ls, le, txt, ls, ls + txt.length);
}
function _plMdIndent(dir) {
  const ta = document.getElementById('pl-m-raw');
  if (!ta || ta.style.display === 'none') return;
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  const [ls, le] = _plMdLineRange(v, s, e);
  const out = v.slice(ls, le).split('\n').map(l => dir > 0 ? (l.trim() ? '  ' + l : l) : l.replace(/^ {1,2}/, ''));
  const txt = out.join('\n');
  _plMdReplace(ta, ls, le, txt, ls, ls + txt.length);
}
function _plMdKey(e) {
  const ta = e.target;
  if (e.isComposing || e.keyCode === 229) return;
  if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); _plMdApply('b'); return; }
  const v = ta.value, s = ta.selectionStart;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  const line = v.slice(ls, s);
  const isList = PL_MD_BULLET.test(line) || PL_MD_NUM.test(line);
  if (e.key === 'Tab' && isList) { e.preventDefault(); _plMdIndent(e.shiftKey ? -1 : 1); return; }
  if (e.key === 'Enter' && !e.shiftKey && s === ta.selectionEnd && isList) {
    const m = line.match(PL_MD_BULLET) || line.match(PL_MD_NUM);
    if (!line.slice(m[0].length).trim()) { e.preventDefault(); _plMdReplace(ta, ls, s, ''); return; } // 빈 항목에서 Enter = 목록 끝
    e.preventDefault();
    const next = PL_MD_NUM.test(line) ? `${m[1]}${+m[2] + 1}. ` : `${m[1]}${m[2]} `;
    _plMdReplace(ta, s, s, '\n' + next);
  }
}
function _plMdTogglePreview() {
  const ta = document.getElementById('pl-m-raw'), pv = document.getElementById('pl-md-preview'), btn = document.getElementById('pl-md-prevbtn');
  if (!ta || !pv) return;
  const on = pv.style.display === 'none';
  if (on) { pv.innerHTML = _plMdHtml(ta.value) || '<span class="form-hint">내용 없음</span>'; pv.style.minHeight = ta.offsetHeight + 'px'; }
  pv.style.display = on ? '' : 'none';
  ta.style.display = on ? 'none' : '';
  btn?.classList.toggle('on', on);
  if (btn) btn.textContent = on ? '편집' : '미리보기';
  document.querySelectorAll('.pl-md-bar button:not(.pl-md-prev)').forEach(b => { b.disabled = on; });
  if (!on) ta.focus();
}
// 글자 → 보여줄 HTML(읽기 창·새 창·상세 펼침 공용). 한 줄 = 한 블록.
// 글자 칸(서식 도구)과 편집기(Toast UI)가 쓰는 기호를 둘 다 읽음: 제목 #~######, **굵게**, *기울임*, ~~취소선~~, [글](주소), 맨 주소,
// 목록(- * • · ㄴ / 1. 1)), 할 일 목록([ ] [x]), 인용(>), 구분선(--- *** ___), 편집기가 넣는 <br>, 역슬래시 이스케이프(\*).
// 목록 들여쓰기는 칸 수가 아니라 '앞 항목보다 더 들어갔는지'로 단계를 셈(글자 칸 2칸·편집기 3~4칸 둘 다 맞게).
function _plMdHtml(text, q) {
  const inline = raw => {
    const keep = []; // 이스케이프된 기호는 꾸밈에 안 쓰이게 잠시 빼 둠
    let s = String(raw).replace(/<br\s*\/?>/gi, '\n').replace(/\\([\\`*_{}\[\]()#+\-.!|~<>])/g, (m, c) => { keep.push(c); return `\u0001${keep.length - 1}\u0001`; });
    let h = q ? _plHighlight(s, q) : _escHtml(s);
    h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*(?!\s)([^*]+?)\*(?!\w)/g, '$1<i>$2</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
    if (!q) {
      const links = [];
      h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => { links.push(`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`); return `\u0002${links.length - 1}\u0002`; });
      h = h.replace(/(https?:\/\/[^\s<\u0002]+[^\s<.,)\]\u0002])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
      h = h.replace(/\u0002(\d+)\u0002/g, (m, i) => links[+i]);
    }
    return h.replace(/\u0001(\d+)\u0001/g, (m, i) => _escHtml(keep[+i]));
  };
  const stack = []; // 목록 들여쓰기 칸 수
  const levelOf = n => { while (stack.length && stack[stack.length - 1] >= n) stack.pop(); const lv = stack.length; stack.push(n); return Math.min(lv, 6); };
  const width = sp => sp.replace(/\t/g, '    ').length;
  return String(text || '').replace(/\r\n?/g, '\n').split('\n').map(line => {
    if (!line.trim() || /^\s*<br\s*\/?>\s*$/i.test(line)) return '<div class="md-gap"></div>';
    let m;
    if (/^\s*([-*_=])(\s*\1){2,}\s*$/.test(line)) { stack.length = 0; return '<hr class="md-hr">'; }
    if ((m = line.match(/^\s*(#{1,6})\s+(.*)$/))) { stack.length = 0; return `<div class="md-h md-h${Math.min(3, m[1].length)}">${inline(m[2])}</div>`; }
    if ((m = line.match(/^\s*>\s?(.*)$/))) { stack.length = 0; return `<div class="md-q">${inline(m[1])}</div>`; }
    const li = line.match(PL_MD_BULLET), ol = !li && line.match(PL_MD_NUM);
    if (li || ol) {
      const mm = li || ol;
      const lv = levelOf(width(mm[1]));
      let body = line.slice(mm[0].length), mk = li ? (mm[2] === 'ㄴ' ? 'ㄴ' : '•') : `${mm[2]}.`, cls = li ? 'md-mk' : 'md-mk md-num';
      const task = body.match(/^\[([ xX])\]\s+/);
      if (task) { const on = task[1] !== ' '; mk = on ? '☑' : '☐'; cls = 'md-mk md-task' + (on ? ' on' : ''); body = body.slice(task[0].length); }
      return `<div class="md-li${task && task[1] !== ' ' ? ' md-done' : ''}" style="margin-left:${lv * 18}px"><span class="${cls}">${mk}</span><span>${inline(body)}</span></div>`;
    }
    const sp = line.match(/^\s*/)[0];
    if (!sp) stack.length = 0;
    const lv = sp && stack.length ? Math.min(stack.length, 6) : 0; // 목록 아래 들여쓴 줄 = 그 항목에 딸린 글
    return `<div class="md-p"${lv ? ` style="margin-left:${lv * 18}px"` : ''}>${inline(line.trim())}</div>`;
  }).join('');
}
// 새 창(따로 뜨는 문서)에 넣는 서식 스타일 — 읽기 창 .pl-md 와 같게

// ── 내용 칸 = 노션처럼 바로 꾸며져 보이는 편집기(2026-12-11, 사용자 확정) ──
// · Toast UI Editor 3.2.3(NHN, MIT, 한글 입력 안정) 위지윅 모드. 회의록 작성 창을 처음 열 때만 받음(본체 534KB+스타일 165KB, 첫 화면 영향 없음).
// · 저장은 그대로 글자(마크다운) — getMarkdown()을 meeting.raw에. 검색·챗봇·알림·읽기 창(_plMdHtml) 그대로.
// · 받는 동안·받기 실패 시엔 아래 글자 칸+서식 도구(위 '내용 칸 서식')로 씀 — 실패해도 회의록은 쓸 수 있음.
// · usageStatistics:false — 편집기 회사로 사용 통계를 보내지 않게.
function _plTuiLoad() {
  if (window.toastui?.Editor) return Promise.resolve();
  if (_plTuiP) return _plTuiP;
  if (!document.getElementById('pl-tui-css')) {
    const l = document.createElement('link');
    l.id = 'pl-tui-css'; l.rel = 'stylesheet'; l.href = 'https://uicdn.toast.com/editor/3.2.3/toastui-editor.min.css';
    document.head.appendChild(l);
  }
  _plTuiP = window._libLoad('tui').then(() => new Promise(res => {
    const s = document.createElement('script'); // 한국어(도구 줄 안내) — 없어도 편집기는 됨
    s.src = 'https://uicdn.toast.com/editor/3.2.3/i18n/ko-kr.min.js'; // crossOrigin 붙이면 막힘(uicdn은 CORS 머리 없음)
    s.onload = s.onerror = () => res();
    document.head.appendChild(s);
  })).catch(e => { _plTuiP = null; throw e; });
  return _plTuiP;
}
function _plTuiDestroy() {
  _plTuiSeq++;
  if (_plTui) { try { _plTui.destroy(); } catch (e) { /* 무시 */ } _plTui = null; }
}
function _plTuiMount() {
  if (!window._libLoad) return;
  const seq = ++_plTuiSeq;
  _plTuiLoad().then(() => {
    if (seq !== _plTuiSeq || !_plMtg) return; // 그사이 창을 닫았거나 다시 그림
    const host = document.getElementById('pl-tui'), fallback = document.getElementById('pl-md-ed'), ta = document.getElementById('pl-m-raw');
    if (!host || !fallback) return;
    if (ta && document.activeElement === ta && ta.value !== (_plMtg.raw || '')) _plMtg.raw = ta.value;
    const ed = new window.toastui.Editor({
      el: host, height: '420px', minHeight: '260px',
      initialEditType: 'wysiwyg', hideModeSwitch: true, previewStyle: 'tab',
      initialValue: _plMtg.raw || '', placeholder: '회의 내용',
      language: 'ko-KR', usageStatistics: false, autofocus: false,
      toolbarItems: [['heading', 'bold', 'strike'], ['ul', 'ol', 'task', 'indent', 'outdent'], ['hr', 'quote', 'link']],
      events: { change: () => { if (_plTui === ed && _plMtg) _plMtgSet('raw', ed.getMarkdown()); } },
    });
    _plTui = ed;
    host.style.display = '';
    fallback.style.display = 'none';
  }).catch(e => {
    console.warn('[회의록] 편집기를 못 불러와 글자 칸으로 씀', e);
  });
}

// 상대 회사·우리 쪽 참석자는 메일 받는 사람 칸처럼 — 고른 이름이 입력칸 안에 네모 태그로 붙고, 그 뒤에 이어서 검색(12-10 사용자 피드백: 동그란 라벨 X)
function _plMtgPartyChipsHtml() {
  const esc = _escHtml;
  return _plMtg.parties.map((p, i) => `<span class="pl-m-tok${p.registered ? '' : ' unreg'}" title="${esc(_plMtgPartyKindLabel(p))}">${esc(_plMtgPartyLabel(p))}${p.registered ? '' : `
      <select class="pl-m-kindsel" onchange="_plMtgPartyKind(${i},this.value)" title="대시보드에 없는 회사 — 어떤 회사인지"><option value="">미등록</option><option value="media" ${p.kind === 'media' ? 'selected' : ''}>매체 후보</option><option value="advertiser" ${p.kind === 'advertiser' ? 'selected' : ''}>광고주 후보</option></select>`}<span class="pl-m-tokx" onclick="_plMtgPartyRemove(${i})" title="빼기">✕</span></span>`).join('');
}
function _plMtgUserChipsHtml() {
  const esc = _escHtml;
  const writer = _plMtg.id ? (PL_LOGS.find(l => l.id === _plMtg.id)?.writer || '') : (currentUser?.name || '');
  return `<span class="pl-m-tok me" title="작성자는 자동으로 들어가요">${esc(writer)}(작성자)</span>`
    + _plMtg.internal.map((c, i) => `<span class="pl-m-tok">${esc(c.name)}<span class="pl-m-tokx" onclick="_plMtgUserRemove(${i})" title="빼기">✕</span></span>`).join('');
}
function _plMtgFormHtml() {
  const d = _plMtg, esc = _escHtml;
  return `
  <div class="pl-m-form">
    <label class="pl-m-k" for="pl-m-when">일시 *</label>
    <div><input type="text" class="form-input" id="pl-m-when" value="${esc(d.whenText || '')}" placeholder="예) 26.12.08(화) 오전 10시, 12월 8일 오후 3시 반" oninput="_plMtgSet('whenText',this.value)">
      <div id="pl-m-when-hint" class="pl-m-hint"></div></div>
    <label class="pl-m-k" for="pl-m-place">장소</label>
    <div><input type="text" class="form-input" id="pl-m-place" value="${esc(d.place || '')}" placeholder="예) 엑스비온 공유오피스 / 화상 / 전화" oninput="_plMtgSet('place',this.value)"></div>

    <label class="pl-m-k" for="pl-m-ttl">제목 *</label>
    <div class="pl-m-wide"><input type="text" class="form-input" id="pl-m-ttl" maxlength="60" value="${esc(d.title || '')}" placeholder="예) 엑스비온 보험 제휴 미팅" oninput="_plMtgSet('title',this.value)"></div>

    <label class="pl-m-k" for="pl-m-party">상대 회사 *</label>
    <div><div class="pl-m-tokbox" onclick="if(event.target===this)document.getElementById('pl-m-party').focus()">
        <span id="pl-m-parties" class="pl-m-toks">${_plMtgPartyChipsHtml()}</span>
        <input type="text" class="pl-m-tokin" id="pl-m-party" autocomplete="off" placeholder="광고주·브랜드·매체 검색 (없으면 이름 입력 후 '대시보드에 없는 회사로 넣기')"
          oninput="_plMtgPartySearch(this)" onfocus="_plMtgPartySearch(this)" onkeydown="_plMtgTokKey(event,'party')"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-m-party-list');if(l)l.style.display='none';},150)">
      </div>
      <div class="combo-list" id="pl-m-party-list" style="display:none;"></div></div>
    <label class="pl-m-k" for="pl-m-ext">외부 참석자</label>
    <div><input type="text" class="form-input" id="pl-m-ext" value="${esc(d.external || '')}" placeholder="예) 김태경 대표(엑스비온) — 여러 명은 쉼표로" oninput="_plMtgSet('external',this.value)"></div>

    <label class="pl-m-k" for="pl-m-user">우리 쪽 참석자</label>
    <div class="pl-m-wide"><div class="pl-m-tokbox" onclick="if(event.target===this)document.getElementById('pl-m-user').focus()">
        <span id="pl-m-internal" class="pl-m-toks">${_plMtgUserChipsHtml()}</span>
        <input type="text" class="pl-m-tokin" id="pl-m-user" autocomplete="off" placeholder="이름 검색 (공동작업자로 저장, 처음 한 번 알림)"
          oninput="_plMtgUserSearch(this)" onfocus="_plMtgUserSearch(this)" onkeydown="_plMtgTokKey(event,'user')"
          onblur="setTimeout(()=>{const l=document.getElementById('pl-m-user-list');if(l)l.style.display='none';},150)">
      </div>
      <div class="combo-list" id="pl-m-user-list" style="display:none;"></div></div>

    <label class="pl-m-k" for="pl-m-raw">내용</label>
    <div class="pl-m-wide"><div id="pl-tui" class="pl-tui" style="display:none;"></div><div class="pl-md-ed" id="pl-md-ed">
      <div class="pl-md-bar" role="toolbar" aria-label="서식">
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdApply('h')" title="소제목 (줄 앞에 ##)"><b>제목</b></button>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdApply('b')" title="굵게 (Ctrl+B)"><b>B</b></button>
        <span class="pl-md-sep"></span>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdApply('ul')" title="글머리 목록 (줄 앞에 -)">• 목록</button>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdApply('ol')" title="번호 목록 (줄 앞에 1.)">1. 번호</button>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdIndent(1)" title="들여쓰기 (Tab)">→</button>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdIndent(-1)" title="내어쓰기 (Shift+Tab)">←</button>
        <span class="pl-md-sep"></span>
        <button type="button" onmousedown="event.preventDefault()" onclick="_plMdApply('hr')" title="구분선 (---)">― 구분선</button>
        <button type="button" class="pl-md-prev" id="pl-md-prevbtn" onclick="_plMdTogglePreview()">미리보기</button>
      </div>
      <textarea class="form-input pl-m-raw" id="pl-m-raw" placeholder="회의 내용" oninput="_plMtgSet('raw',this.value)" onkeydown="_plMdKey(event)">${esc(d.raw || '')}</textarea>
      <div class="pl-md pl-md-preview" id="pl-md-preview" style="display:none;"></div>
    </div></div>

    <label class="pl-m-k" for="pl-m-t-0">액션 아이템</label>
    <div class="pl-m-wide"><textarea class="form-input pl-m-act" id="pl-m-act" placeholder="할 일 / 담당자 / 기한 — 한 줄에 하나씩&#10;예) 단가표 전달 / 김철수 / 12.12&#10;담당자를 안 쓰면 내가 담당, 기한은 필수가 아니에요" oninput="_plMtgSet('actText',this.value);_plMtgActHint()">${esc(d.actText || '')}</textarea>
      <div id="pl-m-act-hint" class="pl-m-acthint"></div></div>

    <label class="pl-m-k" for="pl-m-file">첨부파일</label>
    <div class="pl-m-wide"><div class="pl-m-drop" onclick="document.getElementById('pl-m-file').click()"
        ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="_plMtgFileDrop(event)">
        📎 파일을 끌어다 놓거나 눌러서 고르기 <span class="form-hint">한 파일 10MB까지 · 여러 개 가능</span></div>
      <input type="file" id="pl-m-file" multiple style="display:none;" onchange="_plMtgFilePick(this)">
      <div id="pl-m-files" class="pl-m-files">${_plMtgFilesEditHtml()}</div></div>
  </div>`;
}
// 태그 칸 키: 목록 이동·선택은 콤보 그대로, 빈 칸에서 Backspace면 마지막 태그 빼기
function _plMtgTokKey(e, kind) {
  const listId = kind === 'party' ? 'pl-m-party-list' : 'pl-m-user-list';
  if (_plComboKeyNav(e, listId)) return;
  if (e.key === 'Backspace' && !e.target.value && _plMtg) {
    const arr = kind === 'party' ? _plMtg.parties : _plMtg.internal;
    if (arr.length) { arr.pop(); _plMtgRenderChips(); _plMtgTmpSoon(); e.preventDefault(); }
  }
}

// ── 상대 회사 고르기 ──
function _plMtgPartySearch(input) {
  const list = document.getElementById('pl-m-party-list');
  if (!list || !_plMtg) return;
  const q = (input.value || '').trim();
  _plComboNavIndex['pl-m-party-list'] = -1;
  _plMtgPartyCache = q ? _plBlockSearchResults(q).filter(r => r.type === 'advertiser' || r.type === 'project' || r.type === 'media').slice(0, 20) : [];
  let html = _plMtgPartyCache.map((r, i) => `<div class="combo-item" onmousedown="_plMtgPartyPick(${i})">${_escHtml(r.label)} <span class="pl-ctype">${_escHtml(r.type === 'media' ? '매체' : r.type === 'project' ? '브랜드' : '광고주')}</span></div>`).join('');
  if (q && !_plMtgPartyCache.some(r => r.label === q)) {
    html += `<div class="combo-add" onmousedown="_plMtgPartyPickNew()">＋ "${_escHtml(q)}" 대시보드에 없는 회사로 넣기</div>`;
  }
  if (!html) { list.style.display = 'none'; return; }
  list.innerHTML = html;
  _plFloatCombo(input.closest('.pl-m-tokbox') || input, list);
  list.style.display = 'block';
}
function _plMtgPartyAdd(p) {
  const key = x => [x.type || '', x.seller || '', x.content || '', x.media || '', x.name || ''].join('|');
  if (_plMtg.parties.some(x => key(x) === key(p))) { toast('이미 넣은 회사예요', 'warn'); return; }
  _plMtg.parties.push(p);
  _plMtgRenderChips();
  _plMtgTmpSoon();
  const inp = document.getElementById('pl-m-party');
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 0); }
}
function _plMtgPartyPick(i) {
  const r = _plMtgPartyCache[i];
  if (!r || !_plMtg) return;
  _plMtgPartyAdd({ name: r.type === 'media' ? r.media : r.seller, type: r.type, seller: r.seller || null, content: r.content || null, media: r.media || null, registered: true, kind: r.type === 'media' ? 'media' : 'advertiser' });
}
function _plMtgPartyPickNew() {
  const q = (document.getElementById('pl-m-party')?.value || '').trim();
  if (!q || !_plMtg) return;
  _plMtgPartyAdd({ name: q, type: '', seller: null, content: null, media: null, registered: false, kind: '' });
}
function _plMtgPartyKind(i, v) { const p = _plMtg?.parties?.[i]; if (!p) return; p.kind = v; _plMtgRenderChips(); _plMtgTmpSoon(); }
function _plMtgPartyRemove(i) { _plMtg?.parties?.splice(i, 1); _plMtgRenderChips(); _plMtgTmpSoon(); }

// ── 우리 쪽 참석자 ──
function _plMtgUserSearch(input) {
  const list = document.getElementById('pl-m-user-list');
  if (!list || !_plMtg) return;
  const q = (input.value || '').trim();
  _plComboNavIndex['pl-m-user-list'] = -1;
  const meId = _plMtg.id ? (PL_LOGS.find(l => l.id === _plMtg.id)?.writerId || '') : (currentUser?.id || '');
  const chosen = new Set([meId, ..._plMtg.internal.map(c => c.id)]);
  _plMtgUserCache = q ? USERS.filter(u => u.name && !chosen.has(u.id) && _plTokenMatch(`${u.name} ${u.bonbu || ''} ${u.dept || ''}`, q)).slice(0, 15) : [];
  if (!_plMtgUserCache.length) { list.style.display = 'none'; return; }
  list.innerHTML = _plMtgUserCache.map((u, i) => `<div class="combo-item" onmousedown="_plMtgUserPick(${i})">${_escHtml(u.name)} <span class="pl-ctype">${_escHtml([u.bonbu, u.dept].filter(Boolean).join(' '))}</span></div>`).join('');
  _plFloatCombo(input.closest('.pl-m-tokbox') || input, list);
  list.style.display = 'block';
}
function _plMtgUserPick(i) {
  const u = _plMtgUserCache[i];
  if (!u || !_plMtg) return;
  _plMtg.internal.push({ id: u.id, name: u.name });
  _plMtgRenderChips();
  _plMtgTmpSoon();
  const inp = document.getElementById('pl-m-user');
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 0); }
}
function _plMtgUserRemove(i) { _plMtg?.internal?.splice(i, 1); _plMtgRenderChips(); _plMtgTmpSoon(); }

// ── 저장 ──
function _plMtgValidate(d) {
  if (!(d.whenText || '').trim()) return '일시를 입력해주세요.';
  if (!_plMtgParseWhen(d.whenText).date) return '일시에서 날짜를 못 알아봤어요.\n예) 12/8 14:30, 26.12.08 오전 10시 처럼 써 주세요.';
  if (!(d.title || '').trim()) return '제목을 입력해주세요.';
  if ((d.title || '').trim().length > 60) return '제목은 60자 이하로 입력해주세요.';
  if (!d.parties.length) return '상대 회사를 하나 이상 넣어주세요.';
  return '';
}
// 기존 화면(일지 목록의 'ㄴ' 줄·챗봇)에서 읽히는 줄 — 회의록 칸에서 만든다(내용 전체는 길어서 'ㄴ' 줄에 넣지 않음, 펼치면 보임)
function _plMtgGenDetail(m) {
  const out = [];
  const when = _plMtgFmtWhen(m.date, m.time);
  if (when || m.place) out.push({ label: '일시·장소', text: [when, m.place].filter(Boolean).join(' · ') });
  const ours = [m.writerName, ...(m.internalNames || [])].filter(Boolean).join(', ');
  const att = [(m.external || []).join(', '), ours ? `우리 쪽 ${ours}` : ''].filter(Boolean).join(' / ');
  if (att) out.push({ label: '참석', text: att });
  if ((m.summary || '').trim()) out.push({ label: '요약', text: m.summary.trim() });
  (m.terms || []).forEach(t => out.push({ label: '조건', text: `${t.item ? t.item + ': ' : ''}${t.value || ''}${t.tag ? ` (${t.tag})` : ''}` }));
  (m.todos || []).forEach(t => out.push({ label: '할 일', text: `${t.done ? '✓ ' : ''}${t.text}${t.ownerName ? ' — ' + t.ownerName : ''}${t.due ? ' ~' + t.due : ''}${t.done ? ' (완료)' : ''}` }));
  return out;
}
function _plMtgBuildFields(d, base) {
  const parties = d.parties.map(p => Object.assign({ name: p.name || '', type: p.type || '', seller: p.seller || null, content: p.content || null, media: p.media || null, registered: !!p.registered, kind: p.kind || '' }, p.origName ? { origName: p.origName } : {}));
  const reg = parties.filter(p => p.registered);
  const first = reg[0] || null;
  const scope = first ? first.type : 'meeting';
  const extraMedia = reg.filter(p => p.type === 'media' && p !== first).map(p => p.media);
  const collaborators = d.internal.filter(c => c && c.id && c.id !== base.writerId).map(c => ({ id: c.id, name: c.name }));
  const { date, time } = _plMtgParseWhen(d.whenText);
  const om = base.meeting || {};
  // 액션 아이템: 빈 줄은 버림. 완료 표시는 id로 이어받음(작성 창에서 글을 고쳐도 유지, 완료 체크는 '내 할 일'에서)
  const prevById = new Map((om.todos || []).filter(t => t.id).map(t => [t.id, t]));
  const prevByText = new Map((om.todos || []).map(t => [t.text, t]));
  const todos = _plMtgParseActions(d.actText, Object.assign({}, d, { writerId: base.writerId, writerName: base.writer })).items.map(t => {
    const p = prevById.get(t.id) || prevByText.get(t.text);
    return {
      id: p?.id || _plMtgTodoId(), text: t.text,
      ownerId: t.ownerId || base.writerId || '', ownerName: t.ownerName || (t.ownerId ? '' : base.writer) || '',
      due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : '',
      done: !!p?.done, doneAt: p?.doneAt || null, doneBy: p?.doneBy || null,
    };
  });
  const meeting = {
    v: 2,
    whenText: (d.whenText || '').trim(), date, time,
    place: (d.place || '').trim(),
    parties,
    external: _plMtgSplit(d.external),
    raw: d.raw || '',
    actions: todos.map(t => t.text).join('\n'), // 예전 형식(글 한 칸) 읽는 곳 대비
    todos,
    files: (d.files || []).map(f => ({ name: f.name || '', path: f.path, size: +f.size || 0, type: f.type || '', by: f.by || '', at: f.at || '' })).filter(f => f.path),
    // 지금 창엔 없는 예전 칸 — 값이 있으면 그대로(1단계 첫 판에서 쓴 회의록 대비)
    summary: om.summary || '', terms: om.terms || [], mentions: om.mentions || [],
    aiOrig: om.aiOrig || null, // 2단계(AI 칸 나누기)에서 채움
  };
  const gen = _plMtgGenDetail(Object.assign({}, meeting, { writerName: base.writer, internalNames: collaborators.map(c => c.name) }));
  const kept = (base.detail || []).filter(x => !PL_MTG_GEN_LABELS.has(x.label));
  return {
    kind: 'meeting', logType: '회의',
    logDate: date,
    scope, seller: first && first.type !== 'media' ? first.seller : null,
    content: first && first.type === 'project' ? first.content : null,
    media: first && first.type === 'media' ? first.media : null,
    product: null, campaignId: null, refCampaignIds: [],
    refMediaNames: [...new Set(extraMedia.filter(Boolean))],
    summary: d.title.trim().slice(0, 60),
    detail: [...gen, ...kept],
    progress: null,
    collaborators,
    meeting,
  };
}
// 할 일 담당자 지정 알림(2026-12-11, 사용자 확정): 새로 맡게 된 사람에게만(새 할 일이거나 담당자가 바뀐 할 일), 사람당 1건으로 묶음.
// 내가 나에게 맡긴 건 알림 없음. 🔔과 슬랙 DM(notifyToSlack)이 같은 문서를 씀 — 슬랙 [바로가기] 링크는 functions PL_NOTIF_TYPES에 'pl_todo'가 있어야 붙음.
function _plMtgNotifyTodos(logId, title, prevTodos, todos) {
  const prevOwner = new Map((prevTodos || []).filter(t => t.id).map(t => [t.id, t.ownerId || '']));
  const prevByText = new Map((prevTodos || []).map(t => [t.text, t.ownerId || ''])); // id 없던 12-10 할 일 대비
  const byOwner = new Map();
  (todos || []).forEach(t => {
    if (!t.ownerId || t.ownerId === currentUser?.id || t.done) return;
    if (prevOwner.has(t.id) ? prevOwner.get(t.id) === t.ownerId : prevByText.has(t.text)) return;
    if (!byOwner.has(t.ownerId)) byOwner.set(t.ownerId, []);
    byOwner.get(t.ownerId).push(t);
  });
  byOwner.forEach((list, uid) => {
    const items = list.map(t => `${t.text}${t.due ? ` (~${_plMtgFmtWhen(t.due, '')})` : ''}`).join(' / ');
    _fbSaveNotification(uid, 'pl_todo', `${currentUser?.name || ''}님이 회의록 "${title}"의 할 일 ${list.length}건을 회원님께 맡겼습니다: ${items}`, { logId, actorName: currentUser?.name });
  });
}
async function plMtgSave() {
  const d = _plMtg;
  if (!d) return;
  if (_plTui) { try { d.raw = _plTui.getMarkdown(); } catch (e) { console.warn('[회의록] 편집기 값 읽기 실패', e); } }
  const err = _plMtgValidate(d);
  if (err) { alert(err); return; }
  if (Object.values(_plMtgUploads).some(u => u.d === d)) { alert('파일을 올리는 중이에요. 다 올라간 뒤 저장해 주세요.'); return; }
  const actWarns = _plMtgParseActions(d.actText, d).warns;
  if (actWarns.length && !confirm('액션 아이템에서 못 알아본 부분이 있어요.\n\n' + actWarns.map(w => '· ' + w).join('\n') + '\n\n이대로 저장할까요?')) return;
  const btn = document.getElementById('pl-m-save');
  const isEdit = !!d.id;
  const old = isEdit ? PL_LOGS.find(l => l.id === d.id) : null;
  if (isEdit && !old) { toast('원래 회의록을 찾을 수 없어요. 새로고침 후 다시 열어 주세요.', 'err'); return; }
  if (!isEdit) {
    if (typeof _fbIdGuard === 'function' && !(await _fbIdGuard(['projectLogs']))) { _plMtgTmpSaveNow(); return; }
  }
  if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
  try {
    const now = new Date().toISOString();
    if (!isEdit) {
      const base = { writer: currentUser?.name || '', writerId: currentUser?.id || '', detail: [] };
      const doc = Object.assign({
        id: _plNextLogIdSeq()(),
        writer: base.writer, writerId: base.writerId,
        bonbu: currentUser?.bonbu || '', dept: currentUser?.dept || '',
        state: null, important: false, shared: false,
        hasImages: false, imageCount: 0, links: [], attachPath: null, attachName: null,
        threadId: null, continuedFromId: null, createdAt: now, updatedAt: now,
      }, _plMtgBuildFields(d, base));
      doc.searchText = _plBuildSearchText(doc);
      await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(_plDb('projectLogs').doc(doc.id).set(doc), 12000, '회의록 저장') : _plDb('projectLogs').doc(doc.id).set(doc));
      await _plLogHistoryCreate(doc.id);
      (doc.collaborators || []).forEach(c => {
        if (!c.id || c.id === currentUser?.id) return;
        _fbSaveNotification(c.id, 'pl_collab', `${currentUser?.name || ''}님이 회의록 "${doc.summary}"의 참석자(공동작업자)로 회원님을 넣었습니다.`, { logId: doc.id, actorName: currentUser?.name });
      });
      _plMtgNotifyTodos(doc.id, doc.summary, [], doc.meeting.todos);
      _plMtgTmpClear();
      _plMtg = null;
      closeModal('pl-modal-meeting');
      toast('✓ 회의록이 저장되었습니다', 'ok');
    } else {
      const base = { writer: old.writer, writerId: old.writerId, detail: old.detail || [], meeting: old.meeting || {} };
      const upd = Object.assign(_plMtgBuildFields(d, base), { updatedAt: now });
      const prevCollab = new Set((old.collaborators || []).map(c => c.id));
      await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(_plDb('projectLogs').doc(d.id).update(upd), 12000, '회의록 수정') : _plDb('projectLogs').doc(d.id).update(upd));
      // 이력: 바뀐 칸 이름만(내용 전체를 이력에 복사하지 않음)
      const om = old.meeting || {}, nm = upd.meeting;
      const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      const changed = [];
      if (old.summary !== upd.summary) changed.push({ field: 'summary', label: '제목', before: old.summary || '', after: upd.summary });
      if (old.logDate !== upd.logDate || !same(om.time, nm.time)) changed.push({ field: 'meeting.when', label: '일시', before: [om.date, om.time].filter(Boolean).join(' '), after: [nm.date, nm.time].filter(Boolean).join(' ') });
      if (!same(om.place, nm.place)) changed.push({ field: 'meeting.place', label: '장소', before: om.place || '', after: nm.place });
      if (!same(om.parties, nm.parties)) changed.push({ field: 'meeting.parties', label: '상대 회사', before: (om.parties || []).map(_plMtgPartyLabel).join(', '), after: nm.parties.map(_plMtgPartyLabel).join(', ') });
      if (!same(om.external, nm.external) || !same((old.collaborators || []).map(c => c.id), upd.collaborators.map(c => c.id))) changed.push({ field: 'meeting.attendees', label: '참석자', before: '', after: '' });
      if (!same(om.raw, nm.raw)) changed.push({ field: 'meeting.raw', label: '내용', before: '', after: '' });
      const todoSig = arr => (arr || []).map(t => [t.text, t.ownerId || old.writerId || '', t.due || '']); // 담당자 없던 예전 할 일 = 작성자
      if (!same(todoSig(om.todos), todoSig(nm.todos))) changed.push({ field: 'meeting.todos', label: '액션 아이템', before: '', after: '' });
      const filePaths = arr => (arr || []).map(f => f.path);
      if (!same(filePaths(om.files), filePaths(nm.files))) changed.push({ field: 'meeting.files', label: '첨부파일', before: (om.files || []).map(f => f.name).join(', '), after: nm.files.map(f => f.name).join(', ') });
      const keepPaths = new Set(filePaths(nm.files));
      _plMtgFileDelPaths(filePaths(om.files).filter(p => !keepPaths.has(p))); // 수정 창에서 뺀 예전 파일
      if (changed.length) {
        _plDb('projectLogHistory').add({ logId: d.id, changedBy: currentUser?.name || '', changedAt: now, changes: changed })
          .catch(e => console.error('[회의록] 이력 저장 실패', e));
      }
      upd.collaborators.forEach(c => {
        if (prevCollab.has(c.id) || c.id === currentUser?.id) return;
        _fbSaveNotification(c.id, 'pl_collab', `${currentUser?.name || ''}님이 회의록 "${upd.summary}"의 참석자(공동작업자)로 회원님을 넣었습니다.`, { logId: d.id, actorName: currentUser?.name });
      });
      _plMtgNotifyTodos(d.id, upd.summary, om.todos, nm.todos);
      _plMtg = null;
      closeModal('pl-modal-meeting');
      toast(changed.length ? '✓ 회의록을 수정했습니다' : '바뀐 내용이 없어요', changed.length ? 'ok' : 'warn');
    }
    plRenderActiveTab();
  } catch (e) {
    if (!isEdit) _plMtgTmpSaveNow();
    if (e?.fbTimeout) {
      if (typeof _fbStuckReport === 'function') _fbStuckReport('회의록 저장', 12000);
      toast('12초 동안 서버가 응답하지 않았어요. 새로고침(F5)한 뒤 회의록이 저장됐는지 먼저 확인해 주세요(다시 저장하면 두 번 들어갈 수 있어요).' + (isEdit ? '' : ' 쓴 내용은 이 브라우저에 임시저장돼 있어요.'), 'err', 12000);
    } else {
      console.error('[회의록] 저장 실패', e);
      toast('저장 중 오류가 발생했어요.' + (isEdit ? '' : ' 쓴 내용은 이 브라우저에 임시저장돼 있어서, 회의록 작성을 다시 열면 이어서 쓸 수 있어요.'), 'err', 9000);
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '저장'; }
  }
}
async function plMtgDelete() {
  const id = _plMtg?.id;
  if (!id) return;
  const before = PL_LOGS.some(l => l.id === id);
  await plDeleteLog(id);   // 확인 창·권한·보관(projectLogDeleted)은 일지와 같은 길
  // 확인 창에서 취소했으면 창을 그대로 둔다 — 삭제됐는지는 목록에서 사라졌는지로 본다
  setTimeout(() => { if (before && !PL_LOGS.some(l => l.id === id)) { _plMtg = null; closeModal('pl-modal-meeting'); } }, 300);
}

// ── 상세 펼침(어느 탭이든)에 붙는 회의록 칸: 상대 회사(미등록 표시)·내용 ──
function _plMtgDetailExtraHtml(log) {
  const m = log.meeting || {};
  const parties = (m.parties || []).map((p, i) => `<span class="pl-m-chip${p.registered ? '' : ' unreg'}">${_escHtml(_plMtgPartyLabel(p))} <span class="pl-m-chipk">${_escHtml(_plMtgPartyKindLabel(p))}</span>${p.registered || !_plCanEditLog(log) ? '' : `<button type="button" class="pl-m-linkbtn" onclick="event.stopPropagation();plMtgLinkOpen('${_escHtml(log.id)}',${i})" title="대시보드에 등록된 광고주·브랜드·매체와 연결">연결</button>`}</span>`).join(' ');
  const mentions = (m.mentions || []).length ? `<div class="form-hint" style="margin-top:4px;">언급된 이름(연결 안 함): ${(m.mentions || []).map(_escHtml).join(', ')}</div>` : '';
  const raw = (m.raw || '').trim()
    ? `<details class="pl-m-rawbox" onclick="event.stopPropagation();"><summary>회의 내용 보기</summary><div class="pl-m-body pl-md">${_plMdHtml(m.raw)}</div></details>` : '';
  // 회의록 진입점 숨김(2026-12-14): 일지 목록에서 회의록 펼쳤을 때 '📝 회의록에서 보기'·'↗ 새 창' 바로가기
  const go = '';
  // const go = PL_STATE.tab === 'meeting' ? '' : `<span style="margin-left:auto;display:inline-flex;gap:6px;"><button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation();plMtgGoTo('${_escHtml(log.id)}')" title="회의록 탭에서 이 회의록 열기">📝 회의록에서 보기</button><button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation();plMtgOpenWindow('${_escHtml(log.id)}')" title="이 회의록만 새 창으로">↗ 새 창</button></span>`;
  return `<div class="pl-m-detail" onclick="event.stopPropagation();">
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span class="form-hint" style="font-weight:700;">상대 회사</span>${parties || '<span class="td-dim">—</span>'}${go}</div>
      ${(m.files || []).length ? `<div style="margin-top:6px;">${_plMtgFilesViewHtml(log)}</div>` : ''}
      ${mentions}${raw}
    </div>`;
}

// ── 미등록 회사 연결(2026-12-11, 사용자 확정) ──
// · 매출처·매체를 저장하면(saveSeller/saveMedia 끝) 회의록에 '미등록'으로 적힌 같은 이름을 찾아 "연결할까요?" 띠를 띄운다.
//   이름 비교는 띄어쓰기·(주)·㈜·주식회사·대소문자 무시. 매출처는 회사명 또는 그 브랜드명과 같으면 후보(브랜드면 브랜드로 연결).
// · 이름이 달라 못 찾는 경우를 위해 상세 펼침의 미등록 회사 옆 [연결] 버튼으로 직접 골라 연결.
// · 연결하면 그 상대 회사만 registered:true로 바뀐다. 원래 적은 이름은 origName에 남김.
//   회의록이 아직 어디에도 안 붙어 있으면(scope:'meeting') 이 회사로 scope/seller/content/media를 채워 그 광고주·매체 일지에 보이게 하고,
//   이미 다른 회사에 붙어 있으면 매체는 refMediaNames에 더하고 광고주는 parties에만(두 번째 광고주 연결은 안 함 — 사용자 결정, 보통 한 곳과 미팅).
function _plMtgNormName(s) { return String(s || '').replace(/\(주\)|㈜|주식회사|\s+/g, '').toLowerCase(); }
function _plMtgTargetFromSearch(r) {
  return { type: r.type, seller: r.seller || null, content: r.content || null, media: r.media || null };
}
// kind: 'seller' | 'media', company: 저장된 이름 → [{logId, idx, name, target}]
function _plMtgUnregMatches(kind, company) {
  const names = new Map(); // 정규화 이름 → target
  if (kind === 'media') names.set(_plMtgNormName(company), { type: 'media', seller: null, content: null, media: company });
  else {
    const s = SELLER_DATA.find(x => x.company === company);
    (s?.brands || []).forEach(b => { if (b.name) names.set(_plMtgNormName(b.name), { type: 'project', seller: company, content: b.name, media: null }); });
    names.set(_plMtgNormName(company), { type: 'advertiser', seller: company, content: null, media: null }); // 회사명이 브랜드명과 같으면 광고주로
  }
  const out = [];
  PL_LOGS.forEach(l => {
    if (!_plIsMeeting(l)) return;
    (l.meeting?.parties || []).forEach((p, idx) => {
      if (p.registered) return;
      const t = names.get(_plMtgNormName(p.name));
      if (t) out.push({ logId: l.id, idx, name: p.name, target: t });
    });
  });
  return out;
}
function _plMtgOfferLink(kind, company) {
  if (!company || !currentUser) return;
  _plMtgEnsureLoaded();
  const items = _plMtgUnregMatches(kind, company);
  if (!items.length) return;
  _plMtgOfferItems = items;
  let bar = document.getElementById('pl-mtg-offer');
  if (!bar) { bar = document.createElement('div'); bar.id = 'pl-mtg-offer'; document.body.appendChild(bar); }
  const logs = [...new Set(items.map(x => x.logId))];
  const titles = logs.slice(0, 3).map(id => {
    const l = PL_LOGS.find(x => x.id === id);
    return `<li>${_escHtml(_plMtgFmtWhen(l?.meeting?.date || l?.logDate || '', ''))} ${_escHtml(l?.summary || id)}</li>`;
  }).join('') + (logs.length > 3 ? `<li>외 ${logs.length - 3}건</li>` : '');
  const names = [...new Set(items.map(x => x.name))].map(n => `'${_escHtml(n)}'`).join(', ');
  bar.innerHTML = `<div class="pl-mtg-offer">
      <div style="font-weight:700;margin-bottom:4px;">📝 ${names}(으)로 적힌 회의록 ${logs.length}건이 있어요</div>
      <div class="form-hint">방금 저장한 <b>${_escHtml(company)}</b>에 연결할까요? 연결하면 이 ${kind === 'media' ? '매체' : '광고주'}의 일지에도 보여요.</div>
      <ul>${titles}</ul>
      <div style="display:flex;gap:6px;justify-content:flex-end;">
        <button class="btn btn-outline btn-sm" onclick="_plMtgOfferClose()">나중에</button>
        <button class="btn btn-primary btn-sm" id="pl-mtg-offer-ok" onclick="_plMtgOfferAccept()">연결</button>
      </div></div>`;
  bar.style.display = '';
}
function _plMtgOfferClose() { const b = document.getElementById('pl-mtg-offer'); if (b) b.style.display = 'none'; _plMtgOfferItems = []; }
async function _plMtgOfferAccept() {
  const items = _plMtgOfferItems;
  if (!items.length) { _plMtgOfferClose(); return; }
  const btn = document.getElementById('pl-mtg-offer-ok');
  if (btn) { btn.disabled = true; btn.textContent = '연결 중…'; }
  const n = await _plMtgLinkParties(items);
  _plMtgOfferClose();
  if (n) toast(`✓ 회의록 ${n}건을 연결했어요`, 'ok');
}
// items: [{logId, idx, target}] → 연결한 회의록 수
async function _plMtgLinkParties(items) {
  const byLog = new Map();
  items.forEach(x => { if (!byLog.has(x.logId)) byLog.set(x.logId, []); byLog.get(x.logId).push(x); });
  let n = 0;
  for (const [logId, list] of byLog) {
    const log = PL_LOGS.find(l => l.id === logId);
    if (!log || !_plIsMeeting(log)) continue;
    const meeting = Object.assign({}, log.meeting || {});
    const parties = (meeting.parties || []).map(p => ({ ...p }));
    const changes = [];
    list.forEach(({ idx, target }) => {
      const p = parties[idx];
      if (!p || p.registered) return; // 그사이 다른 사람이 바꿨으면 건너뜀
      const before = p.name || '';
      Object.assign(p, {
        origName: p.origName || p.name || '',
        name: target.type === 'media' ? target.media : target.seller,
        type: target.type, seller: target.seller, content: target.content, media: target.media,
        registered: true, kind: target.type === 'media' ? 'media' : 'advertiser',
      });
      changes.push({ field: 'meeting.parties', label: '상대 회사 연결', before: `${before}(미등록)`, after: _plMtgPartyLabel(p) });
    });
    if (!changes.length) continue;
    meeting.parties = parties;
    const upd = { meeting, updatedAt: new Date().toISOString() };
    const reg = parties.filter(p => p.registered);
    if (!log.scope || log.scope === 'meeting') {
      const first = reg[0];
      Object.assign(upd, {
        scope: first.type,
        seller: first.type !== 'media' ? first.seller : null,
        content: first.type === 'project' ? first.content : null,
        media: first.type === 'media' ? first.media : null,
      });
      const extra = reg.filter(p => p !== first && p.type === 'media').map(p => p.media);
      upd.refMediaNames = [...new Set([...(log.refMediaNames || []), ...extra].filter(Boolean))];
    } else {
      const extra = reg.filter(p => p.type === 'media' && p.media !== log.media).map(p => p.media);
      upd.refMediaNames = [...new Set([...(log.refMediaNames || []), ...extra].filter(Boolean))];
    }
    try {
      await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(_plDb('projectLogs').doc(logId).update(upd), 12000, '회의록 연결') : _plDb('projectLogs').doc(logId).update(upd));
      _plDb('projectLogHistory').add({ logId, changedBy: currentUser?.name || '', changedAt: upd.updatedAt, changes })
        .catch(e => console.error('[회의록] 연결 이력 저장 실패', e));
      n++;
    } catch (e) {
      console.error('[회의록] 연결 실패', logId, e);
      toast(`회의록 ${logId} 연결 중 오류가 났어요. 새로고침 후 다시 해 주세요.`, 'err', 8000);
    }
  }
  if (n && typeof plRenderActiveTab === 'function' && document.getElementById('pl-tab-content')) plRenderActiveTab();
  return n;
}
// 상세 펼침의 [연결] — 검색해서 직접 고르기
function plMtgLinkOpen(logId, idx) {
  const log = PL_LOGS.find(l => l.id === logId);
  const p = log?.meeting?.parties?.[idx];
  if (!p || p.registered) return;
  _plMtgLinkCtx = { logId, idx };
  let ov = document.getElementById('pl-modal-mtglink');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.id = 'pl-modal-mtglink';
    ov.innerHTML = `<div class="modal" style="width:440px;max-width:94vw;">
        <div class="modal-head"><span class="modal-title">상대 회사 연결</span><button class="modal-close" onclick="closeModal('pl-modal-mtglink')">✕</button></div>
        <div class="modal-body">
          <div class="form-hint" id="pl-mlk-desc" style="margin-bottom:8px;"></div>
          <input type="text" class="form-input" id="pl-mlk-q" autocomplete="off" placeholder="광고주·브랜드·매체 검색" style="width:100%;box-sizing:border-box;"
            oninput="_plMtgLinkSearch()" onkeydown="if(_plComboKeyNav(event,'pl-mlk-list'))return;">
          <div class="combo-list" id="pl-mlk-list" style="display:none;position:static;max-height:260px;margin-top:4px;"></div>
          <div class="form-hint" style="margin-top:8px;">목록에 없으면 매출처 관리·매체사 관리에서 먼저 등록하세요. 등록하면 같은 이름의 회의록을 연결할지 물어봐요.</div>
        </div></div>`;
    document.body.appendChild(ov);
  }
  document.getElementById('pl-mlk-desc').innerHTML = `회의록 <b>${_escHtml(log.summary || logId)}</b>의 <b>'${_escHtml(p.name || '')}'</b>(미등록)을 어느 회사와 연결할까요?`;
  const q = document.getElementById('pl-mlk-q');
  q.value = p.name || '';
  openModal('pl-modal-mtglink');
  _plMtgLinkSearch();
  setTimeout(() => { q.focus(); q.select(); }, 0);
}
function _plMtgLinkSearch() {
  const list = document.getElementById('pl-mlk-list');
  const q = (document.getElementById('pl-mlk-q')?.value || '').trim();
  if (!list) return;
  _plComboNavIndex['pl-mlk-list'] = -1;
  _plMtgLinkCache = q ? _plBlockSearchResults(q).filter(r => r.type === 'advertiser' || r.type === 'project' || r.type === 'media').slice(0, 20) : [];
  list.innerHTML = _plMtgLinkCache.map((r, i) => `<div class="combo-item" onmousedown="_plMtgLinkPick(${i})">${_escHtml(r.label)} <span class="pl-ctype">${_escHtml(r.type === 'media' ? '매체' : r.type === 'project' ? '브랜드' : '광고주')}</span></div>`).join('')
    || (q ? '<div class="form-hint" style="padding:8px 10px;">찾는 회사가 없어요</div>' : '');
  list.style.display = list.innerHTML ? 'block' : 'none';
}
async function _plMtgLinkPick(i) {
  const r = _plMtgLinkCache[i], ctx = _plMtgLinkCtx;
  if (!r || !ctx) return;
  const n = await _plMtgLinkParties([{ logId: ctx.logId, idx: ctx.idx, target: _plMtgTargetFromSearch(r) }]);
  _plMtgLinkCtx = null;
  closeModal('pl-modal-mtglink');
  if (n) toast(`✓ ${r.label}에 연결했어요`, 'ok');
}

// ── 내 할 일(2026-12-11, 사용자 확정): 프로젝트일지 화면 맨 위 '✅ 내 할 일 N' → 목록 펼침, 바로 완료 체크 ──
// · 목록 = 회의록 액션 아이템 중 담당자가 나인 것(완료 안 한 것). '완료한 것도 보기'·'내가 맡긴 할 일'(내가 쓴 회의록에서 남이 담당)도.
// · 정렬: 기한 지난 것 → 기한 가까운 순 → 기한 없음(회의일 최근 순).
// · 완료 체크는 담당자·회의록 작성자·관리자만. 체크하면 meeting.todos[].done/doneAt/doneBy + 일지 'ㄴ 할 일' 줄도 다시 만들고 이력 남김.
// 할 일 구분값: 아이디(12-11~). 12-10에 만든 할 일은 아이디가 없어 순서('#0')로 — 체크하면 그때 아이디가 붙음
function _plMtgTodoKeyOf(t, i) { return t.id || ('#' + i); }
function _plMtgTodoOwnerId(log, t) { return t.ownerId || log.writerId || ''; }
function _plMtgCanCheck(log, t) {
  const me = currentUser?.id;
  return !!me && (currentUser.isAdmin || me === _plMtgTodoOwnerId(log, t) || me === log.writerId);
}
function _plMtgTodoItems(filterFn) {
  const out = [];
  PL_LOGS.forEach(l => {
    if (!_plIsMeeting(l)) return;
    (l.meeting?.todos || []).forEach((t, i) => { if (filterFn(l, t)) out.push({ log: l, t, key: _plMtgTodoKeyOf(t, i) }); });
  });
  const today = _plTodayStr();
  const rank = x => x.t.done ? 3 : (x.t.due && x.t.due < today) ? 0 : x.t.due ? 1 : 2;
  return out.sort((a, b) => rank(a) - rank(b)
    || (a.t.due && b.t.due ? a.t.due.localeCompare(b.t.due) : 0)
    || (b.log.meeting?.date || b.log.logDate || '').localeCompare(a.log.meeting?.date || a.log.logDate || ''));
}
function _plMtgMyOpenTodos() {
  const me = currentUser?.id;
  return me ? _plMtgTodoItems((l, t) => !t.done && _plMtgTodoOwnerId(l, t) === me) : [];
}
function _plMtgTodoRefresh() {
  _plMtgEnsureLoaded();
  const mine = _plMtgMyOpenTodos();
  const today = _plTodayStr();
  const over = mine.filter(x => x.t.due && x.t.due < today).length;
  const cnt = document.getElementById('pl-todo-cnt');
  if (cnt) cnt.innerHTML = `<b>${mine.length}</b>${over ? ` <span class="pl-todo-over">기한 지남 ${over}</span>` : ''}`;
  // 버튼·목록은 '나의 일지'(처음부터 켜짐)와 '회의록' 탭(꺼짐) 안에만 있음 — 다른 탭에선 없으니 건너뜀(12-11 사용자 요청)
  const open = !!_plTodoOpenByTab[PL_STATE.tab];
  document.getElementById('pl-todo-btn')?.classList.toggle('pl-toggle-on', open);
  const p = document.getElementById('pl-todo-panel');
  if (!p) return;
  if (open) _plMtgTodoRenderPanel();
  else { p.style.display = 'none'; p.innerHTML = ''; }
}
function plToggleMyTodos() {
  const tab = PL_STATE.tab;
  _plTodoOpenByTab[tab] = !_plTodoOpenByTab[tab];
  _plMtgTodoRefresh();
}
function _plMtgTodoRowHtml(x, showOwner) {
  const { log, t, key } = x, esc = _escHtml;
  const today = _plTodayStr();
  const over = !t.done && t.due && t.due < today;
  const can = _plMtgCanCheck(log, t);
  const parties = (log.meeting?.parties || []).map(_plMtgPartyLabel).filter(Boolean).join(', ');
  const due = t.due ? `<span class="pl-todo-due${over ? ' over' : ''}">~${esc(_plMtgFmtWhen(t.due, ''))}${over ? ' 지남' : ''}</span>` : '';
  return `<div class="pl-todo-row${t.done ? ' done' : ''}">
      <input type="checkbox" ${t.done ? 'checked' : ''} ${can ? '' : 'disabled title="담당자·회의록 작성자만 체크할 수 있어요"'} onchange="plMtgTodoToggle('${esc(log.id)}','${esc(key)}',this.checked,this)">
      <div class="pl-todo-main">
        <div class="pl-todo-text">${esc(t.text)}</div>
        <div class="pl-todo-sub"><a href="javascript:void(0)" onclick="plMtgGoTo('${esc(log.id)}')">${esc(_plMtgFmtWhen(log.meeting?.date || log.logDate || '', ''))} ${esc(log.summary || '')}</a>${parties ? ` · ${esc(parties)}` : ''}${showOwner ? ` · 담당 <b>${esc(t.ownerName || log.writer || '')}</b>` : log.writerId !== currentUser?.id ? ` · ${esc(log.writer || '')}님 회의록` : ''}${t.done && t.doneAt ? ` · ${esc(_plFmtDateTimeLocal(t.doneAt))} 완료` : ''}</div>
      </div>
      ${due}
    </div>`;
}
function _plMtgTodoRenderPanel() {
  const p = document.getElementById('pl-todo-panel');
  if (!p) return;
  const me = currentUser?.id;
  const mine = _plMtgTodoItems((l, t) => _plMtgTodoOwnerId(l, t) === me && (!t.done || _plTodoShowDone));
  const given = _plMtgTodoItems((l, t) => l.writerId === me && _plMtgTodoOwnerId(l, t) !== me && (!t.done || _plTodoShowDone));
  // 열려 있던 '내가 맡긴 할 일'은 다시 그려도 열린 채로
  const givenOpen = !!p.querySelector('details.pl-todo-given[open]');
  p.style.display = '';
  p.innerHTML = `<div class="pl-todo-panel">
      <div class="pl-todo-head">
        <b>✅ 내 할 일</b><span class="form-hint">회의록 액션 아이템 중 내가 담당</span>
        <label class="form-hint" style="display:flex;align-items:center;gap:4px;cursor:pointer;margin-left:auto;"><input type="checkbox" ${_plTodoShowDone ? 'checked' : ''} onchange="_plTodoShowDone=this.checked;_plMtgTodoRenderPanel()">완료한 것도 보기</label>
        <button class="btn btn-outline btn-sm" onclick="plToggleMyTodos()">접기</button>
      </div>
      ${mine.length ? mine.map(x => _plMtgTodoRowHtml(x, false)).join('') : `<div class="pl-todo-empty">${_plTodoShowDone ? '맡은 할 일이 없어요' : '남은 할 일이 없어요 🎉'}</div>`}
      ${given.length ? `<details class="pl-todo-given"${givenOpen ? ' open' : ''}><summary>내가 맡긴 할 일 <b>${given.length}</b> <span class="form-hint">— 내가 쓴 회의록에서 다른 사람이 담당</span></summary>${given.map(x => _plMtgTodoRowHtml(x, true)).join('')}</details>` : ''}
    </div>`;
}
async function plMtgTodoToggle(logId, todoId, done, el) {
  const log = PL_LOGS.find(l => l.id === logId);
  const meeting = Object.assign({}, log?.meeting || {});
  const todos = (meeting.todos || []).map(t => ({ ...t }));
  const t = todos.find((x, i) => _plMtgTodoKeyOf(x, i) === todoId);
  todos.forEach(x => { if (!x.id) x.id = _plMtgTodoId(); }); // 12-10에 만든(아이디 없는) 할 일은 처음 체크할 때 아이디를 붙여 저장
  if (!log || !t) { toast('할 일을 찾을 수 없어요. 새로고침 후 다시 해 주세요.', 'err'); if (el) el.checked = !done; return; }
  if (!_plMtgCanCheck(log, t)) { toast('담당자·회의록 작성자만 체크할 수 있어요', 'warn'); if (el) el.checked = !done; return; }
  if (!!t.done === !!done) return;
  const now = new Date().toISOString();
  Object.assign(t, { done: !!done, doneAt: done ? now : null, doneBy: done ? (currentUser?.name || '') : null });
  meeting.todos = todos;
  const gen = _plMtgGenDetail(Object.assign({}, meeting, { writerName: log.writer, internalNames: (log.collaborators || []).map(c => c.name) }));
  const kept = (log.detail || []).filter(x => !PL_MTG_GEN_LABELS.has(x.label));
  if (el) el.disabled = true;
  try {
    const upd = { meeting, detail: [...gen, ...kept], updatedAt: now };
    await (typeof _fbWithTimeout === 'function' ? _fbWithTimeout(_plDb('projectLogs').doc(logId).update(upd), 12000, '할 일 체크') : _plDb('projectLogs').doc(logId).update(upd));
    _plDb('projectLogHistory').add({ logId, changedBy: currentUser?.name || '', changedAt: now,
      changes: [{ field: 'meeting.todos', label: done ? '할 일 완료' : '할 일 완료 취소', before: '', after: t.text }] })
      .catch(e => console.error('[회의록] 할 일 이력 저장 실패', e));
    toast(done ? '✓ 완료했어요' : '완료를 취소했어요', 'ok');
  } catch (e) {
    console.error('[회의록] 할 일 체크 실패', e);
    toast('저장 중 오류가 났어요. 새로고침 후 다시 해 주세요.', 'err', 8000);
    if (el) { el.checked = !done; el.disabled = false; }
  }
}
// 할 일 목록·알림에서 회의록 → 회의록 탭에서 그 회의록을 골라(읽기 창) 보여줌. 필터는 비움
function plMtgGoTo(logId) {
  _plMtgSel = logId;
  _plMtgMobileView = true;
  if (PL_STATE.tab !== 'meeting') plSwitchTab('meeting');
  ['pl-mtg-q', 'pl-mtg-from', 'pl-mtg-to', 'pl-mtg-org'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  const u = document.getElementById('pl-mtg-unreg'); if (u) u.checked = false;
  const idx = _plMtgFiltered().findIndex(l => l.id === logId);
  if (idx >= _plMtgShowN) _plMtgShowN = idx + 1;
  _plMtgSel = logId;
  _plRenderMeetingRows();
  setTimeout(() => {
    const item = document.getElementById('pl-ml-' + logId);
    if (item) item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const v = document.getElementById('pl-mtg-view');
    if (v) { v.classList.add('pl-jump-flash'); setTimeout(() => v.classList.remove('pl-jump-flash'), 1500); }
  }, 50);
}

// ── 회의록 탭 ──
function _plMtgEnsureLoaded() {
  // 회의록은 기간과 상관없이 전부 — 회의록만 따로 구독(최근 2개월 구독 밖의 옛 회의록도 보이게)
  if (_plMtgWatchStarted || _plFullyWatching || !window._db) return;
  _plMtgWatchStarted = true;
  _plDb('projectLogs').where('kind', '==', 'meeting')
    .onSnapshot(_plMeta(), _plApplySnapshot, err => console.error('[회의록] 구독 오류', err));
}
function _plBuildMeetingTabSkeleton(content) {
  const orgOpts = ['<option value="">전체 본부</option>', ...ORG_STRUCTURE.map(o => `<option value="${_escHtml(o.bonbu)}">${_escHtml(o.bonbu)}</option>`)].join('');
  content.innerHTML = `
    <div class="filter-bar" style="margin-bottom:14px;">
      <input type="text" class="f-search" id="pl-mtg-q" placeholder="🔍 회사·제목·내용 검색" style="width:220px;" oninput="_plMtgShowN=PL_MTG_SHOW_STEP;_plRenderMeetingRows()">
      <input type="date" max="9999-12-31" class="form-input f-mono" id="pl-mtg-from" style="width:140px;" onchange="_plMtgShowN=PL_MTG_SHOW_STEP;_plRenderMeetingRows()" title="회의일 시작">
      <span class="form-hint">~</span>
      <input type="date" max="9999-12-31" class="form-input f-mono" id="pl-mtg-to" style="width:140px;" onchange="_plMtgShowN=PL_MTG_SHOW_STEP;_plRenderMeetingRows()" title="회의일 끝">
      <select class="form-input" id="pl-mtg-org" style="width:120px;" onchange="_plMtgShowN=PL_MTG_SHOW_STEP;_plRenderMeetingRows()">${orgOpts}</select>
      <label class="form-hint" style="display:flex;align-items:center;gap:4px;cursor:pointer;white-space:nowrap;"><input type="checkbox" id="pl-mtg-unreg" onchange="_plMtgShowN=PL_MTG_SHOW_STEP;_plRenderMeetingRows()">미등록 회사만</label>
      <span class="table-count" id="pl-mtg-count" style="margin-left:auto;"></span>
      <button class="btn btn-outline btn-sm${_plTodoOpenByTab.meeting ? ' pl-toggle-on' : ''}" id="pl-todo-btn" onclick="plToggleMyTodos()" title="회의록 액션 아이템 중 내가 담당인 것">✅ 내 할 일 <span id="pl-todo-cnt"></span></button>
      <button class="btn btn-primary btn-sm" onclick="plOpenMeeting()">+ 회의록 작성</button>
    </div>
    <div id="pl-todo-panel" style="display:none;"></div>
    <div class="pl-mtg-split" id="pl-mtg-split">
      <div class="pl-mtg-list" id="pl-mtg-list"></div>
      <div class="pl-mtg-view" id="pl-mtg-view"></div>
    </div>`;
  _plMtgViewKey = ''; // 틀을 새로 만들었으니 읽기 창도 새로 그림
}
function plRenderMeetingTab() {
  const content = document.getElementById('pl-tab-content');
  if (!content) return;
  _plMtgEnsureLoaded();
  if (content.dataset.plTab !== 'meeting') {
    _plBuildMeetingTabSkeleton(content);
    content.dataset.plTab = 'meeting';
  }
  _plRenderMeetingRows();
}
function _plMtgFiltered() {
  const q = (document.getElementById('pl-mtg-q')?.value || '').trim();
  const from = document.getElementById('pl-mtg-from')?.value || '';
  const to = document.getElementById('pl-mtg-to')?.value || '';
  const bonbu = document.getElementById('pl-mtg-org')?.value || '';
  const unregOnly = !!document.getElementById('pl-mtg-unreg')?.checked;
  return PL_LOGS.filter(l => {
    if (!_plIsMeeting(l)) return false;
    const m = l.meeting || {};
    const date = m.date || l.logDate || '';
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (bonbu && l.bonbu !== bonbu) return false;
    if (unregOnly && !(m.parties || []).some(p => !p.registered)) return false;
    if (q && !_plTokenMatchNormalized(_plNormalizeSearch(l.searchText || ''), q)) return false;
    return true;
  }).sort((a, b) => ((b.meeting?.date || b.logDate || '') + (b.meeting?.time || '')).localeCompare((a.meeting?.date || a.logDate || '') + (a.meeting?.time || ''))
                    || (b.createdAt || '').localeCompare(a.createdAt || ''));
}
// ── 목록 + 읽기 창(2026-12-11, 사용자 확정 — 시안 https://claude.ai/artifact/3AT5TbpxDUqdnJr2KzTffM 의 C안) ──
// · 표·펼침 대신 왼쪽 목록(월별, 카드)에서 고르면 오른쪽 창에 회의록 한 장(정보 → 액션 아이템 → 내용 → 댓글).
// · 고른 회의록이 필터에서 빠지면 목록 첫 번째로. 휴대폰(≤768px)은 목록만 보이다가 고르면 읽기 창, '← 목록'으로 돌아감.
// · 일지가 바뀔 때마다 다시 그리지만, 읽기 창은 그 회의록이 실제로 바뀌었을 때만 다시 그림(쓰던 댓글이 날아가지 않게). 목록 스크롤 위치는 유지.
// · '새 창'은 읽기 전용 한 장을 새 창에 그림(대시보드를 또 띄우지 않음 — 데이터 다시 받는 비용 없음). 인쇄 버튼 포함.
function _plMtgTodoStat(l) {
  const todos = (l.meeting?.todos || []);
  const today = _plTodayStr();
  return { n: todos.length, done: todos.filter(t => t.done).length, over: todos.filter(t => !t.done && t.due && t.due < today).length };
}
function _plRenderMeetingRows() {
  const listEl = document.getElementById('pl-mtg-list');
  const viewEl = document.getElementById('pl-mtg-view');
  if (!listEl || !viewEl) return;
  const list = _plMtgFiltered();
  const q = (document.getElementById('pl-mtg-q')?.value || '').trim();
  const cnt = document.getElementById('pl-mtg-count');
  if (cnt) cnt.innerHTML = `<b>${list.length}</b>건`;
  if (!list.some(l => l.id === _plMtgSel)) { _plMtgSel = list[0]?.id || null; _plMtgMobileView = false; }
  // 목록 — 월별 묶음
  const shown = list.slice(0, _plMtgShowN);
  let html = '', curYm = '';
  shown.forEach(l => {
    const m = l.meeting || {};
    const date = m.date || l.logDate || '';
    const ym = date.slice(0, 7);
    if (ym !== curYm) { curYm = ym; html += `<div class="pl-ml-month">${_escHtml(ym ? `${ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월` : '날짜 없음')}</div>`; }
    const st = _plMtgTodoStat(l);
    const todoTxt = !st.n ? '<span class="pl-ml-dim">할 일 없음</span>'
      : st.done === st.n ? `<span class="pl-ml-ok">할 일 ${st.done}/${st.n} 완료</span>`
      : `<span${st.over ? ' class="pl-ml-over"' : ''}>할 일 ${st.done}/${st.n}${st.over ? ` · 기한 지남 ${st.over}` : ''}</span>`;
    const parties = (m.parties || []).map(p => `${_escHtml(_plMtgPartyLabel(p))}${p.registered ? '' : ' <span class="pl-m-unreg">미등록</span>'}`).join(' · ');
    const wd = date ? _plMtgFmtWhen(date, m.time).slice(3) : '';
    html += `<button type="button" class="pl-ml-item${l.id === _plMtgSel ? ' on' : ''}" id="pl-ml-${_escHtml(l.id)}" onclick="plMtgSelect('${_escHtml(l.id)}')">
        <span class="pl-ml-top"><span>${_escHtml(wd)}</span><span>${_escHtml(l.writer || '')}</span></span>
        <span class="pl-ml-title">${_plHighlight(l.summary || '(제목 없음)', q)}<span id="pl-cmt-badge-${_escHtml(l.id)}">${_plCommentBadgeHtml(l.id)}</span></span>
        <span class="pl-ml-party">${parties || '—'}</span>
        <span class="pl-ml-todo">${todoTxt}${(m.files || []).length ? ` · 📎${m.files.length}` : ''}</span>
      </button>`;
  });
  if (list.length > shown.length) html += `<button type="button" class="btn btn-outline btn-sm pl-ml-more" onclick="_plMtgShowN+=PL_MTG_SHOW_STEP;_plRenderMeetingRows()">더 보기 (${list.length - shown.length}건 더)</button>`;
  if (!list.length) html = `<div class="pl-ml-empty">${q || document.getElementById('pl-mtg-from')?.value || document.getElementById('pl-mtg-to')?.value ? '조건에 맞는 회의록이 없어요' : "회의록이 없습니다.<br>오른쪽 위 '+ 회의록 작성'으로 남겨 보세요."}</div>`;
  const st = listEl.scrollTop;
  listEl.innerHTML = html;
  listEl.scrollTop = st;
  // 읽기 창 — 그 회의록이 바뀌었을 때만 다시 그림
  const sel = list.find(l => l.id === _plMtgSel) || null;
  const key = sel ? `${sel.id}|${_plTsMs(sel.syncAt) || sel.updatedAt || ''}|${q}` : '';
  if (key !== _plMtgViewKey || !viewEl.firstElementChild) {
    _plMtgViewKey = key;
    viewEl.innerHTML = sel ? _plMtgViewHtml(sel, q) : `<div class="pl-ml-empty" style="margin-top:80px;">왼쪽에서 회의록을 고르세요</div>`;
    viewEl.scrollTop = 0;
  }
  document.getElementById('pl-mtg-split')?.classList.toggle('show-view', !!(_plMtgMobileView && sel));
}
function plMtgSelect(id) {
  _plMtgSel = id;
  _plMtgMobileView = true;
  _plRenderMeetingRows();
  if (window.matchMedia?.('(max-width: 768px)').matches) _plScrollContentTop();
}
function _plMtgBackToList() { _plMtgMobileView = false; document.getElementById('pl-mtg-split')?.classList.remove('show-view'); }
function _plMtgViewHtml(l, q) {
  const m = l.meeting || {}, esc = _escHtml;
  const when = _plMtgFmtWhen(m.date || l.logDate || '', m.time);
  const canEdit = _plCanEditLog(l);
  const parties = (m.parties || []).map((p, i) => `<span class="pl-mv-party${p.registered ? '' : ' unreg'}">${esc(_plMtgPartyLabel(p))} <span class="pl-mv-k">${esc(_plMtgPartyKindLabel(p))}</span>${p.registered || !canEdit ? '' : `<button type="button" class="pl-m-linkbtn" onclick="plMtgLinkOpen('${esc(l.id)}',${i})" title="대시보드에 등록된 광고주·브랜드·매체와 연결">연결</button>`}</span>`).join('');
  const ours = [`${l.writer || ''}(작성)`, ...(l.collaborators || []).map(c => c.name)].filter(Boolean).join(', ');
  const todos = m.todos || [];
  const st = _plMtgTodoStat(l);
  const today = _plTodayStr();
  const todoRows = todos.map((t, ti) => {
    const over = !t.done && t.due && t.due < today;
    const can = _plMtgCanCheck(l, t);
    const right = t.done ? `${esc(t.ownerName || l.writer || '')} · ${t.doneAt ? esc(_plFmtDateTimeLocal(t.doneAt).slice(3, 8).replace('-', '.')) + ' 완료' : '완료'}`
      : `${esc(t.ownerName || l.writer || '')}${t.due ? ` · <b class="${over ? 'pl-mv-over' : ''}">~${esc(_plMtgFmtWhen(t.due, ''))}${over ? ' 지남' : ''}</b>` : ''}`;
    return `<label class="pl-mv-todo${t.done ? ' done' : ''}"><input type="checkbox" ${t.done ? 'checked' : ''} ${can ? '' : 'disabled title="담당자·회의록 작성자만 체크할 수 있어요"'} onchange="plMtgTodoToggle('${esc(l.id)}','${esc(_plMtgTodoKeyOf(t, ti))}',this.checked,this)"><span class="pl-mv-tt">${esc(t.text)}</span><span class="pl-mv-tr">${right}</span></label>`;
  }).join('');
  const kept = (l.detail || []).filter(x => !PL_MTG_GEN_LABELS.has(x.label)); // 'ㄴ 추가'로 붙인 줄
  const mentions = (m.mentions || []).length ? `<div class="form-hint" style="margin-top:6px;">언급된 이름(연결 안 함): ${(m.mentions || []).map(esc).join(', ')}</div>` : '';
  return `
    <button type="button" class="btn btn-outline btn-sm pl-mv-back" onclick="_plMtgBackToList()">← 목록</button>
    <div class="pl-mv-head">
      <div style="flex:1;min-width:0;">
        <h2 class="pl-mv-title" style="margin-top:2px;">${_plHighlight(l.summary || '(제목 없음)', q)}</h2>
      </div>
      <button class="btn btn-outline btn-sm" onclick="plMtgOpenWindow('${esc(l.id)}')" title="이 회의록만 새 창으로 (인쇄 가능)">↗ 새 창</button>
      ${canEdit ? `<button class="btn btn-outline btn-sm" onclick="plOpenMeeting('${esc(l.id)}')">수정</button>` : ''}
    </div>
    <div class="pl-mv-info">
      <div class="pl-mv-row"><span class="pl-mv-lbl">일시</span><span class="pl-mv-val">${esc(when) || '<span class="td-dim">—</span>'}</span></div>
      ${m.place ? `<div class="pl-mv-row"><span class="pl-mv-lbl">장소</span><span class="pl-mv-val">${esc(m.place)}</span></div>` : ''}
      <div class="pl-mv-row"><span class="pl-mv-lbl">상대 회사</span><span class="pl-mv-val" style="display:flex;gap:6px;flex-wrap:wrap;">${parties || '—'}</span></div>
      <div class="pl-mv-row"><span class="pl-mv-lbl">외부 참석</span><span class="pl-mv-val">${esc((m.external || []).join(', ')) || '<span class="td-dim">—</span>'}</span></div>
      <div class="pl-mv-row"><span class="pl-mv-lbl">우리 쪽</span><span class="pl-mv-val">${esc(ours)}</span></div>
    </div>
    ${(m.files || []).length ? `<div class="pl-mv-sec"><div class="pl-mv-sh">첨부파일 <span class="form-hint">${m.files.length}개</span></div>${_plMtgFilesViewHtml(l)}</div>` : ''}
    ${todos.length ? `<div class="pl-mv-sec">
      <div class="pl-mv-sh">액션 아이템 <span class="form-hint">${st.done}/${st.n} 완료</span><span class="pl-mv-bar"><span style="width:${Math.round(st.done / st.n * 100)}%"></span></span></div>
      ${todoRows}</div>` : ''}
    <div class="pl-mv-sec">
      <div class="pl-mv-sh">회의 내용</div>
      ${(m.raw || '').trim() ? `<div class="pl-mv-body pl-md">${_plMdHtml(m.raw, q)}</div>` : '<div class="form-hint">내용 없음</div>'}
      ${(m.summary || '').trim() ? `<div class="pl-mv-sh" style="margin-top:14px;">요약</div><div class="pl-mv-body">${esc(m.summary)}</div>` : ''}
      ${kept.length ? `<div class="pl-mv-sh" style="margin-top:14px;">추가 기록</div>${kept.map(x => `<div class="pl-mv-body" style="margin-bottom:4px;">${x.label ? `<b>${esc(x.label)}</b> ` : ''}${esc(x.text || '')}</div>`).join('')}` : ''}
      ${mentions}
    </div>
    <div class="pl-mv-sec pl-mv-cmt" data-pl-comments-for="${esc(l.id)}">${_plCommentsHtml(l.id)}</div>`;
}
// 새 창 보기 — 읽기 전용 한 장(체크·댓글은 대시보드에서)
function plMtgOpenWindow(id) {
  const l = PL_LOGS.find(x => x.id === id);
  if (!l) return;
  const m = l.meeting || {}, esc = _escHtml;
  const today = _plTodayStr();
  const parties = (m.parties || []).map(p => `${esc(_plMtgPartyLabel(p))}${p.registered ? '' : ' (미등록)'}`).join(', ');
  const ours = [`${l.writer || ''}(작성)`, ...(l.collaborators || []).map(c => c.name)].filter(Boolean).join(', ');
  const todos = (m.todos || []).map(t => {
    const over = !t.done && t.due && t.due < today;
    return `<li class="${t.done ? 'done' : ''}"><span class="box">${t.done ? '✓' : ''}</span><span class="tt">${esc(t.text)}</span><span class="tr">${esc(t.ownerName || l.writer || '')}${t.due ? ` · <b${over ? ' class="over"' : ''}>~${esc(_plMtgFmtWhen(t.due, ''))}</b>` : ''}${t.done ? ' · 완료' : ''}</span></li>`;
  }).join('');
  const w = window.open('', '_blank', 'width=880,height=960,scrollbars=yes,resizable=yes');
  if (!w) { toast('팝업이 막혀 있어요. 브라우저 주소창 오른쪽에서 팝업을 허용해 주세요.', 'warn', 7000); return; }
  w.document.open();
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(l.summary || '회의록')} — 회의록</title>
<style>
body{margin:0;background:#f0f2f7;font-family:'Pretendard Variable','Pretendard',-apple-system,'Segoe UI','Noto Sans KR',sans-serif;color:#1a1d2e;-webkit-font-smoothing:antialiased}
.page{max-width:780px;margin:24px auto;background:#fff;border:1px solid #e3e6f0;border-radius:12px;padding:28px 34px}
.tools{max-width:780px;margin:16px auto -8px;display:flex;justify-content:flex-end;gap:6px}
.tools button{font:inherit;font-size:12.5px;border:1px solid #cdd1e0;background:#fff;border-radius:6px;padding:6px 12px;cursor:pointer}
.meta{font-size:12.5px;color:#5c6380}
h1{font-size:22px;margin:4px 0 16px;line-height:1.35}
.info{display:grid;grid-template-columns:88px 1fr;row-gap:6px;font-size:13px;padding:12px 0;border-top:1px solid #e3e6f0;border-bottom:1px solid #e3e6f0}
.info b{color:#5c6380;font-size:12.5px}
h2{font-size:14px;margin:20px 0 8px}
ul{list-style:none;margin:0;padding:0}
li{display:flex;gap:8px;align-items:baseline;font-size:13.5px;padding:5px 0;border-bottom:1px dashed #e3e6f0}
li .box{width:14px;height:14px;border:1.5px solid #9da3bc;border-radius:3px;flex-shrink:0;font-size:11px;line-height:14px;text-align:center;color:#2f9e44;position:relative;top:2px}
li .tt{flex:1}li .tr{font-size:12px;color:#5c6380;white-space:nowrap}
li.done .tt{text-decoration:line-through;color:#9da3bc}
b.over{color:#c92a2a}
.files{display:flex;flex-wrap:wrap;gap:6px}.files a{font-size:13px;border:1px solid #e3e6f0;border-radius:6px;padding:5px 10px;color:#1a1d2e;text-decoration:none;cursor:pointer}.files a:hover{border-color:#4c6ef5}.files small{color:#9da3bc;margin-left:4px}
.body{font-size:14px;line-height:1.85}${PL_MD_CSS}
@media print{body{background:#fff}.tools{display:none}.page{border:none;margin:0;max-width:none;padding:0}}
</style></head><body>
<div class="tools"><button onclick="window.print()">인쇄</button><button onclick="window.close()">닫기</button></div>
<div class="page">
<div class="meta">회의록</div>
<h1>${esc(l.summary || '')}</h1>
<div class="info"><b>일시</b><span>${esc(_plMtgFmtWhen(m.date || l.logDate || '', m.time)) || '—'}</span>${m.place ? `<b>장소</b><span>${esc(m.place)}</span>` : ''}<b>상대 회사</b><span>${parties || '—'}</span><b>외부 참석</b><span>${esc((m.external || []).join(', ')) || '—'}</span><b>우리 쪽</b><span>${esc(ours)}</span></div>
${(m.files || []).length ? `<h2>첨부파일</h2><div class="files">${m.files.map((f, i) => `<a id="f${i}" target="_blank" rel="noopener">${_plMtgFileIcon(f.name)} ${esc(f.name)} <small>${_plMtgFileSize(f.size)}</small></a>`).join('')}</div>` : ''}
${todos ? `<h2>액션 아이템</h2><ul>${todos}</ul>` : ''}
<h2>회의 내용</h2><div class="body">${_plMdHtml(m.raw || '') || '<span style="color:#9da3bc">내용 없음</span>'}</div>
</div></body></html>`);
  w.document.close();
  if ((m.files || []).length) _plMtgStorage().then(st => m.files.forEach((f, i) => st.ref(f.path).getDownloadURL().then(url => { const a = w.document.getElementById('f' + i); if (a) a.href = url; }).catch(() => {}))).catch(() => {});
}

(function _plMtgInjectStyles() {
  const old = document.getElementById('pl-mtg-styles');
  if (old) old.remove();
  const st = document.createElement('style');
  st.id = 'pl-mtg-styles';
  st.textContent = `
.pl-kind-tog{display:inline-flex;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:2px;gap:2px}
.pl-kind-tog button{font:inherit;font-size:12.5px;border:none;background:transparent;color:var(--text2);padding:4px 12px;border-radius:6px;cursor:pointer}
.pl-kind-tog button:hover{color:var(--text)}
.pl-kind-tog button.on{background:var(--accent);color:#fff;font-weight:700;cursor:default}
.pl-m-form{display:grid;grid-template-columns:100px minmax(0,1fr) 100px minmax(0,1fr);border-top:2px solid var(--text);}
.pl-m-form>.pl-m-wide{grid-column:span 3;}
.pl-m-form>.pl-m-k{display:flex;align-items:flex-start;padding:14px 12px;background:var(--surface2);border-bottom:1px solid var(--border);font-size:13px;font-weight:700;color:var(--text);}
.pl-m-form>.pl-m-k+*{padding:9px 12px;border-bottom:1px solid var(--border);min-width:0;}
.pl-m-form .form-input{width:100%;box-sizing:border-box;}
.pl-m-hint{font-size:11.5px;color:var(--text2);margin-top:4px;}
.pl-m-hint.ok{color:var(--green);font-weight:600;}
.pl-m-hint.bad{color:var(--red);font-weight:600;}
.pl-m-raw{width:100%;box-sizing:border-box;min-height:300px;resize:vertical;font-size:13px;line-height:1.65;white-space:pre-wrap;}
.pl-m-todoi{display:flex;align-items:baseline;gap:6px;font-size:12.5px;line-height:1.7;cursor:pointer}
.pl-m-todoi input{position:relative;top:2px}
.pl-m-todoi.done>span:first-of-type{text-decoration:line-through;color:var(--text3)}
.pl-todo-over{font-size:10.5px;font-weight:700;color:#fff;background:var(--red);border-radius:4px;padding:0 5px;margin-left:2px}
.pl-todo-panel{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin-bottom:12px}
.pl-todo-head{display:flex;align-items:center;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--border);margin-bottom:4px;font-size:13px}
.pl-todo-row{display:flex;align-items:flex-start;gap:10px;padding:7px 2px;border-bottom:1px dashed var(--border)}
.pl-todo-row:last-child{border-bottom:none}
.pl-todo-row input[type=checkbox]{margin-top:3px;cursor:pointer}
.pl-todo-main{flex:1;min-width:0}
.pl-todo-text{font-size:13px;font-weight:600}
.pl-todo-row.done .pl-todo-text{text-decoration:line-through;color:var(--text3);font-weight:400}
.pl-todo-sub{font-size:11.5px;color:var(--text2);margin-top:1px}
.pl-todo-sub a{color:var(--accent);text-decoration:none}
.pl-todo-sub a:hover{text-decoration:underline}
.pl-todo-due{font-size:11.5px;font-family:var(--mono,monospace);color:var(--text2);white-space:nowrap;padding-top:2px}
.pl-todo-due.over{color:var(--red);font-weight:700}
.pl-todo-empty{padding:14px 4px;font-size:12.5px;color:var(--text3)}
.pl-todo-given{margin-top:8px;border-top:1px solid var(--border);padding-top:6px}
.pl-todo-given summary{cursor:pointer;font-size:12.5px;padding:4px 0}
.pl-m-act{width:100%;box-sizing:border-box;min-height:110px;resize:vertical;font-size:13px;line-height:1.7;}
.pl-m-acthint{margin-top:4px;font-size:12px}
.pl-m-drop{border:1.5px dashed var(--border2);border-radius:8px;padding:12px;text-align:center;font-size:13px;color:var(--text2);cursor:pointer;background:var(--surface)}
.pl-m-drop:hover,.pl-m-drop.over{border-color:var(--accent);background:var(--accent-light);color:var(--text)}
.pl-m-files{display:flex;flex-direction:column;gap:4px;margin-top:6px}
.pl-m-files:empty{display:none}
.pl-m-file{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);position:relative;overflow:hidden}
.pl-m-fname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-m-fsize{color:var(--text3);font-size:11.5px;white-space:nowrap}
.pl-m-fdel{border:none;background:none;color:var(--text3);cursor:pointer;font-size:12px;padding:0 2px}
.pl-m-fdel:hover{color:var(--red)}
.pl-m-fup{color:var(--accent);font-size:11.5px;font-weight:600;white-space:nowrap}
.pl-m-fbar{flex:0 0 120px;height:6px;border-radius:3px;background:var(--surface2);overflow:hidden}
.pl-m-fpct{width:34px;text-align:right;font-size:11.5px;color:var(--text2);font-variant-numeric:tabular-nums}
.pl-m-fbar>span{display:block;height:100%;background:var(--accent);border-radius:3px;transition:width .2s}
.pl-mv-files{display:flex;flex-wrap:wrap;gap:6px}
.pl-mv-file{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:12.5px;max-width:100%;padding:6px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);cursor:pointer}
.pl-mv-file:hover{border-color:var(--accent);background:var(--accent-light)}
.pl-mv-fname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:320px}
.pl-mv-fsize{color:var(--text3);font-size:11.5px}
.pl-m-actrow{display:flex;gap:6px;line-height:1.6}
.pl-m-actt{min-width:0}
.pl-m-acto{color:var(--text2);white-space:nowrap}
.pl-m-lbl{display:block;font-size:12px;font-weight:700;color:var(--text2);margin:8px 0 4px;}
.pl-m-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.pl-m-chips:empty{display:none}
.pl-m-tokbox{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-height:34px;box-sizing:border-box;padding:3px 6px;border:1px solid var(--border2);border-radius:var(--radius-sm,6px);background:var(--surface);cursor:text}
.pl-m-tokbox:focus-within{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-light)}
.pl-m-toks{display:contents}
.pl-m-tok{display:inline-flex;align-items:center;gap:4px;font-size:12px;line-height:1;padding:4px 6px;border-radius:4px;background:var(--surface2);border:1px solid var(--border);white-space:nowrap}
.pl-m-tok.me{color:var(--text2)}
.pl-m-tok.unreg{background:#fff8e6;border-color:#f2d48a}
.pl-m-tokx{cursor:pointer;color:var(--text3);font-size:10px;padding:0 1px}
.pl-m-tokx:hover{color:var(--red)}
.pl-m-tokin{flex:1;min-width:160px;border:none;outline:none;font:inherit;font-size:13px;padding:4px 2px;background:transparent}
.pl-m-chip{display:inline-flex;align-items:center;gap:5px;font-size:12px;background:var(--surface);border:1px solid var(--border);border-radius:99px;padding:3px 10px}
.pl-m-chip.me{background:var(--accent-light);border-color:var(--accent-mid)}
.pl-m-chip.unreg{background:#fff8e6;border-color:#f2d48a}
.pl-m-chipk{font-size:10.5px;color:var(--text2)}
.pl-m-kindsel{font:inherit;font-size:11px;border:1px solid var(--border);border-radius:5px;padding:1px 2px;background:#fff}
.pl-m-warn{margin:0 0 6px;background:#fff8e6;border:1px solid #f2d48a;border-radius:7px;padding:7px 10px;font-size:12px;color:#6b4a00}
.pl-m-tmpbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--accent-light);border:1px solid var(--accent-mid);border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:12.5px}
.pl-m-detail{margin-bottom:10px;padding:8px 10px;background:#f8f6ff;border:1px solid #e5dbff;border-radius:8px}
.pl-m-rawbox{margin-top:6px}
.pl-m-rawbox summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--accent)}
.pl-m-rawbox pre,.pl-m-body{white-space:pre-wrap;font:inherit;font-size:12.5px;line-height:1.65;background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;margin:6px 0 0;max-height:420px;overflow:auto}
.pl-m-todo{margin:4px 0 0;padding-left:20px;font-size:12.5px;line-height:1.7}
.pl-m-pline{font-size:12.5px;line-height:1.5}
.pl-m-unreg{font-size:10.5px;font-weight:700;color:#8a5a00;background:#fff3bf;border-radius:4px;padding:0 5px}
.pl-m-sum{font-size:12px;color:var(--text2);margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-m-full{padding:10px 12px 4px}
.pl-md-ed{border:1px solid var(--border2);border-radius:var(--radius-sm,6px);overflow:hidden;background:var(--surface)}
.pl-md-ed:focus-within{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-light)}
.pl-md-bar{display:flex;align-items:center;gap:2px;flex-wrap:wrap;padding:4px 6px;background:var(--surface2);border-bottom:1px solid var(--border)}
.pl-md-bar button{font:inherit;font-size:12px;color:var(--text);background:none;border:1px solid transparent;border-radius:5px;padding:3px 8px;cursor:pointer;min-height:26px}
.pl-md-bar button:hover:not(:disabled){background:var(--surface);border-color:var(--border)}
.pl-md-bar button:disabled{color:var(--text3);cursor:default}
.pl-md-bar .pl-md-prev{margin-left:auto;border-color:var(--border);background:var(--surface)}
.pl-md-bar .pl-md-prev.on{background:var(--accent);border-color:var(--accent);color:#fff}
.pl-md-sep{width:1px;height:16px;background:var(--border2);margin:0 4px}
.pl-md-ed .pl-m-raw{border:none;border-radius:0;box-shadow:none;display:block}
.pl-md-ed .pl-m-raw:focus{box-shadow:none}
.pl-md-preview{padding:10px 12px;font-size:13px;line-height:1.7;overflow:auto;box-sizing:border-box}
.pl-md .md-gap{height:.7em}
.pl-md .md-hr{border:none;border-top:1px solid var(--border);margin:10px 0}
.pl-md .md-h{font-weight:700;margin:10px 0 4px}
.pl-md .md-h1{font-size:1.25em}.pl-md .md-h2{font-size:1.12em}.pl-md .md-h3{font-size:1.02em}
.pl-md .md-li{display:flex;gap:7px}
.pl-md .md-mk{flex-shrink:0;color:var(--text2);min-width:.8em}
.pl-md .md-num{min-width:1.4em;text-align:right}
.pl-md .md-p,.pl-md .md-li>span:last-child{white-space:pre-wrap;overflow-wrap:anywhere}
.pl-md>:first-child.md-h{margin-top:0}
.pl-md .md-q{border-left:3px solid var(--border2);padding:2px 10px;color:var(--text2);margin:2px 0}
.pl-md .md-done>span:last-child{text-decoration:line-through;color:var(--text3)}
.pl-md .md-task.on{color:var(--green)}
.pl-tui .toastui-editor-defaultUI{border-color:var(--border2);border-radius:var(--radius-sm,6px)}
.pl-tui .toastui-editor-contents{font-family:inherit;font-size:13.5px}
.pl-tui .toastui-editor-contents p{margin:2px 0}
.pl-mtg-split{display:grid;grid-template-columns:340px minmax(0,1fr);height:calc(100vh - 200px);min-height:460px;background:var(--surface);border:1px solid var(--border);border-radius:10px;overflow:hidden}
.pl-mtg-list{border-right:1px solid var(--border);overflow-y:auto;min-height:0;padding-bottom:10px}
.pl-mtg-view{overflow-y:auto;min-height:0;padding:22px 30px 30px}
.pl-ml-month{position:sticky;top:0;z-index:1;background:var(--surface2);border-bottom:1px solid var(--border);font-size:11.5px;font-weight:700;color:var(--text2);padding:6px 14px}
.pl-ml-item{display:flex;flex-direction:column;gap:3px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:none;border-bottom:1px solid var(--border);border-left:3px solid transparent;padding:10px 14px 10px 11px;cursor:pointer}
.pl-ml-item:hover{background:var(--surface2)}
.pl-ml-item.on{background:var(--accent-light);border-left-color:var(--accent)}
.pl-ml-top{display:flex;justify-content:space-between;font-size:11.5px;color:var(--text2)}
.pl-ml-title{font-size:13.5px;font-weight:700;line-height:1.4;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.pl-ml-party{font-size:12px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-ml-todo{font-size:11.5px;color:var(--text2)}
.pl-ml-over{color:var(--red);font-weight:700}
.pl-ml-ok{color:var(--green)}
.pl-ml-dim{color:var(--text3)}
.pl-ml-more{display:block;margin:10px auto 0}
.pl-ml-empty{text-align:center;padding:40px 16px;color:var(--text3);font-size:13px;line-height:1.7}
.pl-mv-back{display:none;margin-bottom:12px}
.pl-mv-head{display:flex;align-items:flex-start;gap:8px;margin-bottom:14px}
.pl-mv-meta{font-size:12px;color:var(--text2)}
.pl-mv-title{margin:4px 0 0;font-size:20px;line-height:1.35}
.pl-mv-info{display:flex;flex-direction:column;gap:7px;background:var(--surface2);border-radius:8px;padding:12px 14px;font-size:13px}
.pl-mv-row{display:flex;gap:10px;align-items:baseline}
.pl-mv-lbl{width:72px;flex-shrink:0;font-size:12px;font-weight:700;color:var(--text2)}
.pl-mv-val{flex:1;min-width:0}
.pl-mv-party{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;background:var(--surface);border:1px solid var(--border);border-radius:5px;padding:1px 8px}
.pl-mv-party.unreg{background:#fff8e6;border-color:#f2d48a}
.pl-mv-k{font-size:11px;color:var(--text2)}
.pl-mv-sec{margin-top:20px;padding-top:16px;border-top:1px solid var(--border)}
.pl-mv-info+.pl-mv-sec{border-top:none;padding-top:0}
.pl-mv-sh{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;margin-bottom:8px}
.pl-mv-bar{width:110px;height:4px;background:var(--border);border-radius:2px;overflow:hidden}
.pl-mv-bar>span{display:block;height:100%;background:var(--green)}
.pl-mv-todo{display:flex;align-items:baseline;gap:8px;padding:6px 2px;border-bottom:1px dashed var(--border);font-size:13px;cursor:pointer}
.pl-mv-todo:last-child{border-bottom:none}
.pl-mv-todo input{position:relative;top:2px;flex-shrink:0}
.pl-mv-tt{flex:1;min-width:0}
.pl-mv-tr{font-size:12px;color:var(--text2);white-space:nowrap}
.pl-mv-todo.done .pl-mv-tt{text-decoration:line-through;color:var(--text3)}
.pl-mv-todo.done .pl-mv-tr{color:var(--text3)}
.pl-mv-over{color:var(--red)}
.pl-mv-body{white-space:pre-wrap;font-size:13.5px;line-height:1.8;max-width:760px;overflow-wrap:break-word}
@media(max-width:768px){.pl-mtg-split{grid-template-columns:1fr;height:auto;min-height:0}.pl-mtg-list{border-right:none;max-height:none}.pl-mtg-view{display:none;padding:16px}
.pl-mtg-split.show-view .pl-mtg-list{display:none}.pl-mtg-split.show-view .pl-mtg-view{display:block}.pl-mv-back{display:inline-flex}.pl-mv-todo{flex-wrap:wrap}.pl-mv-tr{white-space:normal}}
.pl-m-linkbtn{font:inherit;font-size:10.5px;font-weight:700;border:1px solid var(--accent-mid);background:var(--surface);color:var(--accent);border-radius:4px;padding:1px 6px;cursor:pointer}
.pl-m-linkbtn:hover{background:var(--accent-light)}
#pl-mtg-offer{position:fixed;right:20px;bottom:20px;z-index:10050;width:360px;max-width:calc(100vw - 40px)}
.pl-mtg-offer{background:var(--surface);border:1px solid var(--accent-mid);border-left:4px solid var(--accent);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.18);padding:12px 14px;font-size:13px}
.pl-mtg-offer ul{margin:6px 0 10px;padding-left:18px;font-size:12px;color:var(--text2);line-height:1.6}
@media(max-width:700px){.pl-m-form{grid-template-columns:1fr}.pl-m-form>.pl-m-wide{grid-column:auto}.pl-m-form>.pl-m-k{padding:10px 12px 4px;border-bottom:none}.pl-m-raw{min-height:220px}}
`;
  document.head.appendChild(st);
})();



// ══════════════════════════════════════════
// 본부/팀 통합 필터 헬퍼
// ══════════════════════════════════════════
/** ORG_STRUCTURE 기반 optgroup HTML 생성 */
function _buildOrgSelectHTML() {
  return ORG_STRUCTURE.map(o => {
    const teamOpts = (o.teams || []).map(t =>
      `<option value="${o.bonbu}/${t}">\u00a0\u00a0 ${t}</option>`
    ).join('');
    return `<optgroup label="${o.bonbu}">` +
      `<option value="${o.bonbu}">${o.bonbu} 전체</option>` +
      teamOpts +
      `</optgroup>`;
  }).join('');
}
/** "1본부" 또는 "1본부/1팀" 값을 { bonbu, team }으로 파싱 */
function _parseOrgFilter(val) {
  if (!val) return { bonbu: '', team: '' };
  const idx = val.indexOf('/');
  if (idx === -1) return { bonbu: val, team: '' };
  return { bonbu: val.slice(0, idx), team: val.slice(idx + 1) };
}

// ══════════════════════════════════════════
// 공통 포맷 유틸
// ══════════════════════════════════════════
function _fmtMoney(n) { return Math.round(n).toLocaleString(); }

// ══════════════════════════════════════════
// 상품 목록 (중앙 관리)
// ══════════════════════════════════════════
const PRODUCT_LIST = ['MMS', 'LMS', '실시간 발송', 'DA', 'IPTV', 'CPA', 'CPS', 'PUSH', '카톡MSG', '퍼미션콜'];

function _populateProductSelects() {
  const opts = PRODUCT_LIST.map(p => `<option value="${p}">${p}</option>`).join('');
  // 필터: 빈값 옵션 유지
  ['fProd', 'stl-fProd'].forEach(id => {
    const fEl = document.getElementById(id);
    if (fEl) fEl.innerHTML = '<option value="">상품</option>' + opts;
  });
  // 등록/수정/파이프라인: 선택 옵션 유지
  ['r_product', 'e_product', 'pm-product'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">선택</option>' + opts;
    if (cur) el.value = cur;
  });
}

// 카테고리 마스터데이터 — 이름·색상을 한 곳에서만 관리(SSOT). 예전엔 이름 목록(SELLER_BRAND_CATS)과
// 색상(CAT_COLOR)이 따로 있었고, 거기다 index.html 안에 5곳 <select>·캘린더 범례까지 하드코딩
// 중복이 있어서 카테고리 하나 추가할 때마다 8곳을 손으로 맞춰야 했다 — 이 배열 하나로 통합하고
// 나머지는 전부 여기서 렌더링한다(2026-09-22, 사용자 요청).
const CATEGORIES = [
  { name: '분양',   color: '#8fd3a0' },
  { name: '교육',   color: '#91c7f5' },
  { name: '뷰티',   color: '#fcc2d7' },
  { name: '수송',   color: '#ffc078' },
  { name: '금융',   color: '#a9e4ef' },
  { name: '병의원', color: '#ff8787' },
  { name: '건기식', color: '#63e6be' },
  { name: '기타',   color: '#d4c5f9' },
];
function _categoryColor(name) { return CATEGORIES.find(c => c.name === name)?.color || '#868e96'; }
function _categoryNames() { return CATEGORIES.map(c => c.name); }
function _populateCategorySelects() {
  const opts = CATEGORIES.map(c => `<option>${c.name}</option>`).join('');
  // 필터: 빈값 옵션("카테고리") 유지
  ['fCat', 'stl-fCat', 'calFilterCat'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<option value="">카테고리</option>' + opts;
  });
  // 입력 폼: "선택" 옵션 유지, 현재 값 보존
  ['sel-brand-cat', 'brand-add-cat'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">선택</option>' + opts;
    if (cur) el.value = cur;
  });
}
function _categoryLegendHtml() {
  return CATEGORIES.map(c =>
    `<div style="display:flex;align-items:center;gap:5px;font-size:12px;"><span style="width:10px;height:10px;border-radius:50%;background:${c.color};display:inline-block;"></span>${c.name}</div>`
  ).join('');
}
function _renderCalLegend() {
  const el = document.getElementById('calLegendDots');
  if (el) el.innerHTML = _categoryLegendHtml();
}

// ══════════════════════════════════════════
// DATA
// ══════════════════════════════════════════
const DATA = [];
let _nextCampaignNum = 1;
// 캠페인 ID = C-{등록 연도}-{그 해 순번 4자리}. 예전엔 'C-2026-'이 고정이라 2027년에도 C-2026-…으로 만들어졌다
// → 등록하는 날의 연도를 쓰고, 순번은 연도마다 0001부터(프로젝트 일지 PL-연도-번호와 같은 방식, 2026-11-24).
// 다른 연도 번호와는 앞자리가 달라 겹치지 않는다. 페이지를 켜 둔 채 해가 바뀌면 _campNewId가 그 해 기준으로 다시 센다.
let _nextCampaignYear = new Date().getFullYear();
function _campRecalcNextNum() {
  const y = new Date().getFullYear();
  const re = new RegExp(`^C-${y}-(\\d+)$`);
  _nextCampaignNum = DATA.reduce((max, c) => {
    const m = c.id && String(c.id).match(re);
    return m ? Math.max(max, parseInt(m[1], 10) + 1) : max;
  }, 1);
  _nextCampaignYear = y;
}
function _campNewId() {
  const y = new Date().getFullYear();
  if (y !== _nextCampaignYear) _campRecalcNextNum();
  return `C-${y}-` + String(_nextCampaignNum++).padStart(4, '0');
}
let _perfTab = 'matrix';
const _perfMatrixGrpClosed = new Set(); // 매체×카테고리: 접어 둔 매체 구분 묶음
let _perfMatrixSub = 'cat';
let _perfMatrixCatSel = null; // 매트릭스 광고주별 범례 카테고리 필터: null=전체, Set=선택된 것만
let _perfQAGroups = {}; // 데이터 점검: 담당자별 {total, missing, list}
let _perfQAMode = 'key'; // 'key' 핵심 성과값 미입력 | 'db' DB를 받는 광고주인데 DB 미입력(T2, 2026-11-25)
let _perfProfitSort = { key: 'prf', dir: -1 }; // 광고주 수익성 정렬
let _perfProfitRowsShown = []; // 수익성: 현재 렌더된 정렬 행(드릴다운 조회용)
let _perfMRCat = '';  // 매체 추천: 선택 카테고리('' = 전체)
let _perfMRSort = { key: 'ctr', dir: -1 };
let _perfMRGroup = '문자'; // 매체 추천: 상품군('문자'|'DA'|'CPA') — 상품마다 발송/노출 뜻과 CTR 수준이 달라 섞지 않음
let _perfMRRowsShown = []; // 매체 추천: 현재 렌더된 정렬 행(드릴다운 조회용)
let _perfMPSort = { key: 'prf', dir: -1 }; // 매체 수익성 정렬
let _perfMPRowsShown = []; // 매체 수익성: 현재 렌더된 정렬 행(드릴다운 조회용)
let _perfMPProd = '';      // 매체 수익성: 탭 안 상품 필터('' 전체 | 'g:문자' | 'g:DA' | 'p:상품명')
let _perfTimeSub   = 'cat';
let _perfSelectedKey = '';
let _perfHistoryDbOnly = true;
let _perfPendingTab = null; // 뒤로가기(popstate)로 성과분석 복원 시 적용할 탭
let _perfPendingFilters = null; // 드릴다운 복귀·정산에서 진입 시 initPerfScreen이 적용할 필터 스냅샷
let _perfCellDrillF = null;     // 매체×카테고리 셀 패널 → 캠페인목록 드릴다운 조건
let _perfPendingBrandView = null; // 뒤로가기로 히스토리 복원 시 적용할 광고주/브랜드 필터

let KPI_DATA       = {};
let _kpiYear       = String(new Date().getFullYear());
let _kpiOrgFilter  = '';
let _kpiUnsub      = null;
let _kpiShowQtr    = false;
// "본부·팀별 KPI 상세" 표에서 본부합계 줄을 누르면 그 본부의 팀 상세를 접었다 펼쳤다 —
// targetId(같은 함수를 쓰는 표가 여럿이라)+본부명으로 키를 잡는다. "펼친 것"만 기록해서
// 기본은 전부 접힘 상태(Set에 없으면 접힘)로 시작한다.
let _kpiOrgExpandedBonbus = new Set();

// ══════════════════════════════════════════
// TAX INVOICE DATA
// ══════════════════════════════════════════
let TAX_DATA = [];

// ══════════════════════════════════════════
// PIPELINE DATA
// ══════════════════════════════════════════
let PIPELINE_DATA = [];
let _pendingPipelineConvertId = null;
let _pipelineShowArchived = false;
let _pipelineNextNum = 4;

// 파이프라인 예산/목표 통계 데이터 (단위: 원)
// months[0]=1월 ~ months[11]=12월, 각 {t:목표, a:현황}
// 현재 월 이전/해당 월: 목표+현황+달성률 표시 / 미래 월: 목표만 표시
const PIPELINE_BUDGET_DATA = {
  depts: [
    {
      name: '1본부',
      rows: [
        { stage:'Actual', months:[
          {t:1394217531,a:1394217531},{t:1284000000,a:474410000},{t:1280000000,a:null},
          {t:1582000000,a:null},{t:2152000000,a:null},{t:2065000000,a:null},
          {t:2327000000,a:null},{t:2540000000,a:null},{t:2313000000,a:null},
          {t:2571000000,a:null},{t:2570000000,a:null},{t:2957000000,a:null}
        ], total:25035217531 },
        { stage:'Commitment', months:[
          {t:null,a:null},{t:null,a:511320000},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null}
        ], total:null },
        { stage:'Potential', months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
        { stage:'Make-up',   months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
      ],
      sub: { months:[
        {t:null,a:1394217531},{t:null,a:985730000},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:null }
    },
    {
      name: '2본부',
      rows: [
        { stage:'Actual', months:[
          {t:31500000,a:31500000},{t:300000000,a:47200000},{t:500000000,a:null},
          {t:600000000,a:null},{t:700000000,a:null},{t:800000000,a:null},
          {t:900000000,a:null},{t:1000000000,a:null},{t:1100000000,a:null},
          {t:1200000000,a:null},{t:1300000000,a:null},{t:1400000000,a:null}
        ], total:9831500000 },
        { stage:'Commitment', months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
        { stage:'Potential',  months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
        { stage:'Make-up', months:[
          {t:null,a:null},{t:null,a:5000000},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null}
        ], total:null },
      ],
      sub: { months:[
        {t:null,a:31500000},{t:null,a:52200000},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:9831500000 }
    },
    {
      name: '3본부',
      rows: [
        { stage:'Actual', months:[
          {t:14924843,a:14924843},{t:25000000,a:0},{t:25000000,a:null},
          {t:30000000,a:null},{t:30000000,a:null},{t:30000000,a:null},
          {t:35000000,a:null},{t:35000000,a:null},{t:35000000,a:null},
          {t:40000000,a:null},{t:40000000,a:null},{t:40000000,a:null}
        ], total:379924843 },
        { stage:'Commitment', months:[
          {t:null,a:null},{t:null,a:17231089},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null},
          {t:null,a:null},{t:null,a:null},{t:null,a:null}
        ], total:null },
        { stage:'Potential', months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
        { stage:'Make-up',   months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
      ],
      sub: { months:[
        {t:null,a:14924843},{t:null,a:17231089},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:379924843 }
    },
  ],
  grand: {
    name: '광고본부',
    rows: [
      { stage:'Actual', months:[
        {t:1440642374,a:1440642374},{t:1609000000,a:521610000},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:null },
      { stage:'Committed', months:[
        {t:null,a:null},{t:null,a:528551089},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:null },
      { stage:'Potential', months:Array.from({length:12},function(){return{t:null,a:null};}), total:null },
      { stage:'Make-up', months:[
        {t:null,a:null},{t:null,a:5000000},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null},
        {t:null,a:null},{t:null,a:null},{t:null,a:null}
      ], total:null },
    ],
    total: { months:[
      {t:null,a:1440642374},{t:null,a:1055161089},{t:325000000,a:null},
      {t:525000000,a:null},{t:630000000,a:null},{t:730000000,a:null},
      {t:830000000,a:null},{t:935000000,a:null},{t:1035000000,a:null},
      {t:1135000000,a:null},{t:1240000000,a:null},{t:1340000000,a:null}
    ], total:10211424843 }
  }
};

// ══════════════════════════════════════════
// USERS & AUTH
// ══════════════════════════════════════════
const USERS = [];
// 직급 레벨: 숫자가 낮을수록 높은 직급 (1=대표이사 ~ 6=일반)
const RANK_LEVEL = { '대표이사':1, '이사':2, '본부장':3, '실장':4, '팀장':5, '일반':6 };
// 본부-팀 구조 (드롭다운용)
const ORG_STRUCTURE = [
  { bonbu:'1본부', teams:['1팀','2팀'] },
  { bonbu:'2본부', teams:['1팀'] },
  { bonbu:'3본부', teams:['1팀','2팀'] },
];
let currentUser = null;
let NOTIFICATIONS = [];
let _notifUnsub = null;

function hasPerm(perm) {
  if (!currentUser) return false;
  if (currentUser.isAdmin) return true;
  return !!(currentUser.perms && currentUser.perms[perm] === true);
}
function canEdit(c) {
  if (!currentUser) return false;
  return true;
  /* 기존 수정 권한 (주석처리)
  if (currentUser.isAdmin) return true;
  if (currentUser.id === 'yoonhee') return true;
  if (c.regUser && c.regUser === currentUser.id) return true;
  // 등록자와 같은 팀 소속이면 수정 가능
  if (c.regUser && currentUser.bonbu && currentUser.dept) {
    const regUser = USERS.find(u => u.id === c.regUser);
    if (regUser && regUser.bonbu === currentUser.bonbu && regUser.dept === currentUser.dept) return true;
  }
  return false;
  */
}
function checkAuth() {
  const saved = localStorage.getItem('cu');
  if (!saved) return false;
  try {
    const u = JSON.parse(saved);
    if (!u || !u.id || !u.name) { localStorage.removeItem('cu'); return false; }
    // 7일 세션 만료 (2026-11-24, 12시간 → 7일. 새 코드 반영은 배포 감지 새로고침이 맡으므로 매일 재로그인할 필요 없음)
    const loginAt = +localStorage.getItem('_loginAt') || 0;
    if (loginAt && Date.now() - loginAt > 7 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem('cu');
      localStorage.removeItem('_loginAt');
      return false;
    }
    // 예전 세션에 평문 비번이 남아 있으면 즉시 지우고 정리본으로 다시 저장한다(2026-11-10, B2).
    if (u.pw != null) { delete u.pw; try { localStorage.setItem('cu', JSON.stringify(u)); } catch(e) {} }
    currentUser = u;
    return true;
  } catch(e) { return false; }
}
// 넷리파이에 폴더 통째로 수동 업로드하는 배포 방식이라 버전 번호를 따로 관리하지 않음 — 대신
// 배포되는 정적 파일들의 ETag(정적 호스팅이 파일 내용 기준으로 자동 부여)를 확인해서, 지난번
// 확인 때와 실제로 달라졌을 때만(=진짜 새 코드가 배포됐을 때만) 새로고침한다. 매번 무조건
// 새로고침하던 예전 방식은 12시간 세션 만료 때문에 불필요한 Firestore 재구독(읽기 낭비)을 유발했음.
// script.js만 보면 projectlog.js/report.js/index.html/style.css만 바뀐 배포는 감지를 못 하므로
// 실제 배포되는 정적 파일을 전부 감시한다.
const _DEPLOY_WATCH_FILES = ['index.html', 'script.js', 'report.js', 'projectlog.js', 'style.css', 'aichat.js'];
// 새로고침 직전 console.log는 개발자도구 "Preserve log"가 꺼져있으면(기본값) 새로고침과 동시에
// 지워져버려서 못 본다 — localStorage에도 같이 남기고, 다음 로드 때 한 번 콘솔에 다시 찍어준다
// (2026-09-14, 사용자 요청 — 배포감지 새로고침 기록을 나중에도 확인하고 싶다는 요청).
(function _plReportPastDeployReload() {
  const raw = localStorage.getItem('_deployReloadLog');
  if (!raw) return;
  localStorage.removeItem('_deployReloadLog');
  try { console.log('[deploy] 직전 로드에서 파일 변경 감지로 새로고침됨', JSON.parse(raw)); } catch (e) {}
  // 갑자기 화면이 새로고침되면 사용자가 당황할 수 있어 — 원인을 사후에 짧게 알려준다.
  // #toast 요소는 이 스크립트보다 앞서 body에 있으니 바로 호출해도 안전하다(2026-09-17, 사용자 요청).
  try { toast('서비스 업데이트 완료', 'ok'); } catch (e) {}
})();
// source: 이 체크를 부른 곳 — 'initRoute'(새로고침/탭 재방문), 'goScreen'(메뉴 이동 시 스로틀 체크)
// 등을 로그에 같이 남겨서, goScreen 경로로 실제 새로고침이 도는지 콘솔로 구분해 확인할 수 있게
// 한다(2026-09-17, 사용자 요청).
async function _checkDeployVersion(source) {
  source = source || 'unknown';
  // file:// 로 직접 열어서 로컬 테스트할 땐 fetch가 CORS로 무조건 막혀서(브라우저가 콘솔에
  // 에러를 대량으로 찍음) 이 체크 자체가 의미 없다 — 실제 배포(http/https)에서만 동작하면 된다.
  if (location.protocol === 'file:') return false;
  try {
    const results = await Promise.all(_DEPLOY_WATCH_FILES.map(async file => {
      const res = await fetch(file, { method: 'HEAD', cache: 'no-store' });
      return { file, tag: res.headers.get('etag') || res.headers.get('last-modified') };
    }));
    const changedFiles = [];
    for (const { file, tag } of results) {
      if (!tag) continue; // 식별자를 못 얻은 파일은 스킵(안전하게 새로고침 생략)
      const key = '_deployTag_' + file;
      const prevTag = localStorage.getItem(key);
      localStorage.setItem(key, tag);
      if (prevTag && prevTag !== tag) changedFiles.push({ file, prevTag, tag });
    }
    if (changedFiles.length) {
      // 어떤 파일이 왜 새로고침을 유발했는지 나중에 찾아볼 수 있게 콘솔에 남긴다(2026-09-14,
      // 사용자 요청 — 새로고침이 배포 감지 때문인지 확인할 방법이 없었음). 이 로그 직후 바로
      // reload()가 실행되므로, "Preserve log" 꺼져있으면 사라진다 — localStorage에도 남겨서
      // 새로고침 직후 로드 시(_plReportPastDeployReload) 다시 한번 콘솔에 찍히게 한다.
      const logEntry = { time: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }), source, changedFiles };
      console.log('[deploy] 파일 변경 감지 → 새로고침', logEntry);
      localStorage.setItem('_deployReloadLog', JSON.stringify(logEntry));
      // 예전엔 여기서 해시를 무조건 #dashboard로 덮어썼는데, 그러면 배포 직후(자주 있는 일)
      // #pljump/#taxjump/#detail 같은 딥링크로 들어온 경우 새로고침과 동시에 그 목적지 정보가
      // 사라져서 그냥 홈으로 열려버렸다(Slack 바로가기 링크가 안 먹던 원인, 2026-09-08).
      // 지금 해시를 그대로 둔 채 새로고침하면 initRoute()가 재실행되며 알아서 복원한다.
      location.reload(true);
      return true;
    }
    return false;
  } catch (e) {
    console.error('[deploy] 버전 확인 실패:', e);
    return false;
  }
}
// 메뉴 전환(goScreen)마다 부르는 가벼운 버전 — HEAD 요청 자체는 Firestore와 무관해 공짜지만,
// 메뉴를 빠르게 여러 번 눌러도 매번 네트워크를 태우지 않게 최소 간격만 둔다. 일자별 뷰 인라인
// 수정 중(_plInlineEditId)엔 아예 건너뛴다 — 인라인 수정은 모달과 달리 화면을 안 덮어서 사이드바
// 클릭(=goScreen 실행)이 가능한 유일한 "저장 안 된 입력이 남아있을 수 있는" 상태라, 여기서
// _checkDeployVersion을 그냥 돌리면 파일 태그가 갱신돼버려 나중에 다시 체크할 때 "이미 최신"으로
// 오판하고 배포 감지를 영영 놓친다 — 그래서 갱신 자체를 건너뛰어 다음 기회에 다시 잡히게 한다
// (2026-09-17, 사용자와 설계 확정).
let _lastDeployCheckAt = 0;
function _checkDeployVersionThrottled() {
  if (typeof _plInlineEditId !== 'undefined' && _plInlineEditId != null) return;
  const now = Date.now();
  if (now - _lastDeployCheckAt < 60000) return;
  _lastDeployCheckAt = now;
  _checkDeployVersion('goScreen');
}
let _loginBusy = false;
async function login() {
  if (_loginBusy) return; // Cloud Function 콜드스타트로 수 초 걸릴 수 있어 Enter 연타·버튼 재클릭 중복 차단
  const id = document.getElementById('login-id').value.trim();
  const pw = document.getElementById('login-pw').value;
  const errEl = document.getElementById('login-err');
  const showLoginErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.style.display = ''; } };
  let user = null;

  // 버튼을 잠그고 스피너로 바꿔 "로그인 중"임을 바로 보여준다. 성공하면 화면이 넘어가고,
  // 실패·폴백이면 finally에서 원상복구된다(서버 응답 지연 동안 반응 없어 보이던 문제, 2026-10-29).
  const _loginBtn = document.getElementById('login-btn');
  _loginBusy = true;
  if (_loginBtn) { _loginBtn.disabled = true; _loginBtn.innerHTML = '<span class="btn-spin"></span>로그인 중…'; }
  try {

  // 1순위: 서버(Cloud Function)에서 검증 — 비밀번호 비교가 서버에서만 일어나고, 비번 뺀 프로필만 돌려받는다.
  // 인증 오류(아이디/비번 틀림·퇴사·잠금)는 그대로 표시하고, 네트워크/서버 장애일 때만 아래 구방식으로 폴백한다
  // (2026-10-23, 비밀번호 서버 검증 전환 — 장애 시에도 로그인이 끊기지 않게).
  if (window._fbFns) {
    try {
      const res = await window._fbFns.httpsCallable('verifyLogin')({ id, pw });
      user = res.data && res.data.user ? res.data.user : null;
      // Firebase 출입증으로 로그인(보안 2단계, 2026-11-24). 실패해도 지금은 로그인을 막지 않는다 —
      // 규칙을 잠그기 전까지는 출입증 없이도 데이터를 읽을 수 있기 때문(잠근 뒤엔 데이터가 안 뜸 → 콘솔 경고로 확인).
      if (user && res.data.token && window._fbAuth) {
        try { await window._fbAuth.signInWithCustomToken(res.data.token); }
        catch (e) { console.warn('[login] Firebase 출입증 로그인 실패:', e && (e.code || e.message)); }
      }
      // 평문 비밀번호는 더 이상 세션/로컬스토리지에 보관하지 않는다(2026-11-10, B2).
      // 관리자 인증이 필요한 작업(비번 초기화·사용자 등록)은 그 순간 관리자가 비번을 직접 입력한다.
    } catch (e) {
      const code = (e && e.code) || '';
      const AUTH_ERRS = ['functions/unauthenticated', 'functions/permission-denied', 'functions/invalid-argument', 'functions/resource-exhausted'];
      if (AUTH_ERRS.includes(code)) return showLoginErr(e.message || '아이디 또는 비밀번호가 올바르지 않습니다.');
      console.warn('[login] 서버 검증 실패 → 구방식으로 폴백:', code, e && e.message);
    }
  }

  // 2순위(폴백): 서버 함수가 없거나 장애일 때만 — 기존 클라이언트 방식. USERS 미로드 시 Firebase 직접 조회.
  if (!user) {
    user = USERS.find(u => u.id === id && u.pw === pw);
    if (!user && window._db) {
      try {
        const doc = await window._db.collection('users').doc(id).get();
        if (doc.exists) { const u = doc.data(); if (u.pw === pw) user = u; }
      } catch(e) {}
    }
    if (!user) return showLoginErr('아이디 또는 비밀번호가 올바르지 않습니다.');
    if (user.isActive === false) return showLoginErr('퇴사 처리된 계정입니다. 관리자에게 문의해주세요.');
  }
  if (errEl) errEl.style.display = 'none';
  currentUser = user;
  localStorage.setItem('cu', JSON.stringify(user));
  localStorage.setItem('_loginAt', Date.now());
  // 마지막 로그인 시각 — 사용자관리 목록에 표시한다. users 문서에 바로 기록(merge)하고,
  // 세션의 user 객체에도 즉시 반영해 두어 onSnapshot 반영 전에도 UI가 맞게 보이게 한다.
  if (window._db && user.id) {
    const _nowIso = new Date().toISOString();
    user.lastLoginAt = _nowIso;
    window._db.collection('users').doc(user.id).set({ lastLoginAt: _nowIso }, { merge: true }).catch(() => {});
  }
  if (window._db && user.id !== 'admin') {
    window._db.collection('loginHistory').add({
      userId: user.id, name: user.name,
      dept: [user.bonbu, user.dept].filter(Boolean).join(' ') || '',
      loginAt: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
  }
  _updateUserUI();
  // 데이터 구독은 로그인(출입증) 뒤에 시작한다 — 로그인 화면에선 아무것도 읽지 않음(보안 2단계)
  if (_fbDataStarted) _fbWatchNotifications(); else _fbStartData();
  // admin 자동 백업 — 하루 한 번
  if (user.isAdmin) {
    const today = new Date().toISOString().slice(0, 10);
    const lastBackup = localStorage.getItem('_lastAutoBackup');
    if (lastBackup !== today) {
      setTimeout(async () => {
        await backupDB();
        localStorage.setItem('_lastAutoBackup', today);
      }, 2000);
    }
  }
  // 로그인 전에 detail/pljump/taxjump URL로 접근했던 경우 복원 — 이 세 분기는 goScreen()을
  // 거치지 않고 바로 화면을 띄우므로, goScreen 안에 넣어둔 배포 체크가 여기선 안 걸린다.
  // 로그인 시점에 한 번은 걸리게 별도로 호출한다(2026-09-17, 사용자 리포트 — 딥링크로
  // 로그인하면 배포 감지가 빠지는 구멍이 있었음).
  _checkDeployVersionThrottled();
  const afterHash = sessionStorage.getItem('_afterLoginHash');
  if (afterHash) {
    sessionStorage.removeItem('_afterLoginHash');
    const id = afterHash.split('/')[1];
    if (id && afterHash.startsWith('pljump/')) {
      if (typeof plJumpToLog === 'function') plJumpToLog(id);
      return;
    }
    if (id && afterHash.startsWith('taxjump/')) {
      _taxJumpToGroup(id);
      return;
    }
    if (id) {
      const idx = DATA.findIndex(c => c.id === id);
      if (idx !== -1) { openDetail(idx); return; }
      window._pendingDetailId = id; // Firebase 로드 후 처리
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      document.getElementById('screen-detail').classList.add('active');
      document.querySelector('.topbar').style.display = 'none';
      return;
    }
  }
  goScreen('dashboard');
  } finally {
    _loginBusy = false;
    if (_loginBtn) { _loginBtn.disabled = false; _loginBtn.innerHTML = '로그인'; }
  }
}
function logout() {
  if (_notifUnsub) { _notifUnsub(); _notifUnsub = null; }
  NOTIFICATIONS.length = 0;
  currentUser = null;
  localStorage.removeItem('cu');
  localStorage.removeItem('_loginAt');
  goScreen('login');
  // Firebase 출입증도 반납하고 새로고침 — 메모리에 남은 캠페인·정산 데이터를 비우고, 다음 로그인 때
  // 새 출입증으로 구독을 처음부터 다시 건다(규칙 잠금 후엔 출입증 없는 구독이 끊겨 되살아나지 않음).
  if (window._fbAuth) window._fbAuth.signOut().catch(() => {}).finally(() => location.reload());
}
// ── 사람별 마지막 활동 (2026-11-24) ──
// 로그인 유지가 7일로 늘어 로그인 기록만으론 "요즘 쓰는지"를 알기 어려워서, 메뉴 이동 때
// userActivity/{userId} 문서 하나를 덮어쓴다(사람당 문서 1개 — 기록이 쌓이지 않음).
// 비용을 줄이려고 사람당 1시간에 1번만 쓴다(그래서 표시 시각은 최대 1시간 오차). 관리자는 기록 안 함.
// users 문서에 넣지 않는 이유: 모두가 users를 실시간 구독 중이라 쓸 때마다 전원에게 읽기·재렌더가 생김.
const _ACT_INTERVAL_MS = 60 * 60 * 1000;
let _actMemAt = 0; // localStorage를 못 쓰는 브라우저용 대체값
function _activityTouch(screen) {
  try {
    if (!window._db || !currentUser || !currentUser.id || currentUser.isAdmin) return;
    const key = '_actAt_' + currentUser.id;
    let last = _actMemAt;
    try { last = Math.max(last, +localStorage.getItem(key) || 0); } catch (e) {}
    const now = Date.now();
    if (now - last < _ACT_INTERVAL_MS) return;
    _actMemAt = now;
    try { localStorage.setItem(key, String(now)); } catch (e) {}
    window._db.collection('userActivity').doc(currentUser.id).set({
      userId: currentUser.id,
      name: currentUser.name || '',
      lastAt: firebase.firestore.FieldValue.serverTimestamp(),
      lastScreen: screen || ''
    }, { merge: true }).catch(e => console.warn('[활동기록] 저장 실패:', e && (e.code || e.message)));
  } catch (e) { /* 부가 기록이라 화면 이동을 막지 않음 */ }
}
function _actAgo(dt) {
  const m = Math.floor((Date.now() - dt.getTime()) / 60000);
  if (m < 60) return '1시간 이내';
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}
async function openLoginHistory() {
  if (!currentUser?.isAdmin && currentUser?.id !== 'soongeun' && currentUser?.id !== 'jaehyun') return;
  const el = document.getElementById('login-history-list');
  if (el) el.innerHTML = '<div style="padding:20px;color:var(--text3);text-align:center;">불러오는 중...</div>';
  openModal('modalLoginHistory');
  try {
    const [actSnap, snap] = await Promise.all([
      window._db.collection('userActivity').get().catch(e => { console.warn('[활동기록] 조회 실패:', e); return null; }),
      window._db.collection('loginHistory').orderBy('loginAt', 'desc').limit(100).get()
    ]);
    if (!el) return;
    const pad = n => String(n).padStart(2, '0');
    const fmt = dt => `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    // ① 사람별 마지막 활동 — 관리자·테스트 계정 제외, 기록 없는 사람도 표시. 최근 활동 순.
    const act = {};
    if (actSnap) actSnap.forEach(d => { const r = d.data(); if (r.lastAt?.toDate) act[d.id] = r; });
    const lastLogin = {};
    snap.docs.forEach(d => { const r = d.data(); const uid = r.userId || r.id; if (uid && !lastLogin[uid] && r.loginAt?.toDate) lastLogin[uid] = r.loginAt.toDate(); });
    const people = USERS.filter(u => u.id && !u.isAdmin && u.id !== 'user')
      .map(u => ({ u, a: act[u.id], at: act[u.id] ? act[u.id].lastAt.toDate() : null }))
      .sort((x, y) => (y.at ? y.at.getTime() : 0) - (x.at ? x.at.getTime() : 0));
    const actRows = people.map(({ u, a, at }) => {
      const stale = !at || (Date.now() - at.getTime()) > 7 * 86400000;
      const ll = lastLogin[u.id];
      return `<div style="display:flex;gap:12px;padding:7px 16px;border-bottom:1px solid var(--border);font-size:13px;align-items:center;${stale ? 'color:var(--text3);' : ''}">
        <span style="font-weight:600;min-width:56px;">${_escHtml(u.name || u.id)}</span>
        <span style="color:var(--text3);font-size:12px;min-width:70px;">${_escHtml(u.dept || '')}</span>
        <span style="font-family:monospace;min-width:120px;">${at ? fmt(at) : '기록 없음'}</span>
        <span style="font-size:12px;min-width:64px;">${at ? _actAgo(at) : ''}</span>
        <span style="font-size:12px;color:var(--text3);">${a ? _escHtml(USAGE_SCREEN_LABELS[a.lastScreen] || a.lastScreen || '') : ''}</span>
        <span style="margin-left:auto;font-size:11.5px;color:var(--text3);" title="최근 로그인(최근 100건 안에서)">${ll ? '로그인 ' + fmt(ll).slice(5) : ''}</span>
      </div>`;
    }).join('');
    const head = t => `<div style="padding:10px 16px 6px;font-size:12px;font-weight:700;color:var(--text2);">${t}</div>`;
    // ② 로그인 기록(기존)
    const rows = snap.empty ? '<div style="padding:20px;color:var(--text3);text-align:center;">기록 없음</div>' : snap.docs.map(d => {
      const r = d.data();
      const dt = r.loginAt?.toDate ? r.loginAt.toDate() : new Date(0);
      const pad = n => String(n).padStart(2, '0');
      const dtStr = `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
      return `<div style="display:flex;gap:16px;padding:8px 16px;border-bottom:1px solid var(--border);font-size:13px;align-items:center;">
        <span style="color:var(--text3);min-width:150px;font-family:monospace;">${dtStr}</span>
        <span style="font-weight:600;min-width:56px;">${r.name}</span>
        <span style="color:var(--text3);font-size:12px;">${r.dept || ''}</span>
        <span style="margin-left:auto;color:var(--text3);font-size:12px;">로그인</span>
      </div>`;
    }).join('');
    el.style.cssText = 'overflow-y:auto;max-height:70vh;';
    el.innerHTML = head('사람별 마지막 활동 <span style="font-weight:400;color:var(--text3);">· 메뉴 이동 기준, 1시간 단위 기록 · 관리자 제외 · 7일 넘으면 흐리게</span>')
      + actRows
      + head('로그인 기록 <span style="font-weight:400;color:var(--text3);">· 최근 100건</span>')
      + rows;
  } catch(e) {
    if (el) el.innerHTML = '<div style="padding:20px;color:var(--danger);">불러오기 실패</div>';
  }
}
// ══════════════════════════════════════════
// 사용현황 분석 (관리자 전용)
// ══════════════════════════════════════════
function usageSwitchTab(tab) {
  document.querySelectorAll('#usage-tabs .view-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('usage-tab-' + tab)?.classList.add('active');
  document.querySelectorAll('.usage-pane').forEach(p => p.style.display = 'none');
  const pane = document.getElementById('usage-pane-' + tab);
  if (pane) pane.style.display = '';
  if (tab === 'login') renderUsageLoginPattern();
  if (tab === 'menu')  { _usagePopulateUserSel(); renderUsageMenuStats(); }
  if (tab === 'people') renderUsagePeople();
  if (tab === 'error') renderUsageErrorStats();
  if (tab === 'filter') renderUsageFilterStats();
  if (tab === 'action') renderUsageActionStats();
  if (tab === 'qw') renderUsageQuickWrite();
}

// ── 프로젝트일지 빠른 작성(베타) 사람별 기록 (2026-11-23) ──
// quickWriteEvents: 이벤트 한 줄씩 { sessionId, event, userId, userName, dept, at, date, ...세부 }
//   event = open | close(정리 요청 없이 닫음) | request | done(memo·aiResult 포함) | fail | target(대상 확인)
//         | save(최종 저장 내용·고친 칸) | abandon(정리 후 저장 안 하고 닫음)
// 관리자 계정은 기록 자체를 안 하므로(projectlog.js _plQwLog) 집계에서도 관리자를 뺀 사용자 전원을 보여준다.
let _usageQwDays = 7, _usageQwEvents = [], _usageQwSel = null, _usageQwSort = { k: 'save', dir: -1 };
function usageSetQwDays(n) {
  _usageQwDays = n;
  document.getElementById('usage-qw-d7')?.classList.toggle('active', n === 7);
  document.getElementById('usage-qw-d30')?.classList.toggle('active', n === 30);
  renderUsageQuickWrite();
}
async function renderUsageQuickWrite() {
  const body = document.getElementById('usage-qw-body');
  if (!body || !window._db) return;
  body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">불러오는 중...</div></div>';
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (_usageQwDays - 1));
  try {
    const snap = await window._db.collection('quickWriteEvents').where('date', '>=', _usageDateStr(since)).get();
    _usageQwEvents = snap.docs.map(d => Object.assign({ _id: d.id }, d.data())).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    _renderUsageQwBody();
  } catch (e) {
    console.error('[사용현황] 빠른 작성 기록 로드 실패', e);
    body.innerHTML = `<div class="table-card"><div style="padding:30px;text-align:center;color:var(--red);font-size:13px;">불러오기 실패 (${_escHtml(String(e?.message || e))})</div></div>`;
  }
}
function _usageQwRows() {
  const users = USERS.filter(u => !u.isAdmin && u.id !== 'user');
  const by = {};
  const blank = (id, name, dept) => ({ id, name, dept, open: 0, req: 0, fail: 0, save: 0, chg: 0, edits: 0, savedLogs: 0, contReq: 0, contSave: 0, split: 0, cost: 0, inTok: 0, outTok: 0, calls: 0, sugg: 0, link: 0, skip: 0, last: '' });
  users.forEach(u => { by[u.id] = blank(u.id, u.name, [u.bonbu, u.dept].filter(Boolean).join(' ')); });
  _usageQwEvents.forEach(e => {
    let r = by[e.userId];
    if (!r) r = by[e.userId] = blank(e.userId, e.userName || e.userId, [e.bonbu, e.dept].filter(Boolean).join(' '));
    if (e.event === 'open') r.open++;
    if (e.event === 'request') r.req++;
    if (e.event === 'fail' || e.event === 'cont_fail') r.fail++;
    if (e.event === 'cont_request') r.contReq++;
    if (e.event === 'split') r.split++;
    if (e.event === 'cont_suggest') r.sugg++;
    if (e.event === 'cont_link') r.link++;
    if (e.event === 'cont_unlink') r.link = Math.max(0, r.link - 1);
    if (e.event === 'cont_skip') r.skip++;
    if (e.event === 'save') {
      if (e.mode === 'continue') r.contSave++; else { r.save++; r.chg += e.targetChangedBlocks || 0; }
      r.edits += e.editedCount || 0; r.savedLogs += e.logCount || 0;
    }
    // 실제 비용 — AI를 호출한 이벤트(정리 완료·실패)에 서버가 돌려준 토큰으로 계산된 금액이 남아 있다
    if (['done', 'fail', 'cont_done', 'cont_fail'].includes(e.event) && (e.inputTokens != null || e.costUsd != null)) {
      r.calls++; r.cost += e.costUsd || 0; r.inTok += e.inputTokens || 0; r.outTok += e.outputTokens || 0;
    }
    if ((e.at || '') > r.last) r.last = e.at || '';
  });
  return Object.values(by).map(r => Object.assign(r, { rate: r.req ? r.save / r.req : null, editAvg: r.savedLogs ? r.edits / r.savedLogs : null }));
}
function _usageQwStatus(r) {
  if (!r.open && !r.contReq) return '<span class="badge" style="background:var(--surface2);color:var(--text3);">안 씀</span>';
  if (!r.open) return '<span class="badge" style="background:rgba(124,77,220,.12);color:#6f45c9;">이어쓰기 AI만</span>';
  if (!r.save) return '<span class="badge" style="background:rgba(240,190,60,.18);color:#a8710f;">열어만 봄</span>';
  return r.rate >= 0.7 ? '<span class="badge" style="background:var(--green-bg);color:var(--green);">꾸준히 씀</span>'
    : '<span class="badge" style="background:rgba(240,190,60,.18);color:#a8710f;">가끔 씀</span>';
}
function usageQwSort(k) {
  _usageQwSort = { k, dir: _usageQwSort.k === k ? -_usageQwSort.dir : -1 };
  _renderUsageQwBody();
}
function usageQwSelect(uid) { _usageQwSel = uid; _renderUsageQwBody(); }
function _renderUsageQwBody() {
  const body = document.getElementById('usage-qw-body');
  if (!body) return;
  const rows = _usageQwRows();
  const sum = k => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const opened = rows.filter(r => r.open).length, savedPeople = rows.filter(r => r.save).length;
  const req = sum('req'), sv = sum('save'), savedLogs = sum('savedLogs');
  const kpi = (l, v, s) => `<div class="table-card" style="padding:12px 14px;min-width:0;"><div style="font-size:11.5px;color:var(--text3);">${l}</div><div style="font-size:20px;font-weight:700;font-family:'JetBrains Mono',Consolas,monospace;">${v}</div><div style="font-size:11.5px;color:var(--text2);">${s}</div></div>`;
  const { k, dir } = _usageQwSort;
  rows.sort((a, b) => { const va = a[k] ?? -1, vb = b[k] ?? -1; return (typeof va === 'string' ? String(va).localeCompare(String(vb), 'ko') : va - vb) * dir; });
  const th = (key, label, right) => `<th style="cursor:pointer;${right ? 'text-align:right;' : ''}" onclick="usageQwSort('${key}')">${label}${k === key ? (dir < 0 ? ' ▾' : ' ▴') : ''}</th>`;
  const fmtAt = s => s ? new Date(s).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const usd = v => '$' + (v || 0).toFixed(v >= 1 ? 2 : 3);
  const tr = rows.map(r => `<tr style="cursor:pointer;${r.id === _usageQwSel ? 'background:var(--accent-light);' : ''}${(r.open || r.contReq) ? '' : 'color:var(--text3);'}" onclick="usageQwSelect('${_escHtml(r.id)}')">
      <td><b>${_escHtml(r.name)}</b></td><td>${_escHtml(r.dept)}</td>
      <td style="text-align:right;">${r.open}</td><td style="text-align:right;">${r.req}</td><td style="text-align:right;">${r.fail}</td>
      <td style="text-align:right;">${r.save}</td><td style="text-align:right;">${r.rate == null ? '—' : Math.round(r.rate * 100) + '%'}</td>
      <td style="text-align:right;">${r.chg}</td><td style="text-align:right;">${r.split}</td><td style="text-align:right;">${r.contReq ? `${r.contSave}/${r.contReq}` : '—'}</td>
      <td style="text-align:right;">${r.editAvg == null ? '—' : r.editAvg.toFixed(1)}</td>
      <td style="text-align:right;" title="입력 ${r.inTok.toLocaleString()} · 출력 ${r.outTok.toLocaleString()} 토큰 · AI 호출 ${r.calls}회">${r.calls ? usd(r.cost) : '—'}</td>
      <td style="white-space:nowrap;">${r.last ? fmtAt(r.last) : '—'}</td><td>${_usageQwStatus(r)}</td></tr>`).join('');
  body.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px;">
      ${kpi('열어 본 사람', `${opened}<span style="font-size:12px;">/${rows.length}명</span>`, `열기 ${sum('open')}회`)}
      ${kpi('저장한 사람', `${savedPeople}명`, `저장 ${sv}회 · 일지 ${savedLogs}건`)}
      ${kpi('저장률', req ? Math.round(sv / req * 100) + '%' : '—', `정리 요청 ${req}회 중 · 실패 ${sum('fail')}회`)}
      ${kpi('대상 바꾼 블록', `${sum('chg')}개`, 'AI가 찾은 대상을 사람이 바꾼 수')}
      ${kpi('평균 고친 칸', savedLogs ? (sum('edits') / savedLogs).toFixed(1) + '칸' : '—', '저장 일지 1건당 유형·진척률·내용·하위줄')}
      ${kpi('실제 AI 비용', usd(sum('cost')), `AI 호출 ${sum('calls')}회 · 1회 평균 ${sum('calls') ? usd(sum('cost') / sum('calls')) : '—'} · 입력 ${sum('inTok').toLocaleString()} / 출력 ${sum('outTok').toLocaleString()} 토큰`)}
      ${kpi('이어쓰기 AI', `${sum('contSave')}/${sum('contReq')}`, '저장 / 정리 요청 · 블록 분리 ' + sum('split') + '회')}
      ${kpi('이어쓰기 후보 연결', sum('sugg') ? Math.round(sum('link') / sum('sugg') * 100) + '%' : '—', `후보 제시 ${sum('sugg')}건 중 연결 ${sum('link')} · 새 일지로 ${sum('skip')} · 그냥 둠 ${Math.max(0, sum('sugg') - sum('link') - sum('skip'))}`)}
    </div>
    <div class="table-card">
      <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">사람별 요약</span><span style="font-size:11px;color:var(--text3);margin-left:8px;">한 번도 안 연 사람도 0으로 보여요 · 줄을 누르면 아래에 기록이 열려요</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;">
        <thead><tr>${th('name', '이름')}${th('dept', '소속')}${th('open', '열기', 1)}${th('req', '정리 요청', 1)}${th('fail', '실패', 1)}${th('save', '저장', 1)}${th('rate', '저장률', 1)}${th('chg', '대상 바꿈', 1)}${th('split', '블록 분리', 1)}${th('contReq', '이어쓰기 AI', 1)}${th('editAvg', '평균 고친 칸', 1)}${th('cost', '비용', 1)}${th('last', '마지막 사용')}<th>상태</th></tr></thead>
        <tbody>${tr}</tbody>
      </table></div>
    </div>
    <div class="table-card" style="margin-top:12px;" id="usage-qw-detail">${_usageQwDetailHtml(rows.find(r => r.id === _usageQwSel))}</div>`;
}
function _usageQwDetailHtml(r) {
  if (!r) return '<div style="padding:24px;text-align:center;color:var(--text3);font-size:13px;">위 표에서 사람을 누르면 그 사람의 기록이 시간순으로 나와요.</div>';
  const evs = _usageQwEvents.filter(e => e.userId === r.id);
  const head = `<div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">${_escHtml(r.name)} · 기록</span><span style="font-size:11px;color:var(--text3);margin-left:8px;">최근 ${_usageQwDays}일 · ${evs.length}건</span></div>`;
  if (!evs.length) return head + '<div style="padding:20px;color:var(--text3);font-size:13px;">이 기간에 빠른 작성을 연 기록이 없어요.</div>';
  const label = { open: '열기', close: '정리 요청 없이 닫음', request: 'AI 정리 요청', done: 'AI 정리 완료', fail: 'AI 정리 실패', target: '대상 확인', save: '저장', abandon: '정리 후 저장 안 하고 닫음',
    split: '블록 분리', cont_suggest: '이어쓰기 후보 제시', cont_link: '이어쓰기 후보 연결', cont_unlink: '이어쓰기 연결 취소', cont_skip: '후보 무시(새 일지로)', cont_request: '이어쓰기 AI 요청', cont_done: '이어쓰기 AI 정리 완료', cont_fail: '이어쓰기 AI 실패', cont_abandon: '이어쓰기 AI 후 저장 안 하고 닫음' };
  const color = { fail: 'var(--red)', cont_fail: 'var(--red)', save: 'var(--green)', done: '#7c4ddc', request: '#7c4ddc', cont_done: '#7c4ddc', cont_request: '#7c4ddc' };
  const costTxt = e => (e.inputTokens != null || e.costUsd != null)
    ? `<span style="color:var(--text3);font-size:11.5px;"> · 입력 ${(e.inputTokens || 0).toLocaleString()} / 출력 ${(e.outputTokens || 0).toLocaleString()} 토큰${e.costUsd != null ? ' · $' + e.costUsd.toFixed(4) : ''}</span>` : '';
  const contText = items => (items || []).map((it, i) => `${i ? '(별건) ' : ''}${it.type} · ${it.stage || (it.progress != null ? it.progress + '%' : '-')}\n${it.summary}${(it.details || []).map(d => '\nㄴ ' + d).join('')}`).join('\n\n');
  const fmtAt = s => s ? new Date(s).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
  const pre = t => `<pre style="margin:0;white-space:pre-wrap;font-family:inherit;font-size:12px;">${_escHtml(t || '')}</pre>`;
  const aiText = blocks => (blocks || []).map(b => `[${b.target?.text || ''}${b.target?.kind === 'media' ? ' · 매체' : b.target?.kind === 'internal' ? ' · 내부' : ''}]\n` +
    (b.items || []).map(it => `${it.type} · ${it.stage || (it.progress != null ? it.progress + '%' : '-')}\n${it.summary}${(it.details || []).map(d => '\nㄴ ' + d).join('')}${(it.medias || []).length ? '\n(매체: ' + it.medias.join(', ') + ')' : ''}`).join('\n\n')).join('\n\n');
  const saveText = items => (items || []).map(x => `[${x.target}] ${x.logType === '시스템제약' ? '매체정보' : x.logType} · ${x.progress ?? '-'}%${x.targetChanged ? ' (대상 바꿈)' : ''}${x.manualItem ? ' (직접 추가한 항목)' : ''}${x.continued ? (x.resolved ? ' (이어쓰기·완료 처리)' : ' (이어쓰기)') : ''}\n${x.summary}${(x.detail || []).map(d => '\nㄴ ' + d).join('')}${(x.editedFields || []).length ? '\n→ 고친 칸: ' + x.editedFields.join(', ') : ''}`).join('\n\n');
  const rowsHtml = evs.map(e => {
    let d = '';
    if (e.event === 'request') d = `메모 ${e.memoLen || 0}자`;
    if (e.event === 'done') {
      const saved = _usageQwEvents.find(x => x.sessionId && x.sessionId === e.sessionId && x.event === 'save');
      d = `블록 ${e.blockCount || 0}개 · 항목 ${e.itemCount || 0}개 · ${((e.ms || 0) / 1000).toFixed(1)}초`
        + (e.matched || []).map(m => `<div style="font-size:11.5px;color:var(--text3);">"${_escHtml(m.from)}" → ${m.cands?.length ? _escHtml(m.cands.join(' / ')) : '<span style="color:var(--red);">못 찾음</span>'}</div>`).join('')
        + `<details style="margin-top:4px;"><summary style="cursor:pointer;color:var(--accent);font-size:12px;">메모 · AI 결과 · 최종 저장 비교</summary>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:6px;">
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">쓴 메모</div>${pre(e.memo)}</div>
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">AI가 정리한 결과</div>${pre(aiText(e.aiResult))}</div>
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">실제로 저장한 내용</div>${saved ? pre(saveText(saved.items)) : '<span style="font-size:12px;color:var(--text3);">저장하지 않음</span>'}</div>
          </div></details>`;
    }
    if (e.event === 'done') d += costTxt(e);
    if (e.event === 'fail' || e.event === 'cont_fail') d = `<span style="color:var(--red);">${_escHtml(e.error || '')}</span>${costTxt(e)}`;
    if (e.event === 'cont_request') d = `메모 ${e.memoLen || 0}자`;
    if (e.event === 'split') d = `${_escHtml(e.from || '')} → <b>${_escHtml(e.to || '')}</b> · ${_escHtml(e.summary || '')}`;
    if (e.event === 'cont_suggest') d = `${_escHtml(e.target || '')} · "${_escHtml(e.summary || '')}" → 후보 ${e.candCount || 0}건`;
    if (e.event === 'cont_link') d = `"${_escHtml(e.summary || '')}" → <b>${_escHtml(e.logSummary || '')}</b> (${e.logProgress ?? '-'}%)에 이어서`;
    if (e.event === 'cont_unlink') d = `"${_escHtml(e.summary || '')}"${e.reason === 'target_changed' ? ' · 대상이 바뀌어 자동 해제' : ''}`;
    if (e.event === 'cont_skip') d = `"${_escHtml(e.summary || '')}" · 후보 ${(e.candIds || []).length}건 무시`;
    if (e.event === 'cont_abandon') d = `걸린 시간 ${Math.round((e.durationSec || 0) / 60 * 10) / 10}분`;
    if (e.event === 'cont_done') {
      const saved = _usageQwEvents.find(x => x.sessionId && x.sessionId === e.sessionId && x.event === 'save');
      d = `${_escHtml(e.target || '')} · 항목 ${e.itemCount || 0}개 · ${((e.ms || 0) / 1000).toFixed(1)}초${e.resolveSuggested ? ' · <b>완료 제안함</b>' : ''}${costTxt(e)}`
        + `<details style="margin-top:4px;"><summary style="cursor:pointer;color:var(--accent);font-size:12px;">이전 기록 · 메모 · AI 결과 · 최종 저장 비교</summary>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:6px;">
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">이전 기록</div>${pre(`${e.prev?.summary || ''}${e.prev?.progress != null ? ' (' + e.prev.progress + '%)' : ''}`)}</div>
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">쓴 메모</div>${pre(e.memo)}</div>
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">AI가 정리한 결과</div>${pre(contText(e.aiResult))}</div>
            <div style="border:1px solid var(--border);border-radius:8px;padding:8px;background:var(--surface2);"><div style="font-size:11.5px;color:var(--text3);margin-bottom:4px;">실제로 저장한 내용</div>${saved ? pre(saveText(saved.items)) : '<span style="font-size:12px;color:var(--text3);">저장하지 않음</span>'}</div>
          </div></details>`;
    }
    if (e.event === 'target') d = `"${_escHtml(e.from || '')}" → <b>${_escHtml(e.label || '')}</b>${e.changed ? ' <span style="color:#a8710f;">(직접 바꿈)</span>' : ' (AI가 찾은 대상 그대로)'}`;
    if (e.event === 'save') d = (e.mode === 'continue' ? '<b style="color:#6f45c9;">이어쓰기 AI</b> · ' : '') + `일지 ${e.logCount || 0}건 · ${e.mode === 'continue' ? '' : `대상 바꾼 블록 ${e.targetChangedBlocks || 0} · `}고친 칸 ${e.editedCount || 0} · 걸린 시간 ${Math.round((e.durationSec || 0) / 60 * 10) / 10}분`;
    if (e.event === 'abandon') d = `걸린 시간 ${Math.round((e.durationSec || 0) / 60 * 10) / 10}분 · 확인 안 한 블록 ${e.unconfirmedBlocks || 0}개`;
    return `<tr><td style="white-space:nowrap;color:var(--text2);font-family:'JetBrains Mono',Consolas,monospace;font-size:12px;">${fmtAt(e.at)}</td>
      <td style="white-space:nowrap;font-weight:700;color:${color[e.event] || 'var(--text)'};">${label[e.event] || _escHtml(e.event)}</td><td style="min-width:0;">${d}</td></tr>`;
  }).join('');
  return head + `<div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr><th>시각</th><th>행동</th><th>세부</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
}

async function renderUsageErrorStats() {
  const tbody = document.getElementById('usage-error-tbody');
  if (!tbody || !window._db) return;
  tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text3);padding:24px;">불러오는 중...</td></tr>';
  try {
    const snap = await window._db.collection('errorStatsDaily').get();
    const rows = []; // { screen, label, count }
    const idx = {};
    snap.forEach(d => {
      const data = d.data();
      Object.keys(data).forEach(screen => {
        Object.keys(data[screen]).forEach(label => {
          const key = screen + '||' + label;
          if (idx[key] == null) { idx[key] = rows.length; rows.push({ screen, label, count: 0 }); }
          rows[idx[key]].count += data[screen][label] || 0;
        });
      });
    });
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text3);padding:24px;">에러 기록이 없습니다.</td></tr>'; return; }
    rows.sort((a, b) => b.count - a.count);
    tbody.innerHTML = rows.map(r => `<tr>
      <td>${_escHtml(USAGE_SCREEN_LABELS[r.screen] || r.screen)}</td>
      <td>${_escHtml({ uncaught: 'JS예외', promise: 'Promise', external: '외부 스크립트(내용 확인 불가)' }[r.label] || r.label)}</td>
      <td style="text-align:right;color:${r.label === 'external' ? 'var(--text3)' : 'var(--red)'};font-weight:600;">${r.count.toLocaleString()}건</td>
    </tr>`).join('');
  } catch(e) {
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--red);padding:24px;">불러오기 실패</td></tr>';
  }
  renderUsageErrorEvents();
}

// 최근 에러 '상세' — errorEvents 원시 이벤트(시각·화면·사용자·메시지)
async function renderUsageErrorEvents() {
  const tbody = document.getElementById('usage-errorevt-tbody');
  if (!tbody || !window._db) return;
  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text3);padding:24px;">불러오는 중...</td></tr>';
  try {
    const snap = await window._db.collection('errorEvents').orderBy('at', 'desc').limit(100).get();
    if (snap.empty) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text3);padding:24px;">상세 에러 기록이 없습니다. (이후 발생분부터 쌓입니다)</td></tr>'; return; }
    const kindLabel = { uncaught: 'JS예외', promise: 'Promise', external: '외부 스크립트' };
    tbody.innerHTML = snap.docs.map(d => {
      const r = d.data();
      const at = r.at?.toDate ? r.at.toDate() : (r.at ? new Date(r.at) : null);
      const when = at ? at.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
      const who = (r.userName || r.userId || '—') + (r.isAdmin ? ' (관리자)' : '');
      // 예전 기록의 'Script error.'(내용 가려진 바깥 스크립트 오류)도 같은 묶음으로 표시
      const _ext = r.label === 'external' || /^Script error.?$/i.test(r.message || '');
      return `<tr>
        <td style="white-space:nowrap;color:var(--text2);">${_escHtml(when)}</td>
        <td>${_escHtml(USAGE_SCREEN_LABELS[r.screen] || r.screen || '—')}</td>
        <td>${_escHtml(who)}</td>
        <td style="white-space:nowrap;">${_escHtml(kindLabel[_ext ? 'external' : r.label] || r.label || '—')}</td>
        <td style="color:${_ext ? 'var(--text3)' : 'var(--red)'};word-break:break-word;">${_escHtml(_ext ? '외부 스크립트 오류 — 브라우저가 내용을 가림(확장 프로그램 또는 바깥 라이브러리)' : (r.message || '(메시지 없음)'))}${r.source ? `<div style="font-size:11px;color:var(--text3);">${_escHtml(r.source)}</div>` : ''}</td>
      </tr>`;
    }).join('');
  } catch (e) {
    // orderBy(at) 인덱스가 아직 없거나 로드 실패 — 조용히 안내
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--red);padding:24px;">상세 불러오기 실패 (' + _escHtml(String(e?.message || e)) + ')</td></tr>';
  }
}

const USAGE_SCREEN_LABELS = {dashboard:'대시보드',calendar:'캘린더',campaigns:'캠페인 목록',perf:'성과분석',settlement:'정산',monthly:'월별 발송량',tax:'세금계산서',kpi:'KPI/매출현황',projectlog:'프로젝트일지',pipeline:'영업 리포트',adreport:'광고주 리포트',media:'매체사 관리','media-detail':'매체사 상세',seller:'매출처 관리',users:'사용자 관리',usage:'사용현황',payment:'월별 지급내역','payment-detail':'월별 지급내역 상세'};

function _usagePopulateUserSel() {
  const sel = document.getElementById('usage-menu-user-sel');
  if (!sel || sel.dataset.init) return;
  sel.innerHTML = '<option value="">전체</option>' +
    USERS.filter(u => !u.isAdmin && u.id !== 'user').sort((a,b) => a.name.localeCompare(b.name,'ko'))
      .map(u => `<option value="${u.id}">${_escHtml(u.name)}</option>`).join('');
  sel.dataset.init = '1';
}

async function renderUsageMenuStats() {
  const tbody = document.getElementById('usage-menu-tbody');
  const userSel = document.getElementById('usage-menu-user-sel');
  if (!tbody || !window._db) return;
  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:24px;">불러오는 중...</td></tr>';
  const selectedUserId = userSel?.value || '';
  try {
    const statsByScreen = {};
    const _bump = (screen, add) => {
      if (!statsByScreen[screen]) statsByScreen[screen] = { visitCount:0, totalDurationSec:0, totalLoadMs:0, loadSampleCount:0 };
      const s = statsByScreen[screen];
      s.visitCount += add.visitCount||0; s.totalDurationSec += add.totalDurationSec||0;
      s.totalLoadMs += add.totalLoadMs||0; s.loadSampleCount += add.loadSampleCount||0;
    };
    if (!selectedUserId) {
      const snap = await window._db.collection('screenStatsDaily').get();
      snap.forEach(d => {
        const data = d.data();
        Object.keys(data).forEach(screen => _bump(screen, data[screen]));
      });
    } else {
      // 사람별 일별 집계(하루 1문서)에서 그 사람 칸만 더한다 — 예전엔 그 사람의 전체 방문 원본을 다 받았음
      const snap = await window._db.collection('userStatsDaily').get();
      snap.forEach(d => {
        const scr = d.data()[selectedUserId]?.screens || {};
        Object.keys(scr).forEach(screen => _bump(screen, { visitCount: scr[screen].v || 0, totalDurationSec: scr[screen].d || 0 }));
      });
    }
    const screens = Object.keys(statsByScreen).sort((a,b) => statsByScreen[b].visitCount - statsByScreen[a].visitCount);
    if (!screens.length) { tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:24px;">데이터가 없습니다.</td></tr>'; return; }
    tbody.innerHTML = screens.map(screen => {
      const s = statsByScreen[screen];
      const avgDur = s.visitCount ? Math.round(s.totalDurationSec / s.visitCount) : 0;
      const avgLoad = s.loadSampleCount ? Math.round(s.totalLoadMs / s.loadSampleCount) : null;
      return `<tr>
        <td>${_escHtml(USAGE_SCREEN_LABELS[screen] || screen)}</td>
        <td style="text-align:right;">${s.visitCount.toLocaleString()}회</td>
        <td style="text-align:right;">${avgDur.toLocaleString()}초</td>
        <td style="text-align:right;">${avgLoad != null ? avgLoad.toLocaleString() + 'ms' : '—'}</td>
      </tr>`;
    }).join('');
  } catch(e) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--red);padding:24px;">불러오기 실패</td></tr>';
    console.error('[사용현황] 메뉴 이용 통계 로드 실패:', e);
  }
}

// ── 사용자·팀 뷰 + 리텐션 (userStatsDaily 사람별 일별 집계 기반 — 기간 일수만큼 문서만 읽음) ──
let _usagePeopleDays = 30;
function usageSetPeopleDays(n) {
  _usagePeopleDays = n;
  document.getElementById('usage-people-d7')?.classList.toggle('active', n === 7);
  document.getElementById('usage-people-d30')?.classList.toggle('active', n === 30);
  renderUsagePeople();
}

async function renderUsagePeople() {
  const body = document.getElementById('usage-people-body');
  if (!body || !window._db) return;
  body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">불러오는 중...</div></div>';
  const days = _usagePeopleDays;
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (days - 1));
  const startStr = _usageDateStr(since);
  try {
    const snap = await window._db.collection('userStatsDaily')
      .where(firebase.firestore.FieldPath.documentId(), '>=', startStr).get();
    const uMap = {}; USERS.forEach(u => uMap[u.id] = u);
    const excluded = uid => { const u = uMap[uid]; return !uid || (u && (u.isAdmin || uid === 'user')); };
    const perUser = {};            // uid -> {visits,dur,days:Set,last,screens}
    const dau = {};                // date -> Set(uid)
    const heat = Array.from({ length: 7 }, () => new Array(24).fill(0)); // [getDay()][hour]
    const screenUsers = {};        // screen -> Set(uid)
    snap.forEach(d => {
      const date = d.id, wd = new Date(date + 'T00:00:00').getDay();
      const day = d.data();
      Object.keys(day).forEach(uid => {
        if (excluded(uid)) return;
        const v = day[uid] || {};
        if (!v.visits && !v.dur) return;
        const p = perUser[uid] || (perUser[uid] = { visits: 0, dur: 0, days: new Set(), last: null, screens: {} });
        p.visits += v.visits || 0; p.dur += v.dur || 0; p.days.add(date);
        const at = v.last?.toDate ? v.last.toDate() : (v.last ? new Date(v.last) : null);
        if (at && (!p.last || at > p.last)) p.last = at;
        Object.keys(v.screens || {}).forEach(s => {
          p.screens[s] = (p.screens[s] || 0) + (v.screens[s].v || 0);
          (screenUsers[s] = screenUsers[s] || new Set()).add(uid);
        });
        (dau[date] = dau[date] || new Set()).add(uid);
        Object.keys(v.hours || {}).forEach(h => { if (heat[wd][+h] != null) heat[wd][+h] += v.hours[h] || 0; });
      });
    });
    const userIds = Object.keys(perUser);
    const activeCount = userIds.length;
    if (!activeCount) { body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">해당 기간 사용 기록이 없습니다.</div></div>'; return; }

    const nowT = Date.now();
    const fmtDur = s => s >= 3600 ? (s / 3600).toFixed(1) + '시간' : Math.round(s / 60) + '분';
    const fmtDate = dt => dt ? `${dt.getMonth() + 1}/${dt.getDate()}` : '—';
    const top3 = scr => Object.entries(scr).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => USAGE_SCREEN_LABELS[s] || s).join(', ') || '—';

    // ① 사람별
    const people = userIds.map(uid => {
      const p = perUser[uid], u = uMap[uid] || {};
      const dormant = p.last ? (nowT - p.last.getTime()) > 7 * 86400000 : true;
      return { name: u.name || uid, org: [u.bonbu, u.dept].filter(Boolean).join(' ') || '—', visits: p.visits, dur: p.dur, activeDays: p.days.size, last: p.last, top: top3(p.screens), dormant };
    }).sort((a, b) => b.visits - a.visits);
    const peopleTable = `<div class="table-card">
      <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">사람별 사용량</span>
        <span style="font-size:11px;color:var(--text3);margin-left:8px;">활동 사용자 ${activeCount}명 · 최근 7일+ 미접속=휴면</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
        <th>사용자</th><th>소속</th><th style="text-align:right;">방문</th><th style="text-align:right;">체류</th>
        <th style="text-align:right;">활동일</th><th style="white-space:nowrap;">마지막 접속</th><th>최다 이용 화면 TOP3</th>
      </tr></thead><tbody>${people.map(r => `<tr${r.dormant ? ' style="opacity:.55;"' : ''}>
        <td>${_escHtml(r.name)}${r.dormant ? ' <span style="font-size:10px;color:var(--warn);">휴면</span>' : ''}</td>
        <td>${_escHtml(r.org)}</td>
        <td style="text-align:right;font-weight:600;">${r.visits.toLocaleString()}</td>
        <td style="text-align:right;">${fmtDur(r.dur)}</td>
        <td style="text-align:right;">${r.activeDays}일</td>
        <td style="white-space:nowrap;color:var(--text2);">${fmtDate(r.last)}</td>
        <td style="color:var(--text2);">${_escHtml(r.top)}</td></tr>`).join('')}</tbody></table></div></div>`;

    // ② 팀/본부 롤업
    const orgs = {};
    userIds.forEach(uid => {
      const p = perUser[uid], u = uMap[uid] || {};
      const key = [u.bonbu || '(미지정)', u.dept || ''].filter(Boolean).join(' ');
      const o = orgs[key] || (orgs[key] = { visits: 0, dur: 0, users: 0 });
      o.visits += p.visits; o.dur += p.dur; o.users++;
    });
    const orgRows = Object.entries(orgs).sort((a, b) => b[1].visits - a[1].visits);
    const orgTable = `<div class="table-card" style="margin-top:16px;">
      <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">팀·본부별 사용량</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
        <th>소속</th><th style="text-align:right;">인원</th><th style="text-align:right;">방문</th>
        <th style="text-align:right;">인당 평균 방문</th><th style="text-align:right;">총 체류</th>
      </tr></thead><tbody>${orgRows.map(([k, o]) => `<tr>
        <td>${_escHtml(k)}</td><td style="text-align:right;">${o.users}명</td>
        <td style="text-align:right;font-weight:600;">${o.visits.toLocaleString()}</td>
        <td style="text-align:right;">${Math.round(o.visits / o.users).toLocaleString()}</td>
        <td style="text-align:right;">${fmtDur(o.dur)}</td></tr>`).join('')}</tbody></table></div></div>`;

    // ③ 리텐션 — DAU 추이
    const dateList = [];
    for (let i = 0; i < days; i++) { const dd = new Date(since); dd.setDate(since.getDate() + i); dateList.push(_usageDateStr(dd)); }
    const dauMax = Math.max(1, ...dateList.map(dt => dau[dt] ? dau[dt].size : 0));
    const dauBars = dateList.map(dt => {
      const v = dau[dt] ? dau[dt].size : 0; const pct = Math.round(v / dauMax * 100);
      return `<div title="${dt}: ${v}명" style="flex:1;min-width:6px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:100%;">
        <div style="width:100%;max-width:22px;background:var(--accent);border-radius:3px 3px 0 0;height:${Math.max(v ? 3 : 0, pct)}%;"></div>
        <span style="font-size:9px;color:var(--text3);writing-mode:vertical-rl;">${dt.slice(5).replace('-', '/')}</span></div>`;
    }).join('');
    const dauCard = `<div class="table-card" style="margin-top:16px;"><div class="table-header">
      <span class="card-title" style="font-size:15px;font-weight:600;">일별 활성 사용자(DAU)</span>
      <span style="font-size:11px;color:var(--text3);margin-left:8px;">최대 ${dauMax}명</span></div>
      <div style="padding:16px 16px 8px;display:flex;align-items:flex-end;gap:3px;height:150px;overflow-x:auto;">${dauBars}</div></div>`;

    // ③ 리텐션 — 요일×시간대 히트맵
    const wdOrder = [1, 2, 3, 4, 5, 6, 0], wdLabel = ['월', '화', '수', '목', '금', '토', '일'];
    const heatMax = Math.max(1, ...heat.flat());
    const heatHead = '<th style="font-size:10px;color:var(--text3);"></th>' + Array.from({ length: 24 }, (_, h) => `<th style="font-size:9px;color:var(--text3);font-weight:400;text-align:center;">${h}</th>`).join('');
    const heatBody = wdOrder.map((wd, i) => `<tr><td style="font-size:11px;color:var(--text2);padding-right:6px;white-space:nowrap;">${wdLabel[i]}</td>${heat[wd].map(c => {
      const a = c ? (0.12 + 0.88 * (c / heatMax)) : 0;
      return `<td title="${c}건" style="width:14px;height:16px;background:${c ? `rgba(90,120,245,${a.toFixed(2)})` : 'var(--surface2,transparent)'};border:1px solid var(--border);"></td>`;
    }).join('')}</tr>`).join('');
    const heatCard = `<div class="table-card" style="margin-top:16px;"><div class="table-header">
      <span class="card-title" style="font-size:15px;font-weight:600;">요일 × 시간대 사용 분포</span>
      <span style="font-size:11px;color:var(--text3);margin-left:8px;">언제 몰리는지 (진할수록 많음)</span></div>
      <div style="padding:14px;overflow-x:auto;"><table style="border-collapse:collapse;"><thead><tr>${heatHead}</tr></thead><tbody>${heatBody}</tbody></table></div></div>`;

    // ③ 메뉴 채택률
    const adopt = Object.entries(screenUsers).map(([s, set]) => ({ s, n: set.size, pct: Math.round(set.size / activeCount * 100) })).sort((a, b) => b.n - a.n);
    const adoptCard = `<div class="table-card" style="margin-top:16px;"><div class="table-header">
      <span class="card-title" style="font-size:15px;font-weight:600;">메뉴 채택률</span>
      <span style="font-size:11px;color:var(--text3);margin-left:8px;">활동 사용자 ${activeCount}명 중 1회+ 이용 비율</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
        <th>화면</th><th style="text-align:right;">이용 인원</th><th style="width:40%;">채택률</th>
      </tr></thead><tbody>${adopt.map(r => `<tr>
        <td>${_escHtml(USAGE_SCREEN_LABELS[r.s] || r.s)}</td>
        <td style="text-align:right;">${r.n}명</td>
        <td><div style="display:flex;align-items:center;gap:8px;"><div style="flex:1;height:8px;background:var(--border);border-radius:4px;overflow:hidden;"><div style="width:${r.pct}%;height:100%;background:var(--accent);"></div></div><span style="font-size:11px;color:var(--text2);width:34px;text-align:right;">${r.pct}%</span></div></td></tr>`).join('')}</tbody></table></div></div>`;

    body.innerHTML = peopleTable + orgTable + dauCard + heatCard + adoptCard;
  } catch (e) {
    body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--red);font-size:13px;">불러오기 실패 (' + _escHtml(String(e?.message || e)) + ')</div></div>';
    console.error('[사용현황] 사용자·팀 통계 로드 실패:', e);
  }
}

// 막대그래프 렌더링 헬퍼 — labels/values 배열을 받아 간단한 세로 막대차트 HTML을 그림
function _renderUsageBarChart(container, labels, values) {
  if (!container) return;
  const max = Math.max(1, ...values);
  container.innerHTML = `<div style="display:flex;align-items:flex-end;gap:6px;height:160px;">
    ${labels.map((lbl, i) => {
      const v = values[i] || 0;
      const pct = Math.round((v / max) * 100);
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;height:100%;justify-content:flex-end;">
        <span style="font-size:11px;color:var(--text2);font-weight:600;">${v || ''}</span>
        <div title="${lbl}: ${v}건" style="width:100%;max-width:36px;background:var(--accent);border-radius:4px 4px 0 0;height:${Math.max(v ? 3 : 0, pct)}%;min-height:${v ? '2px' : '0'};"></div>
        <span style="font-size:11px;color:var(--text3);">${lbl}</span>
      </div>`;
    }).join('')}
  </div>`;
}

async function renderUsageLoginPattern() {
  const weekdayEl = document.getElementById('usage-login-weekday-chart');
  const hourEl = document.getElementById('usage-login-hour-chart');
  if (weekdayEl) weekdayEl.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">불러오는 중...</div>';
  if (hourEl) hourEl.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">불러오는 중...</div>';
  if (!window._db) return;
  try {
    const snap = await window._db.collection('loginHistory').get();
    const weekdayCounts = [0,0,0,0,0,0,0]; // 일~토
    const hourCounts = new Array(24).fill(0);
    snap.forEach(d => {
      const r = d.data();
      const dt = r.loginAt?.toDate ? r.loginAt.toDate() : null;
      if (!dt) return;
      weekdayCounts[dt.getDay()]++;
      hourCounts[dt.getHours()]++;
    });
    const weekdayLabels = ['일','월','화','수','목','금','토'];
    const hourLabels = Array.from({length:24}, (_,i) => String(i));
    _renderUsageBarChart(weekdayEl, weekdayLabels, weekdayCounts);
    _renderUsageBarChart(hourEl, hourLabels, hourCounts);
  } catch(e) {
    if (weekdayEl) weekdayEl.innerHTML = '<div style="text-align:center;color:var(--red);padding:32px;font-size:13px;">불러오기 실패</div>';
    if (hourEl) hourEl.innerHTML = '<div style="text-align:center;color:var(--red);padding:32px;font-size:13px;">불러오기 실패</div>';
    console.error('[사용현황] 로그인 패턴 로드 실패:', e);
  }
}

// ── 메뉴 방문/체류시간/로딩시간 추적 ──
let _usageCurScreen = null;
let _usageSegStart  = null;  // 현재 활성 구간 시작 시각(performance.now 기준), 탭 비활성 중엔 null
let _usageAccumMs   = 0;     // 아직 저장 안 한 누적 체류시간(ms)
let _usageFlushTimer = null;
// 방문 1번 = screenVisits 문서 1개. 30초마다 그 문서의 durationSec만 늘린다(예전엔 30초마다 새 문서를 add해서
// 18만 개가 쌓이고 방문 횟수도 30초 조각 수로 부풀었음 — 2026-11-24 수정)
let _usageVisitRef = null;      // 이번 방문의 screenVisits 문서(첫 저장 때 만듦)
let _usageVisitCounted = false; // 방문 횟수를 이미 +1 했는지
let _usageVisitEnter = null;    // 이번 방문 진입 시각

function _usageDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// 화면 전환 시 호출 — 이전 화면 정리 후 새 화면 타이머 시작
function _usageBeginVisit(screen, loadMs) {
  _usageEndVisit();
  if (currentUser?.isAdmin) return; // 관리자 사용기록은 집계에서 제외
  _usageCurScreen = screen;
  _usageSegStart  = document.hidden ? null : performance.now();
  _usageAccumMs   = 0;
  _usageVisitRef = null; _usageVisitCounted = false; _usageVisitEnter = new Date();
  _usageLogLoad(screen, loadMs);
  if (!_usageFlushTimer) _usageFlushTimer = setInterval(_usageFlushCurrent, 30000);
}

// 현재까지 누적된 체류시간을 DB에 반영 (탭 닫기 대비 주기적 호출)
function _usageFlushCurrent() {
  if (!_usageCurScreen) return;
  if (_usageSegStart != null) {
    _usageAccumMs += performance.now() - _usageSegStart;
    _usageSegStart = performance.now();
  }
  if (_usageAccumMs < 500) return; // 0.5초 미만은 스킵
  const sec = Math.round(_usageAccumMs / 1000);
  _usageAccumMs = 0;
  _usageWriteVisit(_usageCurScreen, sec);
}

// 화면 이탈(다른 화면으로 이동/로그아웃) 시 호출 — 마지막 구간까지 저장하고 타이머 정리
function _usageEndVisit() {
  if (!_usageCurScreen) return;
  _usageFlushCurrent();
  _usageCurScreen = null;
  _usageSegStart  = null;
}

// 체류시간 저장 — 방문 첫 저장에서만 방문 횟수 +1, 이후엔 같은 문서·같은 날짜 칸에 체류시간만 더한다.
// 날짜는 진입한 날 기준(자정을 넘겨 머물러도 진입일에 붙음).
async function _usageWriteVisit(screen, durationSec) {
  if (!window._db || !currentUser) return;
  // await 전에 이번 방문 상태를 잡아둔다(그 사이 다른 화면으로 넘어가도 섞이지 않게)
  const first = !_usageVisitCounted; _usageVisitCounted = true;
  if (!_usageVisitRef) _usageVisitRef = window._db.collection('screenVisits').doc();
  const ref = _usageVisitRef, enter = _usageVisitEnter || new Date();
  const date = _usageDateStr(enter), uid = currentUser.id, hour = String(enter.getHours());
  const inc = firebase.firestore.FieldValue.increment;
  const results = await Promise.allSettled([
    ref.set({ screen, userId: uid, enterAt: enter, date, durationSec: inc(durationSec) }, { merge: true }),
    window._db.collection('screenStatsDaily').doc(date).set({
      [screen]: Object.assign({ totalDurationSec: inc(durationSec) }, first ? { visitCount: inc(1) } : {})
    }, { merge: true }),
    // 사람별 일별 집계 — 사용현황 '사람·팀' 탭과 메뉴 탭 사람 필터가 이 문서(하루 1개)만 읽는다
    window._db.collection('userStatsDaily').doc(date).set({
      [uid]: Object.assign(
        { dur: inc(durationSec), last: new Date(),
          screens: { [screen]: Object.assign({ d: inc(durationSec) }, first ? { v: inc(1) } : {}) } },
        first ? { visits: inc(1), hours: { [hour]: inc(1) } } : {})
    }, { merge: true }),
  ]);
  results.forEach(r => { if (r.status === 'rejected') console.error('[사용현황] 방문기록 저장 실패:', r.reason); });
}

async function _usageLogLoad(screen, loadMs) {
  if (!window._db || loadMs == null || !currentUser) return;
  const date = _usageDateStr(new Date());
  try {
    const inc = firebase.firestore.FieldValue.increment;
    await window._db.collection('screenStatsDaily').doc(date).set({
      [screen]: { totalLoadMs: inc(Math.round(loadMs)), loadSampleCount: inc(1) }
    }, { merge: true });
  } catch(e) { console.error('[사용현황] 로딩시간 저장 실패:', e); }
}

// 탭 비활성/활성 전환 시 체류시간 타이머 일시정지/재개 (자리비움이 체류시간에 안 잡히게)
document.addEventListener('visibilitychange', () => {
  if (!_usageCurScreen) return;
  if (document.hidden) {
    if (_usageSegStart != null) { _usageAccumMs += performance.now() - _usageSegStart; _usageSegStart = null; }
  } else {
    _usageSegStart = performance.now();
  }
});
window.addEventListener('beforeunload', () => { _usageEndVisit(); });

// ── 에러 발생 집계 ──
// 기존 코드가 전부 console.error('[FB] ...실패:', e) 패턴을 쓰고 있어서,
// 그 호출 자체를 가로채 자동 집계 — catch 블록을 일일이 손댈 필요 없고, 새로 추가되는 _fb 함수도 자동 반영됨
(function() {
  const _origConsoleError = console.error.bind(console);
  console.error = function(...args) {
    _origConsoleError(...args);
    if (typeof args[0] === 'string' && args[0].startsWith('[FB]')) {
      const label = args[0].replace(/^\[FB\]\s*/, '').replace(/\s*실패:?\s*$/, '').trim();
      _usageLogError(label, args[1]);
    }
  };
})();

// 전역 에러 캡처 — [FB] 로그로 안 잡히는 uncaught 예외/Promise 거절도 집계(지금껏 안 보이던 에러들)
window.addEventListener('error', (e) => {
  try {
    const msg = e?.error?.message || e?.message; if (!msg) return;
    // 내용이 가려진 바깥 스크립트 오류(브라우저 확장 프로그램 등) — 우리 코드 오류와 섞이지 않게 따로 묶음
    if (/^Script error.?$/i.test(msg)) { _usageLogError('external', '외부 스크립트 오류 — 브라우저가 내용을 가림(확장 프로그램 또는 바깥 라이브러리)'); return; }
    const file = String(e?.filename || '').split('/').pop().split('?')[0];
    _usageLogError('uncaught', e?.error || msg, file ? { source: file + ':' + (e.lineno || 0) + ':' + (e.colno || 0) } : null);
  } catch (_) {}
});
window.addEventListener('unhandledrejection', (e) => {
  try { _usageLogError('promise', e?.reason); } catch (_) {}
});

function _usageErrMsg(err) {
  if (err == null) return null;
  if (typeof err === 'string') return err.slice(0, 500);
  return String(err.message || err).slice(0, 500);
}

let _usageLastErrSig = '', _usageLastErrAt = 0;
async function _usageLogError(label, err, extra) {
  if (!window._db || !currentUser) return;
  const screen = (window.location.hash || '').replace('#', '').split('/')[0] || 'unknown';
  const date = _usageDateStr(new Date());
  const message = _usageErrMsg(err);
  // 중복 폭주 방지: 같은 (화면·라벨·메시지)가 4초 내 반복되면 1건만
  const sig = screen + '|' + label + '|' + (message || '');
  const now = Date.now();
  if (sig === _usageLastErrSig && now - _usageLastErrAt < 4000) return;
  _usageLastErrSig = sig; _usageLastErrAt = now;
  const isAdmin = !!currentUser.isAdmin;
  // 원시 이벤트(무슨 에러·언제·누가) — 디버깅용이라 관리자 포함 전원 기록
  try {
    await window._db.collection('errorEvents').add({
      at: new Date(), date, screen,
      userId: currentUser.id || null, userName: currentUser.name || null,
      label: label || null, message, isAdmin,
      ...(extra && extra.source ? { source: String(extra.source).slice(0, 120) } : {}),
    });
  } catch (e) { /* 무한루프 방지: 조용히 무시 */ }
  // 일별 집계(개요) — 기존대로 관리자 제외(실사용자 에러만 카운트)
  if (isAdmin) return;
  try {
    const inc = firebase.firestore.FieldValue.increment;
    await window._db.collection('errorStatsDaily').doc(date).set({
      [screen]: { [label]: inc(1) }
    }, { merge: true });
  } catch (e) { /* 에러 집계 자체의 실패는 조용히 무시 (무한루프 방지) */ }
}

// ── 필터/검색 사용 패턴 집계 ──
// 자유텍스트 검색은 내용 없이 사용횟수만, 드롭다운 필터는 선택값까지 집계
const USAGE_FILTER_MAP = {
  fCat:   { screen: 'campaigns', field: '카테고리' },
  fProd:  { screen: 'campaigns', field: '상품' },
  fOrg:   { screen: 'campaigns', field: '본부팀' },
  fMgr:   { screen: 'campaigns', field: '담당자' },
  fAdv:   { screen: 'campaigns', field: '매출처' },
  fMedia: { screen: 'campaigns', field: '매체사' },
  fQ:     { screen: 'campaigns', isSearch: true },

  'stl-fScope': { screen: 'settlement', field: '구분' },
  'stl-fCat':   { screen: 'settlement', field: '카테고리' },
  'stl-fProd':  { screen: 'settlement', field: '상품' },
  'stl-fOrg':   { screen: 'settlement', field: '본부팀' },
  'stl-fOps':   { screen: 'settlement', field: '담당자' },
  'stl-fAdv':   { screen: 'settlement', field: '매출처' },
  'stl-fMedia': { screen: 'settlement', field: '매체사' },
  'stl-fQ':     { screen: 'settlement', isSearch: true },

  'tax-fManager': { screen: 'tax', field: '담당자' },
  'tax-fCompany': { screen: 'tax', isSearch: true },
};
const _usageDebounceTimers = {};
function _usageDebounce(key, fn, delay) {
  clearTimeout(_usageDebounceTimers[key]);
  _usageDebounceTimers[key] = setTimeout(fn, delay);
}
function _usageFilterListener(e) {
  const cfg = USAGE_FILTER_MAP[e.target?.id];
  if (!cfg || currentUser?.isAdmin) return;
  if (cfg.isSearch) {
    if (e.type !== 'input' || !e.target.value) return;
    _usageDebounce('search_' + e.target.id, () => _usageLogFilter(cfg.screen, null, null, true), 800);
  } else {
    if (e.type !== 'change' || !e.target.value) return;
    _usageLogFilter(cfg.screen, cfg.field, e.target.value, false);
  }
}
document.addEventListener('change', _usageFilterListener);
document.addEventListener('input', _usageFilterListener);

async function _usageLogFilter(screen, field, value, isSearch) {
  if (!window._db) return;
  const date = _usageDateStr(new Date());
  try {
    const inc = firebase.firestore.FieldValue.increment;
    const payload = isSearch
      ? { [screen]: { searchTextUsedCount: inc(1) } }
      : { [screen]: { filters: { [field]: { [value]: inc(1) } } } };
    await window._db.collection('filterStatsDaily').doc(date).set(payload, { merge: true });
  } catch(e) { /* 조용히 무시 */ }
}

async function renderUsageFilterStats() {
  const container = document.getElementById('usage-filter-content');
  if (!container || !window._db) return;
  container.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">불러오는 중...</div></div>';
  try {
    const snap = await window._db.collection('filterStatsDaily').get();
    const agg = {};
    snap.forEach(d => {
      const data = d.data();
      Object.keys(data).forEach(screen => {
        if (!agg[screen]) agg[screen] = { searchTextUsedCount: 0, filters: {} };
        agg[screen].searchTextUsedCount += data[screen].searchTextUsedCount || 0;
        const filters = data[screen].filters || {};
        Object.keys(filters).forEach(field => {
          if (!agg[screen].filters[field]) agg[screen].filters[field] = {};
          Object.keys(filters[field]).forEach(val => {
            agg[screen].filters[field][val] = (agg[screen].filters[field][val] || 0) + filters[field][val];
          });
        });
      });
    });
    const screens = Object.keys(agg);
    if (!screens.length) { container.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">데이터가 없습니다.</div></div>'; return; }
    container.innerHTML = screens.map(screen => {
      const s = agg[screen];
      const fieldsHtml = Object.keys(s.filters).map(field => {
        const top = Object.entries(s.filters[field]).sort((a,b) => b[1]-a[1]).slice(0,5);
        return `<div style="margin-bottom:10px;">
          <div style="font-size:12px;font-weight:600;color:var(--text2);margin-bottom:4px;">${_escHtml(field)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${top.map(([v,c]) => `<span style="font-size:11px;background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:3px 10px;">${_escHtml(v)} <b>${c}</b></span>`).join('')}
          </div>
        </div>`;
      }).join('');
      return `<div class="table-card" style="margin-bottom:16px;">
        <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">${_escHtml(USAGE_SCREEN_LABELS[screen] || screen)}</span></div>
        <div style="padding:16px 20px;">
          <div style="font-size:12px;color:var(--text3);margin-bottom:12px;">자유텍스트 검색 사용: <b style="color:var(--text);">${s.searchTextUsedCount.toLocaleString()}회</b></div>
          ${fieldsHtml || '<div style="color:var(--text3);font-size:12px;">필터 사용 기록 없음</div>'}
        </div>
      </div>`;
    }).join('');
  } catch(e) {
    container.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--red);font-size:13px;">불러오기 실패</div></div>';
  }
}

// ── 기능 시도 집계 (2026-11-24 개편) ──
// actionStatsDaily/{날짜}: { [label]: 횟수, _users: { [userId]: { [label]: 횟수 } } }  — 관리자 제외
//  · 하다 만 작업: 창 열기(open) · 저장(save) · 취소 버튼(cancel). 열기·저장·사람별(_users)은 2026-11-24부터 기록
//  · 탭·보기 사용: 성과분석·정산 탭, 탭 안 보기 전환 버튼
const USAGE_ACT_TRACK_START = '2026-11-24'; // 창 열기·저장·사람별 기록 시작일
const USAGE_MODAL_CANCEL_LABEL = { modalTaxAutoGen: 'taxAutoGenAbandoned', modalReg: 'regModalCancelled' };
const USAGE_MODAL_OPEN_LABEL   = { modalTaxAutoGen: 'taxAutoGenOpened',    modalReg: 'regModalOpened' }; // openModal에서 기록
function usageCancelModal(id) {
  const label = USAGE_MODAL_CANCEL_LABEL[id];
  if (label) _usageLogAction(label);
  closeModal(id);
}

async function _usageLogAction(label) {
  if (!window._db || !currentUser || currentUser.isAdmin) return;
  const date = _usageDateStr(new Date());
  try {
    const inc = firebase.firestore.FieldValue.increment;
    await window._db.collection('actionStatsDaily').doc(date).set(
      { [label]: inc(1), _users: { [currentUser.id]: { [label]: inc(1) } } }, { merge: true });
  } catch(e) { /* 조용히 무시 */ }
}

// 하다 만 작업 — 같은 작업의 열기/저장/취소 라벨을 묶는다
const USAGE_ACT_TASKS = [
  { key: 'reg',  name: '캠페인 등록 창', where: '대시보드·캘린더·캠페인 목록의 [+ 캠페인 등록], 캠페인 복사',
    open: 'regModalOpened', save: 'regModalSaved', cancel: 'regModalCancelled' },
  { key: 'edit', name: '캠페인 수정 화면', where: '캠페인 상세 › [수정]',
    open: 'editModalOpened', save: 'editModalSaved', cancel: 'editModalCancelled' },
  { key: 'tax',  name: '세금계산서 자동생성 창', where: '세금계산서 › 자동생성, 발행요청 수정',
    open: 'taxAutoGenOpened', save: 'taxAutoGenSaved', cancel: 'taxAutoGenAbandoned' },
];
// 탭·보기 사용 — 메뉴(screen) 아래에 화면에 보이는 이름으로
const USAGE_ACT_VIEWS = {
  perfTab_history: { menu: 'perf', name: '[광고주 히스토리] 탭' },
  perfTab_matrix:  { menu: 'perf', name: '[매체 × 카테고리] 탭' },
  perfTab_time:    { menu: 'perf', name: '[시간대 × 카테고리] 탭' },
  perfTab_month:   { menu: 'perf', name: '[월별 × 카테고리] 탭' },
  perfTab_mrank:   { menu: 'perf', name: '[📊 매체 추천] 탭' },
  perfTab_dataqa:  { menu: 'perf', name: '[🔎 데이터 점검] 탭', note: '관리자 전용 탭이라 일반 사용자는 거의 0' },
  perfTab_profit:  { menu: 'perf', name: '[💰 광고주 수익성] 탭' },
  perfTab_mprofit: { menu: 'perf', name: '[💰 매체 수익성] 탭' },
  perfMatrixSub_cat: { menu: 'perf', name: '[매체 × 카테고리] 탭 안 [카테고리별] 버튼', note: '처음부터 선택된 기본값이라, [광고주별]을 봤다가 다시 돌아온 횟수' },
  perfMatrixSub_adv: { menu: 'perf', name: '[매체 × 카테고리] 탭 안 [광고주별] 버튼' },
  perfTimeSub_cat:   { menu: 'perf', name: '[시간대 × 카테고리] 탭 안 [카테고리별] 버튼', note: '처음부터 선택된 기본값이라, [광고주별]을 봤다가 다시 돌아온 횟수' },
  perfTimeSub_adv:   { menu: 'perf', name: '[시간대 × 카테고리] 탭 안 [광고주별] 버튼' },
  stlView_adv:      { menu: 'settlement', name: '[매출처별] 탭', note: '기본 탭이라 정산에 처음 들어올 땐 안 세고, 다른 탭에서 눌러 돌아온 횟수만' },
  stlView_media:    { menu: 'settlement', name: '[매체사별] 탭' },
  stlView_campaign: { menu: 'settlement', name: '[캠페인별] 탭' },
  stlView_pc:       { menu: 'settlement', name: '[퍼미션콜] 탭' },
  stlView_cps:      { menu: 'settlement', name: '[CPS] 탭' },
  stlView_agency:   { menu: 'settlement', name: '[대행사별] 탭', note: '지금은 화면에 없는 탭(예전 기록)' },
};
const USAGE_ACT_MENU_NOTE = { perf: '성과분석에 들어올 때 처음 열리는 탭도 1회로 셈' };
// 사람별 표·옛 데이터 호환용 짧은 이름
function _usageActName(label) {
  const t = USAGE_ACT_TASKS.find(t => t.open === label || t.save === label || t.cancel === label);
  if (t) return t.name + ' ' + (t.open === label ? '열기' : t.save === label ? '저장' : '취소');
  const v = USAGE_ACT_VIEWS[label];
  if (v) return (USAGE_SCREEN_LABELS[v.menu] || v.menu) + ' › ' + v.name;
  return label;
}

let _usageActDays = 30;
function usageSetActDays(n) {
  _usageActDays = n;
  [7, 30, 0].forEach(d => document.getElementById('usage-act-d' + d)?.classList.toggle('active', d === n));
  renderUsageActionStats();
}

async function renderUsageActionStats() {
  const body = document.getElementById('usage-action-body');
  if (!body || !window._db) return;
  body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">불러오는 중...</div></div>';
  try {
    // 둘 다 날짜당 1문서라 전체를 읽어도 수백 개 이내 — 기간은 문서 ID(날짜)로 걸러낸다
    const [actSnap, scrSnap] = await Promise.all([
      window._db.collection('actionStatsDaily').get(),
      window._db.collection('screenStatsDaily').get(),
    ]);
    const days = _usageActDays;
    const dayStr = off => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return _usageDateStr(d); };
    // 이번 기간 [cur, ∞), 지난 기간 [prev, cur)
    const cur = days ? dayStr(days - 1) : '', prev = days ? dayStr(days * 2 - 1) : null;
    const inCur = id => id >= cur, inPrev = id => prev != null && id >= prev && id < cur;

    const totals = {}, prevTotals = {}, users = {};
    actSnap.forEach(d => {
      const id = d.id, data = d.data();
      const tgt = inCur(id) ? totals : inPrev(id) ? prevTotals : null;
      if (!tgt) return;
      Object.keys(data).forEach(k => {
        if (k === '_users') return;
        tgt[k] = (tgt[k] || 0) + (data[k] || 0);
      });
      if (tgt === totals) Object.entries(data._users || {}).forEach(([uid, m]) => {
        const u = users[uid] || (users[uid] = {});
        Object.keys(m).forEach(k => { u[k] = (u[k] || 0) + (m[k] || 0); });
      });
    });
    const visits = {}, prevVisits = {};
    scrSnap.forEach(d => {
      const tgt = inCur(d.id) ? visits : inPrev(d.id) ? prevVisits : null;
      if (!tgt) return;
      const data = d.data();
      Object.keys(data).forEach(s => { tgt[s] = (tgt[s] || 0) + (data[s]?.visitCount || 0); });
    });

    const n = k => totals[k] || 0;
    const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
    // 지난 기간 대비 증감 (전체 보기에선 없음)
    const delta = k => {
      if (!days) return '';
      const a = n(k), b = prevTotals[k] || 0;
      if (!a && !b) return '<span style="color:var(--text3);">—</span>';
      const df = a - b;
      if (!df) return '<span style="color:var(--text3);">변화 없음</span>';
      return `<span style="color:${df > 0 ? 'var(--green)' : 'var(--red)'};">${df > 0 ? '▲' : '▼'} ${Math.abs(df).toLocaleString()}</span>`;
    };
    const periodTxt = days ? `최근 ${days}일` : '전체 기간';
    const prevTxt = days ? `지난 ${days}일 대비` : '';
    const noteTxt = t => t ? `<div style="font-size:11px;color:var(--text3);margin-top:2px;">${_escHtml(t)}</div>` : '';
    const th = (t, right) => `<th${right ? ' style="text-align:right;"' : ''}>${t}</th>`;
    const tracked = !days || cur >= USAGE_ACT_TRACK_START; // 기간 전체가 기록 시작일 이후인지
    const startMd = USAGE_ACT_TRACK_START.slice(5).replace('-', '/');

    // ① 하다 만 작업
    const taskRows = USAGE_ACT_TASKS.map(t => {
      const o = n(t.open), sv = n(t.save), c = n(t.cancel);
      const other = o ? Math.max(0, o - sv - c) : null;
      return `<tr>
        <td><b>${_escHtml(t.name)}</b>${noteTxt(t.where)}</td>
        <td style="text-align:right;">${o ? o.toLocaleString() : '—'}</td>
        <td style="text-align:right;">${o || sv ? sv.toLocaleString() : '—'}</td>
        <td style="text-align:right;font-weight:600;">${c.toLocaleString()}</td>
        <td style="text-align:right;">${other == null ? '—' : other.toLocaleString()}</td>
        <td style="text-align:right;">${o ? pct(sv, o) : '—'}</td>
        <td style="text-align:right;">${o ? pct(c, o) : '—'}</td>
        ${days ? `<td style="text-align:right;white-space:nowrap;">${delta(t.cancel)}</td>` : ''}
      </tr>`;
    }).join('');
    const taskCard = `<div class="table-card">
      <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">하다 만 작업</span>
        <span style="font-size:11px;color:var(--text3);margin-left:8px;">${periodTxt} · 창을 열었다가 저장하지 않고 닫은 경우</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
        ${th('작업')}${th('연 횟수', 1)}${th('저장', 1)}${th('취소 버튼', 1)}${th('그 밖에 닫음', 1)}${th('완료율', 1)}${th('취소율', 1)}${days ? th('취소 증감', 1) : ''}
      </tr></thead><tbody>${taskRows}</tbody></table></div>
      <div style="padding:8px 16px 12px;font-size:11.5px;color:var(--text3);line-height:1.6;">
        '그 밖에 닫음' = 연 횟수 − 저장 − 취소 버튼 (ESC·✕로 닫거나 다른 메뉴로 이동). 취소 증감은 ${prevTxt || '기간 선택 시 표시'}.<br>
        연 횟수·저장은 <b>${startMd}부터</b> 기록해요.${tracked ? '' : ' 이 기간엔 그 전 날짜가 섞여 있어 완료율·취소율은 참고만 하세요.'}
      </div></div>`;

    // ② 탭·보기 사용 — 메뉴별 묶음, 메뉴 방문 대비 비율
    const menus = {};
    Object.entries(USAGE_ACT_VIEWS).forEach(([k, v]) => { (menus[v.menu] = menus[v.menu] || []).push(k); });
    const known = new Set([...Object.keys(USAGE_ACT_VIEWS), ...USAGE_ACT_TASKS.flatMap(t => [t.open, t.save, t.cancel])]);
    const unknown = Object.keys(totals).filter(k => !known.has(k) && n(k));
    const viewCards = Object.entries(menus).map(([menu, keys]) => {
      const vis = visits[menu] || 0;
      const rows = keys.filter(k => n(k) || prevTotals[k]).sort((a, b) => n(b) - n(a)).map(k => {
        const v = USAGE_ACT_VIEWS[k];
        const p = vis ? Math.min(100, Math.round(n(k) / vis * 100)) : 0;
        return `<tr>
          <td>${_escHtml(v.name)}${noteTxt(v.note)}</td>
          <td style="text-align:right;font-weight:600;">${n(k).toLocaleString()}회</td>
          <td><div style="display:flex;align-items:center;gap:8px;"><div style="flex:1;height:8px;background:var(--border);border-radius:4px;overflow:hidden;min-width:60px;"><div style="width:${p}%;height:100%;background:var(--accent);"></div></div><span style="font-size:11px;color:var(--text2);width:38px;text-align:right;">${vis ? pct(n(k), vis) : '—'}</span></div></td>
          ${days ? `<td style="text-align:right;white-space:nowrap;">${delta(k)}</td>` : ''}
        </tr>`;
      }).join('');
      return `<div class="table-card" style="margin-top:16px;">
        <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">${_escHtml(USAGE_SCREEN_LABELS[menu] || menu)}</span>
          <span style="font-size:11px;color:var(--text3);margin-left:8px;">${periodTxt} 메뉴 방문 ${vis.toLocaleString()}회${days ? ` (${prevTxt} ${(prevVisits[menu] || 0).toLocaleString()}회)` : ''}${USAGE_ACT_MENU_NOTE[menu] ? ' · ' + USAGE_ACT_MENU_NOTE[menu] : ''}</span></div>
        ${rows ? `<div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
          ${th('탭·버튼')}${th('횟수', 1)}<th style="width:32%;">방문 대비</th>${days ? th('증감', 1) : ''}
        </tr></thead><tbody>${rows}</tbody></table></div>`
        : '<div style="padding:20px;text-align:center;color:var(--text3);font-size:13px;">이 기간 기록이 없어요.</div>'}
      </div>`;
    }).join('');
    const unknownCard = unknown.length ? `<div class="table-card" style="margin-top:16px;"><div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">기타</span></div>
      <div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><tbody>${unknown.map(k => `<tr><td>${_escHtml(k)}</td><td style="text-align:right;">${n(k).toLocaleString()}회</td></tr>`).join('')}</tbody></table></div></div>` : '';

    // ③ 사람별
    const uMap = {}; USERS.forEach(u => uMap[u.id] = u);
    const taskOf = k => USAGE_ACT_TASKS.find(t => t.open === k || t.save === k || t.cancel === k);
    const people = Object.entries(users).filter(([uid]) => !(uMap[uid]?.isAdmin)).map(([uid, m]) => {
      let open = 0, save = 0, cancel = 0, view = 0;
      Object.entries(m).forEach(([k, c]) => {
        const t = taskOf(k);
        if (!t) view += c; else if (t.open === k) open += c; else if (t.save === k) save += c; else cancel += c;
      });
      const topViews = Object.entries(m).filter(([k]) => !taskOf(k)).sort((a, b) => b[1] - a[1]);
      const u = uMap[uid] || {};
      return { uid, name: u.name || uid, org: [u.bonbu, u.dept].filter(Boolean).join(' ') || '—', open, save, cancel, view, topViews };
    }).sort((a, b) => (b.open + b.view) - (a.open + a.view));
    const shortView = k => USAGE_ACT_VIEWS[k]?.name || k;
    const peopleCard = `<div class="table-card" style="margin-top:16px;">
      <div class="table-header"><span class="card-title" style="font-size:15px;font-weight:600;">사람별</span>
        <span style="font-size:11px;color:var(--text3);margin-left:8px;">${periodTxt} · ${startMd}부터 기록 · 많이 쓴 탭에 마우스를 올리면 전체 목록</span></div>
      ${people.length ? `<div class="table-wrap"><table class="data-table" style="font-size:12.5px;"><thead><tr>
        ${th('사용자')}${th('소속')}${th('창 연 횟수', 1)}${th('저장', 1)}${th('취소 버튼', 1)}${th('탭·보기 사용', 1)}${th('많이 쓴 탭·버튼')}
      </tr></thead><tbody>${people.map(r => `<tr>
        <td><b>${_escHtml(r.name)}</b></td><td>${_escHtml(r.org)}</td>
        <td style="text-align:right;">${r.open.toLocaleString()}</td>
        <td style="text-align:right;">${r.save.toLocaleString()}</td>
        <td style="text-align:right;${r.cancel ? 'font-weight:600;' : ''}">${r.cancel.toLocaleString()}</td>
        <td style="text-align:right;">${r.view.toLocaleString()}</td>
        <td style="color:var(--text2);" title="${_escHtml(r.topViews.map(([k, c]) => _usageActName(k) + ' ' + c + '회').join('\n'))}">${_escHtml(r.topViews.slice(0, 3).map(([k, c]) => shortView(k) + ' ' + c).join(', ') || '—')}</td>
      </tr>`).join('')}</tbody></table></div>`
      : `<div style="padding:24px;text-align:center;color:var(--text3);font-size:13px;">아직 사람별 기록이 없어요. ${startMd}부터 쌓입니다.</div>`}
    </div>`;

    body.innerHTML = taskCard + viewCards + unknownCard + peopleCard;
  } catch(e) {
    body.innerHTML = '<div class="table-card"><div style="padding:40px;text-align:center;color:var(--red);font-size:13px;">불러오기 실패 (' + _escHtml(String(e?.message || e)) + ')</div></div>';
    console.error('[사용현황] 기능 시도 로드 실패:', e);
  }
}

// ── 사이드바 'N'(새로 바뀐 메뉴) 표시 (2026-11-24) ──
// 사람마다 그 메뉴를 한 번 열면 사라짐(브라우저 localStorage, 사용자 아이디별). 다음에 또 새로 바뀌면
// _NAV_NEW의 값(버전)을 올리면 다시 뜬다. 메뉴 옆 <span class="nav-new" id="nav-new-메뉴">가 대상.
const _NAV_NEW = { perf: 'v1' };
function _navNewKey(screen) { return '_navNew_' + screen + '_' + _NAV_NEW[screen] + '_' + (currentUser?.id || ''); }
function _navNewSync() {
  Object.keys(_NAV_NEW).forEach(k => {
    const el = document.getElementById('nav-new-' + k);
    if (!el) return;
    let seen = false;
    try { seen = !!localStorage.getItem(_navNewKey(k)); } catch (e) {}
    el.style.display = (currentUser && !seen) ? '' : 'none';
  });
}
function _navNewSeen(screen) {
  if (!_NAV_NEW[screen] || !currentUser) return;
  try { localStorage.setItem(_navNewKey(screen), '1'); } catch (e) {}
  _navNewSync();
}
function _updateUserUI() {
  _navNewSync();
  if (!currentUser) return;
  const av = document.getElementById('sidebar-avatar');
  const nm = document.getElementById('sidebar-name');
  const tm = document.getElementById('sidebar-team');
  if (av) av.textContent = currentUser.name[0];
  if (nm) nm.textContent = currentUser.name;
  if (tm) tm.textContent = [currentUser.bonbu, currentUser.dept].filter(Boolean).join(' ') || '—';
  const regBtn = document.getElementById('btn-reg');
  if (regBtn) regBtn.style.display = hasPerm('ops') ? '' : 'none';
  // 캠페인 일괄등록은 대량 쓰기라 관리자·지정 사용자만 노출
  const bulkBtn = document.getElementById('btn-camp-bulk');
  if (bulkBtn) bulkBtn.style.display = (currentUser?.isAdmin || currentUser?.id === 'soongeun') ? '' : 'none';
  const canManageUsers = currentUser.isAdmin || ['대표이사','이사','본부장'].includes(currentUser.rank);
  const navUsers = document.getElementById('nav-users');
  if (navUsers) navUsers.style.display = canManageUsers ? '' : 'none';
  const navUsage = document.getElementById('nav-usage');
  if (navUsage) navUsage.style.display = currentUser.isAdmin ? '' : 'none';
  const navAiq = document.getElementById('nav-aiquery');
  if (navAiq) navAiq.style.display = currentUser.isAdmin ? '' : 'none';
  const navKpi = document.getElementById('nav-kpi');
  if (navKpi) navKpi.style.display = '';
}
// ══════════════════════════════════════════
// AVATAR POPOVER & PASSWORD CHANGE
// ══════════════════════════════════════════

function toggleAvatarPopover(e) {
  e.stopPropagation();
  const pop = document.getElementById('avatar-popover');
  if (!pop) return;
  const isOpen = pop.style.display !== 'none';
  pop.style.display = isOpen ? 'none' : '';
  if (!isOpen && currentUser) {
    const lbl = document.getElementById('popover-id-label');
    if (lbl) lbl.textContent = `ID: ${currentUser.id}`;
  }
}

// 팝오버 외부 클릭 시 닫기
document.addEventListener('click', e => {
  const pop = document.getElementById('avatar-popover');
  if (pop) pop.style.display = 'none';
  if (!e.target.closest('[id^="stl-bulk-wrap-"]')) _stlBulkCloseAll();
});

function openChangePwModal() {
  document.getElementById('avatar-popover').style.display = 'none';
  ['cpw-current','cpw-new','cpw-confirm'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const errEl = document.getElementById('cpw-error');
  if (errEl) errEl.style.display = 'none';
  openModal('modalChangePw');
}

async function submitChangePw() {
  const current = document.getElementById('cpw-current').value;
  const next    = document.getElementById('cpw-new').value;
  const confirm = document.getElementById('cpw-confirm').value;
  const errEl   = document.getElementById('cpw-error');

  const showErr = (msg) => { errEl.textContent = msg; errEl.style.display = ''; };

  if (!current || !next || !confirm) return showErr('모든 항목을 입력해주세요.');
  if (next.length < 4)               return showErr('새 비밀번호는 4자 이상이어야 합니다.');
  if (next !== confirm)              return showErr('새 비밀번호가 일치하지 않습니다.');

  // 비밀번호는 서버(Cloud Function)에서만 해시로 저장한다 — 평문은 어디에도 남기지 않는다(2026-10-23).
  if (!window._fbFns) return showErr('로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.');
  try {
    await window._fbFns.httpsCallable('changeMyPassword')({ id: currentUser.id, currentPw: current, newPw: next });
  } catch (e) {
    const code = (e && e.code) || '';
    if (code === 'functions/unauthenticated') return showErr('현재 비밀번호가 올바르지 않습니다.');
    if (code === 'functions/invalid-argument') return showErr(e.message || '입력값을 확인해주세요.');
    return showErr('비밀번호 변경 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
  }
  // 평문은 세션에도 남기지 않는다(2026-11-10, B2) — DB·로컬 어디에도 저장 안 함.
  closeModal('modalChangePw');
  toast('✓ 비밀번호가 변경되었습니다', 'ok');
}

function openUserMgmt() {
  goScreen('users');
}
// 마지막 로그인 시각 표시용 — ISO 문자열(로그인 시 기록)이 기본이지만, 혹시 Firestore
// Timestamp나 {seconds} 형태가 와도 안전하게 'YYYY-MM-DD HH:MM'(로컬=KST)로 포맷한다.
function _fmtLastLogin(v) {
  if (!v) return '—';
  let d;
  if (typeof v === 'string') d = new Date(v);
  else if (v && typeof v.toDate === 'function') d = v.toDate();
  else if (v && v.seconds != null) d = new Date(v.seconds * 1000);
  else d = new Date(v);
  if (isNaN(d.getTime())) return '—';
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function _renderUserMgmtList() {
  const tb = document.getElementById('users-tbody');
  if (!tb) return;
  // Slack ID 열은 평소엔 통째로 숨겨두고, enterUserEdit이 그 행+헤더만 잠깐 보여준다 —
  // 재렌더링(저장 후 등)될 때마다 여기서 다시 숨김 상태로 되돌린다(2026-09-08).
  const slackTh = document.getElementById('uslack-th');
  if (slackTh) slackTh.style.display = 'none';
  const list = USERS.filter(u => !u.isAdmin && u.id !== 'user').sort((a, b) => {
    // 퇴사자는 맨 끝으로(2026-09-11, 사용자 요청) — 그 외 정렬 기준은 기존과 동일.
    const activeIdx = u => u.isActive === false ? 1 : 0;
    if (activeIdx(a) !== activeIdx(b)) return activeIdx(a) - activeIdx(b);
    if (a.id === 'wonjoon') return -1;
    if (b.id === 'wonjoon') return 1;
    const bonbuIdx = u => { const i = ORG_STRUCTURE.findIndex(o => o.bonbu === u.bonbu); return i < 0 ? 99 : i; };
    const deptIdx  = u => { const o = ORG_STRUCTURE.find(o => o.bonbu === u.bonbu); if (!o) return 99; const i = o.teams.indexOf(u.dept); return i < 0 ? 99 : i; };
    const RANK_ORDER = ['이사','본부장','실장','팀장','일반'];
    const rankIdx = u => { const i = RANK_ORDER.indexOf(u.rank || '일반'); return i < 0 ? 99 : i; };
    return rankIdx(a) - rankIdx(b) || bonbuIdx(a) - bonbuIdx(b) || deptIdx(a) - deptIdx(b) || a.name.localeCompare(b.name, 'ko');
  });
  tb.innerHTML = list.map((u, i) => {
    const isActive = u.isActive !== false;
    const nameCell = isActive ? `<span style="font-weight:500;">${u.name}</span>`
      : `<span style="font-weight:500;color:var(--text3);text-decoration:line-through;">${u.name}</span> <span style="font-size:10.5px;font-weight:700;color:var(--red);background:var(--red-bg);padding:1px 6px;border-radius:10px;">퇴사</span>`;
    return `
    <tr id="urow-${u.id}"${isActive ? '' : ' style="opacity:.55;"'}>
      <td class="td-dim">${i + 1}</td>
      <td><span style="font-size:11px;color:var(--text3);display:block;">${u.id}</span>${nameCell}</td>
      <td id="urank-cell-${u.id}"><span style="color:var(--text2);font-size:12px;">${u.rank || '일반'}</span></td>
      <td id="ubonbu-cell-${u.id}"><span style="color:var(--text2);font-size:12px;">${u.bonbu || '—'}</span></td>
      <td id="udept-cell-${u.id}"><span style="color:var(--text2);font-size:12px;">${u.dept || '—'}</span></td>
      <td id="uslack-cell-${u.id}" style="display:none;"><span style="color:var(--text2);font-size:12px;">—</span></td>
      <td style="white-space:nowrap;color:var(--text2);font-size:12px;" title="마지막 로그인 시각">${_fmtLastLogin(u.lastLoginAt)}</td>
      <td style="white-space:nowrap;" id="uact-${u.id}">
        <button class="btn btn-outline btn-sm" onclick="enterUserEdit('${u.id}')">수정</button>
        <button class="btn btn-outline btn-sm" style="margin-left:6px;${isActive ? '' : 'color:var(--accent);'}" onclick="toggleUserActive('${u.id}')">${isActive ? '퇴사 처리' : '재직 복귀'}</button>
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="8" style="padding:32px;text-align:center;color:var(--text3);">등록된 사용자가 없습니다.</td></tr>';
}
function enterUserEdit(uid) {
  const u = USERS.find(x => x.id === uid);
  if (!u) return;
  // 본부 셀 → select
  const bonbuOpts = ['', ...ORG_STRUCTURE.map(o => o.bonbu)].map(b =>
    `<option value="${b}" ${u.bonbu === b ? 'selected' : ''}>${b || '—'}</option>`).join('');
  document.getElementById(`ubonbu-cell-${uid}`).innerHTML =
    `<select class="form-input" id="uedit-bonbu-${uid}" style="width:90px;" onchange="_syncDeptOpts('${uid}')">${bonbuOpts}</select>`;
  // 팀 셀 → select
  document.getElementById(`udept-cell-${uid}`).innerHTML =
    `<select class="form-input" id="uedit-dept-${uid}" style="width:70px;">${_deptOptsHtml(u.bonbu, u.dept)}</select>`;
  // 직급 셀 → select
  const rankOpts = ['이사','본부장','실장','팀장','일반'].map(r =>
    `<option value="${r}" ${(u.rank||'일반') === r ? 'selected' : ''}>${r}</option>`).join('');
  document.getElementById(`urank-cell-${uid}`).innerHTML =
    `<select class="form-input" id="uedit-rank-${uid}" style="width:70px;">${rankOpts}</select>`;
  // Slack ID 열 → 평소엔 헤더+셀 다 display:none으로 숨겨뒀다가(2026-09-08, 목록에서
  // 노출 안 함), 수정 버튼을 눌러 편집할 때만 열 자체를 보여주고 실제 값을 채운다.
  // 편집 중인 행의 셀만 보이면 그 행만 열이 하나 더 생겨서 다른 행과 컬럼이 어긋나므로,
  // 헤더와 모든 행의 셀을 같이 보여준다(다른 행은 그대로 "—" 표시).
  const slackTh = document.getElementById('uslack-th');
  if (slackTh) slackTh.style.display = '';
  document.querySelectorAll('[id^="uslack-cell-"]').forEach(el => { el.style.display = ''; });
  const slackCell = document.getElementById(`uslack-cell-${uid}`);
  slackCell.innerHTML =
    `<input class="form-input" id="uedit-slack-${uid}" style="width:110px;" value="${_escHtml(u.slackId || '')}" placeholder="U0123ABC456">`;
  // 버튼 셀 교체
  document.getElementById(`uact-${uid}`).innerHTML =
    `<button class="btn btn-outline btn-sm" onclick="openResetPwModal('${uid}')">비밀번호 초기화</button>
     <button class="btn btn-primary btn-sm" style="margin-left:6px;" onclick="saveUserEdit('${uid}')">저장</button>`;
}
function _deptOptsHtml(bonbu, selectedDept) {
  const org = ORG_STRUCTURE.find(o => o.bonbu === bonbu);
  const teams = org ? org.teams : [];
  return ['', ...teams].map(t =>
    `<option value="${t}" ${selectedDept === t ? 'selected' : ''}>${t || '—'}</option>`).join('');
}
function _syncDeptOpts(uid) {
  const bonbu = document.getElementById(`uedit-bonbu-${uid}`)?.value || '';
  const deptSel = document.getElementById(`uedit-dept-${uid}`);
  if (deptSel) deptSel.innerHTML = _deptOptsHtml(bonbu, '');
}
function saveUserEdit(uid) {
  const u = USERS.find(x => x.id === uid);
  if (!u) return;
  u.bonbu = document.getElementById(`uedit-bonbu-${uid}`)?.value.trim() ?? u.bonbu;
  u.dept  = document.getElementById(`uedit-dept-${uid}`)?.value.trim() ?? u.dept;
  u.rank  = document.getElementById(`uedit-rank-${uid}`)?.value ?? u.rank;
  const slackVal = document.getElementById(`uedit-slack-${uid}`)?.value.trim();
  u.slackId = slackVal || null;
  if (currentUser && currentUser.id === uid) { currentUser.bonbu = u.bonbu; currentUser.dept = u.dept; currentUser.rank = u.rank; _updateUserUI(); }
  _fbSaveUser(u);
  _renderUserMgmtList();
  toast('✓ 저장되었습니다', 'ok');
}
let _pendingResetUid = null;
function openResetPwModal(uid) {
  const u = USERS.find(x => x.id === uid);
  if (!u) return;
  _pendingResetUid = uid;
  document.getElementById('reset-pw-name').textContent = u.name;
  const _ap = document.getElementById('reset-admin-pw'); if (_ap) _ap.value = '';
  const _er = document.getElementById('reset-pw-error'); if (_er) _er.style.display = 'none';
  openModal('modalResetPw');
}
async function confirmResetPw() {
  const u = USERS.find(x => x.id === _pendingResetUid);
  const errEl = document.getElementById('reset-pw-error');
  const showErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.style.display = ''; } else toast(msg, 'err'); };
  if (u) {
    // 서버(Cloud Function)에서 관리자 확인 후 대상 비번을 1234 해시로 저장 — 평문은 저장하지 않는다(2026-10-23).
    // 관리자 비번은 저장해두지 않고 이 순간 입력받는다(2026-11-10, B2).
    const adminPw = document.getElementById('reset-admin-pw')?.value || '';
    if (!adminPw) return showErr('관리자 비밀번호를 입력해주세요.');
    if (!window._fbFns) return showErr('로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.');
    try {
      await window._fbFns.httpsCallable('adminResetPassword')({ adminId: currentUser.id, adminPw, targetId: u.id, newPw: '1234' });
      toast(`✓ ${u.name} 비밀번호가 1234로 초기화되었습니다`, 'ok');
    } catch (e) {
      const code = (e && e.code) || '';
      return showErr(code === 'functions/permission-denied' ? (e.message || '관리자 비밀번호가 올바르지 않습니다.') : '초기화 중 오류가 발생했습니다.');
    }
  }
  _pendingResetUid = null;
  closeModal('modalResetPw');
}
// 퇴사 처리 — 계정을 지우지 않고 isActive만 끈다. 캠페인 담당자·프로젝트일지 작성자·세금계산서
// 담당자 등 과거 기록 곳곳에 이름이 그대로 남아 있어서(대부분 id가 아니라 name 문자열로 저장),
// 완전 삭제하면 과거 기록의 담당자 표시가 깨진다 — 로그인만 막고, 새 담당자 배정 드롭다운·멘션
// 목록에서만 제외한다(2026-09-11, 사용자 요청).
function toggleUserActive(uid) {
  const u = USERS.find(x => x.id === uid);
  if (!u) return;
  const wasActive = u.isActive !== false;
  if (wasActive && !confirm(`${u.name}님을 퇴사 처리하시겠습니까?\n로그인이 막히고, 새 담당자 배정 목록·멘션 목록에서 빠집니다.\n(과거 기록의 담당자 표시는 그대로 남습니다)`)) return;
  u.isActive = wasActive ? false : true;
  _fbSaveUser(u);
  _renderUserMgmtList();
  if (typeof _populateSalesSelects === 'function') _populateSalesSelects();
  toast(`✓ ${u.name}님 ${wasActive ? '퇴사' : '재직'} 처리되었습니다`, 'ok');
}
function togglePerm(uid, perm, val) {
  const u = USERS.find(x => x.id === uid);
  if (!u) return;
  u.perms[perm] = val;
  if (currentUser && currentUser.id === uid) { currentUser = u; _updateUserUI(); }
  _fbSaveUser(u);
}
function openUserRegModal() {
  ['ureg-name','ureg-id','ureg-pw','ureg-slack','ureg-admin-pw'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const _ue = document.getElementById('ureg-error'); if (_ue) _ue.style.display = 'none';
  // 본부/직급 select 초기화
  const bonbuSel = document.getElementById('ureg-bonbu');
  if (bonbuSel) { bonbuSel.value = ''; _syncRegDeptOpts(); }
  const rankSel = document.getElementById('ureg-rank');
  if (rankSel) rankSel.value = '일반';
  openModal('modalUserReg');
}
function _syncRegDeptOpts() {
  const bonbu = document.getElementById('ureg-bonbu')?.value || '';
  const deptSel = document.getElementById('ureg-dept');
  if (deptSel) deptSel.innerHTML = _deptOptsHtml(bonbu, '');
}
async function submitUserReg() {
  const name  = document.getElementById('ureg-name').value.trim();
  const id    = document.getElementById('ureg-id').value.trim();
  const pw    = document.getElementById('ureg-pw').value;
  const bonbu = document.getElementById('ureg-bonbu')?.value.trim() || '';
  const dept  = document.getElementById('ureg-dept')?.value.trim() || '';
  const rank  = document.getElementById('ureg-rank')?.value || '일반';
  const slackId = document.getElementById('ureg-slack')?.value.trim() || null;
  const adminPw = document.getElementById('ureg-admin-pw')?.value || '';
  const errEl = document.getElementById('ureg-error');
  const showErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.style.display = ''; } else toast(msg, 'err'); };
  if (!name || !id || !pw) { showErr('⚠ 이름, 아이디, 비밀번호는 필수입니다'); return; }
  if (USERS.find(u => u.id === id)) { showErr('⚠ 이미 사용 중인 아이디입니다'); return; }
  if (!adminPw) { showErr('관리자 비밀번호를 입력해주세요.'); return; }
  if (!window._fbFns) { showErr('로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.'); return; }
  // 비밀번호는 users에 저장하지 않고, 서버 함수가 userAuth에 해시로 저장한다(2026-10-23).
  // 관리자 비번은 저장해두지 않고 이 순간 입력받는다(2026-11-10, B2).
  const newUser = { id, name, bonbu, dept, rank, slackId, isAdmin: false, perms: { ops: true } };
  try {
    await window._fbFns.httpsCallable('adminResetPassword')({ adminId: currentUser.id, adminPw, targetId: id, newPw: pw });
  } catch (e) {
    const code = (e && e.code) || '';
    showErr(code === 'functions/permission-denied' ? (e.message || '관리자 비밀번호가 올바르지 않습니다.') : '비밀번호 설정 중 오류가 발생했습니다.');
    return;
  }
  USERS.push(newUser);
  _fbSaveUser(newUser);
  _renderUserMgmtList();
  closeModal('modalUserReg');
  toast(`✓ ${name} 사용자가 등록되었습니다`, 'ok');
}

let filtered = [...DATA];
// 캠페인목록 체크 선택(캠페인 id) — 엑셀 다운로드를 체크한 행만으로 좁힐 때 사용.
// 페이지 이동해도 유지, 필터를 바꾸면 초기화(applyFilter). 실시간 갱신·화면 복귀 땐 유지.
let _campSel = new Set();
let activeStatus = 'all';
let currentPage = 1;
let PAGE_SIZE = 10;
let currentDetailIdx = null;
let currentDetailId = null;
let _detailFromScreen = 'campaigns'; // 상세보기 진입 전 화면 (back-btn 귀환 대상)

// ══════════════════════════════════════════
// HISTORY (수정 이력)
//   - openHistory() 의 entries 조회 → GET /api/history?campaignId=xxx 로 교체
// ══════════════════════════════════════════

// 이력 저장소: { campaignId(string): Entry[] }
const HISTORY = {};

// 필드 한글 레이블 매핑 (DB 연동 시에도 그대로 사용)
const FIELD_LABELS = {
  name:'광고내용', promo:'프로모션',
  cat:'카테고리', date:'발송일시', dateEnd:'종료일', media:'매체사',
  product:'상품', contract:'계약주체', seller:'매출처', adv:'광고주', agency:'대행사', content:'브랜드',
  ops:'담당자', dept:'부서', status:'단계',
  qty:'발송예약수량', svc:'서비스물량', unit:'단가', sellUnit:'매출단가', buyUnit:'매입단가', disc:'할인금액',
  comm:'수수료율', agrate:'대행료율', target:'타겟조건', dtarget:'디타겟조건', msg:'발송문구', msgFinal:'검수완료문구',
  note:'특기사항', testOk:'테스트수신', sent:'성과입력대기',
  actual:'실발송수량', clicks:'클릭수', ctr:'클릭률', db:'DB등록수', dbr:'DB등록률',
  billBase:'정산기준', sellBillBase:'매출정산기준', buyBillBase:'매입정산기준',
  svcApplyAdv:'서비스수량 적용(광고주)', svcApplyMedia:'서비스수량 적용(매체)',
  adcostFixed:'광고비 수동입력', amtFixed:'실청구 수동입력', buyAmtFixed:'매입액 수동입력',
  revFixed:'매출수익 수동입력', profitFixed:'이익 수동입력',
  daAdcost:'DA광고비', daBillBase:'DA정산기준', daFeeYn:'DA수수료포함여부',
  daImp:'노출수', daClick:'클릭수(2차)', daConv:'전환수', daRev:'매출(DA)', daImage:'이미지',
  cpaFeeYn:'CPA수수료포함여부',
  cpsFinalSales:'최종정산매출', cpsTotalComm:'총수수료', cpsMediaComm:'매체수수료', stlMonth:'정산월',
  pcAdvUnit:'광고주단가', pcOhcCost:'OHC비용', pcDnuUnit:'DNU단가', pcInflow:'매체유입', pcAgree:'동의건',
  invoiceOut:'매출계산서발행', payIn:'입금', invoiceIn:'매입계산서발행', payOut:'지급',
  confirmAdv:'담당자확인(광고주)', confirmMedia:'담당자확인(매체)',
};

// 수정 이력용 상품별 라벨 — 같은 필드라도 상품마다 폼에서 부르는 이름이 달라서(예: qty는 문자류에선
// 발송예약수량, CPA에선 DB등록수를 복사한 정산수량) FIELD_LABELS 하나로 보이면 헷갈린다(2026-09-29).
// 각 상품의 등록/수정 폼 라벨을 그대로 따른다. 여기 없는 필드는 FIELD_LABELS로 폴백.
const PRODUCT_FIELD_LABELS = {
  CPA: {
    date:'집행 시작일', dateEnd:'집행 종료일', qty:'정산수량(DB등록수)', sellUnit:'정산단가', buyUnit:'매입단가',
    comm:'수수료율', agrate:'대행료율', billBase:'정산기준', cpaFeeYn:'대행수수료여부',
    adcostFixed:'광고비 수동입력', buyAmtFixed:'매입액 수동입력', revFixed:'매출수익 수동입력', profitFixed:'이익 수동입력',
  },
  DA: {
    date:'노출 시작일', dateEnd:'노출 종료일', daAdcost:'광고비', daBillBase:'정산기준', daFeeYn:'대행수수료여부',
    comm:'수수료율', buyUnit:'매입단가', agrate:'대행료율',
    daImp:'노출수', daClick:'클릭수', daConv:'전환수', daRev:'광고 매출',
  },
  CPS: {
    date:'집행월', stlMonth:'정산월', cpsFinalSales:'최종정산매출', cpsTotalComm:'총CPS수수료', cpsMediaComm:'매체수수료',
    profitFixed:'브레인큐브 수익 수동입력',
  },
  퍼미션콜: {
    date:'집행월', pcAdvUnit:'광고주단가', pcInflow:'매체유입 수', pcAgree:'동의건 수', pcOhcCost:'OHC 비용', pcDnuUnit:'DNU 단가',
  },
};
PRODUCT_FIELD_LABELS.IPTV = PRODUCT_FIELD_LABELS.DA;
function _histFieldLabel(field, product) {
  return PRODUCT_FIELD_LABELS[product]?.[field] || FIELD_LABELS[field] || field || '';
}

function _nowStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

/**
 * 수정 이력 기록
 * DB 연동 시: 함수 본문을 아래처럼 교체
 *   await fetch('/api/history', { method:'POST', body: JSON.stringify({campaignId,who,when,type,field,before,after}) })
 *
 * @param {string}      campaignId  캠페인 ID (DB: foreign key)
 * @param {string}      type        이벤트 유형 register|field|check|perf
 * @param {string|null} field       변경 필드 키 (FIELD_LABELS 키)
 * @param {string|null} before      변경 전 값
 * @param {string|null} after       변경 후 값
 */
function _log(campaignId, type, field, before, after) {
  const entry = {
    id:         `${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
    campaignId,
    who:        currentUser ? currentUser.name : '—',
    when:       _nowStr(),
    type,
    field:      field  ?? null,
    before:     before != null ? String(before) : null,
    after:      after  != null ? String(after)  : null,
  };
  if (!HISTORY[campaignId]) HISTORY[campaignId] = [];
  HISTORY[campaignId].unshift(entry);
  _fbSaveHistory(entry);
}

async function _fbSaveHistory(entry) {
  if (!window._db) return;
  try {
    await window._db.collection('history').doc(entry.id).set(entry);
  } catch(e) { console.error('[FB] 이력 저장 실패:', e); }
}

async function _fbLoadHistory(campaignId) {
  if (!window._db) return [];
  try {
    const snap = await window._db.collection('history')
      .where('campaignId', '==', campaignId)
      .get();
    return snap.docs.map(d => d.data()).sort((a, b) => b.id.localeCompare(a.id));
  } catch(e) {
    console.error('[FB] 이력 로드 실패:', e);
    return [];
  }
}

/**
 * 이력 모달 열기
 * DB 연동 시: entries = await fetch(`/api/history?campaignId=${c.id}`).then(r=>r.json())
 */
// 정산 상태(읽기 전용) — 상세의 '💰 정산' 버튼. 매출계산서/입금/매입계산서/지급 현황만 보여준다(처리는 정산 메뉴에서).
function openSettleStatus() {
  const c = DATA[currentDetailIdx];
  if (!c) return;
  document.getElementById('ssTitle').textContent = _cName(c);
  const row = (label, sub, text, kind) => {
    const color = kind === 'done' ? '#2e9e63' : (kind === 'neutral' ? 'var(--text2)' : 'var(--text3)');
    const dot   = kind === 'done' ? '●' : (kind === 'neutral' ? '◐' : '○');
    return `<div style="display:flex;align-items:center;gap:10px;padding:11px 2px;border-bottom:1px solid var(--border);">
      <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:13px;">${label}</div>
      <div style="font-size:11px;color:var(--text3);">${sub}</div></div>
      <span style="font-size:12.5px;font-weight:700;color:${color};white-space:nowrap;">${dot} ${text}</span></div>`;
  };
  const invOut = !!c.invoiceOut, payIn = !!c.payIn, payOut = !!c.payOut;
  const invIn  = c.invoiceIn || '';
  const invInKind = invIn === '발행완료' ? 'done' : (invIn === '발행필요없음' ? 'neutral' : 'none');
  const invInText = invIn === '발행완료' ? '발행완료' : (invIn === '발행필요없음' ? '필요없음' : '미처리');
  let html = '';
  html += row('매출 세금계산서', '광고주 대상 발행', invOut ? '발행완료' : '미발행', invOut ? 'done' : 'none');
  html += row('입금', '광고주 → 당사' + (c.payInDate ? ' · ' + c.payInDate : ''), payIn ? '완료' : '미완료', payIn ? 'done' : 'none');
  html += row('매입 세금계산서', '매체사 발행' + (c.invoiceInHasImg ? ' · 📎첨부' : ''), invInText, invInKind);
  html += row('지급', '당사 → 매체사', payOut ? '완료' : '미완료', payOut ? 'done' : 'none');
  // '성과입력완료인데 2차 성과 미입력'인 이유를 바로 설명
  let note = '';
  if (typeof _perfSettleStarted === 'function' && typeof _perfKeyEntered === 'function'
      && _perfSettleStarted(c) && !_perfKeyEntered(c)) {
    note = `<div style="font-size:11.5px;color:#b4790f;background:#fff5e6;border:1px solid #f0dcb8;border-radius:7px;padding:8px 10px;margin-bottom:10px;">정산이 시작돼서 ${_perfKeyLabel(c)} 미입력이어도 <b>성과입력완료</b> 상태로 유지됩니다.</div>`;
  }
  document.getElementById('ssBody').innerHTML = note + html;
  openModal('modalSettleStatus');
}

async function openHistory() {
  const c = DATA[currentDetailIdx];
  if (!c) return;

  document.getElementById('histTitle').textContent = _cName(c);
  const regDateEl = document.getElementById('histRegDate');
  const regDateVal = document.getElementById('histRegDateVal');
  const regUserVal = document.getElementById('histRegUserVal');
  if (regDateEl && regDateVal && c.regDate) {
    regDateVal.textContent = c.regDate;
    if (regUserVal) {
      const u = USERS.find(u => u.id === c.regUser);
      regUserVal.textContent = u ? u.name : (c.regUser || '—');
    }
    regDateEl.style.display = '';
  } else if (regDateEl) {
    regDateEl.style.display = 'none';
  }
  const container = document.getElementById('histList');
  container.innerHTML = '<div style="color:var(--text3);font-size:13px;text-align:center;padding:32px 0;">불러오는 중...</div>';
  openModal('modalHistory');

  const fbEntries = await _fbLoadHistory(c.id);
  if (fbEntries.length > 0) {
    HISTORY[c.id] = fbEntries;
  }
  const entries = HISTORY[c.id] || [];

  if (entries.length === 0) {
    container.innerHTML = '<div style="color:var(--text3);font-size:13px;text-align:center;padding:32px 0;">수정 이력이 없습니다.</div>';
    return;
  }

  // 이력마다 "그 시점의 상품"을 구한다 — 상품이 도중에 바뀐 캠페인(예: 문자류로 등록 후 CPA로 변경)은
  // 바뀌기 전 기록을 옛 상품 라벨로 보여줘야 한다. 최신 → 과거로 훑으면서 상품 변경 기록을 만나면 그 이전은 before 상품.
  const productAt = new Map();
  let _curProduct = c.product;
  [...entries].sort((a, b) => (b.when || '').localeCompare(a.when || '') || String(b.id || '').localeCompare(String(a.id || '')))
    .forEach(e => {
      productAt.set(e, _curProduct);
      if (e.field === 'product' && e.before) _curProduct = e.before;
    });

  // 날짜별 그룹핑
  const groups = {};
  const dateOrder = [];
  entries.forEach(e => {
    const datePart = e.when.split(' ')[0];
    if (!groups[datePart]) { groups[datePart] = []; dateOrder.push(datePart); }
    groups[datePart].push(e);
  });

  container.innerHTML = dateOrder.map(date => {
    const d   = new Date(date);
    const dow = ['일','월','화','수','목','금','토'][d.getDay()];

    // 시간+사용자 기준으로 재그룹핑
    const subGroups = [];
    const subKeyOrder = [];
    const subGroupMap = {};
    groups[date].forEach(e => {
      const timePart = (e.when.split(' ')[1] || '').slice(0, 5); // HH:MM
      const key = timePart + '||' + e.who;
      if (!subGroupMap[key]) { subGroupMap[key] = { time: timePart, who: e.who, entries: [] }; subKeyOrder.push(key); }
      subGroupMap[key].entries.push(e);
    });

    const rowsHtml = subKeyOrder.map(key => {
      const sg = subGroupMap[key];
      const changesHtml = sg.entries.map(e => {
        if (e.type === 'register') {
          return `<div class="hist-change"><span class="hist-tag-register">캠페인 등록</span></div>`;
        }
        const atProduct = productAt.get(e) || c.product;
        // 지금 상품과 다른 시절의 기록이면 어느 상품 기준 라벨인지 덧붙인다
        const label = _histFieldLabel(e.field, atProduct) + (atProduct && atProduct !== c.product && e.field !== 'product' ? ` (${atProduct} 당시)` : '');
        const bStr  = (e.before != null && e.before !== '') ? e.before : '미입력';
        const aStr  = (e.after  != null && e.after  !== '') ? e.after  : '미입력';
        return `<div class="hist-change">`
          + `<span class="hist-field">${_escHtml(label)}</span>`
          + `<span class="hist-before">${_escHtml(bStr)}</span>`
          + `<span class="hist-arrow">›</span>`
          + `<span class="hist-after">${_escHtml(aStr)}</span>`
          + `</div>`;
      }).join('');

      return `<div class="hist-entry">
        <div class="hist-dot"></div>
        <div class="hist-body">
          <div class="hist-meta"><span class="hist-time">${sg.time}</span><span class="hist-who">${_escHtml(sg.who)}</span></div>
          ${changesHtml}
        </div>
      </div>`;
    }).join('');

    return `<div class="hist-group">
      <div class="hist-date-chip">${date} (${dow})</div>
      <div class="hist-group-body">${rowsHtml}</div>
    </div>`;
  }).join('');
}

// onclick 같은 HTML 속성 안에 JS 문자열 인자로 넣을 값 — JSON 문자열로 만든 뒤 &·" 를 속성용으로 바꾼다.
// (_escHtml은 따옴표를 안 바꿔서 속성 안에 쓰면 속성이 중간에 끊김, 2026-11-25 발견)
function _jsAttr(v) {
  return JSON.stringify(String(v ?? '')).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}
function _escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ══════════════════════════════════════════
// SCREEN ROUTING
// ══════════════════════════════════════════
function toggleCalFilter() {
  const hdr = document.querySelector('.cal-header');
  if (!hdr) return;
  const open = hdr.classList.toggle('filter-open');
  const btn  = document.getElementById('cal-filter-toggle');
  if (btn) btn.textContent = open ? '🔍 필터 ▲' : '🔍 필터';
}

function toggleCampaignFilter() {
  const bar = document.getElementById('campaigns-filter-bar');
  if (!bar) return;
  const open = bar.classList.toggle('filter-open');
  const btn  = document.getElementById('mob-filter-toggle');
  if (btn) btn.textContent = open ? '필터 ▲' : '필터 ▼';
}

// 캠페인목록·정산 필터바 줄바꿈 — 실제 내용이 한 줄에 다 안 들어갈 때만 광고주/대행사 앞
// (.filter-break)에서 줄바꿈한다. 뷰포트 폭 기준 미디어쿼리(max-width:1400px)로 켰었는데,
// 필터바의 실제 가용폭은 뷰포트가 아니라 '뷰포트 − 사이드바(228px) − 본문 패딩'이고 담당자·
// 상품 드롭다운은 실제 운영 데이터(긴 이름 목록)로 폭이 달라져서, 고정 브레이크포인트로는
// 화면이 좁아져도 줄바꿈 대신 가로 스크롤이 먼저 생기는 경우가 있었다(2026-09-14, 사용자
// 리포트). 폭 숫자를 추측하는 대신 nowrap 상태에서 실제 내용 폭(scrollWidth)과 필터바
// 가용폭(clientWidth)을 직접 재서, 넘칠 때만 .fb-wrap 클래스를 붙이는 방식으로 교체.
function _fbSyncWrap(barId) {
  const bar = document.getElementById(barId);
  if (!bar || bar.offsetParent === null) return;
  bar.classList.remove('fb-wrap');
  if (bar.scrollWidth > bar.clientWidth + 1) bar.classList.add('fb-wrap');
}
function _fbSyncFilterWrap() {
  _fbSyncWrap('campaigns-filter-bar');
  _fbSyncWrap('stl-filter-bar');
}
let _fbWrapT = null;
window.addEventListener('resize', () => {
  clearTimeout(_fbWrapT);
  _fbWrapT = setTimeout(_fbSyncFilterWrap, 100);
});

function toggleSidebar() {
  document.querySelector('.sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('show');
}
function closeSidebar() {
  document.querySelector('.sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('show');
}

function goScreen(name, skipPush) {
  const _usagePerfStart = performance.now();
  // 세션 만료 체크 (로그인 화면 전환 시 제외)
  if (name !== 'login' && !checkAuth()) { goScreen('login', true); return; }
  // 메뉴 이동(=goScreen 실행)마다 배포 버전을 가볍게 체크 — 로그인/새로고침 때만 확인하던 걸
  // 확장해서, 브라우저를 오래 켜놔도 다음 메뉴 클릭 시 자연스럽게 새 배포가 반영되게 한다
  // (2026-09-17, 사용자 요청 — "일일이 새로고침 안 해도 되게"). 로그인 화면 자체는 login()이
  // 이미 별도로 체크하므로 중복 체크하지 않는다.
  if (name !== 'login') _checkDeployVersionThrottled();
  if (name !== 'login') _activityTouch(name);
  // 현재 화면이 campaigns/settlement이면 필터 상태 저장 (뒤로가기 복원용)
  const _curScreen = (window.location.hash || '').replace('#', '').split('/')[0];
  if (['campaigns', 'settlement', 'tax'].includes(_curScreen)) {
    _saveFilterState(_curScreen);
  }
  closeSidebar();
  document.querySelector('.topbar').style.display = '';
  // URL 해시 + history state를 여기서 한 번만 민다 — 예전엔 여기서 해시만 바꾸고 함수 끝에서
  // history.pushState로 또 한 번 밀어서, 화면 하나 이동에 히스토리 항목이 2개(state 없는 것 +
  // 있는 것) 쌓였다. 그래서 뒤로가기 한 번은 "URL은 그대로인데 state만 없는" 자기 자신으로
  // 가버려 popstate가 항상 대시보드로 튕겨버리는 원인이었다(2026-09-22, media-detail 뒤로가기
  // 버그를 조사하다 발견 — 사실상 모든 일반 화면에 영향).
  if (!skipPush) {
    try { history.pushState({ screen: name }, '', '#' + name); } catch (e) {}
  }

  // 로그인 오버레이 처리
  const loginEl = document.getElementById('screen-login');
  if (name === 'login') { _usageEndVisit(); if (loginEl) loginEl.style.display = 'flex'; return; }
  if (loginEl) loginEl.style.display = 'none';


  // hide all screens
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
  if (name !== 'settlement') {
    const fs = document.getElementById('stl-fake-scroll');
    if (fs) fs.style.display = 'none';
  }
  if (name !== 'kpi') {
    const kfs = document.getElementById('kpi-fake-scroll');
    if (kfs) kfs.style.display = 'none';
  }
  if (name !== 'projectlog') {
    const pfs = document.getElementById('pl-fake-scroll');
    if (pfs) pfs.style.display = 'none';
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  const contentEl = document.querySelector('.content');
  if (contentEl) contentEl.scrollTop = 0;

  // nav highlight
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navIds = {dashboard:'nav-dashboard',calendar:'nav-calendar',campaigns:'nav-campaigns',perf:'nav-perf',settlement:'nav-settlement',monthly:'nav-monthly',tax:'nav-tax',kpi:'nav-kpi',projectlog:'nav-projectlog',pipeline:'nav-pipeline',adreport:'nav-adreport',media:'nav-media','media-detail':'nav-media',seller:'nav-seller',users:'nav-users',usage:'nav-usage',aiquery:'nav-aiquery',payment:'nav-payment','payment-detail':'nav-payment'};
  if (navIds[name]) document.getElementById(navIds[name])?.classList.add('active');
  _navNewSeen(name);

  // breadcrumb
  const labels = {dashboard:'대시보드',calendar:'캘린더',campaigns:'캠페인 목록',perf:'성과분석',settlement:'정산',monthly:'월별 발송량',tax:'세금계산서',kpi:'KPI/매출현황',projectlog:'프로젝트일지',pipeline:'영업 리포트',adreport:'광고주 리포트',media:'매체사 관리','media-detail':'매체사 상세',seller:'매출처 관리',users:'사용자 관리',usage:'사용현황',aiquery:'질의 로그',payment:'월별 지급내역','payment-detail':'월별 지급내역 상세'};
  if (labels[name]) {
    document.getElementById('breadcrumb').innerHTML = `<span class="cur">${labels[name]}</span>`;
  }

  // screen-specific init
  if (name === 'calendar') {
    calView = 'month';
    // 메뉴 클릭 진입은 항상 이번 달 + 문자 탭으로 시작, 뒤로가기·새로고침 복원(skipPush)만 마지막 탭 유지
    if (!skipPush) {
      const t = new Date();
      calDate = new Date(t);
      calY = t.getFullYear();
      calM = t.getMonth() + 1;
      calProductTab = 'sms';
      try { localStorage.setItem('calProductTab', 'sms'); } catch (e) {}
    } else {
      calProductTab = localStorage.getItem('calProductTab') || 'sms';
    }
    document.querySelectorAll('#screen-calendar .view-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('vt-month').classList.add('active');
    document.getElementById('cpt-sms').classList.toggle('active', calProductTab === 'sms');
    document.getElementById('cpt-da').classList.toggle('active',  calProductTab === 'da');
    if (!skipPush) resetCalFilters();
    else renderCalendar();
  }
  if (name === 'campaigns') {
    // 캠페인 목록은 기본이 "전체 보기"+자유 검색이라 기간으로 좁힐 수 없음 — 세션당 1회 전체 로드
    _campEnsureFullyLoaded('screen-campaigns');
    const fOrgEl = document.getElementById('fOrg');
    if (fOrgEl && !fOrgEl.dataset.init) {
      fOrgEl.innerHTML = '<option value="">본부/팀 전체</option>' + _buildOrgSelectHTML();
      fOrgEl.dataset.init = '1';
    }
    if (skipPush) {
      _restoreFilterState('campaigns');
    } else {
      resetFilter();
      _populateAdvFilter();
    }
  }
  // 캠페인 등록 버튼: 대시보드·캘린더·캠페인 목록에서만 표시
  const btnReg = document.getElementById('btn-reg');
  if (btnReg) btnReg.style.display = ['dashboard','calendar','campaigns'].includes(name) ? '' : 'none';
  // 일괄등록 템플릿 버튼: 캠페인 목록·캘린더에서만 (대량 데이터 작업이라 등록 버튼보다 좁게)
  const btnCampBulk = document.getElementById('btn-camp-bulk');
  if (btnCampBulk) btnCampBulk.style.display = (['campaigns','calendar'].includes(name) && (currentUser?.isAdmin || currentUser?.id === 'soongeun')) ? '' : 'none';

  if (name === 'dashboard') renderDashboard();
  if (name === 'perf') initPerfScreen();
  if (name === 'kpi')  initKpiScreen();
  if (name === 'projectlog' && typeof plInit === 'function') plInit();
  if (name === 'pipeline') initPipelineScreen();
  if (name === 'adreport') {
    if (!skipPush) { rptReset(); effReset(); }
    if (typeof initAdReport === 'function') initAdReport();
  }
  if (name === 'monthly') {
    if (!skipPush) {
      const now = new Date();
      const yEl = document.getElementById('mly-year');
      const mEl = document.getElementById('mly-month');
      if (yEl) yEl.value = String(now.getFullYear());
      if (mEl) mEl.value = String(now.getMonth() + 1).padStart(2, '0');
    }
    renderMonthly();
  }
  if (name === 'media') {
    if (!skipPush) resetMediaSearch();
    else renderMediaList();
  }
  if (name === 'seller') {
    if (!skipPush) resetSellerSearch();
    switchSellerTab(_sellerTab || 'adv');
  }
  if (name === 'users')  { _renderUserMgmtList(); }
  if (name === 'usage')  { usageSwitchTab('menu'); }
  if (name === 'tax' || name === 'settlement') _taxEnsureLoaded(); // 세금계산서는 쓰는 화면에서만 불러옴(읽기 절감)
  if (name === 'aiquery' && typeof _aiqRenderScreen === 'function') { _aiqRenderScreen(); }
  if (name === 'payment') {
    const yEl = document.getElementById('pay-year');
    const mEl = document.getElementById('pay-month');
    if (!skipPush && yEl) {
      const now = new Date();
      yEl.value = String(now.getFullYear());
      mEl.value = String(now.getMonth()+1).padStart(2,'0');
    } else if (yEl && !yEl.dataset.init) {
      const now = new Date();
      yEl.value = String(now.getFullYear());
      mEl.value = String(now.getMonth()+1).padStart(2,'0');
      yEl.dataset.init = '1';
    }
    renderPaymentList();
  }
  if (name === 'settlement') {
    if (skipPush) {
      _restoreFilterState('settlement');
    } else {
      resetStlFilter();
    }
  }
  if (name === 'tax') {
    if (skipPush) {
      _restoreFilterState('tax');
    } else {
      resetTaxFilter();
    }
  }

  if (['campaigns', 'settlement'].includes(name)) _fbSyncFilterWrap();

  _usageBeginVisit(name, performance.now() - _usagePerfStart);
}

function openDetail(idx, skipPush) {
  document.querySelector('.topbar').style.display = 'none';
  // skipPush=true는 상세화면 내부 갱신(수정저장·성과저장)이므로 이전 화면 유지
  if (!skipPush) {
    const activeScreen = document.querySelector('.screen.active');
    if (activeScreen && activeScreen.id !== 'screen-detail' && activeScreen.id !== 'screen-edit') {
      _detailFromScreen = activeScreen.id.replace('screen-', '');
      // 뒤로가기 시 필터 복원을 위해 현재 필터 상태 저장
      if (['campaigns', 'settlement', 'tax'].includes(_detailFromScreen)) {
        _saveFilterState(_detailFromScreen);
      }
    }
  }
  currentDetailIdx = idx;
  currentDetailId = DATA[idx]?.id || null;
  const c = DATA[idx];

  // 권한별 버튼 표시
  const btnEdit = document.getElementById('btn-detail-edit');
  const btnCopy = document.getElementById('btn-detail-copy');
  const btnDel  = document.getElementById('btn-detail-del');
  const btnTgt  = document.getElementById('btn-edit-target');
  if (btnEdit) btnEdit.style.display = canEdit(c) ? '' : 'none';
  if (btnCopy) btnCopy.style.display = hasPerm('ops') ? '' : 'none';
  const _superDel = currentUser && ['wonjoon','sukjoo'].includes(currentUser.id);
  const showDel = (_superDel || canEdit(c)) ? '' : 'none';
  if (btnDel)  btnDel.style.display  = showDel;
  if (btnTgt)  btnTgt.style.display  = canEdit(c) ? '' : 'none';
  _updateBtn2nd(c);
  document.getElementById('dId').textContent = c.id;
  document.getElementById('dName').textContent = _cName(c);
  document.getElementById('dCat').textContent = _getCat(c);
  const dDateLbl = document.getElementById('dDateLbl');
  if (dDateLbl) dDateLbl.textContent = ['DA','IPTV'].includes(c.product) ? '노출기간' : (c.product === 'CPA' && c.dateEnd ? '발송기간' : '발송일시');
  document.getElementById('dDate').textContent = _formatDateRange(c);
  document.getElementById('dCampaign').textContent = _cName(c);
  document.getElementById('dPromo').textContent = c.promo || '—';
  document.getElementById('dMedia').textContent = c.media;
  document.getElementById('dProduct').textContent = c.product;
  const dSellerEl = document.getElementById('dSeller');
  if (dSellerEl) {
    const contractLabel = c.contract ? `<span style="font-size:11px;color:var(--text3);background:var(--bg2);border:1px solid var(--border);border-radius:4px;padding:1px 6px;margin-left:6px;">${c.contract}</span>` : '';
    dSellerEl.innerHTML = _escHtml(c.seller || c.adv || '—') + contractLabel;
  }
  document.getElementById('dContent').textContent = c.content || '—';
  document.getElementById('dOps').textContent = c.ops || '—';
  document.getElementById('delName').textContent = _cName(c);

  // 수량/금액 동적 계산
  const qty = c.qty||0, svc = c.svc||0, unit = c.sellUnit||0, buyUnit = c.buyUnit||0, disc = c.disc||0, comm = c.comm||0, agrate = c.agrate||0;
  const actual = c.actual||0;
  const isCPADetail = c.product === 'CPA';
  const sellBillBase = c.sellBillBase || c.billBase || 'actual';
  const buyBillBase  = c.buyBillBase  || c.billBase || 'actual';
  const _baseLbl = (base) => base === 'sched' ? '발송예약수량 기준' : '실발송수량 기준';
  // CPA: DB등록수(c.db||c.qty) 기준, 일반: actual 기준
  const cpaBillQty = (c.db != null && c.db !== '') ? c.db : (c.qty || 0); // _stlAmt와 같은 기준(0 = 실제 0건)
  const svcApplyAdv   = c.svcApplyAdv   ?? true;
  const svcApplyMedia = c.svcApplyMedia ?? (buyBillBase === 'actual');
  const hasActual = c.actual != null && c.actual !== ''; // 0건도 입력값 — _stlAmt와 같은 기준
  const adcBill  = isCPADetail ? cpaBillQty : Math.max(0, (sellBillBase === 'sched' || !hasActual ? qty : actual) - (svcApplyAdv   ? svc : 0));
  const buyBill  = isCPADetail ? cpaBillQty : Math.max(0, (buyBillBase  === 'sched' || !hasActual ? qty : actual) - (svcApplyMedia  ? svc : 0));
  const bill     = isCPADetail ? (cpaBillQty || null) : (actual ? actual - svc : null);
  // 광고비/실청구/매입액/대행료/이익: 정산탭(_stlAmt)과 동일한 계산 결과를 그대로 사용 (단일 소스)
  const stl  = _stlAmt(c);
  const adc  = stl.adc, real = stl.amt, buyAmt = stl.buyAmt, agf = stl.agFee, prf = stl.prf;
  const rev  = real - buyAmt;                       // 매출수익
  document.getElementById('dQty').textContent       = qty    ? qty.toLocaleString()    + ' 건' : '—';
  document.getElementById('dSvc').textContent       = svc    ? svc.toLocaleString()    + ' 건' : '—';
  document.getElementById('dSellUnit').textContent  = unit    ? _fmtMoney(unit)    + '원'  : '—';
  document.getElementById('dBuyUnit').textContent   = buyUnit ? _fmtMoney(buyUnit) + '원'  : '—';
  const _showVal    = (val, suffix) => (val != null && val !== '') ? _fmtMoney(val) + suffix : '—';
  const _hasBillData = qty > 0 || actual > 0;
  const dBuyAmtEl = document.getElementById('dBuyAmt');
  if (dBuyAmtEl) dBuyAmtEl.textContent = (_hasBillData || c.buyAmtFixed != null) ? _showVal(buyAmt, '원') : '—';
  const dBuyLbl = document.getElementById('dBuyBillBaseLbl');
  if (dBuyLbl) dBuyLbl.textContent = _baseLbl(buyBillBase);
  const dSellLbl = document.getElementById('dSellBillBaseLbl');
  if (dSellLbl) dSellLbl.textContent = _baseLbl(sellBillBase);
  // 매출/매입 정산기준·정산수량 (2컬럼 레이아웃)
  const dSellBBValEl = document.getElementById('dSellBillBaseVal');
  if (dSellBBValEl) dSellBBValEl.textContent = _baseLbl(sellBillBase);
  const dBuyBBValEl = document.getElementById('dBuyBillBaseVal');
  if (dBuyBBValEl) dBuyBBValEl.textContent = _baseLbl(buyBillBase);
  const _svcTag = '<span style="font-size:10px;font-weight:400;color:var(--text3);margin-left:4px;">(서비스수량 차감)</span>';
  const dSellBQEl = document.getElementById('dSellBillQty');
  if (dSellBQEl) dSellBQEl.innerHTML = adcBill ? `${adcBill.toLocaleString()} 건${svcApplyAdv && svc ? _svcTag : ''}` : '—';
  const dBuyBQEl = document.getElementById('dBuyBillQty');
  if (dBuyBQEl) dBuyBQEl.innerHTML = buyBill ? `${buyBill.toLocaleString()} 건${svcApplyMedia && svc ? _svcTag : ''}` : '—';
  document.getElementById('dAdcost').textContent = (_hasBillData || c.adcostFixed != null) ? _showVal(adc, '원') : '—';
  document.getElementById('dDisc').textContent   = disc ? _fmtMoney(disc) + '원' : '—';
  document.getElementById('dAmt').textContent    = (_hasBillData || c.amtFixed != null)    ? _showVal(real, '원') : '—';
  document.getElementById('dComm').textContent   = comm ? comm + '%'            : '—';
  document.getElementById('dRev').textContent    = (_hasBillData || c.revFixed != null)    ? _showVal(rev, '원') : '—';
  document.getElementById('dAgrateLbl').textContent = `– 대행료 (${agrate}%)`;
  document.getElementById('dAgfee').textContent  = agf  ? _fmtMoney(agf)  + '원'  : '—';
  document.getElementById('dProfit').textContent = (_hasBillData || c.profitFixed != null) ? _showVal(prf, '원') : '—';

  // 타겟 & 문구
  const targetEl = document.getElementById('dTarget');
  const tags = (c.target||'').split('\n').map(t=>t.trim()).filter(Boolean);
  targetEl.innerHTML = tags.length ? tags.map(t=>`<span class="tag">${t}</span>`).join('') : '<span style="color:var(--text3);font-size:12px;">—</span>';
  const dtargetEl = document.getElementById('dDtarget');
  if (dtargetEl) { const dtags = (c.dtarget||'').split('\n').map(t=>t.trim()).filter(Boolean); dtargetEl.innerHTML = dtags.length ? dtags.map(t=>`<span class="tag">${t}</span>`).join('') : '<span style="color:var(--text3);font-size:12px;">—</span>'; }
  const dMsgSection = document.getElementById('dMsgSection');
  if (dMsgSection) dMsgSection.style.display = isCPADetail ? 'none' : '';
  // CPA는 발송문구가 없으므로 발송문구 카드를 통째로 숨긴다(타겟 카드만 남음)
  const dCardMsg = document.getElementById('dCardMsg');
  if (dCardMsg) dCardMsg.style.display = isCPADetail ? 'none' : '';
  document.getElementById('dMsg').innerHTML      = _linkify(c.msg || '');
  document.getElementById('dMsgFinal').innerHTML = c.msgFinal ? _linkify(c.msgFinal) : '<span style="color:var(--text3);font-size:12px;">아직 검수완료된 문구가 없습니다.</span>';
  // 탭 초기화 — 검수완료 문구가 등록돼 있으면 그걸 기본으로, 없으면 검수전으로 시작
  // (2026-09-19, 사용자 요청 — 검수완료된 게 있으면 그게 실제로 쓰이는 최종 문구라서)
  msgTabSwitch(c.msgFinal ? 'final' : 'draft');

  // step track
  const steps = ['부킹확정','성과입력대기','성과입력완료'];
  const ci = steps.indexOf(c.status);
  document.querySelectorAll('#stepTrack .step').forEach((el,i) => {
    el.className = 'step';
    if (i < ci) el.classList.add('done');
    else if (i === ci) el.classList.add('current');
  });

  // 실발송수량 (2차입력 여부)
  const actualEl = document.getElementById('dActual');
  if (actualEl) {
    if (c.actual != null && c.actual !== '') { // 0건도 입력값 — 빈 값만 '대기'로 표시
      actualEl.className = 'f-val'; actualEl.style.color='var(--green)';
      actualEl.textContent = c.actual.toLocaleString() + ' 건';
    } else {
      actualEl.className = 'f-val f-pending'; actualEl.style.color='';
      actualEl.textContent = '— 2차 입력 대기';
    }
  }

  // 등록/수정 저장 후 목록·대시보드를 거치지 않고 바로 상세로 돌아오는 경로가 많아서
  // (submitReg/submitEdit 등), 여기서도 발송일시 기준 자동승격을 한 번 확인해준다 —
  // 안 그러면 날짜를 과거로 수정해도 목록/대시보드를 따로 열기 전까진 부킹확정으로 남아있는
  // 것처럼 보였다(2026-09-19, 사용자 리포트).
  _autoAdvanceBookingStatus();
  // DA 캠페인이 '부킹확정' 상태면 자동으로 '성과입력대기'로 전환
  const isDAcamp  = ['DA','IPTV'].includes(c.product);
  const isPCcamp  = c.product === '퍼미션콜';
  const isCPAcamp = c.product === 'CPA';
  const isCPScamp = c.product === 'CPS';
  if (isDAcamp && c.status === '부킹확정') {
    c.status = '성과입력대기';
    _fbSaveCampaign(c);
  }

  // 성과 카드: PC / CPS는 숨김
  const dCardPerf = document.getElementById('dCardPerf');
  if (dCardPerf) dCardPerf.style.display = (isPCcamp || isCPScamp) ? 'none' : '';
  // perfStatus 2차 입력 현황 반영
  document.getElementById('perfStatus').style.display   = (isDAcamp || isPCcamp || isCPScamp) ? 'none' : '';
  document.getElementById('perfStatusDA').style.display = isDAcamp ? '' : 'none';

  // DA / PC / CPS / CPA / 일반 카드 토글
  document.getElementById('dCardQty').style.display    = (isDAcamp || isPCcamp || isCPScamp) ? 'none' : '';
  document.getElementById('dGridBottom').style.display = (isDAcamp || isPCcamp || isCPScamp) ? 'none' : '';
  document.getElementById('dSectionDA').style.display  = isDAcamp ? 'flex' : 'none';

  // 문자광고류(DA/CPA/퍼미션콜/CPS가 아닌 일반 문자 상품)는 일지를 중간, 타겟·문구를 맨 아래로.
  // 그 외 상품은 기본 순서(타겟·문구 → 일지 맨 아래).
  const isTextAd = !isDAcamp && !isPCcamp && !isCPAcamp && !isCPScamp;
  const dGridBottom = document.getElementById('dGridBottom');
  const dLogFull = document.getElementById('dLogFull');
  if (dGridBottom && dLogFull && dGridBottom.parentNode) {
    if (isTextAd) dGridBottom.parentNode.insertBefore(dLogFull, dGridBottom);
    else dGridBottom.parentNode.insertBefore(dLogFull, dGridBottom.nextSibling);
  }

  const dCardPC  = document.getElementById('dCardPC');
  const dCardCPS = document.getElementById('dCardCPS');
  if (dCardPC)  dCardPC.style.display  = isPCcamp  ? 'flex' : 'none';
  if (dCardCPS) dCardCPS.style.display = isCPScamp ? 'flex' : 'none';

  // CPA: 수량 카드 레이블 동적 변경 + 발송예약/서비스수량 행 숨김
  const dFieldQtySvc = document.getElementById('dFieldQtySvc');
  if (isCPAcamp) {
    const qtyLbl = document.querySelector('#dCardQty .card-title');
    if (qtyLbl) qtyLbl.textContent = '정산 / 금액';
    if (dFieldQtySvc) dFieldQtySvc.style.display = 'none'; // 발송예약/서비스수량 행 숨김
    // CPA: 노출수(dFieldActual) 행 숨김
    const dFieldActual = document.getElementById('dFieldActual');
    if (dFieldActual) dFieldActual.style.display = 'none';
    // CPA: 기준 레이블 → DB등록수 기준
    const dSellLbl2 = document.getElementById('dSellBillBaseLbl');
    if (dSellLbl2) dSellLbl2.textContent = 'DB등록수 기준';
    const dBuyLbl2 = document.getElementById('dBuyBillBaseLbl');
    if (dBuyLbl2) dBuyLbl2.textContent = 'DB등록수 기준';
    const dSellBBVal2 = document.getElementById('dSellBillBaseVal');
    if (dSellBBVal2) dSellBBVal2.textContent = 'DB등록수 기준';
    const dBuyBBVal2 = document.getElementById('dBuyBillBaseVal');
    if (dBuyBBVal2) dBuyBBVal2.textContent = 'DB등록수 기준';
    const cpaBillBaseEl = document.getElementById('dCpaBillBase');
    if (cpaBillBaseEl) cpaBillBaseEl.textContent = c.billBase || '—';
    const cpaBillBaseField = document.getElementById('dCpaBillBaseField');
    if (cpaBillBaseField) cpaBillBaseField.style.display = '';
    const cpaFeeEl = document.getElementById('dCpaFeeYn');
    if (cpaFeeEl) cpaFeeEl.textContent = c.cpaFeeYn || '—';
    // 정산월 — 비어 있는 예전 캠페인은 정산탭이 시작월로 보여주므로 그 달을 '(시작월)'로 표기
    const cpaStlEl = document.getElementById('dCpaStlMonth');
    if (cpaStlEl) { const sm = c.stlMonth || (c.date || '').slice(0, 7); const [sy, smo] = sm.split('-');
      cpaStlEl.textContent = sy && smo ? `${sy}년 ${+smo}월${c.stlMonth ? '' : ' (시작월)'}` : '—'; }
    const cpaStlField = document.getElementById('dCpaStlMonthField');
    if (cpaStlField) cpaStlField.style.display = '';
    const cpaFeeField = document.getElementById('dCpaFeeYnField');
    if (cpaFeeField) cpaFeeField.style.display = '';
    // CPA: '실발송수량' → '노출수'
    const _setActualLbl = (t) => {
      const a = document.getElementById('dActualLbl');    if (a) a.textContent = t;
      const b = document.getElementById('perfActualLbl'); if (b) b.textContent = t;
      const c = document.querySelector('#ep_normal .fg:first-child .form-label'); if (c) c.textContent = t;
      const h = document.querySelector('#ep_ctr ~ .form-hint');
      if (h) h.textContent = t === '노출수' ? '클릭수 ÷ 노출수 × 100' : '클릭수 ÷ 실발송 × 100';
    };
    _setActualLbl('노출수');
  } else {
    const qtyLbl = document.querySelector('#dCardQty .card-title');
    if (qtyLbl) qtyLbl.textContent = '수량 / 금액';
    if (dFieldQtySvc) dFieldQtySvc.style.display = '';
    const dFieldActual = document.getElementById('dFieldActual');
    if (dFieldActual) dFieldActual.style.display = '';
    const cpaFeeField = document.getElementById('dCpaFeeYnField');
    if (cpaFeeField) cpaFeeField.style.display = 'none';
    const cpaBillBaseField2 = document.getElementById('dCpaBillBaseField');
    if (cpaBillBaseField2) cpaBillBaseField2.style.display = 'none';
    const cpaStlField2 = document.getElementById('dCpaStlMonthField');
    if (cpaStlField2) cpaStlField2.style.display = 'none';
    // 비CPA: 원래 라벨 복원
    const _setActualLbl = (t) => {
      const a = document.getElementById('dActualLbl');    if (a) a.textContent = t;
      const b = document.getElementById('perfActualLbl'); if (b) b.textContent = t;
      const c = document.querySelector('#ep_normal .fg:first-child .form-label'); if (c) c.textContent = t;
      const h = document.querySelector('#ep_ctr ~ .form-hint');
      if (h) h.textContent = t === '노출수' ? '클릭수 ÷ 노출수 × 100' : '클릭수 ÷ 실발송 × 100';
    };
    _setActualLbl('실발송수량');
  }

  if (isDAcamp) {
    const daAdc    = c.daAdcost || 0;
    const daComm   = c.comm     || 0;
    const daAgrate = c.agrate   || 0;
    const daBuyU   = c.buyUnit  || Math.round(daAdc * (1 - daComm / 100));
    const _daStl   = _stlAmt(c);                 // 매출수익·이익 수기입력(revFixed/profitFixed) 반영
    const daRev    = _daStl.rev;
    const daAgf    = _daStl.agFee;
    const daPrf    = _daStl.prf;
    const setText  = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText('dDaAdcostShow', daAdc   ? _fmtMoney(daAdc)  + '원' : '—');
    setText('dDaBillBase',   c.daBillBase || '—');
    { const sm = c.stlMonth || (c.date || '').slice(0, 7); const [sy, smo] = sm.split('-');
      setText('dDaStlMonth', sy && smo ? `${sy}년 ${+smo}월${c.stlMonth ? '' : ' (시작월)'}` : '—'); }
    setText('dDaFeeYn',      c.daFeeYn    || '—');
    setText('dDaComm',       daComm  ? daComm + '%'            : '—');
    setText('dDaBuyUnit',    daBuyU  ? _fmtMoney(daBuyU) + '원' : '—');
    setText('dDaRevSales',   daAdc   ? _fmtMoney(daRev)  + '원' : '—');
    setText('dDaProfit',     daAdc   ? _fmtMoney(daPrf)  + '원' : '—');
    const agLbl = document.getElementById('dDaAgratelbl');
    if (agLbl) agLbl.textContent = `– 대행료 (${daAgrate}%)`;
    setText('dDaAgfee',      daAgf   ? _fmtMoney(daAgf)  + '원' : '—');
    // 타겟 조건
    const daTargetEl = document.getElementById('dDaTarget');
    const daTags = (c.target||'').split('\n').map(t=>t.trim()).filter(Boolean);
    daTargetEl.innerHTML = daTags.length ? daTags.map(t=>`<span class="tag">${t}</span>`).join('') : '<span style="color:var(--text3);font-size:12px;">—</span>';
    const daDtargetEl = document.getElementById('dDaDtarget');
    if (daDtargetEl) { const daDtags = (c.dtarget||'').split('\n').map(t=>t.trim()).filter(Boolean); daDtargetEl.innerHTML = daDtags.length ? daDtags.map(t=>`<span class="tag">${t}</span>`).join('') : '<span style="color:var(--text3);font-size:12px;">—</span>'; }
    // 소재 이미지 (구버전 string · 신버전 array 호환)
    const daImgWrap = document.getElementById('dDaImgWrap');
    const daImgNone = document.getElementById('dDaImgNone');
    const daImgs = Array.isArray(c.daImage) ? c.daImage : (c.daImage ? [c.daImage] : []);
    if (daImgWrap) {
      daImgWrap.innerHTML = '';
      daImgs.forEach(b64 => {
        const img = document.createElement('img');
        img.src = b64;
        img.style.cssText = 'max-width:300px;width:100%;height:auto;border-radius:6px;border:1px solid var(--border);cursor:zoom-in;';
        img.title = '클릭하면 원본 크기로 열립니다';
        img.onclick = () => openImgNewTab(b64);
        daImgWrap.appendChild(img);
      });
    }
    if (daImgNone) daImgNone.style.display = daImgs.length ? 'none' : '';
    // 특기사항/일지는 상세화면 맨 아래 전체폭 #dLogFull 로 통합(모든 상품 공통) — DA 카드엔 더 이상 표시 안 함
  }

  if (isDAcamp) {
    const adcost = c.daAdcost || 0;
    const imp    = c.daImp   ?? null;
    const click  = c.daClick ?? null;
    const conv   = c.daConv  ?? null;
    const rev    = c.daRev   ?? null;
    const ctr    = (imp && click)   ? (click / imp * 100).toFixed(2) + '%'                   : null;
    const cpa    = (conv && adcost) ? Math.round(adcost / conv).toLocaleString() + '원'       : null;
    const roas   = (adcost && rev)  ? Math.round(rev / adcost * 100).toLocaleString() + '%'  : null;
    const daFields = [
      { id:'dDaImp',   val: imp,   fmt: v => Number(v).toLocaleString()+'건', auto: false },
      { id:'dDaClick', val: click, fmt: v => Number(v).toLocaleString()+'건', auto: false },
      { id:'dDaConv',  val: conv,  fmt: v => Number(v).toLocaleString()+'건', auto: false },
      { id:'dDaRev',   val: rev,   fmt: v => _fmtMoney(Number(v))+'원', auto: false },
      { id:'dDaCtr',   val: ctr,   fmt: v => v,                               auto: true  },
      { id:'dDaCpa',   val: cpa,   fmt: v => v,                               auto: true  },
      { id:'dDaRoas',  val: roas,  fmt: v => v,                               auto: true  },
    ];
    daFields.forEach(f => {
      const el  = document.getElementById(f.id);
      const dot = el?.closest('.ist-item')?.querySelector('.s-dot');
      if (!el) return;
      if (f.val != null) {
        if (dot) dot.className = 's-dot dot-ok';
        el.classList.remove('f-pending'); el.style.color = 'var(--green)';
        el.textContent = f.fmt(f.val);
      } else {
        if (dot) dot.className = 's-dot dot-pend';
        el.classList.add('f-pending'); el.style.color = '';
        el.textContent = f.auto ? '자동계산' : '미입력';
      }
    });
  } else {
    const perfItems = document.querySelectorAll('#perfStatus .ist-item');
    const perfData = [
      { val: c.actual, fmt: v => Number(v).toLocaleString() + '건', auto: false },
      { val: c.clicks, fmt: v => Number(v).toLocaleString() + '건', auto: false },
      { val: c.ctr,    fmt: v => parseFloat(v).toFixed(2) + '%',    auto: true  },
      { val: c.db,     fmt: v => Number(v).toLocaleString() + '건', auto: false },
      { val: c.dbr,    fmt: v => parseFloat(v).toFixed(2) + '%',    auto: true  },
    ];
    perfItems.forEach((el, i) => {
      const dot = el.querySelector('.s-dot');
      const valEl = el.querySelector('.s-val');
      if (!dot || !valEl) return;
      const pd = perfData[i];
      if (pd.val != null && pd.val !== '') {
        dot.className = 's-dot dot-ok';
        valEl.classList.remove('f-pending'); valEl.style.color = 'var(--green)';
        valEl.textContent = pd.fmt(pd.val);
      } else {
        dot.className = 's-dot dot-pend';
        valEl.classList.add('f-pending'); valEl.style.color = '';
        valEl.textContent = pd.auto ? '자동계산' : '미입력';
      }
    });
  }

  // 퍼미션콜 성과 데이터 렌더링
  if (isPCcamp) {
    const inflow  = c.pcInflow  || 0;
    const agree   = c.pcAgree   || 0;
    const advU    = c.pcAdvUnit || 0;
    const adc     = agree * advU;
    const ohcCost = c.pcOhcCost || 0;
    const dnuCost = agree * 5500;
    const profit  = adc - ohcCost - dnuCost;
    const prfRate = adc > 0 ? (profit / adc * 100).toFixed(1) + '%' : '—';
    const cvr     = inflow > 0 ? (agree / inflow * 100).toFixed(1) + '%' : '—';
    const nd = '—';
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('dPcInflow',  inflow  ? inflow.toLocaleString()  + '건' : nd);
    setText('dPcAgree',   agree   ? agree.toLocaleString()   + '건' : nd);
    setText('dPcCvr',     cvr);
    setText('dPcAdvUnit', advU    ? _fmtMoney(advU)    + '원' : nd);
    setText('dPcAdc',     adc     ? _fmtMoney(adc)     + '원' : nd);
    setText('dPcOhcCost', ohcCost ? _fmtMoney(ohcCost) + '원' : nd);
    setText('dPcDnuCost', dnuCost ? _fmtMoney(dnuCost) + '원' : nd);
    setText('dPcProfit',  profit  ? _fmtMoney(profit)  + '원' : nd);
    setText('dPcPrfRate', prfRate);
  }

  // CPS 성과 데이터 렌더링
  if (isCPScamp) {
    const finalSales = c.cpsFinalSales || 0;
    const totalComm  = c.cpsTotalComm  || 0;
    const mediaComm  = c.cpsMediaComm  || 0;
    const cpsRate    = _getCpsRate(c.media, c.seller || c.adv);
    const isNaver    = (c.seller || c.adv) === '네이버';
    const bcProfit   = c.profitFixed ?? (totalComm - mediaComm);
    const bcRate     = (isNaver && cpsRate) ? (1.8 - cpsRate).toFixed(2) + '%' : '—';
    const commRate1  = finalSales > 0 ? (totalComm / finalSales * 100).toFixed(2) + '%' : '—';
    const commRate2  = finalSales > 0 ? (mediaComm / finalSales * 100).toFixed(2) + '%' : '—';
    const prfRate    = finalSales > 0 ? (bcProfit  / finalSales * 100).toFixed(2) + '%' : '—';
    const nd = '—';
    const fmtMonth = s => s ? s.replace('-', '년 ') + '월' : nd;
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('dCpsExecMonth', fmtMonth((c.date || '').slice(0, 7)));
    setText('dCpsStlMonth',  fmtMonth(c.stlMonth));
    setText('dCpsFinalSales', finalSales ? _fmtMoney(finalSales) + '원' : nd);
    setText('dCpsTotalComm',  totalComm  ? _fmtMoney(totalComm)  + '원' : nd);
    setText('dCpsCommRate1',  commRate1);
    setText('dCpsMediaRate',  cpsRate ? cpsRate + '%' : nd);
    setText('dCpsMediaComm',  mediaComm  ? _fmtMoney(mediaComm)  + '원' : nd);
    setText('dCpsCommRate2',  commRate2);
    setText('dCpsBcRate',     bcRate);
    setText('dCpsBcProfit',   bcProfit   ? _fmtMoney(bcProfit)   + '원' : nd);
    setText('dCpsPrfRate',    prfRate);
  }

  // breadcrumb
  document.getElementById('breadcrumb').innerHTML =
    `<span onclick="goScreen('campaigns')" style="cursor:pointer;color:var(--text2);">캠페인 목록</span>
     <span class="sep">›</span><span class="cur">${_cName(c)}</span>`;

  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const detailScreen = document.getElementById('screen-detail');
  detailScreen.classList.add('active');
  detailScreen.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
  const contentEl = document.querySelector('.content');
  if (contentEl) contentEl.scrollTop = 0;
  document.getElementById('nav-campaigns').classList.add('active');

  // 특기사항 자리 인라인 캠페인 일지 — 화면이 active 된 뒤라야 보이는 mount를 올바르게 판별한다
  if (typeof _plRenderInlineCampLog === 'function') _plRenderInlineCampLog(c.id);

  if (!skipPush) {
    history.pushState({ screen: 'detail', id: c.id }, '', '#detail/' + c.id);
  }
}

// ══════════════════════════════════════════
// CAMPAIGN LIST
// ══════════════════════════════════════════
// 테스트수신/발송여부를 사람이 직접 체크하던 단계를 없애면서(2026-09-18, "체크하는 단계가
// 필요없다"는 피드백), 발송일시(c.date)가 지나면 '부킹확정' 캠페인을 자동으로 '성과입력대기'로
// 넘겨준다. 목록/대시보드를 그릴 때마다 호출해서 숫자가 항상 실시간으로 맞게 유지한다
// (DA/CPA/PC/CPS는 등록 시점에 이미 부킹확정을 건너뛰므로 영향 없음).
function _autoAdvanceBookingStatus() {
  const now = new Date();
  const nowStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  DATA.forEach(c => {
    // '테스트완료'는 폐지된 중간 상태 — 예전에 이미 그 상태로 저장된 캠페인도 여기서 같이 정리한다.
    if ((c.status === '부킹확정' || c.status === '테스트완료') && c.date && c.date <= nowStr) {
      c.status = '성과입력대기';
      _fbSaveCampaign(c);
    }
  });
}
function updateBoardCounts() {
  _autoAdvanceBookingStatus();
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const y  = String(now.getFullYear());
  document.getElementById('cnt-thismonth').textContent = DATA.filter(c => c.date?.startsWith(ym)).length + '건';
  document.getElementById('cnt-thisyear').textContent  = DATA.filter(c => c.date?.startsWith(y)).length + '건';
  // 단계별 카운트: 조회기간 필터 적용
  const from = document.getElementById('fFrom')?.value || '';
  const to   = document.getElementById('fTo')?.value   || '';
  const dateFiltered = DATA.filter(c => {
    const d = (c.date || '').slice(0, 10);
    if (from && d < from) return false;
    if (to   && d > to)   return false;
    return true;
  });
  document.getElementById('cnt-booking').textContent = dateFiltered.filter(c => c.status === '부킹확정').length;
  document.getElementById('cnt-sent').textContent    = dateFiltered.filter(c => c.status === '성과입력대기').length;
  document.getElementById('cnt-settle').textContent  = dateFiltered.filter(c => c.status === '성과입력완료').length;
}

function renderTable(data) {
  updateBoardCounts();
  const total      = data.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = 1;
  const start    = (currentPage - 1) * PAGE_SIZE;
  const pageData = data.slice(start, start + PAGE_SIZE);

  // 카운트
  document.getElementById('shownCnt').textContent = total;
  const totalAdc = data.reduce((s, c) => s + _campAdcost(c), 0);
  const adcEl = document.getElementById('shownAdc');
  if (adcEl) adcEl.textContent = totalAdc
    ? (totalAdc >= 100000000 ? (totalAdc/100000000).toFixed(2).replace(/\.?0+$/,'')+'억원' : (totalAdc/10000).toFixed(2).replace(/\.?0+$/,'')+'만원')
    : '—';

  // pg-info
  const pgInfo = document.getElementById('pg-info');
  if (pgInfo) {
    const from = total === 0 ? 0 : start + 1;
    const to   = Math.min(start + PAGE_SIZE, total);
    pgInfo.textContent = `${from} – ${to} / ${total}건`;
  }

  // pg-btns (10페이지 단위 그룹)
  const pgBtns = document.getElementById('pg-btns');
  if (pgBtns) {
    const PG_WIN = 10;
    const curGroup   = Math.ceil(currentPage / PG_WIN);
    const totalGroups = Math.ceil(totalPages / PG_WIN);
    const groupStart = (curGroup - 1) * PG_WIN + 1;
    const groupEnd   = Math.min(curGroup * PG_WIN, totalPages);
    let html = `<button class="pg-btn" onclick="prevPageGroup()" ${curGroup===1?'disabled':''}>‹</button>`;
    for (let p = groupStart; p <= groupEnd; p++) {
      html += `<button class="pg-btn${p===currentPage?' active':''}" onclick="goPage(${p})">${p}</button>`;
    }
    html += `<button class="pg-btn" onclick="nextPageGroup()" ${curGroup===totalGroups?'disabled':''}>›</button>`;
    pgBtns.innerHTML = html;
  }

  document.getElementById('tbody').innerHTML = pageData.map(c => {
    const i = DATA.indexOf(c);
    return `<tr onclick="openDetail(${i})">
      <td onclick="event.stopPropagation()"><input type="checkbox" data-id="${_escHtml(String(c.id))}" ${_campSel.has(String(c.id)) ? 'checked' : ''} onchange="campSelToggle(this)"></td>
      <td class="td-dim">${_getCat(c)}</td>
      <td class="td-num">${_formatDateRange(c)}</td>
      <td class="td-bold"><span style="font-size:10.5px;font-weight:400;color:var(--text3);">(${c.id})</span> ${c.content||_cCompany(c)}<span style="color:var(--text2);font-weight:400;">_${c.media}</span></td>
      <td class="td-dim">${c.product}</td>
      <td class="td-dim">${c.ops || '—'}</td>
      <td class="td-num td-r">${c.product === 'CPA' // CPA의 qty는 DB등록수 복사본(정산수량)이라 발송수량 칸엔 노출수(actual)를 보여준다
        ? (c.actual != null && c.actual !== '' ? Number(c.actual).toLocaleString() : '<span style="color:var(--text3)">—</span>')
        : (c.qty||0).toLocaleString()}</td>
      <td class="td-num td-r">${(()=>{ const adc = _campAdcost(c); return adc?(adc>=10000?(adc/10000).toFixed(0)+'만':_fmtMoney(adc))+'원':'<span style="color:var(--text3)">—</span>';})()}</td>
      <td class="td-num td-r">${c.clicks!=null?c.clicks.toLocaleString():'<span style="color:var(--text3)">—</span>'}</td>
      <td class="td-num td-r">${(()=>{ const v=c.ctr; if(v==null)return '<span style="color:var(--text3)">—</span>'; const n=typeof v==='string'?parseFloat(v):v; return isNaN(n)?'<span style="color:var(--text3)">—</span>':n.toFixed(2)+'%'; })()}</td>
      <td><span class="badge b-${c.status}">${c.status}</span></td>
    </tr>`;
  }).join('');
  _campSelSync();
}

function goPage(n)  { currentPage = n; renderTable(filtered); }
function prevPage() { if (currentPage > 1) { currentPage--; renderTable(filtered); } }
function nextPage() { if (currentPage < Math.ceil(filtered.length / PAGE_SIZE)) { currentPage++; renderTable(filtered); } }
function prevPageGroup() {
  const curGroup = Math.ceil(currentPage / 10);
  if (curGroup > 1) goPage((curGroup - 2) * 10 + 1);
}
function nextPageGroup() {
  const curGroup  = Math.ceil(currentPage / 10);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const nextFirst  = curGroup * 10 + 1;
  if (nextFirst <= totalPages) goPage(nextFirst);
}
function changePageSize(val) { PAGE_SIZE = +val; currentPage = 1; renderTable(filtered); }

function _populateAdvFilter() {
  const btnDel = document.getElementById('btn-deleted-list');
  if (btnDel) btnDel.style.display = (currentUser?.isAdmin || currentUser?.id === 'wonjoon') ? '' : 'none';
  const hidden = document.getElementById('fAdv');
  if (!hidden) return;
  if (!_fAdvItems().includes(hidden.value)) _fcClear('fAdv');
}
function _campOrgFilterChange() { _populateAdvFilter(); applyFilter(); }

// keepSel: 실시간 갱신·화면 복귀처럼 사용자가 필터를 바꾼 게 아닌 재조회 — 체크 선택 유지(목록에서 빠진 건만 제거)
function applyFilter(keepSel) {
  const cat    = document.getElementById('fCat').value;
  const prod   = document.getElementById('fProd').value;
  const media  = document.getElementById('fMedia').value;
  const mgr    = document.getElementById('fMgr').value;
  const adv    = document.getElementById('fAdv').value;
  const q      = document.getElementById('fQ').value.toLowerCase();
  const from   = document.getElementById('fFrom')?.value || '';
  const to     = document.getElementById('fTo')?.value   || '';
  const { bonbu, team } = _parseOrgFilter(document.getElementById('fOrg')?.value || '');
  filtered = DATA.filter(c => {
    if (activeStatus !== 'all' && c.status !== activeStatus) return false;
    if (cat    && _getCat(c) !== cat)   return false;
    if (prod   && c.product !== prod)   return false;
    if (media  && c.media   !== media)  return false;
    if (mgr    && c.ops     !== mgr)    return false;
    if (adv && (c.seller || c.adv) !== adv) return false;
    if (bonbu || team) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    if (q && !_cName(c).toLowerCase().includes(q) && !(c.id||'').toString().toLowerCase().includes(q)
        && !(c.seller||c.adv||'').toLowerCase().includes(q) && !(c.media||'').toLowerCase().includes(q)) return false;
    const dateStr = (c.date || '').slice(0, 10);
    if (from && dateStr < from) return false;
    if (to   && dateStr > to)   return false;
    return true;
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (keepSel === true) {
    const ids = new Set(filtered.map(c => String(c.id)));
    _campSel.forEach(id => { if (!ids.has(id)) _campSel.delete(id); });
  } else {
    _campSel.clear();
  }
  currentPage = 1;
  renderTable(filtered);
}

function filterStatus(s) {
  activeStatus = s;
  const boardIds = {all:'board-all', 부킹확정:'board-booking', 성과입력대기:'board-sent', 성과입력완료:'board-settle'};
  document.querySelectorAll('#screen-campaigns .board').forEach(b => b.classList.remove('active-board'));
  const activeEl = document.getElementById(boardIds[s]);
  if (activeEl) activeEl.classList.add('active-board');
  applyFilter();
}

function _saveFilterState(screen) {
  if (screen === 'campaigns') {
    sessionStorage.setItem('filterState_campaigns', JSON.stringify({
      fCat:   document.getElementById('fCat')?.value   || '',
      fProd:  document.getElementById('fProd')?.value  || '',
      fMedia: document.getElementById('fMedia')?.value || '',
      fMgr:   document.getElementById('fMgr')?.value   || '',
      fAdv:   document.getElementById('fAdv')?.value   || '',
      fOrg:   document.getElementById('fOrg')?.value   || '',
      fQ:     document.getElementById('fQ')?.value     || '',
      fFrom:  document.getElementById('fFrom')?.value  || '',
      fTo:    document.getElementById('fTo')?.value    || '',
      activeStatus,
      // 상세 갔다 돌아왔을 때 보던 페이지·스크롤 위치로 복귀하기 위함
      page:    currentPage,
      scrollY: window.scrollY,
      contentScroll: document.querySelector('.content')?.scrollTop || 0
    }));
  } else if (screen === 'settlement') {
    sessionStorage.setItem('filterState_settlement', JSON.stringify({
      year:   document.getElementById('stl-year')?.value    || '',
      month:  document.getElementById('stl-month')?.value   || '',
      fScope: document.getElementById('stl-fScope')?.value  || 'settled',
      fProd:  document.getElementById('stl-fProd')?.value   || '',
      fCat:   document.getElementById('stl-fCat')?.value    || '',
      fMedia: document.getElementById('stl-fMedia')?.value  || '',
      fAdv:   document.getElementById('stl-fAdv')?.value    || '',
      fOps:   document.getElementById('stl-fOps')?.value    || '',
      fOrg:   document.getElementById('stl-fOrg')?.value    || '',
      stlView
    }));
  }
}

function _restoreFilterState(screen) {
  if (screen === 'campaigns') {
    const raw = sessionStorage.getItem('filterState_campaigns');
    if (!raw) { resetFilter(); _populateAdvFilter(); return; }
    const s = JSON.parse(raw);
    ['fCat','fProd','fMedia','fMgr','fAdv','fOrg','fQ','fFrom','fTo'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = s[id] || '';
    });
    const fAdvText = document.getElementById('fAdv_text');     if (fAdvText)   fAdvText.value   = s.fAdv   || '';
    const fMediaText = document.getElementById('fMedia_text'); if (fMediaText) fMediaText.value = s.fMedia || '';
    activeStatus = s.activeStatus || 'all';
    document.querySelectorAll('#screen-campaigns .board').forEach(b => b.classList.remove('active-board'));
    const boardEl = document.getElementById('board-' + activeStatus);
    if (boardEl) boardEl.classList.add('active-board');
    _populateAdvFilter();
    applyFilter(true);
    // applyFilter가 1페이지로 되돌리므로 저장해둔 페이지로 다시 그림(범위 넘으면 renderTable이 1로 보정)
    if (s.page > 1) { currentPage = s.page; renderTable(filtered); }
    // goScreen이 맨 위로 스크롤한 뒤라 렌더 다음 프레임에 스크롤 위치 복원
    requestAnimationFrame(() => {
      if (s.scrollY) window.scrollTo({ top: s.scrollY, behavior: 'instant' });
      const contentEl = document.querySelector('.content');
      if (contentEl && s.contentScroll) contentEl.scrollTop = s.contentScroll;
    });
  } else if (screen === 'tax') {
    resetTaxFilter();
  } else if (screen === 'settlement') {
    const raw = sessionStorage.getItem('filterState_settlement');
    if (!raw) { resetStlFilter(); return; }
    const s = JSON.parse(raw);
    const _set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    _set('stl-year',    s.year);
    _set('stl-month',   s.month);
    _set('stl-fScope',  s.fScope);
    _set('stl-fProd',   s.fProd);
    _set('stl-fCat',    s.fCat);
    _set('stl-fMedia',  s.fMedia);
    _set('stl-fAdv',    s.fAdv);
    _set('stl-fOps',    s.fOps);
    _set('stl-fOrg',    s.fOrg);
    _set('stl-fMedia_text', s.fMedia);
    _set('stl-fAdv_text',   s.fAdv);
    stlView = s.stlView || 'media';
    ['campaign','adv','agency','media','pc','cps'].forEach(t => {
      const el = document.getElementById('stl-vt-' + t);
      if (el) el.classList.toggle('active', t === stlView);
    });
    _stlPopulateDynFilters();
    renderSettlement();
  }
}

function resetFilter() {
  ['fCat','fProd','fMedia','fMgr','fAdv','fOrg'].forEach(id => { const el = document.getElementById(id); if (el) el.value=''; });
  _fcClear('fAdv'); _fcClear('fMedia');
  document.getElementById('fQ').value='';
  const now = new Date();
  document.getElementById('fFrom').value = _dateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  document.getElementById('fTo').value   = _dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  // 날짜 피커 트리거 레이블 초기화
  const _drpLbl = document.getElementById('drp-label');
  if (_drpLbl) {
    const _m = String(now.getMonth()+1).padStart(2,'0');
    const _lastDay = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
    _drpLbl.textContent = now.getFullYear()+'.'+_m+'.01. ~ '+now.getFullYear()+'.'+_m+'.'+String(_lastDay).padStart(2,'0')+'.';
  }
  activeStatus='all';
  document.querySelectorAll('#screen-campaigns .board').forEach(b => b.classList.remove('active-board'));
  document.getElementById('board-all').classList.add('active-board');
  currentPage = 1;
  applyFilter();
}

// 드릴다운: 다른 화면(성과분석 등)에서 조건을 걸어 캠페인목록 열기 — 캠페인목록 필터를 이 조건으로 덮어씀.
// 메뉴 진입처럼 history에 새 항목을 쌓으므로 브라우저 뒤로가기 = 원래 화면.
// f: { from, to ('YYYY-MM-DD', 빈값=제한 없음), cat, media, adv, prod } — 빈 값은 조건 없음.
// 반환: 캠페인목록에 그대로 못 건 조건 안내 문구 배열(호출 측이 토스트로 합쳐 보여줌)
function campOpenWithFilter(f) {
  goScreen('campaigns');   // 필터 초기화(resetFilter) + 전체 로드 시작
  const warn = [];
  const setSel = (id, v, label) => {
    const el = document.getElementById(id); if (!el) return;
    el.value = v || '';
    if (v && el.value !== v) { el.value = ''; warn.push(`${label} '${v}'는 캠페인목록 필터 목록에 없어 빼고 열었어요`); }
  };
  setSel('fCat',  f.cat,  '카테고리');
  setSel('fProd', f.prod, '상품');
  ['fMgr', 'fOrg'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const q = document.getElementById('fQ'); if (q) q.value = '';
  const setCombo = (id, v) => {
    const h = document.getElementById(id), t = document.getElementById(id + '_text');
    if (h) h.value = v || ''; if (t) t.value = v || '';
  };
  setCombo('fAdv',   f.adv);
  setCombo('fMedia', f.media);
  const fFrom = document.getElementById('fFrom'), fTo = document.getElementById('fTo');
  if (fFrom) fFrom.value = f.from || '';
  if (fTo)   fTo.value   = f.to   || '';
  const lbl = document.getElementById('drp-label');
  if (lbl) lbl.textContent = (f.from || f.to) ? `${(f.from || '').replace(/-/g, '.')}. ~ ${(f.to || '').replace(/-/g, '.')}.` : '전체 기간';
  activeStatus = 'all';
  document.querySelectorAll('#screen-campaigns .board').forEach(b => b.classList.remove('active-board'));
  document.getElementById('board-all')?.classList.add('active-board');
  currentPage = 1;
  applyFilter();
  _saveFilterState('campaigns'); // 뒤로 갔다가 '앞으로' 다시 올 때도 이 조건으로 복원되게
  return warn;
}

// 헤더 체크박스 — 현재 페이지에 보이는 행만 일괄 선택/해제
function toggleAll(el) {
  document.querySelectorAll('#tbody input[type=checkbox][data-id]').forEach(c => {
    c.checked = el.checked;
    if (el.checked) _campSel.add(c.dataset.id); else _campSel.delete(c.dataset.id);
  });
  _campSelSync();
}
function campSelToggle(el) {
  if (el.checked) _campSel.add(el.dataset.id); else _campSel.delete(el.dataset.id);
  _campSelSync();
}
// 헤더 체크박스 상태 + 엑셀 버튼 문구를 선택 상태에 맞춤
function _campSelSync() {
  const boxes = [...document.querySelectorAll('#tbody input[type=checkbox][data-id]')];
  const all = document.getElementById('camp-chk-all');
  if (all) {
    const n = boxes.filter(b => b.checked).length;
    all.checked = boxes.length > 0 && n === boxes.length;
    all.indeterminate = n > 0 && n < boxes.length;
  }
  const btn = document.getElementById('btn-camp-xlsx');
  if (btn) btn.textContent = _campSel.size ? `⬇ 엑셀 다운로드 (${_campSel.size}건 선택)` : '⬇ 엑셀 다운로드';
}

// 상세보기의 "성과 입력/수정" 버튼 활성화 여부 — openDetail()에서 호출.
// (테스트수신/발송여부 체크 단계는 폐지 — 부킹확정 캠페인은 발송일시가 지나면
// _autoAdvanceBookingStatus()가 자동으로 성과입력대기로 넘겨준다, 2026-09-18)
function _updateBtn2nd(c) {
  const btn2nd = document.getElementById('btn-2nd');
  if (!btn2nd) return;
  const can2nd = c.product !== '퍼미션콜' && hasPerm('ops') && (c.status === '성과입력대기' || c.status === '성과입력완료');
  btn2nd.style.display = hasPerm('ops') ? '' : 'none';
  btn2nd.disabled = !can2nd;
  const wrap2nd = document.getElementById('btn-2nd-wrap');
  if (wrap2nd) {
    if (can2nd) wrap2nd.removeAttribute('data-tooltip');
    else wrap2nd.setAttribute('data-tooltip', '성과입력대기 단계에서 성과 입력이 가능합니다.');
  }
}

function toggleChk(el) { el.classList.toggle('on'); el.innerHTML = el.classList.contains('on')?'✓':''; }

function toggleStatus(el) {
  const dot = el.querySelector('.s-dot');
  const val = el.querySelector('span:last-child');
  if (dot.classList.contains('dot-ok')) {
    dot.className='s-dot dot-pend'; val.style.color='var(--text3)'; val.textContent='대기 중';
  } else {
    dot.className='s-dot dot-ok'; val.style.color='var(--green)'; val.textContent='✓ 완료';
  }
}

// 캠페인 표시명: 매출처_매체사
function _cCompany(c) {
  return c.seller || c.adv || '—';
}
// 캠페인의 카테고리를 SELLER_DATA 브랜드에서 동적으로 조회, 없으면 c.cat 폴백
function _getCat(c) {
  const sellerName = c.seller || c.adv;
  const s = sellerName ? SELLER_DATA.find(x => x.company === sellerName) : null;
  if (s && s.brands && c.content) {
    const brand = s.brands.find(b => (b.name || b) === c.content);
    if (brand && brand.cat) return brand.cat;
  }
  return c.cat || '';
}
function _linkify(text) {
  if (!text) return '<span style="color:var(--text3);">—</span>';
  const escaped = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return escaped
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--accent);word-break:break-all;">$1</a>')
    .replace(/\n/g, '<br>');
}
function _cName(c) {
  if (c.product === '퍼미션콜') {
    const brand = c.content || _cCompany(c);
    return brand && brand !== '—' ? `${brand}_퍼미션콜` : '퍼미션콜';
  }
  const label = c.content || _cCompany(c);
  if (label && label !== '—' && c.media) return `${label}_${c.media}`;
  return c.promo || '—';
}
function _buildCampaignName(seller, media) {
  if (!seller || !media) return '';
  return `${seller}_${media}`;
}
function autoNameReg() {
  const content = document.getElementById('r_content').value || document.getElementById('r_content_text').value;
  const seller  = document.getElementById('r_seller').value;
  document.getElementById('r_promo').value = _buildCampaignName(content || seller, document.getElementById('r_media').value);
  if (document.getElementById('r_product')?.value === 'CPS') calcCPS();
}
function autoNameEdit() {
  const content = document.getElementById('e_content').value || document.getElementById('e_content_text').value;
  const seller  = document.getElementById('e_seller').value;
  document.getElementById('e_promo').value = _buildCampaignName(content || seller, document.getElementById('e_media').value);
  if (document.getElementById('e_product')?.value === 'CPS') calcCPSEdit();
}

// ══════════════════════════════════════════
// FORMS
// ══════════════════════════════════════════
// ══════════════════════════════════════════
// 매체사 데이터 (매체사만, 대행사는 SELLER_DATA로 이동)
const MEDIA_DATA = [];
const SELLER_DATA = [];

// 매체사 등록 모달을 콤보박스 연동으로 열었을 때 저장할 콤보 이름
let mediaPendingCombo = null;
// 광고주 등록 모달을 콤보박스 연동으로 열었을 때 저장할 콤보 이름
let pendingAdvCombo = null;

// ── 매출처 콤보 헬퍼 ──
// 모든 매출처 항목을 "브랜드명_회사명" 형식으로 반환 (브랜드 없으면 회사명만)
function _getSellerItems() {
  return SELLER_DATA.map(s => s.company);
}
// "브랜드명_회사명" 레이블 → {company, brand} 파싱
function _parseSellerItem(label) {
  for (const s of SELLER_DATA) {
    if (s.brands && s.brands.length > 0) {
      for (const b of s.brands) {
        const bName = b.name || b;
        if (`${bName}_${s.company}` === label) return { company: s.company, brand: bName };
      }
    }
  }
  return { company: label, brand: null };
}

// ── 콤보박스 설정 ──
function _comboConfig(name) {
  return {
    seller: {
      textId:'r_seller_text', hiddenId:'r_seller', listId:'combo-seller-list',
      getItems: () => _getSellerItems(),
      onSelect: () => {
        const company = document.getElementById('r_seller_text').value;
        document.getElementById('r_seller').value = company;
        document.getElementById('r_content_text').value = '';
        document.getElementById('r_content').value = '';
        document.getElementById('r_cat').value = '';
        autoSellerReg();
        autoNameReg();
      },
      getLabelFromHidden: (company) => company,
      addLabel:'+ 신규 매출처 추가',
      onAddNew: () => { comboCloseAll(); openSellerModalForCombo(null,'seller'); },
    },
    content: {
      textId:'r_content_text', hiddenId:'r_content', listId:'combo-content-list',
      getItems: () => {
        const sellerName = document.getElementById('r_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        return s ? (s.brands || []).map(b => b.name || b) : [];
      },
      onSelect: () => {
        const sellerName = document.getElementById('r_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        const contentVal = document.getElementById('r_content').value;
        if (s && s.brands) {
          const brand = s.brands.find(b => (b.name || b) === contentVal);
          if (brand && brand.cat) document.getElementById('r_cat').value = brand.cat;
        }
        autoNameReg();
      },
      addLabel:'+ 브랜드 추가',
      onAddNew: () => {
        if (!document.getElementById('r_seller')?.value) { toast('⚠ 광고주/대행사를 먼저 선택해주세요','warn'); return; }
        comboCloseAll(); openBrandAddModal('r');
      },
    },
    media: {
      textId:'r_media_text', hiddenId:'r_media', listId:'combo-media-list',
      getItems: () => MEDIA_DATA.filter(m => m.type === '매체사' && m.active !== false).map(m => m.company),
      onSelect: () => { autoNameReg(); autoCommReg(); },
      addLabel:'+ 신규 매체사 추가',
      onAddNew: () => { comboCloseAll(); openMediaModalForCombo('매체사','media'); },
    },
    pm_linked: {
      textId:'pm_linked_text', hiddenId:'pm_linked', listId:'combo-pm_linked-list',
      getItems: () => DATA.map(c => {
        const dateStr = c.date ? c.date.split(' ')[0] : '';
        return _cName(c) + '_' + dateStr + ' (' + c.id + ')';
      }),
      onSelect: () => {
        const text = document.getElementById('pm_linked_text').value;
        const match = text.match(/\(([^)]+)\)$/);
        if (match) document.getElementById('pm_linked').value = match[1];
      },
      getLabelFromHidden: (id) => {
        const c = DATA.find(x => x.id === id);
        if (!c) return id;
        const dateStr = c.date ? c.date.split(' ')[0] : '';
        return _cName(c) + '_' + dateStr + ' (' + c.id + ')';
      },
      addLabel: null,
      onAddNew: () => {},
    },
    pm_seller: {
      textId:'pm_seller_text', hiddenId:'pm_seller', listId:'combo-pm_seller-list',
      getItems: () => _getSellerItems(),
      onSelect: () => {
        const company = document.getElementById('pm_seller_text').value;
        document.getElementById('pm_seller').value = company;
        document.getElementById('pm_content_text').value = '';
        document.getElementById('pm_content').value = '';
        document.getElementById('pm-cat').value = '';
      },
      getLabelFromHidden: (company) => company,
      addLabel:'+ 신규 매출처 추가',
      onAddNew: () => { comboCloseAll(); openSellerModalForCombo(null,'pm_seller'); },
    },
    pm_content: {
      textId:'pm_content_text', hiddenId:'pm_content', listId:'combo-pm_content-list',
      getItems: () => {
        const sellerName = document.getElementById('pm_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        return s ? (s.brands || []).map(b => b.name || b) : [];
      },
      onSelect: () => {
        const sellerName = document.getElementById('pm_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        const contentVal = document.getElementById('pm_content').value;
        if (s && s.brands) {
          const brand = s.brands.find(b => (b.name || b) === contentVal);
          if (brand && brand.cat) document.getElementById('pm-cat').value = brand.cat;
        }
      },
      addLabel:'+ 브랜드 추가',
      onAddNew: () => {
        if (!document.getElementById('pm_seller')?.value) { toast('⚠ 광고주/대행사를 먼저 선택해주세요','warn'); return; }
        comboCloseAll(); openBrandAddModal('pm');
      },
    },
    pm_media: {
      textId:'pm_media_text', hiddenId:'pm_media', listId:'combo-pm_media-list',
      getItems: () => MEDIA_DATA.filter(m => m.type === '매체사' && m.active !== false).map(m => m.company),
      onSelect: () => { _calcPipeAmt(); },
      addLabel:'+ 신규 매체사 추가',
      onAddNew: () => { comboCloseAll(); openMediaModalForCombo('매체사','pm_media'); },
    },
    e_seller: {
      textId:'e_seller_text', hiddenId:'e_seller', listId:'combo-e_seller-list',
      getItems: () => _getSellerItems(),
      onSelect: () => {
        const company = document.getElementById('e_seller_text').value;
        document.getElementById('e_seller').value = company;
        document.getElementById('e_content_text').value = '';
        document.getElementById('e_content').value = '';
        document.getElementById('e_cat').value = '';
        autoSellerEdit();
        autoNameEdit();
      },
      getLabelFromHidden: (company) => company,
      addLabel:'+ 신규 매출처 추가',
      onAddNew: () => { comboCloseAll(); openSellerModalForCombo(null,'e_seller'); },
    },
    e_content: {
      textId:'e_content_text', hiddenId:'e_content', listId:'combo-e_content-list',
      getItems: () => {
        const sellerName = document.getElementById('e_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        return s ? (s.brands || []).map(b => b.name || b) : [];
      },
      onSelect: () => {
        const sellerName = document.getElementById('e_seller')?.value;
        const s = SELLER_DATA.find(x => x.company === sellerName);
        const contentVal = document.getElementById('e_content').value;
        if (s && s.brands) {
          const brand = s.brands.find(b => (b.name || b) === contentVal);
          if (brand && brand.cat) document.getElementById('e_cat').value = brand.cat;
        }
        autoNameEdit();
      },
      addLabel:'+ 브랜드 추가',
      onAddNew: () => {
        if (!document.getElementById('e_seller')?.value) { toast('⚠ 광고주/대행사를 먼저 선택해주세요','warn'); return; }
        comboCloseAll(); openBrandAddModal('e');
      },
    },
    e_media: {
      textId:'e_media_text', hiddenId:'e_media', listId:'combo-e_media-list',
      getItems: () => MEDIA_DATA.filter(m => m.type === '매체사' && m.active !== false).map(m => m.company),
      onSelect: () => { autoNameEdit(); autoCommEdit(); },
      addLabel:'+ 신규 매체사 추가',
      onAddNew: () => { comboCloseAll(); openMediaModalForCombo('매체사','e_media'); },
    },
  }[name];
}

function comboCloseAll() {
  ['seller','content','media','pm_linked','pm_seller','pm_content','pm_media','e_seller','e_content','e_media'].forEach(name => {
    const cfg = _comboConfig(name);
    const el = document.getElementById(cfg.listId);
    if (el) el.style.display = 'none';
  });
}

// ── 한/영 무관 검색 ──
// 한/영 키를 안 누르고 영문 상태로 친 것(znvkd → 쿠팡)과 초성(ㅋㅍ → 쿠팡)으로도 콤보 목록을 찾게 한다.
// 비교는 음절이 아니라 "키 입력 단위 자모"로 한다 — 그래야 입력 도중(znv → 쿺)에도 쿠팡이 계속 걸리고,
// 한글로 치는 중 조합 상태(쿺)가 잠깐 들어와도 목록이 끊기지 않는다.
const _KO_KEY = { q:'ㅂ',w:'ㅈ',e:'ㄷ',r:'ㄱ',t:'ㅅ',y:'ㅛ',u:'ㅕ',i:'ㅑ',o:'ㅐ',p:'ㅔ',a:'ㅁ',s:'ㄴ',d:'ㅇ',f:'ㄹ',g:'ㅎ',h:'ㅗ',j:'ㅓ',k:'ㅏ',l:'ㅣ',
  z:'ㅋ',x:'ㅌ',c:'ㅊ',v:'ㅍ',b:'ㅠ',n:'ㅜ',m:'ㅡ',Q:'ㅃ',W:'ㅉ',E:'ㄸ',R:'ㄲ',T:'ㅆ',O:'ㅒ',P:'ㅖ' };
const _KO_CHO  = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const _KO_JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅗㅏ','ㅗㅐ','ㅗㅣ','ㅛ','ㅜ','ㅜㅓ','ㅜㅔ','ㅜㅣ','ㅠ','ㅡ','ㅡㅣ','ㅣ'];
const _KO_JONG = ['','ㄱ','ㄲ','ㄱㅅ','ㄴ','ㄴㅈ','ㄴㅎ','ㄷ','ㄹ','ㄹㄱ','ㄹㅁ','ㄹㅂ','ㄹㅅ','ㄹㅌ','ㄹㅍ','ㄹㅎ','ㅁ','ㅂ','ㅂㅅ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
// 겹모음·겹받침 낱자(ㅘ, ㄳ 등)를 직접 친 경우도 키 단위로 편다
const _KO_COMPAT_SPLIT = { 'ㅘ':'ㅗㅏ','ㅙ':'ㅗㅐ','ㅚ':'ㅗㅣ','ㅝ':'ㅜㅓ','ㅞ':'ㅜㅔ','ㅟ':'ㅜㅣ','ㅢ':'ㅡㅣ',
  'ㄳ':'ㄱㅅ','ㄵ':'ㄴㅈ','ㄶ':'ㄴㅎ','ㄺ':'ㄹㄱ','ㄻ':'ㄹㅁ','ㄼ':'ㄹㅂ','ㄽ':'ㄹㅅ','ㄾ':'ㄹㅌ','ㄿ':'ㄹㅍ','ㅀ':'ㄹㅎ','ㅄ':'ㅂㅅ' };
const _koJamoCache = new Map();

// 문자열 → { seq: 키 단위 자모열, starts: 음절 첫 자음 위치 Set, cho: 초성열 }. 한글 외 문자는 소문자로 그대로 둔다.
function _koJamo(text) {
  let hit = _koJamoCache.get(text);
  if (hit) return hit;
  let seq = '', cho = '';
  const starts = new Set();
  for (const ch of String(text || '')) {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code >= 0 && code < 11172) {
      starts.add(seq.length);
      const c = _KO_CHO[Math.floor(code / 588)];
      seq += c + _KO_JUNG[Math.floor((code % 588) / 28)] + _KO_JONG[code % 28];
      cho += c;
    } else {
      seq += _KO_COMPAT_SPLIT[ch] || ch.toLowerCase();
      cho += ch.toLowerCase();
    }
  }
  hit = { seq, starts, cho };
  if (_koJamoCache.size > 5000) _koJamoCache.clear();
  _koJamoCache.set(text, hit);
  return hit;
}

// 검색어 → 키 단위 자모열. 영문은 두벌식 자판 위치로 자모로 바꾼다(대문자는 쌍자음·ㅒㅖ, 나머지 대문자는 소문자 키로).
function _koQueryJamo(raw) {
  let out = '';
  for (const ch of raw) {
    if (/[a-zA-Z]/.test(ch)) out += _KO_KEY[ch] || _KO_KEY[ch.toLowerCase()];
    else out += _koJamo(ch).seq;
  }
  return out;
}

// text가 검색어 raw에 걸리는지. 0 = 그대로 포함(일반 검색), 1 = 한/영 변환·초성·조합중 매칭(이름 맨 앞부터),
// 2 = 같은 매칭이지만 이름 중간부터, -1 = 불일치.
// 변환 매칭은 음절 첫 자음 위치에서 시작할 때만 인정한다 — 안 그러면 'kt'(ㅏㅅ)가 '다솜'에 걸리는 식의 잡음이 생긴다.
function _koMatch(text, raw) {
  const q = String(raw || '').trim();
  if (!q) return 0;
  const t = String(text || '');
  if (t.toLowerCase().includes(q.toLowerCase())) return 0;
  const tj = _koJamo(t);
  if (/^[ㄱ-ㅎ]+$/.test(q)) {
    const at = tj.cho.indexOf(q);
    if (at >= 0) return at === 0 ? 1 : 2;
  }
  const qj = _koQueryJamo(q);
  if (!qj || !/[ㄱ-ㅎ]/.test(qj[0])) return -1;
  let best = -1;
  for (const s of tj.starts) if (tj.seq.startsWith(qj, s)) { if (s === 0) return 1; best = 2; }
  return best;
}

// 목록 필터 — 일반 검색으로 걸린 항목 → 변환 매칭(이름 맨 앞부터) → 변환 매칭(중간)·추가 조건 순으로 둔다.
// matchFn(it, raw)은 항목 이름 외 다른 문자열(브랜드명 등)로도 찾게 할 때 쓰는 추가 조건.
function _koFilter(items, raw, matchFn) {
  if (!String(raw || '').trim()) return items;
  const exact = [], head = [], rest = [];
  items.forEach(it => {
    const r = _koMatch(it, raw);
    if (r === 0) exact.push(it);
    else if (r === 1) head.push(it);
    else if (r === 2 || (matchFn && matchFn(it, raw))) rest.push(it);
  });
  return [...exact, ...head, ...rest];
}

function comboRender(name) {
  comboCloseAll();
  const cfg = _comboConfig(name);
  delete _comboNavIdx[cfg.listId];
  const q = (document.getElementById(cfg.textId).value || '').trim();
  const items = cfg.getItems();
  const filtered = _koFilter(items, q);
  const listEl = document.getElementById(cfg.listId);

  // innerHTML 대신 DOM 직접 생성 → 인라인 이벤트 핸들러의 따옴표 충돌 방지
  listEl.innerHTML = '';
  if (filtered.length) {
    filtered.forEach(val => {
      const div = document.createElement('div');
      div.className = 'combo-item';
      div.textContent = val;
      div.addEventListener('mousedown', e => { e.preventDefault(); comboSelect(name, val); });
      listEl.appendChild(div);
    });
  } else {
    const empty = document.createElement('div');
    empty.className = 'combo-empty';
    empty.textContent = '검색 결과 없음';
    listEl.appendChild(empty);
  }
  if (cfg.addLabel) {
    const addDiv = document.createElement('div');
    addDiv.className = 'combo-add';
    addDiv.textContent = cfg.addLabel;
    addDiv.addEventListener('mousedown', e => { e.preventDefault(); comboAddNew(name); });
    listEl.insertBefore(addDiv, listEl.firstChild);
  }

  listEl.style.display = 'block';
}

function comboSelect(name, val) {
  const cfg = _comboConfig(name);
  document.getElementById(cfg.textId).value = val;
  document.getElementById(cfg.hiddenId).value = val;
  document.getElementById(cfg.listId).style.display = 'none';
  cfg.onSelect();
}

function comboClose(name) {
  setTimeout(() => {
    const cfg = _comboConfig(name);
    const listEl = document.getElementById(cfg.listId);
    if (listEl) listEl.style.display = 'none';
    const textEl = document.getElementById(cfg.textId);
    const hiddenEl = document.getElementById(cfg.hiddenId);
    if (textEl && hiddenEl) textEl.value = cfg.getLabelFromHidden ? cfg.getLabelFromHidden(hiddenEl.value) : hiddenEl.value;
  }, 150);
}

function comboAddNew(name) {
  const cfg = _comboConfig(name);
  const typed = (document.getElementById(cfg.textId)?.value || '').trim();
  // 입력한 이름이 이미 등록된 항목과 정확히 같으면, 신규 등록 화면을 띄우는 대신 그 항목을 그대로
  // 선택한다 — 안 그러면 신규 등록 화면에서 실수로 저장할 경우 기존 데이터(브랜드 목록 등)가
  // Firestore에서 같은 이름으로 덮어써져 사라진다(2026-09-21, 실사고 직전까지 갔던 문제 방지).
  if (typed && cfg.getItems().includes(typed)) { comboSelect(name, typed); return; }
  cfg.onAddNew();
}

// 검색 콤보 리스트 공통 키보드 네비게이션(방향키로 하이라이트 이동, Tab/Enter로 하이라이트 항목 선택).
// projectlog.js의 _plComboKeyNav와 같은 패턴 — 항목의 기존 mousedown 핸들러를 그대로 재사용해서
// 리스트마다 선택 로직을 새로 안 짜도 되게 한다. 리스트가 안 열려있거나 처리 안 하는 키면 false를
// 반환 — 호출부가 원래 동작(폼 제출 등)을 계속하게 한다.
let _comboNavIdx = {};
function _comboKeyNav(event, listId) {
  const list = document.getElementById(listId);
  if (!list || list.style.display !== 'block') return false;
  // .combo-add("+ 신규 추가" 등)도 같이 순회 대상에 넣어서 방향키/Tab/Enter로 고를 수 있게 한다.
  const items = [...list.querySelectorAll('.combo-item, .combo-add')];
  if (!items.length) return false;
  if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) return false;
  if (event.key === 'Escape') { list.style.display = 'none'; delete _comboNavIdx[listId]; event.preventDefault(); return true; }
  let idx = _comboNavIdx[listId] ?? -1;
  if (event.key === 'Enter' || event.key === 'Tab') {
    items[idx < 0 ? 0 : idx].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    event.preventDefault();
    return true;
  }
  idx = event.key === 'ArrowDown' ? Math.min(idx + 1, items.length - 1) : Math.max(idx - 1, 0);
  _comboNavIdx[listId] = idx;
  items.forEach((el, i) => el.classList.toggle('pl-combo-active', i === idx));
  items[idx].scrollIntoView({ block: 'nearest' });
  event.preventDefault();
  return true;
}

// ══════════════════════════════════════════
// 필터 콤보박스 (광고주/대행사·매체사 필터를 텍스트 검색형으로) — 등록폼 콤보와 별도 엔진
// 필터 바가 overflow-x:auto라 절대배치 드롭다운이 잘리므로, 화면 좌표 기준 고정배치로 표시
// ══════════════════════════════════════════
function _fAdvItems() {
  const { bonbu, team } = _parseOrgFilter(document.getElementById('fOrg')?.value || '');
  const mgr = document.getElementById('fMgr')?.value || '';
  if (bonbu || team || mgr) {
    return [...new Set(
      DATA.filter(c => {
        if (mgr && c.ops !== mgr) return false;
        if (bonbu || team) {
          const u = USERS.find(u => u.name === c.ops);
          if (bonbu && (!u || u.bonbu !== bonbu)) return false;
          if (team  && (!u || u.dept  !== team))  return false;
        }
        return true;
      }).map(c => c.seller || c.adv || '').filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, 'ko'));
  }
  return SELLER_DATA.map(s => s.company);
}

function _stlAdvItems() {
  const { bonbu, team } = _parseOrgFilter(document.getElementById('stl-fOrg')?.value || '');
  const ops = document.getElementById('stl-fOps')?.value || '';
  if (bonbu || team || ops) {
    return [...new Set(
      DATA.filter(c => {
        if (ops && c.ops !== ops) return false;
        if (bonbu || team) {
          const u = USERS.find(u => u.name === c.ops);
          if (bonbu && (!u || u.bonbu !== bonbu)) return false;
          if (team  && (!u || u.dept  !== team))  return false;
        }
        return true;
      }).map(c => c.seller || c.adv || '').filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, 'ko'));
  }
  return [...new Set(DATA.map(c => c.seller || c.adv || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
}

function _calCompanyItems() {
  return [...new Set(DATA.map(c => _cCompany(c)).filter(Boolean))].sort();
}

function _fcConfig(name) {
  return {
    // 회사명뿐 아니라 그 회사의 브랜드명으로도 찾을 수 있게 — 브랜드는 기억나는데 광고주/대행사
    // 회사명이 기억 안 날 때를 위함. 매칭되면 그 회사(브랜드가 아니라)가 목록에 뜨고, 골라도
    // 지금처럼 회사 단위로 필터링된다(브랜드 단위 필터는 아님).
    fAdv:   { textId:'fAdv_text',   hiddenId:'fAdv',   listId:'combo-fAdv-list',   getItems:_fAdvItems, onSelect:() => applyFilter(),
      matchFn: (company, q) => {
        const s = SELLER_DATA.find(s => s.company === company);
        return !!(s && (s.brands || []).some(b => _koMatch(String(b.name || b || ''), q) >= 0));
      } },
    // 매체명뿐 아니라 그 매체로 캠페인을 진행했던 매출처(광고주/대행사) 이름으로도 찾을 수 있게 —
    // 매체명은 기억 안 나는데 어느 매출처 캠페인이었는지는 기억날 때를 위함.
    fMedia: { textId:'fMedia_text', hiddenId:'fMedia', listId:'combo-fMedia-list', getItems:() => MEDIA_DATA.map(m => m.company), onSelect:() => applyFilter(),
      matchFn: (media, q) => DATA.some(c => c.media === media && _koMatch(c.seller || c.adv || '', q) >= 0) },
    'stl-fAdv':   { textId:'stl-fAdv_text',   hiddenId:'stl-fAdv',   listId:'combo-stl-fAdv-list',   getItems:_stlAdvItems, onSelect:() => renderSettlement() },
    'stl-fMedia': { textId:'stl-fMedia_text', hiddenId:'stl-fMedia', listId:'combo-stl-fMedia-list', getItems:() => MEDIA_DATA.map(m => m.company), onSelect:() => renderSettlement() },
    calFilterMedia:   { textId:'calFilterMedia_text',   hiddenId:'calFilterMedia',   listId:'combo-calFilterMedia-list',   getItems:() => MEDIA_DATA.map(m => m.company), onSelect:() => renderCalendar() },
    // 광고주/대행사 + 브랜드를 한 목록에 담은 통합 콤보 — 둘 중 뭘 쳐도 리스트에서 찾아 고를 수 있음
    calFilterCBQ:     { textId:'calFilterCBQ_text',     hiddenId:'calFilterCBQ',     listId:'combo-calFilterCBQ-list',     getItems:_calCBItems, onSelect:() => renderCalendar() },
  }[name];
}
// 캘린더 통합 콤보 후보 — 광고주/대행사 회사명 + 브랜드명을 한 목록에
function _calCBItems() {
  const set = new Set();
  DATA.forEach(c => { const co = _cCompany(c); if (co) set.add(co); if (c.content) set.add(c.content); });
  return [...set].sort((a, b) => a.localeCompare(b, 'ko'));
}
// 선택된 값(회사명 또는 브랜드명)으로 캠페인 매칭 — 어느 쪽이든 정확히 일치하면 통과
function _calCBMatch(c, val) {
  return (_cCompany(c) || '') === val || (c.content || '') === val;
}

const FC_NAMES = ['fAdv','fMedia','stl-fAdv','stl-fMedia','calFilterMedia','calFilterCBQ'];
const FC_ALL_LABEL = '전체';

function fcCloseAll() {
  FC_NAMES.forEach(name => {
    const el = document.getElementById(_fcConfig(name).listId);
    if (el) el.style.display = 'none';
  });
}
// 드롭다운 목록 자체를 스크롤하는 건 무시 — 필터바/페이지 스크롤일 때만 닫음
window.addEventListener('scroll', e => {
  if (e.target instanceof Element && e.target.closest('.combo-list')) return;
  fcCloseAll();
}, true);

function fcOpen(name) {
  // 포커스 시엔 이전 선택값으로 좁혀진 목록 대신 항상 전체 목록부터 보여줌
  const textEl = document.getElementById(_fcConfig(name).textId);
  if (textEl) textEl.select();
  _fcRenderList(name, '');
}

function fcRender(name) {
  const textEl = document.getElementById(_fcConfig(name).textId);
  const q = (textEl?.value || '').trim();
  _fcRenderList(name, q);
}

function _fcRenderList(name, q) {
  fcCloseAll();
  const cfg = _fcConfig(name);
  const textEl = document.getElementById(cfg.textId);
  const listEl = document.getElementById(cfg.listId);
  if (!textEl || !listEl) return;
  delete _comboNavIdx[cfg.listId];
  const items = cfg.getItems();
  const filtered = _koFilter(items, q, cfg.matchFn);

  listEl.innerHTML = '';
  const allDiv = document.createElement('div');
  allDiv.className = 'combo-item combo-all';
  allDiv.textContent = FC_ALL_LABEL;
  allDiv.addEventListener('mousedown', e => { e.preventDefault(); fcSelect(name, ''); });
  listEl.appendChild(allDiv);

  if (filtered.length) {
    filtered.forEach(val => {
      const div = document.createElement('div');
      div.className = 'combo-item';
      div.textContent = val;
      div.addEventListener('mousedown', e => { e.preventDefault(); fcSelect(name, val); });
      listEl.appendChild(div);
    });
  } else {
    const empty = document.createElement('div');
    empty.className = 'combo-empty';
    empty.textContent = '검색 결과 없음';
    listEl.appendChild(empty);
  }

  // 필터 바(.filter-bar)가 overflow-x:auto라 절대배치는 잘리므로 화면 좌표 기준 고정배치
  const rect = textEl.getBoundingClientRect();
  listEl.style.position = 'fixed';
  listEl.style.top   = (rect.bottom + 3) + 'px';
  listEl.style.left  = rect.left + 'px';
  listEl.style.width = rect.width + 'px';
  listEl.style.right = 'auto';
  listEl.style.display = 'block';
}

function fcSelect(name, val) {
  const cfg = _fcConfig(name);
  document.getElementById(cfg.textId).value = val;
  document.getElementById(cfg.hiddenId).value = val;
  document.getElementById(cfg.listId).style.display = 'none';
  cfg.onSelect();
}

function fcClose(name) {
  setTimeout(() => {
    const cfg = _fcConfig(name);
    const listEl = document.getElementById(cfg.listId);
    if (listEl) listEl.style.display = 'none';
    const textEl = document.getElementById(cfg.textId);
    const hiddenEl = document.getElementById(cfg.hiddenId);
    if (textEl && hiddenEl) textEl.value = hiddenEl.value;
  }, 150);
}

/** 입력창 옆 ✕ 버튼 — 드롭다운 열 필요 없이 바로 전체로 초기화 */
function fcClearFilter(name) {
  _fcClear(name);
  _fcConfig(name).onSelect();
  document.getElementById(_fcConfig(name).textId)?.focus();
  fcOpen(name);
}

// 콤보가 아닌 일반 자유텍스트 검색창의 x(clear) 버튼 공통 처리 — 값 비우고 그 화면의 렌더 함수를 다시 호출
function _clearSearchInput(id, renderFn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = '';
  el.focus();
  if (typeof renderFn === 'function') renderFn();
}

/** 필터 콤보 값+표시텍스트 동시 초기화 (populate/reset 함수 공용) */
function _fcClear(name) {
  const cfg = _fcConfig(name);
  const h = document.getElementById(cfg.hiddenId); if (h) h.value = '';
  const t = document.getElementById(cfg.textId);   if (t) t.value = '';
}

function openAdvRegModal(comboName) {
  pendingAdvCombo = comboName || 'adv';
  document.getElementById('adv-reg-input').value = '';
  openModal('modalAdvReg');
}

function saveAdvReg() {
  const name = document.getElementById('adv-reg-input').value.trim();
  if (!name) { toast('⚠ 광고주명을 입력해주세요','warn'); return; }
  if (!SELLER_DATA.find(s => s.company === name && s.type === '광고주')) {
    SELLER_DATA.push({type:'광고주', company:name, agrate:0, brands:[]});
  }
  closeModal('modalAdvReg');
  comboSelect(pendingAdvCombo || 'adv', name);
  pendingAdvCombo = null;
  toast('✓ 광고주가 추가되었습니다','ok');
}

function openMediaModalForCombo(type, comboName) {
  openMediaModal(null);
  mediaPendingCombo = comboName;
  document.getElementById('med-type').value = type;
}

function closeMediaModal() {
  mediaPendingCombo = null;
  closeModal('modalMedia');
}

function medTypeChange() {}

// 매체별 기본 수수료율 (MEDIA_DATA에서 동적으로 조회)
function _mediaComm(mediaName) {
  const m = MEDIA_DATA.find(m => m.company === mediaName);
  return m ? m.c1Adj : 0;
}

function autoCommReg() {
  const media = document.getElementById('r_media').value;
  const m = MEDIA_DATA.find(x => x.company === media);
  if (media && m) {
    const comm = m.c1Adj !== '' && m.c1Adj != null ? m.c1Adj : (m.c1Base !== '' && m.c1Base != null ? m.c1Base : null);
    if (m.unit != null && m.unit !== '') document.getElementById('r_sellUnit').value = m.unit;
    if (comm != null) document.getElementById('r_comm').value = comm;
  }
  calcReg();
}

function autoCommEdit() {
  const media = document.getElementById('e_media').value;
  const m = MEDIA_DATA.find(x => x.company === media);
  if (media && m) {
    const comm = m.c1Adj !== '' && m.c1Adj != null ? m.c1Adj : (m.c1Base !== '' && m.c1Base != null ? m.c1Base : null);
    if (m.unit != null && m.unit !== '' && !document.getElementById('e_sellUnit').value) document.getElementById('e_sellUnit').value = m.unit;
    if (comm != null && !document.getElementById('e_comm').value) document.getElementById('e_comm').value = comm;
  }
  calcEdit();
}

// 매출처 선택 시 그 매출처(대행사·랩사)의 대행료율을 상품별 대행% 칸에 채운다.
// 2026-10-19: DA·IPTV·CPA도 채우도록 확장, 랩사 포함. 매출처에 대행료율이 없으면 칸을 비우지 않고 그대로 둔다 —
// 예전엔 비워서, 광고주 직거래+분양대행 수수료처럼 대행%를 먼저 넣고 매출처를 고르면 입력값이 지워졌다.
function _autoSellerAgrate(prefix) {
  const prod = document.getElementById(prefix + '_product')?.value;
  const isDA = ['DA','IPTV'].includes(prod), isCPA = prod === 'CPA';
  const id = isDA ? prefix + '_da_agrate' : isCPA ? prefix + '_cpa_agrate' : prefix + '_agrate';
  const sellerName = document.getElementById(prefix + '_seller').value;
  const s = SELLER_DATA.find(x => x.company === sellerName && (x.type === '대행사' || x.type === '랩사'));
  const el = document.getElementById(id);
  if (el && s && s.agrate) el.value = s.agrate;
  if (prefix === 'r') { isDA ? calcDA() : isCPA ? calcCPA() : calcReg(); }
  else                { isDA ? calcDAEdit() : isCPA ? calcCPAEdit() : calcEdit(); }
}
function autoSellerReg()  { _autoSellerAgrate('r'); }
function autoSellerEdit() { _autoSellerAgrate('e'); }

let _daImagesBase64     = [];  // 등록폼
let _daEditImagesBase64 = [];  // 수정폼

// ── 공통: 이미지 리사이즈 후 콜백 ──
function _daResizeAndAdd(file, arr, renderFn) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const MAX = 900;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width  = Math.round(img.width  * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      arr.push(canvas.toDataURL('image/jpeg', 0.82));
      renderFn();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

// ── 공통: 프리뷰 그리드 렌더 ──
function _daRenderGrid(gridId, arr) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  grid.innerHTML = '';
  arr.forEach((b64, i) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;display:inline-block;';
    const img = document.createElement('img');
    img.src = b64;
    img.style.cssText = 'width:200px;height:auto;border-radius:6px;border:1px solid var(--border);display:block;';
    const btn = document.createElement('button');
    btn.textContent = '✕';
    btn.style.cssText = 'position:absolute;top:4px;right:4px;background:rgba(0,0,0,.55);color:#fff;border:none;border-radius:50%;width:22px;height:22px;font-size:12px;cursor:pointer;line-height:1;';
    btn.onclick = () => { arr.splice(i, 1); _daRenderGrid(gridId, arr); };
    wrap.appendChild(img); wrap.appendChild(btn);
    grid.appendChild(wrap);
  });
}

// ── 등록폼 ──
function daOnDrop(e) {
  e.preventDefault();
  const dz = document.getElementById('r_da_dropzone');
  if (dz) { dz.style.borderColor = 'var(--border)'; dz.style.background = 'var(--surface2)'; }
  Array.from(e.dataTransfer.files).forEach(f => _daResizeAndAdd(f, _daImagesBase64, () => _daRenderGrid('r_da_preview_grid', _daImagesBase64)));
}
function daFilesSelected(files) {
  Array.from(files).forEach(f => _daResizeAndAdd(f, _daImagesBase64, () => _daRenderGrid('r_da_preview_grid', _daImagesBase64)));
  document.getElementById('r_da_file').value = '';
}

// ── 수정폼 ──
function daEditOnDrop(e) {
  e.preventDefault();
  const dz = document.getElementById('e_da_dropzone');
  if (dz) { dz.style.borderColor = 'var(--border)'; dz.style.background = 'var(--surface2)'; }
  Array.from(e.dataTransfer.files).forEach(f => _daResizeAndAdd(f, _daEditImagesBase64, () => _daRenderGrid('e_da_preview_grid', _daEditImagesBase64)));
}
function daEditFilesSelected(files) {
  Array.from(files).forEach(f => _daResizeAndAdd(f, _daEditImagesBase64, () => _daRenderGrid('e_da_preview_grid', _daEditImagesBase64)));
  document.getElementById('e_da_file').value = '';
}

function onEditProductChange() {
  const prod  = document.getElementById('e_product').value;
  const isDA  = ['DA','IPTV'].includes(prod);
  const isPC  = prod === '퍼미션콜';
  const isCPA = prod === 'CPA';
  const isCPS = prod === 'CPS';
  const useMonthPicker = isDA || isPC || isCPA;

  document.getElementById('e_cps_exec_wrap').style.display  = isCPS ? '' : 'none';
  document.getElementById('e_cps_stl_wrap').style.display   = isCPS ? '' : 'none';
  document.getElementById('e_date_normal').style.display    = isCPS ? 'none' : (useMonthPicker ? 'none' : '');
  document.getElementById('e_date_da').style.display        = isCPS ? 'none' : (useMonthPicker ? '' : 'none');
  document.getElementById('e_card_qty').style.display       = (isDA || isPC || isCPA || isCPS) ? 'none' : '';
  document.getElementById('e_card_da_adcost').style.display = isDA  ? '' : 'none';

  const eMsgSec   = document.getElementById('e_msg_section');
  const eDaImgSec = document.getElementById('e_da_img_section');
  const eCardPC   = document.getElementById('e_card_pc');
  const eCardCPA  = document.getElementById('e_card_cpa');
  const eCardCPS  = document.getElementById('e_card_cps');
  if (eMsgSec)   eMsgSec.style.display   = (isDA || isPC || isCPA || isCPS) ? 'none' : '';
  if (eDaImgSec) eDaImgSec.style.display = isDA  ? '' : 'none';
  if (eCardPC)   eCardPC.style.display   = isPC  ? '' : 'none';
  if (eCardCPA)  eCardCPA.style.display  = isCPA ? '' : 'none';
  if (eCardCPS)  eCardCPS.style.display  = isCPS ? '' : 'none';
  const ePerfCardProd = document.getElementById('e_card_perf');
  if (ePerfCardProd) {
    ePerfCardProd.style.display = (isPC || isCPS) ? 'none' : '';
    const epN = document.getElementById('ep_normal');
    const epD = document.getElementById('ep_da');
    if (epN) epN.style.display = isDA ? 'none' : '';
    if (epD) epD.style.display = isDA ? '' : 'none';
  }

  // 월 피커 기본값 세팅
  if (useMonthPicker) {
    const now = new Date();
    const yr  = String(now.getFullYear());
    const mo  = String(now.getMonth() + 1).padStart(2, '0');
    document.getElementById('e_da_year').value  = yr;
    document.getElementById('e_da_month').value = mo;
    if (isDA || isCPA) {
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      document.getElementById('e_da_day').value    = '01';
      document.getElementById('e_da_eyear').value  = yr;
      document.getElementById('e_da_emonth').value = mo;
      document.getElementById('e_da_eday').value   = String(lastDay).padStart(2, '0');
    }
  }
  if (isCPS) _populateCpsMonthSelects('e');
  // 정산월: 상품을 바꾸면 종료월 기준으로 다시 채움
  const eStlWrap = document.getElementById('e_da_stl_wrap');
  if (eStlWrap) { eStlWrap.style.display = (isDA || isCPA) ? '' : 'none'; delete eStlWrap.dataset.manual; }
  if (isDA || isCPA) _daSyncStlMonth('e');
}

function onRegProductChange() {
  const prod  = document.getElementById('r_product').value;
  const isDA  = ['DA','IPTV'].includes(prod);
  const isPC  = prod === '퍼미션콜';
  const isCPA = prod === 'CPA';
  const isCPS = prod === 'CPS';
  const useMonthPicker = isDA || isPC || isCPA;
  const dateWrap = document.getElementById('r_date_wrap');
  if (dateWrap) dateWrap.style.display = isCPS ? 'none' : '';
  document.getElementById('r_cps_exec_wrap').style.display = isCPS ? '' : 'none';
  document.getElementById('r_cps_stl_wrap').style.display  = isCPS ? '' : 'none';
  if (!isCPS) {
    document.getElementById('r_date_normal').style.display = useMonthPicker ? 'none' : 'flex';
    document.getElementById('r_date_da').style.display     = useMonthPicker ? 'flex' : 'none';
    if (useMonthPicker) {
      const now = new Date();
      const yr  = String(now.getFullYear());
      const mo  = String(now.getMonth() + 1).padStart(2, '0');
      document.getElementById('r_da_year').value  = yr;
      document.getElementById('r_da_month').value = mo;
      if (isDA || isCPA) {
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        document.getElementById('r_da_day').value    = '01';
        document.getElementById('r_da_eyear').value  = yr;
        document.getElementById('r_da_emonth').value = mo;
        document.getElementById('r_da_eday').value   = String(lastDay).padStart(2, '0');
      }
    }
  }
  // 정산월: DA·IPTV·CPA만, 종료월 기준으로 채움(직접 고른 값은 상품을 바꾸면 초기화)
  const rStlWrap = document.getElementById('r_da_stl_wrap');
  if (rStlWrap) { rStlWrap.style.display = (isDA || isCPA) ? '' : 'none'; delete rStlWrap.dataset.manual; }
  if (isDA || isCPA) _daSyncStlMonth('r');
  document.getElementById('r_qty_normal').style.display  = (isDA || isPC || isCPA || isCPS) ? 'none' : '';
  document.getElementById('r_qty_da').style.display      = isDA  ? '' : 'none';
  document.getElementById('r_qty_cpa').style.display     = isCPA ? '' : 'none';
  document.getElementById('r_qty_cps').style.display     = isCPS ? '' : 'none';
  document.getElementById('r_pc_section').style.display  = isPC  ? '' : 'none';
  const secQtyLbl = document.getElementById('r_sec_qty_lbl');
  if (secQtyLbl) secQtyLbl.style.display = isPC ? 'none' : '';
  const adpromoWrap = document.getElementById('r_adpromo_wrap');
  if (adpromoWrap) adpromoWrap.style.display = (isPC || isCPS) ? 'none' : '';
  const targetSec = document.getElementById('r_target_section');
  if (targetSec) targetSec.style.display = (isPC || isCPS) ? 'none' : '';
  const msgSec = document.getElementById('r_msg_section');
  const imgSec = document.getElementById('r_da_img_section');
  if (msgSec) msgSec.style.display = (isDA || isPC || isCPA || isCPS) ? 'none' : '';
  if (imgSec) imgSec.style.display = isDA ? '' : 'none';
  if (isCPS) {
    const now = new Date();
    document.getElementById('r_da_year').value  = String(now.getFullYear());
    document.getElementById('r_da_month').value = String(now.getMonth() + 1).padStart(2, '0');
    _populateCpsMonthSelects('r');
    calcCPS();
  }
}


// ══════════════════════════════════════════
// 연도 선택지 공통 규칙 (2026-11-19 사용자 결정): 2025년 ~ (올해+1)년.
// 해가 바뀌면 자동으로 뒤로 늘어난다(2027년이 되면 2025~2028). 예외: KPI 목표 등록/수정(_kiYearOptions)은 2026년부터(별도 결정).
// ⚠️ 저장된 값이 범위 밖(예: 2024년 캠페인·지급내역 수정)이면 그 연도를 선택지에 끼워 넣는다(_setYearSel) —
//    안 그러면 select 값이 빈칸이 되고, 그대로 저장하면 날짜가 '-10-01'처럼 깨진다.
// ══════════════════════════════════════════
const YEAR_OPT_FROM = 2025;
function _yearOptRange(extra) {
  const to = new Date().getFullYear() + 1;
  const ys = new Set();
  for (let y = YEAR_OPT_FROM; y <= to; y++) ys.add(y);
  (extra || []).forEach(y => { if (+y) ys.add(+y); });   // 범위 밖이어도 지금 선택된 값은 유지
  return [...ys].sort((a, b) => a - b);
}
// select의 연도 옵션을 규칙대로 다시 만든다. 값이 ''인 옵션(연도 전체)은 맨 앞에 유지, 현재 값 유지.
// 표시 형식('2026' / '2026년')은 기존 옵션을 따라간다(suffix 지정 시 그것).
function _fillYearSelect(sel, suffix) {
  if (!sel) return;
  const opts = [...sel.options];
  const blank = opts.find(o => o.value === '');
  const sfx = suffix != null ? suffix : (opts.some(o => o.value && /년$/.test(o.textContent)) ? '년' : '');
  const cur = sel.value;
  sel.innerHTML = '';
  if (blank) sel.appendChild(blank);
  _yearOptRange(cur ? [cur] : []).forEach(y => { const o = document.createElement('option'); o.value = String(y); o.textContent = y + sfx; sel.appendChild(o); });
  sel.value = cur;
}
// 연도 select에 값 넣기 — 선택지에 없으면 그 연도를 정렬 위치에 끼워 넣고 선택
function _setYearSel(sel, y) {
  if (!sel || !y) return;
  y = String(y);
  if (![...sel.options].some(o => o.value === y)) {
    const sfx = [...sel.options].some(o => o.value && /년$/.test(o.textContent)) ? '년' : '';
    const o = document.createElement('option'); o.value = y; o.textContent = y + sfx;
    const after = [...sel.options].find(x => x.value && +x.value > +y);
    sel.insertBefore(o, after || null);
  }
  sel.value = y;
}
// index.html의 연도 select들(옵션 비어 있음)을 규칙대로 채운다 — 스크립트는 body 끝에서 로드되므로 요소가 이미 있음.
// 표시 형식은 예전 그대로: 필터는 '2026', 캠페인 날짜(DA·CPA·퍼미션콜)는 '2026년'
['stl-year', 'pay-year', 'tax-year', 'perf-f-year', 'pr-year'].forEach(id => _fillYearSelect(document.getElementById(id), ''));
['e_da_year', 'e_da_eyear', 'r_da_year', 'r_da_eyear'].forEach(id => {
  const el = document.getElementById(id);
  _fillYearSelect(el, '년');
  if (el && !el.value) el.value = String(new Date().getFullYear());   // 예전 HTML 기본 선택(올해)과 같게
});

function _populateCpsMonthSelects(prefix) {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  ['exec', 'stl'].forEach(type => {
    const yEl = document.getElementById(`${prefix}_cps_${type}_year`);
    const mEl = document.getElementById(`${prefix}_cps_${type}_month`);
    if (yEl && !yEl.options.length) {
      _yearOptRange().forEach(y => {
        const o = document.createElement('option'); o.value = String(y); o.textContent = y + '년';
        yEl.appendChild(o);
      });
      yEl.value = String(curY);
    }
    if (mEl && !mEl.options.length) {
      for (let m = 1; m <= 12; m++) {
        const o = document.createElement('option'); o.value = String(m).padStart(2,'0'); o.textContent = m + '월';
        mEl.appendChild(o);
      }
      mEl.value = String(curM).padStart(2,'0');
    }
  });
}

function _getCpsRate(mediaName, sellerName) {
  const m = MEDIA_DATA.find(m => m.company === mediaName);
  if (!m) return 0;
  if (sellerName === '네이버') return m.naverCpsRate || 0;
  if (sellerName === '쿠팡')   return m.cpsRate || 0;
  return 0;
}

function _calcCPSCore(prefix, fromFinalSales = false) {
  const p = prefix;
  const mp = p === 'r' ? 'r' : 'e';
  const finalSales = +document.getElementById(`${p}_cps_final_sales`)?.value || 0;
  const mediaName  = document.getElementById(`${mp}_media`)?.value  || '';
  const sellerName = document.getElementById(`${mp}_seller`)?.value || '';
  const isNaver    = sellerName === '네이버';
  const cpsRate    = _getCpsRate(mediaName, sellerName);

  const tcEl  = document.getElementById(`${p}_cps_total_comm`);
  const mcEl  = document.getElementById(`${p}_cps_media_comm`);
  const bcpEl = document.getElementById(`${p}_cps_bc_profit`);

  // 네이버: finalSales 변경 시 → 수동 플래그 초기화 후 재계산
  // 네이버: 수동 수정된 필드는 dataset.manual='1' 로 보호
  let totalComm, mediaComm, bcProfit;

  if (isNaver && (fromFinalSales || !tcEl?.dataset.manual)) {
    totalComm = finalSales ? Math.round(finalSales * 0.018) : 0;
    if (tcEl) { tcEl.value = totalComm || ''; if (fromFinalSales) delete tcEl.dataset.manual; }
  } else {
    totalComm = +tcEl?.value || 0;
  }

  if (isNaver && (fromFinalSales || !mcEl?.dataset.manual)) {
    mediaComm = finalSales ? Math.round(finalSales * cpsRate / 100) : 0;
    if (mcEl) { mcEl.value = mediaComm || ''; if (fromFinalSales) delete mcEl.dataset.manual; }
  } else {
    mediaComm = +mcEl?.value || 0;
  }

  if (fromFinalSales || !bcpEl?.dataset.manual) {
    bcProfit = totalComm - mediaComm;
    if (bcpEl) { bcpEl.value = bcProfit || ''; if (fromFinalSales) delete bcpEl.dataset.manual; }
  } else {
    bcProfit = +bcpEl?.value || 0;
  }

  // 라벨·힌트 업데이트
  const lblEl = document.getElementById(`${p}_cps_final_sales_lbl`);
  if (lblEl) lblEl.textContent = isNaver ? '유효결제금액' : '최종정산매출';
  const tcHint = document.getElementById(`${p}_cps_total_comm_hint`);
  if (tcHint) tcHint.textContent = isNaver ? '유효결제금액 × 1.8%' : '직접 입력';
  const mcHint = document.getElementById(`${p}_cps_media_comm_hint`);
  if (mcHint) mcHint.textContent = isNaver ? `유효결제금액 × ${cpsRate}%` : '직접 입력';
  const bcHint = document.getElementById(`${p}_cps_bc_rate_hint`);
  if (bcHint) bcHint.textContent = isNaver ? '1.8% − 매체수수료율' : '총수수료 − 매체수수료';

  const commRate1  = finalSales > 0 ? (totalComm / finalSales * 100) : 0;
  const commRate2  = finalSales > 0 ? (mediaComm / finalSales * 100) : 0;
  const bcRateVal  = isNaver ? (1.8 - cpsRate) : (3.4 - cpsRate);
  const profitRate = finalSales > 0 ? (bcProfit  / finalSales * 100) : 0;

  const _set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  _set(`${p}_cps_media_rate`,  cpsRate ? cpsRate + '%' : '');
  _set(`${p}_cps_comm_rate1`,  finalSales > 0 ? commRate1.toFixed(2) + '%' : '');
  _set(`${p}_cps_comm_rate2`,  finalSales > 0 ? commRate2.toFixed(2) + '%' : '');
  _set(`${p}_cps_bc_rate`,     cpsRate ? bcRateVal.toFixed(2) + '%' : '');
  _set(`${p}_cps_profit_rate`, finalSales > 0 ? profitRate.toFixed(2) + '%' : '');
}

function calcCPS(fromFinalSales)     { _calcCPSCore('r', fromFinalSales); }
function calcCPSEdit(fromFinalSales) { _calcCPSCore('e', fromFinalSales); }

function calcPC(prefix) {
  const p = prefix || 'r';
  const g = id => +document.getElementById(p + '_pc_' + id)?.value || 0;
  const set = (id, v) => { const el = document.getElementById(p + '_pc_' + id); if (el) el.value = v; };
  const inflow   = g('inflow');
  const agree    = g('agree');
  const advUnit  = g('adv_unit');
  const ohcCost  = g('ohc_cost');          // 직접 입력
  const dnuCost  = agree * 5500;           // DNU 단가 5,500원 고정
  const adc      = agree * advUnit;
  const profit   = adc - ohcCost - dnuCost;
  const prfRate  = adc > 0 ? (profit / adc * 100) : 0;
  const cvr      = inflow > 0 ? (agree / inflow * 100) : 0;
  set('adc',      adc      ? adc.toLocaleString() + '원' : '');
  set('dnu_cost', dnuCost  ? dnuCost.toLocaleString() + '원' : '');
  set('profit',   profit   ? profit.toLocaleString() + '원' : '');
  set('prf_rate', adc > 0  ? prfRate.toFixed(1) + '%' : '');
  set('cvr',      inflow > 0 ? cvr.toFixed(1) + '%' : '');
}

function calcReg() {
  const s=+document.getElementById('r_sched').value||0, sv=+document.getElementById('r_svc').value||0,
        u=+document.getElementById('r_sellUnit').value||0, d=+document.getElementById('r_disc').value||0,
        c=+document.getElementById('r_comm').value||0, ag=+document.getElementById('r_agrate').value||0;
  const sellBillBase = document.getElementById('r_sellBillBase')?.value || 'actual';
  const buyBillBase  = document.getElementById('r_buyBillBase')?.value  || 'actual';
  const svcApplyAdvR   = document.getElementById('r_svcApplyAdv')?.checked   ?? true;
  const svcApplyMediaR = document.getElementById('r_svcApplyMedia')?.checked ?? false;
  const sellBill = Math.max(0, s - (svcApplyAdvR   ? sv : 0));
  const buyBill  = Math.max(0, s - (svcApplyMediaR ? sv : 0));
  // 정산기준 hint 업데이트
  const rSellHint = document.getElementById('r_sellBillQtyHint');
  if (rSellHint) rSellHint.textContent = s ? `정산수량: ${sellBill.toLocaleString()} 건` : '정산수량: —';
  const rBuyHint = document.getElementById('r_buyBillQtyHint');
  if (rBuyHint) rBuyHint.textContent = s ? `인정수량: ${buyBill.toLocaleString()} 건` : '인정수량: —';
  const eu   = d > 0 ? d : u;
  const buyU = u ? Math.round(u * (1 - c / 100)) : 0;
  const rBuyEl = document.getElementById('r_buyUnit');
  if (rBuyEl && !rBuyEl.dataset.manual) rBuyEl.value = u ? buyU : '';
  const curBuyU = rBuyEl?.dataset.manual ? (+rBuyEl.value || buyU) : buyU;
  const bill = sellBill;
  const adc  = bill * u;
  const real = bill * eu;
  const rAdcEl = document.getElementById('r_adcost');
  if (rAdcEl && !rAdcEl.dataset.manual) rAdcEl.value = adc || '';
  const rAmtEl = document.getElementById('r_amt');
  if (rAmtEl && !rAmtEl.dataset.manual) rAmtEl.value = real || '';
  const curAdc  = rAdcEl?.dataset.manual  ? (+rAdcEl.value  || adc)  : adc;
  const curReal = rAmtEl?.dataset.manual  ? (+rAmtEl.value  || real) : real;
  const buyAmt = curBuyU * buyBill;
  const rBuyAmtEl = document.getElementById('r_buyAmt');
  if (rBuyAmtEl && !rBuyAmtEl.dataset.manual) rBuyAmtEl.value = buyBill ? buyAmt : '';
  const curBuyAmt = rBuyAmtEl?.dataset.manual ? (+rBuyAmtEl.value || buyAmt) : buyAmt;
  const rev  = curReal - curBuyAmt;
  const agf  = curReal * (ag / 100);
  const prf  = rev - agf;
  const rRevEl = document.getElementById('r_rev');
  if (rRevEl && !rRevEl.dataset.manual) rRevEl.value = rev || '';
  const rPrfEl = document.getElementById('r_profit');
  if (rPrfEl && !rPrfEl.dataset.manual) rPrfEl.value = prf || '';
}
function _calcDAByPrefix(p) {
  const g      = id => +document.getElementById(p + id)?.value || 0;
  const getRaw = id => { const el = document.getElementById(p + id); return el ? el.value.trim() : ''; };
  const set    = (id, v) => { const el = document.getElementById(p + id); if (el) el.value = v; };
  const setAuto= (id, v) => { const el = document.getElementById(p + id); if (el && !el.dataset.manual) el.value = v; };
  const isMan  = id => { const el = document.getElementById(p + id); return !!(el?.dataset.manual && getRaw(id) !== ''); };
  const adc  = g('adcost');
  const comm = g('comm');
  const ag   = g('agrate');
  // 매입단가: 사람이 직접 친 값(dataset.manual)만 고정, 아니면 광고비·수수료율 바뀔 때마다 다시 자동계산.
  // 예전엔 "칸이 비어 있을 때만" 자동계산이라, 한 번 채워진 뒤 광고비·수수료율을 고쳐도 매입이 처음 값에
  // 멈춰 있었다(2026-10-19, 수수료율 바꾼 IPTV 캠페인 매입이 그대로 남아 있던 건으로 발견).
  const buyEl = document.getElementById(p + 'buyUnit');
  let buyUnit;
  if (buyEl?.dataset.manual && getRaw('buyUnit') !== '') {
    buyUnit = g('buyUnit');
  } else {
    buyUnit = adc ? Math.round(adc * (1 - comm / 100)) : 0;
    set('buyUnit', buyUnit || '');
  }
  // 매출수익·이익의 자동식은 상세보기·정산탭(_stlAmt)과 같음: 매출수익=광고비×수수료율, 이익=매출수익−대행료.
  // 단 사람이 직접 입력(dataset.manual)하면 그 값을 유지한다(저장 시 revFixed/profitFixed로 저장). 예전엔
  // readonly 자동계산만 가능했음(2026-10-29, 사용자 요청: DA 매출수익·이익 수기입력 허용).
  const revAuto = adc ? Math.round(adc * comm / 100) : 0;
  const rev = isMan('rev') ? g('rev') : revAuto;
  setAuto('rev', adc ? revAuto : '');
  const agf = adc ? Math.round(adc * ag / 100) : 0;
  const prfAuto = rev - agf;
  setAuto('profit', adc ? prfAuto : '');
}
function calcDA()     { _calcDAByPrefix('r_da_'); }
function calcDAEdit() { _calcDAByPrefix('e_da_'); }
function _calcCPAByPrefix(p) {
  const g        = id => +document.getElementById(p + id)?.value || 0;
  const set      = (id, v) => { const el = document.getElementById(p + id); if (el) el.value = v; };
  const setAuto  = (id, v) => { const el = document.getElementById(p + id); if (el && !el.dataset.manual) el.value = v; };
  const isManual = id => !!document.getElementById(p + id)?.dataset.manual;
  const qty  = g('qty');   // 등록폼: 0 (필드 없음), 수정폼: 실제값
  const unit = g('unit');
  const comm = g('comm');
  const ag   = g('agrate');
  // 광고비: manual이면 유지, 아니면 qty×unit
  const adcAuto = qty * unit;
  const adc     = isManual('adcost') ? g('adcost') : adcAuto;
  setAuto('adcost', adcAuto || '');
  set('bill', adc ? adc.toLocaleString() + '원' : '');  // bill은 항상 readonly text
  // 매입단가: manual이면 유지, 아니면 unit×(1-comm%)
  const buyUnitEl = document.getElementById(p + 'buyUnit');
  const buyUnit   = buyUnitEl?.dataset.manual ? (+buyUnitEl.value || 0) : (unit ? Math.round(unit * (1 - comm / 100)) : 0);
  setAuto('buyUnit', buyUnit || '');
  // 매입액: manual이면 유지, 아니면 buyUnit×qty
  const autoBuyAmt = buyUnit * qty;
  const buyAmt     = isManual('buyAmt') ? g('buyAmt') : autoBuyAmt;
  setAuto('buyAmt', autoBuyAmt || '');
  // 매출수익: manual이면 유지, 아니면 adc×comm%
  const revAuto = adc ? Math.round(adc * comm / 100) : 0;
  const rev     = isManual('rev') ? g('rev') : revAuto;
  setAuto('rev', revAuto || '');
  // 이익: manual이면 유지, 아니면 자동계산
  const agf       = adc ? Math.round(adc * ag / 100) : 0;
  const useActual = isManual('buyAmt') || !!buyUnitEl?.dataset.manual;
  const prfAuto   = adc ? (useActual ? (adc - buyAmt - agf) : (rev - agf)) : 0;
  setAuto('profit', adc ? prfAuto : '');
}
function calcCPA() { _calcCPAByPrefix('r_cpa_'); }
function calcCPAEdit() { _calcCPAByPrefix('e_cpa_'); }
function calcDaPerf() {
  const imp    = +document.getElementById('p_imp')?.value    || 0;
  const click  = +document.getElementById('p_da_click')?.value || 0;
  const conv   = +document.getElementById('p_conv')?.value   || 0;
  const rev    = +document.getElementById('p_da_rev')?.value  || 0;
  const c = DATA[currentDetailIdx];
  const adcost = c ? (c.daAdcost || 0) : 0;

  const ctr  = imp   ? (click / imp * 100).toFixed(2) + '%'          : '—';
  const cpa  = conv  ? Math.round(adcost / conv).toLocaleString() + '원' : '—';
  const roas = adcost ? Math.round(rev / adcost * 100).toLocaleString() + '%' : '—';

  document.getElementById('p_da_ctr').value  = ctr;
  document.getElementById('p_da_cpa').value  = cpa;
  document.getElementById('p_da_roas').value = roas;
}

function calcCTR() {
  const a=+document.getElementById('p_actual').value||0, cl=+document.getElementById('p_click').value||0;
  document.getElementById('p_ctr').value = (a&&cl)?(cl/a*100).toFixed(2)+'%':'';
}
function calcDBR() {
  const a=+document.getElementById('p_actual').value||0, db=+document.getElementById('p_db').value||0;
  document.getElementById('p_dbr').value = (a&&db)?(db/a*100).toFixed(2)+'%':'';
}
// ── DA·IPTV·CPA 집행기간 ──
// 시작 연/월/일을 바꾸면 종료를 시작 월의 말일로 맞춘다 — 예전엔 종료가 상품 선택 시점의 "이번 달 말일"로 한 번
// 채워진 뒤 따라가지 않아, 다른 달 캠페인을 등록·수정하면 종료일이 시작일보다 빠르게 저장됐다(2026-09-29, CPA 7건).
// 여러 달에 걸친 캠페인은 시작을 먼저 고른 뒤 종료를 따로 바꾸면 된다.
function _daSyncEndToStartMonth(p) {
  const v = id => document.getElementById(`${p}_da_${id}`)?.value;
  const y = v('year'), m = v('month');
  if (!y || !m) return;
  const set = (id, val) => { const el = document.getElementById(`${p}_da_${id}`); if (el) el.value = val; };
  set('eyear', y); set('emonth', m); set('eday', String(new Date(+y, +m, 0).getDate()).padStart(2, '0'));
  _daSyncStlMonth(p);
}

// ── DA·IPTV·CPA 정산월 (2026-10-19) ──
// 정산탭 월 필터 기준(CPS의 stlMonth와 같은 필드). KPI·매출현황 등 실적은 지금처럼 집행월(c.date) 기준.
// 기본은 종료월을 따라가고, 사람이 정산월을 직접 고르면(_daStlMarkManual) 그 뒤로는 종료일을 바꿔도 고정.
function _daStlFill(p) {
  const yEl = document.getElementById(`${p}_da_stl_year`), mEl = document.getElementById(`${p}_da_stl_month`);
  if (yEl && !yEl.options.length) {
    _yearOptRange().forEach(y => { const o = document.createElement('option'); o.value = String(y); o.textContent = y + '년'; yEl.appendChild(o); });
  }
  if (mEl && !mEl.options.length) {
    for (let m = 1; m <= 12; m++) { const o = document.createElement('option'); o.value = String(m).padStart(2, '0'); o.textContent = m + '월'; mEl.appendChild(o); }
  }
}
function _daStlSet(p, ym, manual) {
  _daStlFill(p);
  const [y, m] = (ym || '').split('-');
  const yEl = document.getElementById(`${p}_da_stl_year`), mEl = document.getElementById(`${p}_da_stl_month`);
  if (yEl && y) _setYearSel(yEl, y);
  if (mEl && m) mEl.value = m;
  const wrap = document.getElementById(`${p}_da_stl_wrap`);
  if (wrap) { if (manual) wrap.dataset.manual = '1'; else delete wrap.dataset.manual; }
}
function _daStlMarkManual(p) { const w = document.getElementById(`${p}_da_stl_wrap`); if (w) w.dataset.manual = '1'; }
function _daSyncStlMonth(p) {
  const wrap = document.getElementById(`${p}_da_stl_wrap`);
  if (!wrap || wrap.dataset.manual) return;
  const v = id => document.getElementById(`${p}_da_${id}`)?.value;
  if (v('eyear') && v('emonth')) _daStlSet(p, `${v('eyear')}-${v('emonth')}`, false);
}
function _daStlGet(p) {
  const y = document.getElementById(`${p}_da_stl_year`)?.value, m = document.getElementById(`${p}_da_stl_month`)?.value;
  return (y && m) ? `${y}-${m}` : '';
}
// 종료일이 시작일보다 빠르면 true. useDay=false면 시작일을 1일로 본다(CPA 등록은 시작일을 항상 1일로 저장).
function _daRangeInvalid(p, useDay) {
  const v = id => document.getElementById(`${p}_da_${id}`)?.value || '';
  if (!v('eyear') || !v('emonth') || !v('eday')) return false;
  const start = `${v('year')}-${v('month')}-${useDay ? (v('day') || '01') : '01'}`;
  return `${v('eyear')}-${v('emonth')}-${v('eday')}` < start;
}

function submitReg() {
  // 필수 항목 검증
  const prod  = document.getElementById('r_product').value;
  const isDA  = ['DA','IPTV'].includes(prod);
  const isPC  = prod === '퍼미션콜';
  const isCPA = prod === 'CPA';
  const isCPS = prod === 'CPS';
  const REQ_FIELDS = isDA ? [
    { id:'r_product',    label:'상품' },
    { id:'r_media',      label:'매체사',  focusId:'r_media_text' },
    { id:'r_seller',     label:'매출처',  focusId:'r_seller_text' },
    { id:'r_da_adcost',  label:'광고비' },
  ] : isPC ? [
    { id:'r_product',     label:'상품' },
    { id:'r_seller',      label:'매출처',  focusId:'r_seller_text' },
    { id:'r_pc_adv_unit', label:'광고주단가' },
  ] : isCPA ? [
    { id:'r_product',  label:'상품' },
    { id:'r_media',    label:'매체사',  focusId:'r_media_text' },
    { id:'r_seller',   label:'매출처',  focusId:'r_seller_text' },
    { id:'r_cpa_unit', label:'정산단가' },
  ] : isCPS ? [
    { id:'r_product',         label:'상품' },
    { id:'r_seller',          label:'매출처',  focusId:'r_seller_text' },
    { id:'r_media',           label:'매체사',  focusId:'r_media_text' },
    { id:'r_cps_final_sales', label:'최종정산매출' },
  ] : [
    { id:'r_product', label:'상품' },
    { id:'r_date',    label:'발송일시' },
    { id:'r_media',   label:'매체사',  focusId:'r_media_text' },
    { id:'r_seller',  label:'매출처',  focusId:'r_seller_text' },
    { id:'r_sched',   label:'발송예약수량' },
    { id:'r_target',  label:'타겟조건' },
    { id:'r_msg',     label:'발송문구' },
  ];
  for (const f of REQ_FIELDS) {
    const el = document.getElementById(f.id);
    if (!el || !el.value || el.value === '0') {
      toast(`⚠ '${f.label}'을(를) 입력해주세요`, 'warn');
      (document.getElementById(f.focusId || f.id) || el)?.focus();
      return;
    }
  }

  // 집행기간 검증 (DA·IPTV·CPA) — 종료일이 시작일보다 빠르면 저장하지 않는다
  if ((isDA || isCPA) && _daRangeInvalid('r', isDA)) {
    toast('⚠ 종료일이 시작일보다 빠릅니다. 기간을 확인해주세요', 'warn');
    document.getElementById('r_da_eday')?.focus();
    return;
  }
  if ((isDA || isCPA) && !_daStlGet('r')) {
    toast("⚠ '정산월'을 입력해주세요", 'warn');
    document.getElementById('r_da_stl_year')?.focus();
    return;
  }

  // 시간 검증 (LMS/MMS/push/카톡msg는 00:00 불가)
  const TIME_REQUIRED = ['LMS','MMS','push','카톡msg'];
  if (TIME_REQUIRED.includes(prod)) {
    const _dt = _getDateTime('r');
    if (!_dt || _dt.endsWith('00:00')) {
      toast('⚠ 시간을 설정해주세요', 'warn');
      document.getElementById('r_hour')?.focus();
      return;
    }
  }

  // 광고주/대행사 등록 여부 검증
  const _rSellerVal = document.getElementById('r_seller').value;
  if (_rSellerVal && !SELLER_DATA.some(s => s.company === _rSellerVal)) {
    toast('⚠ 신규 광고주/대행사를 추가해주세요', 'warn');
    document.getElementById('r_seller_text').focus();
    return;
  }
  // 브랜드 등록 여부 검증
  const _rContentVal = document.getElementById('r_content').value.trim();
  if (_rContentVal) {
    const _rSellerObj = SELLER_DATA.find(s => s.company === _rSellerVal);
    const _rBrands = _rSellerObj ? (_rSellerObj.brands || []) : [];
    if (!_rBrands.some(b => (b.name || b) === _rContentVal)) {
      toast('⚠ 신규 브랜드를 추가해주세요', 'warn');
      document.getElementById('r_content_text').focus();
      return;
    }
  }

  if (!_fbIdGuard(['campaigns'])) return; // 캐시만 받은 직후엔 번호 겹침 방지
  const newId = _campNewId();
  const _rYear  = document.getElementById('r_da_year').value;
  const _rMonth = document.getElementById('r_da_month').value;
  const _rDay   = isDA ? (document.getElementById('r_da_day').value  || '01') : '01';
  const _cpsExecYear  = document.getElementById('r_cps_exec_year')?.value  || _rYear;
  const _cpsExecMonth = document.getElementById('r_cps_exec_month')?.value || _rMonth;
  const dateVal = isDA ? `${_rYear}-${_rMonth}-${_rDay} 00:00`
    : isCPS ? `${_cpsExecYear}-${_cpsExecMonth}-01 00:00`
    : (isPC || isCPA) ? `${_rYear}-${_rMonth}-01 00:00`
    : _getDateTime('r');
  const now = new Date();
  const regDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  DATA.unshift({
    id:       newId,
    regDate:  regDate,
    promo:    document.getElementById('r_adpromo').value,
    cat:      document.getElementById('r_cat').value,
    date:     dateVal ? dateVal.replace('T', ' ') : '',
    media:    document.getElementById('r_media').value,
    product:  document.getElementById('r_product').value,
    clicks:   null, ctr: null,
    status:   isDA ? '성과입력대기' : (isPC ? '성과입력완료' : (isCPA ? '성과입력대기' : (isCPS ? '성과입력완료' : '부킹확정'))),
    regUser:  currentUser ? currentUser.id : '',
    seller:   document.getElementById('r_seller').value,
    content:  document.getElementById('r_content').value || document.getElementById('r_content_text').value,
    adv:      document.getElementById('r_seller').value,
    ops:      document.getElementById('r_ops').value,
    dept:     _getDeptByName(document.getElementById('r_ops').value) || [currentUser?.bonbu, currentUser?.dept].filter(Boolean).join(' ') || '',
    sellUnit:  isCPS ? 0 : (isCPA ? (+document.getElementById('r_cpa_unit')?.value || 0) : (+document.getElementById('r_sellUnit').value || 0)),
    qty:       (isCPA || isCPS) ? 0 : (+document.getElementById('r_sched').value || 0),
    svc:       (isCPA || isCPS) ? 0 : (+document.getElementById('r_svc').value  || 0),
    disc:      (isCPA || isCPS) ? 0 : (+document.getElementById('r_disc').value || 0),
    billBase:  isDA  ? 'da' : (isCPA ? (document.getElementById('r_cpa_billbase')?.value || '') : 'actual'),
    sellBillBase: (isDA || isPC || isCPA || isCPS) ? '' : (document.getElementById('r_sellBillBase')?.value || 'actual'),
    buyBillBase:  (isDA || isPC || isCPA || isCPS) ? '' : (document.getElementById('r_buyBillBase')?.value  || 'actual'),
    comm:      isDA  ? (+document.getElementById('r_da_comm')?.value   || 0) : (isCPA ? (+document.getElementById('r_cpa_comm')?.value  || 0) : (isCPS ? 0 : (+document.getElementById('r_comm').value  || 0))),
    buyUnit:   isDA  ? (+document.getElementById('r_da_buyUnit')?.value || 0)
                     : (isCPA ? (document.getElementById('r_cpa_buyUnit')?.dataset.manual ? (+document.getElementById('r_cpa_buyUnit').value || 0) : Math.round((+document.getElementById('r_cpa_unit').value || 0) * (1 - (+document.getElementById('r_cpa_comm')?.value || 0) / 100)))
                              : (isCPS ? 0 : (+document.getElementById('r_buyUnit').value || 0))),
    adcostFixed:  isCPA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_cpa_adcost')))
      : (!isDA && !isPC && !isCPS ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_adcost'))) : null),
    amtFixed:     (!isDA && !isPC && !isCPA && !isCPS) ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_amt')))    : null,
    buyAmtFixed:  isCPA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_cpa_buyAmt')))
      : (!isDA && !isPC && !isCPS ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_buyAmt'))) : null),
    revFixed:     isCPA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_cpa_rev')))
      : isDA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_da_rev')))
      : (!isPC && !isCPS ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_rev')))    : null),
    profitFixed:  isCPA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_cpa_profit')))
      : isCPS
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_cps_bc_profit')))
      : isDA
      ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_da_profit')))
      : (!isPC ? ((el => (el?.dataset.manual && el.value !== '') ? +el.value : null)(document.getElementById('r_profit'))) : null),
    svcApplyAdv:   (!isDA && !isPC && !isCPA && !isCPS) ? (document.getElementById('r_svcApplyAdv')?.checked   ?? true)  : true,
    svcApplyMedia: (!isDA && !isPC && !isCPA && !isCPS) ? (document.getElementById('r_svcApplyMedia')?.checked ?? false) : false,
    // 퍼미션콜·CPS는 정산(_stlAmt)에서 대행료를 안 쓰므로 0으로 저장 — 대행사 매출처 자동입력값이 DB에 남지 않게(2026-10-19)
    agrate:    isDA  ? (+document.getElementById('r_da_agrate')?.value || 0) : (isCPA ? (+document.getElementById('r_cpa_agrate')?.value || 0) : ((isCPS || isPC) ? 0 : (+document.getElementById('r_agrate').value || 0))),
    dateEnd:   (isDA || isCPA) ? `${document.getElementById('r_da_eyear').value}-${document.getElementById('r_da_emonth').value}-${document.getElementById('r_da_eday').value}` : '',
    daAdcost:  isDA  ? (+document.getElementById('r_da_adcost').value  || 0) : 0,
    daBillBase: isDA ? (document.getElementById('r_da_billbase')?.value || '') : '',
    daFeeYn:   '', // 2026-10-19 입력칸 숨김(계산 미사용) — 신규 등록은 빈 값
    cpaFeeYn:  '',
    daImage:  isDA ? [..._daImagesBase64] : [],
    pcAdvUnit: isPC ? (+document.getElementById('r_pc_adv_unit').value  || 0) : 0,
    pcOhcCost: isPC ? (+document.getElementById('r_pc_ohc_cost').value  || 0) : 0,
    pcDnuUnit: isPC ? 5500 : 0,
    pcInflow:  isPC ? (+document.getElementById('r_pc_inflow').value   || 0) : 0,
    pcAgree:   isPC ? (+document.getElementById('r_pc_agree').value    || 0) : 0,
    cpsFinalSales: isCPS ? (+document.getElementById('r_cps_final_sales')?.value || 0) : 0,
    cpsTotalComm:  isCPS ? (+document.getElementById('r_cps_total_comm')?.value  || 0) : 0,
    cpsMediaComm:  isCPS ? (+document.getElementById('r_cps_media_comm')?.value  || 0) : 0,
    stlMonth: isCPS ? (() => { const sy = document.getElementById('r_cps_stl_year')?.value; const sm = document.getElementById('r_cps_stl_month')?.value; return (sy && sm) ? `${sy}-${sm}` : ''; })()
            : (isDA || isCPA) ? _daStlGet('r') : '',
    target:   document.getElementById('r_target').value,
    dtarget:  document.getElementById('r_dtarget').value,
    msg:      document.getElementById('r_msg').value,
  });
  // CPA: 등록 화면의 DB등록수(종료된 과거 캠페인용). 입력하면 정산수량도 같이 맞추고 성과입력완료로 —
  // 예전엔 등록 후 2차 성과입력을 따로 해야 해서 누락이 많았다(2026-09-29). 비우면 기존대로 성과입력대기.
  if (isCPA) {
    const _rCpaDb = document.getElementById('r_cpa_qty')?.value ?? '';
    if (_rCpaDb !== '') { DATA[0].db = Number(_rCpaDb); DATA[0].qty = DATA[0].db; }
    _applyPerfStatus(DATA[0]);
  }
  // 정산값 이상 점검 — 취소하면 방금 넣은 캠페인을 빼고 등록 화면에 머문다
  if (!_confirmCampWarnings(DATA[0])) { DATA.shift(); _nextCampaignNum--; return; }
  _log(newId, 'register', null, null, null); // 이력: 캠페인 등록
  _fbSaveCampaign(DATA[0]);
  // 특기사항은 c.note가 아니라 이 캠페인의 '특기사항' 일지(note_<id>)로 자동 등록(2026-10-28)
  if (typeof _plUpsertCampaignNote === 'function') _plUpsertCampaignNote(newId, document.getElementById('r_note')?.value, DATA[0]);

  // 파이프라인 전환 후처리
  if (_pendingPipelineConvertId) {
    const pc = PIPELINE_DATA.find(x => x.id === _pendingPipelineConvertId);
    if (pc) { pc.archived = true; pc.convertedCampaignId = newId; _fbSavePipeline(pc); }
    _pendingPipelineConvertId = null;
    const _newCamDate = DATA[0].date ? DATA[0].date.slice(0,10) : '';
    _usageLogAction('regModalSaved');
    closeModal('modalReg');
    resetRegForm();
    resetFilter();
    if (_newCamDate) {
      const _ff = document.getElementById('fFrom');
      const _ft = document.getElementById('fTo');
      if (_ff && _newCamDate < _ff.value) _ff.value = _newCamDate;
      if (_ft && _newCamDate > _ft.value) _ft.value = _newCamDate;
    }
    openDetail(0);
    toast('✓ 캠페인으로 전환되었습니다', 'ok');
    return;
  }

  const _newCamDate = DATA[0].date ? DATA[0].date.slice(0,10) : '';
  _usageLogAction('regModalSaved');
  closeModal('modalReg');
  resetRegForm();
  // 필터 초기화 → 새 캠페인이 목록/캘린더에 바로 표시되도록
  resetFilter();
  if (_newCamDate) {
    const _ff = document.getElementById('fFrom');
    const _ft = document.getElementById('fTo');
    if (_ff && _newCamDate < _ff.value) _ff.value = _newCamDate;
    if (_ft && _newCamDate > _ft.value) _ft.value = _newCamDate;
  }
  openDetail(0);
  toast('✓ 캠페인이 등록되었습니다', 'ok');
}

function openRegModal(dateStr) {
  resetRegForm();
  openModal('modalReg');
  if (currentUser) { setSelectVal('r_ops', currentUser.name); }
  const rDateEl = document.getElementById('r_date');
  if (rDateEl) {
    rDateEl.min = '';
    if (dateStr) rDateEl.value = dateStr;
  }
}

function resetRegForm() {
  const rCat = document.getElementById('r_cat'); if (rCat) rCat.value = '';
  ['r_product'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.selectedIndex = 0;
  });
  const rOps = document.getElementById('r_ops'); if (rOps) rOps.selectedIndex = 0;
  // 콤보박스 초기화
  ['seller','content','media'].forEach(name => {
    const cfg = _comboConfig(name);
    const textEl = document.getElementById(cfg.textId);
    const hiddenEl = document.getElementById(cfg.hiddenId);
    const listEl = document.getElementById(cfg.listId);
    if (textEl) textEl.value = '';
    if (hiddenEl) hiddenEl.value = '';
    if (listEl) listEl.style.display = 'none';
  });
  const rHour = document.getElementById('r_hour'); if (rHour) rHour.selectedIndex = 0;
  const rMin  = document.getElementById('r_min');  if (rMin)  rMin.selectedIndex  = 0;
  const rDaAdcost = document.getElementById('r_da_adcost'); if (rDaAdcost) rDaAdcost.value = '';
  ['r_pc_adv_unit','r_pc_ohc_unit','r_pc_dnu_unit','r_pc_inflow','r_pc_agree',
   'r_pc_adc','r_pc_ohc_cost','r_pc_dnu_cost','r_pc_profit','r_pc_prf_rate','r_pc_cvr']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['r_cps_final_sales','r_cps_total_comm','r_cps_media_comm',
   'r_cps_comm_rate1','r_cps_comm_rate2','r_cps_media_rate','r_cps_bc_rate','r_cps_bc_profit','r_cps_profit_rate',
   'r_cps_exec_year','r_cps_exec_month','r_cps_stl_year','r_cps_stl_month']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['r_cps_total_comm','r_cps_media_comm','r_cps_bc_profit'].forEach(id => {
    const el = document.getElementById(id); if (el) { el.readOnly = false; delete el.dataset.manual; }
  });
  _daImagesBase64 = [];
  _daRenderGrid('r_da_preview_grid', _daImagesBase64);
  onRegProductChange();
  ['r_promo','r_adpromo','r_date','r_sched','r_svc','r_sellUnit','r_buyUnit','r_disc','r_comm','r_agrate'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const rSellBB = document.getElementById('r_sellBillBase');
  const rBuyBB  = document.getElementById('r_buyBillBase');
  if (rSellBB) rSellBB.value = 'actual';
  if (rBuyBB)  rBuyBB.value  = 'actual';
  const rSvcAdv2 = document.getElementById('r_svcApplyAdv');
  if (rSvcAdv2) rSvcAdv2.checked = true;
  const rSvcMedia2 = document.getElementById('r_svcApplyMedia');
  if (rSvcMedia2) rSvcMedia2.checked = false;
  ['r_amt','r_adcost','r_buyAmt','r_rev','r_profit','r_da_buyUnit',
   'r_cpa_qty','r_cpa_unit','r_cpa_comm','r_cpa_agrate','r_cpa_adcost','r_cpa_bill','r_cpa_buyUnit','r_cpa_buyAmt','r_cpa_rev','r_cpa_profit'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; delete el.dataset.manual; }
  });
  ['r_target','r_dtarget','r_msg','r_note'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
}

// 날짜+시간 셀렉트 → "YYYY-MM-DD HH:MM" 문자열 조합
function _getDateTime(prefix) {
  const date = document.getElementById(prefix + '_date').value;
  if (!date) return '';
  const h = parseInt(document.getElementById(prefix + '_hour').value) || 0;
  const m = document.getElementById(prefix + '_min').value;
  return `${date} ${String(h).padStart(2,'0')}:${m}`;
}

// "YYYY-MM-DD HH:MM" 문자열 → 날짜+시간 셀렉트 세팅
function _setDateTime(prefix, dtStr) {
  if (!dtStr) return;
  const [datePart, timePart] = dtStr.replace('T',' ').split(' ');
  document.getElementById(prefix + '_date').value = datePart || '';
  if (!timePart) return;
  const [hStr, mStr] = timePart.split(':');
  const h = parseInt(hStr) || 0;
  const mRaw = parseInt(mStr) || 0;
  const m = String(Math.min(50, Math.round(mRaw / 10) * 10)).padStart(2, '0');
  document.getElementById(prefix + '_hour').value = String(h);
  document.getElementById(prefix + '_min').value = m;
}

function confirmRegDate() {
  const el = document.getElementById('r_date');
  if (!el.value) { toast('⚠ 발송일시를 선택해주세요', 'warn'); return; }
  el.blur();
  document.getElementById('r_media_text').focus();
  toast('✓ 발송일시가 설정되었습니다', 'ok');
}

function openCopyCampaign() {
  const c = DATA[currentDetailIdx];
  if (!c) return;

  const isDA  = ['DA','IPTV'].includes(c.product);
  const isPC  = c.product === '퍼미션콜';
  const isCPA = c.product === 'CPA';
  const isCPS = c.product === 'CPS';

  // 1. 폼 초기화 후 제품 유형 설정 (섹션 표시 변경)
  resetRegForm();
  setSelectVal('r_product', c.product);
  onRegProductChange();

  // 2. 콤보박스 세팅 헬퍼
  const _setCombo = (name, val) => {
    const cfg = _comboConfig(name);
    const textEl   = document.getElementById(cfg.textId);
    const hiddenEl = document.getElementById(cfg.hiddenId);
    if (textEl)   textEl.value   = val || '';
    if (hiddenEl) hiddenEl.value = val || '';
  };

  // 3. 공통 필드 복사 (날짜·시간은 제외)
  const _set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
  _set('r_cat',     c.cat);
  _set('r_adpromo', c.promo);
  setSelectVal('r_ops', c.ops || (currentUser ? currentUser.name : ''));

  // 매출처·브랜드·매체 콤보
  _setCombo('seller',  c.seller || c.adv);
  _set('r_content',      c.content || '');
  _set('r_content_text', c.content || '');
  _setCombo('media',   c.media);

  // 금액·수량·수수료 (공통)
  _set('r_sellBillBase', c.sellBillBase || c.billBase || 'actual');
  _set('r_buyBillBase',  c.buyBillBase  || c.billBase || 'actual');
  const rSvcAdvEl = document.getElementById('r_svcApplyAdv');
  if (rSvcAdvEl) rSvcAdvEl.checked = c.svcApplyAdv ?? true;
  const rSvcMediaEl = document.getElementById('r_svcApplyMedia');
  if (rSvcMediaEl) rSvcMediaEl.checked = c.svcApplyMedia ?? ((c.buyBillBase || c.billBase || 'actual') === 'actual');
  _set('r_sched',   c.qty      || '');
  _set('r_svc',     c.svc      || '');
  _set('r_disc',    c.disc     || '');
  _set('r_sellUnit', c.sellUnit || '');
  _set('r_buyUnit',  c.buyUnit  || '');
  _set('r_comm',    c.comm     || '');
  _set('r_agrate',  c.agrate   || '');

  // 고정값 (manual) — 0은 미입력으로 취급 (구 데이터 호환)
  const _setManual = (id, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (val != null) { el.value = val; el.dataset.manual = '1'; }
    else { el.value = ''; delete el.dataset.manual; }
  };
  _setManual('r_adcost', c.adcostFixed ?? null);
  _setManual('r_amt',    c.amtFixed    ?? null);
  _setManual('r_buyAmt', c.buyAmtFixed ?? null);
  _setManual('r_rev',    c.revFixed    ?? null);
  _setManual('r_profit', c.profitFixed ?? null);

  // 타겟·메시지·메모
  _set('r_target',  c.target);
  _set('r_dtarget', c.dtarget);
  _set('r_msg',     c.msg);

  // 4. 상품별 전용 필드
  if (isDA) {
    // DA: 날짜는 초기화(연도/월만 현재값 유지), 광고비·수수료 복사
    _set('r_da_adcost',   c.daAdcost   || '');
    _set('r_da_billbase', c.daBillBase || 'CPP');
    _set('r_da_fee_yn',   c.daFeeYn   || '포함');
    _set('r_da_comm',     c.comm       || '');
    _set('r_da_agrate',   c.agrate     || '');
    _set('r_da_buyUnit',  c.buyUnit    || '');
    const rDaBuyEl = document.getElementById('r_da_buyUnit');
    if (rDaBuyEl) {
      if (c.buyUnit && c.buyUnit !== Math.round((c.daAdcost || 0) * (1 - (c.comm || 0) / 100))) rDaBuyEl.dataset.manual = '1';
      else delete rDaBuyEl.dataset.manual;
    }
    // DA 이미지는 복사하지 않음 (새 캠페인 용도)
    _daImagesBase64 = [];
    _daRenderGrid('r_da_preview_grid', _daImagesBase64);
  } else if (isPC) {
    _set('r_pc_adv_unit', c.pcAdvUnit || '');
    _set('r_pc_ohc_cost', c.pcOhcCost || '');
    _set('r_pc_inflow',   c.pcInflow  || '');
    _set('r_pc_agree',    c.pcAgree   || '');
  } else if (isCPA) {
    _set('r_cpa_unit',     c.sellUnit  || '');
    _set('r_cpa_billbase', c.billBase  || '신청수');
    _set('r_cpa_fee_yn',   c.cpaFeeYn  || '포함');
    _set('r_cpa_comm',     c.comm      || '');
    _set('r_cpa_agrate',   c.agrate    || '');
  } else if (isCPS) {
    _populateCpsMonthSelects('r');
    // 집행월
    const execParts = (c.date || '').split('-');
    if (execParts[0]) _setYearSel(document.getElementById('r_cps_exec_year'), execParts[0]); else _set('r_cps_exec_year', '');
    _set('r_cps_exec_month', execParts[1] || '');
    // 정산월은 복사하지 않음 (새 캠페인이므로 새로 입력)
    _set('r_cps_stl_year',  '');
    _set('r_cps_stl_month', '');
    _set('r_cps_final_sales', c.cpsFinalSales || '');
    _set('r_cps_total_comm',  c.cpsTotalComm  || '');
    _set('r_cps_media_comm',  c.cpsMediaComm  || '');
    calcCPS();
  }

  // 5. 모달 열기
  openModal('modalReg');
  toast('📋 캠페인 정보를 불러왔습니다. 날짜를 입력해주세요.', 'ok');
}

function openEdit() {
  _usageLogAction('editModalOpened');
  document.querySelector('.topbar').style.display = 'none';
  const c = DATA[currentDetailIdx];
  document.getElementById('eId').textContent = c.id;
  document.getElementById('eId2').textContent = c.id;
  const authorEl = document.getElementById('e-author');
  if (authorEl) authorEl.textContent = c.ops || '—';
  document.getElementById('e_cat').value = c.cat || '';
  setSelectVal('e_product', c.product);
  setSelectVal('e_ops', c.ops);
  _setDateTime('e', c.date);
  // 콤보박스: hidden + text 동시 세팅
  const _setCombo = (name, val) => {
    const cfg = _comboConfig(name);
    document.getElementById(cfg.hiddenId).value = val;
    document.getElementById(cfg.textId).value   = val;
  };
  _setCombo('e_media',  c.media);
  document.getElementById('e_adpromo').value = c.promo || '';
  // 매출처 콤보: 브랜드명_회사명 형식으로 표시, hidden에는 회사명만 저장
  const _sellerCompany = c.seller || c.adv || '';
  const _sellerBrand   = c.content || '';
  const _eSCfg = _comboConfig('e_seller');
  document.getElementById(_eSCfg.hiddenId).value = _sellerCompany;
  document.getElementById(_eSCfg.textId).value   = _sellerCompany;
  document.getElementById('e_content').value      = _sellerBrand;
  document.getElementById('e_content_text').value = _sellerBrand;
  autoNameEdit();
  document.getElementById('e_qty').value    = c.qty    || '';
  document.getElementById('e_svc').value    = c.svc    || '';
  const eSellBillBase = document.getElementById('e_sellBillBase');
  const eBuyBillBase  = document.getElementById('e_buyBillBase');
  if (eSellBillBase) eSellBillBase.value = c.sellBillBase || c.billBase || 'actual';
  if (eBuyBillBase)  eBuyBillBase.value  = c.buyBillBase  || c.billBase || 'actual';
  document.getElementById('e_sellUnit').value = c.sellUnit || '';
  // adcostFixed / amtFixed: 수동 입력값 복원
  const _restoreManual = (id, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (val != null) { el.value = val; el.dataset.manual = '1'; }
    else { el.value = ''; delete el.dataset.manual; }
  };
  const eBuyUnitEl = document.getElementById('e_buyUnit');
  if (eBuyUnitEl) {
    const _calcBuyU = Math.round((c.sellUnit || 0) * (1 - (c.comm || 0) / 100));
    if (c.buyUnit && c.buyUnit !== _calcBuyU) {
      eBuyUnitEl.value = c.buyUnit;
      eBuyUnitEl.dataset.manual = '1';
    } else {
      eBuyUnitEl.value = '';
      delete eBuyUnitEl.dataset.manual;
    }
  }
  const eSvcAdvEl = document.getElementById('e_svcApplyAdv');
  if (eSvcAdvEl) eSvcAdvEl.checked = c.svcApplyAdv ?? true;
  const eSvcMediaEl = document.getElementById('e_svcApplyMedia');
  if (eSvcMediaEl) eSvcMediaEl.checked = c.svcApplyMedia ?? ((c.buyBillBase || c.billBase || 'actual') === 'actual');
  _restoreManual('e_adcost',  c.adcostFixed  ?? null);
  _restoreManual('e_billamt', c.amtFixed     ?? null);
  _restoreManual('e_buyAmt',  c.buyAmtFixed  ?? null);
  _restoreManual('e_rev',     c.revFixed     ?? null);
  _restoreManual('e_profit',  c.profitFixed  ?? null);
  document.getElementById('e_disc').value   = c.disc   || '';
  document.getElementById('e_comm').value   = c.comm   || '';
  document.getElementById('e_agrate').value = c.agrate || '';
  document.getElementById('e_target').value  = c.target  || '';
  document.getElementById('e_dtarget').value = c.dtarget || '';
  document.getElementById('e_msg').value     = c.msg     || '';
  // 특기사항 = 이 캠페인의 '특기사항' 일지에서 불러오기(비동기 — 폼이 먼저 뜨고 값이 채워진다)
  const _eNoteEl = document.getElementById('e_note');
  if (_eNoteEl) {
    _eNoteEl.value = '';
    if (typeof _plGetCampaignNoteText === 'function') _plGetCampaignNoteText(c.id).then(t => { if (_eNoteEl) _eNoteEl.value = t || ''; });
  }

  // DA / 퍼미션콜 vs 일반 수정 화면 토글
  const isEditDA  = ['DA','IPTV'].includes(c.product);
  const isEditPC  = c.product === '퍼미션콜';
  const isEditCPA = c.product === 'CPA';
  const isEditCPS = c.product === 'CPS';
  const useMonthPicker = isEditDA || isEditPC || isEditCPA || isEditCPS;
  document.getElementById('e_date_normal').style.display      = useMonthPicker ? 'none' : '';
  document.getElementById('e_date_da').style.display          = (useMonthPicker && !isEditCPS) ? '' : 'none';
  document.getElementById('e_cps_exec_wrap').style.display    = isEditCPS ? '' : 'none';
  document.getElementById('e_cps_stl_wrap').style.display     = isEditCPS ? '' : 'none';
  const eDaStlWrap = document.getElementById('e_da_stl_wrap');
  if (eDaStlWrap) eDaStlWrap.style.display = (isEditDA || isEditCPA) ? '' : 'none';
  // 정산월 — 저장값이 있으면 그 값(고정), 없으면(정산월 도입 전 캠페인) 지금 정산탭에 보이던 달인 시작월로
  // 채워 고정 → 그냥 저장해도 정산탭에서 다른 달로 옮겨가지 않는다(2026-10-19, 기존 캠페인은 시작월 유지로 결정)
  if (isEditDA || isEditCPA) _daStlSet('e', c.stlMonth || (c.date || '').slice(0, 7), true);
  document.getElementById('e_card_qty').style.display         = (isEditDA || isEditPC || isEditCPA || isEditCPS) ? 'none' : '';
  document.getElementById('e_card_da_adcost').style.display   = isEditDA  ? '' : 'none';
  const eMsgSec   = document.getElementById('e_msg_section');
  const eDaImgSec = document.getElementById('e_da_img_section');
  const eCardPC   = document.getElementById('e_card_pc');
  const eCardCPA  = document.getElementById('e_card_cpa');
  const eCardCPS2 = document.getElementById('e_card_cps');
  if (eMsgSec)   eMsgSec.style.display   = (isEditDA || isEditPC || isEditCPA || isEditCPS) ? 'none' : '';
  if (eDaImgSec) eDaImgSec.style.display = isEditDA  ? '' : 'none';
  if (eCardPC)   eCardPC.style.display   = isEditPC  ? '' : 'none';
  if (eCardCPA)  eCardCPA.style.display  = isEditCPA ? '' : 'none';
  if (eCardCPS2) eCardCPS2.style.display = isEditCPS ? '' : 'none';
  if (isEditDA) {
    const dateParts = (c.date || '').split('-');
    const eDAYear  = document.getElementById('e_da_year');
    const eDAMonth = document.getElementById('e_da_month');
    const eDADay   = document.getElementById('e_da_day');
    if (eDAYear  && dateParts[0]) _setYearSel(eDAYear, dateParts[0]);   // 범위 밖 연도(예: 2024)도 끼워 넣어 빈칸 저장 방지
    if (eDAMonth && dateParts[1]) eDAMonth.value = dateParts[1];
    if (eDADay   && dateParts[2]) eDADay.value   = dateParts[2].split(' ')[0].padStart(2,'0');
    const endParts = (c.dateEnd || '').split('-');
    const eDAEYear  = document.getElementById('e_da_eyear');
    const eDAEMonth = document.getElementById('e_da_emonth');
    const eDAEDay   = document.getElementById('e_da_eday');
    if (eDAEYear  && endParts[0]) _setYearSel(eDAEYear, endParts[0]);
    if (eDAEMonth && endParts[1]) eDAEMonth.value = endParts[1];
    if (eDAEDay   && endParts[2]) eDAEDay.value   = endParts[2].padStart(2,'0');
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    setEl('e_da_adcost',  c.daAdcost  || '');
    setEl('e_da_billbase', c.daBillBase || 'CPP');
    setEl('e_da_fee_yn',  c.daFeeYn   || ''); // 숨긴 칸: 기존 값 그대로 보존, 없으면 빈 값 유지
    setEl('e_da_comm',    c.comm      || '');
    setEl('e_da_agrate',  c.agrate    || '');
    // 저장된 매입이 수수료율 자동계산값과 다르면 직접 입력한 값으로 보고 고정, 같으면 자동계산 상태로 연다 (CPA와 같은 방식)
    const eDaBuyEl = document.getElementById('e_da_buyUnit');
    if (eDaBuyEl) {
      const _daAutoBuy = Math.round((c.daAdcost || 0) * (1 - (c.comm || 0) / 100));
      eDaBuyEl.value = c.buyUnit || '';
      if (c.buyUnit && c.buyUnit !== _daAutoBuy) eDaBuyEl.dataset.manual = '1';
      else delete eDaBuyEl.dataset.manual;
    }
    // 매출수익·이익 수기입력값 복원(있으면 고정표시, 없으면 calcDAEdit가 자동계산으로 채움)
    const eDaRevEl = document.getElementById('e_da_rev');
    if (eDaRevEl) { if (c.revFixed != null) { eDaRevEl.value = c.revFixed; eDaRevEl.dataset.manual = '1'; } else { eDaRevEl.value = ''; delete eDaRevEl.dataset.manual; } }
    const eDaPrfEl = document.getElementById('e_da_profit');
    if (eDaPrfEl) { if (c.profitFixed != null) { eDaPrfEl.value = c.profitFixed; eDaPrfEl.dataset.manual = '1'; } else { eDaPrfEl.value = ''; delete eDaPrfEl.dataset.manual; } }
    calcDAEdit();
    // 구버전(string) · 신버전(array) 모두 호환
    _daEditImagesBase64 = Array.isArray(c.daImage) ? [...c.daImage] : (c.daImage ? [c.daImage] : []);
    _daRenderGrid('e_da_preview_grid', _daEditImagesBase64);
  }
  if (isEditPC) {
    const dateParts = (c.date || '').split('-');
    const eDAYear  = document.getElementById('e_da_year');
    const eDAMonth = document.getElementById('e_da_month');
    if (eDAYear  && dateParts[0]) _setYearSel(eDAYear, dateParts[0]);   // 범위 밖 연도(예: 2024)도 끼워 넣어 빈칸 저장 방지
    if (eDAMonth && dateParts[1]) eDAMonth.value = dateParts[1];
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    setEl('e_pc_adv_unit', c.pcAdvUnit || '');
    setEl('e_pc_ohc_cost', c.pcOhcCost || '');
    setEl('e_pc_inflow',   c.pcInflow  || '');
    setEl('e_pc_agree',    c.pcAgree   || '');
    calcPC('e');
  }
  if (isEditCPA) {
    const dateParts = (c.date || '').split('-');
    const eDAYear  = document.getElementById('e_da_year');
    const eDAMonth = document.getElementById('e_da_month');
    const eDADay   = document.getElementById('e_da_day');
    if (eDAYear  && dateParts[0]) _setYearSel(eDAYear, dateParts[0]);   // 범위 밖 연도(예: 2024)도 끼워 넣어 빈칸 저장 방지
    if (eDAMonth && dateParts[1]) eDAMonth.value = dateParts[1];
    if (eDADay   && dateParts[2]) eDADay.value   = dateParts[2].split(' ')[0].padStart(2,'0');
    const endParts = (c.dateEnd || '').split('-');
    const eDAEYear  = document.getElementById('e_da_eyear');
    const eDAEMonth = document.getElementById('e_da_emonth');
    const eDAEDay   = document.getElementById('e_da_eday');
    if (eDAEYear  && endParts[0]) _setYearSel(eDAEYear, endParts[0]);
    if (eDAEMonth && endParts[1]) eDAEMonth.value = endParts[1];
    if (eDAEDay   && endParts[2]) eDAEDay.value   = endParts[2].padStart(2,'0');
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    setEl('e_cpa_qty',      c.db != null && c.db !== '' ? c.db : (c.qty || '')); // CPA 정산수량 = DB등록수 복사본(0도 표시)
    setEl('e_cpa_unit',     c.sellUnit  || '');
    setEl('e_cpa_billbase', c.billBase  || '신청수');
    setEl('e_cpa_fee_yn',   c.cpaFeeYn  || ''); // 숨긴 칸: 기존 값 그대로 보존, 없으면 빈 값 유지
    setEl('e_cpa_comm',     c.comm      || '');
    setEl('e_cpa_agrate',   c.agrate    || '');
    // 수기입력 고정값 복원 (있으면 manual 표시, 없으면 자동계산) — null만 "미입력"으로 취급 (일반상품 _restoreManual과 동일 기준, 0원 수동입력도 존중)
    const _restoreCpaManual = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (val != null) { el.value = val; el.dataset.manual = '1'; }
      else              { el.value = ''; delete el.dataset.manual; }
    };
    _restoreCpaManual('e_cpa_adcost',  c.adcostFixed);
    const calcBuyUnit = Math.round((c.sellUnit || 0) * (1 - (c.comm || 0) / 100));
    _restoreCpaManual('e_cpa_buyUnit', c.buyUnit !== calcBuyUnit ? c.buyUnit : null);
    _restoreCpaManual('e_cpa_buyAmt',  c.buyAmtFixed);
    _restoreCpaManual('e_cpa_rev',     c.revFixed);
    _restoreCpaManual('e_cpa_profit',  c.profitFixed);
    calcCPAEdit();
  }
  if (isEditCPS) {
    _populateCpsMonthSelects('e');
    const dateParts = (c.date || '').split('-');
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    // 집행월 (e_cps_exec_year/month)
    if (dateParts[0]) _setYearSel(document.getElementById('e_cps_exec_year'), dateParts[0]); else setEl('e_cps_exec_year', '');
    setEl('e_cps_exec_month', dateParts[1] || '');
    // 정산월 (e_cps_stl_year/month)
    const stlParts = (c.stlMonth || '').split('-');
    if (stlParts[0]) _setYearSel(document.getElementById('e_cps_stl_year'), stlParts[0]); else setEl('e_cps_stl_year', '');
    setEl('e_cps_stl_month', stlParts[1] || '');
    setEl('e_cps_final_sales', c.cpsFinalSales || '');
    setEl('e_cps_total_comm',  c.cpsTotalComm  || '');
    setEl('e_cps_media_comm',  c.cpsMediaComm  || '');
    ['e_cps_total_comm','e_cps_media_comm'].forEach(id => {
      const el = document.getElementById(id); if (el) delete el.dataset.manual;
    });
    // 브레인큐브 수익(원) 수기입력 고정값 복원 (있으면 manual 표시, 없으면 자동계산)
    const eCpsBcProfitRestoreEl = document.getElementById('e_cps_bc_profit');
    if (eCpsBcProfitRestoreEl) {
      if (c.profitFixed != null) { eCpsBcProfitRestoreEl.value = c.profitFixed; eCpsBcProfitRestoreEl.dataset.manual = '1'; }
      else { eCpsBcProfitRestoreEl.value = ''; delete eCpsBcProfitRestoreEl.dataset.manual; }
    }
    calcCPSEdit();
  }

  // 2차 성과 카드 표시 & 값 로드
  const ePerfCard = document.getElementById('e_card_perf');
  const epNormal  = document.getElementById('ep_normal');
  const epDA      = document.getElementById('ep_da');
  if (ePerfCard) {
    const showPerf = !isEditPC && !isEditCPS;
    ePerfCard.style.display = showPerf ? '' : 'none';
    if (showPerf) {
      if (epNormal) epNormal.style.display = isEditDA ? 'none' : '';
      if (epDA)     epDA.style.display     = isEditDA ? '' : 'none';
      // CPA: 2차성과 '실발송수량' → '노출수'
      const _lbl = isEditCPA ? '노출수' : '실발송수량';
      const _pa = document.getElementById('perfActualLbl'); if (_pa) _pa.textContent = _lbl;
      const _ea = document.querySelector('#ep_normal .fg:first-child .form-label'); if (_ea) _ea.textContent = _lbl;
      const _eh = document.querySelector('#ep_ctr ~ .form-hint'); if (_eh) _eh.textContent = isEditCPA ? '클릭수 ÷ 노출수 × 100' : '클릭수 ÷ 실발송 × 100';
      const setEp = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
      if (isEditDA) {
        setEp('ep_imp',      c.daImp);
        setEp('ep_da_click', c.daClick);
        setEp('ep_conv',     c.daConv);
        setEp('ep_da_rev',   c.daRev);
        epCalcDA();
      } else {
        setEp('ep_actual', c.actual);
        setEp('ep_click',  c.clicks);
        setEp('ep_ctr',    c.ctr);
        setEp('ep_db',     c.db);
        setEp('ep_dbr',    c.dbr);
        epCalcCTR();
        epCalcDBR();
      }
    }
  }

  calcEdit();
  // 성과 카드 최종 표시 확정 (calcEdit 이후 덮어쓰기 방지)
  const _ePerfFinal = document.getElementById('e_card_perf');
  if (_ePerfFinal) _ePerfFinal.style.display = isEditPC ? 'none' : '';
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-edit').classList.add('active');
  history.pushState({ screen: 'edit', id: c.id }, '', '#edit/' + c.id);
  document.getElementById('breadcrumb').innerHTML =
    `<span onclick="goScreen('campaigns')" style="cursor:pointer;color:var(--text2);">캠페인 목록</span>
     <span class="sep">›</span>
     <span onclick="cancelEdit()" style="cursor:pointer;color:var(--text2);">${_cName(c)}</span>
     <span class="sep">›</span><span class="cur">수정</span>`;
}

function _getDeptByName(name) {
  const u = USERS.find(x => x.name === name);
  if (!u || (!u.bonbu && !u.dept)) return '';
  return [u.bonbu, u.dept].filter(Boolean).join(' ');
}

function setSelectVal(id, val) {
  const sel = document.getElementById(id);
  for (let i = 0; i < sel.options.length; i++) {
    if (sel.options[i].value === val || sel.options[i].textContent === val) { sel.selectedIndex = i; return; }
  }
}

function calcEdit() {
  const s  = +document.getElementById('e_qty').value     || 0;
  const sv = +document.getElementById('e_svc').value     || 0;
  const u  = +document.getElementById('e_sellUnit').value || 0;
  const d  = +document.getElementById('e_disc').value    || 0;
  const c  = +document.getElementById('e_comm').value    || 0;
  const ag = +document.getElementById('e_agrate').value  || 0;
  const sellBillBase = document.getElementById('e_sellBillBase')?.value || 'actual';
  const buyBillBase  = document.getElementById('e_buyBillBase')?.value  || 'actual';
  const svcApplyAdvE   = document.getElementById('e_svcApplyAdv')?.checked   ?? true;
  const svcApplyMediaE = document.getElementById('e_svcApplyMedia')?.checked ?? false;
  // 수정 시 actual 값은 캠페인에서 가져옴 (currentDetailIdx 기준)
  const cActual = (DATA[currentDetailIdx]?.actual) || 0;
  const sellBase = sellBillBase === 'sched' ? s : (cActual || s);
  const buyBase  = buyBillBase  === 'sched' ? s : (cActual || s);
  const sellBill = Math.max(0, sellBase - (svcApplyAdvE   ? sv : 0));
  const buyBill  = Math.max(0, buyBase  - (svcApplyMediaE ? sv : 0));
  // 정산기준 hint 업데이트
  const eSellHint = document.getElementById('e_sellBillQtyHint');
  if (eSellHint) eSellHint.textContent = s ? `정산수량: ${sellBill.toLocaleString()} 건` : '정산수량: —';
  const eBuyHint = document.getElementById('e_buyBillQtyHint');
  if (eBuyHint) eBuyHint.textContent = s ? `인정수량: ${buyBill.toLocaleString()} 건` : '인정수량: —';
  const eu   = d > 0 ? d : u;
  const buyU = u ? Math.round(u * (1 - c / 100)) : 0;
  const eBuyEl = document.getElementById('e_buyUnit');
  if (eBuyEl && !eBuyEl.dataset.manual) eBuyEl.value = u ? buyU : '';
  const curBuyU = eBuyEl?.dataset.manual ? (+eBuyEl.value || buyU) : buyU;
  const adc  = sellBill * u;
  const real = sellBill * eu;
  const eAdcEl = document.getElementById('e_adcost');
  if (eAdcEl && !eAdcEl.dataset.manual) eAdcEl.value = adc || '';
  const eBillAmt = document.getElementById('e_billamt');
  if (eBillAmt && !eBillAmt.dataset.manual) eBillAmt.value = real || '';
  const curAdc  = eAdcEl?.dataset.manual  ? +eAdcEl.value  : adc;
  const curReal = eBillAmt?.dataset.manual ? +eBillAmt.value : real;
  const buyAmtCalc = curBuyU * buyBill;
  const eBuyAmtEl = document.getElementById('e_buyAmt');
  if (eBuyAmtEl && !eBuyAmtEl.dataset.manual) eBuyAmtEl.value = buyBill ? buyAmtCalc : '';
  const curBuyAmt = eBuyAmtEl?.dataset.manual ? +eBuyAmtEl.value : buyAmtCalc;
  const rev  = curReal - curBuyAmt;
  const agf  = curReal * (ag / 100);
  const prf  = rev - agf;
  const eRevEl = document.getElementById('e_rev');
  if (eRevEl && !eRevEl.dataset.manual) eRevEl.value = rev || '';
  const ePrfEl = document.getElementById('e_profit');
  if (ePrfEl && !ePrfEl.dataset.manual) ePrfEl.value = prf || '';
}

function submitEdit() {
  // 집행기간 검증 (DA·IPTV·CPA) — 종료일이 시작일보다 빠르면 저장하지 않고 수정 화면에 머문다
  if (['DA','IPTV','CPA'].includes(document.getElementById('e_product')?.value) && _daRangeInvalid('e', true)) {
    toast('⚠ 종료일이 시작일보다 빠릅니다. 기간을 확인해주세요', 'warn');
    document.getElementById('e_da_eday')?.focus();
    return;
  }
  const _topbarEl = document.querySelector('.topbar');
  const _topbarPrev = _topbarEl.style.display;
  _topbarEl.style.display = '';
  const c = DATA[currentDetailIdx];
  const _origCamp = { ...c }; // 정산값 경고에서 취소하면 되돌릴 원본
  // 변경 전 스냅샷 (이력용) — id/regDate/regUser 등 등록 메타데이터를 제외한 모든 필드 추적
  const _histSkip = new Set(['id','regDate','regUser']);
  const _histVal = (v) => Array.isArray(v) ? (v.length ? `이미지 ${v.length}장` : '') : String(v ?? '');
  const snap = {};
  Object.keys(c).forEach(k => { if (!_histSkip.has(k)) snap[k] = _histVal(c[k]); });

  c.promo    = document.getElementById('e_adpromo').value;
  c.cat      = document.getElementById('e_cat').value;
  c.product  = document.getElementById('e_product').value;
  c.ops      = document.getElementById('e_ops').value;
  c.media    = document.getElementById('e_media').value;
  c.seller   = document.getElementById('e_seller').value;
  c.content  = document.getElementById('e_content').value || document.getElementById('e_content_text').value;
  c.adv      = c.seller;
  c.dept     = _getDeptByName(c.ops);
  c.target   = document.getElementById('e_target').value;
  c.dtarget  = document.getElementById('e_dtarget').value;

  const isEditDA  = ['DA','IPTV'].includes(c.product);
  const isEditPC  = c.product === '퍼미션콜';
  const isEditCPA = c.product === 'CPA';
  const isEditCPS = c.product === 'CPS';
  if (isEditDA) {
    const yr  = document.getElementById('e_da_year').value;
    const mo  = document.getElementById('e_da_month').value;
    const day = document.getElementById('e_da_day')?.value || '01';
    c.date       = `${yr}-${mo}-${day} 00:00`;
    const eyr = document.getElementById('e_da_eyear')?.value || yr;
    c.dateEnd    = `${eyr}-${document.getElementById('e_da_emonth')?.value || mo}-${document.getElementById('e_da_eday')?.value || '01'}`;
    c.stlMonth   = _daStlGet('e') || c.stlMonth || '';
    c.daAdcost   = +document.getElementById('e_da_adcost').value  || 0;
    c.daBillBase = document.getElementById('e_da_billbase')?.value || '';
    c.daFeeYn    = document.getElementById('e_da_fee_yn')?.value   || '';
    c.comm       = +document.getElementById('e_da_comm')?.value    || 0;
    c.agrate     = +document.getElementById('e_da_agrate')?.value  || 0;
    c.buyUnit    = +document.getElementById('e_da_buyUnit')?.value || Math.round(c.daAdcost * (1 - c.comm / 100));
    // 매출수익·이익 수기입력 저장(비우면 null=자동계산). ??/0 보존 위해 || 아님
    { const re = document.getElementById('e_da_rev');    c.revFixed    = (re?.dataset.manual && re.value !== '') ? +re.value : null; }
    { const pe = document.getElementById('e_da_profit'); c.profitFixed = (pe?.dataset.manual && pe.value !== '') ? +pe.value : null; }
    c.billBase     = 'da';
    c.sellBillBase = '';
    c.buyBillBase  = '';
    c.daImage = [..._daEditImagesBase64];
    if (c.status !== '성과입력완료') c.status = '성과입력대기';
  } else if (isEditPC) {
    const yr = document.getElementById('e_da_year').value;
    const mo = document.getElementById('e_da_month').value;
    c.date      = `${yr}-${mo}-01 00:00`;
    c.pcAdvUnit = +document.getElementById('e_pc_adv_unit').value  || 0;
    c.pcOhcCost = +document.getElementById('e_pc_ohc_cost').value  || 0;
    c.pcDnuUnit = 5500;
    c.pcInflow  = +document.getElementById('e_pc_inflow').value    || 0;
    c.pcAgree      = +document.getElementById('e_pc_agree').value   || 0;
    c.agrate       = 0; // 정산에서 대행료 미사용(CPS와 동일) — 대행사 통한 퍼미션콜 생기면 _stlAmt부터 고칠 것
    c.sellBillBase = '';
    c.buyBillBase  = '';
    c.status    = '성과입력완료';
  } else if (isEditCPA) {
    const yr  = document.getElementById('e_da_year').value;
    const mo  = document.getElementById('e_da_month').value;
    const day = document.getElementById('e_da_day')?.value || '01';
    c.date    = `${yr}-${mo}-${day} 00:00`;
    const eyr = document.getElementById('e_da_eyear')?.value || yr;
    c.dateEnd = `${eyr}-${document.getElementById('e_da_emonth')?.value || mo}-${document.getElementById('e_da_eday')?.value || day}`;
    c.stlMonth = _daStlGet('e') || c.stlMonth || '';
    c.sellUnit  = +document.getElementById('e_cpa_unit').value     || 0;
    c.billBase  = document.getElementById('e_cpa_billbase')?.value || '';
    c.cpaFeeYn  = document.getElementById('e_cpa_fee_yn')?.value   || '';
    c.comm      = +document.getElementById('e_cpa_comm')?.value    || 0;
    c.agrate    = +document.getElementById('e_cpa_agrate')?.value  || 0;
    // 매입단가: 수기입력 시 고정, 아니면 자동계산
    const eCpaBuyUnitEl = document.getElementById('e_cpa_buyUnit');
    c.buyUnit   = eCpaBuyUnitEl?.dataset.manual ? (+eCpaBuyUnitEl.value || 0) : Math.round(c.sellUnit * (1 - c.comm / 100));
    // 광고비·매출수익·이익: 수기입력 시 Fixed에 저장
    const eCpaAdcEl = document.getElementById('e_cpa_adcost');
    const eCpaRevEl = document.getElementById('e_cpa_rev');
    const eCpaPrfEl = document.getElementById('e_cpa_profit');
    c.adcostFixed  = (eCpaAdcEl?.dataset.manual && eCpaAdcEl.value !== '') ? +eCpaAdcEl.value : null;
    c.revFixed     = (eCpaRevEl?.dataset.manual && eCpaRevEl.value !== '') ? +eCpaRevEl.value : null;
    c.profitFixed  = (eCpaPrfEl?.dataset.manual && eCpaPrfEl.value !== '') ? +eCpaPrfEl.value : null; // 빈칸이면 자동계산(null) — 예전엔 0으로 저장됐음
    c.amtFixed     = null;
    const eCpaBuyAmtEl = document.getElementById('e_cpa_buyAmt');
    c.buyAmtFixed  = (eCpaBuyAmtEl?.dataset.manual && eCpaBuyAmtEl.value !== '') ? +eCpaBuyAmtEl.value : null;
    c.sellBillBase = '';
    c.buyBillBase  = '';
    c.svc       = 0;
    c.disc      = 0;
  } else if (isEditCPS) {
    const execYr = document.getElementById('e_cps_exec_year')?.value  || document.getElementById('e_da_year').value;
    const execMo = document.getElementById('e_cps_exec_month')?.value || document.getElementById('e_da_month').value;
    c.date          = `${execYr}-${execMo}-01 00:00`;
    const stlYr = document.getElementById('e_cps_stl_year')?.value;
    const stlMo = document.getElementById('e_cps_stl_month')?.value;
    c.stlMonth      = (stlYr && stlMo) ? `${stlYr}-${stlMo}` : '';
    c.cpsFinalSales = +document.getElementById('e_cps_final_sales')?.value || 0;
    c.cpsTotalComm  = +document.getElementById('e_cps_total_comm')?.value  || 0;
    c.cpsMediaComm  = +document.getElementById('e_cps_media_comm')?.value  || 0;
    c.sellUnit = 0; c.buyUnit = 0; c.qty = 0; c.svc = 0; c.disc = 0;
    c.comm = 0; c.agrate = 0; c.sellBillBase = ''; c.buyBillBase = '';
    c.adcostFixed = 0; c.amtFixed = 0; c.buyAmtFixed = 0; c.revFixed = 0;
    const eCpsBcProfitEl = document.getElementById('e_cps_bc_profit');
    c.profitFixed = (eCpsBcProfitEl?.dataset.manual && eCpsBcProfitEl.value !== '') ? +eCpsBcProfitEl.value : null;
    c.status = '성과입력완료';
  } else {
    c.date     = _getDateTime('e');
    c.qty      = +document.getElementById('e_qty').value    || c.qty;
    c.svc      = +document.getElementById('e_svc').value;
    c.sellUnit = +document.getElementById('e_sellUnit').value;
    c.buyUnit  = +document.getElementById('e_buyUnit').value;
    c.disc     = +document.getElementById('e_disc').value;
    c.comm     = +document.getElementById('e_comm').value;
    c.agrate   = +document.getElementById('e_agrate').value;
    c.sellBillBase  = document.getElementById('e_sellBillBase')?.value || 'actual';
    c.buyBillBase   = document.getElementById('e_buyBillBase')?.value  || 'actual';
    c.svcApplyAdv   = document.getElementById('e_svcApplyAdv')?.checked   ?? true;
    c.svcApplyMedia = document.getElementById('e_svcApplyMedia')?.checked ?? false;
    c.msg      = document.getElementById('e_msg').value;
    const eAdcEl2    = document.getElementById('e_adcost');
    const eAmtEl2    = document.getElementById('e_billamt');
    const eBuyAmtEl2 = document.getElementById('e_buyAmt');
    const eRevEl2    = document.getElementById('e_rev');
    const ePrfEl2    = document.getElementById('e_profit');
    const _fixedVal = (el) => (el?.dataset.manual && el.value !== '') ? +el.value : null;
    c.adcostFixed  = _fixedVal(eAdcEl2);
    c.amtFixed     = _fixedVal(eAmtEl2);
    c.buyAmtFixed  = _fixedVal(eBuyAmtEl2);
    c.revFixed     = _fixedVal(eRevEl2);
    c.profitFixed  = _fixedVal(ePrfEl2);
  }

  // 2차 성과 저장 (PC / CPS 제외)
  if (!isEditPC && !isEditCPS) {
    const _epVal = id => document.getElementById(id)?.value ?? '';
    const _epNum = id => { const v = _epVal(id); return v !== '' ? Number(v)      : null; };
    const _epFlt = id => { const v = _epVal(id); return v !== '' ? parseFloat(v)  : null; };
    if (isEditDA) {
      // 빈 칸은 null(미입력) — 예전엔 `|| 0`이라 빈 칸이 0으로 저장돼 "실제 0"과 구분이 안 됐다
      c.daImp   = _epNum('ep_imp');
      c.daClick = _epNum('ep_da_click');
      c.daConv  = _epNum('ep_conv');
      c.daRev   = _epNum('ep_da_rev');
    } else {
      const prevDb = c.db;
      c.actual = _epNum('ep_actual');
      c.clicks = _epNum('ep_click');
      c.ctr    = _epFlt('ep_ctr');   // "2.34%" → 2.34 (parseFloat이 % 무시)
      c.db     = _epNum('ep_db');
      c.dbr    = _epFlt('ep_dbr');
      // CPA: DB등록수 = 정산수량 자동 동기화. DB등록수가 있었다가 지워진 경우엔 정산수량도 비운다
      // (DB등록수 없이 정산수량만 있는 옛 데이터는 건드리지 않음)
      if (c.product === 'CPA') {
        if (c.db != null) c.qty = c.db;
        else if (prevDb != null && prevDb !== '') c.qty = 0;
      }
    }
    _applyPerfStatus(c);
  }

  // 정산값 이상 점검 — 취소하면 폼에서 옮겨 담은 값을 원래대로 되돌리고 수정 화면에 머문다
  if (!_confirmCampWarnings(c)) {
    Object.keys(c).forEach(k => { if (!(k in _origCamp)) delete c[k]; });
    Object.assign(c, _origCamp);
    _topbarEl.style.display = _topbarPrev;
    return;
  }

  // 변경된 필드만 이력 기록 — 스냅샷 이후 새로 생긴 필드까지 포함해 전부 비교
  new Set([...Object.keys(snap), ...Object.keys(c)]).forEach(k => {
    if (_histSkip.has(k)) return;
    const bv = snap[k] ?? '';
    const av = _histVal(c[k]);
    if (bv !== av) _log(c.id, 'field', k, bv, av);
  });

  _fbSaveCampaign(DATA[currentDetailIdx]);
  // 특기사항 → 이 캠페인의 '특기사항' 일지(note_<id>) 생성/갱신(비우면 삭제). onSnapshot으로 상세 일지에 반영됨
  if (typeof _plUpsertCampaignNote === 'function') _plUpsertCampaignNote(DATA[currentDetailIdx].id, document.getElementById('e_note')?.value, DATA[currentDetailIdx]);
  const _savedCampId = DATA[currentDetailIdx].id;
  history.replaceState({ screen: 'detail', id: _savedCampId }, '', '#detail/' + _savedCampId);
  openDetail(currentDetailIdx, true);
  _usageLogAction('editModalSaved');
  toast('✓ 수정사항이 저장되었습니다','ok');
}

function cancelEdit() {
  _usageLogAction('editModalCancelled');
  document.querySelector('.topbar').style.display = '';
  const _cancelCampId = DATA[currentDetailIdx]?.id;
  if (_cancelCampId) history.replaceState({ screen: 'detail', id: _cancelCampId }, '', '#detail/' + _cancelCampId);
  openDetail(currentDetailIdx, true);
}
function goDetailBack() { goScreen((_detailFromScreen && _detailFromScreen !== 'edit') ? _detailFromScreen : 'campaigns', true); }

function open2ndModal() {
  const c = DATA[currentDetailIdx];
  if (!c) return;
  if (c.status !== '성과입력대기' && c.status !== '성과입력완료') return;
  const isDA = ['DA','IPTV'].includes(c.product);
  document.getElementById('perf-normal').style.display = isDA ? 'none' : '';
  document.getElementById('perf-da').style.display     = isDA ? '' : 'none';
  if (isDA) {
    document.getElementById('p_imp').value      = c.daImp   != null ? c.daImp   : '';
    document.getElementById('p_da_click').value = c.daClick != null ? c.daClick : '';
    document.getElementById('p_conv').value     = c.daConv  != null ? c.daConv  : '';
    document.getElementById('p_da_rev').value   = c.daRev   != null ? c.daRev   : '';
    calcDaPerf();
  } else {
    const isCPA2 = c.product === 'CPA';
    const pLbl = document.getElementById('p_actualLbl');
    if (pLbl) pLbl.textContent = isCPA2 ? '노출수' : '실발송수량';
    document.getElementById('p_actual').value = c.actual != null ? c.actual : '';
    document.getElementById('p_click').value  = c.clicks != null ? c.clicks : '';
    document.getElementById('p_ctr').value    = c.ctr    != null ? c.ctr    : '';
    document.getElementById('p_db').value     = c.db     != null ? c.db     : '';
    document.getElementById('p_dbr').value    = c.dbr    != null ? c.dbr    : '';
    calcCTR();
    calcDBR();
  }
  openModal('modal2nd');
}

// ── 성과입력 단계 규칙 (2026-09-29 확정) ──
// 완료 여부는 상품별 "핵심 성과값"이 입력됐는지로만 판정한다: 문자류=실발송수량, CPA=DB등록수 — 둘 다 정산 수량이라
// 이 값 없이 완료되면 CPA는 정산탭에서 빠지고 문자류는 예약수량 기준으로 조용히 청구된다.
// DA/IPTV는 정산이 광고비(daAdcost) 고정이라 노출·클릭·전환·매출 중 아무거나 하나라도 입력되면 완료.
// 빈 값(null) = 미입력, 0 = 실제 0건(입력으로 인정). 핵심값 없이 저장하면 나머지 값만 저장하고 단계는
// 대기로 유지하며, 핵심값을 지우고 저장하면 완료 → 대기로 되돌린다. 2차 성과입력·수정 모달 공용.
// 퍼미션콜·CPS는 등록 시 금액 자체가 성과라 등록 즉시 완료 — 이 규칙에서 제외.
// 보완(2026-09-29): 문자류라도 매출 정산기준이 '예약'이면 실발송수량이 정산에 안 쓰이므로 DA처럼
// 2차 항목(실발송·클릭·DB) 중 아무거나로 완료. 그리고 정산 처리(매출/매입 계산서·입금·지급)가 하나라도
// 시작된 캠페인은 핵심값이 비어도 완료 → 대기로 내리지 않는다 — 이미 계산서가 나간 캠페인이 메모 수정
// 같은 저장 한 번에 대기로 떨어져 정산탭(문자류는 완료만 표시)에서 사라지는 걸 막기 위함.
function _perfSchedBilled(c) {
  return !['CPA','DA','IPTV','퍼미션콜','CPS'].includes(c.product)
    && (c.sellBillBase || c.billBase) === 'sched';
}
function _perfKeyLabel(c) {
  if (c.product === 'CPA') return 'DB등록수';
  if (['DA','IPTV'].includes(c.product)) return '성과(노출·클릭·전환·매출)';
  if (_perfSchedBilled(c)) return '성과(실발송·클릭·DB)';
  return '실발송수량';
}
function _perfKeyEntered(c) {
  const has = v => v != null && v !== '';
  if (['DA','IPTV'].includes(c.product)) return [c.daImp, c.daClick, c.daConv, c.daRev].some(has);
  if (_perfSchedBilled(c)) return [c.actual, c.clicks, c.db].some(has);
  return has(c.product === 'CPA' ? c.db : c.actual);
}
function _perfSettleStarted(c) {
  return !!(c.invoiceOut || c.payIn || c.invoiceIn || c.payOut);
}
function _applyPerfStatus(c) {
  if (c.product === '퍼미션콜' || c.product === 'CPS') return;
  if (_perfKeyEntered(c)) c.status = '성과입력완료';
  else if (c.status === '성과입력완료' && !_perfSettleStarted(c)) c.status = '성과입력대기';
}

function submit2nd()  {
  const c = DATA[currentDetailIdx];
  if (!c) return;
  const isDA = ['DA','IPTV'].includes(c.product);

  if (isDA) {
    const imp   = document.getElementById('p_imp').value;
    const click = document.getElementById('p_da_click').value;
    const conv  = document.getElementById('p_conv').value;
    const rev   = document.getElementById('p_da_rev').value;
    const newImp   = imp   !== '' ? Number(imp)   : null;
    const newClick = click !== '' ? Number(click) : null;
    const newConv  = conv  !== '' ? Number(conv)  : null;
    const newRev   = rev   !== '' ? Number(rev)   : null;
    if (newImp   !== c.daImp)   { _log(c.id,'perf','daImp',   String(c.daImp  ??'미입력'), newImp  !=null?newImp  +'건':'미입력'); c.daImp   = newImp; }
    if (newClick !== c.daClick) { _log(c.id,'perf','daClick', String(c.daClick??'미입력'), newClick!=null?newClick+'건':'미입력'); c.daClick = newClick; }
    if (newConv  !== c.daConv)  { _log(c.id,'perf','daConv',  String(c.daConv ??'미입력'), newConv !=null?newConv +'건':'미입력'); c.daConv  = newConv; }
    if (newRev   !== c.daRev)   { _log(c.id,'perf','daRev',   String(c.daRev  ??'미입력'), newRev  !=null?newRev  +'원':'미입력'); c.daRev   = newRev; }
    const prevStatus = c.status;
    _applyPerfStatus(c);
    if (c.status !== prevStatus) _log(c.id,'field','status', prevStatus, c.status);
    _fbSaveCampaign(c);
    closeModal('modal2nd');
    openDetail(currentDetailIdx, true);
    toast(_perfKeyEntered(c) ? '✓ DA 성과가 저장되었습니다' : '✓ 저장했습니다 (성과 미입력 — 성과입력대기 유지)', 'ok');
    return;
  }

  const actual = document.getElementById('p_actual').value;
  const click  = document.getElementById('p_click').value;
  const ctr    = document.getElementById('p_ctr').value;
  const db     = document.getElementById('p_db').value;
  const dbr    = document.getElementById('p_dbr').value;
  // DATA 업데이트 (변경된 필드만 이력 기록)
  if (c) {
    const prevDb    = c.db;
    const newActual = actual !== '' ? Number(actual) : null;
    const newClicks = click  !== '' ? Number(click)  : null;
    const newCtr    = ctr    !== '' ? parseFloat(ctr): null;
    const newDb     = db     !== '' ? Number(db)     : null;
    const newDbr    = dbr    !== '' ? parseFloat(dbr): null;

    if (newActual !== c.actual) { _log(c.id,'perf','actual', String(c.actual??'미입력'), newActual!=null?newActual+'건':'미입력'); c.actual = newActual; }
    if (newClicks !== c.clicks) { _log(c.id,'perf','clicks', String(c.clicks??'미입력'), newClicks!=null?newClicks+'건':'미입력'); c.clicks = newClicks; }
    if (newCtr    !== c.ctr)    { _log(c.id,'perf','ctr',    String(c.ctr??'미입력'),    newCtr!=null?newCtr+'%':'미입력');        c.ctr    = newCtr; }
    if (newDb     !== c.db)     { _log(c.id,'perf','db',     String(c.db??'미입력'),     newDb!=null?newDb+'건':'미입력');         c.db     = newDb; }
    if (newDbr    !== c.dbr)    { _log(c.id,'perf','dbr', String(c.dbr??'미입력'), newDbr!=null?newDbr+'%':'미입력'); c.dbr = newDbr; }
    // CPA: DB등록수 = 정산수량 자동 동기화
    if (c.product === 'CPA' && c.db != null) { const prevQty = c.qty; c.qty = c.db; if (prevQty !== c.qty) _log(c.id,'field','qty', String(prevQty??''), String(c.qty)); }
    // DB등록수를 지운 경우 정산수량도 비움 — CPA 정산수량은 DB등록수 복사본이라 따로 남으면 정산탭에 옛 수량으로 계속 잡힌다
    else if (c.product === 'CPA' && prevDb != null && prevDb !== '' && c.qty) { _log(c.id,'field','qty', String(c.qty), '0'); c.qty = 0; }
    const prevStatus = c.status;
    _applyPerfStatus(c);
    if (c.status !== prevStatus) _log(c.id,'field','status', prevStatus, c.status);
  }

  _fbSaveCampaign(DATA[currentDetailIdx]);
  closeModal('modal2nd');
  openDetail(currentDetailIdx, true);
  toast(_perfKeyEntered(c) ? '✓ 성과 데이터가 저장되었습니다' : `✓ 저장했습니다 (${_perfKeyLabel(c)} 미입력 — 성과입력대기 유지)`, 'ok');
}
// ── 수정화면 성과 자동계산 ──────────────────────────
// CPA: DB등록수(#ep_db)를 입력하는 즉시 정산수량(#e_cpa_qty)에 반영하고 광고비·매입액·이익 자동계산을 다시 돌린다.
// 예전엔 저장해야만 맞춰져서 수정 화면의 금액이 옛 정산수량 기준으로 보였다(2026-09-29).
// DB등록수를 비우면 — 원래 DB등록수가 없던 옛 데이터는 저장된 정산수량을 그대로 보여준다(저장 시에도 유지되므로).
function epSyncCpaQty() {
  if (document.getElementById('e_product')?.value !== 'CPA') return;
  const qtyEl = document.getElementById('e_cpa_qty');
  if (!qtyEl) return;
  const v = document.getElementById('ep_db')?.value ?? '';
  const c = DATA[currentDetailIdx] || {};
  qtyEl.value = v !== '' ? v : ((c.db == null || c.db === '') ? (c.qty || '') : '');
  calcCPAEdit();
}
function epCalcCTR() {
  const actual = parseFloat(document.getElementById('ep_actual')?.value) || 0;
  const click  = parseFloat(document.getElementById('ep_click')?.value)  || 0;
  const el = document.getElementById('ep_ctr');
  if (el) el.value = actual > 0 ? (click / actual * 100).toFixed(2) + '%' : '';
}
function epCalcDBR() {
  const click = parseFloat(document.getElementById('ep_click')?.value) || 0;
  const db    = parseFloat(document.getElementById('ep_db')?.value)    || 0;
  const el = document.getElementById('ep_dbr');
  if (el) el.value = click > 0 ? (db / click * 100).toFixed(2) + '%' : '';
}
function epCalcDA() {
  const imp   = parseFloat(document.getElementById('ep_imp')?.value)      || 0;
  const click = parseFloat(document.getElementById('ep_da_click')?.value) || 0;
  const conv  = parseFloat(document.getElementById('ep_conv')?.value)     || 0;
  const rev   = parseFloat(document.getElementById('ep_da_rev')?.value)   || 0;
  const ctrEl  = document.getElementById('ep_da_ctr');
  const cpaEl  = document.getElementById('ep_da_cpa');
  const roasEl = document.getElementById('ep_da_roas');
  const c = DATA[currentDetailIdx];
  const adcost = c ? (c.daAdcost || 0) : 0;
  if (ctrEl)  ctrEl.value  = imp  > 0 ? (click / imp  * 100).toFixed(2) + '%' : '';
  if (cpaEl)  cpaEl.value  = conv > 0 ? Math.round(rev / conv).toLocaleString() + '원' : '';
  if (roasEl) roasEl.value = adcost > 0 ? (rev / adcost * 100).toFixed(1) + '%' : '';
}

function openDelModal() {
  const c = DATA[currentDetailIdx];
  if (!c) return;
  document.getElementById('delName').textContent = _cName(c);
  openModal('modalDel');
}

function confirmDel() {
  const c = DATA[currentDetailIdx];
  if (c) {
    _fbSaveDeletedCampaign({ ...c, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—' });
    _fbDeleteCampaign(c.id);
    DATA.splice(currentDetailIdx, 1);
  }
  closeModal('modalDel');
  // 캠페인 목록에서 들어온 경우엔 ← 뒤로가기와 같은 경로로 돌아가 들어오기 전 필터를 되살린다
  // (openDetail이 진입 시 저장해둔 값, goScreen(skipPush=true) → _restoreFilterState).
  // 예전엔 goScreen('campaigns')로 새로 열어 필터가 전부 초기화됐다(2026-09-29, 사용자 요청).
  // 해시는 삭제된 캠페인의 #detail/ID로 남지 않게 목록으로 바꿔둔다(새로고침 시 없는 캠페인을 열려 하지 않도록).
  // (해시를 먼저 바꾸면 goScreen이 "지금 화면=campaigns"로 보고 필터를 다시 저장해버리므로 전환 후에 바꾼다)
  if (_detailFromScreen === 'campaigns') {
    goScreen('campaigns', true);
    history.replaceState({ screen: 'campaigns' }, '', '#campaigns');
  } else {
    goScreen('campaigns');
  }
  toast('🗑 캠페인이 삭제되었습니다', 'err');
}

function openEditTarget() {
  const c = DATA[currentDetailIdx] || {};
  const isDA = ['DA','IPTV'].includes(c.product);
  const hasReviewed = !!c.msgFinal;
  document.getElementById('et_target').value  = c.target  || '';
  document.getElementById('et_dtarget').value = c.dtarget || '';
  document.getElementById('et_msg').value = hasReviewed ? c.msgFinal : (c.msg || '');
  document.getElementById('et_reviewed').checked = hasReviewed;
  const etMsgSec = document.getElementById('et_msg_section');
  if (etMsgSec) etMsgSec.style.display = isDA ? 'none' : '';
  openModal('modalEditTarget');
}
function etReviewedToggle(checked) {
  const c = DATA[currentDetailIdx] || {};
  document.getElementById('et_msg').value = checked ? (c.msgFinal || '') : (c.msg || '');
}
function saveEditTarget() {
  const c = DATA[currentDetailIdx];
  if (!c) return;
  const tagsRaw    = document.getElementById('et_target').value;
  const dtargetRaw = document.getElementById('et_dtarget').value;
  const msg        = document.getElementById('et_msg').value;
  const reviewed   = document.getElementById('et_reviewed').checked;
  const newTarget  = tagsRaw;
  if (newTarget !== (c.target || '')) _log(c.id, 'field', 'target', c.target || '', newTarget);
  c.target = newTarget;
  if (dtargetRaw !== (c.dtarget || '')) _log(c.id, 'field', 'dtarget', c.dtarget || '', dtargetRaw);
  c.dtarget = dtargetRaw;
  if (reviewed) {
    if (msg !== (c.msgFinal || '')) _log(c.id, 'field', 'msgFinal', c.msgFinal || '', msg);
    c.msgFinal = msg;
  } else {
    if (msg !== (c.msg || '')) _log(c.id, 'field', 'msg', c.msg || '', msg);
    c.msg = msg;
  }
  const tags = c.target.split('\n').map(t => t.trim()).filter(Boolean);
  document.getElementById('dTarget').innerHTML = tags.length
    ? tags.map(t => `<span class="tag">${t}</span>`).join('')
    : '<span style="color:var(--text3);">—</span>';
  const dtargetEl2 = document.getElementById('dDtarget');
  if (dtargetEl2) { const dtags2 = (c.dtarget||'').split('\n').map(t=>t.trim()).filter(Boolean); dtargetEl2.innerHTML = dtags2.length ? dtags2.map(t=>`<span class="tag">${t}</span>`).join('') : '<span style="color:var(--text3);">—</span>'; }
  document.getElementById('dMsg').innerHTML     = _linkify(c.msg || '');
  document.getElementById('dMsgFinal').innerHTML = c.msgFinal ? _linkify(c.msgFinal) : '<span style="color:var(--text3);font-size:12px;">아직 검수완료된 문구가 없습니다.</span>';
  msgTabSwitch(c.msgFinal ? 'final' : 'draft');
  _fbSaveCampaign(c);
  closeModal('modalEditTarget');
  toast(reviewed ? '✓ 검수완료 문구가 저장되었습니다' : '✓ 타겟 & 문구가 저장되었습니다', 'ok');
}

function msgTabSwitch(tab) {
  document.getElementById('msg-tab-draft').classList.toggle('active', tab === 'draft');
  document.getElementById('msg-tab-final').classList.toggle('active', tab === 'final');
  document.getElementById('dMsg').style.display      = tab === 'draft' ? '' : 'none';
  document.getElementById('dMsgFinal').style.display = tab === 'final' ? '' : 'none';
}


// ══════════════════════════════════════════
// CALENDAR
// ══════════════════════════════════════════
let calView = 'month';
let calDate = new Date(); // 기준 날짜
let calY = calDate.getFullYear(), calM = calDate.getMonth() + 1;
let calProductTab = 'sms'; // 'sms' | 'da'
// 캘린더 탭별 상품 — 기간형 탭(cpt-da)은 시작~종료 막대로 그리는 DA·IPTV·CPA, 문자 탭은 그 외 전부.
// CPS·퍼미션콜은 날짜가 월초(-01 00:00)로 저장되는 월 정산 데이터라 문자 탭의 매달 1일 칸에 모여 표시된다
// (사용자 요청 2026-09-29 — 월 정산 건을 1일에 한데 모아 보기). 기간형 탭에 넣으면 1일짜리 막대가 매체 수만큼 쌓여 제외.
const CAL_PERIOD_PRODUCTS = ['DA', 'IPTV', 'CPA'];
const _calInSmsTab = prod => !CAL_PERIOD_PRODUCTS.includes(prod);

function _evColor(ev) {
  if (ev.idx !== null && DATA[ev.idx]) return _categoryColor(_getCat(DATA[ev.idx]));
  return ev.c || '#868e96';
}

// CAL_EVENTS는 DATA에서 동적으로 생성 — 별도 등록 불필요
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
const DAY_KO = ['일','월','화','수','목','금','토'];

function _dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function _getFilteredEvents(key) {
  const catF     = document.getElementById('calFilterCat')?.value    || '';
  const mediaF   = document.getElementById('calFilterMedia')?.value  || '';
  const cbqF     = document.getElementById('calFilterCBQ')?.value || '';
  const mgrF     = document.getElementById('calFilterMgr')?.value    || '';
  const { bonbu: bonbuF, team: teamF } = _parseOrgFilter(document.getElementById('calFilterOrg')?.value || '');

  // 탭별 상품 필터 + 날짜 매칭
  const isDA = calProductTab === 'da';
  const evts = DATA
    .map((c, idx) => ({ t: '', idx }))
    .filter(ev => {
      const c = DATA[ev.idx];
      if (!c) return false;
      const prod = c.product || '';
      if (isDA) {
        // 기간형 탭: DA·IPTV·CPA, 날짜 범위 내 포함 여부
        if (!CAL_PERIOD_PRODUCTS.includes(prod)) return false;
        const startKey = (c.date || '').slice(0, 10);
        const endKey   = (c.dateEnd || startKey).slice(0, 10);
        return key >= startKey && key <= endKey;
      } else {
        // 문자광고 탭: 기간형 상품(DA·IPTV·CPA) 제외, 시작일 기준 — CPS·퍼미션콜은 매달 1일에 표시
        if (!_calInSmsTab(prod)) return false;
        return (c.date || '').startsWith(key);
      }
    });

  // 칸 안 순서: CPS → 퍼미션콜 → 나머지(문자광고), 같은 그룹 안에서는 발송일시순(사용자 요청 2026-09-29)
  const _calProdRank = prod => prod === 'CPS' ? 0 : prod === '퍼미션콜' ? 1 : 2;
  const sortEvts = arr => arr.slice().sort((a, b) => {
    const ra = _calProdRank(DATA[a.idx]?.product), rb = _calProdRank(DATA[b.idx]?.product);
    if (ra !== rb) return ra - rb;
    const da = DATA[a.idx]?.date || '';
    const db = DATA[b.idx]?.date || '';
    return da < db ? -1 : da > db ? 1 : 0;
  });

  if (!catF && !mediaF && !cbqF && !mgrF && !bonbuF && !teamF) return sortEvts(evts);
  return sortEvts(evts.filter(ev => {
    const c = DATA[ev.idx];
    if (!c) return false;
    if (catF     && _getCat(c)      !== catF)     return false;
    if (mediaF   && c.media         !== mediaF)   return false;
    if (cbqF && !_calCBMatch(c, cbqF)) return false;
    if (mgrF     && c.ops           !== mgrF)     return false;
    if (teamF || bonbuF) {
      const opsUser = USERS.find(u => u.name === c.ops);
      const opsTeam  = opsUser ? opsUser.dept  : c.dept;
      const opsBonbu = opsUser ? opsUser.bonbu : null;
      if (teamF  && opsTeam  !== teamF)  return false;
      if (bonbuF) {
        if (opsBonbu) {
          if (opsBonbu !== bonbuF) return false;
        } else {
          // ops 사용자 못찾으면 c.dept로 본부 소속 확인
          const org = ORG_STRUCTURE.find(o => o.bonbu === bonbuF);
          if (!org || !org.teams.includes(opsTeam)) return false;
        }
      }
    }
    return true;
  }));
}

function setCalProductTab(tab) {
  calProductTab = tab;
  localStorage.setItem('calProductTab', tab);
  document.getElementById('cpt-sms').classList.toggle('active', tab === 'sms');
  document.getElementById('cpt-da').classList.toggle('active',  tab === 'da');
  renderCalendar();
}

function setCalView(v) {
  calView = v;
  if (v === 'day' || v === 'week') {
    calDate = new Date();
    calY = calDate.getFullYear();
    calM = calDate.getMonth() + 1;
  }
  document.querySelectorAll('.view-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('vt-' + v).classList.add('active');
  renderCalendar();
}

function goToday() {
  const t = new Date();
  calDate = new Date(t);
  calY = t.getFullYear();
  calM = t.getMonth() + 1;
  renderCalendar();
}

// 피커를 열 때 현재 보고 있는 연/월이 미리 채워져 있도록, calTitle을 갱신하는 3곳
// (월/주/일 뷰 렌더 함수) 전부에서 이것도 같이 호출해 <input type="month"> 값을 맞춰둔다.
function _calSyncTitleInput() {
  const inp = document.getElementById('cal-title-input');
  if (inp) inp.value = `${calY}-${String(calM).padStart(2, '0')}`;
}
// #calTitle 클릭 시 뜨는 <input type="month"> 네이티브 피커에서 연/월을 고르면 호출됨.
// 일/주 뷰에서는 calDate의 "일"은 유지하고 연/월만 옮긴다(그 달 마지막 날을 넘지 않게 clamp).
function _calMonthPicked(val) {
  if (!val) return;
  const [y, m] = val.split('-').map(Number);
  const day = calView === 'month' ? 1 : Math.min(calDate.getDate(), new Date(y, m, 0).getDate());
  calDate = new Date(y, m - 1, day);
  calY = y;
  calM = m;
  renderCalendar();
}

function changeNav(d) {
  if (calView === 'month') {
    calDate = new Date(calY, calM - 1 + d, 1);
  } else if (calView === 'week') {
    calDate = new Date(calDate.getTime() + d * 7 * 86400000);
  } else {
    calDate = new Date(calDate.getTime() + d * 86400000);
  }
  calY = calDate.getFullYear();
  calM = calDate.getMonth() + 1;
  renderCalendar();
}

function _makeEvtEl(ev) {
  const el = document.createElement('div');
  el.className = 'cal-evt';
  el.style.background = _evColor(ev) + '80';
  el.style.color = '#333';
  const c = ev.idx !== null ? DATA[ev.idx] : null;
  const label = c ? _cName(c) : ev.t;
  const time  = (['DA','IPTV'].includes(c?.product)) ? '' : (c?.date ? c.date.split(' ')[1] || '' : '');
  el.textContent = time ? `[${time}] ${label}` : label;
  el.title = label;
  el.onclick = e => { e.stopPropagation(); ev.idx !== null ? openCalPreview(ev.idx) : toast(label + ' 클릭됨', 'ok'); };
  return el;
}

function _formatDate(dateStr) {
  if (!dateStr) return '—';
  const [datePart, timePart] = dateStr.split(' ');
  const d = new Date(datePart);
  const day = ['일','월','화','수','목','금','토'][d.getDay()];
  return `${datePart} (${day})${timePart ? ' ' + timePart : ''}`;
}
function openImgNewTab(b64) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html><head><title>소재 이미지</title><style>body{margin:0;background:#111;display:flex;justify-content:center;align-items:flex-start;}img{max-width:100%;height:auto;display:block;}</style></head><body><img src="${b64}"></body></html>`);
  win.document.close();
}

function _formatDateRange(c) {
  if ((['DA','IPTV'].includes(c.product) || c.product === 'CPA') && c.dateEnd) {
    const sp = (c.date    || '').split('-');
    const ep = (c.dateEnd || '').split('-');
    if (sp.length >= 3 && ep.length >= 3)
      return `${sp[0]}년 ${+sp[1]}월 ${+sp[2].split(' ')[0]}일 ~ ${ep[0]}년 ${+ep[1]}월 ${+ep[2]}일`;
  }
  return _formatDate(c.date);
}

function openCalPreview(idx) {
  const c = DATA[idx];
  if (!c) return;
  document.getElementById('cp-name').textContent     = _cName(c);
  document.getElementById('cp-promo').textContent    = c.promo || '—';
  document.getElementById('cp-cat').textContent      = _getCat(c) || '—';
  const cpDateLbl = document.getElementById('cp-date-lbl');
  if (cpDateLbl) cpDateLbl.textContent = ['DA','IPTV'].includes(c.product) ? '노출기간' : (c.product === 'CPA' && c.dateEnd ? '발송기간' : '발송일시');
  document.getElementById('cp-date').textContent = _formatDateRange(c);
  document.getElementById('cp-product').textContent  = c.product || '—';
  const cpSellerEl = document.getElementById('cp-seller');
  if (cpSellerEl) {
    const contractLabel = c.contract ? `<span style="font-size:11px;color:var(--text3);background:var(--bg2);border:1px solid var(--border);border-radius:4px;padding:1px 6px;margin-left:6px;">${c.contract}</span>` : '';
    cpSellerEl.innerHTML = _escHtml(c.seller || c.adv || '—') + contractLabel;
  }
  document.getElementById('cp-ops').textContent      = c.ops || '—';
  document.getElementById('cp-status').innerHTML     = `<span class="badge b-${c.status}">${c.status}</span>`;
  document.getElementById('cp-id').textContent       = c.id || '—';
  const cpTargetEl = document.getElementById('cp-target');
  if (cpTargetEl) {
    // target은 자유텍스트 여러 줄이라 이 요약 모달에는 첫 줄만 보여주고, 뒤에 더 있으면 상세보기로
    // 유도하는 말줄임표만 붙인다(전체 내용은 상세보기 화면에서 확인).
    const targetLines = (c.target || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    cpTargetEl.textContent = targetLines.length ? (targetLines[0] + (targetLines.length > 1 ? ' …' : '')) : '—';
  }
  document.getElementById('cp-detail-btn').onclick   = () => { closeModal('modalCalPreview'); openDetail(idx); };
  openModal('modalCalPreview');
}

function _populateCalFilters() {
  // 선택된 통합검색 값이 더 이상 유효하지 않으면 비움
  const cbqHidden = document.getElementById('calFilterCBQ');
  if (cbqHidden && cbqHidden.value && !_calCBItems().includes(cbqHidden.value)) _fcClear('calFilterCBQ');
  // 본부/팀 통합 드롭다운 초기화 (최초 1회)
  const orgSel = document.getElementById('calFilterOrg');
  if (orgSel && !orgSel.dataset.init) {
    orgSel.innerHTML = '<option value="">본부/팀 전체</option>' + _buildOrgSelectHTML();
    orgSel.dataset.init = '1';
  }
  // 초기화 버튼 표시 여부
  const anyActive = ['calFilterCat','calFilterMedia','calFilterCBQ','calFilterOrg','calFilterMgr']
    .some(id => document.getElementById(id)?.value);
  const resetBtn = document.getElementById('calResetBtn');
  if (resetBtn) resetBtn.style.display = anyActive ? '' : 'none';
}

function resetCalFilters() {
  ['calFilterCat','calFilterMedia','calFilterCBQ','calFilterOrg','calFilterMgr']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  _fcClear('calFilterMedia'); _fcClear('calFilterCBQ');
  renderCalendar();
}

function openCalDayModal(key) {
  const evts = _getFilteredEvents(key);
  const d = new Date(key + 'T00:00:00');
  const dayNames = ['일','월','화','수','목','금','토'];
  document.getElementById('cdm-title').textContent = `${key} (${dayNames[d.getDay()]}) 전체 일정`;
  const list = document.getElementById('cdm-list');
  list.innerHTML = '';
  if (evts.length === 0) {
    list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:20px 0;font-size:13px;">일정이 없습니다.</div>';
  } else {
    evts.forEach(ev => {
      const c = ev.idx !== null ? DATA[ev.idx] : null;
      const label = c ? _cName(c) : ev.t;
      const time  = c?.date ? c.date.split(' ')[1] || '' : '';
      const row = document.createElement('div');
      row.className = 'cdm-row';
      row.innerHTML =
        `<span class="cdm-dot" style="background:${_evColor(ev)};"></span>` +
        `<span class="cdm-time">${time||'—'}</span>` +
        `<span class="cdm-label">${label}</span>` +
        (c ? `<span class="badge b-${c.status}">${c.status}</span>` : '');
      if (ev.idx !== null) row.onclick = () => { closeModal('modalCalDayEvts'); openCalPreview(ev.idx); };
      list.appendChild(row);
    });
  }
  openModal('modalCalDayEvts');
}

function renderCalendar() {
  _campEnsureYearLoaded(calY, 'screen-calendar');
  _populateCalFilters();
  if (calView === 'month')     renderMonthView();
  else if (calView === 'week') renderWeekView();
  else                         renderDayView();
  _updateCalMeta();
}

function _updateCalMeta() {
  const catF     = document.getElementById('calFilterCat')?.value     || '';
  const mediaF   = document.getElementById('calFilterMedia')?.value   || '';
  const cbqF     = document.getElementById('calFilterCBQ')?.value || '';
  const mgrF     = document.getElementById('calFilterMgr')?.value     || '';
  const { bonbu: bonbuF, team: teamF } = _parseOrgFilter(document.getElementById('calFilterOrg')?.value || '');
  const yearStr  = String(calY);
  const monthStr = String(calM).padStart(2, '0');
  const prefix   = `${yearStr}-${monthStr}`;

  const isDATab = calProductTab === 'da';
  const monthStart = prefix + '-01';
  const monthEnd   = prefix + '-' + String(new Date(calY, calM, 0).getDate()).padStart(2, '0');
  const visible = DATA.filter(c => {
    const prod = c.product || '';
    if (isDATab) {
      if (!CAL_PERIOD_PRODUCTS.includes(prod)) return false;
      const startKey = (c.date    || '').slice(0, 10);
      const endKey   = (c.dateEnd || startKey).slice(0, 10);
      if (endKey < monthStart || startKey > monthEnd) return false;
    } else {
      if (!_calInSmsTab(prod)) return false;
      if (!(c.date || '').startsWith(prefix)) return false;
    }
    if (catF     && _getCat(c)      !== catF)     return false;
    if (mediaF   && c.media         !== mediaF)   return false;
    if (cbqF && !_calCBMatch(c, cbqF)) return false;
    if (mgrF     && c.ops           !== mgrF)     return false;
    if (teamF || bonbuF) {
      const opsUser = USERS.find(u => u.name === c.ops);
      const opsTeam  = opsUser ? opsUser.dept  : c.dept;
      const opsBonbu = opsUser ? opsUser.bonbu : null;
      if (teamF  && opsTeam  !== teamF)  return false;
      if (bonbuF) {
        if (opsBonbu) {
          if (opsBonbu !== bonbuF) return false;
        } else {
          const org = ORG_STRUCTURE.find(o => o.bonbu === bonbuF);
          if (!org || !org.teams.includes(opsTeam)) return false;
        }
      }
    }
    return true;
  });

  const totalQty = visible.reduce((s, c) => s + (c.actual || c.qty || 0), 0);
  const totalAdc = visible.reduce((s, c) => s + _campAdcost(c), 0);
  const qtyEl = document.getElementById('calMetaQty');
  const cntEl = document.getElementById('calMetaCnt');
  const adcEl = document.getElementById('calMetaAdc');
  if (qtyEl) qtyEl.textContent = totalQty >= 10000
    ? (totalQty / 10000).toFixed(1).replace(/\.0$/, '') + '만건'
    : totalQty.toLocaleString() + '건';
  if (cntEl) cntEl.textContent = visible.length + '건';
  if (adcEl) adcEl.textContent = totalAdc >= 100000000
    ? (totalAdc / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억원'
    : totalAdc >= 10000
    ? (totalAdc / 10000).toFixed(2).replace(/\.?0+$/, '') + '만원'
    : totalAdc.toLocaleString() + '원';
}

// ── 월 뷰 아래 오늘 캠페인 목록 ──
function _renderCalTodayList(today) {
  const wrap = document.getElementById('cal-today-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  if (!today) return;

  const key  = _dateKey(today);
  const evts = _getFilteredEvents(key);
  if (evts.length === 0) return;

  const head = document.createElement('div');
  head.className = 'cal-today-head';
  head.textContent = `오늘 (${today.getMonth()+1}월 ${today.getDate()}일) 캠페인 ${evts.length}건`;
  wrap.appendChild(head);

  evts.forEach(ev => {
    const c = ev.idx !== null ? DATA[ev.idx] : null;
    const label = c ? _cName(c) : ev.t;
    const time  = c?.date ? c.date.split(' ')[1] || '' : '';
    const item  = document.createElement('div');
    item.className = 'cal-day-item';
    item.innerHTML = `<div class="cal-day-dot" style="background:${_evColor(ev)};"></div>${time ? `<span class="cal-day-time">${time}</span>` : ''}<span>${label}</span>`;
    item.onclick = () => ev.idx !== null ? openCalPreview(ev.idx) : null;
    wrap.appendChild(item);
  });
}

// ── 월 뷰 ──
function renderMonthView() {
  document.getElementById('calTitle').textContent = `${calY}년 ${calM}월`;
  _calSyncTitleInput();
  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';
  grid.className = 'cal-grid';

  DAYS.forEach(d => {
    const el = document.createElement('div'); el.className = 'cal-dh'; el.textContent = d; grid.appendChild(el);
  });

  const first = new Date(calY, calM-1, 1).getDay();
  const dim   = new Date(calY, calM, 0).getDate();
  const prev  = new Date(calY, calM-1, 0).getDate();
  const today = new Date();
  const isCur = today.getFullYear() === calY && today.getMonth()+1 === calM;

  let cells = [];
  for (let i = first-1; i >= 0; i--) cells.push({d: prev-i, t:'other'});
  for (let d = 1; d <= dim; d++) cells.push({d, t:'cur'});
  while (cells.length < 42) cells.push({d: cells.length - first - dim + 1, t:'other'});

  const isDA = calProductTab === 'da';
  const todayIdx = (isCur && calProductTab === 'da')
    ? cells.findIndex(c => c.t === 'cur' && c.d === today.getDate())
    : -1;
  const cellBars = isDA ? _computeDABars(cells, dim, todayIdx) : {};

  cells.forEach((c, cellIdx) => {
    const cell = document.createElement('div');
    cell.className = 'cal-cell' + (c.t !== 'cur' ? ' other' : '') + (c.t === 'cur' && isCur && c.d === today.getDate() ? ' today' : '');
    const dt = document.createElement('div'); dt.className = 'cal-date'; dt.textContent = c.d; cell.appendChild(dt);
    if (c.t === 'cur') {
      const key = `${calY}-${String(calM).padStart(2,'0')}-${String(c.d).padStart(2,'0')}`;
      if (isDA) {
        const bars = (cellBars[cellIdx] || []).sort((a, b) => a.track - b.track);
        bars.forEach(bar => cell.appendChild(_makeDABarEl(bar)));
      } else {
        const evts = _getFilteredEvents(key);
        evts.forEach(ev => cell.appendChild(_makeEvtEl(ev)));
      }
      if (hasPerm('ops')) {
        cell.style.cursor = 'pointer';
        cell.onclick = () => { resetRegForm(); openRegModal(key); };
      }
    }
    grid.appendChild(cell);
  });

  // 오늘 날짜 캠페인 목록 (현재 달 보고 있을 때만)
  _renderCalTodayList(isCur ? today : null);
}

// DA 탭 월 뷰: 셀별 bar 레이아웃 계산
function _computeDABars(cells, dim, todayIdx = -1) {
  const catF     = document.getElementById('calFilterCat')?.value    || '';
  const mediaF   = document.getElementById('calFilterMedia')?.value  || '';
  const cbqF     = document.getElementById('calFilterCBQ')?.value || '';
  const mgrF     = document.getElementById('calFilterMgr')?.value    || '';
  const { bonbu: bonbuF, team: teamF } = _parseOrgFilter(document.getElementById('calFilterOrg')?.value || '');

  // 날짜 키 → 셀 인덱스 매핑 (cur 셀만)
  const dateToIdx = {};
  cells.forEach((c, i) => {
    if (c.t === 'cur') {
      const key = `${calY}-${String(calM).padStart(2,'0')}-${String(c.d).padStart(2,'0')}`;
      dateToIdx[key] = i;
    }
  });

  const monthStart = `${calY}-${String(calM).padStart(2,'0')}-01`;
  const monthEnd   = `${calY}-${String(calM).padStart(2,'0')}-${String(dim).padStart(2,'0')}`;

  // 필터 적용 + 이번 달 겹치는 DA 캠페인 수집
  const daCamps = DATA.filter(c => {
    if (!CAL_PERIOD_PRODUCTS.includes(c.product || '')) return false;
    const s = (c.date    || '').slice(0, 10);
    const e = (c.dateEnd || s  ).slice(0, 10);
    if (e < monthStart || s > monthEnd) return false;
    if (catF     && _getCat(c)      !== catF)     return false;
    if (mediaF   && c.media         !== mediaF)   return false;
    if (cbqF && !_calCBMatch(c, cbqF)) return false;
    if (mgrF     && c.ops           !== mgrF)     return false;
    if (teamF || bonbuF) {
      const opsUser = USERS.find(u => u.name === c.ops);
      const opsTeam  = opsUser ? opsUser.dept  : c.dept;
      const opsBonbu = opsUser ? opsUser.bonbu : null;
      if (teamF  && opsTeam  !== teamF)  return false;
      if (bonbuF) {
        if (opsBonbu) { if (opsBonbu !== bonbuF) return false; }
        else {
          const org = ORG_STRUCTURE.find(o => o.bonbu === bonbuF);
          if (!org || !org.teams.includes(opsTeam)) return false;
        }
      }
    }
    return true;
  });

  // 시작일 오름차순, 기간 내림차순 정렬
  daCamps.sort((a, b) => {
    const as = (a.date || '').slice(0, 10), bs = (b.date || '').slice(0, 10);
    if (as !== bs) return as < bs ? -1 : 1;
    const ae = (a.dateEnd || as).slice(0, 10), be = (b.dateEnd || bs).slice(0, 10);
    return ae < be ? 1 : -1;
  });

  // 셀별 트랙 점유 + bar 정보 계산
  const trackUsage = Array.from({length: 42}, () => new Set());
  const cellBars = {};

  daCamps.forEach(camp => {
    const s = (camp.date    || '').slice(0, 10);
    const e = (camp.dateEnd || s  ).slice(0, 10);
    const clampS = s < monthStart ? monthStart : s;
    const clampE = e > monthEnd   ? monthEnd   : e;
    const startIdx = dateToIdx[clampS];
    const endIdx   = dateToIdx[clampE];
    if (startIdx === undefined || endIdx === undefined) return;

    // 전체 범위에서 비어 있는 가장 낮은 트랙 번호 탐색
    let track = 0;
    outer: while (true) {
      for (let i = startIdx; i <= endIdx; i++) {
        if (trackUsage[i].has(track)) { track++; continue outer; }
      }
      break;
    }
    for (let i = startIdx; i <= endIdx; i++) trackUsage[i].add(track);

    const campIdx = DATA.indexOf(camp);
    for (let i = startIdx; i <= endIdx; i++) {
      const col = i % 7;
      // 주 경계(col=0) 또는 캠페인 시작이면 왼쪽 둥글게
      const leftRound  = (i === startIdx) || (col === 0);
      // 주 경계(col=6) 또는 캠페인 끝이면 오른쪽 둥글게
      const rightRound = (i === endIdx)   || (col === 6);
      // 레이블은 캠페인 시작 셀, 주 새로 시작하는 셀, 또는 오늘 날짜 셀에 표시
      const showLabel  = (i === startIdx) || (col === 0) || (i === todayIdx);
      if (!cellBars[i]) cellBars[i] = [];
      cellBars[i].push({ camp, idx: campIdx, track, leftRound, rightRound, showLabel, placeholder: false });
    }
  });

  // 같은 주 행 내에서 트랙 높이 정렬을 위한 플레이스홀더 삽입
  for (let row = 0; row < 6; row++) {
    const rowStart = row * 7, rowEnd = rowStart + 6;
    let maxTrack = -1;
    for (let i = rowStart; i <= rowEnd; i++) {
      (cellBars[i] || []).forEach(b => { if (b.track > maxTrack) maxTrack = b.track; });
    }
    if (maxTrack < 0) continue;
    for (let i = rowStart; i <= rowEnd; i++) {
      if (cells[i].t !== 'cur') continue;
      if (!cellBars[i]) cellBars[i] = [];
      const used = new Set(cellBars[i].map(b => b.track));
      for (let t = 0; t <= maxTrack; t++) {
        if (!used.has(t)) {
          cellBars[i].push({ camp: null, idx: -1, track: t, leftRound: false, rightRound: false, showLabel: false, placeholder: true });
        }
      }
    }
  }

  return cellBars;
}

// DA bar 요소 생성
function _makeDABarEl(bar) {
  const el = document.createElement('div');
  el.className = 'cal-evt';
  if (bar.placeholder) {
    el.style.cssText = 'visibility:hidden;margin-bottom:3px;';
    el.textContent = '\u00a0';
    return el;
  }
  const color = _categoryColor(_getCat(bar.camp));
  const lr = bar.leftRound  ? '4px' : '0';
  const rr = bar.rightRound ? '4px' : '0';
  const ml = bar.leftRound  ? '0'   : '-9px';
  const mr = bar.rightRound ? '0'   : '-9px';
  const pl = bar.leftRound  ? '6px' : '1px';
  const pr = bar.rightRound ? '6px' : '1px';
  el.style.cssText = `background:${color}cc;color:#333;border-radius:${lr} ${rr} ${rr} ${lr};margin-left:${ml};margin-right:${mr};padding-left:${pl};padding-right:${pr};margin-bottom:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
  el.textContent = bar.showLabel ? _cName(bar.camp) : '\u00a0';
  el.title = _cName(bar.camp);
  el.onclick = e => { e.stopPropagation(); if (bar.idx !== -1) openCalPreview(bar.idx); };
  return el;
}

// ── 주 뷰 ──
function renderWeekView() {
  const sunday = new Date(calDate);
  sunday.setDate(calDate.getDate() - calDate.getDay());
  const saturday = new Date(sunday); saturday.setDate(sunday.getDate() + 6);

  const fmt = d => `${d.getMonth()+1}/${d.getDate()}`;
  document.getElementById('calTitle').textContent =
    `${sunday.getFullYear()}년  ${fmt(sunday)} – ${fmt(saturday)}`;
  _calSyncTitleInput();

  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';
  grid.className = 'cal-grid cal-week-grid';

  const today = new Date();

  // 헤더
  for (let i = 0; i < 7; i++) {
    const d = new Date(sunday); d.setDate(sunday.getDate() + i);
    const isToday = d.toDateString() === today.toDateString();
    const el = document.createElement('div');
    el.className = 'cal-dh' + (isToday ? ' cal-dh-today' : '');
    el.textContent = DAYS[i] + ' ' + d.getDate();
    grid.appendChild(el);
  }

  // 이벤트 셀
  for (let i = 0; i < 7; i++) {
    const d = new Date(sunday); d.setDate(sunday.getDate() + i);
    const isToday = d.toDateString() === today.toDateString();
    const cell = document.createElement('div');
    cell.className = 'cal-cell' + (isToday ? ' today' : '');
    const key = _dateKey(d);
    const evts = _getFilteredEvents(key);
    if (evts.length === 0) {
      const emp = document.createElement('div'); emp.className = 'cal-empty'; emp.textContent = '—'; cell.appendChild(emp);
    } else {
      evts.forEach(ev => cell.appendChild(_makeEvtEl(ev)));
    }
    if (hasPerm('sales')) {
      cell.style.cursor = 'pointer';
      cell.onclick = () => { resetRegForm(); openRegModal(key); };
    }
    grid.appendChild(cell);
  }
}

// ── 일 뷰 ──
function renderDayView() {
  const tl = document.getElementById('cal-today-list'); if (tl) tl.innerHTML = '';
  const d = calDate;
  document.getElementById('calTitle').textContent =
    `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 (${DAY_KO[d.getDay()]})`;
  _calSyncTitleInput();

  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';
  grid.className = 'cal-day-view';

  // 필터에 따른 이벤트 목록 생성
  const evts = _getFilteredEvents(_dateKey(d));
  if (evts.length === 0) {
    const emp = document.createElement('div'); emp.className = 'cal-day-empty'; emp.textContent = '이 날의 캠페인이 없습니다.'; grid.appendChild(emp);
    return;
  }
  evts.forEach(ev => {
    const c = ev.idx !== null ? DATA[ev.idx] : null;
    const label = c ? _cName(c) : ev.t;
    const time  = c?.date ? c.date.split(' ')[1] || '' : '';
    const item = document.createElement('div');
    item.className = 'cal-day-item';
    item.innerHTML = `<div class="cal-day-dot" style="background:${_evColor(ev)};"></div>${time ? `<span class="cal-day-time">${time}</span>` : ''}<span>${label}</span>`;
    item.onclick = () => ev.idx !== null ? openCalPreview(ev.idx) : toast(label + ' 클릭됨', 'ok');
    grid.appendChild(item);
  });
}

// ══════════════════════════════════════════
// MODAL HELPERS
// ══════════════════════════════════════════
// 모달이 하나라도 열려있으면 뒤에 깔린 .content(실제 스크롤 컨테이너 — body 자체는 데스크톱에서
// 항상 overflow:hidden이라 잠글 필요 없음)를 잠근다. 안 그러면 모달 안쪽(예: 자동 줄바꿈 textarea처럼
// 자기 안에 스크롤할 내용이 없는 요소) 위에서 휠을 굴렸을 때, 브라우저가 스크롤 체이닝으로 그 자리
// 조상 중 실제로 넘치는(overflow) 컨테이너를 찾다가 모달 안에서 못 찾으면 그대로 .content까지
// 타고 올라가 배경이 스크롤돼버린다(2026-09-09, 사용자 리포트 — 일지 작성 모달 textarea에 커서를
// 두고 휠을 굴리면 뒤 배경이 스크롤됨). body.modal-lock 클래스는 모바일(body 자체가 스크롤 컨테이너인
// 화면폭)까지 함께 막기 위한 것 — style.css에 .modal-lock .content{overflow:hidden} 규칙 추가 필요.
function _updateBodyScrollLock() {
  document.body.classList.toggle('modal-lock', document.querySelectorAll('.modal-overlay.open').length > 0);
}
function openModal(id) {
  if (typeof USAGE_MODAL_OPEN_LABEL !== 'undefined' && USAGE_MODAL_OPEN_LABEL[id]) _usageLogAction(USAGE_MODAL_OPEN_LABEL[id]); // 사용현황 '하다 만 작업' 연 횟수
  const overlay = document.getElementById(id);
  overlay.classList.add('open');
  const modal = overlay.querySelector('.modal');
  if (modal) modal.scrollTop = 0;
  _updateBodyScrollLock();
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  _updateBodyScrollLock();
}

// ESC로 모든 모달 닫기 (배경 클릭으로는 닫히지 않음)
document.addEventListener('keydown', e => {
  // 로그인 기록 (admin 전용 비밀 단축키)
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    openLoginHistory();
    return;
  }
  // 라이트박스가 열려있으면 방향키 / ESC 처리
  const lb = document.getElementById('modalLightbox');
  if (lb && lb.style.display === 'flex') {
    if (e.key === 'ArrowRight') { lightboxNav(1);  return; }
    if (e.key === 'ArrowLeft')  { lightboxNav(-1); return; }
    if (e.key === 'Escape')     { closeLightbox(); return; }
  }
  if (e.key !== 'Escape') return;
  // 캠페인 수정 화면이 활성 중이면 ESC 무시
  if (document.getElementById('screen-edit')?.classList.contains('active')) return;
  // 프로젝트일지 작성/수정/이어쓰기·대응기록 모달(pl-modal-write/pl-modal-edit)은 닫으면 입력 중이던
  // 내용이 사라지는데, ESC는 실수로 누르기 쉬워서 이 둘만 ESC로는 안 닫히게 예외 처리한다
  // (2026-09-10, 사용자 요청 — X버튼/저장으로만 닫도록).
  const _plEscExempt = ['pl-modal-write', 'pl-modal-edit'];
  document.querySelectorAll('.modal-overlay.open').forEach(m => { if (!_plEscExempt.includes(m.id)) m.classList.remove('open'); });
  _updateBodyScrollLock();
});

// ══════════════════════════════════════════
// TOAST
// ══════════════════════════════════════════
let _tt;
// campaigns windowing으로 옛날 연도/광고주 데이터를 그때그때 추가로 불러올 때, 그 순간 화면이
// 비어있거나 불완전해 보이지 않도록 대상 컨테이너에 블러+스피너를 씌운다.
function _showDataLoading(containerEl) {
  if (!containerEl || containerEl.querySelector(':scope > .data-loading-overlay')) return;
  const pos = getComputedStyle(containerEl).position;
  if (pos === 'static') containerEl.style.position = 'relative';
  containerEl.classList.add('data-loading-blur');
  const ov = document.createElement('div');
  ov.className = 'data-loading-overlay';
  ov.innerHTML = '<div class="data-loading-spinner"></div>';
  containerEl.appendChild(ov);
}
function _hideDataLoading(containerEl) {
  if (!containerEl) return;
  containerEl.classList.remove('data-loading-blur');
  containerEl.querySelector(':scope > .data-loading-overlay')?.remove();
}
// 새 구독을 걸 때 로딩 UI를 씌우고, 첫 스냅샷이 도착하면(그 구독이 요청한 데이터가 실제로 들어온 시점) 벗긴다.
function _campSubscribeWithLoading(query, containerId) {
  const el = containerId ? document.getElementById(containerId) : null;
  if (el) _showDataLoading(el);
  let first = true;
  query.onSnapshot(snap => {
    _campApplySnapshot(snap);
    if (first) { first = false; if (el) _hideDataLoading(el); }
  }, e => {
    console.error('[FB] 캠페인 추가 구독 실패:', e);
    if (first) { first = false; if (el) _hideDataLoading(el); }
  });
}

function toast(msg, type='ok'){
  clearTimeout(_tt);
  const t=document.getElementById('toast');
  t.className=`toast ${type}`;
  document.getElementById('toastMsg').textContent=msg;
  t.style.display='flex';
  _tt=setTimeout(()=>t.style.display='none',3000);
}

// ══════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════
const STATUS_COLORS = {'부킹확정':'#3b5bdb','성과입력대기':'#2f9e44','성과입력완료':'#7048e8'};

function _renderMiniList(campaigns, listElId) {
  const listEl = document.getElementById(listElId);
  if (campaigns.length === 0) {
    listEl.innerHTML = '<div style="text-align:center;padding:16px;color:var(--text3);font-size:13px;">해당 조건의 캠페인이 없습니다.</div>';
    return;
  }
  listEl.innerHTML = campaigns.map(c => {
    const idx = DATA.indexOf(c);
    const color = _categoryColor(_getCat(c));
    const dateStr = _formatDate(c.date);
    // 모바일용 짧은 날짜: MM-DD HH:mm
    const dateShort = (c.date || '').length >= 10
      ? c.date.slice(5, 10) + (c.date.length > 10 ? ' ' + c.date.slice(11, 16) : '')
      : dateStr;
    return `<div class="mini-item" onclick="openCalPreview(${idx})">
    <div class="mini-dot" style="background:${color};"></div>
    <span class="mini-cat" style="color:${color};">${_escHtml(_getCat(c))}</span>
    <span class="mini-date"><span class="mini-date-full">${dateStr}</span><span class="mini-date-short">${dateShort}</span></span>
    <span class="mini-name">${_escHtml(_cName(c))}</span>
    <span class="badge b-${c.status}">${c.status}</span>
    ${c.ops ? `<span class="mini-ops">${_escHtml(c.ops)}</span>` : ''}
    </div>`;
  }).join('');
}

// ── 브레인큐브: 전체 캠페인 단계별 리스트 ──
let activeAllFilter = '부킹확정';

function filterAllList(type) {
  activeAllFilter = type;
  document.querySelectorAll('.stage-row').forEach(r => r.classList.remove('active-stage'));
  const activeRow = document.getElementById('stage-' + type);
  if (activeRow) activeRow.classList.add('active-stage');

  _renderMiniList(DATA.filter(c => c.status === type), 'allMiniList');
}

// ── 나의 캠페인: 내 캠페인만 단계별 필터 ──
let activeMyCampaignFilter = '부킹확정';

function filterMyList(type) {
  activeMyCampaignFilter = type;
  const boardMap = {'부킹확정': 'mb-booking', '성과입력대기': 'mb-sent', '성과입력완료': 'mb-settle'};
  document.querySelectorAll('#my-boards .board').forEach(b => b.classList.remove('active-board'));
  const activeBoard = document.getElementById(boardMap[type]);
  if (activeBoard) activeBoard.classList.add('active-board');

  const myCampaigns = currentUser?.isAdmin ? DATA : DATA.filter(c => c.ops === (currentUser?.name || ''));
  _renderMiniList(myCampaigns.filter(c => c.status === type), 'myMiniList');
}

function renderDashboard() {
  _autoAdvanceBookingStatus();
  const myCampaigns = currentUser?.isAdmin ? DATA : DATA.filter(c => c.ops === (currentUser?.name || ''));

  // ── 상단 통계 카드 ──
  const now = new Date();
  const thisYear = String(now.getFullYear());
  const curMonth = String(now.getMonth() + 1).padStart(2, '0');

  // 월 필터 초기화 (첫 렌더 시 현재 월로 설정)
  const dashMonthEl = document.getElementById('dash-stat-month');
  if (dashMonthEl && dashMonthEl.dataset.init !== '1') {
    dashMonthEl.value = curMonth;
    dashMonthEl.dataset.init = '1';
  }
  const selMonth = dashMonthEl?.value || '';
  const prefix = selMonth ? `${thisYear}-${selMonth}` : thisYear;

  const statData = DATA.filter(c => (c.date || '').startsWith(prefix));
  const campCnt  = statData.length;
  // 발송여부 체크(c.sent)가 폐지되면서, "부킹확정이 아니면 이미 발송된 것"으로 판단 기준을 바꿨다
  // (2026-09-18) — DA/CPA/PC/CPS처럼 애초에 체크 없이 바로 다음 단계로 가는 상품도 이제 정확히 잡힌다.
  const sentQty  = statData.filter(c => c.status !== '부킹확정').reduce((s, c) => s + (c.actual || c.qty || 0), 0);
  const totalQty = statData.reduce((s, c) => s + (c.qty || 0), 0);
  const statAdc  = statData.reduce((s, c) => s + _campAdcost(c), 0);

  const lbl = selMonth ? `${+selMonth}월` : `${thisYear}년`;
  const campLbl = document.getElementById('dash-camp-lbl');
  const campSub = document.getElementById('dash-camp-sub');
  const adcLbl  = document.getElementById('dash-adc-lbl');
  if (campLbl) campLbl.textContent = lbl + ' 진행 캠페인';
  if (campSub) campSub.textContent = lbl + ' 기준';
  if (adcLbl)  adcLbl.textContent  = lbl + ' 광고비';

  const eYearCnt  = document.getElementById('dash-year-cnt');
  const eSentQty  = document.getElementById('dash-sent-qty');
  const eTotalQty = document.getElementById('dash-total-qty');
  const eMonthAdc = document.getElementById('dash-month-adc');
  if (eYearCnt)  eYearCnt.textContent  = campCnt + '건';
  if (eSentQty)  eSentQty.textContent  = sentQty.toLocaleString() + '건';
  if (eTotalQty) eTotalQty.textContent = '예정 ' + totalQty.toLocaleString() + '건 중';
  if (eMonthAdc) eMonthAdc.textContent = statAdc
    ? (statAdc >= 100000000 ? (statAdc/100000000).toFixed(2).replace(/\.?0+$/,'')+'억원' : (statAdc/10000).toFixed(2).replace(/\.?0+$/,'')+'만원')
    : '—';

  // 단계별 현황 (전체 캠페인 기준) - 건수
  ['부킹확정', '성과입력대기', '성과입력완료'].forEach(s => {
    const cnt = DATA.filter(c => c.status === s).length;
    const cntEl = document.getElementById('stage-cnt-' + s);
    if (cntEl) cntEl.textContent = cnt + '건';
  });

  // 나의 캠페인 보드 (내 캠페인 기준)
  document.getElementById('mb-booking-cnt').textContent  = myCampaigns.filter(c => c.status === '부킹확정').length + '건';
  document.getElementById('mb-sent-cnt').textContent     = myCampaigns.filter(c => c.status === '성과입력대기').length + '건';
  document.getElementById('mb-settle-cnt').textContent   = myCampaigns.filter(c => c.status === '성과입력완료').length + '건';

  filterAllList(activeAllFilter);
  filterMyList(activeMyCampaignFilter);

  // ── 파이프라인 통계 ──
  const activePipe = PIPELINE_DATA.filter(x => !x.archived);
  const pipeTotal  = activePipe.length;
  const pipeAmt    = activePipe.reduce((s, x) => s + _pipelineEstAmt(x), 0);
  const pipeComAct = activePipe.filter(x => x.stage === 'COMMITMENT' || x.stage === 'ACTUAL').length;
  const ePipeTotal = document.getElementById('dash-pipe-total');
  const ePipeAmt   = document.getElementById('dash-pipe-amt');
  const ePipeCom   = document.getElementById('dash-pipe-com');
  if (ePipeTotal) ePipeTotal.textContent = pipeTotal + '건';
  if (ePipeAmt)   ePipeAmt.textContent   = Math.round(pipeAmt / 10000).toLocaleString() + '만원';
  if (ePipeCom)   ePipeCom.textContent   = pipeComAct + '건';
}

// ══════════════════════════════════════════
// BEP 관리 (KPI 메뉴)
// ══════════════════════════════════════════
// 표1: KPI/BEP/영업이익 비교 — 월BEP·As-is·매출KPI-1·매출KPI-2 4개 시나리오 고정 비교
// 표2: 월별 BEP 추이 — 연도 내 12개월 시계열, 매출/매출원가/판관비만 입력받고 나머지는 자동계산
// 계산: 매출이익 = 매출 - 매출원가 / 매출이익율 = 매출이익/매출 / 영업이익 = 매출이익-판관비 / 영업이익율 = 영업이익/매출
let BEP_SCENARIO       = {};
let BEP_MONTHLY        = {};
// 연도는 KPI/매출현황 전체 공통(#kpi-year, _kpiYear)을 그대로 쓴다 — BEP만 따로 연도를
// 고르던 걸 하나로 통일(2026-08-28).
let _bepScenarioUnsub  = null;
let _bepMonthlyUnsub   = null;
let _bepScenarioEdit   = false;
let _bepMonthlyEdit    = false;
let _bepInited         = false;

const _BEP_COLS = [
  { key: 'bep',  defLabel: '월 BEP',    border: 'var(--red)'    },
  { key: 'asis', defLabel: 'As-is',     border: ''               },
  { key: 'kpi1', defLabel: '매출KPI-1', border: 'var(--accent)' },
  { key: 'kpi2', defLabel: '매출KPI-2', border: 'var(--accent)' },
];

function _bepCanEdit() { return _kpiCanEdit(); }
// 열람은 실장/팀장까지 허용(레벨 5 이하), 편집권한(_bepCanEdit)은 기존과 동일하게 유지
function _bepCanView() { return !!(currentUser?.isAdmin || RANK_LEVEL[currentUser?.rank || '일반'] <= 3); }

// 2026-10-19: "취급고"(turnover, 실청구액)와 "매출"(net, 취급고−대행수수료)을 둘 다 보여준다.
// 매출이익 = 매출 − 매출원가, 이익율도 매출(net) 기준. 매출이 비어 있으면(시나리오 수기 열에서
// 아직 안 넣은 경우) 매출과 거기서 나오는 이익·이익율을 전부 '—'로 둔다(취급고로 대신 계산하지 않음).
function _bepDerive(turnover, net, cogs, sga) {
  const t = turnover || 0, c = cogs || 0, s = sga || 0;
  if (net == null) return { turnover: t, net: null, cogs: c, sga: s, profit: null, profitRate: null, opProfit: null, opRate: null };
  const n = net || 0;
  const profit     = n - c;
  const profitRate = n ? profit / n : 0;
  const opProfit   = profit - s;
  const opRate     = n ? opProfit / n : 0;
  return { turnover: t, net: n, cogs: c, sga: s, profit, profitRate, opProfit, opRate };
}

function _fmtBepWon(n) { return (n == null) ? '<span style="color:var(--text3)">—</span>' : Math.round(n).toLocaleString(); }
function _fmtBepPct(r) { return r == null ? '<span style="color:var(--text3)">—</span>' : Math.round(r * 100) + '%'; }

function _bepMonthLabel(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  return `${y}년 ${parseInt(m)}월`;
}
// 고정된 최근 36개월이 아니라, 실제 캠페인 데이터가 있는 연/월만 나열(최신월 먼저) —
// 이미 저장된 선택값이 있는데 그 달 데이터가 이후 지워졌으면 목록에서 사라지지 않게 같이 넣어준다.
function _bepMonthOptions(selected) {
  const months = new Set(DATA.filter(c => c.status !== '삭제' && c.date).map(c => (c.date || '').slice(0, 7)));
  if (selected) months.add(selected);
  const sorted = [...months].sort((a, b) => b.localeCompare(a));
  const opts = [`<option value="">월 선택</option>`];
  sorted.forEach(ym => {
    opts.push(`<option value="${ym}"${ym === selected ? ' selected' : ''}>${_bepMonthLabel(ym)}</option>`);
  });
  return opts.join('');
}
// 실제 캠페인 데이터에서 해당 월의 매출(amt 합)·매출원가 집계 — 정산탭과 동일한 _stlAmt 기준
// 매출원가는 buyAmt를 그대로 합산하지 않고 turnover-prf로 역산함: _stlAmt의 prf는 대행료(agFee) 차감 및
// profitFixed 수동입력까지 반영된 "검증된" 매출이익 값이라(정산탭·KPI 실적 계산과 동일 기준),
// 단순 amt-buyAmt로 계산하면 대행료가 안 빠져서 매출이익이 늘 과대계상되는 문제가 있었음
// 2026-10-19: 매출(net)=취급고−대행료 추가. 대행료가 매출에서 빠지므로 매출원가는 net−prf
// (= 대행료가 빠진 순수 매입 쪽 원가). 매출이익(prf) 금액 자체는 예전과 동일.
function _bepCalcMonthActual(ym) {
  let turnover = 0, net = 0, profit = 0;
  DATA.filter(c => c.status !== '삭제' && _stlHas(c) && _campKpiMonth(c).startsWith(ym))
    .forEach(c => {
      turnover += _campTurnover(c);
      net      += _campNetSales(c);
      profit   += _stlAmt(c).prf || 0;
    });
  return { turnover, net, cogs: net - profit };
}
// As-is 헤더의 월 선택 드롭다운 — 수정모드 여부와 무관하게 항상 동작, 선택 즉시 실제 캠페인 데이터 반영+저장
// (bep/kpi1/kpi2 필드는 건드리지 않도록 asis 필드만 merge 저장 — 다른 컬럼을 수정 중이던 입력값을 덮어쓰지 않음)
async function bepAsisMonthChange() {
  const sel = document.getElementById('bep_sc_asis_refmonth');
  const ym  = sel?.value || '';
  const { turnover, net, cogs } = ym ? _bepCalcMonthActual(ym) : { turnover: 0, net: 0, cogs: 0 };
  const sga = BEP_SCENARIO.asis?.sga || 0;
  const asis = { refMonth: ym, turnover, net, cogs, sga };
  if (!window._db) { toast('DB 연결 없음', 'err'); return; }
  try {
    await window._db.collection('settings').doc('bep_scenario').set({ asis }, { merge: true });
    BEP_SCENARIO = { ...BEP_SCENARIO, asis };
    renderBepScenarioTable();
  } catch(e) {
    toast('저장 실패: ' + e.message, 'err');
  }
}

function _fbWatchBepScenario() {
  if (_bepScenarioUnsub) { _bepScenarioUnsub(); _bepScenarioUnsub = null; }
  if (!window._db) return;
  _bepScenarioUnsub = window._db.collection('settings').doc('bep_scenario')
    .onSnapshot(doc => {
      BEP_SCENARIO = doc.exists ? doc.data() : {};
      renderBepScenarioTable();
    }, e => console.error('[FB] BEP 시나리오 구독 실패:', e));
}

function _fbWatchBepMonthly(year) {
  if (_bepMonthlyUnsub) { _bepMonthlyUnsub(); _bepMonthlyUnsub = null; }
  if (!window._db) return;
  _bepMonthlyUnsub = window._db.collection('settings').doc('bep_monthly_' + year)
    .onSnapshot(doc => {
      BEP_MONTHLY = doc.exists ? doc.data() : { year, months: {} };
      renderBepMonthlyTable();
    }, e => console.error('[FB] BEP 월별 구독 실패:', e));
}

function _bepKpiInit() {
  const tabBtn = document.getElementById('kpi-tab-bep');
  if (tabBtn) tabBtn.style.display = _bepCanView() ? '' : 'none';
  const scEditBtn = document.getElementById('bep-scenario-edit-btn');
  if (scEditBtn) scEditBtn.style.display = _bepCanEdit() ? '' : 'none';
  const moEditBtn = document.getElementById('bep-monthly-edit-btn');
  if (moEditBtn) moEditBtn.style.display = _bepCanEdit() ? '' : 'none';
  if (!_bepCanView() || _bepInited) return;
  _bepInited = true;
  _fbWatchBepScenario();
  _fbWatchBepMonthly(_kpiYear);
}

// ── 표1: 시나리오 비교 ──
function renderBepScenarioTable() {
  const el = document.getElementById('bep-scenario-table');
  if (!el) return;
  const edit = _bepScenarioEdit;
  const cols = _BEP_COLS.map(c => {
    let val = BEP_SCENARIO[c.key] || {};
    // As-is는 월 선택값으로 자동계산되는 열 — 매출(net) 도입 전에 저장된 값이면 그 달로 다시 계산해서 채운다
    if (c.key === 'asis' && val.refMonth && val.net == null) val = { ...val, ..._bepCalcMonthActual(val.refMonth) };
    return { ...c, val };
  });
  const derived = cols.map(c => _bepDerive(c.val.turnover, c.val.net, c.val.cogs, c.val.sga));

  const thC    = 'padding:9px 12px;border:1px solid var(--border);background:var(--surface2);font-weight:600;font-size:12px;color:var(--text2);text-align:center;min-width:140px;';
  const tdL    = 'padding:8px 12px;border:1px solid var(--border);font-weight:600;font-size:12px;color:var(--text2);background:var(--surface2);white-space:nowrap;';
  const tdV    = 'padding:8px 12px;border:1px solid var(--border);text-align:right;font-size:12px;';
  // 매출이익/영업이익 — 연간합계 컬럼과 같은 연노랑 배경으로 강조(2026-09-02, 검정 배경 대신)
  const tdHiB  = 'padding:8px 12px;border:1px solid var(--border);text-align:right;font-size:12px;font-weight:700;background:#fff9e6;';

  // 구분(시나리오 카테고리) 라벨은 고정값 — 수정 불가. As-is는 헤더 자체가 월 선택 셀렉트박스(선택 즉시 실데이터 반영+저장)
  const colHead = cols.map(c => {
    const bd = c.border ? `border:2px solid ${c.border};` : '';
    if (c.key === 'asis') {
      return `<th style="${thC}${bd}padding:6px 8px;">
        <select class="form-sel" id="bep_sc_asis_refmonth" style="width:100%;font-size:11px;padding:3px 4px;text-align:center;" onchange="bepAsisMonthChange()">${_bepMonthOptions(c.val.refMonth || '')}</select>
      </th>`;
    }
    return `<th style="${thC}${bd}">${c.defLabel}</th>`;
  }).join('');

  // As-is 열의 매출/매출원가는 월 선택으로만 채워지는 자동계산값이라 수동 입력 불가.
  // 판관비(sga)는 캠페인 데이터에서 끌어올 수 없는 회사 공통비용이라 As-is 열도 예외적으로 수동 입력 유지.
  const inputRow = (field) => cols.map((c, i) => {
    if (c.key === 'asis' && field !== 'sga') return `<td style="${tdV}">${_fmtBepWon(derived[i][field])}</td>`;
    if (!edit) return '';
    return `<td style="${tdV}"><input type="number" class="form-input" style="width:100%;text-align:right;font-size:11px;padding:3px 4px;" id="bep_sc_${field}_${c.key}" value="${c.val[field] ?? ''}" step="1000000"></td>`;
  }).join('');
  const valRow = (field) => derived.map(d => `<td style="${tdV}">${_fmtBepWon(d[field])}</td>`).join('');

  el.innerHTML = `<div style="overflow-x:auto;"><table class="bep-tbl" style="width:max-content;">
    <thead><tr><th style="${thC}text-align:left;min-width:100px;">구분</th>${colHead}</tr></thead>
    <tbody>
      <tr><td style="${tdL}">취급고</td>${edit ? inputRow('turnover') : valRow('turnover')}</tr>
      <tr><td style="${tdL}">매출</td>${edit ? inputRow('net') : valRow('net')}</tr>
      <tr><td style="${tdL}">매출원가</td>${edit ? inputRow('cogs') : valRow('cogs')}</tr>
      <tr><td style="${tdL}background:#fff9e6;">매출이익</td>${derived.map(d => `<td style="${tdHiB}">${_fmtBepWon(d.profit)}</td>`).join('')}</tr>
      <tr><td style="${tdL}">매출이익율</td>${derived.map(d => `<td style="${tdV}color:${d.profitRate>=0?'var(--red)':'#1971c2'};font-weight:600;">${_fmtBepPct(d.profitRate)}</td>`).join('')}</tr>
      <tr><td style="${tdL}">판관비</td>${edit ? inputRow('sga') : valRow('sga')}</tr>
      <tr><td style="${tdL}background:#fff9e6;">영업이익</td>${derived.map(d => `<td style="${tdHiB}color:${d.opProfit>=0?'var(--red)':'#1971c2'};">${_fmtBepWon(d.opProfit)}</td>`).join('')}</tr>
      <tr><td style="${tdL}">영업이익율</td>${derived.map(d => `<td style="${tdV}color:${d.opRate>=0?'var(--red)':'#1971c2'};font-weight:600;">${_fmtBepPct(d.opRate)}</td>`).join('')}</tr>
    </tbody>
  </table></div>`;
}

async function toggleBepScenarioEdit() {
  if (!_bepCanEdit()) return;
  const btn = document.getElementById('bep-scenario-edit-btn');
  if (_bepScenarioEdit) {
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    try {
      const data = {};
      _BEP_COLS.forEach(c => {
        if (c.key === 'asis') {
          // 매출/매출원가/기준월은 헤더의 월 선택으로만 채워짐(bepAsisMonthChange가 별도 저장) — 기존 값 유지.
          // 판관비만 캠페인 데이터로 못 끌어오는 값이라 여기서도 입력칸을 두고 같이 저장.
          data[c.key] = {
            ...(BEP_SCENARIO.asis || {}),
            sga: Math.round(+(document.getElementById('bep_sc_sga_asis')?.value) || 0),
          };
          return;
        }
        const netRaw = document.getElementById(`bep_sc_net_${c.key}`)?.value ?? '';
        data[c.key] = {
          turnover: Math.round(+(document.getElementById(`bep_sc_turnover_${c.key}`)?.value) || 0),
          // 매출 칸을 비워 두면 null → 표에서 매출·이익 줄이 '—'로 표시됨
          net:      netRaw === '' ? null : Math.round(+netRaw || 0),
          cogs:     Math.round(+(document.getElementById(`bep_sc_cogs_${c.key}`)?.value)     || 0),
          sga:      Math.round(+(document.getElementById(`bep_sc_sga_${c.key}`)?.value)      || 0),
        };
      });
      if (!window._db) throw new Error('DB 연결 없음');
      await window._db.collection('settings').doc('bep_scenario').set(data);
      BEP_SCENARIO = data;
      _bepScenarioEdit = false;
      if (btn) { btn.disabled = false; btn.textContent = '수정'; btn.className = 'btn btn-outline btn-sm'; }
      renderBepScenarioTable();
      toast('저장 완료', 'ok');
    } catch(e) {
      toast('저장 실패: ' + e.message, 'err');
      if (btn) { btn.disabled = false; btn.textContent = '저장'; }
    }
  } else {
    _bepScenarioEdit = true;
    if (btn) { btn.textContent = '저장'; btn.className = 'btn btn-primary btn-sm'; }
    renderBepScenarioTable();
  }
}

// ── 표2: 월별 추이 ──
function _bepMonthData(m) {
  return (BEP_MONTHLY.months || {})[m] || null;
}

// 매출·매출원가는 항상 실제 캠페인 데이터에서 자동 집계(수정 불가) — 판관비만 회사 공통비용이라 월별 수동 입력
function renderBepMonthlyTable() {
  const el = document.getElementById('bep-monthly-table');
  if (!el) return;
  const edit = _bepMonthlyEdit;
  const now = new Date();
  const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const rows = _KPI_MONTHS.map(m => {
    const ym = `${_kpiYear}-${m}`;
    const isFuture = ym > curYM;
    if (isFuture) return { m, isFuture, d: null, sgaVal: 150000000 };
    const md = _bepMonthData(m);
    const sgaVal = md?.sga != null ? md.sga : 150000000;
    const { turnover, net, cogs } = _bepCalcMonthActual(ym);
    return { m, isFuture, d: _bepDerive(turnover, net, cogs, sgaVal), sgaVal };
  });

  const thC   = 'padding:9px 10px;border:1px solid var(--border);background:var(--surface2);font-weight:600;font-size:11px;color:var(--text2);text-align:center;min-width:92px;';
  const tdL   = 'padding:8px 10px;border:1px solid var(--border);font-weight:600;font-size:11px;color:var(--text2);background:var(--surface2);white-space:nowrap;position:sticky;left:0;z-index:1;';
  const tdV   = 'padding:7px 10px;border:1px solid var(--border);text-align:right;font-size:11px;';
  const tdDim = `${tdV}color:var(--text3);`;
  const tdVA  = tdV + 'background:#fff9e6;font-weight:700;';
  // 매출이익/영업이익 — 연간합계 컬럼과 같은 연노랑 배경으로 강조(2026-09-02, 검정 배경 대신)
  const tdHiB = 'padding:7px 10px;border:1px solid var(--border);text-align:right;font-size:11px;font-weight:700;background:#fff9e6;';

  const valCell = (r, field) => r.d ? `<td style="${tdV}">${_fmtBepWon(r.d[field])}</td>` : `<td style="${tdDim}">—</td>`;
  const sgaCell = (r) => {
    if (r.isFuture) return `<td style="${tdDim}">—</td>`;
    if (edit) return `<td style="${tdV}"><input type="number" class="form-input" style="width:82px;text-align:right;font-size:11px;padding:3px 4px;" id="bep_mo_sga_${r.m}" value="${r.sgaVal}" step="1000000"></td>`;
    return `<td style="${tdV}">${_fmtBepWon(r.d.sga)}</td>`;
  };

  // 연간합계 — 금액 행은 실적이 있는(미래 아닌) 달만 합산, %행(이익율)은 그 달들의 평균.
  // 판관비는 미래 달도 가정값(sgaVal)이 항상 있어서 12개월 전부 합산한다.
  const validRows = rows.filter(r => r.d);
  const sumOf = field => validRows.reduce((s, r) => s + (r.d[field] || 0), 0);
  const avgOf = field => validRows.length ? validRows.reduce((s, r) => s + (r.d[field] || 0), 0) / validRows.length : null;
  const sgaSum = rows.reduce((s, r) => s + (r.sgaVal || 0), 0);

  el.innerHTML = `<div style="overflow-x:auto;"><table class="bep-tbl" style="width:max-content;">
    <thead><tr>
      <th style="${thC}text-align:left;position:sticky;left:0;z-index:2;">구분</th>
      <th style="${thC}background:#fff9e6;">연간합계</th>
      ${_KPI_MONTHS.map(m => `<th style="${thC}">${_KPI_ML[m]}</th>`).join('')}
    </tr></thead>
    <tbody>
      <tr><td style="${tdL}">취급고</td><td style="${tdVA}">${_fmtBepWon(sumOf('turnover'))}</td>${rows.map(r => valCell(r, 'turnover')).join('')}</tr>
      <tr><td style="${tdL}">매출</td><td style="${tdVA}">${_fmtBepWon(sumOf('net'))}</td>${rows.map(r => valCell(r, 'net')).join('')}</tr>
      <tr><td style="${tdL}">매출원가</td><td style="${tdVA}">${_fmtBepWon(sumOf('cogs'))}</td>${rows.map(r => valCell(r, 'cogs')).join('')}</tr>
      <tr><td style="${tdL}background:#fff9e6;">매출이익</td><td style="${tdHiB}">${_fmtBepWon(sumOf('profit'))}</td>${rows.map(r => r.d ? `<td style="${tdHiB}">${_fmtBepWon(r.d.profit)}</td>` : `<td style="${tdDim}background:#fff9e6;">—</td>`).join('')}</tr>
      <tr><td style="${tdL}">매출이익율</td><td style="${tdVA}color:${(avgOf('profitRate')||0)>=0?'var(--red)':'#1971c2'};">${avgOf('profitRate') == null ? '—' : _fmtBepPct(avgOf('profitRate'))}</td>${rows.map(r => r.d ? `<td style="${tdV}color:${r.d.profitRate>=0?'var(--red)':'#1971c2'};font-weight:600;">${_fmtBepPct(r.d.profitRate)}</td>` : `<td style="${tdDim}">—</td>`).join('')}</tr>
      <tr><td style="${tdL}">판관비</td><td style="${tdVA}">${_fmtBepWon(sgaSum)}</td>${rows.map(r => sgaCell(r)).join('')}</tr>
      <tr><td style="${tdL}background:#fff9e6;">영업이익</td><td style="${tdHiB}color:${sumOf('opProfit')>=0?'var(--red)':'#1971c2'};">${_fmtBepWon(sumOf('opProfit'))}</td>${rows.map(r => r.d ? `<td style="${tdHiB}color:${r.d.opProfit>=0?'var(--red)':'#1971c2'};">${_fmtBepWon(r.d.opProfit)}</td>` : `<td style="${tdDim}background:#fff9e6;">—</td>`).join('')}</tr>
      <tr><td style="${tdL}">영업이익율</td><td style="${tdVA}color:${(avgOf('opRate')||0)>=0?'var(--red)':'#1971c2'};">${avgOf('opRate') == null ? '—' : _fmtBepPct(avgOf('opRate'))}</td>${rows.map(r => r.d ? `<td style="${tdV}color:${r.d.opRate>=0?'var(--red)':'#1971c2'};font-weight:600;">${_fmtBepPct(r.d.opRate)}</td>` : `<td style="${tdDim}">—</td>`).join('')}</tr>
    </tbody>
  </table></div>`;
}

async function toggleBepMonthlyEdit() {
  if (!_bepCanEdit()) return;
  const btn = document.getElementById('bep-monthly-edit-btn');
  if (_bepMonthlyEdit) {
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    try {
      const now = new Date();
      const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const months = {};
      _KPI_MONTHS.forEach(m => {
        if (`${_kpiYear}-${m}` > curYM) {
          const existing = _bepMonthData(m);
          if (existing) months[m] = existing;
          return;
        }
        months[m] = { sga: Math.round(+(document.getElementById(`bep_mo_sga_${m}`)?.value) || 0) };
      });
      if (!window._db) throw new Error('DB 연결 없음');
      await window._db.collection('settings').doc('bep_monthly_' + _kpiYear).set({ year: _kpiYear, months });
      BEP_MONTHLY = { year: _kpiYear, months };
      _bepMonthlyEdit = false;
      if (btn) { btn.disabled = false; btn.textContent = '수정'; btn.className = 'btn btn-outline btn-sm'; }
      renderBepMonthlyTable();
      toast('저장 완료', 'ok');
    } catch(e) {
      toast('저장 실패: ' + e.message, 'err');
      if (btn) { btn.disabled = false; btn.textContent = '저장'; }
    }
  } else {
    _bepMonthlyEdit = true;
    if (btn) { btn.textContent = '저장'; btn.className = 'btn btn-primary btn-sm'; }
    renderBepMonthlyTable();
  }
}

// ══════════════════════════════════════════
// EXCEL EXPORT
// ══════════════════════════════════════════

function _todayStr() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}

function _xlsxDownload(rows, filename) {
  if (typeof XLSX === 'undefined') { toast('엑셀 라이브러리 로드 실패. 인터넷 연결을 확인해주세요.', 'err'); return; }
  const ws = XLSX.utils.aoa_to_sheet(rows);
  // 헤더 행 스타일 (굵게) - xlsx-lite에서 지원
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.writeFile(wb, filename);
}

// ══════════════════════════════════════════
// 캠페인 일괄등록 템플릿 (기본형: MMS·LMS·실시간발송·PUSH·카톡MSG 공통)
// 등록 모달(openRegModal)의 실제 입력 순서를 그대로 따른다 — 기본정보 → 수량·서비스 →
// 광고주(매출) → 매체(매입) → 손익 → 타겟·소재 → 특기사항. 금액/수수료 필드는 자동계산을
// 거치지 않고 입력값을 그대로 저장하는 수동입력(Fixed) 필드라 "매출단가/수수료율" 같은
// 참고용 입력값과 별도로 존재한다.
// 맨 뒤 5개는 2차 성과입력(modal2nd)에 대응 — 이 템플릿으로 올리는 캠페인은 전부 이미 종료된
// 과거 캠페인이라, 업로드 시 상태를 무조건 '성과입력완료'로 처리한다(시트에 상태 컬럼은 없음).
// 클릭률·DB등록률은 실발송수량/클릭수/DB등록수 입력값으로 라이브 수식 계산된다 —
// script.js의 epCalcCTR()/epCalcDBR()와 동일한 공식(클릭수÷실발송×100, DB등록수÷클릭수×100).
// 헤더 뒤 " *"가 붙은 컬럼은 필수 — 파싱은 헤더 텍스트가 아니라 CAMP_COL의 위치(인덱스)로 하므로
// 여기 문구를 자유롭게 바꿔도(예: * 표시 추가) 아래 검증 로직과 어긋나지 않는다.
const CAMP_XLSX_HEADERS_BASIC = [
  '상품 *', '발송일시 *', '매출처 *', '카테고리(신규 브랜드만 필수)', '브랜드 *', '매체사 *', '광고목적', '담당자 *',
  '발송예약수량 *', '서비스수량', '서비스적용(광고주) *', '서비스적용(매체) *',
  '정산기준(광고주) *', '매출단가 *', '할인단가', '광고비(수동) *', '실청구(수동) *', '수수료율(%)',
  '정산기준(매체) *', '매입단가(수동) *', '매입액(수동) *',
  '매출수익(수동) *', '대행료율(%)', '이익(수동) *',
  '타겟조건 *', '디타겟조건', '발송문구 *', '특기사항',
  '실발송수량 *', '클릭수 *', 'DB등록수', '클릭률(%) 자동계산', 'DB등록률(%) 자동계산',
];
function campXlsxDownloadTemplate() {
  if (typeof XLSX === 'undefined') { toast('엑셀 라이브러리 로드 실패. 인터넷 연결을 확인해주세요.', 'err'); return; }
  const example1 = [
    'LMS', '2026-01-15 11:00', '단비교육', '', '윙크', 'KT', '신학기 등록 프로모션', '신지수',
    50000, 500, 'Y', 'N',
    '실발송', 35, '', 1750000, 1750000, 15,
    '실발송', 29.75, 1487500,
    262500, 0, 262500,
    '초등 3~6학년 자녀 학부모', '', '[윙크] 신학기 등록 이벤트 안내…', '',
    48210, 723, 65,
  ];
  const example2 = [
    'MMS', '2026-02-03 14:30', '클린업스토리', '', '', 'LGU+', '설 연휴 특가', '박민호',
    90000, 0, 'N', 'N',
    '예약', 42, 38, 3420000, 3420000, 12,
    '예약', 36.96, 3326400,
    93600, 10, 84240,
    '최근 6개월 미구매 고객', '기존 정기구독자 제외', '[클린업] 설맞이 대청소 특가…', '',
    88540, 1063, 81,
  ];
  const ws = XLSX.utils.aoa_to_sheet([CAMP_XLSX_HEADERS_BASIC, example1, example2]);
  // 클릭률·DB등록률은 입력값이 아니라 라이브 수식 — 실발송수량(AC)·클릭수(AD)·DB등록수(AE)를
  // 고치면 엑셀에서 바로 다시 계산된다. 업로드 처리 시에도 이 값을 그대로 믿지 않고 같은 공식으로
  // 재계산해서 저장할 예정(엑셀이 재계산을 안 돌렸을 수 있어서).
  [1, 2].forEach(r => {
    const actualRef = XLSX.utils.encode_cell({ r, c: 28 });
    const clickRef  = XLSX.utils.encode_cell({ r, c: 29 });
    const dbRef     = XLSX.utils.encode_cell({ r, c: 30 });
    ws[XLSX.utils.encode_cell({ r, c: 31 })] = { t: 'n', f: `IF(${actualRef}>0,ROUND(${clickRef}/${actualRef}*100,2),"")` };
    ws[XLSX.utils.encode_cell({ r, c: 32 })] = { t: 'n', f: `IF(${clickRef}>0,ROUND(${dbRef}/${clickRef}*100,2),"")` };
  });

  // 참고 시트 — 엑셀 자체 드롭다운을 못 만들어서(라이브러리 무료판 한계), 정확한 값을 복사해
  // 쓸 수 있도록 대신 나열한다. 두 성격을 분리했다:
  // ① 고정값 3종(상품/서비스적용/정산기준)은 2~5개뿐이라 표로 만들면 그 아래가 다 빈칸이 되므로
  //    상단에 텍스트 안내로만 적는다.
  // ② 매출처/브랜드/매체사/담당자는 등록 데이터 기반 "목록"이라 성격이 같아서 표 하나로 묶는다.
  //    등록 모달의 실제 소스와 동일 기준: 매출처=SELLER_DATA 전체(_getSellerItems), 매체사=type
  //    '매체사'·active만(comboRender('media')), 담당자=관리자·시스템계정 제외 전체 사용자
  //    (_populateSalesSelects). 브랜드는 매출처에 종속된 값이라 그 옆 컬럼에 짝지어 나열한다.
  const opsNames = USERS.filter(u => !u.isAdmin && u.id !== 'user').map(u => u.name).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ko'));
  const mediaNames = MEDIA_DATA.filter(m => m.type === '매체사' && m.active !== false).map(m => m.company).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ko'));
  const sellerBrandPairs = [];
  SELLER_DATA.slice().sort((a, b) => (a.company || '').localeCompare(b.company || '', 'ko')).forEach(s => {
    const brands = (s.brands || []).map(b => b.name || b).filter(Boolean);
    if (!brands.length) sellerBrandPairs.push([s.company, '']);
    else brands.forEach(name => sellerBrandPairs.push([s.company, name]));
  });

  const noteRows = [
    ['고정값 안내 (아래 표와 별개 — 이 3가지는 표기된 값 중 하나로만 입력)'],
    ['상품(기본형)', 'MMS, LMS, 실시간 발송, PUSH, 카톡MSG'],
    ['서비스적용(광고주/매체)', 'Y, N'],
    ['정산기준(광고주/매체)', '실발송, 예약'],
    ['카테고리', _categoryNames().join(', ') + ' 중 하나 — 매출처·브랜드가 아래 목록에 없는 신규 건일 때만 필수'],
    [],
  ];
  const listMaxLen = Math.max(opsNames.length, mediaNames.length, sellerBrandPairs.length);
  const listRows = [['담당자', '매체사', '매출처', '브랜드']];
  for (let i = 0; i < listMaxLen; i++) {
    listRows.push([opsNames[i] || '', mediaNames[i] || '', sellerBrandPairs[i]?.[0] || '', sellerBrandPairs[i]?.[1] || '']);
  }
  const wsRef = XLSX.utils.aoa_to_sheet([...noteRows, ...listRows]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '템플릿');
  XLSX.utils.book_append_sheet(wb, wsRef, '참고');
  XLSX.writeFile(wb, '캠페인_일괄등록_기본형(LMS등)_템플릿.xlsx');
}

const CAMP_BASIC_PRODUCTS = ['MMS', 'LMS', '실시간 발송', 'PUSH', '카톡MSG'];
let _campXlsxRows = [];

function _campXlsxNum(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}
function _campXlsxDateTimeStr(v) {
  // 등록 모달과 동일한 형식(YYYY-MM-DD HH:MM). 엑셀 자체 날짜서식으로 입력해도(cellDates:true) Date로
  // 들어오므로 같이 받아준다.
  if (v instanceof Date) {
    // 엑셀 날짜 serial의 소수점 오차로 10:00이 09:59:59.999로 들어오는 경우가 있어서(수식·복사값 등),
    // 분을 잘라내지 말고 가장 가까운 분으로 반올림한다 — 안 그러면 09:59로 저장되고 중복 검사도 빗나간다.
    v = new Date(Math.round(v.getTime() / 60000) * 60000);
    const p2 = n => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())} ${p2(v.getHours())}:${p2(v.getMinutes())}`;
  }
  const s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s : '';
}

// 헤더 텍스트가 아니라 열 위치로 읽는다 — 그래야 헤더에 " *" 같은 표시를 자유롭게 붙여도
// 파싱이 깨지지 않는다. CAMP_XLSX_HEADERS_BASIC의 순서와 반드시 같이 맞춰야 한다.
const CAMP_COL = {
  product: 0, date: 1, seller: 2, cat: 3, brand: 4, media: 5, adpromo: 6, ops: 7,
  sched: 8, svc: 9, svcAdv: 10, svcMedia: 11,
  sellBill: 12, sellUnit: 13, disc: 14, adcostFixed: 15, amtFixed: 16, comm: 17,
  buyBill: 18, buyUnitFixed: 19, buyAmtFixed: 20,
  revFixed: 21, agrate: 22, profitFixed: 23,
  target: 24, dtarget: 25, msg: 26, note: 27,
  actual: 28, clicks: 29, db: 30,
};

// 등록 모달(submitReg)의 기본형 저장 로직과 동일한 필드 매핑 — 자동계산 없이 금액은 입력값을
// 그대로 Fixed 필드에 저장하고(수기입력), 성과 데이터가 있는 캠페인이라 상태는 무조건
// '성과입력완료'로 고정한다. row는 헤더를 제외한 원시 배열(한 행)이다.
// 중복 판정 기준: 발송일시+매체사+매출처+브랜드+상품+담당자+타겟이 전부 같으면 같은 캠페인으로
// 본다(같은 파일을 실수로 두 번 올리는 상황을 잡는 게 목적). 타겟까지 넣은 이유는, 나머지가 전부
// 같아도 타겟 조건이 다르면 같은 날 같은 매체로 세그먼트만 나눠 보낸 별개 캠페인일 수 있어서다.
// 기존 DB(DATA)와 겹치는 경우, 같은 파일 안에서 같은 행이 두 번 들어간 경우 둘 다 이 키로 잡는다.
// 비교 전에 양쪽 값을 같은 방식으로 정리한다 — 일괄등록은 엑셀 값을 trim하는데 기존 캠페인 값은 그대로 비교해서,
// 타겟조건 줄 끝 공백 하나 차이로 3월 분양 캠페인 6건이 중복 등록됐다(2026-09-29). 특수공백→공백, 연속 공백 1개로,
// 줄 앞뒤 공백 제거, 전체 앞뒤 공백 제거.
function _campXlsxDupNorm(v) {
  return String(v ?? '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')      // 폭 없는 공백(웹·메신저 복사 시 섞임)
    .replace(/[\u00a0\u3000]/g, ' ')              // 특수 공백·전각 공백 → 일반 공백
    .replace(/\r\n?/g, '\n')                      // 윈도우 줄바꿈
    .replace(/[ \t]+/g, ' ')                       // 연속 공백 1개로
    .replace(/ *\n */g, '\n')                      // 줄 앞뒤 공백
    .replace(/\n{2,}/g, '\n')                      // 빈 줄 제거 (범어자이르네 2026-03-13 사례)
    .trim();
}
function _campXlsxDupKey(date, media, seller, brand, product, ops, target) {
  return [date, media, seller, brand, product, ops, target].map(_campXlsxDupNorm).join('|');
}
function campXlsxValidateRow(row, rowNum) {
  const errors = [];
  const cell = key => row[CAMP_COL[key]];

  const product = String(cell('product') || '').trim();
  if (!CAMP_BASIC_PRODUCTS.includes(product)) errors.push(`상품은 ${CAMP_BASIC_PRODUCTS.join('/')} 중 하나여야 함(입력값: "${product}")`);

  const dateVal = _campXlsxDateTimeStr(cell('date'));
  if (!dateVal) errors.push('발송일시 형식 오류(YYYY-MM-DD HH:MM)');

  // 매출처/브랜드가 목록에 없으면 오류로 막는 대신 신규로 자동 생성한다(campXlsxImport에서 처리).
  // 신규 브랜드일 때만 카테고리 입력을 요구 — 기존 브랜드면 시트에 뭘 적었든 기존 카테고리를 그대로 쓴다.
  const sellerName = String(cell('seller') || '').trim();
  const seller = SELLER_DATA.find(s => s.company === sellerName);
  if (!sellerName) errors.push('매출처 없음');
  const isNewSeller = !!sellerName && !seller;

  const brandName = String(cell('brand') || '').trim();
  const catInput = String(cell('cat') || '').trim();
  let brandCat = '';
  let isNewBrand = false;
  if (!brandName) errors.push('브랜드 없음');
  else if (seller) {
    const brand = (seller.brands || []).find(b => (b.name || b) === brandName);
    if (brand) brandCat = brand.cat || '';
    else {
      isNewBrand = true;
      if (!catInput) errors.push(`브랜드 "${brandName}"는 신규 브랜드입니다 — 카테고리를 입력해주세요`);
      else if (!_categoryNames().includes(catInput)) errors.push(`카테고리는 ${_categoryNames().join('/')} 중 하나여야 함(입력값: "${catInput}")`);
      else brandCat = catInput;
    }
  } else if (isNewSeller) {
    isNewBrand = true;
    if (!catInput) errors.push(`매출처 "${sellerName}"는 신규입니다 — 브랜드 "${brandName}"의 카테고리를 입력해주세요`);
    else if (!_categoryNames().includes(catInput)) errors.push(`카테고리는 ${_categoryNames().join('/')} 중 하나여야 함(입력값: "${catInput}")`);
    else brandCat = catInput;
  }

  // 매출처/브랜드와 같은 방식 — 목록에 없으면 막는 대신 이름만으로 신규 매체사를 자동 생성한다
  // (campXlsxImport에서 처리). 이 템플릿은 금액도 전부 수동입력이라 c1Base/c1Adj 같은 수수료
  // 기준값이 비어 있어도 이 캠페인 저장엔 영향 없음 — 나중에 매체사관리에서 채우면 된다.
  const mediaName = String(cell('media') || '').trim();
  const media = MEDIA_DATA.find(m => m.type === '매체사' && m.active !== false && m.company === mediaName);
  if (!mediaName) errors.push('매체사 없음');
  const isNewMedia = !!mediaName && !media;

  const opsName = String(cell('ops') || '').trim();
  const opsUser = USERS.find(u => !u.isAdmin && u.id !== 'user' && u.name === opsName);
  if (!opsName) errors.push('담당자 없음');
  else if (!opsUser) errors.push(`담당자 "${opsName}" 를 찾을 수 없음`);

  const sched = _campXlsxNum(cell('sched'));
  if (sched == null || sched < 0) errors.push('발송예약수량은 0 이상의 숫자여야 함');
  const svc = _campXlsxNum(cell('svc')) || 0;

  const svcApplyAdvRaw = String(cell('svcAdv') || '').trim().toUpperCase();
  const svcApplyMediaRaw = String(cell('svcMedia') || '').trim().toUpperCase();
  if (!['Y', 'N'].includes(svcApplyAdvRaw)) errors.push('서비스적용(광고주)은 Y/N 중 하나여야 함');
  if (!['Y', 'N'].includes(svcApplyMediaRaw)) errors.push('서비스적용(매체)은 Y/N 중 하나여야 함');

  const BILLBASE_MAP = { '실발송': 'actual', '예약': 'sched' };
  const sellBillRaw = String(cell('sellBill') || '').trim();
  const buyBillRaw = String(cell('buyBill') || '').trim();
  if (!BILLBASE_MAP[sellBillRaw]) errors.push('정산기준(광고주)은 실발송/예약 중 하나여야 함');
  if (!BILLBASE_MAP[buyBillRaw]) errors.push('정산기준(매체)은 실발송/예약 중 하나여야 함');

  const sellUnit = _campXlsxNum(cell('sellUnit'));
  if (sellUnit == null) errors.push('매출단가 없음');
  const disc = _campXlsxNum(cell('disc')) || 0;
  const adcostFixed = _campXlsxNum(cell('adcostFixed'));
  const amtFixed = _campXlsxNum(cell('amtFixed'));
  if (adcostFixed == null) errors.push('광고비(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');
  if (amtFixed == null) errors.push('실청구(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');
  const comm = _campXlsxNum(cell('comm')) || 0;
  const buyUnitFixed = _campXlsxNum(cell('buyUnitFixed'));
  const buyAmtFixed = _campXlsxNum(cell('buyAmtFixed'));
  if (buyUnitFixed == null) errors.push('매입단가(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');
  if (buyAmtFixed == null) errors.push('매입액(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');
  const revFixed = _campXlsxNum(cell('revFixed'));
  if (revFixed == null) errors.push('매출수익(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');
  const agrate = _campXlsxNum(cell('agrate')) || 0;
  const profitFixed = _campXlsxNum(cell('profitFixed'));
  if (profitFixed == null) errors.push('이익(수동)는 필수 — 자동계산을 안 하므로 직접 입력해야 함');

  const target = String(cell('target') || '').trim();
  if (!target) errors.push('타겟조건 없음');

  // 중복 체크 — 발송일시+매체사+매출처+브랜드+상품+담당자+타겟이 전부 같은 캠페인이 기존 DB에
  // 이미 있으면 같은 파일을 실수로 두 번 올린 것으로 보고 막는다. 같은 파일 안에서의 중복은
  // campXlsxFileSelect에서 전체 행을 모은 뒤 한 번 더 검사한다.
  const dupKey = _campXlsxDupKey(dateVal, mediaName, sellerName, brandName, product, opsName, target);
  const dupExisting = dateVal && DATA.find(c =>
    _campXlsxDupKey(c.date, c.media, c.seller || c.adv, c.content, c.product, c.ops, c.target) === dupKey
  );
  if (dupExisting) errors.push(`이미 등록된 캠페인과 중복됨(기존 ID: ${dupExisting.id})`);

  const dtarget = String(cell('dtarget') || '').trim();
  const msg = String(cell('msg') || '').trim();
  if (!msg) errors.push('발송문구 없음');
  const note = String(cell('note') || '').trim();
  const adpromo = String(cell('adpromo') || '').trim();

  const actual = _campXlsxNum(cell('actual'));
  if (actual == null || actual < 0) errors.push('실발송수량은 0 이상의 숫자여야 함(이 템플릿은 전부 성과입력완료로 처리되므로 필수)');
  const clicks = _campXlsxNum(cell('clicks'));
  if (clicks == null || clicks < 0) errors.push('클릭수는 0 이상의 숫자여야 함');
  const db = _campXlsxNum(cell('db')); // 없을 수 있음(문자 발송만 하고 DB 수집은 안 하는 캠페인)
  // 클릭률·DB등록률은 시트의 수식값을 믿지 않고 여기서 다시 계산한다(엑셀이 재계산을 안 돌렸을 수 있어서),
  // epCalcCTR()/epCalcDBR()과 동일한 공식.
  const ctr = (actual != null && actual > 0 && clicks != null) ? Math.round((clicks / actual) * 100 * 100) / 100 : null;
  const dbr = (clicks != null && clicks > 0 && db != null) ? Math.round((db / clicks) * 100 * 100) / 100 : null;

  const doc = {
    regDate: '', // 커밋 시점에 채움(파일 읽는 시점과 실제 저장 시점이 다를 수 있어서)
    promo: adpromo, cat: brandCat,
    date: dateVal, media: mediaName, product,
    clicks, ctr, dbr,
    status: '성과입력완료', testOk: true, sent: true,
    regUser: currentUser ? currentUser.id : '',
    seller: sellerName, adv: sellerName,
    content: brandName || null,
    ops: opsName, dept: (typeof _getDeptByName === 'function' && _getDeptByName(opsName)) || '',
    sellUnit, qty: sched || 0, svc, disc,
    billBase: 'actual',
    sellBillBase: BILLBASE_MAP[sellBillRaw] || 'actual',
    buyBillBase: BILLBASE_MAP[buyBillRaw] || 'actual',
    comm, buyUnit: buyUnitFixed || 0,
    adcostFixed, amtFixed, buyAmtFixed, revFixed, profitFixed,
    svcApplyAdv: svcApplyAdvRaw === 'Y', svcApplyMedia: svcApplyMediaRaw === 'Y',
    agrate, dateEnd: '',
    daAdcost: 0, daBillBase: '', daFeeYn: '', cpaFeeYn: '', daImage: [],
    pcAdvUnit: 0, pcOhcCost: 0, pcDnuUnit: 0, pcInflow: 0, pcAgree: 0,
    cpsFinalSales: 0, cpsTotalComm: 0, cpsMediaComm: 0, stlMonth: '',
    target, dtarget, msg, note,
    actual, db,
  };

  return { rowNum, valid: errors.length === 0, errors, doc, isNewSeller, isNewBrand, sellerName, brandName, brandCat, isNewMedia, mediaName, dupKey };
}

function campXlsxFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
      const ws = wb.Sheets['템플릿'] || wb.Sheets[wb.SheetNames[0]];
      // header:1 → 이름 매칭이 아니라 배열(행) 그대로 받는다(헤더 텍스트의 " *" 표시와 무관하게 안전).
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      // 완전 빈 행은 건너뛰되, 실제 엑셀 행 번호(헤더=1행이므로 데이터는 2행부터)는 건너뛰기 전 위치 기준으로
      // 매겨야 오류 메시지가 가리키는 행 번호가 실제 파일과 어긋나지 않는다.
      _campXlsxRows = rows.slice(1)
        .map((row, i) => ({ row, rowNum: i + 2 }))
        .filter(({ row }) => row.some(v => String(v ?? '').trim() !== ''))
        .map(({ row, rowNum }) => campXlsxValidateRow(row, rowNum));
      // 같은 파일 안에서의 중복 — 기존 DB 대조는 campXlsxValidateRow가 이미 했으니, 여기선
      // 이번 파일의 행끼리만 같은 dupKey가 두 번 이상 나오면 처음 등장한 행만 남기고 나머지를 에러 처리.
      const seenKeys = new Set();
      _campXlsxRows.forEach(r => {
        // 핵심 필드가 다 채워진 행끼리만 비교 — 이미 다른 이유로 빈 값투성이인 행들이 서로
        // "중복"으로 잘못 잡히는 걸 막는다(그런 행은 각자의 개별 오류로 이미 걸린다).
        if (!(r.doc.date && r.doc.media && r.doc.seller && r.doc.product && r.doc.ops && r.doc.target)) return;
        if (seenKeys.has(r.dupKey)) { r.errors.push('같은 파일 안에 동일한 캠페인이 중복 입력됨'); r.valid = false; }
        else seenKeys.add(r.dupKey);
      });
    } catch (err) {
      console.error('[캠페인 일괄등록] 엑셀 읽기 실패', err);
      toast('엑셀 파일을 읽을 수 없습니다', 'err');
      _campXlsxRows = [];
    }
    campXlsxRenderPreview();
  };
  reader.readAsArrayBuffer(file);
}

function campXlsxRenderPreview() {
  const el = document.getElementById('camp-xlsx-preview');
  if (!el) return;
  const total = _campXlsxRows.length;
  const validRows = _campXlsxRows.filter(r => r.valid);
  const validCnt = validRows.length;
  const newCnt = validRows.filter(r => r.isNewSeller || r.isNewBrand).length;
  const errRows = _campXlsxRows.filter(r => !r.valid);
  // 오류 행만 보여주면 정상 행은 뭐가 문제였는지(=문제 없었는지) 확인할 길이 없어서, 모든
  // 행을 다 나열하고 정상 행은 초록 "정상"으로, 오류 행은 기존처럼 빨간 사유로 표기한다(2026-09-03).
  const errHtml = total ? `
    <div style="max-height:240px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;margin-top:8px;">
      <table style="width:100%;font-size:12px;">
        <thead><tr style="background:var(--surface2);"><th style="padding:5px 8px;text-align:left;">행</th><th style="padding:5px 8px;text-align:left;">결과</th></tr></thead>
        <tbody>${_campXlsxRows.map(r => `<tr><td style="padding:4px 8px;color:var(--text3);">${r.rowNum}</td><td style="padding:4px 8px;color:${r.valid ? 'var(--green)' : 'var(--red)'};">${r.valid ? '정상' : _escHtml(r.errors.join(', '))}</td></tr>`).join('')}</tbody>
      </table>
    </div>` : '';
  const newSellerBrandRows = validRows.filter(r => r.isNewSeller || r.isNewBrand);
  const newHtml = newCnt ? `
    <div class="form-hint" style="margin-top:4px;">이 중 <b style="color:var(--accent);">${newCnt}</b>건은 매출처/브랜드를 새로 생성합니다</div>
    <div style="max-height:240px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;margin-top:8px;">
      <table style="width:100%;font-size:12px;">
        <thead><tr style="background:var(--surface2);"><th style="padding:5px 8px;text-align:left;">행</th><th style="padding:5px 8px;text-align:left;">신규 매출처/브랜드</th></tr></thead>
        <tbody>${newSellerBrandRows.map(r => `<tr><td style="padding:4px 8px;color:var(--text3);">${r.rowNum}</td><td style="padding:4px 8px;color:var(--accent);">${
          r.isNewSeller
            ? `${_escHtml(r.sellerName)} 매출처 + '${_escHtml(r.brandName)}' 브랜드를 새로 생성합니다`
            : `'${_escHtml(r.brandName)}' 브랜드를 새로 생성합니다 (매출처: ${_escHtml(r.sellerName)})`
        }</td></tr>`).join('')}</tbody>
      </table>
    </div>` : '';
  const newMediaRows = validRows.filter(r => r.isNewMedia);
  const newMediaHtml = newMediaRows.length ? `
    <div style="max-height:240px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;margin-top:8px;">
      <table style="width:100%;font-size:12px;">
        <thead><tr style="background:var(--surface2);"><th style="padding:5px 8px;text-align:left;">행</th><th style="padding:5px 8px;text-align:left;">신규 매체사</th></tr></thead>
        <tbody>${newMediaRows.map(r => `<tr><td style="padding:4px 8px;color:var(--text3);">${r.rowNum}</td><td style="padding:4px 8px;color:var(--accent);">${_escHtml(r.mediaName)} 매체사를 새로 생성합니다</td></tr>`).join('')}</tbody>
      </table>
    </div>` : '';
  el.innerHTML = total
    ? `<div class="form-hint">총 <b>${total}</b>행 · 정상 <b style="color:var(--green);">${validCnt}</b>건 · 오류 <b style="color:var(--red);">${errRows.length}</b>건${errRows.length ? ' (오류 행은 제외하고 등록합니다)' : ''}</div>${newHtml}${newMediaHtml}${errHtml}`
    : '';
  const importBtn = document.getElementById('camp-xlsx-import-btn');
  if (importBtn) importBtn.disabled = validCnt === 0;
}

async function campXlsxImport() {
  const validRows = _campXlsxRows.filter(r => r.valid);
  if (!validRows.length) return;
  if (!_fbIdGuard(['campaigns'])) return; // 캐시만 받은 직후엔 번호 겹침 방지
  const btn = document.getElementById('camp-xlsx-import-btn');
  if (btn) { btn.disabled = true; btn.textContent = '등록하는 중…'; }
  try {
    const now = new Date();
    const regDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let successCnt = 0;
    // 같은 파일 안 여러 행이 같은 신규 매출처/브랜드를 참조할 수 있어서, SELLER_DATA(구독 갱신은
    // 비동기라 이번 루프 중엔 안 바뀜)가 아니라 이 배치 로컬 맵으로 먼저 찾아 중복 생성을 막는다.
    const sellerBatch = new Map(SELLER_DATA.map(s => [s.company, s]));
    // 매체사도 매출처와 같은 이유로 배치 로컬 Set으로 중복 생성을 막는다 — 이름만으로 생성하고
    // 수수료 기준값(c1Base 등)은 비워둔 채 나중에 매체사관리에서 채우면 된다.
    const mediaBatch = new Set(MEDIA_DATA.map(m => m.company));
    for (const r of validRows) {
      if (r.isNewSeller || r.isNewBrand) {
        const existing = sellerBatch.get(r.sellerName);
        const seller = existing
          ? Object.assign({}, existing, { brands: (existing.brands || []).slice() })
          : { type: '광고주', company: r.sellerName, brands: [] };
        if (!seller.brands.some(b => (b.name || b) === r.brandName)) {
          seller.brands.push({ name: r.brandName, cat: r.brandCat });
        }
        sellerBatch.set(r.sellerName, seller);
        await _fbSaveSeller(seller);
      }
      if (r.isNewMedia && !mediaBatch.has(r.mediaName)) {
        mediaBatch.add(r.mediaName);
        const today = now;
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        await _fbSaveMedia({ type: '매체사', company: r.mediaName, createdAt: todayStr });
      }
      const id = _campNewId();
      const doc = Object.assign({}, r.doc, { id, regDate });
      await _fbSaveCampaign(doc);
      successCnt++;
    }
    toast(`✓ 캠페인 ${successCnt}건을 일괄등록했습니다`, 'ok');
    closeModal('camp-modal-xlsx');
    _campXlsxRows = [];
  } catch (e) {
    console.error('[캠페인 일괄등록] 가져오기 실패', e);
    toast('등록 중 오류가 발생했습니다', 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '일괄등록'; }
  }
}

function _campBuildXlsxModalShell() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'camp-modal-xlsx';
  overlay.innerHTML = `
    <div class="modal" style="width:600px;max-width:96vw;">
      <div class="modal-head">
        <span class="modal-title">📥 캠페인 일괄등록 (기본형)</span>
        <button class="modal-close" onclick="closeModal('camp-modal-xlsx')">✕</button>
      </div>
      <div class="modal-body">
        <p class="form-hint" style="line-height:1.6;">
          MMS·LMS·실시간 발송·PUSH·카톡MSG 캠페인을 정해진 양식으로 한 번에 등록합니다. 이미 종료된 캠페인 기준이라
          업로드하는 모든 건은 <b>상태 = 성과입력완료</b>로 저장됩니다.<br>
          담당자는 <b>참고 시트</b>의 값과 정확히 일치해야 합니다. 매출처·브랜드·매체사는 참고 시트에 없으면
          <b>새로 자동 생성</b>되며, 이 경우 매출처·브랜드는 카테고리 컬럼 입력이 필수입니다(기존이면 무시됨).
          매체사는 이름만으로 생성되므로 수수료 기준값 등은 나중에 매체사관리에서 입력해야 합니다.
          금액·수수료는 자동계산 없이 입력한 값 그대로 저장됩니다. 양식의 컬럼명 뒤에 <b>" *"</b>가 붙은 항목은 필수입니다.<br>
          <b>클릭률·DB등록률은 직접 입력하는 칸이 아닙니다</b> — 실발송수량/클릭수/DB등록수를 입력하면 엑셀 수식으로
          자동 계산되고, 등록 시에도 그 세 값으로 서버에서 다시 계산해 저장합니다.
        </p>
        <div style="display:flex;gap:8px;margin:12px 0;">
          <button class="btn btn-outline btn-sm" onclick="campXlsxDownloadTemplate()">📄 양식 다운로드</button>
          <button class="btn btn-outline btn-sm" onclick="document.getElementById('camp-xlsx-file').click()">📁 파일 선택</button>
          <input type="file" id="camp-xlsx-file" accept=".xlsx,.xls" style="display:none;" onchange="campXlsxFileSelect(this)">
        </div>
        <div id="camp-xlsx-preview"></div>
      </div>
      <div class="modal-foot">
        <span class="form-hint">오류 행은 제외하고 나머지만 등록합니다</span>
        <div style="margin-left:auto;">
          <button class="btn btn-primary btn-sm" id="camp-xlsx-import-btn" onclick="campXlsxImport()" disabled>일괄등록</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}
function campOpenXlsxImport() {
  _campXlsxRows = [];
  if (!document.getElementById('camp-modal-xlsx')) _campBuildXlsxModalShell();
  const fileInp = document.getElementById('camp-xlsx-file');
  if (fileInp) fileInp.value = '';
  const previewEl = document.getElementById('camp-xlsx-preview');
  if (previewEl) previewEl.innerHTML = '';
  const importBtn = document.getElementById('camp-xlsx-import-btn');
  if (importBtn) importBtn.disabled = true;
  openModal('camp-modal-xlsx');
}

/** 캠페인 목록 엑셀 다운로드 (현재 필터 적용된 목록) */
function downloadCampaignsExcel() {
  const headers = [
    'ID', '카테고리', '캠페인명', '매체사', '상품', '매출처', '광고내용',
    '담당자', '부서', '발송일시',
    '발송예약수량', '실발송수량',
    '매출단가(원)', '할인단가 (원/건)', '광고비', '실청구액', 'vat포함',
    '매입단가(원)', '서비스물량', '매입액', 'vat포함',
    '수수료율(%)', '대행료율(%)', '단계', '클릭수', 'CTR(%)'
  ];
  // 체크한 행이 있으면 그것만, 없으면 현재 필터 결과 전체
  const src = _campSel.size ? filtered.filter(c => _campSel.has(String(c.id))) : filtered;
  const rows = [headers, ...src.map(c => {
    const ctrVal = c.ctr != null ? (typeof c.ctr === 'string' ? parseFloat(c.ctr) : c.ctr) : '';
    const opsUser = USERS.find(u => u.name === c.ops);
    const deptDisplay = opsUser ? [opsUser.bonbu, opsUser.dept].filter(Boolean).join(' ') : c.dept;
    // 금액 컬럼은 정산내역 엑셀(downloadSettlementExcel)과 같은 계산·같은 공란 규칙 —
    // 정산 데이터가 없으면(_stlHas false) 매출쪽 공란, 매입 근거가 없으면 매입쪽 공란
    const a      = _stlAmt(c);
    const has    = _stlHas(c);
    const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (['DA','IPTV'].includes(c.product) && !!c.comm));
    const r  = v => has    ? v : '';
    const rb = v => hasBuy ? v : '';
    const amt = a.amt ?? a.adc;
    return [
      c.id, _getCat(c), _cName(c), c.media, c.product,
      c.seller || c.adv || '', c.content || '',
      c.ops, deptDisplay, c.date,
      c.qty || '', c.actual != null && c.actual !== '' ? c.actual : '',
      c.sellUnit || '', c.disc || '', r(_campAdcost(c)), r(amt), r(amt + a.adcVat),
      c.buyUnit || '', c.svc || '', rb(a.buyAmt), rb(a.buyAmt + a.buyVat),
      c.comm || '', c.agrate || '', c.status,
      c.clicks != null ? c.clicks : '', ctrVal
    ];
  })];
  _xlsxDownload(rows, `캠페인목록_${_todayStr()}.xlsx`);
  toast(_campSel.size ? `✓ 선택한 ${src.length}건 엑셀 다운로드 완료` : '✓ 캠페인 목록 엑셀 다운로드 완료', 'ok');
}

// 정산탭 scope 필터용 — 캠페인의 '성과입력' 완료 여부(상품별 기준). DA/IPTV=광고비(daAdcost), CPA=_stlHas,
// CPS=최종매출(cpsFinalSales), 그 외=상태 '성과입력완료'. '성과입력완료만'/'성과미입력만' 필터가 공유한다.
function _stlPerfEntered(c) {
  if (['DA', 'IPTV'].includes(c.product)) return !!c.daAdcost;
  if (c.product === 'CPA') return _stlHas(c);
  if (c.product === 'CPS') return !!c.cpsFinalSales;
  return c.status === '성과입력완료';
}

/** 정산탭 현재 필터 기준 데이터 반환 (renderSettlement와 동일 로직) */
function _getStlFilteredData() {
  const scope    = document.getElementById('stl-fScope')?.value  || 'settled';
  const prod     = document.getElementById('stl-fProd')?.value   || '';
  const cat      = document.getElementById('stl-fCat')?.value    || '';
  const media    = document.getElementById('stl-fMedia')?.value  || '';
  const adv      = document.getElementById('stl-fAdv')?.value    || '';
  const ops      = document.getElementById('stl-fOps')?.value    || '';
  const fQ       = (document.getElementById('stl-fQ')?.value     || '').trim().toLowerCase();
  const { bonbu, team } = _parseOrgFilter(document.getElementById('stl-fOrg')?.value || '');
  const selYear  = document.getElementById('stl-year')?.value    || '';
  const selMonth = document.getElementById('stl-month')?.value   || '';
  return DATA.filter(c => {
    if (scope === 'settled'   && !_stlPerfEntered(c)) return false;
    if (scope === 'unsettled' &&  _stlPerfEntered(c)) return false;
    if (prod  && c.product !== prod) return false;
    if (cat   && _getCat(c) !== cat) return false; // 브랜드 기준 카테고리(다른 화면과 동일)
    if (media && c.media !== media)  return false;
    if (adv   && (c.seller || c.adv || '') !== adv) return false;
    if (ops   && c.ops   !== ops)    return false;
    if (team || bonbu) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    const filterDate = _STL_MONTH_PRODUCTS.includes(c.product) ? (c.stlMonth || (c.date || '').slice(0, 7)) : (c.date || ''); // 정산월 있는 상품은 정산월, 비면 집행(시작)월
    if (selYear  && !filterDate.startsWith(selYear))    return false;
    if (selMonth && filterDate.slice(5, 7) !== selMonth) return false;
    if (fQ && !_stlQMatch(c, fQ)) return false;
    return true;
  });
}

/** 정산 엑셀 다운로드 */
async function downloadSettlementExcel() {
  if (typeof ExcelJS === 'undefined') { toast('ExcelJS 라이브러리 로드 실패. 인터넷 연결을 확인해주세요.', 'err'); return; }
  const settled = _getStlFilteredData().slice().sort((a, b) => {
    const ca = (a.cat || '').localeCompare(b.cat || '', 'ko');
    if (ca !== 0) return ca;
    const cb = (_cCompany(a) || '').localeCompare(_cCompany(b) || '', 'ko');
    if (cb !== 0) return cb;
    return (a.content || '').localeCompare(b.content || '', 'ko');
  });
  if (settled.length === 0) { toast('다운로드할 정산 데이터가 없습니다.', 'err'); return; }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dashboard';
  const ws = wb.addWorksheet('정산내역');

  // 열 정의 (너비 + 헤더)
  const colDefs = [
    { header: '발송일자',      width: 13 },
    { header: '상품',          width: 10 },
    { header: '카테고리',      width: 12 },
    { header: '매출처',        width: 18 },
    { header: '캠페인',        width: 28 },
    { header: '매출단가',      width: 12, numFmt: '#,##0' },
    { header: '발송수량',      width: 11, numFmt: '#,##0' },
    { header: '정산수량',      width: 11, numFmt: '#,##0' },
    { header: '광고비',        width: 14, numFmt: '#,##0' },
    { header: '실청구액',      width: 14, numFmt: '#,##0' },
    { header: 'VAT포함(매출)', width: 15, numFmt: '#,##0' },
    { header: '정산율(%)',     width: 10, numFmt: '0.0' },
    { header: '매체사',        width: 16 },
    { header: '매입처',        width: 16 },
    { header: '매입단가',      width: 12, numFmt: '#,##0' },
    { header: '인정수량',      width: 11, numFmt: '#,##0' },
    { header: '매입액',        width: 14, numFmt: '#,##0' },
    { header: 'VAT포함(매입)', width: 15, numFmt: '#,##0' },
    { header: '정산율(%)',     width: 10, numFmt: '0.0' },
    { header: '대행료율(%)',   width: 12, numFmt: '0.0' },
    { header: '대행수수료',    width: 14, numFmt: '#,##0' },
    { header: '매출이익',      width: 14, numFmt: '#,##0' },
    { header: '매출이익율(%)', width: 13, numFmt: '0.0' },
    { header: '매출계산서발행', width: 14 },
    { header: '입금',          width: 10 },
    { header: '매입계산서발행', width: 14 },
    { header: '지급',          width: 10 },
  ];
  ws.columns = colDefs.map(d => ({ width: d.width }));

  // 구분선 열 (오른쪽 border 두껍게): 매출 정산율%, 매입 정산율%, 매출이익율%
  // 광고비 컬럼 추가로 매출액 이후 열이 1칸씩 밀려 기존 {11,18,22} → {12,19,23}
  const SEP_COLS = new Set([12, 19, 23]);

  // 헤더 행
  const headerRow = ws.addRow(colDefs.map(d => d.header));
  headerRow.eachCell((cell, colNum) => {
    cell.font = { bold: true, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: false };
    cell.border = {
      top:    { style: 'thin',  color: { argb: 'FFB0BBD0' } },
      bottom: { style: 'thin',  color: { argb: 'FFB0BBD0' } },
      left:   { style: 'thin',  color: { argb: 'FFB0BBD0' } },
      right:  SEP_COLS.has(colNum)
        ? { style: 'medium', color: { argb: 'FF7A94C1' } }
        : { style: 'thin',  color: { argb: 'FFB0BBD0' } },
    };
  });
  headerRow.height = 22;

  // 자동 필터
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colDefs.length } };

  // 데이터 행
  settled.forEach(c => {
    const a      = _stlAmt(c);
    const has    = _stlHas(c);
    const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (['DA','IPTV'].includes(c.product) && !!c.comm));
    const r  = v => has    ? v : null;
    const rb = v => hasBuy ? v : null;
    const buyQty = a.buyActual ?? a.actual ?? 0;

    const values = [
      c.date ? c.date.slice(0, 10) : '',
      c.product, _getCat(c), _cCompany(c), _cName(c),
      r(c.sellUnit), r(c.qty), r(a.actual),
      r(_campAdcost(c)), r(a.amt ?? a.adc), r((a.amt ?? a.adc) + a.adcVat), r(+a.stlRate.toFixed(1)),
      c.media, MEDIA_DATA.find(x => x.company === c.media)?.invoiceTo || '',
      rb(c.buyUnit), rb(buyQty), rb(a.buyAmt), rb(a.buyAmt + a.buyVat), rb(+a.stlRate.toFixed(1)),
      r(c.agrate || 0), r(a.agFee), r(a.prf), r(+a.prfRate.toFixed(1)), // 대행료율 — 예전엔 c.comm(수수료율)이 잘못 들어갔음(정산 화면은 agrate)
      c.invoiceOut ? '발행' : '미발행',
      c.payIn      ? '완료' : '미완료',
      c.invoiceIn  ? '발행' : '미발행',
      c.payOut     ? '완료' : '미완료',
    ];

    const row = ws.addRow(values);
    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const def = colDefs[colNum - 1];
      if (def?.numFmt && cell.value !== null && cell.value !== '') cell.numFmt = def.numFmt;
      if (typeof cell.value === 'number') cell.alignment = { horizontal: 'right' };
      cell.border = {
        top:    { style: 'hair',  color: { argb: 'FFDDDDDD' } },
        bottom: { style: 'hair',  color: { argb: 'FFDDDDDD' } },
        left:   { style: 'hair',  color: { argb: 'FFDDDDDD' } },
        right:  SEP_COLS.has(colNum)
          ? { style: 'medium', color: { argb: 'FF7A94C1' } }
          : { style: 'hair',  color: { argb: 'FFDDDDDD' } },
      };
    });
  });

  // 첫 행 고정
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `정산내역_${_todayStr()}.xlsx`; a.click();
  URL.revokeObjectURL(url);
  toast('✓ 정산 내역 엑셀 다운로드 완료', 'ok');
}

/** 계산서 엑셀 — 매체사(매입처)별 시트 + 이미지 포함 (ExcelJS) */
async function downloadInvoiceExcel() {
  if (typeof ExcelJS === 'undefined') { toast('ExcelJS 라이브러리 로드 실패. 인터넷 연결을 확인해주세요.', 'err'); return; }
  const settled = _getStlFilteredData();
  if (settled.length === 0) { toast('다운로드할 데이터가 없습니다.', 'err'); return; }

  toast('엑셀 생성 중...', 'ok');

  // 이미지 캐시 미스 시 Firebase에서 로드
  const needLoad = settled.filter(c => c.invoiceInHasImg && !_INVOICE_IMG_CACHE[c.id]);
  await Promise.all(needLoad.map(async c => {
    const img = await _fbLoadInvoiceImage(c.id);
    if (img) _INVOICE_IMG_CACHE[c.id] = img;
  }));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dashboard';

  // 퍼미션콜 항목은 별도 시트(디앤유/OHC)로 분리
  const pcCamps = settled.filter(c => c.product === '퍼미션콜');

  // 퍼미션콜 제외하고 매체명 기준 그룹핑 — invoiceTo가 'CNCAD'인 경우만 CNCAD 시트로 합침
  const byMedia = {};
  settled.filter(c => c.product !== '퍼미션콜').forEach(c => {
    const mediaInfo = MEDIA_DATA.find(x => x.company === c.media);
    const key = mediaInfo?.invoiceTo === 'CNCAD' ? 'CNCAD' : (c.media || '미지정');
    if (!byMedia[key]) byMedia[key] = [];
    byMedia[key].push(c);
  });

  for (const sheetKey of Object.keys(byMedia).sort()) {
    const camps = byMedia[sheetKey];
    const mediaInfo = MEDIA_DATA.find(x => x.company === camps[0]?.media);
    if (mediaInfo?.payDay === '선입금' && camps.every(c => MEDIA_DATA.find(x=>x.company===c.media)?.payDay === '선입금')) continue;
    const media = sheetKey;
    const invoiceTo = sheetKey === 'CNCAD' ? 'CNCAD' : (mediaInfo?.invoiceTo || '');
    const ws = wb.addWorksheet(sheetKey.slice(0, 31));

    // A열 공백, B열(2)부터 표
    // 열 순서: A(빈칸), B광고기간, C캠페인명, D상품, E광고비, F매입단가, G발송수량, H매입액, I VAT, J합계, K계산서
    ws.columns = [
      { width: 3  }, // A — 빈칸
      { width: 14 }, // B — 광고기간
      { width: 36 }, // C — 캠페인명
      { width: 12 }, // D — 상품
      { width: 14 }, // E — 광고비(실청구액)
      { width: 13 }, // F — 매입단가
      { width: 12 }, // G — 발송수량
      { width: 14 }, // H — 매입액
      { width: 12 }, // I — VAT
      { width: 14 }, // J — 합계
      { width: 10 }, // K — 계산서
    ];

    // 제목 행 (B열에 표기)
    const titleRow = ws.addRow(['', `[${media}] 광고비 지급요청서`]);
    titleRow.getCell(2).font = { bold: true, size: 14, color: { argb: 'FF185FA5' } };
    if (invoiceTo) {
      const subRow = ws.addRow(['', `청구처: ${invoiceTo}`]);
      subRow.getCell(2).font = { size: 11, color: { argb: 'FF555555' } };
    }
    const _bankStr = [...[mediaInfo?.bankHolder, mediaInfo?.bankName].filter(Boolean), ...(mediaInfo?.bankAccount ? [`계좌번호 : ${mediaInfo.bankAccount}`] : [])].join(' | ');
    if (_bankStr) {
      const _bankLabel = mediaInfo?.bankUpdatedAt ? `계좌정보: ${_bankStr}  (${mediaInfo.bankUpdatedAt})` : `계좌정보: ${_bankStr}`;
      const bankRow = ws.addRow(['', _bankLabel]);
      bankRow.getCell(2).font = { size: 11, color: { argb: 'FF555555' } };
    }
    ws.addRow([]);

    // 헤더 행
    const headerRow = ws.addRow(['', '광고기간', '캠페인명', '상품', '광고비', '매입단가(원)', '발송수량', '매입액(원)', 'VAT(원)', '합계(원)', '계산서']);
    headerRow.eachCell((cell, colNum) => {
      if (colNum === 1) return;
      cell.font = { bold: true, size: 11 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } };
      cell.border = {
        top:    { style: 'thin', color: { argb: 'FFCCCCCC' } },
        bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        left:   { style: 'thin', color: { argb: 'FFCCCCCC' } },
        right:  { style: 'thin', color: { argb: 'FFCCCCCC' } },
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // 데이터 행
    // 숫자 열(1-based): E=5(광고비), F=6(매입단가), G=7(발송수량), H=8(매입액), I=9(VAT), J=10(합계)
    const NUM_COLS = new Set([5, 6, 7, 8, 9, 10]);
    let totalAdc = 0, totalBuy = 0, totalVat = 0;
    camps.forEach(c => {
      const a = _stlAmt(c);
      const has = _stlHas(c);
      const isCPS = c.product === 'CPS';
      const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (['DA','IPTV'].includes(c.product) && !!c.comm) || (isCPS && !!c.cpsMediaComm));
      const adcost = has ? (isCPS ? a.adc : (a.amt ?? a.adc)) : null;
      const buyAmt = hasBuy ? a.buyAmt : null;
      const buyVat = hasBuy ? a.buyVat : null;
      if (adcost) totalAdc += adcost;
      if (buyAmt)  totalBuy += buyAmt;
      if (buyVat)  totalVat += buyVat;

      const row = ws.addRow([
        '',
        (c.date || '').slice(0, 10),
        _cName(c),
        c.product || '',
        adcost,
        hasBuy ? (c.buyUnit || null) : null,
        c.actual || null,
        buyAmt,
        buyVat,
        hasBuy ? buyAmt + buyVat : null,
        c.invoiceIn || '미처리',
      ]);
      row.eachCell({ includeEmpty: true }, (cell, colNum) => {
        if (colNum === 1) return;
        if (NUM_COLS.has(colNum) && typeof cell.value === 'number') {
          cell.numFmt = '#,##0';
          cell.alignment = { horizontal: 'right' };
        }
        cell.border = {
          top:    { style: 'hair', color: { argb: 'FFDDDDDD' } },
          bottom: { style: 'hair', color: { argb: 'FFDDDDDD' } },
          left:   { style: 'hair', color: { argb: 'FFDDDDDD' } },
          right:  { style: 'hair', color: { argb: 'FFDDDDDD' } },
        };
      });
    });

    // 합계 행
    const totalRow = ws.addRow(['', '합계', '', '', totalAdc, '', '', totalBuy, totalVat, totalBuy + totalVat, '']);
    totalRow.eachCell((cell, colNum) => {
      if (colNum === 1) return;
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBE6' } };
      if (NUM_COLS.has(colNum) && typeof cell.value === 'number') {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right' };
      }
    });

    ws.addRow([]);
    ws.addRow([]);

    // 이미지 삽입
    for (const c of camps) {
      const imgs = _INVOICE_IMG_CACHE[c.id];
      if (!imgs || !imgs.length) continue;

      // 캠페인 레이블 행 (B열에 표기)
      const labelRow = ws.addRow(['', `▼ ${_cName(c)}`]);
      labelRow.getCell(2).font = { italic: false, color: { argb: 'FF333333' }, size: 10 };

      for (let j = 0; j < imgs.length; j++) {
        const imgData = imgs[j];
        const ext = imgData.startsWith('data:image/png') ? 'png' : 'jpeg';
        const base64 = imgData.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

        // 원본 이미지 크기 측정
        const imgEl = new Image();
        imgEl.src = imgData;
        await new Promise(r => { imgEl.onload = r; imgEl.onerror = r; });
        const ow = imgEl.naturalWidth  || 800;
        const oh = imgEl.naturalHeight || 600;

        // 최대 25행(500px) × 950px 박스 안에 비율 유지하며 축소
        const MAX_H_PX = 25 * 20; // 500px
        const MAX_W_PX = 950;
        const scale = Math.min(MAX_W_PX / ow, MAX_H_PX / oh, 1);
        const pw = Math.round(ow * scale);
        const ph = Math.round(oh * scale);

        // ExcelJS ext는 픽셀 단위를 직접 받음 (내부적으로 EMU 변환 처리)
        const imgId = wb.addImage({ base64, extension: ext });
        const anchorRow = ws.rowCount;

        ws.addImage(imgId, {
          tl: { col: 1, row: anchorRow },
          ext: { width: pw, height: ph },
          editAs: 'oneCell',
        });

        // 이미지 높이만큼 빈 행 추가 (Excel 기본 행 높이 ≈ 20px)
        const rowsNeeded = Math.ceil(ph / 20) + 1;
        for (let i = 0; i < rowsNeeded; i++) ws.addRow([]);

        // 마지막 이미지면 캠페인 간 간격 5행, 아니면 이미지 간 간격 3행
        const gapRows = j === imgs.length - 1 ? 5 : 3;
        for (let i = 0; i < gapRows; i++) ws.addRow([]);
      }
    }
  }

  // 퍼미션콜 → 디앤유 / OHC 시트 2개 생성
  if (pcCamps.length > 0) {
    const PC_NUM_COLS = new Set([5, 6, 7, 8, 9]); // E(광고비) F(매입단가) G(매입액) H(VAT) I(합계)
    const _buildPCSheet = (sheetName, billTo, getBuyAmt, buyUnit, bankStr) => {
      const ws = wb.addWorksheet(sheetName);
      ws.columns = [
        { width: 3  }, { width: 14 }, { width: 36 }, { width: 12 },
        { width: 14 }, { width: 13 }, { width: 14 }, { width: 12 },
        { width: 14 }, { width: 10 },
      ];

      // 1행: 제목
      const titleRow = ws.addRow(['', '[퍼미션콜] 광고비 지급요청서']);
      titleRow.getCell(2).font = { bold: true, size: 14, color: { argb: 'FF185FA5' } };

      // 2행: 청구처
      const subRow = ws.addRow(['', `청구처: ${billTo}`]);
      subRow.getCell(2).font = { size: 11, color: { argb: 'FF555555' } };
      if (bankStr) {
        const bankRow = ws.addRow(['', `계좌정보: ${bankStr}`]);
        bankRow.getCell(2).font = { size: 11, color: { argb: 'FF555555' } };
      }

      // 다음 행: 헤더 (빈 행 없이 바로)
      const hdrRow = ws.addRow(['', '광고기간', '캠페인명', '상품', '광고비', '매입단가(원)', '매입액(원)', 'VAT(원)', '합계(원)', '계산서']);
      hdrRow.eachCell((cell, colNum) => {
        if (colNum === 1) return;
        cell.font = { bold: true, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCCCCCC' } }, bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
          left: { style: 'thin', color: { argb: 'FFCCCCCC' } }, right: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });

      // 데이터 행
      let totalAdc = 0, totalBuy = 0;
      pcCamps.forEach(c => {
        const agree  = c.pcAgree   || 0;
        const advU   = c.pcAdvUnit || 0;
        const adcost = agree * advU;
        const buyAmt = getBuyAmt(c);
        const vat    = Math.round(buyAmt * 0.1);
        const total  = buyAmt + vat;
        totalAdc += adcost;
        totalBuy += buyAmt;

        const dataRow = ws.addRow([
          '', (c.date || '').slice(0, 10), _cName(c), '퍼미션콜',
          adcost || null, buyUnit || null, buyAmt, vat, total, '미처리',
        ]);
        dataRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
          if (colNum === 1) return;
          if (PC_NUM_COLS.has(colNum)) {
            cell.numFmt = '#,##0';
            cell.alignment = { horizontal: 'right' };
          }
          cell.border = {
            top: { style: 'hair', color: { argb: 'FFDDDDDD' } }, bottom: { style: 'hair', color: { argb: 'FFDDDDDD' } },
            left: { style: 'hair', color: { argb: 'FFDDDDDD' } }, right: { style: 'hair', color: { argb: 'FFDDDDDD' } },
          };
        });
      });

      // 합계 행
      const totalVat   = Math.round(totalBuy * 0.1);
      const totalTotal = totalBuy + totalVat;
      const totalRow = ws.addRow([
        '', '합계', '', '', totalAdc || null, '', totalBuy, totalVat, totalTotal, '',
      ]);
      totalRow.eachCell((cell, colNum) => {
        if (colNum === 1) return;
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBE6' } };
        if (PC_NUM_COLS.has(colNum)) {
          cell.numFmt = '#,##0';
          cell.alignment = { horizontal: 'right' };
        }
      });
    };

    const _pcBank = name => {
      const m = MEDIA_DATA.find(x => x.company === name);
      if (!m) return '';
      const str = [...[m.bankHolder, m.bankName].filter(Boolean), ...(m.bankAccount ? [`계좌번호 : ${m.bankAccount}`] : [])].join(' | ');
      return str ? (m.bankUpdatedAt ? `${str}  (${m.bankUpdatedAt})` : str) : '';
    };
    _buildPCSheet('디앤유', '디앤유', c => (c.pcAgree || 0) * 5500, 5500, _pcBank('디앤유'));
    _buildPCSheet('OHC', 'OHC', c => c.pcOhcCost || 0, null, _pcBank('OHC'));
  }

  // 버퍼 → Blob → 다운로드
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `광고비 지급요청서_${_todayStr()}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
  toast('✓ 광고비 지급요청서 다운로드 완료', 'ok');
}

/** 다운로드 드롭다운 토글 (fixed 위치 계산) */
function toggleStlDownload(btn) {
  const menu = document.getElementById('stl-dl-menu');
  if (!menu) return;
  const opening = menu.style.display === 'none' || !menu.style.display;
  if (!opening) { menu.style.display = 'none'; return; }
  // 버튼 위치 기준으로 fixed 좌표 계산
  const r = btn.getBoundingClientRect();
  menu.style.display = '';
  const menuW = menu.offsetWidth;
  menu.style.top  = (r.bottom + 4) + 'px';
  menu.style.left = Math.max(4, r.right - menuW) + 'px';
  setTimeout(() => {
    document.addEventListener('click', function _close(e) {
      if (!e.target.closest('#stl-dl-menu') && !e.target.closest('#stl-dl-wrap')) {
        menu.style.display = 'none';
        document.removeEventListener('click', _close);
      }
    });
  }, 0);
}

// ── 계산서 이미지 캐시 (campaignId → base64) ──
const _INVOICE_IMG_CACHE = {}; // campaignId → string[] (base64 배열)
let _invoiceInPendingImgs = []; // 모달 임시 배열

/** Firebase — 계산서 이미지 로드 (배열 반환, 구버전 단일 데이터 호환) */
async function _fbLoadInvoiceImage(campaignId) {
  if (!window._db) return null;
  try {
    const doc = await window._db.collection('invoiceImages').doc(campaignId).get();
    if (!doc.exists) return null;
    const d = doc.data();
    // 구버전: { data: '...' } → 배열로 변환
    if (d.images) return d.images;
    if (d.data)   return [d.data];
    return null;
  } catch(e) { console.error('[FB] 계산서 이미지 로드 실패:', e); return null; }
}

/** Firebase — 계산서 이미지 저장 (null이면 삭제) */
async function _fbSaveInvoiceImage(campaignId, imgs) {
  if (!window._db) return;
  try {
    if (imgs && imgs.length) {
      await window._db.collection('invoiceImages').doc(campaignId).set({
        images: imgs, updatedAt: new Date().toISOString()
      });
    } else {
      await window._db.collection('invoiceImages').doc(campaignId).delete();
    }
  } catch(e) { console.error('[FB] 계산서 이미지 저장 실패:', e); }
}

/** 이미지 리사이즈/압축 후 배열에 추가 */
function _invInAddImage(dataUrl) {
  const tmpImg = new Image();
  tmpImg.onload = () => {
    const MAX_W = 1400;
    const scale = tmpImg.width > MAX_W ? MAX_W / tmpImg.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width  = Math.round(tmpImg.width  * scale);
    canvas.height = Math.round(tmpImg.height * scale);
    canvas.getContext('2d').drawImage(tmpImg, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.82);
    _invoiceInPendingImgs.push(compressed);
    _renderInvInImgList();
  };
  tmpImg.src = dataUrl;
}

/** 이미지 목록 렌더링 */
function _renderInvInImgList() {
  const list = document.getElementById('invInImgList');
  const st   = document.getElementById('invInPasteStatus');
  if (!list) return;
  list.innerHTML = _invoiceInPendingImgs.map((src, i) => `
    <div style="position:relative;display:inline-block;">
      <img src="${src}" onclick="openLightbox(${i})" style="width:90px;height:72px;object-fit:cover;border-radius:5px;border:1px solid var(--border);cursor:zoom-in;">
      <button onclick="invInRemoveImg(${i})" style="position:absolute;top:-6px;right:-6px;width:18px;height:18px;border-radius:50%;background:#e53;color:#fff;border:none;cursor:pointer;font-size:11px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0;">✕</button>
    </div>`).join('');
  if (st) st.textContent = _invoiceInPendingImgs.length ? `✓ ${_invoiceInPendingImgs.length}장 첨부됨` : '';
}

// ── 이미지 라이트박스 ──
let _lbImgs = [];
let _lbIdx  = 0;

function openLightbox(idx, imgs) {
  _lbImgs = imgs ? [...imgs] : [..._invoiceInPendingImgs];
  _lbIdx  = idx;
  _lbRender();
  const el = document.getElementById('modalLightbox');
  if (el) { el.style.display = 'flex'; }
}

function closeLightbox() {
  const el = document.getElementById('modalLightbox');
  if (el) el.style.display = 'none';
  _lbImgs = [];
}

function lightboxNav(dir) {
  _lbIdx = (_lbIdx + dir + _lbImgs.length) % _lbImgs.length;
  _lbRender();
}

function _lbRender() {
  const img     = document.getElementById('lb-img');
  const counter = document.getElementById('lb-counter');
  const prev    = document.getElementById('lb-prev');
  const next    = document.getElementById('lb-next');
  if (img)     img.src = _lbImgs[_lbIdx] || '';
  if (counter) counter.textContent = _lbImgs.length > 1 ? `${_lbIdx + 1} / ${_lbImgs.length}` : '';
  const multi = _lbImgs.length > 1;
  if (prev) prev.style.display = multi ? 'flex' : 'none';
  if (next) next.style.display = multi ? 'flex' : 'none';
}

/** 이미지 삭제 */
function invInRemoveImg(idx) {
  _invoiceInPendingImgs.splice(idx, 1);
  _renderInvInImgList();
}

/** 파일 선택 → 이미지 추가 */
function invInFileSelect(input) {
  const files = Array.from(input.files || []);
  files.forEach(file => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = ev => _invInAddImage(ev.target.result);
    reader.readAsDataURL(file);
  });
  input.value = ''; // 동일 파일 재선택 허용
}

// 클립보드 붙여넣기 → 계산서 이미지 (modalInvoiceIn 열렸을 때만)
document.addEventListener('paste', function(e) {
  const modal = document.getElementById('modalInvoiceIn');
  if (!modal || !modal.classList.contains('open')) return;
  if (_invoiceInPendingValue !== '발행완료') return;
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of Array.from(items)) {
    if (!item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (!file) continue;
    const reader = new FileReader();
    reader.onload = ev => _invInAddImage(ev.target.result);
    reader.readAsDataURL(file);
    break;
  }
});

// ══════════════════════════════════════════
// 월별 발송량
// ══════════════════════════════════════════
// 발송량 집계 대상 = 실제 '발송수량'이 있는 문자류만. DA/IPTV(노출)·CPA(노출수가 c.actual, DB가 c.qty)·
// CPS·퍼미션콜은 단위가 달라 발송량에 섞이면 숫자가 오염되므로 제외한다(2026-11-12, 사용자 결정).
const MLY_EXCLUDE_PRODUCTS = ['DA', 'IPTV', 'CPA', 'CPS', '퍼미션콜'];
const _mlyIsSend = c => !MLY_EXCLUDE_PRODUCTS.includes(c.product);

// ── 월별 발송량 (2026-11-25 개편) ──
// 위→아래: ⚠ 확인 필요 알림(미입력·발송률 90% 미만, 펼침) → 요약 카드(지난달 대비) + 올해 월별 추이 →
// 매체사별 표(누른 줄 바로 아래 카테고리별 성과) → 매출처별(카테고리 묶음, 기존 그대로).
let _mlyOpenMedia = null, _mlyAlertOpen = false, _mlyAlertMode = 'na', _mlyMetric = 'send';
const _mlyFmtAdc = v => v >= 100000000 ? (v/100000000).toFixed(2).replace(/\.?0+$/,'')+'억원' : (v/10000).toFixed(2).replace(/\.?0+$/,'')+'만원';
function _mlySrc(year, month) {
  return DATA.filter(c => {
    if (!_mlyIsSend(c)) return false; // 문자 발송 상품만(DA·IPTV·CPA·CPS·퍼미션콜 제외)
    if (!(c.date || '').startsWith(year)) return false;
    if (month && c.date.slice(5,7) !== month) return false;
    return true;
  });
}
const _mlyHasAct = c => c.actual != null && c.actual !== '';
function _mlySum(src) {
  return {
    n: src.length,
    qty: src.reduce((s,c) => s+(c.qty||0), 0),
    actual: src.reduce((s,c) => s+(+c.actual||0), 0),
    adc: src.reduce((s,c) => s + _campAdcost(c), 0),
  };
}
function mlySetMonth(m) { const el = document.getElementById('mly-month'); if (el) el.value = m; _mlyOpenMedia = null; renderMonthly(); }
function mlySetMetric(m) { _mlyMetric = m; renderMonthly(); }
function mlyToggleAlert() { _mlyAlertOpen = !_mlyAlertOpen; renderMonthly(); }
function mlySetAlertMode(m) { _mlyAlertMode = m; _mlyAlertOpen = true; renderMonthly(); }
// 매출처별 발송량 → 성과분석 광고주 히스토리로 이동(2026-11-25). adv를 주면 그 매출처를 골라 둔 상태로 열고,
// 성과분석 연도 필터를 월별 발송량에서 보던 연도로 맞춘다.
function mlyGoPerfHistory(adv) {
  // 성과분석 첫 화면을 거치지 않게, 진입 전에 '히스토리 탭 + 연도 + 매출처'를 예약해 두면
  // initPerfScreen이 처음부터 그 상태로 한 번만 그린다(예전엔 기본 화면을 그린 뒤 다시 바꿔서 깜빡였음)
  const year = document.getElementById('mly-year')?.value || '';
  _perfPendingTab = 'history';
  if (adv) _perfPendingBrandView = { adv, brand: '' };
  if (year) _perfPendingFilters = { year, months: [] };
  goScreen('perf');
}
function mlyToggleMedia(name) { _mlyOpenMedia = _mlyOpenMedia === name ? null : name; renderMonthly(); }
function _mlyOpenCamp(id) { const idx = DATA.findIndex(d => d.id === id); if (idx !== -1) openCalPreview(idx); }

function renderMonthly() {
  // 연도 셀렉트 초기화 (최초 1회) — 연도 선택지 공통 규칙(2025~올해+1, _yearOptRange)
  const yearSel  = document.getElementById('mly-year');
  const monthSel = document.getElementById('mly-month');
  const now = new Date();
  const curYear  = String(now.getFullYear());
  const curMonth = String(now.getMonth() + 1).padStart(2, '0');
  const years = _yearOptRange().map(String);
  if (yearSel.options.length === 0) {
    years.forEach(y => { const o = document.createElement('option'); o.value=y; o.textContent=y+'년'; yearSel.appendChild(o); });
    yearSel.value = years.includes(curYear) ? curYear : years[years.length-1];
    monthSel.value = curMonth;
  }
  const year = yearSel.value;
  const month = monthSel.value; // '' or '01'~'12'
  if (year) _campEnsureYearLoaded(year, 'screen-monthly');
  const prevYear = String(+year - 1);
  // 작년 데이터가 있는 해만 추이 비교용으로 불러옴(없으면 그래프에 올해만)
  if (Array.isArray(_campKnownYears) && _campKnownYears.map(String).includes(prevYear)) _campEnsureYearLoaded(prevYear, 'screen-monthly');
  const src = _mlySrc(year, month);
  const fmt = n => n ? n.toLocaleString() : '—';
  const today = _todayStr ? _todayStr() : new Date().toISOString().slice(0, 10);
  const periodLabel = month ? `${+month}월` : `${year}년`;

  // ── ⚠ 확인 필요 알림 ──
  const unentered = src.filter(c => (c.qty||0) > 0 && !_mlyHasAct(c) && (c.date||'').slice(0,10) <= today)
    .sort((a,b) => (b.date||'').localeCompare(a.date||''));
  const low = src.filter(c => (c.qty||0) > 0 && _mlyHasAct(c) && +c.actual > 0 && +c.actual / c.qty < 0.9)
    .sort((a,b) => (a.actual/a.qty) - (b.actual/b.qty));
  const T = _mlySum(src);
  const gap = T.qty - T.actual;
  const unQty = src.filter(c => (c.qty||0) > 0 && !_mlyHasAct(c)).reduce((s,c) => s+(c.qty||0), 0);
  const shortRemain = Math.max(0, gap - unQty);
  const alertEl = document.getElementById('mly-alert');
  if (alertEl) {
    if (!unentered.length && !low.length && gap <= 0) { alertEl.innerHTML = ''; alertEl.hidden = true; }
    else {
      alertEl.hidden = false;
      const mode = _mlyAlertMode === 'low' ? 'low' : 'na';
      const who = c => _escHtml(c.ops || c.regUser || '—');
      const rows = mode === 'na'
        ? unentered.map(c => `<tr class="mly-crow" onclick="_mlyOpenCamp('${c.id}')"><td>${(c.date||'').slice(5,10)}</td><td>${_escHtml(_cName(c))}</td><td class="r">${fmt(c.qty)}</td><td>${who(c)}</td></tr>`).join('')
        : low.map(c => `<tr class="mly-crow" onclick="_mlyOpenCamp('${c.id}')"><td>${(c.date||'').slice(5,10)}</td><td>${_escHtml(_cName(c))}</td><td class="r">${fmt(c.qty)}</td><td class="r">${fmt(+c.actual)}</td><td class="r"><span class="mly-pill bad">${(c.actual/c.qty*100).toFixed(0)}%</span></td></tr>`).join('');
      const head = mode === 'na' ? '<th>발송일</th><th>캠페인</th><th class="r">부킹</th><th>담당</th>' : '<th>발송일</th><th>캠페인</th><th class="r">부킹</th><th class="r">실발송</th><th class="r">발송률</th>';
      const note = mode === 'na'
        ? '발송일이 지났는데 실발송 칸이 비어 있는 캠페인이에요. 합계와 발송률에서 빠져 있어서, 월 마감 전에 채워야 숫자가 맞아요. 줄을 누르면 캠페인이 열려요.'
        : '발송률 = 실발송 ÷ 부킹 수량. 90%에 못 미친 캠페인이에요. 매체에 보상(추가 발송)을 요청할지 확인할 때 쓰세요.';
      alertEl.innerHTML = `
        <button type="button" class="mly-alert-h" onclick="mlyToggleAlert()" aria-expanded="${_mlyAlertOpen}">
          <b>⚠ ${periodLabel} 확인 필요</b>
          <span>실발송 미입력 <b class="n">${unentered.length}건</b></span><span class="dot">·</span>
          <span>발송률 90% 미만 <b class="n">${low.length}건</b></span>
          ${gap > 0 ? `<span class="dot">·</span><span class="mute">부킹 − 실발송 차이 <b style="color:var(--red);">${gap.toLocaleString()}건</b></span>` : ''}
          <span class="go">${_mlyAlertOpen ? '접기 ▴' : '보기 ▾'}</span>
        </button>
        ${_mlyAlertOpen ? `<div class="mly-alert-b"><div class="mly-alert-in">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
            <div class="mly-seg" role="group" aria-label="목록">
              <button type="button" aria-pressed="${mode==='na'}" onclick="mlySetAlertMode('na')">실발송 미입력 ${unentered.length}</button>
              <button type="button" aria-pressed="${mode==='low'}" onclick="mlySetAlertMode('low')">발송률 90% 미만 ${low.length}</button>
            </div>
            ${gap > 0 ? `<span class="mute">차이 ${gap.toLocaleString()}건 = 성과 미입력 부킹 ${unQty.toLocaleString()}건 + 입력됐지만 부족 ${shortRemain.toLocaleString()}건</span>` : ''}
          </div>
          ${rows ? `<div style="overflow-x:auto;max-height:320px;overflow-y:auto;"><table class="mly-tbl"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="mute" style="padding:10px 0;">해당하는 캠페인이 없어요.</div>'}
          <div class="mute" style="margin-top:8px;font-size:11.5px;">${note}</div>
        </div></div>` : ''}`;
    }
  }

  // ── 요약 카드 (월을 고르면 지난달 대비) ──
  let prev = null, prevLabel = '';
  if (month) {
    const pm = +month === 1 ? '12' : String(+month - 1).padStart(2, '0');
    const py = +month === 1 ? prevYear : year;
    const pSrc = _mlySrc(py, pm);
    if (pSrc.length) { prev = _mlySum(pSrc); prevLabel = `지난달(${+pm}월)`; }
  }
  const chg = (a, b) => (!prev || !b) ? '' : ` · <span class="${a >= b ? 'mly-up' : 'mly-down'}">${a >= b ? '▲' : '▼'} ${Math.abs((a/b-1)*100).toFixed(0)}%</span>`;
  const sendRate = T.qty ? Math.round(src.filter(_mlyHasAct).reduce((s,c)=>s+(+c.actual||0),0) / Math.max(1, src.filter(_mlyHasAct).reduce((s,c)=>s+(c.qty||0),0)) * 100) : null;
  document.getElementById('mly-stats').innerHTML = [
    ['캠페인 수', T.n ? T.n.toLocaleString()+'<span class="mly-stat-unit">건</span>' : '—', prev ? `${prevLabel} ${prev.n.toLocaleString()}건${chg(T.n, prev.n)}` : ''],
    ['부킹 수량', T.qty ? T.qty.toLocaleString()+'<span class="mly-stat-unit">건</span>' : '—', prev ? `${prevLabel} ${prev.qty.toLocaleString()}${chg(T.qty, prev.qty)}` : '보내기로 예약한 문자 수'],
    ['실발송', T.actual ? T.actual.toLocaleString()+'<span class="mly-stat-unit">건</span>' : '—', (sendRate != null && T.actual ? `발송률 ${sendRate}%` : '') + (prev ? `${sendRate != null && T.actual ? ' · ' : ''}${prevLabel}${chg(T.actual, prev.actual)}` : '')],
    ['광고비', T.adc ? _mlyFmtAdc(T.adc) : '—', prev ? `${prevLabel} ${_mlyFmtAdc(prev.adc)}${chg(T.adc, prev.adc)}` : ''],
  ].map(([label, val, sub]) => `
    <div class="mly-stat-row">
      <span class="mly-stat-label">${label}</span>
      <span class="mly-stat-val">${val}</span>
      <span class="mly-stat-sub">${sub || '&nbsp;'}</span>
    </div>`).join('');

  // ── 올해 월별 추이 (작년 데이터가 있으면 회색 막대로 함께) ──
  const trendEl = document.getElementById('mly-trend');
  if (trendEl) {
    const metricOf = list => _mlyMetric === 'adc' ? list.reduce((s,c)=>s+_campAdcost(c),0) : _mlyMetric === 'cnt' ? list.length : list.reduce((s,c)=>s+(+c.actual||0),0);
    const yAll = _mlySrc(year, ''), pAll = _mlySrc(prevYear, '');
    const cur = Array.from({length:12}, (_,i) => { const mm = String(i+1).padStart(2,'0'); const l = yAll.filter(c => c.date.slice(5,7) === mm); return l.length ? metricOf(l) : null; });
    const prv = Array.from({length:12}, (_,i) => { const mm = String(i+1).padStart(2,'0'); const l = pAll.filter(c => c.date.slice(5,7) === mm); return l.length ? metricOf(l) : null; });
    const hasPrev = prv.some(v => v);
    const unit = _mlyMetric === 'adc' ? '' : '건';
    const vf = v => v == null ? '—' : _mlyMetric === 'adc' ? _mlyFmtAdc(v) : Math.round(v).toLocaleString() + unit;
    const W = 1100, H = 140, L = 56, R = 10, Tp = 10, B = 24, cw = (W-L-R)/12;
    const bw = hasPrev ? Math.min(20, cw*0.3) : Math.min(30, cw*0.45);
    const max = Math.max(1, ...cur.filter(v=>v), ...prv.filter(v=>v));
    const step = _pfNiceStep(max, 3), ym = Math.ceil(max/step)*step;
    const y = v => Tp + (1 - v/ym) * (H-Tp-B);
    const axisF = v => _mlyMetric === 'adc' ? (v >= 1e8 ? (v/1e8).toFixed(1).replace(/\.0$/,'')+'억' : Math.round(v/1e4).toLocaleString()+'만') : v >= 1e4 ? Math.round(v/1e4).toLocaleString()+'만' : v.toLocaleString();
    let g = '';
    for (let v = 0; v <= ym + 1e-9; v += step) g += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)" stroke-width="1"/><text x="${L-6}" y="${y(v)+3}" font-size="10" text-anchor="end">${axisF(v)}</text>`;
    const sel = month ? +month - 1 : -1;
    for (let i = 0; i < 12; i++) {
      const cx = L + cw*i + cw/2, c = cur[i], p = prv[i];
      if (hasPrev && p) g += `<rect x="${(cx-bw-1).toFixed(1)}" y="${y(p).toFixed(1)}" width="${bw}" height="${(y(0)-y(p)).toFixed(1)}" rx="3" fill="var(--border2)"/>`;
      if (c) g += `<rect x="${(hasPrev ? cx+1 : cx-bw/2).toFixed(1)}" y="${y(c).toFixed(1)}" width="${bw}" height="${(y(0)-y(c)).toFixed(1)}" rx="3" fill="var(${i === sel ? '--accent' : '--accent-mid'})"/>`;
      g += `<text x="${cx.toFixed(1)}" y="${H-8}" font-size="10.5" text-anchor="middle" font-weight="${i === sel ? 700 : 400}">${i+1}월</text>`;
      const tipTxt = `<b>${year}년 ${i+1}월</b> ${vf(c)}` + (i > 0 && c && cur[i-1] ? `<br>지난달 대비 ${((c/cur[i-1]-1)*100).toFixed(0)}%` : '') + (hasPrev ? `<br>${prevYear}년 ${i+1}월 ${vf(p)}` : '');
      g += `<rect x="${(L+cw*i).toFixed(1)}" y="${Tp}" width="${cw.toFixed(1)}" height="${H-Tp-B}" fill="transparent" style="cursor:pointer" data-pftip="${_escHtml(tipTxt)}" onclick="mlySetMonth('${String(i+1).padStart(2,'0')}')"/>`;
    }
    const segBtn = (k, l) => `<button type="button" aria-pressed="${_mlyMetric === k}" onclick="mlySetMetric('${k}')">${l}</button>`;
    trendEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
        <span class="mute" style="font-size:12px;">${year}년 월별${hasPrev ? ` · 회색 = ${prevYear}년 같은 달` : ' · 작년 데이터가 쌓이면 같은 달이 함께 나와요'} · 막대를 누르면 그 달로 이동</span>
        <div class="mly-seg" role="group" aria-label="그래프 지표" style="margin-left:auto;">${segBtn('send','실발송')}${segBtn('adc','광고비')}${segBtn('cnt','캠페인 수')}</div>
      </div>
      <svg class="pf-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${year}년 월별 추이">${g}</svg>`;
    _pfBindTips(trendEl);
  }

  // ── 매체사별 표 (누른 줄 바로 아래 카테고리별 성과) ──
  const mediaMap = {};
  src.forEach(c => {
    const k = c.media || '(미지정)';
    const m = mediaMap[k] || (mediaMap[k] = { n:0, qty:0, actual:0, adc:0, rQty:0, rAct:0 });
    m.n++; m.qty += c.qty||0; m.actual += +c.actual||0; m.adc += _campAdcost(c);
    if (_mlyHasAct(c) && (c.qty||0) > 0) { m.rQty += c.qty; m.rAct += +c.actual; }
  });
  const mEntries = Object.entries(mediaMap).sort((a,b) => b[1].qty - a[1].qty);
  if (_mlyOpenMedia && !mediaMap[_mlyOpenMedia]) _mlyOpenMedia = null;
  const maxAct = Math.max(1, ...mEntries.map(([,m]) => m.actual));
  const rateCell = m => {
    if (!m.rQty) return '<span class="mute">—</span>';
    const r = m.rAct / m.rQty * 100;
    if (r < 90) return `<span class="mly-pill bad">${r.toFixed(0)}%</span>`;
    if (r > 100.5) return `<span class="mly-pill over" title="부킹보다 많이 나감(서비스 물량 등)">${r.toFixed(0)}% 초과</span>`;
    return `<span class="mute">${r.toFixed(0)}%</span>`;
  };
  const jsq = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  document.getElementById('mly-media-title').textContent = `${month ? year+'년 '+(+month)+'월' : year+'년 전체'} · ${mEntries.length}곳`;
  document.getElementById('mly-media-list').innerHTML = mEntries.length ? `
    <div style="overflow-x:auto;"><table class="mly-tbl mly-media">
      <thead><tr><th>매체사</th><th class="r">캠페인</th><th class="r">부킹 수량</th><th class="r">실발송</th><th class="r">발송률 <span class="pf-help" data-pftip="실발송 ÷ 부킹 수량(실발송 입력된 캠페인끼리). 90% 미만은 빨강, 100% 초과(서비스 물량 등)는 회색으로만 표시해요">?</span></th><th class="r">광고비</th></tr></thead>
      <tbody>${mEntries.map(([name, m]) => {
        const open = _mlyOpenMedia === name;
        return `<tr class="mly-mrow${open ? ' open' : ''}" tabindex="0" aria-expanded="${open}" onclick="mlyToggleMedia('${jsq(name)}')" onkeydown="if(event.key==='Enter')mlyToggleMedia('${jsq(name)}')">
          <td><span class="mly-caret">${open ? '▼' : '▶'}</span><b>${_escHtml(name)}</b></td>
          <td class="r">${m.n}</td><td class="r">${fmt(m.qty)}</td>
          <td class="r"><div class="mly-bc"><span>${fmt(m.actual)}</span><span class="mly-bar"><i style="width:${(m.actual/maxAct*100).toFixed(1)}%"></i></span></div></td>
          <td class="r">${rateCell(m)}</td><td class="r">${m.adc ? _mlyFmtAdc(m.adc) : '—'}</td></tr>`
          + (open ? `<tr class="mly-expand"><td colspan="6"><div id="mly-cat-panel"></div></td></tr>` : '');
      }).join('')}</tbody></table></div>` : '<div class="mute" style="font-size:13px;">데이터 없음</div>';
  _pfBindTips(document.getElementById('mly-media-list'));
  if (_mlyOpenMedia) mlySelectMedia(_mlyOpenMedia);

  const catMap = {};
  src.forEach(c => {
    const cat = _getCat(c); // 브랜드 기준 카테고리
    if (!catMap[cat]) catMap[cat] = {};
    const adv = _cCompany(c) || c.adv || '—';
    if (!catMap[cat][adv]) catMap[cat][adv] = {qty:0, actual:0};
    catMap[cat][adv].qty    += c.qty||0;
    catMap[cat][adv].actual += c.actual||0;
  });
  document.getElementById('mly-adv-list').innerHTML = Object.entries(catMap)
    .sort((a,b)=>a[0].localeCompare(b[0]))
    .map(([cat,advs]) => {
      const catQty    = Object.values(advs).reduce((s,v)=>s+v.qty,0);
      const catActual = Object.values(advs).reduce((s,v)=>s+v.actual,0);
      const rows = Object.entries(advs).sort((a,b)=>b[1].qty-a[1].qty)
        .map(([adv,v]) => `
          <div style="display:flex;justify-content:space-between;padding:5px 12px 5px 24px;font-size:13px;border-bottom:1px solid var(--border);">
            <a href="javascript:void(0)" class="mly-adv-link" title="성과분석 광고주 히스토리에서 이 매출처 보기" onclick="event.preventDefault();mlyGoPerfHistory(${_jsAttr((String(adv)))})">${_escHtml(adv)}</a><span style="color:var(--text2);">부킹 ${v.qty.toLocaleString()} · 실발송 ${v.actual.toLocaleString()}</span>
          </div>`).join('');
      const borderColor = CATEGORIES.find(x => x.name === cat)?.color || 'var(--border)';
      return `<div style="margin-bottom:4px;">
        <div onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none';this.querySelector('.mly-arrow').textContent=this.nextElementSibling.style.display===''?'▲':'▼';"
          style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:var(--surface2);border-radius:6px;font-weight:600;font-size:13px;border-left:4px solid ${borderColor};">
          <span><span class="mly-arrow">▲</span> ${cat}</span>
          <span style="color:var(--text2);font-weight:400;">부킹 ${catQty.toLocaleString()} · 실발송 ${catActual.toLocaleString()}</span>
        </div>
        <div>${rows}</div>
      </div>`;
    }).join('') || '<div style="color:var(--text3);font-size:13px;">데이터 없음</div>';

  // 카테고리 패널 초기화
}

function mlyToggleCat(subId, row) {
  const sub   = document.getElementById(subId);
  const arrow = document.getElementById(subId + '-arrow');
  if (!sub) return;
  const open = sub.style.display === 'none';
  sub.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
}

function mlySelectMedia(mediaName) {
  // 매체 줄 바로 아래 펼침 칸(#mly-cat-panel, renderMonthly가 만듦)에 그린다(2026-11-25)
  if (!document.getElementById('mly-cat-panel')) return;

  const year  = document.getElementById('mly-year').value;
  const month = document.getElementById('mly-month').value;
  const src = DATA.filter(c => {
    if (!_mlyIsSend(c)) return false; // 문자 발송 상품만
    if (c.media !== mediaName) return false;
    if (!c.date.startsWith(year)) return false;
    if (month && c.date.slice(5,7) !== month) return false;
    return true;
  });

  const catMap = {};
  src.forEach(c => {
    const cat = _getCat(c); // 브랜드 기준 카테고리
    if (!catMap[cat]) catMap[cat] = {qty:0,actual:0,clicks:0,ctrSent:0,ctrClicks:0,adc:0,list:[]};
    // 2026-11-25 계산 통일: 광고비는 요약·정산과 같은 _campAdcost(서비스 물량·청구 기준·수동입력 반영),
    // 클릭률은 성과분석과 같은 '클릭 ÷ 실발송'(둘 다 입력된 캠페인끼리 가중) — 예전엔 클릭 ÷ 부킹 수량이었음
    const m = _perfMetrics(c);
    catMap[cat].qty    += c.qty||0;
    catMap[cat].actual += c.actual||0;
    catMap[cat].clicks += c.clicks||0;
    if (m.reach > 0 && m.clicks != null) { catMap[cat].ctrSent += m.reach; catMap[cat].ctrClicks += m.clicks; }
    catMap[cat].adc    += _campAdcost(c);
    catMap[cat].list.push(c);
  });

  const fmtAdc = v => v >= 100000000 ? (v/100000000).toFixed(2).replace(/\.?0+$/,'')+'억원' : v >= 10000 ? (v/10000).toFixed(2).replace(/\.?0+$/,'')+'만원' : v ? v.toLocaleString()+'원' : '—';

  document.getElementById('mly-cat-panel').innerHTML = `
    <div style="font-size:12px;font-weight:600;color:var(--text2);margin:0 0 6px;">${_escHtml(mediaName)} · 카테고리별 성과 <span style="font-weight:400;color:var(--text3);">(카테고리를 누르면 캠페인 목록 · 클릭률 = 클릭 ÷ 실발송)</span></div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead><tr style="border-bottom:2px solid var(--border);">
        <th style="text-align:left;padding:6px 8px;color:var(--text2);">카테고리</th>
        <th style="text-align:right;padding:6px 8px;color:var(--text2);">부킹 수량</th>
        <th style="text-align:right;padding:6px 8px;color:var(--text2);">실발송</th>
        <th style="text-align:right;padding:6px 8px;color:var(--text2);">광고비</th>
        <th style="text-align:right;padding:6px 8px;color:var(--text2);">클릭수</th>
        <th style="text-align:right;padding:6px 8px;color:var(--text2);">클릭률</th>
      </tr></thead>
      <tbody>
        ${Object.entries(catMap).sort((a,b)=>b[1].qty-a[1].qty).map(([cat,d], i) => {
          const ctr = d.ctrSent > 0 ? (d.ctrClicks/d.ctrSent*100).toFixed(2)+'%' : '—';
          const subId = `mly-sub-${i}`;
          const subRows = d.list.sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(c => {
            const cAdc  = _campAdcost(c);
            const cm    = _perfMetrics(c);
            const cCtr  = (cm.reach > 0 && cm.clicks != null) ? (cm.clicks/cm.reach*100).toFixed(2)+'%' : '—';
            return `<tr style="background:var(--surface2);cursor:pointer;" onclick="openCalPreview(DATA.indexOf(DATA.find(d=>d.id==='${c.id}')))">
              <td style="padding:5px 8px 5px 22px;color:var(--text2);font-size:12px;">${(c.date||'').slice(0,10)}</td>
              <td colspan="1" style="padding:5px 8px;font-size:12px;color:var(--text);">${_escHtml(_cName(c))}</td>
              <td style="text-align:right;padding:5px 8px;font-size:12px;">${c.qty ? c.qty.toLocaleString() : '—'}</td>
              <td style="text-align:right;padding:5px 8px;font-size:12px;">${c.actual != null && c.actual !== '' ? (+c.actual).toLocaleString() : '—'}</td>
              <td style="text-align:right;padding:5px 8px;font-size:12px;color:var(--accent);">${fmtAdc(cAdc)}</td>
              <td style="text-align:right;padding:5px 8px;font-size:12px;">${cCtr}</td>
            </tr>`;
          }).join('');
          return `<tr style="border-top:1px solid var(--border);cursor:pointer;" onclick="mlyToggleCat('${subId}',this)">
            <td style="padding:8px;font-weight:600;">
              <span id="${subId}-arrow" style="font-size:10px;margin-right:4px;color:var(--text3);">▶</span>${cat}
              <span style="font-size:11px;font-weight:400;color:var(--text3);margin-left:4px;">${d.list.length}건</span>
            </td>
            <td style="text-align:right;padding:8px;">${d.qty.toLocaleString()}</td>
            <td style="text-align:right;padding:8px;">${d.actual ? d.actual.toLocaleString() : '—'}</td>
            <td style="text-align:right;padding:8px;color:var(--accent);font-weight:600;">${fmtAdc(d.adc)}</td>
            <td style="text-align:right;padding:8px;">${d.clicks ? d.clicks.toLocaleString() : '—'}</td>
            <td style="text-align:right;padding:8px;">${ctr}</td>
          </tr>
          <tr id="${subId}" style="display:none;"><td colspan="6" style="padding:0;">
            <table style="width:100%;border-collapse:collapse;">
              <thead><tr style="border-bottom:1px solid var(--border);">
                <th style="text-align:left;padding:4px 8px 4px 22px;font-size:11px;color:var(--text3);font-weight:600;">날짜</th>
                <th style="text-align:left;padding:4px 8px;font-size:11px;color:var(--text3);font-weight:600;">캠페인</th>
                <th style="text-align:right;padding:4px 8px;font-size:11px;color:var(--text3);font-weight:600;">부킹 수량</th>
                <th style="text-align:right;padding:4px 8px;font-size:11px;color:var(--text3);font-weight:600;">실발송</th>
                <th style="text-align:right;padding:4px 8px;font-size:11px;color:var(--text3);font-weight:600;">광고비</th>
                <th style="text-align:right;padding:4px 8px;font-size:11px;color:var(--text3);font-weight:600;">클릭률</th>
              </tr></thead>
              <tbody>${subRows}</tbody>
            </table>
          </td></tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

// ══════════════════════════════════════════
// INIT
// ══════════════════════════════════════════
// 매체사 관리
// ══════════════════════════════════════════
let mediaEditIdx = null; // null=신규, n=수정

function searchMedia() { renderMediaList(); }

function resetMediaSearch() {
  document.getElementById('mediaQ').value = '';
  renderMediaList();
}

function renderMediaList() {
  const q    = (document.getElementById('mediaQ')?.value   || '').trim().toLowerCase();
  const isAdmin = currentUser && currentUser.isAdmin;
  const nd = '<span style="color:var(--text3)">—</span>';
  const v = x => x || nd;
  const pct = x => x != null && x !== '' ? x+'%' : nd;

  // admin 전용 컬럼 헤더 표시
  const thActive = document.getElementById('media-th-active');
  if (thActive) thActive.style.display = isAdmin ? '' : 'none';

  let list = MEDIA_DATA.map((m, realIdx) => ({m, realIdx})).filter(({m}) => {
    if (q && ![(m.company||''),(m.contact||''),(m.tel||''),(m.invoiceTo||'')].some(s => s.toLowerCase().includes(q))) return false;
    return true;
  });
  const colspan = isAdmin ? 21 : 20;
  document.getElementById('media-tbody').innerHTML = list.map(({m, realIdx}, i) => {
    const isOn = m.active !== false;
    const toggleCell = isAdmin
      ? `<td style="text-align:center;" onclick="toggleMediaActive(${realIdx}, event)">
           <span class="toggle-sw${isOn ? ' on' : ''}"></span>
         </td>`
      : '';
    return `<tr onclick="openMediaDetail(${realIdx})" style="cursor:pointer;${isOn ? '' : 'opacity:.45;'}">
      <td class="td-dim" style="border-right:1px solid var(--border);">${i+1}</td>
      ${toggleCell}
      <td>${v(m.category)}</td>
      <td style="font-weight:600;">${v(m.company)}</td>
      <td>${v(m.invoiceTo)}</td>
      <td class="td-r" style="border-right:1px solid var(--border);">${m.unit ? m.unit.toLocaleString()+'원' : nd}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pct(m.c1Base)}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pct(m.c1Req)}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;">${pct(m.c1Adj)}</td>
      <td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v(m.c1Reason)}</td>
      <td style="border-right:1px solid var(--border);">${v(m.note1)}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pct(m.c2Base)}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pct(m.c2Req)}</td>
      <td class="td-r" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;">${pct(m.c2Adj)}</td>
      <td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v(m.c2Reason)}</td>
      <td>${v(m.note2)}</td>
      <td>${v(m.excTarget)}</td>
      <td>${v(m.excAdj)}</td>
      <td>${v(m.payDay)}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="${colspan}" style="padding:32px;text-align:center;color:var(--text3);font-size:13px;">검색 결과가 없습니다.</td></tr>`;
}

function toggleMediaActive(realIdx, e) {
  e.stopPropagation();
  const m = MEDIA_DATA[realIdx];
  if (!m) return;
  m.active = m.active === false ? true : false;
  _fbSaveMedia(m);
  renderMediaList();
}

// ── 매체사/대행사 상세보기 ──
let currentMediaIdx = null;

function openMediaDetail(idx, skipPush) {
  currentMediaIdx = idx;
  renderMediaDetail();
  goScreen('media-detail', true);
  // goScreen()의 기본 해시 이동은 history.state를 안 남겨서, 브라우저 뒤로가기(popstate)가
  // state=null로 떨어져 항상 대시보드로 가버렸다 — payment-detail과 같은 방식으로 state를
  // 직접 남겨서 뒤로가기 시 매체 목록으로 돌아가게 한다(2026-09-22, 사용자 리포트).
  if (!skipPush) {
    history.pushState({ screen: 'media-detail', idx }, '', '#media-detail');
  }
}

function renderMediaDetail() {
  const m = MEDIA_DATA[currentMediaIdx];
  if (!m) return;
  const nd = '<span class="f-pending">—</span>';
  const v   = x => (x != null && x !== '') ? _escHtml(String(x)) : nd;
  const pct = x => (x != null && x !== '') ? `<span class="f-mono">${x}%</span>` : nd;
  const isAgency = m.type === '대행사';

  // 상단 배지 + 제목
  const badge = document.getElementById('med-detail-badge');
  badge.className = `badge ${isAgency ? 'b-테스트완료' : 'b-확정'}`;
  badge.textContent = m.type || '매체사';
  document.getElementById('med-detail-title').textContent = m.company || '';
  const delBtn = document.getElementById('med-detail-del-btn');
  if (delBtn) delBtn.style.display = (currentUser && currentUser.isAdmin) ? '' : 'none';

  // 기본 정보
  const _bankDisp = m.bankHolder || m.bankName || m.bankAccount
    ? [...[m.bankHolder, m.bankName].filter(Boolean), ...(m.bankAccount ? [`계좌번호 : ${m.bankAccount}`] : [])].join(' | ')
    : nd;
  document.getElementById('med-detail-basic').innerHTML =
    `<div class="field"><span class="f-label">매체명</span><span class="f-val" style="font-weight:600;">${v(m.company)}</span></div>
    <div class="field"><span class="f-label">구분</span><span class="f-val">${v(m.category)}</span></div>
    <div class="field"><span class="f-label">매입처 (청구)</span><span class="f-val">${v(m.invoiceTo)}</span></div>
    <div class="field"><span class="f-label">단가 (원/건)</span><span class="f-val f-mono">${m.unit ? m.unit.toLocaleString()+'원' : nd}</span></div>
    <div class="field"><span class="f-label">담당자</span><span class="f-val">${v(m.contact)}</span></div>
    <div class="field"><span class="f-label">연락처</span><span class="f-val f-mono">${v(m.tel)}</span></div>
    <div class="field"><span class="f-label">계좌정보</span><span class="f-val f-mono">${_bankDisp}</span></div>
    <div class="field"><span class="f-label">작성일</span><span class="f-val f-mono">${v(m.createdAt)}</span></div>`;

  // 수수료1
  document.getElementById('med-detail-c1').innerHTML =
    `<div class="field"><span class="f-label">기준</span><span class="f-val">${pct(m.c1Base)}</span></div>
    <div class="field"><span class="f-label">요청</span><span class="f-val">${pct(m.c1Req)}</span></div>
    <div class="field"><span class="f-label">조정</span><span class="f-val" style="font-weight:700;color:var(--accent);">${pct(m.c1Adj)}</span></div>
    <div class="field"><span class="f-label">조정사유</span><span class="f-val">${v(m.c1Reason)}</span></div>
    <div class="field"><span class="f-label">비고</span><span class="f-val">${v(m.note1)}</span></div>`;

  // 수수료2
  document.getElementById('med-detail-c2').innerHTML =
    `<div class="field"><span class="f-label">기준</span><span class="f-val">${pct(m.c2Base)}</span></div>
    <div class="field"><span class="f-label">요청</span><span class="f-val">${pct(m.c2Req)}</span></div>
    <div class="field"><span class="f-label">조정</span><span class="f-val" style="font-weight:700;color:var(--accent);">${pct(m.c2Adj)}</span></div>
    <div class="field"><span class="f-label">조정사유</span><span class="f-val">${v(m.c2Reason)}</span></div>
    <div class="field"><span class="f-label">비고</span><span class="f-val">${v(m.note2)}</span></div>`;

  // 예외사항
  document.getElementById('med-detail-exc').innerHTML =
    `<div class="field"><span class="f-label">대상</span><span class="f-val">${v(m.excTarget)}</span></div>
    <div class="field"><span class="f-label">조정</span><span class="f-val">${v(m.excAdj)}</span></div>
    <div class="field"><span class="f-label">광고비 지급일자</span><span class="f-val">${v(m.payDay)}</span></div>`;

  // CPS 수수료율
  const cpsEl = document.getElementById('med-detail-cps');
  if (cpsEl) {
    const hasCps = m.cpsRate || m.naverCpsRate;
    cpsEl.style.display = hasCps ? '' : 'none';
    const cpsBody = cpsEl.querySelector('.card-body');
    if (cpsBody) cpsBody.innerHTML = hasCps
      ? `${m.cpsRate      ? `<div class="field"><span class="f-label" style="width:160px;">쿠팡 CPS 매체수수료율</span><span class="f-val f-mono">${m.cpsRate}%</span></div>` : ''}
         ${m.naverCpsRate ? `<div class="field"><span class="f-label" style="width:160px;">네이버 CPS 매체수수료율</span><span class="f-val f-mono">${m.naverCpsRate}%</span></div>` : ''}`
      : '';
  }
}

function openMediaModalFromDetail() {
  openMediaModal(currentMediaIdx);
}

async function deleteMediaFromDetail() {
  if (currentMediaIdx == null) return;
  const m = MEDIA_DATA[currentMediaIdx];
  if (!m) return;
  const linked = DATA.filter(c => c.media === m.company);
  if (linked.length > 0) {
    toast(`⚠ 해당 매체사를 사용 중인 캠페인이 ${linked.length}건 있어 삭제할 수 없습니다.`, 'warn');
    return;
  }
  if (!confirm(`'${m.company}' 항목을 삭제하시겠습니까?`)) return;
  const company = m.company;
  MEDIA_DATA.splice(currentMediaIdx, 1);
  currentMediaIdx = null;
  await _fbSaveDeletedMedia({ ...m, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—', deleteReason: 'manual' });
  _fbDeleteMedia(company);
  renderMediaList();
  goScreen('media');
  toast('✓ 삭제되었습니다', 'ok');
}

function openMediaModal(idx) {
  mediaPendingCombo = null;
  mediaEditIdx = idx ?? null;
  const d = {type:'매체사',company:'',invoiceTo:'',unit:'',contact:'',tel:'',bankHolder:'',bankName:'',bankAccount:'',c1Base:'',c1Req:'',c1Adj:'',c1Reason:'',note1:'',c2Base:'',c2Req:'',c2Adj:'',c2Reason:'',note2:'',excTarget:'',excAdj:'',createdAt:'',cpsRate:'',naverCpsRate:''};
  const m = idx != null ? MEDIA_DATA[idx] : d;
  document.getElementById('med-title').textContent = idx != null ? '매체사 수정' : '매체사 등록';
  document.getElementById('med-del-btn').style.display = idx != null ? '' : 'none';
  document.getElementById('med-type').value = m.type || '매체사';
  medTypeChange();
  const _medNumKeys = ['unit','c1Base','c1Req','c1Adj','c2Base','c2Req','c2Adj','cpsRate','naverCpsRate'];
  ['category','company','invoiceTo','unit','contact','tel','bankHolder','bankName','bankAccount','c1Base','c1Req','c1Adj','c1Reason','note1','c2Base','c2Req','c2Adj','c2Reason','note2','excTarget','excAdj','payDay','createdAt','cpsRate','naverCpsRate']
    .forEach(k => { const el=document.getElementById('med-'+k); if(el) el.value = _medNumKeys.includes(k) ? (m[k] || '') : (m[k] ?? ''); });
  const taxYnEl = document.getElementById('med-taxYn');
  if (taxYnEl) taxYnEl.checked = m.taxYn !== false; // 기본값 true
  openModal('modalMedia');
}

async function saveMedia() {
  const company = document.getElementById('med-company').value.trim();
  if (!company) { toast('⚠ 매체명을 입력해주세요','warn'); return; }
  // 신규 등록(mediaEditIdx == null)인데 이미 같은 이름의 매체가 있으면 막는다 — saveSeller와
  // 같은 이유(Firestore 문서 키가 매체명이라 기존 데이터가 덮어써짐, 2026-09-21).
  if (mediaEditIdx == null && MEDIA_DATA.some(m => m.company === company)) {
    toast(`⚠ '${company}'은(는) 이미 등록된 매체입니다. 목록에서 찾아 수정해주세요.`, 'err');
    return;
  }
  const keys = ['category','company','invoiceTo','unit','contact','tel','bankHolder','bankName','bankAccount','c1Base','c1Req','c1Adj','c1Reason','note1','c2Base','c2Req','c2Adj','c2Reason','note2','excTarget','excAdj','payDay','cpsRate','naverCpsRate'];
  const obj = { type: document.getElementById('med-type').value || '매체사' };
  keys.forEach(k => {
    const v = document.getElementById('med-'+k)?.value ?? '';
    obj[k] = ['unit','c1Base','c1Req','c1Adj','c2Base','c2Req','c2Adj','cpsRate','naverCpsRate'].includes(k) ? (v===''?'':+v) : v;
  });
  obj.taxYn = document.getElementById('med-taxYn')?.checked !== false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  obj.createdAt = (mediaEditIdx != null && MEDIA_DATA[mediaEditIdx]?.createdAt) ? MEDIA_DATA[mediaEditIdx].createdAt : todayStr;
  const oldObj = mediaEditIdx != null ? Object.assign({}, MEDIA_DATA[mediaEditIdx]) : null;
  // 계좌 정보 변경 여부 추적 (기존 계좌가 있다가 바뀐 경우에만 기록)
  const bankChanged = ['bankHolder','bankName','bankAccount'].some(k => (oldObj?.[k] ?? '') !== (obj[k] ?? ''));
  const hadBank = ['bankHolder','bankName','bankAccount'].some(k => !!(oldObj?.[k] ?? ''));
  if (bankChanged && hadBank) {
    obj.bankUpdatedAt = `${today.getFullYear()}년 ${today.getMonth()+1}월 변경`;
  } else if (bankChanged && !hadBank) {
    obj.bankUpdatedAt = '';
  } else {
    obj.bankUpdatedAt = oldObj?.bankUpdatedAt || '';
  }
  if (mediaEditIdx != null) MEDIA_DATA[mediaEditIdx] = obj;
  else { MEDIA_DATA.push(obj); currentMediaIdx = MEDIA_DATA.length - 1; }
  // 이름이 바뀐 경우 — 지우기 전에 먼저 백업(소프트 삭제)해두고 나서 기존 문서 삭제 + 캠페인
  // media 필드 일괄 업데이트(2026-09-22, saveSeller와 같은 이유).
  if (oldObj && oldObj.company !== obj.company) {
    await _fbSaveDeletedMedia({ ...oldObj, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—', deleteReason: 'rename' });
    _fbDeleteMedia(oldObj.company);
    DATA.forEach(c => {
      if (c.media === oldObj.company) {
        c.media = obj.company;
        _fbSaveCampaign(c);
      }
    });
  }
  _fbSaveMedia(obj);
  if (oldObj) _fbSaveMediaLog(oldObj, obj);
  // invoiceTo → 관련 세금계산서 bizName 동기화, 잘못 저장된 company(invoiceTo값) → 매체사명으로 교정
  if (obj.invoiceTo) _taxEnsureFull().then(() => { // 세금계산서는 필요할 때만 불러오므로 전부 받은 뒤 동기화
    const mediaCampIds = new Set(DATA.filter(c => c.media === obj.company).map(c => c.id));
    TAX_DATA.forEach(t => {
      if (t.taxType !== 'media') return;
      const linkedToThisMedia = t.campaignId && mediaCampIds.has(t.campaignId);
      const nameMatch = t.company === obj.company || t.company === (oldObj?.company) || t.company === (oldObj?.invoiceTo);
      if (!linkedToThisMedia && !nameMatch) return;
      let changed = false;
      if (t.company !== obj.company) { t.company = obj.company; changed = true; }
      if (t.bizName !== obj.invoiceTo) { t.bizName = obj.invoiceTo; changed = true; }
      if (changed) _fbSaveTax(t);
    });
  });
  const pendingCombo = mediaPendingCombo;
  mediaPendingCombo = null;
  closeModal('modalMedia');
  renderMediaList();
  // 상세보기에서 수정한 경우 상세화면도 갱신
  if (currentMediaIdx != null && document.getElementById('screen-media-detail').classList.contains('active')) {
    renderMediaDetail();
  }
  toast('✓ 저장되었습니다','ok');
  if (pendingCombo) {
    comboSelect(pendingCombo, obj.company);
  }
  if (typeof _plHandlePendingNewTarget === 'function') _plHandlePendingNewTarget('media', obj.company);
}

async function deleteMedia() {
  if (mediaEditIdx == null) return;
  if (!confirm(`'${MEDIA_DATA[mediaEditIdx].company}' 항목을 삭제하시겠습니까?`)) return;
  const delObj = MEDIA_DATA[mediaEditIdx];
  MEDIA_DATA.splice(mediaEditIdx, 1);
  await _fbSaveDeletedMedia({ ...delObj, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—', deleteReason: 'manual' });
  _fbDeleteMedia(delObj.company);
  currentMediaIdx = null;
  closeModal('modalMedia');
  renderMediaList();
  goScreen('media');
  toast('🗑 삭제되었습니다','err');
}

// ══════════════════════════════════════════
// 매출처 관리 (SELLER_DATA)
// ══════════════════════════════════════════
let sellerEditIdx = null;
let sellerPendingCombo = null;
let sellerBrands = []; // {name, cat, _origName} — _origName은 저장 시 브랜드명 변경분(rename) 판별용, Firestore에는 안 씀
let sellerRevBonbu = []; // 매출귀속본부 적용 시작월 이력 [{ym:'YYYY-MM', bonbu}]
let _sellerTab = 'adv'; // 'adv' | 'agency'

function switchSellerTab(tab) {
  _sellerTab = tab;
  document.querySelectorAll('#seller-tabs .view-tab').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('seller-vt-' + tab);
  if (btn) btn.classList.add('active');
  document.getElementById('seller-tab-adv').style.display    = tab === 'adv'    ? '' : 'none';
  document.getElementById('seller-tab-agency').style.display = tab === 'agency' ? '' : 'none';
  document.getElementById('seller-tab-lab').style.display    = tab === 'lab'    ? '' : 'none';

  // 등록 버튼 클릭 시 현재 탭 유형으로 열리도록 기본값 세팅
  const addBtn = document.getElementById('seller-add-btn');
  if (addBtn) addBtn.onclick = () => openSellerModal(null, tab === 'adv' ? '광고주' : tab === 'lab' ? '랩사' : '대행사');
  renderSellerList();
}

function renderSellerList() {
  const nd = '<span style="color:var(--text3)">—</span>';
  const q  = (document.getElementById('sellerQ')?.value || '').trim().toLowerCase();

  const searchResult  = document.getElementById('seller-search-result');
  const tabWrap       = document.getElementById('seller-tab-wrap');

  if (q) {
    // ── 통합 검색 결과 ──
    if (searchResult) searchResult.style.display = '';
    if (tabWrap)      tabWrap.style.display = 'none';

    const matched = SELLER_DATA.map((s, i) => ({s, i})).filter(({s}) => {
      const matchCompany = (s.company || '').toLowerCase().includes(q);
      const matchBrand   = (s.brands || []).some(b => (b.name || b).toLowerCase().includes(q));
      return matchCompany || matchBrand;
    });

    let rows = '';
    matched.forEach(({s, i}, rowNum) => {
      const typeBadge = s.type === '대행사'
        ? `<span class="badge b-테스트완료">대행사</span>`
        : s.type === '랩사'
        ? `<span class="badge b-성과입력대기">랩사</span>`
        : `<span class="badge b-확정">광고주</span>`;
      rows += `<tr onclick="openSellerModal(${i})" style="cursor:pointer;">
        <td class="td-dim">${rowNum + 1}</td>
        <td>${typeBadge}</td>
        <td style="font-weight:600;">${_plHighlight(s.company, q)}${_sellerRevBadge(s)}</td>
        <td class="td-r">${(s.type === '대행사' || s.type === '랩사') && s.agrate ? s.agrate + '%' : nd}</td>
        <td class="td-dim td-r">${s.brands.length ? s.brands.length + '개' : nd}</td>
      </tr>`;
      (s.brands || []).forEach(b => {
        rows += `<tr onclick="openSellerModal(${i})" style="background:var(--surface2);cursor:pointer;">
          <td></td><td></td>
          <td style="padding-left:20px;font-size:12px;color:var(--text2);">└ ${_plHighlight(b.name||b, q)}${b.cat?`<span style="color:var(--text3);margin-left:4px;">(${b.cat})</span>`:''}${_sellerBrandRevBadge(s, b.name||b)}</td>
          <td></td><td></td>
        </tr>`;
      });
    });
    const tbody = document.getElementById('seller-tbody-search');
    if (tbody) tbody.innerHTML = rows || '<tr><td colspan="5" style="padding:32px;text-align:center;color:var(--text3);">검색 결과가 없습니다.</td></tr>';
    const cnt = document.getElementById('seller-search-count');
    if (cnt) cnt.textContent = matched.length + '개사';

  } else {
    // ── 탭 뷰 ──
    if (searchResult) searchResult.style.display = 'none';
    if (tabWrap)      tabWrap.style.display = '';

    // 광고주
    const advList = SELLER_DATA.map((s, i) => ({s, i})).filter(({s}) => s.type === '광고주');
    let advRows = '';
    advList.forEach(({s, i}, rowNum) => {
      advRows += `<tr onclick="openSellerModal(${i})" style="cursor:pointer;">
        <td class="td-dim">${rowNum + 1}</td>
        <td style="font-weight:600;">${_escHtml(s.company)}${_sellerRevBadge(s)}</td>
        <td class="td-dim td-r">${s.brands.length ? s.brands.length + '개' : nd}</td>
      </tr>`;
      (s.brands || []).forEach(b => {
        advRows += `<tr onclick="openSellerModal(${i})" style="background:var(--surface2);cursor:pointer;">
          <td></td>
          <td style="padding-left:20px;font-size:12px;color:var(--text2);">└ ${_escHtml(b.name||b)}${b.cat?`<span style="color:var(--text3);margin-left:4px;">(${b.cat})</span>`:''}${_sellerBrandRevBadge(s, b.name||b)}</td>
          <td></td>
        </tr>`;
      });
    });
    const advTbody = document.getElementById('seller-tbody-adv');
    if (advTbody) advTbody.innerHTML = advRows || '<tr><td colspan="3" style="padding:32px;text-align:center;color:var(--text3);">등록된 광고주가 없습니다.</td></tr>';
    const advCnt = document.getElementById('seller-adv-count');
    if (advCnt) advCnt.textContent = advList.length + '개사';

    // 랩사
    const labList = SELLER_DATA.map((s, i) => ({s, i})).filter(({s}) => s.type === '랩사');
    let labRows = '';
    labList.forEach(({s, i}, rowNum) => {
      labRows += `<tr onclick="openSellerModal(${i})" style="cursor:pointer;">
        <td class="td-dim">${rowNum + 1}</td>
        <td style="font-weight:600;">${_escHtml(s.company)}${_sellerRevBadge(s)}</td>
        <td class="td-r">${s.agrate ? s.agrate + '%' : nd}</td>
        <td class="td-dim td-r">${s.brands.length ? s.brands.length + '개' : nd}</td>
      </tr>`;
      (s.brands || []).forEach(b => {
        labRows += `<tr onclick="openSellerModal(${i})" style="background:var(--surface2);cursor:pointer;">
          <td></td>
          <td style="padding-left:20px;font-size:12px;color:var(--text2);">└ ${_escHtml(b.name||b)}${b.cat?`<span style="color:var(--text3);margin-left:4px;">(${b.cat})</span>`:''}${_sellerBrandRevBadge(s, b.name||b)}</td>
          <td></td><td></td>
        </tr>`;
      });
    });
    const labTbody = document.getElementById('seller-tbody-lab');
    if (labTbody) labTbody.innerHTML = labRows || '<tr><td colspan="4" style="padding:32px;text-align:center;color:var(--text3);">등록된 랩사가 없습니다.</td></tr>';
    const labCnt = document.getElementById('seller-lab-count');
    if (labCnt) labCnt.textContent = labList.length + '개사';

    // 대행사
    const agencyList = SELLER_DATA.map((s, i) => ({s, i})).filter(({s}) => s.type === '대행사');
    let agencyRows = '';
    agencyList.forEach(({s, i}, rowNum) => {
      agencyRows += `<tr onclick="openSellerModal(${i})" style="cursor:pointer;">
        <td class="td-dim">${rowNum + 1}</td>
        <td style="font-weight:600;">${_escHtml(s.company)}${_sellerRevBadge(s)}</td>
        <td class="td-r">${s.agrate ? s.agrate + '%' : nd}</td>
        <td class="td-dim td-r">${s.brands.length ? s.brands.length + '개' : nd}</td>
      </tr>`;
      (s.brands || []).forEach(b => {
        agencyRows += `<tr onclick="openSellerModal(${i})" style="background:var(--surface2);cursor:pointer;">
          <td></td>
          <td style="padding-left:20px;font-size:12px;color:var(--text2);">└ ${_escHtml(b.name||b)}${b.cat?`<span style="color:var(--text3);margin-left:4px;">(${b.cat})</span>`:''}${_sellerBrandRevBadge(s, b.name||b)}</td>
          <td></td><td></td>
        </tr>`;
      });
    });
    const agencyTbody = document.getElementById('seller-tbody-agency');
    if (agencyTbody) agencyTbody.innerHTML = agencyRows || '<tr><td colspan="4" style="padding:32px;text-align:center;color:var(--text3);">등록된 대행사가 없습니다.</td></tr>';
    const agencyCnt = document.getElementById('seller-agency-count');
    if (agencyCnt) agencyCnt.textContent = agencyList.length + '개사';
  }
}

function searchSeller() { renderSellerList(); }
function resetSellerSearch() {
  const q = document.getElementById('sellerQ'); if (q) q.value = '';
  renderSellerList();
}

let brandAddPrefix = 'r';
function openBrandAddModal(prefix) {
  brandAddPrefix = prefix || 'r';
  const sellerName = document.getElementById(prefix + '_seller')?.value || '';
  document.getElementById('brand-add-company').textContent = sellerName;
  document.getElementById('brand-add-name').value = '';
  document.getElementById('brand-add-cat').selectedIndex = 0;
  openModal('modalBrandAdd');
}
function saveBrandAdd() {
  const name = document.getElementById('brand-add-name').value.trim();
  const cat  = document.getElementById('brand-add-cat').value;
  if (!name) { toast('⚠ 브랜드명을 입력해주세요', 'warn'); return; }
  if (!cat)  { toast('⚠ 카테고리를 선택해주세요', 'warn'); return; }
  const sellerName = document.getElementById('brand-add-company').textContent;
  const s = SELLER_DATA.find(x => x.company === sellerName);
  if (!s) { toast('⚠ 매출처를 찾을 수 없습니다', 'warn'); return; }
  if (!s.brands.find(b => (b.name || b) === name)) s.brands.push({name, cat});
  _fbSaveSeller(s);
  closeModal('modalBrandAdd');
  const contentCombo = brandAddPrefix === 'r' ? 'content' : brandAddPrefix === 'pm' ? 'pm_content' : 'e_content';
  comboSelect(contentCombo, name);
  const catId = brandAddPrefix === 'pm' ? 'pm-cat' : brandAddPrefix + '_cat';
  document.getElementById(catId).value = cat;
  if (brandAddPrefix === 'r') autoNameReg(); else if (brandAddPrefix !== 'pm') autoNameEdit();
  toast('✓ 브랜드가 추가되었습니다', 'ok');
}

function openSellerModalForCombo(type, comboName) {
  sellerPendingCombo = comboName;
  openSellerModal(null, type);
}

function openSellerModal(idx, defaultType) {
  sellerEditIdx = idx ?? null;
  const d = {type: defaultType || '광고주', company:'', agrate:0, brands:[]};
  const s = idx != null ? SELLER_DATA[idx] : d;
  sellerBrands = (s.brands || []).map(b => ({ name: b.name || b, cat: b.cat || '', contractYm: b.contractYm || '', _origName: b.name || b }));
  sellerRevBonbu = (s.revBonbu || []).map(x => ({ brand: x.brand || '', ym: x.ym || '', bonbu: x.bonbu || '' }));
  document.getElementById('sel-title').textContent = idx != null ? '매출처 수정' : '매출처 등록';
  document.getElementById('sel-del-btn').style.display = idx != null ? '' : 'none';
  document.getElementById('sel-type').value    = s.type || defaultType || '광고주';
  document.getElementById('sel-company').value = s.company || '';
  document.getElementById('sel-agrate').value  = s.agrate || '';
  document.getElementById('sel-brand-input').value = '';
  document.getElementById('sel-brand-ym').value = '';
  selTypeChange();
  renderSellerBrands();
  renderSellerRevBonbu();
  _sellerSyncSaveBtn();
  openModal('modalSeller');
}
// 브랜드명을 입력만 하고 '추가'를 안 누른 채 저장하면 그 브랜드가 안 남으므로, 입력창에
// 뭐라도 쳐져 있는 동안은 저장을 막는다 — '추가'를 눌러 입력창이 비워져야(addSellerBrand)
// 다시 활성화된다. 비활성 상태에서 버튼에 마우스를 올리면 data-tooltip 말풍선으로 안내.
function _sellerSyncSaveBtn() {
  const hasPending = !!(document.getElementById('sel-brand-input')?.value || '').trim();
  const btn  = document.getElementById('sel-save-btn');
  const wrap = document.getElementById('sel-save-btn-wrap');
  if (btn) btn.disabled = hasPending;
  if (wrap) {
    if (hasPending) wrap.setAttribute('data-tooltip', '브랜드 추가 후 저장할 수 있습니다');
    else wrap.removeAttribute('data-tooltip');
  }
}

function selTypeChange() {
  const type = document.getElementById('sel-type').value;
  const isAgency = type === '대행사' || type === '랩사';
  document.getElementById('sel-agency-fields').style.display = isAgency ? '' : 'none';
  document.getElementById('sel-adv-fields').style.display   = '';
}

function renderSellerBrands() {
  const el = document.getElementById('sel-brand-list');
  if (!el) return;
  if (!sellerBrands.length) {
    el.innerHTML = '<tr><td colspan="4" style="color:var(--text3);font-size:12px;padding:8px 4px;">추가된 브랜드 없음</td></tr>';
    return;
  }
  el.innerHTML = sellerBrands.map((b, i) => {
    const catOpts = `<option value="">선택</option>` + _categoryNames().map(c =>
      `<option value="${c}" ${b.cat === c ? 'selected' : ''}>${c}</option>`).join('');
    return `<tr style="border-bottom:1px solid var(--border);">
      <td style="padding:2px;">
        <input type="text" class="form-input" value="${_escHtml(b.name)}" oninput="_sellerBrandNameInput(${i}, this.value)"
          style="border:none;background:transparent;padding:5px 4px;width:100%;font-size:12px;">
      </td>
      <td style="padding:2px;">
        <select class="form-sel" onchange="_sellerBrandCatChange(${i}, this.value)"
          style="border:none;background:transparent;padding:5px 2px;width:100%;font-size:12px;">${catOpts}</select>
      </td>
      <td style="padding:2px;">
        <input type="month" max="9999-12" class="form-input" value="${_escHtml(b.contractYm || '')}" onchange="_sellerBrandYmChange(${i}, this.value)"
          style="border:none;background:transparent;padding:5px 2px;width:100%;font-size:12px;">
      </td>
      <td style="padding:5px 4px;text-align:center;white-space:nowrap;">
        <span style="cursor:pointer;color:var(--text2);font-size:14px;" title="삭제" onclick="removeSellerBrand(${i})">×</span>
      </td>
    </tr>`;
  }).join('');
}

function _sellerBrandNameInput(i, val) {
  if (sellerBrands[i]) sellerBrands[i].name = val;
}
function _sellerBrandCatChange(i, val) {
  if (sellerBrands[i]) sellerBrands[i].cat = val;
}
function _sellerBrandYmChange(i, val) {
  if (sellerBrands[i]) sellerBrands[i].contractYm = val;
}

// ── 매출귀속본부 이력 편집 (매출처 수정 모달) ──
// 변경은 실적에 영향 → 관리자/본부장급(_kpiCanEdit)만 편집 가능, 그 외엔 읽기전용.
function _sellerRevCanEdit() {
  return (typeof _kpiCanEdit === 'function') ? _kpiCanEdit() : !!(currentUser && currentUser.isAdmin);
}
function renderSellerRevBonbu() {
  const el = document.getElementById('sel-revbonbu-list');
  if (!el) return;
  const canEdit = _sellerRevCanEdit();
  const addBtn = document.getElementById('sel-revbonbu-add-btn');
  if (addBtn) addBtn.style.display = canEdit ? '' : 'none';
  if (!sellerRevBonbu.length) {
    el.innerHTML = `<div style="font-size:12px;color:var(--text3);padding:6px 2px;">설정 없음 — 담당자 소속 본부로 집계됩니다.${canEdit ? '' : ' (변경은 관리자/본부장만)'}</div>`;
    return;
  }
  const bonbus = ORG_STRUCTURE.map(o => o.bonbu);
  // 화면에선 추가한 순서 그대로 둔다(새 구간이 맨 아래로) — 정렬은 저장 시에만(saveSeller).
  const segs = sellerRevBonbu;
  const brandOpts = (seg) => `<option value="" ${!seg.brand ? 'selected' : ''}>(매출처 전체)</option>` +
    sellerBrands.map(b => `<option value="${_escHtml(b.name)}" ${seg.brand === b.name ? 'selected' : ''}>${_escHtml(b.name)}</option>`).join('');
  el.innerHTML = segs.map((seg, i) => canEdit ? `
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;">
      <select class="form-sel" onchange="sellerRevBonbu[${i}].brand=this.value;" style="width:130px;flex-shrink:0;">${brandOpts(seg)}</select>
      <input type="month" max="9999-12" class="form-input" value="${_escHtml(seg.ym || '')}" onchange="sellerRevBonbu[${i}].ym=this.value;" style="width:120px;flex-shrink:0;">
      <span style="color:var(--text3);font-size:12px;flex-shrink:0;">→</span>
      <select class="form-sel" onchange="sellerRevBonbu[${i}].bonbu=this.value;" style="flex:1;min-width:70px;">
        ${bonbus.map(b => `<option value="${_escHtml(b)}" ${seg.bonbu === b ? 'selected' : ''}>${_escHtml(b)}</option>`).join('')}
      </select>
      <span style="cursor:pointer;color:var(--text2);font-size:14px;flex-shrink:0;" title="삭제" onclick="removeSellerRevSeg(${i})">×</span>
    </div>` : `
    <div style="font-size:12.5px;padding:3px 2px;color:var(--text2);"><b style="color:var(--text);">${_escHtml(seg.brand || '매출처 전체')}</b> · ${_escHtml(seg.ym || '—')}부터 → <b style="color:var(--text);">${_escHtml(seg.bonbu || '—')}</b></div>`).join('');
}
function addSellerRevSeg() {
  if (!_sellerRevCanEdit()) return;
  const bonbus = ORG_STRUCTURE.map(o => o.bonbu);
  sellerRevBonbu.push({ brand: '', ym: '', bonbu: bonbus[0] || '' });
  renderSellerRevBonbu();
}
function removeSellerRevSeg(i) {
  if (!_sellerRevCanEdit()) return;
  sellerRevBonbu.splice(i, 1);
  renderSellerRevBonbu();
}
function _revPill(bonbu, title) {
  return ` <span style="display:inline-block;font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;background:var(--accent-light);color:var(--accent);vertical-align:middle;" title="${_escHtml(title || '매출귀속본부')}">💰${_escHtml(bonbu)}</span>`;
}
// 회사명 옆 뱃지 — '매출처 전체(브랜드 빈값)' 규칙만 표시(브랜드별 규칙은 브랜드 줄에 따로 표시).
function _sellerRevBadge(s) {
  const wide = (s && Array.isArray(s.revBonbu)) ? s.revBonbu.filter(x => x && x.ym && x.bonbu && !x.brand) : [];
  if (!wide.length) return '';
  const latest = wide.slice().sort((a, b) => a.ym.localeCompare(b.ym))[wide.length - 1];
  return _revPill(latest.bonbu, '매출귀속본부(매출처 전체)');
}
// 브랜드 하위 줄 뱃지 — 그 브랜드 전용 규칙 우선, 없으면 매출처 전체 규칙(상속) 표시.
function _sellerBrandRevBadge(s, brandName) {
  const all = (s && Array.isArray(s.revBonbu)) ? s.revBonbu.filter(x => x && x.ym && x.bonbu) : [];
  if (!all.length) return '';
  const own = all.filter(x => x.brand === brandName);
  if (!own.length) return ''; // 전체 규칙은 회사 줄에만 표시(중복 방지)
  const latest = own.slice().sort((a, b) => a.ym.localeCompare(b.ym))[own.length - 1];
  return _revPill(latest.bonbu, '매출귀속본부');
}

function addSellerBrand() {
  const inp = document.getElementById('sel-brand-input');
  const cat = document.getElementById('sel-brand-cat')?.value || '';
  const ym = document.getElementById('sel-brand-ym')?.value || '';
  const val = (inp.value || '').trim();
  if (!val) return;
  if (!cat) { toast('⚠ 카테고리를 선택해주세요', 'warn'); return; }
  if (sellerBrands.find(b => b.name === val)) { toast('이미 추가된 브랜드입니다', 'warn'); return; }
  sellerBrands.push({ name: val, cat, contractYm: ym, _origName: null }); // 신규 브랜드는 원래 이름이 없어 rename 추적 대상이 아님
  inp.value = '';
  document.getElementById('sel-brand-ym').value = '';
  renderSellerBrands();
  _sellerSyncSaveBtn();
}

function removeSellerBrand(i) {
  sellerBrands.splice(i, 1);
  renderSellerBrands();
}

async function saveSeller() {
  const type    = document.getElementById('sel-type').value;
  const company = document.getElementById('sel-company').value.trim();
  if (!company) { toast('⚠ 회사명을 입력해주세요', 'warn'); return; }
  // 신규 등록(sellerEditIdx == null)인데 이미 같은 이름의 매출처가 있으면 막는다 — Firestore
  // 문서 키가 회사명이라 그대로 저장하면 기존 브랜드 목록·대행료율이 통째로 덮어써져 사라진다
  // (2026-09-21, 실제로 발생 직전까지 갔던 데이터 유실 사고 방지).
  if (sellerEditIdx == null && SELLER_DATA.some(s => s.company === company)) {
    toast(`⚠ '${company}'은(는) 이미 등록된 매출처입니다. 목록에서 찾아 수정해주세요.`, 'err');
    return;
  }
  const agrate  = +document.getElementById('sel-agrate').value || 0;
  const brandRenames = sellerBrands.filter(b => b._origName && b._origName !== b.name).map(b => ({ old: b._origName, new: b.name }));
  const revBonbu = sellerRevBonbu.filter(x => x.ym && x.bonbu).sort((a, b) => (a.brand || '').localeCompare(b.brand || '', 'ko') || a.ym.localeCompare(b.ym)).map(x => ({ brand: x.brand || '', ym: x.ym, bonbu: x.bonbu }));
  const obj = { type, company, agrate, brands: sellerBrands.map(b => ({ name: b.name, cat: b.cat, contractYm: b.contractYm || null })), revBonbu };
  const oldObj = sellerEditIdx != null ? Object.assign({}, SELLER_DATA[sellerEditIdx]) : null;
  const oldCompany = oldObj?.company || null;
  if (sellerEditIdx != null) SELLER_DATA[sellerEditIdx] = obj;
  else SELLER_DATA.push(obj);
  // 회사명이 바뀐 경우 — 지우기 전에 먼저 백업(소프트 삭제)해두고, 그게 끝난 뒤에야 기존 문서를
  // 지운다. 재생성(_fbSaveSeller)이 중간에 끊겨도 백업에서 복구할 여지가 남는다(2026-09-22).
  if (oldCompany && oldCompany !== company) {
    await _fbSaveDeletedSeller({ ...oldObj, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—', deleteReason: 'rename' });
    _fbDeleteSeller(oldCompany);
  }
  _fbSaveSeller(obj);

  let campUpdateCount = 0;

  // 회사명 변경 → 관련 캠페인 seller/adv 일괄 업데이트
  if (oldCompany && oldCompany !== company) {
    DATA.forEach(c => {
      let changed = false;
      if (c.seller === oldCompany) { c.seller = company; changed = true; }
      if (c.adv    === oldCompany) { c.adv    = company; changed = true; }
      if (changed) { _fbSaveCampaign(c); campUpdateCount++; }
    });
  }

  // 브랜드명 변경 → 관련 캠페인 content 일괄 업데이트
  if (brandRenames.length > 0) {
    brandRenames.forEach(({old: oldName, new: newName}) => {
      DATA.forEach(c => {
        if ((c.seller === company || c.adv === company) && c.content === oldName) {
          c.content = newName;
          _fbSaveCampaign(c);
          campUpdateCount++;
        }
      });
    });
  }

  if (campUpdateCount > 0) toast(`✓ 저장되었습니다 (관련 캠페인 ${campUpdateCount}건 업데이트)`, 'ok');
  else toast('✓ 저장되었습니다', 'ok');

  const pendingCombo = sellerPendingCombo;
  sellerPendingCombo = null;
  closeModal('modalSeller');
  renderSellerList();
  _populateAdvFilter();
  if (pendingCombo) comboSelect(pendingCombo, obj.company);
  if (typeof _plHandlePendingNewTarget === 'function') _plHandlePendingNewTarget('seller', obj.company);
}

// 매출처명을 참조하는 데이터 집계 — 참조가 남아 있으면 삭제를 막는다.
// 캠페인·일지 등은 매출처를 이름 문자열로 들고 있어서, 원본이 사라지면 카테고리 조회·대행료율 자동입력이 어긋난다.
function _sellerRefs(name) {
  const camps = DATA.filter(c => c.status !== '삭제' && (c.seller === name || c.adv === name));
  const refs = [
    { label: '캠페인',       count: camps.length },
    { label: '세금계산서',   count: TAX_DATA.filter(t => t.taxType !== 'media' && t.company === name).length },
    { label: '영업파이프라인', count: PIPELINE_DATA.filter(p => p.seller === name).length },
    { label: '프로젝트일지', count: typeof PL_LOGS  !== 'undefined' ? PL_LOGS.filter(l => l.seller === name).length : 0 },
    { label: '일지 목표',    count: typeof PL_GOALS !== 'undefined' ? PL_GOALS.filter(g => g.seller === name).length : 0 },
  ].filter(r => r.count > 0);
  return { refs, camps };
}

async function deleteSellerItem() {
  if (sellerEditIdx == null) return;
  const name = SELLER_DATA[sellerEditIdx]?.company;
  await _taxEnsureFull(); // 연결된 세금계산서 수를 세려면 전부 필요
  const { refs, camps } = _sellerRefs(name);
  if (refs.length) {
    const summary = refs.map(r => `${r.label} ${r.count}건`).join(', ');
    const recent = [...camps].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3)
      .map(c => `  · ${(c.date || '').slice(0, 10)} ${c.content || ''}`).join('\n');
    alert(`'${name}' 매출처는 삭제할 수 없습니다.\n연결된 데이터: ${summary}` + (recent ? `\n\n최근 캠페인:\n${recent}` : ''));
    return;
  }
  if (!confirm(`'${name}' 항목을 삭제하시겠습니까?`)) return;
  const delObj = SELLER_DATA[sellerEditIdx];
  SELLER_DATA.splice(sellerEditIdx, 1);
  await _fbSaveDeletedSeller({ ...delObj, deletedAt: _nowStr(), deletedBy: currentUser?.name || '—', deleteReason: 'manual' });
  _fbDeleteSeller(delObj.company);
  sellerEditIdx = null;
  closeModal('modalSeller');
  renderSellerList();
  _populateAdvFilter();
  toast('🗑 삭제되었습니다', 'err');
}

// ══════════════════════════════════════════
// 월별 지급내역
// ══════════════════════════════════════════
const PAYMENT_DATA = [
  // ── 2026년 1월 ──
  {cat:'문자광고',media:'국민카드',  company:'국민카드',  amount:266200000, memo:'전체광고비 입금후 수수료 지급받음', account:'국민은행 009937-04-029374 (주)KB국민카드(데이터사업부)님',
   detail:{title:'국민카드 1월 정산',period:'2026-01',vatExcl:242000000,vatIncl:266200000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'롯데카드',  company:'롯데카드',  amount:59677156,  memo:'', account:'',
   detail:{title:'롯데카드 1월 정산',period:'2026-01',vatExcl:54252000,vatIncl:59677156,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'BC카드',   company:'BC카드',   amount:64913195,  memo:'', account:'',
   detail:{title:'BC카드 1월 정산',period:'2026-01',vatExcl:59012000,vatIncl:64913195,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'우리카드',  company:'우리카드',  amount:39600000,  memo:'10월 입금건부터 계좌번호 변경', account:'우리은행 1005-103-718971',
   detail:{title:'우리카드 1월 정산',period:'2026-01',vatExcl:36000000,vatIncl:39600000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'삼성카드',  company:'삼성카드',  amount:70117212,  memo:'', account:'',
   detail:{title:'삼성카드 1월 정산',period:'2026-01',vatExcl:63743000,vatIncl:70117212,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'신한카드',  company:'신한카드',  amount:28575800,  memo:'', account:'',
   detail:{title:'신한카드 1월 정산',period:'2026-01',vatExcl:25978000,vatIncl:28575800,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'하나카드',  company:'하나카드',  amount:59152401,  memo:'펫보험 CPS 6월비용포함', account:'하나은행 140-910039-19904 하나카드주식회사',
   detail:{title:'하나카드 1월 정산',period:'2026-01',vatExcl:53775000,vatIncl:59152401,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'CNCAD',   company:'CNCAD',   amount:43422500,  memo:'현대해상광고비 차감반영', account:'',
   detail:{title:'CNCAD 1월 정산',period:'2026-01',vatExcl:39475000,vatIncl:43422500,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'SKP',     company:'SKP',     amount:28985000,  memo:'25년 6월 지급건', account:'신한은행 56100351011831 에스케이플래닛㈜ 가상계좌로 25.07월 변경',
   detail:{title:'SKP 1월 정산',period:'2026-01',vatExcl:26350000,vatIncl:28985000,rows:[],editorHtml:''}},
  // ── 2026년 2월 ──
  {cat:'문자광고',media:'SKT비즈챗', company:'SKT',     amount:55427801,  memo:'전체광고비 입금후 수수료 지급받음', account:'신한은행 561-001-40016641 에스케이텔레콤(주)',
   detail:{title:'SKT비즈챗 2월 정산',period:'2026-02',vatExcl:50389000,vatIncl:55427801,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'KT',       company:'KT',      amount:0,          memo:'1억 선입금', account:'',
   detail:{title:'KT 2월 정산',period:'2026-02',vatExcl:0,vatIncl:0,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'LG',       company:'LG',      amount:0,          memo:'', account:'260-997015-18-394 ㈜LG유플러스 가상계좌',
   detail:{title:'LG 2월 정산',period:'2026-02',vatExcl:0,vatIncl:0,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'KB페이',    company:'디지털컴퍼니', amount:0,      memo:'메리츠보험 진행건은 별도 지급요청', account:'신한은행 140-013-336611 디지털컴퍼니㈜이영빈',
   detail:{title:'KB페이 2월 정산',period:'2026-02',vatExcl:0,vatIncl:0,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'신한카드',  company:'신한카드',  amount:7700000,   memo:'쏠페이 광고집행건', account:'[앱테크] 249-901-85412384 (신한)',
   detail:{title:'신한카드 2월 정산(쏠페이)',period:'2026-02',vatExcl:7000000,vatIncl:7700000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'카카오페이', company:'카카오페이', amount:4400000, memo:'', account:'신한은행 140-011-985482 (주)카카오페이',
   detail:{title:'카카오페이 2월 정산',period:'2026-02',vatExcl:4000000,vatIncl:4400000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'엘포인트',  company:'대홍기획',  amount:7040000,   memo:'', account:'우리은행 105-01-038814 ㈜대홍기획',
   detail:{title:'엘포인트 2월 정산',period:'2026-02',vatExcl:6400000,vatIncl:7040000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'에듀패밀리', company:'아바드',   amount:12408000,  memo:'', account:'기업은행 330-025165-01-014 아바드㈜',
   detail:{title:'에듀패밀리 2월 정산',period:'2026-02',vatExcl:11280000,vatIncl:12408000,rows:[],editorHtml:''}},
  {cat:'문자광고',media:'앙쥬',    company:'무크하우스', amount:22770000, memo:'', account:'',
   detail:{title:'앙쥬 2월 정산',period:'2026-02',vatExcl:20700000,vatIncl:22770000,rows:[],editorHtml:''}},
];

let payEditIdx = null;

function renderPaymentList() {
  const fmt = n => n ? n.toLocaleString() : '—';
  const selYear  = document.getElementById('pay-year')?.value  || '';
  const selMonth = document.getElementById('pay-month')?.value || '';

  // 필터: 해당 연/월에 발송된 캠페인(DATA)이 있는 매체사만 표시
  const list = PAYMENT_DATA.map((p, i) => ({p, i})).filter(({p}) => {
    if (!selYear && !selMonth) return true;
    return DATA.some(c => {
      if (c.media !== p.media) return false;
      if (selYear  && !c.date.startsWith(selYear))  return false;
      if (selMonth && c.date.slice(5,7) !== selMonth) return false;
      return true;
    });
  });

  // 필터 레이블 업데이트
  const label = document.getElementById('pay-filter-label');
  if (label) {
    if (selYear || selMonth) {
      const y = selYear || '전체';
      const m = selMonth ? parseInt(selMonth)+'월' : '전체';
      label.textContent = `${y} ${m} — ${list.length}건`;
    } else {
      label.textContent = `전체 ${list.length}건`;
    }
  }

  document.getElementById('pay-tbody').innerHTML = list.map(({p, i}) => `
    <tr>
      <td>${p.cat}</td>
      <td style="font-weight:600;">${p.media}</td>
      <td>${p.company}</td>
      <td class="td-r" style="font-weight:600;">${p.amount ? p.amount.toLocaleString() : '—'}</td>
      <td style="color:var(--text2);font-size:12px;">${p.memo||'—'}</td>
      <td style="font-size:12px;color:var(--text2);">${p.account||'—'}</td>
      <td style="text-align:center;">
        <button class="btn btn-outline btn-sm" onclick="openPaymentDetail(${i})">더보기</button>
      </td>
    </tr>`).join('') || `<tr><td colspan="7" style="padding:32px;text-align:center;color:var(--text3);">해당 기간의 지급내역이 없습니다.</td></tr>`;
}

function openPaymentDetail(idx, skipPush) {
  payEditIdx = idx;
  const p = PAYMENT_DATA[idx];
  const d = p.detail;
  const fmt = n => n ? n.toLocaleString() : '—';

  // 기간 파싱
  let monthLabel = '', yearMonthLabel = '';
  if (d.period) {
    const m = d.period.match(/(\d{4})-(\d{2})/);
    if (m) { monthLabel = `${parseInt(m[2])}월`; yearMonthLabel = `${m[1]}년 ${monthLabel}`; }
  }

  // 1열: 헤더
  document.getElementById('pd-headline').innerHTML =
    `<span style="font-size:18px;font-weight:700;">${p.media}</span>` +
    `<span style="font-size:15px;font-weight:500;margin-left:8px;">${yearMonthLabel ? yearMonthLabel+' ' : ''}정산금액</span>` +
    (d.period ? `<span style="font-size:13px;color:var(--text3);margin-left:12px;">정산기간 : ${d.period}</span>` : '');

  // 1열: 요약 표
  document.getElementById('pd-summary').innerHTML = `
    <table style="border-collapse:collapse;font-size:13px;">
      <thead><tr>
        <th style="padding:8px 24px;border:1px solid var(--border);background:var(--surface2);"></th>
        <th style="padding:8px 24px;border:1px solid var(--border);background:var(--surface2);">VAT별도</th>
        <th style="padding:8px 24px;border:1px solid var(--border);background:var(--surface2);">VAT포함</th>
      </tr></thead>
      <tbody><tr>
        <td style="padding:8px 24px;border:1px solid var(--border);font-weight:600;">${monthLabel || '정산'}금액</td>
        <td style="padding:8px 24px;border:1px solid var(--border);text-align:right;">${fmt(d.vatExcl)}</td>
        <td style="padding:8px 24px;border:1px solid var(--border);text-align:right;font-weight:700;">${fmt(d.vatIncl)}</td>
      </tr></tbody>
    </table>`;

  // 2열: 상세 내역 테이블
  const rowCols = ['date','campaign','sector','media','method','advertiser','reqQty','settlQty','mediaUnit','netUnit','adCostExcl','settlExcl','settlIncl','memo'];
  const rowHdrs = ['발송일','캠페인명','업종','매체사','발송방식','광고주','요청건수','정산건수','매체단가','입금단가(수수료제외)','광고비','정산금액(VAT별도)','정산금액(VAT포함)','메모'];
  const numCols = ['reqQty','settlQty','mediaUnit','netUnit','adCostExcl','settlExcl','settlIncl'];
  let tableHtml = '';
  if (d.rows && d.rows.length) {
    const totals = {reqQty:0,settlQty:0,adCostExcl:0,settlExcl:0,settlIncl:0};
    d.rows.forEach(r => { totals.reqQty+=r.reqQty||0; totals.settlQty+=r.settlQty||0; totals.adCostExcl+=r.adCostExcl||0; totals.settlExcl+=r.settlExcl||0; totals.settlIncl+=r.settlIncl||0; });
    const rowsHtml = d.rows.map(r => `<tr>${rowCols.map(k => `<td style="padding:6px 10px;border:1px solid var(--border);white-space:nowrap;text-align:${numCols.includes(k)?'right':'left'};">${r[k]!=null?(typeof r[k]==='number'?r[k].toLocaleString():r[k]):'—'}</td>`).join('')}</tr>`).join('');
    const totalHtml = `<tr style="font-weight:700;background:var(--surface2);">
      <td colspan="6" style="padding:6px 10px;border:1px solid var(--border);">TOTAL</td>
      <td style="padding:6px 10px;border:1px solid var(--border);text-align:right;">${totals.reqQty.toLocaleString()}</td>
      <td style="padding:6px 10px;border:1px solid var(--border);text-align:right;">${totals.settlQty.toLocaleString()}</td>
      <td colspan="2" style="border:1px solid var(--border);"></td>
      <td style="padding:6px 10px;border:1px solid var(--border);text-align:right;">${totals.adCostExcl.toLocaleString()}</td>
      <td style="padding:6px 10px;border:1px solid var(--border);text-align:right;">${totals.settlExcl.toLocaleString()}</td>
      <td style="padding:6px 10px;border:1px solid var(--border);text-align:right;">${totals.settlIncl.toLocaleString()}</td>
      <td style="border:1px solid var(--border);"></td>
    </tr>`;
    tableHtml = `${rowsHtml}${totalHtml}`;
  } else {
    tableHtml = `<tr><td colspan="${rowCols.length}" style="padding:32px;text-align:center;color:var(--text3);">등록된 상세 내역이 없습니다.</td></tr>`;
  }
  document.getElementById('pd-detail-table').innerHTML = tableHtml;

  // 3열: 첨부 이미지/메모
  document.getElementById('pd-editor').innerHTML = d.editorHtml || '<span style="color:var(--text3);font-size:13px;">첨부된 내용이 없습니다.</span>';

  goScreen('payment-detail', true);
  if (!skipPush) {
    history.pushState({ screen: 'payment-detail', payIdx: idx }, '', '#payment-detail');
  }
}

function openPaymentReg(idx) {
  payEditIdx = idx ?? null;
  const p = idx != null ? PAYMENT_DATA[idx] : {cat:'문자광고',media:'',company:'',amount:'',memo:'',account:'',detail:{title:'',period:'',vatExcl:'',vatIncl:'',rows:[],editorHtml:''}};
  const d = p.detail;
  document.getElementById('pay-reg-title').textContent = idx != null ? '월별 지급내역 수정' : '월별 지급내역 등록';
  // 연/월 셀렉트: 기존 period(YYYY-MM)에서 추출, 없으면 현재 연-월
  const now = new Date();
  const periodMatch = (d.period || '').match(/^(\d{4})-(\d{2})/);
  _setYearSel(document.getElementById('pr-year'), periodMatch ? periodMatch[1] : String(now.getFullYear()));   // 범위 밖 지급월도 끼워 넣음
  document.getElementById('pr-month').value = periodMatch ? periodMatch[2] : String(now.getMonth()+1).padStart(2,'0');
  document.getElementById('pr-cat').value     = p.cat;
  document.getElementById('pr-media').value   = p.media;
  document.getElementById('pr-company').value = p.company;
  document.getElementById('pr-amount').value  = p.amount || '';
  document.getElementById('pr-memo').value    = p.memo;
  document.getElementById('pr-account').value = p.account;
  document.getElementById('pr-det-title').value  = d.title;
  document.getElementById('pr-det-period').value = d.period;
  document.getElementById('pr-vatExcl').value    = d.vatExcl || '';
  document.getElementById('pr-vatIncl').value    = d.vatIncl || '';
  document.getElementById('pr-editor').innerHTML = d.editorHtml || '';
  _renderPayRows(d.rows || []);
  openModal('modalPayReg');
  _initPayEditor('pr-editor');
}

function _renderPayRows(rows) {
  document.getElementById('pr-rows').innerHTML = rows.map((r,i) => `
    <tr id="pr-row-${i}">
      <td><input class="form-input" style="width:95px;" id="prr-date-${i}" value="${r.date||''}"></td>
      <td><input class="form-input" style="width:130px;" id="prr-campaign-${i}" value="${r.campaign||''}"></td>
      <td><input class="form-input" style="width:70px;" id="prr-sector-${i}" value="${r.sector||''}"></td>
      <td><input class="form-input" style="width:80px;" id="prr-media-${i}" value="${r.media||''}"></td>
      <td><input class="form-input" style="width:70px;" id="prr-method-${i}" value="${r.method||''}"></td>
      <td><input class="form-input" style="width:100px;" id="prr-advertiser-${i}" value="${r.advertiser||''}"></td>
      <td><input class="form-input" style="width:75px;" type="number" id="prr-reqQty-${i}" value="${r.reqQty||''}"></td>
      <td><input class="form-input" style="width:75px;" type="number" id="prr-settlQty-${i}" value="${r.settlQty||''}"></td>
      <td><input class="form-input" style="width:70px;" type="number" id="prr-mediaUnit-${i}" value="${r.mediaUnit||''}"></td>
      <td><input class="form-input" style="width:70px;" type="number" id="prr-netUnit-${i}" value="${r.netUnit||''}"></td>
      <td><input class="form-input" style="width:100px;" type="number" id="prr-adCostExcl-${i}" value="${r.adCostExcl||''}"></td>
      <td><input class="form-input" style="width:100px;" type="number" id="prr-settlExcl-${i}" value="${r.settlExcl||''}"></td>
      <td><input class="form-input" style="width:100px;" type="number" id="prr-settlIncl-${i}" value="${r.settlIncl||''}"></td>
      <td><button class="btn btn-outline btn-sm" style="color:var(--err);" onclick="document.getElementById('pr-row-${i}').remove()">✕</button></td>
    </tr>`).join('');
}

function _addPayRow() {
  const tbody = document.getElementById('pr-rows');
  const i = tbody.rows.length;
  const tr = document.createElement('tr');
  tr.id = `pr-row-${i}`;
  tr.innerHTML = `
    <td><input class="form-input" style="width:95px;" id="prr-date-${i}"></td>
    <td><input class="form-input" style="width:130px;" id="prr-campaign-${i}"></td>
    <td><input class="form-input" style="width:70px;" id="prr-sector-${i}"></td>
    <td><input class="form-input" style="width:80px;" id="prr-media-${i}"></td>
    <td><input class="form-input" style="width:70px;" id="prr-method-${i}"></td>
    <td><input class="form-input" style="width:100px;" id="prr-advertiser-${i}"></td>
    <td><input class="form-input" style="width:75px;" type="number" id="prr-reqQty-${i}"></td>
    <td><input class="form-input" style="width:75px;" type="number" id="prr-settlQty-${i}"></td>
    <td><input class="form-input" style="width:70px;" type="number" id="prr-mediaUnit-${i}"></td>
    <td><input class="form-input" style="width:70px;" type="number" id="prr-netUnit-${i}"></td>
    <td><input class="form-input" style="width:100px;" type="number" id="prr-adCostExcl-${i}"></td>
    <td><input class="form-input" style="width:100px;" type="number" id="prr-settlExcl-${i}"></td>
    <td><input class="form-input" style="width:100px;" type="number" id="prr-settlIncl-${i}"></td>
    <td><button class="btn btn-outline btn-sm" style="color:var(--err);" onclick="this.closest('tr').remove()">✕</button></td>`;
  tbody.appendChild(tr);
}

function _initPayEditor(id) {
  const el = document.getElementById(id);
  if (el._pasteInit) return;
  el._pasteInit = true;
  el.addEventListener('paste', e => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = ev => {
          const img = document.createElement('img');
          img.src = ev.target.result;
          img.style.cssText = 'max-width:100%;border-radius:4px;margin:4px 0;display:block;';
          const sel = window.getSelection();
          if (sel.rangeCount) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            range.insertNode(img);
            range.setStartAfter(img);
            sel.removeAllRanges();
            sel.addRange(range);
          } else {
            el.appendChild(img);
          }
        };
        reader.readAsDataURL(item.getAsFile());
        return;
      }
    }
  });
}

function savePayment() {
  const media = document.getElementById('pr-media').value.trim();
  if (!media) { toast('⚠ 매체명을 입력해주세요','warn'); return; }
  const rows = [];
  document.querySelectorAll('#pr-rows tr').forEach((tr,i) => {
    const g = k => document.getElementById(`prr-${k}-${i}`)?.value ?? '';
    const n = k => +g(k) || 0;
    rows.push({date:g('date'),campaign:g('campaign'),sector:g('sector'),media:g('media'),method:g('method'),advertiser:g('advertiser'),reqQty:n('reqQty'),settlQty:n('settlQty'),mediaUnit:n('mediaUnit'),netUnit:n('netUnit'),adCostExcl:n('adCostExcl'),settlExcl:n('settlExcl'),settlIncl:n('settlIncl')});
  });
  const obj = {
    cat:     document.getElementById('pr-cat').value,
    media,
    company: document.getElementById('pr-company').value,
    amount:  +document.getElementById('pr-amount').value || 0,
    memo:    document.getElementById('pr-memo').value,
    account: document.getElementById('pr-account').value,
    detail: {
      title:     document.getElementById('pr-det-title').value,
      period:    `${document.getElementById('pr-year').value}-${document.getElementById('pr-month').value}`,
      vatExcl:   +document.getElementById('pr-vatExcl').value || 0,
      vatIncl:   +document.getElementById('pr-vatIncl').value || 0,
      rows,
      editorHtml: document.getElementById('pr-editor').innerHTML,
    }
  };
  if (payEditIdx != null) PAYMENT_DATA[payEditIdx] = obj;
  else PAYMENT_DATA.push(obj);
  closeModal('modalPayReg');
  renderPaymentList();
  toast('✓ 저장되었습니다','ok');
}

// ══════════════════════════════════════════
// HISTORY-BASED ROUTING
// ══════════════════════════════════════════
window.addEventListener('popstate', (e) => {
  const state = e.state;
  if (!state) { goScreen('dashboard', true); return; }

  if (state.screen === 'edit') {
    // 수정화면 뒤로가기 → 캠페인 상세
    const idx = DATA.findIndex(d => d.id === state.id);
    if (idx !== -1) openDetail(idx, true);
    else goScreen('campaigns', true);
  } else if (state.screen === 'detail') {
    const idx = DATA.findIndex(d => d.id === state.id);
    if (idx !== -1) openDetail(idx, true);
    else goScreen('campaigns', true);
  } else if (state.screen === 'payment-detail') {
    if (state.payIdx != null) openPaymentDetail(state.payIdx, true);
    else goScreen('payment', true);
  } else if (state.screen === 'media-detail') {
    if (state.idx != null) openMediaDetail(state.idx, true);
    else goScreen('media', true);
  } else if (state.screen === 'perf') {
    // 성과분석 하위 탭 뒤로가기 — state.perfTab 복원. 히스토리는 state.perfBrandView(없으면 초기화)까지 반영
    const t = state.perfTab || 'history';
    const filt = state.perfFilter || state.perfBrandView || null; // perfFilter=검색어·DB토글까지 포함한 전체 스냅샷
    if (document.getElementById('screen-perf')?.classList.contains('active')) {
      if (t === 'history') _perfApplyHistoryState(filt);
      if (state.perfFilters) _perfApplyFilters(state.perfFilters); // 드릴다운 직전 필터(연도·월·카테고리·매체·상품군)
      perfSwitchTab(t, true);
    } else {
      _perfPendingTab = t;
      _perfPendingBrandView = filt;
      _perfPendingFilters = state.perfFilters || null;
      goScreen('perf', true);
    }
  } else if (state.screen === 'projectlog-detail' || state.screen === 'projectlog') {
    // 프로젝트로그 광고주/매체/내부업무 상세 뒤로가기 → 진입 당시 탭(plSwitchTab이 replaceState로 기록)의 목록으로
    PL_STATE.advDetailCompany = null;
    PL_STATE.mediaDetailCompany = null;
    PL_STATE.internalDetailClient = null;
    _plPendingTab = state.plTab || null;
    goScreen('projectlog', true);
  } else {
    goScreen(state.screen, true);
  }
});

let stlView = 'adv'; // 'media' | 'adv' | 'agency' | 'campaign'

// campaigns windowing 상태 변수 — 원래 이 파일 훨씬 아래(_campApplySnapshot 등 근처)에 있었는데,
// 새로고침 시 URL 해시가 #campaigns면 바로 아래 initRoute()가 goScreen('campaigns')를 즉시
// 호출하고, 그게 _campEnsureFullyLoaded()를 타면서 _campFullyWatching을 그 자리에서 참조한다 —
// let은 선언부까지 도달하기 전엔 "임시 데드존"이라 그때 아직 실행 전인 아래쪽 선언을 참조하면
// "Cannot access before initialization" 에러가 난다. initRoute()보다 앞에 있어야 항상 안전하다.
let _campMap = new Map();
let _campWatchStarted = false;
let _campWatchedYears = new Set();
let _campWatchedCompanies = new Set();
let _campFullyWatching = false;

(async function initRoute() {
  if (!checkAuth()) {
    // 비로그인 상태에서 detail/pljump/taxjump URL 접근 시 → 로그인 후 복원을 위해 저장
    // (Slack "바로가기" 링크를 로그아웃 상태에서 클릭한 경우도 이 경로를 탄다)
    const h = location.hash.slice(1);
    if (h.startsWith('detail/') || h.startsWith('pljump/') || h.startsWith('taxjump/')) sessionStorage.setItem('_afterLoginHash', h);
    goScreen('login', true);
    return;
  }
  // 세션이 살아있어 로그인 화면 없이 바로 복원되는 경우(탭 재방문/새로고침)도
  // login()과 마찬가지로 배포 버전을 확인한다 — 7일 세션 동안은 로그인 화면을
  // 거치지 않으므로 이 체크가 없으면 그 사이의 배포를 영영 못 받게 된다.
  const _reloading = await _checkDeployVersion('initRoute');
  if (_reloading) return;
  _updateUserUI();
  // hash 기반으로 초기 스크린 결정 (새로고침 시 유지)
  const h = location.hash.slice(1); // e.g. "detail/C-2026-0047" or "dashboard"
  const parts = h.split('/');
  const screenName = parts[0];

  if ((screenName === 'detail' || screenName === 'edit') && parts[1]) {
    // 캠페인 상세/수정 복원 — edit는 새로고침 시 detail로 복원 (수정 상태는 유지 불가)
    window._pendingDetailId = parts[1];
    // campaigns 플래시 방지: detail 화면을 바로 활성화 (데이터는 FB 로드 후 채워짐)
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-detail').classList.add('active');
    document.querySelector('.topbar').style.display = 'none';
    history.replaceState({ screen: 'detail', id: parts[1] }, '', '#detail/' + parts[1]);
  } else if (screenName === 'pljump' && parts[1]) {
    // Slack 프로젝트일지 알림의 "바로가기" — plJumpToLog는 projectlog.js에 정의돼 있는데,
    // 그 파일은 script.js보다 뒤에 로드되지만 위의 await 때문에 이 시점엔 이미 로드 완료돼있다.
    if (typeof plJumpToLog === 'function') plJumpToLog(parts[1]);
  } else if (screenName === 'taxjump' && parts[1]) {
    // Slack 세금계산서 알림의 "바로가기"
    _taxJumpToGroup(parts[1]);
  } else if (screenName && document.getElementById('screen-' + screenName)) {
    goScreen(screenName, true);
    // 새로고침 시 필터 초기화
    if (screenName === 'campaigns') resetFilter();
    if (screenName === 'settlement') resetStlFilter();
    history.replaceState({ screen: screenName }, '', '#' + screenName);
  } else {
    goScreen('dashboard', true);
  }
})();

// hash 직접 변경(주소창 입력 등) 대응
window.addEventListener('hashchange', () => {
  if (!currentUser) return;
  const h = location.hash.slice(1);
  const parts = h.split('/');
  const screenName = parts[0];
  if ((screenName === 'detail' || screenName === 'edit') && parts[1]) {
    const idx = DATA.findIndex(c => c.id === parts[1]);
    if (idx !== -1) openDetail(idx, true);
    else { window._pendingDetailId = parts[1]; }
  } else if (screenName === 'pljump' && parts[1]) {
    if (typeof plJumpToLog === 'function') plJumpToLog(parts[1]);
  } else if (screenName === 'taxjump' && parts[1]) {
    _taxJumpToGroup(parts[1]);
  } else if (screenName && document.getElementById('screen-' + screenName)) {
    goScreen(screenName, true);
  }
});


// ══════════════════════════════════════════
// SETTLEMENT (정산)
// DB 연동 시: invoiceOut/invoiceIn/payIn/payOut → campaigns 테이블 컬럼
//             또는 별도 settlement 테이블로 분리
// ══════════════════════════════════════════

/** 정산 검색창(#stl-fQ) 매칭 — 캠페인명 / ID / 매출처 / 매체사명 / 매입처명(매체사의 invoiceTo). fQ는 소문자로 넘길 것 */
function _stlQMatch(c, fQ) {
  const invoiceTo = MEDIA_DATA.find(m => m.company === c.media)?.invoiceTo || '';
  return [_cName(c), c.id, c.seller || c.adv, c.media, invoiceTo]
    .some(s => String(s || '').toLowerCase().includes(fQ));
}

/** 정산 데이터 표시 여부 (상품별 기준 필드 다름) */
function _stlHas(c) {
  if (['DA','IPTV'].includes(c.product))        return !!c.daAdcost;
  if (c.product === 'CPA')       return c.db != null || !!(c.qty || c.adcostFixed); // DB등록수 0 = 실제 0건(입력됨)
  if (c.product === 'CPS')       return !!c.cpsFinalSales;
  if (c.product === '퍼미션콜')  return !!c.pcAdvUnit || !!c.pcAgree;
  return !!((c.sellUnit && c.qty) || c.adcostFixed != null || c.amtFixed != null);
}

/** 실발송수량(actual) 기준 정산 금액 계산 */
// 정산탭에서 정산월(stlMonth)로 월을 거르는 상품 — CPS + DA·IPTV·CPA(2026-10-19). KPI·매출현황 실적은 전부 집행월(c.date).
const _STL_MONTH_PRODUCTS = ['CPS', 'DA', 'IPTV', 'CPA'];
function _stlAmt(c) {
  // DA 캠페인: daAdcost 기준 (수량 개념 없음)
  if (['DA','IPTV'].includes(c.product)) {
    const adc    = c.daAdcost || 0;
    const buyAmt = c.buyUnit  || Math.round(adc * (1 - (c.comm || 0) / 100));
    const adcVat = Math.round(adc * 0.1);
    const buyVat = Math.round(buyAmt * 0.1);
    const rev    = c.revFixed    ?? Math.round(adc * (c.comm   || 0) / 100); // 매출수익 수기 우선(0도 유지)
    const agFee  = Math.round(adc * (c.agrate || 0) / 100);
    const prf    = c.profitFixed ?? (rev - agFee);                           // 이익 수기 우선(0도 유지)
    const prfRate = adc > 0 ? (prf / adc * 100) : 0;
    return { actual: 0, qty: 0, eu: 0, adc, amt: adc, adcVat, buyAmt, buyVat, stlRate: 0, agFee, rev, prf, prfRate };
  }
  // 퍼미션콜
  if (c.product === '퍼미션콜') {
    const agree   = c.pcAgree   || 0;
    const advU    = c.pcAdvUnit || 0;
    const adc     = agree * advU;
    const ohcCost = c.pcOhcCost || 0;
    const dnuCost = agree * 5500;
    const prf     = adc - ohcCost - dnuCost;
    const prfRate = adc > 0 ? (prf / adc * 100) : 0;
    const adcVat  = Math.round(adc * 0.1);
    return { actual: agree, qty: agree, eu: advU, adc, amt: adc, adcVat, buyAmt: ohcCost + dnuCost, buyVat: Math.round((ohcCost + dnuCost) * 0.1), stlRate: 100, agFee: 0, prf, prfRate };
  }
  // CPS 캠페인: 최종정산매출/총수수료/매체수수료 직접입력 기준
  if (c.product === 'CPS') {
    const finalSales = c.cpsFinalSales || 0;
    const totalComm  = c.cpsTotalComm  || 0;
    const mediaComm  = c.cpsMediaComm  || 0;
    const bcProfit   = c.profitFixed ?? (totalComm - mediaComm);
    const prfRate    = finalSales > 0 ? (bcProfit / finalSales * 100) : 0;
    return { actual: 0, qty: 0, eu: 0, adc: finalSales, amt: totalComm, adcVat: Math.round(totalComm * 0.1), buyAmt: mediaComm, buyVat: Math.round(mediaComm * 0.1), stlRate: 0, agFee: 0, prf: bcProfit, prfRate };
  }
  // CPA 캠페인: 실발송수량(actual) 기준, 미입력 시 정산수량(qty) 기준으로 폴백
  if (c.product === 'CPA') {
    const billQty = (c.db != null && c.db !== '') ? c.db : (c.qty || 0);  // DB등록수(0 포함) 우선, 비어 있을 때만 정산수량
    const qty     = c.qty      || 0;  // 정산예정수량 (stlRate 계산용)
    const unit    = c.sellUnit || 0;
    // adcostFixed/buyAmtFixed는 ||가 아니라 ??로 봐야 한다 — 수기입력값이 정확히 0원이면
    // ||는 falsy로 보고 자동계산으로 빠져버려 "0원 직접입력"이 무시된다(2026-09-01, profitFixed
    // 버그 확인하다가 같이 발견).
    const adc     = c.adcostFixed ?? billQty * unit;
    const adcVat  = Math.round(adc * 0.1);
    const rev     = Math.round(adc * (c.comm   || 0) / 100);
    // 매입액 우선순위: buyAmtFixed > buyUnit × billQty > adc - rev(comm% 역산)
    const buyAmt  = c.buyAmtFixed ?? (c.buyUnit ? billQty * c.buyUnit : adc - rev);
    const buyVat  = Math.round(buyAmt * 0.1);
    const agFee   = Math.round(adc * (c.agrate || 0) / 100);
    // 이익(profitFixed) 수기입력이 있으면 그 값을 그대로 쓴다 — 여태 이 분기만 profitFixed를
    // 무시하고 항상 재계산해서, 상세보기 이익란이 수정 모달에 입력한 값과 다르게 보이던 버그(2026-09-01).
    const prf     = c.profitFixed ?? ((c.buyAmtFixed || c.buyUnit) ? (adc - buyAmt - agFee) : (rev - agFee));
    const prfRate = adc > 0 ? (prf / adc * 100) : 0;
    const stlRate = qty > 0 ? (billQty / qty * 100) : 0;
    return { actual: billQty, qty, eu: unit, adc, amt: adc, adcVat, buyAmt, buyVat, stlRate, agFee, prf, prfRate };
  }
  const actual   = c.actual   || 0;
  const qty      = c.qty      || 0;
  const svc      = c.svc      || 0;
  const unit     = c.sellUnit || 0;
  const buyU     = c.buyUnit  || Math.round(unit * (1 - (c.comm || 0) / 100));
  const sellBillBase = c.sellBillBase || c.billBase || 'actual';
  const buyBillBase  = c.buyBillBase  || c.billBase || 'actual';
  const svcApplyAdvS   = c.svcApplyAdv   ?? true;
  const svcApplyMediaS = c.svcApplyMedia ?? (buyBillBase === 'actual');
  // 실발송 기준: 실발송수량이 입력돼 있으면(0 포함) 그 값, 비어 있을 때만 예약수량으로 대신 계산.
  // 예전엔 (actual || qty)라 실발송 0건이 예약수량으로 청구됐다(2026-09-29, 성과입력 규칙 '0=실제 0건').
  const hasActual = c.actual != null && c.actual !== '';
  const sellQty = Math.max(0, (sellBillBase === 'sched' || !hasActual ? qty : actual) - (svcApplyAdvS   ? svc : 0));
  const buyQty  = Math.max(0, (buyBillBase  === 'sched' || !hasActual ? qty : actual) - (svcApplyMediaS ? svc : 0));
  const disc    = c.disc || 0;
  const eu      = disc > 0 ? disc : unit;             // 실적용단가
  const adc     = c.adcostFixed  ?? sellQty * unit;   // 광고비 (매출단가 기준)
  const amt     = c.amtFixed     ?? sellQty * eu;     // 실청구 (할인단가 기준)
  const adcVat  = Math.round(amt * 0.1);
  const buyAmt  = c.buyAmtFixed  ?? buyQty * buyU;
  const buyVat  = Math.round(buyAmt * 0.1);
  const stlRate = qty > 0 ? (actual / qty * 100) : 0;
  const agFee   = Math.round(amt * (c.agrate || 0) / 100); // 대행료: agrate(대행%) 기준
  const prf     = c.profitFixed  ?? Math.round(amt - buyAmt - agFee);
  const prfRate = amt > 0 ? (prf / amt * 100) : 0;
  return { actual: sellQty, buyActual: buyQty, qty, disc, eu, adc, amt, adcVat, buyAmt, buyVat, stlRate, agFee, prf, prfRate };
}

/** 저장 직전 정산값 이상 점검 — 막지는 않고 confirm에 "뭐가 이상한지"를 같이 보여준다.
 *  2026-10-19 전체 데이터 점검에서 실제로 나온 입력 실수 유형들(대행율 100%, 매입단가 1원·빈칸,
 *  매입단가=매출단가, 광고비 0인데 매입만 있음, DA 매입이 수수료율과 따로 놂)을 기준으로 함. */
function _campWarnings(c) {
  if (['CPS','퍼미션콜'].includes(c.product)) return [];
  const s = _stlAmt(c), w = [], M = v => _fmtMoney(v) + '원';
  const isDA = ['DA','IPTV'].includes(c.product);
  const comm = c.comm || 0, ag = c.agrate || 0;
  if (ag >= 100)   w.push(`대행료율이 ${ag}%예요`);
  const sl = SELLER_DATA.find(x => x.company === c.seller && (x.type === '대행사' || x.type === '랩사'));
  if (sl && sl.agrate && !ag)
    w.push(`매출처(${c.seller}) 대행료율은 ${sl.agrate}%인데 이 캠페인 대행료율은 0%예요`);
  if (comm >= 100) w.push(`수수료율이 ${comm}%예요`);
  if (isDA) {
    const auto = Math.round((c.daAdcost || 0) * (1 - comm / 100));
    if (c.daAdcost && c.buyUnit && c.buyUnit !== auto)
      w.push(`매입 ${M(c.buyUnit)}이 수수료율 ${comm}%로 계산한 값(${M(auto)})과 달라요. 이익은 수수료율 기준으로 계산돼요`);
  } else {
    if (c.sellUnit && c.buyUnit && c.buyUnit === c.sellUnit)
      w.push(`매입단가가 매출단가와 같아요 (${M(c.sellUnit)})`);
    if (c.product !== 'CPA' && c.sellUnit && !c.buyUnit && !comm && c.buyAmtFixed == null)
      w.push('매입단가와 수수료율이 모두 비어 있어서 매입이 매출과 같게 계산돼요');
    if (!s.adc && s.buyAmt > 0)
      w.push(`광고비가 0원인데 매입이 ${M(s.buyAmt)}이에요`);
  }
  if (s.prf < 0)
    w.push(`이익이 마이너스예요: ${M(s.prf)} (광고비 ${M(s.adc)} · 매입 ${M(s.buyAmt)} · 대행료 ${M(s.agFee)})`);
  return w;
}
function _confirmCampWarnings(c) {
  const w = _campWarnings(c);
  if (!w.length) return true;
  return confirm('저장하기 전에 확인해주세요.\n\n' + w.map(x => '• ' + x).join('\n') + '\n\n이대로 저장할까요?');
}

/**
 * 세금계산서 참조 캠페인의 공급가액 — 발행완료 전에는 캠페인의 "현재" 정산 데이터로 매번 다시 계산(라이브)해서
 * 캠페인 정보가 나중에 채워지면 자동으로 반영되고, 발행완료(taxStatus==='완료') 후에는 등록 당시 저장된
 * supplyAmt를 그대로 고정(스냅샷) — 이미 발행된 세금계산서 금액은 이후 캠페인 수정과 무관하게 유지돼야 함.
 */
function _taxRefSupplyAmt(t) {
  if (!t || !t.isRef || !t.campaignId) return t?.supplyAmt || 0;
  if (t.taxStatus === '완료') return t.supplyAmt || 0;
  const c = DATA.find(x => x.id === t.campaignId);
  if (!c) return t.supplyAmt || 0;
  const stl = _stlAmt(c);
  return (t.taxType === 'media' ? stl.buyAmt : stl.amt) || 0;
}

/**
 * 캠페인 광고비 단일 계산 함수 (조회·집계 화면 공용)
 * - 정산 로직(_stlAmt)을 재사용하여 상품별 분기를 일원화
 * - CPS만 예외: adc는 최종정산매출(거래액)이므로 amt(총 CPS 수수료)를 사용
 * - 문자류는 매출단가 기준(adc) 유지 — 할인단가는 정산 화면에서만 반영
 * - _stlHas는 qty/sellUnit(또는 db/qty) 존재 여부만 보기 때문에, 그 기준 필드가 0인데
 *   adcostFixed(광고비 수동입력)만 넣어둔 캠페인을 누락시킨다 → _stlAmt와 동일한 판정으로 우회
 */
function _campAdcost(c) {
  if (c.product === 'CPA' && c.adcostFixed) return c.adcostFixed;
  if (!['DA','IPTV','퍼미션콜','CPS','CPA'].includes(c.product) && c.adcostFixed != null) return c.adcostFixed;
  if (!_stlHas(c)) return 0;
  const a = _stlAmt(c);
  if (c.product === 'CPS') return a.amt || 0;  // 총 CPS 수수료
  return a.adc || 0;                            // 매출단가 기준
}

/** 캠페인 매출이익 단일 계산 함수 (_campAdcost와 동일한 패턴 — 정산 로직 재사용 + 수동입력 우선) */
function _campProfit(c) {
  if (!['DA','IPTV','퍼미션콜','CPS','CPA'].includes(c.product) && c.profitFixed != null) return c.profitFixed;
  if (!_stlHas(c)) return 0;
  return _stlAmt(c).prf || 0;
}

// 캠페인 매출(실청구액, 할인 반영) — KPI/매출현황·BEP의 "매출"과 같은 amt 기준.
// _campAdcost(할인전 정가)와 달리 amtFixed 수동입력만 우선하고(adcostFixed는 무관, 그건
// adc 전용 오버라이드), _stlHas로 정산데이터 유무를 가려 미입력 캠페인을 0으로 처리한다.
function _campTurnover(c) {
  if (!_stlHas(c)) return 0;
  const s = _stlAmt(c);
  // CPS 중 쿠팡×하나카드/롯데카드 건은 총 CPS 수수료(매체 몫까지 포함된 amt)가 아니라
  // 브레인큐브 몫만(수수료-매체수수료, prf) 매출로 집계 — 사용자 확정(2026-09-03)
  if (c.product === 'CPS' && (c.adv === '쿠팡' || c.seller === '쿠팡') && ['하나카드', '롯데카드'].includes(c.media)) {
    return s.prf || 0;
  }
  return s.amt || 0;
}

// 캠페인 매출(대행수수료 차감) = 취급고(_campTurnover, 실청구액) − 대행료(_stlAmt.agFee).
// 예: 실청구 500만, 대행 10% → 450만. 대행료는 c.agrate로 직접 곱하지 않고 _stlAmt 결과를 써서
// 상품별 기준(문자=실청구, DA·CPA=광고비, 퍼미션콜·CPS=0)이 정산탭과 그대로 맞게 한다(2026-10-19).
function _campNetSales(c) {
  if (!_stlHas(c)) return 0;
  return _campTurnover(c) - (_stlAmt(c).agFee || 0);
}

// KPI/매출현황 집계 기준월(YYYY-MM). CPA만 정산월(stlMonth, 미입력이면 집행월) 기준으로 잡고,
// 그 외 상품은 전부 집행월(c.date) — 2026-10-30. 정산탭이 CPA를 정산월로 거르는 것과 KPI/매출현황
// 실적을 맞추기 위함(기존엔 KPI/매출현황이 CPA도 집행월로 집계했음). 전사·본부합계·광고주수·
// 연간요약·브랜드 월별표·BEP·셀 드릴다운 모달이 전부 이 헬퍼 하나를 거쳐 월/연도 귀속을 결정한다.
function _campKpiMonth(c) {
  if (c && c.product === 'CPA') return c.stlMonth || (c.date || '').slice(0, 7);
  return (c && c.date || '').slice(0, 7);
}

// KPI/매출현황·광고주 상세의 브랜드 월별표(_plGBrandMonthlyHtml)에서 취급고/매출 셀을 클릭하면,
// 그 칸에 집계된 캠페인을 모달로 보여준다. 집계 기준은 _plGBrandMonths와 완전히 동일
// (광고주=seller||adv, 브랜드=content, 집행일 c.date 기준, 삭제 제외). ym='' 이면 연간 전체.
// metric: 'turnover'(취급고=실청구액, VAT별도) | 'net'(매출=취급고−대행료, VAT별도).
function _kpiOpenCellCamps(company, brandKey, year, ym, metric) {
  const prefix = ym || year;
  const camps = DATA.filter(c => (c.seller || c.adv) === company && c.status !== '삭제'
    && (c.content || '') === (brandKey || '') && _campKpiMonth(c).startsWith(prefix))
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.id || '').localeCompare(b.id || ''));
  const isNet = metric === 'net';
  const amtLabel = isNet ? '매출' : '취급고';
  const amtOf = c => isNet ? _campNetSales(c) : _campTurnover(c);
  const total = camps.reduce((s, c) => s + amtOf(c), 0);
  const adTotal = camps.reduce((s, c) => s + _campAdcost(c), 0);
  const periodLabel = ym ? `${parseInt(ym.slice(5, 7), 10)}월` : '연간';
  const won = v => (v || 0).toLocaleString('ko-KR') + '원';

  const titleEl = document.getElementById('kpiCellCampsTitle');
  if (titleEl) titleEl.textContent = `${company} · ${brandKey || '(브랜드 미지정)'} — ${year}년 ${periodLabel} ${amtLabel} (VAT 별도)`;

  const th = 'padding:7px 10px;border:1px solid var(--border);background:var(--surface2);font-size:11px;color:var(--text2);font-weight:600;white-space:nowrap;';
  const td = 'padding:7px 10px;border:1px solid var(--border);font-size:12px;white-space:nowrap;';
  let html;
  if (!camps.length) {
    html = '<div style="text-align:center;padding:28px;color:var(--text3);font-size:13px;">집계된 캠페인이 없습니다.</div>';
  } else {
    const rows = camps.map(c => `<tr>
      <td style="${td}font-family:var(--mono,monospace);color:var(--text2);">${_escHtml(c.id || '')}</td>
      <td style="${td}">${_escHtml(c.date || '—')}</td>
      <td style="${td}">${_escHtml(typeof _cName === 'function' ? _cName(c) : (c.promo || '—'))}</td>
      <td style="${td}">${_escHtml(c.product || '—')}</td>
      <td style="${td}text-align:right;color:var(--text2);">${won(_campAdcost(c))}</td>
      <td style="${td}text-align:right;font-weight:600;">${won(amtOf(c))}</td>
      <td style="${td}">${_escHtml(c.ops || '—')}</td>
    </tr>`).join('');
    html = `<div style="font-size:12px;color:var(--text2);padding:12px 0 10px;">총 <b>${camps.length}</b>건 · ${amtLabel} 합계 <b>${won(total)}</b></div>
      <div style="overflow-x:auto;"><table style="border-collapse:collapse;width:100%;">
        <thead><tr>
          <th style="${th}text-align:left;">캠페인ID</th>
          <th style="${th}text-align:left;">발송일시</th>
          <th style="${th}text-align:left;">캠페인명</th>
          <th style="${th}text-align:left;">상품종류</th>
          <th style="${th}text-align:right;">광고비</th>
          <th style="${th}text-align:right;">${amtLabel}</th>
          <th style="${th}text-align:left;">담당자</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="${td}font-weight:700;background:var(--surface2);" colspan="4">합계</td>
          <td style="${td}font-weight:700;text-align:right;background:var(--surface2);color:var(--text2);">${won(adTotal)}</td>
          <td style="${td}font-weight:700;text-align:right;background:var(--surface2);">${won(total)}</td>
          <td style="${td}background:var(--surface2);"></td>
        </tr></tfoot>
      </table></div>`;
  }
  const bodyEl = document.getElementById('kpiCellCampsBody');
  if (bodyEl) bodyEl.innerHTML = html;
  openModal('modalKpiCellCamps');
}

// '본부 귀속' 칸 드릴다운 — 그 본부의 '본부 귀속' 버킷에 뭐가/왜 들었는지(매출귀속 설정 vs 팀없는 담당자)
// 매출처·브랜드·사유별로 보여준다. 매출귀속을 '삼성생명만'으로 할지 '매출처 전체'로 할지 판단용.
function _kpiOpenRevBucket(bonbu) {
  const titleEl = document.getElementById('kpiCellCampsTitle');
  if (titleEl) titleEl.textContent = `${bonbu} · 본부 귀속 내역 — ${_kpiYear}년 (VAT 별도)`;
  const bodyEl = document.getElementById('kpiCellCampsBody');
  if (bodyEl) { bodyEl.innerHTML = ''; bodyEl.style.minHeight = '180px'; _showDataLoading(bodyEl); }
  openModal('modalKpiCellCamps');
  // rAF 두 번 + setTimeout: 흐림·스피너가 실제로 칠해진 뒤 무거운 집계를 돌려 모달이 바로 뜨고 로딩이 보이게
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    try { _kpiRenderRevBucket(bonbu); }
    finally { if (bodyEl) { _hideDataLoading(bodyEl); bodyEl.style.minHeight = ''; } }
  }, 0)));
}
function _kpiRenderRevBucket(bonbu) {
  const year = _kpiYear;
  const camps = DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!_campKpiMonth(c).startsWith(year)) return false;
    const u = _campKpiUser(c);
    return u && u.bonbu === bonbu && _kpiTeamOf(u) === KPI_HOUSE_TEAM;
  });
  const won = v => Math.round(v || 0).toLocaleString('ko-KR') + '원';
  const groups = new Map();
  camps.forEach(c => {
    const company = c.seller || c.adv || '(미상)';
    const brand = c.content || '(브랜드 미지정)';
    const ov = _campRevBonbuOverride(c);
    let reason, rSort;
    if (ov) {
      const sl = SELLER_DATA.find(s => s.company === (c.seller || c.adv));
      const brandRule = sl && Array.isArray(sl.revBonbu) && sl.revBonbu.some(s => s && s.ym && s.bonbu && s.brand === (c.content || ''));
      reason = brandRule ? '📌 매출귀속(브랜드 지정)' : '📌 매출귀속(매출처 전체)';
      rSort = 0;
    } else {
      const uu = USERS.find(x => x.name === (c.ops || ''));
      reason = `👤 팀없는 담당자${uu ? `(${uu.bonbu || '?'})` : ''}`;
      rSort = 1;
    }
    const key = company + '|' + brand + '|' + reason;
    const g = groups.get(key) || { company, brand, reason, rSort, ops: new Set(), cnt: 0, turn: 0, net: 0 };
    if (c.ops) g.ops.add(c.ops);
    g.cnt++; g.turn += _campTurnover(c); g.net += _campNetSales(c);
    groups.set(key, g);
  });
  const list = [...groups.values()].sort((a, b) => a.rSort - b.rSort || a.company.localeCompare(b.company, 'ko') || a.brand.localeCompare(b.brand, 'ko'));
  const totTurn = list.reduce((s, g) => s + g.turn, 0), totNet = list.reduce((s, g) => s + g.net, 0), totCnt = list.reduce((s, g) => s + g.cnt, 0);

  const titleEl = document.getElementById('kpiCellCampsTitle');
  if (titleEl) titleEl.textContent = `${bonbu} · 본부 귀속 내역 — ${year}년 (VAT 별도)`;
  const th = 'padding:7px 10px;border:1px solid var(--border);background:var(--surface2);font-size:11px;color:var(--text2);font-weight:600;white-space:nowrap;';
  const td = 'padding:7px 10px;border:1px solid var(--border);font-size:12px;white-space:nowrap;';
  let html;
  if (!list.length) {
    html = '<div style="text-align:center;padding:28px;color:var(--text3);font-size:13px;">이 본부에 귀속된 매출이 없습니다.</div>';
  } else {
    const rows = list.map((g, i) => {
      // 같은 매출처가 연속된 행이면 첫 행에서만 매출처 셀을 rowspan으로 묶어 1번만 표기(가운데 정렬).
      const first = i === 0 || list[i - 1].company !== g.company;
      let span = 1;
      if (first) { let j = i + 1; while (j < list.length && list[j].company === g.company) { span++; j++; } }
      const companyCell = first ? `<td style="${td}vertical-align:middle;text-align:center;font-weight:600;" rowspan="${span}">${_escHtml(g.company)}</td>` : '';
      return `<tr>
      ${companyCell}
      <td style="${td}">${_escHtml(g.brand)}</td>
      <td style="${td}">${_escHtml(g.reason)}</td>
      <td style="${td}">${_escHtml([...g.ops].join(', ') || '—')}</td>
      <td style="${td}text-align:right;">${g.cnt}</td>
      <td style="${td}text-align:right;color:var(--text2);">${won(g.turn)}</td>
      <td style="${td}text-align:right;font-weight:600;">${won(g.net)}</td>
    </tr>`;
    }).join('');
    html = `<div style="font-size:12px;color:var(--text2);padding:12px 0 10px;">총 <b>${totCnt}</b>건 · 취급고 <b>${won(totTurn)}</b> · 매출 <b>${won(totNet)}</b><br><span style="color:var(--text3);font-size:11px;">📌 매출귀속 설정분 / 👤 팀없는 담당자(본부장·실장 등) 매출</span></div>
      <div style="overflow-x:auto;"><table style="border-collapse:collapse;width:100%;">
        <thead><tr>
          <th style="${th}text-align:left;">매출처</th>
          <th style="${th}text-align:left;">브랜드</th>
          <th style="${th}text-align:left;">사유</th>
          <th style="${th}text-align:left;">운영 담당자</th>
          <th style="${th}text-align:right;">캠페인수</th>
          <th style="${th}text-align:right;">취급고</th>
          <th style="${th}text-align:right;">매출</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="${td}font-weight:700;background:var(--surface2);" colspan="4">합계</td>
          <td style="${td}font-weight:700;text-align:right;background:var(--surface2);">${totCnt}</td>
          <td style="${td}font-weight:700;text-align:right;background:var(--surface2);color:var(--text2);">${won(totTurn)}</td>
          <td style="${td}font-weight:700;text-align:right;background:var(--surface2);">${won(totNet)}</td>
        </tr></tfoot>
      </table></div>`;
  }
  const bodyEl = document.getElementById('kpiCellCampsBody');
  if (bodyEl) bodyEl.innerHTML = html;
  openModal('modalKpiCellCamps');
}

/** 정산 동적 필터 드롭다운 채우기 (매출처·담당자·본부·팀) */
function _stlPopulateDynFilters() {
  // 광고주/대행사 — 본부/팀·담당자 선택 시 해당 범위 캠페인의 광고주만 표시
  const advEl = document.getElementById('stl-fAdv');
  if (advEl && !_stlAdvItems().includes(advEl.value)) _fcClear('stl-fAdv');
  // 담당자 (ops)
  const opsEl = document.getElementById('stl-fOps');
  if (opsEl) {
    const cur = opsEl.value;
    const opsList = [...new Set(DATA.map(c => c.ops || '').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
    opsEl.innerHTML = '<option value="">담당자</option>' + opsList.map(v=>`<option value="${v}">${v}</option>`).join('');
    if (cur) opsEl.value = cur;
  }
  // 본부/팀 통합 드롭다운 초기화 (최초 1회)
  const stlOrgEl = document.getElementById('stl-fOrg');
  if (stlOrgEl && !stlOrgEl.dataset.init) {
    stlOrgEl.innerHTML = '<option value="">본부/팀 전체</option>' + _buildOrgSelectHTML();
    stlOrgEl.dataset.init = '1';
  }
  _fbSyncFilterWrap();
}
function _stlOrgOpsFilterChange() { _stlPopulateDynFilters(); renderSettlement(); }


/** 정산 탭 필터 초기화 */
function resetStlFilter() {
  const now = new Date();
  const yEl = document.getElementById('stl-year');
  const mEl = document.getElementById('stl-month');
  if (yEl) yEl.value = String(now.getFullYear());
  if (mEl) mEl.value = String(now.getMonth() + 1).padStart(2, '0');
  const ids = ['stl-fScope', 'stl-fProd', 'stl-fCat', 'stl-fMedia', 'stl-fAdv', 'stl-fOps', 'stl-fOrg'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = id === 'stl-fScope' ? 'settled' : '';
  });
  _fcClear('stl-fMedia'); _fcClear('stl-fAdv');
  const qEl = document.getElementById('stl-fQ');
  if (qEl) qEl.value = '';
  stlView = 'adv';
  ['campaign', 'adv', 'agency', 'media', 'pc', 'cps'].forEach(t => {
    const el = document.getElementById('stl-vt-' + t);
    if (el) el.classList.toggle('active', t === 'adv');
  });
  _stlPopulateDynFilters();
  renderSettlement();
}

/** 보기 전환 */
function stlSetView(v) {
  _usageLogAction('stlView_' + v);
  stlView = v;
  ['campaign', 'adv', 'agency', 'media', 'pc', 'cps'].forEach(t => {
    const el = document.getElementById('stl-vt-' + t);
    if (el) el.classList.toggle('active', t === v);
  });
  renderSettlement();
}


// ── 정산 테이블 wheel 스크롤 순서 제어 ──
// 화면 전체 스크롤 → 바닥 도달 후 표 스크롤
function _stlSetupWheelScroll() {
  const wrap    = document.querySelector('#screen-settlement .settle-table-wrap');
  // 스크롤 컨테이너는 id="content"가 아니라 class="content" — 오타로 항상 null이라 이 기능
  // 전체가 무동작이었다(2026-09-22, check-refs.js로 발견).
  const content = document.querySelector('.content');
  if (!wrap || !content) return;
  wrap.addEventListener('wheel', e => {
    const down    = e.deltaY > 0;
    const wrapBottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 1;
    const wrapTop    = wrap.scrollTop <= 0;
    if (down && wrapBottom) {
      e.preventDefault();
      content.scrollTop += e.deltaY;
    } else if (!down && wrapTop) {
      e.preventDefault();
      content.scrollTop += e.deltaY;
    }
  }, { passive: false });
}

// ── 정산 테이블 wrap 높이 동적 계산 (sticky thead 동작 조건) ──
function _stlSetWrapHeight() {
  const wrap = document.querySelector('#screen-settlement .settle-table-wrap');
  if (!wrap) return;
  const fake = document.getElementById('stl-fake-scroll');
  const fakeH = (fake && fake.style.display !== 'none') ? fake.offsetHeight : 0;
  const top = wrap.getBoundingClientRect().top;
  wrap.style.height = Math.max(200, window.innerHeight - top - fakeH + 200) + 'px';
}
window.addEventListener('resize', () => {
  if (document.getElementById('screen-settlement')?.classList.contains('active')) {
    _stlSetWrapHeight();
  }
});

// ── 정산 스크롤 잠금 (onSnapshot re-render 시 위치 보존) ──
let _stlScrollLock = null;
function _stlSaveScroll() {
  const wrap = document.querySelector('#screen-settlement .settle-table-wrap');
  _stlScrollLock = {
    left:  wrap ? wrap.scrollLeft : 0,
    top:   wrap ? wrap.scrollTop  : 0,
    until: Date.now() + 3000,
  };
}
function _stlRestoreScroll() {
  const lock = _stlScrollLock;
  if (!lock || Date.now() > lock.until) return;
  const _apply = () => {
    const nw = document.querySelector('#screen-settlement .settle-table-wrap');
    if (nw) { nw.scrollLeft = lock.left; nw.scrollTop = lock.top; }
    const fake = document.getElementById('stl-fake-scroll');
    if (fake && nw) fake.scrollLeft = lock.left;
  };
  _apply();
  requestAnimationFrame(_apply);
}

// ── 정산 체크 셀 in-place 업데이트 (renderSettlement 없이 해당 셀만 변경) ──
function _stlCellUpdate(campaignId, field) {
  const c = DATA.find(d => d.id === campaignId);
  if (!c) return;

  const td = document.querySelector(`[data-stlcell="${campaignId}_${field}"]`);
  if (td) {
    const sm = td.dataset.stlsmall === '1';
    if (field === 'invoiceIn') {
      const v = c.invoiceIn || '';
      if (v === '발행완료')
        td.innerHTML = `<span class="stl-inv-badge done" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${campaignId}')">✓ 발행완료</span>`;
      else if (v === '발행필요없음')
        td.innerHTML = `<span class="stl-inv-badge none" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${campaignId}')">불필요</span>`;
      else
        td.innerHTML = `<div class="chk" style="${sm?'width:18px;height:18px;':''}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${campaignId}')"></div>`;
    } else if (field === 'payIn' && c.payIn && c.payInDate) {
      td.innerHTML = `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${campaignId}','payIn')">${c.payInDate}</span>`;
    } else if (field === 'confirmAdv' || field === 'confirmMedia') {
      const val = c[field];
      const sz  = sm ? 'width:18px;height:18px;' : '';
      td.innerHTML = val
        ? `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${campaignId}','${field}')">${val}</span>`
        : `<div class="chk" style="${sz}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${campaignId}','${field}')"></div>`;
    } else {
      const on  = !!c[field];
      const sz  = sm ? 'width:18px;height:18px;font-size:10px;' : '';
      const dis = !_stlCanEdit(field) ? 'opacity:0.35;cursor:not-allowed;pointer-events:none;' : '';
      td.innerHTML = `<div class="chk${on?' on':''}" style="${sz}${dis}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${campaignId}','${field}')">${on?'✓':''}</div>`;
    }
  }

  // 그룹 집계 배지 업데이트 (그룹 뷰에만 해당)
  const campRow = document.querySelector(`tr[data-stlcamp="${campaignId}"]`);
  if (!campRow) return;
  let groupRow = campRow.previousElementSibling;
  while (groupRow && !groupRow.hasAttribute('data-stlgroup')) groupRow = groupRow.previousElementSibling;
  if (!groupRow) return;
  const badgeTd = groupRow.querySelector(`[data-stlbadge="${field}"]`);
  if (!badgeTd) return;
  // 이 그룹에 속한 캠페인 IDs 수집
  const ids = [];
  let sib = groupRow.nextElementSibling;
  while (sib && !sib.hasAttribute('data-stlgroup')) {
    if (sib.dataset.stlcamp) ids.push(sib.dataset.stlcamp);
    sib = sib.nextElementSibling;
  }
  const total = ids.length;
  const done  = ids.filter(id => {
    const camp = DATA.find(d => d.id === id);
    if (!camp) return false;
    return field === 'invoiceIn'
      ? (camp.invoiceIn === '발행완료' || camp.invoiceIn === '발행필요없음')
      : !!camp[field];
  }).length;
  const col = done === total ? 'var(--green)' : done > 0 ? 'var(--yellow)' : 'var(--text3)';
  badgeTd.innerHTML = `<span style="color:${col};font-weight:600;">${done}/${total}</span>`;
}

/** 매입계산서 모달 열기 */
let _invoiceInCampaignId  = null;
let _invoiceInPendingValue = '';
function openInvoiceInModal(campaignId) {
  _invoiceInCampaignId = campaignId;
  const c = DATA.find(d => d.id === campaignId);
  if (!c) return;
  _invoiceInPendingValue = c.invoiceIn || '';
  _invoiceInPendingImgs = [];
  document.getElementById('invoiceInCampName').textContent = _cName(c);

  // 이미지 목록 초기화
  const list = document.getElementById('invInImgList');
  const st   = document.getElementById('invInPasteStatus');
  if (list) list.innerHTML = '';
  if (st)   st.textContent = '';

  // 기존 이미지 로드
  if (c.invoiceIn === '발행완료') {
    const cached = _INVOICE_IMG_CACHE[campaignId];
    if (cached && cached.length) {
      _invoiceInPendingImgs = [...cached];
      _renderInvInImgList();
    } else if (c.invoiceInHasImg) {
      _fbLoadInvoiceImage(campaignId).then(imgs => {
        if (!imgs || !imgs.length) return;
        _INVOICE_IMG_CACHE[campaignId] = imgs;
        _invoiceInPendingImgs = [...imgs];
        _renderInvInImgList();
      });
    }
  }

  _updateInvoiceInOptUI();
  openModal('modalInvoiceIn');
}

/** 옵션 선택 (저장 전 UI만 업데이트) */
function selectInvoiceInOpt(value) {
  _invoiceInPendingValue = value;
  _updateInvoiceInOptUI();
}
function _updateInvoiceInOptUI() {
  const o1 = document.getElementById('invInOpt1');
  const o2 = document.getElementById('invInOpt2');
  if (!o1 || !o2) return;
  o1.className = 'btn ' + (_invoiceInPendingValue === '발행필요없음' ? 'btn-primary' : 'btn-outline');
  o2.className = 'btn ' + (_invoiceInPendingValue === '발행완료'    ? 'btn-primary' : 'btn-outline');
  o1.style.width = '100%'; o1.style.padding = '13px'; o1.style.fontSize = '14px';
  o2.style.width = '100%'; o2.style.padding = '13px'; o2.style.fontSize = '14px';
  const pasteArea = document.getElementById('invInPasteArea');
  if (pasteArea) pasteArea.style.display = _invoiceInPendingValue === '발행완료' ? '' : 'none';
}

/** 매입계산서 선택 저장 (value='' 이면 초기화) */
function saveInvoiceInChoice(value) {
  _invoiceInPendingValue = value;
  const c = DATA.find(d => d.id === _invoiceInCampaignId);
  if (!c) return;
  const before = c.invoiceIn || '';
  c.invoiceIn = value;

  // 이미지 처리
  if (value === '발행완료' && _invoiceInPendingImgs.length) {
    _INVOICE_IMG_CACHE[_invoiceInCampaignId] = [..._invoiceInPendingImgs];
    _fbSaveInvoiceImage(_invoiceInCampaignId, _invoiceInPendingImgs);
    c.invoiceInHasImg = true;
  } else if (!value) {
    delete _INVOICE_IMG_CACHE[_invoiceInCampaignId];
    _fbSaveInvoiceImage(_invoiceInCampaignId, null);
    c.invoiceInHasImg = false;
  }
  _invoiceInPendingImgs = [];

  if (before !== value) {
    const beforeLabel = before === '발행완료' ? '발행완료' : before === '발행필요없음' ? '발행필요없음' : '미선택';
    const afterLabel  = value  === '발행완료' ? '발행완료' : value  === '발행필요없음' ? '발행필요없음' : '미선택';
    _log(_invoiceInCampaignId, 'check', 'invoiceIn', beforeLabel, afterLabel);
  }
  _fbSaveCampaign(c);
  _stlSaveScroll();
  closeModal('modalInvoiceIn');
  _stlCellUpdate(_invoiceInCampaignId, 'invoiceIn');
}

/** 정산/세금계산서 체크박스 편집 권한 */
function _stlCanEdit(field) {
  const id = currentUser?.id;
  if (field === 'invoiceOut' || field === 'invoiceIn') return ['wonjoon','yoonhee','admin'].includes(id);
  if (field === 'payOut') return ['wonjoon','yoonhee'].includes(id);
  if (field === 'payIn')  return true; // 전체 사용자
  return false;
}

// ── 입금날짜 모달 ──
let _payInDateCtx = null; // { type:'settle'|'tax', campaignId?, gid? }

function openPayInDateModal(ctx) {
  _payInDateCtx = ctx;
  const el = document.getElementById('payInDateInput');
  if (el) el.value = _dateKey(new Date()); // 로컬 날짜 — toISOString은 오전 9시 전엔 전날이 됨
  openModal('modalPayInDate');
  setTimeout(() => el?.focus(), 100);
}

async function confirmPayInDate() {
  const date = document.getElementById('payInDateInput')?.value;
  if (!date) { alert('입금날짜를 입력해주세요.'); return; }
  closeModal('modalPayInDate');
  if (_payInDateCtx?.type === 'settle') {
    await _applyPayIn(_payInDateCtx.campaignId, true, date);
  } else if (_payInDateCtx?.type === 'tax') {
    await _applyTaxPaid(_payInDateCtx.gid, true, date);
  } else if (_payInDateCtx?.type === 'taxgen') {
    const card = _payInDateCtx.card;
    if (card) {
      card.dataset.payInDate = date;
      const label = card.querySelector('.tax-gen-paid-label');
      if (label) label.textContent = '입금완료 ' + date;
    }
  } else if (_payInDateCtx?.type === 'taxmanual') {
    const label = document.getElementById('tax-r-paid-label');
    if (label) label.textContent = '입금완료 ' + date;
    const hidden = document.getElementById('tax-r-payin-date');
    if (hidden) hidden.value = date;
    const wrap = document.getElementById('tax-r-paydue-wrap');
    if (wrap) wrap.style.opacity = '0.4';
    const payDue = document.getElementById('tax-r-payDue');
    if (payDue) payDue.disabled = true;
  }
  _payInDateCtx = null;
}

async function _applyPayIn(campaignId, on, date) {
  await _taxEnsureLoaded(); // 연결된 세금계산서 상태도 같이 바꾸므로 먼저 불러옴(정산 화면 진입 때 이미 시작됨)
  const c = DATA.find(d => d.id === campaignId);
  if (!c) return;
  const before = c.payIn;
  c.payIn = on;
  c.payInDate = on ? date : null;
  _log(campaignId, 'check', 'payIn', before ? '완료' : '미완료', on ? '완료' : '미완료');
  _fbSaveCampaign(c);
  _stlSaveScroll();
  _stlCellUpdate(campaignId, 'payIn');
  // 세금계산서 탭 동기화
  const t = TAX_DATA.find(x => x.campaignId === campaignId && (x.taxType === 'adv' || !x.taxType))
         || TAX_DATA.find(x => x.campaignId === campaignId);
  if (t) {
    const gid = _taxGroupId(t);
    const newVal = on ? '완료' : '';
    for (const tx of TAX_DATA.filter(x => _taxGroupId(x) === gid)) {
      tx.paid = newVal;
      tx.payInDate = on ? date : null;
      if (on) tx.unpaid = 0;
      await _fbSaveTax(tx);
    }
  }
}

async function _applyTaxPaid(gid, on, date) {
  await _taxEnsureLoaded(); // 연결된 세금계산서 상태도 같이 바꾸므로 먼저 불러옴(정산 화면 진입 때 이미 시작됨)
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  const newVal = on ? '완료' : '';
  for (const t of items) {
    t.paid = newVal;
    t.payInDate = on ? date : null;
    if (on) t.unpaid = 0;
    await _fbSaveTax(t);
    // 정산 탭 동기화
    if (t.campaignId && (t.taxType === 'adv' || !t.taxType)) {
      const c = DATA.find(d => d.id === t.campaignId);
      if (c) {
        const prevIn = c.payIn;
        c.payIn = on;
        c.payInDate = on ? date : null;
        _log(t.campaignId, 'check', 'payIn', prevIn ? '완료' : '미완료', on ? '완료' : '미완료');
        _fbSaveCampaign(c);
        _stlCellUpdate(t.campaignId, 'payIn');
      }
    }
  }
  // 담당자 알림
  const rep = items[0];
  const toUser = USERS.find(u => u.name === (rep.createdBy || rep.manager));
  if (toUser && toUser.id !== currentUser?.id) {
    const type = on ? 'tax_payment' : 'tax_payment_cancel';
    const body = _notifBody(type, rep.company || '', '', undefined, gid);
    _fbSaveNotification(toUser.id, type, body, { gid });
  }
  renderTaxList();
}

/** 담당자 확인 토글 */
function toggleStlConfirm(campaignId, field) {
  const c = DATA.find(d => d.id === campaignId);
  if (!c) return;
  const before = c[field];
  c[field] = before ? null : (currentUser?.name || '?');
  _log(campaignId, 'check', field, before || '미확인', c[field] || '미확인');
  _fbSaveCampaign(c);
  _stlSaveScroll();
  _stlCellUpdate(campaignId, field);
}

/** 정산 체크박스 토글 (입금/지급/매출계산서) */
async function toggleSettlePay(campaignId, field) {
  await _taxEnsureLoaded(); // 연결된 세금계산서 상태도 같이 바꾸므로 먼저 불러옴(정산 화면 진입 때 이미 시작됨)
  if (!_stlCanEdit(field)) return;
  const c = DATA.find(d => d.id === campaignId);
  if (!c) return;

  // 입금: 체크 ON → 날짜 모달, OFF → 즉시 해제
  if (field === 'payIn') {
    if (c.payIn) {
      _applyPayIn(campaignId, false, null);
    } else {
      openPayInDateModal({ type: 'settle', campaignId });
    }
    return;
  }

  const isInvoice = field === 'invoiceOut' || field === 'invoiceIn';
  const before = c[field];
  c[field] = !c[field];

  const beforeLabel = isInvoice ? (before ? '발행' : '미발행') : (before ? '완료' : '미완료');
  const afterLabel  = isInvoice ? (c[field] ? '발행' : '미발행') : (c[field] ? '완료' : '미완료');
  _log(campaignId, 'check', field, beforeLabel, afterLabel);
  _fbSaveCampaign(c);
  _stlSaveScroll();
  _stlCellUpdate(campaignId, field);

  // 세금계산서 탭 동기화 (invoiceOut ↔ taxStatus)
  if (field === 'invoiceOut') {
    const t = TAX_DATA.find(x => x.campaignId === campaignId && (x.taxType === 'adv' || !x.taxType))
           || TAX_DATA.find(x => x.campaignId === campaignId);
    if (t) {
      const newVal = c[field] ? '완료' : '';
      const gid = _taxGroupId(t);
      TAX_DATA.filter(x => _taxGroupId(x) === gid).forEach(x => {
        if (x.taxStatus !== newVal) { x.taxStatus = newVal; _fbSaveTax(x); }
      });
    }
  }
}

/** 정산 일괄처리 ── */
const _STL_BULK_FIELDS = ['invoiceOut','payIn','invoiceIn','payOut'];

function _stlBulkCloseAll() {
  _STL_BULK_FIELDS.forEach(f => {
    const el = document.getElementById('stl-bulk-dd-' + f);
    if (el) el.style.display = 'none';
  });
}

function stlBulkDropdown(field) {
  const dd = document.getElementById('stl-bulk-dd-' + field);
  if (!dd) return;
  const isOpen = dd.style.display !== 'none';
  _stlBulkCloseAll();
  if (!isOpen) dd.style.display = '';
}

function _stlUpdateBulkBar(count) {
  const bar = document.getElementById('stl-bulk-bar');
  if (!bar) return;
  const show = ['campaign','adv','media'].includes(stlView) && count > 0;
  bar.style.display = show ? 'flex' : 'none';
  const countEl = document.getElementById('stl-bulk-count');
  if (countEl) countEl.textContent = `필터 결과 ${count}건`;
  const perms = { invoiceOut: _stlCanEdit('invoiceOut'), payIn: _stlCanEdit('payIn'), invoiceIn: _stlCanEdit('invoiceIn'), payOut: _stlCanEdit('payOut') };
  _STL_BULK_FIELDS.forEach(f => {
    const btn = document.querySelector(`#stl-bulk-wrap-${f} button`);
    if (btn) { btn.disabled = !perms[f]; btn.style.opacity = perms[f] ? '' : '0.35'; }
  });
}

async function stlBulkAction(field, value) {
  await _taxEnsureLoaded(); // 연결된 세금계산서 상태도 같이 바꾸므로 먼저 불러옴(정산 화면 진입 때 이미 시작됨)
  _stlBulkCloseAll();
  if (!_stlCanEdit(field)) { toast('권한이 없습니다.', 'warn'); return; }
  const targets = _stlGetFiltered();
  const label  = { invoiceOut:'매출계산서', payIn:'입금', invoiceIn:'매입계산서', payOut:'지급' }[field];
  const action = value ? '전체완료' : '전체취소';
  if (!confirm(`필터 결과 ${targets.length}건을 [${label}] ${action} 처리하겠습니까?`)) return;
  const today = _dateKey(new Date()); // 로컬 날짜 — toISOString은 오전 9시 전엔 전날이 됨
  for (const c of targets) {
    if (field === 'invoiceOut') {
      if (c.invoiceOut === value) continue;
      _log(c.id, 'check', 'invoiceOut', c.invoiceOut ? '발행' : '미발행', value ? '발행' : '미발행');
      c.invoiceOut = value;
      const t = TAX_DATA.find(x => x.campaignId === c.id && (x.taxType === 'adv' || !x.taxType)) || TAX_DATA.find(x => x.campaignId === c.id);
      if (t) {
        const newVal = value ? '완료' : '';
        const gid = _taxGroupId(t);
        TAX_DATA.filter(x => _taxGroupId(x) === gid).forEach(x => { if (x.taxStatus !== newVal) { x.taxStatus = newVal; _fbSaveTax(x); } });
      }
    } else if (field === 'payIn') {
      if (!!c.payIn === value) continue;
      _log(c.id, 'check', 'payIn', c.payIn ? '완료' : '미완료', value ? '완료' : '미완료');
      c.payIn = value; c.payInDate = value ? today : null;
    } else if (field === 'invoiceIn') {
      const newVal = value ? '발행완료' : '';
      if ((c.invoiceIn || '') === newVal) continue;
      const bl = c.invoiceIn === '발행완료' ? '발행완료' : c.invoiceIn === '발행필요없음' ? '발행필요없음' : '미선택';
      _log(c.id, 'check', 'invoiceIn', bl, newVal || '미선택');
      c.invoiceIn = newVal;
      if (!value && c.invoiceInHasImg) {
        delete _INVOICE_IMG_CACHE[c.id];
        _fbSaveInvoiceImage(c.id, null);
        c.invoiceInHasImg = false;
      }
    } else if (field === 'payOut') {
      if (!!c.payOut === value) continue;
      _log(c.id, 'check', 'payOut', c.payOut ? '완료' : '미완료', value ? '완료' : '미완료');
      c.payOut = value;
    }
    await _fbSaveCampaign(c);
  }
  renderSettlement();
  toast(`✓ ${targets.length}건 [${label}] ${action} 완료`, 'ok');
}

/** 정산 테이블 플로팅 가로스크롤바 동기화 */
function _stlSyncFakeScroll() {
  const fake  = document.getElementById('stl-fake-scroll');
  const inner = document.getElementById('stl-fake-inner');
  if (!fake || !inner) return;
  const wrap = document.querySelector('#screen-settlement .settle-table-wrap');
  if (!wrap) { fake.style.display = 'none'; return; }
  // display:none 상태에선 clientWidth=0이므로 먼저 표시 후 너비 계산
  fake.style.display = '';
  // fake는 .main 전체 너비, wrap은 .content 패딩 안쪽 너비 → 차이만큼 inner 너비 보정
  const widthDiff = fake.clientWidth - wrap.clientWidth;
  inner.style.width = (wrap.scrollWidth + widthDiff) + 'px';
  fake.onscroll = () => { wrap.scrollLeft = fake.scrollLeft; };
  wrap.onscroll = () => { fake.scrollLeft = wrap.scrollLeft; };
}

/** 정산 화면 메인 렌더 */
function _stlGetFiltered() {
  const scope    = document.getElementById('stl-fScope')?.value || 'settled';
  const prod     = document.getElementById('stl-fProd')?.value  || '';
  const cat      = document.getElementById('stl-fCat')?.value   || '';
  const media    = document.getElementById('stl-fMedia')?.value || '';
  const adv      = document.getElementById('stl-fAdv')?.value   || '';
  const ops      = document.getElementById('stl-fOps')?.value   || '';
  const fQ       = (document.getElementById('stl-fQ')?.value    || '').trim().toLowerCase();
  const { bonbu, team } = _parseOrgFilter(document.getElementById('stl-fOrg')?.value || '');
  const selYear  = document.getElementById('stl-year')?.value   || '';
  const selMonth = document.getElementById('stl-month')?.value  || '';
  return DATA.filter(c => {
    if (scope === 'settled'   && !_stlPerfEntered(c)) return false;
    if (scope === 'unsettled' &&  _stlPerfEntered(c)) return false;
    if (prod  && c.product !== prod) return false;
    if (cat   && _getCat(c) !== cat) return false; // 브랜드 기준 카테고리(다른 화면과 동일)
    if (media && c.media !== media) return false;
    if (adv   && (c.seller || c.adv || '') !== adv) return false;
    if (ops   && c.ops   !== ops)   return false;
    if (team || bonbu) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    const filterDate = _STL_MONTH_PRODUCTS.includes(c.product) ? (c.stlMonth || (c.date || '').slice(0, 7)) : (c.date || ''); // 정산월 있는 상품은 정산월, 비면 집행(시작)월
    if (selYear  && !filterDate.startsWith(selYear))    return false;
    if (selMonth && filterDate.slice(5, 7) !== selMonth) return false;
    if (fQ && !_stlQMatch(c, fQ)) return false;
    return true;
  });
}

function renderSettlement() {
  const stlYear = document.getElementById('stl-year')?.value;
  if (stlYear) _campEnsureYearLoaded(stlYear, 'screen-settlement');
  const scope    = document.getElementById('stl-fScope')?.value || 'settled';
  const settled  = _stlGetFiltered();

  // 합산 — 표에 실제로 표시되는 값 기준
  // totalAdc = 광고비(_campAdcost) 합 → '총 광고비' 카드. totalAmt = 실청구액(amt) 합 → 매출이익율 분모(표의 행별 이익율과 일치).
  let totalAdc = 0, totalAmt = 0, totalBuy = 0, totalPrf = 0, totalSellQty = 0, totalBuyQty = 0;
  settled.forEach(c => {
    const a      = _stlAmt(c);
    const has    = _stlHas(c);
    const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (['DA','IPTV'].includes(c.product) && !!c.comm) || (c.product === 'CPS' && !!c.cpsMediaComm));
    if (has)    totalAdc += _campAdcost(c);
    if (has)    totalAmt += (a.amt ?? a.adc);
    if (hasBuy) totalBuy += a.buyAmt;
    if (has)    totalPrf += a.prf;
    if (has && !['DA','IPTV'].includes(c.product)) {
      totalSellQty += a.actual ?? 0;
      totalBuyQty  += a.buyActual ?? a.actual ?? 0;
    }
  });

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const cntSubEl = document.querySelector('#stl-cnt')?.closest('.stat-card')?.querySelector('.stat-sub');
  if (cntSubEl) cntSubEl.textContent = scope === 'settled' ? '성과입력완료 기준' : scope === 'unsettled' ? '성과미입력 기준' : '전체 캠페인 기준';
  set('stl-cnt',      settled.length + '건');
  set('stl-adcost',   totalAdc ? Math.round(totalAdc).toLocaleString() + '원' : '—');
  set('stl-rev',      totalBuy ? Math.round(totalBuy).toLocaleString() + '원' : '—');
  set('stl-profit',   totalPrf ? Math.round(totalPrf).toLocaleString() + '원' : '—');
  const rateEl = document.getElementById('stl-profit-rate');
  if (rateEl) {
    if (totalAmt && totalPrf) {
      const rate = (totalPrf / totalAmt * 100).toFixed(1);
      rateEl.textContent = rate + '%';
      rateEl.style.color = totalPrf >= 0 ? 'var(--green)' : 'var(--red)';
    } else {
      rateEl.textContent = '';
    }
  }
  set('stl-sell-qty', totalSellQty ? totalSellQty.toLocaleString() + ' 건' : '—');
  set('stl-buy-qty',  totalBuyQty  ? totalBuyQty.toLocaleString()  + ' 건' : '—');

  const container = document.getElementById('stl-table-container');
  if (!container) return;

  if (settled.length === 0) {
    container.innerHTML = `<div style="text-align:center;padding:48px;color:var(--text3);font-size:13px;">${scope === 'settled' ? '성과입력완료 상태의 캠페인이 없습니다.' : scope === 'unsettled' ? '성과미입력 상태의 캠페인이 없습니다.' : '캠페인 데이터가 없습니다.'}</div>`;
    return;
  }

  if      (stlView === 'campaign') renderStlCampaignView(settled, container);
  else if (stlView === 'adv')      renderStlGroupView(settled, container, c => c.seller || c.adv || '—', '매출처');
  else if (stlView === 'media')    renderStlGroupView(settled, container, 'media',  '매체사');
  else if (stlView === 'pc')       renderStlPermCall(container);
  else if (stlView === 'cps')      renderStlCpsView(container);
  else                             renderStlGroupView(settled, container, c => c.seller || c.adv || '—', '매출처');
  _stlUpdateBulkBar(settled.length);
  setTimeout(() => { _stlSetWrapHeight(); _stlSyncFakeScroll(); _stlSetupWheelScroll(); }, 0);
}

/** 퍼미션콜 뷰 */
function renderStlPermCall(container) {
  const cat      = document.getElementById('stl-fCat')?.value   || '';
  const ops      = document.getElementById('stl-fOps')?.value   || '';
  const media    = document.getElementById('stl-fMedia')?.value || '';
  const adv      = document.getElementById('stl-fAdv')?.value   || '';
  const { bonbu, team } = _parseOrgFilter(document.getElementById('stl-fOrg')?.value || '');
  const selYear  = document.getElementById('stl-year')?.value   || '';
  const selMonth = document.getElementById('stl-month')?.value  || '';

  const data = DATA.filter(c => {
    if (c.product !== '퍼미션콜') return false;
    if (cat  && _getCat(c) !== cat)  return false;
    if (ops  && c.ops  !== ops)  return false;
    if (media && c.media !== media) return false;
    if (adv   && (c.seller || c.adv || '') !== adv) return false;
    if (team || bonbu) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    if (selYear  && !c.date.startsWith(selYear))    return false;
    if (selMonth && c.date.slice(5,7) !== selMonth) return false;
    return true;
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  if (data.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:48px;color:var(--text3);font-size:13px;">퍼미션콜 데이터가 없습니다.</div>';
    return;
  }

  const nd = '<span style="color:var(--text3);">—</span>';
  let rows = '';
  let totAdc = 0, totOhc = 0, totDnu = 0, totPrf = 0;

  const fmtMonth = d => { const p = (d || '').split('-'); return p.length >= 2 ? `${p[0]}년 ${+p[1]}월` : (d || '—'); };

  data.forEach(c => {
    const inflow  = c.pcInflow  || 0;
    const agree   = c.pcAgree   || 0;
    const advU    = c.pcAdvUnit || 0;
    const adc     = agree * advU;
    const ohcCost = c.pcOhcCost || 0;
    const dnuCost = agree * 5500;
    const profit  = adc - ohcCost - dnuCost;
    const prfRate = adc > 0 ? (profit / adc * 100).toFixed(1) + '%' : null;
    const cvr     = inflow > 0 ? (agree / inflow * 100).toFixed(1) + '%' : null;
    totAdc += adc; totOhc += ohcCost; totDnu += dnuCost; totPrf += profit;
    const idx = DATA.indexOf(c);
    rows += `<tr onclick="openDetail(${idx})" style="cursor:pointer;">
      <td class="stl-sticky-col">${_cName(c)}</td>
      <td>${fmtMonth(c.date)}</td>
      <td>${c.seller || c.adv || '—'}</td>
      <td>${c.ops || '—'}</td>
      <td style="text-align:right;">${inflow ? inflow.toLocaleString() : nd}</td>
      <td style="text-align:right;">${agree  ? agree.toLocaleString()  : nd}</td>
      <td style="text-align:right;">${cvr !== null ? cvr : nd}</td>
      <td style="text-align:right;">${advU ? _fmtMoney(advU) + '원' : nd}</td>
      <td style="text-align:right;">${adc ? _fmtMoney(adc) + '원' : nd}</td>
      <td style="text-align:right;">${ohcCost ? _fmtMoney(ohcCost) + '원' : nd}</td>
      <td style="text-align:right;">${dnuCost ? _fmtMoney(dnuCost) + '원' : nd}</td>
      <td style="text-align:right;font-weight:700;color:${profit >= 0 ? 'var(--green)' : 'var(--red)'};">${profit ? _fmtMoney(profit) + '원' : nd}</td>
      <td style="text-align:right;">${prfRate !== null ? prfRate : nd}</td>
    </tr>`;
  });

  const totPrfRate = totAdc > 0 ? (totPrf / totAdc * 100).toFixed(1) + '%' : '—';
  container.innerHTML = `
    <div class="settle-table-wrap">
      <table class="stl-table">
        <thead><tr>
          <th class="stl-sticky-col">캠페인명</th><th>집행월</th><th>매출처</th><th>담당자</th>
          <th style="text-align:right;">매체유입</th><th style="text-align:right;">동의건</th><th style="text-align:right;">CVR</th>
          <th style="text-align:right;">광고주단가</th><th style="text-align:right;">광고비</th>
          <th style="text-align:right;">OHC비용</th><th style="text-align:right;">DNU비용</th>
          <th style="text-align:right;">이익</th><th style="text-align:right;">이익률</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr style="font-weight:700;background:var(--surface2);">
          <td colspan="8" style="text-align:right;color:var(--text2);height:44px;padding:10px 12px;">합계</td>
          <td style="text-align:right;">${totAdc ? _fmtMoney(totAdc) + '원' : '—'}</td>
          <td style="text-align:right;">${totOhc ? _fmtMoney(totOhc) + '원' : '—'}</td>
          <td style="text-align:right;">${totDnu ? _fmtMoney(totDnu) + '원' : '—'}</td>
          <td style="text-align:right;color:${totPrf >= 0 ? 'var(--green)' : 'var(--red)'};">${totPrf ? _fmtMoney(totPrf) + '원' : '—'}</td>
          <td style="text-align:right;">${totPrfRate}</td>
        </tr></tfoot>
      </table>
    </div>`;
}

// CPS 뷰
function renderStlCpsView(container) {
  const cat     = document.getElementById('stl-fCat')?.value   || '';
  const ops     = document.getElementById('stl-fOps')?.value   || '';
  const adv     = document.getElementById('stl-fAdv')?.value   || '';
  const media   = document.getElementById('stl-fMedia')?.value || '';
  const { bonbu, team } = _parseOrgFilter(document.getElementById('stl-fOrg')?.value || '');
  const selYear  = document.getElementById('stl-year')?.value  || '';
  const selMonth = document.getElementById('stl-month')?.value || '';

  const data = DATA.filter(c => {
    if (c.product !== 'CPS') return false;
    if (cat && _getCat(c) !== cat) return false;
    if (ops && c.ops !== ops) return false;
    if (adv && (c.seller || c.adv || '') !== adv) return false;
    if (media && c.media !== media) return false;
    if (team || bonbu) {
      const u = USERS.find(u => u.name === c.ops);
      if (bonbu && (!u || u.bonbu !== bonbu)) return false;
      if (team  && (!u || u.dept  !== team))  return false;
    }
    const filterDate = c.stlMonth || (c.date || '').slice(0, 7);
    if (selYear  && !filterDate.startsWith(selYear))    return false;
    if (selMonth && filterDate.slice(5, 7) !== selMonth) return false;
    return true;
  }).sort((a, b) => _cName(a).localeCompare(_cName(b), 'ko'));

  if (data.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:48px;color:var(--text3);font-size:13px;">CPS 데이터가 없습니다.</div>';
    return;
  }

  const nd = '<span style="color:var(--text3);">—</span>';
  const fmt = v => _fmtMoney(v);
  const pct = (n, d) => d > 0 ? (n / d * 100).toFixed(2) + '%' : nd;
  let totFinal = 0, totTotal = 0, totMedia = 0, totProfit = 0;
  const fmtMonth = d => { const p = (d || '').split('-'); return p.length >= 2 ? `${p[0]}년 ${+p[1]}월` : (d || '—'); };

  const rows = data.map(c => {
    const finalSales = c.cpsFinalSales || 0;
    const totalComm  = c.cpsTotalComm  || 0;
    const mediaComm  = c.cpsMediaComm  || 0;
    const bcProfit   = c.profitFixed ?? (totalComm - mediaComm);
    totFinal  += finalSales; totTotal += totalComm; totMedia += mediaComm; totProfit += bcProfit;
    const idx = DATA.indexOf(c);
    const invIn = c.invoiceIn || '';
    const invInHtml = invIn === '발행완료'
      ? `<span class="stl-inv-badge done" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">✓ 발행완료</span>`
      : invIn === '발행필요없음'
      ? `<span class="stl-inv-badge none" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">불필요</span>`
      : `<div class="chk" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')"></div>`;
    const canPayOut = _stlCanEdit('payOut');
    const payOutHtml = c.payOut
      ? `<div class="chk on" style="${canPayOut?'':'opacity:0.35;cursor:not-allowed;pointer-events:none;'}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','payOut')">✓</div>`
      : `<div class="chk"    style="${canPayOut?'':'opacity:0.35;cursor:not-allowed;pointer-events:none;'}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','payOut')"></div>`;
    return `<tr data-stlcamp="${c.id}" onclick="openDetail(${idx})" style="cursor:pointer;">
      <td class="stl-sticky-col">${_escHtml(_cName(c))}</td>
      <td>${fmtMonth(c.date)}</td>
      <td style="font-weight:700;color:var(--accent);">${c.stlMonth ? fmtMonth(c.stlMonth) : nd}</td>
      <td>${_escHtml(c.seller || c.adv || '—')}</td>
      <td>${_escHtml(c.media || '—')}</td>
      <td>${_escHtml(c.ops || '—')}</td>
      <td style="text-align:right;font-weight:700;">${finalSales ? fmt(finalSales) + '원' : nd}</td>
      <td style="text-align:right;">${totalComm ? fmt(totalComm) + '원' : nd}</td>
      <td style="text-align:right;color:var(--text2);">${pct(totalComm, finalSales)}</td>
      <td style="text-align:right;">${mediaComm ? fmt(mediaComm) + '원' : nd}</td>
      <td style="text-align:right;color:var(--text2);">${pct(mediaComm, finalSales)}</td>
      <td style="text-align:right;font-weight:700;color:${bcProfit >= 0 ? 'var(--green)' : 'var(--red)'};">${bcProfit ? fmt(bcProfit) + '원' : nd}</td>
      <td style="text-align:right;">${pct(bcProfit, finalSales)}</td>
      <td data-stlcell="${c.id}_invoiceIn" style="text-align:center;">${invInHtml}</td>
      <td data-stlcell="${c.id}_payOut"    style="text-align:center;">${payOutHtml}</td>
    </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="settle-table-wrap">
      <table class="stl-table">
        <thead><tr>
          <th class="stl-sticky-col">캠페인명</th><th>집행월</th><th>정산월</th><th>매출처</th><th>매체사</th><th>담당자</th>
          <th style="text-align:right;">최종정산매출</th>
          <th style="text-align:right;">총CPS수수료</th><th style="text-align:right;">실수수료율</th>
          <th style="text-align:right;">매체수수료</th><th style="text-align:right;">실매체수수료율</th>
          <th style="text-align:right;">브레인큐브 수익</th><th style="text-align:right;">수익률</th>
          <th style="text-align:center;">매입계산서</th><th style="text-align:center;">지급</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr style="font-weight:700;background:var(--surface2);">
          <td colspan="6" style="text-align:right;color:var(--text2);height:44px;padding:10px 12px;">합계</td>
          <td style="text-align:right;">${totFinal ? fmt(totFinal) + '원' : '—'}</td>
          <td style="text-align:right;">${totTotal ? fmt(totTotal) + '원' : '—'}</td>
          <td></td>
          <td style="text-align:right;">${totMedia ? fmt(totMedia) + '원' : '—'}</td>
          <td></td>
          <td style="text-align:right;color:${totProfit >= 0 ? 'var(--green)' : 'var(--red)'};">${totProfit ? fmt(totProfit) + '원' : '—'}</td>
          <td style="text-align:right;">${pct(totProfit, totFinal)}</td>
          <td></td><td></td>
        </tr></tfoot>
      </table>
    </div>`;
}

/** 캠페인별 뷰 */
function renderStlCampaignView(data, container) {
  const nd  = '<span style="color:var(--text3);">—</span>';
  const bg0 = 'var(--surface)';
  const fmt = v => _fmtMoney(v);
  const pct = v => v.toFixed(1) + '%';
  const isAdminView = currentUser?.id === 'admin';
  const invInCell = (c) => {
    const v = c.invoiceIn || '';
    if (v === '발행완료')    return `<span class="stl-inv-badge done"   onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">✓ 발행완료</span>`;
    if (v === '발행필요없음') return `<span class="stl-inv-badge none"   onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">불필요</span>`;
    return `<div class="chk" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')"></div>`;
  };

  const rows = data.map(c => {
    const a      = _stlAmt(c);
    const isDA   = ['DA','IPTV'].includes(c.product);
    const isCPS  = c.product === 'CPS';
    const has    = _stlHas(c);
    const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (isDA && !!c.comm) || (isCPS && !!c.cpsMediaComm));
    const chk = (field) => { if (field === 'payIn' && c.payIn && c.payInDate) return `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','payIn')">${c.payInDate}</span>`; const dis = !_stlCanEdit(field)?'opacity:0.35;cursor:not-allowed;pointer-events:none;':''; return `<div class="chk ${c[field]?'on':''}" style="${dis}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','${field}')">${c[field]?'✓':''}</div>`; };
    const conf = (field) => { const val = c[field]; if (val) return `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${c.id}','${field}')">${val}</span>`; return `<div class="chk" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${c.id}','${field}')"></div>`; };

    return `<tr data-stlcamp="${c.id}" style="cursor:pointer;" onclick="openCalPreview(DATA.findIndex(d=>d.id==='${c.id}'))">
      <td class="td-dim stl-s1" style="background:${bg0};">${_escHtml(_getCat(c))}</td>
      <td class="stl-s2" style="background:${bg0};font-weight:600;">${_escHtml(_cCompany(c))}</td>
      <td class="td-bold stl-s3" style="background:${bg0};cursor:default;" onmousemove="showMemoBubbleAtMouse(event,'${_escHtml(_cName(c))}')" onmouseleave="hideMemoBubble()">${_escHtml(_cName(c))}<div style="font-size:11px;font-weight:400;color:var(--text3);margin-top:2px;">${(c.date||'').slice(0,10)}</div></td>
      <td class="td-num td-r grp-revenue">${has && !isDA ? fmt(a.eu) : nd}</td>
      <td class="td-num td-r">${has && !isDA ? fmt(c.qty) : nd}</td>
      ${isAdminView ? `<td class="td-num td-r" style="color:var(--text3);">${has && !isDA && c.svc ? fmt(c.svc) : nd}</td>` : ''}
      <td class="td-num td-r">${has && !isDA ? fmt(a.actual) : nd}</td>
      <td class="td-num td-r" style="color:var(--text2);">${has ? fmt(_campAdcost(c)) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${has ? fmt(a.amt ?? a.adc) : nd}</td>
      <td class="td-num td-r" style="color:var(--text2);">${has ? fmt((a.amt ?? a.adc) + a.adcVat) : nd}</td>
      <td class="td-num td-r" style="color:var(--text3);">${has && c.product === 'CPA' ? pct(a.stlRate) : nd}</td>
      <td class="td-dim grp-purchase">${_escHtml(c.media)}</td>
      <td class="td-dim">${_escHtml(MEDIA_DATA.find(x=>x.company===c.media)?.invoiceTo||'—')}</td>
      <td class="td-num td-r">${hasBuy && !isDA && !isCPS ? fmt(c.buyUnit) : nd}</td>
      <td class="td-num td-r">${has && !isDA && !isCPS ? fmt(a.buyActual ?? a.actual) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${hasBuy ? fmt(a.buyAmt) : nd}</td>
      <td class="td-num td-r" style="color:var(--text2);">${hasBuy ? fmt(a.buyAmt + a.buyVat) : nd}</td>
      <td class="td-num td-r" style="color:var(--text3);">${has && c.product === 'CPA' ? pct(a.stlRate) : nd}</td>
      <td class="td-num grp-pnl" style="text-align:center;">${has ? ((c.agrate || 0) + '%') : nd}</td>
      <td class="td-num td-r">${has ? fmt(a.agFee) : nd}</td>
      <td class="td-num td-r" style="color:var(--green);font-weight:700;">${has ? fmt(a.prf) : nd}</td>
      <td class="td-num" style="text-align:center;">${has ? pct(a.prfRate) : nd}</td>
      <td class="grp-status" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_invoiceOut">${chk('invoiceOut')}</td>
      <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_payIn">${chk('payIn')}</td>
      <td class="grp-status2" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_invoiceIn">${invInCell(c)}</td>
      <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_payOut">${chk('payOut')}</td>
      <td class="grp-confirm" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_confirmAdv">${conf('confirmAdv')}</td>
      <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_confirmMedia">${conf('confirmMedia')}</td>
    </tr>`;
  }).join('');

  container.innerHTML = `<div class="settle-table-wrap"><table class="stl-table">
    <thead>
      <tr>
        <th rowspan="2" class="stl-s1" style="background:var(--surface2);vertical-align:middle;">카테고리</th>
        <th rowspan="2" class="stl-s2" style="background:var(--surface2);vertical-align:middle;">매출처</th>
        <th rowspan="2" class="stl-s3" style="background:var(--surface2);vertical-align:middle;">캠페인</th>
        <th colspan="${isAdminView ? 8 : 7}" class="grp-head grp-revenue">매출</th>
        <th colspan="7" class="grp-head grp-purchase">매입</th>
        <th colspan="4" class="grp-head grp-pnl">손익</th>
        <th colspan="4" class="grp-head grp-status">정산</th>
        <th colspan="2" class="grp-head grp-confirm">담당자 확인</th>
      </tr>
      <tr>
        <th class="grp-revenue" style="text-align:right;">적용단가</th>
        <th style="text-align:right;">발송수량</th>
        ${isAdminView ? '<th style="text-align:right;color:var(--text3);">서비스수량</th>' : ''}
        <th style="text-align:right;">정산수량</th>
        <th style="text-align:right;">광고비</th>
        <th style="text-align:right;">실청구액</th>
        <th style="text-align:right;">VAT포함</th>
        <th style="text-align:right;">정산율</th>
        <th class="grp-purchase">매체사</th>
        <th>매입처</th>
        <th style="text-align:right;">매입단가</th>
        <th style="text-align:right;">인정수량</th>
        <th style="text-align:right;">매입액</th>
        <th style="text-align:right;">VAT포함</th>
        <th style="text-align:right;">정산율</th>
        <th class="grp-pnl" style="text-align:center;">대행료율</th>
        <th style="text-align:right;">대행수수료</th>
        <th style="text-align:right;">매출이익</th>
        <th style="text-align:center;">매출이익율</th>
        <th class="grp-status" style="text-align:center;">매출계산서</th>
        <th style="text-align:center;">입금</th>
        <th class="grp-status2" style="text-align:center;">매입계산서</th>
        <th style="text-align:center;">지급</th>
        <th class="grp-confirm" style="text-align:center;">광고주</th>
        <th style="text-align:center;">매체</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

/** 매출처별 / 매체사별 그룹 뷰 */
function renderStlGroupView(data, container, groupKey, groupLabel) {
  const groups = {}, groupOrder = [];
  const _getKey = typeof groupKey === 'function' ? groupKey : (c => c[groupKey] || '—');
  const drillKind = groupLabel === '매체사' ? 'media' : groupLabel === '매출처' ? 'adv' : ''; // 그룹명 옆 '📊 수익성' → 성과분석
  data.forEach(c => {
    const key = _getKey(c) || '—';
    if (!groups[key]) { groups[key] = []; groupOrder.push(key); }
    groups[key].push(c);
  });

  const nd   = '<span style="color:var(--text3);">—</span>';
  const bg0  = 'var(--surface)';
  const bgSb = 'var(--surface2)';
  const fmt  = v => _fmtMoney(v);
  const pct  = v => v.toFixed(1) + '%';
  const cntBadge = (done, total) => {
    const col = done === total ? 'var(--green)' : done > 0 ? 'var(--yellow)' : 'var(--text3)';
    return `<span style="color:${col};font-weight:600;">${done}/${total}</span>`;
  };

  groupOrder.sort((a, b) => a.localeCompare(b, 'ko'));

  const rows = groupOrder.map(gname => {
    const camps = groups[gname].slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    let tGross = 0, tAdc = 0, tAdcVat = 0, tBuy = 0, tBuyVat = 0, tFee = 0, tPrf = 0, tQty = 0, tActual = 0, tBuyActual = 0;
    camps.forEach(c => {
      const a    = _stlAmt(c);
      const isDA = ['DA','IPTV'].includes(c.product);
      const has  = _stlHas(c);
      tGross += (has ? _campAdcost(c) : 0); tAdc += (a.amt ?? a.adc); tAdcVat += a.adcVat; tBuy += a.buyAmt; tBuyVat += a.buyVat; tFee += a.agFee; tPrf += a.prf;
      if (has && !isDA) { tQty += a.qty; tActual += a.actual; tBuyActual += (a.buyActual ?? a.actual); }
    });
    const tPrfRate = tAdc > 0 ? pct(tPrf / tAdc * 100) : '—';
    const n           = camps.length;
    const payInDone   = camps.filter(c => c.payIn).length;
    const payOutDone  = camps.filter(c => c.payOut).length;
    const invOutDone  = camps.filter(c => c.invoiceOut).length;
    const invInDone   = camps.filter(c => c.invoiceIn === '발행완료' || c.invoiceIn === '발행필요없음').length;

    const subRows = camps.map(c => {
      const a      = _stlAmt(c);
      const chk = (field) => { if (field === 'payIn' && c.payIn && c.payInDate) return `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','payIn')">${c.payInDate}</span>`; const dis = !_stlCanEdit(field)?'opacity:0.35;cursor:not-allowed;pointer-events:none;':''; return `<div class="chk ${c[field]?'on':''}" style="width:18px;height:18px;font-size:10px;${dis}" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleSettlePay('${c.id}','${field}')">${c[field]?'✓':''}</div>`; };
      const conf = (field) => { const val = c[field]; if (val) return `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${c.id}','${field}')">${val}</span>`; return `<div class="chk" style="width:18px;height:18px;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();toggleStlConfirm('${c.id}','${field}')"></div>`; };
      const invInCellSub = () => {
        const v = c.invoiceIn || '';
        if (v === '발행완료')    return `<span class="stl-inv-badge done"   onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">✓ 발행완료</span>`;
        if (v === '발행필요없음') return `<span class="stl-inv-badge none"   onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')">불필요</span>`;
        return `<div class="chk" style="width:18px;height:18px;" onmousedown="event.preventDefault()" onclick="event.stopPropagation();openInvoiceInModal('${c.id}')"></div>`;
      };

      const isDA   = ['DA','IPTV'].includes(c.product);
      const isCPS  = c.product === 'CPS';
      const has    = _stlHas(c);
      const hasBuy = has && (!!c.buyUnit || !!c.buyAmtFixed || (isDA && !!c.comm) || (isCPS && !!c.cpsMediaComm));
      return `<tr data-stlcamp="${c.id}" style="font-size:12px;cursor:pointer;" onclick="openCalPreview(DATA.findIndex(d=>d.id==='${c.id}'))">
        <td class="td-dim stl-s1" style="background:${bgSb};padding-left:20px;">${_escHtml(_getCat(c))}</td>
        <td class="stl-s2" style="background:${bgSb};color:var(--text2);">${_escHtml(_cCompany(c))}</td>
        <td class="stl-s3" style="background:${bgSb};cursor:default;" onmousemove="showMemoBubbleAtMouse(event,'${_escHtml(_cName(c))}')" onmouseleave="hideMemoBubble()">${_escHtml(_cName(c))}<div style="font-size:11px;font-weight:400;color:var(--text3);margin-top:2px;">${(c.date||'').slice(0,10)}</div></td>
        <td class="td-num td-r grp-revenue">${has && !isDA && !isCPS ? fmt(a.eu) : nd}</td>
        <td class="td-num td-r">${has && !isDA && !isCPS ? fmt(c.qty) : nd}</td>
        <td class="td-num td-r">${has && !isDA && !isCPS ? fmt(a.actual) : nd}</td>
        <td class="td-num td-r" style="color:var(--text2);">${has ? fmt(_campAdcost(c)) : nd}</td>
        <td class="td-num td-r" style="font-weight:600;">${has ? fmt(a.amt ?? a.adc) : nd}</td>
        <td class="td-num td-r" style="color:var(--text2);">${has ? fmt((a.amt ?? a.adc) + a.adcVat) : nd}</td>
        <td class="td-num td-r" style="color:var(--text3);">${has && c.product === 'CPA' ? pct(a.stlRate) : nd}</td>
        <td class="td-dim grp-purchase">${_escHtml(c.media)}</td>
        <td class="td-dim">${_escHtml(MEDIA_DATA.find(x=>x.company===c.media)?.invoiceTo||'—')}</td>
        <td class="td-num td-r">${hasBuy && !isDA && !isCPS ? fmt(c.buyUnit) : nd}</td>
        <td class="td-num td-r">${has && !isDA && !isCPS ? fmt(a.buyActual ?? a.actual) : nd}</td>
        <td class="td-num td-r" style="font-weight:600;">${hasBuy ? fmt(a.buyAmt) : nd}</td>
        <td class="td-num td-r" style="color:var(--text2);">${hasBuy ? fmt(a.buyAmt + a.buyVat) : nd}</td>
        <td class="td-num td-r" style="color:var(--text3);">${has && c.product === 'CPA' ? pct(a.stlRate) : nd}</td>
        <td class="td-num grp-pnl" style="text-align:center;">${has ? ((c.agrate || 0) + '%') : nd}</td>
        <td class="td-num td-r">${has ? fmt(a.agFee) : nd}</td>
        <td class="td-num td-r" style="color:var(--green);">${has ? fmt(a.prf) : nd}</td>
        <td class="td-num" style="text-align:center;">${has ? pct(a.prfRate) : nd}</td>
        <td class="grp-status" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_invoiceOut" data-stlsmall="1">${chk('invoiceOut')}</td>
        <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_payIn" data-stlsmall="1">${chk('payIn')}</td>
        <td class="grp-status2" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_invoiceIn" data-stlsmall="1">${invInCellSub()}</td>
        <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_payOut" data-stlsmall="1">${chk('payOut')}</td>
        <td class="grp-confirm" style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_confirmAdv" data-stlsmall="1">${conf('confirmAdv')}</td>
        <td style="text-align:center;" onclick="event.stopPropagation()" data-stlcell="${c.id}_confirmMedia" data-stlsmall="1">${conf('confirmMedia')}</td>
      </tr>`;
    }).join('');

    return `<tr data-stlgroup style="border-top:2px solid var(--border2);">
      <td colspan="3" class="td-bold stl-sc3" style="background:${bg0};">
        ${_escHtml(groupLabel)}: ${_escHtml(gname)} <span style="font-size:11px;font-weight:400;color:var(--text3);">${n}건</span>
        ${drillKind && gname !== '—' ? `<button class="btn btn-ghost btn-sm" style="margin-left:6px;padding:1px 8px;font-size:11px;font-weight:500;" data-kind="${drillKind}" data-name="${_escHtml(gname)}" onclick="event.stopPropagation();stlDrillToPerf(this)" title="성과분석 ${drillKind === 'media' ? '매체' : '광고주'} 수익성 탭에서 보기">📊 수익성</button>` : ''}
      </td>
      <td class="grp-revenue">${nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tQty ? fmt(tQty) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tActual ? fmt(tActual) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tGross ? fmt(tGross) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tAdc ? fmt(tAdc) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tAdc ? fmt(Math.round(tAdc * 1.1)) : nd}</td>
      <td>${nd}</td>
      <td class="grp-purchase">${nd}</td><td>${nd}</td><td>${nd}</td><td class="td-num td-r" style="font-weight:700;">${tBuyActual ? fmt(tBuyActual) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tBuy ? fmt(tBuy) : nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tBuy ? fmt(Math.round(tBuy * 1.1)) : nd}</td>
      <td>${nd}</td>
      <td class="grp-pnl">${nd}</td>
      <td class="td-num td-r" style="font-weight:700;">${tFee ? fmt(tFee) : nd}</td>
      <td class="td-num td-r" style="color:var(--green);font-weight:700;">${tPrf ? fmt(tPrf) : nd}</td>
      <td class="td-num" style="text-align:center;font-weight:700;">${tPrfRate}</td>
      <td class="grp-status" style="text-align:center;" data-stlbadge="invoiceOut">${cntBadge(invOutDone, n)}</td>
      <td style="text-align:center;" data-stlbadge="payIn">${cntBadge(payInDone, n)}</td>
      <td class="grp-status2" style="text-align:center;" data-stlbadge="invoiceIn">${cntBadge(invInDone, n)}</td>
      <td style="text-align:center;" data-stlbadge="payOut">${cntBadge(payOutDone, n)}</td>
      <td class="grp-confirm" style="text-align:center;" data-stlbadge="confirmAdv">${cntBadge(camps.filter(x=>!!x.confirmAdv).length, n)}</td>
      <td style="text-align:center;" data-stlbadge="confirmMedia">${cntBadge(camps.filter(x=>!!x.confirmMedia).length, n)}</td>
    </tr>${subRows}`;
  }).join('');

  container.innerHTML = `<div class="settle-table-wrap"><table class="stl-table">
    <thead>
      <tr>
        <th colspan="3" class="stl-sc3" style="background:var(--surface2);vertical-align:middle;">${_escHtml(groupLabel)}</th>
        <th colspan="7" class="grp-head grp-revenue">매출</th>
        <th colspan="7" class="grp-head grp-purchase">매입</th>
        <th colspan="4" class="grp-head grp-pnl">손익</th>
        <th colspan="4" class="grp-head grp-status">정산</th>
        <th colspan="2" class="grp-head grp-confirm">담당자 확인</th>
      </tr>
      <tr>
        <th colspan="3" class="stl-sc3" style="background:var(--surface2);">캠페인 상세</th>
        <th class="grp-revenue" style="text-align:right;">적용단가</th>
        <th style="text-align:right;">발송수량</th>
        <th style="text-align:right;">정산수량</th>
        <th style="text-align:right;">광고비</th>
        <th style="text-align:right;">실청구액</th>
        <th style="text-align:right;">VAT포함</th>
        <th style="text-align:right;">정산율</th>
        <th class="grp-purchase">매체사</th>
        <th>매입처</th>
        <th style="text-align:right;">매입단가</th>
        <th style="text-align:right;">인정수량</th>
        <th style="text-align:right;">매입액</th>
        <th style="text-align:right;">VAT포함</th>
        <th style="text-align:right;">정산율</th>
        <th class="grp-pnl" style="text-align:center;">대행료율</th>
        <th style="text-align:right;">대행수수료</th>
        <th style="text-align:right;">매출이익</th>
        <th style="text-align:center;">매출이익율</th>
        <th class="grp-status" style="text-align:center;">매출계산서</th>
        <th style="text-align:center;">입금</th>
        <th class="grp-status2" style="text-align:center;">매입계산서</th>
        <th style="text-align:center;">지급</th>
        <th class="grp-confirm" style="text-align:center;">광고주</th>
        <th style="text-align:center;">매체</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}
// ══════════════════════════════════════════
// 영업 파이프라인
// ══════════════════════════════════════════

const PIPELINE_STAGES = ['MAKEUP','POTENTIAL','COMMITMENT','ACTUAL'];
const PIPELINE_STAGE_LABEL = {MAKEUP:'메이크업',POTENTIAL:'포텐셜',COMMITMENT:'커밋먼트',ACTUAL:'액추얼'};
const PIPELINE_STAGE_COLOR = {MAKEUP:'#6366f1',POTENTIAL:'#f59e0b',COMMITMENT:'#10b981',ACTUAL:'#ef4444'};

function _pipelineEstAmt(p) {
  if (p.estAmt) return p.estAmt;
  const m = MEDIA_DATA.find(x => x.company === p.media);
  const unit = m ? (m.unit || 0) : 0;
  return (p.estQty || 0) * unit;
}

function _nextPipelineId() {
  const num = String(_pipelineNextNum++).padStart(4,'0');
  return 'P-2026-' + num;
}

function renderPipeline() {
  const board = document.getElementById('pipe-board');
  if (!board) return;

  const archBtn = document.getElementById('pipe-arch-btn');
  if (archBtn) archBtn.textContent = _pipelineShowArchived ? '활성만 보기' : '아카이브 포함';

  const list = _pipelineShowArchived ? PIPELINE_DATA : PIPELINE_DATA.filter(x => !x.archived);

  board.innerHTML = PIPELINE_STAGES.map(function(stage) {
    const cards = list.filter(function(p) { return p.stage === stage; });
    const stageAmt = cards.reduce(function(s, p) { return s + _pipelineEstAmt(p); }, 0);
    const color = PIPELINE_STAGE_COLOR[stage];
    const cardHtml = cards.map(function(p) { return _renderPipeCard(p); }).join('');
    return '<div class="kanban-col">' +
      '<div class="kanban-col-head" style="border-top:3px solid ' + color + ';">' +
        '<span style="font-weight:700;color:' + color + ';">' + PIPELINE_STAGE_LABEL[stage] + '</span>' +
        '<span class="pipe-stage-cnt">' + cards.length + '건</span>' +
      '</div>' +
      '<div class="kanban-cards" id="pipe-col-' + stage + '">' + cardHtml + '</div>' +
      '<div class="kanban-col-foot">예상 ' + Math.round(stageAmt/10000).toLocaleString() + '만원</div>' +
    '</div>';
  }).join('');

  const active = PIPELINE_DATA.filter(function(x) { return !x.archived; });
  const el = function(id) { return document.getElementById(id); };
  if (el('pipe-stat-total')) el('pipe-stat-total').textContent = active.length + '건';
  if (el('pipe-stat-amt'))   el('pipe-stat-amt').textContent   = Math.round(active.reduce(function(s,p){return s+_pipelineEstAmt(p);},0)/10000).toLocaleString() + '만원';
  if (el('pipe-stat-com'))   el('pipe-stat-com').textContent   = active.filter(function(p){return p.stage==='COMMITMENT'||p.stage==='ACTUAL';}).length + '건';
}

function _renderPipeCard(p) {
  const amt = _pipelineEstAmt(p);
  const tags = (p.tags||[]).map(function(t){ return '<span class="pipe-tag">' + _escHtml(t) + '</span>'; }).join('');
  const archStyle = p.archived ? 'opacity:.5;' : '';
  const convertBtn = (p.stage === 'ACTUAL' && !p.archived && !p.convertedCampaignId)
    ? '<button class="btn btn-primary btn-sm" style="width:100%;margin-top:6px;font-size:11px;" onclick="convertToCampaign(\'' + p.id + '\')">캠페인 전환 →</button>' : '';
  const convertedLabel = p.convertedCampaignId
    ? '<div style="font-size:10px;color:var(--green);margin-top:4px;">✓ ' + p.convertedCampaignId + '로 전환됨</div>' : '';
  const archiveBtn = !p.archived
    ? '<button class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11px;color:var(--text3);" onclick="archivePipelineCard(\'' + p.id + '\')">🗄</button>' : '';
  return '<div class="pipe-card" style="' + archStyle + '" id="pcard-' + p.id + '">' +
    '<div class="pipe-card-head">' +
      '<span class="pipe-card-id">' + _escHtml(p.id) + '</span>' +
      '<div style="display:flex;gap:4px;">' +
        '<button class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11px;" onclick="openPipelineModal(\'' + p.id + '\')">✏</button>' +
        archiveBtn +
      '</div>' +
    '</div>' +
    '<div class="pipe-card-seller">' + _escHtml(p.seller||'—') + '</div>' +
    '<div class="pipe-card-brand">' + _escHtml(p.brand||'—') + '</div>' +
    '<div class="pipe-card-meta"><span>' + _escHtml(p.media||'—') + '</span>·<span>' + _escHtml(p.product||'—') + '</span>·<span>' + (p.estQty||0).toLocaleString() + '건</span></div>' +
    '<div class="pipe-card-amt">' + Math.round(amt/10000).toLocaleString() + '만원</div>' +
    '<div class="pipe-card-tags">' + tags + '</div>' +
    (p.memo ? '<div class="pipe-card-memo">' + _escHtml(p.memo) + '</div>' : '') +
    convertBtn +
    convertedLabel +
    '<div class="pipe-card-foot">' + _escHtml([p.bonbu, p.dept].filter(Boolean).join(' ') || '—') + ' · ' + _escHtml(p.month||'') + '</div>' +
  '</div>';
}

function _calcPipeAmt() {
  const media = document.getElementById('pm_media') && document.getElementById('pm_media').value;
  const qty   = parseFloat(document.getElementById('pm-estQty').value) || 0;
  const m     = MEDIA_DATA.find(function(x) { return x.company === media; });
  const unit  = m ? (m.unit || 0) : 0;
  if (qty && unit) {
    document.getElementById('pm-estAmt').value = qty * unit;
  }
}

function openPipelineModal(id) {
  const isNew = !id;
  const p = isNew ? {id:'',bonbu:'',dept:'',stage:'MAKEUP',month:'',cat:'',seller:'',brand:'',media:'',product:'SMS',estQty:0,memo:'',tags:[],linkedCampaignId:'',archived:false,convertedCampaignId:'',createdAt:''} : PIPELINE_DATA.find(function(x){return x.id===id;});
  if (!p) return;

  const el = function(k) { return document.getElementById(k); };

  // 카테고리 동적 생성
  const catSel = el('pm-cat');
  catSel.innerHTML = '<option value="">선택</option>' +
    _categoryNames().map(function(c) {
      return '<option value="' + c + '">' + c + '</option>';
    }).join('');

  el('pm-id').value       = p.id;
  el('pm-stage').value    = p.stage;
  el('pm-bonbu-dept').value = (p.bonbu && p.dept) ? p.bonbu + '|' + p.dept : '';
  el('pm-month').value    = p.month;
  el('pm-cat').value      = p.cat;
  el('pm_seller').value        = p.seller || '';
  el('pm_seller_text').value   = p.seller || '';
  el('pm_content').value       = p.brand  || '';
  el('pm_content_text').value  = p.brand  || '';
  el('pm_media').value         = p.media  || '';
  el('pm_media_text').value    = p.media  || '';
  el('pm-product').value  = p.product;
  el('pm-estQty').value   = p.estQty || '';
  el('pm-estAmt').value   = p.estAmt || '';
  el('pm-memo').value     = p.memo;
  el('pm-tags').value     = (p.tags||[]).join(', ');
  el('pm-upsell').checked = (p.tags||[]).includes('업셀링');
  el('pm_linked').value      = p.linkedCampaignId || '';
  const _lc = DATA.find(x => x.id === p.linkedCampaignId);
  el('pm_linked_text').value = _lc ? _cName(_lc) + ' (' + _lc.id + ')' : '';

  _togglePipeUpsell();

  const title = document.getElementById('pm-title');
  if (title) title.textContent = isNew ? '새 기회 등록' : '기회 수정';

  openModal('modalPipelineCard');
}


function _togglePipeUpsell() {
  const upsellEl = document.getElementById('pm-upsell');
  const checked = upsellEl && upsellEl.checked;
  const wrap = document.getElementById('pm-linked-wrap');
  if (wrap) wrap.style.display = checked ? 'flex' : 'none';
}

function savePipelineCard() {
  const el = function(k) { return document.getElementById(k); };
  const id = el('pm-id').value.trim();
  const isNew = !id;

  if (!el('pm-month').value) { toast('⚠ 해당 월을 입력해주세요', 'warn'); return; }
  if (!el('pm-bonbu-dept').value) { toast('⚠ 본부/팀을 선택해주세요', 'warn'); return; }
  if (!(el('pm_seller').value || el('pm_seller_text').value).trim()) { toast('⚠ 매출처를 입력해주세요', 'warn'); return; }

  const tags = el('pm-tags').value.split(',').map(function(t){return t.trim();}).filter(Boolean);
  if (el('pm-upsell').checked && !tags.includes('업셀링')) tags.unshift('업셀링');
  if (!el('pm-upsell').checked) { const i = tags.indexOf('업셀링'); if (i>=0) tags.splice(i,1); }

  const now = new Date();
  const nowStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');

  const existing = isNew ? null : PIPELINE_DATA.find(function(x){return x.id===id;});
  const obj = {
    id:                  isNew ? _nextPipelineId() : id,
    bonbu:               (el('pm-bonbu-dept').value.split('|')[0] || '').trim(),
    dept:                (el('pm-bonbu-dept').value.split('|')[1] || '').trim(),
    stage:               el('pm-stage').value,
    month:               el('pm-month').value,
    cat:                 el('pm-cat').value,
    seller:              (el('pm_seller').value || el('pm_seller_text').value).trim(),
    brand:               (el('pm_content').value || el('pm_content_text').value).trim(),
    media:               (el('pm_media').value || el('pm_media_text').value).trim(),
    product:             el('pm-product').value,
    estQty:              +el('pm-estQty').value || 0,
    estAmt:              +el('pm-estAmt').value || 0,
    memo:                el('pm-memo').value.trim(),
    tags:                tags,
    linkedCampaignId:    el('pm_linked').value.trim(),
    archived:            isNew ? false : (existing ? existing.archived : false),
    convertedCampaignId: isNew ? '' : (existing ? existing.convertedCampaignId : ''),
    createdAt:           isNew ? nowStr : (existing ? existing.createdAt : nowStr),
  };

  if (isNew) {
    PIPELINE_DATA.unshift(obj);
  } else {
    const idx = PIPELINE_DATA.findIndex(function(x){return x.id===id;});
    if (idx>=0) PIPELINE_DATA[idx] = obj;
  }

  _fbSavePipeline(obj);
  closeModal('modalPipelineCard');
  renderPipeline();
  if (isNew) switchPipelineTab('kanban');
  toast('✓ 저장되었습니다', 'ok');
}

let _pendingArchiveId = null;

function archivePipelineCard(id) {
  const p = PIPELINE_DATA.find(function(x){return x.id===id;});
  if (!p) return;
  _pendingArchiveId = id;
  const lbl = document.getElementById('arch-confirm-label');
  if (lbl) lbl.textContent = (p.seller || p.id) + (p.brand ? ' · ' + p.brand : '');
  openModal('modalArchiveConfirm');
}

function confirmArchivePipelineCard() {
  const p = PIPELINE_DATA.find(function(x){return x.id===_pendingArchiveId;});
  if (p) { p.archived = true; _fbSavePipeline(p); }
  _pendingArchiveId = null;
  closeModal('modalArchiveConfirm');
  renderPipeline();
  toast('✓ 아카이브 처리되었습니다', 'ok');
}

function togglePipelineArchive() {
  _pipelineShowArchived = !_pipelineShowArchived;
  renderPipeline();
}

function convertToCampaign(id) {
  const p = PIPELINE_DATA.find(function(x){return x.id===id;});
  if (!p) return;
  _pendingPipelineConvertId = id;
  openRegModal();

  const sellerTextEl = document.getElementById('r_seller_text');
  const sellerHidEl  = document.getElementById('r_seller');
  if (sellerTextEl) sellerTextEl.value = p.seller;
  if (sellerHidEl)  sellerHidEl.value  = p.seller;

  const contentTextEl = document.getElementById('r_content_text');
  const contentHidEl  = document.getElementById('r_content');
  if (contentTextEl) contentTextEl.value = p.brand;
  if (contentHidEl)  contentHidEl.value  = p.brand;

  const mediaTextEl = document.getElementById('r_media_text');
  const mediaHidEl  = document.getElementById('r_media');
  if (mediaTextEl) mediaTextEl.value = p.media;
  if (mediaHidEl)  mediaHidEl.value  = p.media;

  const setVal = function(elId, val) { const e = document.getElementById(elId); if (e) e.value = val; };
  setVal('r_cat',     p.cat);
  setVal('r_product', p.product);
  setVal('r_sched',   String(p.estQty || 0));
  if (p.month) setVal('r_date', p.month + '-01');
  if (p.tags && p.tags.length) setVal('r_adpromo', p.tags.filter(function(t){ return t !== '업셀링'; }).join(', '));

  const opsUser = USERS.find(function(u) { return u.dept === p.dept && !u.isAdmin; });
  if (opsUser) setVal('r_ops', opsUser.name);
  else if (currentUser && !currentUser.isAdmin) setVal('r_ops', currentUser.name);

  autoNameReg();
}

// ══════════════════════════════════════════
// 파이프라인 탭 전환
// ══════════════════════════════════════════

function initPipelineScreen() {
  var activeBtn = document.querySelector('#pipe-tabs .view-tab.active');
  var tab = activeBtn ? activeBtn.id.replace('pipe-vt-','') : 'stats';
  switchPipelineTab(tab);
}

function switchPipelineTab(tab) {
  document.querySelectorAll('#pipe-tabs .view-tab').forEach(function(b) { b.classList.remove('active'); });
  var btn = document.getElementById('pipe-vt-' + tab);
  if (btn) btn.classList.add('active');

  var statsPane  = document.getElementById('pipe-tab-stats');
  var kanbanPane = document.getElementById('pipe-tab-kanban');
  if (statsPane)  statsPane.style.display  = tab === 'stats'  ? '' : 'none';
  if (kanbanPane) kanbanPane.style.display = tab === 'kanban' ? '' : 'none';

  if (tab === 'stats')  renderPipelineStats();
  if (tab === 'kanban') renderPipeline();
}

// ══════════════════════════════════════════
// 파이프라인 통계 테이블 렌더링 (인라인 편집 지원)
// ══════════════════════════════════════════

function renderPipelineStats() {
  var container = document.getElementById('pipe-stats-container');
  if (!container) return;

  const _canEditTarget = () => currentUser && (currentUser.isAdmin || ['이사','본부장'].includes(currentUser.rank));
  const hint = document.getElementById('pst-hint');
  if (hint) hint.style.display = _canEditTarget() ? '' : 'none';

  var now = new Date();
  var curYear = now.getFullYear();
  var curMonthIdx = now.getMonth(); // 0=1월 ~ 11=12월
  var MONTH_NAMES = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

  // 스테이지 매핑 (통계 표기 → PIPELINE_DATA.stage)
  var STAGE_MAP = { 'Actual':'ACTUAL', 'Commitment':'COMMITMENT', 'Committed':'ACTUAL',
                    'Potential':'POTENTIAL', 'Make-up':'MAKEUP' };

  // 등록 캠페인 DATA에서 월별/본부별 광고비 합산 (ACTUAL 현황용)
  // bonbu가 null이면 전체 본부 합산
  function _calcCampaignActual(bonbu, monthStr) {
    var sum = 0;
    DATA.forEach(function(c) {
      if (!c.date || c.date.slice(0, 7) !== monthStr) return;
      if (bonbu) {
        var u = USERS.find(function(usr) { return usr.name === c.ops; });
        if (!u || u.bonbu !== bonbu) return;
      }
      var amt = ['DA','IPTV'].includes(c.product) ? (c.daAdcost || 0) : (c.qty || 0) * (c.sellUnit || 0);
      sum += amt;
    });
    return sum;
  }

  // PIPELINE_DATA에서 현황(estAmt 합산) 계산; ACTUAL 단계는 등록 캠페인 DATA 사용
  function calcActual(bonbu, stage, monthIdx) {
    var pStage = STAGE_MAP[stage];
    if (!pStage) return null;
    var monthStr = curYear + '-' + String(monthIdx + 1).padStart(2, '0');
    if (pStage === 'ACTUAL') {
      var s = _calcCampaignActual(bonbu, monthStr);
      return s || null;
    }
    var sum = 0;
    PIPELINE_DATA.forEach(function(p) {
      if (!p.archived && p.bonbu === bonbu && p.stage === pStage && p.month === monthStr)
        sum += _pipelineEstAmt(p);
    });
    return sum || null;
  }
  // 소계: 해당 본부 전체 stage 합산 (ACTUAL은 등록 캠페인 DATA 사용)
  function calcSubActual(bonbu, monthIdx) {
    var monthStr = curYear + '-' + String(monthIdx + 1).padStart(2, '0');
    var sum = 0;
    PIPELINE_DATA.forEach(function(p) {
      if (!p.archived && p.bonbu === bonbu && p.month === monthStr && p.stage !== 'ACTUAL')
        sum += _pipelineEstAmt(p);
    });
    sum += _calcCampaignActual(bonbu, monthStr);
    return sum || null;
  }
  // 광고본부 합계: stage별 또는 전체 합산 (ACTUAL은 등록 캠페인 DATA 사용)
  function calcGrandActual(stage, monthIdx) {
    var monthStr = curYear + '-' + String(monthIdx + 1).padStart(2, '0');
    var pStage = STAGE_MAP[stage];
    var sum = 0;
    if (pStage === 'ACTUAL') {
      sum = _calcCampaignActual(null, monthStr);
    } else if (!pStage) {
      // ALL: 비ACTUAL은 PIPELINE_DATA, ACTUAL은 등록 캠페인 DATA
      PIPELINE_DATA.forEach(function(p) {
        if (!p.archived && p.month === monthStr && p.stage !== 'ACTUAL')
          sum += _pipelineEstAmt(p);
      });
      sum += _calcCampaignActual(null, monthStr);
    } else {
      PIPELINE_DATA.forEach(function(p) {
        if (!p.archived && p.month === monthStr && p.stage === pStage)
          sum += _pipelineEstAmt(p);
      });
    }
    return sum || null;
  }

  function fmtN(n) {
    if (n === null || n === undefined) return '<span class="pst-nil">—</span>';
    if (n === 0) return '<span class="pst-nil">-</span>';
    return n.toLocaleString();
  }
  function calcRate(t, a) {
    if (a === null || a === undefined || t === null || t === undefined || t === 0) return null;
    return (a / t) * 100;
  }
  function fmtR(r) {
    if (r === null || r === undefined) return '<span class="pst-nil">—</span>';
    var color = r >= 80 ? '#16a34a' : r >= 50 ? '#d97706' : r > 0 ? '#dc2626' : '#9ca3af';
    var pct = Math.min(r, 100);
    return '<div class="pst-rate-wrap">' +
      '<div class="pst-rate-bar"><div style="width:' + pct + '%;background:' + color + ';height:100%;border-radius:2px;transition:width .3s;"></div></div>' +
      '<span style="color:' + color + ';font-weight:700;font-size:11.5px;">' + r.toFixed(1) + '%</span>' +
    '</div>';
  }
  function stageColor(stage) {
    var map = { 'Actual':'#16a34a','Commitment':'#d97706','Committed':'#d97706','Potential':'#6366f1','Make-up':'#9ca3af' };
    return map[stage] || 'var(--text2)';
  }
  function eCell(dtype, di, ri, mi, field, val) {
    var raw = (val === null || val === undefined) ? '' : val;
    var isAdmin = currentUser && (currentUser.isAdmin || ['이사','본부장'].includes(currentUser.rank));
    var cls = 'pst-num' + (isAdmin ? ' pst-editable' : '');
    var title = isAdmin ? 'title="클릭하여 수정"' : '';
    return '<td class="' + cls + '" ' + title + ' ' +
      'data-dtype="' + dtype + '" data-di="' + di + '" data-ri="' + ri + '" ' +
      'data-mi="' + mi + '" data-field="' + field + '" data-raw="' + raw + '" ' +
      'onclick="editPipelineCell(this)">' + fmtN(val) + '</td>';
  }
  function rCell(val) { return '<td class="pst-num">' + fmtN(val) + '</td>'; }

  // 월별 셀 생성: 지난달/이번달 → 목표+현황+달성률, 미래 → 목표만
  // bonbu/stage 전달 시 현황을 PIPELINE_DATA에서 동적 계산, 없으면 months[mi].a 사용
  function monthCells(dtype, di, ri, months, total, bonbu, stage) {
    var out = '';
    for (var mi = 0; mi <= 11; mi++) {
      var m = (months && months[mi]) ? months[mi] : {t:null, a:null};
      var bgStyle = mi === curMonthIdx ? 'background:#f3f4fe;' : '';
      if (mi <= curMonthIdx) {
        // 현황: bonbu/stage가 있으면 동적 계산, 소계/합계면 별도 함수 사용
        var aVal;
        if (bonbu === '__sub__') aVal = calcSubActual(stage, mi);
        else if (bonbu === '__grand__') aVal = calcGrandActual(stage, mi);
        else if (bonbu && stage) aVal = calcActual(bonbu, stage, mi);
        else aVal = m.a;
        var rate = calcRate(m.t, aVal);
        out += eCell(dtype, di, ri, mi, 't', m.t);
        out += '<td class="pst-num">' + fmtN(aVal) + '</td>';
        out += '<td class="pst-rate-cell" style="' + bgStyle + '">' + fmtR(rate) + '</td>';
      } else {
        out += eCell(dtype, di, ri, mi, 't', m.t);
      }
    }
    out += eCell(dtype, di, ri, -1, 'total', total);
    return out;
  }

  // ── 공통 헤더 생성 함수 ──
  function buildHead() {
    var h1 = '<tr>' +
      '<th class="pst-th pst-sticky0 pst-th-dept" rowspan="2">부서</th>' +
      '<th class="pst-th pst-sticky1 pst-th-stage" rowspan="2">Stage</th>';
    var h2 = '<tr>';
    for (var mi = 0; mi <= 11; mi++) {
      var mnm = MONTH_NAMES[mi];
      var isCur = mi === curMonthIdx;
      var curBg = isCur ? 'background:#eef1fd;' : '';
      if (mi <= curMonthIdx) {
        h1 += '<th class="pst-th pst-grp1" colspan="3" style="text-align:center;' + curBg + '">' +
              mnm + (isCur ? ' <span style="font-size:9px;color:#6366f1;vertical-align:middle;">●</span>' : '') + '</th>';
        h2 += '<th class="pst-th pst-grp1" style="min-width:88px;' + curBg + '">목표</th>' +
              '<th class="pst-th pst-grp1" style="min-width:88px;' + curBg + '">현황</th>' +
              '<th class="pst-th pst-grp2" style="min-width:88px;' + curBg + '">달성률</th>';
      } else {
        h1 += '<th class="pst-th pst-grp2" rowspan="2" style="min-width:88px;">' +
              mnm + '<br><small style="font-weight:400;color:var(--text3);">목표</small></th>';
      }
    }
    h1 += '<th class="pst-th pst-grp2 pst-total-head" rowspan="2">합계</th></tr>';
    h2 += '</tr>';
    return '<thead>' + h1 + h2 + '</thead>';
  }

  // ── 메인 행 (1~3본부) ──
  var bd = PIPELINE_BUDGET_DATA;
  var mainRows = '';

  bd.depts.forEach(function(dept, di) {
    var rc = dept.rows.length;
    dept.rows.forEach(function(row, ri) {
      var sc = stageColor(row.stage);
      var stageTag = '<span class="pst-stage-badge" style="background:' + sc + '1a;color:' + sc + ';border-color:' + sc + '40;">' + row.stage + '</span>';
      mainRows += '<tr class="pst-data-row">' +
        (ri === 0 ? '<td class="pst-dept pst-sticky0" rowspan="' + (rc + 1) + '">' + _escHtml(dept.name) + '</td>' : '') +
        '<td class="pst-stage-cell pst-sticky1">' + stageTag + '</td>' +
        monthCells('dept-row', di, ri, row.months, row.total, dept.name, row.stage) +
        '</tr>';
    });
    var s = dept.sub;
    mainRows += '<tr class="pst-sub-row">' +
      '<td class="pst-sub-label pst-sticky1">' + _escHtml(dept.name) + ' 소계</td>' +
      monthCells('dept-sub', di, 0, s.months, s.total, '__sub__', dept.name) +
      '</tr>';
  });

  container.innerHTML =
    '<table class="pst-table">' + buildHead() + '<tbody>' + mainRows + '</tbody>' + '</table>';

  // ── 광고본부 (하단 고정 영역) ──
  var grandContainer = document.getElementById('pipe-grand-container');
  if (grandContainer) {
    var grand = bd.grand;
    var grandRows = '';
    grand.rows.forEach(function(row, ri) {
      var sc = stageColor(row.stage);
      var stageTag = '<span class="pst-stage-badge" style="background:' + sc + '1a;color:' + sc + ';border-color:' + sc + '40;">' + row.stage + '</span>';
      grandRows += '<tr class="pst-grand-row">' +
        (ri === 0 ? '<td class="pst-dept pst-grand-dept pst-sticky0" rowspan="' + (grand.rows.length + 1) + '">' + _escHtml(grand.name) + '</td>' : '') +
        '<td class="pst-stage-cell pst-sticky1 pst-grand-stage-cell">' + stageTag + '</td>' +
        monthCells('grand-row', 0, ri, row.months, row.total, '__grand__', row.stage) +
        '</tr>';
    });
    var gt = grand.total;
    grandRows += '<tr class="pst-grand-total">' +
      '<td class="pst-sub-label pst-grand-total-label pst-sticky1">Grand Total</td>' +
      monthCells('grand-total', 0, 0, gt.months, gt.total, '__grand__', 'ALL') +
      '</tr>';
    grandContainer.innerHTML =
      '<table class="pst-table">' + buildHead() + '<tbody>' + grandRows + '</tbody>' + '</table>';
  }

  // 헤더 2행의 top 값을 1행 높이로 자동 설정
  requestAnimationFrame(_pstFixHeaderTops);

  // 본부 표 세로 리사이즈 핸들 초기화 (최초 1회)
  _initPstResize();
}

function _initPstResize() {
  if (window._pstResizeInited) return;
  window._pstResizeInited = true;
  var handle   = document.getElementById('pst-resize-handle');
  var mainOuter = document.getElementById('pst-main-outer');
  if (!handle || !mainOuter) return;
  var startY, startH;
  handle.addEventListener('mousedown', function(e) {
    startY = e.clientY;
    startH = mainOuter.getBoundingClientRect().height;
    handle.classList.add('dragging');
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    e.preventDefault();
  });
  function onMove(e) {
    var newH = Math.max(80, startH + (e.clientY - startY));
    mainOuter.style.flex = 'none';
    mainOuter.style.height = newH + 'px';
  }
  function onUp() {
    handle.classList.remove('dragging');
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
  }
}

function _pstFixHeaderTops() {
  ['.pst-scroll-wrap', '.pst-grand-wrap'].forEach(function(sel) {
    var thead = document.querySelector(sel + ' .pst-table thead');
    if (!thead) return;
    var rows = thead.querySelectorAll('tr');
    if (rows.length < 2) return;
    var row1H = rows[0].offsetHeight - 3;
    rows[1].querySelectorAll('th').forEach(function(th) {
      th.style.top = row1H + 'px';
    });
  });
}

function editPipelineCell(el) {
  if (!currentUser || !(currentUser.isAdmin || ['이사','본부장'].includes(currentUser.rank))) return;
  if (el.querySelector('input')) return;
  var raw = el.getAttribute('data-raw');
  var inp = document.createElement('input');
  inp.type = 'number';
  inp.value = raw;
  inp.className = 'pst-edit-input';
  el.innerHTML = '';
  el.appendChild(inp);
  inp.focus();
  inp.select();
  function save() {
    var v = inp.value.trim() === '' ? null : Number(inp.value);
    _savePipeStatCell(el, v);
  }
  inp.addEventListener('blur', save);
  inp.addEventListener('keydown', function(e) {
    if (e.key === 'Enter')  { e.preventDefault(); inp.blur(); }
    if (e.key === 'Escape') { renderPipelineStats(); }
  });
}

function _savePipeStatCell(el, val) {
  var dtype = el.getAttribute('data-dtype');
  var di    = +el.getAttribute('data-di');
  var ri    = +el.getAttribute('data-ri');
  var mi    = +el.getAttribute('data-mi'); // -1 = 합계
  var field = el.getAttribute('data-field'); // 't' | 'a' | 'total'
  var bd    = PIPELINE_BUDGET_DATA;
  function setField(obj) {
    if (mi === -1) { obj.total = val; }
    else {
      if (!obj.months[mi]) obj.months[mi] = {t:null, a:null};
      obj.months[mi][field] = val;
    }
  }
  if      (dtype === 'dept-row')    setField(bd.depts[di].rows[ri]);
  else if (dtype === 'dept-sub')    setField(bd.depts[di].sub);
  else if (dtype === 'grand-row')   setField(bd.grand.rows[ri]);
  else if (dtype === 'grand-total') setField(bd.grand.total);

  // Firebase에 목표 데이터 저장
  _fbSavePipelineTargets();

  // 스크롤 위치 보존 후 재렌더
  var wrap = document.getElementById('pst-scroll-wrap');
  var sx = wrap ? wrap.scrollLeft : 0;
  var sy = wrap ? wrap.scrollTop  : 0;
  renderPipelineStats();
  requestAnimationFrame(function() {
    var w = document.getElementById('pst-scroll-wrap');
    if (w) { w.scrollLeft = sx; w.scrollTop = sy; }
  });
}


// ══════════════════════════════════════════
// ══════════════════════════════════════════
// 세금계산서 — 유틸
// ══════════════════════════════════════════
function _taxNextId() {
  return Math.max(_taxMaxId, TAX_DATA.reduce((max, t) => Math.max(max, t.id || 0), 0)) + 1; // _taxMaxId: 기간 밖 건까지 포함한 서버 최댓값
}
function _memoBubblePos(el, b) {
  const r  = el.getBoundingClientRect();
  const bw = 300;
  let top  = r.bottom + 6;
  let left = r.left;
  if (left + bw > window.innerWidth  - 8) left = window.innerWidth  - bw - 8;
  if (top  + 80 > window.innerHeight - 8) top  = r.top - 80 - 6;
  b.style.top  = top  + 'px';
  b.style.left = left + 'px';
}
function _memoBubblePosFromMouse(e, b) {
  const bw = 300;
  let top  = e.clientY + 14;
  let left = e.clientX;
  if (left + bw > window.innerWidth  - 8) left = window.innerWidth  - bw - 8;
  if (top  + 60 > window.innerHeight - 8) top  = e.clientY - 60 - 8;
  b.style.top  = top  + 'px';
  b.style.left = left + 'px';
}
function showMemoBubbleAtMouse(e, text) {
  if (!text) return;
  const b = document.getElementById('tax-memo-bubble');
  if (!b || b.dataset.sticky === '1') return;
  b.dataset.sticky = '0';
  b.style.pointerEvents = 'none';
  b.textContent = text;
  b.style.display = 'block';
  _memoBubblePosFromMouse(e, b);
}
function showMemoBubble(el, text) {
  if (!text) return;
  const b = document.getElementById('tax-memo-bubble');
  if (!b || b.dataset.sticky === '1') return;
  b.dataset.sticky = '0';
  b.style.pointerEvents = 'none';
  b.textContent = text;
  b.style.display = 'block';
  _memoBubblePos(el, b);
}
function showMemoBubbleSticky(el, text) {
  if (!text) return;
  const b = document.getElementById('tax-memo-bubble');
  if (!b) return;
  b.dataset.sticky = '1';
  b.style.pointerEvents = 'auto';
  b.style.position = 'fixed';
  b.innerHTML = `<span onclick="event.stopPropagation();hideMemoBubble()" style="position:absolute;top:5px;right:8px;cursor:pointer;font-size:14px;color:#bbb;line-height:1;padding:2px;">✕</span><span style="display:block;padding-right:20px;">${_escHtml(text)}</span>`;
  b.style.display = 'block';
  _memoBubblePos(el, b);
}
function hideMemoBubble() {
  const b = document.getElementById('tax-memo-bubble');
  if (!b) return;
  b.style.display = 'none';
  b.dataset.sticky = '0';
  b.innerHTML = '';
}
document.addEventListener('click', e => {
  const b = document.getElementById('tax-memo-bubble');
  if (!b || b.dataset.sticky === '1') return;
  if (!e.target.closest('.tax-memo-cell')) hideMemoBubble();
});

function _taxNextGroupId() {
  return Math.max(_taxMaxGroupId, TAX_DATA.reduce((max, t) => Math.max(max, t.groupId || 0), 0)) + 1;
}
function _taxGroupLabel(gid) {
  return `T-${String(gid).padStart(3, '0')}`;
}
function _taxGroupId(t) {
  // 하위호환: groupId 없는 기존 항목은 id를 groupId로 사용
  return t.groupId != null ? t.groupId : t.id;
}
// 부가세 포함 금액 계산(공급가액×1.1, 버림) — 세금계산서 전체에서 이 함수 하나만 쓴다.
// "공급가액 * 1.1"을 부동소수점으로 직접 계산하면 1.1이 이진수로 딱 안 떨어져서, 특히 음수
// (상계/차감 항목)일 때 Math.floor가 한 원 더 깎아버리는 오차가 났다(예: -3,000,000원 →
// -3,300,000원이어야 하는데 -3,300,001원으로 저장됨). *11/10 정수 연산으로 바꿔 오차를 없앴다
// (2026-09-22, 사용자 리포트). 반올림(Math.round)을 쓰던 곳도 이 함수로 통일해 버림 규칙을 맞춘다.
function _taxVatAmt(supply) {
  return Math.floor((supply || 0) * 11 / 10);
}
// 수정발행 등록 권한 = 관리자 또는 본인이 요청한 건(createdBy/manager 일치) — 삭제 권한(canDelete)과 동일 기준
function _taxCanCorrectGroup(gid) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return false;
  const rep = items.find(t => !t.isRef) || items[0];
  return !!(currentUser?.isAdmin || currentUser?.name === (rep.createdBy || rep.manager));
}
function _taxMonthLabel(c) {
  if (!c.date) return '';
  return `${c.date.slice(0,4)}년${parseInt(c.date.slice(5,7))}월`;
}
// 해당 월(1~12)의 마지막 날짜 문자열 — new Date(year, month, 0)로 28/29/30/31일을 자동 판정한 뒤
// getFullYear/getMonth/getDate로 로컬 값을 직접 읽는다. toISOString().slice(0,10)로 자르면 한국
// (UTC+9)에서 하루 당겨져서(예: 8/31 자정 → UTC로는 8/30) 매번 말일보다 하루 이른 날짜가 나왔었다
// (2026-09-10, "발행일자 기본값이 매월 30일 같다"는 리포트로 발견 — 실제로는 항상 실제 말일보다
// 하루 이른 날짜였던 UTC 변환 버그).
function _taxMonthEndStr(year, month1) {
  const d = new Date(year, month1, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function _taxContentAuto(c) {
  const m = c.date ? parseInt(c.date.slice(5,7)) + '월' : '';
  return [m, c.adv||'', c.media||'', c.product||'', '광고비'].filter(Boolean).join('_');
}
function _taxIsSettled(c) {
  if (['DA','IPTV'].includes(c.product))  return !!c.daAdcost;
  if (c.product === 'CPA') return _stlHas(c); // 정산탭과 같은 기준 — 광고비(수동)만 있는 CPA, DB등록수 0도 포함
  return c.status === '성과입력완료';
}
function _taxCampaignPending(c) {
  if (!_taxIsSettled(c)) return false;
  const mediaRec   = MEDIA_DATA.find(m => m.company === c.media);
  const mediaNoTax = mediaRec && mediaRec.taxYn === false;
  // 광고주 타입: 플래그 OR 기존 TAX_DATA 항목 (taxType 없는 구버전도 광고주로 간주)
  const hasAdvTax   = c.taxAdvReq   || TAX_DATA.some(t => t.campaignId===c.id && (t.taxType==='adv' || !t.taxType));
  // 매체 타입: 플래그 OR 매체 타입 TAX_DATA 항목
  const hasMediaTax = c.taxMediaReq || TAX_DATA.some(t => t.campaignId===c.id && t.taxType==='media');
  const canAdv   = !hasAdvTax;
  const canMedia = !hasMediaTax && !mediaNoTax;
  return canAdv || canMedia;
}

// ── 세금계산서 필터/렌더 ──
var _taxQuickFilter = null; // 'unissued' | 'unpaid' | null
let _taxRegLinkedCamps = []; // 수동등록 모달 — 연결된 캠페인 ID 배열
let _taxNoteCampGid = null; // 참조 캠페인(참고) 모달 — 지금 열려있는 모달이 어느 그룹 건인지
let _taxPage = 1;
const TAX_PAGE_SIZE = 20;
function taxGoPage(n) { _taxPage = n; renderTaxList(); }
function taxPrevPageGroup() {
  const curGroup = Math.ceil(_taxPage / 10);
  if (curGroup > 1) taxGoPage((curGroup - 2) * 10 + 1);
}
function taxNextPageGroup() {
  const curGroup = Math.ceil(_taxPage / 10);
  const totalPages = Math.max(1, Math.ceil(TAX_DATA.length / TAX_PAGE_SIZE));
  const nextFirst = curGroup * 10 + 1;
  if (nextFirst <= totalPages) taxGoPage(nextFirst);
}

function resetTaxFilter() {
  _taxQuickFilter = 'unissued';
  const now = new Date();
  const el = id => document.getElementById(id);
  if (el('tax-year'))     el('tax-year').value     = String(now.getFullYear());
  if (el('tax-month'))    el('tax-month').value     = '';
  if (el('tax-fManager')) el('tax-fManager').value  = '';
  if (el('tax-fCompany')) el('tax-fCompany').value  = '';
  _taxPopulateManagerFilter();
  renderTaxList();
}

function _taxPopulateManagerFilter() {
  const sel = document.getElementById('tax-fManager');
  if (!sel) return;
  const cur = sel.value;
  const names = [...new Set(TAX_DATA.map(t => t.createdBy).filter(n => n && !_isSystemUserName(n)))].sort();
  sel.innerHTML = '<option value="">요청자 전체</option>' +
    names.map(n => `<option value="${n}" ${n===cur?'selected':''}>${n}</option>`).join('');
}


// 접힌 그룹 ID 목록
const _taxCollapsed = new Set(); // 명시적으로 접힌 그룹 (기본: 열림)

function setTaxQuickFilter(type) {
  _taxQuickFilter = (type === null || _taxQuickFilter === type) ? null : type;
  renderTaxList();
}

function renderTaxList() {
  const purgeBtn = document.getElementById('btn-tax-purge');
  if (purgeBtn) purgeBtn.style.display = currentUser?.isAdmin ? '' : 'none';
  const logBtn = document.getElementById('btn-tax-delete-log');
  if (logBtn) logBtn.style.display = currentUser?.isAdmin ? '' : 'none';
  _taxPopulateManagerFilter();
  const year    = document.getElementById('tax-year')?.value     || '';
  const month   = document.getElementById('tax-month')?.value    || '';
  const manager = document.getElementById('tax-fManager')?.value || '';
  const company = (document.getElementById('tax-fCompany')?.value || '').trim().toLowerCase();
  // 기본 범위(작년 1월~) 밖을 볼 때만 전체 불러오기 — 옛날 연도 선택, 검색
  if (!_taxFullStarted && ((year && +year < _taxWindowYear()) || company)) _taxEnsureFull();

  // 전체를 groupId 기준으로 먼저 묶기
  const groupMap = new Map();
  TAX_DATA.forEach(t => {
    const gid = _taxGroupId(t);
    if (!groupMap.has(gid)) groupMap.set(gid, []);
    groupMap.get(gid).push(t);
  });

  // 그룹 대표 항목 — 카드 표시(dispItems[0])와 동일하게 "참조(ref)가 아닌 메인 항목 중 id 최소"로
  // 잡는다. taxStatus/paid 등 그룹 상태는 메인 항목 기준으로 판정해야 하는데, 예전엔 items[0]
  // (TAX_DATA 적재순서 첫 행=참조행일 수 있음)으로 봤다 → 참조행 taxStatus가 빈값이면 카드엔
  // ✓완료인데 '세발 미완료' 필터엔 계속 걸리는 불일치가 났다(2026-11-02, 그룹 725로 확인).
  const _repOf = items => items.filter(t => !t.isRef).sort((a, b) => a.id - b.id)[0]
    || items.slice().sort((a, b) => a.id - b.id)[0];

  // 그룹 단위 필터링 (어느 항목이라도 조건에 맞으면 그룹 전체 유지)
  const _groupMatches = (items, gid) => {
    const rep = _repOf(items);
    if (year    && !(rep.month || '').includes(year+'년')) return false;
    if (month   && !(rep.month || '').includes(parseInt(month)+'월')) return false;
    if (manager && rep.createdBy !== manager) return false;
    if (company) {
      if (_taxGroupLabel(gid).toLowerCase().includes(company)) return true;
      return items.some(t => {
        const lc = t.campaignId ? DATA.find(c => c.id === t.campaignId) : null;
        const lName   = lc ? (_cName(lc)||'').toLowerCase() : '';
        const lSeller = lc ? (lc.seller||lc.adv||'').toLowerCase() : '';
        return (t.company||'').toLowerCase().includes(company) ||
               (t.bizName||'').toLowerCase().includes(company) ||
               (t.campaignId||'').toLowerCase().includes(company) ||
               lName.includes(company) ||
               lSeller.includes(company);
      });
    }
    return true;
  };
  // 그룹 정렬: groupId 내림차순 (새로 생긴 그룹이 위)
  const groups = [...groupMap.entries()]
    .filter(([gid, items]) => _groupMatches(items, gid))
    .sort((a, b) => b[0] - a[0]);

  // 수정발행 연결 조회용 — 검색/기간 필터에 걸러지지 않은 전체 groupMap 기준으로 조회해야
  // (필터링된 groups로 조회하면 원본이 필터에 안 걸릴 때 "삭제된 건"으로 잘못 표시됨)
  const _correctionOfMap = new Map(); // originGid → correctionGid
  groupMap.forEach((items, gidKey) => {
    const cof = _repOf(items)?.correctionOf;
    if (cof != null) _correctionOfMap.set(cof, gidKey);
  });

  // 수정발행으로 대체(취소)된 건 — 다른 그룹이 이 그룹을 correctionOf로 참조하면 이 그룹은 더 이상 유효하지 않음.
  // 최종금액=덮어쓰기 모델이라, 대체된 원본은 집계(합계/건수)에서 완전히 제외해야 이중계상이 안 됨.
  const _isSuperseded = gid => _correctionOfMap.has(gid);

  // 퀵필터 카운트 (필터 적용 전 전체 기준, 대체된 건 제외)
  const unissuedCnt   = groups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).taxStatus !== '완료').length;
  const unpaidCnt     = groups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).paid !== '완료').length;
  const correctionCnt = groups.filter(([, items]) => _repOf(items).correctionOf != null).length;

  // 퀵필터 적용
  const displayGroups = _taxQuickFilter === 'unissued'
    ? groups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).taxStatus !== '완료')
    : _taxQuickFilter === 'unpaid'
    ? groups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).paid !== '완료')
    : _taxQuickFilter === 'correction'
    // 수정발행건 바로 아래에 원본(대체된) 건도 같이 보여줘야 뭐가 얼마에서 얼마로 바뀌었는지
    // 한눈에 비교되므로(2026-09-18, 사용자 요청) — 원본은 검색/기간 필터에 안 걸릴 수도 있어
    // 필터링 전 전체 groupMap에서 가져온다(_correctionOfMap과 같은 이유).
    ? groups.filter(([, items]) => _repOf(items).correctionOf != null).flatMap(([gid, items]) => {
        const origGid = _repOf(items).correctionOf;
        const origItems = (origGid != null) ? groupMap.get(origGid) : null;
        return origItems ? [[gid, items], [origGid, origItems]] : [[gid, items]];
      })
    : groups;

  // 요약 통계 — 대체(취소)된 원본은 제외하고, 남아있는 최종 확정 금액만 합산
  let totalSupply = 0, totalVat = 0, totalUnpaid = 0;
  displayGroups.forEach(([gid, items]) => {
    if (_isSuperseded(gid)) return;
    const mainItems = items.filter(t => !t.isRef);
    const calcItems = mainItems.length ? mainItems : items; // 카드 표시와 동일 기준
    calcItems.forEach(t => {
      totalSupply += _taxRefSupplyAmt(t);
      totalVat    += t.vatAmt    || 0;
    });
    if (_repOf(items).taxStatus === '완료' && _repOf(items).paid !== '완료')
      calcItems.forEach(t => { totalUnpaid += t.vatAmt || 0; });
  });

  const _v = n => n ? _fmtMoney(n) : '—';
  const _el = id => document.getElementById(id);
  const issuedCnt  = displayGroups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).taxStatus === '완료').length;
  const paidCnt    = displayGroups.filter(([gid, items]) => !_isSuperseded(gid) && _repOf(items).paid === '완료').length;
  const totalGroups = new Set(TAX_DATA.map(t => _taxGroupId(t))).size;
  if (_el('tax-cnt'))     _el('tax-cnt').innerHTML        = `${displayGroups.length}건 <span style="font-size:13px;font-weight:400;color:var(--text3);">/ 전체 ${totalGroups}건</span>`;
  if (_el('tax-cnt-sub')) _el('tax-cnt-sub').textContent = `발행 ${issuedCnt}건 · 입금완료 ${paidCnt}건`;
  if (_el('tax-supply')) _el('tax-supply').textContent = _v(totalSupply);
  if (_el('tax-vat'))    _el('tax-vat').textContent    = _v(totalVat);
  if (_el('tax-unpaid')) _el('tax-unpaid').textContent = totalUnpaid ? totalUnpaid.toLocaleString() : '—';

  // 퀵필터 카드 업데이트
  if (_el('tax-unissued-cnt'))   _el('tax-unissued-cnt').textContent   = unissuedCnt   + '건';
  if (_el('tax-unpaid-cnt'))     _el('tax-unpaid-cnt').textContent     = unpaidCnt     + '건';
  if (_el('tax-correction-cnt')) _el('tax-correction-cnt').textContent = correctionCnt + '건';
  _el('tax-card-unissued')?.classList.toggle('tax-qf-active', _taxQuickFilter === 'unissued');
  _el('tax-card-unpaid')?.classList.toggle('tax-qf-active', _taxQuickFilter === 'unpaid');
  const chipCorr = _el('tax-chip-correction');
  if (chipCorr) chipCorr.className = _taxQuickFilter === 'correction' ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';

  const listEl = document.getElementById('tax-list');
  if (!listEl) return;
  if (!displayGroups.length) {
    listEl.innerHTML = `<div class="tax-card-empty">해당 조건의 세금계산서가 없습니다.</div>`;
    const pgInfoEmpty = document.getElementById('tax-pg-info');
    if (pgInfoEmpty) pgInfoEmpty.textContent = '— / —';
    const pgBtnsEmpty = document.getElementById('tax-pg-btns');
    if (pgBtnsEmpty) pgBtnsEmpty.innerHTML = '';
    return;
  }

  // 페이지네이션 — 요약 통계(totalSupply 등)는 필터된 전체 기준, 카드 목록만 페이지 단위로 자름
  const taxTotalPages = Math.max(1, Math.ceil(displayGroups.length / TAX_PAGE_SIZE));
  if (_taxPage > taxTotalPages) _taxPage = taxTotalPages;
  const pageStart = (_taxPage - 1) * TAX_PAGE_SIZE;
  const pageGroups = displayGroups.slice(pageStart, pageStart + TAX_PAGE_SIZE);

  const pgInfo = document.getElementById('tax-pg-info');
  if (pgInfo) pgInfo.textContent = `${pageStart + 1} – ${Math.min(pageStart + TAX_PAGE_SIZE, displayGroups.length)} / ${displayGroups.length}건`;
  const pgBtns = document.getElementById('tax-pg-btns');
  if (pgBtns) {
    const PG_WIN = 10;
    const curGroup    = Math.ceil(_taxPage / PG_WIN);
    const totalGroups = Math.ceil(taxTotalPages / PG_WIN);
    const groupStart  = (curGroup - 1) * PG_WIN + 1;
    const groupEnd    = Math.min(curGroup * PG_WIN, taxTotalPages);
    let html = `<button class="pg-btn" onclick="taxPrevPageGroup()" ${curGroup===1?'disabled':''}>‹</button>`;
    for (let p = groupStart; p <= groupEnd; p++) {
      html += `<button class="pg-btn${p===_taxPage?' active':''}" onclick="taxGoPage(${p})">${p}</button>`;
    }
    html += `<button class="pg-btn" onclick="taxNextPageGroup()" ${curGroup===totalGroups?'disabled':''}>›</button>`;
    pgBtns.innerHTML = html;
  }

  const _dateDisp = v => v ? v.replace(/-/g, '.').slice(2) : '—'; // 2026-04-22 → 26.04.22

  const cards = [];
  pageGroups.forEach(([gid, items]) => {
    const mainItems = items.filter(t => !t.isRef).sort((a, b) => a.id - b.id);
    const refItems  = items.filter(t =>  t.isRef).sort((a, b) => a.id - b.id);
    const dispItems = mainItems.length ? mainItems : items.slice().sort((a, b) => a.id - b.id);
    const rep = dispItems[0];
    const isDone      = rep.taxStatus === '완료';
    const isPaid      = rep.paid === '완료';
    const isCollapsed = _taxCollapsed.has(gid);
    // 수정발행 등록 가능 여부(canCorrect) — 관리자 또는 본인 요청건이면 가능(완료 여부와 무관, canStatus와도 별개).
    const canCorrect  = !!(currentUser?.isAdmin || currentUser?.name === (rep.createdBy || rep.manager));
    // 삭제 가능 여부 — 발행완료 건은 관리자만 삭제 가능(완료 처리 후 실수로 지우면 되돌리기 부담이 커서, 2026-09-01).
    // canCorrect와 별개 변수로 둬야 삭제 제한이 수정발행 등록 버튼까지 같이 가리지 않는다.
    const canDelete   = !!(currentUser?.isAdmin || (!isDone && currentUser?.name === (rep.createdBy || rep.manager)));
    const canStatus   = ['wonjoon','yoonhee','admin'].includes(currentUser?.id);
    const canPaid     = true;
    const supplySum   = dispItems.reduce((s, t) => s + _taxRefSupplyAmt(t), 0);
    const vatSum      = dispItems.reduce((s, t) => s + (t.vatAmt    || 0), 0);
    const unpaidVal   = rep.unpaid != null ? rep.unpaid : null;
    // 수정발행 체인 — 이 그룹을 원본으로 하는 수정발행 건(자식), 이 그룹이 수정발행인 경우 원본(부모)
    // (검색/기간 필터에 안 걸리는 전체 groupMap 기준으로 조회 — groups는 현재 필터가 적용된 부분집합이라 오탐 발생 가능)
    const childCorrectionGid = _correctionOfMap.get(gid);
    const isSuperseded       = childCorrectionGid != null; // 수정발행으로 대체(취소)된 건 — 금액은 더 이상 유효하지 않음
    const isCorrection       = rep.correctionOf != null;
    const parentExists       = isCorrection && groupMap.has(rep.correctionOf);
    // backwardBadge(원본 표시) → [1,1] 번호 옆, forwardBadge(바로가기) → [1,2] 상태 줄. 서로 다른 위치라 둘 다 있어도 안 겹침.
    const backwardBadge = isCorrection
        ? (parentExists ? `<span class="tax-corr-link" onclick="event.stopPropagation();openTaxLinkedInfoModal(${rep.correctionOf})" style="cursor:pointer;font-size:10px;font-weight:600;color:#d97706;background:#fffbeb;border:1px solid #fde68a;padding:2px 7px;border-radius:10px;white-space:nowrap;">${_taxGroupLabel(rep.correctionOf)} 건의 수정발행</span>` : `<span style="font-size:10px;font-weight:600;color:var(--text3);background:var(--surface2);border:1px solid var(--border);padding:2px 7px;border-radius:10px;white-space:nowrap;">(삭제된 건)의 수정발행</span>`)
        : '';
    const forwardBadge = childCorrectionGid != null
        ? `<span class="tax-corr-link" onclick="event.stopPropagation();openTaxLinkedInfoModal(${childCorrectionGid})" style="cursor:pointer;font-size:10px;font-weight:600;color:#d97706;background:#fffbeb;border:1px solid #fde68a;padding:2px 7px;border-radius:10px;white-space:nowrap;">수정발행됨 → ${_taxGroupLabel(childCorrectionGid)} 바로가기</span>`
        : '';

    const _makeRow = (t, canDel) => {
      const camp = DATA.find(c => c.id === t.campaignId);
      const campName = t.content || (camp ? _cName(camp) : '—');
      const mgr = t.manager || '—';
      const monthShort = (t.month || '').replace(/\d+년/, '');
      const liveSupply = _taxRefSupplyAmt(t);
      return `<tr>
        <td style="padding:7px 10px 7px 10px;white-space:nowrap;">${t.issueDate||'—'}</td>
        <td style="width:150px;min-width:150px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escHtml(t.bizName||'—')}</td>
        <td style="font-weight:500;">${_escHtml(campName)}</td>
        <td style="color:var(--text2);">${_escHtml(mgr)}</td>
        <td class="td-r">${liveSupply ? liveSupply.toLocaleString() : '—'}</td>
        <td class="td-r" style="font-weight:600;">${t.vatAmt ? t.vatAmt.toLocaleString() : '—'}</td>
        <td style="color:var(--text2);">${_escHtml(t.contactEmail||'—')}</td>
        <td class="tax-memo-cell" data-memo="${_escHtml(t.memo||'')}"
          style="width:150px;min-width:150px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:${t.memo?'pointer':'default'};color:var(--text2);"
          onmouseenter="if(this.dataset.memo)showMemoBubble(this,this.dataset.memo)"
          onmouseleave="if(document.getElementById('tax-memo-bubble')?.dataset.sticky!=='1')hideMemoBubble()"
          onclick="event.stopPropagation();if(this.dataset.memo)showMemoBubbleSticky(this,this.dataset.memo)"
        >${_escHtml(t.memo||'')}</td>
        <td style="text-align:right;padding:4px 8px;">
          ${canDel ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);border-color:transparent;font-size:11px;" onclick="deleteTax(${t.id})">×</button>` : ''}
        </td>
      </tr>`;
    };

    const campRows = dispItems.map(t => _makeRow(t, canDelete)).join('');


    const sumRow = dispItems.length > 1 ? `
      <tr class="tax-camp-sum">
        <td colspan="4" style="text-align:right;color:var(--text3);font-size:11px;">합계</td>
        <td class="td-r">${supplySum.toLocaleString()}</td>
        <td class="td-r">${vatSum.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>` : '';

    const bodyHtml = isCollapsed ? '' : `
      <div class="tax-card-body">
        <table class="tax-camp-table">
          <thead>
            <tr>
              <th style="padding:6px 10px;width:80px;min-width:80px;white-space:nowrap;">발행일</th>
              <th style="width:150px;min-width:150px;max-width:150px;">매입처명</th>
              <th style="min-width:160px;">품목</th>
              <th>담당자</th>
              <th class="td-r">공급가액</th>
              <th class="td-r">부가세포함</th>
              <th style="min-width:180px;">담당자 이름/이메일</th>
              <th style="width:150px;min-width:150px;">메모</th>
              <th style="width:36px;"></th>
            </tr>
          </thead>
          <tbody>${campRows}</tbody>
          ${sumRow ? `<tfoot>${sumRow}</tfoot>` : ''}
        </table>
      </div>`;

    const datePart = `
      <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
        <span style="display:flex;align-items:center;gap:4px;">
          <span style="font-size:11px;color:var(--text3);white-space:nowrap;">요청일</span>
          <span style="font-size:12px;color:var(--text1);">${rep.reqDate||'—'}</span>
        </span>
        <span style="display:flex;align-items:center;gap:4px;">
          <span style="font-size:11px;color:var(--text3);white-space:nowrap;">입금예정</span>
          <span style="font-size:12px;color:var(--text1);">${rep.payDue||'—'}</span>
        </span>
      </div>`;

    cards.push(`
      <div class="tax-card" data-gid="${gid}"${isSuperseded ? ' style="opacity:0.55;"' : ''}>
        <div class="tax-card-head">
          <div class="tax-card-toggle" onclick="taxToggleCollapse(${gid})">${isCollapsed ? '▶' : '▼'}</div>
          <div class="tax-card-head-main" style="display:grid;grid-template-columns:170px 1px 1fr;grid-template-rows:auto auto;gap:0;">
            <!-- [1,1]: 번호 + 원본 표시(수정발행인 경우) -->
            <div style="grid-column:1;grid-row:1;padding-right:40px;padding-bottom:4px;white-space:nowrap;display:flex;align-items:center;gap:6px;">
              <span style="font-size:11px;font-weight:700;color:var(--primary);background:var(--primary-light);padding:2px 0px;border-radius:10px;white-space:nowrap;">${_taxGroupLabel(gid)}</span>
              <span style="font-size:11px;color:${rep.taxType === 'adv' ? 'var(--primary,#1a73e8)' : '#7c3aed'};background:${rep.taxType === 'adv' ? 'rgba(26,115,232,.1)' : 'rgba(124,58,237,.1)'};padding:2px 8px;border-radius:20px;font-weight:600;">${rep.taxType === 'adv' ? '광고주' : '매체'}</span>
              ${backwardBadge}
            </div>
            <!-- 세로선: 두 행 전체 -->
            <div style="grid-column:2;grid-row:1/span 2;background:black;margin:0 16px;"></div>
            <!-- [1,2]: 수정발행 바로가기·세발·입금·요청자·날짜들 (좌측 정렬) -->
            <div style="grid-column:3;grid-row:1;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--text2);padding-bottom:4px;">
              ${forwardBadge}
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11px;color:var(--text3);">세발</span>
                <span style="display:inline-flex;align-items:center;justify-content:center;width:52px;">
                  ${isDone
                    ? `<span class="stl-inv-badge done" ${canStatus ? `onclick="taxGroupToggleStatus(${gid})"` : `style="cursor:default;"`}>✓ 완료</span>`
                    : `<div class="chk" style="margin:0;${canStatus ? '' : 'opacity:0.35;cursor:not-allowed;pointer-events:none;'}" ${canStatus ? `onclick="taxGroupToggleStatus(${gid})"` : ''}></div>`}
                </span>
                <span style="font-size:11px;color:var(--text3);margin-left:4px;">입금</span>
                <span style="display:inline-flex;align-items:center;justify-content:center;min-width:52px;">
                  ${isPaid && rep.payInDate
                    ? `<span class="stl-inv-badge done" style="font-size:10px;white-space:nowrap;cursor:pointer;" onclick="taxGroupTogglePaid(${gid})">${rep.payInDate}</span>`
                    : isPaid
                    ? `<span class="stl-inv-badge done" onclick="taxGroupTogglePaid(${gid})">✓ 완료</span>`
                    : `<div class="chk" style="margin:0;" onclick="taxGroupTogglePaid(${gid})"></div>`}
                </span>
              </div>
              <span style="color:var(--border);">|</span>
              <span>요청일 <span style="color:var(--text1);">${rep.reqDate||'—'}</span></span>
              <span style="color:var(--border);">|</span>
              <span>입금예정 <span style="color:var(--text1);">${rep.payDue||'—'}</span></span>
              ${refItems.length
                ? `<button class="btn btn-ghost btn-sm" onclick="taxToggleRef('${refItems.map(t=>t.id).join(',')}')">참조 캠페인 ${refItems.length}건 ▾</button>`
                : (isDone ? `<button class="btn btn-ghost btn-sm${(rep.noteCampaignIds||[]).length ? '' : ' tax-ref-empty'}" onclick="taxOpenNoteCampModal(${gid})">참조 캠페인 ${(rep.noteCampaignIds||[]).length}건 ▾</button>` : '')}
            </div>
            <!-- [2,1]: 업체명 -->
            <div style="grid-column:1;grid-row:2;padding-right:40px;white-space:nowrap;display:flex;align-items:center;">
              <span class="tax-card-company">${_escHtml(rep.company||'(업체명 없음)')}</span>
            </div>
            <!-- [2,2]: 공급가·부가세포함·수정/삭제 -->
            <div style="grid-column:3;grid-row:2;display:flex;align-items:center;gap:10px;">
              <span style="font-size:12px;color:var(--text2);${isSuperseded ? 'text-decoration:line-through;' : ''}">공급가 <b style="color:var(--text1);">${supplySum.toLocaleString()}</b></span>
              <span style="font-size:12px;color:var(--text2);${isSuperseded ? 'text-decoration:line-through;' : ''}">부가세포함 <b style="color:var(--text1);">${vatSum.toLocaleString()}</b></span>
              ${isSuperseded ? `<span style="font-size:11px;font-weight:600;color:var(--red);">취소됨(집계 제외)</span>` : ''}
              <span style="color:var(--border);">|</span>
              ${(rep.createdBy||rep.manager) ? `<span class="tax-card-manager">요청자: ${_escHtml(rep.createdBy||rep.manager)}</span>` : ''}
              <div style="flex:1;"></div>
              ${isDone
                ? (canCorrect && childCorrectionGid == null ? `<button class="btn btn-ghost btn-sm" onclick="openTaxCorrectionReg(${gid})">수정발행 등록</button>` : '')
                : (canDelete ? `<button class="btn btn-ghost btn-sm" onclick="taxEditGroup(${gid})">수정</button>` : '')}
              ${canDelete ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="deleteGroup(${gid})">삭제</button>` : ''}
            </div>
          </div>
        </div>
        ${bodyHtml}
      </div>`);
  });

  listEl.innerHTML = cards.join('') + (_taxFullStarted ? '' : `<div style="text-align:center;font-size:12px;color:var(--text3);padding:14px 0 4px;">${_taxWindowYear()}년 1월 이전 세금계산서는 위에서 그 연도를 고르거나 검색하면 불러와요. <button class="btn btn-ghost btn-sm" onclick="_taxEnsureFull()">지금 전체 불러오기</button></div>`);
}

function taxToggleCollapse(gid) {
  if (_taxCollapsed.has(gid)) _taxCollapsed.delete(gid);
  else _taxCollapsed.add(gid);
  renderTaxList();
}

// Slack "바로가기" 링크(#taxjump/<gid>) 진입점 — 세금계산서 화면이 아닌 곳에 있거나, 화면
// 전환 직후라 TAX_DATA/카드가 아직 렌더 안 됐을 수 있어 plJumpToLog와 같은 재시도 패턴을 쓴다.
function _taxJumpToGroup(gid) {
  if (!gid) return;
  // 알림 링크 대상이 기본 범위(작년 1월~) 밖의 옛날 건이면 전체를 불러온다
  _taxEnsureLoaded().then(() => { if (!TAX_DATA.some(t => String(_taxGroupId(t)) === String(gid))) _taxEnsureFull(); });
  const onScreen = document.getElementById('screen-tax')?.classList.contains('active');
  if (!onScreen) goScreen('tax', true);
  // TAX_DATA는 _taxEnsureLoaded()가 시작한 Firestore 구독이
  // 비동기로 채운다 — Slack 링크로 앱을 콜드 오픈하면 이 함수가 실행되는 시점에 아직
  // TAX_DATA가 비어있을 수 있다. 그래서 필터/페이지 계산과 렌더링을 한 번만 하지 않고
  // 매 폴링 tick마다 TAX_DATA에서 대상을 다시 찾아서 매번 다시 맞춘다(2026-09-08, 콜드
  // 오픈 시 "해당 건을 찾을 수 없습니다" 토스트가 뜨던 원인 — 최초 1회 계산 시점에
  // TAX_DATA가 비어 있어 연도/페이지가 끝내 안 맞았음).
  let tries = 0;
  const tryScroll = () => {
    const rep = TAX_DATA.find(t => _taxGroupId(t) === gid || _taxGroupId(t) === +gid);
    if (rep) {
      // 세발/입금 퀵필터뿐 아니라 연도(기본값=올해)·월·담당자·광고주 필터까지 걸려있으면
      // 대상 카드가 리스트에서 아예 안 그려진다 — 그 건의 실제 연도로 연도 필터를 맞추고
      // 나머지(월/담당자/광고주/퀵필터)는 전부 해제한다.
      const yearMatch = (rep.month || '').match(/(\d{4})년/);
      const yearSel = document.getElementById('tax-year');
      if (yearMatch && yearSel) _setYearSel(yearSel, yearMatch[1]);   // 범위 밖 연도 건도 바로가기 되게
      const monthSel = document.getElementById('tax-month'); if (monthSel) monthSel.value = '';
      const mgrSel = document.getElementById('tax-fManager'); if (mgrSel) mgrSel.value = '';
      const compInp = document.getElementById('tax-fCompany'); if (compInp) compInp.value = '';
      _taxQuickFilter = null;
      // 리스트는 페이지 단위로 잘려서 그려지기 때문에(TAX_PAGE_SIZE), 필터를 다 풀어도
      // 대상 그룹이 다른 페이지에 있으면 카드가 DOM에 없다 — renderTaxList와 동일한
      // 필터(연도만 남음)·정렬(gid 내림차순) 기준으로 대상의 인덱스를 계산해 그 페이지로
      // 이동시킨다.
      const yearVal = yearMatch ? yearMatch[1] : '';
      const groupMap = new Map();
      TAX_DATA.forEach(t => {
        const g = _taxGroupId(t);
        if (!groupMap.has(g)) groupMap.set(g, []);
        groupMap.get(g).push(t);
      });
      const sortedGids = [...groupMap.entries()]
        .filter(([, items]) => !yearVal || (items[0].month || '').includes(yearVal + '년'))
        .map(([g]) => g)
        .sort((a, b) => b - a);
      const idx = sortedGids.findIndex(g => g === gid || g === +gid);
      if (idx >= 0) _taxPage = Math.floor(idx / TAX_PAGE_SIZE) + 1;
      renderTaxList();
    }
    if (document.querySelector(`.tax-card[data-gid="${gid}"]`)) { _taxScrollToGroup(gid); return; }
    if (tries++ < 20) setTimeout(tryScroll, 200);
    else toast('해당 건을 찾을 수 없습니다.', 'warn');
  };
  tryScroll();
}
// 원본↔수정발행 "바로가기" — 퀵필터 때문에 대상 카드가 안 보일 수 있어 필터부터 해제 후 스크롤
function _taxScrollToGroup(gid) {
  if (_taxQuickFilter !== null) { _taxQuickFilter = null; renderTaxList(); }
  requestAnimationFrame(() => {
    const el = document.querySelector(`.tax-card[data-gid="${gid}"]`);
    if (!el) { toast('해당 건을 찾을 수 없습니다.', 'warn'); return; }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.transition = 'background-color 0.3s';
    el.style.backgroundColor = 'var(--primary-light)';
    setTimeout(() => { el.style.backgroundColor = ''; }, 1500);
  });
}

// 원본↔수정발행 뱃지 클릭 시 — 리스트를 벗어나지 않고 연결된 건의 정보를 바로 확인
function openTaxLinkedInfoModal(gid) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) { toast('해당 건을 찾을 수 없습니다.', 'warn'); return; }
  const mainItems  = items.filter(t => !t.isRef).sort((a, b) => a.id - b.id);
  const dispItems  = mainItems.length ? mainItems : items.slice().sort((a, b) => a.id - b.id);
  const rep        = dispItems[0];
  const supplySum  = dispItems.reduce((s, t) => s + _taxRefSupplyAmt(t), 0);
  const vatSum     = dispItems.reduce((s, t) => s + (t.vatAmt    || 0), 0);
  const isDone     = rep.taxStatus === '완료';
  const isPaid     = rep.paid === '완료';

  const rowsHtml = dispItems.map(t => `
    <tr>
      <td style="padding:5px 8px;border:1px solid var(--border);font-size:12px;">${_escHtml(t.month || '—')}</td>
      <td style="padding:5px 8px;border:1px solid var(--border);font-size:12px;">${_escHtml(t.content || '—')}</td>
      <td style="padding:5px 8px;border:1px solid var(--border);font-size:12px;text-align:right;">${_taxRefSupplyAmt(t).toLocaleString()}</td>
    </tr>`).join('');

  const mId = 'modalTaxLinkedInfo';
  let mEl = document.getElementById(mId);
  if (!mEl) { mEl = document.createElement('div'); mEl.id = mId; mEl.className = 'modal-overlay'; document.body.appendChild(mEl); }
  mEl.style.zIndex = '200';
  mEl.innerHTML = `<div class="modal" style="width:560px;max-width:94vw;">
    <div class="modal-head">
      <span class="modal-title">${_taxGroupLabel(gid)} 발행 정보</span>
      <button class="modal-close" onclick="closeModal('${mId}')">✕</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;flex-wrap:wrap;gap:6px 20px;font-size:12px;color:var(--text2);">
        <span>업체명 <b style="color:var(--text1);">${_escHtml(rep.company || '—')}</b></span>
        <span>발행구분 <b style="color:var(--text1);">${rep.taxType === 'media' ? '매체' : '광고주'}</b></span>
        <span>담당자 <b style="color:var(--text1);">${_escHtml(rep.createdBy || rep.manager || '—')}</b></span>
        <span>요청일 <b style="color:var(--text1);">${rep.reqDate || '—'}</b></span>
        <span>발행일 <b style="color:var(--text1);">${rep.issueDate || '—'}</b></span>
        <span>세발 <b style="color:${isDone ? 'var(--green)' : 'var(--text1)'};">${isDone ? '완료' : '미완료'}</b></span>
        <span>입금 <b style="color:${isPaid ? 'var(--green)' : 'var(--text1)'};">${isPaid ? '완료' : '미완료'}</b></span>
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr>
          <th style="padding:5px 8px;border:1px solid var(--border);background:var(--surface2);font-size:11px;color:var(--text2);">집행월</th>
          <th style="padding:5px 8px;border:1px solid var(--border);background:var(--surface2);font-size:11px;color:var(--text2);">품목</th>
          <th style="padding:5px 8px;border:1px solid var(--border);background:var(--surface2);font-size:11px;color:var(--text2);">공급가액</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="text-align:right;font-size:12px;color:var(--text2);">공급가액 합계 <b style="color:var(--text1);">${supplySum.toLocaleString()}</b>원 · 부가세포함 <b style="color:var(--text1);">${vatSum.toLocaleString()}</b>원</div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal('${mId}')">닫기</button>
      <button class="btn btn-primary" onclick="closeModal('${mId}');_taxScrollToGroup(${gid})">카드로 이동</button>
    </div>
  </div>`;
  openModal(mId);
}

// ── 삭제 ──
async function deleteTax(id) {
  const t = TAX_DATA.find(x => x.id === id);
  if (!t) return;
  // 이 항목이 그룹의 마지막 남은 항목인데, 그 그룹을 원본으로 하는 수정발행 요청이 있으면 삭제 불가
  // (그룹 자체가 사라지면 수정발행 건의 원본 연결이 끊어지므로)
  const gid = _taxGroupId(t);
  const groupRowCount = TAX_DATA.filter(x => _taxGroupId(x) === gid).length;
  const hasDependents  = TAX_DATA.some(x => x.correctionOf === gid);
  if (hasDependents && groupRowCount <= 1) {
    alert(`${_taxGroupLabel(gid)} 건을 원본으로 하는 수정발행 요청이 있어, 이 그룹의 마지막 남은 항목은 삭제할 수 없습니다.`);
    return;
  }
  if (!confirm(`${_taxGroupLabel(gid)} 항목을 삭제하시겠습니까?`)) return;
  const { campaignId, taxType } = t;
  const idx = TAX_DATA.findIndex(x => x.id === id);
  if (idx !== -1) TAX_DATA.splice(idx, 1);
  await _fbSaveTaxDeleteLog(t);
  await _fbDeleteTax(id);
  // 캠페인 요청 플래그 리셋 (삭제 후 같은 타입 항목이 없으면)
  if (campaignId && taxType) {
    const stillExists = TAX_DATA.some(x => x.campaignId === campaignId && x.taxType === taxType);
    if (!stillExists) {
      const c = DATA.find(x => x.id === campaignId);
      if (c) {
        if (taxType === 'adv')   c.taxAdvReq   = false;
        if (taxType === 'media') c.taxMediaReq = false;
        _fbSaveCampaign(c);
      }
    }
  }
  renderTaxList();
}

async function deleteGroup(gid) {
  // 이 건을 원본으로 하는 수정발행 요청이 있으면 삭제 불가 (연결이 끊어지는 것 방지)
  const dependentGids = new Set(
    TAX_DATA.filter(t => t.correctionOf === gid).map(t => _taxGroupId(t))
  );
  if (dependentGids.size > 0) {
    alert(`${_taxGroupLabel(gid)} 건을 원본으로 하는 수정발행 요청이 있어 삭제할 수 없습니다. (연결된 수정발행: ${dependentGids.size}건)`);
    return;
  }
  if (!confirm(`${_taxGroupLabel(gid)} 발행요청 전체를 삭제하시겠습니까?`)) return;
  const toDelete = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  toDelete.forEach(t => {
    const idx = TAX_DATA.findIndex(x => x.id === t.id);
    if (idx !== -1) TAX_DATA.splice(idx, 1);
  });
  await Promise.all(toDelete.map(t => _fbSaveTaxDeleteLog(t)));
  await Promise.all(toDelete.map(t => _fbDeleteTax(t.id)));
  // 각 캠페인 요청 플래그 리셋
  toDelete.forEach(t => {
    if (!t.campaignId || !t.taxType) return;
    const stillExists = TAX_DATA.some(x => x.campaignId === t.campaignId && x.taxType === t.taxType);
    if (!stillExists) {
      const c = DATA.find(x => x.id === t.campaignId);
      if (c) {
        if (t.taxType === 'adv')   c.taxAdvReq   = false;
        if (t.taxType === 'media') c.taxMediaReq = false;
        _fbSaveCampaign(c);
      }
    }
  });
  renderTaxList();
}

async function taxPurgeAll() {
  if (!currentUser?.isAdmin) { toast('관리자만 사용할 수 있습니다.', 'warn'); return; }
  const cnt = TAX_DATA.length;
  if (!cnt) { toast('삭제할 항목이 없습니다.', 'warn'); return; }
  if (!confirm(`세금계산서 요청 전체 ${cnt}건을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) return;

  // 캠페인 플래그 초기화
  const affectedCids = [...new Set(TAX_DATA.map(t => t.campaignId).filter(Boolean))];
  affectedCids.forEach(cid => {
    const c = DATA.find(x => x.id === cid);
    if (c) {
      c.taxAdvReq   = false;
      c.taxMediaReq = false;
      _fbSaveCampaign(c);
    }
  });

  // Firebase 일괄 삭제
  await Promise.all(TAX_DATA.map(t => _fbSaveTaxDeleteLog(t)));
  await Promise.all(TAX_DATA.map(t => _fbDeleteTax(t.id)));
  TAX_DATA.length = 0;
  renderTaxList();
  toast('✓ 전체 삭제 완료', 'ok');
}

// ── 그룹 단위 토글/저장 ──
async function taxGroupToggleStatus(gid) {
  if (!['wonjoon','yoonhee','admin'].includes(currentUser?.id)) { toast('세발 처리 권한이 없습니다.', 'err'); return; }
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  const isDone = items[0].taxStatus === '완료';
  if (!confirm(isDone ? '완료를 취소하시겠습니까?' : '완료 처리하시겠습니까?')) return;
  const newStatus = isDone ? '' : '완료';
  for (const t of items) {
    t.taxStatus = newStatus;
    await _fbSaveTax(t);
    // 정산 탭 invoiceOut 동기화 (광고주 타입만)
    if (t.campaignId && (t.taxType === 'adv' || !t.taxType)) {
      const c = DATA.find(d => d.id === t.campaignId);
      if (c && !!c.invoiceOut !== !isDone) {
        const prevOut = c.invoiceOut;
        c.invoiceOut = !isDone;
        _log(t.campaignId, 'check', 'invoiceOut', prevOut ? '발행' : '미발행', c.invoiceOut ? '발행' : '미발행');
        _fbSaveCampaign(c);
        _stlCellUpdate(t.campaignId, 'invoiceOut');
      }
    }
  }
  // 완료/취소 시 담당자에게 알림
  const rep1 = items[0];
  const toUser1 = USERS.find(u => u.name === (rep1.createdBy || rep1.manager));
  if (toUser1 && toUser1.id !== currentUser?.id) {
    const type = isDone ? 'tax_issue_cancel' : 'tax_issue';
    const body = _notifBody(type, rep1.company || '', '', undefined, gid);
    _fbSaveNotification(toUser1.id, type, body, { gid });
  }
  renderTaxList();
}

function taxGroupTogglePaid(gid) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  const isPaid = items[0].paid === '완료';
  if (isPaid) {
    if (!confirm('입금 완료를 취소하시겠습니까?')) return;
    _applyTaxPaid(gid, false, null);
  } else {
    openPayInDateModal({ type: 'tax', gid });
  }
}

async function taxGroupSaveField(gid, field, value) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  for (const t of items) {
    t[field] = value;
    await _fbSaveTax(t);
  }
}

function taxGroupInlineEdit(el, gid, field) {
  if (el.querySelector('input')) return;
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  const rep = items[0];
  const curVal = field === 'unpaid'
    ? (rep.unpaid != null ? rep.unpaid : 0)
    : (rep[field] || '');
  const isNum = field === 'unpaid';
  el.innerHTML = `<input type="${isNum?'number':'text'}" class="form-input"
    style="font-size:12px;padding:3px 6px;width:${isNum?'90px':'140px'};"
    value="${String(curVal).replace(/"/g,'&quot;')}">`;
  const inp = el.querySelector('input');
  inp.focus(); inp.select();
  let saved = false;
  const save = async () => {
    if (saved) return; saved = true;
    const newVal = isNum ? (parseFloat(inp.value) || 0) : inp.value.trim();
    await taxGroupSaveField(gid, field, newVal);
    renderTaxList();
  };
  inp.addEventListener('blur', save);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    if (e.key === 'Escape') { saved = true; renderTaxList(); }
  });
}

async function taxSaveField(id, field, value) {
  const t = TAX_DATA.find(x => x.id === id);
  if (!t) return;
  t[field] = value;
  await _fbSaveTax(t);
}

function taxInlineEdit(td, id, field) {
  if (td.querySelector('input')) return;
  const t = TAX_DATA.find(x => x.id === id);
  if (!t) return;
  const curVal = t[field] || '';
  td.innerHTML = `<input type="text" class="form-input"
    style="font-size:12px;padding:3px 6px;width:100%;min-width:180px;"
    value="${String(curVal).replace(/"/g,'&quot;')}">`;
  const inp = td.querySelector('input');
  inp.focus(); inp.select();
  let saved = false;
  const save = async () => {
    if (saved) return; saved = true;
    const tObj = TAX_DATA.find(x => x.id === id);
    if (tObj) { tObj[field] = inp.value.trim(); await _fbSaveTax(tObj); }
    renderTaxList();
  };
  inp.addEventListener('blur', save);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    if (e.key === 'Escape') { saved = true; renderTaxList(); }
  });
}

// ── 수동 등록 — 캠페인 연결 콤보 (다중) ──
function _taxRegRenderChips() {
  const wrap = document.getElementById('tax-r-camp-chips');
  if (!wrap) return;
  if (!_taxRegLinkedCamps.length) { wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
  const taxType = document.getElementById('tax-r-taxType')?.value || 'adv';
  const rows = _taxRegLinkedCamps.map(cid => {
    const c = DATA.find(x => x.id === cid);
    if (!c) return '';
    const stl = _stlAmt(c);
    const supply = taxType === 'media' ? (stl.buyAmt || 0) : (stl.amt || 0);
    return `<tr>
      <td style="font-size:12px;color:var(--text2);padding:5px 6px;">${_taxMonthLabel(c)}</td>
      <td style="font-size:12px;color:var(--text2);padding:5px 6px;">${_escHtml(c.product||'—')}</td>
      <td style="font-size:12px;font-weight:600;padding:5px 6px;">${_escHtml(_cName(c))}</td>
      <td style="font-size:12px;padding:5px 6px;text-align:right;color:var(--text2);">${supply ? _fmtMoney(supply) : '—'}</td>
      <td style="font-size:12px;padding:5px 6px;color:var(--text2);">${_escHtml(c.ops||'—')}</td>
      <td style="padding:5px 4px;text-align:center;"><button type="button" style="background:none;border:none;cursor:pointer;color:var(--red);font-size:14px;line-height:1;padding:0 4px;" onmousedown="taxRegCampRemove('${cid}')">×</button></td>
    </tr>`;
  }).join('');
  wrap.style.display = 'block';
  wrap.innerHTML = `
    <table style="width:100%;border-collapse:collapse;border:1px solid var(--border);border-radius:6px;overflow:hidden;">
      <thead>
        <tr style="background:var(--surface2);">
          <th style="font-size:11px;font-weight:500;color:var(--text3);padding:5px 6px;text-align:left;width:80px;">집행월</th>
          <th style="font-size:11px;font-weight:500;color:var(--text3);padding:5px 6px;text-align:left;">상품</th>
          <th style="font-size:11px;font-weight:500;color:var(--text3);padding:5px 6px;text-align:left;">캠페인명</th>
          <th style="font-size:11px;font-weight:500;color:var(--text3);padding:5px 6px;text-align:right;width:100px;">공급가액</th>
          <th style="font-size:11px;font-weight:500;color:var(--text3);padding:5px 6px;text-align:left;">담당자</th>
          <th style="width:28px;"></th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}
function taxRegCampRender() {
  const q    = (document.getElementById('tax-r-camp-text')?.value || '').trim().toLowerCase();
  const list = document.getElementById('tax-r-camp-list');
  if (!list) return;
  delete _comboNavIdx['tax-r-camp-list'];
  const hits = DATA.filter(c => {
    if (_taxRegLinkedCamps.includes(c.id)) return false;
    const name = (_cName(c) || '').toLowerCase();
    const sel  = (c.seller || c.adv || '').toLowerCase();
    const id   = (c.id || '').toLowerCase();
    return !q || name.includes(q) || sel.includes(q) || id.includes(q);
  }).slice(0, 30);
  if (!hits.length) { list.style.display = 'none'; return; }
  list.innerHTML = hits.map(c => {
    const dateStr = (c.date || '').slice(0, 7);
    return `<div class="combo-item" onmousedown="taxRegCampSelect('${c.id}')">
      <span style="font-weight:600;">${_escHtml(_cName(c))}</span>
      <span style="color:var(--text3);font-size:11px;margin-left:6px;">${_escHtml(c.id||'')} · ${_escHtml(c.product||'')} · ${dateStr} · ${_escHtml(c.seller||c.adv||'')}</span>
    </div>`;
  }).join('');
  list.style.display = 'block';
}
function taxRegCampClose() {
  const list = document.getElementById('tax-r-camp-list');
  if (list) list.style.display = 'none';
}
function taxRegCampSelect(cid) {
  const c = DATA.find(x => x.id === cid);
  if (!c) return;
  if (_taxRegLinkedCamps.includes(cid)) { taxRegCampClose(); return; }
  const isFirst = _taxRegLinkedCamps.length === 0;
  _taxRegLinkedCamps.push(cid);
  _taxRegRenderChips();
  document.getElementById('tax-r-camp-text').value = '';
  taxRegCampClose();

  if (isFirst) {
    // 첫 번째 캠페인만 업체명·담당자·행 자동채움
    const taxType = document.getElementById('tax-r-taxType')?.value || 'adv';
    const mediaRec = taxType === 'media' ? MEDIA_DATA.find(x => x.company === c.media) : null;
    const company  = taxType === 'media' ? (c.media || '') : (c.seller || c.adv || '');
    const bizName  = taxType === 'media' ? (mediaRec?.invoiceTo || c.media || '') : (c.seller || c.adv || '');
    const companyEl = document.getElementById('tax-r-company');
    const bizNameEl = document.getElementById('tax-r-bizName');
    if (companyEl && !companyEl.value) companyEl.value = company;
    if (bizNameEl && !bizNameEl.value) bizNameEl.value = bizName;
    const mgr = document.getElementById('tax-r-manager');
    if (mgr && !mgr.value && c.ops) mgr.value = c.ops;
    const firstRow = document.querySelector('#tax-r-rows .tax-r-row');
    if (firstRow) {
      const dateParts = (c.date || '').split('-');
      const yearSel = firstRow.querySelector('.tax-r-row-year');
      const monSel  = firstRow.querySelector('.tax-r-row-mon');
      if (yearSel && dateParts[0] && !yearSel.value) yearSel.value = dateParts[0];
      if (monSel  && dateParts[1])                   monSel.value  = parseInt(dateParts[1]);
      const contentEl = firstRow.querySelector('.tax-r-row-content');
      if (contentEl && !contentEl.value) contentEl.value = _taxContentAuto(c);
    }
  }
  _taxRegSyncLinkedSupply();
}
function taxRegCampRemove(cid) {
  _taxRegLinkedCamps = _taxRegLinkedCamps.filter(x => x !== cid);
  _taxRegRenderChips();
  _taxRegSyncLinkedSupply();
}
// 공급가액을 사용자가 직접 입력하면 data-manual 표시 — 이후 캠페인 연결/해제 시 자동 합계로 덮어쓰지 않는다.
// 칸을 비우면 표시를 풀어 다시 자동 채움 대상이 된다. 수정 모드에서 저장된 금액으로 채워진 행도 처음부터
// manual로 본다(이미 확정한 요청 금액이라)(2026-10-02, 사용자 요청).
function _taxRegSupplyInput(el) {
  if (el.value === '') delete el.dataset.manual;
  else el.dataset.manual = '1';
  taxManualCalcTotal();
}
// 연결된 캠페인이 여러 건이면 첫 행의 공급가액을 그 캠페인들의 합계로 채움(직접 입력한 값이 있으면 그대로 둠)
function _taxRegSyncLinkedSupply() {
  if (!_taxRegLinkedCamps.length) return;
  const taxType = document.getElementById('tax-r-taxType')?.value || 'adv';
  const total = _taxRegLinkedCamps.reduce((s, cid) => {
    const c = DATA.find(x => x.id === cid);
    if (!c) return s;
    const stl = _stlAmt(c);
    return s + (taxType === 'media' ? (stl.buyAmt || 0) : (stl.amt || 0));
  }, 0);
  const supplyEl = document.querySelector('#tax-r-rows .tax-r-row .tax-r-row-supply');
  if (supplyEl && total > 0 && supplyEl.dataset.manual !== '1') { supplyEl.value = total; taxManualCalcTotal(); }
}

// 발행구분(광고주/매체)에 따라 업체명·법인상호명 라벨의 의미가 달라져서(예: "매입처명"은 매체용에만 맞는 표현)
// 헷갈리지 않도록 선택값에 맞춰 라벨을 바꿔준다.
function _taxTypeLabelSync() {
  const isAdv = (document.getElementById('tax-r-taxType')?.value || 'adv') === 'adv';
  const companyLbl = document.getElementById('tax-r-company-label');
  if (companyLbl) companyLbl.textContent = isAdv ? '광고주명' : '매체사명';
  const bizNameLbl = document.getElementById('tax-r-bizName-label');
  if (bizNameLbl) bizNameLbl.textContent = isAdv ? '법인 상호명(세금계산서 등록명)' : '법인 상호명(매입처명)';
}

// ── 수동 등록/수정 모달 ──
function openTaxReg(gid) {
  const now = new Date();
  const isNew = gid === null;
  document.getElementById('tax-edit-gid').value   = gid != null ? gid : '';
  document.getElementById('tax-r-correction-of').value = '';
  const campLinkSection = document.getElementById('tax-r-camp-link-section');
  if (campLinkSection) campLinkSection.style.display = '';
  document.getElementById('tax-r-reqDate').value  = isNew ? _dateKey(now) : ''; // 로컬 날짜 — toISOString은 오전 9시 전엔 전날이 됨
  document.getElementById('tax-r-company').value  = '';
  document.getElementById('tax-r-bizName').value  = '';
  document.getElementById('tax-r-taxType').value  = 'adv';
  document.getElementById('tax-r-taxType').disabled = false;
  _taxTypeLabelSync();
  // 신규 요청은 발행일자 기본값을 오늘 기준 전월 말일로(2026-10-02, 사용자 요청 — 수동 모달은 캠페인을
  // 고르기 전이라 캠페인 월을 알 수 없어서 일괄 생성 화면의 "캠페인 월 말일" 대신 전월 말일 고정).
  document.getElementById('tax-r-issueDate').value = isNew ? _taxMonthEndStr(now.getFullYear(), now.getMonth()) : '';
  document.getElementById('tax-r-payDue').value   = '';
  document.getElementById('tax-r-payin-date').value = '';
  document.getElementById('tax-r-rows').innerHTML = '';
  document.getElementById('tax-r-camp-text').value = '';
  _taxRegLinkedCamps = [];
  _taxRegRenderChips();
  const paidChk   = document.getElementById('tax-r-paid');
  const paidLabel = document.getElementById('tax-r-paid-label');
  const payDueWrap = document.getElementById('tax-r-paydue-wrap');
  const payDueInput = document.getElementById('tax-r-payDue');
  if (paidChk)   { paidChk.checked = false; }
  if (paidLabel) { paidLabel.textContent = '입금완료'; }
  if (payDueWrap)  payDueWrap.style.opacity = '';
  if (payDueInput) payDueInput.disabled = false;
  const mgr = document.getElementById('tax-r-manager');
  if (mgr) mgr.value = '';
  document.getElementById('taxRegTitle').textContent = isNew ? '세금계산서 등록' : '세금계산서 수정';
  if (isNew) {
    if (mgr && currentUser) mgr.value = currentUser.name;
    taxManualAddRow();
  } else {
    const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
    if (!items.length) return;
    const rep = items[0];
    document.getElementById('tax-r-reqDate').value   = rep.reqDate   || '';
    document.getElementById('tax-r-company').value   = rep.company   || '';
    document.getElementById('tax-r-bizName').value   = rep.bizName   || '';
    document.getElementById('tax-r-taxType').value   = rep.taxType   || 'adv';
    _taxTypeLabelSync();
    document.getElementById('tax-r-issueDate').value = rep.issueDate || '';
    if (rep.paid === '완료') {
      paidChk.checked = true;
      paidLabel.textContent = '입금완료' + (rep.payInDate ? ' ' + rep.payInDate : '');
      document.getElementById('tax-r-payin-date').value = rep.payInDate || '';
      if (payDueWrap)  payDueWrap.style.opacity = '0.4';
      if (payDueInput) payDueInput.disabled = true;
    } else {
      document.getElementById('tax-r-payDue').value = rep.payDue || '';
    }
    if (mgr) mgr.value = rep.manager || '';
    // 연결 캠페인 복원 (참조 항목 기준 — 여러 개 지원)
    _taxRegLinkedCamps = [...new Set(items.filter(t => t.isRef && t.campaignId).map(t => t.campaignId))];
    _taxRegRenderChips();
    items.filter(t => !t.isRef).sort((a, b) => a.id - b.id).forEach(t => taxManualAddRow(t));
  }
  // 이전 세션에서 부가세포함을 직접 고쳤던 흔적(dataset.manual)이 새로 여는 폼에 남아있으면
  // 자동계산이 영영 안 먹히니, 폼을 새로 열 때마다 초기화한다.
  const vatEl = document.getElementById('tax-r-vat-total');
  if (vatEl) delete vatEl.dataset.manual;
  taxManualCalcTotal();
  openModal('modalTaxReg');
}

// 수정발행 등록 — 완료된 그룹(originGid)을 원본으로 하는 새 그룹을 만드는 흐름 진입점.
// 원본은 절대 수정하지 않음 (필드 프리필만 하고, 저장 시 완전히 새 groupId로 저장됨).
// 금액은 최종금액을 그대로 입력 — 원본 품목을 그대로 불러와서 고칠 부분만 수정하면 된다
// (2026-09-22, 사용자 요청 — 예전엔 빈 표로 시작해서 품목을 매번 다시 입력해야 했음).
function openTaxCorrectionReg(originGid) {
  if (!_taxCanCorrectGroup(originGid)) { toast('수정발행 등록 권한이 없습니다.', 'err'); return; }
  const originItems = TAX_DATA.filter(t => _taxGroupId(t) === originGid);
  if (!originItems.length) return;
  const originRep  = originItems[0];

  openTaxReg(null); // 기본 폼 초기화 재사용
  // 기본 폼이 넣어준 빈 행 대신, 원본의 실제 품목행(참조항목 제외)을 그대로 불러온다.
  document.getElementById('tax-r-rows').innerHTML = '';
  originItems.filter(t => !t.isRef).sort((a, b) => a.id - b.id).forEach(t => taxManualAddRow(t));
  taxManualCalcTotal();
  document.getElementById('tax-r-correction-of').value = originGid;
  document.getElementById('tax-r-company').value = originRep.company || '';
  document.getElementById('tax-r-bizName').value = originRep.bizName || '';
  document.getElementById('tax-r-taxType').value = originRep.taxType || 'adv';
  document.getElementById('tax-r-taxType').disabled = true; // 발행구분은 원본과 항상 동일해야 하므로 잠금
  _taxTypeLabelSync();
  const mgr = document.getElementById('tax-r-manager');
  if (mgr) mgr.value = originRep.manager || '';

  const campLinkSection = document.getElementById('tax-r-camp-link-section');
  if (campLinkSection) campLinkSection.style.display = 'none';

  document.getElementById('taxRegTitle').textContent = '수정발행 등록';
  openModal('modalTaxReg');
}

function taxManualAddRow(rowData) {
  const tbody = document.getElementById('tax-r-rows');
  if (!tbody) return;
  const now = new Date();
  const year = rowData?.year || (rowData?.month ? parseInt((rowData.month.match(/(\d{4})년/) || [])[1]) : now.getFullYear());
  const mon  = rowData?.mon  || (rowData?.month ? parseInt((rowData.month.match(/(\d+)월/)   || [])[1]) : now.getMonth() + 1);
  const curY = now.getFullYear();
  const yearOpts = _yearOptRange([year]).map(y =>   // 연도 공통 규칙 + 이 행의 연도
    `<option value="${y}" ${y === year ? 'selected' : ''}>${y}년</option>`).join('');
  const monOpts = Array.from({length: 12}, (_, i) => {
    const m = i + 1;
    return `<option value="${m}" ${m === mon ? 'selected' : ''}>${m}월</option>`;
  }).join('');
  const tr = document.createElement('tr');
  tr.className = 'tax-r-row';
  if (rowData?.id) tr.dataset.tid = rowData.id;
  tr.innerHTML = `
    <td style="padding:4px 4px;">
      <div style="display:flex;gap:3px;">
        <select class="form-sel tax-r-row-year" style="width:68px;font-size:12px;padding:3px 4px;">${yearOpts}</select>
        <select class="form-sel tax-r-row-mon"  style="width:54px;font-size:12px;padding:3px 4px;">${monOpts}</select>
      </div>
    </td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-r-row-content" placeholder="품목" value="${_escHtml(rowData?.content || '')}" style="font-size:12px;padding:3px 6px;width:100%;"></td>
    <td style="padding:4px 4px;"><input type="number" class="form-input tax-r-row-supply" value="${rowData?.supplyAmt || ''}"${rowData?.supplyAmt ? ' data-manual="1"' : ''} oninput="_taxRegSupplyInput(this)" style="font-size:12px;padding:3px 6px;text-align:right;width:100%;"></td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-r-row-email" placeholder="이름, email@domain.com" value="${_escHtml(rowData?.contactEmail || '')}" style="font-size:12px;padding:3px 6px;width:100%;min-width:160px;"></td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-r-row-memo" placeholder="메모" value="${_escHtml(rowData?.memo || '')}" style="font-size:12px;padding:3px 6px;width:100%;"></td>
    <td style="padding:4px 2px;text-align:center;"><button class="btn btn-ghost btn-sm" style="color:var(--red);border:none;font-size:14px;padding:2px 6px;line-height:1;" onclick="taxManualRemoveRow(this)">×</button></td>`;
  tbody.appendChild(tr);
  taxManualCalcTotal();
}

function taxManualRemoveRow(btn) {
  btn.closest('.tax-r-row')?.remove();
  taxManualCalcTotal();
}

function taxManualCalcTotal() {
  let total = 0;
  document.querySelectorAll('#tax-r-rows .tax-r-row').forEach(tr => {
    total += parseFloat(tr.querySelector('.tax-r-row-supply')?.value) || 0;
  });
  const supplyEl = document.getElementById('tax-r-supply-total');
  const vatEl    = document.getElementById('tax-r-vat-total');
  if (supplyEl) supplyEl.textContent = total.toLocaleString();
  // 부가세포함 합계를 사용자가 직접 고친 적이 있으면(oninput으로 dataset.manual='1' 표시)
  // 항목을 더 추가·수정해도 자동계산으로 덮어쓰지 않는다 — 안 그러면 직접 입력한 값이
  // 저장 직전에 조용히 자동계산값으로 되돌아가버렸다(2026-09-22, 사용자 리포트 — 수정발행
  // 시 입력한 부가세포함 금액이 DB에 저장 안 되고 자동계산값이 저장되던 문제).
  if (vatEl && vatEl.dataset.manual !== '1') vatEl.value = _taxVatAmt(total).toLocaleString();
}

function taxManualPaidChange(chk) {
  if (chk.checked) {
    openPayInDateModal({ type: 'taxmanual' });
  } else {
    const label = document.getElementById('tax-r-paid-label');
    if (label) label.textContent = '입금완료';
    const hidden = document.getElementById('tax-r-payin-date');
    if (hidden) hidden.value = '';
    const wrap = document.getElementById('tax-r-paydue-wrap');
    if (wrap) wrap.style.opacity = '';
    const payDue = document.getElementById('tax-r-payDue');
    if (payDue) { payDue.disabled = false; payDue.value = ''; }
  }
}

async function saveTaxReg() {
  const _saveBtn = document.querySelector('#modalTaxReg .modal-foot .btn-primary');
  const _v = id => (document.getElementById(id)?.value || '').trim();
  const reqDate   = _v('tax-r-reqDate');
  const company   = _v('tax-r-company');
  const bizName   = _v('tax-r-bizName');
  const taxType   = _v('tax-r-taxType') || 'adv';
  const issueDate = _v('tax-r-issueDate');
  const payDue    = _v('tax-r-payDue');
  const manager   = _v('tax-r-manager');
  const paidChk   = document.getElementById('tax-r-paid')?.checked || false;
  const payInDate = _v('tax-r-payin-date') || null;
  const editGid   = parseInt(_v('tax-edit-gid')) || null;
  const correctionOf = parseInt(_v('tax-r-correction-of')) || null;
  const isNew     = !editGid;
  if (!company) { alert('업체명을 입력해주세요.'); return; }
  if (!issueDate) { alert('발행일자를 입력해주세요.'); return; }
  const rows = [...document.querySelectorAll('#tax-r-rows .tax-r-row')];
  if (!rows.length) { alert('항목을 하나 이상 입력해주세요.'); return; }
  // 완료된 그룹은 일반 수정 경로로 절대 들어오면 안 됨 (수정발행 등록으로만 처리) — 방어적 가드
  if (!isNew && !correctionOf) {
    const targetGroup = TAX_DATA.filter(t => _taxGroupId(t) === editGid);
    if (targetGroup.length && targetGroup[0].taxStatus === '완료') {
      alert('완료된 세금계산서는 직접 수정할 수 없습니다. "수정발행 등록"을 이용해주세요.');
      return;
    }
  }
  // 수정발행 등록 — 저장 전 최종 확인 (잘못된 원본 선택/금액 실수 방지)
  if (correctionOf) {
    if (!_taxCanCorrectGroup(correctionOf)) { toast('수정발행 등록 권한이 없습니다.', 'err'); return; }
    const originItemsChk = TAX_DATA.filter(t => _taxGroupId(t) === correctionOf);
    if (!originItemsChk.length) { alert('원본 발행 건을 찾을 수 없습니다. 다시 시도해주세요.'); return; }
    const originMainChk  = originItemsChk.filter(t => !t.isRef);
    const originDispChk  = originMainChk.length ? originMainChk : originItemsChk;
    const originAmtChk   = originDispChk.reduce((s, t) => s + (t.supplyAmt || 0), 0);
    // 입력값은 차액이 아니라 최종금액 — 기존건은 취소(대체)되고 이 금액이 이 건의 새 확정금액이 됨
    const finalAmtChk    = rows.reduce((s, tr) => s + (parseFloat(tr.querySelector('.tax-r-row-supply')?.value) || 0), 0);
    const ok = confirm(
      `원본 ${_taxGroupLabel(correctionOf)} ${originItemsChk[0].company || ''} 건(${originAmtChk.toLocaleString()}원)을 취소하고,\n` +
      `최종금액 ${finalAmtChk.toLocaleString()}원으로 재발행하시겠습니까?`
    );
    if (!ok) return;
  }
  if (!_fbIdGuard(['taxInvoices'])) return; // 등록·수정 모두 새 번호를 만들므로, 캐시만 받은 직후엔 번호 겹침 방지
  if (_saveBtn) { _saveBtn.disabled = true; _saveBtn.textContent = '저장 중…'; }
  try {
  const groupId   = isNew ? _taxNextGroupId() : editGid;
  const createdBy = isNew ? (currentUser?.name || '') :
    (TAX_DATA.find(t => _taxGroupId(t) === editGid)?.createdBy || currentUser?.name || '');
  const existingForEdit = isNew ? [] : TAX_DATA.filter(t => _taxGroupId(t) === editGid);
  // 대표 taxStatus는 적재순서 첫 행(참조행일 수 있음)이 아니라 메인 항목(isRef 아님) 기준으로 읽는다
  // — 참조행 taxStatus가 빈값이면 편집 저장 시 완료 상태가 풀려버리던 문제 방지(2026-11-02).
  const _editRep = existingForEdit.filter(t => !t.isRef).sort((a, b) => a.id - b.id)[0] || existingForEdit[0];
  const taxStatus       = isNew ? '' : (_editRep?.taxStatus || '');
  const oldLinkedCids = !isNew ? [...new Set(existingForEdit.filter(t => t.campaignId).map(t => t.campaignId))] : [];
  let nextId = _taxNextId();
  const saved = [];
  for (const tr of rows) {
    const y = tr.querySelector('.tax-r-row-year')?.value || '';
    const m = tr.querySelector('.tax-r-row-mon')?.value  || '';
    const month   = (y && m) ? `${y}년${parseInt(m)}월` : '';
    const content = (tr.querySelector('.tax-r-row-content')?.value || '').trim();
    const supply  = parseFloat(tr.querySelector('.tax-r-row-supply')?.value) || 0;
    const email   = (tr.querySelector('.tax-r-row-email')?.value || '').trim();
    const memo    = (tr.querySelector('.tax-r-row-memo')?.value  || '').trim();
    saved.push({
      id: nextId++, groupId, campaignId: _taxRegLinkedCamps[0] || null, createdBy, taxType, manager, month,
      reqDate, issueDate, taxStatus, correctionOf,
      payDue:    paidChk ? '' : payDue,
      paid:      paidChk ? '완료' : null,
      payInDate: paidChk ? payInDate : null,
      unpaid:    paidChk ? 0 : null,
      company, bizName, content,
      supplyAmt: supply, vatAmt: _taxVatAmt(supply),
      contactEmail: email, memo,
    });
  }
  // 부가세포함 합계 칸을 사용자가 직접 고쳤으면, 자동계산 합계와의 차액을 마지막 행에 얹어서
  // 실제 저장되는 vatAmt 합계가 화면에 입력한 숫자와 정확히 일치하게 맞춘다(2026-09-01).
  {
    const vatTotalInput = parseFloat((document.getElementById('tax-r-vat-total')?.value || '').toString().replace(/,/g, '')) || 0;
    if (saved.length && vatTotalInput > 0) {
      const naturalVatSum = saved.reduce((s, t) => s + t.vatAmt, 0);
      const diff = vatTotalInput - naturalVatSum;
      if (diff !== 0) saved[saved.length - 1].vatAmt += diff;
    }
  }
  // 연결된 캠페인: 참조 항목(isRef) 생성 + 이중발행 방지 플래그 (다중 지원)
  // (수정발행 등록 모드에서는 _taxRegLinkedCamps가 항상 비어있어 이 루프가 실행되지 않음 — 캠페인 재연결 안 함)
  const refItems = [];
  for (const linkedCid of _taxRegLinkedCamps) {
    const lc = DATA.find(x => x.id === linkedCid);
    if (!lc) continue;
    const stl    = _stlAmt(lc);
    const refAmt = taxType === 'media' ? (stl.buyAmt || 0) : (stl.amt || 0);
    refItems.push({ lc, refItem: {
      id: nextId++, groupId, campaignId: linkedCid, isRef: true,
      createdBy, taxType, manager, month: _taxMonthLabel(lc),
      reqDate, issueDate, taxStatus, correctionOf,
      payDue: paidChk ? '' : payDue,
      paid: paidChk ? '완료' : null,
      payInDate: paidChk ? payInDate : null,
      unpaid: paidChk ? 0 : null,
      company, bizName, content: _taxContentAuto(lc),
      supplyAmt: refAmt, vatAmt: _taxVatAmt(refAmt),
      contactEmail: '', memo: ''
    }});
  }
  // ① 새 레코드 Firebase 저장 먼저 — 성공해야만 기존 것 삭제
  await Promise.all([
    ...saved.map(t => _fbSaveTax(t)),
    ...refItems.map(({ refItem }) => _fbSaveTax(refItem)),
  ]);
  // ② 저장 성공 후 기존 레코드 삭제 + 연결 해제된 캠페인 플래그 리셋
  if (!isNew) {
    existingForEdit.forEach(t => _fbSaveTaxDeleteLog(t, '수정'));
    await Promise.all(existingForEdit.map(t => _fbDeleteTax(t.id)));
    oldLinkedCids.forEach(cid => {
      if (_taxRegLinkedCamps.includes(cid)) return;
      const c = DATA.find(x => x.id === cid);
      if (!c) return;
      if (taxType === 'adv')   c.taxAdvReq   = false;
      if (taxType === 'media') c.taxMediaReq = false;
      _fbSaveCampaign(c);
    });
  }
  // TAX_DATA는 onSnapshot이 자동으로 갱신 — 수동 push 제거 (중복 방지)
  refItems.forEach(({ lc }) => {
    if (taxType === 'adv')   lc.taxAdvReq   = true;
    if (taxType === 'media') lc.taxMediaReq = true;
    _fbSaveCampaign(lc);
  });
  if (isNew && currentUser?.id !== 'wonjoon') {
    const body = _notifBody('tax_new', company, '', saved.length, groupId);
    _fbSaveNotification('wonjoon', 'tax_new', body, { gid: groupId, actorName: currentUser?.name });
  }
  closeModal('modalTaxReg');
  const _taxM = document.getElementById('tax-month');
  if (_taxM) _taxM.value = '';
  renderTaxList();
  } finally {
    if (_saveBtn) { _saveBtn.disabled = false; _saveBtn.textContent = '저장'; }
  }
}

// ── 자동 생성 모달 ──
// 전체 eligible 캐시 (필터링용)
let _taxGenEligible = [];
let _taxGenAdvSet   = new Set();
let _taxGenMediaSet = new Set();

function openTaxAutoGen() {
  _taxEditGid = null; // 이전 수정발행 세션이 취소/X/ESC로 종료돼 남아있을 수 있는 상태 초기화
  _taxGenAdvSet   = new Set(TAX_DATA.filter(t => t.campaignId && (t.taxType === 'adv' || !t.taxType)).map(t => t.campaignId));
  _taxGenMediaSet = new Set(TAX_DATA.filter(t => t.campaignId && t.taxType === 'media').map(t => t.campaignId));
  _taxGenEligible = DATA.filter(c => {
    if (!_taxIsSettled(c)) return false;
    const mediaRec = MEDIA_DATA.find(m => m.company === c.media);
    const canAdv   = !c.taxAdvReq   && !_taxGenAdvSet.has(c.id);
    const canMedia = !c.taxMediaReq && !_taxGenMediaSet.has(c.id) && !(mediaRec?.taxYn === false);
    return canAdv || canMedia;
  });

  // 필터 드롭다운 채우기
  const months   = [...new Set(_taxGenEligible.map(c => _taxMonthLabel(c)).filter(Boolean))].sort();
  const sellers  = [...new Set(_taxGenEligible.map(c => c.seller||c.adv||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  const medias   = [...new Set(_taxGenEligible.map(c => c.media||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  const managers = [...new Set(_taxGenEligible.map(c => c.ops||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  const fMonth  = document.getElementById('tax-gen-fMonth');
  const fSeller = document.getElementById('tax-gen-fSeller');
  const fMedia  = document.getElementById('tax-gen-fMedia');
  const fMgr    = document.getElementById('tax-gen-fManager');
  if (fMonth) {
    fMonth.innerHTML = '<option value="">발송월 전체</option>' + months.map(v=>`<option>${_escHtml(v)}</option>`).join('');
    fMonth.value = '';
  }
  if (fSeller) fSeller.innerHTML = '<option value="">광고주/대행사 전체</option>' + sellers.map(v=>`<option>${_escHtml(v)}</option>`).join('');
  if (fMedia)  fMedia.innerHTML  = '<option value="">매체사 전체</option>'        + medias.map(v=>`<option>${_escHtml(v)}</option>`).join('');
  if (fMgr)    fMgr.innerHTML    = '<option value="">담당자 전체</option>'        + managers.map(v=>`<option>${_escHtml(v)}</option>`).join('');
  const fSearch = document.getElementById('tax-gen-fSearch');
  if (fSearch) fSearch.value = '';
  ['tax-gen-bulk-adv','tax-gen-bulk-media'].forEach(id => {
    const b = document.getElementById(id);
    if (b) { b.className = 'btn btn-ghost btn-sm'; b.style.fontSize = '11px'; b.style.padding = '3px 10px'; }
  });

  // step1 초기화
  document.getElementById('tax-gen-step1').style.display = '';
  document.getElementById('tax-gen-step2').style.display = 'none';
  document.getElementById('tax-gen-title').innerHTML = '캠페인 선택 <span style="font-size:12px;color:var(--text3);font-weight:400;">1단계 / 2단계</span>';
  const allChk = document.getElementById('tax-gen-chk-all');
  if (allChk) allChk.checked = false;

  taxGenRenderList();
  openModal('modalTaxAutoGen');
}

function taxGenRenderList() {
  const fMonth  = document.getElementById('tax-gen-fMonth')?.value  || '';
  const fSeller = document.getElementById('tax-gen-fSeller')?.value || '';
  const fMedia  = document.getElementById('tax-gen-fMedia')?.value  || '';
  const fMgr    = document.getElementById('tax-gen-fManager')?.value || '';
  const fSearch = (document.getElementById('tax-gen-fSearch')?.value || '').trim().toLowerCase();
  const filtered = _taxGenEligible.filter(c => {
    if (fMonth  && _taxMonthLabel(c) !== fMonth)                    return false;
    if (fSeller && (c.seller||c.adv||'') !== fSeller)              return false;
    if (fMedia  && (c.media||'') !== fMedia)                        return false;
    if (fMgr    && (c.ops||'') !== fMgr)                            return false;
    if (fSearch && !_stlQMatch(c, fSearch)) return false; // 정산 검색창과 같은 기준(매체사·매입처 포함)
    return true;
  });
  const countEl = document.getElementById('tax-gen-count');
  if (countEl) countEl.textContent = `${filtered.length}건`;
  const tbody = document.getElementById('tax-gen-tbody');
  if (!tbody) return;
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="padding:28px;text-align:center;color:var(--text3);">해당 조건의 캠페인이 없습니다.</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(c => {
    const supply    = _stlAmt(c).amt || 0;
    const mediaRec  = MEDIA_DATA.find(m => m.company === c.media);
    const mediaNoTax = mediaRec && mediaRec.taxYn === false;

    // 요청 가능한 타입만 옵션으로 구성 (플래그 or 기존 TAX_DATA 기준)
    const hasAdv   = c.taxAdvReq   || _taxGenAdvSet.has(c.id);
    const hasMedia = c.taxMediaReq || _taxGenMediaSet.has(c.id);
    const opts = ['<option value="">선택</option>'];
    if (!hasAdv)              opts.push('<option value="adv">광고주</option>');
    if (!hasMedia && !mediaNoTax) opts.push('<option value="media">매체</option>');

    const typeSelect = `<select class="tax-gen-type form-sel" data-id="${c.id}" data-supply="${supply}"
      style="font-size:12px;padding:2px 4px;width:80px;opacity:0.4;cursor:not-allowed;"
      disabled onclick="event.stopPropagation()" onchange="taxGenUpdateTotal()">
      ${opts.join('')}
    </select>`;

    return `<tr style="cursor:pointer;" onclick="event.target.tagName!=='SELECT'&&event.target.tagName!=='OPTION'&&this.querySelector('.tax-gen-chk').click()">
      <td style="text-align:center;" onclick="event.stopPropagation()">
        <input type="checkbox" class="tax-gen-chk" data-id="${c.id}" data-supply="${supply}" onchange="taxGenRowToggle(this)">
      </td>
      <td>${_taxMonthLabel(c)}</td>
      <td>${_escHtml(c.product||'—')}</td>
      <td style="font-weight:600;">${_escHtml(_cName(c))}</td>
      <td style="text-align:center;" onclick="event.stopPropagation()">${typeSelect}</td>
      <td class="td-r">${supply ? supply.toLocaleString() : '—'}</td>
      <td>${_escHtml(c.ops||'—')}</td>
    </tr>`;
  }).join('');
  taxGenUpdateTotal();
}

function taxGenRowToggle(chk) {
  const sel = chk.closest('tr')?.querySelector('.tax-gen-type');
  if (sel) {
    sel.disabled = !chk.checked;
    sel.style.opacity = chk.checked ? '1' : '0.4';
    sel.style.cursor  = chk.checked ? '' : 'not-allowed';
    if (!chk.checked) sel.value = '';
  }
  taxGenUpdateTotal();
}

function taxGenToggleAll(chk) {
  document.querySelectorAll('.tax-gen-chk').forEach(c => {
    c.checked = chk.checked;
    taxGenRowToggle(c);
  });
}

// 체크된 행에 발행구분 일괄 적용
function taxGenBulkType(type) {
  document.querySelectorAll('.tax-gen-chk:checked').forEach(chk => {
    const sel = chk.closest('tr')?.querySelector('.tax-gen-type');
    if (!sel || sel.disabled) return;
    // 해당 옵션이 존재하는 경우에만 적용
    if ([...sel.options].some(o => o.value === type)) sel.value = type;
  });
  taxGenUpdateTotal();
  const btnAdv   = document.getElementById('tax-gen-bulk-adv');
  const btnMedia = document.getElementById('tax-gen-bulk-media');
  if (btnAdv && btnMedia) {
    btnAdv.className   = 'btn btn-sm' + (type === 'adv'   ? ' btn-primary' : ' btn-ghost');
    btnMedia.className = 'btn btn-sm' + (type === 'media' ? ' btn-primary' : ' btn-ghost');
    btnAdv.style.fontSize = btnMedia.style.fontSize = '11px';
    btnAdv.style.padding  = btnMedia.style.padding  = '3px 10px';
  }
}

function taxGenUpdateTotal() {
  let total = 0;
  const checked = document.querySelectorAll('.tax-gen-chk:checked');
  checked.forEach(chk => {
    const typeEl = chk.closest('tr')?.querySelector('.tax-gen-type');
    if (typeEl && typeEl.value) total += Number(chk.dataset.supply) || 0;
  });
  const el = document.getElementById('tax-gen-total');
  if (el) el.innerHTML = `선택 <b>${checked.length}</b>건 · 합계 <b>${total ? total.toLocaleString() : '0'}</b>원`;
}

function taxGenNext() {
  const checked = [...document.querySelectorAll('.tax-gen-chk:checked')];
  if (!checked.length) { alert('캠페인을 1개 이상 선택해주세요.'); return; }

  // 선택된 행에서 발행구분 select 값 수집
  const entries = [];
  checked.forEach(chk => {
    const c = DATA.find(x => x.id === chk.dataset.id);
    if (!c) return;
    const typeEl = chk.closest('tr')?.querySelector('.tax-gen-type');
    const taxType = typeEl?.value;
    if (taxType === 'adv' || taxType === 'media') entries.push({c, taxType});
  });
  if (!entries.length) { alert('발행 구분(광고주/매체)을 선택해주세요.'); return; }

  // taxType+업체명으로 그룹화
  const byGroup = new Map();
  entries.forEach(({c, taxType}) => {
    const company = taxType==='adv'
      ? (c.seller||c.adv||'(미지정)')
      : (c.media || '(미지정)');
    const key = `${taxType}::${company}`;
    if (!byGroup.has(key)) byGroup.set(key, {company, taxType, campaigns:[]});
    byGroup.get(key).campaigns.push(c);
  });

  const now = new Date();
  // toISOString().slice(0,10)은 한국(UTC+9)에서 자정~오전9시 사이엔 하루 당겨진 날짜를 준다 — 로컬
  // getter로 직접 조립한다(2026-09-10, 발행일자 기본값 버그와 같은 원인이라 같이 정리).
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const container = document.getElementById('tax-gen-step2-container');
  if (container) {
    const cards = [];
    cards.push(`<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius);margin-bottom:16px;">
      <span style="font-size:12px;font-weight:600;color:var(--text2);white-space:nowrap;">발행요청일자 (공통)</span>
      <input type="date" max="9999-12-31" class="form-input" id="tax-gen-common-req" style="font-size:12px;padding:4px 8px;width:160px;" value="${todayStr}">
      <span style="font-size:12px;color:var(--text3);">※ 아래 모든 업체에 동일하게 적용됩니다</span>
    </div>`);

    let gi = 0;
    byGroup.forEach(({company, taxType, campaigns}) => {
      const supplyFn = c => taxType === 'media' ? (_stlAmt(c).buyAmt || 0) : (_stlAmt(c).amt || 0);
      const supplyTotal = campaigns.reduce((s, c) => s + supplyFn(c), 0);
      const typeLabel = taxType === 'adv' ? '광고주' : '매체';
      const bizName = taxType === 'adv' ? company : (MEDIA_DATA.find(mm => mm.company === company)?.invoiceTo || company);

      // 대표 월 (첫 캠페인 기준)
      const repMonth = _taxMonthLabel(campaigns[0]);
      const _rn = new Date();
      const repYear = repMonth ? (parseInt((repMonth.match(/(\d{4})년/)||[])[1]) || _rn.getFullYear()) : _rn.getFullYear();
      const repMon  = repMonth ? (parseInt((repMonth.match(/(\d+)월/)  ||[])[1]) || _rn.getMonth()+1) : _rn.getMonth()+1;
      // 발행일자 기본값 — "오늘 기준 전월 말일"이 아니라 이 그룹이 실제로 다루는 캠페인 월(repYear/repMon)의
      // 말일로 맞춘다(2026-09-10, 사용자 요청 — 배치 처리 시점과 실제 청구월이 다를 수 있어서).
      const groupIssDefault = _taxMonthEndStr(repYear, repMon);
      const _curY = _rn.getFullYear();
      const _yearOpts = _yearOptRange([repYear]).map(y=>`<option value="${y}" ${y===repYear?'selected':''}>${y}년</option>`).join('');
      const _monOpts  = Array.from({length:12},(_,i)=>{const m=i+1;return `<option value="${m}" ${m===repMon?'selected':''}>${m}월</option>`;}).join('');

      // 캠페인 행 — 공급가액 읽기전용, 담당자 자동채움
      const campaignRows = campaigns.map(c => {
        const supply = supplyFn(c);
        return `<tr data-cid="${c.id}" data-taxtype="${taxType}" data-supply="${supply}" class="tax-gen-camp-row">
          <td style="font-size:12px;color:var(--text2);padding:5px 4px;">${_taxMonthLabel(c)}</td>
          <td style="font-size:12px;color:var(--text2);padding:5px 4px;">${_escHtml(c.product||'—')}</td>
          <td style="font-size:12px;font-weight:600;padding:5px 4px;">${_escHtml(_cName(c))}</td>
          <td class="td-r" style="font-size:12px;padding:5px 4px;color:var(--text2);">${supply ? supply.toLocaleString() : '—'}</td>
          <td style="font-size:12px;padding:5px 4px;color:var(--text2);">${_escHtml(c.ops||'—')}</td>
        </tr>`;
      }).join('');

      cards.push(`<div class="tax-gen-group-card" data-gi="${gi}" data-company="${_escHtml(company)}" data-taxtype="${taxType}" style="border:1px solid var(--border);border-radius:var(--radius);margin-bottom:12px;overflow:hidden;">
        <div style="background:var(--surface2);padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--text3);">업체명 <input type="text" class="form-input tax-gen-company" style="font-size:13px;font-weight:700;padding:3px 6px;width:140px;" value="${_escHtml(company)}"></span>
          <span style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--text3);">법인 상호명(매입처명) <input type="text" class="form-input tax-gen-bizname" style="font-size:12px;padding:3px 6px;width:140px;" value="${_escHtml(bizName)}"></span>
          <span style="font-size:11px;color:var(--primary,#1a73e8);background:rgba(26,115,232,.1);padding:2px 8px;border-radius:20px;font-weight:600;">${typeLabel}</span>
          <span style="font-size:12px;color:var(--text2);">캠페인 ${campaigns.length}건 · 참조 공급가액 ${supplyTotal.toLocaleString()}원</span>
          <label style="display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;">
            <span style="color:var(--text3);font-weight:700;"> | </span><input type="checkbox" class="tax-gen-paid-chk" onchange="taxGenPaidChkChange(this,${gi})">
            <span class="tax-gen-paid-label">입금완료</span>
          </label>
        </div>
        <div style="padding:10px 14px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
            <div>
              <label style="font-size:11px;color:var(--text3);display:block;margin-bottom:3px;">발행일자</label>
              <input type="date" max="9999-12-31" class="form-input tax-gen-iss" style="font-size:12px;padding:4px 6px;width:100%;" value="${groupIssDefault}">
            </div>
            <div class="tax-gen-paydue-wrap">
              <label style="font-size:11px;color:var(--text3);display:block;margin-bottom:3px;">입금예정일</label>
              <input type="date" max="9999-12-31" class="form-input tax-gen-paydue" style="font-size:12px;padding:4px 6px;width:100%;">
            </div>
          </div>

          <div style="font-size:11px;font-weight:600;color:var(--text3);letter-spacing:0.4px;margin-bottom:6px;">수동 입력 항목</div>
          <table style="width:100%;font-size:12px;border-collapse:collapse;border-top:1px solid var(--border);">
            <thead>
              <tr style="color:var(--text3);">
                <th style="text-align:left;padding:5px 4px;font-weight:500;width:145px;">집행월</th>
                <th style="text-align:left;padding:5px 4px;font-weight:500;">품목 <span style="font-size:10px;font-weight:400;">예) 집행월_광고주명_매체명_광고형태</span></th>
                <th style="text-align:right;padding:5px 4px;font-weight:500;width:120px;">공급가액</th>
                <th style="text-align:left;padding:5px 4px;font-weight:500;min-width:160px;">담당자 이름/이메일</th>
                <th style="text-align:left;padding:5px 4px;font-weight:500;width:110px;">메모</th>
                <th style="width:28px;"></th>
              </tr>
            </thead>
            <tbody id="tax-gen-manual-rows-${gi}">
              <tr class="tax-gen-manual-row" data-supply="${supplyTotal||0}">
                <td style="padding:4px 4px;"><div style="display:flex;gap:3px;"><select class="form-sel tax-gen-m-year" style="width:68px;font-size:12px;padding:3px 4px;">${_yearOpts}</select><select class="form-sel tax-gen-m-mon" style="width:54px;font-size:12px;padding:3px 4px;">${_monOpts}</select></div></td>
                <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-content" placeholder="품목" style="font-size:12px;padding:3px 6px;width:100%;"></td>
                <td class="td-r tax-gen-supply-cell" style="font-size:12px;padding:5px 4px;cursor:pointer;text-decoration:underline dotted;" title="클릭하여 수정" onclick="taxGenEditManualSupply(this,${gi})">${supplyTotal ? supplyTotal.toLocaleString() : '—'}</td>
                <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-email" placeholder="이름, email@domain.com" style="font-size:12px;padding:3px 6px;width:100%;"></td>
                <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-memo" placeholder="메모" style="font-size:12px;padding:3px 6px;width:100%;"></td>
                <td style="padding:4px 2px;text-align:center;"><button class="btn btn-ghost btn-sm" style="color:var(--red);border:none;font-size:14px;padding:2px 6px;line-height:1;" onclick="taxGenManualRemoveRow(this,${gi})">×</button></td>
              </tr>
            </tbody>
          </table>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;margin-bottom:16px;">
            <button class="btn btn-ghost btn-sm" onclick="taxGenManualAddRow(${gi},${repYear},${repMon})">+ 항목 추가</button>
            <span style="font-size:12px;color:var(--text2);">공급가액 소계 <b id="tax-gen-m-supply-${gi}">${supplyTotal ? supplyTotal.toLocaleString() : '0'}</b>원 &nbsp;·&nbsp; 부가세포함 <input type="text" id="tax-gen-m-vat-${gi}" class="form-input" style="width:90px;display:inline-block;text-align:right;font-size:12px;padding:2px 6px;" value="${supplyTotal ? _taxVatAmt(supplyTotal).toLocaleString() : '0'}">원</span>
          </div>

          <div style="font-size:11px;font-weight:600;color:var(--text3);letter-spacing:0.4px;margin-bottom:6px;">불러온 캠페인 (참조) <span style="color:var(--primary,#1a73e8);font-weight:700;">${campaigns.length}건</span></div>
          <table style="width:100%;font-size:12px;border-collapse:collapse;border-top:1px solid var(--border);">
            <thead>
              <tr style="color:var(--text3);">
                <th style="text-align:left;padding:6px 4px;font-weight:500;">집행월</th>
                <th style="text-align:left;padding:6px 4px;font-weight:500;">상품</th>
                <th style="text-align:left;padding:6px 4px;font-weight:500;">캠페인명</th>
                <th style="text-align:right;padding:6px 4px;font-weight:500;">공급가액</th>
                <th style="text-align:left;padding:6px 4px;font-weight:500;">담당자</th>
              </tr>
            </thead>
            <tbody>${campaignRows}</tbody>
          </table>
        </div>
      </div>`);
      gi++;
    });
    container.innerHTML = cards.join('');
  }

  document.getElementById('tax-gen-step1').style.display = 'none';
  document.getElementById('tax-gen-step2').style.display = '';
  document.getElementById('tax-gen-title').innerHTML = '정보 입력 <span style="font-size:12px;color:var(--text3);font-weight:400;">2단계 / 2단계</span>';
  _taxEditGid = null; // 신규 등록 흐름 — 이전 수정발행 세션 상태가 남아있으면 안 됨
  _taxSetStep2Footer('new');
}

function taxGenPrev() {
  document.getElementById('tax-gen-step2').style.display = 'none';
  document.getElementById('tax-gen-step1').style.display = '';
  document.getElementById('tax-gen-title').innerHTML = '캠페인 선택 <span style="font-size:12px;color:var(--text3);font-weight:400;">1단계 / 2단계</span>';
  _taxSetStep2Footer('new');
}

let _taxEditGid = null;

function _taxSetStep2Footer(mode) {
  const foot = document.querySelector('#tax-gen-step2 .modal-foot');
  if (!foot) return;
  if (mode === 'edit') {
    foot.innerHTML = `
      <button class="btn btn-ghost" onclick="closeModal('modalTaxAutoGen');_taxEditGid=null;">취소</button>
      <button class="btn btn-primary" onclick="confirmTaxEdit()">저장</button>`;
  } else {
    foot.innerHTML = `
      <button class="btn btn-ghost" onclick="taxGenPrev()">← 이전</button>
      <button class="btn btn-primary" onclick="confirmTaxAutoGen()">등록</button>`;
  }
}

// 입금완료 체크박스 토글 → 입금예정일 비활성화 + 날짜 모달
function taxGenPaidChkChange(chkEl, gi) {
  const card = chkEl.closest('.tax-gen-group-card');
  if (!card) return;
  const payDueWrap = card.querySelector('.tax-gen-paydue-wrap');
  const payDueInput = card.querySelector('.tax-gen-paydue');
  if (chkEl.checked) {
    if (payDueWrap) payDueWrap.style.opacity = '0.4';
    if (payDueInput) payDueInput.disabled = true;
    openPayInDateModal({ type: 'taxgen', card });
  } else {
    if (payDueWrap) payDueWrap.style.opacity = '';
    if (payDueInput) payDueInput.disabled = false;
    card.dataset.payInDate = '';
    const label = card.querySelector('.tax-gen-paid-label');
    if (label) label.textContent = '입금완료';
  }
}

function taxGenManualAddRow(gi, repYear, repMon) {
  const now = new Date();
  const curY = now.getFullYear();
  const y = repYear || curY;
  const m = repMon  || now.getMonth() + 1;
  const yearOpts = _yearOptRange([y]).map(yr=>`<option value="${yr}" ${yr===y?'selected':''}>${yr}년</option>`).join('');
  const monOpts  = Array.from({length:12},(_,i)=>{const mo=i+1;return `<option value="${mo}" ${mo===m?'selected':''}>${mo}월</option>`;}).join('');
  const tbody = document.getElementById(`tax-gen-manual-rows-${gi}`);
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.className = 'tax-gen-manual-row';
  tr.dataset.supply = '0';
  tr.innerHTML = `
    <td style="padding:4px 4px;"><div style="display:flex;gap:3px;"><select class="form-sel tax-gen-m-year" style="width:68px;font-size:12px;padding:3px 4px;">${yearOpts}</select><select class="form-sel tax-gen-m-mon" style="width:54px;font-size:12px;padding:3px 4px;">${monOpts}</select></div></td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-content" placeholder="품목" style="font-size:12px;padding:3px 6px;width:100%;"></td>
    <td class="td-r tax-gen-supply-cell" style="font-size:12px;padding:5px 4px;cursor:pointer;text-decoration:underline dotted;" title="클릭하여 수정" onclick="taxGenEditManualSupply(this,${gi})">—</td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-email" placeholder="이름, email@domain.com" style="font-size:12px;padding:3px 6px;width:100%;"></td>
    <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-memo" placeholder="메모" style="font-size:12px;padding:3px 6px;width:100%;"></td>
    <td style="padding:4px 2px;text-align:center;"><button class="btn btn-ghost btn-sm" style="color:var(--red);border:none;font-size:14px;padding:2px 6px;line-height:1;" onclick="taxGenManualRemoveRow(this,${gi})">×</button></td>`;
  tbody.appendChild(tr);
  taxGenManualCalcTotal(gi);
}

function taxGenEditManualSupply(td, gi) {
  if (td.querySelector('input')) return;
  const tr = td.closest('tr');
  const cur = parseInt(tr.dataset.supply) || 0;
  td.innerHTML = `<input type="number" class="form-input" style="font-size:12px;padding:2px 4px;width:90px;text-align:right;" value="${cur}">`;
  const inp = td.querySelector('input');
  inp.focus(); inp.select();
  const done = () => {
    const newVal = parseInt(inp.value) || 0;
    tr.dataset.supply = newVal;
    td.textContent = newVal ? newVal.toLocaleString() : '—';
    taxGenManualCalcTotal(gi);
  };
  inp.addEventListener('blur', done);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') inp.blur();
    if (e.key === 'Escape') { td.textContent = cur ? cur.toLocaleString() : '—'; }
  });
}

function taxGenManualRemoveRow(btn, gi) {
  btn.closest('.tax-gen-manual-row')?.remove();
  taxGenManualCalcTotal(gi);
}

function taxGenManualCalcTotal(gi) {
  let total = 0;
  const tbody = document.getElementById(`tax-gen-manual-rows-${gi}`);
  if (!tbody) return;
  tbody.querySelectorAll('.tax-gen-manual-row').forEach(r => { total += parseFloat(r.dataset.supply) || 0; });
  const supplyEl = document.getElementById(`tax-gen-m-supply-${gi}`);
  const vatEl    = document.getElementById(`tax-gen-m-vat-${gi}`);
  if (supplyEl) supplyEl.textContent = total.toLocaleString();
  if (vatEl)    vatEl.value          = _taxVatAmt(total).toLocaleString();
}

function taxToggleRef(ids) {
  const idList = String(ids).split(',').map(Number);
  const items = TAX_DATA.filter(t => idList.includes(t.id));
  if (!items.length) return;
  const rows = items.map(t => {
    const camp = DATA.find(c => c.id === t.campaignId);
    const nm = t.content || (camp ? _cName(camp) : '—');
    const month = (t.month || '').replace(/\d+년/, '');
    const campIdx = camp ? DATA.indexOf(camp) : -1;
    const nmCell = campIdx >= 0
      ? `<a href="javascript:void(0)" style="font-weight:500;color:var(--primary);text-decoration:none;" onclick="this.closest('.modal-overlay').remove();openDetail(${campIdx})">${_escHtml(nm)}</a>`
      : `<span style="font-weight:500;">${_escHtml(nm)}</span>`;
    return `<tr>
      <td style="padding:8px 10px;white-space:nowrap;color:var(--text2);">${month||'—'}</td>
      <td style="padding:8px 10px;white-space:nowrap;color:var(--text2);" class="f-mono">${_escHtml(t.campaignId||'—')}</td>
      <td style="padding:8px 10px;">${nmCell}</td>
      <td style="padding:8px 10px;color:var(--text2);">${_escHtml(camp?.product||'—')}</td>
      <td style="padding:8px 10px;color:var(--text2);">${_escHtml(t.manager||'—')}</td>
      <td style="padding:8px 10px;text-align:right;">${(() => { const s = _taxRefSupplyAmt(t); return s ? s.toLocaleString() : '—'; })()}</td>
    </tr>`;
  }).join('');

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  overlay.style.cssText = 'z-index:300;';
  overlay.innerHTML = `
    <div class="modal" style="width:700px;max-width:94vw;">
      <div class="modal-head">
        <span class="modal-title">참조 캠페인 ${items.length}건</span>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body" style="padding:0;">
        <table style="width:100%;font-size:13px;border-collapse:collapse;">
          <thead>
            <tr style="background:var(--surface2);color:var(--text3);font-size:11px;">
              <th style="padding:8px 10px;text-align:left;font-weight:500;">월</th>
              <th style="padding:8px 10px;text-align:left;font-weight:500;">캠페인ID</th>
              <th style="padding:8px 10px;text-align:left;font-weight:500;">캠페인명</th>
              <th style="padding:8px 10px;text-align:left;font-weight:500;">상품</th>
              <th style="padding:8px 10px;text-align:left;font-weight:500;">담당자</th>
              <th style="padding:8px 10px;text-align:right;font-weight:500;">공급가액(참조)</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" onclick="this.closest('.modal-overlay').remove()">닫기</button>
      </div>
    </div>`;
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// ── 참조 캠페인(참고) — 완료된 세금계산서 건에 금액 영향 없이 "이 캠페인도 관련 있다"고
// 표시만 해두는 기능. 등록 시 연결하는 실제 참조(금액이 그룹 합계에 합산되는 것, isRef)와는
// 완전히 별개 필드(noteCampaignIds)라 공급가·부가세·이중발행 방지 플래그에 전혀 영향 없다.
// 실무상 한 그룹에 실제 참조(isRef)와 이 참고 태그가 동시에 걸릴 일이 없어서(등록 시 참조를
// 걸어 만든 건은 나중에 따로 태그할 필요가 없는 케이스라), 배지 이름·스타일은 "참조 캠페인"을
// 그대로 재사용한다(2026-09-22).
function taxOpenNoteCampModal(gid) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  _taxNoteCampGid = gid;
  document.getElementById('tax-notecamp-input').value = '';
  document.getElementById('tax-notecamp-list').style.display = 'none';
  _taxNoteCampRenderRows();
  openModal('modalTaxNoteCamp');
}
function _taxNoteCampRep() {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === _taxNoteCampGid);
  return items.find(t => !t.isRef) || items[0];
}
function _taxNoteCampRenderRows() {
  const rep = _taxNoteCampRep();
  if (!rep) return;
  const ids = rep.noteCampaignIds || [];
  document.getElementById('tax-notecamp-title').textContent = `참조 캠페인 ${ids.length}건`;
  const rows = ids.map(cid => {
    const c = DATA.find(x => x.id === cid);
    if (!c) return '';
    return `<tr>
      <td style="padding:8px 10px;color:var(--text2);border-top:1px solid var(--border);">${_taxMonthLabel(c).replace(/\d+년/, '')}</td>
      <td style="padding:8px 10px;color:var(--text2);border-top:1px solid var(--border);" class="f-mono">${_escHtml(c.id||'')}</td>
      <td style="padding:8px 10px;font-weight:500;border-top:1px solid var(--border);">${_escHtml(_cName(c))}</td>
      <td style="padding:8px 10px;color:var(--text2);border-top:1px solid var(--border);">${_escHtml(c.product||'—')}</td>
      <td style="padding:8px 10px;color:var(--text2);border-top:1px solid var(--border);">${_escHtml(c.ops||'—')}</td>
      <td style="padding:8px 10px;text-align:center;color:var(--text3);cursor:pointer;border-top:1px solid var(--border);" onclick="_taxNoteCampRemove('${cid}')" onmouseenter="this.style.color='var(--red)'" onmouseleave="this.style.color='var(--text3)'">✕</td>
    </tr>`;
  }).join('');
  document.getElementById('tax-notecamp-rows').innerHTML = rows ||
    `<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:22px;font-size:12.5px;">연결된 캠페인이 없습니다. 위 검색창에서 추가해보세요.</td></tr>`;
}
function _taxNoteCampRenderList() {
  const q = (document.getElementById('tax-notecamp-input')?.value || '').trim().toLowerCase();
  const list = document.getElementById('tax-notecamp-list');
  if (!list) return;
  const rep = _taxNoteCampRep();
  const already = new Set(rep?.noteCampaignIds || []);
  const hits = DATA.filter(c => {
    if (already.has(c.id)) return false;
    const name = (_cName(c) || '').toLowerCase();
    const sel  = (c.seller || c.adv || '').toLowerCase();
    const id   = (c.id || '').toLowerCase();
    return !q || name.includes(q) || sel.includes(q) || id.includes(q);
  }).slice(0, 30);
  if (!hits.length) { list.style.display = 'none'; return; }
  list.innerHTML = hits.map(c => {
    const dateStr = (c.date || '').slice(0, 7);
    return `<div class="combo-item" onmousedown="_taxNoteCampPick('${c.id}')">
      <span style="font-weight:600;">${_escHtml(_cName(c))}</span>
      <span style="color:var(--text3);font-size:11px;margin-left:6px;">${_escHtml(c.id||'')} · ${_escHtml(c.product||'')} · ${dateStr} · ${_escHtml(c.seller||c.adv||'')}</span>
    </div>`;
  }).join('');
  list.style.display = 'block';
}
async function _taxNoteCampPick(cid) {
  const rep = _taxNoteCampRep();
  if (!rep) return;
  const ids = [...(rep.noteCampaignIds || [])];
  if (ids.includes(cid)) return;
  ids.push(cid);
  await taxGroupSaveField(_taxNoteCampGid, 'noteCampaignIds', ids);
  document.getElementById('tax-notecamp-input').value = '';
  document.getElementById('tax-notecamp-list').style.display = 'none';
  _taxNoteCampRenderRows();
  renderTaxList();
  const c = DATA.find(x => x.id === cid);
  const toUser = c && USERS.find(u => u.name === c.ops);
  if (c && toUser && toUser.id !== currentUser?.id) {
    const body = _notifBody('tax_note_camp', rep.company || '', _cName(c), undefined, _taxNoteCampGid);
    _fbSaveNotification(toUser.id, 'tax_note_camp', body, { gid: _taxNoteCampGid, campaignId: cid });
  }
}
async function _taxNoteCampRemove(cid) {
  const rep = _taxNoteCampRep();
  if (!rep) return;
  const ids = (rep.noteCampaignIds || []).filter(x => x !== cid);
  await taxGroupSaveField(_taxNoteCampGid, 'noteCampaignIds', ids);
  _taxNoteCampRenderRows();
  renderTaxList();
}

function taxEditGroup(gid) {
  const items = TAX_DATA.filter(t => _taxGroupId(t) === gid);
  if (!items.length) return;
  if (items.every(t => !t.campaignId)) { openTaxReg(gid); return; }
  _taxEditGid = gid;

  const rep         = items[0];
  const taxType     = rep.taxType || 'adv';
  const typeLabel   = taxType === 'adv' ? '광고주' : '매체';
  const company     = rep.company || '';
  const isPaid      = rep.paid === '완료';
  // 캠페인 행 구분 — 참조(isRef) 항목이 있으면 그것들이 캠페인 행. 없으면(캠페인 선택 화면에서 수동 항목 없이
  // 캠페인만으로 만든 그룹) campaignId가 있는 일반 항목이 곧 캠페인 행이다. 예전엔 후자를 수동 항목으로
  // 보여주고 저장 시 campaignId를 null로 덮어써서 캠페인 연결이 끊겼었다(2026-10-02 수정).
  const hasRefs     = items.some(t => t.isRef);
  const isCampItem  = t => hasRefs ? !!t.isRef : !!t.campaignId;
  const manualItems = items.filter(t => !isCampItem(t)).sort((a, b) => a.id - b.id);
  const refItems    = items.filter(t =>  isCampItem(t)).sort((a, b) => a.id - b.id);
  const refTotal    = refItems.reduce((s, t) => s + _taxRefSupplyAmt(t), 0);
  const manualTotal = manualItems.reduce((s, t) => s + (t.supplyAmt||0), 0);

  const now  = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const firstItem = manualItems[0] || refItems[0] || rep;
  const _rm    = firstItem.month || '';
  const repYear = parseInt((_rm.match(/(\d{4})년/)||[])[1]) || curY;
  const repMon  = parseInt((_rm.match(/(\d+)월/)  ||[])[1]) || curM;

  const manualRowsHtml = manualItems.map(t => {
    const mStr = t.month || '';
    const ry   = parseInt((mStr.match(/(\d{4})년/)||[])[1]) || curY;
    const rm   = parseInt((mStr.match(/(\d+)월/)  ||[])[1]) || curM;
    const yearOpts = _yearOptRange([ry]).map(y=>`<option value="${y}" ${y===ry?'selected':''}>${y}년</option>`).join('');
    const monOpts  = Array.from({length:12},(_,i)=>{const m=i+1;return `<option value="${m}" ${m===rm?'selected':''}>${m}월</option>`;}).join('');
    const supply = t.supplyAmt || 0;
    return `<tr class="tax-gen-manual-row" data-tid="${t.id}" data-supply="${supply}">
      <td style="padding:4px 4px;"><div style="display:flex;gap:3px;"><select class="form-sel tax-gen-m-year" style="width:68px;font-size:12px;padding:3px 4px;">${yearOpts}</select><select class="form-sel tax-gen-m-mon" style="width:54px;font-size:12px;padding:3px 4px;">${monOpts}</select></div></td>
      <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-content" value="${_escHtml(t.content||'')}" placeholder="품목" style="font-size:12px;padding:3px 6px;width:100%;"></td>
      <td class="td-r tax-gen-supply-cell" style="font-size:12px;padding:5px 4px;cursor:pointer;text-decoration:underline dotted;" title="클릭하여 수정" onclick="taxGenEditManualSupply(this,0)">${supply ? supply.toLocaleString() : '—'}</td>
      <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-email" value="${_escHtml(t.contactEmail||'')}" placeholder="이름, email@domain.com" style="font-size:12px;padding:3px 6px;width:100%;"></td>
      <td style="padding:4px 4px;"><input type="text" class="form-input tax-gen-m-memo" value="${_escHtml(t.memo||'')}" placeholder="메모" style="font-size:12px;padding:3px 6px;width:100%;"></td>
      <td style="padding:4px 2px;text-align:center;"><button class="btn btn-ghost btn-sm" style="color:var(--red);border:none;font-size:14px;padding:2px 6px;line-height:1;" onclick="taxGenManualRemoveRow(this,0)">×</button></td>
    </tr>`;
  }).join('');

  const refRowsHtml = refItems.map(t => {
    const camp = DATA.find(c => c.id === t.campaignId);
    return _taxEditCampRowHtml({
      tid: t.id, cid: t.campaignId, month: t.month, product: camp?.product,
      name: camp ? _cName(camp) : t.content, supply: _taxRefSupplyAmt(t), manager: t.manager,
    });
  }).join('');

  // 발행일자 기본값(rep.issueDate가 비어있을 때만 쓰이는 폴백) — 오늘 기준이 아니라 이 그룹이 실제
  // 다루는 캠페인 월(repYear/repMon)의 말일로(2026-09-10, 생성 화면과 동일 원칙).
  const prevMonthEndStr = _taxMonthEndStr(repYear, repMon);
  const container = document.getElementById('tax-gen-step2-container');
  if (!container) return;

  container.innerHTML = `
    <div style="font-size:12px;color:var(--orange,#d97706);background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:8px 14px;margin-bottom:12px;">
      * 참조 캠페인은 발행완료 전까지만 추가·삭제할 수 있습니다. 발행완료 후에는 "수정발행 등록"을 이용해주세요.
    </div>
    <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius);margin-bottom:16px;">
      <span style="font-size:12px;font-weight:600;color:var(--text2);white-space:nowrap;">발행요청일자 (공통)</span>
      <input type="date" max="9999-12-31" class="form-input" id="tax-gen-common-req" style="font-size:12px;padding:4px 8px;width:160px;" value="${rep.reqDate||''}">
    </div>
    <div class="tax-gen-group-card" data-gi="0" data-company="${_escHtml(company)}" data-taxtype="${taxType}" data-pay-in-date="${isPaid ? (rep.payInDate||'') : ''}" style="border:1px solid var(--border);border-radius:var(--radius);margin-bottom:12px;overflow:hidden;">
      <div style="background:var(--surface2);padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--text3);">업체명 <input type="text" class="form-input tax-gen-company" style="font-size:13px;font-weight:700;padding:3px 6px;width:140px;" value="${_escHtml(company)}"></span>
        <span style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--text3);">법인 상호명(매입처명) <input type="text" class="form-input tax-gen-bizname" style="font-size:12px;padding:3px 6px;width:140px;" value="${_escHtml(rep.bizName || company)}"></span>
        <span style="font-size:11px;color:var(--primary,#1a73e8);background:rgba(26,115,232,.1);padding:2px 8px;border-radius:20px;font-weight:600;">${typeLabel}</span>
        <span style="font-size:12px;color:var(--text2);" id="tax-edit-camp-summary">캠페인 ${refItems.length}건 · 참조 공급가액 ${refTotal.toLocaleString()}원</span>
        <label style="display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;">
          <span style="color:var(--text3);font-weight:700;"> | </span>
          <input type="checkbox" class="tax-gen-paid-chk" ${isPaid ? 'checked' : ''} onchange="taxGenPaidChkChange(this,0)">
          <span class="tax-gen-paid-label">${isPaid ? `입금완료${rep.payInDate ? ' '+rep.payInDate : ''}` : '입금완료'}</span>
        </label>
      </div>
      <div style="padding:10px 14px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
          <div>
            <label style="font-size:11px;color:var(--text3);display:block;margin-bottom:3px;">발행일자</label>
            <input type="date" max="9999-12-31" class="form-input tax-gen-iss" style="font-size:12px;padding:4px 6px;width:100%;" value="${rep.issueDate||prevMonthEndStr}">
          </div>
          <div class="tax-gen-paydue-wrap"${isPaid ? ' style="opacity:0.4;"' : ''}>
            <label style="font-size:11px;color:var(--text3);display:block;margin-bottom:3px;">입금예정일</label>
            <input type="date" max="9999-12-31" class="form-input tax-gen-paydue" style="font-size:12px;padding:4px 6px;width:100%;" value="${rep.payDue||''}"${isPaid ? ' disabled' : ''}>
          </div>
        </div>

        <div style="font-size:11px;font-weight:600;color:var(--text3);letter-spacing:0.4px;margin-bottom:6px;">수동 입력 항목</div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;border-top:1px solid var(--border);">
          <thead>
            <tr style="color:var(--text3);">
              <th style="text-align:left;padding:5px 4px;font-weight:500;width:145px;">집행월</th>
              <th style="text-align:left;padding:5px 4px;font-weight:500;">품목</th>
              <th style="text-align:right;padding:5px 4px;font-weight:500;width:120px;">공급가액</th>
              <th style="text-align:left;padding:5px 4px;font-weight:500;min-width:160px;">담당자 이름/이메일</th>
              <th style="text-align:left;padding:5px 4px;font-weight:500;width:110px;">메모</th>
              <th style="width:28px;"></th>
            </tr>
          </thead>
          <tbody id="tax-gen-manual-rows-0">${manualRowsHtml}</tbody>
        </table>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;margin-bottom:16px;">
          <button class="btn btn-ghost btn-sm" onclick="taxGenManualAddRow(0,${repYear},${repMon})">+ 항목 추가</button>
          <span style="font-size:12px;color:var(--text2);">공급가액 소계 <b id="tax-gen-m-supply-0">${manualTotal.toLocaleString()}</b>원 &nbsp;·&nbsp; 부가세포함 <input type="text" id="tax-gen-m-vat-0" class="form-input" style="width:90px;display:inline-block;text-align:right;font-size:12px;padding:2px 6px;" value="${_taxVatAmt(manualTotal).toLocaleString()}">원</span>
        </div>

        <div style="font-size:11px;font-weight:600;color:var(--text3);letter-spacing:0.4px;margin-bottom:6px;">불러온 캠페인 (참조)</div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;border-top:1px solid var(--border);">
          <thead>
            <tr style="color:var(--text3);">
              <th style="text-align:left;padding:6px 4px;font-weight:500;">집행월</th>
              <th style="text-align:left;padding:6px 4px;font-weight:500;">상품</th>
              <th style="text-align:left;padding:6px 4px;font-weight:500;">캠페인명</th>
              <th style="text-align:right;padding:6px 4px;font-weight:500;">공급가액</th>
              <th style="text-align:left;padding:6px 4px;font-weight:500;">담당자</th>
              <th style="width:28px;"></th>
            </tr>
          </thead>
          <tbody id="tax-edit-camp-rows">${refRowsHtml}</tbody>
        </table>
        <div class="combo-wrap" style="position:relative;margin-top:6px;">
          <input type="text" class="form-input" id="tax-edit-camp-text" placeholder="+ 캠페인 추가 (캠페인명·ID·매출처·매체사 검색)" autocomplete="off"
            style="font-size:12px;padding:4px 8px;width:100%;"
            oninput="taxEditCampRender()" onfocus="taxEditCampRender()" onkeydown="_comboKeyNav(event,'tax-edit-camp-list')" onblur="setTimeout(taxEditCampClose,180)">
          <div id="tax-edit-camp-list" class="combo-list" style="display:none;position:static;margin-top:3px;max-height:220px;overflow-y:auto;"></div><!-- 카드가 overflow:hidden이라 absolute면 잘림 → 아래로 펼침 -->
        </div>
      </div>
    </div>`;

  document.getElementById('tax-gen-step1').style.display = 'none';
  document.getElementById('tax-gen-step2').style.display = '';
  document.getElementById('tax-gen-title').innerHTML = '발행요청 수정';
  _taxSetStep2Footer('edit');
  openModal('modalTaxAutoGen');
}

// ── 발행요청 수정 화면: 참조 캠페인 추가·삭제 (발행완료 전만 — 완료 건은 이 화면에 못 들어옴) ──
// 기존 행은 data-tid(원본 항목 id), 새로 추가한 행은 data-cid만 가진다. 저장은 confirmTaxEdit에서.
function _taxEditCampRowHtml({ tid, cid, month, product, name, supply, manager }) {
  return `<tr class="tax-gen-camp-row"${tid ? ` data-tid="${tid}"` : ''} data-cid="${_escHtml(cid||'')}" data-supply="${supply||0}">
      <td style="font-size:12px;color:var(--text2);padding:5px 4px;">${_escHtml(month||'—')}</td>
      <td style="font-size:12px;color:var(--text2);padding:5px 4px;">${_escHtml(product||'—')}</td>
      <td style="font-size:12px;font-weight:600;padding:5px 4px;">${_escHtml(name||'—')}</td>
      <td class="td-r" style="font-size:12px;padding:5px 4px;">${supply ? supply.toLocaleString() : '—'}</td>
      <td style="font-size:12px;padding:5px 4px;color:var(--text2);">${_escHtml(manager||'—')}</td>
      <td style="padding:4px 2px;text-align:center;"><button class="btn btn-ghost btn-sm" style="color:var(--red);border:none;font-size:14px;padding:2px 6px;line-height:1;" title="이 캠페인을 요청에서 빼기" onclick="taxEditCampRemove(this)">×</button></td>
    </tr>`;
}
function _taxEditCampSummary() {
  const rows = [...document.querySelectorAll('#tax-edit-camp-rows .tax-gen-camp-row')];
  const total = rows.reduce((s, tr) => s + (parseFloat(tr.dataset.supply) || 0), 0);
  const el = document.getElementById('tax-edit-camp-summary');
  if (el) el.textContent = `캠페인 ${rows.length}건 · 참조 공급가액 ${total.toLocaleString()}원`;
}
// 추가 가능한 캠페인 — 캠페인 선택 화면(openTaxAutoGen)과 같은 기준: 정산 데이터가 있고, 같은 발행구분으로
// 다른 세금계산서에 아직 안 걸린 캠페인. 이 그룹에 원래 걸려 있던 캠페인(뺐다가 다시 넣는 경우)은 허용.
function _taxEditCampEligible(c, taxType, gid) {
  if (!_taxIsSettled(c)) return false;
  const inThisGroup = TAX_DATA.some(t => _taxGroupId(t) === gid && t.campaignId === c.id);
  if (inThisGroup) return true;
  const sameType = t => taxType === 'media' ? t.taxType === 'media' : (t.taxType === 'adv' || !t.taxType);
  if (TAX_DATA.some(t => t.campaignId === c.id && sameType(t))) return false;
  if (taxType === 'media') {
    if (c.taxMediaReq) return false;
    if (MEDIA_DATA.find(m => m.company === c.media)?.taxYn === false) return false;
  } else if (c.taxAdvReq) return false;
  return true;
}
function taxEditCampRender() {
  const q    = (document.getElementById('tax-edit-camp-text')?.value || '').trim().toLowerCase();
  const list = document.getElementById('tax-edit-camp-list');
  const card = document.querySelector('#tax-gen-step2-container .tax-gen-group-card');
  if (!list || !card || _taxEditGid == null) return;
  delete _comboNavIdx['tax-edit-camp-list'];
  const taxType = card.dataset.taxtype || 'adv';
  const already = new Set([...document.querySelectorAll('#tax-edit-camp-rows .tax-gen-camp-row')].map(tr => tr.dataset.cid));
  const hits = DATA.filter(c => !already.has(c.id) && (!q || _stlQMatch(c, q)) && _taxEditCampEligible(c, taxType, _taxEditGid)).slice(0, 30);
  list.innerHTML = hits.length ? hits.map(c => `<div class="combo-item" onmousedown="taxEditCampAdd('${c.id}')">
      <span style="font-weight:600;">${_escHtml(_cName(c))}</span>
      <span style="color:var(--text3);font-size:11px;margin-left:6px;">${_escHtml(c.id||'')} · ${_escHtml(c.product||'')} · ${(c.date || '').slice(0, 7)} · ${_escHtml(c.seller||c.adv||'')}</span>
    </div>`).join('')
    : `<div style="padding:8px 10px;font-size:12px;color:var(--text3);">추가할 수 있는 캠페인이 없습니다 (정산 데이터가 없거나 이미 다른 세금계산서에 요청된 캠페인은 제외)</div>`;
  list.style.display = 'block';
}
function taxEditCampClose() {
  const list = document.getElementById('tax-edit-camp-list');
  if (list) list.style.display = 'none';
}
function taxEditCampAdd(cid) {
  const c    = DATA.find(x => x.id === cid);
  const card = document.querySelector('#tax-gen-step2-container .tax-gen-group-card');
  const body = document.getElementById('tax-edit-camp-rows');
  if (!c || !card || !body) return;
  if (body.querySelector(`.tax-gen-camp-row[data-cid="${cid}"]`)) { taxEditCampClose(); return; }
  const stl = _stlAmt(c);
  const supply = (card.dataset.taxtype === 'media' ? stl.buyAmt : stl.amt) || 0;
  body.insertAdjacentHTML('beforeend', _taxEditCampRowHtml({
    cid, month: _taxMonthLabel(c), product: c.product, name: _cName(c), supply, manager: c.ops,
  }));
  document.getElementById('tax-edit-camp-text').value = '';
  taxEditCampClose();
  _taxEditCampSummary();
}
function taxEditCampRemove(btn) {
  btn.closest('tr')?.remove();
  _taxEditCampSummary();
}

async function confirmTaxEdit() {
  if (!_taxEditGid) return;
  // 기존 레코드 파악 (아직 삭제하지 않음)
  const existing = TAX_DATA.filter(t => _taxGroupId(t) === _taxEditGid);
  // 완료된 그룹은 일반 수정 경로로 절대 들어오면 안 됨 (수정발행 등록으로만 처리) — 방어적 가드
  if (existing.length > 0 && existing[0].taxStatus === '완료') {
    alert('완료된 세금계산서는 직접 수정할 수 없습니다. "수정발행 등록"을 이용해주세요.');
    return;
  }
  const _saveBtn = document.querySelector('#tax-gen-step2 .modal-foot .btn-primary');
  if (_saveBtn) { _saveBtn.disabled = true; _saveBtn.textContent = '저장 중…'; }
  try {
  const commonReq = document.getElementById('tax-gen-common-req')?.value || '';
  const card = document.querySelector('#tax-gen-step2-container .tax-gen-group-card');
  if (!card) return;

  const issDate   = card.querySelector('.tax-gen-iss')?.value    || '';
  const payDue    = card.querySelector('.tax-gen-paydue')?.value || '';
  const paidChk   = card.querySelector('.tax-gen-paid-chk')?.checked || false;
  const payInDate = card.dataset.payInDate || null;
  const taxType   = card.dataset.taxtype   || 'adv';
  const company   = card.querySelector('.tax-gen-company')?.value.trim() || card.dataset.company || '';
  const cardBizName = card.querySelector('.tax-gen-bizname')?.value.trim() || '';

  const origMap  = {};
  existing.forEach(t => { origMap[t.id] = t; });

  const groupId = _taxEditGid;
  const commonFields = {
    groupId, taxType, company,
    correctionOf: existing[0]?.correctionOf ?? null,
    reqDate:    commonReq,
    issueDate:  issDate,
    payDue:     paidChk ? '' : payDue,
    paid:       paidChk ? '완료' : null,
    payInDate:  paidChk ? (payInDate || null) : null,
    unpaid:     paidChk ? 0 : null,
  };

  const newItems = [];
  let nextNewId = _taxNextId(); // ID를 미리 확보해 순차 증가 (TAX_DATA push 없이도 중복 방지)

  // Build manual rows
  const manualRows = [...card.querySelectorAll('.tax-gen-manual-row')];
  for (const tr of manualRows) {
    const y       = tr.querySelector('.tax-gen-m-year')?.value   || '';
    const m       = tr.querySelector('.tax-gen-m-mon')?.value    || '';
    const month   = (y && m) ? `${y}년${parseInt(m)}월` : '';
    const content = tr.querySelector('.tax-gen-m-content')?.value.trim() || '';
    const supply  = parseFloat(tr.dataset.supply) || 0;
    const email   = tr.querySelector('.tax-gen-m-email')?.value.trim()  || '';
    const memo    = tr.querySelector('.tax-gen-m-memo')?.value.trim()   || '';
    if (!content && !supply) continue;
    const origTid  = parseInt(tr.dataset.tid) || null;
    const origItem = origTid ? origMap[origTid] : null;
    newItems.push({
      id: nextNewId++, ...commonFields,
      campaignId: null,
      createdBy: currentUser?.name || '',
      manager: origItem?.manager || '',
      month, content, supplyAmt: supply,
      vatAmt: _taxVatAmt(supply),
      contactEmail: email, memo,
      bizName: cardBizName || (taxType === 'adv' ? company : (MEDIA_DATA.find(mm => mm.company === company)?.invoiceTo || company)),
      taxStatus: origItem?.taxStatus || '',
    });
  }

  // 부가세포함 합계 칸을 사용자가 직접 고쳤으면 차액을 마지막 수동입력 행에 얹는다(2026-09-01).
  // 이 시점의 newItems는 전부 manualRows에서 만든 항목뿐이라(ref rows는 아래에서 추가됨) 그대로 대상.
  {
    const vatTotalInput = parseFloat((document.getElementById('tax-gen-m-vat-0')?.value || '').toString().replace(/,/g, '')) || 0;
    if (newItems.length && vatTotalInput > 0) {
      const naturalVatSum = newItems.reduce((s, t) => s + t.vatAmt, 0);
      const diff = vatTotalInput - naturalVatSum;
      if (diff !== 0) newItems[newItems.length - 1].vatAmt += diff;
    }
  }

  // 캠페인 행 — 기존 행(data-tid)은 원본 값 유지, 새로 추가한 행(data-cid만)은 캠페인 정산값으로 새로 만든다.
  // isRef는 캠페인 선택 화면(confirmTaxAutoGen)과 같은 규칙: 수동 항목이 있으면 참조(true), 없으면 캠페인
  // 항목 자체가 본 항목(undefined). 수동 항목을 다 지우거나 새로 넣어도 그룹 모양이 일관되게 유지된다.
  const hasManual = newItems.length > 0;
  const campRows = [...card.querySelectorAll('.tax-gen-camp-row')];
  const newLinkedCids = [];
  for (const tr of campRows) {
    const origTid  = parseInt(tr.dataset.tid);
    const origItem = origTid ? origMap[origTid] : null;
    const cid      = origItem?.campaignId || tr.dataset.cid;
    const camp     = DATA.find(c => c.id === cid);
    if (!cid || (!origItem && !camp)) continue;
    newLinkedCids.push(cid);
    const bizName = cardBizName || (taxType === 'adv'
      ? (camp?.seller || camp?.adv || company)
      : (MEDIA_DATA.find(mm => mm.company === camp?.media)?.invoiceTo || camp?.media || company));
    let supply, vat, extra;
    if (origItem) {
      // 참조(isRef) 항목은 발행 전엔 라이브 계산값을 보여주므로, 본 항목으로 바뀔 수도 있는 저장 시점엔 그 값으로 확정
      supply = _taxRefSupplyAmt(origItem);
      vat    = supply === (origItem.supplyAmt || 0) ? (origItem.vatAmt || 0) : _taxVatAmt(supply);
      extra  = { manager: origItem.manager || '', month: origItem.month || '', content: origItem.content || '',
                 contactEmail: origItem.contactEmail || '', memo: origItem.memo || '', taxStatus: origItem.taxStatus || '' };
    } else {
      supply = parseFloat(tr.dataset.supply) || 0;
      vat    = _taxVatAmt(supply);
      extra  = { manager: camp.ops || '', month: _taxMonthLabel(camp), content: _taxContentAuto(camp),
                 contactEmail: '', memo: '', taxStatus: '' };
    }
    newItems.push({
      id: nextNewId++, ...commonFields, ...extra,
      campaignId: cid, ...(hasManual ? { isRef: true } : {}), // undefined 값은 Firestore set()에서 거부될 수 있어 키 자체를 뺌
      createdBy: currentUser?.name || '',
      supplyAmt: supply, vatAmt: vat,
      bizName,
    });
  }
  if (!newItems.length) {
    alert('남은 항목이 없습니다. 요청 전체를 지우려면 목록에서 "삭제"를 이용해주세요.');
    return;
  }

  // ① 새 레코드 Firebase 저장 먼저 — 성공해야만 기존 것 삭제
  await Promise.all(newItems.map(t => _fbSaveTax(t)));

  // ② 저장 성공 후 기존 레코드 삭제
  await Promise.all(existing.map(t => _fbDeleteTax(t.id)));

  // ③ 이중발행 방지 플래그 정리 — 뺀 캠페인은 해제, 새로 넣은 캠페인은 설정(openTaxReg 저장과 같은 방식)
  const oldLinkedCids = [...new Set(existing.filter(t => t.campaignId).map(t => t.campaignId))];
  const flagKey = taxType === 'media' ? 'taxMediaReq' : 'taxAdvReq';
  oldLinkedCids.filter(cid => !newLinkedCids.includes(cid)).forEach(cid => {
    const c = DATA.find(x => x.id === cid);
    if (!c) return;
    c[flagKey] = false;
    _fbSaveCampaign(c);
  });
  newLinkedCids.filter(cid => !oldLinkedCids.includes(cid)).forEach(cid => {
    const c = DATA.find(x => x.id === cid);
    if (!c) return;
    c[flagKey] = true;
    _fbSaveCampaign(c);
  });

  // TAX_DATA는 onSnapshot이 자동으로 갱신 — 수동 조작 제거 (중복 방지)
  _taxEditGid = null;
  _usageLogAction('taxAutoGenSaved');
  closeModal('modalTaxAutoGen');
  renderTaxList();
  toast('✓ 수정되었습니다', 'ok');
  } finally {
    if (_saveBtn) { _saveBtn.disabled = false; _saveBtn.textContent = '저장'; }
  }
}

async function confirmTaxAutoGen() {
  const commonReq = document.getElementById('tax-gen-common-req')?.value || '';
  if (!commonReq) { alert('발행요청일자를 입력해주세요.'); return; }
  const _regBtn = document.querySelector('#tax-gen-step2 .modal-foot .btn-primary');
  if (_regBtn) { _regBtn.disabled = true; _regBtn.textContent = '등록 중…'; }

  const _savedItems = []; // 알림용 추적
  const cards = [...document.querySelectorAll('.tax-gen-group-card')];

  for (const card of cards) {
    const issDate       = card.querySelector('.tax-gen-iss')?.value    || '';
    const payDue        = card.querySelector('.tax-gen-paydue')?.value || '';
    const paidChk       = card.querySelector('.tax-gen-paid-chk')?.checked || false;
    const payInDate     = card.dataset.payInDate || null;
    const cardCompany   = card.querySelector('.tax-gen-company')?.value.trim() || card.dataset.company || '';
    const cardTaxType   = card.dataset.taxtype   || 'adv';
    const cardBizName   = card.querySelector('.tax-gen-bizname')?.value.trim() || '';
    const manualRows    = [...card.querySelectorAll('.tax-gen-manual-row')];
    const campRows      = [...card.querySelectorAll('.tax-gen-camp-row')];
    if (!manualRows.length && !campRows.length) continue;

    const groupId = _taxNextGroupId();

    // 수동 입력 항목 — 부가세포함 합계를 사용자가 직접 고쳤을 수 있어서, 일단 배열에 모아
    // 자동계산 합계와 비교한 뒤 차액을 마지막 행에 얹고 나서 저장한다(2026-09-01).
    const cardManualItems = [];
    for (const tr of manualRows) {
      const y       = tr.querySelector('.tax-gen-m-year')?.value    || '';
      const m       = tr.querySelector('.tax-gen-m-mon')?.value     || '';
      const month   = (y && m) ? `${y}년${parseInt(m)}월` : '';
      const content = tr.querySelector('.tax-gen-m-content')?.value.trim() || '';
      const supply  = parseFloat(tr.dataset.supply) || 0;
      const email   = tr.querySelector('.tax-gen-m-email')?.value.trim()   || '';
      const memo    = tr.querySelector('.tax-gen-m-memo')?.value.trim()    || '';
      if (!content && !supply) continue;
      cardManualItems.push({
        id: _taxNextId(), groupId, campaignId: null,
        taxType: cardTaxType, createdBy: currentUser?.name || '',
        manager: '', month, reqDate: commonReq, issueDate: issDate,
        taxStatus: '',
        payDue:    paidChk ? '' : payDue,
        paid:      paidChk ? '완료' : null,
        payInDate: paidChk ? (payInDate || null) : null,
        unpaid:    paidChk ? 0 : null,
        company: cardCompany, bizName: cardBizName || (cardTaxType === 'adv' ? cardCompany : (MEDIA_DATA.find(mm => mm.company === cardCompany)?.invoiceTo || cardCompany)),
        content, supplyAmt: supply, vatAmt: _taxVatAmt(supply),
        contactEmail: email, memo
      });
    }
    {
      const vatTotalInput = parseFloat((document.getElementById(`tax-gen-m-vat-${card.dataset.gi}`)?.value || '').toString().replace(/,/g, '')) || 0;
      if (cardManualItems.length && vatTotalInput > 0) {
        const naturalVatSum = cardManualItems.reduce((s, t) => s + t.vatAmt, 0);
        const diff = vatTotalInput - naturalVatSum;
        if (diff !== 0) cardManualItems[cardManualItems.length - 1].vatAmt += diff;
      }
    }
    for (const t of cardManualItems) {
      TAX_DATA.push(t);
      await _fbSaveTax(t);
      _savedItems.push(t);
    }

    // 캠페인 연결 항목 저장
    for (const tr of campRows) {
      const cid     = tr.dataset.cid;
      const taxType = tr.dataset.taxtype;
      const c       = DATA.find(x => x.id === cid);
      if (!c) continue;

      const existing = TAX_DATA.find(t => t.campaignId===cid && t.taxType===taxType);
      if (existing && existing.taxStatus==='완료') continue;

      const supply   = parseInt(tr.dataset.supply) || (taxType === 'media' ? (_stlAmt(c).buyAmt||0) : (_stlAmt(c).amt||0));
      const email    = tr.querySelector('.tax-gen-email')?.value.trim() || '';
      const memo     = tr.querySelector('.tax-gen-memo')?.value.trim()  || '';
      const mediaRec = MEDIA_DATA.find(m => m.company === c.media);
      const company  = cardCompany || (taxType==='adv' ? (c.seller||c.adv||'') : (c.media || ''));
      const bizName  = cardBizName || (taxType==='adv' ? (c.seller||c.adv||'') : (mediaRec?.invoiceTo || c.media || ''));

      const t = {
        id: _taxNextId(), groupId,
        campaignId: c.id, taxType,
        createdBy: currentUser?.name || '',
        manager:   c.ops || '',
        month:     _taxMonthLabel(c),
        reqDate: commonReq, issueDate: issDate,
        taxStatus: '',
        payDue:    paidChk ? '' : payDue,
        paid:      paidChk ? '완료' : null,
        payInDate: paidChk ? (payInDate || null) : null,
        unpaid:    paidChk ? 0 : null,
        company, content: _taxContentAuto(c), bizName,
        supplyAmt: supply, vatAmt: _taxVatAmt(supply),
        contactEmail: email, memo,
        isRef: manualRows.length > 0 ? true : undefined
      };

      // 레코드 저장 먼저 — 성공 후에만 플래그 세팅
      TAX_DATA.push(t);
      await _fbSaveTax(t);
      _savedItems.push(t);

      if (taxType==='adv')   c.taxAdvReq   = true;
      if (taxType==='media') c.taxMediaReq = true;
      _fbSaveCampaign(c);
    }
  }

  // 불러오기 완료 후 wonjoon에게 알림 1개 (본인이 wonjoon이 아닌 경우만)
  if (_savedItems.length > 0 && currentUser?.id !== 'wonjoon') {
    const companies = [...new Set(_savedItems.map(t => t.company).filter(Boolean))];
    const companyStr = companies.length === 1 ? companies[0] : (companies[0] || '');
    const firstGid = _savedItems[0]?.groupId;
    const body = _notifBody('tax_new', companyStr, '', _savedItems.length, firstGid);
    if (body) _fbSaveNotification('wonjoon', 'tax_new', body, { gid: firstGid, actorName: currentUser?.name });
  }
  _usageLogAction('taxAutoGenSaved');
  closeModal('modalTaxAutoGen');
  if (_regBtn) { _regBtn.disabled = false; _regBtn.textContent = '등록'; }
  const _now = new Date();
  const elY = document.getElementById('tax-year');
  const elM = document.getElementById('tax-month');
  if (elY) elY.value = String(_now.getFullYear());
  if (elM) elM.value = '';
  renderTaxList();
}

// ══════════════════════════════════════════
// 알림 (NOTIFICATIONS)
// ══════════════════════════════════════════

function _notifBody(type, company, content, count, gid) {
  const label = gid ? `[${_taxGroupLabel(gid)}] ` : '';
  const subject = content ? `${company} / ${content}` : company;
  if (type === 'tax_issue')          return `${label}${subject}에 대한 세금계산서 발행이 완료되었습니다.`;
  if (type === 'tax_issue_cancel')   return `${label}${subject}에 대한 세금계산서 발행 완료가 취소되었습니다.`;
  if (type === 'tax_payment')        return `${label}${subject}에 대한 입금이 완료되었습니다.`;
  if (type === 'tax_payment_cancel') return `${label}${subject}에 대한 입금 완료가 취소되었습니다.`;
  if (type === 'tax_new') {
    const name = currentUser?.name || '';
    return `${label}${name}님이 ${company} 세금계산서 발행을 요청했습니다.`;
  }
  if (type === 'tax_note_camp') return `${label}${content} 캠페인이 ${company} 세금계산서 건과 관련 있다고 표시되었습니다.`;
  return '';
}

async function _fbSaveNotification(toUserId, type, body, meta) {
  if (!window._db || !toUserId) return;
  const id = 'notif_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
  const notif = { id, toUserId, type, body, meta: meta || {}, createdAt: new Date().toISOString(), read: false };
  try { await window._db.collection('notifications').doc(id).set(notif); }
  catch(e) { console.error('[FB] 알림 저장 실패:', e); }
}

async function notifDeleteAll() {
  if (!window._db) return;
  if (!NOTIFICATIONS.length) return;
  if (!confirm('모든 알림을 삭제하시겠습니까?')) return;
  const toDelete = [...NOTIFICATIONS];
  NOTIFICATIONS.length = 0;
  _renderNotifList();
  _updateNotifBadge();
  for (const n of toDelete) {
    try { await window._db.collection('notifications').doc(n.id).delete(); }
    catch(e) {}
  }
}

async function notifDeleteOne(id) {
  if (!window._db) return;
  if (!confirm('이 알림을 삭제하시겠습니까?')) return;
  const idx = NOTIFICATIONS.findIndex(n => n.id === id);
  if (idx !== -1) NOTIFICATIONS.splice(idx, 1);
  _renderNotifList();
  _updateNotifBadge();
  try { await window._db.collection('notifications').doc(id).delete(); }
  catch(e) { console.error('[FB] 알림 삭제 실패:', e); }
}

async function notifMarkAllRead() {
  if (!window._db) return;
  const unread = NOTIFICATIONS.filter(n => !n.read);
  for (const n of unread) {
    try { await window._db.collection('notifications').doc(n.id).update({ read: true }); }
    catch(e) {}
  }
}

function _updateNotifBadge() {
  const cnt = NOTIFICATIONS.filter(n => !n.read).length;
  const badge = document.getElementById('notif-badge');
  if (!badge) return;
  if (cnt > 0) { badge.style.display = ''; badge.textContent = cnt > 99 ? '99+' : cnt; }
  else { badge.style.display = 'none'; }
}

function _renderNotifList() {
  const el = document.getElementById('notif-list');
  if (!el) return;
  if (!NOTIFICATIONS.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:13px;padding:40px 0;">알림이 없습니다.</div>';
    return;
  }
  // 일지 관련 알림(pl_*)에만 로그ID가 있으면 그 로그로 바로 이동하는 지름길 버튼을 붙인다.
  // 다른 타입(세금계산서 등)은 대상 화면이 제각각이라 전체 알림에 클릭 동작을 일괄로 주지 않았다.
  const PL_NOTIF_TYPES = new Set(['pl_comment', 'pl_resolved', 'pl_response', 'pl_edit', 'pl_related', 'pl_mention', 'pl_collab']);
  el.innerHTML = NOTIFICATIONS.map(n => {
    const dt = n.createdAt ? new Date(n.createdAt) : null;
    const timeStr = dt ? `${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}` : '';
    const logId = PL_NOTIF_TYPES.has(n.type) ? n.meta?.logId : null;
    // 캠페인 단위 알림(perf_missing: CPA 성과입력 누락, dashboard-functions의 remindMissingPerf가 생성)은 캠페인 상세로
    const campId = n.type === 'perf_missing' ? n.meta?.campaignId : null;
    const jumpBtn = logId ? `<span style="flex-shrink:0;color:var(--accent);font-weight:700;cursor:pointer;font-size:12px;" onclick="event.stopPropagation();closeModal('modalNotif');plJumpToLog('${logId}')">일지 보기 →</span>`
      : campId ? `<span style="flex-shrink:0;color:var(--accent);font-weight:700;cursor:pointer;font-size:12px;" onclick="event.stopPropagation();_notifOpenCampaign('${_escHtml(campId)}')">캠페인 보기 →</span>` : '';
    const delBtn = `<span style="flex-shrink:0;color:var(--text3);cursor:pointer;font-size:14px;" title="삭제" onclick="event.stopPropagation();notifDeleteOne('${n.id}')">×</span>`;
    return `<div style="display:flex;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border);${n.read ? '' : 'background:var(--primary-light);'}">
      <div style="flex-shrink:0;margin-top:4px;">
        <div style="width:8px;height:8px;border-radius:50%;background:${n.read ? 'var(--border)' : 'var(--primary)'};"></div>
      </div>
      <div style="flex:1;min-width:0;">
        <div class="pl-notif-body" style="font-size:13px;color:var(--text1);line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;" title="${_escHtml(n.body)}">${_escHtml(n.body)}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:3px;">${timeStr}</div>
      </div>
      ${jumpBtn}
      ${delBtn}
    </div>`;
  }).join('');
}

function _notifOpenCampaign(campaignId) {
  const idx = DATA.findIndex(c => c.id === campaignId);
  if (idx === -1) { toast('해당 캠페인을 찾을 수 없습니다', 'warn'); return; }
  closeModal('modalNotif');
  openDetail(idx);
}

function openNotifModal() {
  _renderNotifList();
  openModal('modalNotif');
  // 모달 열면 모두 읽음
  const unread = NOTIFICATIONS.filter(n => !n.read);
  if (unread.length) notifMarkAllRead();
}

function _fbWatchNotifications() {
  if (!window._db || !currentUser) return;
  if (_notifUnsub) { _notifUnsub(); _notifUnsub = null; }
  _notifUnsub = window._db.collection('notifications')
    .where('toUserId', '==', currentUser.id)
    .onSnapshot(snap => {
      NOTIFICATIONS.length = 0;
      snap.forEach(d => NOTIFICATIONS.push(d.data()));
      NOTIFICATIONS.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      _updateNotifBadge();
      if (document.getElementById('modalNotif')?.classList.contains('active')) _renderNotifList();
    }, e => console.error('[FB] 알림 구독 실패:', e));
}

// ══════════════════════════════════════════
// FIREBASE — 캠페인 연동
// ══════════════════════════════════════════

// 캠페인 연도 인덱스 — DATA를 windowing(최근 범위만 구독)해도 "어느 연도에 데이터가 있는지"를
// 알아야 하는 화면(월별 탭 등)이 전체를 안 읽고도 정확한 연도 목록을 가질 수 있게, 초경량 별도 문서로 관리.
let _campKnownYears = [];
function _fbWatchCampaignYears() {
  if (!window._db) return;
  window._db.collection('settings').doc('campaignYears').onSnapshot(doc => {
    _campKnownYears = (doc.exists && doc.data().years) ? doc.data().years.slice().sort((a, b) => a - b) : [];
    if (document.getElementById('screen-monthly')?.classList.contains('active') && typeof renderMonthly === 'function') renderMonthly();
    if (document.getElementById('screen-kpi')?.classList.contains('active')) {
      const yr = document.getElementById('kpi-year');
      if (yr && typeof _kpiYearOptions === 'function') yr.innerHTML = _kpiYearOptions();
    }
  }, e => console.error('[FB] 캠페인 연도 인덱스 구독 실패:', e));
}

// 캠페인 1건 Firestore에 저장 (등록/수정)
async function _fbSaveCampaign(c) {
  if (!window._db) return;
  try {
    await window._db.collection('campaigns').doc(c.id).set(c);
    const year = +((c.date || '').slice(0, 4));
    if (year && !_campKnownYears.includes(year)) {
      await window._db.collection('settings').doc('campaignYears').set({ years: firebase.firestore.FieldValue.arrayUnion(year) }, { merge: true });
    }
  } catch(e) {
    console.error('[FB] 캠페인 저장 실패:', e);
  }
}

// 캠페인 1건 Firestore에서 삭제
async function _fbDeleteCampaign(id) {
  if (!window._db) return;
  try {
    await window._db.collection('campaigns').doc(id).delete();
  } catch(e) {
    console.error('[FB] 캠페인 삭제 실패:', e);
  }
}

// 삭제된 캠페인 보관 — 문서 키를 타임스탬프 기반으로 생성해 누적 보관
async function _fbSaveDeletedCampaign(c) {
  if (!window._db) return;
  try {
    const docKey = `del_${c.id}_${Date.now()}`;
    await window._db.collection('deleted_campaigns').doc(docKey).set(c);
  } catch(e) { console.error('[FB] 삭제이력 저장 실패:', e); }
}

// 삭제된 캠페인 목록 조회 — Firestore 문서 ID(_docId)를 함께 반환
async function _fbLoadDeletedCampaigns() {
  if (!window._db) return [];
  try {
    const snap = await window._db.collection('deleted_campaigns').get();
    const list = [];
    snap.forEach(d => list.push({ ...d.data(), _docId: d.id }));
    return list.sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
  } catch(e) { console.error('[FB] 삭제이력 로드 실패:', e); return []; }
}

// 삭제된 캠페인 복구 — docId = Firestore 문서 ID (del_xxx_timestamp)
async function _fbRestoreDeletedCampaign(docId) {
  if (!window._db) return;
  const snap = await window._db.collection('deleted_campaigns').doc(docId).get();
  if (!snap.exists) return;
  const c = { ...snap.data() };
  const campaignId = c.id;
  delete c.deletedAt; delete c.deletedBy; delete c._docId;
  await window._db.collection('campaigns').doc(campaignId).set(c);
  await window._db.collection('deleted_campaigns').doc(docId).delete();
}

// 완전삭제 — docId = Firestore 문서 ID
async function _fbPurgeDeletedCampaign(docId) {
  if (!window._db) return;
  await window._db.collection('deleted_campaigns').doc(docId).delete();
}

// ── 삭제이력 모달 ──
async function openDeletedListModal() {
  openModal('modalDeletedList');
  const body = document.getElementById('deleted-list-body');
  body.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">로딩 중...</div>';
  const list = await _fbLoadDeletedCampaigns();
  if (!list.length) {
    body.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">삭제된 캠페인이 없습니다.</div>';
    return;
  }
  body.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:var(--surface2);position:sticky;top:0;">
          <th style="padding:8px 12px;text-align:left;font-weight:600;border-bottom:1px solid var(--border);">삭제일시</th>
          <th style="padding:8px 12px;text-align:left;font-weight:600;border-bottom:1px solid var(--border);">캠페인ID</th>
          <th style="padding:8px 12px;text-align:left;font-weight:600;border-bottom:1px solid var(--border);">캠페인명</th>
          <th style="padding:8px 12px;text-align:left;font-weight:600;border-bottom:1px solid var(--border);">매출처</th>
          <th style="padding:8px 12px;text-align:left;font-weight:600;border-bottom:1px solid var(--border);">삭제자</th>
          <th style="padding:8px 12px;text-align:center;font-weight:600;border-bottom:1px solid var(--border);"></th>
        </tr>
      </thead>
      <tbody>
        ${list.map(c => `
        <tr style="border-bottom:1px solid var(--border);" id="del-row-${c._docId}">
          <td style="padding:8px 12px;color:var(--text3);">${c.deletedAt || '—'}</td>
          <td style="padding:8px 12px;color:var(--text3);font-family:ui-monospace,monospace;">${_escHtml(c.id || '—')}</td>
          <td style="padding:8px 12px;font-weight:600;">${_escHtml(_cName(c))}</td>
          <td style="padding:8px 12px;">${_escHtml(c.seller || c.adv || '—')}</td>
          <td style="padding:8px 12px;">${_escHtml(c.deletedBy || '—')}</td>
          <td style="padding:8px 12px;text-align:center;white-space:nowrap;display:flex;gap:6px;justify-content:center;">
            <button class="btn btn-outline btn-sm" onclick="restoreDeletedCampaign('${c._docId}')">복구</button>
            <button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="purgeDeletedCampaign('${c._docId}')">완전삭제</button>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>`;
}

async function restoreDeletedCampaign(docId) {
  if (!confirm('이 캠페인을 복구하겠습니까?')) return;
  await _fbRestoreDeletedCampaign(docId);
  document.getElementById('del-row-' + docId)?.remove();
  const rows = document.querySelectorAll('#deleted-list-body tbody tr');
  if (!rows.length) {
    document.getElementById('deleted-list-body').innerHTML =
      '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">삭제된 캠페인이 없습니다.</div>';
  }
  toast('✓ 캠페인이 복구되었습니다', 'ok');
}

async function purgeDeletedCampaign(docId) {
  if (!confirm('완전삭제 시 복구가 불가능합니다. 계속하겠습니까?')) return;
  await _fbPurgeDeletedCampaign(docId);
  document.getElementById('del-row-' + docId)?.remove();
  const rows = document.querySelectorAll('#deleted-list-body tbody tr');
  if (!rows.length) {
    document.getElementById('deleted-list-body').innerHTML =
      '<div style="text-align:center;color:var(--text3);padding:32px;font-size:13px;">삭제된 캠페인이 없습니다.</div>';
  }
  toast('🗑 완전삭제 되었습니다', 'err');
}

// ══════════════════════════════════════════
// 백업 / 복원
// ══════════════════════════════════════════

const _BACKUP_COLLECTIONS = [
  'campaigns', 'deleted_campaigns', 'sellers', 'media',
  'pipeline', 'taxInvoices', 'users', 'history', 'invoiceImages'
];

async function backupDB() {
  if (!currentUser?.isAdmin) return;
  if (!window._db) return;
  toast('백업 준비 중...', 'ok');
  try {
    const backup = { _backupAt: new Date().toISOString(), _version: '1.0' };
    for (const col of _BACKUP_COLLECTIONS) {
      const snap = await window._db.collection(col).get();
      backup[col] = snap.docs.map(d => ({ _docId: d.id, ...d.data() }));
    }
    // settings/pipeline_targets 별도 처리
    const settingsSnap = await window._db.collection('settings').doc('pipeline_targets').get();
    backup['settings'] = { pipeline_targets: settingsSnap.exists ? settingsSnap.data() : null };

    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `braincube_backup_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const total = _BACKUP_COLLECTIONS.reduce((s, col) => s + (backup[col]?.length || 0), 0);
    toast(`✓ 백업 완료 (${total}건)`, 'ok');
  } catch(e) {
    console.error('[backup]', e);
    toast('백업 실패', 'err');
  }
}

async function restoreDB(file) {
  if (!currentUser?.isAdmin || !file || !window._db) return;
  if (!confirm(`백업 파일(${file.name})로 복원하면 기존 데이터를 덮어씁니다.\n계속하시겠습니까?`)) return;

  toast('복원 중...', 'ok');
  try {
    const text = await file.text();
    const backup = JSON.parse(text);
    if (!backup._backupAt) throw new Error('올바른 백업 파일이 아닙니다.');

    let total = 0;
    for (const col of _BACKUP_COLLECTIONS) {
      const docs = backup[col] || [];
      // 500개씩 배치 커밋
      for (let i = 0; i < docs.length; i += 500) {
        const batch = window._db.batch();
        docs.slice(i, i + 500).forEach(({ _docId, ...data }) => {
          batch.set(window._db.collection(col).doc(_docId), data);
        });
        await batch.commit();
        total += Math.min(500, docs.length - i);
      }
    }
    // settings 복원
    if (backup.settings?.pipeline_targets) {
      await window._db.collection('settings').doc('pipeline_targets').set(backup.settings.pipeline_targets);
    }
    toast(`✓ 복원 완료 (${total}건)`, 'ok');
  } catch(e) {
    console.error('[restore]', e);
    toast('복원 실패: ' + e.message, 'err');
  }
}

// 기존 DATA 전체를 Firestore에 업로드 (최초 1회)
// Firestore 실시간 구독 — 캠페인
// ── campaigns windowing — 무료 플랜 읽기 한도 초과 대응 ──
// 예전엔 onSnapshot 하나가 컬렉션 전체를 무조건 구독했음(새로고침마다 전체 재읽기). 이제 기본은 최근
// 범위만 구독하고, KPI/정산/월별/캘린더/광고주상세처럼 특정 연도·광고주를 보는 화면에서만 그 범위를
// 추가로 구독한다(프로젝트일지 PL_LOGS의 _plWatchLogs/_plEnsureCompanyLoaded 패턴과 동일).
// 여러 구독(최근용 + 연도별 + 광고주별 + 전체)이 동시에 열릴 수 있어서, 예전처럼 "이 스냅샷으로 DATA를
// 통째로 교체"하면 서로 덮어써 버린다 — id 기준 Map에 병합한 뒤 DATA를 재구성하는 방식으로 바꿨다.
// (상태 변수 _campMap 등 5개는 파일 앞쪽 initRoute() 바로 위로 옮겨졌다 — 아래 "왜 여기 있나" 참고.)

function _campRecentCutoff() {
  // 넉넉하게 "현재연도 기준 2년 전 1/1"부터 — 전년 실적 비교 등 일반적인 조회는 대부분 이 기본 범위 안에서 해결됨
  return `${new Date().getFullYear() - 2}-01-01`;
}

// ── 서버 동기화 확인 (2026-11-24, Firestore 오프라인 캐시 도입과 함께) ──
// 캐시가 켜지면 새로고침 직후 구독이 '캐시 데이터'를 먼저 받는다. 캠페인·세금계산서·일지 번호는 불러온 목록의
// 최댓값+1로 만들고 그 번호 문서에 set(덮어쓰기)하므로, 캐시만 받은 1~2초 사이에 저장하면 그사이 다른 사람이
// 만든 같은 번호를 덮어쓸 수 있다 → 서버 데이터를 한 번 받기 전에는 새 번호 저장을 잠깐 막는다.
// 캐시가 꺼져 있으면(_fbPersistOn=false) 아무것도 막지 않아 지금까지와 동일.
// ※ 캐시 내용이 서버와 같으면 "캐시→서버 확인 완료"는 데이터 변화 없는 메타데이터 변화라, 구독에
//   includeMetadataChanges:true를 주지 않으면 fromCache:false 스냅샷이 영영 안 와서 저장이 계속 막혔다
//   (2026-11-24 "서버의 최신 데이터를 받는 중" 무한 반복 버그). 그래서 이 세 구독은 메타데이터 변화도 받고,
//   데이터 변화 없는 알림(_fbMetaOnly)은 표시만 하고 다시 그리지 않는다.
const _fbSynced = { campaigns: false, taxInvoices: false, projectLogs: false };
const _FB_META = { includeMetadataChanges: true };
function _fbMarkSynced(key, snap) {
  if (snap && snap.metadata && !snap.metadata.fromCache) _fbSynced[key] = true;
}
// 문서 내용 변화 없이 메타데이터(캐시→서버 확인, 저장 대기→완료)만 바뀐 알림인지
function _fbMetaOnly(snap) {
  return !!(snap && snap.docChanges && snap.docChanges().length === 0 && !snap.empty);
}
function _fbIdGuard(keys) {
  if (!window._fbPersistOn) return true;
  if (keys.every(k => _fbSynced[k])) return true;
  toast('서버의 최신 데이터를 받는 중이에요. 1~2초 뒤 다시 저장해 주세요.', 'warn');
  return false;
}

function _campApplySnapshot(snap) {
  _fbMarkSynced('campaigns', snap);
  if (_fbMetaOnly(snap)) return;
  snap.docChanges().forEach(ch => {
    if (ch.type === 'removed') _campMap.delete(ch.doc.id);
    else _campMap.set(ch.doc.id, ch.doc.data());
  });
  DATA.length = 0;
  DATA.push(..._campMap.values());
  DATA.sort((a, b) => (b.regDate || '').localeCompare(a.regDate || ''));
  _campRecalcNextNum();
  // 새로고침 시 캠페인 상세 복원 (최초 1회) — windowing으로 로드 범위 밖의 옛날 캠페인이면
  // 그 1건만 추가로 조회해서 링크가 깨지지 않게 한다.
  if (window._pendingDetailId) {
    const idx = DATA.findIndex(c => c.id === window._pendingDetailId);
    if (idx !== -1) {
      window._pendingDetailId = null;
      openDetail(idx);
      return;
    }
    if (window._db) {
      const pid = window._pendingDetailId;
      window._pendingDetailId = null; // 이번 한 번만 시도 — 실패해도 무한 재시도하지 않음
      window._db.collection('campaigns').doc(pid).get().then(doc => {
        if (!doc.exists) return;
        _campMap.set(doc.id, doc.data());
        DATA.length = 0;
        DATA.push(..._campMap.values());
        DATA.sort((a, b) => (b.regDate || '').localeCompare(a.regDate || ''));
        const idx2 = DATA.findIndex(c => c.id === pid);
        if (idx2 !== -1) openDetail(idx2);
      }).catch(e => console.error('[FB] 캠페인 단건 조회 실패:', e));
      return;
    }
  }
  // onSnapshot으로 DATA 재빌드 시 currentDetailIdx 재동기화 (stale index 방지)
  if (currentDetailId) {
    const newIdx = DATA.findIndex(c => c.id === currentDetailId);
    if (newIdx !== -1) currentDetailIdx = newIdx;
  }
  // 현재 활성 화면 재렌더
  const sid = document.querySelector('.screen.active')?.id;
  if (sid === 'screen-dashboard') renderDashboard();
  if (sid === 'screen-campaigns') {
    // 실시간 갱신(다른 사람 수정 등)으로 보던 페이지가 1페이지로 튀지 않게 유지
    const keepPage = currentPage;
    applyFilter(true);
    if (keepPage > 1) { currentPage = keepPage; renderTable(filtered); }
  }
  if (sid === 'screen-calendar')  renderCalendar();
  if (sid === 'screen-settlement') {
    _stlPopulateDynFilters();
    _stlSaveScroll();
    renderSettlement();
    _stlSetWrapHeight();
    _stlRestoreScroll();
  }
  if (sid === 'screen-monthly')   renderMonthly();
  if (sid === 'screen-perf')      initPerfScreen();
  if (sid === 'screen-kpi')       { renderKpi(); renderBepMonthlyTable(); }
  if (sid === 'screen-adreport' && typeof _rptPopulateSeller === 'function') _rptPopulateSeller();
}

function _fbWatchCampaigns() {
  if (!window._db || _campWatchStarted) return;
  _campWatchStarted = true;
  window._db.collection('campaigns').where('date', '>=', _campRecentCutoff())
    .onSnapshot(_FB_META, _campApplySnapshot, e => console.error('[FB] 캠페인 구독 실패:', e));
}
// 특정 연도가 기본 범위 밖이면(오래된 KPI/정산/월별/캘린더 조회) 그 연도만 추가 구독
function _campEnsureYearLoaded(year, containerId) {
  year = parseInt(year, 10);
  if (!year || _campFullyWatching || _campWatchedYears.has(year) || !window._db) return;
  _campWatchedYears.add(year);
  if (`${year}-01-01` >= _campRecentCutoff()) return; // 이미 기본(최근) 구독 범위 안 — 중복 구독 불필요
  _campSubscribeWithLoading(
    window._db.collection('campaigns').where('date', '>=', `${year}-01-01`).where('date', '<', `${year + 1}-01-01`),
    containerId
  );
}
// 광고주 상세(report.js)는 그 회사의 전체 이력이 필요 — seller/adv 필드가 혼용돼있어(예전 캠페인은
// adv만 있는 경우도 있음, applyFilter의 (c.seller||c.adv) 처리와 동일한 이유) 둘 다 구독해야 누락이 없다.
function _campEnsureCompanyLoaded(company, containerId) {
  if (!company || _campFullyWatching || _campWatchedCompanies.has(company) || !window._db) return;
  _campWatchedCompanies.add(company);
  _campSubscribeWithLoading(window._db.collection('campaigns').where('seller', '==', company), containerId);
  _campSubscribeWithLoading(window._db.collection('campaigns').where('adv', '==', company), containerId);
}
// 캠페인 목록의 자유 검색/전체보기처럼 기간으로 좁힐 수 없는 화면용 — 세션당 1회만 전체 구독
function _campEnsureFullyLoaded(containerId) {
  if (_campFullyWatching || !window._db) return;
  _campFullyWatching = true;
  _campSubscribeWithLoading(window._db.collection('campaigns'), containerId);
}

// ── 매출처 Firebase CRUD ──
async function _fbSaveSeller(s) {
  if (!window._db) return;
  const key = s.company.replace(/\//g, '_');
  try { await window._db.collection('sellers').doc(key).set(s); }
  catch(e) { console.error('[FB] 매출처 저장 실패:', e); }
}
async function _fbDeleteSeller(company) {
  if (!window._db) return;
  const key = company.replace(/\//g, '_');
  try { await window._db.collection('sellers').doc(key).delete(); }
  catch(e) { console.error('[FB] 매출처 삭제 실패:', e); }
}
// 매출처 소프트 삭제(백업) — 문서 키가 회사명이라(이름=키), 이름 변경은 "삭제 후 재생성"으로
// 처리되는데 재생성이 중간에 끊기면 원본이 영구소실된다. 삭제 전에 항상 여기 먼저 백업해두면
// 콘솔로 복구할 여지가 남는다(2026-09-22, 실사고 직전까지 갔던 문제의 안전망).
async function _fbSaveDeletedSeller(s) {
  if (!window._db) return;
  try {
    const docKey = `del_${s.company.replace(/\//g, '_')}_${Date.now()}`;
    await window._db.collection('deleted_sellers').doc(docKey).set(s);
  } catch(e) { console.error('[FB] 매출처 삭제이력 저장 실패:', e); }
}
// Firestore 실시간 구독 — 매출처
function _fbWatchSellers() {
  if (!window._db) return;
  window._db.collection('sellers').onSnapshot(snap => {
    SELLER_DATA.length = 0;
    snap.forEach(d => SELLER_DATA.push(d.data()));
    _populateAdvFilter();
    if (typeof _rptPopulateSeller === 'function') _rptPopulateSeller();
    if (document.getElementById('screen-seller')?.classList.contains('active')) renderSellerList();
  }, e => console.error('[FB] 매출처 구독 실패:', e));
}

// ── 매체사 수정 이력 ──
const MEDIA_FIELD_LABELS = {
  company:'매체명', type:'유형', invoiceTo:'청구처', unit:'단가',
  contact:'담당자', tel:'연락처',
  bankHolder:'예금주명', bankName:'은행명', bankAccount:'계좌번호',
  c1Base:'수수료1 기준', c1Req:'수수료1 요청', c1Adj:'수수료1 조정', c1Reason:'수수료1 사유', note1:'메모1',
  c2Base:'수수료2 기준', c2Req:'수수료2 요청', c2Adj:'수수료2 조정', c2Reason:'수수료2 사유', note2:'메모2',
  excTarget:'예외 대상', excAdj:'예외 조정', createdAt:'등록일'
};
let _mediaLogs = []; // 로드된 이력 캐시

async function _fbSaveMediaLog(oldObj, newObj) {
  if (!window._db || !currentUser) return;
  const changes = [];
  Object.keys(MEDIA_FIELD_LABELS).forEach(k => {
    const before = String(oldObj[k] ?? '');
    const after  = String(newObj[k]  ?? '');
    if (before !== after) changes.push({ field: k, label: MEDIA_FIELD_LABELS[k], before, after });
  });
  if (!changes.length) return;
  const log = {
    company:   newObj.company,
    changedBy: currentUser.name,
    changedAt: new Date().toISOString(),
    changes
  };
  try { await window._db.collection('mediaLogs').add(log); }
  catch(e) { console.error('[FB] 매체사 이력 저장 실패:', e); }
}

let _mediaLogsCache = [];
async function openMediaLog() {
  openModal('modalMediaLog');
  document.getElementById('mediaLogBody').innerHTML = '<div style="padding:40px;text-align:center;color:var(--text3);">불러오는 중...</div>';
  try {
    const snap = await window._db.collection('mediaLogs').orderBy('changedAt','desc').limit(300).get();
    _mediaLogsCache = snap.docs.map(d => d.data());
  } catch(e) {
    _mediaLogsCache = [];
    console.error('[FB] 매체사 이력 조회 실패:', e);
  }
  // 필터 옵션 구성
  const companies = [...new Set(_mediaLogsCache.map(l => l.company))].sort((a,b) => a.localeCompare(b,'ko'));
  const sel = document.getElementById('mediaLogFilter');
  const cur = sel.value;
  sel.innerHTML = '<option value="">전체 매체사</option>' + companies.map(c => `<option value="${_escHtml(c)}">${_escHtml(c)}</option>`).join('');
  if (cur) sel.value = cur;
  renderMediaLog();
}

function renderMediaLog() {
  const filter = document.getElementById('mediaLogFilter')?.value || '';
  const logs = filter ? _mediaLogsCache.filter(l => l.company === filter) : _mediaLogsCache;
  const body = document.getElementById('mediaLogBody');
  if (!logs.length) {
    body.innerHTML = '<div style="padding:60px;text-align:center;color:var(--text3);font-size:13px;">수정 이력이 없습니다.</div>';
    return;
  }
  body.innerHTML = logs.map(l => {
    const dt = l.changedAt ? new Date(l.changedAt).toLocaleString('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}) : '—';
    const rows = (l.changes||[]).map(ch =>
      `<tr>
        <td style="padding:5px 12px;font-size:12px;color:var(--text2);white-space:nowrap;">${_escHtml(ch.label)}</td>
        <td style="padding:5px 12px;font-size:12px;color:var(--text3);max-width:200px;word-break:break-all;">${_escHtml(ch.before||'—')}</td>
        <td style="padding:5px 12px;font-size:14px;color:var(--text3);">→</td>
        <td style="padding:5px 12px;font-size:12px;color:var(--text);font-weight:600;max-width:200px;word-break:break-all;">${_escHtml(ch.after||'—')}</td>
      </tr>`
    ).join('');
    return `<div style="border-bottom:1px solid var(--border);padding:12px 20px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        <span style="font-size:13px;font-weight:700;color:var(--text);">${_escHtml(l.company)}</span>
        <span style="font-size:12px;color:var(--accent);font-weight:600;">${_escHtml(l.changedBy)}</span>
        <span style="font-size:11.5px;color:var(--text3);">${dt}</span>
        <span style="font-size:11px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:1px 8px;color:var(--text2);">${(l.changes||[]).length}개 항목 변경</span>
      </div>
      <table style="border-collapse:collapse;width:100%;background:var(--surface2);border-radius:6px;overflow:hidden;">
        <thead><tr style="background:var(--border);">
          <th style="padding:5px 12px;font-size:11px;color:var(--text3);text-align:left;font-weight:700;">항목</th>
          <th style="padding:5px 12px;font-size:11px;color:var(--text3);text-align:left;font-weight:700;">변경 전</th>
          <th style="padding:5px 12px;"></th>
          <th style="padding:5px 12px;font-size:11px;color:var(--text3);text-align:left;font-weight:700;">변경 후</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }).join('');
}

// ── 매체사 Firebase CRUD ──
async function _fbSaveMedia(m) {
  if (!window._db) return;
  const key = m.company.replace(/\//g, '_');
  try { await window._db.collection('media').doc(key).set(m); }
  catch(e) { console.error('[FB] 매체사 저장 실패:', e); }
}
async function _fbDeleteMedia(company) {
  if (!window._db) return;
  const key = company.replace(/\//g, '_');
  try { await window._db.collection('media').doc(key).delete(); }
  catch(e) { console.error('[FB] 매체사 삭제 실패:', e); }
}
// 매체 소프트 삭제(백업) — _fbSaveDeletedSeller와 같은 이유(이름=키라 이름 변경 시 삭제 후
// 재생성 도중 끊기면 영구소실 위험, 2026-09-22).
async function _fbSaveDeletedMedia(m) {
  if (!window._db) return;
  try {
    const docKey = `del_${m.company.replace(/\//g, '_')}_${Date.now()}`;
    await window._db.collection('deleted_media').doc(docKey).set(m);
  } catch(e) { console.error('[FB] 매체사 삭제이력 저장 실패:', e); }
}
function _populateMediaSelects() {
  const companies = MEDIA_DATA.map(m => m.company);
  ['fMedia', 'calFilterMedia', 'stl-fMedia'].forEach(id => {
    const hidden = document.getElementById(id);
    if (!hidden) return;
    if (!companies.includes(hidden.value)) _fcClear(id);
  });
}

// 관리자·시스템계정 이름 — 담당자 드롭다운(_populateSalesSelects)과 같은 기준. 기록에 남은 이름
// 문자열로 만든 필터(세금계산서 요청자, 프로젝트일지 작성자)에서 이 이름들을 빼는 용도(2026-10-14).
function _isSystemUserName(name) {
  return USERS.some(u => u.name === name && (u.isAdmin || u.id === 'user'));
}

function _populateSalesSelects() {
  const RANK_ORDER = ['이사','본부장','실장','팀장','일반'];
  // 퇴사자는(포함되는 목록 한정) 맨 끝으로 밀어낸다(2026-09-11, 사용자 요청).
  const sortUsers = list => list.sort((a, b) => {
    const activeIdx = u => u.isActive === false ? 1 : 0;
    if (activeIdx(a) !== activeIdx(b)) return activeIdx(a) - activeIdx(b);
    const ri = u => { const i = RANK_ORDER.indexOf(u.rank||'일반'); return i<0?99:i; };
    return ri(a) - ri(b) || (a.name||'').localeCompare(b.name||'', 'ko');
  });
  const base = USERS.filter(u => !u.isAdmin && u.id !== 'user');
  // 새로 담당자를 배정하는 곳(캠페인 등록/수정, 세금계산서 등록)은 퇴사자를 뺀다 — 이미 지나간
  // 과거 기록의 담당자 표시는 그 기록 자체(name 문자열)에 남아있어 영향 없다. 반대로 "필터"는
  // 과거 기록을 찾아보는 용도라 퇴사자도 그대로 포함한다(2026-09-11, 퇴사자 처리 기능 추가).
  const activeUsers = sortUsers(base.filter(u => u.isActive !== false));
  const allUsers = sortUsers(base.slice());
  const optLabel = u => u.isActive === false ? `${u.name}(퇴사자)` : u.name;
  const activeOpts = activeUsers.map(u => `<option value="${u.name}">${optLabel(u)}</option>`).join('');
  const allOpts = allUsers.map(u => `<option value="${u.name}">${optLabel(u)}</option>`).join('');
  // 담당 선택 (폼용, 빈 옵션 없음) — 배정용이라 퇴사자 제외
  ['r_ops','e_ops'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = activeOpts;
    if (cur) el.value = cur;
  });
  // 세금계산서 수동등록 담당자 (빈 옵션 포함) — 배정용이라 퇴사자 제외
  const taxMgr = document.getElementById('tax-r-manager');
  if (taxMgr) {
    const cur = taxMgr.value;
    taxMgr.innerHTML = '<option value="">담당자 선택</option>' + activeOpts;
    if (cur) taxMgr.value = cur;
  }
  // 필터용 (빈 옵션 포함) — 과거 기록 조회용이라 퇴사자도 포함
  ['fMgr', 'calFilterMgr'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">담당자</option>' + allOpts;
    if (cur) el.value = cur;
  });
  _fbSyncFilterWrap();
}

// Firestore 실시간 구독 — 매체사
function _fbWatchMedia() {
  if (!window._db) return;
  window._db.collection('media').onSnapshot(snap => {
    MEDIA_DATA.length = 0;
    snap.forEach(d => MEDIA_DATA.push(d.data()));
    _populateMediaSelects();
    if (document.getElementById('screen-media')?.classList.contains('active')) renderMediaList();
    if (document.getElementById('screen-settlement')?.classList.contains('active')) renderSettlement();
  }, e => console.error('[FB] 매체사 구독 실패:', e));
}

// ── 파이프라인 Firebase CRUD ──
async function _fbSavePipeline(p) {
  if (!window._db) return;
  try {
    await window._db.collection('pipeline').doc(p.id).set(p);
  } catch(e) { console.error('[FB] 파이프라인 저장 실패:', e); }
}
async function _fbDeletePipeline(id) {
  if (!window._db) return;
  try {
    await window._db.collection('pipeline').doc(id).delete();
  } catch(e) { console.error('[FB] 파이프라인 삭제 실패:', e); }
}
// Firestore 실시간 구독 — 파이프라인
function _fbWatchPipeline() {
  if (!window._db) return;
  window._db.collection('pipeline').onSnapshot(snap => {
    PIPELINE_DATA.length = 0;
    snap.forEach(d => PIPELINE_DATA.push(d.data()));
    PIPELINE_DATA.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    _pipelineNextNum = PIPELINE_DATA.reduce((max, p) => {
      const m = p.id && p.id.match(/P-\d{4}-(\d+)$/);
      return m ? Math.max(max, parseInt(m[1]) + 1) : max;
    }, 1);
    const sid = document.querySelector('.screen.active')?.id;
    if (sid === 'screen-pipeline') renderPipeline();
    if (sid === 'screen-dashboard') renderDashboard();
  }, e => console.error('[FB] 파이프라인 구독 실패:', e));
}


async function _fbSavePipelineTargets() {
  if (!window._db) return;
  try {
    await window._db.collection('settings').doc('pipeline_targets').set(PIPELINE_BUDGET_DATA);
  } catch(e) { console.error('[FB] 목표 저장 실패:', e); }
}
function _fbLoadPipelineTargets() {
  if (!window._db) return;
  window._db.collection('settings').doc('pipeline_targets').onSnapshot(doc => {
    if (!doc.exists) return;
    const data = doc.data();
    if (data && data.depts) Object.assign(PIPELINE_BUDGET_DATA, data);
    // 현재 통계 탭이 열려 있으면 즉시 재렌더
    const active = document.querySelector('#pipe-tabs .view-tab.active');
    if (active && active.id === 'pipe-vt-stats') renderPipelineStats();
  }, e => console.error('[FB] 목표 구독 실패:', e));
}

// ── 사용자 Firebase CRUD ──
async function _fbSaveUser(u) {
  if (!window._db) return;
  try {
    await window._db.collection('users').doc(u.id).set(u);
  } catch(e) { console.error('[FB] 사용자 저장 실패:', e); }
}
// Firestore 실시간 구독 — 사용자
function _fbWatchUsers() {
  if (!window._db) return;
  window._db.collection('users').onSnapshot(snap => {
    USERS.length = 0;
    snap.forEach(d => {
      const u = d.data();
      if (!u.rank) u.rank = '일반';
      if (!u.perms) u.perms = {};
      if (u.perms.ops !== true) { u.perms.ops = true; _fbSaveUser(u); }
      USERS.push(u);
    });
    // 로그인된 경우 currentUser 최신 데이터로 갱신
    if (currentUser) { const fresh = USERS.find(u => u.id === currentUser.id); if (fresh) { currentUser = fresh; localStorage.setItem('cu', JSON.stringify(fresh)); } }
    _populateSalesSelects();
    if (document.getElementById('screen-users')?.classList.contains('active')) _renderUserMgmtList();
    // KPI 본부/팀별 집계(_kpiCalcActual 등)가 담당자 이름→USERS 조회로 소속을 판단하는데, USERS 구독이
    // DATA보다 늦게 도착하면 KPI 화면이 먼저 그려져 팀별 실적이 전부 0으로 굳어버린 채 안 바뀌는
    // 문제가 있었음 — USERS가 갱신될 때마다 KPI 화면이 열려있으면 다시 그려서 따라잡게 한다.
    if (document.getElementById('screen-kpi')?.classList.contains('active')) renderKpi();
  }, e => console.error('[FB] 사용자 구독 실패:', e));
}

// ── 세금계산서 Firebase CRUD ──
async function _fbSaveTax(t) {
  if (!window._db) return;
  t.monthKey = _taxMonthKey(t.month); // 기간 제한 조회용(_taxEnsureLoaded) — month 글자에서 만든 'YYYY-MM'
  try { await window._db.collection('taxInvoices').doc(String(t.id)).set(t); }
  catch(e) { console.error('[FB] 세금계산서 저장 실패:', e); throw e; }
}
async function _fbDeleteTax(id) {
  if (!window._db) return;
  try { await window._db.collection('taxInvoices').doc(String(id)).delete(); }
  catch(e) { console.error('[FB] 세금계산서 삭제 실패:', e); }
}
async function _fbSaveTaxDeleteLog(t, reason = '삭제') {
  if (!window._db || t.isRef) return;
  try {
    const log = {
      deletedAt:  new Date().toISOString(),
      deletedBy:  currentUser?.name || '',
      reason,
      taxId:      t.id,
      groupId:    t.groupId || null,
      taxType:    t.taxType || 'adv',
      company:    t.company || '',
      bizName:    t.bizName || '',
      month:      t.month   || '',
      content:    t.content || '',
      supplyAmt:  t.supplyAmt || 0,
      isRef:      t.isRef || false,
      campaignId: t.campaignId || null,
    };
    await window._db.collection('taxDeleteLog').add(log);
  } catch(e) { console.error('[FB] 삭제이력 저장 실패:', e); }
}
// 삭제이력 모달에서 "복원" 버튼을 누르면 이 배열에서 로그 데이터를 찾아 새 항목을 만든다.
// taxDeleteLog엔 company/bizName/month/content/supplyAmt/taxType 등 일부 필드만 남아있어서
// (청구일·발행예정일·연락처·메모·발행상태 등은 기록 안 됨), 이 값들로만 새 항목을 만들고
// 나머지는 등록 모달을 바로 열어서 직접 채우게 한다 — "완전 복원"이 아니라 "부분 복원"이다.
let _taxDeleteLogRows = [];
async function openTaxDeleteLog() {
  const body = document.getElementById('tax-delete-log-body');
  if (!body) return;
  body.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text3);">불러오는 중...</div>';
  openModal('modalTaxDeleteLog');
  try {
    const snap = await window._db.collection('taxDeleteLog').orderBy('deletedAt', 'desc').limit(200).get();
    if (snap.empty) {
      body.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text3);">삭제이력이 없습니다.</div>';
      return;
    }
    const typeLabel = t => t === 'media' ? '매체' : '광고주';
    const fmtDate = iso => {
      const d = new Date(iso);
      return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    };
    _taxDeleteLogRows = snap.docs.map(d => ({ logId: d.id, ...d.data() }));
    const rows = _taxDeleteLogRows.map(l => `<tr>
        <td>${fmtDate(l.deletedAt)}</td>
        <td>${_escHtml(l.deletedBy || '—')}</td>
        <td>${_escHtml(l.company || '—')}</td>
        <td style="text-align:center;">${typeLabel(l.taxType)}</td>
        <td>${_escHtml(l.month || '—')}</td>
        <td>${_escHtml(l.content || '—')}</td>
        <td style="text-align:right;">${l.supplyAmt ? l.supplyAmt.toLocaleString() + '원' : '—'}</td>
        <td style="text-align:center;color:var(--text3);font-size:11px;">${l.isRef ? '참조' : '수동'}</td>
        <td style="text-align:center;"><button class="btn btn-ghost btn-sm" style="font-size:11px;" onclick="_taxRestoreFromLog('${l.logId}')">복원</button></td>
      </tr>`).join('');
    body.innerHTML = `<div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr style="background:var(--surface2);color:var(--text2);font-size:12px;">
          <th style="padding:8px 10px;text-align:left;white-space:nowrap;border-bottom:1px solid var(--border);">삭제일시</th>
          <th style="padding:8px 10px;text-align:left;border-bottom:1px solid var(--border);">삭제자</th>
          <th style="padding:8px 10px;text-align:left;border-bottom:1px solid var(--border);">업체명</th>
          <th style="padding:8px 10px;text-align:center;border-bottom:1px solid var(--border);">구분</th>
          <th style="padding:8px 10px;text-align:left;border-bottom:1px solid var(--border);">집행월</th>
          <th style="padding:8px 10px;text-align:left;border-bottom:1px solid var(--border);">품목</th>
          <th style="padding:8px 10px;text-align:right;border-bottom:1px solid var(--border);">공급가액</th>
          <th style="padding:8px 10px;text-align:center;border-bottom:1px solid var(--border);">항목</th>
          <th style="padding:8px 10px;text-align:center;border-bottom:1px solid var(--border);">복원</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  } catch(e) {
    body.innerHTML = '<div style="text-align:center;padding:32px;color:var(--red);">이력 조회 실패</div>';
    console.error(e);
  }
}
// 로그에 남은 필드만으로 새 항목을 만들고, 나머지(청구일·발행예정일·연락처·메모 등)는
// 등록 모달을 열어 직접 채우게 한다 — taxDeleteLog가 그 필드들을 저장하지 않아서 완전 복원은 불가능.
async function _taxRestoreFromLog(logId) {
  const l = _taxDeleteLogRows.find(x => x.logId === logId);
  if (!l) return;
  if (!confirm(`"${l.company || ''} / ${l.month || ''}" 건을 복원하시겠습니까?\n청구일·발행예정일·연락처·메모는 기록에 없어 복원 후 직접 입력해야 합니다.`)) return;
  const groupId = _taxNextGroupId();
  const supply = l.supplyAmt || 0;
  const t = {
    id: _taxNextId(), groupId, campaignId: l.campaignId || null,
    taxType: l.taxType || 'adv', createdBy: currentUser?.name || '',
    manager: '', month: l.month || '', reqDate: '', issueDate: '',
    taxStatus: '',
    payDue: '', paid: null, payInDate: null, unpaid: null,
    company: l.company || '', bizName: l.bizName || l.company || '',
    content: l.content || '', supplyAmt: supply, vatAmt: _taxVatAmt(supply),
    contactEmail: '', memo: '',
  };
  TAX_DATA.push(t);
  await _fbSaveTax(t);
  closeModal('modalTaxDeleteLog');
  renderTaxList();
  toast('복원했습니다 — 나머지 항목을 채워주세요', 'ok');
  openTaxReg(groupId);
}
// ── 세금계산서 불러오기 (2026-11-25, 읽기 비용 절감) ──
// ① 필요할 때만: 예전엔 접속하자마자 전부(약 3천 건, 접속 1번 읽기의 절반)를 구독했는데, 이제 세금계산서·정산 화면,
//    AI 챗봇 세금계산서 질문, 매체 저장·매출처 삭제처럼 실제로 쓰는 순간에 _taxEnsureLoaded()로 시작한다.
// ② 기간 제한: 기본은 '작년 1월 이후'(monthKey ≥ 작년-01) + 월 미입력분만. 그 전 건은 세금계산서 화면에서
//    옛날 연도를 고르거나 검색할 때, AI 챗봇이 물을 때 _taxEnsureFull()로 전체를 불러온다.
//    monthKey('YYYY-MM')는 month('2026년 4월' 형식 — 글자라 범위 조회 불가)에서 만들어 _fbSaveTax가 저장 때 넣는다.
// ③ 새 번호: 기간 밖(옛날 월) 건이 가장 큰 번호일 수 있어, 가장 큰 id·groupId 문서 1개씩을 따로 구독해 _taxNextId에 쓴다.
// 여러 구독이 같은 문서를 겹쳐 받으므로 문서별로 '어느 구독이 갖고 있나'를 세서, 모든 구독에서 빠졌을 때만 지운다.
let _taxLoadStarted = false, _taxFullStarted = false, _taxLoaded = false;
let _taxMaxId = 0, _taxMaxGroupId = 0;
const _taxMap = new Map(), _taxSrc = new Map();
let _taxLoadedResolve = null;
const _taxLoadedP = new Promise(r => { _taxLoadedResolve = r; });
let _taxFullResolve = null;
const _taxFullP = new Promise(r => { _taxFullResolve = r; });
function _taxMonthKey(m) {
  const x = String(m || '').match(/(\d{4})\s*년\s*(\d{1,2})\s*월/);
  return x ? `${x[1]}-${x[2].padStart(2, '0')}` : '';
}
function _taxWindowKey() { return `${new Date().getFullYear() - 1}-01`; }   // 기본으로 받는 범위의 시작 월
function _taxWindowYear() { return new Date().getFullYear() - 1; }
let _taxRenderT = null;
function _taxApplySnap(key, snap) {
  if (_fbMetaOnly(snap)) return;
  snap.docChanges().forEach(ch => {
    const id = ch.doc.id;
    let src = _taxSrc.get(id);
    if (ch.type === 'removed') {
      if (src) { src.delete(key); if (!src.size) { _taxSrc.delete(id); _taxMap.delete(id); } }
    } else {
      if (!src) { src = new Set(); _taxSrc.set(id, src); }
      src.add(key);
      _taxMap.set(id, ch.doc.data());
    }
  });
  TAX_DATA.length = 0;
  TAX_DATA.push(..._taxMap.values());
  TAX_DATA.sort((a, b) => (b.id || 0) - (a.id || 0));
  // 구독 여러 개가 거의 동시에 도착하므로 화면 다시 그리기는 한 번으로 묶음
  clearTimeout(_taxRenderT);
  _taxRenderT = setTimeout(() => { if (document.getElementById('screen-tax')?.classList.contains('active')) renderTaxList(); }, 30);
}
function _taxEnsureLoaded() {
  if (!window._db) return Promise.resolve();
  if (_taxLoadStarted) return _taxLoadedP;
  _taxLoadStarted = true;
  const col = window._db.collection('taxInvoices');
  const fail = e => console.error('[FB] 세금계산서 구독 실패:', e);
  let gotWin = false, gotNoMonth = false;
  const done = () => { if (gotWin && gotNoMonth && !_taxLoaded) { _taxLoaded = true; _taxLoadedResolve(); } };
  col.where('monthKey', '>=', _taxWindowKey()).onSnapshot(_FB_META, snap => {
    _fbMarkSynced('taxInvoices', snap);
    _taxApplySnap('win', snap); gotWin = true; done();
  }, e => { fail(e); gotWin = true; done(); });
  col.where('monthKey', '==', '').onSnapshot(_FB_META, snap => {
    _taxApplySnap('nomonth', snap); gotNoMonth = true; done();
  }, e => { fail(e); gotNoMonth = true; done(); });
  col.orderBy('id', 'desc').limit(1).onSnapshot(snap => { snap.forEach(d => { _taxMaxId = Math.max(_taxMaxId, +d.data().id || 0); }); }, fail);
  col.orderBy('groupId', 'desc').limit(1).onSnapshot(snap => { snap.forEach(d => { _taxMaxGroupId = Math.max(_taxMaxGroupId, +d.data().groupId || 0); }); }, fail);
  return _taxLoadedP;
}
function _taxEnsureFull() {
  if (!window._db) return Promise.resolve();
  _taxEnsureLoaded();
  if (_taxFullStarted) return _taxFullP;
  _taxFullStarted = true;
  window._db.collection('taxInvoices').onSnapshot(_FB_META, snap => {
    _taxApplySnap('full', snap);
    if (!snap.metadata.fromCache) _taxFullResolve();
  }, e => { console.error('[FB] 세금계산서 전체 구독 실패:', e); _taxFullResolve(); });
  return _taxFullP;
}

// 상품·카테고리 드롭다운 초기화
_populateProductSelects();
_populateCategorySelects();
_renderCalLegend();

// Firestore 실시간 구독 시작 — 로그인한 뒤에만(보안 2단계, 2026-11-24).
// 예전엔 페이지를 열자마자(로그인 화면에서도) 전부 구독했는데, 규칙을 '로그인한 직원만'으로 잠그면
// 출입증 없이 건 구독은 거부되고 되살아나지 않는다. 그래서 세션이 있으면 저장된 출입증 확인 후,
// 없으면 login()에서 시작한다. 다른 파일(projectlog.js 등)의 상시 구독은 _fbWhenDataStart로 줄을 세운다.
let _fbDataStarted = false;
const _fbDataQueue = [];
function _fbStartData() {
  if (_fbDataStarted) return;
  _fbDataStarted = true;
  _fbWatchCampaignYears();
  _fbWatchCampaigns();
  _fbWatchPipeline();
  _fbLoadPipelineTargets();
  _fbWatchSellers();
  _fbWatchMedia();
  _fbWatchUsers();
  if (currentUser) _fbWatchNotifications();
  _fbDataQueue.splice(0).forEach(fn => { try { fn(); } catch (e) { console.error('[FB] 구독 시작 실패:', e); } });
}
window._fbWhenDataStart = fn => { if (_fbDataStarted) fn(); else _fbDataQueue.push(fn); };
(async function _fbBoot() {
  // 저장된 Firebase 로그인 상태 확인(보통 0.1초 안). 5초 넘게 응답이 없으면 확인을 건너뛴다.
  const fbUser = await Promise.race([
    window._fbAuthReady || Promise.resolve(null),
    new Promise(res => setTimeout(() => res('timeout'), 5000)),
  ]);
  if (!currentUser) {
    // 대시보드 세션이 끝났는데(7일 만료 등) Firebase 로그인만 남아 있으면 같이 정리
    if (fbUser && fbUser !== 'timeout' && window._fbAuth) window._fbAuth.signOut().catch(() => {});
    return; // 로그인 화면 — login()에서 시작
  }
  if (window._fbAuth && fbUser !== 'timeout' && (!fbUser || fbUser.uid !== currentUser.id)) {
    // 출입증 없는 예전 세션(이 코드 배포 전 로그인) 또는 다른 사람 출입증 → 한 번 다시 로그인
    const h = location.hash.slice(1);
    if (h.startsWith('detail/') || h.startsWith('pljump/') || h.startsWith('taxjump/')) sessionStorage.setItem('_afterLoginHash', h);
    localStorage.removeItem('cu');
    localStorage.removeItem('_loginAt');
    if (fbUser) await window._fbAuth.signOut().catch(() => {});
    location.reload();
    return;
  }
  _fbStartData();
})();


// ══════════════════════════════════════════
// 효율 분석 (Efficiency Analysis)
// ══════════════════════════════════════════

function adrSwitchTab(tab) {
  const tabs = ['rpt','eff'];
  tabs.forEach(t => {
    const btn = document.getElementById('adr-tab-'+t);
    const pane = document.getElementById('adr-pane-'+t);
    const isActive = t === tab;
    if (btn) {
      btn.style.color = isActive ? '#185FA5' : 'var(--text3)';
      btn.style.fontWeight = isActive ? '700' : '600';
      btn.style.borderBottom = isActive ? '2px solid #185FA5' : '2px solid transparent';
    }
    if (pane) pane.style.display = isActive ? '' : 'none';
  });
  if (tab === 'eff') {
    _effPopulateFilters();
    effRender();
  }
}

function _effPopulateFilters() {
  // 브랜드
  const brands = [...new Set(DATA.map(c => c.content).filter(Boolean))].sort();
  const bSel = document.getElementById('eff-brand');
  if (bSel) {
    const cur = bSel.value;
    bSel.innerHTML = '<option value="">전체 브랜드</option>' +
      brands.map(b => `<option value="${b}">${b}</option>`).join('');
    bSel.value = cur;
  }
  // 매체사
  const medias = [...new Set(DATA.map(c => c.media).filter(Boolean))].sort();
  const mSel = document.getElementById('eff-media');
  if (mSel) {
    const cur = mSel.value;
    mSel.innerHTML = '<option value="">전체 매체사</option>' +
      medias.map(m => `<option value="${m}">${m}</option>`).join('');
    mSel.value = cur;
  }
  // 상품
  const prods = [...new Set(DATA.map(c => c.product).filter(Boolean))].sort();
  const pSel = document.getElementById('eff-prod');
  if (pSel) {
    const cur = pSel.value;
    pSel.innerHTML = '<option value="">전체 상품</option>' +
      prods.map(p => `<option value="${p}">${p}</option>`).join('');
    pSel.value = cur;
  }
}

// rptReset()은 report.js에 실제로 쓰이는 버전이 따로 있다 — 여기(script.js) 것과 이름이
// 겹쳐서 report.js가 나중에 로드되며 조용히 덮어쓰고 있었다(진짜 동작하던 건 report.js 쪽뿐,
// 여긴 죽은 코드). 혼동 방지를 위해 삭제(2026-09-22, check-refs.js로 발견).

function effReset() {
  ['eff-brand','eff-media','eff-prod'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const mo = document.getElementById('eff-months');
  if (mo) mo.value = '12';
  effRender();
}

function effRender() {
  const brandF = document.getElementById('eff-brand')?.value || '';
  const mediaF = document.getElementById('eff-media')?.value || '';
  const prodF  = document.getElementById('eff-prod')?.value  || '';
  const months = parseInt(document.getElementById('eff-months')?.value || '12');

  // 조회 월 목록 생성 (최근 N개월, 최신→과거 역순)
  const now = new Date();
  const monthKeys = []; // 'YYYY-MM'
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthKeys.unshift(d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'));
  }

  // 필터링
  const base = DATA.filter(c => {
    if (brandF && c.content !== brandF) return false;
    if (mediaF && c.media   !== mediaF) return false;
    if (prodF  && c.product !== prodF)  return false;
    const mo = (c.date||'').slice(0,7);
    return monthKeys.includes(mo);
  });

  if (!base.length) {
    document.getElementById('eff-body').innerHTML =
      '<div style="padding:40px;text-align:center;color:var(--text3);">해당 조건의 데이터가 없습니다.</div>';
    return;
  }

  // 브랜드×매체사 그룹핑
  const groupMap = {}; // key: 'brand||media'
  base.forEach(c => {
    const brand = c.content || '(미지정)';
    const media = c.media   || '(미지정)';
    const key = brand + '||' + media;
    if (!groupMap[key]) groupMap[key] = { brand, media, months: {} };
    const mo = (c.date||'').slice(0,7);
    if (!groupMap[key].months[mo]) {
      groupMap[key].months[mo] = { actual:0, clicks:0, db:0, adc:0, prf:0, count:0 };
    }
    const m = groupMap[key].months[mo];
    m.count++;
    m.actual += c.actual || 0;
    m.clicks += c.clicks || 0;
    m.db     += c.db     || 0;
    // 광고비
    const adc = _stlAmt(c).adc || 0;
    m.adc += adc;
    m.prf += _stlAmt(c).prf || 0;
  });

  // 브랜드별로 묶어서 렌더
  const byBrand = {};
  Object.values(groupMap).forEach(g => {
    if (!byBrand[g.brand]) byBrand[g.brand] = [];
    byBrand[g.brand].push(g);
  });

  const fmtNum = n => n ? n.toLocaleString() : '—';
  const fmtCtr = (clicks, actual) => actual > 0 ? (clicks/actual*100).toFixed(2)+'%' : '—';
  const fmtAdc = n => n >= 10000 ? (n/10000).toFixed(0)+'만' : (n ? n.toLocaleString() : '—');

  // 변화 방향 아이콘
  const trend = (vals) => {
    const nonNull = vals.filter(v => v !== null);
    if (nonNull.length < 2) return '';
    const last = nonNull[nonNull.length-1], prev = nonNull[nonNull.length-2];
    if (last > prev) return '<span style="color:#2f9e44;font-weight:700;">▲</span>';
    if (last < prev) return '<span style="color:#c92a2a;font-weight:700;">▼</span>';
    return '<span style="color:var(--text3);">━</span>';
  };

  const thStyle = 'padding:7px 10px;text-align:center;font-size:11px;font-weight:600;color:var(--text3);background:var(--bg);border-bottom:1px solid var(--border);white-space:nowrap;';
  const tdStyle = 'padding:6px 10px;text-align:right;font-size:12px;border-bottom:1px solid var(--border);white-space:nowrap;';
  const tdLStyle = 'padding:6px 10px;text-align:left;font-size:12px;border-bottom:1px solid var(--border);white-space:nowrap;font-weight:600;';

  let html = '';
  Object.keys(byBrand).sort().forEach(brand => {
    const rows = byBrand[brand].sort((a,b) => a.media.localeCompare(b.media));

    // 브랜드 헤더
    html += `<div style="margin-bottom:20px;">
      <div style="font-size:14px;font-weight:700;color:var(--text1);padding:8px 4px;border-left:3px solid #185FA5;padding-left:10px;margin-bottom:6px;">${brand}</div>
      <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;border:1px solid var(--border);border-radius:8px;overflow:hidden;font-size:12px;">
        <thead><tr>
          <th style="${thStyle}text-align:left;">매체사</th>`;

    monthKeys.forEach(mk => {
      const [y,m] = mk.split('-');
      html += `<th colspan="4" style="${thStyle}border-left:1px solid var(--border);">${parseInt(m)}월${y !== String(now.getFullYear()) ? ' ('+y+')' : ''}</th>`;
    });
    html += '<th style="'+thStyle+'border-left:1px solid var(--border);">추이</th></tr>';

    // 서브헤더
    html += '<tr><th style="'+thStyle+'text-align:left;">　</th>';
    monthKeys.forEach(() => {
      html += `<th style="${thStyle}font-weight:500;">광고비</th>
               <th style="${thStyle}font-weight:500;">실발송</th>
               <th style="${thStyle}font-weight:500;">CTR</th>
               <th style="${thStyle}font-weight:500;">DB</th>`;
    });
    html += '<th style="'+thStyle+'"></th></tr></thead><tbody>';

    rows.forEach(g => {
      const ctrVals = monthKeys.map(mk => {
        const m = g.months[mk];
        return m && m.actual > 0 ? m.clicks/m.actual*100 : null;
      });
      html += `<tr><td style="${tdLStyle}">${g.media}</td>`;
      monthKeys.forEach(mk => {
        const m = g.months[mk];
        if (!m) {
          html += `<td style="${tdStyle}color:var(--text3);">—</td><td style="${tdStyle}color:var(--text3);">—</td><td style="${tdStyle}color:var(--text3);">—</td><td style="${tdStyle}color:var(--text3);">—</td>`;
        } else {
          const ctr = m.actual > 0 ? (m.clicks/m.actual*100).toFixed(2)+'%' : '—';
          html += `<td style="${tdStyle}">${fmtAdc(m.adc)}</td>
                   <td style="${tdStyle}">${fmtNum(m.actual)}</td>
                   <td style="${tdStyle}">${ctr}</td>
                   <td style="${tdStyle}">${fmtNum(m.db)}</td>`;
        }
      });
      html += `<td style="${tdStyle}text-align:center;">${trend(ctrVals)}</td></tr>`;
    });
    html += '</tbody></table></div></div>';
  });

  document.getElementById('eff-body').innerHTML = html;
}

// ══════════════════════════════════════════
// KPI·매출 현황
// ══════════════════════════════════════════

const _KPI_MONTHS = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const _KPI_ML = {'01':'1월','02':'2월','03':'3월','04':'4월','05':'5월','06':'6월','07':'7월','08':'8월','09':'9월','10':'10월','11':'11월','12':'12월'};
const _KPI_QTR_COLS = ['01','02','03','Q1','04','05','06','Q2','07','08','09','Q3','10','11','12','Q4'];
const _KPI_QTR_MAP  = { Q1:['01','02','03'], Q2:['04','05','06'], Q3:['07','08','09'], Q4:['10','11','12'] };

function _fbWatchKpiTargets(year) {
  if (_kpiUnsub) { _kpiUnsub(); _kpiUnsub = null; }
  if (!window._db) return;
  _kpiUnsub = window._db.collection('settings').doc('kpi_targets_' + year)
    .onSnapshot(doc => {
      KPI_DATA = doc.exists ? doc.data() : {};
      if (document.getElementById('screen-kpi')?.classList.contains('active')) renderKpi();
    }, e => console.error('[FB] KPI 구독 실패:', e));
}

function _kpiCanEdit() {
  return !!(currentUser?.isAdmin || ['대표이사','이사','본부장'].includes(currentUser?.rank));
}

// 매출 — 정산수량×할인단가(실청구액) 기준, _campTurnover(c)로 계산(CPS 중 쿠팡×하나카드/
// 롯데카드 건은 그 안에서 예외적으로 총 CPS 수수료 대신 브레인큐브 몫만 잡음, 2026-09-03).
// 한때 _stlAmt(c).prf(이익)를 합산해 라벨은 매출인데 실제론 이익을 보여줬고, 그다음엔 할인
// 반영 안 된 광고비(adc, 정산수량×매출단가) 기준으로 잠깐 바꿨었으나, 최종적으로 할인이
// 반영된 실청구액 기준으로 확정(2026-09-02). BEP의 "매출"도 같은 기준이라 두 메뉴가 일치한다.
// 2026-10-19: 위 실청구액 기준은 "취급고"로 이름을 바꾸고(basis='turnover'), 기본값은 대행수수료를
// 뺀 새 "매출"(_campNetSales)로 변경 — KPI 목표·달성률·YoY·카드가 전부 새 매출 기준.
// 팀이 없는 직급(본부장·이사·대표 등, 팀 미지정 실장 포함)이 담당(ops)인 캠페인을 묶는 가상 팀.
// ORG_STRUCTURE의 실제 팀에 속하지 않는 담당자는 전부 소속 본부의 '본부 직속'으로 귀속시켜,
// KPI/매출현황의 팀별 뷰·광고주 목록에서 누락되지 않게 한다(2026-10-30). 전사·본부 합계엔 원래부터
// 포함돼 있었고(ops 필터가 '팀 지정 시'에만 걸림), 이 가상팀으로 본부합계=팀합산 일치도 회복된다.
const KPI_HOUSE_TEAM = '본부 귀속'; // 팀에 안 매인 본부 레벨 매출 — 팀없는 담당자(본부장·실장) + 매출귀속 설정분(2026-11-06 '본부 직속'에서 개명)
function _kpiTeamOf(u) {
  if (!u) return null;
  const org = ORG_STRUCTURE.find(o => o.bonbu === u.bonbu);
  return (org && (org.teams || []).includes(u.dept)) ? u.dept : KPI_HOUSE_TEAM;
}
// ops 담당자 u가 (bonbu, team) 조합에 속하는지 — team엔 '본부 직속'도 올 수 있다.
function _kpiOpsMatch(u, bonbu, team) {
  if (!u) return false;
  if (bonbu && u.bonbu !== bonbu) return false;
  if (team && _kpiTeamOf(u) !== team) return false;
  return true;
}

// ── 매출귀속본부 ──────────────────────────────────────────────────────────
// 매출처관리에서 지정한 '매출 귀속 본부' override. 담당자(운영축)와 분리된 매출 집계축이다.
// 규칙은 SELLER_DATA[].revBonbu = [{brand, ym:'YYYY-MM', bonbu:'2본부'}, ...] (브랜드별 적용 시작월 이력).
// brand가 빈값이면 그 매출처 전체에 적용. 캠페인엔 저장 안 함. 집계 시 캠페인 집행월(CPA는 정산월,
// _campKpiMonth)이 속한 구간의 본부를 쓴다. KPI/매출현황에만 반영.
// 매칭 우선순위(층 구조): (미래) 캠페인 예외 → 브랜드 전용 규칙 → 매출처 전체 규칙 → (없으면 담당자 소속 = null).
function _campRevBonbuOverride(c) {
  if (!c) return null;
  // (미래) 캠페인 예외 자리: if (c.revBonbu) return c.revBonbu;
  const company = c.seller || c.adv;
  if (!company) return null;
  const sl = SELLER_DATA.find(s => s.company === company);
  const all = sl && Array.isArray(sl.revBonbu) ? sl.revBonbu.filter(s => s && s.ym && s.bonbu) : null;
  if (!all || !all.length) return null;
  const brand = c.content || '';
  const brandSegs = all.filter(s => s.brand && s.brand === brand); // 브랜드 전용 규칙 우선
  const wideSegs  = all.filter(s => !s.brand);                      // 없으면 매출처 전체 규칙
  const segs = brandSegs.length ? brandSegs : wideSegs;
  if (!segs.length) return null;
  const ym = _campKpiMonth(c);
  let pick = null;
  segs.slice().sort((a, b) => a.ym.localeCompare(b.ym)).forEach(s => { if (s.ym <= ym) pick = s; });
  return pick ? pick.bonbu : null; // 적용 시작월 이전이면 null(= 담당자 소속)
}
// KPI/매출현황 집계용 '가상 담당자'. 매출귀속 override가 있으면 그 매출처의 모든 캠페인을(운영자가
// 어느 본부든) 귀속본부의 '본부 귀속' 칸(KPI_HOUSE_TEAM)에 통째로 모은다 — 같은 매출처가 팀과
// 본부귀속으로 쪼개지지 않게(X안, 2026-11-06 사용자 합의). override가 없으면 실제 담당자(USERS)를
// 그대로 돌려줘 기존 동작과 100% 동일.
function _campKpiUser(c) {
  const u = USERS.find(x => x.name === (c && c.ops || ''));
  const ov = _campRevBonbuOverride(c);
  if (!ov) return u;
  return { bonbu: ov, dept: KPI_HOUSE_TEAM, name: u ? u.name : ((c && c.ops) || ''), _revOverride: true };
}

// '본부 직속' 가상팀을 둬야 하는 본부(= 팀 없는 담당자 캠페인이 하나라도 있는 본부)
function _kpiHouseBonbus() {
  const set = new Set();
  DATA.forEach(c => {
    if (c.status === '삭제') return;
    const u = _campKpiUser(c);
    if (!u) return;
    const org = ORG_STRUCTURE.find(o => o.bonbu === u.bonbu);
    if (!org) return;
    if (!(org.teams || []).includes(u.dept)) set.add(u.bonbu);
  });
  return set;
}

function _kpiCalcActual(year, bonbu, team, month, basis) {
  const fn = basis === 'turnover' ? _campTurnover : _campNetSales;
  return DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!_stlHas(c)) return false;
    const d = _campKpiMonth(c);
    if (!d.startsWith(month ? `${year}-${month}` : year)) return false;
    if (bonbu || team) {
      const u = _campKpiUser(c);
      if (!_kpiOpsMatch(u, bonbu, team)) return false;
    }
    return true;
  }).reduce((s, c) => s + fn(c), 0);
}

// 본부(팀 인자를 주면 그 팀만) 소속 담당자가 등록한 캠페인의 광고주+브랜드 중, 그 달
// projectGoals(kind:'monthly')에 수기입력된 advKpiRate("월 KPI 달성률" — 본부별 매출현황
// 2단 리스트 5행과 동일 값)들의 평균. "목표 광고주 수"는 이제 입력받지 않아 관련 없음
// (2026-08-28, 사용자 지적으로 계산식 교체). team 인자는 본부·팀별 상세의 팀 행에서 재사용
// 하려고 추가(2026-09-03) — 생략하면 예전과 동일하게 본부 전체 기준.
// 광고주+브랜드가 "이 본부/팀 소속"인지는 그 달(ym)이 아니라 연도 전체(ym.slice(0,4)) 캠페인
// 등록 여부로 판단한다 — 캠페인이 없는 달에도 "광고주별 KPI 달성률"을 수기입력할 일이 있는데,
// 월 단위로 캠페인 존재를 요구하면 담당자가 확실한데도 그 달 계산에서 빠지는 문제가 있었다
// (2026-09-03, 사용자 지적). advKpiRate 값 자체는 여전히 정확히 그 달(ym) 문서에서만 읽는다.
function _kpiBonbuAdvKpiRateAvg(bonbu, ym, team) {
  const year = ym.slice(0, 4);
  const pairs = new Set();
  DATA.forEach(c => {
    if (c.status === '삭제') return;
    if (!_campKpiMonth(c).startsWith(year)) return;
    const company = c.seller || c.adv;
    if (!company) return;
    const u = _campKpiUser(c);
    if (!_kpiOpsMatch(u, bonbu, team)) return;
    pairs.add(company + '|' + (c.content || ''));
  });
  const rates = [];
  pairs.forEach(key => {
    const sep = key.indexOf('|');
    const company = key.slice(0, sep), brand = key.slice(sep + 1);
    const g = (typeof PL_GOALS !== 'undefined' ? PL_GOALS : []).find(x =>
      x.kind === 'monthly' && x.seller === company && (x.brand || '') === brand && x.ym === ym);
    if (g && g.advKpiRate != null) rates.push(g.advKpiRate);
  });
  return rates.length ? Math.round(rates.reduce((s, r) => s + r, 0) / rates.length) : null;
}

// 본부/팀 소속 담당자가 등록한 캠페인 기준으로, 광고주 "수"가 아니라 실제 명단(+브랜드)을
// 뽑는다 — 본부/팀별 KPI 표의 "광고주 수(실적)" 칸에서 숫자 대신 목록을 항상 보여주기 위함.
// 광고주 상세는 브랜드가
// 몇 개든 같은 화면(그 회사 전체)으로 가므로 브랜드별로 줄을 나누지 않고 회사당 하나로 묶는다.
function _kpiCalcClientList(year, bonbu, team, month) {
  const map = new Map(); // 회사명 -> 브랜드 Set
  DATA.filter(c => {
    if (c.status === '삭제') return false;
    const d = _campKpiMonth(c);
    if (!d.startsWith(month ? `${year}-${month}` : year)) return false;
    if (bonbu || team) {
      const u = _campKpiUser(c);
      if (!_kpiOpsMatch(u, bonbu, team)) return false;
    }
    return true;
  }).forEach(c => {
    const k = c.seller || c.adv;
    if (!k) return;
    if (!map.has(k)) map.set(k, new Set());
    if (c.content) map.get(k).add(c.content);
  });
  return [...map.entries()]
    .map(([name, brands]) => ({ name, brands: [...brands] }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}
// 분기 전체의 distinct 광고주 수 — 월별로 센 값을 qSum처럼 그냥 더하면 여러 달에 걸쳐 있는
// 광고주가 중복 집계되므로, 분기 3개월치 데이터를 한 Set에 모아 한 번에 디듀프해서 센다.
function _kpiCalcClientsQuarter(year, bonbu, team, qMonths) {
  const set = new Set();
  DATA.filter(c => {
    if (c.status === '삭제') return false;
    const d = _campKpiMonth(c);
    if (!qMonths.some(m => d.startsWith(`${year}-${m}`))) return false;
    if (bonbu || team) {
      const u = _campKpiUser(c);
      if (!_kpiOpsMatch(u, bonbu, team)) return false;
    }
    return true;
  }).forEach(c => { const k = c.seller || c.adv; if (k) set.add(k); });
  return set.size;
}
// _kpiCalcClientList 결과를 광고주마다 한 줄씩 — 몇 개든 다 보여주고(칸 높이는 자유롭게 늘어남)
// 너비만 고정. 한 줄 안에서 이름이 넘치면 CSS 말줄임(ellipsis) 처리하고, hover 시 뜨는 말풍선
// (plShowBubble, projectlog.js — position:fixed라 칸의 overflow:hidden과 무관하게 떠서 표
// 너비에 영향을 안 준다)으로 그 줄의 전체 텍스트를 보여준다. 각 줄을 누르면 그 광고주 상세로 이동.
function _kpiAdvListHtml(list) {
  if (!list || !list.length) return '';
  return list.map(a => {
    const full = `${a.name}${a.brands.length ? ' · ' + a.brands.join(', ') : ''}`;
    return `<span class="kpi-adv-line" data-adv="${_escHtml(full)}"
      onmouseenter="plShowBubble(this,this.dataset.adv)" onmouseleave="plHideBubble()"
      onclick="plGoToAdvertiserDetail('${_escHtml(a.name)}')">${_escHtml(full)}</span>`;
  }).join('');
}

function _fmtW(n) {
  if (n == null || n === '') return '<span style="color:var(--text3)">—</span>';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 100000000) return (n / 100000000).toFixed(1) + '억';
  if (abs >= 10000) return Math.round(n / 10000).toLocaleString() + '만';
  return _fmtMoney(n);
}

function _fmtKpi(n) {
  if (n == null || n === '') return '<span style="color:var(--text3)">—</span>';
  if (!n) return '0';
  return (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString();
}

// 목표 대비 증감률(원시 숫자) — 팀별 달성률 셀(_kpiRateHtml)과 본부 합계의 "광고주별 KPI 달성률(평균)"이
// 같은 숫자 계산을 공유하도록 분리해둠. target이 없으면(0/미입력) 평균 계산에서 자연히 빠지게 null.
function _kpiRateNum(actual, target) {
  if (!target) return null;
  return Math.round((actual / target - 1) * 100);
}
function _kpiRateNumHtml(r) {
  if (r == null) return '<span style="color:var(--text3)">—</span>';
  if (r > 0)  return `<span class="kpi-up">▲${r}%</span>`;
  if (r < 0)  return `<span class="kpi-down">▼${Math.abs(r)}%</span>`;
  return `<span class="kpi-flat">±0%</span>`;
}
function _kpiRateHtml(actual, target) {
  return _kpiRateNumHtml(_kpiRateNum(actual, target));
}

function _kpiYoyHtml(actual, prev) {
  if (!prev) return '<span style="color:var(--text3)">—</span>';
  const r = Math.round((actual / prev - 1) * 100);
  if (r > 0)  return `<span class="kpi-up">▲${r}%</span>`;
  if (r < 0)  return `<span class="kpi-down">▼${Math.abs(r)}%</span>`;
  return `<span class="kpi-flat">±0%</span>`;
}

let _kpiActiveTab = 'main'; // 'main' | 'bep'
function kpiSwitchTab(tab) {
  if (tab === 'bep' && !_bepCanView()) tab = 'main'; // 권한 없으면 탭 클릭이 와도 강제로 메인
  _kpiActiveTab = tab;
  document.getElementById('kpi-tab-main')?.classList.toggle('active', tab === 'main');
  document.getElementById('kpi-tab-orgsales')?.classList.toggle('active', tab === 'orgsales');
  document.getElementById('kpi-tab-bep')?.classList.toggle('active', tab === 'bep');
  const mainSec        = document.getElementById('kpi-main-section');
  const orgsalesSec    = document.getElementById('kpi-orgsales-section');
  const bepSec         = document.getElementById('kpi-bep-section');
  const mainCtrl       = document.getElementById('kpi-main-controls');
  if (mainSec)        mainSec.style.display        = tab === 'main'        ? '' : 'none';
  if (orgsalesSec)    orgsalesSec.style.display    = tab === 'orgsales'    ? '' : 'none';
  if (bepSec)         bepSec.style.display         = tab === 'bep'         ? '' : 'none';
  if (mainCtrl)        mainCtrl.style.display       = (tab === 'main')       ? '' : 'none';
  if (tab === 'orgsales') _kpiOrgSalesRenderWithLoading();
}

// 본부별 매출 현황은 캠페인 전체를 본부·팀·광고주별로 여러 번 훑어서 그리는 데 시간이 걸린다 —
// 그동안 화면이 멈춘 것처럼 보이지 않게 기존 로딩 표시(흐림+스피너, _showDataLoading)를 먼저 그리고,
// 브라우저가 그걸 화면에 칠한 다음(rAF→setTimeout) 무거운 렌더를 돌린다(2026-10-19, 사용자 요청).
function _kpiOrgSalesRenderWithLoading(fn) {
  const sec = document.getElementById('kpi-orgsales-section');
  if (!sec) { (fn || renderKpiOrgSales)(); return; }
  if (!sec.style.minHeight) sec.style.minHeight = '240px'; // 처음 열 때 빈 영역이라도 스피너가 보이게
  sec.classList.add('data-loading-instant');
  _showDataLoading(sec);
  // rAF 두 번: 첫 프레임에 흐림·스피너가 실제로 칠해진 걸 보장한 뒤 무거운 렌더 시작
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    try { (fn || renderKpiOrgSales)(); }
    finally { _hideDataLoading(sec); sec.classList.remove('data-loading-instant'); }
  }, 0)));
}

// ══════════════════════════════════════════
// "본부별 매출 현황" 탭 — 본부 선택(kpi-cards UI 재사용) → 1단(그 본부만 필터링한
// 본부·팀별 KPI 상세, renderKpiOrgTable 재사용) + 2단(그 본부 담당자가 캠페인을 등록한
// 광고주/브랜드 전체의 "월별 목표" 리스트, 가나다순 — projectlog.js의 _plGBrandMonthlyHtml 재사용)
// ══════════════════════════════════════════
let _kpiOrgSalesBonbu = null;

function renderKpiOrgSales() {
  renderKpiOrgSalesCards();
  renderKpiOrgSalesDetail();
}

// 본부 선택 카드 — #kpi-cards(정보 표시용)와 똑같이 생겨서 클릭 가능한 줄 모른다는 지적으로,
// 카드 그리드는 그대로 두되 왼쪽 컬러바+라디오점+"선택됨" 문구로 어포던스만 명확히 함
// (2026-09-03, C안 채택 — 칩+큰카드로 분리하는 B안도 만들어봤으나 카드 레이아웃을 유지하는
// 이 쪽으로 최종 확정).
function renderKpiOrgSalesCards() {
  const el = document.getElementById('kpi-orgsales-cards');
  if (!el) return;
  const bonbus = ORG_STRUCTURE.map(o => o.bonbu);
  if (!_kpiOrgSalesBonbu || !bonbus.includes(_kpiOrgSalesBonbu)) _kpiOrgSalesBonbu = bonbus[0] || null;
  const curM = String(new Date().getMonth() + 1).padStart(2, '0');
  const passed = _KPI_MONTHS.filter(m => m <= curM);
  el.innerHTML = bonbus.map(name => {
    const cum = passed.reduce((s, m) => s + _kpiCalcActual(_kpiYear, name, '', m), 0);
    const sel = name === _kpiOrgSalesBonbu;
    return `<div class="kpi-orgsel-card${sel ? ' active' : ''}" onclick="kpiOrgSalesSelectBonbu('${_escHtml(name)}')">
      <div class="top"><div class="kpi-card-label">${_escHtml(name)}</div><div class="radio"></div></div>
      <div class="kpi-card-value">${_fmtMoney(cum)}원</div>
      <div class="kpi-card-sub">${_kpiYear}년 누적 매출</div>
      <div class="hint">${sel ? '● 선택됨 — 클릭하여 변경' : '클릭하여 선택'}</div>
    </div>`;
  }).join('');
}

function kpiOrgSalesSelectBonbu(name) {
  _kpiOrgSalesBonbu = name;
  _kpiOrgSalesRenderWithLoading(() => { renderKpiOrgSalesCards(); renderKpiOrgSalesDetail(); });
}

// 이 본부 소속 담당자가 등록한 캠페인이 하나라도 있는 광고주+브랜드 조합 전체(가나다순) —
// 본부/팀별 KPI 표의 광고주 집계(_kpiCalcClientList)와 같은 기준(담당자의 소속 본부로 판단).
// 광고주 상세(①연간요약)·목표 설정 모달과 같은 기준(가나다순)으로 정렬한다 — 브랜드 필터
// 목록·2단 리스트가 전부 이 함수 하나를 그대로 쓰므로, 여기서만 정렬해두면 화면마다 순서가
// 달라지는 일이 없다(2026-08-28, 사용자 지적으로 광고예산 기준에서 가나다순으로 통일).
function _kpiOrgSalesAdvertisers(bonbu) {
  const year = _kpiYear;
  const pairs = new Map();
  DATA.forEach(c => {
    if (c.status === '삭제') return;
    if (!_campKpiMonth(c).startsWith(year)) return;
    const company = c.seller || c.adv;
    if (!company) return;
    const u = _campKpiUser(c);
    if (!u || u.bonbu !== bonbu) return;
    const brand = c.content || '';
    const key = company + '|' + brand;
    if (!pairs.has(key)) pairs.set(key, { company, brand });
  });
  return [...pairs.values()].sort((a, b) =>
    a.company.localeCompare(b.company, 'ko') || a.brand.localeCompare(b.brand, 'ko'));
}

// 브랜드 필터 — 체크박스 드롭다운으로 원하는 광고주/브랜드만 골라 볼 수 있게.
// 본부나 연도가 바뀌면(목록 자체가 달라지므로) 새 목록 전체 선택으로 리셋한다.
let _kpiOrgSalesBrandFilter = { bonbu: null, year: null, keys: new Set() };
function _kpiOrgSalesBrandKey(company, brand) { return company + '|' + (brand || ''); }

function renderKpiOrgSalesDetail() {
  const el = document.getElementById('kpi-orgsales-detail');
  if (!el) return;
  const bonbu = _kpiOrgSalesBonbu;
  if (!bonbu) { el.innerHTML = ''; return; }

  const advertisers = _kpiOrgSalesAdvertisers(bonbu);
  if (_kpiOrgSalesBrandFilter.bonbu !== bonbu || _kpiOrgSalesBrandFilter.year !== _kpiYear) {
    _kpiOrgSalesBrandFilter = { bonbu, year: _kpiYear, keys: new Set(advertisers.map(a => _kpiOrgSalesBrandKey(a.company, a.brand))) };
  }

  const filterItems = advertisers.map(({ company, brand }) => {
    const key = _kpiOrgSalesBrandKey(company, brand);
    const label = `${company} ${brand || '(브랜드 미지정)'}`;
    const checked = _kpiOrgSalesBrandFilter.keys.has(key);
    return `<label data-label="${_escHtml(label.toLowerCase())}" style="display:flex;align-items:flex-start;gap:6px;padding:5px 10px;font-size:12px;cursor:pointer;width:100%;box-sizing:border-box;">
      <input type="checkbox" data-key="${_escHtml(key)}" ${checked ? 'checked' : ''} onchange="kpiOrgSalesBrandFilterToggle(this)" style="flex-shrink:0;margin-top:2px;">
      <span style="word-break:break-all;">${_escHtml(label)}</span>
    </label>`;
  }).join('');

  el.innerHTML = `
    <div class="table-card" style="margin-bottom:16px;">
      <div class="table-header">
        <span class="card-title">${_escHtml(bonbu)} · 본부·팀별 KPI 상세</span>
        <button class="btn btn-outline" id="kpi-qtr-toggle-btn-orgsales" onclick="toggleKpiQtr()" style="font-size:12px;margin-left:auto;">${_kpiShowQtr ? '분기합계 숨기기' : '분기합계 보기'}</button>
      </div>
      <div id="kpi-orgsales-step1-table"></div>
    </div>
    <div class="table-card" style="margin-bottom:16px;">
      <div class="table-header">
        <span class="card-title">${_escHtml(bonbu)} 담당 광고주 · ${_kpiYear}년 월별 목표</span>
        <div id="kpi-orgsales-brand-filter-wrap" style="position:relative;">
          <button type="button" class="btn btn-outline btn-sm" id="kpi-orgsales-brand-filter-btn" onclick="kpiOrgSalesBrandFilterOpen(event)">${_kpiOrgSalesBrandFilterLabel(advertisers.length)} ▾</button>
          <div class="combo-list" id="kpi-orgsales-brand-filter-list" style="display:none;position:absolute;left:auto;right:0;top:100%;margin-top:4px;max-height:280px;overflow-y:auto;width:260px;z-index:50;">
            <div style="padding:6px 8px;border-bottom:1px solid var(--border);position:sticky;top:0;background:var(--surface);">
              <input type="text" id="kpi-orgsales-brand-filter-search" class="form-input" placeholder="광고주/브랜드 검색" oninput="kpiOrgSalesBrandFilterSearch(this.value)" onclick="event.stopPropagation();" style="width:100%;font-size:12px;padding:5px 8px;">
            </div>
            <div style="padding:4px 10px;border-bottom:1px solid var(--border);display:flex;gap:10px;">
              <span class="pl-x" style="color:var(--accent);cursor:pointer;font-size:11px;" onclick="kpiOrgSalesBrandFilterSetAll(true)">전체 선택</span>
              <span class="pl-x" style="color:var(--accent);cursor:pointer;font-size:11px;" onclick="kpiOrgSalesBrandFilterSetAll(false)">전체 해제</span>
            </div>
            <div id="kpi-orgsales-brand-filter-items" style="display:flex;flex-direction:column;">${filterItems || '<div class="form-hint" style="padding:8px 10px;">광고주가 없습니다.</div>'}</div>
            <div id="kpi-orgsales-brand-filter-noresult" class="form-hint" style="display:none;padding:8px 10px;">검색 결과가 없습니다.</div>
          </div>
        </div>
      </div>
      <div id="kpi-orgsales-step2-list" style="padding:14px 18px;min-height:300px;"></div>
    </div>`;
  renderKpiOrgTable('kpi-orgsales-step1-table', bonbu);
  renderKpiOrgSalesStep2List();
}

function _kpiOrgSalesBrandFilterLabel(total) {
  const n = _kpiOrgSalesBrandFilter.keys.size;
  return n >= total ? `브랜드 필터 (전체 ${total})` : `브랜드 필터 (${n}/${total})`;
}

function kpiOrgSalesBrandFilterOpen(e) {
  e.stopPropagation();
  const panel = document.getElementById('kpi-orgsales-brand-filter-list');
  if (!panel) return;
  const opening = panel.style.display === 'none';
  panel.style.display = opening ? 'block' : 'none';
  if (opening) {
    const search = document.getElementById('kpi-orgsales-brand-filter-search');
    if (search) { search.value = ''; kpiOrgSalesBrandFilterSearch(''); search.focus(); }
  }
}
// 드롭다운 바깥을 누르면 닫힘 — 안쪽(체크박스 클릭 포함)은 그대로 열려있게 유지.
document.addEventListener('mousedown', e => {
  const panel = document.getElementById('kpi-orgsales-brand-filter-list');
  if (!panel || panel.style.display === 'none') return;
  if (!e.target.closest('#kpi-orgsales-brand-filter-wrap')) panel.style.display = 'none';
});

function kpiOrgSalesBrandFilterToggle(el) {
  const key = el.dataset.key;
  if (el.checked) _kpiOrgSalesBrandFilter.keys.add(key);
  else _kpiOrgSalesBrandFilter.keys.delete(key);
  const advertisers = _kpiOrgSalesAdvertisers(_kpiOrgSalesBonbu);
  const btn = document.getElementById('kpi-orgsales-brand-filter-btn');
  if (btn) btn.textContent = _kpiOrgSalesBrandFilterLabel(advertisers.length) + ' ▾';
  renderKpiOrgSalesStep2List();
}

// 체크박스 목록이 길어질 수 있어 검색으로 좁혀볼 수 있게 함 — 체크 상태 자체는 안 건드리고
// label의 display만 토글(2026-09-04). "전체 선택/해제"는 검색과 무관하게 항상 전체 대상.
function kpiOrgSalesBrandFilterSearch(q) {
  const query = (q || '').trim().toLowerCase();
  const labels = document.querySelectorAll('#kpi-orgsales-brand-filter-items label');
  let visibleCnt = 0;
  labels.forEach(lb => {
    const match = !query || (lb.dataset.label || '').includes(query);
    lb.style.display = match ? '' : 'none';
    if (match) visibleCnt++;
  });
  const noResult = document.getElementById('kpi-orgsales-brand-filter-noresult');
  if (noResult) noResult.style.display = (labels.length && visibleCnt === 0) ? '' : 'none';
}

// 검색 중이면(라벨이 display:none으로 숨겨진 게 있으면) "전체 선택/해제"도 검색 결과에만
// 적용 — 검색으로 안 보이는 항목의 체크 상태는 건드리지 않는다(2026-09-04, 사용자 지적).
// 검색 전(전부 보이는 상태)에는 기존과 동일하게 전체에 적용됨.
function kpiOrgSalesBrandFilterSetAll(checkAll) {
  document.querySelectorAll('#kpi-orgsales-brand-filter-items label').forEach(lb => {
    if (lb.style.display === 'none') return;
    const chk = lb.querySelector('input[type="checkbox"]');
    if (!chk) return;
    chk.checked = checkAll;
    if (checkAll) _kpiOrgSalesBrandFilter.keys.add(chk.dataset.key);
    else _kpiOrgSalesBrandFilter.keys.delete(chk.dataset.key);
  });
  const advertisers = _kpiOrgSalesAdvertisers(_kpiOrgSalesBonbu);
  const btn = document.getElementById('kpi-orgsales-brand-filter-btn');
  if (btn) btn.textContent = _kpiOrgSalesBrandFilterLabel(advertisers.length) + ' ▾';
  renderKpiOrgSalesStep2List();
}

function renderKpiOrgSalesStep2List() {
  const listEl = document.getElementById('kpi-orgsales-step2-list');
  if (!listEl) return;
  const advertisers = _kpiOrgSalesAdvertisers(_kpiOrgSalesBonbu)
    .filter(a => _kpiOrgSalesBrandFilter.keys.has(_kpiOrgSalesBrandKey(a.company, a.brand)));
  if (!advertisers.length) {
    listEl.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text3);font-size:13px;">선택된 조건에 맞는 광고주가 없습니다.</div>';
    return;
  }
  // _kpiOrgSalesAdvertisers()가 이미 광고주·브랜드 전부 가나다순으로 정렬해 주므로(연간요약·
  // 목표 설정 모달·브랜드 필터 목록과 동일 기준), 같은 광고주가 연속으로 나온다는 전제로
  // 그대로 묶는다 — 광고주명은 한 번만, 브랜드별 표는 그 아래로.
  const groups = [];
  advertisers.forEach(({ company, brand }) => {
    const last = groups[groups.length - 1];
    if (last && last.company === company) last.brands.push(brand);
    else groups.push({ company, brands: [brand] });
  });
  listEl.innerHTML = groups.map((g, gi) => {
    const sep = gi > 0 ? '<hr style="border:none;border-top:1px dashed var(--border2);margin:18px 0;">' : '';
    const brandTables = g.brands.map(brand => (typeof _plGBrandMonthlyHtml === 'function'
      ? _plGBrandMonthlyHtml(g.company, brand, brand, _kpiYear, { brandOnly: true })
      : '')).join('');
    return `${sep}<div style="margin-bottom:8px;"><span class="kpi-adv-line" style="display:inline;font-size:13.5px;font-weight:800;" onclick="plGoToAdvertiserDetail('${_escHtml(g.company)}')">${_escHtml(g.company)}</span></div>${brandTables}`;
  }).join('');
}

// KPI 화면 연도 — 공통 규칙(2025~올해+1). 내년은 항상 포함되므로
// 데이터가 아직 없는 내년 목표를 KPI 등록/수정에서 미리 입력해두는 워크플로가 막히지 않는다.
function _kpiYearOptions() {
  // 연도 선택지 공통 규칙(2025~올해+1, _yearOptRange) + 지금 보고 있는 연도. 내년 목표 미리 입력 워크플로는 그대로 가능
  const years = _yearOptRange(_kpiYear ? [_kpiYear] : []);
  return [...years].sort((a, b) => b - a).map(y =>
    `<option value="${y}"${String(y) === _kpiYear ? ' selected' : ''}>${y}년</option>`
  ).join('');
}

function initKpiScreen() {
  kpiSwitchTab('main'); // 메뉴 들어올 때마다 전사 KPI/매출현황 탭부터 보여준다
  const yr = document.getElementById('kpi-year');
  if (yr) {
    yr.innerHTML = _kpiYearOptions();
  }
  const orgSel = document.getElementById('kpi-org-filter');
  if (orgSel) {
    orgSel.innerHTML = '<option value="">전사 전체</option>' + _buildOrgSelectHTML();
    orgSel.value = _kpiOrgFilter;
  }
  const canEdit = _kpiCanEdit();
  const editBtnEl = document.getElementById('kpi-edit-btn');
  if (editBtnEl) editBtnEl.style.display = canEdit ? '' : 'none';
  _fbWatchKpiTargets(_kpiYear);
  _bepKpiInit();
}

function kpiYearChange() {
  _kpiYear = document.getElementById('kpi-year')?.value || String(new Date().getFullYear());
  _fbWatchKpiTargets(_kpiYear);
  // 전년 실적 비교가 있어서 선택 연도뿐 아니라 그 전년도도 같이 로드
  _campEnsureYearLoaded(_kpiYear, 'screen-kpi');
  _campEnsureYearLoaded(+_kpiYear - 1, 'screen-kpi');
  // 연도가 KPI/매출현황 전체(전사·본부별·BEP) 공통이라, BEP 월별 데이터도 새 연도로 다시 구독.
  if (_bepInited && _bepCanView()) { _bepMonthlyEdit = false; _fbWatchBepMonthly(_kpiYear); }
  // 본부별 매출 현황 탭을 보고 있으면 그 탭도 새 연도로 다시 그린다.
  if (_kpiActiveTab === 'orgsales') renderKpiOrgSales();
}

function kpiOrgChange() {
  _kpiOrgFilter = document.getElementById('kpi-org-filter')?.value || '';
  renderKpiClientListTable();
  renderKpiOrgTable();
}

function renderKpi() {
  renderKpiCards();
  renderKpiForecastBanner();
  renderKpiGrandTable();
  renderKpiClientListTable();
  renderKpiOrgTable();
  // 캠페인/KPI목표/PL_GOALS 구독 갱신 등으로 renderKpi()가 다시 불릴 때, 본부별 매출
  // 현황 탭을 보고 있었으면 그것도 같이 최신화한다.
  if (_kpiActiveTab === 'orgsales') renderKpiOrgSales();
}
/** KPI 본부·팀별 표 플로팅 가로스크롤바 동기화 (정산의 _stlSyncFakeScroll과 동일 패턴) */
function _kpiSyncFakeScroll() {
  const fake  = document.getElementById('kpi-fake-scroll');
  const inner = document.getElementById('kpi-fake-inner');
  if (!fake || !inner) return;
  // renderKpiOrgTable()이 실제로 만드는 id는 'kpi-org-table' + '-scroll-wrap'인데 여기서
  // 'table'이 빠진 이름을 찾고 있어서 항상 null이었다(2026-09-22, check-refs.js로 발견).
  const wrap = document.getElementById('kpi-org-table-scroll-wrap');
  if (!wrap || !document.getElementById('screen-kpi')?.classList.contains('active')) { fake.style.display = 'none'; return; }
  // display:none 상태에선 clientWidth=0이므로 먼저 표시 후 너비 계산
  fake.style.display = '';
  // fake는 .main 전체 너비, wrap은 .content 패딩 안쪽 너비 → 차이만큼 inner 너비 보정
  const widthDiff = fake.clientWidth - wrap.clientWidth;
  inner.style.width = (wrap.scrollWidth + widthDiff) + 'px';
  fake.onscroll = () => { wrap.scrollLeft = fake.scrollLeft; };
  wrap.onscroll = () => { fake.scrollLeft = wrap.scrollLeft; };
}
window.addEventListener('resize', () => {
  if (document.getElementById('screen-kpi')?.classList.contains('active')) _kpiSyncFakeScroll();
});

// KPI_DATA.bonbus는 Firestore에 저장된 그대로라, 조직 개편으로 없어진 본부/팀(예: 폐지된 1본부 3팀)의
// 옛 목표 데이터가 남아있어도 그대로 뜨고 합계에도 섞여 들어간다. ORG_STRUCTURE에 있는 본부/팀만
// 남기고, 새로 생긴 팀(예: 3본부 2팀)은 아직 Firestore에 데이터가 없어도 0으로 채워 항상 보이게 한다.
function _kpiValidBonbus() {
  const houseBonbus = _kpiHouseBonbus();
  return ORG_STRUCTURE.map(org => {
    const kb = (KPI_DATA.bonbus || []).find(b => b.name === org.bonbu);
    const teams = (org.teams || []).map(teamName => (kb?.teams || []).find(t => t.name === teamName) || { name: teamName, months: [] });
    // 팀 없는 담당자(본부장·실장 등) 캠페인이 있는 본부엔 '본부 직속' 가상팀을 맨 위에 둔다.
    if (houseBonbus.has(org.bonbu)) {
      teams.unshift((kb?.teams || []).find(t => t.name === KPI_HOUSE_TEAM) || { name: KPI_HOUSE_TEAM, months: [] });
    }
    return { name: org.bonbu, teams };
  });
}

function renderKpiCards() {
  const el = document.getElementById('kpi-cards');
  if (!el) return;

  const allTeamMonths = _kpiValidBonbus().flatMap(b => b.teams || []).flatMap(t => t.months || []);
  const annualTarget  = allTeamMonths.reduce((s, m) => s + (m.target || 0), 0);

  const now    = new Date();
  const curM   = String(now.getMonth() + 1).padStart(2, '0');
  const passed = _KPI_MONTHS.filter(m => m <= curM);

  const cumActual = passed.reduce((s, m) => s + _kpiCalcActual(_kpiYear, '', '', m), 0);
  // 전년실적은 팀별이 아니라 "전사" 통짜 버킷에서 읽는다(renderKpiGrandTable과 동일 소스, 2026-09-02).
  const jeonsaMonths = ((KPI_DATA.bonbus || []).find(b => b.name === '전사')?.teams || []).find(t => t.name === '전사')?.months || [];
  const cumPrev   = passed.reduce((s, m) => s + (jeonsaMonths.find(x => x.month === m)?.prevYear || 0), 0);

  // 예전엔 숫자(누적실적÷누적목표=페이스)와 막대(누적실적÷연간목표=연간진도)가 서로 다른
  // 기준이라 "123%인데 왜 막대는 안 채워져있냐"는 혼란이 있었다 — 숫자와 막대를 같은 기준
  // (연간 목표 대비 누적 실적)으로 통일한다(2026-09-15, 사용자 요청).
  const annualPct = annualTarget ? Math.round(cumActual / annualTarget * 100) : 0;
  const progW     = Math.min(100, annualPct);
  const progClr   = progW >= 100 ? 'var(--green)' : progW >= 80 ? 'var(--accent)' : 'var(--red)';

  const yoyHtml = cumPrev ? _kpiYoyHtml(cumActual, cumPrev) : '';

  el.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-card-label">연간 매출 KPI (전사)</div>
      <div class="kpi-card-value">${_fmtMoney(annualTarget)}원</div>
      <div class="kpi-card-sub">${_kpiYear}년 목표</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-card-label">누적 매출 (1월~${parseInt(curM)}월)</div>
      <div class="kpi-card-value">${_fmtMoney(cumActual)}원</div>
      <div class="kpi-card-sub">${yoyHtml || '&nbsp;'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-card-label">KPI 달성률</div>
      <div class="kpi-card-value" style="color:${annualPct>=100?'var(--green)':annualPct>=80?'var(--accent)':'var(--red)'};">${annualPct}%</div>
      <div class="kpi-card-prog"><div class="kpi-card-prog-bar" style="width:${progW}%;background:${progClr};"></div></div>
    </div>`;
}

function renderKpiForecastBanner() {
  const el = document.getElementById('kpi-forecast-banner');
  if (!el) return;
  const allTeamMonths = _kpiValidBonbus().flatMap(b => b.teams || []).flatMap(t => t.months || []);
  const annualTarget  = allTeamMonths.reduce((s, m) => s + (m.target || 0), 0);
  const curM    = String(new Date().getMonth() + 1).padStart(2, '0');
  const passed  = _KPI_MONTHS.filter(m => m <= curM);
  const remain  = 12 - passed.length;
  const cumActual = passed.reduce((s, m) => s + _kpiCalcActual(_kpiYear, '', '', m), 0);
  if (!passed.length || !cumActual) { el.innerHTML = ''; return; }
  const pace     = cumActual / passed.length;
  const forecast = Math.round(cumActual + pace * remain);
  const fcPct    = annualTarget ? Math.round(forecast / annualTarget * 100) : 0;
  const gap      = annualTarget - forecast;
  const gapColor = gap <= 0 ? 'var(--green)' : 'var(--red)';
  const gapLabel = gap <= 0 ? `목표 초과 ${_fmtW(Math.abs(gap))}` : `잔여 ${_fmtW(gap)}`;
  el.innerHTML = `<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:11px 18px;font-size:13px;color:var(--text2);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
    <span style="color:var(--text3);font-size:12px;">현재 페이스 기준 연말 예상 실적</span>
    <strong style="font-size:15px;color:var(--text1);">${_fmtW(forecast)}</strong>
    <span style="color:var(--text3);">·</span>
    <span>목표 <strong>${_fmtW(annualTarget)}</strong> 대비 <strong style="color:${fcPct>=100?'var(--green)':'var(--accent)'};">${fcPct}%</strong></span>
    <span style="color:var(--text3);">·</span>
    <span style="color:${gapColor};font-weight:600;">${gapLabel}</span>
    <span style="color:var(--text3);">·</span>
    <span style="color:var(--text3);font-size:12px;">남은 기간 ${remain}개월</span>
  </div>`;
}

function renderKpiGrandTable() {
  const el = document.getElementById('kpi-grand-table');
  if (!el) return;

  const curM = String(new Date().getMonth() + 1).padStart(2, '0');
  const tgt = {}, prev = {};
  _KPI_MONTHS.forEach(m => { tgt[m] = 0; prev[m] = 0; });
  _kpiValidBonbus().forEach(b => (b.teams || []).forEach(t => (t.months || []).forEach(md => {
    tgt[md.month]  = (tgt[md.month]  || 0) + (md.target  || 0);
  })));
  // "전년도 매출" — 팀별로 안 쪼개고 그 해 문서의 "전사" 통짜 버킷에서 바로 읽는다
  // (등록/수정 모달의 "전사 전년 실적" 입력과 짝, 2026-09-02).
  const jb = (KPI_DATA.bonbus || []).find(b => b.name === '전사') || {};
  const jt = (jb.teams || []).find(t => t.name === '전사') || {};
  (jt.months || []).forEach(md => { prev[md.month] = (prev[md.month] || 0) + (md.prevYear || 0); });

  const act = {}, turn = {};
  _KPI_MONTHS.forEach(m => { act[m] = _kpiCalcActual(_kpiYear, '', '', m); turn[m] = _kpiCalcActual(_kpiYear, '', '', m, 'turnover'); });
  const totAct  = _KPI_MONTHS.reduce((s, m) => s + act[m], 0);
  const totTurn = _KPI_MONTHS.reduce((s, m) => s + turn[m], 0);
  const totTgt  = _KPI_MONTHS.reduce((s, m) => s + tgt[m], 0);
  const totPrev = _KPI_MONTHS.reduce((s, m) => s + prev[m], 0);

  // "KPI 달성률(평균)" — 계산이 아니라 프로젝트일지 브랜드상세에서 담당자가 수기로 입력하는
  // "광고주 KPI 달성률"(PL_GOALS, kind:'monthly', advKpiRate)들을 월별로 모아 평균낸 것.
  const advRatesByMonth = {};
  _KPI_MONTHS.forEach(m => { advRatesByMonth[m] = []; });
  (typeof PL_GOALS !== 'undefined' ? PL_GOALS : []).forEach(g => {
    if (g.kind === 'monthly' && g.advKpiRate != null && (g.ym || '').startsWith(_kpiYear)) {
      const m = (g.ym || '').slice(5, 7);
      if (advRatesByMonth[m]) advRatesByMonth[m].push(g.advKpiRate);
    }
  });
  const avgOf = arr => arr.length ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) : null;

  // 연간합계·분기합계 칸은 둘 다 "합계"라 같은 연노랑으로, 나머지는 중립 배경만.
  const thC  = 'padding:8px 10px;border:1px solid var(--border);background:var(--surface2);font-weight:600;font-size:11px;color:var(--text2);text-align:center;white-space:nowrap;';
  const thQ  = 'padding:8px 10px;border:1px solid var(--border);background:#fff9e6;font-weight:700;font-size:11px;color:var(--text2);text-align:center;white-space:nowrap;';
  const tdL  = 'padding:7px 12px;border:1px solid var(--border);font-weight:600;font-size:12px;color:var(--text2);background:var(--surface2);white-space:nowrap;position:sticky;left:0;z-index:1;';
  const tdV  = 'padding:7px 10px;border:1px solid var(--border);text-align:right;font-size:12px;white-space:nowrap;';
  const tdAN = tdV + 'background:#fff9e6;font-weight:600;';
  const tdAC = 'padding:7px 10px;border:1px solid var(--border);text-align:center;font-size:12px;white-space:nowrap;background:#fff9e6;font-weight:800;';
  const tdQ  = tdV + 'background:#fff9e6;font-weight:700;';
  const tdQC = 'padding:7px 10px;border:1px solid var(--border);text-align:center;font-size:12px;white-space:nowrap;background:#fff9e6;font-weight:700;';
  const tdC  = tdV + 'text-align:center;';
  const nd   = '<span style="color:var(--text3)">—</span>';

  const qSum = (vals, q) => _KPI_QTR_MAP[q].reduce((s, m) => s + (vals[m] || 0), 0);
  const isFutureQ = q => _KPI_QTR_MAP[q].every(m => m > curM);

  const cols = _kpiShowQtr ? _KPI_QTR_COLS : _KPI_MONTHS;

  const colHdr = col => col.startsWith('Q')
    ? `<th style="${thQ}">${col}</th>`
    : `<th style="${thC}">${_KPI_ML[col]}</th>`;

  const actCell = (col, vals = act) => {
    if (col.startsWith('Q')) {
      if (isFutureQ(col)) return `<td style="${tdQ}">${nd}</td>`;
      return `<td style="${tdQ}">${_fmtKpi(qSum(vals, col))}</td>`;
    }
    return col > curM ? `<td style="${tdV}">${nd}</td>` : `<td style="${tdV}">${_fmtKpi(vals[col])}</td>`;
  };
  const tgtCell = (col) => col.startsWith('Q')
    ? `<td style="${tdQ}">${_fmtKpi(qSum(tgt, col))}</td>`
    : `<td style="${tdV}">${_fmtKpi(tgt[col])}</td>`;
  const yoyCell = (col, aVals, bVals) => {
    const s = col.startsWith('Q');
    const a = s ? qSum(aVals, col) : aVals[col] || 0;
    const b = s ? qSum(bVals, col) : bVals[col] || 0;
    const future = col.startsWith('Q') ? isFutureQ(col) : col > curM;
    const st = s ? tdQC : tdC;
    return future ? `<td style="${st}">${nd}</td>` : `<td style="${st}">${_kpiYoyHtml(a, b)}</td>`;
  };
  const prevCell = (col) => col.startsWith('Q')
    ? `<td style="${tdQ}">${_fmtKpi(qSum(prev, col))}</td>`
    : `<td style="${tdV}">${_fmtKpi(prev[col])}</td>`;
  const advRateCell = (col) => {
    const st = col.startsWith('Q') ? tdQC : tdC;
    const vals = col.startsWith('Q') ? _KPI_QTR_MAP[col].flatMap(m => advRatesByMonth[m] || []) : (advRatesByMonth[col] || []);
    const avg = avgOf(vals);
    return `<td style="${st}">${avg == null ? nd : avg + '%'}</td>`;
  };
  const totalAdvAvg = avgOf(_KPI_MONTHS.flatMap(m => advRatesByMonth[m] || []));
  // "KPI 달성률" — 매출 실적÷매출KPI 목표 비율. 본부·팀별 상세의 "KPI 달성률"/"달성률"과 같은 계산
  // (예전엔 이 자리에 아래 "광고주별 KPI 달성률(평균)"이 라벨만 다르게 잘못 들어가 있었음, 2026-09-03).
  const rateCell = (col) => {
    const isQ = col.startsWith('Q');
    const st = isQ ? tdQC : tdC;
    const future = isQ ? isFutureQ(col) : col > curM;
    if (future) return `<td style="${st}">${nd}</td>`;
    const a = isQ ? qSum(act, col) : (act[col] || 0);
    const b = isQ ? qSum(tgt, col) : (tgt[col] || 0);
    return `<td style="${st}">${_kpiRateHtml(a, b)}</td>`;
  };

  // 셀 너비를 min-width가 아니라 colgroup+table-layout:fixed로 고정 — min-width만 쓰면 내용
  // 길이(긴 라벨·숫자자릿수)에 따라 실제 렌더링 너비가 달라져서, 본부·팀별 상세와 월 세로줄이
  // 화면/데이터에 따라 어긋났었다(2026-09-03, 사용자 지적). 본부·팀별 상세와 같은 폭(GRAND_LABEL_W
  // = 본부·팀별 상세의 본부+팀+구분 합)을 쓰고, 월/분기 칸도 두 표가 같은 값을 쓰도록 상수화.
  const GRAND_LABEL_W = 270, YR_W = 110, MONTH_W = 92, QTR_W = 85;
  const colgroupHtml = `<colgroup><col style="width:${GRAND_LABEL_W}px;"><col style="width:${YR_W}px;">${cols.map(c => `<col style="width:${c.startsWith('Q') ? QTR_W : MONTH_W}px;">`).join('')}</colgroup>`;
  el.innerHTML = `<div style="overflow-x:auto;"><table class="kpi-tbl" style="width:max-content;table-layout:fixed;">
    ${colgroupHtml}
    <thead>
    <tr><th colspan="${2 + cols.length}" style="padding:4px 10px;border:1px solid var(--border);background:var(--surface2);font-size:11px;font-weight:400;color:var(--text3);text-align:right;">(단위: 원/건)</th></tr>
    <tr>
      <th style="${thC}text-align:left;position:sticky;left:0;z-index:2;">구분</th>
      <th style="${thC}background:#fff9e6;">연간합계</th>
      ${cols.map(colHdr).join('')}
    </tr></thead>
    <tbody>
      <tr><td style="${tdL}">${_kpiTipLabel('실청구액 기준(대행수수료 차감 전)', '취급고', '7px 12px')}</td><td style="${tdAN}">${_fmtKpi(totTurn)}</td>${cols.map(c => actCell(c, turn)).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('취급고 − 대행수수료(실청구액 × 대행료율)', '매출', '7px 12px')}</td><td style="${tdAN}">${_fmtKpi(totAct)}</td>${cols.map(c => actCell(c)).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('매출 목표입니다 — 월별로 입력한 값의 합', '매출 KPI', '7px 12px')}</td><td style="${tdAN}">${_fmtKpi(totTgt)}</td>${cols.map(tgtCell).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('매출 ÷ 매출 KPI로 자동 계산됩니다', 'KPI 달성률', '7px 12px')}</td><td style="${tdAC}">${_kpiRateHtml(totAct, totTgt)}</td>${cols.map(rateCell).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('각 브랜드에서 수기 입력된 광고주 월 KPI 달성률의 평균입니다 — 매출과는 무관', '광고주별 KPI 달성률(평균)', '7px 12px')}</td><td style="${tdAC}font-weight:600;">${totalAdvAvg == null ? nd : totalAdvAvg + '%'}</td>${cols.map(advRateCell).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('전년도 같은 기간의 매출입니다(전사 전년 실적 입력값)', '전년도 매출', '7px 12px')}</td><td style="${tdAN}">${_fmtKpi(totPrev)}</td>${cols.map(prevCell).join('')}</tr>
      <tr><td style="${tdL}">${_kpiTipLabel('전년 대비 증감률입니다 — (매출 − 전년도 매출) ÷ 전년도 매출', 'YoY', '7px 12px')}</td><td style="${tdAC}">${_kpiYoyHtml(totAct,totPrev)}</td>${cols.map(c=>yoyCell(c,act,prev)).join('')}</tr>
    </tbody>
  </table></div>`;
}

// 본부/팀별 "월별 광고 리스트" — 광고주 1명당 1행, 활동한 달 칸에 이름을 그대로 표기.
// 행은 첫 활동월 빠른 순 정렬(같은 달이면 이름 가나다순). 분기합계 열은 표시하지 않는다
// (2026-08-28: 여러 광고주를 한 칸에 나열하던 이전 방식에서 이 방식으로 교체).
function renderKpiClientListTable() {
  const el = document.getElementById('kpi-clientlist-table');
  if (!el) return;
  // 광고주 검색 — 행을 걸러내진 않고(달마다 같은 광고주가 여러 칸에 흩어져 나오는 표라 필터링하면
  // 맥락이 끊김) 이름 글자만 하이라이트한다. _plHighlight/.pl-mark는 프로젝트일지 전용으로
  // 만들어졌지만 style.css에 전역으로 박혀있는 클래스라 그대로 재사용한다(2026-09-15, 사용자 요청).
  const kpiAdvQ = (document.getElementById('kpi-clientlist-search')?.value || '').trim();
  const { bonbu, team } = _parseOrgFilter(_kpiOrgFilter);

  const teamsToShow = [];
  _kpiValidBonbus().forEach(b => {
    if (bonbu && b.name !== bonbu) return;
    (b.teams || []).forEach(t => {
      if (team && t.name !== team) return;
      teamsToShow.push({ bonbuName: b.name, ...t });
    });
  });

  if (!teamsToShow.length) {
    el.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text3);font-size:13px;">KPI 데이터가 없습니다. KPI 등록/수정으로 데이터를 입력하세요.</div>';
    return;
  }

  const thC  = 'padding:8px 10px;border:1px solid var(--border);background:var(--surface2);font-weight:600;font-size:11px;color:var(--text2);text-align:center;white-space:nowrap;';
  const tdL  = 'padding:7px 10px;border:1px solid var(--border);font-weight:600;font-size:11px;color:var(--text2);background:var(--surface2);white-space:nowrap;';
  const tdSN = 'padding:4px 10px;border:1px solid var(--border);font-weight:800;font-size:10px;color:var(--text2);background:var(--surface2);white-space:nowrap;';
  const tdC  = 'padding:4px 10px;border:1px solid var(--border);text-align:center;font-size:10px;white-space:nowrap;';
  const tdAC = tdC + 'background:#fff9e6;font-size:11px;font-weight:500;';
  // 광고주명이 나오는 행(광고주 1명당 1행) 전용 — 위아래 테두리 없이 세로 여백만 아주 좁게(1px)
  // 줘서 행끼리 촘촘하게 이어지게 한다. 좌우 구분선은 그대로 유지.
  const tdCN  = 'padding:0 10px;line-height:16px;border-left:1px solid var(--border);border-right:1px solid var(--border);border-top:none;border-bottom:none;text-align:center;font-size:14px;white-space:nowrap;';
  const tdACN = tdCN + 'background:#fff9e6;font-size:11px;font-weight:500;';
  const nd   = ''; // 빈 값은 "—" 대신 그냥 공란(2026-08-28)

  // 분기합계 열은 이 표에서는 생략 — 항상 12개월만 표시(_kpiShowQtr 토글과 무관).
  const cols = _KPI_MONTHS;
  const colHdr = col => `<th style="${thC}min-width:78px;">${_KPI_ML[col]}</th>`;

  // style.css:117 tbody tr{border-bottom:1px solid var(--border);}가 진짜 원인 — border-collapse에서는
  // td에 아무리 border-bottom:0 !important를 줘도 "더 굵은 쪽이 이긴다" 규칙 때문에 tr의 1px에 밀려서
  // 계속 보였다. tr 자체의 border-bottom을 죽여야 진짜로 없어진다(2026-08-28, 사용자가 원인 직접 지목).
  let html = `<style>
    .kpi-bonbu-sep td{border-top:2px solid var(--border) !important;}
    .kpi-bonbu-end-sep td{border-top:2px solid var(--accent) !important;}
    #kpi-clientlist-table tbody tr{border-bottom:0 !important;}
    #kpi-clientlist-table td{border-bottom:0 !important;}
    #kpi-clientlist-table td.kpi-adv-row-cell{border-top:0 !important;border-bottom:0 !important;}
    /* 본부합계 줄(kpi-bonbu-sep/end-sep)만 border-bottom을 다시 살린다 — 광고주 데이터 행과 달리
       숫자 요약 줄이라 위아래 구분선이 있는 게 자연스럽다(2026-08-31). */
    #kpi-clientlist-table tr.kpi-bonbu-sep td,
    #kpi-clientlist-table tr.kpi-bonbu-end-sep td{border-bottom:1px solid var(--border) !important;}
    /* 같은 본부 안에서 팀이 바뀌는 경계줄 — 본부합계와 같은 두께/색의 구분선(2026-08-31) */
    #kpi-clientlist-table tr.kpi-team-sep td{border-top:1px solid var(--border) !important;}
    #kpi-clientlist-table .kpi-adv-line{font-size:12px;line-height:1.3;}
    /* 각 팀의 첫 번째 광고주 행만 line-height를 다르게(2026-08-31) */
    #kpi-clientlist-table tr.kpi-row-first .kpi-adv-line{line-height:1.5;}
  </style>
  <div style="overflow-x:auto;"><table class="kpi-tbl" style="width:max-content;">
    <thead>
    <tr>
      <th style="${thC}text-align:left;min-width:60px;position:sticky;left:0;z-index:2;">본부</th>
      <th style="${thC}text-align:left;min-width:60px;">팀</th>
      <th style="${thC}min-width:88px;background:#fff9e6;">연간합계</th>
      ${cols.map(colHdr).join('')}
    </tr></thead><tbody>`;

  const groups = [];
  teamsToShow.forEach(t => {
    const last = groups[groups.length - 1];
    if (last && last.bonbuName === t.bonbuName) last.teams.push(t);
    else groups.push({ bonbuName: t.bonbuName, teams: [t] });
  });

  groups.forEach((g, gi) => {
    const isFirstGroup = gi === 0;

    const teamData = g.teams.map(t => {
      const clientList = {}; _KPI_MONTHS.forEach(m => { clientList[m] = _kpiCalcClientList(_kpiYear, t.bonbuName, t.name, m); });
      return { t, clientList };
    });

    const bMonthSum = m => teamData.reduce((s, d) => s + d.clientList[m].length, 0);
    const bTotClients = _KPI_MONTHS.reduce((s, m) => s + bMonthSum(m), 0);
    const bCell = col => `<td style="${tdC}">${bMonthSum(col) || nd}</td>`;
    html += `<tr class="${isFirstGroup ? 'kpi-bonbu-sep' : 'kpi-bonbu-end-sep'}">
      <td style="${tdSN}position:sticky;left:0;z-index:1;">${_escHtml(g.bonbuName)}</td><td style="${tdSN}">본부 합계</td>
      <td style="${tdAC}">${bTotClients||nd}</td>${cols.map(bCell).join('')}
    </tr>`;

    teamData.forEach(({ t, clientList }, ti) => {
      // 광고주 1명당 1행 — 활동한 달 칸에 이름을 그대로 표기, 첫 활동월 빠른 순 정렬.
      const companies = new Map();
      _KPI_MONTHS.forEach((m, idx) => {
        (clientList[m] || []).forEach(({ name, brands }) => {
          if (!companies.has(name)) companies.set(name, { firstIdx: idx, active: new Array(12).fill(false), brandsByMonth: new Array(12).fill(null) });
          const c = companies.get(name);
          c.active[idx] = true;
          c.brandsByMonth[idx] = brands;
        });
      });
      const rows = [...companies.entries()]
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => a.firstIdx - b.firstIdx || a.name.localeCompare(b.name, 'ko'));

      if (!rows.length) {
        html += `<tr class="kpi-bonbu-sep">
          <td style="${tdL}position:sticky;left:0;z-index:1;">${_escHtml(t.bonbuName)}</td><td style="${tdL}">${_escHtml(t.name)}</td>
          <td style="${tdAC}">${nd}</td>${cols.map(() => `<td style="${tdC}">${nd}</td>`).join('')}
        </tr>`;
        return;
      }

      rows.forEach((r, ri) => {
        const activeCnt = r.active.filter(Boolean).length;
        const rowCells = cols.map((col, mi) => {
          if (!r.active[mi]) return `<td class="kpi-adv-row-cell" style="${tdCN}">${nd}</td>`;
          const brands = r.brandsByMonth[mi];
          const full = brands.length ? `${r.name} · ${brands.join(', ')}` : r.name;
          return `<td class="kpi-adv-cell kpi-adv-row-cell" style="${tdCN}"><span class="kpi-adv-line" data-adv="${_escHtml(full)}" onmouseenter="plShowBubble(this,this.dataset.adv)" onmouseleave="plHideBubble()" onclick="plGoToAdvertiserDetail('${_escHtml(r.name)}')">${_plHighlight(r.name, kpiAdvQ)}</span></td>`;
        }).join('');
        // 광고주 데이터 행은 어떤 행에도 kpi-bonbu-sep 클래스를 붙이지 않는다 — 그 클래스의
        // border-top:...!important 규칙이 있으면 tdCN/tdACN의 border-top:none이 무시돼서
        // 광고주명 칸에 위 테두리가 보여버린다(팀 경계선보다 "광고주 칸엔 테두리 없음"이 우선).
        // kpi-adv-row-cell 클래스 + 위 스코프 CSS로 한 번 더 못박아서 어떤 경우에도 안 보이게 한다.
        // 같은 본부 안에서 팀이 바뀌는 첫 행(ti>0 && ri===0)에만 kpi-team-sep로 구분선 표시.
        // 팀의 첫 행(ri===0)에는 kpi-row-first도 같이 붙여서 그 행의 광고주명 line-height만 다르게 준다.
        const rowClasses = [];
        if (ri === 0) rowClasses.push('kpi-row-first');
        if (ti > 0 && ri === 0) rowClasses.push('kpi-team-sep');
        const rowClsAttr = rowClasses.length ? ` class="${rowClasses.join(' ')}"` : '';
        html += `<tr${rowClsAttr}>
          ${ri === 0 ? `<td style="${tdL}position:sticky;left:0;z-index:1;" rowspan="${rows.length}">${_escHtml(t.bonbuName)}</td><td style="${tdL}" rowspan="${rows.length}">${_escHtml(t.name)}</td>` : ''}
          <td class="kpi-adv-row-cell" style="${tdACN}">${activeCnt}</td>${rowCells}
        </tr>`;
      });
    });
  });

  html += '</tbody></table></div>';
  el.innerHTML = html;
}

// targetId/orgFilterOverride는 "본부별 매출 현황" 탭에서 이 표를 본부 하나만 걸러
// 재사용하기 위한 매개변수 — 인자 없이 부르면 기존과 완전히 동일(전사 KPI/매출현황 탭용).
// "KPI 달성률"(매출÷매출KPI 자동 계산)과 "광고주별 KPI 달성률(평균)"(프로젝트일지에서 수기
// 입력한 값의 평균)이 바로 붙어있어 같은 방식으로 계산되는 것처럼 보인다는 지적으로, 라벨에
// hover 설명을 단다(2026-09-11). projectlog.js의 _plShowFixedTip을 그대로 재사용.
function _kpiTipLabel(text, label, fillPad) {
  // fillPad(예: '7px 12px' = 셀 tdL 패딩)를 주면 라벨 span을 그만큼 음수마진으로 넓혀 셀 전체가
  // hover(툴팁) 영역이 되게 한다. 안 주면 기존대로 글자 부분만 hover. _plShowFixedTip은 올라간
  // 요소(this) 기준으로 말풍선 위치를 잡으므로 span을 넓혀도 동작은 그대로다.
  const tip = _escHtml(text).replace(/'/g, "&#39;");
  const fill = fillPad ? `display:block;margin:${fillPad.split(/\s+/).map(v => '-' + v).join(' ')};padding:${fillPad};` : '';
  return `<span${fill ? ` style="${fill}"` : ''} onmouseenter="_plShowFixedTip(this,'${tip}')" onmouseleave="_plHideFixedTip()">${label}</span>`;
}
function renderKpiOrgTable(targetId, orgFilterOverride) {
  targetId = targetId || 'kpi-org-table';
  const isMain = targetId === 'kpi-org-table';
  const el = document.getElementById(targetId);
  if (!el) return;
  const scrollWrapId = targetId + '-scroll-wrap';
  const { bonbu, team } = _parseOrgFilter(orgFilterOverride != null ? orgFilterOverride : _kpiOrgFilter);

  const teamsToShow = [];
  _kpiValidBonbus().forEach(b => {
    if (bonbu && b.name !== bonbu) return;
    (b.teams || []).forEach(t => {
      if (team && t.name !== team) return;
      teamsToShow.push({ bonbuName: b.name, ...t });
    });
  });

  if (!teamsToShow.length) {
    el.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text3);font-size:13px;">KPI 데이터가 없습니다. KPI 등록/수정으로 데이터를 입력하세요.</div>';
    if (isMain) setTimeout(_kpiSyncFakeScroll, 0);
    return;
  }

  const curM = String(new Date().getMonth() + 1).padStart(2, '0');
  // 연간합계·분기합계(Q1~Q4) 칸은 둘 다 "합계"라 같은 연노랑으로(매출·광고주 구분 없이 동일),
  // 나머지 칸은 중립 배경만.
  const thC  = 'padding:8px 10px;border:1px solid var(--border);background:var(--surface2);font-weight:600;font-size:11px;color:var(--text2);text-align:center;white-space:nowrap;';
  const thQ  = 'padding:8px 10px;border:1px solid var(--border);background:#fff9e6;font-weight:700;font-size:11px;color:var(--text2);text-align:center;white-space:nowrap;';
  const tdL  = 'padding:7px 10px;border:1px solid var(--border);font-weight:600;font-size:11px;color:var(--text2);background:var(--surface2);white-space:nowrap;';
  const tdV  = 'padding:6px 10px;border:1px solid var(--border);text-align:right;font-size:12px;white-space:nowrap;';
  const tdAN = tdV + 'background:#fff9e6;font-weight:800;';
  const tdAC = 'padding:6px 10px;border:1px solid var(--border);text-align:center;font-size:12px;white-space:nowrap;background:#fff9e6;font-weight:800;';
  const tdQ  = tdV + 'background:#fff9e6;font-weight:700;';
  const tdQC = 'padding:6px 10px;border:1px solid var(--border);text-align:center;font-size:12px;white-space:nowrap;background:#fff9e6;font-weight:700;';
  const tdC  = tdV + 'text-align:center;';
  const nd   = '<span style="color:var(--text3)">—</span>';

  const cols = _kpiShowQtr ? _KPI_QTR_COLS : _KPI_MONTHS;
  const qSum     = (vals, q) => _KPI_QTR_MAP[q].reduce((s, m) => s + (vals[m] || 0), 0);
  const isFutureQ = q => _KPI_QTR_MAP[q].every(m => m > curM);
  const colHdr   = col => col.startsWith('Q')
    ? `<th style="${thQ}">${col}</th>`
    : `<th style="${thC}">${_KPI_ML[col]}</th>`;

  // 셀 너비를 min-width가 아니라 colgroup+table-layout:fixed로 고정 — 그랜드테이블과 같은
  // 상수(BONBU_W+TEAM_W+GUBUN_W = 그랜드테이블 GRAND_LABEL_W)를 써서 월 세로줄이 두 표에서
  // 항상 같은 위치에 오도록 한다(2026-09-03, min-width만으론 내용 길이에 따라 어긋났었음).
  const BONBU_W = 60, TEAM_W = 60, GUBUN_W = 150, YR_W = 110, MONTH_W = 92, QTR_W = 85;
  const colgroupHtml = `<colgroup><col style="width:${BONBU_W}px;"><col style="width:${TEAM_W}px;"><col style="width:${GUBUN_W}px;"><col style="width:${YR_W}px;">${cols.map(c => `<col style="width:${c.startsWith('Q') ? QTR_W : MONTH_W}px;">`).join('')}</colgroup>`;

  // 본부합계↔팀블록, 같은 본부 안 팀들 사이 경계는 kpi-bonbu-sep(기본 테두리색), 본부 자체가
  // 끝나고 다음 본부로 넘어가는 경계(예: 1본부 2팀 맨 밑↔2본부 본부합계)만 kpi-bonbu-end-sep로
  // 파랗게 구분한다 — td마다 이미 인라인으로 1px 테두리를 박아놔서(border:1px solid var(--border))
  // !important 없이는 안 먹는다.
  let html = `<style>
    .kpi-bonbu-sep td{border-top:2px solid var(--border) !important;}
    .kpi-bonbu-end-sep td{border-top:2px solid var(--accent) !important;}
  </style>
  <div id="${scrollWrapId}" style="overflow-x:auto;"><table class="kpi-tbl" style="width:max-content;table-layout:fixed;">
    ${colgroupHtml}
    <thead>
    <tr><th colspan="${4 + cols.length}" style="padding:4px 10px;border:1px solid var(--border);background:var(--surface2);font-size:11px;font-weight:400;color:var(--text3);text-align:right;">(단위: 원/건)</th></tr>
    <tr>
      <th style="${thC}text-align:left;position:sticky;left:0;z-index:2;">본부</th>
      <th style="${thC}text-align:left;">팀</th>
      <th style="${thC}text-align:left;">구분</th>
      <th style="${thC}background:#fff9e6;">연간합계</th>
      ${cols.map(colHdr).join('')}
    </tr></thead><tbody>`;

  // 본부 그룹별로 묶기 — 이미 ORG_STRUCTURE 순서라 같은 본부 팀들이 인접해서 나열되어 있다.
  const groups = [];
  teamsToShow.forEach(t => {
    const last = groups[groups.length - 1];
    if (last && last.bonbuName === t.bonbuName) last.teams.push(t);
    else groups.push({ bonbuName: t.bonbuName, teams: [t] });
  });

  // 본부 합계 줄 — 라벨·월별 칸은 중립 배경, 연간합계·분기합계 칸만 연노랑(tdSVY/tdSCY).
  const tdSN = 'padding:7px 10px;border:1px solid var(--border);font-weight:800;font-size:11px;color:var(--text2);background:var(--surface2);white-space:nowrap;';
  const tdSV = 'padding:6px 10px;border:1px solid var(--border);text-align:right;font-size:12px;font-weight:600;white-space:nowrap;';
  const tdSC = 'padding:6px 10px;border:1px solid var(--border);text-align:center;font-size:10px;font-weight:800;white-space:nowrap;';
  const tdSVY = tdSV + 'background:#fff9e6;';
  const tdSCY = tdSC + 'background:#fff9e6;';

  groups.forEach((g, gi) => {
    const isFirstGroup = gi === 0;

    // ── 본부 합계 — 팀이 하나뿐인 본부(예: 2본부)도 항상 보여준다. ──
    // 매출 실적·목표는 팀별 값을 그대로 합산(_kpiCalcActual을 팀 없이 본부 단위로 다시 불러 합산과 동일).
    // "광고주별 KPI 달성률(평균)"은 목표 광고주 수와 무관 — 그 본부 소속 광고주/브랜드들의
    // "월 KPI 달성률"(projectGoals.advKpiRate) 수기입력값을 그대로 평균낸다(2026-08-28).
    {
      const bAct = {}, bTurn = {}, bTgt = {}, bClientRate = {};
      _KPI_MONTHS.forEach(m => {
        bAct[m]  = _kpiCalcActual(_kpiYear, g.bonbuName, '', m);
        bTurn[m] = _kpiCalcActual(_kpiYear, g.bonbuName, '', m, 'turnover');
        bTgt[m] = g.teams.reduce((s, t) => s + ((t.months || []).find(x => x.month === m)?.target || 0), 0);
        bClientRate[m] = _kpiBonbuAdvKpiRateAvg(g.bonbuName, `${_kpiYear}-${m}`);
      });
      const totBAct  = _KPI_MONTHS.reduce((s, m) => s + bAct[m], 0);
      const totBTurn = _KPI_MONTHS.reduce((s, m) => s + bTurn[m], 0);
      const totBTgt = _KPI_MONTHS.reduce((s, m) => s + bTgt[m], 0);
      const validRates = _KPI_MONTHS.map(m => bClientRate[m]).filter(r => r != null);
      const totBClientRate = validRates.length ? Math.round(validRates.reduce((s, r) => s + r, 0) / validRates.length) : null;

      const sActCell = (col, vals = bAct) => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdSVY : tdSV;
        if (isQ) return isFutureQ(col) ? `<td style="${st}">${nd}</td>` : `<td style="${st}">${_fmtKpi(qSum(vals,col))}</td>`;
        return col > curM ? `<td style="${st}">${nd}</td>` : `<td style="${st}">${_fmtKpi(vals[col])}</td>`;
      };
      const sTgtCell = col => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdSVY : tdSV;
        return isQ ? `<td style="${st}">${_fmtKpi(qSum(bTgt,col))}</td>` : `<td style="${st}">${_fmtKpi(bTgt[col])}</td>`;
      };
      const sRateCell = col => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdSCY : tdSC;
        if (isQ ? isFutureQ(col) : col > curM) return `<td style="${st}">${nd}</td>`;
        const a = isQ ? qSum(bAct,col) : (bAct[col]||0);
        const b = isQ ? qSum(bTgt,col) : (bTgt[col]||0);
        return `<td style="${st}">${_kpiRateHtml(a,b)}</td>`;
      };
      const sClientRateCell = col => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdSCY : tdSC;
        if (isQ ? isFutureQ(col) : col > curM) return `<td style="${st}">${nd}</td>`;
        if (isQ) {
          const rs = _KPI_QTR_MAP[col].map(m => bClientRate[m]).filter(r => r != null);
          return `<td style="${st}">${_kpiRateNumHtml(rs.length ? Math.round(rs.reduce((s,r)=>s+r,0)/rs.length) : null)}</td>`;
        }
        return `<td style="${st}">${_kpiRateNumHtml(bClientRate[col])}</td>`;
      };

      const sumRows = [
        { label:_kpiTipLabel('실청구액 기준(대행수수료 차감 전)', '취급고', '7px 10px'), total:`<td style="${tdSVY}">${_fmtKpi(totBTurn)}</td>`, cells: cols.map(c => sActCell(c, bTurn)).join('') },
        { label:_kpiTipLabel('취급고 − 대행수수료(실청구액 × 대행료율)', '매출', '7px 10px'), total:`<td style="${tdSVY}">${_fmtKpi(totBAct)}</td>`,  cells: cols.map(c => sActCell(c)).join('') },
        { label:_kpiTipLabel('매출 목표입니다 — 월별로 입력한 값의 합', '매출 KPI', '7px 10px'), total:`<td style="${tdSVY}">${_fmtKpi(totBTgt)}</td>`,               cells: cols.map(sTgtCell).join('') },
        { label:_kpiTipLabel('매출 ÷ 매출 KPI로 자동 계산됩니다', '매출 KPI 달성률', '7px 10px'),                 total:`<td style="${tdSCY}">${_kpiRateHtml(totBAct,totBTgt)}</td>`,  cells: cols.map(sRateCell).join('') },
        { label:_kpiTipLabel('각 브랜드에서 수기 입력된 광고주 월 KPI 달성률의 평균입니다 — 매출과는 무관', '광고주별 KPI 달성률(평균)', '7px 10px'),  total:`<td style="${tdSCY}">${_kpiRateNumHtml(totBClientRate)}</td>`, cells: cols.map(sClientRateCell).join('') },
      ];
      const collapseKey = `${targetId}::${g.bonbuName}`;
      const isCollapsed = !_kpiOrgExpandedBonbus.has(collapseKey);
      const arrow = isCollapsed ? '▸' : '▾';
      sumRows.forEach((row, ri) => {
        const cls = ri === 0 ? (isFirstGroup ? 'kpi-bonbu-sep' : 'kpi-bonbu-end-sep') : '';
        html += `<tr${cls ? ` class="${cls}"` : ''} style="cursor:pointer;" onclick="_kpiOrgToggleBonbu('${_escHtml(targetId)}','${_escHtml(g.bonbuName)}')">
          ${ri === 0 ? `<td style="${tdSN}position:sticky;left:0;z-index:1;" rowspan="${sumRows.length}"><span style="display:inline-block;width:12px;">${arrow}</span>${_escHtml(g.bonbuName)}</td><td style="${tdSN}" rowspan="${sumRows.length}">본부 합계</td>` : ''}
          <td style="${tdSN}">${row.label}</td>
          ${row.total}${row.cells}
        </tr>`;
      });
    }
    if (!_kpiOrgExpandedBonbus.has(`${targetId}::${g.bonbuName}`)) return; // 펼친 적 없는(=접힌) 본부는 팀 상세 생략

    // ── 팀별 블록 — 이제 본부 합계가 항상 앞에 있으므로, 모든 팀 블록의 첫 줄은 항상 구분선을 받는다
    // (첫 팀이면 본부합계↔팀 경계, 두 번째 팀부터는 팀↔팀 경계 — 둘 다 같은 색 kpi-bonbu-sep).
    g.teams.forEach(t => {
      const acts  = {}, turns = {};
      _KPI_MONTHS.forEach(m => { acts[m] = _kpiCalcActual(_kpiYear, t.bonbuName, t.name, m); turns[m] = _kpiCalcActual(_kpiYear, t.bonbuName, t.name, m, 'turnover'); });
      const tgts  = {}, prevs = {};
      _KPI_MONTHS.forEach(m => {
        const md = (t.months || []).find(x => x.month === m) || {};
        tgts[m]  = md.target      || 0;
        prevs[m] = md.prevYear    || 0;
      });

      const totAct     = _KPI_MONTHS.reduce((s, m) => s + acts[m], 0);
      const totTurn    = _KPI_MONTHS.reduce((s, m) => s + turns[m], 0);
      const totTgt     = _KPI_MONTHS.reduce((s, m) => s + tgts[m], 0);
      const totPrev    = _KPI_MONTHS.reduce((s, m) => s + prevs[m], 0);

      // "광고주별 KPI 달성률(평균)" — 본부 합계 행과 같은 계산을 팀 단위로(team 인자 추가, 2026-09-03)
      const tClientRate = {};
      _KPI_MONTHS.forEach(m => { tClientRate[m] = _kpiBonbuAdvKpiRateAvg(t.bonbuName, `${_kpiYear}-${m}`, t.name); });
      const validTRates = _KPI_MONTHS.map(m => tClientRate[m]).filter(r => r != null);
      const totTClientRate = validTRates.length ? Math.round(validTRates.reduce((s, r) => s + r, 0) / validTRates.length) : null;

      const teamLabel = (t.name === KPI_HOUSE_TEAM)
        ? `<span style="color:var(--accent);cursor:pointer;font-weight:600;" title="본부 귀속 내역 보기" onclick="_kpiOpenRevBucket('${_escHtml(t.bonbuName)}')">${_escHtml(t.name)} 🔍</span>`
        : _escHtml(t.name);

      const actCell = (col, vals = acts) => {
        if (col.startsWith('Q')) return isFutureQ(col) ? `<td style="${tdQ}">${nd}</td>` : `<td style="${tdQ}">${_fmtKpi(qSum(vals,col))}</td>`;
        return col > curM ? `<td style="${tdV}">${nd}</td>` : `<td style="${tdV}">${_fmtKpi(vals[col])}</td>`;
      };
      const tgtCell = col => {
        if (col.startsWith('Q')) return `<td style="${tdQ}">${_fmtKpi(qSum(tgts,col))}</td>`;
        return `<td style="${tdV}">${_fmtKpi(tgts[col])}</td>`;
      };
      const prevCell = col => {
        if (col.startsWith('Q')) return `<td style="${tdQ}">${_fmtKpi(qSum(prevs,col))}</td>`;
        return `<td style="${tdV}">${_fmtKpi(prevs[col])}</td>`;
      };
      const rateCell = (col, aVals, bVals) => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdQC : tdC;
        const future = isQ ? isFutureQ(col) : col > curM;
        if (future) return `<td style="${st}">${nd}</td>`;
        const a = isQ ? qSum(aVals,col) : (aVals[col]||0);
        const b = isQ ? qSum(bVals,col) : (bVals[col]||0);
        return `<td style="${st}">${_kpiRateHtml(a,b)}</td>`;
      };
      const yoyCell = col => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdQC : tdC;
        const future = isQ ? isFutureQ(col) : col > curM;
        if (future) return `<td style="${st}">${nd}</td>`;
        const a = isQ ? qSum(acts,col) : (acts[col]||0);
        const b = isQ ? qSum(prevs,col) : (prevs[col]||0);
        return `<td style="${st}">${_kpiYoyHtml(a,b)}</td>`;
      };
      const tClientRateCell = col => {
        const isQ = col.startsWith('Q'); const st = isQ ? tdQC : tdC;
        if (isQ ? isFutureQ(col) : col > curM) return `<td style="${st}">${nd}</td>`;
        if (isQ) {
          const rs = _KPI_QTR_MAP[col].map(m => tClientRate[m]).filter(r => r != null);
          return `<td style="${st}">${_kpiRateNumHtml(rs.length ? Math.round(rs.reduce((s,r)=>s+r,0)/rs.length) : null)}</td>`;
        }
        return `<td style="${st}">${_kpiRateNumHtml(tClientRate[col])}</td>`;
      };
      // 전년도 매출·YoY 행은 일단 숨김 처리 — 계산 로직(totPrev/prevCell/yoyCell)은 그대로
      // 두고 렌더링에서만 뺐다(2026-08-28, 나중에 다시 보여줄 수도 있어 삭제하지 않음).
      const rows = [
        { label:_kpiTipLabel('실청구액 기준(대행수수료 차감 전)', '취급고', '7px 10px'), total:`<td style="${tdAN}">${_fmtKpi(totTurn)}</td>`, cells: cols.map(c => actCell(c, turns)).join('') },
        { label:_kpiTipLabel('취급고 − 대행수수료(실청구액 × 대행료율)', '매출', '7px 10px'), total:`<td style="${tdAN}">${_fmtKpi(totAct)}</td>`,  cells: cols.map(c => actCell(c)).join('') },
        { label:_kpiTipLabel('매출 목표입니다 — 월별로 입력한 값의 합', '매출 KPI', '7px 10px'),        total:`<td style="${tdAN}">${_fmtKpi(totTgt)}</td>`,          cells: cols.map(tgtCell).join('') },
        { label:_kpiTipLabel('매출 ÷ 매출 KPI로 자동 계산됩니다', '매출 KPI 달성률', '7px 10px'),          total:`<td style="${tdAC}">${_kpiRateHtml(totAct,totTgt)}</td>`, cells: cols.map(c=>rateCell(c,acts,tgts)).join('') },
        { label:_kpiTipLabel('각 브랜드에서 수기 입력된 광고주 월 KPI 달성률의 평균입니다 — 매출과는 무관', '광고주별 KPI 달성률(평균)', '7px 10px'), total:`<td style="${tdAC}">${_kpiRateNumHtml(totTClientRate)}</td>`, cells: cols.map(tClientRateCell).join('') },
      ];
      const TOTAL_ROWS = rows.length;

      rows.forEach((row, ri) => {
        const cls = ri === 0 ? 'kpi-bonbu-sep' : '';
        html += `<tr${cls ? ` class="${cls}"` : ''}>
          ${ri === 0 ? `<td style="${tdL}position:sticky;left:0;z-index:1;" rowspan="${TOTAL_ROWS}">${_escHtml(t.bonbuName)}</td><td style="${tdL}" rowspan="${TOTAL_ROWS}">${teamLabel}</td>` : ''}
          <td style="${tdL}">${row.label}</td>
          ${row.total}${row.cells}
        </tr>`;
      });
    });
  });

  html += '</tbody></table></div>';
  el.innerHTML = html;
  // 정산 화면과 동일한 방식(setTimeout으로 렌더 후 실제 크기 확정된 뒤 동기화) — 어디서
  // 호출되든(필터·분기토글·인라인수정 등) 매번 이 함수 끝에서 다시 맞춰준다. 본부별 매출
  // 현황 탭의 표는 이 플로팅 스크롤바 대상이 아니라 자체 overflow-x:auto만 쓴다.
  if (isMain) setTimeout(_kpiSyncFakeScroll, 0);
}

// 본부합계 줄 클릭 — 그 본부의 팀 상세를 접었다 펼쳤다. renderKpiOrgTable()이 targetId별로
// 인자가 달라서(본부별 매출현황 탭의 1단은 bonbu 강제), 같은 조합으로 다시 그린다.
function _kpiOrgToggleBonbu(targetId, bonbuName) {
  const key = `${targetId}::${bonbuName}`;
  if (_kpiOrgExpandedBonbus.has(key)) _kpiOrgExpandedBonbus.delete(key);
  else _kpiOrgExpandedBonbus.add(key);
  if (targetId === 'kpi-orgsales-step1-table') renderKpiOrgTable(targetId, _kpiOrgSalesBonbu);
  else renderKpiOrgTable(targetId);
}

function toggleKpiQtr() {
  _kpiShowQtr = !_kpiShowQtr;
  const btn = document.getElementById('kpi-qtr-toggle-btn');
  if (btn) btn.textContent = _kpiShowQtr ? '분기합계 숨기기' : '분기합계 보기';
  renderKpiGrandTable();
  renderKpiClientListTable();
  renderKpiOrgTable();
  // 본부별 매출 현황 탭을 보고 있으면 그 탭의 1단 표(같은 _kpiShowQtr를 씀)도 다시 그려서
  // 버튼 라벨과 표 둘 다 새 상태로 맞춘다(카드는 무관하니 detail만).
  if (_kpiActiveTab === 'orgsales') renderKpiOrgSalesDetail();
}


// 등록/수정 모달 본문 HTML — "전사" 카드(전년 실적, 회사 전체 통짜 한 줄) + 본부/팀별 카드
// (매출KPI만, 팀별). 전년실적을 팀별로 따로 입력하던 걸 폐지하고 전사 단위 하나로 합쳤다
// (2026-09-02) — 그 해 보고 있는 연도 기준 "작년 실적"은 팀 단위로 쪼갤 필요가 없어서.
function _kiBuildBodyHtml(year, kpiData) {
  const thS = 'padding:5px 8px;border:1px solid var(--border);font-size:11px;font-weight:600;color:var(--text2);white-space:nowrap;text-align:center;';
  const thL = 'padding:5px 10px;border:1px solid var(--border);font-size:11px;font-weight:600;color:var(--text2);white-space:nowrap;';
  const sCard = 'background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0;overflow:hidden;margin-bottom:12px;';

  const jb = ((kpiData && kpiData.bonbus) || []).find(b => b.name === '전사') || {};
  const jt = (jb.teams || []).find(t => t.name === '전사') || {};
  const jeonsaCard = `<div style="${sCard}">
    <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--accent-light);border-bottom:1px solid var(--border);">
      <span style="font-weight:700;font-size:13px;">전사</span>
    </div>
    <div style="padding:12px 14px;">
      <div style="overflow-x:auto;">
        <table style="border-collapse:collapse;font-size:11px;width:max-content;">
          <thead><tr>
            <th style="${thL}min-width:72px;background:var(--surface2);">항목</th>
            ${_KPI_MONTHS.map(m => `<th style="${thS}min-width:68px;background:var(--surface2);">${_KPI_ML[m]}</th>`).join('')}
          </tr></thead>
          <tbody><tr>
            <td style="${thL}">전년 실적<span style="font-size:10px;color:var(--text3);margin-left:4px;">(원)</span></td>
            ${_KPI_MONTHS.map(m => {
              const md = (jt.months || []).find(x => x.month === m) || {};
              const displayV = md.prevYear || '';
              return `<td style="padding:2px 3px;border:1px solid var(--border);"><input type="number" class="form-input" style="width:80px;padding:2px 4px;font-size:11px;" id="ki_prev_전사_전사_${m}" value="${displayV}" step="100000"></td>`;
            }).join('')}
          </tr></tbody>
        </table>
      </div>
    </div>
  </div>`;

  // "목표 광고주 수"·"담당 카테고리"는 폐지되어 어디서도 안 읽음(2026-08-28).
  // 본부끼리 더 뚜렷하게 구분되도록 본부명은 진한 배경 헤더 바로 따로 빼고, 그 아래 팀 카드들을
  // 묶는다(팀 카드 안에는 이제 본부명 반복 표시 없이 팀명만).
  const teamSections = ORG_STRUCTURE.map(org => {
    const kb = ((kpiData && kpiData.bonbus) || []).find(b => b.name === org.bonbu) || {};
    const teamCards = (org.teams || []).map(teamName => {
      const kt = (kb.teams || []).find(t => t.name === teamName) || {};
      return `<div style="${sCard}padding:0;overflow:hidden;">
        <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--accent-light);border-bottom:1px solid var(--border);">
          <span style="font-weight:700;font-size:13px;">${_escHtml(teamName)}</span>
        </div>
        <div style="padding:12px 14px;">
          <div style="overflow-x:auto;margin-bottom:10px;">
            <table style="border-collapse:collapse;font-size:11px;width:max-content;">
              <thead>
                <tr>
                  <th style="${thL}min-width:72px;background:var(--surface2);">항목</th>
                  ${_KPI_MONTHS.map(m => `<th style="${thS}min-width:68px;background:var(--surface2);">${_KPI_ML[m]}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style="${thL}">매출 KPI<span style="font-size:10px;color:var(--text3);margin-left:4px;">(원)</span></td>
                  ${_KPI_MONTHS.map(m => {
                    const md = (kt.months || []).find(x => x.month === m) || {};
                    const displayV = md.target || '';
                    return `<td style="padding:2px 3px;border:1px solid var(--border);"><input type="number" class="form-input" style="width:80px;padding:2px 4px;font-size:11px;" id="ki_tgt_${org.bonbu}_${teamName}_${m}" value="${displayV}" step="100000"></td>`;
                  }).join('')}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
    }).join('');
    return `<div style="margin-bottom:8px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <span style="font-weight:800;font-size:14px;color:var(--accent);white-space:nowrap;">[${_escHtml(org.bonbu)}]</span>
        <span style="flex:1;border-top:1px solid var(--border);"></span>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">${teamCards}</div>
    </div>`;
  }).join('');

  return jeonsaCard + teamSections;
}

// 2026년부터 (올해+1)까지 — 2025년은 등록/수정 대상에서 제외(전사 전년실적 개념 자체가 2026년
// 화면 안으로 들어왔으므로 2025년을 따로 고를 필요가 없어졌다, 2026-09-02).
// 해가 지나도 앞부분(2026)은 안 없어지고 뒤로만 늘어난다.
function _kiYearOptions() {
  const cy = new Date().getFullYear();
  const years = [];
  for (let y = 2026; y <= cy + 1; y++) years.push(y);
  return years.map(y => `<option value="${y}"${String(y)===_kpiYear?' selected':''}>${y}년</option>`).join('');
}

function openKpiEditModal() {
  if (!_kpiCanEdit()) return;
  const mId = 'modalKpiEdit';
  let mEl = document.getElementById(mId);
  if (!mEl) { mEl = document.createElement('div'); mEl.id = mId; mEl.className = 'modal-overlay'; document.body.appendChild(mEl); }

  mEl.style.zIndex = '200';
  mEl.innerHTML = `<div class="modal" style="width:min(1230px,96vw);max-height:92vh;overflow-y:auto;overflow-x:hidden;">
    <div class="modal-head">
      <span class="modal-title">KPI 등록/수정
        <select class="form-sel" id="ki_year" style="width:90px;font-size:13px;margin-left:8px;" onchange="_kiYearChange(this.value)">
          ${_kiYearOptions()}
        </select>
      </span>
      <button class="modal-close" onclick="closeModal('${mId}')">✕</button>
    </div>
    <div class="modal-body" style="overflow:visible;">
      <div id="ki_body" style="display:flex;flex-direction:column;gap:12px;">${_kiBuildBodyHtml(_kpiYear, KPI_DATA)}</div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-outline" onclick="document.getElementById('${mId}').style.display='none'">취소</button>
      <button class="btn btn-primary" id="ki_save_btn" onclick="saveKpiTargets()">저장</button>
    </div>
  </div>`;
  openModal(mId);
}

// 연도 select를 바꾸면 그 연도의 실제 데이터를 다시 불러와서 다시 그린다 — 예전엔 onchange가
// 아예 없어서 다른 연도를 골라도 입력창 내용이 안 바뀌던 버그였다(2026-09-02).
async function _kiYearChange(year) {
  const bodyEl = document.getElementById('ki_body');
  if (!bodyEl) return;
  bodyEl.style.opacity = '0.5';
  try {
    let data;
    if (String(year) === String(_kpiYear)) data = KPI_DATA;
    else if (window._db) {
      const doc = await window._db.collection('settings').doc('kpi_targets_' + year).get();
      data = doc.exists ? doc.data() : {};
    } else data = {};
    bodyEl.innerHTML = _kiBuildBodyHtml(year, data);
  } catch (e) {
    console.error('[FB] KPI 연도별 데이터 조회 실패', e);
    toast('해당 연도 데이터를 불러오지 못했습니다', 'err');
  } finally {
    bodyEl.style.opacity = '';
  }
}

async function saveKpiTargets() {
  if (!_kpiCanEdit()) return;
  const year = document.getElementById('ki_year')?.value || _kpiYear;

  // "담당 카테고리"·"목표 광고주 수" 둘 다 이제 어디서도 안 읽는 값이라 완전히 폐지(2026-08-28).
  const bonbus = ORG_STRUCTURE.map(org => {
    const teams = (org.teams || []).map(teamName => {
      const months = _KPI_MONTHS.map(m => ({
        month:  m,
        target: Math.round(+(document.getElementById(`ki_tgt_${org.bonbu}_${teamName}_${m}`)?.value) || 0),
      }));
      return { name: teamName, months };
    });
    return { name: org.bonbu, teams };
  });
  // 전사 전년실적 — 팀별로 안 쪼개고 회사 전체 통짜 한 줄로 별도 버킷에 저장(2026-09-02).
  // ORG_STRUCTURE엔 '전사'라는 본부가 없어서 _kpiValidBonbus() 등 본부별 합산 로직과 안 겹친다.
  const jeonsaMonths = _KPI_MONTHS.map(m => ({
    month: m,
    prevYear: Math.round(+(document.getElementById(`ki_prev_전사_전사_${m}`)?.value) || 0),
  }));
  bonbus.push({ name: '전사', teams: [{ name: '전사', months: jeonsaMonths }] });

  const data = { year, bonbus };
  if (!window._db) { toast('DB 연결 없음', 'err'); return; }
  const btn = document.getElementById('ki_save_btn');
  if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
  try {
    await window._db.collection('settings').doc('kpi_targets_' + year).set(data);
    closeModal('modalKpiEdit');
    if (String(year) !== String(_kpiYear)) {
      _kpiYear = String(year);
      const yr = document.getElementById('kpi-year');
      if (yr) yr.value = year;
    }
    _fbWatchKpiTargets(year);
    toast('KPI 저장 완료', 'ok');
  } catch(e) {
    toast('저장 실패: ' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '저장'; }
  }
}

// ══════════════════════════════════════════
// 성과분석
// ══════════════════════════════════════════
function initPerfScreen() {
  // 데이터 점검 탭은 2026-11-25부터 전체 공개(탭 줄 맨 끝) — 담당자 본인도 미입력을 보고 채우도록
  // 필터 초기화
  const yearEl = document.getElementById('perf-f-year');
  // 진입 기본값: 현재 연도(옵션에 있으면), 월은 전체 (2026-11-16 요청)
  const _perfDefYear = String(new Date().getFullYear());
  if (yearEl) yearEl.value = [...yearEl.options].some(o => o.value === _perfDefYear) ? _perfDefYear : '';
  const monthBtn = document.getElementById('perf-f-month-btn');
  if (monthBtn) monthBtn.disabled = !yearEl?.value;   // 연도 있으면 월 선택 가능
  document.querySelectorAll('#perf-f-month-panel input').forEach(b => b.checked = false);
  _updatePerfMonthLabel();
  perfMonthDropdownClose();

  const catSel   = document.getElementById('perf-f-cat');
  const mediaSel = document.getElementById('perf-f-media');
  if (catSel) {
    catSel.innerHTML = '<option value="">카테고리 전체</option>';
    const cats = [...new Set(DATA.filter(c => c.status !== '삭제').map(c => _getCat(c)).filter(Boolean))].sort();
    cats.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; catSel.appendChild(o); });
  }
  if (mediaSel) {
    mediaSel.innerHTML = '<option value="">매체 전체</option>';
    const medias = [...new Set(DATA.filter(c => c.status !== '삭제').map(c => c.media).filter(Boolean))].sort();
    medias.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; mediaSel.appendChild(o); });
  }
  const advSel = document.getElementById('perf-h-adv-sel');
  if (advSel) {
    advSel.innerHTML = '<option value="">광고주 선택</option>';
    const advs = [...new Set(DATA.filter(c => c.status !== '삭제').map(c => c.seller || c.adv).filter(Boolean))].sort();
    advs.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; advSel.appendChild(o); });
  }
  const brandSel0 = document.getElementById('perf-h-brand-sel');
  if (brandSel0) { brandSel0.innerHTML = '<option value="">브랜드 전체</option>'; brandSel0.disabled = true; }
  const searchInp = document.getElementById('perf-h-search');
  if (searchInp) searchInp.value = '';
  _perfHistoryDbOnly = false;   // 기본값: 'DB등록 건만' 해제(전체 표시) — 2026-10-27 사용자 요청
  _applyPerfDbToggleStyle();

  // 상태 초기화 — 기본 탭은 아래 _startTab(광고주 히스토리), 카테고리별 서브탭만 여기서 리셋
  _perfSelectedKey = '';
  perfMatrixSubSwitch('cat');
  perfTimeSubSwitch('cat');

  if (!document.getElementById('perf-tooltip')) {
    const tip = document.createElement('div');
    tip.id = 'perf-tooltip';
    tip.style.cssText = 'display:none;position:fixed;z-index:9999;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;box-shadow:0 4px 16px rgba(0,0,0,0.15);font-size:12px;line-height:1.7;pointer-events:none;';
    document.body.appendChild(tip);
  }
  _perfQABadge();
  const _startTab = _perfPendingTab || 'history';   // 기본은 광고주 히스토리(뒤로가기 복원 시 그 탭)
  _perfPendingTab = null;
  const _bv = _perfPendingBrandView; _perfPendingBrandView = null;
  if (_startTab === 'history' && _bv) _perfApplyHistoryState(_bv);
  // 드릴다운 복귀(뒤로가기) 또는 정산에서 넘어온 경우 — 저장된 필터 적용
  const _pf = _perfPendingFilters; _perfPendingFilters = null;
  const _pfWarn = _pf ? _perfApplyFilters(_pf) : [];
  perfSwitchTab(_startTab, false, true);
  if (_pf) {
    // 이 history 항목에도 필터를 남겨 앞으로/뒤로 오갈 때 유지
    try { history.replaceState({ ...(history.state || { screen: 'perf', perfTab: _startTab }), perfFilters: _pf }, '', location.hash || '#perf'); } catch (e) {}
    // (정산월↔집행월 차이 안내는 수익성 탭 화면 안내문에 있으므로 토스트로 반복하지 않음)
    if (_pf.focus && _pf.focus.tab === _startTab && !_perfFocusRow(_pf.focus.tab, _pf.focus.name) && _pf.fromStl)
      _pfWarn.push(`'${_pf.focus.name}'는 이 조건(성과입력 완료분·집행월 기준)에 해당하는 캠페인이 없어요`);
    if (_pfWarn.length) toast(_pfWarn.join(' · '), 'warn');
  }
}

// 광고주 선택 시 그 광고주의 브랜드만 브랜드 셀렉트에 채운다(2026-10-26, 광고주>브랜드 2단 필터)
function _perfHistoryFillBrands(adv) {
  const bSel = document.getElementById('perf-h-brand-sel');
  if (!bSel) return;
  bSel.innerHTML = '<option value="">브랜드 전체</option>';
  if (!adv) { bSel.disabled = true; return; }
  const brands = [...new Set(DATA.filter(c => c.status !== '삭제' && (c.seller || c.adv) === adv).map(c => c.content).filter(Boolean))].sort();
  brands.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; bSel.appendChild(o); });
  bSel.disabled = brands.length === 0;
}
function perfHistorySelChange() {
  const adv = document.getElementById('perf-h-adv-sel')?.value || '';
  _perfHistoryFillBrands(adv);
  const inp = document.getElementById('perf-h-search'); if (inp) inp.value = '';
  renderPerfHistory();
  _perfHistSaveState();
}
function perfHistoryBrandChange() { renderPerfHistory(); _perfHistSaveState(); }
// 표의 브랜드 클릭 → 광고주 선택 + 브랜드 선택 상태로 바로 전환(2026-10-27)
function perfHistoryPickBrand(adv, brand) {
  const aSel = document.getElementById('perf-h-adv-sel');
  if (aSel) aSel.value = adv || '';
  _perfHistoryFillBrands(adv || '');
  const bSel = document.getElementById('perf-h-brand-sel');
  if (bSel) bSel.value = brand || '';
  const sInp = document.getElementById('perf-h-search'); if (sInp) sInp.value = '';
  renderPerfHistory();
  const contentEl = document.querySelector('.content'); if (contentEl) contentEl.scrollTop = 0;
  // history에 '브랜드 상세' 항목을 쌓아, 뒤로가기 시 직전(초기화) 상태로 돌아가게 한다(2026-10-27)
  try { history.pushState({ screen: 'perf', perfTab: 'history', perfBrandView: { adv: adv || '', brand: brand || '' } }, '', '#perf'); } catch (e) {}
}
// 광고주 히스토리 필터를 state에 맞게 적용(브랜드 상세) 또는 초기화. perfSwitchTab이 이어서 렌더
function _perfApplyHistoryState(view) {
  const aSel = document.getElementById('perf-h-adv-sel');
  const bSel = document.getElementById('perf-h-brand-sel');
  const sInp = document.getElementById('perf-h-search');
  if (view) {
    if (aSel) aSel.value = view.adv || '';
    _perfHistoryFillBrands(view.adv || '');
    if (bSel) bSel.value = view.brand || '';
    if (sInp) sInp.value = view.search || '';
    _perfHistoryDbOnly = !!view.dbOnly;
    _applyPerfDbToggleStyle();
  } else {
    // 초기화('✕'와 동일)
    if (aSel) aSel.value = '';
    _perfHistoryFillBrands('');
    if (sInp) sInp.value = '';
    _perfHistoryDbOnly = false;
    _applyPerfDbToggleStyle();
  }
}
// 현재 '#perf' 히스토리 항목에 필터 스냅샷을 심어, 캠페인 상세 갔다가 뒤로와도 필터가 복원되게 한다.
function _perfHistSnapshot() {
  return {
    adv:    document.getElementById('perf-h-adv-sel')?.value   || '',
    brand:  document.getElementById('perf-h-brand-sel')?.value || '',
    search: document.getElementById('perf-h-search')?.value    || '',
    dbOnly: !!_perfHistoryDbOnly,
  };
}
function _perfHistSaveState() {
  try { history.replaceState({ screen: 'perf', perfTab: 'history', perfFilter: _perfHistSnapshot() }, '', '#perf'); } catch (e) {}
}
function perfHistoryInputChange() {
  // 자유 검색은 셀렉트와 독립 — 검색어를 쓰면 광고주/브랜드 셀렉트는 비운다
  const sel = document.getElementById('perf-h-adv-sel');
  if (sel) sel.value = '';
  _perfHistoryFillBrands('');
  renderPerfHistory();
  _perfHistSaveState();
}
function perfHistoryClear() {
  const sel = document.getElementById('perf-h-adv-sel');
  const inp = document.getElementById('perf-h-search');
  if (sel) sel.value = '';
  _perfHistoryFillBrands('');
  if (inp) inp.value = '';
  _perfHistoryDbOnly = false;
  _applyPerfDbToggleStyle();
  renderPerfHistory();
  _perfHistSaveState();
}
function perfHistoryDbToggle() {
  _perfHistoryDbOnly = !_perfHistoryDbOnly;
  _applyPerfDbToggleStyle();
  renderPerfHistory();
  _perfHistSaveState();
}
function _applyPerfDbToggleStyle() {
  const btn = document.getElementById('perf-h-db-toggle');
  if (!btn) return;
  btn.style.background   = _perfHistoryDbOnly ? 'var(--accent)' : '';
  btn.style.color        = _perfHistoryDbOnly ? '#fff'          : '';
  btn.style.borderColor  = _perfHistoryDbOnly ? 'var(--accent)' : '';
}

// 광고주 히스토리 — 현재 조회(필터 적용) 결과를 엑셀로. _perfHistGroups=[[광고주,캠페인[]],...]
// ExcelJS 사용(틀고정·테두리·월별 소계 스타일 지원). 화면과 동일: 광고주→월 그룹, 월 맨 위 소계.
async function perfHistoryExcel() {
  const groups = _perfHistGroups || [];
  if (!groups.some(([, cs]) => cs.length)) { toast('내보낼 데이터가 없습니다.', 'warn'); return; }
  if (typeof ExcelJS === 'undefined') { toast('엑셀 라이브러리 로드 실패. 인터넷 연결을 확인해주세요.', 'err'); return; }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('광고주 히스토리');
  const headers = ['광고주', '집행일', '브랜드', '매체', '상품', '발송·노출', '클릭수', 'CTR(%)', 'DB·전환', '전환율(%)', 'DB단가(원)', '담당자', '상태', '캠페인ID'];
  const widths  = [14, 12, 18, 12, 10, 12, 10, 8, 11, 10, 12, 10, 13, 15];
  ws.columns = headers.map((h, i) => ({ header: h, width: widths[i] }));
  [6, 7, 9, 11].forEach(i => ws.getColumn(i).numFmt = '#,##0');  // 발송·클릭·DB·DB단가
  [8, 10].forEach(i => ws.getColumn(i).numFmt = '0.00');         // CTR·전환율

  // 1행 헤더 스타일 + 틀고정
  const head = ws.getRow(1);
  head.font = { bold: true }; head.height = 20;
  head.eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF3F7' } };
    c.border = { bottom: { style: 'thin', color: { argb: 'FFB0B8C0' } } };
    c.alignment = { vertical: 'middle' };
  });
  ws.views = [{ state: 'frozen', ySplit: 1 }];   // ← 1행 틀고정(스크롤해도 헤더 유지)

  const r2 = v => (v != null ? +(+v).toFixed(2) : null);
  const includeSub = document.getElementById('perf-h-excel-subtotal')?.checked !== false;  // 월별합계 포함 여부(기본 포함)
  const advBottom = () => {  // 광고주 그룹 끝 → 직전 행에 진한 하단 테두리
    ws.getRow(ws.rowCount).eachCell({ includeEmpty: true }, c => {
      c.border = Object.assign({}, c.border, { bottom: { style: 'medium', color: { argb: 'FF7A8694' } } });
    });
  };

  groups.forEach(([adv, camps]) => {
    if (!camps.length) return;
    const byMonth = {};
    camps.forEach(c => { const mm = (c.date || '').slice(0, 7) || '(기타)'; (byMonth[mm] = byMonth[mm] || []).push(c); });
    Object.keys(byMonth).sort().reverse().forEach(mm => {
      const list = byMonth[mm];
      if (includeSub) {
      // 월별 소계: 발송·클릭·DB=합계, CTR=Σ클릭/Σ발송, 전환율=ΣDB/Σ발송(발송 기준), DB단가=Σ취급고/ΣDB
      let sR = 0, sC = 0, sV = 0, sTv = 0, hR = false, hC = false, hV = false;
      list.forEach(c => {
        const m = _perfMetrics(c);
        if (m.reach  != null) { sR += m.reach;  hR = true; }
        if (m.clicks != null) { sC += m.clicks; hC = true; }
        if (m.conv   != null) { sV += m.conv;   hV = true; }
        sTv += _campTurnover(c);
      });
      const subCtr = (hC && sR > 0) ? sC / sR * 100 : null;
      const subCvr = (hV && sR > 0) ? sV / sR * 100 : null;
      const subDb  = (sTv > 0 && sV > 0) ? Math.round(sTv / sV) : null;
      const subRow = ws.addRow([adv, mm, `월 소계·${list.length}건`, '', '',
        hR ? Math.round(sR) : null, hC ? Math.round(sC) : null, r2(subCtr),
        hV ? Math.round(sV) : null, r2(subCvr), subDb, '', '', '']);
      subRow.font = { bold: true };
      subRow.eachCell({ includeEmpty: true }, c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDF1F5' } }; });
      }
      // 캠페인 행(개별 전환율은 화면과 동일하게 DB÷클릭)
      list.forEach(c => {
        const m = _perfMetrics(c);
        const tv = _campTurnover(c);
        const dbCost = (tv > 0 && m.conv != null && m.conv > 0) ? Math.round(tv / m.conv) : null;
        ws.addRow([
          adv, (c.date || '').slice(0, 10), c.content || '', c.media || '', c.product || '',
          m.reach  != null ? Math.round(m.reach)  : null,
          m.clicks != null ? Math.round(m.clicks) : null,
          r2(m.ctr),
          m.conv   != null ? Math.round(m.conv)   : null,
          r2(m.convRate),
          dbCost, c.ops || '', c.status || '', c.id,
        ]);
      });
    });
    advBottom();
  });

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = `성과분석_광고주히스토리_${_todayStr()}.xlsx`; a.click();
  URL.revokeObjectURL(url);
  toast('✓ 엑셀 다운로드 완료', 'ok');
}

// fromPop: popstate 복원 중이면 history를 다시 밀지 않음. initial: 성과분석 첫 진입 — 기존 #perf 항목을 교체(탭 전환은 새 항목 push)
function perfSwitchTab(tab, fromPop, initial) {
  _usageLogAction('perfTab_' + tab);
  _perfTab = tab;
  if (!fromPop) {
    const st = { screen: 'perf', perfTab: tab };
    try { initial ? history.replaceState(st, '', '#perf') : history.pushState(st, '', '#perf'); } catch (e) {}
  }
  document.getElementById('perf-tab-matrix') ?.classList.toggle('active', tab === 'matrix');
  document.getElementById('perf-tab-time')   ?.classList.toggle('active', tab === 'time');
  document.getElementById('perf-tab-month')  ?.classList.toggle('active', tab === 'month');
  document.getElementById('perf-tab-history')?.classList.toggle('active', tab === 'history');
  document.getElementById('perf-tab-mrank')  ?.classList.toggle('active', tab === 'mrank');
  document.getElementById('perf-tab-dataqa') ?.classList.toggle('active', tab === 'dataqa');
  document.getElementById('perf-tab-profit') ?.classList.toggle('active', tab === 'profit');
  document.getElementById('perf-tab-mprofit')?.classList.toggle('active', tab === 'mprofit');
  const matrixEl  = document.getElementById('perf-view-matrix');
  const timeEl    = document.getElementById('perf-view-time');
  const monthEl   = document.getElementById('perf-view-month');
  const historyEl = document.getElementById('perf-view-history');
  const dataqaEl  = document.getElementById('perf-view-dataqa');
  const profitEl  = document.getElementById('perf-view-profit');
  const mrankEl   = document.getElementById('perf-view-mrank');
  const mprofitEl = document.getElementById('perf-view-mprofit');
  if (tab === 'history' || tab === 'time' || tab === 'month' || tab === 'dataqa' || tab === 'profit' || tab === 'mrank' || tab === 'mprofit') {
    perfCloseCellPanel();
    const contentEl = document.querySelector('.content');
    if (contentEl) contentEl.scrollLeft = 0;
  }
  if (matrixEl)  matrixEl.style.display  = tab === 'matrix'  ? '' : 'none';
  if (timeEl)    timeEl.style.display    = tab === 'time'    ? '' : 'none';
  if (monthEl)   monthEl.style.display   = tab === 'month'   ? '' : 'none';
  if (historyEl) historyEl.style.display = tab === 'history' ? '' : 'none';
  if (dataqaEl)  dataqaEl.style.display  = tab === 'dataqa'  ? '' : 'none';
  if (profitEl)  profitEl.style.display  = tab === 'profit'  ? '' : 'none';
  if (mrankEl)   mrankEl.style.display   = tab === 'mrank'   ? '' : 'none';
  if (mprofitEl) mprofitEl.style.display = tab === 'mprofit' ? '' : 'none';
  const subEl     = document.getElementById('perf-matrix-subtabs');
  const timeSubEl = document.getElementById('perf-time-subtabs');
  if (subEl)     subEl.style.display     = tab === 'matrix' ? 'flex' : 'none';
  if (timeSubEl) timeSubEl.style.display = tab === 'time'   ? 'flex' : 'none';
  // 상단 '문자 기준' 안내는 히스토리 탭(CPA·DA 포함)에선 숨긴다
  const noteEl = document.getElementById('perf-f-note');
  // 매체 추천은 탭 안 상품군 선택이 기준을 보여주므로 숨김(DA·CPA 선택 시 '문자 기준' 표시가 틀리게 됨)
  if (noteEl) noteEl.style.display = (tab === 'history' || tab === 'dataqa' || tab === 'profit' || tab === 'mprofit' || tab === 'mrank') ? 'none' : '';
  // 사용자가 '광고주 히스토리' 탭을 직접 누르면 필터 초기화(처음 진입·뒤로가기 복원은 제외)
  if (tab === 'history' && !fromPop && !initial) _perfApplyHistoryState(null);
  if (tab === 'matrix')  renderPerfMatrix();
  else if (tab === 'time')  renderPerfTimeMatrix();
  else if (tab === 'month') renderPerfMonthMatrix();
  else if (tab === 'dataqa') renderPerfDataQA();
  else if (tab === 'profit') renderPerfProfit();
  else if (tab === 'mprofit') renderPerfMediaProfit();
  else if (tab === 'mrank') renderPerfMediaRank();
  else {
    // 히스토리는 브랜드 카드까지 그려 무거울 수 있어, 스피너+블러를 먼저 띄우고 다음 프레임에 렌더.
    // 블러는 '표'가 아니라 바깥 뷰(perf-view-history)에 걸어야, 표 교체 중에도 흐림이 유지된다(2026-10-27)
    const _el = document.getElementById('perf-view-history');
    if (_el) {
      _showDataLoading(_el);
      const _t0 = performance.now();
      // 더블 rAF로 흐림 프레임이 실제로 한 번 그려진 뒤 렌더, 최소 250ms는 흐림 유지(렌더가 빨라도 보이게)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        renderPerfHistory();
        setTimeout(() => _hideDataLoading(_el), Math.max(0, 250 - (performance.now() - _t0)));
      }));
    } else renderPerfHistory();
  }
}

function renderPerfCurrent() {
  _perfQABadge(); // 데이터가 바뀌면(성과 입력 등) 탭 옆 내 미입력 건수도 갱신
  if (_perfTab === 'matrix')  renderPerfMatrix();
  else if (_perfTab === 'time')  renderPerfTimeMatrix();
  else if (_perfTab === 'month') renderPerfMonthMatrix();
  else if (_perfTab === 'dataqa') renderPerfDataQA();
  else if (_perfTab === 'profit') renderPerfProfit();
  else if (_perfTab === 'mprofit') renderPerfMediaProfit();
  else if (_perfTab === 'mrank') renderPerfMediaRank();
  else renderPerfHistory();
}

// ── 드릴다운 지원 ─────────────────────────────
// 성과분석은 진입 시(initPerfScreen) 필터를 기본값으로 초기화하므로, 다른 화면으로 드릴다운하기 직전
// 현재 필터를 history state(perfFilters)에 박아두고 뒤로가기 때 initPerfScreen이 그걸 다시 적용한다.
function _perfSnapshotFilters(focus) {
  return {
    year:   document.getElementById('perf-f-year')?.value  || '',
    months: [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month),
    cat:    document.getElementById('perf-f-cat')?.value   || '',
    media:  document.getElementById('perf-f-media')?.value || '',
    mpProd: _perfMPProd, mrGroup: _perfMRGroup, mrCat: _perfMRCat,
    focus:  focus || null,   // { tab, name } — 돌아왔을 때 다시 펼칠 행
  };
}
// 반환: 그대로 적용 못 한 조건 안내 문구 배열
function _perfApplyFilters(pf) {
  const warn = [];
  const yearEl = document.getElementById('perf-f-year');
  if (yearEl) {
    const ok = !pf.year || [...yearEl.options].some(o => o.value === pf.year);
    yearEl.value = ok ? (pf.year || '') : '';
    if (!ok) warn.push(`성과분석에 ${pf.year}년 선택지가 없어 전체 연도로 열었어요`);
  }
  const hasYear = !!yearEl?.value;
  const monthBtn = document.getElementById('perf-f-month-btn');
  if (monthBtn) monthBtn.disabled = !hasYear;
  const months = hasYear ? (pf.months || []) : [];
  if (!hasYear && (pf.months || []).length) warn.push('연도가 없으면 월을 고를 수 없어 전체 월로 열었어요');
  const boxes = [...document.querySelectorAll('#perf-f-month-panel input[data-month]')];
  boxes.forEach(b => b.checked = months.includes(b.dataset.month));
  const allBox = document.getElementById('perf-m-all');
  if (allBox) allBox.checked = months.length > 0 && boxes.every(b => b.checked);
  _updatePerfMonthLabel();
  const setSel = (id, v) => { const el = document.getElementById(id); if (!el) return; el.value = v || ''; if (v && el.value !== v) el.value = ''; };
  setSel('perf-f-cat', pf.cat);
  setSel('perf-f-media', pf.media);
  if (pf.mpProd  !== undefined) _perfMPProd  = pf.mpProd  || '';
  if (pf.mrGroup !== undefined) _perfMRGroup = pf.mrGroup || '문자';
  if (pf.mrCat   !== undefined) _perfMRCat   = pf.mrCat   || '';
  return warn;
}
// 수익성 탭에서 특정 행(매체사/매출처)을 찾아 펼치고 화면 가운데로 — 없으면 false
function _perfFocusRow(tab, name) {
  const rows = tab === 'mprofit' ? _perfMPRowsShown.map(r => r.key) : tab === 'profit' ? _perfProfitRowsShown.map(r => r.adv) : [];
  const i = rows.indexOf(name);
  if (i < 0) return false;
  const sel = tab === 'mprofit' ? `#perf-view-mprofit tr[data-mp-detail="${i}"]` : `#perf-view-profit tr[data-profit-detail="${i}"]`;
  const detail = document.querySelector(sel);
  if (!detail) return false;
  if (detail.style.display === 'none') (tab === 'mprofit' ? perfMPToggle : perfProfitToggle)(i);
  const main = detail.previousElementSibling;
  if (main) {
    main.style.background = 'rgba(59,130,246,0.14)'; // 라이트·다크 둘 다 보이는 반투명 강조
    setTimeout(() => { main.style.background = ''; }, 2500);
    main.scrollIntoView({ block: 'center' });
  }
  return true;
}
// 성과분석 연도·월 필터 → 캠페인목록 기간. 월이 띄엄띄엄이면 처음~끝 월 전체로(안내 문구 반환)
function _perfDrillRange() {
  const year = document.getElementById('perf-f-year')?.value || '';
  const months = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => +b.dataset.month).sort((a, b) => a - b);
  if (!year) return { from: '', to: '', warn: [] };
  if (!months.length) return { from: `${year}-01-01`, to: `${year}-12-31`, warn: [] };
  const a = months[0], b = months[months.length - 1];
  const last = new Date(+year, b, 0).getDate();
  const pad = n => String(n).padStart(2, '0');
  return {
    from: `${year}-${pad(a)}-01`, to: `${year}-${pad(b)}-${pad(last)}`,
    warn: months.length === b - a + 1 ? [] : [`선택한 월이 이어져 있지 않아 ${a}월~${b}월 전체로 열었어요`],
  };
}
// 성과분석 → 캠페인목록. f: { media, adv, cat, prod }(빈 값=조건 없음), focus: 돌아왔을 때 다시 펼칠 행, extraWarn: 호출 측 안내
function _perfDrillToCampaigns(f, focus, extraWarn) {
  try {
    const st = history.state && history.state.screen === 'perf' ? history.state : { screen: 'perf', perfTab: _perfTab };
    history.replaceState({ ...st, perfFilters: _perfSnapshotFilters(focus) }, '', location.hash || '#perf');
  } catch (e) {}
  const r = _perfDrillRange();
  const warn = [...r.warn, ...(extraWarn || [])];
  warn.push(...campOpenWithFilter({ from: r.from, to: r.to, cat: f.cat ?? (document.getElementById('perf-f-cat')?.value || ''), media: f.media || '', adv: f.adv || '', prod: f.prod || '' }));
  if (warn.length) toast(warn.join(' · '), 'warn');   // 토스트는 3초라 '조건을 다 못 건' 경우만 알림(항상 같은 안내는 버튼 툴팁에)
}
// 드릴다운 버튼(행 펼침 영역 맨 위)
function _perfDrillBtn(onclick) {
  return `<div style="padding:8px 0 0;"><button class="btn btn-outline btn-sm" onclick="event.stopPropagation();${onclick}" title="같은 기간·조건으로 캠페인목록을 엽니다. 캠페인목록은 성과 미입력 캠페인도 함께 보여 건수가 다를 수 있어요. 브라우저 뒤로가기로 돌아옵니다.">📋 캠페인목록에서 보기 →</button></div>`;
}
const _PERF_DRILL_NOKEY = '이름이 비어 있는(미지정) 항목은 캠페인목록에서 따로 거를 수 없어요';
function perfMPDrill(i) {
  const r = _perfMPRowsShown[i]; if (!r) return;
  if (r.key === '(미지정)') { toast(_PERF_DRILL_NOKEY, 'warn'); return; }
  const v = _perfMPProd, warn = [];
  let prod = '';
  if (v.startsWith('p:')) prod = v.slice(2);
  else if (v) warn.push(`상품군(${v === 'g:문자' ? '문자류' : 'DA/IPTV'})은 캠페인목록에서 하나로 거를 수 없어 상품 조건 없이 열었어요`);
  _perfDrillToCampaigns({ media: r.key, prod }, { tab: 'mprofit', name: r.key }, warn);
}
function perfProfitDrill(i) {
  const r = _perfProfitRowsShown[i]; if (!r) return;
  if (r.adv === '(미지정)') { toast(_PERF_DRILL_NOKEY, 'warn'); return; }
  const media = document.getElementById('perf-f-media')?.value || '';
  _perfDrillToCampaigns({ adv: r.adv, media }, { tab: 'profit', name: r.adv });
}
function perfMRDrill(i) {
  const r = _perfMRRowsShown[i]; if (!r) return;
  if (r.media === '(미지정)') { toast(_PERF_DRILL_NOKEY, 'warn'); return; }
  const grp = _perfMRGroupDef(), warn = [];
  const prod = grp.key === 'CPA' ? 'CPA' : '';
  if (!prod) warn.push(`상품군(${grp.label})은 캠페인목록에서 하나로 거를 수 없어 상품 조건 없이 열었어요`);
  const cat = _perfMRCat || (document.getElementById('perf-f-cat')?.value || '');
  _perfDrillToCampaigns({ media: r.media, prod, cat }, null, warn);
}
function perfCellDrill() {
  if (!_perfCellDrillF) return;
  _perfDrillToCampaigns(_perfCellDrillF, null);
}

// 정산 매체사별/매출처별 그룹 → 성과분석 매체/광고주 수익성 탭(그 행 펼침). 정산 필터 중 연도·월·카테고리(+매체는 상품)만 이어받음
function stlDrillToPerf(btn) {
  const kind = btn.dataset.kind, name = btn.dataset.name;
  const year = document.getElementById('stl-year')?.value  || '';
  const mon  = document.getElementById('stl-month')?.value || '';
  const prod = document.getElementById('stl-fProd')?.value || '';
  const tab  = kind === 'media' ? 'mprofit' : 'profit';
  _perfPendingTab = tab;
  _perfPendingFilters = {
    year, months: mon ? [mon] : [], cat: document.getElementById('stl-fCat')?.value || '', media: '',
    mpProd: kind === 'media' && prod ? 'p:' + prod : '',
    focus: { tab, name }, fromStl: true,
  };
  goScreen('perf');
}

function perfMonthDropdownToggle() {
  const btn = document.getElementById('perf-f-month-btn');
  if (btn?.disabled) return;
  const panel = document.getElementById('perf-f-month-panel');
  if (!panel) return;
  const opening = panel.style.display === 'none';
  panel.style.display = opening ? '' : 'none';
  if (opening) {
    setTimeout(() => document.addEventListener('click', _perfMonthOutsideClick, { once: true }), 0);
  }
}

function _perfMonthOutsideClick(e) {
  const wrap = document.getElementById('perf-month-wrap');
  if (wrap?.contains(e.target)) {
    document.addEventListener('click', _perfMonthOutsideClick, { once: true });
  } else {
    perfMonthDropdownClose();
  }
}

function perfMonthDropdownClose() {
  const panel = document.getElementById('perf-f-month-panel');
  if (panel) panel.style.display = 'none';
}

function perfMonthCheck() {
  const boxes   = [...document.querySelectorAll('#perf-f-month-panel input[data-month]')];
  const allBox  = document.getElementById('perf-m-all');
  if (allBox) allBox.checked = boxes.every(b => b.checked);
  _updatePerfMonthLabel();
  renderPerfCurrent();
}

function perfMonthAllChange(cb) {
  document.querySelectorAll('#perf-f-month-panel input[data-month]').forEach(b => b.checked = cb.checked);
  _updatePerfMonthLabel();
  renderPerfCurrent();
}

function _updatePerfMonthLabel() {
  const MONTH_LABEL = {'01':'1월','02':'2월','03':'3월','04':'4월','05':'5월','06':'6월',
                       '07':'7월','08':'8월','09':'9월','10':'10월','11':'11월','12':'12월'};
  const boxes   = [...document.querySelectorAll('#perf-f-month-panel input[data-month]')];
  const checked = boxes.filter(b => b.checked);
  const label   = document.getElementById('perf-f-month-label');
  if (!label) return;
  if (!checked.length || checked.length === boxes.length) {
    label.textContent = '전체 월';
  } else if (checked.length <= 3) {
    label.textContent = checked.map(b => MONTH_LABEL[b.dataset.month]).join(', ');
  } else {
    label.textContent = `${checked.length}개월 선택`;
  }
}

function perfYearChange() {
  const yearEl = document.getElementById('perf-f-year');
  const btn    = document.getElementById('perf-f-month-btn');
  if (btn) {
    btn.disabled = !yearEl?.value;
    if (!yearEl?.value) {
      document.querySelectorAll('#perf-f-month-panel input').forEach(b => b.checked = false);
      _updatePerfMonthLabel();
      perfMonthDropdownClose();
    }
  }
  renderPerfCurrent();
}

// opts.includeAll: 집행시각 00:00·'실시간 발송'도 포함(광고주 히스토리 전용 — 시간대 탭은 0시 칸 쏠림 때문에 기본 제외)
function _perfBaseData(opts) {
  const all           = !!(opts && opts.includeAll);
  const year          = document.getElementById('perf-f-year')?.value || '';
  const checkedMonths = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month);
  const cat           = document.getElementById('perf-f-cat')?.value  || '';
  const media         = document.getElementById('perf-f-media')?.value || '';
  return DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (!all && (c.date || '').endsWith('00:00')) return false;
    if (!all && c.product === '실시간 발송') return false;
    if (year  && !(c.date || '').startsWith(year)) return false;
    if (checkedMonths.length && !checkedMonths.includes((c.date || '').slice(5, 7))) return false;
    if (cat   && _getCat(c) !== cat) return false;
    if (media && c.media !== media) return false;
    return true;
  });
}

// 상품별로 흩어진 성과 필드를 하나로 통일 — 문자/CPA는 actual·clicks·db, DA·IPTV는 daImp·daClick·daConv(전환=DB로 취급)
// reach=도달(발송/노출), conv=전환(DB등록/전환수). 광고주 히스토리 표·인사이트 카드가 공유한다(2026-10-27).
function _perfMetrics(c) {
  const num = v => (v != null && v !== '' && !isNaN(parseFloat(v))) ? parseFloat(v) : null;
  if (c.product === 'DA' || c.product === 'IPTV') {
    const imp = num(c.daImp), clk = num(c.daClick), conv = num(c.daConv);
    return {
      reach: imp, clicks: clk,
      ctr: (imp && clk != null) ? +(clk / imp * 100).toFixed(2) : num(c.ctr),
      conv, convRate: (clk && conv != null) ? +(conv / clk * 100).toFixed(2) : null,
    };
  }
  const sent = num(c.actual), clk = num(c.clicks), conv = num(c.db);
  return {
    reach: sent, clicks: clk,
    ctr: num(c.ctr) != null ? num(c.ctr) : (sent && clk != null ? +(clk / sent * 100).toFixed(2) : null),
    conv, convRate: num(c.dbr) != null ? num(c.dbr) : (clk && conv != null ? +(conv / clk * 100).toFixed(2) : null),
  };
}

const _PERF_CAT_PALETTE = ['#6366f1','#f59e0b','#10b981','#ef4444','#3b82f6','#ec4899','#8b5cf6','#14b8a6','#f97316','#06b6d4'];
// 시간대/월별 탭은 집행시각으로 묶어 '실시간 발송'·집행시각 00:00 캠페인을 제외한다 — 그 안내(2026-10-27)
const _PERF_EXC_NOTE = `<div style="font-size:11.5px;color:var(--text3);background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:7px 11px;margin-bottom:12px;">※ '실시간 발송' 상품과 집행시각이 00:00(미입력)인 캠페인은 이 탭에서 제외됩니다. 전체는 '광고주 히스토리' 탭에서 확인하세요.</div>`;

function _buildAdvCatColors(data) {
  // 광고주별 주 카테고리(캠페인 수 기준) 결정
  const catCount = {};
  for (const c of data) {
    const adv = c.seller || c.adv;
    const cat = _getCat(c);
    if (!adv || !cat) continue;
    if (!catCount[adv]) catCount[adv] = {};
    catCount[adv][cat] = (catCount[adv][cat] || 0) + 1;
  }
  const advPrimaryCat = {};
  for (const [adv, cc] of Object.entries(catCount)) {
    advPrimaryCat[adv] = Object.entries(cc).sort((a, b) => b[1] - a[1])[0][0];
  }
  // 카테고리 → 색상
  const cats = [...new Set(Object.values(advPrimaryCat))].sort();
  const catColorMap = {};
  cats.forEach((cat, i) => catColorMap[cat] = _PERF_CAT_PALETTE[i % _PERF_CAT_PALETTE.length]);
  return { advPrimaryCat, catColorMap };
}

function perfMatrixSubSwitch(sub) {
  _usageLogAction('perfMatrixSub_' + sub);
  _perfMatrixSub = sub;
  _perfMatrixCatSel = null; // 서브탭 전환 시 범례 필터 초기화(전체)
  const catBtn = document.getElementById('perf-msub-cat');
  const advBtn = document.getElementById('perf-msub-adv');
  if (catBtn) {
    catBtn.style.background  = sub === 'cat' ? 'var(--accent)' : 'transparent';
    catBtn.style.color       = sub === 'cat' ? '#fff'          : 'var(--text2)';
    catBtn.style.borderColor = sub === 'cat' ? 'var(--accent)' : 'var(--border)';
  }
  if (advBtn) {
    advBtn.style.background  = sub === 'adv' ? 'var(--accent)' : 'transparent';
    advBtn.style.color       = sub === 'adv' ? '#fff'          : 'var(--text2)';
    advBtn.style.borderColor = sub === 'adv' ? 'var(--accent)' : 'var(--border)';
  }
  renderPerfMatrix();
}

// 매트릭스(광고주별) 범례 카테고리 토글: 전체→그것만, 이후 다중 토글, 비면 전체로 복귀
function perfMatrixCatToggle(cat) {
  if (cat === '__ALL__') { _perfMatrixCatSel = null; renderPerfMatrix(); return; }
  if (_perfMatrixCatSel == null) {
    _perfMatrixCatSel = new Set([cat]);            // 전체 상태 → 그것만
  } else if (_perfMatrixCatSel.has(cat)) {
    _perfMatrixCatSel.delete(cat);
    if (_perfMatrixCatSel.size === 0) _perfMatrixCatSel = null;  // 비면 전체
  } else {
    _perfMatrixCatSel.add(cat);                    // 다중 선택
  }
  renderPerfMatrix();
}

// ══════════════════════════════════════════
// 데이터 점검(전체 공개, 2026-11-25~): 발송일 지났는데 핵심 성과값 미입력인 캠페인
// ══════════════════════════════════════════
// 탭 이름 옆 '내 미입력 건수' — 로그인한 사람이 담당(ops)인 캠페인 중 발송일 지났는데 핵심 성과값이 빈 건(연도 필터와 무관)
function _perfQABadge() {
  const el = document.getElementById('perf-qa-badge');
  if (!el) return;
  const me = currentUser?.name;
  const today = _dateKey(new Date());
  const n = me ? DATA.filter(c => c.status !== '삭제' && c.ops === me && c.product !== '퍼미션콜' && c.product !== 'CPS'
    && (c.date || '').slice(0, 10) && (c.date || '').slice(0, 10) <= today && !_perfKeyEntered(c)).length : 0;
  el.textContent = n;
  el.hidden = !n;
  el.title = n ? `내가 담당인 캠페인 중 성과 미입력 ${n}건` : '';
}
function renderPerfDataQA() {
  const container = document.getElementById('perf-view-dataqa');
  if (!container) return;
  const year = document.getElementById('perf-f-year')?.value || '';
  const checkedMonths = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month);
  const today = _dateKey(new Date());
  // DB 모드: 같은 매출처·브랜드에 DB가 한 번이라도 입력된 적 있으면 'DB를 받는 광고주'로 보고, DB 칸이 빈 캠페인을 찾는다
  const _isDb = _perfQAMode === 'db';
  const _dbKey = c => (c.seller || c.adv || '') + '||' + (c.content || '');
  const _dbBrands = _isDb ? new Set(DATA.filter(c => c.status !== '삭제' && (_perfMetrics(c).conv || 0) > 0).map(_dbKey)) : null;
  const pool = DATA.filter(c => {
    if (c.status === '삭제') return false;
    if (c.product === '퍼미션콜' || c.product === 'CPS') return false; // 등록 즉시 완료라 대상 아님
    if (_isDb && (c.product === 'CPA' || !_dbBrands.has(_dbKey(c)))) return false; // CPA는 DB가 핵심값이라 '핵심 성과값'에서 이미 봄
    const d = (c.date || '').slice(0, 10);
    if (!d || d > today) return false;                                 // 발송일 지난 것만
    if (year && !(c.date || '').startsWith(year)) return false;
    if (checkedMonths.length && !checkedMonths.includes((c.date || '').slice(5, 7))) return false;
    return true;
  });
  if (!pool.length) { container.innerHTML = `<div class="pf-seg" role="group" style="margin-bottom:12px;"><button type="button" aria-pressed="${!_isDb}" onclick="_perfQAMode='key';renderPerfDataQA()">실발송·노출 미입력</button><button type="button" aria-pressed="${_isDb}" onclick="_perfQAMode='db';renderPerfDataQA()">DB 미입력</button></div><div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">대상 캠페인이 없습니다.</div>`; return; }

  const byOps = {};
  let missAll = 0;
  pool.forEach(c => {
    const ops = c.ops || '(미지정)';
    const g = byOps[ops] || (byOps[ops] = { total: 0, missing: 0, list: [] });
    g.total++;
    const miss = _isDb ? _perfMetrics(c).conv == null : !_perfKeyEntered(c);
    if (miss) { g.missing++; g.list.push(c); missAll++; }
  });
  _perfQAGroups = byOps;
  const totalAll = pool.length;
  const compAll = totalAll ? (totalAll - missAll) / totalAll * 100 : 100;
  const compColor = p => p >= 90 ? '#1f8a4c' : p >= 70 ? '#b4790f' : '#c0392b';
  const sorted = Object.entries(byOps).sort((a, b) =>
    (b[1].missing / b[1].total) - (a[1].missing / a[1].total) || b[1].missing - a[1].missing);

  const _modeBtns = `<div class="pf-seg" role="group" aria-label="점검 항목" style="margin-bottom:12px;"><button type="button" aria-pressed="${!_isDb}" onclick="_perfQAMode='key';renderPerfDataQA()">실발송·노출 미입력</button><button type="button" aria-pressed="${_isDb}" onclick="_perfQAMode='db';renderPerfDataQA()">DB 미입력</button></div>`;
  let html = _modeBtns + `<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px;">
    <span style="font-size:11.5px;color:var(--text3);">${_isDb ? '같은 매출처·브랜드에서 DB를 입력한 적이 있는데(= DB·CPA 단가를 보는 광고주), 이 캠페인은 DB 칸이 비어 있어요. CPA 단가를 계산하려면 DB 수가 필요합니다. 0건이면 0을 입력해 주세요.' : '발송일이 지났는데 핵심 성과값(실발송·DB·노출 등)이 비어있는 캠페인입니다.'} 담당자를 클릭하면 목록이 펼쳐집니다.</span>
    <div style="margin-left:auto;display:flex;align-items:center;gap:14px;">
      <span style="font-size:13px;">대상 <b>${totalAll.toLocaleString()}</b> · 미입력 <b style="color:#c0392b;">${missAll.toLocaleString()}</b> · 완성도 <b style="color:${compColor(compAll)};">${compAll.toFixed(1)}%</b></span>
      <button class="btn btn-outline btn-sm" onclick="perfDataQAExcel()">⬇ 엑셀</button>
    </div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="border-bottom:2px solid var(--border);color:var(--text2);text-align:left;">
    <th style="padding:7px 8px;">담당자</th><th style="padding:7px 8px;text-align:right;">대상</th><th style="padding:7px 8px;text-align:right;">입력완료</th><th style="padding:7px 8px;text-align:right;">미입력</th><th style="padding:7px 8px;min-width:170px;">완성도</th>
  </tr></thead><tbody>`;
  sorted.forEach(([ops, g], i) => {
    const comp = (g.total - g.missing) / g.total * 100;
    html += `<tr style="cursor:${g.missing ? 'pointer' : 'default'};border-bottom:1px solid var(--border);" ${g.missing ? `onclick="perfQAToggle(${i})"` : ''}>
      <td style="padding:7px 8px;font-weight:600;">${g.missing ? `<span class="perf-qa-arrow" data-i="${i}">▶</span> ` : '<span style="opacity:.3;">●</span> '}${_escHtml(ops)}</td>
      <td style="padding:7px 8px;text-align:right;">${g.total}</td>
      <td style="padding:7px 8px;text-align:right;color:var(--text3);">${g.total - g.missing}</td>
      <td style="padding:7px 8px;text-align:right;color:${g.missing ? '#c0392b' : 'var(--text3)'};font-weight:700;">${g.missing}</td>
      <td style="padding:7px 8px;"><div style="display:flex;align-items:center;gap:7px;"><div style="flex:1;max-width:130px;height:7px;background:var(--border);border-radius:4px;overflow:hidden;"><div style="width:${comp.toFixed(0)}%;height:100%;background:${compColor(comp)};"></div></div><span style="font-weight:700;color:${compColor(comp)};min-width:34px;">${comp.toFixed(0)}%</span></div></td>
    </tr>
    <tr data-qa-detail="${i}" style="display:none;"><td colspan="5" style="padding:2px 8px 10px 26px;background:var(--surface2);">${_perfQADetail(g.list)}</td></tr>`;
  });
  container.innerHTML = html + `</tbody></table>`;
}

function _perfQADetail(list) {
  if (!list.length) return '';
  const tdS = 'padding:5px 8px;border-bottom:1px solid var(--border);';
  const tdR = tdS + 'text-align:right;';
  const num = v => (v != null && v !== '' && !isNaN(parseFloat(v))) ? Math.round(parseFloat(v)).toLocaleString() : '<span style="color:var(--text3);">—</span>';
  const rows = list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(c => {
    const idx = DATA.findIndex(d => d.id === c.id);
    const m = _perfMetrics(c);
    return `<tr style="cursor:pointer;" onclick="openCalPreview(${idx})" onmouseenter="this.style.background='var(--surface)'" onmouseleave="this.style.background=''">
      <td style="${tdS}color:var(--text2);white-space:nowrap;">${(c.date || '').slice(0, 10)}</td>
      <td style="${tdS}">${_escHtml(_cName(c))}</td>
      <td style="${tdS}color:var(--text3);">${_escHtml(c.media || '—')}</td>
      <td style="${tdS}color:var(--text3);">${_escHtml(c.product || '—')}</td>
      <td style="${tdR}color:var(--text2);">${num(c.qty)}</td>
      <td style="${tdR}">${num(m.reach)}</td>
      <td style="${tdR}">${num(m.clicks)}</td>
      <td style="${tdR}">${num(m.conv)}</td>
      <td style="${tdS}color:#c0392b;white-space:nowrap;">${_escHtml(_perfKeyLabel(c))} 미입력</td>
      <td style="${tdS}color:var(--text3);">${_escHtml(c.status || '')}</td>
    </tr>`;
  }).join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-top:6px;"><thead><tr style="color:var(--text3);text-align:left;">
    <th style="padding:4px 8px;">발송일</th><th style="padding:4px 8px;">캠페인</th><th style="padding:4px 8px;">매체</th><th style="padding:4px 8px;">상품</th>
    <th style="padding:4px 8px;text-align:right;">예약</th><th style="padding:4px 8px;text-align:right;">실발송·노출</th><th style="padding:4px 8px;text-align:right;">클릭</th><th style="padding:4px 8px;text-align:right;">DB·전환</th>
    <th style="padding:4px 8px;">빠진 항목</th><th style="padding:4px 8px;">상태</th>
  </tr></thead><tbody>${rows}</tbody></table>`;
}

function perfQAToggle(i) {
  const detail = document.querySelector(`#perf-view-dataqa tr[data-qa-detail="${i}"]`);
  const arrow = document.querySelector(`#perf-view-dataqa .perf-qa-arrow[data-i="${i}"]`);
  if (!detail) return;
  const open = detail.style.display === 'none';
  detail.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
}

function perfDataQAExcel() {
  const toNum = v => (v != null && v !== '' && !isNaN(parseFloat(v))) ? Math.round(parseFloat(v)) : '';
  const rows = [['담당자', '발송일', '캠페인', '매체', '상품', '예약', '실발송·노출', '클릭', 'DB·전환', '빠진항목', '상태', '캠페인ID']];
  Object.entries(_perfQAGroups || {}).forEach(([ops, g]) => {
    g.list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach(c => {
      const m = _perfMetrics(c);
      rows.push([ops, (c.date || '').slice(0, 10), _cName(c), c.media || '', c.product || '',
        toNum(c.qty), toNum(m.reach), toNum(m.clicks), toNum(m.conv), _perfKeyLabel(c), c.status || '', c.id]);
    });
  });
  if (rows.length <= 1) { toast('미입력 캠페인이 없습니다.', 'ok'); return; }
  _xlsxDownload(rows, `데이터점검_미입력_${_todayStr()}.xlsx`);
  toast(`✓ 엑셀 다운로드 (${rows.length - 1}건)`, 'ok');
}

// ══════════════════════════════════════════
// 광고주 수익성(관리자): 매출처별 취급고·매출·매출이익·이익율 랭킹 (정산 _stlAmt 재사용)
// ══════════════════════════════════════════
// 상단 카테고리·매체 필터 — 예전엔 이 탭이 무시해서 골라도 숫자가 그대로였음(2026-11-19, 매체 수익성 탭과 맞춤)
function _perfProfitCatMediaOk(c) {
  const cat   = document.getElementById('perf-f-cat')?.value   || '';
  const media = document.getElementById('perf-f-media')?.value || '';
  if (cat   && _getCat(c) !== cat) return false;
  if (media && c.media !== media)  return false;
  return true;
}
function _perfProfitRows() {
  const year = document.getElementById('perf-f-year')?.value || '';
  const checkedMonths = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month);
  const byAdv = {};
  DATA.forEach(c => {
    if (c.status === '삭제' || !_stlPerfEntered(c)) return;        // 정산 완료분만
    if (year && !(c.date || '').startsWith(year)) return;
    if (checkedMonths.length && !checkedMonths.includes((c.date || '').slice(5, 7))) return;
    if (!_perfProfitCatMediaOk(c)) return;
    const adv = c.seller || c.adv || '(미지정)';
    const a = _stlAmt(c);
    const has = _stlHas(c);
    const g = byAdv[adv] || (byAdv[adv] = { adv, n: 0, gross: 0, amt: 0, prf: 0 });
    g.n++;
    g.gross += has ? _campTurnover(c) : 0;
    g.amt   += (a.amt ?? a.adc);
    g.prf   += a.prf;
  });
  return Object.values(byAdv).map(g => ({ ...g, rate: g.amt > 0 ? g.prf / g.amt * 100 : 0 }));
}

// ══════════════════════════════════════════
// 성과분석 공통 시각 요소(2026-11-24 화면 개선) — 요약 카드·막대·이익율 구간 배지·분포 그림·툴팁
// 색: 파란 강조(--accent) 하나 + 상태색(초록·노랑·빨강)은 이익율 구간·1위 표시에만. CSS는 style.css .pf-*
// ══════════════════════════════════════════
const _PF_BANDS = [[25, 'pf-hi', '25% 이상'], [15, 'pf-mid', '15~25%'], [5, 'pf-lo', '5~15%'], [-Infinity, 'pf-bad', '5% 미만']];
const _PF_ND = '<span style="color:var(--text3);">—</span>';
function _pfBand(r) { return (r == null || !isFinite(r)) ? '' : _PF_BANDS.find(b => r >= b[0])[1]; }
function _pfPill(r) { return (r == null || !isFinite(r)) ? _PF_ND : `<span class="pf-pill ${_pfBand(r)}">${r.toFixed(1)}%</span>`; }
function _pfBandLegend() { return `<div class="pf-legend">이익율 구간 ${_PF_BANDS.map(b => `<span class="pf-pill ${b[1]}">${b[2]}</span>`).join('')}</div>`; }
function _pfBar(v, max, txt) {
  const w = max > 0 && v ? Math.max(2, Math.min(100, Math.abs(v) / max * 100)) : 0;
  return `<div class="pf-barcell"><span>${txt}</span><span class="pf-bar"><i class="${v < 0 ? 'neg' : ''}" style="width:${w}%"></i></span></div>`;
}
function _pfTiles(items) {
  return `<div class="pf-tiles">${items.map(t => `<div class="pf-tile"><div class="k">${t.k}${t.h ? ` <span class="pf-help" data-pftip="${_escHtml(t.h)}" aria-label="${_escHtml(t.h)}" tabindex="0">?</span>` : ''}</div><div class="v"${t.style ? ` style="${t.style}"` : ''}>${t.v}</div>${t.d ? `<div class="d"${t.title ? ` title="${_escHtml(t.title)}"` : ''}>${t.d}</div>` : ''}</div>`).join('')}</div>`;
}
// 가로 막대 순위 — items: [{k, v}], fmt: 값 표시 함수
function _pfHBars(items, fmt) {
  if (!items.length) return `<div class="pf-note">데이터 없음</div>`;
  const max = Math.max(1e-9, ...items.map(x => Math.abs(x.v)));
  return items.map(x => `<div class="pf-hb"><span class="lb" title="${_escHtml(x.k)}">${_escHtml(x.k)}</span><span class="tr"><i style="width:${Math.max(1, Math.abs(x.v) / max * 100)}%;${x.v < 0 ? 'background:var(--red);' : ''}"></i></span><span class="vl">${fmt(x.v)}</span></div>`).join('');
}
// 수익성 요약 카드 — rows: [{amt, prf, rate}]
function _pfMoneyTiles(rows, label, won) {
  const A = rows.reduce((s, r) => s + (r.amt || 0), 0), P = rows.reduce((s, r) => s + (r.prf || 0), 0);
  const R = A > 0 ? P / A * 100 : null;
  const lo = rows.filter(r => r.amt > 0 && r.rate != null && r.rate < 5).length;
  const bandName = R == null ? '' : _PF_BANDS.find(b => b[1] === _pfBand(R))[2];
  return _pfTiles([
    { k: '매출(실청구)', v: won(A), d: `${label} ${rows.length}곳 · 정산 완료분` },
    { k: '매출이익', v: won(P), d: '정산탭 값 그대로' },
    { k: '이익율', v: R == null ? '—' : R.toFixed(1) + '%', d: R == null ? '' : `<span class="pf-pill ${_pfBand(R)}">${bandName}</span>` },
    { k: '이익율 5% 미만', v: lo + '곳', style: lo ? 'color:var(--red);' : '', d: '표에서 빨간 배지' },
  ]);
}
// 눈금 간격 — 최댓값을 4칸 안팎으로 나누는 깔끔한 단위(1·2·2.5·5 × 10ⁿ)
function _pfNiceStep(max, n = 4) {
  if (!(max > 0)) return 1;
  const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw);
}
// 분포 그림 기본 범위 — x: 0~매출 최댓값, y: 0(또는 최저)~최고 이익율. 극단값은 -50%~100%로 자름
const _pfClampY = y => Math.max(-50, Math.min(100, y));
function _pfScatterFull(pts) {
  const xs = _pfNiceStep(Math.max(...pts.map(p => p.x)));
  const yLo = Math.min(0, ...pts.map(p => _pfClampY(p.y))), yHi = Math.max(10, ...pts.map(p => _pfClampY(p.y)));
  const ys = _pfNiceStep(yHi - yLo);
  return { x0: 0, x1: Math.ceil(Math.max(...pts.map(p => p.x)) / xs) * xs, y0: Math.floor(yLo / ys) * ys, y1: Math.ceil(yHi / ys) * ys };
}
const _PF_SC_PAD = { L: 46, R: 14, T: 12, B: 32 };
// 분포 그림: x=매출, y=이익율. 점선=전체 이익율, 빨간 점=5% 미만.
// opt: { W, H, labels(이름 표시 개수), domain(확대한 범위 {x0,x1,y0,y1}), noNote }
// 확대는 그림을 키우지 않고 보이는 범위만 좁혀 다시 그린다 — 점·글자 크기는 그대로, 점 사이만 벌어짐
function _pfScatter(pts, won, opt = {}) {
  pts = pts.filter(p => p.x > 0 && p.y != null && isFinite(p.y));
  if (!pts.length) return `<div class="pf-note">데이터 없음</div>`;
  const W = opt.W || 460, H = opt.H || 240, { L, R, T, B } = _PF_SC_PAD;
  const D = opt.domain || _pfScatterFull(pts);
  const xs = _pfNiceStep(D.x1 - D.x0), ys = _pfNiceStep(D.y1 - D.y0);
  const sx = x => L + (x - D.x0) / (D.x1 - D.x0) * (W - L - R), sy = y => T + (D.y1 - _pfClampY(y)) / (D.y1 - D.y0) * (H - T - B);
  const inY = y => y >= D.y0 - 1e-9 && y <= D.y1 + 1e-9, inX = x => x >= D.x0 - 1e-9 && x <= D.x1 + 1e-9;
  const tot = pts.reduce((s, p) => s + p.x * p.y / 100, 0) / pts.reduce((s, p) => s + p.x, 0) * 100;
  const yFmt = v => +v.toFixed(ys < 1 ? 1 : 0) + '%';
  const cid = 'pfclip' + Math.random().toString(36).slice(2, 8);
  let g = `<defs><clipPath id="${cid}"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></clipPath></defs>`;
  for (let y = Math.ceil(D.y0 / ys - 1e-9) * ys; y <= D.y1 + 1e-9; y += ys) g += `<line x1="${L}" x2="${W - R}" y1="${sy(y)}" y2="${sy(y)}" stroke="var(--border)" stroke-width="1"/><text x="${L - 6}" y="${sy(y) + 3}" font-size="10" text-anchor="end">${yFmt(y)}</text>`;
  for (let x = Math.ceil(D.x0 / xs - 1e-9) * xs; x <= D.x1 + 1e-9; x += xs) g += `<text x="${sx(x)}" y="${H - 16}" font-size="10" text-anchor="middle">${x ? won(x) : '0'}</text>`;
  if (inY(0) && D.y0 < 0) g += `<line x1="${L}" x2="${W - R}" y1="${sy(0)}" y2="${sy(0)}" stroke="var(--border2)" stroke-width="1"/>`;
  if (inY(tot)) g += `<line x1="${L}" x2="${W - R}" y1="${sy(tot)}" y2="${sy(tot)}" stroke="var(--text3)" stroke-width="1" stroke-dasharray="4 3"/><text x="${W - R}" y="${sy(tot) - 4}" font-size="10" text-anchor="end">전체 ${tot.toFixed(1)}%</text>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 2}" font-size="10" text-anchor="middle">매출 →</text>`;
  const inside = pts.filter(p => inX(p.x) && inY(_pfClampY(p.y)));
  const labeled = new Set([...inside].sort((a, b) => b.x - a.x).slice(0, opt.labels || 3).map(p => p.k));
  let dots = '', labels = '';
  inside.forEach(p => {
    const cx = sx(p.x).toFixed(1), cy = sy(p.y).toFixed(1), c = p.y < 5 ? 'var(--red)' : 'var(--accent)';
    const tip = `<b>${_escHtml(p.k)}</b><br>매출 ${won(p.x)} · 이익율 ${p.y.toFixed(1)}%`;
    dots += `<circle cx="${cx}" cy="${cy}" r="5" fill="${c}" fill-opacity=".85" stroke="var(--surface)" stroke-width="2"/>`
      + `<circle cx="${cx}" cy="${cy}" r="11" fill="transparent" data-pftip="${_escHtml(tip)}"/>`;
    if (labeled.has(p.k)) {
      const right = sx(p.x) > W - 110;
      labels += `<text x="${(+cx + (right ? -9 : 9)).toFixed(1)}" y="${(+cy + 4).toFixed(1)}" font-size="10.5" text-anchor="${right ? 'end' : 'start'}">${_escHtml(p.k.length > 10 ? p.k.slice(0, 10) + '…' : p.k)}</text>`;
    }
  });
  g += `<g clip-path="url(#${cid})">${dots}${labels}</g>`;
  return `<svg class="pf-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="매출 규모와 이익율 분포">${g}</svg>`
    + (opt.noNote ? '' : `<div class="pf-note">오른쪽 아래 = 매출은 큰데 남는 게 적은 곳. 빨간 점 = 이익율 5% 미만. 점에 마우스를 올리면 이름이 나와요.</div>`);
}
// 분포 그림 상자 — 오른쪽 위 ↗ 버튼으로 크게 보기(모달). 데이터는 id별로 보관했다가 모달에서 다시 그림
const _pfScatterStore = {};
function _pfScatterBox(id, title, pts, won) {
  _pfScatterStore[id] = { title, pts, won };
  return `<div class="pf-box" data-sc="${id}"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;"><h3 style="margin:0;">${title}</h3>`
    + `<button type="button" class="pf-expand" onclick="pfScatterExpand('${id}')" title="크게 보기" aria-label="${title} 크게 보기">↗</button></div><div class="pf-sc-body">${_pfScatter(pts, won)}</div></div>`;
}
// 그림을 상자 실제 너비로 다시 그림 — viewBox 고정폭(460)을 넓은 상자에 늘리면 글자까지 같이 커지던 문제(2026-11-25)
function _pfScatterFit(root) {
  (root || document).querySelectorAll('.pf-box[data-sc]').forEach(box => {
    const d = _pfScatterStore[box.dataset.sc], body = box.querySelector('.pf-sc-body');
    const w = body ? Math.floor(body.clientWidth) : 0;
    if (!d || !body || w < 200 || Math.abs(w - (+body.dataset.w || 0)) < 8) return;
    body.dataset.w = w;
    body.innerHTML = _pfScatter(d.pts, d.won, { W: w, H: Math.round(Math.min(320, Math.max(220, w * 0.5))) });
  });
}
let _pfScatterResizeT = null;
window.addEventListener('resize', () => { clearTimeout(_pfScatterResizeT); _pfScatterResizeT = setTimeout(() => _pfScatterFit(), 200); });

// 크게 보기(모달) — 마우스 휠 확대·축소(마우스 위치 기준), 드래그로 이동, 더블클릭·'원래대로'로 처음 범위
let _pfSc = null; // { d, full, D, W, H }
function pfScatterExpand(id) {
  const d = _pfScatterStore[id];
  if (!d) return;
  let ov = document.getElementById('modalPfScatter');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'modal-overlay'; ov.id = 'modalPfScatter';
    ov.innerHTML = `<div class="modal" style="width:960px;padding:18px 22px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
        <b id="pf-sc-title" style="font-size:15px;margin-right:auto;"></b>
        <span class="pf-note" style="margin-right:6px;">휠로 확대·축소 · 끌어서 이동 · 더블클릭으로 원래대로</span>
        <button type="button" class="pf-expand" onclick="pfScatterZoom(0.7)" title="확대" aria-label="확대">+</button>
        <button type="button" class="pf-expand" onclick="pfScatterZoom(1/0.7)" title="축소" aria-label="축소">−</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="pfScatterReset()">원래대로</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('modalPfScatter')" aria-label="닫기">✕</button>
      </div>
      <div id="pf-sc-body" style="cursor:grab;user-select:none;touch-action:none;"></div>
      <div class="pf-note" id="pf-sc-foot" style="margin-top:4px;"></div></div>`;
    document.body.appendChild(ov);
    _pfBindTips(ov);
    _pfScatterBindZoom(document.getElementById('pf-sc-body'));
  }
  const pts = d.pts.filter(p => p.x > 0 && p.y != null && isFinite(p.y));
  document.getElementById('pf-sc-title').textContent = d.title;
  ov.classList.add('open');
  _updateBodyScrollLock();
  _pfSc = pts.length ? { d, full: _pfScatterFull(pts), D: null, W: 900, H: 480 } : null;
  if (!_pfSc) { document.getElementById('pf-sc-body').innerHTML = '<div class="pf-note">데이터 없음</div>'; return; }
  _pfSc.D = { ..._pfSc.full };
  _pfScatterDraw();
}
function _pfScatterDraw() {
  if (!_pfSc) return;
  const { d, full, D, W, H } = _pfSc;
  const zoomed = (D.x1 - D.x0) < (full.x1 - full.x0) * 0.999 || (D.y1 - D.y0) < (full.y1 - full.y0) * 0.999;
  // 확대할수록 화면 안 이름을 더 많이(최대 25곳)
  const ratio = (full.x1 - full.x0) / (D.x1 - D.x0);
  document.getElementById('pf-sc-body').innerHTML = _pfScatter(d.pts, d.won, { W, H, domain: D, labels: Math.min(25, Math.round(10 * Math.sqrt(ratio))), noNote: true });
  document.getElementById('pf-sc-foot').textContent = zoomed
    ? `확대 중 · 매출 ${d.won(Math.max(0, D.x0))} ~ ${d.won(D.x1)} · 이익율 ${D.y0.toFixed(1)}% ~ ${D.y1.toFixed(1)}%`
    : '오른쪽 아래 = 매출은 큰데 남는 게 적은 곳. 빨간 점 = 이익율 5% 미만. 점에 마우스를 올리면 이름이 나와요.';
}
// 범위 보정 — 처음 범위보다 넓어지지 않게, 너무 좁아지지 않게(최대 약 50배), 처음 범위 밖으로 끌려가지 않게
function _pfScatterClamp(D) {
  const F = _pfSc.full, fw = F.x1 - F.x0, fh = F.y1 - F.y0;
  let w = Math.min(fw, Math.max(fw / 50, D.x1 - D.x0)), h = Math.min(fh, Math.max(fh / 50, D.y1 - D.y0));
  let x0 = Math.min(Math.max(D.x0, F.x0), F.x1 - w), y0 = Math.min(Math.max(D.y0, F.y0), F.y1 - h);
  return { x0, x1: x0 + w, y0, y1: y0 + h };
}
// f<1 확대, f>1 축소. (cx,cy) = 기준점(데이터 값), 없으면 가운데
function pfScatterZoom(f, cx, cy) {
  if (!_pfSc) return;
  const D = _pfSc.D;
  if (cx == null) { cx = (D.x0 + D.x1) / 2; cy = (D.y0 + D.y1) / 2; }
  _pfSc.D = _pfScatterClamp({ x0: cx - (cx - D.x0) * f, x1: cx + (D.x1 - cx) * f, y0: cy - (cy - D.y0) * f, y1: cy + (D.y1 - cy) * f });
  _pfScatterDraw();
}
function pfScatterReset() { if (!_pfSc) return; _pfSc.D = { ..._pfSc.full }; _pfScatterDraw(); }
// 화면 좌표 → 데이터 값 (그림이 모달 폭에 맞춰 늘어나 있으므로 실제 픽셀 비율로 환산)
function _pfScatterAt(el, e) {
  const svg = el.querySelector('svg'); if (!svg || !_pfSc) return null;
  const r = svg.getBoundingClientRect(), { L, R, T, B } = _PF_SC_PAD, { W, H, D } = _pfSc;
  const px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H;
  return {
    x: D.x0 + (px - L) / (W - L - R) * (D.x1 - D.x0),
    y: D.y1 - (py - T) / (H - T - B) * (D.y1 - D.y0),
    pxPerX: r.width / W * (W - L - R) / (D.x1 - D.x0), pxPerY: r.height / H * (H - T - B) / (D.y1 - D.y0),
  };
}
function _pfScatterBindZoom(el) {
  el.addEventListener('wheel', e => {
    if (!_pfSc) return;
    e.preventDefault(); // 그림 위에서는 휠 = 확대·축소(모달 스크롤 대신)
    const p = _pfScatterAt(el, e); if (!p) return;
    pfScatterZoom(e.deltaY < 0 ? 0.8 : 1.25, p.x, p.y);
  }, { passive: false });
  let drag = null, raf = 0;
  el.addEventListener('pointerdown', e => {
    if (!_pfSc || e.button !== 0) return;
    const p = _pfScatterAt(el, e); if (!p) return;
    drag = { x: e.clientX, y: e.clientY, D: { ..._pfSc.D }, pxPerX: p.pxPerX, pxPerY: p.pxPerY };
    el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / drag.pxPerX, dy = (e.clientY - drag.y) / drag.pxPerY;
    _pfSc.D = _pfScatterClamp({ x0: drag.D.x0 - dx, x1: drag.D.x1 - dx, y0: drag.D.y0 + dy, y1: drag.D.y1 + dy });
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; _pfScatterDraw(); });
  });
  const end = e => { if (!drag) return; drag = null; el.style.cursor = 'grab'; try { el.releasePointerCapture(e.pointerId); } catch (_) {} };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', () => pfScatterReset());
}
// data-pftip 속성 요소에 툴팁 — 컨테이너 단위 위임(다시 그려도 한 번만 걸림)
function _pfBindTips(container) {
  if (!container || container.dataset.pfTips === '1') return;
  container.dataset.pfTips = '1';
  let tip = document.getElementById('pf-tip');
  if (!tip) { tip = document.createElement('div'); tip.id = 'pf-tip'; tip.className = 'pf-tip'; tip.style.display = 'none'; document.body.appendChild(tip); }
  container.addEventListener('mousemove', e => {
    const t = e.target.closest && e.target.closest('[data-pftip]');
    if (!t) { tip.style.display = 'none'; return; }
    tip.innerHTML = t.getAttribute('data-pftip');
    tip.style.display = 'block';
    tip.style.left = Math.min(e.clientX + 12, window.innerWidth - 250) + 'px';
    tip.style.top = (e.clientY + 14) + 'px';
  });
  container.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
}
// 표 헤더(정렬 화살표) — cols: [{key,label,l?}], sort: {key,dir}, fn: 정렬 함수 이름
function _pfTh(cols, sort, fn) {
  return cols.map(c => {
    const on = sort.key === c.key;
    // 정렬 중인 칸은 ▼/▲, 나머지는 흐린 ↕로 '눌러서 정렬 가능'을 표시
    return `<th class="${c.l ? 'l ' : ''}${on ? 'on' : ''}" onclick="${fn}('${c.key}')" title="눌러서 정렬">${c.label}<span class="pf-sort">${on ? (sort.dir < 0 ? '▼' : '▲') : '↕'}</span></th>`;
  }).join('');
}
// 매트릭스 요약 카드 — cells: [{label, avg, count}] (평균 CTR = 지금 매트릭스와 같은 단순 평균)
// 'CTR 가장 높은 칸'은 1건짜리 우연을 피하려고 2건 이상인 칸 중에서 고름(없으면 전체에서)
function _pfMatrixTiles(data, cells, cellName) {
  const avg = data.length ? data.reduce((s, c) => s + (parseFloat(c.ctr) || 0), 0) / data.length : null;
  const ok = cells.filter(x => x.count >= 2);
  const pool = ok.length ? ok : cells;
  const best = pool.length ? pool.reduce((a, b) => b.avg > a.avg ? b : a) : null;
  const most = cells.length ? cells.reduce((a, b) => b.count > a.count ? b : a) : null;
  return _pfTiles([
    { k: '캠페인', v: data.length.toLocaleString() + '건', d: 'CTR 입력된 건' },
    { k: '평균 CTR', v: avg == null ? '—' : avg.toFixed(2) + '%', d: '캠페인 CTR 단순 평균' },
    { k: `CTR 가장 높은 ${cellName}`, v: best ? best.avg.toFixed(2) + '%' : '—', d: best ? `${_escHtml(best.label)} · ${best.count}건` : '', title: best ? best.label : '' },
    { k: `가장 많이 집행한 ${cellName}`, v: most ? most.count + '건' : '—', d: most ? `${_escHtml(most.label)} · CTR ${most.avg.toFixed(2)}%` : '', title: most ? most.label : '' },
  ]);
}
// 매트릭스 칸 색 — 파란 농도(최대 0.55), 진한 칸은 흰 글씨
function _pfHeat(avg, maxCtr) {
  const a = Math.max(0.06, avg / maxCtr * 0.55);
  return `background:rgba(59,91,219,${a.toFixed(2)});${a > 0.38 ? 'color:#fff;' : ''}`;
}

function renderPerfProfit() {
  const container = document.getElementById('perf-view-profit');
  if (!container) return;
  const rows = _perfProfitRows();
  if (!rows.length) { container.innerHTML = '<div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">정산 완료된 캠페인이 없습니다.</div>'; return; }

  const s = _perfProfitSort;
  rows.sort((a, b) => s.key === 'adv' ? s.dir * a.adv.localeCompare(b.adv, 'ko') : s.dir * (a[s.key] - b[s.key]));
  _perfProfitRowsShown = rows;

  const won = _perfMPWon;
  const byPrf = [...rows].sort((a, b) => b.prf - a.prf);
  const P = rows.reduce((t, r) => t + r.prf, 0);
  const top3 = P > 0 ? byPrf.slice(0, 3).reduce((t, r) => t + r.prf, 0) / P * 100 : null;
  const maxP = Math.max(1, ...rows.map(r => Math.abs(r.prf)));
  const COLS = [
    { key: 'adv', label: '매출처', l: true }, { key: 'n', label: '캠페인수' }, { key: 'gross', label: '취급고' },
    { key: 'amt', label: '매출(실청구)' }, { key: 'prf', label: '매출이익' }, { key: 'rate', label: '이익율' },
  ];
  const body = rows.map((r, i) => `<tr class="pf-row" onclick="perfProfitToggle(${i})">
    <td class="l"><span class="perf-pf-arrow" data-i="${i}" style="color:var(--text3);">▶</span> <span class="pf-name">${_escHtml(r.adv)}</span></td>
    <td style="color:var(--text2);">${r.n}</td>
    <td style="color:var(--text2);">${won(r.gross)}</td>
    <td>${won(r.amt)}</td>
    <td>${_pfBar(r.prf, maxP, '<b>' + won(r.prf) + '</b>')}</td>
    <td>${r.amt > 0 ? _pfPill(r.rate) : _PF_ND}</td>
  </tr>
  <tr data-profit-detail="${i}" style="display:none;"><td colspan="6" style="padding:0 9px 6px 24px;background:var(--surface2);text-align:left;white-space:normal;"></td></tr>`).join('');
  container.innerHTML = `
    ${_pfMoneyTiles(rows, '매출처', won)}
    <div class="pf-two">
      <div class="pf-box"><h3>매출이익 상위 8곳</h3>${_pfHBars(byPrf.slice(0, 8).map(r => ({ k: r.adv, v: r.prf })), won)}
        ${top3 != null ? `<div class="pf-note" style="margin-top:6px;">상위 3곳이 전체 매출이익의 <b>${top3.toFixed(0)}%</b></div>` : ''}</div>
      ${_pfScatterBox('profit', '매출 규모 × 이익율', rows.map(r => ({ k: r.adv, x: r.amt, y: r.amt > 0 ? r.rate : null })), won)}
    </div>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:8px;">
      ${_pfBandLegend()}
      <button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="perfProfitExcel()">⬇ 엑셀</button>
    </div>
    <div class="pf-tblwrap"><table class="pf-tbl"><thead><tr>${_pfTh(COLS, s, 'perfProfitSort')}</tr></thead><tbody>${body}</tbody></table></div>
    <div class="pf-note" style="margin-top:10px;">정산 완료분 · 집행월 기준 · 이익율 = 매출이익 ÷ 매출(가중). 헤더 클릭으로 정렬, 행을 누르면 브랜드별·월별로 펼쳐집니다.</div>`;
  _pfBindTips(container);
  _pfScatterFit(container);
}

function perfProfitSort(key) {
  if (_perfProfitSort.key === key) _perfProfitSort.dir *= -1;
  else _perfProfitSort = { key, dir: key === 'adv' ? 1 : -1 };
  renderPerfProfit();
}

// ══════════════════════════════════════════
// 매체 수익성(전체 공개): 매체사별 매출·매입·대행수수료·매출이익 + 문자 성과(실발송·CTR·1만건당 이익)
// - 대상: 광고주 수익성과 같은 기준 — 삭제 제외, 성과입력 완료분(_stlPerfEntered), 집행월(c.date)
//   (정산탭은 DA·IPTV·CPA·CPS를 정산월로 거르므로 같은 월이라도 정산탭 매체별 뷰와 다를 수 있음)
// - 금액: 정산 _stlAmt 그대로. 합산 방식은 정산탭 매체별 뷰(renderStlGroupView)와 같음 —
//   매출이익은 수동입력·DA 수수료율 기준이 반영된 값이라 '매출−매입−대행수수료'와 다를 수 있음
// - 성과: 상품별로 c.actual 뜻이 달라(CPA=노출수, DA=daImp) 문자 발송 상품(_mlyIsSend)만 집계.
//   CTR은 실발송·클릭이 둘 다 입력된 캠페인끼리만(미입력을 0으로 끌어내리지 않음),
//   1만건당 이익 = (실발송 입력된 문자 캠페인의 매출이익 합) ÷ (그 실발송 합) × 10,000
// ══════════════════════════════════════════
function _perfMPCamps(ignoreProd) {
  const year = document.getElementById('perf-f-year')?.value || '';
  const checkedMonths = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month);
  const cat   = document.getElementById('perf-f-cat')?.value   || '';
  const media = document.getElementById('perf-f-media')?.value || '';
  const prod  = ignoreProd ? '' : _perfMPProd;
  return DATA.filter(c => {
    if (c.status === '삭제' || !_stlPerfEntered(c)) return false;
    if (year && !(c.date || '').startsWith(year)) return false;
    if (checkedMonths.length && !checkedMonths.includes((c.date || '').slice(5, 7))) return false;
    if (cat   && _getCat(c) !== cat)  return false;
    if (media && c.media !== media)   return false;
    if (!_perfMPProdMatch(c, prod))   return false;
    return true;
  });
}

// 상품 필터 값: '' 전체 | 'g:문자' 문자류 전체 | 'g:DA' DA·IPTV | 'p:<상품명>' 개별 상품
// 문자류 = 문자 발송 상품(_mlyIsSend, 실발송·CTR 집계 기준과 같음) — 아래에 개별 상품을 들여써서 따로 고를 수 있음
function _perfMPProdMatch(c, v) {
  if (!v) return true;
  if (v === 'g:문자') return _mlyIsSend(c);
  if (v === 'g:DA')   return c.product === 'DA' || c.product === 'IPTV';
  if (v.startsWith('p:')) return c.product === v.slice(2);
  return true;
}
function _perfMPProdTree(base) {
  const prods = [...new Set(base.map(c => c.product).filter(Boolean))].sort(); // 코드순 — 영문(LMS·MMS·CPA) 먼저, 한글(실시간 발송·퍼미션콜) 뒤
  const sms    = prods.filter(p => !MLY_EXCLUDE_PRODUCTS.includes(p));
  const hasDA  = prods.some(p => p === 'DA' || p === 'IPTV');
  const others = prods.filter(p => MLY_EXCLUDE_PRODUCTS.includes(p) && p !== 'DA' && p !== 'IPTV');
  const items = [];  // { v, label(옵션 표시), name(파일명용) }
  if (sms.length) {
    items.push({ v: 'g:문자', label: '문자류', name: '문자류' });
    sms.forEach(p => items.push({ v: 'p:' + p, label: '　ㄴ ' + p, name: p }));
  }
  if (hasDA) items.push({ v: 'g:DA', label: 'DA/IPTV', name: 'DA·IPTV' });
  others.forEach(p => items.push({ v: 'p:' + p, label: p, name: p }));
  return items;
}

function _perfMPAgg(camps, keyFn) {
  const g = {};
  camps.forEach(c => {
    const k = keyFn(c);
    const a = _stlAmt(c), has = _stlHas(c);
    const r = g[k] || (g[k] = { key: k, n: 0, gross: 0, amt: 0, buy: 0, fee: 0, prf: 0, sent: 0, sentPrf: 0, ctrSent: 0, clicks: 0 });
    r.n++;
    r.gross += has ? _campTurnover(c) : 0;
    r.amt   += (a.amt ?? a.adc) || 0;
    r.buy   += a.buyAmt || 0;
    r.fee   += a.agFee  || 0;
    r.prf   += a.prf    || 0;
    if (_mlyIsSend(c)) {
      const m = _perfMetrics(c);
      if (m.reach > 0) {
        r.sent += m.reach; r.sentPrf += a.prf || 0;
        if (m.clicks != null) { r.ctrSent += m.reach; r.clicks += m.clicks; }
      }
    }
  });
  return Object.values(g).map(r => ({
    ...r,
    rate:   r.amt > 0     ? r.prf / r.amt * 100        : null,
    ctr:    r.ctrSent > 0 ? r.clicks / r.ctrSent * 100 : null,
    per10k: r.sent > 0    ? r.sentPrf / r.sent * 1e4   : null,
  }));
}

const _perfMPWon = v => v == null ? '—' : Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(2).replace(/\.?0+$/, '') + '억' : Math.abs(v) >= 1e4 ? Math.round(v / 1e4).toLocaleString() + '만' : Math.round(v).toLocaleString();

function renderPerfMediaProfit() {
  const container = document.getElementById('perf-view-mprofit');
  if (!container) return;
  const base  = _perfMPCamps(true);
  const tree  = _perfMPProdTree(base);
  if (_perfMPProd && !tree.some(t => t.v === _perfMPProd)) _perfMPProd = '';
  const camps = base.filter(c => _perfMPProdMatch(c, _perfMPProd));
  const prodOptions = `<option value="">상품 전체</option>` + tree.map(t => `<option value="${_escHtml(t.v)}"${t.v === _perfMPProd ? ' selected' : ''}>${_escHtml(t.label)}</option>`).join('');
  const prodSel = `<select class="form-sel" style="width:auto;min-width:140px;" onchange="_perfMPProd=this.value;renderPerfMediaProfit()">${prodOptions}</select>`;
  if (!camps.length) {
    container.innerHTML = `<div style="margin-bottom:12px;">${prodSel}</div><div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">정산 완료된 캠페인이 없습니다.</div>`;
    return;
  }

  const rows = _perfMPAgg(camps, c => c.media || '(미지정)');
  const s = _perfMPSort;
  rows.sort((a, b) => {
    if (s.key === 'key') return s.dir * a.key.localeCompare(b.key, 'ko');
    const av = a[s.key], bv = b[s.key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;   // 값 없는 행은 정렬 방향과 무관하게 맨 아래
    if (bv == null) return -1;
    return s.dir * (av - bv);
  });
  _perfMPRowsShown = rows;

  const T = _perfMPAgg(camps, () => 'T')[0];
  const won = _perfMPWon;
  const nd  = _PF_ND;
  const maxP = Math.max(1, ...rows.map(r => Math.abs(r.prf)));
  const maxC = Math.max(0.01, ...rows.map(r => r.ctr || 0));
  const COLS = [
    { key: 'key',    label: '매체사', l: true },
    { key: 'n',      label: '캠페인수' },
    { key: 'gross',  label: '취급고' },
    { key: 'amt',    label: '매출(실청구)' },
    { key: 'buy',    label: '매입액' },
    { key: 'fee',    label: '대행수수료' },
    { key: 'prf',    label: '매출이익' },
    { key: 'rate',   label: '이익율' },
    { key: 'sent',   label: '실발송(문자)' },
    { key: 'ctr',    label: 'CTR(문자)' },
    { key: 'per10k', label: '1만건당 이익' },
  ];
  const body = rows.map((r, i) => `<tr class="pf-row" onclick="perfMPToggle(${i})">
    <td class="l"><span class="perf-mp-arrow" data-i="${i}" style="color:var(--text3);">▶</span> <span class="pf-name">${_escHtml(r.key)}</span></td>
    <td style="color:var(--text2);">${r.n}</td>
    <td style="color:var(--text2);">${won(r.gross)}</td>
    <td>${won(r.amt)}</td>
    <td style="color:var(--text2);">${won(r.buy)}</td>
    <td style="color:var(--text2);">${won(r.fee)}</td>
    <td>${_pfBar(r.prf, maxP, '<b>' + won(r.prf) + '</b>')}</td>
    <td>${_pfPill(r.rate)}</td>
    <td style="color:var(--text2);">${r.sent > 0 ? Math.round(r.sent).toLocaleString() : nd}</td>
    <td>${r.ctr == null ? nd : _pfBar(r.ctr, maxC, r.ctr.toFixed(2) + '%')}</td>
    <td><b>${r.per10k == null ? nd : Math.round(r.per10k).toLocaleString() + '원'}</b></td>
  </tr>
  <tr data-mp-detail="${i}" style="display:none;"><td colspan="${COLS.length}" style="padding:0 9px 6px 24px;background:var(--surface2);text-align:left;white-space:normal;"></td></tr>`).join('');
  const foot = `<tr class="pf-foot">
    <td class="l">합계</td>
    <td>${T.n}</td>
    <td>${won(T.gross)}</td>
    <td>${won(T.amt)}</td>
    <td>${won(T.buy)}</td>
    <td>${won(T.fee)}</td>
    <td>${won(T.prf)}</td>
    <td>${_pfPill(T.rate)}</td>
    <td>${T.sent > 0 ? Math.round(T.sent).toLocaleString() : nd}</td>
    <td>${T.ctr == null ? nd : T.ctr.toFixed(2) + '%'}</td>
    <td>${T.per10k == null ? nd : Math.round(T.per10k).toLocaleString() + '원'}</td>
  </tr>`;
  const p10 = rows.filter(r => r.per10k != null).sort((a, b) => b.per10k - a.per10k).slice(0, 8);

  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px;">${prodSel}</div>
    ${_pfMoneyTiles(rows, '매체사', won)}
    <div class="pf-two">
      <div class="pf-box"><h3>1만 건 보낼 때 남는 돈 (문자)</h3>${_pfHBars(p10.map(r => ({ k: r.key, v: r.per10k })), v => Math.round(v).toLocaleString() + '원')}
        <div class="pf-note" style="margin-top:6px;">= 매출이익 ÷ 실발송 × 1만. 단가가 달라도 매체끼리 바로 비교됩니다.</div></div>
      ${_pfScatterBox('mprofit', '매출 규모 × 이익율', rows.map(r => ({ k: r.key, x: r.amt, y: r.rate })), won)}
    </div>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:8px;">
      ${_pfBandLegend()}
      <button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="perfMPExcel()">⬇ 엑셀</button>
    </div>
    <div class="pf-tblwrap"><table class="pf-tbl"><thead><tr>${_pfTh(COLS, s, 'perfMPSort')}</tr></thead><tbody>${body}${foot}</tbody></table></div>
    <div class="pf-note" style="margin-top:10px;">
      정산 완료분 · 집행월 기준(정산탭은 DA·IPTV·CPA·CPS를 정산월로 보므로 월별 숫자가 다를 수 있음) · 이익율 = 매출이익 ÷ 매출(가중) · 헤더 클릭으로 정렬, 행을 누르면 카테고리별·월별로 펼쳐집니다.<br>
      매출이익은 정산탭 값 그대로(수동입력 포함)라 매출 − 매입 − 대행수수료와 다를 수 있음. 실발송·CTR·1만건당 이익은 문자 발송 상품만(DA·IPTV·CPA·CPS·퍼미션콜 제외).
    </div>`;
  _pfBindTips(container);
  _pfScatterFit(container);
}

function perfMPSort(key) {
  if (_perfMPSort.key === key) _perfMPSort.dir *= -1;
  else _perfMPSort = { key, dir: key === 'key' ? 1 : -1 };
  renderPerfMediaProfit();
}

// 매체 행 클릭 → 카테고리별 분해 + 월별 추이 지연 생성
function perfMPToggle(i) {
  const detail = document.querySelector(`#perf-view-mprofit tr[data-mp-detail="${i}"]`);
  const arrow  = document.querySelector(`#perf-view-mprofit .perf-mp-arrow[data-i="${i}"]`);
  if (!detail) return;
  const open = detail.style.display === 'none';
  detail.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
  if (open && detail.dataset.built !== '1') {
    const media = (_perfMPRowsShown[i] || {}).key;
    const cell = detail.querySelector('td');
    if (cell) cell.innerHTML = media ? _perfDrillBtn(`perfMPDrill(${i})`) + _perfMPDetail(media) : '';
    detail.dataset.built = '1';
  }
}

function _perfMPDetail(media) {
  const camps = _perfMPCamps().filter(c => (c.media || '(미지정)') === media);
  if (!camps.length) return '<div style="padding:8px;color:var(--text3);font-size:12px;">데이터 없음</div>';
  const won = _perfMPWon;
  const nd  = '<span style="color:var(--text3);">—</span>';
  const rateCol = v => v >= 0 ? '#1f8a4c' : '#c0392b';
  const cats   = _perfMPAgg(camps, c => _getCat(c) || '(카테고리 없음)').sort((x, y) => y.prf - x.prf);
  const months = _perfMPAgg(camps, c => (c.date || '').slice(0, 7) || '(기타)').sort((x, y) => x.key.localeCompare(y.key));
  const maxPrf = Math.max(1, ...months.map(m => Math.abs(m.prf)));
  const td = 'padding:4px 8px;border-bottom:1px solid var(--border);';
  const catRows = cats.map(g => `<tr>
    <td style="${td}">${_escHtml(g.key)}</td>
    <td style="${td}text-align:right;color:var(--text2);">${g.n}</td>
    <td style="${td}text-align:right;">${won(g.amt)}</td>
    <td style="${td}text-align:right;">${won(g.buy)}</td>
    <td style="${td}text-align:right;font-weight:700;">${won(g.prf)}</td>
    <td style="${td}text-align:right;font-weight:700;">${g.rate == null ? nd : `<span style="color:${rateCol(g.rate)};">${g.rate.toFixed(1)}%</span>`}</td>
    <td style="${td}text-align:right;">${g.ctr == null ? nd : g.ctr.toFixed(2) + '%'}</td>
    <td style="${td}text-align:right;">${g.per10k == null ? nd : Math.round(g.per10k).toLocaleString() + '원'}</td>
  </tr>`).join('');
  const monthRows = months.map(g => {
    const w = Math.round(Math.abs(g.prf) / maxPrf * 100);
    const rate = g.rate == null ? nd : `<span style="color:${rateCol(g.rate)};font-weight:700;min-width:40px;text-align:right;">${g.rate.toFixed(1)}%</span>`;
    return `<tr><td style="${td}white-space:nowrap;color:var(--text2);">${g.key}</td><td style="${td}text-align:right;">${won(g.amt)}</td><td style="${td}text-align:right;font-weight:700;">${won(g.prf)}</td><td style="${td}"><div style="display:flex;align-items:center;gap:6px;"><div style="flex:1;max-width:110px;height:6px;background:var(--border);border-radius:3px;overflow:hidden;"><div style="width:${w}%;height:100%;background:${rateCol(g.prf)};"></div></div>${rate}</div></td></tr>`;
  }).join('');
  return `<div style="display:flex;gap:36px;flex-wrap:wrap;padding:8px 0 6px;">
    <div style="flex:1.3;min-width:420px;">
      <div style="font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:5px;">카테고리별</div>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;"><thead><tr style="color:var(--text3);text-align:left;">
        <th style="padding:4px 8px;">카테고리</th><th style="padding:4px 8px;text-align:right;">캠페인</th><th style="padding:4px 8px;text-align:right;">매출</th><th style="padding:4px 8px;text-align:right;">매입액</th><th style="padding:4px 8px;text-align:right;">매출이익</th><th style="padding:4px 8px;text-align:right;">이익율</th><th style="padding:4px 8px;text-align:right;">CTR(문자)</th><th style="padding:4px 8px;text-align:right;">1만건당 이익</th>
      </tr></thead><tbody>${catRows}</tbody></table>
    </div>
    <div style="flex:1;min-width:300px;border-left:1px solid var(--border);padding-left:28px;">
      <div style="font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:5px;">월별 추이</div>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;"><thead><tr style="color:var(--text3);text-align:left;">
        <th style="padding:4px 8px;">월</th><th style="padding:4px 8px;text-align:right;">매출</th><th style="padding:4px 8px;text-align:right;">매출이익</th><th style="padding:4px 8px;">이익율</th>
      </tr></thead><tbody>${monthRows}</tbody></table>
    </div>
  </div>`;
}

function perfMPExcel() {
  const camps = _perfMPCamps();
  if (!camps.length) { toast('내보낼 데이터가 없습니다.', 'warn'); return; }
  const rows = _perfMPAgg(camps, c => c.media || '(미지정)').sort((a, b) => b.prf - a.prf);
  const out = [['매체사', '캠페인수', '취급고', '매출(실청구)', '매입액', '대행수수료', '매출이익', '이익율(%)', '실발송(문자)', 'CTR(문자,%)', '1만건당 이익(원)']];
  rows.forEach(r => out.push([
    r.key, r.n, Math.round(r.gross), Math.round(r.amt), Math.round(r.buy), Math.round(r.fee), Math.round(r.prf),
    r.rate == null ? '' : +r.rate.toFixed(1),
    r.sent > 0 ? Math.round(r.sent) : '',
    r.ctr == null ? '' : +r.ctr.toFixed(2),
    r.per10k == null ? '' : Math.round(r.per10k),
  ]));
  const prodName = _perfMPProd ? (_perfMPProdTree(_perfMPCamps(true)).find(t => t.v === _perfMPProd)?.name || '') : '';
  _xlsxDownload(out, `매체수익성_${_todayStr()}${prodName ? '_' + prodName : ''}.xlsx`);
  toast(`✓ 엑셀 다운로드 (${rows.length}개 매체사)`, 'ok');
}

// ══════════════════════════════════════════
// 매체 추천/랭킹: 카테고리 선택 → 매체별 CTR·전환율·CPA·취급고 랭킹 + 최고 매체 뱃지
// ══════════════════════════════════════════
// 상품군 — 문자=문자 발송 상품(_mlyIsSend: DA·IPTV·CPA·CPS·퍼미션콜 제외), DA=DA·IPTV(노출=daImp), CPA(노출=c.actual)
const _PERF_MR_GROUPS = [
  { key: '문자', label: '문자', reach: '실발송', test: c => _mlyIsSend(c) },
  { key: 'DA',   label: 'DA·IPTV', reach: '노출', test: c => c.product === 'DA' || c.product === 'IPTV' },
  { key: 'CPA',  label: 'CPA', reach: '노출', test: c => c.product === 'CPA' },
];
function _perfMRGroupDef() { return _PERF_MR_GROUPS.find(g => g.key === _perfMRGroup) || _PERF_MR_GROUPS[0]; }
// 매체 추천 대상: 성과(발송·노출/클릭/전환) 중 하나라도 있는 캠페인 중 선택 상품군만 — CPA처럼 CTR 없는 건도 CPA 상품군에서 전환율·CPA로 랭킹
function _perfMRData() {
  const grp = _perfMRGroupDef();
  return _perfBaseData({ includeAll: true }).filter(c => {
    if (!grp.test(c)) return false;
    const m = _perfMetrics(c); return m.reach != null || m.clicks != null || m.conv != null;
  });
}

function renderPerfMediaRank() {
  const container = document.getElementById('perf-view-mrank');
  if (!container) return;
  const grp = _perfMRGroupDef();
  const grpBtns = _PERF_MR_GROUPS.map(g => {
    const on = g.key === grp.key;
    return `<button onclick="_perfMRGroup='${g.key}';renderPerfMediaRank()" style="padding:4px 14px;border-radius:20px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid ${on ? 'var(--accent)' : 'var(--border)'};background:${on ? 'var(--accent)' : 'transparent'};color:${on ? '#fff' : 'var(--text2)'};">${g.label}</button>`;
  }).join('');
  const grpBar = `<span style="font-size:12px;font-weight:600;">상품군</span><div style="display:flex;gap:6px;">${grpBtns}</div>`;
  const data = _perfMRData();
  if (!data.length) { container.innerHTML = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">${grpBar}</div><div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">${grp.label} 상품군에 성과 입력된 캠페인이 없습니다.</div>`; return; }
  const cats = [...new Set(data.map(c => _getCat(c)).filter(Boolean))].sort();
  const cat = _perfMRCat && cats.includes(_perfMRCat) ? _perfMRCat : '';
  const scope = cat ? data.filter(c => _getCat(c) === cat) : data;

  // 비율은 '분자·분모가 둘 다 입력된 캠페인끼리만' 계산 — 미입력을 0으로 섞으면 CTR·전환율은 낮게, CPA는 비싸게 왜곡됨
  const byMedia = {};
  scope.forEach(c => {
    const m = _perfMetrics(c);
    const med = c.media || '(미지정)';
    const g = byMedia[med] || (byMedia[med] = { media: med, n: 0, gross: 0, reach: 0, clicks: 0, conv: 0, ctrReach: 0, ctrClicks: 0, cvrReach: 0, cvrConv: 0, cpaGross: 0, cpaConv: 0 });
    const t = _campTurnover(c);
    g.n++;
    g.gross += t;
    if (m.reach  != null) g.reach  += m.reach;
    if (m.clicks != null) g.clicks += m.clicks;
    if (m.conv   != null) g.conv   += m.conv;
    if (m.reach > 0 && m.clicks != null) { g.ctrReach += m.reach; g.ctrClicks += m.clicks; }
    if (m.reach > 0 && m.conv   != null) { g.cvrReach += m.reach; g.cvrConv   += m.conv; }
    if (m.conv != null)                  { g.cpaGross += t;       g.cpaConv   += m.conv; }
  });
  let rows = Object.values(byMedia).map(g => ({
    ...g,
    ctr: g.ctrReach > 0 ? g.ctrClicks / g.ctrReach * 100 : null,
    cvr: g.cvrReach > 0 ? g.cvrConv / g.cvrReach * 100 : null,
    cpa: g.cpaConv  > 0 ? g.cpaGross / g.cpaConv : null,
  }));
  const bestOf = (key, min) => {
    const v = rows.filter(r => r[key] != null);
    if (!v.length) return null;
    return v.reduce((a, b) => ((min ? b[key] < a[key] : b[key] > a[key]) ? b : a)).media;
  };
  const bCtr = bestOf('ctr', false), bCvr = bestOf('cvr', false), bCpa = bestOf('cpa', true);

  const s = _perfMRSort;
  rows.sort((a, b) => {
    if (s.key === 'media') return s.dir * a.media.localeCompare(b.media, 'ko');
    const av = a[s.key], bv = b[s.key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    return s.dir * (av - bv);
  });

  const won = v => v == null ? '—' : v >= 1e8 ? (v / 1e8).toFixed(2).replace(/\.?0+$/, '') + '억' : v >= 1e4 ? Math.round(v / 1e4).toLocaleString() + '만' : Math.round(v).toLocaleString();
  const num = v => v == null ? _PF_ND : Math.round(v).toLocaleString();
  const pct = v => v == null ? _PF_ND : v.toFixed(2) + '%';
  const one = (media, best) => media === best ? '<span class="pf-best">1위</span>' : '';

  const catOptions = `<option value="">전체 카테고리</option>` + cats.map(c => `<option value="${_escHtml(c)}"${c === cat ? ' selected' : ''}>${_escHtml(c)}</option>`).join('');
  const COLS = [
    { key: 'media', label: '매체', l: true }, { key: 'n', label: '캠페인수' },
    { key: 'gross', label: '취급고' }, { key: 'reach', label: grp.reach },
    { key: 'clicks', label: '클릭' }, { key: 'ctr', label: 'CTR' },
    { key: 'conv', label: 'DB·전환' }, { key: 'cvr', label: '전환율' },
    { key: 'cpa', label: 'CPA' },
  ];
  _perfMRRowsShown = rows;
  const maxCtr = Math.max(0.01, ...rows.map(r => r.ctr || 0));
  const showRank = s.key !== 'media';   // 이름순일 땐 순위 번호가 의미 없어 숨김
  const body = rows.map((r, i) => `<tr class="pf-row" onclick="perfMRToggle(${i})">
    <td class="l"><span class="perf-mr-arrow" data-i="${i}" style="color:var(--text3);margin-right:4px;">▶</span>${showRank ? `<span class="pf-rank${i < 3 ? ' r' + (i + 1) : ''}">${i + 1}</span>` : ''}<span class="pf-name">${_escHtml(r.media)}</span></td>
    <td style="color:var(--text2);">${r.n}</td>
    <td style="color:var(--text2);">${won(r.gross)}</td>
    <td style="color:var(--text2);">${num(r.reach)}</td>
    <td>${num(r.clicks)}</td>
    <td>${r.ctr == null ? _PF_ND : _pfBar(r.ctr, maxCtr, one(r.media, bCtr) + '<b>' + pct(r.ctr) + '</b>')}</td>
    <td>${num(r.conv)}</td>
    <td>${one(r.media, bCvr)}<b>${pct(r.cvr)}</b></td>
    <td>${r.cpa == null ? _PF_ND : one(r.media, bCpa) + '<b>' + Math.round(r.cpa).toLocaleString() + '원</b>'}</td>
  </tr>
  <tr data-mr-detail="${i}" style="display:none;"><td colspan="9" style="padding:0 9px 6px 24px;background:var(--surface2);text-align:left;white-space:normal;"></td></tr>`).join('');

  // 위쪽 1위 카드 — 평균은 표와 같은 방식(두 값이 다 입력된 캠페인끼리 가중)
  const sum = k => rows.reduce((t, r) => t + r[k], 0);
  const avgCtr = sum('ctrReach') > 0 ? sum('ctrClicks') / sum('ctrReach') * 100 : null;
  const avgCvr = sum('cvrReach') > 0 ? sum('cvrConv') / sum('cvrReach') * 100 : null;
  const avgCpa = sum('cpaConv') > 0 ? sum('cpaGross') / sum('cpaConv') : null;
  const rowOf = m => rows.find(r => r.media === m);
  const card = (k, m, val, cmp) => `<div class="pf-bc"><span class="k">${k}</span><span class="m" title="${_escHtml(m || '')}">${m ? _escHtml(m) : '—'}</span><span class="v">${m ? val + (cmp ? ' · ' + cmp : '') : '비교할 데이터 없음'}</span></div>`;
  const times = (v, a) => a > 0 ? `평균 ${a.toFixed(2)}%의 ${(v / a).toFixed(1)}배` : '';
  const cards = `<div class="pf-bests">
    ${card('CTR 최고', bCtr, bCtr ? `<b>${rowOf(bCtr).ctr.toFixed(2)}%</b>` : '', bCtr && avgCtr ? times(rowOf(bCtr).ctr, avgCtr) : '')}
    ${card('전환율 최고', bCvr, bCvr ? `<b>${rowOf(bCvr).cvr.toFixed(2)}%</b>` : '', bCvr && avgCvr ? times(rowOf(bCvr).cvr, avgCvr) : '')}
    ${card('CPA 최저', bCpa, bCpa ? `<b>${Math.round(rowOf(bCpa).cpa).toLocaleString()}원</b>` : '', bCpa && avgCpa ? `평균 ${Math.round(avgCpa).toLocaleString()}원보다 ${Math.max(0, Math.round((1 - rowOf(bCpa).cpa / avgCpa) * 100))}% 저렴` : '')}
  </div>`;

  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
      ${grpBar}
      <span style="font-size:12px;font-weight:600;margin-left:8px;">카테고리</span>
      <select class="form-sel" style="width:170px;" onchange="_perfMRCat=this.value;renderPerfMediaRank()">${catOptions}</select>
    </div>
    ${cards}
    <div class="pf-tblwrap"><table class="pf-tbl"><thead><tr>${_pfTh(COLS, s, 'perfMRSort')}</tr></thead><tbody>${body}</tbody></table></div>
    <div class="pf-note" style="margin-top:10px;">
      CTR = 클릭÷${grp.reach} · 전환율 = DB·전환÷${grp.reach} · CPA = 취급고÷DB·전환 — 각 비율은 두 값이 모두 입력된 캠페인끼리만 계산(가중). 1위 표시는 선택한 상품군·카테고리 안에서만 비교. 헤더 클릭으로 정렬, 행을 누르면 캠페인 목록이 펼쳐집니다.
    </div>`;
}

function perfMRSort(key) {
  if (_perfMRSort.key === key) _perfMRSort.dir *= -1;
  else _perfMRSort = { key, dir: key === 'media' ? 1 : -1 };
  renderPerfMediaRank();
}

// 매체 행 클릭 → 그 매체(+선택 카테고리)의 캠페인 목록 지연 생성
function perfMRToggle(i) {
  const detail = document.querySelector(`#perf-view-mrank tr[data-mr-detail="${i}"]`);
  const arrow  = document.querySelector(`#perf-view-mrank .perf-mr-arrow[data-i="${i}"]`);
  if (!detail) return;
  const open = detail.style.display === 'none';
  detail.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
  if (open && detail.dataset.built !== '1') {
    const media = (_perfMRRowsShown[i] || {}).media;
    const cell = detail.querySelector('td');
    if (cell) cell.innerHTML = media ? _perfDrillBtn(`perfMRDrill(${i})`) + _perfMRDetail(media) : '';
    detail.dataset.built = '1';
  }
}

function _perfMRDetail(media) {
  const data = _perfMRData();
  const reachLbl = _perfMRGroupDef().reach;
  const cats = [...new Set(data.map(c => _getCat(c)).filter(Boolean))];
  const cat = _perfMRCat && cats.includes(_perfMRCat) ? _perfMRCat : '';
  const camps = data.filter(c => (c.media || '(미지정)') === media && (!cat || _getCat(c) === cat))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!camps.length) return '<div style="padding:8px;color:var(--text3);font-size:12px;">데이터 없음</div>';
  const num = v => v == null ? '<span style="color:var(--text3);">—</span>' : Math.round(v).toLocaleString();
  const pct = v => v == null ? '<span style="color:var(--text3);">—</span>' : v.toFixed(2) + '%';
  const td = 'padding:4px 8px;border-bottom:1px solid var(--border);';
  const rows = camps.map(c => {
    const idx = DATA.findIndex(d => d.id === c.id);
    const m = _perfMetrics(c);
    return `<tr style="cursor:pointer;" onclick="openCalPreview(${idx})" onmouseenter="this.style.background='var(--surface)'" onmouseleave="this.style.background=''">
      <td style="${td}color:var(--text2);white-space:nowrap;">${(c.date || '').slice(0, 10)}</td>
      <td style="${td}">${_escHtml(c.content || '—')}</td>
      <td style="${td}color:var(--text3);">${_escHtml(c.seller || c.adv || '—')}</td>
      <td style="${td}color:var(--text3);">${_escHtml(_getCat(c) || '—')}</td>
      <td style="${td}color:var(--text3);">${_escHtml(c.product || '—')}</td>
      <td style="${td}text-align:right;">${num(m.reach)}</td>
      <td style="${td}text-align:right;">${num(m.clicks)}</td>
      <td style="${td}text-align:right;font-weight:700;">${pct(m.ctr)}</td>
      <td style="${td}text-align:right;">${num(m.conv)}</td>
    </tr>`;
  }).join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-top:6px;"><thead><tr style="color:var(--text3);text-align:left;">
    <th style="padding:4px 8px;">발송일</th><th style="padding:4px 8px;">브랜드</th><th style="padding:4px 8px;">광고주</th><th style="padding:4px 8px;">카테고리</th><th style="padding:4px 8px;">상품</th>
    <th style="padding:4px 8px;text-align:right;">${reachLbl}</th><th style="padding:4px 8px;text-align:right;">클릭</th><th style="padding:4px 8px;text-align:right;">CTR</th><th style="padding:4px 8px;text-align:right;">DB·전환</th>
  </tr></thead><tbody>${rows}</tbody></table>`;
}

function perfProfitExcel() {
  const rows = _perfProfitRows().sort((a, b) => b.prf - a.prf);
  if (!rows.length) { toast('내보낼 데이터가 없습니다.', 'warn'); return; }
  const out = [['매출처', '캠페인수', '취급고', '매출(실청구)', '매출이익', '이익율(%)']];
  rows.forEach(r => out.push([r.adv, r.n, Math.round(r.gross), Math.round(r.amt), Math.round(r.prf), +r.rate.toFixed(1)]));
  _xlsxDownload(out, `광고주수익성_${_todayStr()}.xlsx`);
  toast(`✓ 엑셀 다운로드 (${rows.length}개 매출처)`, 'ok');
}

// 매출처 행 클릭 → 브랜드별 분해 + 월별 추이 지연 생성
function perfProfitToggle(i) {
  const detail = document.querySelector(`#perf-view-profit tr[data-profit-detail="${i}"]`);
  const arrow  = document.querySelector(`#perf-view-profit .perf-pf-arrow[data-i="${i}"]`);
  if (!detail) return;
  const open = detail.style.display === 'none';
  detail.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
  if (open && detail.dataset.built !== '1') {
    const adv = (_perfProfitRowsShown[i] || {}).adv;
    const cell = detail.querySelector('td');
    if (cell) cell.innerHTML = adv ? _perfDrillBtn(`perfProfitDrill(${i})`) + _perfProfitDetail(adv) : '';
    detail.dataset.built = '1';
  }
}

function _perfProfitDetail(adv) {
  const year = document.getElementById('perf-f-year')?.value || '';
  const checkedMonths = [...document.querySelectorAll('#perf-f-month-panel input[data-month]:checked')].map(b => b.dataset.month);
  const camps = DATA.filter(c => {
    if ((c.seller || c.adv || '(미지정)') !== adv) return false;
    if (c.status === '삭제' || !_stlPerfEntered(c)) return false;
    if (year && !(c.date || '').startsWith(year)) return false;
    if (checkedMonths.length && !checkedMonths.includes((c.date || '').slice(5, 7))) return false;
    if (!_perfProfitCatMediaOk(c)) return false;
    return true;
  });
  if (!camps.length) return '<div style="padding:8px;color:var(--text3);font-size:12px;">데이터 없음</div>';
  const won = v => v == null ? '—' : v >= 1e8 ? (v / 1e8).toFixed(2).replace(/\.?0+$/, '') + '억' : v >= 1e4 ? Math.round(v / 1e4).toLocaleString() + '만' : Math.round(v).toLocaleString();
  const rateCol = v => v >= 0 ? '#1f8a4c' : '#c0392b';
  const byBrand = {}, byMonth = {};
  camps.forEach(c => {
    const a = _stlAmt(c), has = _stlHas(c), amt = (a.amt ?? a.adc);
    const b = c.content || '(브랜드 없음)';
    const bg = byBrand[b] || (byBrand[b] = { b, n: 0, gross: 0, amt: 0, prf: 0 });
    bg.n++; bg.gross += has ? _campTurnover(c) : 0; bg.amt += amt; bg.prf += a.prf;
    const mm = (c.date || '').slice(0, 7) || '(기타)';
    const mg = byMonth[mm] || (byMonth[mm] = { mm, amt: 0, prf: 0 });
    mg.amt += amt; mg.prf += a.prf;
  });
  const brands = Object.values(byBrand).sort((x, y) => y.prf - x.prf);
  const months = Object.values(byMonth).sort((x, y) => x.mm.localeCompare(y.mm));
  const maxPrf = Math.max(1, ...months.map(m => Math.abs(m.prf)));
  const td = 'padding:4px 8px;border-bottom:1px solid var(--border);';
  const brandRows = brands.map(bg => {
    const rate = bg.amt > 0 ? bg.prf / bg.amt * 100 : 0;
    return `<tr><td style="${td}">${_escHtml(bg.b)}</td><td style="${td}text-align:right;color:var(--text2);">${bg.n}</td><td style="${td}text-align:right;">${won(bg.gross)}</td><td style="${td}text-align:right;">${won(bg.amt)}</td><td style="${td}text-align:right;font-weight:700;">${won(bg.prf)}</td><td style="${td}text-align:right;font-weight:700;color:${rateCol(rate)};">${rate.toFixed(1)}%</td></tr>`;
  }).join('');
  const monthRows = months.map(mg => {
    const rate = mg.amt > 0 ? mg.prf / mg.amt * 100 : 0;
    const w = Math.round(Math.abs(mg.prf) / maxPrf * 100);
    return `<tr><td style="${td}white-space:nowrap;color:var(--text2);">${mg.mm}</td><td style="${td}text-align:right;">${won(mg.amt)}</td><td style="${td}text-align:right;font-weight:700;">${won(mg.prf)}</td><td style="${td}"><div style="display:flex;align-items:center;gap:6px;"><div style="flex:1;max-width:110px;height:6px;background:var(--border);border-radius:3px;overflow:hidden;"><div style="width:${w}%;height:100%;background:${rateCol(mg.prf)};"></div></div><span style="color:${rateCol(rate)};font-weight:700;min-width:40px;text-align:right;">${rate.toFixed(1)}%</span></div></td></tr>`;
  }).join('');
  return `<div style="display:flex;gap:36px;flex-wrap:wrap;padding:8px 0 6px;">
    <div style="flex:1;min-width:330px;">
      <div style="font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:5px;">브랜드별</div>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;"><thead><tr style="color:var(--text3);text-align:left;">
        <th style="padding:4px 8px;">브랜드</th><th style="padding:4px 8px;text-align:right;">캠페인</th><th style="padding:4px 8px;text-align:right;">취급고</th><th style="padding:4px 8px;text-align:right;">매출</th><th style="padding:4px 8px;text-align:right;">매출이익</th><th style="padding:4px 8px;text-align:right;">이익율</th>
      </tr></thead><tbody>${brandRows}</tbody></table>
    </div>
    <div style="flex:1;min-width:300px;border-left:1px solid var(--border);padding-left:28px;">
      <div style="font-size:11.5px;font-weight:700;color:var(--text2);margin-bottom:5px;">월별 추이</div>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;"><thead><tr style="color:var(--text3);text-align:left;">
        <th style="padding:4px 8px;">월</th><th style="padding:4px 8px;text-align:right;">매출</th><th style="padding:4px 8px;text-align:right;">매출이익</th><th style="padding:4px 8px;">이익율</th>
      </tr></thead><tbody>${monthRows}</tbody></table>
    </div>
  </div>`;
}

function renderPerfMatrix() {
  _perfSelectedKey = '';
  const container = document.getElementById('perf-view-matrix');
  if (!container) return;
  const dataAll = _perfBaseData({ includeAll: true }).filter(c => c.ctr != null && c.ctr !== '');
  if (!dataAll.length) {
    container.innerHTML = '<div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">해당 조건의 CTR 데이터가 없습니다.</div>';
    return;
  }

  const isAdv  = _perfMatrixSub === 'adv';
  // 색/범례는 전체 데이터 기준(필터해도 모든 카테고리 토글·광고주 색 유지)
  const { advPrimaryCat, catColorMap } = isAdv ? _buildAdvCatColors(dataAll) : { advPrimaryCat: {}, catColorMap: {} };
  const allCats = isAdv ? Object.keys(catColorMap) : [...new Set(dataAll.map(c => _getCat(c)).filter(Boolean))].sort();
  const legendColorMap = isAdv ? catColorMap : Object.fromEntries(allCats.map(cat => [cat, _categoryColor(cat)]));
  // 카테고리 토글은 '캠페인 단위'로 적용 — 선택 카테고리의 캠페인만 집계(전체볼 때와 동일한 셀 구조, 카테고리만 한정).
  // 광고주별 뷰에서 대표 카테고리로 광고주를 통째로 숨기지 않고, 각 셀에서 해당 카테고리 캠페인만 본다.
  const data = _perfMatrixCatSel ? dataAll.filter(c => _perfMatrixCatSel.has(_getCat(c))) : dataAll;
  const medias = [...new Set(data.map(c => c.media).filter(Boolean))].sort();
  const cols = isAdv
    ? [...new Set(data.map(c => c.seller || c.adv).filter(Boolean))].sort()
    : [...new Set(data.map(c => _getCat(c)).filter(Boolean))].sort();

  const agg = {};
  for (const c of data) {
    const med = c.media;
    const col = isAdv ? (c.seller || c.adv) : _getCat(c);
    if (!med || !col) continue;
    const key = med + '||' + col;
    if (!agg[key]) agg[key] = { ctrSum: 0, count: 0, clicks: 0, actual: 0 };
    agg[key].ctrSum  += parseFloat(c.ctr)    || 0;
    agg[key].count++;
    agg[key].clicks  += parseFloat(c.clicks) || 0;
    agg[key].actual  += parseFloat(c.actual) || 0;
  }

  const maxCtr = Math.max(0.01, ...Object.values(agg).map(v => v.count ? v.ctrSum / v.count : 0));
  const thS    = 'padding:9px 14px;font-size:12px;font-weight:600;color:var(--text2);background:var(--surface2);border:1px solid var(--border);white-space:nowrap;';
  const thCorner = thS + 'position:sticky;top:0;left:0;z-index:3;';
  const thHead   = thS + 'position:sticky;top:0;z-index:2;';
  const thFirst  = thS + 'position:sticky;left:0;z-index:1;font-weight:600;color:var(--text1);';
  const thAvgS   = 'padding:6px 14px;font-size:11px;font-weight:700;background:var(--accent-light);border:1px solid var(--border);white-space:nowrap;';

  // 열별 가중 평균
  const colAvg = {};
  for (const col of cols) {
    let s = 0, n = 0;
    for (const med of medias) { const cell = agg[med + '||' + col]; if (cell?.count) { s += cell.ctrSum; n += cell.count; } }
    colAvg[col] = n ? s / n : null;
  }

  const catFilter = document.getElementById('perf-f-cat')?.value || '';

  // 카테고리 범례 → 토글 필터(광고주별): 전체 선택이 기본, 첫 클릭=그것만, 이후 다중 토글
  const _catSel = c => _perfMatrixCatSel == null || _perfMatrixCatSel.has(c);
  const _jsStr  = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const legendHtml = Object.keys(legendColorMap).length
    ? `<div style="display:flex;flex-wrap:wrap;gap:6px 8px;margin-bottom:10px;align-items:center;">`
      + `<span style="font-size:11px;color:var(--text3);margin-right:2px;">카테고리</span>`
      + Object.entries(legendColorMap).map(([cat, color]) => {
          const on = _catSel(cat);
          return `<button type="button" onclick="perfMatrixCatToggle('${_jsStr(cat)}')" title="클릭: 이 카테고리만 · 다시 클릭: 다중 선택/해제"
            style="display:flex;align-items:center;gap:4px;font-size:11px;cursor:pointer;border:1px solid ${on ? color : 'var(--border)'};background:${on ? color + '22' : 'transparent'};color:${on ? 'var(--text1)' : 'var(--text3)'};border-radius:20px;padding:3px 10px;opacity:${on ? '1' : '.5'};">`
            + `<span style="width:9px;height:9px;border-radius:2px;background:${color};display:inline-block;"></span>${_escHtml(cat)}</button>`;
        }).join('')
      + (_perfMatrixCatSel ? `<button type="button" onclick="perfMatrixCatToggle('__ALL__')" style="font-size:11px;cursor:pointer;border:none;background:none;color:var(--accent);text-decoration:underline;padding:3px 6px;">전체 보기</button>` : '')
      + ((isAdv && !catFilter) ? `<span style="font-size:11px;color:var(--text3);margin-left:6px;">💡 카테고리를 선택하면 해당 카테고리 광고주만 표시됩니다.</span>` : '')
      + `</div>`
    : '';

  const _cells = Object.entries(agg).filter(([, v]) => v.count).map(([k, v]) => ({ label: k.replace('||', ' × '), avg: v.ctrSum / v.count, count: v.count }));
  container.style.overflowX = '';
  let html = `${_pfMatrixTiles(data, _cells, '칸')}${legendHtml}<div style="display:flex;gap:16px;align-items:flex-start;">
    <div style="min-width:0;overflow:auto;max-height:70vh;">
      <table style="border-collapse:collapse;font-size:12px;width:max-content;">
        <thead>
        <tr>
          <th style="${thCorner}text-align:left;min-width:120px;">매체</th>
          ${cols.map(col => {
            const color = isAdv && advPrimaryCat[col] ? catColorMap[advPrimaryCat[col]] : null;
            const bg = color ? `background:${color}28;` : '';
            return `<th style="${thHead}${bg}text-align:center;min-width:90px;">${_escHtml(col)}</th>`;
          }).join('')}
        </tr>
        <tr>
          <th style="${thAvgS}position:sticky;left:0;z-index:1;text-align:left;color:var(--text3);">전체 평균</th>
          ${cols.map(col => {
            const avg = colAvg[col];
            return `<th style="${thAvgS}text-align:center;color:var(--primary);">${avg != null ? avg.toFixed(2) + '%' : '—'}</th>`;
          }).join('')}
        </tr>
        </thead><tbody>`;

  // 매체 구분별 묶음(2026-11-25 요청 T4): 카드사·통신사·버티컬·멤버십(매체사 관리 '구분'), 묶음마다 평균 줄,
  // 묶음 안에서는 그 매체 전체 평균 CTR 높은 순. 평균은 이 표의 다른 값과 같은 '캠페인 CTR 단순 평균'.
  const _mcatOf = med => (MEDIA_DATA.find(m => m.company === med)?.category) || '미분류';
  const _GROUP_ORDER = ['카드사', '통신사', '버티컬', '멤버십'];
  const _medAvg = med => { let s = 0, n = 0; for (const col of cols) { const c = agg[med + '||' + col]; if (c?.count) { s += c.ctrSum; n += c.count; } } return n ? s / n : -1; };
  const _groups = {};
  medias.forEach(med => (_groups[_mcatOf(med)] = _groups[_mcatOf(med)] || []).push(med));
  const _gKeys = Object.keys(_groups).sort((x, y) => { const ix = _GROUP_ORDER.indexOf(x), iy = _GROUP_ORDER.indexOf(y); return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || x.localeCompare(y, 'ko'); });
  const _thGrp = thS + 'position:sticky;left:0;z-index:1;font-weight:700;color:var(--text);background:var(--accent-light);cursor:pointer;';
  const _grpSep = 'border-top:2px solid var(--border2);'; // 묶음 사이 구분선
  for (const gk of _gKeys) {
    const gMeds = _groups[gk].sort((x, y) => _medAvg(y) - _medAvg(x) || x.localeCompare(y, 'ko'));
    const closed = _perfMatrixGrpClosed.has(gk);
    // 묶음 평균 줄 — 열(카테고리/광고주)마다 묶음 안 매체들의 캠페인 CTR 단순 평균
    html += `<tr class="pm-grp"><td style="${_thGrp}${_grpSep}" onclick="perfMatrixGrpToggle(${_jsAttr((gk))})" title="눌러서 접기/펼치기"><span style="color:var(--text3);font-size:10px;margin-right:5px;">${closed ? '▶' : '▼'}</span>${_escHtml(gk)} <span style="font-weight:500;color:var(--text3);">${gMeds.length}곳 · 평균</span></td>`;
    for (const col of cols) {
      let gs = 0, gn = 0;
      for (const med of gMeds) { const c = agg[med + '||' + col]; if (c?.count) { gs += c.ctrSum; gn += c.count; } }
      html += `<td style="padding:7px 14px;text-align:center;border:1px solid var(--border);${_grpSep}background:var(--accent-light);font-size:11.5px;font-weight:700;color:var(--accent);" title="${_escHtml(gk)} 평균 · 캠페인 ${gn}건">${gn ? (gs / gn).toFixed(2) + '%' : '—'}</td>`;
    }
    html += '</tr>';
    if (closed) continue;
    for (const med of gMeds) {
    const _ma = _medAvg(med);
    html += `<tr><td style="${thFirst}padding-left:24px;">${_escHtml(med)}${_ma >= 0 ? ` <span style="font-weight:500;font-size:11px;color:var(--text3);">${_ma.toFixed(2)}%</span>` : ''}</td>`;
    for (const col of cols) {
      const cell = agg[med + '||' + col];
      if (!cell || !cell.count) {
        html += `<td style="padding:9px 14px;text-align:center;border:1px solid var(--border);color:var(--text3);">—</td>`;
      } else {
        const avg = cell.ctrSum / cell.count;
        const heat = _pfHeat(avg, maxCtr);
        const dataAttr = isAdv
          ? `data-adv="${_escHtml(col)}" data-med="${_escHtml(med)}"`
          : `data-cat="${_escHtml(col)}" data-med="${_escHtml(med)}"`;
        html += `<td style="padding:9px 14px;text-align:center;border:1px solid var(--border);${heat}font-weight:700;cursor:pointer;"
          ${dataAttr}
          data-ctr="${avg.toFixed(2)}" data-count="${cell.count}"
          data-clicks="${Math.round(cell.clicks)}" data-actual="${Math.round(cell.actual)}"
          onmouseenter="perfShowTooltip(event,this)" onmouseleave="perfHideTooltip()"
          onclick="perfSelectCell(this)">${avg.toFixed(2)}%</td>`;
      }
    }
    html += '</tr>';
    }
  }
  html += `</tbody></table>
    </div>
    <div id="perf-cell-panel" style="display:none;width:500px;flex-shrink:0;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);padding:16px;box-shadow:var(--shadow);position:sticky;top:24px;align-self:flex-start;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span id="perf-cell-title" style="font-weight:700;font-size:13px;color:var(--text1);"></span>
        <button onclick="perfCloseCellPanel()" style="background:none;border:none;cursor:pointer;font-size:16px;color:var(--text3);line-height:1;">✕</button>
      </div>
      <div id="perf-cell-summary" style="font-size:12px;color:var(--text2);margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border);"></div>
      <div id="perf-cell-list" style="overflow-y:auto;max-height:420px;display:flex;flex-direction:column;gap:8px;"></div>
    </div>
  </div>`;
  container.innerHTML = html;
}

function perfMatrixGrpToggle(g) {
  if (_perfMatrixGrpClosed.has(g)) _perfMatrixGrpClosed.delete(g); else _perfMatrixGrpClosed.add(g);
  renderPerfMatrix();
}

function perfShowTooltip(e, el) {
  const tip = document.getElementById('perf-tooltip');
  if (!tip) return;
  const MONTH_LABEL = { '01':'1월','02':'2월','03':'3월','04':'4월','05':'5월','06':'6월',
                        '07':'7월','08':'8월','09':'9월','10':'10월','11':'11월','12':'12월' };
  const tipLabel = el.dataset.med && el.dataset.adv  ? `${el.dataset.med} × ${el.dataset.adv}`
                 : el.dataset.med                    ? `${el.dataset.med} × ${el.dataset.cat}`
                 : el.dataset.hour && el.dataset.adv ? `${el.dataset.hour}시 × ${el.dataset.adv}`
                 : el.dataset.hour                   ? `${el.dataset.hour}시 × ${el.dataset.cat}`
                 : `${MONTH_LABEL[el.dataset.month] || el.dataset.month} × ${el.dataset.cat}`;
  tip.innerHTML = `
    <div style="font-weight:700;margin-bottom:5px;">${_escHtml(tipLabel)}</div>
    <div style="color:var(--text2);">평균 CTR &nbsp;<b style="color:var(--text1);">${el.dataset.ctr}%</b></div>
    <div style="color:var(--text2);">총 클릭수 &nbsp;<b style="color:var(--text1);">${parseInt(el.dataset.clicks).toLocaleString()}</b></div>
    <div style="color:var(--text2);">실발송수량 &nbsp;<b style="color:var(--text1);">${parseInt(el.dataset.actual).toLocaleString()}</b></div>
    <div style="color:var(--text2);">캠페인 &nbsp;<b style="color:var(--text1);">${el.dataset.count}건</b></div>
    <div style="margin-top:6px;padding-top:5px;border-top:1px solid var(--border);color:var(--accent);font-size:11px;">👆 클릭하면 상세 캠페인을 볼 수 있어요</div>`;
  tip.style.display = 'block';
  tip.style.left = (e.clientX + 14) + 'px';
  tip.style.top  = (e.clientY - 10) + 'px';
}

function perfHideTooltip() {
  const tip = document.getElementById('perf-tooltip');
  if (tip) tip.style.display = 'none';
}

function perfSelectCell(td) {
  const med  = td.dataset.med;
  const isAdv = !!td.dataset.adv;
  const col  = isAdv ? td.dataset.adv : td.dataset.cat;
  const key  = med + '||' + col;

  if (_perfSelectedKey === key) { perfCloseCellPanel(); return; }
  _perfSelectedKey = key;

  document.querySelectorAll('#perf-view-matrix td[data-med]').forEach(el => el.style.outline = '');
  td.style.outline = '2px solid var(--accent)';

  const camps = _perfBaseData({ includeAll: true }).filter(c => {
    if (c.media !== med || c.ctr == null || c.ctr === '') return false;
    if (_perfMatrixCatSel && !_perfMatrixCatSel.has(_getCat(c))) return false; // 카테고리 토글 반영(광고주별 셀도 선택 카테고리만)
    return isAdv ? (c.seller || c.adv) === col : _getCat(c) === col;
  });
  camps.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const avgCtr     = camps.reduce((s, c) => s + (parseFloat(c.ctr)    || 0), 0) / camps.length;
  const totalClicks = camps.reduce((s, c) => s + (parseFloat(c.clicks) || 0), 0);
  const totalActual = camps.reduce((s, c) => s + (parseFloat(c.actual) || 0), 0);

  document.getElementById('perf-cell-title').textContent = `${med} × ${col}`;
  // 드릴다운: 이 셀 조건(매체 + 카테고리 또는 광고주)으로 캠페인목록 열기
  _perfCellDrillF = isAdv ? { media: med, adv: col, cat: document.getElementById('perf-f-cat')?.value || '' } : { media: med, cat: col };
  document.getElementById('perf-cell-summary').innerHTML =
    `캠페인 <b>${camps.length}건</b> &nbsp;·&nbsp; 평균 CTR <b>${avgCtr.toFixed(2)}%</b><br>` +
    `총 클릭 <b>${Math.round(totalClicks).toLocaleString()}</b> &nbsp;·&nbsp; 총 발송 <b>${Math.round(totalActual).toLocaleString()}</b>` +
    _perfDrillBtn('perfCellDrill()');

  const listEl = document.getElementById('perf-cell-list');
  const thL = 'font-size:11px;color:var(--text3);font-weight:500;padding:4px 6px;text-align:left;border-bottom:1px solid var(--border);white-space:nowrap;';
  const tdL = 'font-size:12px;padding:6px 6px;border-bottom:1px solid var(--border);cursor:pointer;';
  const rows = camps.map(c => {
    const idx    = DATA.findIndex(d => d.id === c.id);
    const date   = (c.date || '').slice(0, 10).replace(/-/g, '/') || '—';
    const ctr    = c.ctr    != null ? parseFloat(c.ctr).toFixed(2) + '%' : '—';
    const clicks = c.clicks != null ? Math.round(c.clicks).toLocaleString() : '—';
    return `<tr onclick="openCalPreview(${idx})" onmouseenter="this.style.background='var(--surface2)'" onmouseleave="this.style.background=''">
      <td style="${tdL}color:var(--text2);white-space:nowrap;">${date}</td>
      <td style="${tdL}">${_escHtml(c.content || '—')}</td>
      <td style="${tdL}color:var(--text2);">${_escHtml(c.product || '—')}</td>
      <td style="${tdL}text-align:right;font-weight:700;">${ctr}</td>
      <td style="${tdL}text-align:right;color:var(--text2);">${clicks}</td>
    </tr>`;
  }).join('');
  listEl.innerHTML = `<table style="width:100%;border-collapse:collapse;">
    <thead><tr>
      <th style="${thL}">집행일</th><th style="${thL}">브랜드</th><th style="${thL}">상품</th>
      <th style="${thL}text-align:right;">CTR</th><th style="${thL}text-align:right;">클릭</th>
    </tr></thead><tbody>${rows}</tbody></table>`;

  document.getElementById('perf-cell-panel').style.display = '';
}

function perfCloseCellPanel() {
  _perfSelectedKey = '';
  document.querySelectorAll('#perf-view-matrix td[data-med]').forEach(el => el.style.outline = '');
  const panel = document.getElementById('perf-cell-panel');
  if (panel) panel.style.display = 'none';
}

function perfTimeSubSwitch(sub) {
  _usageLogAction('perfTimeSub_' + sub);
  _perfTimeSub = sub;
  const catBtn = document.getElementById('perf-tsub-cat');
  const advBtn = document.getElementById('perf-tsub-adv');
  if (catBtn) {
    catBtn.style.background  = sub === 'cat' ? 'var(--accent)' : 'transparent';
    catBtn.style.color       = sub === 'cat' ? '#fff'          : 'var(--text2)';
    catBtn.style.borderColor = sub === 'cat' ? 'var(--accent)' : 'var(--border)';
  }
  if (advBtn) {
    advBtn.style.background  = sub === 'adv' ? 'var(--accent)' : 'transparent';
    advBtn.style.color       = sub === 'adv' ? '#fff'          : 'var(--text2)';
    advBtn.style.borderColor = sub === 'adv' ? 'var(--accent)' : 'var(--border)';
  }
  renderPerfTimeMatrix();
}

function renderPerfTimeMatrix() {
  _perfSelectedKey = '';
  const container = document.getElementById('perf-view-time');
  if (!container) return;
  const data = _perfBaseData().filter(c => c.ctr != null && c.ctr !== '' && (c.date || '').includes(' '));
  if (!data.length) {
    container.innerHTML = '<div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">발송 시각이 있는 CTR 데이터가 없습니다.</div>';
    return;
  }

  const isAdv  = _perfTimeSub === 'adv';
  const hours  = [...new Set(data.map(c => (c.date || '').split(' ')[1]?.slice(0, 2)).filter(Boolean))].sort();
  const cols   = isAdv
    ? [...new Set(data.map(c => c.seller || c.adv).filter(Boolean))].sort()
    : [...new Set(data.map(c => _getCat(c)).filter(Boolean))].sort();

  const agg = {};
  for (const c of data) {
    const hour = (c.date || '').split(' ')[1]?.slice(0, 2);
    const col  = isAdv ? (c.seller || c.adv) : _getCat(c);
    if (!hour || !col) continue;
    const key = hour + '||' + col;
    if (!agg[key]) agg[key] = { ctrSum: 0, count: 0, clicks: 0, actual: 0 };
    agg[key].ctrSum  += parseFloat(c.ctr)    || 0;
    agg[key].count++;
    agg[key].clicks  += parseFloat(c.clicks) || 0;
    agg[key].actual  += parseFloat(c.actual) || 0;
  }

  const maxCtr   = Math.max(0.01, ...Object.values(agg).map(v => v.count ? v.ctrSum / v.count : 0));
  const thS      = 'padding:9px 14px;font-size:12px;font-weight:600;color:var(--text2);background:var(--surface2);border:1px solid var(--border);white-space:nowrap;';
  const thCorner = thS + 'position:sticky;top:0;left:0;z-index:3;';
  const thHead   = thS + 'position:sticky;top:0;z-index:2;';
  const thFirst  = thS + 'position:sticky;left:0;z-index:1;font-weight:600;color:var(--text1);';
  const thAvgS   = 'padding:6px 14px;font-size:11px;font-weight:700;background:var(--accent-light);border:1px solid var(--border);white-space:nowrap;';

  // 열별 가중 평균
  const colAvg = {};
  for (const col of cols) {
    let s = 0, n = 0;
    for (const hour of hours) { const cell = agg[hour + '||' + col]; if (cell?.count) { s += cell.ctrSum; n += cell.count; } }
    colAvg[col] = n ? s / n : null;
  }

  const catFilter = document.getElementById('perf-f-cat')?.value || '';
  const hint = isAdv && !catFilter
    ? `<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">💡 카테고리를 선택하면 해당 카테고리 광고주만 표시됩니다.</div>`
    : '';

  const { advPrimaryCat, catColorMap } = isAdv ? _buildAdvCatColors(data) : { advPrimaryCat: {}, catColorMap: {} };

  const legendHtml = isAdv && Object.keys(catColorMap).length
    ? `<div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-bottom:10px;">` +
      Object.entries(catColorMap).map(([cat, color]) =>
        `<span style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);">` +
        `<span style="width:10px;height:10px;border-radius:2px;background:${color};display:inline-block;"></span>${_escHtml(cat)}</span>`
      ).join('') + `</div>`
    : '';

  container.style.overflowX = '';
  const _cells = Object.entries(agg).filter(([, v]) => v.count).map(([k, v]) => ({ label: k.replace('||', '시 × '), avg: v.ctrSum / v.count, count: v.count }));
  let html = `${_pfMatrixTiles(data, _cells, '칸')}${hint}${legendHtml}<div style="display:flex;gap:16px;align-items:flex-start;">
    <div style="min-width:0;overflow:auto;max-height:70vh;">
      <table style="border-collapse:collapse;font-size:12px;width:max-content;">
        <thead>
        <tr>
          <th style="${thCorner}text-align:left;min-width:80px;">시간대</th>
          ${cols.map(col => {
            const color = isAdv && advPrimaryCat[col] ? catColorMap[advPrimaryCat[col]] : null;
            const bg = color ? `background:${color}28;` : '';
            return `<th style="${thHead}${bg}text-align:center;min-width:90px;">${_escHtml(col)}</th>`;
          }).join('')}
        </tr>
        <tr>
          <th style="${thAvgS}position:sticky;left:0;z-index:1;text-align:left;color:var(--text3);">전체 평균</th>
          ${cols.map(col => {
            const avg = colAvg[col];
            return `<th style="${thAvgS}text-align:center;color:var(--primary);">${avg != null ? avg.toFixed(2) + '%' : '—'}</th>`;
          }).join('')}
        </tr>
        </thead><tbody>`;

  for (const hour of hours) {
    html += `<tr><td style="${thFirst}">${hour}시</td>`;
    for (const col of cols) {
      const cell = agg[hour + '||' + col];
      if (!cell || !cell.count) {
        html += `<td style="padding:9px 14px;text-align:center;border:1px solid var(--border);color:var(--text3);">—</td>`;
      } else {
        const avg = cell.ctrSum / cell.count;
        const heat = _pfHeat(avg, maxCtr);
        const dataAttr = isAdv
          ? `data-hour="${hour}" data-adv="${_escHtml(col)}"`
          : `data-hour="${hour}" data-cat="${_escHtml(col)}"`;
        html += `<td style="padding:9px 14px;text-align:center;border:1px solid var(--border);${heat}font-weight:700;cursor:pointer;"
          ${dataAttr}
          data-ctr="${avg.toFixed(2)}" data-count="${cell.count}"
          data-clicks="${Math.round(cell.clicks)}" data-actual="${Math.round(cell.actual)}"
          onmouseenter="perfShowTooltip(event,this)" onmouseleave="perfHideTooltip()"
          onclick="perfSelectTimeCell(this)">${avg.toFixed(2)}%</td>`;
      }
    }
    html += '</tr>';
  }
  html += `</tbody></table>
    </div>
    <div id="perf-time-panel" style="display:none;width:500px;flex-shrink:0;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);padding:16px;box-shadow:var(--shadow);position:sticky;top:24px;align-self:flex-start;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span id="perf-time-title" style="font-weight:700;font-size:13px;color:var(--text1);"></span>
        <button onclick="perfCloseTimePanel()" style="background:none;border:none;cursor:pointer;font-size:16px;color:var(--text3);line-height:1;">✕</button>
      </div>
      <div id="perf-time-summary" style="font-size:12px;color:var(--text2);margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border);"></div>
      <div id="perf-time-list" style="overflow-y:auto;max-height:420px;"></div>
    </div>
  </div>`;
  container.innerHTML = _PERF_EXC_NOTE + html;
}

function perfSelectTimeCell(td) {
  const hour  = td.dataset.hour;
  const isAdv = !!td.dataset.adv;
  const col   = isAdv ? td.dataset.adv : td.dataset.cat;
  const key   = hour + '||' + col;
  if (_perfSelectedKey === key) { perfCloseTimePanel(); return; }
  _perfSelectedKey = key;

  document.querySelectorAll('#perf-view-time td[data-hour]').forEach(el => el.style.outline = '');
  td.style.outline = '2px solid var(--accent)';

  const camps = _perfBaseData().filter(c => {
    if ((c.date || '').split(' ')[1]?.slice(0, 2) !== hour) return false;
    if (c.ctr == null || c.ctr === '') return false;
    return isAdv ? (c.seller || c.adv) === col : _getCat(c) === col;
  });
  camps.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const avgCtr      = camps.reduce((s, c) => s + (parseFloat(c.ctr)    || 0), 0) / camps.length;
  const totalClicks = camps.reduce((s, c) => s + (parseFloat(c.clicks) || 0), 0);
  const totalActual = camps.reduce((s, c) => s + (parseFloat(c.actual) || 0), 0);

  document.getElementById('perf-time-title').textContent = `${hour}시 발송 × ${col}`;
  document.getElementById('perf-time-summary').innerHTML =
    `캠페인 <b>${camps.length}건</b> &nbsp;·&nbsp; 평균 CTR <b>${avgCtr.toFixed(2)}%</b><br>` +
    `총 클릭 <b>${Math.round(totalClicks).toLocaleString()}</b> &nbsp;·&nbsp; 총 발송 <b>${Math.round(totalActual).toLocaleString()}</b>`;

  const thL = 'font-size:11px;color:var(--text3);font-weight:500;padding:4px 6px;text-align:left;border-bottom:1px solid var(--border);white-space:nowrap;';
  const tdL = 'font-size:12px;padding:6px 6px;border-bottom:1px solid var(--border);cursor:pointer;';
  const rows = camps.map(c => {
    const idx    = DATA.findIndex(d => d.id === c.id);
    const date   = (c.date || '').slice(0, 10).replace(/-/g, '/') || '—';
    const ctr    = parseFloat(c.ctr).toFixed(2) + '%';
    const clicks = c.clicks != null ? Math.round(c.clicks).toLocaleString() : '—';
    return `<tr onclick="openCalPreview(${idx})" onmouseenter="this.style.background='var(--surface2)'" onmouseleave="this.style.background=''">
      <td style="${tdL}color:var(--text2);white-space:nowrap;">${date}</td>
      <td style="${tdL}">${_escHtml(c.content || '—')}</td>
      <td style="${tdL}color:var(--text2);">${_escHtml(c.media || '—')}</td>
      <td style="${tdL}color:var(--text2);">${_escHtml(c.product || '—')}</td>
      <td style="${tdL}text-align:right;font-weight:700;">${ctr}</td>
      <td style="${tdL}text-align:right;color:var(--text2);">${clicks}</td>
    </tr>`;
  }).join('');
  document.getElementById('perf-time-list').innerHTML = `<table style="width:100%;border-collapse:collapse;">
    <thead><tr>
      <th style="${thL}">발송일</th><th style="${thL}">브랜드</th><th style="${thL}">매체</th><th style="${thL}">상품</th>
      <th style="${thL}text-align:right;">CTR</th><th style="${thL}text-align:right;">클릭</th>
    </tr></thead><tbody>${rows}</tbody></table>`;

  document.getElementById('perf-time-panel').style.display = '';
}

function perfCloseTimePanel() {
  _perfSelectedKey = '';
  document.querySelectorAll('#perf-view-time td[data-hour]').forEach(el => el.style.outline = '');
  const panel = document.getElementById('perf-time-panel');
  if (panel) panel.style.display = 'none';
}

function renderPerfMonthMatrix() {
  _perfSelectedKey = '';
  const container = document.getElementById('perf-view-month');
  if (!container) return;
  const data = _perfBaseData({ includeAll: true }).filter(c => c.ctr != null && c.ctr !== '');
  if (!data.length) {
    container.innerHTML = '<div style="padding:48px;text-align:center;color:var(--text3);font-size:13px;">CTR 데이터가 없습니다.</div>';
    return;
  }

  const MONTH_LABEL = {'01':'1월','02':'2월','03':'3월','04':'4월','05':'5월','06':'6월',
                       '07':'7월','08':'8월','09':'9월','10':'10월','11':'11월','12':'12월'};
  const cats   = [...new Set(data.map(c => _getCat(c)).filter(Boolean))].sort();
  const months = ['01','02','03','04','05','06','07','08','09','10','11','12'];

  const agg = {};
  for (const c of data) {
    const cat   = _getCat(c);
    const month = (c.date || '').slice(5, 7);
    if (!cat || !month) continue;
    if (!agg[month]) agg[month] = {};
    if (!agg[month][cat]) agg[month][cat] = { ctrSum: 0, count: 0, clicks: 0, actual: 0 };
    agg[month][cat].ctrSum  += parseFloat(c.ctr)    || 0;
    agg[month][cat].count++;
    agg[month][cat].clicks  += parseFloat(c.clicks) || 0;
    agg[month][cat].actual  += parseFloat(c.actual) || 0;
  }

  let maxCtr = 0.01;
  for (const m of months) for (const cat of cats) {
    const cell = agg[m]?.[cat];
    if (cell?.count) maxCtr = Math.max(maxCtr, cell.ctrSum / cell.count);
  }
  const yMax = Math.ceil(maxCtr * 1.1 / 0.5) * 0.5;

  const W = 680, H = 400;
  const PAD = { top: 20, right: 24, bottom: 40, left: 52 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top  - PAD.bottom;
  const xPos = i => PAD.left + (months.length > 1 ? i / (months.length - 1) : 0.5) * cW;

  // 0~10% 구간을 차트 높이의 75%로, 10%~ 는 나머지 25%로 압축하는 piecewise 스케일
  const BREAK = 10, BFRAC = 0.75;
  const displayMax = Math.max(yMax, 12); // 항상 10% 위 압축 구간이 보이도록 최소 12% 확보
  const yPos = v => {
    if (v <= BREAK) return PAD.top + cH * (1 - BFRAC) + (1 - v / BREAK) * cH * BFRAC;
    return PAD.top + (1 - (v - BREAK) / (displayMax - BREAK)) * cH * (1 - BFRAC);
  };
  const yTickVals = [0, 2, 4, 6, 8, 10, parseFloat(displayMax.toFixed(1))].filter((v, i, a) => a.indexOf(v) === i);

  const COLORS = ['#6366f1','#f59e0b','#10b981','#ef4444','#3b82f6','#ec4899','#8b5cf6','#14b8a6','#f97316','#06b6d4'];

  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:52%;height:400px;display:block;">`;

  // Y-axis grid + labels
  for (const v of yTickVals) {
    const y = yPos(v);
    svg += `<line x1="${PAD.left}" y1="${y.toFixed(1)}" x2="${W - PAD.right}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1"/>`;
    svg += `<text x="${PAD.left - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--text3)" font-family="inherit">${v.toFixed(1)}%</text>`;
  }

  // X-axis labels
  months.forEach((m, i) => {
    svg += `<text x="${xPos(i).toFixed(1)}" y="${H - PAD.bottom + 15}" text-anchor="middle" font-size="11" fill="var(--text2)" font-family="inherit">${MONTH_LABEL[m] || m}</text>`;
  });

  // Lines + dots per category
  cats.forEach((cat, ci) => {
    const color = COLORS[ci % COLORS.length];
    const pts = months.map((m, i) => {
      const cell = agg[m]?.[cat];
      if (!cell?.count) return null;
      const avg = cell.ctrSum / cell.count;
      return { x: xPos(i), y: yPos(avg), m, avg, cell };
    });

    // Line path (skip gaps)
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      if (!pts[i]) continue;
      const prevExists = pts.slice(0, i).some(p => p);
      if (!prevExists) d += `M${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      else d += ` L${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    }
    if (d) svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;

    // Dots
    pts.forEach(pt => {
      if (!pt) return;
      svg += `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="5"
        fill="${color}" stroke="white" stroke-width="2" style="cursor:pointer;"
        data-month="${pt.m}" data-cat="${_escHtml(cat)}"
        data-ctr="${pt.avg.toFixed(2)}" data-count="${pt.cell.count}"
        data-clicks="${Math.round(pt.cell.clicks)}" data-actual="${Math.round(pt.cell.actual)}"
        onmouseenter="perfShowTooltip(event,this)" onmouseleave="perfHideTooltip()"
        onclick="perfSelectMonthCell(this)"/>`;
    });
  });

  svg += '</svg>';

  const legendHtml = `<div style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px;padding-left:${PAD.left}px;">` +
    cats.map((cat, ci) =>
      `<span style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--text2);">` +
      `<span style="width:10px;height:10px;border-radius:50%;background:${COLORS[ci % COLORS.length]};flex-shrink:0;display:inline-block;"></span>${_escHtml(cat)}</span>`
    ).join('') + '</div>';

  const _cells = [];
  for (const m of months) for (const cat of cats) { const cell = agg[m]?.[cat]; if (cell?.count) _cells.push({ label: `${+m}월 × ${cat}`, avg: cell.ctrSum / cell.count, count: cell.count }); }
  container.innerHTML = `${_pfMatrixTiles(data, _cells, '칸')}<div style="display:flex;flex-direction:column;gap:16px;">
    <div style="width:100%;">${svg}${legendHtml}</div>
    <div id="perf-month-panel" style="display:none;width:100%;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);padding:16px;box-shadow:var(--shadow);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span id="perf-month-title" style="font-weight:700;font-size:13px;color:var(--text1);"></span>
        <button onclick="perfCloseMonthPanel()" style="background:none;border:none;cursor:pointer;font-size:16px;color:var(--text3);line-height:1;">✕</button>
      </div>
      <div id="perf-month-summary" style="font-size:12px;color:var(--text2);margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border);"></div>
      <div id="perf-month-list" style="overflow-y:auto;max-height:420px;"></div>
    </div>
  </div>`;
}

function perfSelectMonthCell(el) {
  const month = el.dataset.month;
  const cat   = el.dataset.cat;
  const key   = month + '||' + cat;
  if (_perfSelectedKey === key) { perfCloseMonthPanel(); return; }
  _perfSelectedKey = key;

  const MONTH_LABEL = {'01':'1월','02':'2월','03':'3월','04':'4월','05':'5월','06':'6월',
                       '07':'7월','08':'8월','09':'9월','10':'10월','11':'11월','12':'12월'};

  document.querySelectorAll('#perf-view-month circle[data-month]').forEach(c => {
    c.setAttribute('r', '5');
    c.setAttribute('stroke', 'white');
    c.setAttribute('stroke-width', '2');
  });
  el.setAttribute('r', '7');
  el.setAttribute('stroke', 'var(--accent)');
  el.setAttribute('stroke-width', '3');

  const camps = _perfBaseData({ includeAll: true }).filter(c =>
    _getCat(c) === cat &&
    (c.date || '').slice(5, 7) === month &&
    c.ctr != null && c.ctr !== ''
  );
  camps.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const avgCtr      = camps.reduce((s, c) => s + (parseFloat(c.ctr)    || 0), 0) / camps.length;
  const totalClicks = camps.reduce((s, c) => s + (parseFloat(c.clicks) || 0), 0);
  const totalActual = camps.reduce((s, c) => s + (parseFloat(c.actual) || 0), 0);

  document.getElementById('perf-month-title').textContent = `${MONTH_LABEL[month] || month} × ${cat}`;
  document.getElementById('perf-month-summary').innerHTML =
    `캠페인 <b>${camps.length}건</b> &nbsp;·&nbsp; 평균 CTR <b>${avgCtr.toFixed(2)}%</b><br>` +
    `총 클릭 <b>${Math.round(totalClicks).toLocaleString()}</b> &nbsp;·&nbsp; 총 발송 <b>${Math.round(totalActual).toLocaleString()}</b>`;

  const thL = 'font-size:11px;color:var(--text3);font-weight:500;padding:4px 6px;text-align:left;border-bottom:1px solid var(--border);white-space:nowrap;';
  const tdL = 'font-size:12px;padding:6px 6px;border-bottom:1px solid var(--border);cursor:pointer;';
  const rows = camps.map(c => {
    const idx    = DATA.findIndex(d => d.id === c.id);
    const date   = (c.date || '').slice(0, 10).replace(/-/g, '/') || '—';
    const ctr    = parseFloat(c.ctr).toFixed(2) + '%';
    const clicks = c.clicks != null ? Math.round(c.clicks).toLocaleString() : '—';
    return `<tr onclick="openCalPreview(${idx})" onmouseenter="this.style.background='var(--surface2)'" onmouseleave="this.style.background=''">
      <td style="${tdL}color:var(--text2);white-space:nowrap;">${date}</td>
      <td style="${tdL}">${_escHtml(c.content || '—')}</td>
      <td style="${tdL}color:var(--text2);">${_escHtml(c.media || '—')}</td>
      <td style="${tdL}color:var(--text2);">${_escHtml(c.product || '—')}</td>
      <td style="${tdL}text-align:right;font-weight:700;">${ctr}</td>
      <td style="${tdL}text-align:right;color:var(--text2);">${clicks}</td>
    </tr>`;
  }).join('');
  document.getElementById('perf-month-list').innerHTML = `<table style="width:100%;border-collapse:collapse;">
    <thead><tr>
      <th style="${thL}">집행일</th><th style="${thL}">브랜드</th><th style="${thL}">매체</th><th style="${thL}">상품</th>
      <th style="${thL}text-align:right;">CTR</th><th style="${thL}text-align:right;">클릭</th>
    </tr></thead><tbody>${rows}</tbody></table>`;

  document.getElementById('perf-month-panel').style.display = '';
}

function perfCloseMonthPanel() {
  _perfSelectedKey = '';
  document.querySelectorAll('#perf-view-month circle[data-month]').forEach(c => {
    c.setAttribute('r', '5');
    c.setAttribute('stroke', 'white');
    c.setAttribute('stroke-width', '2');
  });
  const panel = document.getElementById('perf-month-panel');
  if (panel) panel.style.display = 'none';
}

// ══════════════════════════════════════════════════════════
// 캠페인 인사이트 카드 (성과분석 > 광고주 히스토리) — 2026-10-26
// 광고주를 선택하면, 그 광고주의 브랜드별로 "다음 발송 추천 + 타겟/매체/연령 렌즈 순위"를
// 캠페인 표 위에 띄운다. 타겟조건(자유텍스트)을 정규식으로 자동 태그해 대표 패턴으로 묶고,
// 핵심 지표는 DB/만(1만 건당 DB등록). 발송완료 5회 미만 브랜드는 카드 대신 안내만.
// ──────────────────────────────────────────────────────────
const INS_MIN_CAMPAIGNS = 5;           // 이 미만이면 카드 숨김
// 업종/관심 키워드 — 전 카테고리(건강·교육·분양·펫·안경·금융·차량 등) 실제 타겟 코퍼스에서 추출(2026-10-26)
const INS_TARGET_KEYS = [
  ['입학지원금', /입학지원금/], ['유치원·어린이집', /유치원|어린이집|키즈카페/],
  ['스쿨뱅킹', /스쿨뱅킹|쿨뱅킹/], ['산후조리원', /산후조리원/],
  ['학원·사교육', /학원|사교육|독서실|스터디카페/], ['자녀 학년', /초\s?\d|중\s?\d|초등|중등/],
  ['자녀 생년', /\d{2}\s?년생/], ['AI·개발강의', /chatgpt|claude|gemini|ai\s*서비스|개발자\s*강의/i],
  ['펫', /펫사료|반려동물|동물병원|사료/], ['안경·안과', /안경점|렌즈점|안과/],
  ['보험', /보험/], ['대출·신용', /대출|신용|카드론|리볼빙|연체|캐쉬백/],
  ['뷰티·화장품', /올리브영|코스메틱|화장품/], ['고소득·차량', /억\s*이상|연\s*?추정소득|연소득|백화점|면세점|차량\s*보유/],
  ['건기식', /건기식|건강기능식품|건강식품/], ['병의원', /정형외과|한의원|통증클리닉|병의원|척추|관절.?클리닉|의원/],
  ['약국', /약국/], ['안마의자', /안마의자|바디프렌드|코지마|휴테크|세라젬/],
  ['홈쇼핑', /홈쇼핑/], ['상조', /상조/], ['경쟁사', /경쟁사|호관원|관절팔팔/], ['전화권유', /전화\s*권유/],
];
// 주의: 타겟조건은 '<최근 1년 이내 건기식...>'처럼 꺾쇠로 조건을 감싸 적으므로 <...>를 지우면 안 된다
// (줄바꿈 태그만 공백으로 바꾸고 나머지는 그대로 둔다 — 2026-10-26, 꺾쇠 안 키워드 누락 버그 수정).
function _insClean(s) { return String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/^'+/, '').replace(/\s+/g, ' ').trim(); }
// 연령: 여러 형식(NN~NN세, NN-NN대, 3049, F3554, 만N세이상) 지원 — 자녀 생년/학년은 키워드로 따로 잡으므로 여기선 나이만
function _insAge(t) {
  let m = t.match(/만?\s*(\d{2})\s*세?\s*이상\s*~?\s*만?\s*(\d{2})\s*세?\s*미만/); if (m) return `${m[1]}~${+m[2] - 1}세`;
  m = t.match(/(\d{2})\s*[~\-]\s*(\d{2})\s*세/); if (m) return `${m[1]}~${m[2]}세`;
  m = t.match(/(\d{2})\s*[~\-]\s*(\d{2})\s*대/); if (m) return `${m[1]}~${+m[2] + 9}세`;
  m = t.match(/(?:^|[^\d.])([3-6]\d)([0-6]\d)(?!\s*[년원만건%\d])/); if (m) return `${m[1]}~${m[2]}세`;
  m = t.match(/만?\s*(\d{2})\s*세\s*이상/); if (m) return `${m[1]}세+`;
  m = t.match(/(\d{2})\s*대/); if (m) return `${m[1]}대`;
  return '연령미상';
}
function _insRegions(t) { const s = new Set(); (t.match(/[가-힣]{2,5}(?:시|군|구)(?![가-힣])/g) || []).forEach(r => s.add(r)); return [...s]; }
function _insTag(c) {
  const t = _insClean(c.target), all = t + ' ' + _insClean(c.dtarget);
  const keys = INS_TARGET_KEYS.filter(([, re]) => re.test(all)).map(([k]) => k);
  return { age: _insAge(t), keys, regions: _insRegions(t), hasTarget: t.length > 0 };
}
// 대표 패턴(겹침 없음): 매칭된 업종 키워드를 ∩로 모두 이어 교집합을 보존 > 지역 > 연령 > 기타
// (예: 건기식+병의원 둘 다 잡히면 '건기식∩병의원'으로, 건기식만이면 '건기식'으로 구분)
function _insPattern(keys, regions, age) {
  if (keys.length) return keys.slice(0, 3).join('∩');
  if (regions.length) return '지역:' + regions[0];
  if (age && age !== '연령미상') return age;
  return '기타';
}
function _insRows(camps) {
  return camps.filter(c => c.status !== '삭제').map(c => {
    const t = _insTag(c);
    const m = _perfMetrics(c);              // 상품별 통일 지표(DA=노출·전환 포함)
    const sent = m.reach || 0, clicks = m.clicks || 0, db = m.conv || 0;
    return {
      id: c.id, dt: (c.date || '').slice(0, 16), media: c.media || '—',
      ageRaw: t.age, ageBand: t.age, keys: t.keys, hasTarget: t.hasTarget,
      pat: _insPattern(t.keys, t.regions, t.age), sent, clicks, db, ctr: m.ctr,
      tgt: _insClean(c.target), dbIn: (m.conv != null),
    };
  });
}
// 기준(렌즈)별 집계 — CTR은 clicks 있는 회차, DB/만은 DB 입력된 회차 기준(미입력을 0으로 안 끌어내림)
function _insAgg(rows, keyFn) {
  const g = {};
  rows.forEach(r => {
    if (!(r.sent > 0)) return;
    const k = keyFn(r); (g[k] = g[k] || { n: 0, cs: 0, cc: 0, ds: 0, dd: 0, rows: [] });
    g[k].n++; g[k].rows.push(r);
    if (r.clicks > 0) { g[k].cs += r.sent; g[k].cc += r.clicks; }
    if (r.dbIn) { g[k].ds += r.sent; g[k].dd += r.db; }
  });
  return Object.entries(g).map(([k, v]) => ({
    k, n: v.n, ctr: v.cs ? +(v.cc / v.cs * 100).toFixed(2) : null,
    dbper: v.ds ? +(v.dd / v.ds * 1e4).toFixed(2) : null, rows: v.rows,
  })).sort((a, b) => (b.dbper ?? -1) - (a.dbper ?? -1));
}
function _insSig(dbper, base, n) {
  if (n != null && n < 3) return ['🔎 표본 부족', 'mid'];   // 3회 미만 — 아직 판단 못 함
  if (dbper == null || !base) return ['➖ 보통', 'mid'];
  if (dbper >= base * 1.25) return ['🟢 권장', 'good'];
  if (dbper <= base * 0.6) return ['🔴 중단', 'bad'];
  return ['➖ 보통', 'mid'];                                  // 3회 이상 · 평균 근처
}
function _insStyle() {
  if (document.getElementById('ins-style')) return;
  const s = document.createElement('style'); s.id = 'ins-style';
  s.textContent = `
    .ins{margin:2px 0 16px;border:1px solid var(--border);border-radius:12px;background:var(--surface);overflow:hidden;}
    .ins-h{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;padding:12px 15px 0;}
    .ins-h b{font-size:14px;} .ins-h .m{font-size:11.5px;color:var(--text3);}
    .ins-thin{padding:11px 15px;font-size:12.5px;color:var(--text3);}
    .ins-reco{margin:11px 15px 0;background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:11px 13px;}
    .ins-reco h4{margin:0 0 7px;font-size:11px;font-weight:700;color:var(--accent);letter-spacing:.03em;}
    .ins-reco ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px;}
    .ins-reco li{font-size:12.5px;display:flex;gap:7px;align-items:baseline;}
    .ins-reco .w{color:var(--text3);font-size:11.5px;}
    .ins-flag{margin:9px 15px 0;background:var(--yellow-bg);border:1px solid var(--yellow);border-radius:9px;padding:8px 12px;font-size:12px;color:var(--text);}
    .ins-lens{display:flex;gap:6px;flex-wrap:wrap;padding:12px 15px 2px;align-items:center;}
    .ins-lens .lb{font-size:11.5px;color:var(--text3);margin-right:2px;}
    .ins-lens button,.ins-view button{font:inherit;font-size:12px;font-weight:600;color:var(--text2);background:var(--surface);border:1px solid var(--border);border-radius:999px;padding:4px 11px;cursor:pointer;}
    .ins-lens button.on,.ins-view button.on{background:var(--accent);border-color:var(--accent);color:#fff;}
    .ins-view{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:3px 15px 0;}
    .ins-pane{padding:4px 12px 12px;}
    .ins-sc{padding:8px 14px 12px;}
    .ins-sc svg{width:100%;height:auto;max-width:480px;display:block;}
    .ins-sc .cap{font-size:11px;color:var(--text3);margin-top:5px;line-height:1.6;}
    .ins-item{border:1px solid var(--border);border-radius:10px;margin-top:8px;overflow:hidden;}
    .ins-row{display:grid;grid-template-columns:1fr 132px auto;gap:12px;align-items:center;padding:10px 13px;cursor:pointer;background:none;border:none;width:100%;text-align:left;color:inherit;font:inherit;}
    .ins-row:hover{background:var(--surface2);}
    .ins-nm{font-size:13px;font-weight:700;display:flex;gap:6px;align-items:center;min-width:0;}
    .ins-nm .a{color:var(--text3);font-size:9px;transition:transform .15s;}
    .ins-item.op .a{transform:rotate(90deg);}
    .ins-nm .mt{display:block;font-weight:400;font-size:11px;color:var(--text3);margin-top:1px;}
    .ins-bar{display:flex;flex-direction:column;gap:3px;}
    .ins-bar .tp{display:flex;justify-content:space-between;font-size:10px;color:var(--text3);}
    .ins-bar .tp b{font-size:15px;font-weight:800;color:var(--text);}
    .ins-bk{height:7px;border-radius:4px;background:var(--surface2);overflow:hidden;} .ins-bk>i{display:block;height:100%;border-radius:4px;}
    .ins-sg{font-size:10.5px;font-weight:700;padding:2px 4px;border-radius:6px;white-space:nowrap;justify-self:end;width:82px;text-align:center;box-sizing:border-box;}
    .ins-sg.good{background:var(--green-bg);color:var(--green);} .ins-sg.bad{background:var(--red-bg);color:var(--red);} .ins-sg.mid{background:var(--surface2);color:var(--text2);}
    .ins-dt{display:none;padding:2px 13px 11px;background:var(--surface2);border-top:1px solid var(--border);}
    .ins-item.op .ins-dt{display:block;}
    .ins-dt table{width:100%;border-collapse:collapse;font-size:12px;}
    .ins-dt th{text-align:left;color:var(--text3);font-weight:500;padding:6px 7px;white-space:nowrap;}
    .ins-dt td{padding:6px 7px;border-top:1px solid var(--border);white-space:nowrap;}
    .ins-dt .ins-tgt td{border-top:none;padding:0 7px 7px 20px;color:var(--text3);font-size:11px;white-space:normal;line-height:1.5;}
    .ins-dt .r{text-align:right;font-variant-numeric:tabular-nums;}
    .ins-cid{font-family:ui-monospace,monospace;color:var(--accent);font-size:11.5px;cursor:pointer;text-decoration:none;} .ins-cid:hover{text-decoration:underline;}
    .ins-hi{color:var(--green);font-weight:700;} .ins-lo{color:var(--red);font-weight:700;}
    @media(max-width:560px){.ins-row{grid-template-columns:1fr 96px;}.ins-sg{grid-column:2;justify-self:start;margin-top:3px;}}`;
  document.head.appendChild(s);
}
let _INS_MAX = 6;
function _insRankHtml(groups, base, secId, lens, vis) {
  _INS_MAX = Math.max(6, ...groups.map(g => g.dbper || 0));
  const esc = _escHtml;
  const body = groups.map(G => {
    const [sg, cls] = _insSig(G.dbper, base, G.n);
    const barC = cls === 'good' ? 'var(--green)' : cls === 'bad' ? 'var(--red)' : 'var(--accent)';
    const dbTxt = G.dbper == null ? '—' : G.dbper.toFixed(1);
    const ctrTxt = G.ctr == null ? '—' : G.ctr.toFixed(2) + '%';
    const w = G.dbper == null ? 0 : Math.min(100, Math.round(G.dbper / _INS_MAX * 100));
    const rws = G.rows.slice().sort((a, b) => ((b.dbIn ? b.db / b.sent : -1)) - ((a.dbIn ? a.db / a.sent : -1))).map(r => {
      const dp = r.dbIn && r.sent ? (r.db / r.sent * 1e4) : null;
      const idx = DATA.findIndex(d => d.id === r.id);
      return `<tr><td>${esc(r.dt || '—')}</td>
        <td><a class="ins-cid" href="#" onclick="openCalPreview(${idx});return false;">${esc(r.id)}</a></td>
        <td>${esc(r.media)}</td><td>${esc(r.ageRaw)}</td>
        <td class="r">${r.sent ? r.sent.toLocaleString() : '—'}</td>
        <td class="r">${r.ctr == null ? '—' : r.ctr.toFixed(2) + '%'}</td>
        <td class="r">${r.dbIn ? r.db : '<span style="color:var(--text3)">미입력</span>'}</td>
        <td class="r ${dp != null && base && dp >= base * 1.25 ? 'ins-hi' : dp != null && base && dp <= base * 0.6 ? 'ins-lo' : ''}">${dp == null ? '—' : dp.toFixed(2)}</td></tr>`
        + (r.tgt ? `<tr class="ins-tgt"><td colspan="8" title="${esc(r.tgt)}">↳ ${esc(r.tgt.length > 140 ? r.tgt.slice(0, 140) + '…' : r.tgt)}</td></tr>` : '');
    }).join('');
    return `<div class="ins-item">
      <button class="ins-row" onclick="var it=this.closest('.ins-item');it.classList.toggle('op')">
        <span class="ins-nm"><span class="a">▶</span>${esc(G.k)}<span class="mt">${G.n}회 · CTR ${ctrTxt}</span></span>
        <span class="ins-bar"><span class="tp"><span>DB/만</span><b>${dbTxt}</b></span><span class="ins-bk"><i style="width:${w}%;background:${barC}"></i></span></span>
        <span class="ins-sg ${cls}">${sg}</span>
      </button>
      <div class="ins-dt"><table><thead><tr><th>집행일시</th><th>캠페인ID</th><th>매체</th><th>연령</th><th class="r">발송</th><th class="r">CTR</th><th class="r">DB</th><th class="r">DB/만</th></tr></thead><tbody>${rws}</tbody></table></div>
    </div>`;
  }).join('');
  return `<div class="ins-pane" data-sec="${secId}" data-lens="${lens}" data-view="bar" style="display:${vis ? 'block' : 'none'}">${body}</div>`;
}
// 산점도 — 같은 렌즈 집계를 CTR(가로)×DB/만(세로) 좌표에 점으로. 사분면: 오른쪽 아래=클릭 함정
function _insScatterHtml(groups, base, baseCtr, secId, lens, vis) {
  const esc = _escHtml;
  const pts = groups.filter(g => g.dbper != null && g.ctr != null);
  const wrap = inner => `<div class="ins-pane ins-sc" data-sec="${secId}" data-lens="${lens}" data-view="scatter" style="display:${vis ? 'block' : 'none'}">${inner}</div>`;
  if (!pts.length) return wrap(`<div class="cap">CTR과 DB가 모두 입력된 회차가 없어 산점도를 그릴 수 없어요.</div>`);
  const W = 520, H = 340, L = 46, R = 14, T = 16, B = 40, PW = W - L - R, PH = H - T - B;
  const xMax = Math.max(4, ...pts.map(p => p.ctr)) * 1.08;
  const yMax = Math.max(6, ...pts.map(p => p.dbper)) * 1.08;
  const x = v => L + v / xMax * PW, y = v => T + (1 - v / yMax) * PH;
  const col = db => db >= base * 1.25 ? 'var(--green)' : db <= base * 0.6 ? 'var(--red)' : 'var(--accent)';
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="CTR 대 DB/만 산점도">`;
  s += `<rect x="${x(baseCtr).toFixed(1)}" y="${T}" width="${(x(xMax) - x(baseCtr)).toFixed(1)}" height="${(y(base) - T).toFixed(1)}" fill="var(--green-bg)"/>`;
  s += `<rect x="${x(baseCtr).toFixed(1)}" y="${y(base).toFixed(1)}" width="${(x(xMax) - x(baseCtr)).toFixed(1)}" height="${(y(0) - y(base)).toFixed(1)}" fill="var(--red-bg)"/>`;
  s += `<rect x="${L}" y="${T}" width="${PW}" height="${PH}" fill="none" stroke="var(--border)"/>`;
  s += `<line x1="${x(baseCtr).toFixed(1)}" y1="${T}" x2="${x(baseCtr).toFixed(1)}" y2="${T + PH}" stroke="var(--text3)" stroke-dasharray="4 4"/>`;
  s += `<line x1="${L}" y1="${y(base).toFixed(1)}" x2="${L + PW}" y2="${y(base).toFixed(1)}" stroke="var(--text3)" stroke-dasharray="4 4"/>`;
  s += `<text x="${(x(baseCtr) + 3).toFixed(1)}" y="${T + 11}" fill="var(--text3)" font-size="9">평균 CTR ${baseCtr.toFixed(1)}%</text>`;
  s += `<text x="${L + 3}" y="${(y(base) - 4).toFixed(1)}" fill="var(--text3)" font-size="9">평균 DB/만 ${base.toFixed(1)}</text>`;
  s += `<text x="${L + PW / 2}" y="${H - 6}" fill="var(--text2)" font-size="10" text-anchor="middle">CTR →</text>`;
  s += `<text x="12" y="${T + PH / 2}" fill="var(--text2)" font-size="10" text-anchor="middle" transform="rotate(-90 12 ${T + PH / 2})">DB/만 →</text>`;
  pts.forEach(p => {
    const r = Math.min(16, 4 + Math.sqrt(p.n) * 1.8);
    const cx = x(p.ctr).toFixed(1), cy = y(p.dbper).toFixed(1);
    s += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${col(p.dbper)}" fill-opacity="0.8" stroke="var(--surface)" stroke-width="1.3"><title>${esc(p.k)} · CTR ${p.ctr}% · DB/만 ${p.dbper} · ${p.n}회</title></circle>`;
    s += `<text x="${(x(p.ctr) + r + 3).toFixed(1)}" y="${(y(p.dbper) + 3).toFixed(1)}" fill="var(--text2)" font-size="9.5">${esc(p.k.length > 10 ? p.k.slice(0, 9) + '…' : p.k)}</text>`;
  });
  s += `</svg><div class="cap">오른쪽 아래(붉은 구역) = 클릭은 많은데 DB 낮은 '함정' · 오른쪽 위(초록) = 둘 다 좋음 · 점 크기 = 회차</div>`;
  return wrap(s);
}
function _insApply(secId) {
  const sec = document.querySelector(`[data-insb="${secId}"]`); if (!sec) return;
  const lens = sec.querySelector('.ins-lens button.on')?.dataset.lens || 'pat';
  const view = sec.querySelector('.ins-view button.on')?.dataset.view || 'bar';
  sec.querySelectorAll('.ins-pane').forEach(el => { el.style.display = (el.dataset.lens === lens && el.dataset.view === view) ? 'block' : 'none'; });
}
function _insLensSwitch(secId, lens, btn) { btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn)); _insApply(secId); }
function _insViewSwitch(secId, view, btn) { btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn)); _insApply(secId); }
let _insSecCount = 0;
function _insRenderBrand(brand, camps) {
  const rows = _insRows(camps);
  const done = rows.filter(r => r.sent > 0);
  const base = (() => { let s = 0, d = 0; rows.forEach(r => { if (r.dbIn && r.sent) { s += r.sent; d += r.db; } }); return s ? d / s * 1e4 : 0; })();
  const ctrBase = (() => { let s = 0, c = 0; rows.forEach(r => { if (r.clicks > 0) { s += r.sent; c += r.clicks; } }); return s ? c / s * 100 : 0; })();
  const name = _escHtml(brand || '(브랜드 미지정)');
  if (done.length < INS_MIN_CAMPAIGNS) {
    return `<div class="ins"><div class="ins-h"><b>${name}</b><span class="m">발송완료 ${done.length}회</span></div>
      <div class="ins-thin">분석에 필요한 데이터가 아직 적어요(발송완료 ${INS_MIN_CAMPAIGNS}회 이상부터 인사이트 표시).</div></div>`;
  }
  const secId = 'ins' + (++_insSecCount);
  const patAgg = _insAgg(rows, r => r.pat), mediaAgg = _insAgg(rows, r => r.media), ageAgg = _insAgg(rows, r => r.ageBand);

  // 다음 발송 추천
  const li = [];
  // 권장/중단은 표본 3회 이상에서만. 표본 적은 유망 패턴은 '관찰'로만 안내(2026-10-26)
  const solid = patAgg.filter(g => g.dbper != null && g.n >= 3);
  if (solid.length) {
    const top = solid[0];
    if (top.dbper >= base * 1.15) li.push(['🎯', `<b>${_escHtml(top.k)}</b> 타겟 반복·확대`, `${top.dbper} (DB/만) · ${top.n}회 · 평균의 ${(top.dbper / base).toFixed(1)}배`]);
    const bot = solid[solid.length - 1];
    if (bot !== top && bot.dbper <= base * 0.6) li.push(['🛑', `<b>${_escHtml(bot.k)}</b> 중단 검토`, `${bot.dbper} (DB/만) · ${bot.n}회${bot.ctr != null ? ` · CTR ${bot.ctr}%(클릭은 되나 전환 저조)` : ''}`]);
  }
  const promising = patAgg.filter(g => g.dbper != null && g.n < 3 && g.dbper >= base * 1.15).sort((a, b) => b.dbper - a.dbper)[0];
  if (promising) li.push(['🔎', `<b>${_escHtml(promising.k)}</b> 관찰 — 표본 적음`, `${promising.dbper} (DB/만) · ${promising.n}회 · 더 보내보고 판단`]);
  const mwd = mediaAgg.filter(g => g.dbper != null && g.n >= 3);
  if (mwd.length >= 2) {
    const mt = mwd[0], mb = mwd[mwd.length - 1];
    const avoid = (mb.dbper <= base * 0.6) || (mb.ctr != null && mb.ctr < 1);
    li.push(['📨', `<b>${_escHtml(mt.k)}</b> 우선${avoid ? `, <b>${_escHtml(mb.k)}</b> 지양` : ''}`, `${_escHtml(mt.k)} ${mt.dbper} (DB/만)${mb.ctr != null && mb.ctr < 1 ? ` · ${_escHtml(mb.k)} CTR ${mb.ctr}%` : ''}`]);
  }
  const recoHtml = li.length ? `<div class="ins-reco"><h4>다음 발송 추천</h4><ul>${li.map(x => `<li><span>${x[0]}</span><span><span>${x[1]}</span> <span class="w">— ${x[2]}</span></span></li>`).join('')}</ul></div>` : '';

  // 데이터 이상 플래그
  const noKw = rows.filter(r => r.sent > 0 && r.hasTarget && r.pat === '기타').map(r => r.id);
  const noCl = rows.filter(r => r.sent > 0 && !(r.clicks > 0)).map(r => r.id);
  const flags = [];
  if (noKw.length) flags.push(`타겟 패턴 미분류(기타) ${noKw.length}건 — 타겟 문구 확인 (${noKw.slice(0, 4).join(', ')}${noKw.length > 4 ? ' 외' : ''})`);
  if (noCl.length) flags.push(`클릭수 미입력 ${noCl.length}건 — 성과 입력 확인`);
  const flagHtml = flags.length ? `<div class="ins-flag">🟡 <b>데이터 확인</b> — ${flags.map(_escHtml).join(' · ')}</div>` : '';

  return `<div class="ins" data-insb="${secId}">
    <div class="ins-h"><b>${name}</b><span class="m">발송완료 ${done.length}회 · 평균 CTR ${ctrBase.toFixed(2)}% · DB/만 ${base.toFixed(1)} <span style="color:var(--text3)">(1만 건당 DB)</span></span></div>
    ${recoHtml}${flagHtml}
    <div class="ins-lens"><span class="lb">기준</span>
      <button class="on" data-lens="pat" onclick="_insLensSwitch('${secId}','pat',this)">타겟 패턴</button>
      <button data-lens="media" onclick="_insLensSwitch('${secId}','media',this)">매체</button>
      <button data-lens="age" onclick="_insLensSwitch('${secId}','age',this)">연령대</button></div>
    <div class="ins-view"><span class="lb">보기</span>
      <button class="on" data-view="bar" onclick="_insViewSwitch('${secId}','bar',this)">순위 막대</button>
      <button data-view="scatter" onclick="_insViewSwitch('${secId}','scatter',this)">산점도</button></div>
    ${_insRankHtml(patAgg, base, secId, 'pat', true)}
    ${_insScatterHtml(patAgg, base, ctrBase, secId, 'pat', false)}
    ${_insRankHtml(mediaAgg, base, secId, 'media', false)}
    ${_insScatterHtml(mediaAgg, base, ctrBase, secId, 'media', false)}
    ${_insRankHtml(ageAgg, base, secId, 'age', false)}
    ${_insScatterHtml(ageAgg, base, ctrBase, secId, 'age', false)}
  </div>`;
}
function _insBrandSections(camps) {
  _insStyle();
  const byBrand = {};
  camps.forEach(c => { const b = c.content || '(브랜드 미지정)'; (byBrand[b] = byBrand[b] || []).push(c); });
  // 브랜드 많은 순(발송건수)으로
  return Object.entries(byBrand)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([brand, cs]) => _insRenderBrand(brand, cs)).join('');
}

let _perfHistGroups = [];      // 지연 렌더용: [[광고주, 캠페인배열], ...]
let _perfHistFiltering = false;
function _perfHistSortMode() {
  let v = 'recent';
  try { v = localStorage.getItem('_perfHistSort') || 'recent'; } catch (e) {}
  return ['recent', 'count', 'name'].includes(v) ? v : 'recent';
}
function perfHistorySortChange(v) {
  try { localStorage.setItem('_perfHistSort', v); } catch (e) {}
  renderPerfHistory();
}
// 광고주 한 곳 요약 — 평균 CTR은 문자 발송 상품만(DA 노출수와 섞으면 CTR이 왜곡됨), 클릭·실발송 둘 다 있는 건끼리 가중
function _perfHistStats(camps, monthKeys) {
  let reach = 0, clicks = 0, conv = 0;
  const media = {}, cats = {}, byM = {};
  camps.forEach(c => {
    if (_mlyIsSend(c)) { const m = _perfMetrics(c); if (m.reach > 0 && m.clicks != null) { reach += m.reach; clicks += m.clicks; } }
    const cv = _perfMetrics(c).conv; if (cv != null) conv += cv;
    if (c.media) media[c.media] = (media[c.media] || 0) + 1;
    const ct = _getCat(c); if (ct) cats[ct] = (cats[ct] || 0) + 1;
    const mk = (c.date || '').slice(0, 7); byM[mk] = (byM[mk] || 0) + 1;
  });
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return {
    n: camps.length, last: (camps[0]?.date || '').slice(0, 10), reach, clicks, conv,
    ctr: reach > 0 ? clicks / reach * 100 : null,
    media: top(media).slice(0, 3).map(x => x[0]), cat: top(cats)[0]?.[0] || '',
    months: monthKeys.map(k => byM[k] || 0),
  };
}
// 1~12월 월별 캠페인 수 막대 — 막대 없음 = 그 달 0건, 진한 막대 = 이번 달(올해를 볼 때만), 연한 막대 = 나머지 달
function _perfHistSpark(arr, monthKeys, curIdx) {
  const W = 150, H = 28, bw = 9, gap = (W - bw * 12) / 11, max = Math.max(1, ...arr);
  const lab = k => (+k.slice(5, 7)) + '월';
  return `<svg class="pf-svg" width="${W}" height="${H + 12}" viewBox="0 0 ${W} ${H + 12}" role="img" aria-label="최근 12개월 월별 캠페인 수">`
    + arr.map((v, i) => { const h = v ? Math.max(3, v / max * H) : 0, x = i * (bw + gap); return h ? `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="2" fill="var(${i === curIdx ? '--accent' : '--accent-mid'})" data-pftip="${lab(monthKeys[i])} ${v}건"/>` : ''; }).join('')
    + `<line x1="0" x2="${W}" y1="${H + .5}" y2="${H + .5}" stroke="var(--border2)" stroke-width="1"/>`
    + `<text x="0" y="${H + 11}" font-size="9">${lab(monthKeys[0])}</text><text x="${W}" y="${H + 11}" font-size="9" text-anchor="end">${lab(monthKeys[11])}</text></svg>`;
}

function renderPerfHistory() {
  const container = document.getElementById('perf-history-list');
  if (!container) return;
  const fAdv   = (document.getElementById('perf-h-adv-sel')?.value || '').trim();
  const fBrand = (document.getElementById('perf-h-brand-sel')?.value || '').trim();
  const search = (document.getElementById('perf-h-search')?.value  || '').trim().toLowerCase();

  let data = _perfBaseData({ includeAll: true }).filter(c => {
    const adv   = (c.seller || c.adv || '');
    const brand = (c.content || '');
    if (fAdv && adv !== fAdv) return false;
    if (fBrand && brand !== fBrand) return false;
    if (!fAdv && !fBrand && search) return adv.toLowerCase().includes(search) || brand.toLowerCase().includes(search);
    return true;
  });
  if (_perfHistoryDbOnly) data = data.filter(c => c.db != null && parseFloat(c.db) > 0);

  if (!data.length) {
    container.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text3);font-size:13px;">데이터가 없습니다.</div>';
    return;
  }

  const advMap = {};
  for (const c of data) {
    const adv = c.seller || c.adv || '(매출처 없음)';
    if (!advMap[adv]) advMap[adv] = [];
    advMap[adv].push(c);
  }

  const filtering = !!(fAdv || fBrand || search);
  let entries = Object.entries(advMap);
  entries.forEach(([, camps]) => camps.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
  // 정렬(2026-11-25): 최근 집행순(기본)·캠페인 많은 순·가나다순 — 고른 값은 브라우저에 기억
  const _nameKey = n => n.replace(/(주)|㈜|주식회사|s/g, '') || n;
  const _byName = (a, b) => _nameKey(a[0]).localeCompare(_nameKey(b[0]), 'ko');
  const _sortMode = _perfHistSortMode();
  if (_sortMode === 'name') entries.sort(_byName);
  else if (_sortMode === 'count') entries.sort((a, b) => b[1].length - a[1].length || _byName(a, b));
  else entries.sort((a, b) => (b[1][0]?.date || '').localeCompare(a[1][0]?.date || '') || _byName(a, b));
  _perfHistGroups = entries;
  _perfHistFiltering = filtering;

  // 스피너 스타일 1회 주입
  if (!document.getElementById('perf-spin-style')) {
    const st = document.createElement('style'); st.id = 'perf-spin-style';
    st.textContent = '@keyframes perfspin{to{transform:rotate(360deg)}}.perf-spin{display:inline-block;width:22px;height:22px;border:3px solid var(--border);border-top-color:var(--accent);border-radius:50%;animation:perfspin .7s linear infinite;vertical-align:middle}';
    document.head.appendChild(st);
  }

  // 최근 12개월(이번 달 포함) 키 — 막대그림용
  const now = new Date();
  // 막대그림은 1~12월 — 위 연도 필터가 있으면 그 해, 없으면 올해(2026-11-25 사용자 요청: 최근 12개월 → 올해 1월부터)
  const spYear = (document.getElementById('perf-f-year')?.value || '').slice(0, 4) || String(now.getFullYear());
  const monthKeys = Array.from({ length: 12 }, (_, i) => spYear + '-' + String(i + 1).padStart(2, '0'));
  const curIdx = +spYear === now.getFullYear() ? now.getMonth() : -1;
  const all = _perfHistStats(data, monthKeys);
  const stats = entries.map(([, camps]) => _perfHistStats(camps, monthKeys));
  const _af = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const activeFrom = _af.getFullYear() + '-' + String(_af.getMonth() + 1).padStart(2, '0') + '-01';   // 이번 달 포함 최근 3개월의 첫날
  const active = stats.filter(st => st.last && st.last >= activeFrom).length;

  const tiles = _pfTiles([
    { k: '광고주', v: entries.length.toLocaleString() + '곳', d: filtering ? '검색·선택 결과' : '위 필터 기준' },
    { k: '캠페인', v: data.length.toLocaleString() + '건', d: _perfHistoryDbOnly ? 'DB 등록 건만' : '성과 미입력 포함 전체' },
    { k: '평균 CTR (문자)', v: all.ctr == null ? '—' : all.ctr.toFixed(2) + '%', d: '클릭 ÷ 실발송(가중)', h: 'LMS·MMS 같은 문자 발송 상품만 계산해요. DA는 노출 수가 커서 섞으면 CTR이 크게 낮아지기 때문이에요. 클릭과 실발송이 둘 다 입력된 캠페인끼리 합쳐서 나눕니다.' },
    { k: '최근 3개월 집행', v: `${active}곳 <span style="font-size:13px;font-weight:600;color:var(--text3);">/ ${entries.length}곳</span>`, d: `3개월 넘게 쉬는 광고주 ${entries.length - active}곳`, h: `${activeFrom.slice(0, 4)}년 ${+activeFrom.slice(5, 7)}월 1일 이후 집행일이 있는 광고주 수예요. 나머지는 그 전까지만 집행한 광고주라, 다시 연락해 볼 후보로 볼 수 있어요. 위 연도·월 필터를 좁히면 그 안에서만 셉니다.` },
  ]);

  // 처음엔 광고주 요약 줄만(접힘). 펼칠 때 그 광고주 표를 지연 생성. 필터 중이면 바로 펼침.
  // 정렬 버튼 — 목록 바로 위 오른쪽(필터 줄에 드롭다운으로 두니 눈에 안 띄어서 옮김, 2026-11-25)
  const _sortBtns = [['recent', '최근 집행순'], ['count', '캠페인 많은 순'], ['name', '가나다순']]
    .map(([k, l]) => `<button type="button" aria-pressed="${k === _sortMode}" onclick="perfHistorySortChange('${k}')">${l}</button>`).join('');
  let html = tiles + `<div class="pf-listhead"><span>광고주 <b>${entries.length.toLocaleString()}</b>곳</span><div class="pf-seg" role="group" aria-label="광고주 정렬">${_sortBtns}</div></div>`
    + '<div style="display:flex;flex-direction:column;gap:8px;">';
  entries.forEach(([adv, camps], i) => {
    const open = filtering;
    const st = stats[i];
    const bodyHtml = open ? _perfHistBuildGroup(camps, filtering) : '';
    const d = (st.ctr != null && all.ctr != null) ? st.ctr - all.ctr : null;
    const lastTxt = st.last ? st.last.slice(2).replace(/-/g, '.') : '—';
    html += `<div>
      <div class="pf-hrow${open ? ' open' : ''}" onclick="perfHistToggle(this, ${i})">
        <div style="min-width:0;"><div class="pf-hn" title="${_escHtml(adv)}">${_escHtml(adv)}</div><div class="pf-hm">${st.cat ? _escHtml(st.cat) + ' · ' : ''}${st.n}건 · 최근 ${lastTxt}</div></div>
        <div class="pf-kv pf-hide-n"><div class="k">평균 CTR (문자)${i === 0 ? ` <span class="pf-help" data-pftip="▲▼ = 이 광고주 평균 CTR이 위 전체 평균보다 몇 %p 높고 낮은지" tabindex="0">?</span>` : ''}</div><div class="v">${st.ctr == null ? '—' : st.ctr.toFixed(2) + '%'} ${d == null ? '' : `<span class="${d >= 0 ? 'pf-up' : 'pf-down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(2)}p</span>`}</div></div>
        <div class="pf-hide-n">${_perfHistSpark(st.months, monthKeys, curIdx)}</div>
        <div class="pf-hide-n" style="min-width:0;">${st.media.map(m => `<span class="pf-chip">${_escHtml(m)}</span>`).join('')}</div>
        <span class="perf-h-arrow" style="font-size:11px;color:var(--text3);">${open ? '▼' : '▶'}</span>
      </div>
      <div class="perf-h-body pf-hbody" data-built="${open ? '1' : '0'}" style="${open ? '' : 'display:none;'}">${bodyHtml}</div>
    </div>`;
  });
  html += `</div><div class="pf-note" style="margin-top:10px;">▲▼ = 그 광고주 평균 CTR이 위 전체 평균보다 몇 %p 높고 낮은지. 막대 = ${spYear}년 1~12월 월별 캠페인 수(진한 막대 = 이번 달, 막대 없음 = 그 달 0건, 마우스를 올리면 건수).</div>`;
  container.innerHTML = html;
  _pfBindTips(container);
}

// 광고주 토글 — 처음 펼칠 때만 그 광고주 표를 지연 생성(스피너 표시 후 렌더)
function perfHistToggle(headEl, i) {
  const body = headEl.nextElementSibling;
  const arrow = headEl.querySelector('.perf-h-arrow');
  if (!body) return;
  const opening = body.style.display === 'none';
  body.style.display = opening ? '' : 'none';
  headEl.classList.toggle('open', opening);
  if (arrow) arrow.textContent = opening ? '▼' : '▶';
  if (opening && body.dataset.built !== '1') {
    body.innerHTML = '<div style="padding:22px;text-align:center;"><span class="perf-spin"></span></div>';
    const grp = _perfHistGroups[i];
    setTimeout(() => {
      body.innerHTML = grp ? _perfHistBuildGroup(grp[1], _perfHistFiltering) : '';
      body.dataset.built = '1';
    }, 60);
  }
}

// 한 광고주의 표(+필터 중이면 브랜드 섹션) HTML 생성
function _perfHistBuildGroup(camps, filtering) {
  const thH = 'text-align:left;padding:5px 8px;font-weight:500;color:var(--text3);white-space:nowrap;';
  const tdS = 'padding:7px 8px;border-bottom:1px solid var(--border);';
  const rowFor = c => {
    const m = _perfMetrics(c);
    const date   = (c.date || '').slice(0, 10).replace(/-/g, '/') || '—';
    // T1(2026-11-25): 빈칸 = 미입력, 0 = 실제 0 — '—'만으로는 구분이 안 돼 미입력은 글자로 표시
    const _na    = '<span style="color:var(--text3);font-size:11px;">미입력</span>';
    const reach  = m.reach    != null ? Math.round(m.reach).toLocaleString()  : _na;
    const clicks = m.clicks   != null ? Math.round(m.clicks).toLocaleString() : _na;
    const ctr    = m.ctr      != null ? m.ctr.toFixed(2) + '%'                : _na;
    const conv   = m.conv     != null ? Math.round(m.conv).toLocaleString()   : '—';
    const cvr    = m.convRate != null ? m.convRate.toFixed(2) + '%'           : '—';
    const _tv    = _campTurnover(c);
    const dbCost = (_tv > 0 && m.conv > 0) ? Math.round(_tv / m.conv).toLocaleString() + '원' : '—';
    const brandCell = c.content
      ? `<a href="#" onclick="openCalPreview(DATA.findIndex(x=>x.id==='${c.id}'));return false;" class="perf-brand-link" title="기본정보 보기" style="color:var(--accent);text-decoration:none;">${_escHtml(c.content)}</a>`
      : '—';
    return `<tr onmouseenter="this.style.background='var(--surface2)'" onmouseleave="this.style.background=''">
      <td style="${tdS}color:var(--text2);">${date}</td>
      <td style="${tdS}">${brandCell}</td>
      <td style="${tdS}color:var(--text2);">${_escHtml(c.media || '—')}</td>
      <td style="${tdS}color:var(--text2);">${_escHtml(c.product || '—')}</td>
      <td style="${tdS}text-align:right;color:var(--text2);">${reach}</td>
      <td style="${tdS}text-align:right;">${clicks}</td>
      <td style="${tdS}text-align:right;font-weight:700;">${ctr}</td>
      <td style="${tdS}text-align:right;color:var(--text2);">${conv}</td>
      <td style="${tdS}text-align:right;color:var(--text2);">${cvr}</td>
      <td style="${tdS}text-align:right;color:var(--text2);">${dbCost}</td>
    </tr>`;
  };
  // 월별 소계 — 발송·클릭·DB=합계, CTR·전환율=가중평균(Σ클릭/Σ발송 등), DB단가=Σ취급고/ΣDB
  const subFor = (mm, list) => {
    let sR = 0, sC = 0, sV = 0, sTv = 0, hR = false, hC = false, hV = false;
    list.forEach(c => {
      const m = _perfMetrics(c);
      if (m.reach  != null) { sR += m.reach;  hR = true; }
      if (m.clicks != null) { sC += m.clicks; hC = true; }
      if (m.conv   != null) { sV += m.conv;   hV = true; }
      sTv += _campTurnover(c);
    });
    const ctr = (hC && sR > 0) ? sC / sR * 100 : null;
    const cvr = (hV && sR > 0) ? sV / sR * 100 : null;   // 전환율=ΣDB÷Σ발송(발송 기준) — 클릭 미입력 캠페인 때문에 DB÷클릭이 왜곡되던 문제 회피
    const dbCost = (sTv > 0 && sV > 0) ? Math.round(sTv / sV) : null;
    const sb = 'padding:7px 8px;border-top:2px solid var(--border);border-bottom:1px solid var(--border);background:var(--accent-light);font-weight:700;';
    const tag = t => `<span style="font-size:9px;color:var(--text3);font-weight:500;margin-right:3px;">${t}</span>`;
    const cell = (has, val, label) => `<td style="${sb}text-align:right;">${has ? tag(label) + val : '—'}</td>`;
    return `<tr>
      <td style="${sb}color:var(--text2);">${mm}</td>
      <td style="${sb}color:var(--text2);">월 소계·${list.length}건</td>
      <td style="${sb}"></td>
      <td style="${sb}"></td>
      ${cell(hR, Math.round(sR).toLocaleString(), '합계')}
      ${cell(hC, Math.round(sC).toLocaleString(), '합계')}
      ${cell(ctr != null, ctr != null ? ctr.toFixed(2) + '%' : '', '평균')}
      ${cell(hV, Math.round(sV).toLocaleString(), '합계')}
      ${cell(cvr != null, cvr != null ? cvr.toFixed(2) + '%' : '', '발송대비')}
      <td style="${sb}text-align:right;">${dbCost != null ? dbCost.toLocaleString() + '원' : '—'}</td>
    </tr>`;
  };
  const byMonth = {};
  camps.forEach(c => { const mm = (c.date || '').slice(0, 7) || '(기타)'; (byMonth[mm] = byMonth[mm] || []).push(c); });
  const months = Object.keys(byMonth).sort().reverse();
  const bodyRows = months.map(mm => subFor(mm, byMonth[mm]) + byMonth[mm].map(rowFor).join('')).join('');
  return `${filtering ? _insBrandSections(camps) : ''}
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead><tr>
        <th style="${thH}">집행일</th>
        <th style="${thH}">브랜드</th>
        <th style="${thH}">매체</th>
        <th style="${thH}">상품</th>
        <th style="${thH}text-align:right;" title="문자=발송 / DA·IPTV=노출">발송·노출</th>
        <th style="${thH}text-align:right;">클릭수</th>
        <th style="${thH}text-align:right;">CTR</th>
        <th style="${thH}text-align:right;" title="문자=DB등록 / DA·IPTV=전환 / CPA=DB등록">DB·전환</th>
        <th style="${thH}text-align:right;">전환율</th>
        <th style="${thH}text-align:right;" title="취급고(광고비) ÷ DB·전환">DB단가</th>
      </tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>`;
}

// ══════════════════════════════════════════
// DATE RANGE PICKER (drp)
// ══════════════════════════════════════════
(function() {
  // 캠페인 목록 화면 전용으로 만들어졌던 걸, 다른 화면(프로젝트일지)에서도 같은 위젯을 쓸 수
  // 있게 대상 필드(from/to 값을 쓸 hidden input, 라벨, 트리거, 적용 시 호출할 함수)를 열 때마다
  // 바꿔 끼울 수 있게 일반화했다 — 팝업/배경(#drp-popup, #drp-backdrop)은 전역에 하나뿐이라
  // 여러 화면에서 트리거만 다르게 두고 공유해도 문제없다(한 번에 하나만 열리므로)
  // (2026-09-14, 사용자 요청 — 프로젝트일지 데이트피커를 캠페인 목록과 동일한 것으로 교체).
  const DRP = {
    start: null, end: null,
    hover: null,
    picking: 'from',
    viewYear: 0, viewMonth: 0,
    activePreset: null,
    openEnd: '—',
    fromId: 'fFrom', toId: 'fTo', labelId: 'drp-label', onApply: 'applyFilter',
  };

  function _ymd(d) {
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function _parse(s) {
    if (!s) return null;
    const [y,m,d] = s.split('-').map(Number);
    return new Date(y, m-1, d);
  }
  function _fmt(d) {
    if (!d) return '—';
    return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')+'.';
  }
  function _sod(d) { const r=new Date(d); r.setHours(0,0,0,0); return r; }
  function _addDays(d, n) { const r=new Date(d); r.setDate(r.getDate()+n); return r; }
  function _startOfWeek(d) { const r=new Date(d); r.setDate(r.getDate()-r.getDay()); return _sod(r); }
  function _endOfWeek(d)   { return _addDays(_startOfWeek(d), 6); }
  function _startOfMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
  function _endOfMonth(d)  { return new Date(d.getFullYear(), d.getMonth()+1, 0); }
  function _startOfQuarter(d){ const q=Math.floor(d.getMonth()/3); return new Date(d.getFullYear(), q*3, 1); }
  function _endOfQuarter(d)  { const q=Math.floor(d.getMonth()/3); return new Date(d.getFullYear(), q*3+3, 0); }
  function _startOfYear(d) { return new Date(d.getFullYear(), 0, 1); }
  function _endOfYear(d)   { return new Date(d.getFullYear(), 11, 31); }

  function _presetRange(key) {
    const today = _sod(new Date());
    switch(key) {
      case 'thisweek':    return { s:_startOfWeek(today), e:_endOfWeek(today) };
      case 'lastweek':    { const sm=_addDays(_startOfWeek(today),-7); return { s:sm, e:_addDays(sm,6) }; }
      case 'last7':       return { s:_addDays(today,-7), e:_addDays(today,-1) };
      case 'thismonth':   return { s:_startOfMonth(today), e:_endOfMonth(today) };
      case 'lastmonth':   { const lm=new Date(today.getFullYear(), today.getMonth()-1, 1); return { s:lm, e:_endOfMonth(lm) }; }
      case 'nextmonth':   { const nm=new Date(today.getFullYear(), today.getMonth()+1, 1); return { s:nm, e:_endOfMonth(nm) }; }
      case 'last30':      return { s:_addDays(today,-30), e:_addDays(today,-1) };
      case 'thisquarter': return { s:_startOfQuarter(today), e:_endOfQuarter(today) };
      case 'lastquarter': { const lqs=new Date(today.getFullYear(), Math.floor(today.getMonth()/3)*3-3, 1); return { s:lqs, e:_endOfQuarter(lqs) }; }
      case 'nextquarter': { const nqs=new Date(today.getFullYear(), Math.floor(today.getMonth()/3)*3+3, 1); return { s:nqs, e:_endOfQuarter(nqs) }; }
      case 'thisyear':    return { s:_startOfYear(today), e:_endOfYear(today) };
    }
    return null;
  }

  function _updateChips() {
    const cf = document.getElementById('drp-chip-from');
    const ct = document.getElementById('drp-chip-to');
    if (cf) { cf.textContent = _fmt(DRP.start); cf.classList.toggle('active', DRP.picking==='from'); }
    if (ct) { ct.textContent = _fmt(DRP.end);   ct.classList.toggle('active', DRP.picking==='to'); }
    const lbl = document.getElementById(DRP.labelId);
    if (lbl) {
      if (DRP.start && DRP.end) lbl.textContent = _fmt(DRP.start)+' ~ '+_fmt(DRP.end);
      else if (DRP.start) lbl.textContent = _fmt(DRP.start)+' ~ '+DRP.openEnd;
      else lbl.textContent = '기간 선택';
    }
  }

  function _renderCals() {
    const ly = DRP.viewYear, lm = DRP.viewMonth;
    const ry = lm === 11 ? ly+1 : ly;
    const rm = lm === 11 ? 0 : lm+1;
    document.getElementById('drp-cal-title-l').textContent = ly+'년 '+(lm+1)+'월';
    document.getElementById('drp-cal-title-r').textContent = ry+'년 '+(rm+1)+'월';
    document.getElementById('drp-cal-l').innerHTML = _buildCal(ly, lm);
    document.getElementById('drp-cal-r').innerHTML = _buildCal(ry, rm);
  }

  // 이벤트 위임: popup 컨테이너 하나에 한 번만 등록, 재렌더 후에도 유지됨
  (function() {
    const popup = document.getElementById('drp-popup');
    if (!popup) return;
    popup.addEventListener('mouseover', function(e) {
      const day = e.target.closest('.drp-day:not(.empty)');
      if (!day || !DRP.start || DRP.end) return;
      const ds = day.dataset.date;
      if (DRP.hover && _ymd(DRP.hover) === ds) return; // 같은 날 중복 렌더 방지
      DRP.hover = _parse(ds);
      _renderCals();
    });
    popup.addEventListener('mouseleave', function() {
      if (DRP.start && !DRP.end && DRP.hover) {
        DRP.hover = null;
        _renderCals();
      }
    });
  })();

  function _buildCal(y, m) {
    const today = _sod(new Date());
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m+1, 0).getDate();
    const S = DRP.start ? _sod(DRP.start) : null;
    const hov = (DRP.hover && DRP.start && !DRP.end) ? _sod(DRP.hover) : null;
    const E = DRP.end ? _sod(DRP.end) : hov;
    const rangeS = S && E ? (S <= E ? S : E) : S;
    const rangeE = S && E ? (S <= E ? E : S) : null;

    let html = '<div class="drp-cal-grid">';
    ['일','월','화','수','목','금','토'].forEach(function(day) { html += '<div class="drp-dow">'+day+'</div>'; });
    for (let i=0; i<firstDay; i++) html += '<div class="drp-day empty"></div>';
    for (let d=1; d<=daysInMonth; d++) {
      const dt = _sod(new Date(y, m, d));
      const ds = _ymd(dt);
      let cls = 'drp-day';
      if (dt.getTime() === today.getTime()) cls += ' today';
      const isStart = S && dt.getTime() === S.getTime();
      const isEnd   = rangeE && dt.getTime() === rangeE.getTime();
      const inRange = rangeS && rangeE && dt > rangeS && dt < rangeE;
      if (isStart) cls += ' start';
      if (isEnd)   cls += ' end';
      if (inRange || (isStart && rangeE) || (isEnd && rangeS)) cls += ' in-range';
      html += '<div class="'+cls+'" data-date="'+ds+'" onclick="drpDayClick(\''+ds+'\')">'+d+'</div>';
    }
    html += '</div>';
    return html;
  }

  window.drpOpen = function(cfg) {
    cfg = cfg || {};
    const triggerId = cfg.trigger || 'drp-trigger';
    DRP.fromId  = cfg.from  || 'fFrom';
    DRP.toId    = cfg.to    || 'fTo';
    DRP.labelId = cfg.label || 'drp-label';
    DRP.onApply = cfg.onApply || 'applyFilter';
    // 종료일이 비어있을 때 라벨에 쓸 문구 — 프로젝트일지 '일지' 탭은 기본 종료일이 없어 "~ 계속"으로 표시(2026-10-23)
    DRP.openEnd = cfg.openEnd || '—';
    const popup = document.getElementById('drp-popup');
    const trigger = document.getElementById(triggerId);
    if (!popup || !trigger) return;
    const fv = document.getElementById(DRP.fromId) ? document.getElementById(DRP.fromId).value : '';
    const tv = document.getElementById(DRP.toId)   ? document.getElementById(DRP.toId).value   : '';
    DRP.start = fv ? _parse(fv) : null;
    DRP.end   = tv ? _parse(tv) : null;
    DRP.hover = null;
    DRP.picking = 'from';
    DRP.activePreset = null;
    const base = DRP.start || new Date();
    DRP.viewYear  = base.getFullYear();
    DRP.viewMonth = base.getMonth();
    const rect = trigger.getBoundingClientRect();
    const backdrop = document.getElementById('drp-backdrop');
    if (backdrop) backdrop.style.display = 'block';
    popup.style.display = 'block';
    _updateChips();
    _renderCals();
    document.querySelectorAll('.drp-preset').forEach(function(b){ b.classList.remove('active'); });
    // 화면 배율이 높아 뷰포트(브라우저 표시 영역)가 CSS px 기준으로 작아지면, 아래로 펼친 팝업이
    // 화면 밑으로 넘쳐서 닫기(×)/확인 버튼이 있는 하단이 통째로 안 보이는 문제가 있었다 —
    // 실제 크기를 잰 뒤 아래쪽에 안 들어가면 트리거 위쪽으로 뒤집어 열고, 위쪽마저 모자라면
    // 화면 안에 들어오도록 위치를 눌러준다(2026-09-14, 사용자 리포트 — 표준 팝오버 flip 패턴).
    const margin = 6;
    const popupH = popup.offsetHeight;
    let top = rect.bottom + window.scrollY + margin;
    const overflowsBelow = rect.bottom + popupH + margin > window.innerHeight;
    if (overflowsBelow) {
      const aboveTop = rect.top + window.scrollY - popupH - margin;
      top = aboveTop >= window.scrollY + margin
        ? aboveTop
        : Math.max(window.scrollY + margin, window.scrollY + window.innerHeight - popupH - margin);
    }
    popup.style.top  = top + 'px';
    popup.style.left = Math.min(rect.left + window.scrollX, window.innerWidth - 690)+'px';
  };

  window.drpClose = function() {
    const popup = document.getElementById('drp-popup');
    if (popup) popup.style.display = 'none';
    const backdrop = document.getElementById('drp-backdrop');
    if (backdrop) backdrop.style.display = 'none';
  };
  window.drpCancel = window.drpClose;

  window.drpConfirm = function() {
    const s = DRP.start ? _ymd(DRP.start) : '';
    const e = DRP.end   ? _ymd(DRP.end)   : s;
    const fFrom = document.getElementById(DRP.fromId);
    const fTo   = document.getElementById(DRP.toId);
    if (fFrom) fFrom.value = s;
    if (fTo)   fTo.value   = e;
    _updateChips();
    drpClose();
    if (typeof window[DRP.onApply] === 'function') window[DRP.onApply]();
  };

  window.drpChipClick = function(which) {
    DRP.picking = which;
    _updateChips();
  };

  window.drpDayClick = function(ds) {
    const dt = _parse(ds);
    if (!DRP.start || DRP.end) {
      DRP.start = dt; DRP.end = null; DRP.hover = null; DRP.picking = 'to';
    } else {
      if (dt < DRP.start) { DRP.end = DRP.start; DRP.start = dt; }
      else DRP.end = dt;
      DRP.picking = 'from';
    }
    DRP.activePreset = null;
    document.querySelectorAll('.drp-preset').forEach(function(b){ b.classList.remove('active'); });
    _updateChips();
    _renderCals();
  };

  window.drpPrevMonth = function() {
    if (DRP.viewMonth === 0) { DRP.viewYear--; DRP.viewMonth = 11; }
    else DRP.viewMonth--;
    _renderCals();
  };
  window.drpNextMonth = function() {
    if (DRP.viewMonth === 11) { DRP.viewYear++; DRP.viewMonth = 0; }
    else DRP.viewMonth++;
    _renderCals();
  };

  document.addEventListener('click', function(e) {
    const btn = e.target.closest('.drp-preset');
    if (!btn) return;
    const key = btn.dataset.preset;
    const r = _presetRange(key);
    if (!r) return;
    DRP.start = r.s; DRP.end = r.e; DRP.hover = null; DRP.picking = 'from';
    DRP.activePreset = key;
    DRP.viewYear  = r.s.getFullYear();
    DRP.viewMonth = r.s.getMonth();
    document.querySelectorAll('.drp-preset').forEach(function(b){ b.classList.remove('active'); });
    btn.classList.add('active');
    _updateChips();
    _renderCals();
  });

  // ESC로 닫기 — × 버튼이 화면 밖으로 밀려도(배율 높을 때) 최소한 이걸로는 닫을 수 있게 하는
  // 안전망. 배경(drp-backdrop) 클릭도 같은 이유로 drpCancel을 호출하도록 index.html에서 연결
  // 해뒀다(2026-09-14, 사용자 리포트).
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    const popup = document.getElementById('drp-popup');
    if (popup && popup.style.display === 'block') drpCancel();
  });
})();

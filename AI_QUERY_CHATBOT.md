# AI 데이터 질의 챗봇 — 설계

자연어로 캠페인·정산 데이터를 묻는 **tool-calling 챗봇**.

**구현 현황(2026-11-05):** 1차 구현 완료·미배포.
- Functions `aiQuery`(dashboard-functions, 커밋 478a429) / 클라 `aichat.js`+`index.html`(커밋 d429997).
- 도구 **3종 노출**: `queryCampaigns`·`listCampaigns`·`getCampaign`. **`queryTax`는 다음 단계로 보류**(세금계산서 공급가액 기준이 아직 미결 — `project_tax_supply_basis`. 금액 틀릴 위험이라 뺌).
- **배포 전 필요:** ① `firebase functions:secrets:set ANTHROPIC_API_KEY` ② functions 배포 ③ 대시보드 Netlify 수동 배포.

> 핵심 한 줄: **AI는 "어떤 집계함수를 어떤 조건으로 부를지"만 판단하고, 숫자 계산은 기존 검증 함수가 한다.** → 정산탭과 100% 일치, 금액 환각 불가.

---

## 1. 데이터 흐름

```
[클라 챗봇 위젯]
   │ 질문 텍스트 + 최근 5턴 대화
   ▼
[Cloud Functions /ai-query]           ← Claude API 키는 여기 env에만
   │ system 프롬프트 + 도구 스키마(캐싱) + 대화
   ▼
[Claude API]  ── tool_use ──▶  "queryCampaigns({month,bonbu,product})" 같은 '조건'만 반환
   │
   ▼
[Functions가 도구 실행]  = 클라가 넘긴 데이터 위에서 기존 집계함수 호출
   │ 결과(건수·금액 등)
   ▼
[Claude API]  결과를 문장+표로 정리
   ▼
[클라에 응답]  +  [Firestore `aiQueries`에 질의 로그 기록]
```

**집계 아키텍처 = A안 확정.** 클라가 이미 `DATA/TAX_DATA/...`를 Firestore 구독으로 들고 있으므로,
**도구 실행(집계)은 클라에서, Functions는 "Claude 왕복 + 로깅"만 담당**한다.
- 이유: 집계함수(`_stlAmt`·`_campKpiMonth` 등)가 클라에 있어 그대로 재사용 → 숫자 일관성 보장, 서버 포팅 중복 없음, 출시 빠름. 챗봇이 대시보드 안 위젯이라 "클라가 떠 있어야 함"도 제약이 아님.
- 대안(B: Functions가 데이터 받아 서버 집계)은 함수 포팅 중복·로직 불일치 위험으로 기각. 헤드리스 동작이 필요해지면 그때 재검토.

**루프 상세(A안):** 클라가 질문+대화를 Functions로 보냄 → Functions가 Claude 호출(도구 스키마 전달) → Claude가 `tool_use`(조건)를 반환 → Functions가 클라에 "이 도구를 이 조건으로 실행하라" 전달 → **클라가 집계함수 실행** → 결과를 Functions 통해 Claude에 반송 → Claude가 최종 문장 생성. (왕복 2회)

---

## 2. 도구 (읽기 전용, 기존 함수 경유)

AI에게 노출하는 4개. 내부 함수를 직접 주지 않고 **조건만 받는 얇은 래퍼**.

### `queryCampaigns` — 집계 (주력, 질문의 ~80%)
```
입력:  month | monthRange, bonbu, team, 담당자, 광고주, 브랜드, media, product,
       perfEntered(bool), status
       groupBy: team | month | 광고주 | media | product | none
출력(그룹별): 건수, 취급고, 대행료, 매출, 매입, 마진, 마진율, 발송량, CTR, 전환
```
- 내부: `DATA.filter(조건, status!=='삭제')` → 각 건 `_stlAmt(c)` 합산.
- 월 기준: `_campKpiMonth(c)` (CPA=정산월 stlMonth, 그 외 집행일 c.date).
- 금액 매핑: `_stlAmt(c)` → `amt`(취급고) `agFee`(대행료) `rev`(매출) `buyAmt`(매입) `prf`(마진) `prfRate`(마진율).
- 발송량 = `c.sent`.

### `listCampaigns` — 개별 명단 (최대 N건, 기본 20)
```
입력:  queryCampaigns와 동일 조건
출력:  캠페인명(_cName), 상품, 발송일, 담당, 상태, 취급고, 성과입력여부
```
- "성과 안 넣은 캠페인", "르노 10월 캠페인 목록" 등 숫자 아닌 명단용.

### `queryTax` — 세금계산서 집계
```
입력:  month, status(발행완료|미발행), taxType(광고주|매체), 광고주
출력:  건수, 공급가액, 부가세
```
- 미발행 = `_taxIsSettled(c)` 이면서 `TAX_DATA`에 해당 taxType 미생성 (기존 auto-gen 로직 재사용).

### `getCampaign` — 단건 상세
```
입력:  campaignId | (광고주+발송일+브랜드 등으로 특정)
출력:  기본정보 + 성과지표 + 발송문구(c.msg) + 검수완료문구(c.msgFinal)
```
- "랜딩 링크 알려줘" → 문구 속 URL을 **정규식으로 추출**(`_linkify` 방식, AI 판단 없이 정확). URL 여러 개/애매하면 AI가 읽고 **추정**(사실 아님 표시).
- "왜 성과 안 나왔어?" → 동종(카테고리/매체/타겟) 평균 대비 CTR·발송량·타겟·발송일시로 **가설 제시**(정답 아님, "~로 보입니다").

---

## 3. 가드레일

- **raw 배열 통째 노출 금지.** 반드시 도구(집계함수) 경유. 이유: 집계규칙(CPA 정산월·삭제제외·소속 재분류·상품별 분기) 보존, 토큰, 환각 방지.
- **🔒 노출 금지 필드(화이트리스트로 관리):**
  - `USERS.pw` **(평문 비밀번호 — 절대)**, `USERS.perms` 등 인증/권한 내부값
  - 도구 출력은 **허용 필드만 명시적으로 골라서** 반환(기본 전체 반환 금지).
- **쓰기 요청 거절** — "조회만 가능해요. 등록/수정은 해당 화면의 버튼으로 해주세요."
- **못 하면 지어내지 말 것** — "못 한다 + 이유" 응답 + `noToolMatch` 로깅.
- **추론은 '가설+근거숫자'로** — 단정 금지. DB 밖 원인(소재·시장)은 모른다고 명시.
- **모호하면 되묻기** — "잘 나가는 = 취급고 기준으로 볼까요?"

---

## 4. 대화·비용

- UI: 우하단 떠다니는 버튼(모든 화면), 말풍선 챗, `+ 새 대화`(수동 리셋).
- **맥락 기억:** 직전 대화를 같이 보내 "그럼 11월은?"처럼 조건 상속.
- **슬라이딩 윈도우:** 최근 5턴만 유지(오래된 건 폐기).
- **프롬프트 캐싱:** system + 도구 스키마(고정부) 캐시 → 매 턴 거의 공짜.
- 하루 리셋: 선택적 안전 상한.
- 예상 비용: 질문 1건 ≈ 입력 2~4천 토큰 → **건당 1원 안팎.** 사내 사용량이면 하루 몇백 원.

---

## 5. 질의 로그 `aiQueries` (Firestore)

```js
{
  id,
  userId, userName, bonbu, dept,     // 누가
  question,            // 원문 ★ 취합 대상
  conversationId, turnIndex,
  toolCalled,          // 'queryCampaigns' | ... | null
  toolArgs,            // AI가 해석한 조건
  resolved,            // 도구로 답했나
  noToolMatch,         // ★ 아무 도구도 못 고름 = 새 도구 필요 신호
  resultMeta,          // 결과 요약(건수 등). 원본 데이터는 저장 X
  createdAt, logDate,
  latencyMs, tokensIn, tokensOut, error
}
```
- **읽기 질문만** 로깅.
- 열람 권한: 본인 / yoonhee·admin 전체 (추후 확정).
- 활용: ① 네가 보고 도구 추가 ② few-shot 예시로 라우팅 개선 ③ **주간 "미답변 TOP" 자동 요약** → 다음 도구 로드맵.
  - ⚠️ Claude가 이 로그로 자동 재학습하진 않음. 사람이 분석/예시화하는 구조.

---

## 6. 구현 순서

1. **Functions `/ai-query` 엔드포인트** — Claude API 왕복(도구 스키마 전달 → tool_use 수신 → 도구결과 반송 → 최종문장). API 키 env. 슬랙봇 인프라 재활용.
2. **도구 실행기(클라)** — `queryCampaigns` 먼저(80% 커버). `_stlAmt`·`_campKpiMonth` 재사용. 출력 필드 화이트리스트.
3. **챗봇 위젯 UI** — 우하단 버튼 + 말풍선 + 새 대화 + 5턴 윈도우. (미리보기 참고)
4. **`aiQueries` 로깅** — 1~3과 함께.
5. 안정화 후 `listCampaigns` → `queryTax` → `getCampaign` 순 확장.
6. (추후) 미답변 주간 요약, 질의로그 분석 미니 화면.

---

## 참고
- 미리보기(2026-11-05): 검색바형 `claude.ai/artifact/6uFY6ZRHym2Gvcq6QXMTuE` · 챗봇형 `claude.ai/artifact/5MSUJvJcbwWgdS7X51hq72`
- 관련 함수: `_stlAmt`(script.js:8350), `_campKpiMonth`(8533), `_taxIsSettled`(10367), `_cName`(2386), `_linkify`
- 인프라: Cloud Functions = `Desktop/dashboard-functions`(GitHub soong-cmyk/dashboard-functions, private)
- ⚠️ 보안 현황: Firestore 규칙 열림 + 평문 비번 → 화이트리스트가 더욱 중요. (`project_security_auth_hardening`)

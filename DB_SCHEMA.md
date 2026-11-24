# Firestore DB Schema

총 **36개** 컬렉션 (운영 데이터 · 삭제 백업 · 사용현황 · 프로젝트 일지 · AI · 서버 전용). 폐기된 `pipeline` 포함.

> **보정 이력 (2026-11-23)** — 코드(`*.js`, `dashboard-functions/functions/index.js`)의 실제 저장 필드와 대조
> - 누락 컬렉션 15개 추가: `deleted_sellers` `deleted_media` `errorEvents` `aiQueries` `aiRules`
>   `projectLogs` `projectLogHistory` `projectLogImages` `projectLogComments` `projectLogDeleted` `projectLogTasks` `projectGoals`
>   `quickWriteEvents`, 서버 전용 `userAuth` `perfReminders`
> - `users.pw` → 비밀번호는 서버 전용 `userAuth`에 bcrypt 해시로 이전(로그인 시 `users.pw` 평문은 삭제됨)
> - `sellers`: `brands[].contractYm`, `revBonbu`(매출귀속본부 이력) 추가 / `media`: `taxYn`, `bankUpdatedAt` 추가
> - `settings/campaignYears` 문서 추가 / `notifications.meta` 필드·프로젝트 일지 알림 유형 추가
>
> **보정 이력 (2026-07-31)**
> - 필드 의미 오류 5건 수정: `content` `promo` `adpromo` `target` `dtarget`
> - 누락 컬렉션 5개 추가: `screenVisits` `screenStatsDaily` `filterStatsDaily` `errorStatsDaily` `actionStatsDaily`
> - `settings` 하위 문서 4종으로 정정 (기존 문서엔 1종만 기재)
> - `pipeline` 및 `settings/pipeline_targets` 폐기 표기
> - `campaigns.dept`의 실제 역할(폴백) 정정, `contract`(레거시 필드) 추가

---

## 1. `users` — 사용자

문서 ID: `u.id`

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 로그인 ID |
| pw | string | ⚠ 레거시. 비밀번호는 서버 전용 `userAuth`(bcrypt 해시)로 이전됨 — 로그인 성공 시 이 필드는 삭제된다. 신규 코드에서 읽거나 쓰지 말 것 |
| name | string | 이름 — **캠페인 `ops`와 매칭되는 키** |
| bonbu | string | 본부 (`1본부` \| `2본부` \| `3본부`) |
| dept | string | 팀 (`1팀` \| `2팀` \| `3팀`) |
| rank | string | 직급 (`일반` \| `팀장` \| `실장` \| `본부장` \| `이사` \| `대표이사`) |
| isAdmin | boolean | 관리자 여부 |
| perms | object | 권한 (`{ ops: true }`) — 실사용 권한은 `ops` 하나 |

> 조직 구조는 코드 상수 `ORG_STRUCTURE`에 정의: 1본부(1·2·3팀) / 2본부(1팀) / 3본부(1팀)
> 직급 서열은 `RANK_LEVEL` 상수 (1=대표이사 ~ 6=일반)

---

## 2. `loginHistory` — 로그인 기록

문서 ID: 자동생성 (add)

| 필드 | 타입 | 설명 |
|------|------|------|
| userId | string | 사용자 ID |
| name | string | 사용자 이름 |
| dept | string | 본부+팀 (예: `1본부 1팀`) |
| loginAt | Timestamp | 로그인 일시 (serverTimestamp) |

---

## 3. `history` — 캠페인 수정 이력

문서 ID: `entry.id` (`timestamp_random`)

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 이력 고유 ID |
| campaignId | string | 연결된 캠페인 ID |
| who | string | 변경자 이름 |
| when | string | 변경 일시 (`YYYY-MM-DD HH:mm`) |
| type | string | 이벤트 유형 (`register` \| `field` \| `check` \| `perf`) |
| field | string\|null | 변경된 필드 키 |
| before | string\|null | 변경 전 값 |
| after | string\|null | 변경 후 값 |

> ⚠ 이 컬렉션명은 **캠페인 수정 이력**으로 이미 사용 중이다. 신규 기능에서 `history`를 재사용하지 말 것.

---

## 4. `campaigns` — 캠페인

문서 ID: `c.id` (`C-YYYY-NNNN`) — YYYY = **등록하는 날의 연도**, NNNN = 그 해 순번(연도마다 0001부터). 생성 함수 `_campNewId()` (2026-11-24 이전엔 연도가 2026으로 고정)

### 기본 정보

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 캠페인 ID |
| regDate | string | 등록일 (`YYYY-MM-DD`) |
| **promo** | string | **광고목적** (예: 여름할인이벤트, 신규회원모집) — 폼 id는 `r_adpromo`/`e_adpromo`이나 저장 필드는 `promo` |
| **cat** | string | **업종 카테고리** — 브랜드 선택 시 `sellers.brands[].cat`에서 **자동 상속** |
| date | string | 시작일 (집행일) |
| dateEnd | string | 종료일 (DA 전용) |
| media | string | 매체사명 — **단일값** |
| product | string | 상품 (`PRODUCT_LIST` 10종 중 1) |
| seller | string | 매출처 (광고주/대행사/랩사) |
| contract | string | 계약주체 — ⚠ 레거시. 상세보기에서 표시만 하고 등록/수정 폼에 입력 UI 없음(신규 값 채워지지 않음) |
| **adv** | string | 광고주 — ⚠ **등록 시 `seller`와 동일값으로 저장** (`adv: r_seller.value`). 실질적으로 미분리 |
| **content** | string | **브랜드명** — `sellers.brands[].name`에서 선택, 목록에 없는 값 자유입력도 가능 (`FIELD_LABELS.content = '브랜드'`) |
| dept | string | 등록 시 담당자(`ops`) 소속으로 저장되지만, 조회·집계의 주 기준은 아님 (아래 주석 참조) |
| ops | string | 담당자 이름 — **조직 귀속의 실제 기준** |
| regUser | string | 등록자 ID |
| status | string | 상태 (4단계, 아래 참조) |
| testOk | boolean | 테스트 완료 여부 |
| sent | boolean | 성과입력대기 체크 여부 |

> **조직 귀속 방식**: 조회·집계는 `USERS.find(u => u.name === c.ops)`로 담당자를 찾아
> 그 사용자의 현재 `bonbu`/`dept`를 우선 사용한다. `campaigns.dept`는 담당자가 `USERS`에서
> 매칭되지 않을 때(예: 계정 삭제 등)의 **폴백**으로만 쓰인다 (script.js 캘린더/캠페인목록
> 팀 필터, 정산화면 부서 표시 등 3곳). 신규 기능도 `ops`→`USERS` 조인을 기본으로 하고,
> `dept`는 폴백 용도로만 참조해야 기존 집계와 숫자가 일치한다.

> **캠페인명은 저장되지 않는다.** 표시 시 `_cName()`이 `브랜드_매체` 형식으로 매번 생성한다.

> ❌ **`adpromo` 필드는 존재하지 않는다.** DOM id(`r_adpromo`/`e_adpromo`)일 뿐이며 저장은 `promo`로 이루어진다.

### 상태 (4단계)

```javascript
const steps = ['부킹확정', '테스트완료', '성과입력대기', '성과입력완료'];
```

**등록 시 초기 상태가 상품별로 다르다:**

| 상품 | 초기 상태 |
|---|---|
| 문자류 (MMS·LMS·실시간 발송·PUSH·카톡MSG) | `부킹확정` |
| DA·IPTV | `성과입력대기` |
| CPA | `성과입력대기` |
| 퍼미션콜 | `성과입력완료` |
| CPS | `성과입력완료` |

### 타겟팅·소재

| 필드 | 타입 | 설명 |
|------|------|------|
| **target** | string | **타겟조건** (⚠ 목표가 아님, `FIELD_LABELS.target='타겟조건'`) |
| **dtarget** | string | **디타겟조건** (제외 조건) |
| msg | string | 발송문구 |
| msgFinal | string | 검수완료문구 |
| note | string | 비고 |

> ⚠ **KPI 목표를 저장하는 필드는 campaigns에 존재하지 않는다.**
> `target`/`dtarget`은 발송 타겟팅 조건이며, `openEditTarget()`에서 발송문구와 함께 편집된다.

### 성과 지표

| 필드 | 타입 | 설명 |
|------|------|------|
| actual | number | 실발송수량 |
| clicks | number | 클릭수 |
| ctr | number | CTR (%) |
| db | number | DB등록수 — ⚠ 광고주마다 의미가 다름 (체험단 신청 / 상담DB / 가입신청 등) |
| dbr | number | DB등록률 (%) |

### 정산 (공통)

| 필드 | 타입 | 설명 |
|------|------|------|
| sellUnit | number | 매출단가 |
| **disc** | number | **할인단가 (원/건)** — ⚠ 차감 금액이 아니라 **매출단가를 대체하는 단가**. `eu = disc > 0 ? disc : sellUnit` |
| qty | number | 발송예약수량(정산예정수량) — CPA·CPS는 0으로 저장 |
| svc | number | 서비스 수량 — CPA·CPS는 0으로 저장 |
| billBase | string | 청구기준 (레거시) |
| sellBillBase | string | 매출정산기준 (`actual` \| `sched`) — DA·PC·CPA·CPS는 `''` |
| buyBillBase | string | 매입정산기준 (`actual` \| `sched`) — DA·PC·CPA·CPS는 `''` |
| svcApplyAdv | boolean | 서비스수량 적용(광고주) |
| svcApplyMedia | boolean | 서비스수량 적용(매체) |
| comm | number | 수수료율 (%) |
| buyUnit | number | 매입단가 |
| agrate | number | 대행사 수수료율 (%) |
| adcostFixed | number\|null | 광고비(확정, 수동입력) — DA·PC·CPS는 `null` |
| amtFixed | number\|null | 실청구액(확정, 수동입력) — DA·PC·CPA·CPS는 `null` |
| buyAmtFixed | number\|null | 매입액(확정, 수동입력) |
| revFixed | number | 매출수익(확정, 수동입력) |
| profitFixed | number | 이익(확정) — CPS에서는 브레인큐브 수익 고정값으로도 사용 |

### 상품별 전용 필드

| 필드 | 타입 | 설명 |
|------|------|------|
| daAdcost | number | DA 광고비 |
| daBillBase | number | DA 청구기준 |
| daFeeYn | boolean | DA 수수료 여부 |
| daImage | string | DA 이미지 URL |
| daImp | number | DA 노출수 |
| daClick | number | DA 클릭수 |
| daConv | number | DA 전환수 |
| daRev | number | DA 매출 |
| cpaFeeYn | boolean | CPA 수수료 여부 |
| pcAdvUnit | number | 퍼미션콜 광고주 단가 |
| pcOhcCost | number | 퍼미션콜 OHC 비용 |
| pcDnuUnit | number | 퍼미션콜 DNU 단가 |
| pcInflow | number | 퍼미션콜 유입수 |
| pcAgree | number | 퍼미션콜 동의수 |
| cpsFinalSales | number | CPS 최종정산매출 (거래액) |
| cpsTotalComm | number | CPS 총수수료 (**= 광고비 기준값**) |
| cpsMediaComm | number | CPS 매체수수료 |
| stlMonth | string | CPS 정산월 (`YYYY-MM`) |

### 정산 처리 상태

| 필드 | 타입 | 설명 |
|------|------|------|
| invoiceOut | boolean | 매출계산서발행 여부 |
| payIn | boolean | 입금 완료 여부 |
| invoiceIn | boolean | 매입계산서발행 여부 |
| payOut | boolean | 지급 완료 여부 |
| confirmAdv | boolean | 담당자확인(광고주) |
| confirmMedia | boolean | 담당자확인(매체) |
| taxAdvReq | boolean | 광고주 세금계산서 발행 요청 여부 |
| taxMediaReq | boolean | 매체사 세금계산서 발행 요청 여부 |

### 💡 금액 계산은 반드시 `_stlAmt()` / `_stlHas()` / `_campAdcost()` 사용

상품 5갈래 분기 + 확정값 우선순위 + 청구기준 + 서비스수량 차감 규칙이 얽혀 있으므로
**직접 계산하지 말 것.**

```javascript
_stlHas(c)     // 정산 가능 여부 (상품별 필수값 존재 확인)
_stlAmt(c)     // { actual, qty, eu, adc, amt, adcVat, buyAmt, buyVat, stlRate, agFee, prf, prfRate }
_campAdcost(c) // 조회·집계 화면 공용 광고비 (_stlAmt 재사용 + adcostFixed 단독입력 케이스 보정)
```

| 상품 | `adc` | `amt` |
|---|---|---|
| 문자류 | `adcostFixed ?? 정산수량 × sellUnit` | `amtFixed ?? 정산수량 × eu` |
| DA·IPTV | `daAdcost` | = adc |
| 퍼미션콜 | `pcAgree × pcAdvUnit` | = adc |
| CPA | `adcostFixed \|\| (db\|\|qty) × sellUnit` | = adc |
| **CPS** | `cpsFinalSales` (거래액) | `cpsTotalComm` (총수수료) |

- **정산 화면 기준값** = `amt ?? adc` (할인단가 반영)
- **조회·집계 화면 기준값** = `_campAdcost(c)` (CPS만 `amt`, 나머지 `adc`)
- `_stlHas()`는 `qty`/`sellUnit`(또는 CPA의 `db`/`qty`) 존재 여부만 보므로, 그 기준 필드가 0인데
  `adcostFixed`만 수동입력해둔 캠페인을 놓친다 — `_campAdcost()`는 이 경우를 우회 보정한다.

---

## 5. `deleted_campaigns` — 삭제된 캠페인

문서 ID: `del_{c.id}_{timestamp}`

campaigns 컬렉션과 동일한 필드 + 아래 추가:

| 필드 | 타입 | 설명 |
|------|------|------|
| deletedAt | string | 삭제 일시 (ISO 8601) |
| deletedBy | string | 삭제자 이름 |

---

## 6. `sellers` — 매출처 (광고주/대행사/랩사)

문서 ID: `s.company` (슬래시 → 언더스코어)

| 필드 | 타입 | 설명 |
|------|------|------|
| type | string | `광고주` \| `대행사` \| `랩사` |
| company | string | 업체명 |
| agrate | number | 수수료율 (대행사/랩사 전용) |
| brands | array | 브랜드 목록 `[{ name, cat, contractYm }]` — **`campaigns.content`의 소스**. `contractYm`은 계약 시작월(`YYYY-MM`, 없으면 null) |
| revBonbu | array | 매출귀속본부 이력 `[{ brand, ym, bonbu }]` — `ym`(`YYYY-MM`)부터 그 광고주(또는 `brand`가 있으면 그 브랜드) 매출을 `bonbu`로 귀속. KPI/매출현황에만 반영 |

> 브랜드 선택 시 `cat`(업종)이 캠페인에 자동 상속된다.
> 이름을 바꾸면 "삭제 후 재생성"으로 처리되므로, 삭제 전에 항상 `deleted_sellers`에 백업한다.

---

## 6-1. `deleted_sellers` — 삭제·이름변경 전 매출처 백업

문서 ID: `del_{company}_{timestamp}` (슬래시 → 언더스코어)

`sellers` 문서를 그대로 복사해 저장한다. 이름 변경(삭제 후 재생성)이 중간에 끊겨도 복구할 수 있게 하는 안전망(2026-09-22).

---

## 7. `media` — 매체사

문서 ID: `m.company` (슬래시 → 언더스코어)

| 필드 | 타입 | 설명 |
|------|------|------|
| company | string | 매체사명 |
| type | string | `매체사` |
| active | boolean | 활성 여부 |
| invoiceTo | string | 청구처 (법인명/상호명) |
| unit | number | 단가 |
| c1Base / c1Req / c1Adj / c1Reason | number/string | 수수료1 기준·요청·조정·사유 |
| note1 | string | 메모1 |
| c2Base / c2Req / c2Adj / c2Reason | number/string | 수수료2 기준·요청·조정·사유 |
| note2 | string | 메모2 |
| excTarget | string | 예외 대상 |
| excAdj | number | 예외 조정 |
| cpsRate | number | CPS 수수료율 (쿠팡용, %) |
| naverCpsRate | number | CPS 수수료율 (네이버용, %) |
| contact | string | 담당자 |
| tel | string | 연락처 |
| bankHolder / bankName / bankAccount | string | 예금주·은행·계좌 |
| bankUpdatedAt | string | 계좌 변경 표시 (예: `2026년 11월 변경`, 처음 입력이면 `''`) |
| taxYn | boolean | 세금계산서 발행 대상 여부 (기본 true) |
| createdAt | string | 등록일 |

> 캠페인(`campaigns.media`)·프로젝트 일지(`projectLogs.media`/`refMediaNames`)는 매체를 **매체사명 문자열**로 참조한다.
> 이름을 바꾸면 "삭제 후 재생성"으로 처리되며, 삭제 전에 `deleted_media`에 백업한다.

---

## 7-1. `deleted_media` — 삭제·이름변경 전 매체사 백업

문서 ID: `del_{company}_{timestamp}` (슬래시 → 언더스코어)

`media` 문서를 그대로 복사해 저장한다(`deleted_sellers`와 같은 이유).

---

## 8. `mediaLogs` — 매체사 수정 이력

문서 ID: 자동생성 (add)

| 필드 | 타입 | 설명 |
|------|------|------|
| company | string | 매체사명 |
| changedBy | string | 변경자 이름 |
| changedAt | string | 변경 일시 (ISO 8601) |
| changes | array | 변경 항목 `[{ field, label, before, after }]` |

---

## 9. ~~`pipeline` — 영업 파이프라인~~ 🚫 폐기

> **사용하지 않는 컬렉션.** 영업 파이프라인 메뉴는 폐기 확정되어 UI가 주석 처리되었다(2026-07-10).
> **코드는 삭제하지 않고 그대로 남겨두기로 결정함** — `PIPELINE_DATA`가 캠페인 등록 로직
> (`submitReg()`의 `_pendingPipelineConvertId`/`convertedCampaignId`, 파이프라인→캠페인 전환 기능)과
> 얽혀있어 단순 삭제가 어렵기 때문. 신규 개발 시 이 컬렉션 및 관련 코드(`renderPipeline`
> `savePipelineCard` `convertToCampaign` 등)를 참조하지 말 것. **실수로 삭제하지도 말 것** —
> 캠페인 등록 로직이 함께 깨진다.

<details>
<summary>레거시 필드 (참고용)</summary>

문서 ID: `p.id` (`P-YYYY-N`)
`id` `bonbu` `dept` `stage`(MAKEUP\|POTENTIAL\|COMMITMENT\|ACTUAL) `month` `cat` `seller` `brand` `media` `product` `estQty` `estAmt` `memo` `tags` `linkedCampaignId` `archived` `convertedCampaignId` `createdAt`

</details>

---

## 10. `settings` — 설정

문서 ID가 고정된 **5종의 문서**로 구성된다.

### 10-0. `settings/campaignYears` — 캠페인이 있는 연도 목록

```
{ years: [2025, 2026, ...] }
```

- 캠페인 저장 시 그 집행연도가 없으면 `arrayUnion`으로 추가. 캠페인 전체를 읽지 않고도 연도 선택지를 만들기 위한 초경량 인덱스

### 10-1. `settings/kpi_targets_{year}` — KPI 목표 (연도별)

KPI 메뉴에서 사용. 본부·팀 단위 **매출(이익) 목표**를 월별로 관리.

```
{
  year: '2026',
  bonbus: [
    {
      name: '1본부',
      teams: [
        {
          name: '1팀',
          category: '',
          months: [
            { month: '01', target: 0, prevYear: 0, salesTarget: 0 },
            ... 12개월
          ]
        }
      ]
    }
  ]
}
```

- 실적은 저장하지 않고 `_kpiCalcActual()`이 `DATA`에서 산출. 기본은 **매출** = `_campNetSales(c)`(취급고 − `_stlAmt(c).agFee`), `basis='turnover'`면 **취급고** = `_campTurnover(c)`(실청구액). `target`(매출 KPI)·`prevYear`(전년도 매출)는 매출 기준으로 입력 (2026-10-19~)
- 편집 권한: `isAdmin` 또는 `대표이사`·`이사`·`본부장`

### 10-2. `settings/bep_scenario` — BEP 시나리오

```
{ asis: { ... } }
```

### 10-3. `settings/bep_monthly_{year}` — BEP 월별 (연도별)

```
{ year: '2026', months: { '01': { sga: 0 }, ... } }
```

### 10-4. ~~`settings/pipeline_targets`~~ 🚫 폐기

영업 파이프라인 목표. 메뉴 폐기와 함께 미사용.

<details>
<summary>레거시 구조 (참고용)</summary>

```
{
  depts: [ { name, rows: [{ stage, months: [{ t, a }], total }], sub: [...] } ],
  grand: { name: '광고본부', rows, total }
}
```

</details>

---

## 11. `taxInvoices` — 세금계산서

문서 ID: `String(t.id)` (숫자 ID를 문자열로)

| 필드 | 타입 | 설명 |
|------|------|------|
| id | number | 세금계산서 ID |
| groupId | number\|null | 그룹 ID (묶음 발행 시). 없는 구버전 항목은 `id`를 groupId로 취급 |
| correctionOf | number\|null | 수정발행 시 원본 groupId 참조. 있으면 원본은 대체(취소)된 것으로 간주 |
| taxType | string | `adv` (광고주) \| `media` (매체사) |
| company | string | 업체명 (= 매체사명 or 매출처명) |
| bizName | string | 상호명/법인명 (invoiceTo) |
| createdBy | string | 최초 등록자 이름 (수정발행 시에도 원본 등록자 유지) |
| manager | string | 담당자 이름 |
| month | string | 집행월 (`YYYY년M월`) |
| reqDate | string | 요청일 |
| issueDate | string | 발행일 |
| taxStatus | string | 발행 상태 (`''` 미완료 \| `완료`) |
| payDue | string | 입금 기한 |
| paid | string\|null | 입금 완료 여부 (`완료` \| `null`) |
| payInDate | string\|null | 입금 완료일 |
| unpaid | number\|null | 미입금액 (레거시, 입금완료 처리 시 0으로 리셋) |
| content | string | 품목 |
| supplyAmt | number | 공급가액 |
| vatAmt | number | 부가세 포함 합계액 (`supplyAmt * 1.1` 반올림) |
| contactEmail | string | 담당자 이름/이메일 |
| memo | string | 메모 |
| isRef | boolean | 캠페인 연결로 자동생성된 참조 항목 여부 |
| campaignId | string\|null | 연결된 캠페인 ID |

> `createdAt` 필드는 저장하지 않음 (등록/발행 시각은 `reqDate`/`issueDate`로 관리).
> 수정발행 시 원본 문서는 그대로 둔 채 `correctionOf`로 새 groupId 문서를 추가 저장 — 원본은 `taxDeleteLog`에 사유 `수정`으로 기록 후 삭제.

---

## 12. `taxDeleteLog` — 세금계산서 삭제 이력

문서 ID: 자동생성 (add)

| 필드 | 타입 | 설명 |
|------|------|------|
| deletedAt | string | 삭제 일시 (ISO 8601) |
| deletedBy | string | 삭제자 이름 |
| taxId | number | 원본 세금계산서 ID |
| groupId | string\|null | 그룹 ID |
| taxType | string | `adv` \| `media` |
| company | string | 업체명 |
| bizName | string | 상호명/법인명 |
| month | string | 집행월 |
| content | string | 품목 |
| supplyAmt | number | 공급가액 |
| isRef | boolean | 참조 항목 여부 (항상 false, isRef=true는 저장 안 함) |
| campaignId | string\|null | 연결된 캠페인 ID |

---

## 13. `invoiceImages` — 계산서 이미지

문서 ID: `campaignId`

| 필드 | 타입 | 설명 |
|------|------|------|
| images | array | Base64 이미지 문자열 배열 |
| updatedAt | string | 수정 일시 (ISO 8601) |

> 구버전 호환: `{ data: '...' }` 단일 필드 형태도 읽기 가능 (배열로 변환)
> 클라이언트에서 canvas 리사이즈 + JPEG 압축 후 Base64로 저장한다.
> Firestore 문서 1MB 제한이 있으므로 이미지 수·해상도에 주의.

---

## 14. `notifications` — 알림

문서 ID: `notif_{timestamp}_{random}`

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 알림 ID |
| toUserId | string | 수신자 사용자 ID |
| type | string | 알림 유형 |
| body | string | 알림 내용 텍스트 |
| meta | object | 부가 정보 (예: `{ logId, actorName }`, 기본 `{}`). AI 챗봇의 관리자 요청은 `inAppOnly: true`로 슬랙 전송을 건너뜀 |
| createdAt | string | 생성 일시 (ISO 8601) |
| read | boolean | 읽음 여부 |

**현재 사용 중인 type:**
- 세금계산서: `tax_issue` `tax_issue_cancel` `tax_payment` `tax_payment_cancel` `tax_new` `tax_note_camp`
- 프로젝트 일지: `pl_comment` `pl_mention` `pl_edit` `pl_response` `pl_resolved` `pl_collab`
- 서버 예약 작업(성과 미입력 리마인드)도 이 컬렉션에 문서를 만든다

**저장 함수:** `_fbSaveNotification(toUserId, type, body, meta)`
> 문서가 생기면 Cloud Function `notifyToSlack`이 슬랙 DM으로도 보낸다(인앱 🔔과 같은 문서).

---

## 15. `screenVisits` — 화면 방문 기록 🆕

문서 ID: 자동생성 — **방문 1번 = 문서 1개**

| 필드 | 타입 | 설명 |
|------|------|------|
| screen | string | 화면 키 (`dashboard` `campaigns` 등) |
| userId | string | 사용자 ID |
| enterAt | Date | 진입 시각 |
| durationSec | number | 체류 시간(초) — 30초마다 `increment`로 늘어남 |
| date | string | 진입한 날짜 (`YYYY-MM-DD`) |

> 관리자(`isAdmin`) 사용 기록은 집계에서 제외된다.
> ⚠ 2026-11-24 이전 문서는 **30초 조각마다 1개씩** add된 것(enterAt=저장 시각, durationSec≤30)이라 방문 수로 세면 안 된다. 그 기간 사람별 집계는 `userStatsDaily`로 옮겨 채웠다.
> 화면에서 이 컬렉션을 직접 읽는 곳은 없다(원본 보관용). 사용현황 화면은 `screenStatsDaily`·`userStatsDaily`만 읽는다.

---

## 16. `screenStatsDaily` — 일자별 화면 통계 🆕

문서 ID: 날짜 (`YYYY-MM-DD`)

```
{
  [screen]: {
    visitCount: number,        // 방문 횟수 (2026-11-24 이전 값은 30초 조각 수라 부풀려져 있음)
    totalDurationSec: number,  // 총 체류시간(초)
    totalLoadMs: number,       // 총 로딩시간(ms)
    loadSampleCount: number    // 로딩시간 샘플 수
  }
}
```

> `FieldValue.increment` + `merge: true` 로 누적 갱신.

---

## 17. `filterStatsDaily` — 일자별 필터 사용 통계 🆕

문서 ID: 날짜 (`YYYY-MM-DD`)

```
{
  [screen]: {
    searchTextUsedCount: number,          // 텍스트 검색 사용 횟수
    filters: { [field]: { [value]: number } }  // 필터 항목·값별 선택 횟수
  }
}
```

---

## 18. `errorStatsDaily` — 일자별 에러 통계 🆕

문서 ID: 날짜 (`YYYY-MM-DD`)

```
{ [screen]: { [errorLabel]: number } }
```

> 에러 집계 자체의 실패는 조용히 무시된다 (무한루프 방지).

---

## 19. `actionStatsDaily` — 일자별 액션 통계 🆕

문서 ID: 날짜 (`YYYY-MM-DD`)

```
{
  [actionLabel]: number,                          // 그날 합계
  _users: { [userId]: { [actionLabel]: number } } // 사람별 (2026-11-24부터)
}
```

> 라벨 뜻은 코드 상수 `USAGE_ACT_TASKS`(하다 만 작업: 열기/저장/취소)·`USAGE_ACT_VIEWS`(탭·보기 사용)에 정의.
> 기록 함수: `_usageLogAction(label)`. 관리자는 기록 제외. 집계 화면은 `_users` 키를 라벨로 세지 않는다.
> 창 열기(`regModalOpened` `editModalOpened` `taxAutoGenOpened`)·저장(`regModalSaved` `editModalSaved` `taxAutoGenSaved`)·`_users`는 2026-11-24부터 기록, 그 전엔 취소·탭 클릭 합계만 있다.

---

## 20. `errorEvents` — 에러 원시 이벤트

문서 ID: 자동생성 (add)

| 필드 | 타입 | 설명 |
|------|------|------|
| at | Date | 발생 시각 |
| date | string | 날짜 (`YYYY-MM-DD`) |
| screen | string | 화면 키 |
| userId / userName | string\|null | 사용자 |
| label | string\|null | 에러 구분 (`uncaught` JS예외 · `promise` 등) |
| message | string | 에러 메시지 |
| isAdmin | boolean | 관리자 여부 (디버깅용이라 관리자도 기록, 일별 집계 `errorStatsDaily`는 관리자 제외) |

> 같은 (화면·라벨·메시지)가 4초 안에 반복되면 1건만 저장.

---

## 21. `aiQueries` — AI 데이터 질의 챗봇 질의 로그

문서 ID: `aiq_{timestamp}_{random}`

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 문서 ID |
| userId / userName / bonbu / dept | string\|null | 질문한 사용자 |
| question / answer | string | 질문 / 답변 |
| conversationId / turnIndex | string / number | 대화 묶음과 순서 |
| toolCalled / toolArgs | string\|null / object\|null | 호출한 도구와 인자 |
| resolved / noToolMatch / unanswered / adminRequest | boolean | 처리 결과 구분 (`unanswered`는 답변에 📝 마커가 있는 경우) |
| tokensIn / tokensOut | number | 토큰 사용량 |
| error | string\|null | 오류 |
| createdAt / logDate | string | ISO 일시 / `YYYY-MM-DD` |

## 22. `aiRules` — AI 챗봇 추가 규칙

문서 ID: `rule_{timestamp}_{random}` · 필드: `id` `text` `enabled`(boolean) `source`(`manual` 등) `createdBy` `createdByName` `createdAt`
> Cloud Function `aiQuery`가 켜진 규칙을 시스템 프롬프트에 넣는다.

---

## 23. `projectLogs` — 프로젝트 일지

문서 ID: `PL-YYYY-N` · 저장: `plSaveLog()`(작성), 수정 모달, 엑셀 업로드. **이 파일(projectlog.js)은 `_plDb()`로만 접근 — 허용 컬렉션 목록 `PL_WRITABLE`.**

| 필드 | 타입 | 설명 |
|------|------|------|
| id | string | 일지 ID |
| logDate | string | 작성일 (`YYYY-MM-DD`, 사용자가 고를 수 있음) |
| writer / writerId / bonbu / dept | string | 작성자 |
| scope | string | 대상 종류 `advertiser`(광고주 전반) \| `project`(광고주+브랜드) \| `campaign` \| `media`(매체 전반) \| `internal`(내부업무) |
| seller / content | string\|null | 광고주 / 브랜드 (내부업무는 seller=프로젝트, content=테스크) |
| campaignId | string\|null | 캠페인 일지면 캠페인 ID |
| media / product | string\|null | 매체사명(단일) / 상품 |
| refCampaignIds / refMediaNames | array | 참조 캠페인·매체 (2개 이상 고른 경우) |
| logType | string | 유형 `운영` `요청` `제안` `이슈` `대응` `결과` `계약` `보상` `시스템제약`(화면 표시는 **매체정보**) `특기사항` 등 |
| summary | string | 요약 (60자 이하) |
| detail | array | 하위줄 `[{ label, text }]` (`label`은 레거시) |
| progress | number\|null | 진척률 0~100 (작성 시 필수). 100 미만 = 미완료 |
| state | null | 레거시 |
| important / shared | boolean | 중요 / 공유 표시 |
| hasImages / imageCount | boolean / number | 이미지 첨부 여부 (이미지는 `projectLogImages`) |
| links | array | `[{ label, url }]` |
| attachPath / attachName | string\|null | 공유폴더 경로 / 파일명 |
| collaborators | array | 공동작업자 `[{ id, name }]` |
| continuedFromId | string\|null | 이어쓰기한 이전 일지 ID — 이전 일지는 미완료 목록에서 빠지고 이전/다음 기록으로 연결 |
| threadId / isResolution | string\|null / boolean | 레거시 이슈-대응 묶음 (지금은 `continuedFromId` 사용) |
| aiAssist | object | 빠른 작성(베타)·이어쓰기 AI로 작성한 경우만. `{ quickWrite \| continueAI, sessionId, targetChanged, editedFields[], contLinked, manualItem }` — 측정용, 화면에서 안 씀 |
| searchText | string | 검색용 정규화 텍스트 |
| createdAt / updatedAt | string | ISO 일시 |

## 24. `projectLogHistory` — 일지 변경 이력

문서 ID: 자동생성 (add) · 필드: `logId` `changedBy` `changedAt` `changes[{ field, label, before, after }]` (최초 작성은 `field: '_create'`)

## 25. `projectLogImages` — 일지 이미지

문서 ID: `logId` · 필드: `images`(Base64 배열) `updatedAt` — 문서 1MB 제한 주의

## 26. `projectLogComments` — 일지 댓글

문서 ID: 자동생성 · 필드: `id` `logId` `writer` `writerId` `content`(500자 이하) `mentions[{ id, name }]` `createdAt`

## 27. `projectLogDeleted` — 삭제된 일지

문서 ID: `del_{logId}_{timestamp}` · `projectLogs` 문서 + `deletedAt` `deletedBy`

## 28. `projectLogTasks` — 내부업무 테스크 목록

문서 ID: 자동생성 · 필드: `id` `client`(내부업무 프로젝트명) `name`(테스크명) `createdAt` — 일지 없이 미리 등록한 테스크

## 29. `projectGoals` — 광고주·브랜드 목표

문서 2종이 한 컬렉션에 있다.
- 연간 광고주 KPI: `id` `seller` `brand` `year` `advKpiDesc`(텍스트) `updatedAt` `updatedBy`
- 월간 목표: 문서 ID `pgmo_{seller}_{brand}_{YYYY-MM}` · `kind: 'monthly'` `seller` `brand` `ym` `value`(매출 목표) `monthKpi`(메모) `advKpiRate`(%) `updatedAt` `updatedBy`
- 값을 모두 비우면 문서를 삭제해 "미입력"으로 되돌린다

---

## 30. `quickWriteEvents` — 빠른 작성(베타)·이어쓰기 AI 사람별 사용 기록

문서 ID: 자동생성 · 저장: projectlog.js `_plQwLog()` · **관리자 계정은 기록하지 않음** · 조회: 사용현황 '✨ 빠른 작성' 탭

| 필드 | 타입 | 설명 |
|------|------|------|
| sessionId | string | 한 번의 빠른 작성(`QW-…`) 또는 이어쓰기 AI(`QWC-…`) 묶음 |
| event | string | `open` `close`(정리 요청 없이 닫음) `request` `done` `fail` `target`(대상 확인) `split`(블록 분리) `save` `abandon`(정리 후 저장 안 함) · `cont_request` `cont_done` `cont_fail` `cont_abandon`(이어쓰기 AI) · `cont_suggest` `cont_link` `cont_unlink` `cont_skip`(이어쓰기 후보) |
| userId / userName / bonbu / dept | string | 사용자 |
| at / date | string | ISO 일시 / `YYYY-MM-DD` |
| memo / aiResult | string / array | `done`·`cont_done`: 쓴 메모 원문과 AI 정리 결과 (사용자 결정으로 저장) |
| model / inputTokens / outputTokens / costUsd | string / number | AI를 호출한 이벤트(`done` `fail` `cont_done` `cont_fail`)의 실제 사용량·금액(USD, 단가는 projectlog.js `PL_QW_PRICE`) |
| items / logCount / editedCount / targetChangedBlocks / durationSec / mode | — | `save`: 저장된 일지 내용·고친 칸·걸린 시간. `mode: 'continue'`면 이어쓰기 AI 저장 |
| 그 밖 | — | 이벤트별 세부 (`matched` 대상 후보, `error`, `from`/`to`, `logId` 등) |

---

## 31. `userAuth` — 비밀번호 (서버 전용)

문서 ID: 사용자 ID · 필드: `pw`(bcrypt 해시) `failCount` `lockUntil` `updatedAt`
> Cloud Functions(`verifyLogin` `changeMyPassword` `adminResetPassword` `migratePasswords`)만 읽고 쓴다. **화면 코드에서 접근하지 말 것.**

## 32. `perfReminders` — 성과 미입력 알림 발송 기록 (서버 전용)

문서 ID: 캠페인 ID · 필드: `campaignId` `toUserId` `sentAt`
> 예약 함수 `remindMissingPerf`(평일 09시)가 종료일이 지났는데 성과입력대기인 CPA 캠페인에 알림을 한 번만 보내기 위한 기록. 캠페인 문서는 건드리지 않는다.

---

## 33. `userActivity` — 사람별 마지막 활동

문서 ID: 사용자 ID (사람당 문서 1개, 덮어쓰기 — 쌓이지 않음)

| 필드 | 타입 | 설명 |
|------|------|------|
| userId | string | 사용자 ID |
| name | string | 사용자 이름 |
| lastAt | Timestamp | 마지막 메뉴 이동 시각 (serverTimestamp, 최대 1시간 오차) |
| lastScreen | string | 그때 연 메뉴 (screen 이름) |

> 메뉴 이동(`goScreen`) 때 `_activityTouch`가 사람당 **1시간에 1번만** 쓴다(브라우저 localStorage `_actAt_{id}`로 간격 체크). 관리자는 기록 안 함.
> 로그인 유지가 7일로 늘어(2026-11-24) 로그인 기록만으론 최근 사용 여부를 알기 어려워 추가. 보는 곳: 접속 기록 창(Ctrl+Shift+L).

---

## 34. `userStatsDaily` — 사람별 일별 사용 집계

문서 ID: 날짜 (`YYYY-MM-DD`, 방문 진입일)

```
{
  [userId]: {
    visits: number,              // 방문 횟수
    dur: number,                 // 총 체류시간(초)
    last: Date,                  // 그날 마지막 기록 시각
    screens: { [screen]: { v: number /*방문*/, d: number /*체류초*/ } },
    hours: { "0"~"23": number }  // 진입 시각(시) 분포
  }
}
```

> `_usageWriteVisit`가 `screenVisits`·`screenStatsDaily`와 함께 `increment`로 쓴다(방문 첫 저장에서만 visits·v·hours +1). 관리자 제외.
> 사용현황 '사람·팀' 탭은 기간 일수만큼 문서만 읽고, 메뉴 탭 사람 필터는 전체(하루 1문서)를 읽는다. 예전엔 `screenVisits` 원본 수만 건을 받아서 느렸음(2026-11-24).

---

## 컬렉션 요약

| # | 컬렉션 | 용도 | 실시간 구독 | 비고 |
|---|--------|------|:-----------:|------|
| 1 | `users` | 사용자 계정 | ✓ | |
| 2 | `loginHistory` | 로그인 기록 | — | |
| 3 | `history` | 캠페인 수정 이력 | — | 이름 선점됨 |
| 4 | `campaigns` | 캠페인 데이터 | ✓ | 전역 `DATA[]` |
| 5 | `deleted_campaigns` | 삭제 캠페인 보관 | — | |
| 6 | `sellers` | 매출처(광고주/대행사/랩사) | ✓ | 전역 `SELLER_DATA[]` |
| 7 | `media` | 매체사 | ✓ | 전역 `MEDIA_DATA[]` |
| 8 | `mediaLogs` | 매체사 수정 이력 | — | |
| 9 | `pipeline` | 영업 파이프라인 | — | 🚫 **폐기** (코드는 등록로직과 얽혀있어 유지) |
| 10 | `settings` | KPI 목표·BEP (문서 4종) | ✓ | |
| 11 | `taxInvoices` | 세금계산서 | ✓ | |
| 12 | `taxDeleteLog` | 세금계산서 삭제이력 | — | |
| 13 | `invoiceImages` | 계산서 첨부 이미지 | — | Base64 |
| 14 | `notifications` | 사용자 알림 | ✓ (per user) | |
| 15 | `screenVisits` | 화면 방문 기록 | — | 🆕 |
| 16 | `screenStatsDaily` | 일자별 화면 통계 | — | 🆕 |
| 17 | `filterStatsDaily` | 일자별 필터 통계 | — | 🆕 |
| 18 | `errorStatsDaily` | 일자별 에러 통계 | — | 🆕 |
| 19 | `actionStatsDaily` | 일자별 액션 통계 | — | 날짜별 합계만 |
| 6-1 | `deleted_sellers` | 매출처 삭제·이름변경 전 백업 | — | |
| 7-1 | `deleted_media` | 매체사 삭제·이름변경 전 백업 | — | |
| 20 | `errorEvents` | 에러 원시 이벤트 | — | 관리자 포함 |
| 21 | `aiQueries` | AI 챗봇 질의 로그 | — | |
| 22 | `aiRules` | AI 챗봇 추가 규칙 | — | 서버도 읽음 |
| 23 | `projectLogs` | 프로젝트 일지 | ✓ | 전역 `PL_LOGS` |
| 24 | `projectLogHistory` | 일지 변경 이력 | — | |
| 25 | `projectLogImages` | 일지 이미지 | — | Base64 |
| 26 | `projectLogComments` | 일지 댓글 | ✓ | |
| 27 | `projectLogDeleted` | 삭제된 일지 | — | |
| 28 | `projectLogTasks` | 내부업무 테스크 | ✓ | |
| 29 | `projectGoals` | 광고주·브랜드 목표(연간·월간) | ✓ | |
| 30 | `quickWriteEvents` | 빠른 작성·이어쓰기 AI 사람별 기록 | — | 관리자 제외, 메모·AI결과·비용 포함 |
| 31 | `userAuth` | 비밀번호 해시 | — | 🔒 서버 전용 |
| 32 | `perfReminders` | 성과 미입력 알림 발송 기록 | — | 🔒 서버 전용 |
| 33 | `userActivity` | 사람별 마지막 활동 | — | 사람당 1문서 덮어쓰기, 1시간 1회, 관리자 제외 |
| 34 | `userStatsDaily` | 사람별 일별 사용 집계 | — | 날짜당 1문서, 관리자 제외 |

---

## 신규 개발 시 주의사항

1. **컬렉션명 `history`는 사용 불가** — 캠페인 수정 이력이 선점
2. **금액 계산은 `_stlAmt()` / `_stlHas()` / `_campAdcost()` 재사용** — 직접 계산 금지
3. **조직 귀속은 `ops` → `USERS` 조인이 기본** — `campaigns.dept`는 매칭 실패 시 폴백일 뿐
4. **브랜드는 `campaigns.content`** — 신규 필드 생성 금지
5. **캠페인 상태는 4단계**, 상품별 초기값 상이
6. **`target`/`dtarget`은 타겟팅 조건** — KPI 목표 아님
7. **`disc`는 대체 단가** — 차감 금액 아님
8. **`pipeline` 관련 일체 참조·삭제 금지** — 폐기 확정이지만 코드는 캠페인 등록 로직과 얽혀있어 그대로 유지
9. **신규 화면 추가 시 3곳 등록 필요** — `goScreen()`의 `navIds` / `labels` / 상수 `USAGE_SCREEN_LABELS`
10. **매체·매출처는 이름이 곧 키** — 캠페인·일지가 이름 문자열로 참조하므로, 이름 변경은 연결된 데이터에 영향을 준다. 외부 서비스와 연동할 때는 이름 대신 대응표(외부 ID)를 쓸 것
11. **비밀번호는 `userAuth`(서버 전용)** — `users.pw`는 레거시
12. **projectlog.js는 `_plDb()`로만 Firestore 접근** — 허용 목록 `PL_WRITABLE`에 없는 컬렉션은 에러

# Cutz 개발과 배포

[Node.js 버전](../.node-version)은 26이다. fnm 사용자는 루트에서 `fnm use`를 실행한다. 의존성이 없으면 `npm ci`로 설치한다. 최소 지원 버전은 22.18.0이다.

## 실행 구조

[구조도와 설치 순서](../README.md) · [단축어 사용법](../install/README.md) · [패키지 배포와 복구](GITHUB-UPDATES.md) · [기기 시험](../shortcuts/MANAGER.md)

| 구성 요소 | 책임 |
| --- | --- |
| [Cutz Manager 단축어](../src/host/installer.ts) | 실행 전 Core의 서명과 파일을 확인하고 Scriptable에서 `Cutz Core`를 연다. |
| [Cutz Core](../src/host/entry.ts) | 요청을 분류하고 필요한 설치본만 검증해 불러온다. 입력 없이 열었을 때 Manager 설치와 복구를 담당한다. |
| [Manager 패키지](../src/manager/index.ts) | 단축어 검색, 연동, 업데이트, 복원과 설정을 관리한다. 특정 모듈 ID에 의존하지 않는다. |
| [기능 모듈](../src/automations/) | ID마다 입력 규칙, 계산, 화면과 설정을 독립적으로 구현한다. |
| [SDK](../src/sdk/) | 빌드할 때 각 패키지에 필요한 공통 도구를 포함한다. 기기 코드는 Scriptable과 JavaScriptCore에서 실행한다. Node.js는 빌드와 시험에만 쓴다. |

Manager의 [첫 메뉴](../src/manager/index.ts)는 모듈 목록을 읽지 않는다. **단축어**와 **업데이트**를 열 때 [목록 모델](../src/manager/ui/library.ts)을 만든다. [UITable](../src/manager/ui/table.ts)은 전체 목록에서 검색·필터·정렬을 마친 뒤 40개씩 표시한다. 표를 열 수 없으면 [기본 메뉴](../src/manager/ui/basic.ts)에서도 같은 단위로 이전 목록과 다음 목록을 열 수 있다.

**단축어**에서는 [서명된 목록](../src/manager/sources/catalog.ts)과 [설치 상태](../src/manager/preview.ts)를 읽는다. 기본 상태 파일이 없거나 손상되면 백업과 연결된 설치본을 검증한다. 상세 메뉴를 열 때 선택한 모듈의 최신 발행 기록과 설치된 JS, 설정을 확인한다. **업데이트**를 열면 기기에 설치 기록이나 단축어 추가 기록이 있는 ID만 조회하고 설명이 변경된 설치본을 검사한다.

**설치 상태 점검**은 전체 설치본을 검사한다. 현재 상태와 백업, `recovery/`에 보관한 상태 사본이 참조하는 설치본과 설정은 유지한다. 사본이 손상돼 참조를 확인할 수 없으면 해당 모듈의 정리를 건너뛴다.

## 실행 규약

[요청 분류](../src/host/route.ts)는 다음 순서를 따른다. 인식할 수 없는 입력은 `INVALID_INPUT`으로 끝낸다.

| 입력 | 처리 |
| --- | --- |
| `args.shortcutParameter`가 있으면 | URL보다 우선한다. [요청 사전](../src/contracts/request.ts)의 네 필드만 받는다. 숫자 `schema: 2`, `op: "run"`, 모듈 `id`, JSON 사전 `input`이 필요하다. |
| 파라미터 없이 `?cutz=<id>`만 있으면 | 해당 모듈의 대화형 화면을 연다. ID 형식과 예약어는 [isId](../src/packages/format.ts)에서 검사한다. |
| 파라미터와 쿼리가 모두 없으면 | [Manager를 연다](../src/host/manage.ts). 설치본이 없거나 손상된 경우에만 설치·복구를 제안한다. |

URL과 사전 호출은 Manager와 목록을 조회하지 않는다. 정상 설치된 모듈은 Manager가 손상돼도 실행할 수 있다. [관리 진입점](../src/contracts/manager.ts) `main(admin)`은 종료(`done`), 실행(`interactive`), 설정 편집(`settings`) 중 하나를 반환한다. 실행과 설정 편집에는 모듈 ID를 함께 보낸다. Core는 메뉴를 닫은 뒤 **실행**과 URL에 같은 대화형 함수를 사용한다.

- **사전 호출**은 화면을 열지 않는다. [실행기](../src/host/execute.ts)는 `validate`가 통과한 입력으로만 `run`을 한 번 호출한다. 결과는 성공 시 `ok`, `id`, `version`, `data`, 실패 시 `ok`, `error`와 확인 가능한 `id`를 담아 한 번 전달한다. [호출 예시](../install/README.md#개인용-자동화)와 [오류 코드](../src/packages/errors.ts)를 참고한다.
- **대화형 실행**은 모듈의 `interactive`가 입력과 결과 화면을 맡는다. 처음에는 `context.execute(input, { kind: "submit", sequence: 1 })`을 호출한다. 성공 후 사용자가 다시 실행한 경우에만 `retry`와 다음 연속 번호를 보낸다. 중복 제출과 종료된 화면의 응답은 `BUSY`로 거절한다. 첫 제출 전에 취소하면 실행과 기록이 모두 생략된다.
- **설정 편집**은 [모듈 규약](../src/contracts/module.ts)의 `settings`가 있을 때만 제공한다. `save`로 반환한 사전을 저장하고 `cancelled`이면 기존 설정을 유지한다.

## 권한과 기록

[실행 컨텍스트](../src/host/context.ts)는 승인한 권한에 따라 모듈 전용 JSON 저장소(`store`), 지정한 Keychain 값(`secret:<이름>`), `networkHosts`에 등록한 HTTPS 호스트의 JSON 조회(`network`)를 제공한다. 모듈 코드는 Scriptable 전역 API와 같은 실행 환경을 쓰므로 서명 전에 소스와 권한을 함께 검토한다.

[실행 기록](../src/host/logs.ts)은 기기에 최근 50건만 남긴다. 시각, 모듈 ID, 버전, 성공 여부, 오류 코드를 저장한다. 입력과 결과 본문, 설정, 비밀값은 기록하지 않는다. 기록 저장이나 화면 표시, 결과 전달이 실패해도 동작을 다시 실행하지 않는다.

## JS 모듈 작업

`npm run create -- my-module`로 새 ID의 폴더를 만든다. `manifest.json`의 이름은 `Cutz `로 한 번만 시작한다. ID를 바꾸지 않는다. `index.ts`의 기본 내보내기는 `defineModule`로 선언한다. `validate`는 입력 사전을 정규화하고 `run`은 JSON 사전을 반환한다. 난수는 `context.random()`으로만 얻는다.

생성 직후에는 빈 사전을 허용한다. 빌드할 때 [기본 실행 화면](../src/sdk/default.ts)이 포함되어 실행 여부를 묻고 결과를 보여 준다. 별도 입력이나 반복 실행이 필요하면 `ui.ts`를 추가하고 `interactive`를 연결한다. `interactive`를 생략하려면 빈 사전을 허용해야 한다.

검색에 쓰는 `category`는 분류 하나, `tags`는 검색어 배열이다. 예를 들어 `"category": "게임", "tags": ["랜덤", "추첨"]`으로 지정한다. 각 항목은 1~40자이고 태그는 중복 없이 최대 32개다. 생략하면 분류는 기타, 태그는 빈 배열이 된다. 빌드 시 실행 설명과 별개로 서명한 `modules/<id>/listing.json`을 생성한다. 분류나 태그만 바뀌면 기존 모듈의 발행 번호와 단축어는 유지된다.

실행 코드는 해당 폴더와 SDK만 포함한다. `index.test.ts`와 한국어 `README.md`를 함께 작성한다. 모의 기기와 WebKit 시험을 추가하려면 폴더에 각각 `scenario.js`, `web.cjs`를 둔다. 시험 실행기는 폴더를 자동 탐색한다.

```sh
id=roll-dice
node --test "src/automations/$id/index.test.ts"
npm run typecheck
npm test
env -u CUTZ_SYNC_DIR npm run modules -- "$id"
```

실행 대상이 달라지면 `id`를 먼저 바꾼다. Core와 Manager를 다시 빌드하지 않고 선택한 모듈의 JS, 설명·서명과 검색 정보를 만든다. `npm run watch`는 시작할 때 전체를 다시 빌드하지 않는다. 공용 소스 변경은 `dist/graphs/`의 기존 빌드 입력을 따라간다.

## SDK 변경 영향 확인

SDK는 각 패키지에 포함된다. [영향 검사](sdk-impact.ts)는 현재 소스로 메모리에서 JS를 만들고 서명된 기존 패키지의 SHA-256과 비교한다. 버전과 발행 번호를 바꾸거나 파일을 쓰지 않는다.

- `npm run sdk:impact`는 설치기의 고정 공개 키로 `published/`를 검증하고 신규·변경·유지 여부와 각 패키지의 SDK 입력 파일을 표시한다. SDK 외의 소스 변경도 JS에 반영되면 함께 표시된다. 현재 빌드에서 빠진 SDK 파일은 따로 표시한다. 삭제를 결정하기 전에 신규 모듈 생성과 시험에서도 사용하는지 확인한다.
- SDK 작업 직전에 만든 로컬 패키지가 있으면 **다시 빌드하기 전에** `npm run sdk:impact -- --local`로 `dist/CutzPackages/`와 비교한다. 빌드 후 다시 실행하면 JS가 일치하는지 확인할 수 있다.
- [빌더](build.ts)는 로컬·CI 빌드에 사용한 공개 키를 `.cutz/local-build-public.txt`에 기록한다. `--local`은 이 키로 서명을 검증하고 같은 키로 Core를 컴파일한다. 공개 키 파일이 없는 이전 빌드는 설치기의 고정 키로 검증한다. 영향 검사 중에는 개인 키를 읽거나 생성하지 않는다.
- 입력 파일이 같아도 출력 JS는 달라질 수 있다. 반대로 사용하지 않는 코드가 제거되면 JS가 유지된다. 설명·버전·검색 정보만 변경한 경우에는 JS 비교와 별도로 해당 패키지를 확인한다.

| 공통 작업 | SDK 사용법 |
| --- | --- |
| 숫자와 추첨 | [integerInRange와 randomIndex](../src/sdk/numbers.ts)로 양 끝을 포함하는 정수 범위를 검사하거나 0부터 시작하는 위치를 한 번 뽑는다. 추첨 규칙은 모듈이 정한다. |
| 입력과 재실행 | [ask](../src/sdk/ui/dialogs.ts)는 취소 시 `null`을 반환한다. 입력칸 수가 고정되면 [응답 타입](../src/sdk/ui/dialogs.types.d.ts)도 그 수를 따른다. [executionAction](../src/sdk/action.ts)에 사용자 제출 순번을 1부터 전달한다. |
| 표와 기본 메뉴 | 표를 열 수 있는지만 확인할 때는 [tableAvailable](../src/sdk/ui/table-available.ts)을 직접 가져온다. [수량 선택 표](../src/sdk/ui/table.ts)는 필요한 모듈에서만 사용한다. |
| 결과 화면 | [imageDialog](../src/sdk/ui/animation.ts)는 그림을 열 수 없으면 이미 결정된 결과를 글자로 표시한다. [revealCard](../src/sdk/ui/card.ts)는 현재 배포 모듈에서 쓰지 않는 선택형 카드다. 기존 호출 방식과 WebKit 시험을 유지한다. |
| 사진과 파일 | [사진 도구](../src/sdk/ui/photos.ts)는 사용자가 고른 사진만 읽는다. [취소 판별](../src/sdk/ui/cancellation.ts)로 취소와 읽기 실패를 구분한다. 사진 저장을 요청한 뒤 응답이 없어도 자동으로 재시도하지 않는다. |

## WebView 첫 화면

Scriptable에서 검은 화면이 나타나면 **창이 보이는 시점**과 **내용을 처음 그리는 시점**을 따로 확인한다. 주사위는 창을 띄우는 중에 WebView 콜백을 기다리던 방식을 고쳤다(`447a1dd`). 모자이크는 Mac의 WKWebView에서 사진 크기가 정상이고 PNG 생성도 성공했지만 첫 화면의 사진 중앙 픽셀이 투명했다. iPhone에서 보고된 검은 화면 전체의 원인은 실기기에서 추가 확인이 필요하다.

### 구현 순서

1. 첫 HTML에 결과나 로딩 문구를 넣는다. `loadHTML()` 완료만으로는 화면이 보이는지 알 수 없다. `present(false)`가 반환한 Promise는 창을 닫을 때 끝난다. 창을 띄우는 동안 `evaluateJavaScript`를 호출하거나 사용자 응답을 기다리는 콜백을 걸어 두지 않는다.
2. 창을 연 다음 사진을 보내야 한다면 [이미지 화면](../src/sdk/ui/image-page.ts)의 일회용 신호를 사용한다. [whenVisible](../src/sdk/ui/image-script.ts)로 문서가 보일 때 `send("ready")`를 한 번 보낸다. Scriptable 쪽은 `await page.next()`로 이 신호를 받은 뒤에만 `transferImage`로 사진을 나눠 보낸다. 화면은 `receiveImage`로 마지막 조각을 모은 뒤 사진을 읽는다. 앞선 요청을 읽기 전에 중복 전송하거나 창을 닫으면 `send`가 `false`로 끝난다. 닫힌 창에서 `null`을 받으면 전송과 저장을 중단한다.
3. 사진을 받는 함수는 동기 값으로 수신 여부를 반환하고 디코딩은 화면 안에서 끝낸다. WebKit이 반환값으로 받은 `Promise`를 거부하면 편집기가 열리기 전에 종료될 수 있다. Playwright는 이 값을 자동으로 기다려 오류를 놓칠 수 있다.
4. 첫 캔버스는 크기가 정해지는 즉시 그린 뒤 로딩 문구를 숨긴다. 크기가 0이면 `resize`나 `visibilitychange`에서 다시 확인한다. 준비 신호나 첫 표시가 `requestAnimationFrame`에 의존하면 [주사위 화면](../src/sdk/ui/animation.ts)처럼 타이머로도 진행하되 먼저 성공한 경로만 한 번 처리한다.

### 회귀 시험

- [WebKit 시험](../tests/webkit.cjs)이 읽는 로컬 패키지를 먼저 갱신하고 `npm run test:web`을 실행한다. 모듈의 `web.cjs`에서 문서를 숨긴 채 창을 열고 표시 중 JS 호출이 0건인지 확인한다. 프레임 콜백을 멈추고 화면 크기를 늦게 확정해도 **첫 터치 전에** 결과가 보여야 한다. 캔버스는 불투명한 시험 이미지의 실제 픽셀을 비교한다. `src/automations/photo-mosaic/web.cjs`의 `stalledFrame`을 참고한다.
- `node --test tests/page.test.ts tests/image-page.test.ts`로 준비 실패와 창 닫기를 확인한다. 모듈 시험에서는 준비 전 닫기, 전송 중 닫기, 중복 신호에도 닫힌 창에 추가 호출이나 저장이 없는지 확인한다.
- 기기에서는 화면을 건드리기 전에 닫기 버튼만 보이는지, 로딩 문구가 멈췄는지, 도구는 보이고 그림만 비었는지 구분해 기록한다. Mac 모의 시험과 iPhone·iPad에서 직접 확인한 결과를 구분한다.

## 설치 패키지 만들기

```sh
env -u CUTZ_SYNC_DIR npm run package
npm run test:jsc
npx playwright install webkit
npm run test:web
```

서명 키는 `.cutz/signing-private.pem`에 보관한다. CI는 별도 시험 키를 쓴다. `dist/Cutz.zip`의 [시작 안내](../shortcuts/START.txt)를 따라 설치한다. `dist/CutzPackages/`에는 `host/`, `manager/`, `modules/<id>/`와 `assets/`가 있다. 각 설명의 실제 바이트에 서명한다. 각 모듈의 `manifest.json`과 Core·Manager의 `scripts/base.json`에서 버전을 읽는다. 변경된 패키지만 `revision`이 자동으로 올라간다.

`npm run build -- host`와 `npm run build -- manager`는 한 대상만 만든다. `npm run package -- --pack-only`는 현재 소스의 각 ID에 대해 이미 만든 패키지를 검증해 ZIP으로 묶는다. `--github`를 붙인 [GitHub 배포 준비](GITHUB-UPDATES.md)는 `published/`에 게시할 파일을 준비하고 ZIP에 원격 설치용 Manager 단축어를 넣는다. 로컬 시험 중 갱신은 같은 키로 만든 설명·서명과 해시 이름의 JS를 함께 복사한 뒤 **업데이트**에서 **업데이트 확인**을 누른다. 새 모듈은 **단축어**에서 **목록 새로고침**을 누른다.

## iCloud 동기화

명시적으로 동기화를 승인한 경우에만 `CUTZ_SYNC_DIR`을 Mac의 Scriptable 문서 폴더로 지정한다. 예를 들어 `CUTZ_SYNC_DIR="/path/to/Scriptable" npm run modules -- "$id"`로 선택한 모듈의 JS, 설명·서명, 검색 정보만 `CutzPackages/`에 복사한다. `npm run watch` 감시도 이 설정을 따른다. 기기 스크립트와 개인 키는 복사하지 않는다. 같은 서명 키를 사용한 설치본에서 **업데이트 확인**을 누르고 내용을 확인한 뒤 승인한다. 기기별 설치 상태와 설정은 동기화하지 않는다.

## 독립성 검증

새 모듈을 만들기 전에 기존 모듈을 포함한 패키지를 준비하고 `npm run baseline`을 실행한다. 추적·미추적 소스와 산출물의 SHA-256, 모의 기기 설치본을 `.cutz/extension-baseline.json`에 보관한다. 새 모듈만 생성·구현·빌드하고 `npm run verify:extension -- "$id"`로 비교한다. 각 모듈의 `scenario.js`가 필요하다. 기존 Host와 Manager로 추가 승인 전후, 갱신, 오프라인 복원과 기존 앱 재실행을 확인한다. 결과는 `dist/extension-check.json`에 쓴다.

새 모듈은 해당 폴더와 전용 패키지·단축어 파일만 추가해 동작해야 한다. GitHub 배포 준비 시에는 [통합 목록](catalog.ts)도 갱신한다. [독립성 검사](independence.ts)는 통합 목록이 게시할 모듈 전체와 일치하는지 검사한다. Core, Manager, SDK, 기존 모듈과 설치본이 바뀌면 실패한다.

| 확인할 동작 | 시험 |
| --- | --- |
| 빈 목록에 첫 모듈 추가, 승인 전 실행 차단, JS와 단축어의 독립 갱신 | `node --test tests/modules.test.ts tests/module-feed.test.ts` |
| 요청 우선순위, 한 번만 실행·출력, 권한과 기록 | `node --test tests/contracts.test.ts tests/manager.test.ts` |
| 손상된 상태, 교체·삭제 도중 중단, 오프라인 복원 | `node --test tests/recovery.test.ts tests/storage.test.ts` |
| 표에서 조건 유지, 조회 실패, 일괄 승인과 기본 메뉴 | `node --test tests/manager-table.test.ts tests/dashboard.test.ts tests/delivery.test.ts` |

Mac 시험은 Scriptable과 단축어 앱을 모의 실행한다. [iPhone·iPad 시험표](../shortcuts/MANAGER.md#인수-시험)에는 실제 기기에서 관찰한 결과만 기록한다.

## Apple 단축어 만들기

생성기가 `Cutz Core`를 여는 전용 사본을 만든다. JS만 바꾸면 기존 링크와 서명 파일을 재사용한다. 전용 링크가 없는 동안 검토용 `.unsigned.json`을 만들며 Manager에서 JS를 직접 설치할 수 있다. JSON은 단축어 앱에 가져올 서명 파일이 아니다.

Apple 전송 승인을 받은 경우에만 `npm run shortcuts:sign -- --module "$id"`를 사용한다. `shortcuts/signed/modules/<id>.shortcut`과 `<id>.json`을 함께 보관한다. 게시 승인을 받은 후 해당 사본의 iCloud 링크를 `manifest.json`의 `iCloudURL`에 넣는다. 단축어만 교체하면 `shortcutVersion`을 올리고 실행 버전은 유지한다.

`npm run shortcuts:sign -- --manager`는 Manager 한 개만 서명한다. 일반적인 Core·Manager·모듈 JS 변경에는 Apple 재서명이 필요 없다.

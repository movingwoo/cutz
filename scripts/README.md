# Cutz 개발과 배포

[Node.js 버전](../.node-version)은 26이다. fnm 사용자는 루트에서 `fnm use`를 실행한다. 의존성이 없으면 `npm ci`로 설치한다. 최소 지원 버전은 22.18.0이다.

## JS 모듈 작업

`npm run create -- my-module`로 새 ID의 폴더를 만든다. `manifest.json`의 이름은 `Cutz `로 한 번만 시작한다. ID를 바꾸지 않는다. `index.ts`의 기본 내보내기는 `defineModule`로 선언한다. `validate`는 입력 사전을 정규화하고 `run`은 JSON 사전을 반환한다. 난수는 `context.random()`으로만 얻는다. `ui.ts`가 입력과 결과, 취소, 반복을 담당한다. `interactive`를 생략하려면 빈 사전을 허용해야 한다.

실행 코드는 해당 폴더와 SDK만 포함한다. `index.test.ts`와 한국어 `README.md`를 함께 작성한다. 모의 기기와 WebKit 시험을 추가하려면 폴더에 각각 `scenario.js`, `web.cjs`를 둔다. 시험 실행기는 폴더를 자동 탐색한다.

```sh
id=roll-dice
node --test "src/automations/$id/index.test.ts"
npm run typecheck
npm test
env -u CUTZ_SYNC_DIR npm run modules:dev -- "$id"
```

실행 대상이 달라지면 `id`를 먼저 바꾼다. 기본 설치본 없이 선택한 모듈의 JS와 개별 설명·서명만 생성된다. `npm run dev`는 시작할 때 전체를 다시 빌드하지 않는다. 공용 소스 변경은 `dist/dev/graphs/`의 기존 빌드 입력을 따라간다. 변경된 패키지만 다시 검증하고 배포한다.

## 새 개발 설치

```sh
env -u CUTZ_SYNC_DIR npm run package:dev
npm run test:jsc
npx playwright install webkit
npm run test:web
```

개발 키는 `.cutz/dev-private.pem`에 보관한다. CI는 별도 시험 키를 쓴다. `dist/Cutz-Dev.zip`의 [시작 안내](../shortcuts/START.txt)를 따라 설치한다. `dist/dev/CutzPackages/dev/`에는 `host/`, `manager/`, `modules/<id>/`와 `assets/`가 있다. 각 설명의 실제 바이트에 서명한다. 개발판 버전은 `0.0.1`로 유지하고 변경한 설명의 `revision`만 올린다.

`npm run build -- host`와 `npm run build -- manager`는 한 대상만 만든다. `npm run package:dev -- --pack-only`는 현재 소스의 각 ID에 대해 이미 만든 패키지를 검증해 ZIP으로 묶는다. `--github`를 붙인 [GitHub 배포 준비](GITHUB-UPDATES.md)는 `published/dev/`에 게시할 파일을 준비하고 ZIP에 원격 설치용 Manager 단축어를 넣는다. 로컬 개발판의 갱신은 같은 키로 만든 설명·서명과 해시 이름의 JS를 함께 복사한 뒤 **업데이트**에서 **업데이트 확인**을 누른다. 새 모듈은 **둘러보기**에서 **목록 새로고침**을 누른다.

## iCloud 개발 동기화

명시적으로 동기화를 승인한 경우에만 `CUTZ_SYNC_DIR`을 Mac의 Scriptable 문서 폴더로 지정한다. 예를 들어 `CUTZ_SYNC_DIR="/path/to/Scriptable" npm run modules:dev -- "$id"`로 선택한 모듈의 JS와 설명·서명만 `CutzPackages/dev/`에 복사한다. `npm run dev` 감시도 이 설정을 따른다. 기기 스크립트와 개인 키는 복사하지 않는다. 같은 서명 키를 사용한 설치본에서 **업데이트 확인**을 누르고 내용을 확인한 뒤 승인한다. 기기별 설치 상태와 설정은 동기화하지 않는다.

## 독립성 검증

새 모듈을 만들기 전에 기존 모듈을 포함한 개발 패키지를 준비하고 `npm run baseline`을 실행한다. 추적·미추적 소스와 산출물의 SHA-256, 모의 기기 설치본을 `.cutz/extension-baseline.json`에 보관한다. 새 모듈만 생성·구현·빌드하고 `npm run verify:extension -- "$id"`로 비교한다. 각 모듈의 `scenario.js`가 필요하다. 기존 Host와 Manager로 추가 승인 전후, 갱신, 오프라인 복원과 기존 앱 재실행을 확인한다. 결과는 `dist/extension-check.json`에 쓴다.

## Apple 단축어 만들기

생성기가 `Cutz Core` 또는 `Cutz`를 여는 전용 사본을 만든다. JS만 바꾸면 기존 링크와 서명 파일을 재사용한다. 개발판은 전용 링크가 없는 동안 검토용 `.unsigned.json`을 만들며 Manager에서 JS를 직접 설치할 수 있다. JSON은 단축어 앱에 가져올 서명 파일이 아니다.

Apple 전송 승인을 받은 경우에만 `npm run shortcuts:sign -- --module "$id"`를 사용한다. 정식은 `--release`를 덧붙인다. 채널별 `shortcuts/signed/<channel>/modules/<id>.shortcut`과 `<id>.json`을 함께 보관한다. 게시 승인을 받은 후 해당 사본의 iCloud 링크를 복사한다. manifest의 개발용 `devICloudURL`과 정식 `iCloudURL`을 구분한다. 단축어만 교체하면 `shortcutVersion`을 올리고 실행 버전은 유지한다. 정식 모듈 준비에는 해당 채널의 전용 링크와 서명 파일이 필요하다.

`npm run shortcuts:sign -- --manager`는 개발용 Manager 한 개만 서명한다. 일반적인 Core·Manager·모듈 JS 변경에는 Apple 재서명이 필요 없다.

## 정식 패키지

개발 키와 분리한 Ed25519 개인 키 파일 경로를 `CUTZ_SIGNING_KEY`에, 32바이트 공개 키의 Base64 값을 `CUTZ_PUBLIC_KEY`에 둔다. 저장소는 `CUTZ_REPOSITORY=owner/repo`로 지정한다. 승인받은 정식 작업에서만 버전과 발행 번호를 올린다.

- `npm run module:release -- "$id"`는 한 모듈을 `published/release/modules/<id>/`와 `published/release/assets/<sha256>.js`에 준비한다. `npm run module:verify`로 기존 서명과 파일도 확인한다.
- `npm run release`는 Host와 Manager를 준비한다. 개인 키가 없으면 CI용 미서명 후보만 `dist/release/unsigned/`에 만든다. 로컬 서명 시 `published/release/`에 준비한다. 기존 모듈과 이전 JS를 유지한다.
- 각 설명과 서명, JS를 같은 커밋에 포함한다. 단축어 교체와 JS 갱신은 별도로 승인한다. 태그 생성·푸시와 공개는 별도 작업이다. [GitHub 갱신](GITHUB-UPDATES.md)과 [기기 시험표](../shortcuts/MANAGER.md)를 확인한다.

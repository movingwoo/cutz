# 배포 파일 준비

로컬 개발과 GitHub Actions는 [`.node-version`](../.node-version)에 지정한 Node.js 26을 사용한다. fnm 사용자는 프로젝트 루트에서 `fnm install`과 `fnm use`를 차례로 실행한다. 최소 지원 버전은 `package.json`의 `22.18.0`이다.

`npm run release`는 `dist/release/`에 Manager, Apple 서명 단축어와 `registry.json`을 준비한다. 배포용 시작 코드는 공식 저장소와 공개 키를 모두 지정해야 만들어진다. 모듈은 각각 `published/`에 따로 준비한다.

## JS 모듈 작업

`my-module`은 명령 형식을 보여 주는 예시 ID다. 실제 작업할 모듈의 ID로 바꾼다. 모듈이 없는 상태에서도 기본 설치본을 만들 수 있다.

1. 처음에는 `npm run package:dev`로 기본 설치본을 준비한다. Scriptable에 저장한 코드와 같은 빌드의 `dist/dev/CutzDev/`와 `.cutz/dev-private.pem`이 기준이다. 키는 Mac에만 둔다.
2. 새 모듈은 `npm run create -- my-module`로 만든다. 생성 도구는 `manifest.json`의 표시 이름과 README 제목에 `Cutz ` 접두사를 붙인다. 기능 이름을 정할 때도 `Cutz 주사위 굴리기`처럼 접두사를 한 번만 쓴다. 빌드와 단축어 서명 전에 이름을 검사한다. `src/automations/<id>/`에 입력 형식과 실행 코드, 테스트, 사용법을 작성한다. ID는 단축어에 저장되므로 유지한다. 동일 ID의 기능 변경은 JS로 갱신한다.
3. `npm run modules:dev -- my-module`는 `dist/dev/CutzModules/`에 해당 모듈의 JS와 `registry.json`, `registry.sig`만 쓴다. 기존 설치본이 읽는 통합 목록을 유지하고 다른 모듈 정보는 직전 서명본에서 가져온다. ID를 생략한 `npm run modules:dev`는 전체 모듈을 빌드한다. 개발 버전은 `0.0.1`로 유지한다.
4. [개발 모듈 가져오기](../README.md#모듈만-업데이트하기)로 기기에서 갱신한다. `CUTZ_SYNC_DIR="/path/to/Scriptable" npm run modules:dev -- my-module`로 선택한 파일만 복사할 수 있다. 처음 동기화할 때는 기존 변경분도 포함된 `CutzModules/` 전체를 복사한다. 활성화는 Manager에서 승인한다. 기본 설치본과 다른 키, Manager 변경, Apple 파일 변경, 이전 목록과 손상된 JS는 거부한다.

## 모듈 하나 배포하기

GitHub 연동 시작 코드와 `moduleFeed: 1`이 표시된 Manager용 Release를 처음 한 번 준비한다. 최초 제공 모듈도 아래 방식으로 ID별로 준비한다. 현재 GitHub 읽기 경로는 공개 저장소용이다. Private 저장소에서는 인증 연동이 더 필요하다.

1. `src/automations/my-module/`의 JS와 테스트를 수정한다. 정식 변경분은 해당 `manifest.json`의 `version`만 올린다. 변경 설명은 선택 항목 `changes`에 적는다. 새 모듈은 고유한 ID와 이름을 지정한다.
2. [로컬 서명](#로컬-서명)에 나온 `CUTZ_PUBLIC_KEY`와 `CUTZ_SIGNING_KEY`를 설정한다. Manager 버전과 `release.json`의 `revision`은 유지한다.
3. 아래 명령으로 선택한 모듈만 빌드하고 서명한다. `module:verify`는 현재 배포 대상들의 기존 서명과 파일도 확인한다.

   ```sh
   node --test src/automations/my-module/index.test.ts
   npm run module:release -- my-module
   npm run module:verify
   ```

4. 아래 세 파일을 한 커밋으로 기본 브랜치에 반영한다. 버전별 JS는 재설치에 사용하므로 이전 파일을 유지한다. 명령은 로컬 파일만 준비하며 커밋이나 푸시를 수행하지 않는다.

   - `published/modules/my-module.json`
   - `published/modules/my-module.sig`
   - `published/assets/my-module-<버전>.js`

5. Manager의 **업데이트**에서 **모듈 새로고침**을 누른다. 승인 전 기존 JS가 실행되는지 확인하고 해당 항목의 **업데이트**를 선택한다. 새 모듈은 **둘러보기**에서 추가한다.

설명과 서명이 그대로면 파일을 다시 받지 않는다. [GitHub Contents API](https://docs.github.com/en/rest/repos/contents#get-repository-content)의 디렉터리 제한 때문에 이 형식은 모듈 499개까지 지원한다. 기존 모듈의 설명을 삭제하면 기기에서 불완전한 목록으로 처리한다.

## Apple 단축어 만들기

1. `scripts/shortcuts.ts`에서 공통 동작을 정의한다. 새 모듈은 [모듈별 iCloud 링크](#모듈별-icloud-링크) 절차로 이름과 ID를 넣고 개별 서명한다. JS만 수정하면 기존 서명본과 링크를 유지한다.
2. 다음 두 명령은 Manager, 목록 확인 도구와 호환용 공통 실행기를 위한 것이다. 이 단축어들의 동작이 바뀐 경우에만 해당 환경의 명령을 사용한다.
3. 전송할 내용을 점검한다. `shortcuts sign --mode anyone`은 Apple에 검증할 단축어 사본을 보낸다. 개인 데이터, 비밀 값과 키를 포함하지 않는다. [단축어 파일 공유](https://support.apple.com/ko-kr/guide/shortcuts/apdf01f8c054/ios) 승인을 받은 Mac에서 아래 명령을 실행한다.

   ```sh
   npm run shortcuts:sign
   npm run shortcuts:sign -- --release
   ```

4. `shortcuts/signed/{dev,release}/`의 서명본과 `index.json`을 함께 보관한다. 명령은 정의와 파일 해시가 같은 기존 서명본을 유지한다. 일반 빌드와 CI는 서명 명령을 호출하지 않는다. Apple 서명과 아래 목록 서명은 별개다.
5. `npm run package:dev`로 ZIP을 만들고 `Shortcuts/`에 있는 표시 이름 파일로 설치한다. `npm run build`만 실행해도 `dist/dev/Shortcuts/`에 같은 파일이 생긴다. `npx playwright install webkit`을 한 번 실행한 뒤 `npm run test:web`으로 화면과 저장 경로를 시험한다.

### 모듈별 iCloud 링크

1. Apple에 보낼 사본을 확인하고 전송 승인을 받은 뒤, 개발판은 `npm run shortcuts:sign -- --module my-module`, 정식판은 `npm run shortcuts:sign -- --module my-module --release`를 실행한다. 실제 모듈 ID를 사용한다. 이름, ID, 실행 경로와 단축어 동작이 그대로면 재서명하지 않는다. `shortcuts/signed/{dev,release}/modules/`에 해당 모듈의 `.shortcut`과 `index.json`을 함께 보관한다.
   해당 환경의 서명본을 Mac 단축어 앱에 추가한다. 개발판은 **Cutz Core**, 정식판은 **Cutz**를 연다. 가져오기 질문은 없다.
2. [iCloud 링크 복사](https://support.apple.com/ko-kr/guide/shortcuts-mac/apdf01f8c054/mac)로 공유한 단축어의 이름, ID, 실행 URL과 질문이 없는지 확인한다. 공개 링크에는 누구나 볼 수 있는 실행기만 담는다. 링크는 `https://www.icloud.com/shortcuts/` 뒤에 32자리 16진수 식별자가 오는 형식이다.
3. 모듈의 `manifest.json`에 개발용 **Cutz Core** 링크는 `devICloudURL`, 배포용 **Cutz** 링크는 `iCloudURL`로 지정한다. 대상 환경의 링크만 모듈 설명의 `iCloudURL`로 서명한다. 정식으로 공개한 모듈의 링크를 변경할 때도 모듈 버전을 올린다. JS만 변경할 때 링크는 그대로 둔다.
4. **받기**로 각 모듈의 단축어가 열리는지 확인한다. 개발용 ZIP에는 전용 링크를 등록한 모듈의 서명본도 이름별로 들어간다. 전용 링크가 없는 기존 모듈은 공통 실행기를 쓰므로 가져오기 질문에 ID를 붙여넣는다. 빌드와 CI는 Apple 서명이나 링크 생성을 요청하지 않는다.

테스트 기간에는 `env -u CUTZ_SYNC_DIR npm run package:dev -- --install`로 [설치 파일](../install/README.md)을 갱신하고 소스와 함께 `main`에 반영한다. 일반 개발 빌드와 CI는 `install/`을 변경하지 않는다. 테스트 설치본은 서명한 개발 목록을 포함하며 정식 배포와 분리된다.

## 공개 버전

개발 빌드는 항상 `v0.0.1` 한 세트를 만든다. 개발 중에는 버전과 배포 번호를 유지한다. 첫 공개 예정 버전은 `0.1.0`이며 이후 정식 업데이트 때만 아래 값을 올린다.

1. Manager나 공통 단축어를 Release로 배포할 때 `package.json`의 버전을 Git 태그에서 `v`를 뺀 값으로 두고 `release.json`의 `revision`을 올린다.
2. Manager가 바뀌면 `release.json`의 Manager 버전과 변경 사항을 갱신한다. 묶인 공통 코드 변경도 실행 파일 변경에 포함된다. 단축어가 바뀌면 `shortcuts`에서 해당 파일의 버전과 변경 사항을 갱신한다. 모듈만 바뀌면 [모듈 하나 배포하기](#모듈-하나-배포하기)를 따른다.
3. `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:jsc`를 실행한다. 공개 전 실제 기기에서 [인수 시험](../shortcuts/MANAGER.md)을 수행한다.

## 로컬 서명

서명 담당자만 관리하는 Ed25519 PKCS#8 PEM 파일을 프로젝트 밖에 보관한다. [Node.js의 서명 API](https://nodejs.org/api/crypto.html#cryptosignalgorithm-data-key-callback)와 [설계서의 서명 규격](../DESIGN.md#서명과-파일-형식)을 사용한다. 아래 예시의 저장소 이름과 비밀 키 파일 경로를 실제 값으로 바꾼다.

```sh
export CUTZ_REPOSITORY="owner/repo"
export CUTZ_SIGNING_KEY="/secure/path/to/ed25519.pem"
export CUTZ_PUBLIC_KEY="$(node --input-type=module -e '
  import { readFileSync } from "node:fs"
  import { createPrivateKey } from "node:crypto"
  import { publicBase64 } from "./scripts/pipeline.ts"
  console.log(publicBase64(createPrivateKey(readFileSync(process.env.CUTZ_SIGNING_KEY))))
')"
npm run release
```

기존 배포본이 있으면 `CUTZ_PREVIOUS_REGISTRY`에 이전 공식 `registry.json` 경로를 지정한다. 번호 역행, 같은 버전의 다른 해시, 버전 하락은 배포 검사를 실패시킨다. 개발용 비밀 키를 배포에 사용하지 않는다. 배포 비밀 키는 GitHub Actions나 iOS 기기로 복사하지 않는다.

## GitHub 초안과 단축어

- 저장소의 Actions 변수 `CUTZ_PUBLIC_KEY`에는 원본 공개 키 32바이트를 표준 Base64로 인코딩한 값만 넣는다. 워크플로는 저장소 이름을 GitHub에서 가져온다.
- [워크플로](../.github/workflows/cutz.yml)는 PR과 기본 브랜치에서 검사한다. `v*` 태그를 푸시하면 검사한 파일로 [릴리스 초안](https://cli.github.com/manual/gh_release_create)을 만든다. 공개 권한은 초안을 만드는 작업에만 있다.
- 동일 태그에서 로컬로 서명한 파일과 초안의 `registry.json`, `bootstrap.js`, 각 실행 파일을 바이트 단위로 대조한다. 모두 일치하면 로컬 `registry.sig`를 같은 초안에 첨부한다. 목록을 다시 포맷하면 서명이 달라진다.
- `dist/release/bootstrap.js`를 Scriptable에 **Cutz**로 저장한다. `cutz-manager-<버전>.shortcut`을 `Cutz Manager.shortcut`이라는 이름으로도 준비해 동작과 추가 화면을 시험한다. 사용자가 직접 받을 파일은 표시 이름으로 제공하고 배포 목록의 ID가 붙은 파일도 유지한다. 시작 코드나 공개 키가 바뀌면 Scriptable에 저장할 코드를 교체한다.
- GitHub에서 [변경 불가능한 릴리스](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)를 켜고 공개 전 서명과 파일을 다시 확인한다. 공개 직후 개발 폴더가 없는 iPhone과 iPad에서 최초 설치와 복구를 점검한다. README에는 검증한 조합만 기재한다.

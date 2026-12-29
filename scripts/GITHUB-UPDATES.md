# GitHub 테스트판 업데이트

[기기 사용법](../install/README.md#github에서-업데이트하기) · [정식 배포 절차](README.md)

개발 키는 로컬의 `.cutz/dev-private.pem`에 둔다. 아래 명령은 저장소 안에 파일을 준비한다. GitHub 게시와 기기 동기화는 별도 작업이다.

## 처음 설치할 파일과 Cutz Core, Manager 갱신

```sh
env -u CUTZ_SYNC_DIR npm run package:dev -- --install
```

`install/`의 설치본과 서명된 설치 정보, `install/updates/`의 목록과 새 JS를 같은 커밋으로 준비한다. 이 파일이 GitHub의 `main`에 반영되면 기존 기기는 **GitHub 업데이트 확인**으로 변경된 Manager나 모듈을 선택할 수 있다. 일반 `npm run package:dev`는 GitHub 설치본과 업데이트 목록을 건드리지 않는다.

개발용 **Cutz Manager** 단축어는 실행할 때마다 `install/manager.json`의 서명과 발행 번호를 확인한다. 새 버전일 때만 `install/Cutz Core.js`를 받는다. Core 자체의 서명과 설치 정보의 크기 및 SHA-256을 확인한 뒤 원본을 백업하고 교체한다. 개별 모듈 단축어와 **Run Script** 자동화에서는 확인하지 않는다.

- `--install`은 기존 설치 정보의 서명을 확인하고 이전에 지원하던 기본 목록의 해시를 보존한다. Core가 같으면 발행 번호와 서명도 같다. 기존 설치 정보와 `install/updates/registry.json`을 지우지 않는다.
- Apple 단축어가 달라지면 이전 단축어 조합을 유지하는 목록도 각각 서명해 `compatible`에 넣는다. 기기는 처음 설치한 목록의 단축어 정보와 일치하는 서명본으로만 Manager와 모듈을 갱신한다.
- 새 모듈은 [모듈별 서명과 iCloud 링크](README.md#모듈별-icloud-링크)를 준비한다. 기존 모듈은 링크와 표시 이름이 그대로면 JS만 업데이트한다. 단축어 교체가 필요하면 같은 **업데이트**에서 전용 링크를 연다. 사용자가 **추가 확인**을 마칠 때까지 링크를 다시 열지 않는다.
- 호환용 공통 실행기가 바뀌면 `coreTemplate`에 새 실행기의 크기와 SHA-256을 포함해 서명한다. 전용 링크가 없는 모듈은 Core에 포함된 파일을 검증한 뒤 내보낸다.
- `--install`은 서명한 업데이트 목록과 호환 목록도 Core에 포함한다. 설치 이력이 있는 기기는 관리 화면을 열 때 더 최신인 목록만 기기에서 반영한다. Manager나 모듈 설치에는 승인이 필요하다. **최신 배포본에서 설치**는 GitHub를 확인하고 **같은 버전 재설치**는 해당 버전의 목록을 사용한다.
- 기존 기기는 [새 Cutz Manager 단축어](../shortcuts/signed/dev/cutz-manager.shortcut)를 한 번 추가한다. 확인된 이전 `Cutz Test`는 백업 후 새 Core와 같은 내용으로 유지한다. Manager와 모듈의 설치 승인은 [기기 사용법](../install/README.md)을 따른다.
- 일반 로컬 빌드의 `standalone.js`에는 자동 교체용 서명이 없다. 로컬 시험은 Scriptable에서 직접 실행한다.

## 모듈만 갱신

```sh
id=magic-conch
env -u CUTZ_SYNC_DIR npm run modules:dev -- "$id" --github
```

`install/updates/`에서 서명된 최신 목록과 선택한 JS만 갱신한다. 기존 목록과 로컬 기본 설치본의 Manager 및 Apple 단축어가 일치해야 한다. ID를 생략하면 전체 모듈을 갱신한다. 처음 설치한 사용자도 **GitHub 업데이트 확인**으로 최신 모듈을 받는다. `--github`를 생략하면 iCloud 개발 모듈용 로컬 출력만 만든다.

## 확인

- `install/updates/registry.json`은 목록 원문과 개발 서명을 함께 보관한다. 매번 발행 번호가 증가하고 내용이 같으면 기존 번호를 재사용한다. 실행 파일 이름은 서명된 SHA-256 값이다. 이전에 게시한 JS는 이전 목록의 설치와 복구에 필요하므로 보존한다.
- 이 경로에서는 `0.0.1`을 유지한다. 정식 Release의 버전 비교와 별도로 서명, 발행 번호, API 호환성, Apple 단축어 일치 여부를 검사한다.
- `node --test tests/installer.test.ts tests/github-updates.test.ts tests/modules-dev.test.ts tests/module-feed.test.ts` 및 `npm run typecheck`, `npm test`로 확인한다. Manager를 바꿨다면 개발 패키지를 만든 뒤 `npm run test:jsc`와 `npm run test:web`도 실행한다.

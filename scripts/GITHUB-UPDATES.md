# Cutz GitHub 갱신

**Cutz Manager** 단축어는 `movingwoo/cutz`의 `main`에서 `published/host/`를 확인한다. GitHub API로 커밋을 조회하고, 통합 목록과 패키지 설명, 바이너리 서명, Core는 `raw.githubusercontent.com`에서 같은 커밋의 원본을 받는다. 해시로 식별하는 JS는 `main`에서 받아 검증한다. 기기 사용법은 [설치 안내](../install/README.md)를 따른다.

GitHub `main`에 검증한 패키지를 푸시하면 기기에서 확인할 수 있다. 별도 태그나 GitHub Release는 필요 없다.

## 최초 설치와 전체 배포 준비

```sh
fnm use
env -u CUTZ_SYNC_DIR npm run package -- --github
npm run verify
```

이 명령은 로컬에 서명된 패키지와 `dist/Cutz.zip`을 만든다. GitHub 게시, Apple 서명, iCloud 동기화는 수행하지 않는다. 새 Manager의 내장 공개 키와 일치하는 서명 키가 필요하다. 개인 키는 로컬에만 둔다.

처음 게시할 때는 `shortcuts/signed/`에서 검증한 Manager 단축어, 모듈별 단축어, 각 서명 기록을 `published/` 전체 및 사용 안내와 함께 배포한다. 게시 승인 전에는 원격에 반영하지 않는다. 설치기의 고정 공개 키나 실행 코드가 바뀐 경우에만 별도 승인을 받아 `npm run shortcuts:sign -- --manager`로 새 단축어를 서명한다.

## 변경된 대상만 준비하기

```sh
id=roll-dice
env -u CUTZ_SYNC_DIR npm run modules -- "$id" --github
npm run verify
```

Core만 변경했다면 `env -u CUTZ_SYNC_DIR npm run build -- host --github`, Manager만 변경했다면 `env -u CUTZ_SYNC_DIR npm run build -- manager --github`를 사용한다. 각각 해당 패키지만 준비한다. 이미 게시한 JS는 재설치와 복구에 필요하므로 유지한다.

각 대상의 `descriptor.json`과 `descriptor.sig`, 해당 JS를 한 커밋에 담는다. Core는 `host/Cutz.js`, Manager와 모듈은 `assets/<sha256>.js`를 쓴다.

내부 발행 번호 `revision`은 Core, Manager, 각 모듈마다 1부터 시작한다. [빌더](pipeline.ts)는 JS나 버전, 변경 내역, 단축어 정보 등 패키지 설명이 달라지면 해당 번호를 1 올린다. 같은 내용으로 다시 빌드하면 번호를 유지한다. 설치와 업데이트 화면에는 `version`만 표시한다. 버전이 같아도 새 발행 번호로 갱신할 수 있다.

모듈이나 Manager에 `--github`를 붙여 빌드하면 [목록 생성기](catalog.ts)가 게시 폴더의 모듈별 설명 원본과 서명, 검색 정보를 모아 [published/catalog.json](../published/catalog.json)에 서명한다. 모듈이 없으면 빈 목록에 서명한다. `npm run verify`는 통합 목록의 서명과 각 모듈 파일의 일치 여부를 확인한다. 기존 Manager를 위해 개별 파일도 계속 배포한다.

검색 정보만 변경한 경우 모듈의 `listing.json`과 `published/catalog.json`을 함께 배포하고 기기에서 **목록 새로고침**을 누른다. Apple 단축어만 교체할 때는 [단축어 서명 절차](README.md#apple-단축어-만들기)에 따라 `shortcutVersion`을 올린다.

## 기기에서 확인하기

**Cutz Manager** 단축어가 한 커밋에서 Core 설명·서명과 필요한 JS를 확인한다. 설치본이 있으면 검증한 원본을 `Cutz Core.js.previous`로 백업한다. 네트워크 실패 시 기존 검증본으로 시작한다. 다른 스크립트나 직접 편집한 파일은 자동 교체하지 않는다.

**단축어**의 **목록 새로고침**은 GitHub에 커밋과 통합 목록을 한 번씩 요청한다. 서명 오류, 항목 누락, 발행 번호 하락이 있으면 기존 목록을 유지한다. **목록 새로고침**과 **업데이트 확인** 모두 커밋 조회를 시작하기 전의 목록과 저장 직전의 목록을 비교한다. 다른 조회가 먼저 목록을 변경했으면 저장을 중단한다.

Manager 1.1.1의 [업데이트 확인](../src/manager/catalog.ts)은 커밋을 한 번 조회한 뒤 같은 커밋의 통합 목록과 Manager 설명·서명을 각각 검증한다. 목록 검증에 실패해도 호환되는 Manager 업데이트를 제공한다. Manager 검증에 실패하면 해당 업데이트를 차단하고 정상 모듈 목록은 갱신한다. 커밋을 확인할 수 없으면 두 조회를 모두 중단하고 오류와 함께 직전에 검증한 업데이트를 계속 표시한다.

로컬 시험과 iCloud 동기화는 모듈별 파일을 읽는다. 같은 ID가 양쪽에 있으면 서명을 검증한 뒤 높은 발행 번호를 택한다. 같은 번호의 다른 설명은 거절한다. 사용자 승인 뒤에만 새 JS를 받고 파일 길이와 해시를 검증한다. [기기 시험표](../shortcuts/MANAGER.md)에 실제로 관찰한 결과만 남긴다.

## Manager와 모듈의 설치 및 복원

1. [패키지 검증](../src/packages/verify.ts)에서 설명 원본의 Ed25519 서명을 확인하고 종류, ID, Host API와 발행 기록을 검사한다. [목록 조회](../src/manager/catalog.ts)는 활성 설치본을 바꾸지 않는다. 원격 버전이나 발행 번호가 이전으로 돌아가면 갱신을 거절한다.
2. [설치 승인](../src/packages/installer.ts) 후 JS를 임시 폴더에 받고 크기와 SHA-256을 확인한다. 사용자 입력이나 네트워크 응답을 기다리는 동안에는 저장소 잠금을 잡지 않는다.
3. 관리 작업은 Manager 잠금을 먼저 얻고 모듈 잠금을 얻는다. 설치 세대와 설치 ID가 달라졌거나 승인한 후보가 바뀌면 전환을 중단한다. [새 설치본](../src/packages/activate.ts)을 고유 경로에서 다시 검증한 뒤 설정과 함께 활성화한다. Manager가 교체되면 기존 메뉴를 종료하고 다음에 열 때 새 Manager를 실행한다.

기기별 저장소는 Scriptable의 로컬 라이브러리 아래 `Cutz/`에 있다. [상태 관리](../src/packages/state.ts)는 `manager/`와 각 `modules/<id>/`를 따로 처리한다.

| 기록 | 역할 |
| --- | --- |
| `state.json`의 `current`와 `previous` | 현재 설치본과 사용자가 복원할 수 있는 직전 정상 설치본이다. 각 참조는 JS와 당시 설정을 함께 가리킨다. |
| `state.previous.json`과 `.swap` | 상태 기록이나 [파일 교체](../src/platform/storage.ts)가 중단됐을 때 검증할 사본이다. |
| `recovery/<UUID>/` | 손상된 상태를 초기화하기 전에 보관한 사본이다. 설치 상태 점검에서는 이 사본이 가리키는 설치본과 설정도 보존한다. |
| `delete.pending.json` | 삭제가 확정되면 실행을 차단한다. 다음 관리 작업에서 선택한 정리를 마친 뒤 기록을 지운다. |
| `catalog/signed.json` | Manager 1.1.0부터 쓰는 통합 목록과 로컬 항목이다. 1.0.0으로 오프라인 복원할 때 쓸 기존 `catalog/modules.json` 배열은 그대로 둔다. |
| `seen/<종류>/<id>/` | 검증한 최고 발행 기록이다. 오프라인에서 이전 버전을 복원해도 이 기록은 유지한다. |
| `shortcuts/<id>.json` | Apple 단축어의 추가 대기·확인 기록이다. 모듈 설치 상태와 분리해 단축어만 갱신할 수 있다. |

복원은 JS와 당시 설정에만 적용된다. 저장한 데이터, Keychain 값, 외부 요청의 결과와 Apple 단축어는 그대로 남는다. 데이터 형식을 바꾸는 모듈은 복원한 버전도 기존 데이터를 읽을 수 있게 한다. 문제가 생기면 [기기별 복구 절차](../shortcuts/MANAGER.md#복구)를 따른다.

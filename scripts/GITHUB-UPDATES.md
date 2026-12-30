# Cutz GitHub 갱신

**Cutz Manager** 단축어는 `movingwoo/cutz`의 `main`에서 `published/host/`를 확인한다. GitHub API로 커밋과 목록을 조회하고, 설명과 바이너리 서명, Core는 `raw.githubusercontent.com`에서 같은 커밋의 원본을 받는다. 해시로 식별하는 JS는 `main`에서 받아 검증한다. 기기 사용법은 [설치 안내](../install/README.md)를 따른다.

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

각 대상의 `descriptor.json`과 `descriptor.sig`, 해당 JS를 한 커밋에 담는다. 모듈에는 서명된 `listing.json`도 포함한다. 검색 정보만 변경한 경우 이 파일만 배포하고 기기에서 **목록 새로고침**을 누르면 된다. Core는 `host/Cutz.js`, Manager와 모듈은 `assets/<sha256>.js`를 쓴다. 실행 파일을 바꾸지 않은 대상은 기존 발행 번호를 유지한다. 단축어 링크만 변경할 수 있다.

## 기기에서 확인하기

**Cutz Manager** 단축어가 한 커밋에서 Core 설명·서명과 필요한 JS를 확인한다. 설치본이 있으면 검증한 원본을 `Cutz Core.js.previous`로 백업한다. 네트워크 실패 시 기존 검증본으로 시작한다. 다른 스크립트나 직접 편집한 파일은 자동 교체하지 않는다.

**단축어**의 **목록 새로고침**이 한 커밋의 모듈 목록과 변경된 설명을 검사한다. **업데이트 확인**은 같은 커밋의 Manager도 확인한다. 동기화 폴더에 같은 ID가 있으면 양쪽 서명을 검증한 뒤 높은 발행 번호를 택한다. 같은 번호의 다른 설명은 거절한다. 사용자 승인 뒤에만 JS를 읽고 파일 길이와 해시를 검증한다. [기기 시험표](../shortcuts/MANAGER.md)에 실제로 관찰한 결과만 남긴다.

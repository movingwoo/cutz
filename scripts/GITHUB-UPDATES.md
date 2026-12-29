# GitHub 테스트판 업데이트

[기기 사용법](../install/README.md#github에서-업데이트하기) · [정식 배포 절차](README.md)

개발 키는 로컬의 `.cutz/dev-private.pem`에 둔다. 아래 명령은 저장소 안에 파일을 준비한다. GitHub 게시와 기기 동기화는 별도 작업이다.

## 첫 설치와 Manager 갱신

```sh
env -u CUTZ_SYNC_DIR npm run package:dev -- --install
```

`install/`의 설치본과 서명된 설치 정보, `install/updates/`의 목록과 새 JS를 같은 커밋으로 준비한다. 이 파일이 GitHub의 `main`에 반영되면 기존 기기는 **GitHub 업데이트 확인**으로 변경된 Manager나 모듈을 선택할 수 있다. 일반 `npm run package:dev`는 GitHub 설치본과 업데이트 목록을 건드리지 않는다.

## 모듈만 갱신

```sh
id=magic-conch
env -u CUTZ_SYNC_DIR npm run modules:dev -- "$id" --github
```

`install/updates/`에서 서명된 최신 목록과 선택한 JS만 갱신한다. 기존 목록과 로컬 기본 설치본의 Manager 및 Apple 단축어가 일치해야 한다. ID를 생략하면 전체 모듈을 갱신한다. 처음 설치한 사용자도 **GitHub 업데이트 확인**으로 최신 모듈을 받는다. `--github`를 생략하면 iCloud 개발 모듈용 로컬 출력만 만든다.

## 확인

- `install/updates/registry.json`은 목록 원문과 개발 서명을 함께 보관한다. 매번 발행 번호가 증가하고 내용이 같으면 기존 번호를 재사용한다. 실행 파일 이름은 서명된 SHA-256 값이다. 이전에 게시한 JS는 이전 목록의 설치와 복구에 필요하므로 보존한다.
- 이 경로에서는 `0.0.1`을 유지한다. 정식 Release의 버전 비교와 별도로 서명, 발행 번호, API 호환성, Apple 단축어 일치 여부를 검사한다.
- `node --test tests/github-updates.test.ts tests/modules-dev.test.ts tests/module-feed.test.ts` 및 `npm run typecheck`, `npm test`로 확인한다. Manager를 바꿨다면 개발 패키지를 만든 뒤 `npm run test:jsc`와 `npm run test:web`도 실행한다.

# 마법의 소라고둥 실기기 테스트

iPhone 또는 iPad용 **Cutz Test 0.0.1**입니다. 한 파일에 Manager, 공통 단축어, 소라고둥 모듈과 이미지 4장이 포함됩니다. ZIP이나 별도의 개발 폴더가 필요 없습니다.

## 처음 설치하기

1. [Scriptable](https://apps.apple.com/kr/app/scriptable/id1405459188)을 설치합니다.
2. Safari에서 [Cutz Test.scriptable](https://raw.githubusercontent.com/movingwoo/cutz/cutz-test/install/Cutz%20Test.scriptable)을 받습니다. 글자가 보이면 링크를 길게 눌러 파일로 다운로드합니다.
3. 파일 앱에서 받은 파일을 Scriptable로 열거나 **공유**에서 Scriptable을 선택합니다. 스크립트 이름을 공백 포함 `Cutz Test`로 저장합니다. 이미 같은 이름의 스크립트가 있다면 아래 교체 방법을 참고하세요.
4. Scriptable에서 **Cutz Test**를 실행하고 **Manager 설치**를 누릅니다. 이후 관리 화면은 이 스크립트를 다시 실행해 열 수 있습니다. [Cutz Manager 단축어](https://raw.githubusercontent.com/movingwoo/cutz/cutz-test/install/Cutz%20Manager.shortcut)는 선택 사항입니다.

### 기존 스크립트 교체 또는 직접 붙여넣기

기존 코드를 보관한 뒤 [Cutz Test.js 원문](https://raw.githubusercontent.com/movingwoo/cutz/cutz-test/install/Cutz%20Test.js) 전체를 복사합니다. Scriptable에서 기존 `Cutz Test`의 내용을 교체하거나 새 스크립트를 이 이름으로 저장합니다. `.scriptable` 파일에는 가져오기용 정보가 포함되어 있으므로 직접 붙여넣을 때는 `.js`를 사용합니다. 이전 개발본과 설치 목록이 다르면 기존 자료는 따로 보존되고 새로 설치하는 화면이 열립니다.

## 단축어 연결하기

1. **둘러보기**에서 **Cutz 마법의 소라고둥**을 선택하고 **받기**와 **파일 저장 · ID 복사**를 차례로 누릅니다.
2. 파일 앱에서 저장한 단축어를 엽니다. 가져오기 질문에 `magic-conch`를 붙여넣고 이름을 **Cutz 마법의 소라고둥**으로 지정합니다. 원래 쓰던 **마법의 소라고둥**은 그대로 둡니다.
3. Manager의 **내 단축어**에서 **Cutz 마법의 소라고둥**을 열어 **추가 확인**, **추가했어요**, **설치**를 차례로 누릅니다.
4. 단축어 앱에서 새 단축어를 실행합니다. 기본 문구 뒤에 질문을 붙이고 **실행**을 누릅니다. 인터넷을 끊고 다시 실행해 이미지와 물결 효과를 확인할 수 있습니다. **동작 줄이기**가 켜져 있으면 답이 바로 표시됩니다.

파일 저장이 안 되면 [같은 공통 실행기](https://raw.githubusercontent.com/movingwoo/cutz/cutz-test/install/Cutz%20%EB%A7%88%EB%B2%95%EC%9D%98%20%EC%86%8C%EB%9D%BC%EA%B3%A0%EB%91%A5.shortcut)를 받아 2단계부터 진행합니다. 이미 새 단축어를 추가했다면 **둘러보기**에서 **이미 추가했어요**로 연결할 수 있습니다. 가져오기 질문이 보이지 않으면 단축어 편집기 첫 번째 텍스트에 `magic-conch`만 넣습니다.

## 빌드 정보

[소스 코드](https://github.com/movingwoo/cutz/tree/b0aad31a9c0d4a538b800ed1dd41fdb9a5c0df55)에서 `npm run package:dev`로 빌드했습니다. 두 Scriptable 파일은 같은 `dist/dev/standalone.js`를 사용합니다. 단축어 두 개는 기존 서명 파일을 표시 이름으로 복사했습니다. 정식 배포와 GitHub 모듈 자동 갱신은 이 테스트에 포함되지 않습니다.

[Cutz 코드 라이선스](../LICENSE) · [모듈 안내 및 이미지 권리](../src/automations/magic-conch/README.md) · [외부 라이브러리 고지](THIRD_PARTY_NOTICES.txt) · [Scriptable 파일 가져오기 참고](https://github.com/supermamon/scriptable-scripts/blob/master/docs/importing.md)

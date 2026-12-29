# Cutz 설치와 업데이트

iPhone과 iPad의 [Scriptable](https://apps.apple.com/kr/app/scriptable/id1405459188)에서 쓰는 개발판 `0.0.1`입니다. 첫 설치와 업데이트 확인에는 인터넷이 필요합니다. 설치한 모듈은 오프라인에서도 실행됩니다.

## 첫 설치

이 안내의 다운로드는 새 Manager와 `published/dev/` 패키지가 GitHub `main`에 함께 게시된 뒤 사용하세요. 파일을 로컬에서만 준비한 상태라면 [개발 설치 안내](../shortcuts/START.txt)를 확인하세요.

1. Scriptable을 설치하고 한 번 엽니다. 이전 테스트판을 쓰던 기기라면 기존 **Cutz Core** 스크립트를 다른 이름으로 보관하세요. iCloud에 이미 새 설치본이 있다면 그대로 두세요.
2. [Cutz Manager 단축어](https://raw.githubusercontent.com/movingwoo/cutz/main/shortcuts/signed/dev/cutz-manager.shortcut)를 받아 동작을 확인하고 추가하세요. 이미 같은 이름의 단축어가 있다면 한 번 교체합니다.
3. **Cutz Manager**를 실행해 Scriptable과 GitHub 접근을 허용합니다. 단축어가 서명과 파일을 검증한 후 **Cutz Core**를 저장하고 엽니다. **Manager 설치**를 승인하세요.
4. **둘러보기**에서 **목록 새로고침**을 누릅니다. 원하는 모듈을 골라 **받기**를 누르고 iCloud에서 해당 단축어를 추가합니다. **내 단축어**에서 **추가 확인**을 누르고 JS 설치를 승인합니다.
5. 전용 링크가 없는 모듈은 **설치**를 누르면 됩니다. **내 단축어**에서 **실행**을 누르면 단축어 앱에 추가하지 않아도 바로 사용할 수 있습니다.

설치 승인과 설정은 기기마다 따로 보관합니다. 이전 테스트판의 상태와 설정은 가져오지 않습니다. 이미 **Cutz Core**를 여는 모듈 단축어가 있다면 실행 주소와 ID를 확인하고 **기존 단축어 연결**을 선택한 뒤 **내 단축어**에서 **설치**를 누르세요. 개인용 자동화는 아래의 새 사전으로 바꾸세요.

## 모듈 사용법

[모듈별 안내](../src/automations/)에서 해당 폴더의 README를 확인하세요. 전용 링크가 없어도 **내 단축어**에서 실행할 수 있습니다.

선택 사항인 [Cutz 목록 확인](https://raw.githubusercontent.com/movingwoo/cutz/main/shortcuts/signed/dev/cutz-inventory.shortcut)을 추가하면 **설정**의 **단축어 이름 확인**을 사용할 수 있습니다.

## 업데이트와 복원

- **Cutz Manager** 단축어를 열면 실행 전에 새 Core를 확인합니다. 검증한 변경분이 있으면 기존 파일을 백업하고 교체합니다. 연결에 실패하면 이미 검증한 Core를 사용합니다. 직접 편집한 스크립트는 자동으로 교체하지 않습니다.
- **업데이트**에서 **업데이트 확인**을 누릅니다. JS와 Apple 단축어가 함께 바뀌어도 모듈의 **업데이트** 한 곳에서 각각 승인합니다. JS만 바뀌면 단축어는 그대로 씁니다. 단축어를 새로 받았다면 **추가 확인**을 누르세요. Manager 자체 갱신은 다음에 열 때 적용됩니다.
- **내 단축어**의 모듈에서 **이전 버전 복원**을 누르면 기기에 보관한 직전 JS와 설정으로 돌아갑니다. Manager는 **설정**에서 **Manager 복구**를 선택합니다.
- Scriptable에서 **Cutz Core**를 직접 열면 관리 화면이 열립니다. Core 자동 교체는 **Cutz Manager** 단축어로 실행할 때만 동작합니다. 모듈 URL과 사전 호출은 관리 화면과 업데이트 확인을 건너뜁니다.

## 개인용 자동화

Scriptable의 **Run Script**에서 스크립트 **Cutz Core**를 고르고 아래와 같이 숫자 `schema`, 문자열 `op`와 `id`, 사전 `input`을 전달합니다.

```json
{"schema":2,"op":"run","id":"roll-dice","input":{"d6":2}}
```

결과는 한 번만 반환합니다. 성공하면 `data`를, 실패하면 `error.code`를 확인하세요. 화면을 열려면 `scriptable:///run/Cutz%20Core?cutz=roll-dice`처럼 모듈 ID 하나만 URL에 넣으세요.

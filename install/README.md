# Cutz Core 설치

iPhone과 iPad용 개발판 `0.0.1`입니다. 처음 설치할 때 인터넷 연결이 필요합니다. 정식 배포판 `Cutz`와 설치 상태가 분리됩니다.

1. [Scriptable](https://apps.apple.com/kr/app/scriptable/id1405459188)을 설치하고 한 번 엽니다.
2. [Cutz Manager.shortcut](https://raw.githubusercontent.com/movingwoo/cutz/main/shortcuts/signed/dev/cutz-manager.shortcut)을 받아 파일 앱에서 엽니다. 동작을 확인하고 **Cutz Manager**로 추가합니다. 이전 Manager 단축어가 있다면 한 번만 이 파일로 교체하세요.
3. 단축어 앱에서 **Cutz Manager**를 실행하고 Scriptable 열기와 GitHub 접근을 허용합니다. 단축어가 설치 정보와 파일의 서명, 크기, 해시를 확인한 뒤 Scriptable에 **Cutz Core**를 저장합니다.
4. 처음이라면 **Manager 설치**를 누릅니다. 기존 기기에서 **Manager 업데이트**가 표시되면 승인한 뒤 다시 엽니다. 업데이트를 미뤘다면 **업데이트**에서 **GitHub 업데이트 확인**을 선택하세요.

## 자동 업데이트와 기존 단축어

**Cutz Manager 단축어**를 실행할 때마다 GitHub에서 Cutz Core의 최신 발행 번호를 확인합니다. 새 버전이 있으면 파일을 검증하고 기존 파일을 `Cutz Core.js.backup`으로 보관한 뒤 교체합니다. 연결이나 검증에 실패하면 기기에 남아 있는 정상 버전으로 엽니다. 첫 설치에 실패하면 오류에 표시된 단계와 HTTP 코드를 확인하세요.

새 Core에서 관리 화면을 열면 함께 받은 서명된 모듈 목록을 반영합니다. **모듈 단축어**와 **Run Script** 자동화는 실행 전에 업데이트를 확인하지 않습니다. Scriptable에서 **Cutz Core**를 직접 열면 Core의 새 버전은 확인하지 않습니다.

기존 **Cutz Test**는 미리 지우거나 이름을 바꾸지 마세요. 이전 공개 설치본으로 확인되면 원본을 백업하고 기존 단축어와 자동화가 계속 열 수 있도록 같은 이름으로 최신 Core 사본을 유지합니다. 새 기기에는 **Cutz Core**만 만듭니다. 아주 초기 버전은 설치를 다시 승인해야 할 수 있습니다.

직접 편집한 파일은 자동으로 교체하지 않습니다. **Cutz Core**가 수정되었다는 메시지가 나오면 해당 스크립트를 다른 이름으로 보관하고 **Cutz Manager**를 다시 실행하세요. 수정한 **Cutz Test**를 계속 가리키는 단축어는 실행 대상을 **Cutz Core**로 변경하세요.

### 주사위가 안 보이거나 소라고둥이 열리지 않을 때

1. **Cutz Manager** 단축어를 실행하고 **Manager 업데이트**를 승인합니다. 다시 열고 **둘러보기**에서 **주사위 굴리기**를 확인하세요. 목록이 그대로라면 **업데이트**에서 **GitHub 업데이트 확인**을 누릅니다.
2. **내 단축어**에서 **Cutz 마법의 소라고둥**을 열고 **Manager에서 실행**을 누릅니다. 질문창이 열리면 설치된 모듈을 그대로 쓸 수 있습니다.
3. Scriptable에 **Cutz Core**만 있고 기존 단축어가 **Cutz Test**를 열면 **갱신** 또는 **다시 받기**로 새 파일을 저장합니다. 파일 앱에서 열어 가져오기 질문에 `magic-conch`를 붙여넣고 같은 모듈의 단축어를 교체합니다. Manager로 돌아와 **추가 확인**을 누르세요.

직접 편집하려면 소라고둥 단축어의 첫 텍스트를 `magic-conch`로 두고 마지막 URL의 `Cutz%20Test`를 `Cutz%20Core`로 변경하세요. Safari에서 `scriptable:///run/Cutz%20Core?cutz=magic-conch`로 직접 시험할 수 있습니다. 모듈 재설치는 단축어 앱에 저장한 URL을 바꾸지 않습니다.

## GitHub에서 업데이트하기

1. **Cutz Manager**를 열고 **업데이트**에서 **GitHub 업데이트 확인**을 누릅니다.
2. **Manager**나 설치한 모듈을 선택합니다. 변경된 항목이 두 개 이상이면 **모두 업데이트**로 한 번에 진행할 수 있습니다. 새 모듈은 **둘러보기**에 표시됩니다.
3. 변경 내용과 권한을 확인하고 항목별로 승인합니다. 중간에 취소하거나 다운로드가 실패하면 이미 완료한 항목은 유지됩니다. Manager는 마지막에 갱신하며 다음 실행부터 적용됩니다.

개발판은 버전이 모두 `0.0.1`입니다. 같은 버전의 변경은 파일 해시 앞 여덟 자리로 구분합니다. 업데이트 확인 시 서명된 목록을 받고, 승인한 항목의 파일만 필요할 때 받습니다. 설치한 모듈은 오프라인에서도 실행됩니다.

**복원** · **내 단축어**의 모듈 상세 화면에서 **이전 버전 복원**을 선택하세요. Manager는 **설정**의 **Manager 복구**에서 **직전 버전 복원**을 선택합니다. 복원할 파일이 있을 때만 표시됩니다.

Manager와 모듈의 JS는 사용자 승인 후 갱신됩니다. Apple 단축어 자체의 동작이 변경되면 새 단축어 파일을 추가하세요. [개발용 업데이트 파일 준비](../scripts/GITHUB-UPDATES.md)

복구나 재설치에서 **최신 배포본에서 설치**를 선택하면 GitHub 목록을 다시 확인합니다. 오프라인에서는 **같은 버전 재설치**로 기기에 있는 원본을 사용할 수 있습니다.

## 주사위 굴리기 추가하기

주사위 개수만 묻는다면 **Cutz Manager** 단축어로 Core를 갱신하고 **GitHub 업데이트 확인**에서 Manager 업데이트를 승인한 뒤 다시 엽니다.

1. **둘러보기**에서 **주사위 굴리기**를 열고 **받기**, **파일 저장 · ID 복사**를 누릅니다.
2. 파일 앱에서 **주사위 굴리기.shortcut**을 열어 가져오기 질문에 `roll-dice`를 붙여넣고 **주사위 굴리기**로 추가합니다. 같은 이름의 원본 단축어가 있으면 먼저 다른 이름으로 보관하세요.
3. **내 단축어**에서 **주사위 굴리기**를 열고 **추가 확인**, **추가됨**, **설치**를 차례로 누릅니다.
4. 단축어를 실행합니다. 기본 d6 2개에 d20의 **+**를 한 번 누르고 **굴리기**를 누르면 세 주사위의 눈과 합계를 보여 줍니다. [다른 종류 선택과 자동화 호출](../src/automations/roll-dice/README.md)

## 소라고둥 추가하기

1. Manager의 **둘러보기**에서 **Cutz 마법의 소라고둥**을 선택하고 **받기**를 누릅니다.
2. **파일 저장 · ID 복사**를 누르고 파일 앱에서 **Cutz 마법의 소라고둥.shortcut**을 엽니다. 가져오기 질문에 `magic-conch`를 붙여넣고 **Cutz 마법의 소라고둥**으로 추가합니다.
3. Manager의 **내 단축어**에서 **Cutz 마법의 소라고둥**을 열어 **추가 확인**, **추가됨**, **설치**를 차례로 누릅니다.
4. 단축어 앱에서 **Cutz 마법의 소라고둥**을 실행합니다. 질문을 적고 **실행**을 누르면 결과가 표시됩니다. 설치 후에는 오프라인에서도 동작합니다.

**이미 추가했다면** 1단계에서 **추가됨**을 선택해 모듈 설치를 승인합니다. 추가 대기 중이라면 3단계부터 진행합니다. 기존 **마법의 소라고둥**은 별도 단축어입니다.

**추가 상태 초기화**는 Manager에 저장한 단축어 추가 정보만 지웁니다. 단축어 앱의 항목과 설치한 모듈, 설정은 유지됩니다.

**실행 기록**은 **설정**에서 **설치 상태 점검**을 눌렀을 때 기록이 있는 경우에만 표시됩니다. 최근 50건을 확인하거나 **기록 지우기**로 삭제할 수 있습니다.

<details>
<summary>단축어를 사용할 수 없을 때 Scriptable에서 직접 설치하기</summary>

1. 직접 설치할 때는 아래 고정된 빌드를 사용합니다. 자동 갱신은 **Cutz Manager** 단축어를 추가하고 실행할 때 시작됩니다.
2. Scriptable에서 [새 스크립트](https://open.scriptable.app/add)를 열고 아래 코드를 붙여 넣습니다. **Cutz 설치**로 저장한 뒤 실행합니다. 이 코드는 이번 빌드를 한 번만 받아 저장합니다. 같은 이름의 스크립트는 덮어쓰지 않습니다.

```javascript
const local = FileManager.local()
const fm = local.isFileStoredIniCloud(module.filename) ? FileManager.iCloud() : local
const path = fm.joinPath(fm.documentsDirectory(), "Cutz Core.js")
const blob = "14663f66d12c97a3649cfca59be1379c82e8c63d"
const req = new Request("https://api.github.com/repos/movingwoo/cutz/git/blobs/" + blob)
req.headers = { Accept: "application/vnd.github.raw+json" }
req.onRedirect = () => null
const data = await req.load()
if (req.response.statusCode !== 200 || data.getBytes().length !== 728242)
  throw Error("Cutz Core를 받지 못했습니다.")
if (fm.fileExists(path)) throw Error("Cutz Core가 이미 있습니다.")
fm.write(path, data)
```

3. Scriptable 목록에서 **Cutz Core**를 실행하고 **Manager 설치**를 누릅니다. 직접 실행할 때는 새 버전을 확인하지 않습니다.

직접 설치하려면 [Cutz Core.scriptable](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Core.scriptable)을 받아 Scriptable로 공유하거나 [JS 원문](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Core.js)을 복사해 `Cutz Core`로 저장합니다.

</details>

[모듈 사용법](../src/automations/magic-conch/README.md) · [코드 라이선스](../LICENSE) · [외부 라이브러리 고지](THIRD_PARTY_NOTICES.txt)

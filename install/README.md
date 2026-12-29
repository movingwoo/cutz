# Cutz Test 설치

iPhone과 iPad에서 쓰는 개발 버전 `0.0.1`입니다. [Scriptable](https://apps.apple.com/kr/app/scriptable/id1405459188)에 Manager와 소라고둥을 한 번에 설치합니다. Apple 단축어는 iCloud에서 추가합니다.

## Scriptable에서 GitHub 설치본 가져오기

1. 이전 `Cutz Test`가 있다면 기존 코드를 보관하고 이름을 바꿉니다. 새 빌드에서는 Manager와 모듈을 다시 설치할 수 있습니다. 단축어 앱에 추가해 둔 소라고둥은 유지하세요.
2. Scriptable에서 [새 스크립트](https://open.scriptable.app/add)를 열고 아래 코드를 붙여 넣습니다. **Cutz 설치**로 저장한 뒤 실행합니다. 이 코드는 이번 빌드를 한 번만 받아 저장합니다. 같은 이름의 스크립트는 덮어쓰지 않습니다.

```javascript
const local = FileManager.local()
const fm = local.isFileStoredIniCloud(module.filename) ? FileManager.iCloud() : local
const path = fm.joinPath(fm.documentsDirectory(), "Cutz Test.js")
const blob = "9d3acd66194d595fe7c8fb487f9601f3c112ecc3"
const req = new Request("https://api.github.com/repos/movingwoo/cutz/git/blobs/" + blob)
req.headers = { Accept: "application/vnd.github.raw+json" }
req.onRedirect = () => null
const data = await req.load()
if (req.response.statusCode !== 200 || data.getBytes().length !== 647795)
  throw Error("Cutz Test를 받지 못했습니다.")
if (fm.fileExists(path)) throw Error("Cutz Test가 이미 있습니다.")
fm.write(path, data)
```

3. Scriptable 목록에서 **Cutz Test**를 실행하고 **Manager 설치**를 누릅니다. 다음부터는 **Cutz Test**만 실행하면 됩니다.

직접 설치하려면 [Cutz Test.scriptable](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Test.scriptable)을 받아 Scriptable로 공유하거나 [JS 원문](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Test.js)을 복사해 `Cutz Test`로 저장합니다.

## 소라고둥 추가하기

1. Manager의 **둘러보기**에서 **Cutz 마법의 소라고둥**을 선택하고 **받기**를 누릅니다.
2. [iCloud 단축어](https://www.icloud.com/shortcuts/f9630f06b5ef4872b5a19e7d748f97be)가 열리면 동작을 검토하고 추가합니다. 파일 저장, 이름 변경, ID 입력은 필요 없습니다.
3. Manager의 **내 단축어**에서 **Cutz 마법의 소라고둥**을 열어 **추가 확인**, **추가했어요**, **설치**를 차례로 누릅니다.
4. 단축어 앱에서 **Cutz 마법의 소라고둥**을 실행합니다. 질문을 적고 **실행**을 누르면 결과가 표시됩니다. 설치 후에는 오프라인에서도 동작합니다.

**이미 추가했다면** 1단계에서 **이미 추가했어요**를 선택해 모듈 설치를 승인합니다. 추가 대기 중이라면 3단계부터 진행합니다. 기존 **마법의 소라고둥**은 별도 단축어입니다.

이 테스트용 링크는 `Cutz Test`를 실행합니다. 정식 `Cutz`와 GitHub 모듈 자동 갱신은 이번 테스트에 포함되지 않습니다.

[모듈 사용법](../src/automations/magic-conch/README.md) · [코드 라이선스](../LICENSE) · [외부 라이브러리 고지](THIRD_PARTY_NOTICES.txt)

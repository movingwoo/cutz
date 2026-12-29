# Cutz Test 설치

iPhone과 iPad용 테스트판 `0.0.1`입니다. 처음 설치할 때 인터넷 연결이 필요합니다.

1. [Scriptable](https://apps.apple.com/kr/app/scriptable/id1405459188)을 설치하고 한 번 엽니다.
2. [Cutz Manager 단축어 추가](https://www.icloud.com/shortcuts/e3506bd5f24a45aabc499ece29ae2865)를 열고 동작을 확인한 뒤 **단축어 추가**를 누릅니다. 이전 Manager가 있다면 이름을 바꿔 보관하세요.
3. 단축어 앱에서 **Cutz Manager**를 실행합니다. Scriptable 열기와 GitHub 접근을 허용합니다. 단축어가 서명과 파일 내용을 확인한 뒤 Scriptable에 `Cutz Test`를 저장합니다.
4. **Manager 설치**를 누릅니다. 다음부터 **Cutz Manager**는 기기에 저장된 `Cutz Test`를 엽니다. 설치한 모듈은 오프라인에서도 사용할 수 있습니다.

아주 초기 테스트판에서 **백업 후 설치**가 보이면 기존 스크립트를 같은 폴더의 `Cutz Test-….js.backup`으로 보관할 수 있습니다. 이 경우 Manager와 모듈 설치를 다시 승인해야 합니다.

다운로드에 실패하면 표시된 단계(**설치 정보** 또는 **Cutz Test.js**)와 원본·API의 HTTP 코드를 확인하세요. 단축어가 GitHub 원본과 API에 모두 접속할 수 있어야 두 경로를 시도할 수 있습니다. 이전 단축어에서 ‘GitHub에서 Cutz Test를 받지 못했습니다.’만 보이면 위 링크로 새 **Cutz Manager**를 추가하세요.

직접 수정했거나 식별할 수 없는 `Cutz Test`는 그대로 열립니다. 새로 설치하려면 기존 스크립트 이름을 바꿔 보관한 뒤 **Cutz Manager**를 다시 실행하세요.

## GitHub에서 업데이트하기

1. **Cutz Manager**를 열고 **업데이트**에서 **GitHub 업데이트 확인**을 누릅니다.
2. **Manager**나 설치한 모듈을 선택합니다. 변경된 항목이 두 개 이상이면 **모두 업데이트**로 한 번에 진행할 수 있습니다. 새 모듈은 **둘러보기**에 표시됩니다.
3. 변경 내용과 권한을 확인하고 항목별로 승인합니다. 중간에 취소하거나 다운로드가 실패하면 이미 완료한 항목은 유지됩니다. Manager는 마지막에 갱신하며 다음 실행부터 적용됩니다.

개발판은 버전이 모두 `0.0.1`입니다. 같은 버전의 변경은 파일 해시 앞 여덟 자리로 구분합니다. 업데이트 확인 시 서명된 목록을 받고, 승인한 항목의 파일만 필요할 때 받습니다. 평소 실행은 오프라인으로 동작합니다.

**이전 설치에서 처음 전환할 때** · GitHub 업데이트 메뉴가 없는 경우 Scriptable에서 기존 `Cutz Test` 이름을 바꿔 보관하고 **Cutz Manager**를 한 번 실행해 새 시작 코드를 받으세요. 이 기능을 지원하는 설치본과 업데이트 목록이 모두 GitHub에 게시된 후 진행하세요. 기존 공개판 `678bfcd`와 `d8ef678`은 같은 기기의 설치 기록과 설정을 그대로 사용합니다. **GitHub 업데이트 확인**을 누르고 **Manager 업데이트**를 승인한 뒤 다시 엽니다. 이전 Apple 단축어를 다시 추가할 필요는 없습니다.

**복원** · **내 단축어**의 모듈 상세 화면에서 **이전 버전 복원**을 선택하세요. Manager는 **설정**의 **Manager 복구**에서 **직전 버전 복원**을 선택합니다. 복원할 파일이 있을 때만 표시됩니다.

Manager와 모듈의 JS를 업데이트합니다. Scriptable 시작 코드 자체나 Apple 단축어의 동작이 바뀌면 별도 교체가 필요할 수 있습니다. [개발용 업데이트 파일 준비](../scripts/GITHUB-UPDATES.md)

## 소라고둥 추가하기

1. Manager의 **둘러보기**에서 **Cutz 마법의 소라고둥**을 선택하고 **받기**를 누릅니다.
2. [iCloud 단축어](https://www.icloud.com/shortcuts/f9630f06b5ef4872b5a19e7d748f97be)가 열리면 동작을 검토하고 추가합니다. 파일 저장, 이름 변경, ID 입력은 필요 없습니다.
3. Manager의 **내 단축어**에서 **Cutz 마법의 소라고둥**을 열어 **추가 확인**, **추가됨**, **설치**를 차례로 누릅니다.
4. 단축어 앱에서 **Cutz 마법의 소라고둥**을 실행합니다. 질문을 적고 **실행**을 누르면 결과가 표시됩니다. 설치 후에는 오프라인에서도 동작합니다.

**이미 추가했다면** 1단계에서 **추가됨**을 선택해 모듈 설치를 승인합니다. 추가 대기 중이라면 3단계부터 진행합니다. 기존 **마법의 소라고둥**은 별도 단축어입니다.

**설치 완료만 보인다면** 완료 창이나 모듈 상세 화면에서 **단축어 추가 화면 열기**를 누릅니다. 이 버튼도 없다면 이전 설치본인지 확인하고 위에서 새 Manager를 실행하세요.

**추가 상태 초기화**는 Manager에 저장한 단축어 추가 정보만 지웁니다. 단축어 앱의 항목과 설치한 모듈, 설정은 유지됩니다.

**실행 기록**은 **설정**에서 **설치 상태 점검**을 눌렀을 때 기록이 있는 경우에만 표시됩니다. 최근 50건을 확인하거나 **기록 지우기**로 삭제할 수 있습니다.

이 테스트용 링크는 `Cutz Test`를 실행합니다. 정식 배포판 `Cutz`와 설치 상태가 분리됩니다.

<details>
<summary>단축어를 사용할 수 없을 때 Scriptable에서 직접 설치하기</summary>

1. 이전 `Cutz Test`가 있다면 기존 코드를 보관하고 이름을 바꿉니다. 새 빌드에서는 Manager와 모듈을 다시 설치할 수 있습니다. 단축어 앱에 추가해 둔 소라고둥은 유지하세요.
2. Scriptable에서 [새 스크립트](https://open.scriptable.app/add)를 열고 아래 코드를 붙여 넣습니다. **Cutz 설치**로 저장한 뒤 실행합니다. 이 코드는 이번 빌드를 한 번만 받아 저장합니다. 같은 이름의 스크립트는 덮어쓰지 않습니다.

```javascript
const local = FileManager.local()
const fm = local.isFileStoredIniCloud(module.filename) ? FileManager.iCloud() : local
const path = fm.joinPath(fm.documentsDirectory(), "Cutz Test.js")
const blob = "3e8947d045f22e8c4326c601fc52669a6334062d"
const req = new Request("https://api.github.com/repos/movingwoo/cutz/git/blobs/" + blob)
req.headers = { Accept: "application/vnd.github.raw+json" }
req.onRedirect = () => null
const data = await req.load()
if (req.response.statusCode !== 200 || data.getBytes().length !== 681635)
  throw Error("Cutz Test를 받지 못했습니다.")
if (fm.fileExists(path)) throw Error("Cutz Test가 이미 있습니다.")
fm.write(path, data)
```

3. Scriptable 목록에서 **Cutz Test**를 실행하고 **Manager 설치**를 누릅니다. 다음부터는 **Cutz Test**만 실행하면 됩니다.

직접 설치하려면 [Cutz Test.scriptable](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Test.scriptable)을 받아 Scriptable로 공유하거나 [JS 원문](https://raw.githubusercontent.com/movingwoo/cutz/main/install/Cutz%20Test.js)을 복사해 `Cutz Test`로 저장합니다.

</details>

[모듈 사용법](../src/automations/magic-conch/README.md) · [코드 라이선스](../LICENSE) · [외부 라이브러리 고지](THIRD_PARTY_NOTICES.txt)

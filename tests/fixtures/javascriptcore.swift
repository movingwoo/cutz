import Foundation
import JavaScriptCore

let context = JSContext()!
context.exceptionHandler = { _, error in
    print(error?.toString() ?? "JS error")
    print(error?.objectForKeyedSubscript("stack")?.toString() ?? "")
    exit(1)
}
let decode: @convention(block) (String) -> [UInt8] = { [UInt8](Data(base64Encoded: $0)!) }
context.setObject(decode, forKeyedSubscript: "decodeBase64" as NSString)
let source = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
context.evaluateScript(source)
let result = context.evaluateScript("verdict")?.toString() ?? ""
print("JavaScriptCore", result)
if result != "OK" { exit(1) }

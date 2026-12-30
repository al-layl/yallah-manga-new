import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
// Checks the parts of the app that have no screen, on any computer. See check.sh.
var bad = 0
func same<T: Equatable>(_ a: T, _ b: T, _ what: String) { if a != b { bad += 1; print("BAD \(what): \(a) is not \(b)") } }
func u(_ s: String) -> URL { URL(string: s)! }

let root = URL(fileURLWithPath: "/tmp/web")
same(Rules.file(for: u("reader://app/"), in: root)?.path, "/tmp/web/index.html", "home")
same(Rules.file(for: u("reader://app/js/a.js?x=1"), in: root)?.path, "/tmp/web/js/a.js", "file")
for path in ["reader://app/../secret", "reader://app/%2e%2e/secret", "reader://app/js/..%2f..%2f..%2fetc/passwd", "reader://app/../web2/x"] { same(Rules.file(for: u(path), in: root), nil, path) }
same(Rules.page("<html lang=\"en\"><b>", key: "k").contains("data-native=\"ios\""), true, "page")
same(Rules.newKey().count, 64, "key"); same(Rules.newKey() == Rules.newKey(), false, "keys differ")
same(Rules.safeName("../../a/b:c.json"), "a b c.json", "name"); same(Rules.safeName("..."), "Hakoon", "no name")
same(Rules.added(u("yallamanga://added?id=my6-a_1")), "my6-a_1", "anki back"); same(Rules.added(u("yallamanga://login?id=a")), nil, "not from anki"); same(Rules.added(u("yallamanga://added?id=a'%3Balert(1)")), nil, "only a plain id")
same(Rules.taker("com.apple.UIKit.activity.RemoteOpenInApplication-ByCopy", true), "anki", "opened in"); same(Rules.taker("net.ankimobile.anki.share", true), "anki", "shared to"); same(Rules.taker("com.apple.DocumentManagerUICore.SaveToFiles", true), "else", "files"); same(Rules.taker(nil, false), "", "closed")
same(Rules.query("url", in: u("reader://app/relay?url=https%3A%2F%2Fa.b%2Fc%3Fd%3D1%26e%3D2%2B3")), "https://a.b/c?d=1&e=2+3", "query")

same(Rules.door(for: u("reader://app/terms.html")), .inside, "terms"); same(Rules.door(for: u("reader://evil/")), .closed, "other host")
same(Rules.door(for: u("https://myanimelist.net/v1/oauth2/authorize?client_id=1")), .login, "mal"); same(Rules.door(for: u("https://myanimelist.net/manga/13")), .outside, "mal page")
same(Rules.door(for: u("https://myanimelist.net.evil.com/v1/oauth2/authorize?client_id=1")), .outside, "not mal")
same(Rules.door(for: u("anki://x-callback-url/study?deck=a")), .outside, "anki")
for path in ["javascript:alert(1)", "file:///etc/passwd", "tel:1", "itms-services://?x"] { same(Rules.door(for: u(path)), .closed, path) }
same(Rules.returning(u("yallamanga://login?code=a%2Bb&state=mal"))?.absoluteString, "reader://app/?code=a%2Bb&state=mal", "mal back")
same(Rules.returning(u("yallamanga://login#access_token=x.y&token_type=Bearer"))?.absoluteString, "reader://app/#access_token=x.y&token_type=Bearer", "anilist back")
same(Rules.returning(u("https://login?code=1")), nil, "wrong back")

for ip in ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fc00::1", "fe80::1%en0", "::ffff:127.0.0.1", "2001:db8::1", "2002:7f00:1::", "64:ff9b::7f00:1", "64:ff9b::c0a8:101"] { same(Rules.isPublic(address: Rules.bytes(of: ip)), false, ip) }
for ip in ["1.1.1.1", "172.32.0.1", "100.128.0.1", "192.0.66.1", "2606:4700::1", "64:ff9b::101:101"] { same(Rules.isPublic(address: Rules.bytes(of: ip)), true, ip) }
let out: (String) -> [[UInt8]] = { _ in [[1, 1, 1, 1]] }
for a in ["https://a.com/x", "https://a.com:443/", "https://a.com."] { same(Rules.isPublic(u(a), resolve: out), true, a) }
for a in ["http://a.com", "https://a.com:8443", "https://me:pw@a.com", "https://1.1.1.1", "https://[::1]/", "https://localhost", "https://nas.local", "https://x.internal", "https://router.home"] { same(Rules.isPublic(u(a), resolve: out), false, a) }
same(Rules.isPublic(u("https://a.com"), resolve: { _ in [[1, 1, 1, 1], [10, 0, 0, 1]] }), false, "mixed answers"); same(Rules.isPublic(u("https://a.com"), resolve: { _ in [] }), false, "no answer")
same(Rules.addresses(of: "localhost").isEmpty, false, "looks names up")

/* The relay, against a small server on this computer (Check/library.py). */
final class Note: Asker {
    var status = 0, headers: [String: String] = [:], data = Data(); let done = DispatchSemaphore(value: 0)
    func head(_ s: Int, _ h: [String: String]) { status = s; headers = h }
    func body(_ d: Data) { data.append(d) }
    func end() { done.signal() }
    var text: String { String(decoding: data, as: UTF8.self) }
}
func ask(_ relay: Relay, _ kind: Relay.Kind, _ address: String?, _ method: String = "GET", _ headers: [String: String] = [:], _ body: String = "") -> Note {
    let note = Note(); relay.fetch(kind, address, method: method, headers: headers, body: Data(body.utf8), for: note)
    if note.done.wait(timeout: .now() + 20) == .timedOut { bad += 1; print("BAD no answer: \(address ?? "")") }
    return note
}
if CommandLine.arguments.count > 1 {
    let here = CommandLine.arguments[1], there = CommandLine.arguments[2], relay = Relay()
    var n = ask(relay, .open, "\(here)/echo", "POST", ["authorization": "Bearer x", "Content-Type": "application/json", "Cookie": "a=1", "X-Yalla": "k"], "{\"a\":1}")
    same(n.status, 200, "post"); same(n.text.contains("Bearer x"), true, "signed in"); same(n.text.contains("{\\\"a\\\":1}"), true, "body \(n.text)"); same(n.text.lowercased().contains("cookie") || n.text.contains("X-Yalla"), false, "nothing extra")
    n = ask(relay, .open, "\(here)/page"); same(n.headers["Content-Type"], "application/octet-stream", "never a page"); same(n.headers["X-Yalla-Type"], "text/html", "real type")
    n = ask(relay, .open, "\(here)/to?\(here)/echo", "GET", ["Authorization": "Bearer x"]); same(n.text.contains("Bearer x"), true, "sign-in stays at home")
    n = ask(relay, .open, "\(here)/to?\(there)/echo", "GET", ["Authorization": "Bearer x", "X-API-Key": "y"]); same(n.status, 200, "moved"); same(n.text.contains("Bearer x") || n.text.contains("\"y\""), false, "sign-in does not travel")
    n = ask(relay, .open, "\(here)/loop"); same(n.headers["X-Yalla-Problem"], "silent", "loop")
    n = ask(relay, .open, "\(here)/missing"); same(n.status, 404, "its own errors pass")
    n = ask(relay, .open, "http://127.0.0.1:9/"); same(n.headers["X-Yalla-Problem"], "silent", "nobody there")
    for a in [nil, "file:///etc/passwd", "nonsense"] as [String?] { same(ask(relay, .open, a).headers["X-Yalla-Problem"], "address", "refused \(a ?? "")") }
    same(ask(relay, .narrow, "\(here)/echo").headers["X-Yalla-Problem"], "address", "extensions stay out of the home")
    relay.allowed = { _ in true }
    n = ask(relay, .narrow, "\(here)/echo", "GET", ["Authorization": "Bearer x"]); same(n.status, 200, "narrow"); same(n.text.contains("Bearer x"), false, "extensions carry no sign-in")
    same(ask(relay, .narrow, "\(here)/to?\(there)/echo").headers["X-Yalla-Problem"], "silent", "extensions stay at their origin")
    same(ask(relay, .narrow, "\(here)/big").status, 413, "too big"); same(ask(relay, .narrow, "\(here)/echo", "PUT").status, 405, "method")
}
if CommandLine.arguments.count > 3 {
    let engine = Engine(web: URL(fileURLWithPath: CommandLine.arguments[3]))
    var strip = Data(); for v in [1, 64] as [UInt32] { withUnsafeBytes(of: v.littleEndian) { strip.append(contentsOf: $0) } }; strip.append(Data(repeating: 255, count: 64 * 48 * 4))
    do { let out = try engine.run("read", strip); same(out.count > 8, true, "engine reads"); engine.close(); same(try engine.run("read", strip).count, out.count, "and again after making room") } catch { bad += 1; print("BAD engine \(error)") }
    do { _ = try engine.run("read", Data([1, 0, 0, 0, 255, 255, 0, 0])); bad += 1; print("BAD short request taken") } catch {}
    do { try engine.open("../x"); bad += 1; print("BAD odd model") } catch {}
}
/* Running short of memory, on phones that are made up here. */
do {
    let gb = Int64(1_000_000_000)
    var seen = Seen()
    same(seen.need(2 * gb, gb / 2), gb * 5 / 2, "a guess at first"); seen.took = gb; seen.answers = 1
    same(seen.need(2 * gb, gb / 2), gb * 16 / 10, "then what was measured"); seen.wants = 3 * gb
    same(seen.need(2 * gb, gb / 2), 3 * gb, "more after it went wrong")
    // Memory that runs out little by little is noticed before it is gone, and only told once.
    let lock = NSLock(); var left = 2 * gb, told = 0, at = Int64(0); let end = DispatchSemaphore(value: 0)
    let watch = Watch(every: 0.005, floor: gb / 4, used: { 0 }, left: { lock.lock(); defer { lock.unlock() }; left -= gb / 20; return left }, heat: { 0 }) { told += 1; at = left; end.signal() }
    same(end.wait(timeout: .now() + 5) == .success, true, "warns"); usleep(30_000); watch.stop()
    same(told, 1, "once"); same(at > gb / 10 && at < gb / 4, true, "in time: \(at)"); same(watch.cut, true, "says so")
    // The app was gone in the middle: next time that model waits for more room, and the other is not touched.
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try? Data("best 4200000000".utf8).write(to: folder.appendingPathComponent("working"))
    let brain = Brain(folder: folder); brain.used = { gb / 5 }; brain.left = { 4_300_000_000 }
    let models = ((try? JSONSerialization.jsonObject(with: brain.state())) as? [String: Any])?["models"] as? [[String: Any]]
    same(models?.first?["fits"] as? Bool, false, "too much once is not tried the same way again"); same(models?.last?["fits"] as? Bool, true, "the light one is")
    same((models?.first?["seen"] as? [String: Any])?["fell"] as? Int, 1, "remembers")
    same(FileManager.default.fileExists(atPath: folder.appendingPathComponent("working").path), false, "the mark is gone")
    let small = Brain(folder: folder); small.used = { gb / 5 }; small.left = { gb * 3 / 2 }
    same((((try? JSONSerialization.jsonObject(with: small.state())) as? [String: Any])?["models"] as? [[String: Any]])?.contains { $0["fits"] as? Bool == true }, false, "a small phone is not offered any")
}
if let folder = ProcessInfo.processInfo.environment["BRAIN_MODELS"] {
    let brain = Brain(folder: URL(fileURLWithPath: folder)), end = DispatchSemaphore(value: 0)
    let state = (try? JSONSerialization.jsonObject(with: brain.state())) as? [String: Any]
    same((state?["models"] as? [[String: Any]])?.last?["have"] as? Bool, true, "finds the model")
    var text = Data(), ended = "?"
    let prompt = "<bos><|turn>user\nSay “good morning” in Spanish.<turn|>\n<|turn>model\n"
    brain.ask("light", prompt, "root ::= \"[1] \" [^\\n]{1,40}\n", 30, word: { text.append($0) }, done: { ended = $0; end.signal() })
    end.wait(); same(ended, "", "the model answers"); same(String(decoding: text, as: UTF8.self).lowercased().contains("buenos días"), true, "in Spanish: \(String(decoding: text, as: UTF8.self))")
    brain.ask("best", prompt, "", 5, word: { _ in }, done: { ended = $0; end.signal() }); end.wait(); same(ended, "no model", "one that is not there")
    var words = 0
    brain.ask("light", prompt, "", 200, word: { _ in words += 1; if words == 3 { brain.hush() } }, done: { _ in end.signal() }); end.wait(); same(words < 6, true, "stops when told: \(words)")
    brain.rest()
    // The same, with too little memory: before it, while it loads, and while it writes.
    let gb = Int64(1_000_000_000), lock = NSLock(); var room = gb, cleared = 0
    func set(_ n: Int64) { lock.lock(); room = n; lock.unlock() }
    func went(_ most: Int = 60, _ word: @escaping () -> Void = {}) -> String { var why = "?"; brain.ask("light", prompt, "", most, word: { _ in word() }, done: { why = $0; end.signal() }); end.wait(); return why }
    func told() -> [String: Any] { let s = (try? JSONSerialization.jsonObject(with: brain.state())) as? [String: Any]; var m = ((s?["models"] as? [[String: Any]])?.last?["seen"] as? [String: Any]) ?? [:]; m["open"] = s?["open"]; return m }
    brain.left = { lock.lock(); defer { lock.unlock() }; return room }; brain.clear = { cleared += 1 }
    brain.anew("light")
    same(went(), "memory", "not even loaded"); same(cleared, 1, "after making room"); same(told()["open"] as? String, "", "nothing open")
    set(4 * gb); brain.anew("light"); DispatchQueue.global().asyncAfter(deadline: .now() + 0.03) { set(gb / 4) }
    same(went(), "memory", "stopped while it loads"); same(told()["cuts"] as? Int, 1, "counted"); same(told()["open"] as? String, "", "given back")
    set(4 * gb); brain.anew("light"); var n = 0
    same(went(200) { n += 1; if n == 3 { set(gb / 5) } }, "memory", "stopped while it writes"); same(n < 40, true, "at once: \(n)"); same(told()["open"] as? String, "", "given back too")
    same(FileManager.default.fileExists(atPath: folder + "/working"), false, "no mark is left")
    same(went(), "memory", "not again with the same room"); set(6 * gb); same(went(5), "short", "half an answer is not called whole"); brain.anew("light"); same(went(), "", "works again when there is more"); same(told()["answers"] as? Int, 1, "and is noted")
    // Taking questions back: one that waits is never started, the one before it goes on, and the one after it is whole.
    var order = [String](), pieces = 0; let three = DispatchSemaphore(value: 0)
    brain.ask("light", prompt, "", 40, word: { _ in pieces += 1 }, done: { order.append($0); three.signal() })
    let second = brain.ask("light", prompt, "", 40, word: { _ in order.append("written") }, done: { order.append($0); three.signal() }); brain.cancel(second)
    for _ in 0 ..< 2 { three.wait() }; same(order == ["", "stopped"] || order == ["short", "stopped"], true, "only the one that is meant: \(order)"); same(pieces > 0, true, "the first is written")
    let long = "<bos><|turn>user\n" + String(repeating: "The quick brown fox jumps over the lazy dog again. ", count: 220) + "<turn|>\n<|turn>model\n"
    var asked = Date(), took = 0.0; let slow = brain.ask("light", long, "", 40, word: { _ in }, done: { order.append($0); took = Date().timeIntervalSince(asked); three.signal() })
    usleep(400_000); asked = Date(); brain.cancel(slow); three.wait(); same(order.last, "stopped", "while it reads the question"); print("     stopped after \(Int(took * 1000)) ms"); same(went().isEmpty || went() == "short", true, "and the next one is answered")
    brain.anew("light"); var hot = 0; brain.heat = { hot }; n = 0
    same(went(200) { n += 1; if n == 3 { hot = 3 } }, "hot", "stops when far too hot"); hot = 0
    brain.anew("light"); brain.rest(); usleep(300_000); try? FileManager.default.removeItem(atPath: folder + "/seen.json")
}
print(bad == 0 ? "all good" : "\(bad) wrong")
exit(bad == 0 ? 0 : 1)

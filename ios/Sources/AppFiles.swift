import UIKit
import WebKit

/// Answers everything the page asks of its own address: the app's files, the engine, and the way out.
@MainActor
final class AppFiles: NSObject, WKURLSchemeHandler {
    nonisolated let web: URL
    nonisolated let key = Rules.newKey()
    nonisolated let engine: Engine
    nonisolated let brain = Brain()
    private nonisolated let relay = Relay()
    private nonisolated let work = DispatchQueue(label: "reader.work", qos: .userInitiated, attributes: .concurrent)
    private var waiting: [ObjectIdentifier: Request] = [:]
    /// Shows the share sheet for a file, dims or keeps the screen on, and so on.
    weak var screen: Screen?

    init(web: URL) { self.web = web; engine = Engine(web: web); super.init(); brain.clear = { [engine] in engine.close() }; brain.wake() }

    /// One request of the page. WebKit wants every answer on the main thread, and none after it hung up.
    private final class Request: Asker, @unchecked Sendable {
        let task: WKURLSchemeTask
        var open = true, stop: (() -> Void)? // both only touched on the main thread
        weak var owner: AppFiles?
        init(_ task: WKURLSchemeTask, _ owner: AppFiles) { self.task = task; self.owner = owner }
        private func main(_ job: @escaping @MainActor (Request) -> Void) {
            let now: @Sendable () -> Void = { MainActor.assumeIsolated { if self.open { job(self) } } }
            if Thread.isMainThread { now() } else { DispatchQueue.main.async(execute: now) }
        }
        func head(_ status: Int, _ headers: [String: String]) {
            main { r in
                guard let url = r.task.request.url, let head = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
                r.task.didReceive(head)
            }
        }
        func body(_ data: Data) { main { $0.task.didReceive(data) } }
        func end() { main { r in r.open = false; r.task.didFinish(); r.owner?.waiting[ObjectIdentifier(r.task)] = nil } }
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let request = Request(task, self)
        waiting[ObjectIdentifier(task)] = request
        let ask = task.request
        guard let url = ask.url, url.host == Rules.host else { return request.refuse(404, "address") }
        switch url.path {
        case "/relay", "/public-relay":
            guard ask.value(forHTTPHeaderField: "X-Yalla") == key else { return request.refuse(403, "key") }
            work.async { [relay] in
                let body = AppFiles.body(of: ask)
                let stop = relay.fetch(url.path == "/relay" ? .open : .narrow, Rules.query("url", in: url), method: ask.httpMethod ?? "GET", headers: ask.allHTTPHeaderFields ?? [:], body: body, for: request)
                DispatchQueue.main.async { if request.open { request.stop = stop } else { stop?() } }
            }
        case let path where path.hasPrefix("/native/"):
            guard ask.value(forHTTPHeaderField: "X-Yalla") == key, ask.httpMethod == "POST" else { return request.refuse(403, "key") }
            native(String(path.dropFirst("/native/".count)), url, ask, request)
        default:
            work.async { self.file(url, request) }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        guard let request = waiting.removeValue(forKey: ObjectIdentifier(task)) else { return }
        request.open = false
        request.stop?()
    }

    private nonisolated func file(_ url: URL, _ request: Request) {
        guard let file = Rules.file(for: url, in: web), var data = try? Data(contentsOf: file, options: .mappedIfSafe) else { return request.refuse(404, "missing") }
        if file.lastPathComponent == "index.html", let html = String(data: data, encoding: .utf8) { data = Data(Rules.page(html, key: key).utf8) }
        request.answer(200, ["Content-Type": Rules.type(of: file.lastPathComponent), "Cache-Control": "no-cache"], data)
    }

    private func native(_ what: String, _ url: URL, _ ask: URLRequest, _ request: Request) {
        switch what {
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = Rules.query("on", in: url) == "1"
            request.answer(200)
        case "look":
            screen?.show(dark: Rules.query("dark", in: url) == "1")
            request.answer(200)
        case "has":
            // Whether an app that opens a kind of link is on this phone. Only the kinds in the Info.plist can be asked about.
            let there = Rules.query("app", in: url) == "anki" && UIApplication.shared.canOpenURL(URL(string: "anki://")!)
            request.answer(200, ["Content-Type": "text/plain"], Data((there ? "1" : "0").utf8))
        case "share":
            let toAnki = Rules.query("to", in: url) == "anki"
            let name = Rules.safeName(Rules.query("name", in: url) ?? "")
            work.async {
                let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                let file = folder.appendingPathComponent(name)
                do {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try AppFiles.body(of: ask).write(to: file)
                } catch { return request.refuse(500, "room") }
                DispatchQueue.main.async {
                    guard let screen = self.screen else { return request.refuse(500, "screen") }
                    // Answered once the list has closed, with where it went, so the page knows what happened.
                    screen.share(file, toAnki: toAnki) { went in
                        request.answer(200, ["Content-Type": "text/plain"], Data(went.utf8))
                        DispatchQueue.global().asyncAfter(deadline: .now() + 60) { try? FileManager.default.removeItem(at: folder) }
                    }
                }
            }
        case "find", "read", "say":
            work.async {
                do { request.answer(200, ["Content-Type": "application/octet-stream"], try self.engine.run(what, AppFiles.body(of: ask))) } catch { request.refuse(500, AppFiles.words(error)) }
            }
        case "brain": request.answer(200, ["Content-Type": "application/json", "Cache-Control": "no-store"], brain.state())
        case "brain/get":
            do { try brain.get(Rules.query("name", in: url) ?? ""); request.answer(200) } catch { request.refuse(500, "no such model") }
        case "brain/drop":
            work.async { [brain] in brain.drop(Rules.query("name", in: url) ?? ""); request.answer(200) }
        case "brain/anew": brain.anew(Rules.query("name", in: url) ?? ""); request.answer(200)
        case "think":
            // The answer goes back as it is written, so bubbles can be filled one after the other.
            struct Question: Decodable { let model, prompt, shape: String; let most: Int }
            guard let q = try? JSONDecoder().decode(Question.self, from: AppFiles.body(of: ask)) else { return request.refuse(400, "question") }
            var begun = false // only touched on the model's own queue
            let turn = brain.ask(q.model, q.prompt, q.shape, q.most, word: { piece in
                if !begun { begun = true; request.head(200, ["Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store"]) }
                request.body(piece)
            }, done: { [brain] problem in
                if !begun { return problem.isEmpty ? request.answer(200, ["Content-Type": "text/plain"]) : request.refuse(500, problem) }
                // The end mark: 4 and what it took, or 5 and why it stopped. A page never takes half an answer for a whole one.
                let took = (try? JSONSerialization.data(withJSONObject: brain.answer)) ?? Data("{}".utf8)
                request.body(problem.isEmpty ? Data([4]) + took : Data([5]) + Data(problem.utf8))
                request.end()
            })
            request.stop = { [brain] in brain.cancel(turn) }
        case let name where name.hasPrefix("open/"):
            work.async {
                do { try self.engine.open(String(name.dropFirst("open/".count))); request.answer(200) } catch { request.refuse(500, AppFiles.words(error)) }
            }
        default: request.refuse(404, "missing")
        }
    }

    /// A header may not hold a line break.
    private nonisolated static func words(_ error: Error) -> String {
        var text = "\(error)"
        if case Engine.Problem.failed(let why) = error { text = why }
        return String(text.unicodeScalars.filter { $0.isASCII && $0.value >= 32 }.map(Character.init).prefix(200))
    }

    nonisolated static func body(of request: URLRequest) -> Data {
        if let data = request.httpBody { return data }
        guard let stream = request.httpBodyStream else { return Data() }
        stream.open()
        defer { stream.close() }
        var all = Data()
        var piece = [UInt8](repeating: 0, count: 1 << 16)
        while true {
            let n = stream.read(&piece, maxLength: piece.count)
            if n <= 0 { return all }
            all.append(contentsOf: piece[0..<n])
        }
    }
}

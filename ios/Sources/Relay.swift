import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Whoever waits for an answer: the page, or a test.
protocol Asker: AnyObject {
    func head(_ status: Int, _ headers: [String: String])
    func body(_ data: Data)
    func end()
}
extension Asker {
    func answer(_ status: Int, _ headers: [String: String] = [:], _ data: Data = Data()) {
        head(status, headers.merging(["Content-Length": "\(data.count)"]) { $1 })
        if !data.isEmpty { body(data) }
        end()
    }
    func refuse(_ status: Int, _ problem: String) { answer(status, ["Content-Type": "text/plain", "X-Yalla-Problem": problem]) }
}

/// Fetches from other addresses for the page, which a web view may not do by itself. The same two doors, with
/// the same rules, as in the PC starter (pc/parts/Starter.cs):
/// - open: a reader's own library, anywhere. Its sign-in goes only to the address it was meant for.
/// - narrow: extensions. Public https addresses only, never away from their origin, and never with a sign-in.
final class Relay: NSObject, URLSessionDataDelegate, @unchecked Sendable {
    enum Kind { case open, narrow }
    static let most = 20_000_000, mostGiven = 100_000, hops = 5

    private final class Trip {
        let kind: Kind, home: String, signIn: [String: String]
        weak var asker: Asker?
        var hops = 0, started = false, closed = false, kept = Data()
        init(_ kind: Kind, _ home: String, _ signIn: [String: String], _ asker: Asker) { self.kind = kind; self.home = home; self.signIn = signIn; self.asker = asker }
    }
    private let lock = NSLock()
    private var trips: [Int: Trip] = [:]
    private let queue = OperationQueue()
    private lazy var session: URLSession = {
        let settings = URLSessionConfiguration.ephemeral
        settings.httpShouldSetCookies = false
        settings.httpCookieAcceptPolicy = .never
        settings.httpCookieStorage = nil
        settings.urlCache = nil
        settings.urlCredentialStorage = nil
        settings.httpMaximumConnectionsPerHost = 6
        queue.maxConcurrentOperationCount = 1
        return URLSession(configuration: settings, delegate: self, delegateQueue: queue)
    }()
    /// Swapped out in tests.
    var allowed: (URL) -> Bool = { Rules.isPublic($0) }

    /// Sets off. Gives the way to call it off, or nil when it was refused on the spot.
    @discardableResult
    func fetch(_ kind: Kind, _ address: String?, method: String, headers: [String: String], body: Data, for asker: Asker) -> (() -> Void)? {
        guard let address, let url = URL(string: address), let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme), url.host?.isEmpty == false else { asker.refuse(400, "address"); return nil }
        if kind == .narrow {
            guard ["GET", "POST"].contains(method), body.count <= Relay.mostGiven, method == "POST" || body.isEmpty else { asker.refuse(405, "address"); return nil }
            guard allowed(url) else { asker.refuse(400, "address"); return nil }
        }
        let given = Dictionary(headers.map { ($0.key.lowercased(), $0.value) }) { $1 }
        var ask = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: kind == .open ? 110 : 30)
        ask.httpMethod = method
        ask.httpShouldHandleCookies = false
        ask.setValue(Rules.agent, forHTTPHeaderField: "User-Agent")
        for name in ["Accept", "Content-Type"] {
            if let value = given[name.lowercased()], kind == .open || value.count <= 500 { ask.setValue(value, forHTTPHeaderField: name) }
        }
        if method != "GET", method != "HEAD" { ask.httpBody = body }
        var signIn: [String: String] = [:]
        if kind == .open {
            for name in ["Authorization", "X-API-Key"] { if let value = given[name.lowercased()] { signIn[name] = value } }
        } else if given["x-requested-with"] == "XMLHttpRequest" {
            ask.setValue("XMLHttpRequest", forHTTPHeaderField: "X-Requested-With")
        }
        for (name, value) in signIn { ask.setValue(value, forHTTPHeaderField: name) }
        let task = session.dataTask(with: ask)
        lock.lock(); trips[task.taskIdentifier] = Trip(kind, Rules.origin(url), signIn, asker); lock.unlock()
        task.resume()
        return { [weak task] in task?.cancel() }
    }

    private func trip(_ task: URLSessionTask) -> Trip? { lock.lock(); defer { lock.unlock() }; return trips[task.taskIdentifier] }
    private func fail(_ trip: Trip, _ task: URLSessionTask?, _ status: Int, _ problem: String?) {
        guard !trip.closed else { return }
        trip.closed = true
        if trip.started { trip.asker?.end() } else if let problem { trip.asker?.refuse(status, problem) } else { trip.asker?.answer(status) }
        task?.cancel()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        guard let trip = trip(task) else { return completionHandler(nil) }
        trip.hops += 1
        guard let url = request.url, ["http", "https"].contains(url.scheme?.lowercased() ?? ""), trip.hops < Relay.hops else { fail(trip, nil, 502, "silent"); return completionHandler(nil) }
        let atHome = Rules.origin(url) == trip.home
        if trip.kind == .narrow, !atHome || !allowed(url) { fail(trip, nil, 502, "silent"); return completionHandler(nil) }
        var next = request
        for (name, value) in trip.signIn { next.setValue(atHome ? value : nil, forHTTPHeaderField: name) }
        completionHandler(next)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse, completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
        guard let trip = trip(dataTask), !trip.closed else { return completionHandler(.cancel) }
        if trip.kind == .narrow {
            if response.expectedContentLength > Int64(Relay.most) { fail(trip, dataTask, 413, nil); return completionHandler(.cancel) }
        } else {
            trip.started = true
            trip.asker?.head((response as? HTTPURLResponse)?.statusCode ?? 200, Relay.headers(response, trip.kind))
        }
        completionHandler(.allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        guard let trip = trip(dataTask), !trip.closed else { return }
        if trip.kind == .open { trip.asker?.body(data); return }
        if trip.kept.count + data.count > Relay.most { fail(trip, dataTask, 413, nil); return }
        trip.kept.append(data)
    }

    #if canImport(Darwin)
    /// Names can change where they lead between the check and the visit. Then nothing of the answer is handed on.
    func urlSession(_ session: URLSession, task: URLSessionTask, didFinishCollecting metrics: URLSessionTaskMetrics) {
        guard let trip = trip(task), trip.kind == .narrow else { return }
        for leg in metrics.transactionMetrics where !leg.isProxyConnection {
            if let there = leg.remoteAddress, !Rules.isPublic(address: Rules.bytes(of: there)) { fail(trip, task, 502, "silent") }
        }
    }
    #endif

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let trip = trip(task) else { return }
        lock.lock(); trips[task.taskIdentifier] = nil; lock.unlock()
        guard !trip.closed else { return }
        if error != nil { fail(trip, task, 502, "silent"); return }
        trip.closed = true
        if trip.kind == .open { trip.asker?.end(); return }
        trip.asker?.answer((task.response as? HTTPURLResponse)?.statusCode ?? 200, Relay.headers(task.response, trip.kind), trip.kept)
    }

    /// Never handed on as a page: whatever a server sends is data for the app to read.
    static func headers(_ response: URLResponse?, _ kind: Kind) -> [String: String] {
        let full = (response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Type")?.components(separatedBy: .newlines).joined() ?? ""
        let short = String(full.split(separator: ";").first ?? "").trimmingCharacters(in: .whitespaces)
        let shown = kind == .narrow || full.isEmpty || short.lowercased() == "text/html" || short.lowercased() == "application/xhtml+xml" ? "application/octet-stream" : full
        return ["Content-Type": shown, "X-Yalla-Type": short, "Content-Security-Policy": "sandbox", "Cache-Control": "no-store"]
    }
}

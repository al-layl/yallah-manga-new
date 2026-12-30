import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(CEngine)
import CEngine
#endif

/// The language model that translates whole pages: fetching it once, keeping it, and asking it. After it has been
/// fetched nothing here uses the network. The work itself is in Engine/brain.cpp.
final class Brain: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    /// Which file, at which version. `memory` is a careful guess at what it takes while it works, used only until it has been
    /// measured on the phone at hand. `phone` is for where iOS does not say how much the app may use.
    struct Model { let name: String, home: String, size: Int64, sum: String, memory: Int64, phone: Int64 }
    static let models: [Model] = [
        Model(name: "best", home: "https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf",
              size: 4_977_171_584, sum: "85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87", memory: 3_500_000_000, phone: 7_400_000_000),
        Model(name: "light", home: "https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/resolve/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q4_K_M.gguf",
              size: 3_106_738_272, sum: "740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8", memory: 1_900_000_000, phone: 5_400_000_000),
    ]
    enum Problem: Error { case failed(String) }

    private let folder: URL
    private let lock = NSLock()
    private var going: [String: (task: URLSessionDownloadTask, got: Int64)] = [:]
    private var trouble: [String: String] = [:]
    private var opened = ""
    private var before: Int64 = 0 // what was left when the open model had not been loaded yet
    private var seen: [String: Seen] = [:]
    private var limit: Int64 = 0 // all that iOS lets this app use
    // Stopped when less than this is left. Loading takes memory faster, so it stops sooner.
    static let floorLoading: Int64 = 450_000_000, floorWriting: Int64 = 250_000_000
    // Another phone can be played in the checks.
    var used: () -> Int64 = { Phone.used() }
    var left: () -> Int64 = { Phone.left() }
    var heat: () -> Int = { Phone.heat() }
    /// Lets go of what else in the app takes room, before a model is refused.
    var clear: () -> Void = {}
    private var last = Date.distantPast
    private let work = DispatchQueue(label: "reader.brain", qos: .userInitiated)
    private lazy var web: URLSession = {
        #if os(iOS)
        // Goes on while the app is in the background, which matters for some gigabytes.
        let how = URLSessionConfiguration.background(withIdentifier: "com.allayl.reader.models")
        how.isDiscretionary = false
        how.sessionSendsLaunchEvents = false
        #else
        let how = URLSessionConfiguration.default
        #endif
        return URLSession(configuration: how, delegate: self, delegateQueue: nil)
    }()

    init(folder: URL? = nil) {
        self.folder = folder ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("models")
        super.init()
        try? FileManager.default.createDirectory(at: self.folder, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: notes), let all = try? JSONDecoder().decode([String: Seen].self, from: data) { seen = all }
        // A mark that is still there means the app was gone in the middle of it, most likely for taking too much.
        if let mark = try? String(contentsOf: marker, encoding: .utf8) {
            let part = mark.split(separator: " ")
            if let name = part.first.map(String.init), Brain.models.contains(where: { $0.name == name }) {
                var s = seen[name] ?? Seen()
                s.fell += 1
                // Not again with as little as there was then.
                s.wants = max(s.wants, (part.count > 1 ? Int64(part[1]) ?? 0 : 0) + 600_000_000)
                seen[name] = s
            }
            try? FileManager.default.removeItem(at: marker)
            keep()
        }
    }
    private var notes: URL { folder.appendingPathComponent("seen.json") }
    private var marker: URL { folder.appendingPathComponent("working") }
    private func keep() { if let data = try? JSONEncoder().encode(seen) { try? data.write(to: notes, options: .atomic) } }
    private func mark(_ name: String) { try? Data("\(name) \(before)".utf8).write(to: marker) }
    private func unmark() { try? FileManager.default.removeItem(at: marker) }
    /// Whether the phone at hand can ever hold it: what iOS allows the whole app, against what it takes.
    private func fits(_ model: Model) -> Bool {
        let l = left()
        if l > 0 { limit = max(limit, l + used()) }
        guard limit > 0 else { return Int64(ProcessInfo.processInfo.physicalMemory) >= model.phone }
        // What the app itself holds without any model.
        return limit - 150_000_000 >= (seen[model.name] ?? Seen()).need(model.memory, Brain.floorWriting)
    }
    /// Finds downloads that went on while the app was closed.
    func wake() {
        web.getAllTasks { [weak self] tasks in
            guard let self else { return }
            self.lock.lock(); defer { self.lock.unlock() }
            for case let task as URLSessionDownloadTask in tasks { if let name = task.taskDescription { self.going[name] = (task, task.countOfBytesReceived) } }
        }
    }
    func file(_ name: String) -> URL { folder.appendingPathComponent("\(name).gguf") }
    private func have(_ model: Model) -> Bool { (try? FileManager.default.attributesOfItem(atPath: file(model.name).path)[.size] as? Int64) == model.size }

    /// How the phone is doing, and what is there, for the page to show and to decide by.
    func state() -> Data {
        lock.lock(); defer { lock.unlock() }
        var saver = false, hot = false
        hot = heat() >= 2
        #if os(iOS)
        saver = ProcessInfo.processInfo.isLowPowerModeEnabled
        #endif
        var room: Int64 = 0
        #if canImport(Darwin)
        room = (try? folder.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?.volumeAvailableCapacityForImportantUsage ?? 0
        #endif
        let phone = Int64(ProcessInfo.processInfo.physicalMemory)
        let all: [[String: Any]] = Brain.models.map { m in
            ["name": m.name, "size": m.size, "fits": fits(m), "have": have(m), "getting": going[m.name] != nil, "got": going[m.name]?.got ?? 0, "trouble": trouble[m.name] ?? "", "seen": told(m)]
        }
        return (try? JSONSerialization.data(withJSONObject: ["models": all, "hot": hot, "heat": heat(), "saver": saver, "room": room, "memory": phone, "used": used(), "left": left(), "limit": limit, "open": opened])) ?? Data("{}".utf8)
    }

    private func told(_ m: Model) -> [String: Any] {
        let s = seen[m.name] ?? Seen()
        return ["took": s.took, "peak": s.peak, "least": s.least, "load": s.load, "read": s.read, "write": s.write, "answers": s.answers, "hottest": s.hottest, "cuts": s.cuts, "fell": s.fell, "need": s.need(m.memory, Brain.floorLoading)]
    }
    /// Forgets what was measured, so that a model which was too much once may be tried again.
    func anew(_ name: String) { lock.lock(); seen[name] = nil; keep(); lock.unlock(); rest() }

    func get(_ name: String) throws {
        guard let model = Brain.models.first(where: { $0.name == name }), let home = URL(string: model.home) else { throw Problem.failed("no such model") }
        lock.lock(); defer { lock.unlock() }
        if have(model) || going[name] != nil { return }
        trouble[name] = nil
        let kept = folder.appendingPathComponent("\(name).part")
        let task: URLSessionDownloadTask
        if let half = try? Data(contentsOf: kept) { task = web.downloadTask(withResumeData: half); try? FileManager.default.removeItem(at: kept) } else { task = web.downloadTask(with: home) }
        task.taskDescription = name
        going[name] = (task, 0)
        task.resume()
    }
    /// Stops fetching it, or deletes it.
    func drop(_ name: String) {
        guard Brain.models.contains(where: { $0.name == name }) else { return }
        lock.lock()
        going.removeValue(forKey: name)?.task.cancel()
        trouble[name] = nil
        seen[name] = nil
        keep()
        let busy = opened == name
        lock.unlock()
        if busy { rest() }
        try? FileManager.default.removeItem(at: file(name))
        try? FileManager.default.removeItem(at: folder.appendingPathComponent("\(name).part"))
    }

    func urlSession(_ session: URLSession, downloadTask task: URLSessionDownloadTask, didWriteData: Int64, totalBytesWritten got: Int64, totalBytesExpectedToWrite: Int64) {
        lock.lock(); defer { lock.unlock() }
        if let name = task.taskDescription { going[name] = (task, got) }
    }
    func urlSession(_ session: URLSession, downloadTask task: URLSessionDownloadTask, didFinishDownloadingTo place: URL) {
        guard let name = task.taskDescription, let model = Brain.models.first(where: { $0.name == name }) else { return }
        // Only the very file that was tested is used.
        let fine = (task.response as? HTTPURLResponse)?.statusCode ?? 0 < 300 && Brain.sum(of: place) == model.sum
        var why = fine ? "" : "The file arrived damaged"
        if fine {
            var to = file(name)
            try? FileManager.default.removeItem(at: to)
            do {
                try FileManager.default.moveItem(at: place, to: to)
                var kind = URLResourceValues()
                kind.isExcludedFromBackup = true // it can always be fetched again
                try? to.setResourceValues(kind)
            } catch { why = "There was no room to keep it" }
        }
        lock.lock(); going[name] = nil; trouble[name] = why.isEmpty ? nil : why; lock.unlock()
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let error = error as NSError?, let name = task.taskDescription else { return }
        // What has arrived is kept, so the next try goes on from there. (The key is NSURLSessionDownloadTaskResumeData.)
        if let half = error.userInfo["NSURLSessionDownloadTaskResumeData"] as? Data, error.code != NSURLErrorCancelled { try? half.write(to: folder.appendingPathComponent("\(name).part")) }
        lock.lock(); defer { lock.unlock() }
        if going[name]?.task === task { going[name] = nil; if error.code != NSURLErrorCancelled { trouble[name] = error.code == NSURLErrorNotConnectedToInternet ? "No internet" : "The download stopped" } }
    }
    static func sum(of file: URL) -> String {
        #if canImport(CryptoKit)
        guard let read = try? FileHandle(forReadingFrom: file) else { return "" }
        defer { try? read.close() }
        var hash = SHA256()
        // Each piece is let go at once, or some gigabytes would pile up.
        while autoreleasepool(invoking: { () -> Bool in
            guard let piece = try? read.read(upToCount: 1 << 22), !piece.isEmpty else { return false }
            hash.update(data: piece)
            return true
        }) {}
        return hash.finalize().map { String(format: "%02x", $0) }.joined()
        #else
        return ""
        #endif
    }

    /// One question. It can be taken back before its turn, while the model reads and while it writes.
    final class Turn: @unchecked Sendable { fileprivate var gone = false }
    private var turn: Turn? // the one the model works on
    /// Only this question is stopped, never the one after it. A model that is being loaded is loaded to the end, because the next page needs it.
    func cancel(_ one: Turn) { lock.lock(); one.gone = true; if turn === one { yalla_brain_hush() }; lock.unlock() }
    /// How long the chip idles for the time it works, by how warm the phone is.
    static func ease(_ heat: Int) -> Int32 { heat <= 0 ? 0 : heat == 1 ? 35 : 100 }

    /// Asks the model. `word` gets the answer as it is written, and `done` how it ended: "" when all is well.
    @discardableResult
    func ask(_ name: String, _ prompt: String, _ shape: String, _ most: Int, word: @escaping (Data) -> Void, done: @escaping (String) -> Void) -> Turn {
        let mine = Turn()
        work.async { [self] in
            lock.lock(); let late = mine.gone; lock.unlock()
            if late { return done("stopped") }
            guard let model = Brain.models.first(where: { $0.name == name }), have(model) else { return done("no model") }
            if heat() >= 3 { return done("hot") }
            if opened != name {
                shut()
                lock.lock(); let need = (seen[name] ?? Seen()).need(model.memory, Brain.floorLoading); lock.unlock()
                // iOS ends an app that takes too much. Better to say no and let a smaller translator do it.
                if left() > 0, left() < need { clear(); if left() < need { return done("memory") } }
                before = left()
                mark(name)
                let base = used(), began = Date()
                let watch = look(0.01, Brain.floorLoading) { yalla_brain_stop() }
                let went = yalla_brain_open(file(name).path, 4096)
                watch.stop()
                note(name, watch) { $0.load = Date().timeIntervalSince(began) * 1000; if before == 0 { $0.took = max($0.took, watch.peak - base) } }
                if watch.cut || went != 0 { shut(); return done(watch.cut ? (watch.hottest >= 3 ? "hot" : "memory") : String(cString: yalla_brain_problem())) }
                lock.lock(); opened = name; lock.unlock()
            } else if left() > 0, left() < Brain.floorWriting { shut(); return done("memory") }
            lock.lock()
            if mine.gone { lock.unlock(); unmark(); return done("stopped") }
            turn = mine
            yalla_brain_fresh()
            lock.unlock()
            defer { lock.lock(); turn = nil; lock.unlock() }
            mark(name)
            yalla_brain_ease(Brain.ease(heat()))
            let watch = look(0.05, Brain.floorWriting, { yalla_brain_ease(Brain.ease($0)) }) { yalla_brain_hush() }
            let box = Unmanaged.passRetained(Box(word))
            defer { box.release() }
            let n = yalla_brain_ask(prompt, shape, Int32(most), { who, piece, size in
                guard let who, let piece else { return 0 }
                Unmanaged<Box>.fromOpaque(who).takeUnretainedValue().word(Data(bytes: piece, count: size))
                return 1
            }, box.toOpaque())
            last = Date()
            watch.stop()
            var took = [0.0, 0.0, 0.0]
            yalla_brain_took(&took)
            note(name, watch) { s in
                guard n > 0, !watch.cut else { return }
                s.answers += 1
                if before > 0 { s.wants = min(s.wants, before) } // this much was enough
                // A few tokens say nothing about speed.
                if took[2] > 60, took[0] > 0 { s.read = took[2] / took[0] * 1000 }
                if n > 20, took[1] > 0 { s.write = Double(n) / took[1] * 1000 }
            }
            // The memory goes back before anything else is started in its place.
            if watch.cut { shut() } else { unmark() }
            answer = ["in": took[2], "out": Double(max(0, n)), "read": took[0], "write": took[1], "heat": Double(watch.hottest)]
            done(watch.cut ? (watch.hottest >= 3 ? "hot" : "memory") : n < 0 ? String(cString: yalla_brain_problem()) : yalla_brain_whole() == 1 ? "" : "short")
            // Gives the memory back once nobody has turned a page for a while.
            work.asyncAfter(deadline: .now() + 90) { [weak self] in if let self, !self.opened.isEmpty, Date().timeIntervalSince(self.last) > 85 { self.shut() } }
        }
        return mine
    }
    /// What the last answer took. Only for whoever is being told that it is done.
    private(set) var answer: [String: Double] = [:]
    private final class Box { let word: (Data) -> Void; init(_ word: @escaping (Data) -> Void) { self.word = word } }
    func hush() { yalla_brain_hush() }
    private func shut() { yalla_brain_close(); lock.lock(); opened = ""; lock.unlock(); unmark() }
    private func look(_ every: Double, _ floor: Int64, _ warmth: @escaping (Int) -> Void = { _ in }, _ low: @escaping () -> Void) -> Watch { Watch(every: every, floor: floor, used: used, left: left, heat: heat, warmth: warmth, low: low) }
    /// Writes down what was seen while it worked.
    private func note(_ name: String, _ watch: Watch, _ more: (inout Seen) -> Void) {
        lock.lock(); defer { lock.unlock() }
        var s = seen[name] ?? Seen()
        s.peak = max(s.peak, watch.peak)
        s.hottest = max(s.hottest, watch.hottest)
        if watch.least != .max {
            s.least = s.least == 0 ? watch.least : min(s.least, watch.least)
            if before > 0 { s.took = max(s.took, before - watch.least) }
        }
        if watch.cut, watch.hottest < 3 { s.cuts += 1; s.wants = max(s.wants, before + 300_000_000) }
        more(&s)
        seen[name] = s
        keep()
    }
    /// Stops at once and forgets the model: when memory runs short, and when the app leaves the screen, where iOS forbids the graphics chip.
    func rest() { yalla_brain_stop(); unmark(); work.async { self.shut() } }
}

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
#if canImport(os)
import os
#endif

/// The language model that translates whole pages: fetching it once, keeping it, and asking it. After it has been
/// fetched nothing here uses the network. The work itself is in Engine/brain.cpp.
final class Brain: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    /// Which file, at which version, and how much of the phone it takes. `memory` is what it needs while it works.
    struct Model { let name: String, home: String, size: Int64, sum: String, memory: Int64, phone: Int64 }
    static let models: [Model] = [
        Model(name: "best", home: "https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf",
              size: 4_977_171_584, sum: "85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87", memory: 3_900_000_000, phone: 7_400_000_000),
        Model(name: "light", home: "https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/resolve/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q4_K_M.gguf",
              size: 3_106_738_272, sum: "740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8", memory: 2_100_000_000, phone: 5_400_000_000),
    ]
    enum Problem: Error { case failed(String) }

    private let folder: URL
    private let lock = NSLock()
    private var going: [String: (task: URLSessionDownloadTask, got: Int64)] = [:]
    private var trouble: [String: String] = [:]
    private var opened = ""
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
        #if canImport(Darwin)
        hot = [.serious, .critical].contains(ProcessInfo.processInfo.thermalState)
        #endif
        #if os(iOS)
        saver = ProcessInfo.processInfo.isLowPowerModeEnabled
        #endif
        var room: Int64 = 0
        #if canImport(Darwin)
        room = (try? folder.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?.volumeAvailableCapacityForImportantUsage ?? 0
        #endif
        let phone = Int64(ProcessInfo.processInfo.physicalMemory)
        let all: [[String: Any]] = Brain.models.map { m in
            ["name": m.name, "size": m.size, "fits": phone >= m.phone, "have": have(m), "getting": going[m.name] != nil, "got": going[m.name]?.got ?? 0, "trouble": trouble[m.name] ?? ""]
        }
        return (try? JSONSerialization.data(withJSONObject: ["models": all, "hot": hot, "saver": saver, "room": room, "memory": phone])) ?? Data("{}".utf8)
    }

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
        let used = opened == name
        lock.unlock()
        if used { rest() }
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

    /// Asks the model. `word` gets the answer as it is written, and `done` how it ended: "" when all is well.
    func ask(_ name: String, _ prompt: String, _ shape: String, _ most: Int, word: @escaping (Data) -> Void, done: @escaping (String) -> Void) {
        work.async { [self] in
            guard let model = Brain.models.first(where: { $0.name == name }), have(model) else { return done("no model") }
            if opened != name {
                yalla_brain_close()
                opened = ""
                #if os(iOS)
                // iOS ends an app that takes too much. Better to say no and let the small translator do it.
                if os_proc_available_memory() > 0, Int64(os_proc_available_memory()) < model.memory { return done("memory") }
                #endif
                if yalla_brain_open(file(name).path, 4096) != 0 { return done(String(cString: yalla_brain_problem())) }
                opened = name
            }
            let box = Unmanaged.passRetained(Box(word))
            defer { box.release() }
            let n = yalla_brain_ask(prompt, shape, Int32(most), { who, piece, size in
                guard let who, let piece else { return 0 }
                Unmanaged<Box>.fromOpaque(who).takeUnretainedValue().word(Data(bytes: piece, count: size))
                return 1
            }, box.toOpaque())
            last = Date()
            done(n < 0 ? String(cString: yalla_brain_problem()) : "")
            // Gives the memory back once nobody has turned a page for a while.
            work.asyncAfter(deadline: .now() + 90) { [weak self] in if let self, !self.opened.isEmpty, Date().timeIntervalSince(self.last) > 85 { self.shut() } }
        }
    }
    private final class Box { let word: (Data) -> Void; init(_ word: @escaping (Data) -> Void) { self.word = word } }
    func hush() { yalla_brain_hush() }
    private func shut() { yalla_brain_close(); opened = "" }
    /// Stops at once and forgets the model: when memory runs short, and when the app leaves the screen, where iOS forbids the graphics chip.
    func rest() { yalla_brain_hush(); work.async { self.shut() } }
}

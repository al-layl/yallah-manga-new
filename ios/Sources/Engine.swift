import Foundation
#if canImport(CEngine)
import CEngine
#endif

/// The models that find lettering, read it and say it in spoken Arabic. The work itself is in Engine/engine.cpp.
final class Engine: @unchecked Sendable {
    enum Problem: Error { case failed(String) }
    private let models: URL
    private let lock = NSLock()
    init(web: URL) { models = web.appendingPathComponent("models") }

    private func parts(_ name: String) throws -> ([String], Int) {
        switch name {
        case "find", "read": return ([models.appendingPathComponent("reading/\(name == "find" ? "find" : "latin").bin").path], 0)
        case "encoder", "decoder":
            struct Part: Decodable { let path: String }
            struct File: Decodable { let size: Int; let parts: [Part] }
            struct List: Decodable { let files: [String: File] }
            let folder = models.appendingPathComponent("en-ar-dialects")
            let list = try JSONDecoder().decode(List.self, from: Data(contentsOf: folder.appendingPathComponent("manifest.json")))
            guard let file = list.files[name] else { throw Problem.failed("no \(name)") }
            return (file.parts.map { folder.appendingPathComponent($0.path).path }, file.size)
        default: throw Problem.failed("no such model")
        }
    }
    /// Loads a model unless it is there already. One at a time, so that two askers do not both load it.
    func open(_ name: String) throws {
        lock.lock(); defer { lock.unlock() }
        let (files, size) = try parts(name)
        let names = files.map { strdup($0) }
        defer { names.forEach { free($0) } }
        let list = names.map { UnsafePointer($0) }
        if yalla_open(name, list, Int32(list.count), size) != 0 { throw Problem.failed(String(cString: yalla_problem())) }
    }
    func close() { yalla_close() }

    func run(_ what: String, _ request: Data) throws -> Data {
        // They may have been put away since, when the phone ran short of room.
        for name in what == "say" ? ["encoder", "decoder"] : [what] { try open(name) }
        var size = 0
        let answer: UnsafeMutablePointer<UInt8>? = request.withUnsafeBytes { raw in
            let bytes = raw.bindMemory(to: UInt8.self).baseAddress
            switch what {
            case "find": return yalla_find(bytes, raw.count, &size)
            case "read": return yalla_read(bytes, raw.count, &size)
            default: return yalla_say(bytes, raw.count, &size)
            }
        }
        guard let answer else { throw Problem.failed(String(cString: yalla_problem())) }
        return Data(bytesNoCopy: answer, count: size, deallocator: .custom { p, _ in yalla_free(p.assumingMemoryBound(to: UInt8.self)) })
    }
}

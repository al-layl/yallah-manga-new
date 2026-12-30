import Foundation
#if canImport(Darwin)
import Darwin
#endif
#if canImport(os)
import os
#endif

/// What this app takes of the phone right now, as the phone itself counts it.
enum Phone {
    /// The number iOS judges the app by (phys_footprint). A file that is only looked into does not count in it, which is
    /// why the size of a model says little about what it takes.
    static func used() -> Int64 {
        #if canImport(Darwin)
        var info = task_vm_info_data_t()
        var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
        let went = withUnsafeMutablePointer(to: &info) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count) } }
        return went == KERN_SUCCESS ? Int64(info.phys_footprint) : 0
        #else
        let text = (try? String(contentsOfFile: "/proc/self/status", encoding: .utf8)) ?? ""
        let line = text.split(separator: "\n").first { $0.hasPrefix("RssAnon") } ?? ""
        return (Int64(line.filter(\.isNumber)) ?? 0) * 1024
        #endif
    }
    /// How much more it may take before iOS ends it. 0 where nobody can say, as on a Mac.
    static func left() -> Int64 {
        #if os(iOS) && !targetEnvironment(simulator)
        return Int64(os_proc_available_memory())
        #else
        return 0
        #endif
    }
    /// 0 cool, 1 warm, 2 hot, 3 too hot.
    static func heat() -> Int {
        #if canImport(Darwin)
        return ProcessInfo.processInfo.thermalState.rawValue
        #else
        return 0
        #endif
    }
}

/// Looks at the memory many times a second while the model loads or writes, and calls `low` once when too little is left.
/// Asking iOS costs next to nothing. A warning from iOS itself often comes too late for something this big.
final class Watch: @unchecked Sendable {
    private let lock = NSLock()
    private let timer: DispatchSourceTimer
    private var over = false, lately = -1
    private(set) var peak: Int64 = 0, least = Int64.max, hottest = 0, cut = false
    init(every: Double, floor: Int64, used: @escaping () -> Int64, left: @escaping () -> Int64, heat: @escaping () -> Int, warmth: @escaping (Int) -> Void = { _ in }, low: @escaping () -> Void) {
        timer = DispatchSource.makeTimerSource(queue: DispatchQueue(label: "reader.watch", qos: .userInteractive))
        let look = { [weak self] in
            guard let self else { return }
            let (u, l, h) = (used(), left(), heat())
            self.lock.lock()
            let turned = self.lately != h; self.lately = h
            self.peak = max(self.peak, u); self.hottest = max(self.hottest, h)
            if l > 0 { self.least = min(self.least, l) }
            let now = !self.over && !self.cut && ((l > 0 && l < floor) || h >= 3)
            if now { self.cut = true }
            self.lock.unlock()
            if turned { warmth(h) }
            if now { low() }
        }
        look()
        timer.schedule(deadline: .now() + every, repeating: every, leeway: .milliseconds(2))
        timer.setEventHandler(handler: look)
        timer.resume()
    }
    func stop() { lock.lock(); over = true; lock.unlock(); timer.cancel() }
}

/// What a model was seen to take on this very phone. Kept, so that the next decision rests on it and not on a guess.
struct Seen: Codable, Equatable {
    var took: Int64 = 0      // the most it took away from what the app may use
    var peak: Int64 = 0      // the whole app at its largest
    var least: Int64 = 0     // the least that was left
    var load = 0.0           // milliseconds
    var read = 0.0, write = 0.0 // tokens each second, in the last answers
    var answers = 0
    var hottest = 0
    var cuts = 0             // stopped by us in time
    var fell = 0             // the app was gone while it worked
    var wants: Int64 = 0     // after either of those: not again with less than this

    /// How much must be free before it is loaded. Until it has worked once, that is a careful guess.
    func need(_ guess: Int64, _ floor: Int64) -> Int64 { max(wants, (answers > 0 && took > 0 ? took + took / 10 : guess) + floor) }
}

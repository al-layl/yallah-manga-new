import Foundation

/// What the app answers to, and which addresses it will go to. No screens here, so all of it can be tested anywhere.
enum Rules {
    /// The address of the web files inside the app. Everything a reader keeps (library, words, settings) is
    /// filed under it by iOS, so it must never change, whatever the app is called.
    static let scheme = "reader"
    static let host = "app"
    static let home = URL(string: "reader://app/")!
    /// The same page, asked to pick up where it was.
    static let again = URL(string: "reader://app/?again=1")!
    /// Where reading-list sites send the reader back to: yallamanga://login. Registered with those sites.
    static let loginScheme = "yallamanga"

    static let agent = "Hakoon/1.0 (personal manga reader)"

    // MARK: Files

    private static let types = [
        "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
        "json": "application/json; charset=utf-8", "wasm": "application/wasm", "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp",
        "woff2": "font/woff2", "ttf": "font/ttf", "svg": "image/svg+xml",
    ]
    static func type(of name: String) -> String { types[(name as NSString).pathExtension.lowercased()] ?? "application/octet-stream" }

    /// The file a page asks for, or nil when it is not one of the app's own.
    static func file(for url: URL, in root: URL) -> URL? {
        var path = url.path
        if path.isEmpty || path.hasSuffix("/") { path += "index.html" }
        if path.contains("\0") { return nil }
        let base = root.standardizedFileURL.path
        let found = root.appendingPathComponent(path).standardizedFileURL
        return found.path.hasPrefix(base + "/") ? found : nil
    }

    /// Tells the page that it runs inside the app. `key` proves that a request comes from that page.
    static func page(_ html: String, key: String) -> String {
        guard let tag = html.range(of: "<html lang=\"en\"") else { return html }
        return html.replacingCharacters(in: tag, with: "<html lang=\"en\" data-native=\"ios\" data-relay=\"/relay\" data-public-relay=\"/public-relay\" data-key=\"\(key)\"")
    }

    static func newKey() -> String { (0..<32).map { _ in String(format: "%02x", UInt8.random(in: 0...255)) }.joined() }

    /// A file name that is safe to hand on.
    static func safeName(_ given: String) -> String {
        let name = given.components(separatedBy: CharacterSet(charactersIn: "/\\:\0").union(.newlines)).joined(separator: " ").trimmingCharacters(in: CharacterSet(charactersIn: ". "))
        return name.isEmpty ? "Hakoon" : String(name.suffix(120))
    }

    static func query(_ name: String, in url: URL) -> String? {
        URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == name }?.value
    }

    // MARK: Links

    enum Door: Equatable { case inside, login, outside, closed }
    /// What to do when the page wants to go somewhere.
    static func door(for url: URL) -> Door {
        let scheme = url.scheme?.lowercased() ?? "", host = url.host?.lowercased() ?? ""
        if scheme == Rules.scheme { return host == Rules.host ? .inside : .closed }
        if ["about", "blob", "data"].contains(scheme) { return .inside }
        if scheme == "https", (host == "myanimelist.net" && url.path.hasPrefix("/v1/oauth2/authorize")) || (host == "anilist.co" && url.path.hasPrefix("/api/v2/oauth/authorize")),
           query("client_id", in: url) != nil { return .login }
        return ["http", "https", "mailto", "anki"].contains(scheme) ? .outside : .closed
    }
    /// The page to open with what a site sent back: a code in the query, or a token behind the #.
    static func returning(_ back: URL) -> URL? {
        guard back.scheme?.lowercased() == loginScheme, let from = URLComponents(url: back, resolvingAgainstBaseURL: false),
              var to = URLComponents(url: home, resolvingAgainstBaseURL: false) else { return nil }
        to.percentEncodedQuery = from.percentEncodedQuery
        to.percentEncodedFragment = from.percentEncodedFragment
        return to.url
    }

    /// The word that Anki says it has added, from yallamanga://added?id=… Anyone can open such a link, so only a plain id counts.
    static func added(_ url: URL) -> String? {
        guard url.scheme?.lowercased() == loginScheme, url.host?.lowercased() == "added", let id = query("id", in: url),
              id.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil else { return nil }
        return id
    }
    /// Who took a shared file. Opening a file in an app is one kind for every app, and with a deck that is Anki.
    static func taker(_ kind: String?, _ went: Bool) -> String {
        guard went, let kind = kind?.lowercased() else { return "" }
        return kind.contains("anki") || kind.contains("openinapplication") || kind.contains("openinplace") ? "anki" : "else"
    }

    // MARK: The way out

    /// Extensions are other people's code, so they only reach public https addresses.
    static func isPublic(_ url: URL, resolve: (String) -> [[UInt8]] = addresses) -> Bool {
        guard url.scheme?.lowercased() == "https", url.port ?? 443 == 443, url.user == nil, url.password == nil, var host = url.host?.lowercased() else { return false }
        while host.hasSuffix(".") { host.removeLast() }
        guard host.contains("."), !host.contains(":"), host.range(of: "[a-z]", options: .regularExpression) != nil else { return false }
        guard ![".localhost", ".local", ".internal", ".lan", ".home", ".test", ".invalid", ".arpa"].contains(where: host.hasSuffix) else { return false }
        let found = resolve(host)
        return !found.isEmpty && found.allSatisfy(isPublic(address:))
    }
    static func origin(_ url: URL) -> String {
        let scheme = url.scheme?.lowercased() ?? ""
        return "\(scheme)://\(url.host?.lowercased() ?? ""):\(url.port ?? (scheme == "https" ? 443 : 80))"
    }

    /// Whether an address, in bytes, is out on the internet and not in someone's home or on this phone.
    static func isPublic(address b: [UInt8]) -> Bool {
        if b.count == 4 {
            switch b[0] {
            case 0, 10, 127: return false
            case 100: return b[1] & 0xc0 != 64
            case 169: return b[1] != 254
            case 172: return b[1] & 0xf0 != 16
            case 192: return !(b[1] == 168 || (b[1] == 0 && (b[2] == 0 || b[2] == 2)) || (b[1] == 88 && b[2] == 99))
            case 198: return !(b[1] & 0xfe == 18 || (b[1] == 51 && b[2] == 100))
            case 203: return !(b[1] == 0 && b[2] == 113)
            default: return b[0] < 224
            }
        }
        guard b.count == 16 else { return false }
        // Phone networks without IPv4 wrap an ordinary address in this prefix.
        if Array(b[0..<12]) == [0, 0x64, 0xff, 0x9b, 0, 0, 0, 0, 0, 0, 0, 0] { return isPublic(address: Array(b[12...])) }
        return b[0] & 0xe0 == 0x20 && !(b[0] == 0x20 && b[1] == 1 && (b[2] <= 1 || (b[2] == 0x0d && b[3] == 0xb8))) &&
            !(b[0] == 0x20 && b[1] == 2) && !(b[0] == 0x3f && b[1] == 0xff)
    }

    static func addresses(of host: String) -> [[UInt8]] {
        var hints = addrinfo()
        hints.ai_family = AF_UNSPEC
        #if canImport(Darwin)
        hints.ai_socktype = SOCK_STREAM
        #else
        hints.ai_socktype = Int32(SOCK_STREAM.rawValue)
        #endif
        var first: UnsafeMutablePointer<addrinfo>?
        guard getaddrinfo(host, "443", &hints, &first) == 0 else { return [] }
        defer { freeaddrinfo(first) }
        var all: [[UInt8]] = []
        var next = first
        while let one = next?.pointee {
            next = one.ai_next
            guard let raw = one.ai_addr else { continue }
            if one.ai_family == AF_INET {
                all.append(raw.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { p in withUnsafeBytes(of: p.pointee.sin_addr) { Array($0) } })
            } else if one.ai_family == AF_INET6 {
                all.append(raw.withMemoryRebound(to: sockaddr_in6.self, capacity: 1) { p in withUnsafeBytes(of: p.pointee.sin6_addr) { Array($0) } })
            }
        }
        return all
    }
    /// The bytes of an address written out, like 192.168.1.4 or fe80::1.
    static func bytes(of text: String) -> [UInt8] {
        var four = in_addr(), six = in6_addr()
        let plain = String(text.split(separator: "%").first ?? "")
        if inet_pton(AF_INET, plain, &four) == 1 { return withUnsafeBytes(of: four) { Array($0) } }
        if inet_pton(AF_INET6, plain, &six) == 1 { return withUnsafeBytes(of: six) { Array($0) } }
        return []
    }
}

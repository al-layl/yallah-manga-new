import WebKit
import XCTest
@testable import Reader

@MainActor
final class ReaderTests: XCTestCase {
    /// The page inside the real app, tried from top to bottom. Its own checks are in check.js.
    func testThePage() async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        var screen: Screen?
        for _ in 0..<100 where screen == nil {
            screen = scene.windows.compactMap { $0.rootViewController as? Screen }.first
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let page = try XCTUnwrap(screen?.page)
        for _ in 0..<300 where page.isLoading { try await Task.sleep(nanoseconds: 100_000_000) }
        shoot(page, "home")
        let code = try String(contentsOf: XCTUnwrap(Bundle(for: Self.self).url(forResource: "check", withExtension: "js")), encoding: .utf8)
        let answer = try await page.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .page)
        let text = try XCTUnwrap(answer as? String)
        print("CHECK \(text)")
        shoot(page, "after")
        let news = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any])
        XCTAssertEqual(news["bad"] as? [String], [])
    }

    private func shoot(_ view: UIView, _ name: String) {
        let picture = UIGraphicsImageRenderer(bounds: view.bounds).image { _ in view.drawHierarchy(in: view.bounds, afterScreenUpdates: true) }
        let kept = XCTAttachment(image: picture)
        kept.name = name
        kept.lifetime = .keepAlways
        add(kept)
    }
}

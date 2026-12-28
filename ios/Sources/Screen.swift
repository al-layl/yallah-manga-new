import AuthenticationServices
import UIKit
import WebKit

/// The one screen: the reader, edge to edge.
final class Screen: UIViewController, WKNavigationDelegate, WKUIDelegate, ASWebAuthenticationPresentationContextProviding {
    let files: AppFiles
    private(set) var page: WKWebView!
    private var login: ASWebAuthenticationSession?
    private var dark = false
    private let paper = UIColor(named: "Paper") ?? .systemBackground

    init(web: URL) { files = AppFiles(web: web); super.init(nibName: nil, bundle: nil); files.screen = self }
    required init?(coder: NSCoder) { fatalError("made in code") }

    static func settings(_ files: AppFiles) -> WKWebViewConfiguration {
        let settings = WKWebViewConfiguration()
        settings.setURLSchemeHandler(files, forURLScheme: Rules.scheme)
        settings.websiteDataStore = .default()
        settings.allowsInlineMediaPlayback = true
        settings.mediaTypesRequiringUserActionForPlayback = []
        settings.dataDetectorTypes = []
        return settings
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = paper
        page = WKWebView(frame: view.bounds, configuration: Screen.settings(files))
        page.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        page.navigationDelegate = self
        page.uiDelegate = self
        page.isOpaque = false
        page.backgroundColor = paper
        page.scrollView.backgroundColor = paper
        // The page keeps clear of the notch and the home bar by itself.
        page.scrollView.contentInsetAdjustmentBehavior = .never
        page.allowsLinkPreview = false
        page.allowsBackForwardNavigationGestures = false
        #if DEBUG
        page.isInspectable = true
        #endif
        view.addSubview(page)
        page.load(URLRequest(url: Rules.home))
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    func show(dark: Bool) { self.dark = dark; setNeedsStatusBarAppearanceUpdate() }

    override func didReceiveMemoryWarning() {
        super.didReceiveMemoryWarning()
        DispatchQueue.global(qos: .utility).async { [files] in files.engine.close() }
    }

    func share(_ file: URL, done: @escaping () -> Void) {
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, _, _, _ in done() }
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        top.present(sheet, animated: true)
    }
    private var top: UIViewController {
        var one: UIViewController = self
        while let next = one.presentedViewController, !next.isBeingDismissed { one = next }
        return one
    }

    // MARK: Where links lead

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        // Frames inside the page (cards, extensions) are the page's own business.
        if let frame = action.targetFrame, !frame.isMainFrame { return Rules.door(for: url) == .inside ? .allow : .cancel }
        if Rules.door(for: url) == .inside { return .allow }
        go(url)
        return .cancel
    }
    /// window.open, and links that ask for a new window.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { go(url) }
        return nil
    }
    private func go(_ url: URL) {
        switch Rules.door(for: url) {
        case .inside: top.present(UINavigationController(rootViewController: Leaflet(url, files)), animated: true)
        case .login: signIn(url)
        case .outside: UIApplication.shared.open(url, options: [:], completionHandler: nil)
        case .closed: break
        }
    }

    /// Signing in happens in iOS's own sign-in window. The app sees only what the site sends back.
    private func signIn(_ url: URL) {
        let window = ASWebAuthenticationSession(url: url, callbackURLScheme: Rules.loginScheme) { [weak self] back, _ in
            self?.login = nil
            guard let back, let address = Rules.returning(back) else { return }
            self?.page.load(URLRequest(url: address))
        }
        window.presentationContextProvider = self
        login = window
        window.start()
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { view.window ?? ASPresentationAnchor() }

    /// iOS ends the page when it runs short of memory in the background. The reader keeps its place, so it comes back there.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.load(URLRequest(url: Rules.home)) }

    // MARK: Questions the page asks

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        _ = await ask(message, ["OK"])
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await ask(message, ["Cancel", "OK"]) == "OK"
    }
    private func ask(_ message: String, _ answers: [String]) async -> String {
        await withCheckedContinuation { done in
            let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            for one in answers { box.addAction(UIAlertAction(title: one, style: one == "Cancel" ? .cancel : .default) { _ in done.resume(returning: one) }) }
            top.present(box, animated: true)
        }
    }
}

/// The terms and the privacy policy, over the reader.
final class Leaflet: UIViewController {
    private let url: URL, files: AppFiles
    init(_ url: URL, _ files: AppFiles) { self.url = url; self.files = files; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("made in code") }
    override func viewDidLoad() {
        super.viewDidLoad()
        let page = WKWebView(frame: view.bounds, configuration: Screen.settings(files))
        page.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(page)
        page.load(URLRequest(url: url))
        navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })
    }
}

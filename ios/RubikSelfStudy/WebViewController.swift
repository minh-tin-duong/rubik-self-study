import AVFoundation
import UIKit
import WebKit

/// The whole screen: the web app, plus the things only a native app can do
/// (vibration, screen kept on during a guide, camera permission, room for the iPad window buttons).
final class WebViewController: UIViewController {
    private(set) var webView: WKWebView!
    private let cover = UIImageView(image: UIImage(named: "LaunchCube"))
    private let tap = UIImpactFeedbackGenerator(style: .light)
    private var corner: CGFloat = 0
    #if DEBUG
    private let probe = UILabel(frame: CGRect(x: 0, y: 0, width: 2, height: 2))
    #endif

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "LaunchBackground")

        let content = WKUserContentController()
        content.add(WeakHandler(self), name: "native")
        var scripts = [source("native")]
        #if DEBUG
        if let fresh = ProcessInfo.processInfo.environment["RUBIK_FRESH"] { // as on a new device
            scripts.insert("localStorage.clear(); indexedDB.deleteDatabase('rubik-self-study');" + (fresh == "first" ? "" : "localStorage.setItem('rubik-kids-lang', Math.max(0, ['vi', 'en', 'zh', 'es'].indexOf(navigator.language.slice(0, 2))));"), at: 0)
        }
        #endif
        for script in scripts {
            content.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #if DEBUG
        if let player = ProcessInfo.processInfo.environment["RUBIK_PLAYER"] { // the player test asks where to touch next
            content.addUserScript(WKUserScript(source: player, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        #endif

        let config = WKWebViewConfiguration()
        config.userContentController = content
        config.setURLSchemeHandler(WebFiles(), forURLScheme: WebFiles.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        #if DEBUG
        // Tests keep their own data: on a person's own device they never see or change that person's cube, times, photos and settings.
        if ProcessInfo.processInfo.environment.keys.contains(where: { $0.hasPrefix("RUBIK_") || $0.hasPrefix("XCTest") }) {
            config.websiteDataStore = WKWebsiteDataStore(forIdentifier: UUID(uuidString: "2F51986E-67C3-466A-B294-F33275F50DC6")!)
        }
        #endif

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.allowsLinkPreview = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never // the page keeps clear of the notch by itself
        webView.scrollView.bounces = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        view.addSubview(webView)
        let pinch = UIPinchGestureRecognizer(target: self, action: #selector(pinched))
        pinch.delegate = self
        pinch.cancelsTouchesInView = false
        webView.addGestureRecognizer(pinch)

        // The same cube as on the launch screen stays until the page has drawn itself, so nothing flashes.
        cover.contentMode = .center
        cover.backgroundColor = view.backgroundColor
        cover.frame = view.bounds
        cover.autoresizingMask = webView.autoresizingMask
        view.addSubview(cover)
        #if DEBUG
        if ProcessInfo.processInfo.environment["RUBIK_PLAYER"] != nil {
            probe.accessibilityIdentifier = "probe"
            view.addSubview(probe)
        }
        #endif

        webView.load(URLRequest(url: startURL))
        NotificationCenter.default.addObserver(self, selector: #selector(openShortcut), name: Shortcut.chosen, object: nil)
    }

    /// A shortcut was chosen while the app is already running.
    @objc private func openShortcut() {
        guard let place = Shortcut.take() else { return }
        if webView.isLoading { webView.load(URLRequest(url: WebFiles.opening(place))) } else { webView.evaluateJavaScript("location.hash = 'open=\(place)'") }
    }

    private var startURL: URL {
        #if DEBUG
        if let place = ProcessInfo.processInfo.environment["RUBIK_OPEN"] { return URL(string: WebFiles.start.absoluteString + "#" + place)! }
        #endif
        return Shortcut.take().map { WebFiles.opening($0) } ?? WebFiles.start
    }

    private func source(_ name: String) -> String {
        guard let url = Bundle.main.url(forResource: name, withExtension: "js"), let text = try? String(contentsOf: url, encoding: .utf8) else {
            assertionFailure("\(name).js is missing")
            return ""
        }
        return text
    }

    private func reveal() {
        guard cover.superview != nil else { return }
        UIView.animate(withDuration: 0.25, animations: { self.cover.alpha = 0 }, completion: { _ in self.cover.removeFromSuperview() })
    }

    // MARK: - Room for the window buttons of an iPad app in a window

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard #available(iOS 26.0, *) else { return }
        let plain = view.edgeInsets(for: .safeArea()), adapted = view.edgeInsets(for: .safeArea(cornerAdaptation: .horizontal))
        let room = max(0, adapted.left - plain.left)
        if room != corner {
            corner = room
            sendCorner()
        }
    }

    private func sendCorner() {
        webView.evaluateJavaScript("document.documentElement.style.setProperty('--corner', '\(corner)px')")
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        MacWindow.fillScreen(view.window?.windowScene)
    }

    // MARK: - Two fingers on a trackpad

    /// On a Mac, and on an iPad with a trackpad, the page never hears of this gesture: native.js passes it on.
    @objc private func pinched(_ pinch: UIPinchGestureRecognizer) {
        guard pinch.state == .began || pinch.state == .changed else { return }
        webView.evaluateJavaScript(Self.script(scale: pinch.scale, at: pinch.location(in: webView), began: pinch.state == .began))
    }

    static func script(scale: CGFloat, at point: CGPoint, began: Bool) -> String { "trackpad(\(scale), \(point.x), \(point.y), \(began))" }

    // MARK: - The clock and the battery above the page

    private var dark = false
    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }

    // MARK: - Messages from native.js

    fileprivate func receive(_ message: [String: Any]) {
        switch message["do"] as? String {
        case "tap":
            tap.impactOccurred()
            tap.prepare()
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = message["on"] as? Bool ?? false
        case "bar":
            dark = message["dark"] as? Bool ?? false
            setNeedsStatusBarAppearanceUpdate()
        case "keys":
            if presentedViewController == nil { webView.becomeFirstResponder() }
        case "camera":
            if AVCaptureDevice.authorizationStatus(for: .video) == .denied { offerSettings() }
        #if DEBUG
        case "probe":
            probe.accessibilityLabel = message["text"] as? String
        #endif
        default:
            break
        }
    }

    /// iOS asks for the camera only once. After a "no", the only way back is the Settings app.
    private func offerSettings() {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: String(localized: "camera.title"), message: String(localized: "camera.message"), preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: String(localized: "camera.later"), style: .cancel))
        alert.addAction(UIAlertAction(title: String(localized: "camera.settings"), style: .default) { _ in
            UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
        })
        present(alert, animated: true)
    }
}

extension WebViewController: UIGestureRecognizerDelegate {
    /// Fingers on the screen are the page's own business.
    func gestureRecognizer(_ gesture: UIGestureRecognizer, shouldReceive event: UIEvent) -> Bool { event.type == .transform }
    func gestureRecognizer(_ gesture: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
}

extension WebViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == WebFiles.scheme ? .allow : .cancel) // the app never leaves its own pages
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        sendCorner()
        reveal()
        if presentedViewController == nil { webView.becomeFirstResponder() } // the keys of a keyboard work at once, on a Mac and with an iPad's keyboard
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { reveal() }

    /// iOS may drop the page of an app that waits in the background. The cube is saved after every turn, so it comes back as it was.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        dark = false
        setNeedsStatusBarAppearanceUpdate()
        webView.reload()
    }
}

extension WebViewController: WKUIDelegate {
    /// iOS itself has already asked the person. This stops the page from asking a second time.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.protocol == WebFiles.scheme && type == .camera ? .grant : .deny)
    }

    /// The link to the privacy page asks for a new window: here it opens in a sheet.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        PageSheet.over(self, action.request.url)
        return nil
    }
}

/// The content controller holds its handlers strongly, so it gets a weak stand-in.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    private weak var owner: WebViewController?
    init(_ owner: WebViewController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let body = message.body as? [String: Any] { owner?.receive(body) }
    }
}

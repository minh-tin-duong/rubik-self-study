import UIKit
import WebKit

/// The privacy page in a sheet over the app, with a button to close it. It comes out of the app bundle, so it works without a connection.
final class PageSheet: UIViewController, WKNavigationDelegate {
    private let url: URL

    /// Only the page about privacy opens this way; every other address stays closed.
    static func over(_ parent: UIViewController, _ url: URL?) {
        guard let url, url.scheme == WebFiles.scheme, url.lastPathComponent == "privacy.html", parent.presentedViewController == nil else { return }
        let frame = UINavigationController(rootViewController: PageSheet(url))
        frame.modalPresentationStyle = .pageSheet
        parent.present(frame, animated: true)
    }

    private init(_ url: URL) {
        self.url = url
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { nil }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Rubik Self Study"
        view.backgroundColor = UIColor(named: "LaunchBackground")
        navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent() // the page keeps nothing
        config.setURLSchemeHandler(WebFiles(), forURLScheme: WebFiles.scheme)
        let page = WKWebView(frame: view.bounds, configuration: config)
        page.translatesAutoresizingMaskIntoConstraints = false
        page.navigationDelegate = self
        page.isOpaque = false
        page.backgroundColor = .clear
        page.allowsLinkPreview = false
        view.addSubview(page)
        NSLayoutConstraint.activate([ // below the title bar: the page jumps to its language, and the lines above it would show through
            page.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor), page.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            page.leadingAnchor.constraint(equalTo: view.leadingAnchor), page.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        page.load(URLRequest(url: url))
    }

    /// The link to the project page opens in the browser.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let to = action.request.url
        decisionHandler(to?.scheme == WebFiles.scheme ? .allow : .cancel)
        if let to, to.scheme == "https", action.navigationType == .linkActivated { UIApplication.shared.open(to) }
    }
}

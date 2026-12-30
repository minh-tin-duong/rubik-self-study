import UniformTypeIdentifiers
import WebKit

/// Serves the web app out of the app bundle at `rubik://app/`, so everything works without a connection.
/// One fixed address also gives the page a stable place to keep the cube, the best times and the settings.
final class WebFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "rubik"
    static let start = URL(string: "rubik://app/index.html")!

    /// native.js turns this address into the right screen.
    static func opening(_ place: String) -> URL { URL(string: start.absoluteString + "#open=" + place)! }

    private let root: URL

    init(root: URL = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)) {
        self.root = root.standardizedFileURL
    }

    func file(for url: URL) -> URL? {
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/") else { return nil }
        return file
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let file = file(for: url), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let headers = [
            "Content-Type": Self.type(of: file.pathExtension),
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache", // a new version of the app never meets files of the old one
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {} // every answer is given at once

    private static func type(of ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json; charset=utf-8"
        case "woff2": return "font/woff2"
        default: return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}

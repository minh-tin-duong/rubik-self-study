import WebKit
import XCTest
@testable import RubikSelfStudy

/// Finds the page inside the running app and talks to it.
@MainActor
class PageTestCase: XCTestCase {
    var controller: WebViewController!
    var web: WKWebView { controller.webView }

    override func setUp() async throws {
        controller = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.compactMap(find).first)
        // The page of a test has its own data store. Without it, stop before anything is changed.
        XCTAssertNotNil(web.configuration.websiteDataStore.identifier, "a test must not touch the data of the person")
        try XCTSkipIf(web.configuration.websiteDataStore.identifier == nil)
        try await reload()
    }

    private func find(_ c: UIViewController) -> WebViewController? {
        c as? WebViewController ?? c.children.lazy.compactMap(find).first
    }

    @discardableResult
    func js(_ code: String, _ args: [String: Any] = [:]) async throws -> Any? {
        try await web.callAsyncJavaScript(code, arguments: args, contentWorld: .page)
    }

    func until(_ what: String, _ seconds: Double = 20, file: StaticString = #filePath, line: UInt = #line) async throws {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            if try await js("return !!(\(what))") as? Bool == true { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        XCTFail("never became true: \(what)", file: file, line: line)
    }

    func reload(_ url: URL? = nil) async throws {
        _ = try? await js("self.__t = null")
        web.load(URLRequest(url: url ?? WebFiles.start))
        try await Task.sleep(for: .milliseconds(300))
        let end = Date().addingTimeInterval(60)
        // isLoading: at a slow start the first page of the app can still appear here, just before this load replaces it
        while Date() < end {
            if !web.isLoading, (try? await js("return !!self.__t && !!document.querySelector('#top button')") as? Bool) == true { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        XCTFail("the page did not load")
    }

    func turn(_ side: UIInterfaceOrientationMask) async throws {
        controller.view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: side))
        for _ in 0..<50 where (web.bounds.width > web.bounds.height) != (side == .landscapeRight) { try await Task.sleep(for: .milliseconds(100)) }
        XCTAssertEqual(web.bounds.width > web.bounds.height, side == .landscapeRight, "the screen did not turn")
        try await Task.sleep(for: .milliseconds(500))
    }
}

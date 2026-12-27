import WebKit
import XCTest
@testable import RubikSelfStudy

/// Goes through every screen, panel and message of the app (Screens/states.js), in every language and shape of the screen.
/// Each one is checked for cut text, small or covered buttons, weak contrast and room for the notch, and a picture is kept.
@MainActor
final class AuditTests: PageTestCase {
    private var problems: [String] = []

    private struct Shape { let name: String; let size: CGSize?; let languages: [String]? }

    override func tearDown() async throws {
        web.transform = .identity
        web.frame = controller.view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    }

    func testUpright() async throws { try await audit(Shape(name: "up", size: nil, languages: nil)) }

    func testSideways() async throws {
        if UIDevice.current.userInterfaceIdiom == .pad {
            let s = controller.view.bounds.size
            return try await audit(Shape(name: "side", size: CGSize(width: s.height, height: s.width), languages: nil))
        }
        try await turn(.landscapeRight)
        do { try await audit(Shape(name: "side", size: nil, languages: nil)) } catch { try await turn(.portrait); throw error }
        try await turn(.portrait)
    }

    /// An iPad app can share the screen with another one.
    func testNarrowWindowsOnIPad() async throws {
        try XCTSkipUnless(UIDevice.current.userInterfaceIdiom == .pad)
        let s = controller.view.bounds.size
        // all the languages asked for with LANGS, or the two with the longest words
        let languages = (ProcessInfo.processInfo.environment["LANGS"] ?? "").isEmpty ? ["vi", "es"] : nil
        try await audit(Shape(name: "third", size: CGSize(width: 375, height: s.height), languages: languages))
        try await audit(Shape(name: "half", size: CGSize(width: (s.height / 2).rounded(), height: s.width), languages: languages))
        // free windows, each in the language that was longest there
        try await audit(Shape(name: "window820", size: CGSize(width: 820, height: 620), languages: ["es"]))
        try await audit(Shape(name: "window640", size: CGSize(width: 640, height: 800), languages: ["vi"]))
    }

    private func turn(_ side: UIInterfaceOrientationMask) async throws {
        controller.view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: side))
        for _ in 0..<50 where (web.bounds.width > web.bounds.height) != (side == .landscapeRight) { try await Task.sleep(for: .milliseconds(100)) }
        XCTAssertEqual(web.bounds.width > web.bounds.height, side == .landscapeRight, "the screen did not turn")
        try await Task.sleep(for: .milliseconds(500))
    }

    private func audit(_ shape: Shape) async throws {
        problems = []
        if let size = shape.size {
            web.autoresizingMask = []
            web.transform = .identity
            web.frame = CGRect(origin: .zero, size: size)
            // whole and in the middle, only smaller: a shape larger than the screen looked like a fault to anyone watching
            let room = controller.view.bounds, fit = min(1, room.width / size.width, room.height / size.height)
            web.transform = CGAffineTransform(scaleX: fit, y: fit)
            web.center = CGPoint(x: room.midX, y: room.midY)
        }
        let states = try String(contentsOf: XCTUnwrap(Bundle(for: AuditTests.self).url(forResource: "states", withExtension: "js")), encoding: .utf8)
        let spoken = try await js("return UI.title.length") as? Int ?? 2
        let wanted = ProcessInfo.processInfo.environment["LANGS"].map { $0.split(separator: ",").map(String.init) } ?? []
        for (i, language) in ["vi", "en", "zh", "es"].prefix(spoken).enumerated() where shape.languages?.contains(language) != false && (wanted.isEmpty || wanted.contains(language)) {
            try await js("""
            localStorage.setItem('rubik-kids-lang', i); localStorage.setItem('rubik-kids-sound', 'false');
            localStorage.setItem('rubik-kids-col', JSON.stringify({ U: 'yellow', D: 'black', F: 'green', B: 'blue', R: 'orange', L: 'red' }));
            """, ["i": i])
            try await reload()
            try await js("(0, eval)(code); self.pageErrors = []; addEventListener('error', e => pageErrors.push(e.message)); addEventListener('unhandledrejection', e => pageErrors.push('promise ' + e.reason)); await document.fonts.ready;", ["code": states])
            let names = try await js("return RUN.names") as? [String] ?? []
            XCTAssertGreaterThan(names.count, 80)
            for (k, name) in names.enumerated() {
                let edge = web.safeAreaInsets
                let found = try await js("""
                const { bad } = await RUN.go(name), out = bad.filter(b => !b.startsWith('picture cut off cv')), H = innerHeight, W = innerWidth, dlg = document.querySelector('#dlg');
                const box = dlg.open && dlg.getBoundingClientRect();
                if (box && (box.top < top - 1 || box.bottom > H - bottom + 1)) out.push(`the panel reaches under the clock or the home bar: ${Math.round(box.top)} ${Math.round(H - box.bottom)}`);
                for (const b of (dlg.open ? dlg : document.body).querySelectorAll('button,input[type=range]')) {
                  const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden' || b.closest('.strip') || box) continue;
                  const under = [scrollY < 1 && r.top < top - 1 && 'top', r.left < left - 1 && 'left', r.right > W - right + 1 && 'right', document.querySelector('.play') && r.bottom > H - bottom + 1 && 'bottom'].filter(Boolean);
                  if (under.length) out.push('under the ' + under + ' edge: ' + (b.id || b.className || b.type) + ' ' + b.textContent.trim().slice(0, 20));
                }
                return [...out, ...pageErrors.splice(0).map(e => 'PAGE ERROR ' + e)];
                """, ["name": name, "top": edge.top, "left": edge.left, "right": edge.right, "bottom": edge.bottom]) as? [String] ?? ["no answer"]
                problems += found.map { "\(shape.name) \(language) \(name) | \($0)" }
                try await keep("audit-\(shape.name)-\(language)-\(String(format: "%03d", k))-\(name)")
            }
            try await js("await RUN.shut?.(); localStorage.removeItem('rubik-kids-solve')")
        }
        for p in problems { XCTFail(p) }
    }

    private func keep(_ name: String) async throws {
        let small = WKSnapshotConfiguration()
        small.snapshotWidth = NSNumber(value: Double(min(web.bounds.width, 700)) / 2)
        guard let jpeg = try await web.takeSnapshot(configuration: small).jpegData(compressionQuality: 0.7) else { return }
        let picture = XCTAttachment(data: jpeg, uniformTypeIdentifier: "public.jpeg")
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }
}

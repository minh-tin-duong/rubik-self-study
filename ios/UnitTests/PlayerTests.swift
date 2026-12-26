import WebKit
import XCTest
@testable import RubikSelfStudy

/// Plays every size from start to end like a careless person (Screens/player.js): the guide with a random cube, and free play with a full mix.
@MainActor
final class PlayerTests: PageTestCase {
    private func prepare(_ language: Int) async throws {
        // the turns jump instead of gliding, as with "Reduce Motion", so a whole cube takes seconds
        web.configuration.userContentController.addUserScript(WKUserScript(source: """
        (() => { const real = matchMedia.bind(window); window.matchMedia = q => /reduced-motion/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : real(q); })();
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        try await js("localStorage.clear(); localStorage.setItem('rubik-kids-asked', 'true'); localStorage.setItem('rubik-kids-lang', i);", ["i": language])
        try await reload()
        let player = try String(contentsOf: XCTUnwrap(Bundle(for: PlayerTests.self).url(forResource: "player", withExtension: "js")), encoding: .utf8)
        try await js("(0, eval)(code)", ["code": player])
    }

    private func play(_ what: String, _ size: Int, language: Int) async throws {
        try await prepare(language)
        let answer = try await js("return PLAYER[what](size, seed)", ["what": what, "size": size, "seed": size + language])
        let r = try XCTUnwrap(answer as? [String: Any])
        print("PLAYER \(what) \(size)x\(size):", r)
        XCTAssertEqual(r["errors"] as? [String], [], "\(what) \(size)x\(size)")
        XCTAssertEqual(r["open"] as? Bool, true, "\(what) \(size)x\(size) did not end with the cube solved")
        let shot = XCTAttachment(image: try await web.takeSnapshot(configuration: nil))
        shot.name = "player-\(what)-\(size)"
        shot.lifetime = .keepAlways
        add(shot)
        try await js("localStorage.clear()")
    }

    func testGuide3() async throws { try await play("guide", 3, language: 0) }
    func testGuide4() async throws { try await play("guide", 4, language: 1) }
    func testGuide5() async throws { try await play("guide", 5, language: 2) }
    func testGuide6() async throws { try await play("guide", 6, language: 3) }
    func testFree3() async throws { try await play("free", 3, language: 3) }
    func testFree4() async throws { try await play("free", 4, language: 2) }
    func testFree5() async throws { try await play("free", 5, language: 1) }
    func testFree6() async throws { try await play("free", 6, language: 0) }
}

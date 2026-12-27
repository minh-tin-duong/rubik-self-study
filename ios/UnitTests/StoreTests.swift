import WebKit
import XCTest
@testable import RubikSelfStudy

/// Takes the plain screens for the App Store page (Screens/scenes.js). Runs only when asked: ios/test.sh OUT with STORE=1.
@MainActor
final class StoreTests: PageTestCase {
    func testPicturesForTheStore() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["STORE"] == "1")
        let width = Int(min(web.bounds.width, web.bounds.height).rounded())
        // an iPhone Duo is told by the width of its screens: 466 points closed, 669 open
        let kind = [466: "duoclosed", 669: "duoopen"][width] ?? (UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "phone"), bundle = Bundle(for: StoreTests.self)
        // white and yellow, the colours of most cubes
        let states = try String(contentsOf: XCTUnwrap(bundle.url(forResource: "states", withExtension: "js")), encoding: .utf8).replacingOccurrences(of: "D: 'black'", with: "D: 'white'")
        let scenes = try String(contentsOf: XCTUnwrap(bundle.url(forResource: "scenes", withExtension: "js")), encoding: .utf8)
        for (i, language) in ["vi", "en", "zh", "es"].enumerated() {
            if let one = ProcessInfo.processInfo.environment["STORE_LANG"], one != language { continue }
            for k in 0..<10 {
                if let one = ProcessInfo.processInfo.environment["SCENE"].flatMap(Int.init), one != k + 1 { continue }
                try await js("""
                localStorage.clear(); localStorage.setItem('rubik-kids-lang', i);
                localStorage.setItem('rubik-kids-col', JSON.stringify({ U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' }));
                """, ["i": i])
                try await reload()
                try await js("await document.fonts.ready; let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; (0, eval)(states); (0, eval)(scenes);", ["states": states, "scenes": scenes])
                let name = try await js("await SCENES[k].run(); document.activeElement?.blur(); await new Promise(r => setTimeout(r, 1500)); return SCENES[k].name;", ["k": k]) as? String ?? "?"
                let png = try await web.takeSnapshot(configuration: nil).pngData()
                let picture = XCTAttachment(data: try XCTUnwrap(png), uniformTypeIdentifier: "public.png")
                picture.name = "store-\(kind)-\(language)-\(k < 9 ? "0" : "")\(k + 1)-\(name)"
                picture.lifetime = .keepAlways
                add(picture)
            }
        }
        try await js("localStorage.clear()")
    }
}

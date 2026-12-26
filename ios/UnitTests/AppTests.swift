import WebKit
import XCTest
@testable import RubikSelfStudy

/// Checks the web app inside the real app, on a real iPhone or iPad web engine.
@MainActor
final class AppTests: XCTestCase {
    private var controller: WebViewController!
    private var web: WKWebView { controller.webView }

    override func setUp() async throws {
        controller = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.compactMap(find).first)
        try await reload()
    }

    private func find(_ c: UIViewController) -> WebViewController? {
        c as? WebViewController ?? c.children.lazy.compactMap(find).first
    }

    @discardableResult
    private func js(_ code: String, _ args: [String: Any] = [:]) async throws -> Any? {
        try await web.callAsyncJavaScript(code, arguments: args, contentWorld: .page)
    }

    private func until(_ what: String, _ seconds: Double = 20, file: StaticString = #filePath, line: UInt = #line) async throws {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            if try await js("return !!(\(what))") as? Bool == true { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        XCTFail("never became true: \(what)", file: file, line: line)
    }

    private func reload() async throws {
        try? await js("self.__t = null")
        web.load(URLRequest(url: WebFiles.start))
        try await Task.sleep(for: .milliseconds(300))
        let end = Date().addingTimeInterval(20)
        while Date() < end, (try? await js("return !!self.__t && !!document.querySelector('#top button')") as? Bool) != true { try await Task.sleep(for: .milliseconds(100)) }
    }

    func testPageHasEverythingItNeeds() async throws {
        let facts = try XCTUnwrap(try await js("""
        const db = await new Promise(ok => { const q = indexedDB.open('probe', 1); q.onsuccess = () => ok(true); q.onerror = () => ok(false); });
        return { address: location.origin, secure: isSecureContext, camera: !!navigator.mediaDevices?.getUserMedia, db, vibrate: navigator.vibrate(5), fonts: (await document.fonts.load('700 20px "Be Vietnam Pro"')).length };
        """) as? [String: Any])
        XCTAssertEqual(facts["address"] as? String, "rubik://app")
        XCTAssertEqual(facts["secure"] as? Bool, true)
        XCTAssertEqual(facts["camera"] as? Bool, true, "taking photos inside the app")
        XCTAssertEqual(facts["db"] as? Bool, true)
        XCTAssertEqual(facts["vibrate"] as? Bool, true)
        XCTAssertGreaterThan(facts["fonts"] as? Int ?? 0, 0)
    }

    func testVoicesDecodeInBothLanguages() async throws {
        for (code, index) in [("vi", "index"), ("en", "index"), ("vi-big", "big"), ("en-big", "big")] {
            let long = try await js("""
            const clips = (await (await fetch(`voice/${index}.json`)).json())[code], bytes = await (await fetch(`voice/${code}.mp3`)).arrayBuffer();
            const sound = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
            return Object.keys(clips).length > 0 && Object.values(clips).every(([at, len]) => at + len <= sound.duration + .2);
            """, ["code": code, "index": index]) as? Bool
            XCTAssertEqual(long, true, code)
        }
    }

    func testBigCubeIsPlannedInTheBackground() async throws {
        for n in [4, 5, 6] {
            let turns = try await js("""
            const w = new Worker('worker.js');
            return await new Promise((ok, no) => { w.onmessage = e => ok(e.data.plan.length); w.onerror = e => no(new Error('worker failed ' + e.message)); w.postMessage(n); });
            """, ["n": n]) as? Int
            XCTAssertGreaterThan(turns ?? 0, 0, "\(n)x\(n)")
        }
    }

    func testCubeIsStillThereAfterTheAppIsOpenedAgain() async throws {
        try await js("localStorage.removeItem('rubik-kids-solve'); location.hash = 'solve'")
        try await until("__t.G.tl && document.querySelector('#b-go')")
        for i in 1...3 {
            try await js("document.querySelector('#b-go').click()")
            try await until("__t.G.i === \(i) && !__t.anim")
        }
        let before = try await js("return JSON.stringify(__t.G.st)") as? String
        XCTAssertTrue(UIApplication.shared.isIdleTimerDisabled, "the screen stays on during a guide")
        try await reload()
        XCTAssertFalse(UIApplication.shared.isIdleTimerDisabled)
        try await js("location.hash = 'solve'")
        try await until("__t.G.tl && __t.G.i === 3")
        let after = try await js("return JSON.stringify(__t.G.st)") as? String
        XCTAssertEqual(before, after)
    }

    func testSixPhotosGiveTheRightCube() async throws {
        let bundle = Bundle(for: AppTests.self)
        let photos = try (0..<6).map { try Data(contentsOf: XCTUnwrap(bundle.url(forResource: "side\($0)", withExtension: "jpg"))).base64EncodedString() }
        let truth = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: XCTUnwrap(bundle.url(forResource: "cube", withExtension: "json")))) as? [String: Any])
        try await js("localStorage.setItem('rubik-kids-size', '3'); location.hash = 'photo'")
        try await reload()
        try await js("location.hash = 'photo'")
        try await until("document.querySelector('#n-file')")
        try await js("""
        const box = new DataTransfer();
        for (const [i, p] of photos.entries()) box.items.add(new File([Uint8Array.from(atob(p), c => c.charCodeAt(0))], i + '.jpg', { type: 'image/jpeg' }));
        const input = document.querySelector('#n-file'); input.files = box.files; input.dispatchEvent(new Event('change'));
        """, ["photos": photos])
        try await until("__t.G.P?.res?.ok", 60)
        // The photographed cube may be held another way round, so compare the sides as sorted lists of colours.
        let same = try await js("""
        const g = __t.G, K = Cube.of(3), read = g.P.res.raw, names = i => __t.col[read[i]], want = i => truth.S[truth.raw[i]];
        const side = (at, f) => K.pos.map((p, i) => [p, i]).filter(([p]) => p.f === f).map(([, i]) => at(i)).sort().join();
        const all = at => [...'UDFBRL'].map(f => side(at, f)).sort().join(' / ');
        return all(names) === all(want);
        """, ["truth": truth]) as? Bool
        XCTAssertEqual(same, true)
    }

    func testFilesOutsideTheWebFolderAreRefused() {
        let files = WebFiles()
        XCTAssertNotNil(files.file(for: URL(string: "rubik://app/voice/vi.mp3?v=10")!))
        XCTAssertNil(files.file(for: URL(string: "rubik://app/../Info.plist")!))
        XCTAssertNil(files.file(for: URL(string: "rubik://app/%2e%2e/Info.plist")!))
    }
}

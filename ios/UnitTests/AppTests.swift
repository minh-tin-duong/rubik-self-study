import WebKit
import XCTest
@testable import RubikSelfStudy

/// Checks the web app inside the real app, on a real iPhone or iPad web engine.
@MainActor
final class AppTests: PageTestCase {
    func testPageHasEverythingItNeeds() async throws {
        let found = try await js("""
        const db = await new Promise(ok => { const q = indexedDB.open('probe', 1); q.onsuccess = () => ok(true); q.onerror = () => ok(false); });
        const missing = [];
        for (const e of document.querySelectorAll('script[src],link[href]')) if (!await fetch(e.src || e.href).then(r => r.ok, () => false)) missing.push(e.src || e.href);
        return { missing, address: location.origin, secure: isSecureContext, camera: !!navigator.mediaDevices?.getUserMedia, db, vibrate: navigator.vibrate(5), fonts: (await document.fonts.load('700 20px "Be Vietnam Pro"')).length };
        """)
        let facts = try XCTUnwrap(found as? [String: Any])
        XCTAssertEqual(facts["missing"] as? [String], [], "copy-web.sh must bring every file of the page")
        XCTAssertEqual(facts["address"] as? String, "rubik://app")
        XCTAssertEqual(facts["secure"] as? Bool, true)
        XCTAssertEqual(facts["camera"] as? Bool, true, "taking photos inside the app")
        XCTAssertEqual(facts["db"] as? Bool, true)
        XCTAssertEqual(facts["vibrate"] as? Bool, true)
        XCTAssertGreaterThan(facts["fonts"] as? Int ?? 0, 0)
    }

    func testVoicesDecodeInBothLanguages() async throws {
        for (code, index) in ["vi", "en", "zh", "es"].flatMap({ [($0, "index"), ($0 + "-big", "big")] }) {
            let long = try await js("""
            const clips = (await (await fetch(`voice/${index}.json`)).json())[code], bytes = await (await fetch(`voice/${code}.mp3`)).arrayBuffer();
            const sound = await (self.testSound = new OfflineAudioContext(1, 1, 44100)).decodeAudioData(bytes); // held, or it can be cleaned away before it answers
            return Object.keys(clips).length > 0 && Object.values(clips).every(([at, len]) => at + len <= sound.duration + .2);
            """, ["code": code, "index": index]) as? Bool
            XCTAssertEqual(long, true, code)
        }
    }

    func testBigCubeIsPlannedInTheBackground() async throws {
        for n in [4, 5, 6] {
            let turns = try await js("""
            const w = self.testWorker = new Worker('worker.js'); // held, or it can be cleaned away before it answers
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
        try await until("__t.G.P?.res?.ok", 240) // about 8 s on a free Mac
        if try await js("return !!__t.G.P?.res?.ok") as? Bool != true {
            let at = try await js("const P = __t.G.P; return JSON.stringify({ say: document.querySelector('#p-say')?.textContent, mode: P?.mode, photos: P?.list.length, res: !!P?.res, id: __t.G.id, hidden: document.hidden })") as? String
            XCTFail("the photos stopped at \(at ?? "nothing")")
        }
        // The photographed cube may be held another way round, so compare the sides as sorted lists of colours.
        let same = try await js("""
        const g = __t.G, K = Cube.of(3), read = g.P.res.raw, names = i => __t.col[read[i]], want = i => truth.S[truth.raw[i]];
        const side = (at, f) => K.pos.map((p, i) => [p, i]).filter(([p]) => p.f === f).map(([, i]) => at(i)).sort().join();
        const all = at => [...'UDFBRL'].map(f => side(at, f)).sort().join(' / ');
        return all(names) === all(want);
        """, ["truth": truth]) as? Bool
        XCTAssertEqual(same, true)
    }

    func testShortcutsOfTheIconOpenTheirPlace() async throws {
        let listed = Bundle.main.object(forInfoDictionaryKey: "UIApplicationShortcutItems") as? [[String: Any]] ?? []
        XCTAssertEqual(listed.compactMap { $0["UIApplicationShortcutItemType"] as? String }, Shortcut.places)
        for language in ["en", "vi", "es", "zh-Hans"] {
            let strings = try XCTUnwrap(Bundle.main.path(forResource: "InfoPlist", ofType: "strings", inDirectory: nil, forLocalization: language).flatMap { NSDictionary(contentsOfFile: $0) })
            for item in listed { XCTAssertNotNil(strings[item["UIApplicationShortcutItemTitle"] as? String ?? ""], language) }
        }
        try await js("localStorage.setItem('rubik-kids-size', '4')")
        try await reload()
        for (place, hash) in [("free", "#free"), ("timer", "#timer"), ("photo", "#photo"), ("solve", "#solve4")] {
            XCTAssertTrue(Shortcut.choose(UIApplicationShortcutItem(type: place, localizedTitle: place))) // the app is running
            try await until("location.hash === '\(hash)'")
            try await reload(URL(string: "rubik://app/index.html?\(place)#open=\(place)")!) // the app is started by the shortcut
            try await until("location.hash === '\(hash)'")
        }
        try await until("__t.G.id === 'solve' && __t.G.tl", 60)
        XCTAssertFalse(Shortcut.choose(UIApplicationShortcutItem(type: "elsewhere", localizedTitle: "")))
        try await js("localStorage.setItem('rubik-kids-size', '3'); localStorage.removeItem('rubik-kids-solve4')")
    }

    /// The first start shows the introduction. Later the app opens the tab used last, and the screen stays on there if it is the timer.
    func testStartsWithTheIntroductionThenWithTheLastTab() async throws {
        try await js("localStorage.removeItem('rubik-kids-tab')")
        try await reload()
        let first = try await js("return location.hash + ' ' + document.querySelector('#dlg').open + ' ' + !!document.querySelector('#i-go')") as? String
        XCTAssertEqual(first, "#intro false true")
        for tab in ["practice", "home", "timer"] {
            try await js("document.querySelector('[data-t=\(tab)]').click()")
            try await until("location.hash === '#\(tab)'")
            try await reload()
            let again = try await js("return location.hash") as? String
            XCTAssertEqual(again, "#\(tab)")
            try await Task.sleep(for: .milliseconds(300))
            XCTAssertEqual(UIApplication.shared.isIdleTimerDisabled, tab == "timer", tab)
        }
        try await js("localStorage.removeItem('rubik-kids-tab')")
    }

    func testCubePanelStaysClearOfTheEdges() async throws {
        try await js("localStorage.removeItem('rubik-kids-col'); location.hash = 'intro'")
        try await until("document.querySelector('#i-cube')")
        try await js("document.querySelector('#i-cube').click()")
        try await until("document.querySelector('#dlg').open")
        let edge = web.safeAreaInsets
        let fits = try await js("""
        const box = document.querySelector('#dlg').getBoundingClientRect(), go = document.querySelector('#dlg .act.end button').getBoundingClientRect();
        return box.top >= top && box.bottom <= innerHeight - bottom && box.left >= 0 && box.right <= innerWidth && go.bottom <= box.bottom;
        """, ["top": edge.top, "bottom": edge.bottom]) as? Bool
        XCTAssertEqual(fits, true, "the panel must stay clear of the clock and the home bar")
        XCTAssertTrue(Shortcut.choose(UIApplicationShortcutItem(type: "timer", localizedTitle: ""))) // a shortcut while a panel is open
        try await until("location.hash === '#timer' && !document.querySelector('#dlg').open")
    }

    func testFilesOutsideTheWebFolderAreRefused() {
        let files = WebFiles()
        XCTAssertNotNil(files.file(for: URL(string: "rubik://app/voice/vi.mp3?v=10")!))
        XCTAssertTrue(files.file(for: URL(string: "rubik://app/privacy.html#zh")!).map { FileManager.default.fileExists(atPath: $0.path) } ?? false)
        XCTAssertNil(files.file(for: URL(string: "rubik://app/../Info.plist")!))
        XCTAssertNil(files.file(for: URL(string: "rubik://app/%2e%2e/Info.plist")!))
    }
}

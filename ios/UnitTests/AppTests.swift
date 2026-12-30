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

    /// Two fingers on a trackpad: the page gets them as a wheel turn with the Control key.
    func testTrackpadMakesTheCubeLargerAndSmaller() async throws {
        try await js("location.hash = 'free'")
        try await until("document.querySelector('#f-size') && !__t.anim")
        let middle = try await js("const b = document.querySelector('.cv').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
        let at = try XCTUnwrap(middle as? [Double])
        func pinch(_ scales: [CGFloat]) async throws -> Int {
            for (i, scale) in scales.enumerated() { _ = try await web.evaluateJavaScript(WebViewController.script(scale: scale, at: CGPoint(x: at[0], y: at[1]), began: i == 0)) }
            return try await js("return parseInt(document.querySelector('#f-size').textContent)") as? Int ?? 0
        }
        let large = try await pinch((0...50).map { 1 + CGFloat($0) / 100 }) // slowly: every step is smaller than what the page holds at 100 %
        XCTAssertEqual(large, 150, accuracy: 1)
        let small = try await pinch((0...50).map { 1 - CGFloat($0) / 100 })
        XCTAssertEqual(small, 75, accuracy: 1)
        let least = try await pinch([1, 0.5, 0.1])
        XCTAssertEqual(least, 60)
        let same = try await pinch([1, 1 / 0.6])
        XCTAssertEqual(same, 100)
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
        for _ in 0..<50 where UIApplication.shared.isIdleTimerDisabled { try await Task.sleep(for: .milliseconds(100)) } // the page tells it after it has loaded
        let hash = try await js("return location.hash") as? String ?? "?"
        XCTAssertFalse(UIApplication.shared.isIdleTimerDisabled, "the screen stays on although no guide is open: \(hash)")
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

    /// The screen is black while a solve is timed: the clock and the battery must be white then, and dark on every other page.
    func testStatusBarTurnsWhiteOnTheDarkTimer() async throws {
        let tap = "for (const t of ['pointerdown', 'pointerup']) document.querySelector('#tm-pad').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1 }))"
        try await js("location.hash = 'timer'")
        try await until("document.querySelector('#tm-pad')")
        XCTAssertEqual(controller.preferredStatusBarStyle, .darkContent)
        try await js("if (document.querySelector('#tm-look').getAttribute('aria-checked') === 'true') document.querySelector('#tm-look').click(); \(tap)")
        try await until("document.body.classList.contains('timing')")
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(controller.preferredStatusBarStyle, .lightContent)
        try await js("location.hash = 'home'")
        try await until("!document.body.classList.contains('timing')")
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertEqual(controller.preferredStatusBarStyle, .darkContent)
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

    /// WebKit can keep an old height after the screen has turned, until something forces a new layout.
    /// So after every turn: measure, force a new layout, measure again. Nothing may move.
    func testTurningKeepsTheLayout() async throws {
        let pad = UIDevice.current.userInterfaceIdiom == .pad, full = controller.view.bounds.size
        func shape(sideways: Bool) async throws {
            guard pad else { return try await turn(sideways ? .landscapeRight : .portrait) }
            web.autoresizingMask = [] // an iPad does not turn when asked from here, so its page gets the other shape
            web.frame = CGRect(origin: .zero, size: sideways == (full.width > full.height) ? full : CGSize(width: full.height, height: full.width))
            try await Task.sleep(for: .milliseconds(500))
        }
        addTeardownBlock { @MainActor [self] in
            if !pad { try await self.turn(.portrait) }
            web.frame = controller.view.bounds
            web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            try await js("localStorage.clear()")
        }
        let places: [(name: String, hash: String, press: String?, ready: String)] = [
            ("intro", "intro", nil, "document.querySelector('.card')"),
            ("practice", "practice", nil, "document.querySelector('.lesson')"),
            ("home", "home", nil, "document.querySelector('#m-scr')"),
            ("free", "free", nil, "document.querySelector('#f-help')"),
            ("timer", "timer", nil, "document.querySelector('#tm-pad')"),
            ("timer, several players", "timer", "[data-k='1']", "document.querySelector('[data-k=\"1\"][aria-pressed=true]')"),
            ("photo", "photo", nil, "document.querySelector('#n-up')"),
            ("solve", "home", "#m-scr", "document.querySelector('#b-go') && __t.G.tl"),
            ("Settings", "home", "#t-col", "document.querySelector('#dlg').open"),
            ("Learn the turns", "intro", "#i-turns", "document.querySelector('#dlg').open"),
        ]
        for (language, index) in [("en", 1), ("es", 3)] {
            for place in places {
                try await shape(sideways: false)
                try await js("localStorage.clear(); localStorage.setItem('rubik-kids-lang', i); localStorage.setItem('rubik-kids-sound', 'false')", ["i": index])
                try await reload()
                try await js("""
                const still = document.createElement('style'); still.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}'; document.head.append(still);
                await new Promise(ok => { // no photos of another test
                  const q = indexedDB.open('rubik-self-study', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos'); q.onerror = q.onblocked = ok;
                  q.onsuccess = () => { const w = q.result.transaction('photos', 'readwrite'); w.objectStore('photos').clear(); w.oncomplete = w.onabort = () => { q.result.close(); ok(); }; };
                });
                location.hash = hash; await document.fonts.ready;
                """, ["hash": place.hash])
                if let press = place.press {
                    try await until("document.querySelector(\"\(press)\")")
                    try await js("document.querySelector(press).click()", ["press": press])
                }
                try await until(place.ready)
                for sideways in [true, false] {
                    try await shape(sideways: sideways)
                    let moved = try await js("""
                    const dlg = document.querySelector('#dlg'), root = dlg.open ? dlg : document.querySelector('#app'), keys = ['top', 'left', 'width', 'height'];
                    dlg.scrollTop = 0; scrollTo(0, 0);
                    const all = [...root.querySelectorAll('button,.lesson,.card,.pan,.tm-card,.stats,h1,p')], rects = () => all.map(e => { const r = e.getBoundingClientRect(); return keys.map(k => Math.round(r[k])); });
                    const before = rects(), old = root.style.display;
                    root.style.display = 'none'; root.offsetHeight; root.style.display = old; root.offsetHeight;
                    dlg.scrollTop = 0; scrollTo(0, 0);
                    const after = rects(), seen = before.filter(r => r[2] && r[3]).length;
                    const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(c => '.' + c).join('') + ' "' + e.textContent.trim().replace(/\\s+/g, ' ').slice(0, 30) + '"';
                    return [String(seen), ...all.flatMap((e, i) => { const d = keys.flatMap((k, n) => Math.abs(before[i][n] - after[i][n]) > 1 ? [`${k} ${before[i][n]} -> ${after[i][n]}`] : []); return d.length ? [name(e) + ': ' + d.join(', ')] : []; })];
                    """) as? [String] ?? []
                    let at = "\(language) | \(place.name) | turned \(sideways ? "sideways" : "upright")"
                    print("LAYOUT \(at): \(moved.first ?? "no") elements, \(max(0, moved.count - 1)) moved")
                    XCTAssertGreaterThan(Int(moved.first ?? "") ?? 0, 2, "\(at): nothing to measure")
                    for m in moved.dropFirst() { XCTFail("\(at) | \(m)") }
                }
            }
        }
    }
}

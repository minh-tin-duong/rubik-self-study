import XCTest

/// Turns the real device, as a hand does, while something is going on: a lesson just solved with its confetti, the panel after it, a guide in the middle, Free play, the Timer, Settings.
/// After every turn the page must fill its window exactly, and nothing may be lost.
final class TurnUITests: XCTestCase {
    private struct Page: Decodable { let w, h, view: Double, cv: [Double]?, place: [Double]?, box: [Double]?, body, app: [Double], at: Int, hidden: [String] }
    private var app: XCUIApplication!

    override func setUp() { continueAfterFailure = true }
    override func tearDown() { XCUIDevice.shared.orientation = .portrait }

    private static let tell = """
    (() => {
      const q = s => document.querySelector(s), w = ms => new Promise(r => setTimeout(r, ms)), rect = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
      const until = async f => { while (!f()) await w(50); };
      const seek = i => { const s = q('#b-scrub'); s.value = i; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); };
      let ready = false;
      (async () => {
        await until(() => self.__t && q('#top button')); await document.fonts.ready;
        if (SCENE === 'lesson' || SCENE === 'panel') {
          await until(() => __t.G?.tl && !__t.G.mixing && !__t.anim); await w(400);
          if (SCENE === 'lesson') q('#dlg').showModal = () => {}; // the panel would cover the lesson that is looked at here
          seek(__t.G.tl.length - 1); await w(300); if (!__t.G.arrow) q('#b-go').click(); await w(200); q('#b-go').click();
          if (SCENE === 'panel') await until(() => q('#dlg').open); else { await w(900); setInterval(async () => { seek(__t.G.tl.length - 1); await w(250); if (!__t.G.arrow) q('#b-go').click(); await w(100); q('#b-go').click(); }, 3000); } // the last turn again and again, so there is confetti in every picture
        }
        if (SCENE === 'guide') { await until(() => __t.G?.tl?.length && !__t.G.mixing && !__t.anim); await w(400); seek(__t.G.tl.length >> 1); await w(300); }
        if (SCENE === 'free') { await until(() => __t.G?.K && q('#f-help')); }
        if (SCENE === 'timer') await until(() => q('#tm-pad'));
        if (SCENE === 'settings') { await until(() => q('.card canvas')); await w(500); q('#i-cube').click(); await until(() => q('#dlg').open); }
        await w(500); ready = true;
      })();
      setInterval(() => {
        if (!ready) return;
        const c = q('.play .cv canvas'), d = q('#dlg'), W = innerWidth, H = innerHeight;
        const out = [...(d.open ? d : document.body).querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && getComputedStyle(b).visibility !== 'hidden' && (r.left < -1 || r.right > W + 1 || (!d.open && q('.play') && r.bottom > H + 1)); }).map(b => b.id || b.className || b.textContent.trim().slice(0, 20));
        webkit.messageHandlers.native.postMessage({ do: 'probe', text: JSON.stringify({ w: W, h: H, view: visualViewport.width * visualViewport.scale, cv: c && [c.width, c.height, __t.view?.w ?? 0, __t.view?.h ?? 0], place: c && rect(c.parentElement), box: d.open ? rect(d) : null, body: rect(document.body), app: rect(q('#app')), at: __t.G?.i ?? -1, hidden: out }) });
      }, 200);
    })();
    """

    private func page() -> Page? {
        let label = app.otherElements["probe"].exists ? app.otherElements["probe"] : app.staticTexts["probe"]
        return label.exists ? try? JSONDecoder().decode(Page.self, from: Data(label.label.utf8)) : nil
    }

    private func picture(_ name: String) {
        guard app.state == .runningForeground else { return XCTFail("\(name): the app was not in front") }
        let screen = XCUIScreen.main.screenshot()
        guard app.state == .runningForeground else { return XCTFail("\(name): the app did not stay in front") }
        let shot = XCTAttachment(screenshot: screen)
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func turn(_ scene: String, _ place: String) {
        XCUIDevice.shared.orientation = .portrait
        app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh-Hans"]
        app.launchEnvironment["RUBIK_FRESH"] = "1"
        app.launchEnvironment["RUBIK_OPEN"] = place
        app.launchEnvironment["RUBIK_PLAYER"] = "const SCENE = '\(scene)';" + Self.tell
        app.launch()
        XCTAssertTrue(app.webViews.buttons.firstMatch.waitForExistence(timeout: 30))
        let end = Date().addingTimeInterval(40)
        while page() == nil, Date() < end { Thread.sleep(forTimeInterval: 0.2) }
        guard let first = page() else { return XCTFail("\(scene): the page did not get ready") }
        picture("turn-\(scene)-0-start")
        var sides: [(String, UIDeviceOrientation)] = [("left", .landscapeLeft), ("upright", .portrait), ("right", .landscapeRight), ("left again", .landscapeLeft)]
        if UIDevice.current.userInterfaceIdiom == .pad { sides += [("upside down", .portraitUpsideDown), ("right again", .landscapeRight)] }
        sides.append(("back", .portrait))
        for (i, side) in sides.enumerated() {
            XCUIDevice.shared.orientation = side.1
            Thread.sleep(forTimeInterval: 0.7)
            picture("turn-\(scene)-\(i + 1)-\(side.0)-at-once")
            Thread.sleep(forTimeInterval: 1.5)
            check("\(scene) | \(side.0)", wide: side.1.isLandscape, first)
            picture("turn-\(scene)-\(i + 1)-\(side.0)")
        }
    }

    private func check(_ at: String, wide: Bool, _ first: Page) {
        let window = app.windows.firstMatch.frame, web = app.webViews.firstMatch.frame
        guard let p = page() else { return XCTFail("\(at): no answer") }
        print("TURN \(at): window \(window.size) web \(web) page \(p.w) x \(p.h) canvas \(p.cv ?? []) in \(p.place ?? []) panel \(p.box ?? []) step \(p.at)")
        XCTAssertEqual(window.width > window.height, wide, "\(at): the screen did not turn")
        XCTAssertEqual(web, window, "\(at): the web view does not fill its window")
        XCTAssertEqual(p.w, window.width, accuracy: 1, "\(at): width of the page")
        XCTAssertEqual(p.h, window.height, accuracy: 1, "\(at): height of the page")
        XCTAssertEqual(p.view, p.w, accuracy: 1, "\(at): the page is zoomed or shifted")
        XCTAssertEqual(p.body[2], p.w, accuracy: 1, "\(at): the page does not reach from edge to edge")
        if !at.hasPrefix("lesson") { XCTAssertEqual(p.at, first.at, "\(at): the place in the lesson was lost") }
        XCTAssertEqual(p.box == nil, first.box == nil, "\(at): the panel opened or closed")
        XCTAssertEqual(p.hidden, [], "\(at): buttons outside the screen")
        if let c = p.cv, let r = p.place {
            XCTAssertEqual(c[2], r[2], accuracy: 1, "\(at): the drawing has the wrong width")
            XCTAssertEqual(c[3], r[3], accuracy: 1, "\(at): the drawing has the wrong height")
            XCTAssertEqual(c[0] / c[1], r[2] / r[3], accuracy: 0.02, "\(at): the drawing is stretched")
        }
        if let b = p.box {
            XCTAssertEqual(b[0] + b[2] / 2, p.w / 2, accuracy: 2, "\(at): the panel is not in the middle")
            XCTAssertTrue(b[1] >= 0 && b[1] + b[3] <= p.h + 1, "\(at): the panel leaves the screen \(b)")
        }
    }

    func testTurningAfterALesson() { turn("lesson", "turns") }
    func testTurningWithThePanel() { turn("panel", "turns") }
    func testTurningInAGuide() { turn("guide", "solve") }
    func testTurningInFreePlay() { turn("free", "free") }
    func testTurningWithSettingsOverTheIntroduction() { turn("settings", "intro") }
    func testTurningInTheTimer() { turn("timer", "timer") }
}

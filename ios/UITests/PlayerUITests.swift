import XCTest

/// Plays with real touches, from the first tap to "Solved!": the 3x3 guide with the Turn button, and a full mix of every size turned home by finger.
/// Takes about 20 minutes, so it runs only when asked: ios/test.sh with PLAY=1.
final class PlayerUITests: XCTestCase {
    private struct Probe: Decodable { let step: Int, open: Bool, id: String, at: Int, turns: Int, errors: Int, busy: Bool; let left: Int?, missed: Int?, x: Double?, y: Double?, u: Double?, v: Double? }
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["PLAY"] == "1")
        continueAfterFailure = false
        // a real device cannot read the files of the Mac, so there the script comes with the test run
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../UnitTests/Screens/player.js").standardized
        let player = try ProcessInfo.processInfo.environment["PLAYER_JS"] ?? String(contentsOf: file, encoding: .utf8)
        app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en"]
        app.launchEnvironment["RUBIK_FRESH"] = "1"
        app.launchEnvironment["RUBIK_OPEN"] = "home"
        app.launchEnvironment["RUBIK_PLAYER"] = player + "\nPLAYER.finger(text => webkit.messageHandlers.native.postMessage({ do: 'probe', text }));"
        app.launch()
        XCTAssertTrue(app.webViews.buttons.firstMatch.waitForExistence(timeout: 30))
    }

    /// "Back" is the button under the cube, not the arrow at the top left ("Back to Solve").
    private func button(_ text: String) -> XCUIElement {
        let kinds = [XCUIElement.ElementType.button, .switch].map { NSNumber(value: $0.rawValue) } // iOS calls a button that can be on or off a switch
        return app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH[c] %@ AND NOT label BEGINSWITH[c] %@ AND elementType IN %@", text, "Back to ", kinds)).firstMatch
    }
    private func press(_ text: String) { let it = button(text); XCTAssertTrue(it.waitForExistence(timeout: 20), text); it.tap() }

    /// What the page says now; waits until `ready` holds.
    @discardableResult
    private func probe(_ seconds: TimeInterval = 40, _ ready: (Probe) -> Bool) throws -> Probe {
        let label = app.otherElements["probe"].exists ? app.otherElements["probe"] : app.staticTexts["probe"], end = Date().addingTimeInterval(seconds)
        var last = ""
        repeat {
            last = label.label
            if let p = try? JSONDecoder().decode(Probe.self, from: Data(last.utf8)), ready(p) { return p }
            Thread.sleep(forTimeInterval: 0.05)
        } while Date() < end
        XCTFail("the page did not get ready, last: \(last)")
        throw XCTSkip()
    }

    private func picture(_ name: String) {
        Thread.sleep(forTimeInterval: 1.5)
        #if !targetEnvironment(simulator)
        guard app.state == .runningForeground else { return XCTFail("\(name): the app was not in front") } // never a picture of another app
        #endif
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func free(_ size: Int) throws {
        press("\(size)x\(size)")
        press("Free play")
        press("Hard")
        let page = app.webViews.firstMatch.coordinate(withNormalizedOffset: .zero)
        var step = 0, drags = 0, again = 0
        var last: Probe?
        while drags < 400 {
            // A touch can get lost on a busy Mac: when nothing at all has changed after 8 seconds, pull the same square again, like a person would.
            let end = Date().addingTimeInterval(8)
            let p = try probe { $0.open || (!$0.busy && $0.x != nil && ($0.step > step || ($0.step == step && last != nil && Date() > end))) }
            if p.step == step, !p.open { again += 1 }
            last = p
            if p.open { break }
            step = p.step; drags += 1
            if drags == 12 { picture("player-finger-\(size)-middle") }
            let from = page.withOffset(CGVector(dx: p.x!, dy: p.y!)), to = page.withOffset(CGVector(dx: p.x! + p.u!, dy: p.y! + p.v!))
            from.press(forDuration: 0.02, thenDragTo: to, withVelocity: .fast, thenHoldForDuration: 0)
            if drags % 30 == 0 { press("Back"); Thread.sleep(forTimeInterval: 0.6); press("Forward"); Thread.sleep(forTimeInterval: 0.6) }
        }
        let end = try probe { $0.open }
        print("PLAYER finger \(size)x\(size): \(drags) drags, \(end.missed ?? -1) missed, \(again) pulled again")
        XCTAssertEqual(end.errors, 0)
        XCTAssertLessThanOrEqual(again, 2, "too many drags did nothing")
        XCTAssertLessThanOrEqual(end.missed ?? 99, 2, "too many drags turned something else")
        picture("player-finger-\(size)-solved")
    }

    func testFree3() throws { try free(3) }
    func testFree4() throws { try free(4) }
    func testFree5() throws { try free(5) }
    func testFree6() throws { try free(6) }

    func testGuide3() throws {
        press("Learn step by step")
        let start = try probe { $0.id == "solve" && !$0.busy && $0.turns > 0 }
        let turn = button("Turn").coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        var p = start, taps = 0
        while !p.open, p.at < p.turns, taps < start.turns + 40 { // after the last turn the button says "New cube"
            turn.tap(); taps += 1
            if taps == 20 { press("Back"); picture("player-guide-3-middle") }
            p = try probe { !$0.busy }
        }
        let end = try probe(10) { $0.open }
        print("PLAYER guide 3x3: \(start.turns) turns, \(taps) taps")
        XCTAssertEqual(end.errors, 0)
        picture("player-guide-3-solved")
    }
}

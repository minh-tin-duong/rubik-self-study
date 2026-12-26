import XCTest

/// Opens every main screen like a person would and keeps a picture of each. The pictures also serve the App Store page.
final class ScreenTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() { continueAfterFailure = true }

    private func open(_ place: String? = nil, language: String = "en", first: Bool = false) {
        app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", language]
        app.launchEnvironment["RUBIK_FRESH"] = first ? "first" : "1" // as on a new device: the app follows its language
        if let place { app.launchEnvironment["RUBIK_OPEN"] = place }
        app.launch()
        XCTAssertTrue(app.webViews.buttons.firstMatch.waitForExistence(timeout: 30))
    }

    private func button(_ text: String) -> XCUIElement {
        let kinds = [XCUIElement.ElementType.button, .switch].map { NSNumber(value: $0.rawValue) } // iOS calls a button that can be on or off a switch
        return app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH[c] %@ AND elementType IN %@", text, kinds)).firstMatch
    }

    /// The page may still be drawing when the Mac is busy, so wait for the button like a person would.
    private func press(_ text: String) {
        let it = button(text)
        XCTAssertTrue(it.waitForExistence(timeout: 20), text)
        it.tap()
    }

    private func picture(_ name: String, after seconds: TimeInterval = 1.2) {
        Thread.sleep(forTimeInterval: seconds)
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func walk(_ language: String) throws {
        let wanted = ProcessInfo.processInfo.environment["LANGS"] ?? ""
        try XCTSkipUnless(wanted.isEmpty || wanted.split(separator: ",").contains(language.prefix(2)))
        let places: [(place: String?, seconds: TimeInterval)] = [(nil, 1.2), ("solve", 2), ("solve5", 8), ("free", 1.2), ("photo", 1.2), ("practice", 1.2), ("colors", 1.2), ("timer", 1.2)]
        // The page follows the language of the device: seen on the button of the first question and on the first screen.
        let (use, learn) = ["en": ("Use this cube", "Learn step by step"), "vi": ("Dùng khối này", "Học giải từng bước"), "zh": ("就用这个", "一步一步学"), "es": ("Usar este cubo", "Aprende paso a paso")][String(language.prefix(2))]!
        open(language: language, first: true)
        XCTAssertTrue(button(use).waitForExistence(timeout: 10), "the first start is not in \(language)")
        picture("\(language)-0-first-start")
        for (i, p) in places.enumerated() {
            open(p.place, language: language)
            if p.place == nil { XCTAssertTrue(button(learn).waitForExistence(timeout: 10), "the app is not in \(language)") }
            picture("\(language)-\(i + 1)-\(p.place ?? "home")", after: p.seconds)
        }
    }

    func testEveryScreenInEnglish() throws { try walk("en") }
    func testEveryScreenInVietnamese() throws { try walk("vi") }
    func testEveryScreenInChinese() throws { try walk("zh-Hans") }
    func testEveryScreenInSpanish() throws { try walk("es") }

    func testSideways() {
        XCUIDevice.shared.orientation = .landscapeLeft
        let places: [String?] = [nil, "solve", "free", "photo", "practice", "timer"]
        for (i, place) in places.enumerated() { open(place); picture("side-\(i + 1)-\(place ?? "home")", after: 2) }
        XCUIDevice.shared.orientation = .portrait
    }

    /// A real tap through: the guide, three turns, back home, continue where it was.
    func testGuideByTouch() {
        open()
        press("Learn step by step")
        let next = app.webViews.buttons["Turn"]
        XCTAssertTrue(next.waitForExistence(timeout: 10))
        for _ in 0..<3 where next.isEnabled { next.tap(); Thread.sleep(forTimeInterval: 2.5) }
        picture("touch-1-after-turns")
        press("Home")
        XCTAssertTrue(button("Continue").waitForExistence(timeout: 10))
        picture("touch-2-home-continue")
    }

    /// Holds the icon on the Home Screen and picks a shortcut: once to start the app, once while it is already open.
    func testShortcutsOfTheIcon() throws {
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        func choose(_ title: String) throws {
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 1.5)
            let icon = home.icons["Rubik Self Study"].firstMatch
            for i in 0..<9 where !icon.isHittable { i < 4 ? home.swipeLeft() : home.swipeRight(); Thread.sleep(forTimeInterval: 1) }
            try XCTSkipUnless(icon.isHittable, "the icon is on another page of the Home Screen")
            icon.press(forDuration: 1.5)
            let item = home.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
            XCTAssertTrue(item.waitForExistence(timeout: 5), title)
            picture("icon-shortcuts-\(title)", after: 0.8)
            item.tap()
        }
        open()
        app.terminate()
        app.launchEnvironment = [:]
        try choose("Free play")
        XCTAssertTrue(app.webViews.staticTexts["Play 3x3"].waitForExistence(timeout: 20))
        picture("icon-1-free-play")
        try choose("Solve your own cube")
        XCTAssertTrue(button("Upload photos").waitForExistence(timeout: 20))
        picture("icon-2-photos")
        try choose("Timer")
        XCTAssertTrue(button("Real cube").waitForExistence(timeout: 20))
        picture("icon-3-timer")
    }

    /// Times a solve like a player: hold, let go, touch to stop. The time must still be there after a restart.
    func testTimerByTouch() {
        open("timer")
        let pad = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "0.00")).firstMatch
        XCTAssertTrue(pad.waitForExistence(timeout: 10))
        pad.press(forDuration: 1)
        picture("timer-1-running", after: 3)
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() // the clock fills the screen while it runs
        XCTAssertTrue(button("+2").waitForExistence(timeout: 5), "the clock did not stop")
        picture("timer-2-stopped", after: 1)
        app.terminate()
        app.launchEnvironment = ["RUBIK_OPEN": "timer"]
        app.launch()
        XCTAssertTrue(button("Real cube").waitForExistence(timeout: 30))
        XCTAssertTrue(button("All times").exists, "the time is gone")
        picture("timer-3-after-restart")
    }

    /// The system sheet for choosing or taking photos opens from the page.
    func testUploadOpensThePhotoSheet() {
        open("photo")
        press("Upload photos")
        picture("touch-3-upload-sheet", after: 3)
    }

    /// The simulator has no camera: the app must say so in words, not hang.
    func testCameraButton() {
        addUIInterruptionMonitor(withDescription: "camera") { alert in alert.buttons.element(boundBy: 1).tap(); return true }
        open("photo")
        press("Take photos")
        picture("touch-4-camera", after: 3)
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
        picture("touch-5-camera-after", after: 2)
    }
}

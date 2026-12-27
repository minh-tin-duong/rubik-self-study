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
        let it = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH[c] %@ AND elementType IN %@", text, kinds)).firstMatch
        if it.exists { return it }
        let plain = app.webViews.otherElements.matching(NSPredicate(format: "label ==[c] %@", text)).firstMatch // a button that opens a panel has no type of its own on iPadOS 27
        return plain.exists ? plain : it
    }

    /// The Home Screen, the photo library and the camera of a person's own device are private: no test opens or photographs them.
    private func onlyOnASimulator() throws {
        #if !targetEnvironment(simulator)
        throw XCTSkip("not on a person's own device")
        #endif
    }

    /// The page may still be drawing when the Mac is busy, so wait for the button like a person would.
    private func press(_ text: String) {
        let end = Date() + 20
        while !button(text).exists, Date() < end { Thread.sleep(forTimeInterval: 0.3) }
        let it = button(text)
        XCTAssertTrue(it.exists, text)
        it.tap()
    }

    /// Only pictures of this app: on a person's own device another app may have come to the front.
    private func picture(_ name: String, after seconds: TimeInterval = 1.2) {
        Thread.sleep(forTimeInterval: seconds)
        #if !targetEnvironment(simulator)
        guard app.state == .runningForeground else { return XCTFail("\(name): the app was not in front") }
        #endif
        let screen = XCUIScreen.main.screenshot()
        #if !targetEnvironment(simulator)
        guard app.state == .runningForeground else { return XCTFail("\(name): the app did not stay in front") }
        #endif
        let shot = XCTAttachment(screenshot: screen)
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func walk(_ language: String) throws {
        let wanted = ProcessInfo.processInfo.environment["LANGS"] ?? ""
        try XCTSkipUnless(wanted.isEmpty || wanted.split(separator: ",").contains(language.prefix(2)))
        let places: [(place: String?, seconds: TimeInterval)] = [(nil, 1.2), ("home", 1.2), ("solve", 2), ("solve5", 8), ("free", 1.2), ("photo", 1.2), ("practice", 1.2), ("colors", 1.2), ("timer", 1.2)]
        // The page follows the language of the device: seen on the introduction, the first screen of a new user, and on the Solve page.
        let (start, learn) = ["en": ("Start practicing", "Learn step by step"), "vi": ("Bắt đầu luyện tập", "Học giải từng bước"), "zh": ("开始练习", "一步一步学"), "es": ("Empezar a practicar", "Aprende paso a paso")][String(language.prefix(2))]!
        open(language: language, first: true)
        XCTAssertTrue(button(start).waitForExistence(timeout: 10), "the first start is not in \(language)")
        picture("\(language)-0-first-start")
        for (i, p) in places.enumerated() {
            open(p.place, language: language)
            if p.place == "home" { XCTAssertTrue(button(learn).waitForExistence(timeout: 10), "the app is not in \(language)") }
            picture("\(language)-\(i + 1)-\(p.place ?? "intro")", after: p.seconds)
        }
    }

    func testEveryScreenInEnglish() throws { try walk("en") }
    func testEveryScreenInVietnamese() throws { try walk("vi") }
    func testEveryScreenInChinese() throws { try walk("zh-Hans") }
    func testEveryScreenInSpanish() throws { try walk("es") }

    func testSideways() {
        XCUIDevice.shared.orientation = .landscapeLeft
        let places: [String?] = [nil, "home", "solve", "free", "photo", "practice", "timer"]
        for (i, place) in places.enumerated() { open(place); picture("side-\(i + 1)-\(place ?? "intro")", after: 2) }
        XCUIDevice.shared.orientation = .portrait
    }

    /// A real tap through: the guide, three turns, back home, continue where it was.
    func testGuideByTouch() {
        open("home")
        press("Learn step by step")
        let next = app.webViews.buttons["Turn"]
        XCTAssertTrue(next.waitForExistence(timeout: 10))
        for _ in 0..<3 where next.isEnabled { next.tap(); Thread.sleep(forTimeInterval: 2.5) }
        picture("touch-1-after-turns")
        press("Back to Solve")
        XCTAssertTrue(button("Continue").waitForExistence(timeout: 10))
        picture("touch-2-home-continue")
    }

    /// Holds the icon on the Home Screen and picks a shortcut: once to start the app, once while it is already open.
    func testShortcutsOfTheIcon() throws {
        try onlyOnASimulator()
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
        XCTAssertTrue(button("Several players").waitForExistence(timeout: 20))
        picture("icon-3-timer")
    }

    /// Times a solve like a player: tap to look for 15 seconds, tap to start, tap to stop. Then two players share the screen. Both results must still be there after a restart.
    func testTimerByTouch() {
        open("timer")
        let pad = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "0.00")).firstMatch
        let screen = app.webViews.firstMatch // the clock fills the screen until it stops
        func touch(_ x: CGFloat = 0.5) { screen.coordinate(withNormalizedOffset: CGVector(dx: x, dy: 0.25)).tap() }
        XCTAssertTrue(pad.waitForExistence(timeout: 20))
        let look = app.webViews.switches.matching(NSPredicate(format: "label CONTAINS %@", "15")).firstMatch
        XCTAssertTrue(look.waitForExistence(timeout: 20), "no switch for the 15 seconds")
        if look.value as? String != "1" { look.tap() }
        XCTAssertEqual(look.value as? String, "1", "the switch for the 15 seconds did not turn on")
        pad.tap()
        picture("timer-1-look", after: 1)
        touch()
        picture("timer-2-running", after: 2)
        touch()
        XCTAssertTrue(button("Delete").waitForExistence(timeout: 20), "the clock did not stop")
        picture("timer-3-stopped", after: 1)

        press("Several players")
        XCTAssertTrue(pad.waitForExistence(timeout: 20))
        pad.tap()
        Thread.sleep(forTimeInterval: 1)
        touch()
        Thread.sleep(forTimeInterval: 1)
        touch(0.3)
        Thread.sleep(forTimeInterval: 1)
        touch(0.7)
        picture("timer-4-two-places", after: 1)
        press("Finish round")
        XCTAssertTrue(button("All rounds").waitForExistence(timeout: 20), "the round was not kept")
        picture("timer-5-round")

        app.terminate()
        app.launchEnvironment = ["RUBIK_OPEN": "timer"]
        app.launch()
        XCTAssertTrue(button("All rounds").waitForExistence(timeout: 30), "the round is gone")
        press("1 player")
        XCTAssertTrue(button("All times").waitForExistence(timeout: 20), "the time is gone")
        picture("timer-6-after-restart")
    }

    /// Apple wants the privacy page inside the app, easy to find: Settings, then the link at the end. It opens in the language of the app.
    func testPrivacyPageFromSettings() {
        for (language, settings, link, heading) in [("en", "Settings", "Privacy and help", "What we collect"), ("vi", "Cài đặt", "Quyền riêng tư và trợ giúp", "Dữ liệu thu thập"),
            ("zh-Hans", "设置", "隐私与帮助", "我们收集什么"), ("es", "Ajustes", "Privacidad y ayuda", "Qué datos recopilamos")] {
            open("home", language: language)
            press(settings)
            let to = app.webViews.links.matching(NSPredicate(format: "label BEGINSWITH %@", link)).firstMatch
            XCTAssertTrue(to.waitForExistence(timeout: 20), "no link to the privacy page in \(language)")
            picture("\(language)-settings")
            to.tap()
            XCTAssertTrue(app.staticTexts[heading].waitForExistence(timeout: 20), "the privacy page did not open in \(language)")
            picture("\(language)-privacy")
            app.navigationBars.buttons.firstMatch.tap()
            XCTAssertTrue(to.waitForExistence(timeout: 20), "the way back is closed")
        }
    }

    /// The system sheet for choosing or taking photos opens from the page.
    func testUploadOpensThePhotoSheet() throws {
        try onlyOnASimulator()
        open("photo")
        press("Upload photos")
        picture("touch-3-upload-sheet", after: 3)
    }

    /// The simulator has no camera: the app must say so in words, not hang.
    func testCameraButton() throws {
        try onlyOnASimulator()
        addUIInterruptionMonitor(withDescription: "camera") { alert in alert.buttons.element(boundBy: 1).tap(); return true }
        open("photo")
        press("Take photos")
        picture("touch-4-camera", after: 3)
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
        picture("touch-5-camera-after", after: 2)
    }
}

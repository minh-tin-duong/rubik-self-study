import XCTest

/// Opens every main screen like a person would and keeps a picture of each. The pictures also serve the App Store page.
final class ScreenTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() { continueAfterFailure = true }

    private func open(_ place: String? = nil, language: String = "en") {
        app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", language]
        app.launchEnvironment["RUBIK_FRESH"] = "1" // as on a new device: the app follows its language
        if let place { app.launchEnvironment["RUBIK_OPEN"] = place }
        app.launch()
        XCTAssertTrue(app.webViews.buttons.firstMatch.waitForExistence(timeout: 30))
    }

    private func button(_ text: String) -> XCUIElement {
        app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] %@", text)).firstMatch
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
        let places: [(place: String?, seconds: TimeInterval)] = [(nil, 1.2), ("solve", 2), ("solve5", 8), ("free", 1.2), ("photo", 1.2), ("kids", 1.2), ("colors", 1.2)]
        for (i, p) in places.enumerated() {
            open(p.place, language: language)
            picture("\(language)-\(i + 1)-\(p.place ?? "home")", after: p.seconds)
        }
    }

    func testEveryScreenInEnglish() throws { try walk("en") }
    func testEveryScreenInVietnamese() throws { try walk("vi") }
    func testEveryScreenInChinese() throws { try walk("zh-Hans") }
    func testEveryScreenInSpanish() throws { try walk("es") }

    func testSideways() {
        XCUIDevice.shared.orientation = .landscapeLeft
        let places: [String?] = [nil, "solve", "free", "photo", "kids"]
        for (i, place) in places.enumerated() { open(place); picture("side-\(i + 1)-\(place ?? "home")", after: 2) }
        XCUIDevice.shared.orientation = .portrait
    }

    /// A real tap through: random cube, three turns, back home, continue where it was.
    func testGuideByTouch() {
        open()
        let start = button("Random cube").exists ? button("Random cube") : button("Continue")
        start.tap()
        let next = app.webViews.buttons["Turn"]
        XCTAssertTrue(next.waitForExistence(timeout: 10))
        for _ in 0..<3 where next.isEnabled { next.tap(); Thread.sleep(forTimeInterval: 2.5) }
        picture("touch-1-after-turns")
        button("Home").tap()
        XCTAssertTrue(button("Continue").waitForExistence(timeout: 10))
        picture("touch-2-home-continue")
    }

    /// The system sheet for choosing or taking photos opens from the page.
    func testUploadOpensThePhotoSheet() {
        open("photo")
        button("Upload photos").tap()
        picture("touch-3-upload-sheet", after: 3)
    }

    /// The simulator has no camera: the app must say so in words, not hang.
    func testCameraButton() {
        addUIInterruptionMonitor(withDescription: "camera") { alert in alert.buttons.element(boundBy: 1).tap(); return true }
        open("photo")
        button("Take photos").tap()
        picture("touch-4-camera", after: 3)
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
        picture("touch-5-camera-after", after: 2)
    }
}

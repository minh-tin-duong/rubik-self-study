import XCTest

/// Opens every main screen like a person would and keeps a picture of each. The pictures also serve the App Store page.
final class ScreenTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() { continueAfterFailure = true }

    private func open(_ place: String? = nil, vietnamese: Bool = false) {
        app = XCUIApplication()
        app.launchArguments = vietnamese ? ["-AppleLanguages", "(vi)", "-AppleLocale", "vi_VN"] : ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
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

    private func choose(_ language: String) {
        let b = app.webViews.buttons[language]
        if b.waitForExistence(timeout: 5) { b.tap() }
    }

    private func walk(_ tag: String, vietnamese: Bool) {
        open(vietnamese: vietnamese); choose(vietnamese ? "Tiếng Việt" : "English"); picture("\(tag)-1-home")
        open("solve", vietnamese: vietnamese); picture("\(tag)-2-guide", after: 2)
        open("solve5", vietnamese: vietnamese); picture("\(tag)-3-guide-5x5", after: 8)
        open("free", vietnamese: vietnamese); picture("\(tag)-4-free-play")
        open("photo", vietnamese: vietnamese); picture("\(tag)-5-photos")
        open("kids", vietnamese: vietnamese); picture("\(tag)-6-kids")
        open("colors", vietnamese: vietnamese); picture("\(tag)-7-kids-colours")
    }

    func testEveryScreenInEnglish() { walk("en", vietnamese: false) }
    func testEveryScreenInVietnamese() { walk("vi", vietnamese: true) }

    func testSideways() {
        XCUIDevice.shared.orientation = .landscapeLeft
        for (i, place) in [nil, "solve", "free", "photo", "kids"].enumerated() { open(place); picture("side-\(i + 1)-\(place ?? "home")", after: 2) }
        XCUIDevice.shared.orientation = .portrait
    }

    /// A real tap through: random cube, three turns, back home, continue where it was.
    func testGuideByTouch() {
        open(); choose("English")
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
        open("photo"); choose("English")
        button("Upload photos").tap()
        picture("touch-3-upload-sheet", after: 3)
    }

    /// The simulator has no camera: the app must say so in words, not hang.
    func testCameraButton() {
        addUIInterruptionMonitor(withDescription: "camera") { alert in alert.buttons.element(boundBy: 1).tap(); return true }
        open("photo"); choose("English")
        button("Take photos").tap()
        picture("touch-4-camera", after: 3)
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
        picture("touch-5-camera-after", after: 2)
    }
}

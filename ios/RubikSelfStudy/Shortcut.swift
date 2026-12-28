import UIKit

/// The shortcuts shown when the icon on the Home Screen is held. Info.plist lists them; each opens one place of the app.
@MainActor
enum Shortcut {
    static let chosen = Notification.Name("shortcut chosen")
    static let places = ["solve", "photo", "free", "timer"]
    private static var waiting: String?

    @discardableResult
    static func choose(_ item: UIApplicationShortcutItem?) -> Bool {
        guard let item, places.contains(item.type) else { return false }
        waiting = item.type
        NotificationCenter.default.post(name: chosen, object: nil)
        return true
    }

    /// The place to open, once: at the start of the app, or right away when it is already running.
    static func take() -> String? {
        defer { waiting = nil }
        return waiting
    }
}

/// SwiftUI makes the window; iOS tells only a scene delegate about a shortcut.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        Shortcut.choose(options.shortcutItem) // the app is started by a shortcut
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: NSObject, UIWindowSceneDelegate {
    /// iOS does not ask the app delegate again for a scene that it kept from the last time.
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        Shortcut.choose(options.shortcutItem)
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        completionHandler(Shortcut.choose(item))
    }
}

/// macOS opens the window of an iPad app small. Here it opens as large as the screen; after that the person sizes it as they like.
@MainActor
enum MacWindow {
    private static var done = false

    /// Once for every start, and only when the window is on the screen: before that, macOS gives it the shape of an iPad.
    static func fillScreen(_ scene: UIWindowScene?) {
        guard !done, ProcessInfo.processInfo.isiOSAppOnMac, let scene else { return }
        done = true
        guard !scene.isFullScreen else { return }
        scene.requestGeometryUpdate(.Mac(systemFrame: scene.screen.bounds)) { _ in } // in points of the Mac's screen; the menu bar and the Dock stay free
    }
}

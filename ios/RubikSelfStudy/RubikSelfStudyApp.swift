import SwiftUI

@main
struct RubikSelfStudyApp: App {
    var body: some Scene {
        WindowGroup {
            CubeScreen().ignoresSafeArea().persistentSystemOverlays(.automatic)
        }
    }
}

private struct CubeScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebViewController { WebViewController() }
    func updateUIViewController(_ controller: WebViewController, context: Context) {}
}

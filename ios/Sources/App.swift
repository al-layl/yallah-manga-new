import UIKit

@main
final class App: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { true }
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let one = UISceneConfiguration(name: nil, sessionRole: session.role)
        one.delegateClass = Scene.self
        return one
    }
}

final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene, let web = Bundle.main.url(forResource: "web", withExtension: nil) else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = Screen(web: web)
        window.makeKeyAndVisible()
        self.window = window
    }
    func scene(_ scene: UIScene, openURLContexts links: Set<UIOpenURLContext>) {
        for link in links { (window?.rootViewController as? Screen)?.cameBack(link.url) }
    }
}

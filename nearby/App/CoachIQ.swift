import SwiftUI
import WebKit
import MultipeerConnectivity

@main
struct CoachIQNearby: App {
    var body: some Scene {
        WindowGroup { Court().ignoresSafeArea(.keyboard)
            .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
            .onDisappear { UIApplication.shared.isIdleTimerDisabled = false } }
    }
}

// The web view has one read-only bundled page. No remote pages or Firebase
// credentials share its bridge. Files live in the app sandbox, not Safari.
struct Court: UIViewRepresentable {
    func makeCoordinator() -> Controller { Controller() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let controller = context.coordinator
        config.userContentController.addScriptMessageHandler(controller, contentWorld: .page, name: "court")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = controller
        controller.web = view
        controller.start()
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: Controller) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "court", contentWorld: .page)
        coordinator.stop()
    }
}

final class Controller: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    weak var web: WKWebView?
    var link: Nearby?
    private let page = Bundle.main.url(forResource: "Court", withExtension: "html")!
    private let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    private var saveFile: URL { directory.appendingPathComponent("station.json") }
    func start() { web?.loadFileURL(page, allowingReadAccessTo: page) }
    func stop() { link?.stop(); link = nil }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { stop(); start() }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.standardizedFileURL == page.standardizedFileURL && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }
    func event(_ type: String, _ value: String = "") {
        web?.callAsyncJavaScript("window.receive(type, value)", arguments: ["type":type, "value":value],
                                 in: nil, in: .page, completionHandler: nil)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
              let body = message.body as? [String:String], let op = body["op"] else { reply(nil,"Invalid request"); return }
        let value = body["value"] ?? ""
        do {
            switch op {
            case "load":
                if FileManager.default.fileExists(atPath: saveFile.path) {
                    reply(try String(contentsOf: saveFile, encoding: .utf8), nil); return
                }
            case "save":
                guard value.utf8.count <= 4000000 else { reply(nil,"Save too large"); return }
                var folder = directory
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                var flags = URLResourceValues()
                flags.isExcludedFromBackup = true
                try folder.setResourceValues(flags)
                try Data(value.utf8).write(to: saveFile, options: [.atomic, .completeFileProtection])
            case "host","join":
                stop()
                let nearby = Nearby(host: op == "host", code: value)
                link = nearby
                nearby.notify = { [weak self, weak nearby] type, text in
                    guard let self = self, self.link === nearby else { return }
                    self.event(type,text)
                }
                nearby.begin()
                reply(nearby.code,nil); return
            case "approve": link?.approve(value)
            case "reject": link?.disconnect()
            case "stop": stop()
            case "send": try link?.send(value)
            case "export":
                let file = FileManager.default.temporaryDirectory.appendingPathComponent("CoachIQ-Nearby.json")
                try Data(value.utf8).write(to: file, options: [.atomic,.completeFileProtection])
                guard let view = web, let vc = view.window?.rootViewController else { reply(nil,"Unavailable"); return }
                let share = UIActivityViewController(activityItems:[file], applicationActivities:nil)
                share.popoverPresentationController?.sourceView = view
                share.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
                vc.present(share, animated:true)
            default: reply(nil,"Unknown action"); return
            }
            reply("",nil)
        } catch { reply(nil,"Device operation failed") }
    }
}

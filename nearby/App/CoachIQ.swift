import SwiftUI
import WebKit
import MultipeerConnectivity

@main
struct CoachIQ: App {
    @StateObject private var controller = Controller()
    var body: some Scene {
        WindowGroup {
            VStack(spacing: 0) {
                HStack {
                    Text("CoachSense").bold().italic().lineLimit(1).minimumScaleFactor(0.75)
                    Spacer()
                    Button("Program") { controller.onCourt = false; controller.retrySchool() }
                        .disabled(!controller.onCourt)
                    Button("Game Day") { controller.onCourt = true }
                        .disabled(controller.onCourt)
                }.frame(minHeight: 52).padding(.horizontal).buttonStyle(.bordered)
                if controller.failed && !controller.onCourt {
                    Text("School offline. Open Game Day to keep scoring.").padding()
                    Button("Try again") { controller.retrySchool() }
                }
                ZStack {
                    Program(controller: controller).opacity(controller.onCourt ? 0 : 1)
                        .allowsHitTesting(!controller.onCourt).accessibilityHidden(controller.onCourt)
                    Court(controller: controller).opacity(controller.onCourt ? 1 : 0)
                        .allowsHitTesting(controller.onCourt).accessibilityHidden(!controller.onCourt)
                }
            }.onAppear { UIApplication.shared.isIdleTimerDisabled = true }
             .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
        }
    }
}

struct Program: UIViewRepresentable {
    let controller: Controller
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(controller, contentWorld: .page, name: "program")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = controller
        view.uiDelegate = controller
        controller.school = view
        controller.loadSchool()
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

// Keep the bundled scoring page alive during an outage. Only this local
// page can use the radio, write the device save or open the share sheet.
struct Court: UIViewRepresentable {
    let controller: Controller
    func makeCoordinator() -> Controller { controller }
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

final class Controller: NSObject, ObservableObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    @Published var onCourt = false
    @Published var failed = false
    weak var school: WKWebView?
    private let home = URL(string:"https://coachiq-production-33346.web.app/")!
    private func trusted(_ url: URL?) -> Bool {
        url?.scheme == "https" && url?.host == home.host && (url?.port ?? 443) == 443
    }
    func loadSchool() { school?.load(URLRequest(url: home)) }
    func retrySchool() { if failed && school?.isLoading == false { loadSchool() } }
    private func lostSchool() {

        failed = true
        DispatchQueue.main.asyncAfter(deadline: .now()+15) { [weak self] in self?.retrySchool() }
    }
    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if view === school && (error as NSError).code != NSURLErrorCancelled { lostSchool() }
    }
    func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if view === school && (error as NSError).code != NSURLErrorCancelled { lostSchool() }
    }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        if view === school { failed = false }
    }
    weak var web: WKWebView?
    var link: Nearby?
    private let page = Bundle.main.url(forResource: "Court", withExtension: "html")!
    private let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    private var saveFile: URL { directory.appendingPathComponent("station.json") }
    func start() {
        web?.loadFileURL(page, allowingReadAccessTo: page)
        if let data = try? Data(contentsOf: saveFile), !data.isEmpty {
            DispatchQueue.main.async { self.onCourt = true }
        }
    }
    func stop() { link?.stop(); link = nil }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === school { loadSchool() } else { stop(); start() }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if webView === school {
            // Embedded GameDay uses a local frame. Only the school origin
            // can navigate the main window or use the program bridge.
            decisionHandler(action.targetFrame?.isMainFrame == false || trusted(action.request.url) ? .allow : .cancel)
            return
        }
        decisionHandler(action.request.url?.standardizedFileURL == page.standardizedFileURL && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }
    func event(_ type: String, _ value: String = "") {
        web?.callAsyncJavaScript("window.receive(type, value)", arguments: ["type":type, "value":value],
                                 in: nil, in: .page, completionHandler: nil)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?, String?) -> Void) {
        if message.name == "program" {
            guard message.webView === school, message.frameInfo.isMainFrame,
                  trusted(message.frameInfo.request.url), trusted(school?.url),
                  let input = message.body as? [String:String], let command = input["op"] else {
                reply(nil,"School origin required"); return
            }
            switch command {
            case "start":
                guard let value = input["value"], value.utf8.count < 32000 else { reply(nil,"Check the roster"); return }
                onCourt = true
                event("schedule",value)
            case "court": onCourt = true
            case "pull":
                if let data = try? Data(contentsOf: saveFile),
                   let station = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
                   station["role"] as? String == "lead",
                   let binding = station["binding"] as? [String:Any],
                   let uid = input["uid"], let program = input["program"],
                   binding["uid"] as? String == uid, binding["program"] as? String == program,
                   let game = station["game"] as? [String:Any], let rev = game["rev"] as? Int,
                   station["published"] as? Int != rev {
                    reply(String(decoding: data, as: UTF8.self),nil); return
                }
            case "receipt","notice":
                if let data = try? JSONSerialization.data(withJSONObject: input) {
                    event(command,String(decoding:data,as:UTF8.self))
                }
            default: reply(nil,"Unknown school action"); return
            }
            reply("",nil); return
        }
        guard message.webView === web, message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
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
            case "sync":
                school?.evaluateJavaScript("window.dispatchEvent(new Event('coachSync'))", completionHandler:nil)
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

// WKWebView does not present JavaScript confirmations by itself. Keep
// the school's existing destructive-action and unsaved-work prompts.
extension Controller: WKUIDelegate {
    private func presentDialog(_ view: WKWebView, _ message: String, confirm: Bool,
                               answer: @escaping (Bool) -> Void) {
        guard !onCourt, let root = view.window?.rootViewController, root.presentedViewController == nil else {
            answer(false); return
        }
        let dialog = UIAlertController(title:"CoachSense",message:message,preferredStyle:.alert)
        if confirm { dialog.addAction(UIAlertAction(title:"Cancel",style:.cancel) { _ in answer(false) }) }
        dialog.addAction(UIAlertAction(title:"OK",style:.default) { _ in answer(true) })
        root.present(dialog,animated:true)
    }
    func webView(_ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        presentDialog(view,message,confirm:true,answer:completionHandler)
    }
    func webView(_ view: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        presentDialog(view,message,confirm:false) { _ in completionHandler() }
    }
}

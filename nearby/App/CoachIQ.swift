import SwiftUI
import WebKit
import MultipeerConnectivity

@main
struct CoachIQ: App {
    @StateObject private var controller = Controller()
    @StateObject private var security = DeviceLock()
    @State private var confirmLock = false
    @State private var showSetup = false
    @StateObject private var pilot = StaffPilot()
    @Environment(\.scenePhase) private var phase
    @AppStorage("keepCourtAwake") private var awake = true
    var body: some Scene {
        WindowGroup {
            VStack(spacing: 0) {
                HStack(spacing: 12) {
                    ViewThatFits {
                        Text("CoachSense").font(.title3.bold().italic()).fixedSize()
                        Text("CS").bold().italic()
                    }.foregroundColor(.mint)
                    Spacer(minLength: 0)
                    Button { confirmLock = true } label: {
                        Image(systemName: security.enabled ? "lock.fill" : "lock.open")
                            .font(.title3).frame(width:44, height:44)
                    }.foregroundColor(.white).accessibilityLabel("App lock").accessibilityValue(security.enabled ? "On" : "Off")
                    .confirmationDialog("App lock", isPresented:$confirmLock, titleVisibility:.visible) {
                        if security.enabled {
                            Button("Lock now") { security.secure() }
                        }
                        Button(security.enabled ? "Turn off app lock" : "Turn on app lock") { security.verify(change:true) }
                    } message: {
                        Text(security.explanation)
                    }
                    Button { showSetup = true } label: {
                        ViewThatFits {
                            Label("Help", systemImage: "questionmark.circle").fixedSize()
                            Image(systemName: "questionmark.circle").font(.title2)
                        }.frame(minWidth: 44, minHeight: 44)
                    }.foregroundColor(.white).accessibilityLabel("Help, staff pilot and build number")
                     .sheet(isPresented: $showSetup) { BenchGuide(pilot: pilot) }
                    Menu {
                        Button("Program · Schedule & reports") { controller.selectWorkspace(0) }
                        Button("Basketball · GameDay") { controller.selectWorkspace(1) }
                        Button("Football · Live scoring") { controller.selectWorkspace(2) }
                    } label: {
                        Label(controller.workspace == 0 ? "Program" : controller.workspace == 1 ? "Basketball" : "Football", systemImage: "chevron.down.circle")
                            .font(.headline).padding(.horizontal, 12).frame(minHeight: 44)
                            .background(Color.white.opacity(0.12), in: Capsule())
                    }.foregroundColor(.white).accessibilityHint("Switch between your program and live scoring")
                    Button { controller.goHome() } label: {
                        ViewThatFits {
                            Label("Home", systemImage: "house.fill").fixedSize()
                            Image(systemName: "house.fill")
                        }.frame(minWidth: 44, minHeight: 44)
                    }.foregroundColor(.mint).accessibilityLabel("Home")
                    Button { awake.toggle() } label: {
                        ViewThatFits {
                            Label(awake ? "Stay awake" : "Auto-lock", systemImage: awake ? "sun.max.fill" : "moon.fill")
                                .fixedSize()
                            Image(systemName: awake ? "sun.max.fill" : "moon.fill")
                        }.frame(minWidth: 44, minHeight: 44)
                    }.foregroundColor(awake ? .mint : .white)
                     .accessibilityLabel("Keep screen awake")
                     .accessibilityValue(awake ? "On" : "Off")
                }.padding(.horizontal, 14).frame(minHeight: 54)
                 .background(Color(red: 0.035, green: 0.1, blue: 0.17))
                if controller.failed && !controller.onCourt {
                    VStack(spacing: 12) {
                        Label("School connection unavailable", systemImage: "wifi.slash").font(.headline)
                        Text("Choose Basketball or Football for local scoring. School games and uploads need a connection.")
                        HStack {
                            Button("Try again") { controller.retrySchool() }
                            Button("Basketball") { controller.selectWorkspace(1) }
                            Button("Football") { controller.selectWorkspace(2) }
                        }.buttonStyle(.bordered)
                    }.padding()
                }
                ZStack {
                    Program(controller: controller).opacity(controller.onCourt ? 0 : 1)
                        .allowsHitTesting(!controller.onCourt).accessibilityHidden(controller.onCourt)
                    Court(controller: controller).opacity(controller.onCourt ? 1 : 0)
                        .allowsHitTesting(controller.onCourt).accessibilityHidden(!controller.onCourt)
                }
            }
            .disabled(security.locked)
            .accessibilityHidden(security.locked)
            .overlay {
                if security.locked || (security.enabled && phase != .active) {
                    ZStack {
                        Color(red:0.035, green:0.1, blue:0.17).ignoresSafeArea()
                        VStack(spacing:24) {
                            Image(systemName:"lock.shield.fill").font(.system(size:60)).foregroundColor(.mint)
                            Text("CoachSense").font(.largeTitle.bold()).foregroundColor(.white)
                            Button("Unlock with " + security.method) { security.verify() }
                                .buttonStyle(.borderedProminent).controlSize(.large).disabled(security.busy)
                            Text(security.method == "iPad passcode" ? "Use this iPad’s passcode." : "Your iPad passcode also works.").foregroundColor(.white)
                        }
                    }
                }
            }
            .alert("App lock", isPresented:$security.showResult) {
                Button("OK", role:.cancel) {}
            } message: { Text(security.result) }
            .onAppear { UIApplication.shared.isIdleTimerDisabled = awake; controller.security = security }
             .onChange(of: security.locked) { locked in
                 if !locked { controller.wake() }
             }
             .onChange(of: awake) { UIApplication.shared.isIdleTimerDisabled = $0 }
             .onChange(of: controller.onCourt) { court in
                 if !court {
                    controller.retrySchool()
                    controller.school?.evaluateJavaScript("window.dispatchEvent(new Event('fieldStatus'))",completionHandler:nil)
                }
                 else { controller.event("wake") }
             }
             .onChange(of: phase) { state in
                 UIApplication.shared.isIdleTimerDisabled = state == .active && awake
                 if state == .background {
                     confirmLock = false
                     showSetup = false
                     security.secure()
                     if security.enabled {
                         controller.web?.window?.rootViewController?.dismiss(animated:false)
                     }
                 }
                 if state == .active && !security.locked { controller.wake() }
             }
             .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
        }
    }
}

struct Program: UIViewRepresentable {
    let controller: Controller
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.applicationNameForUserAgent = "CoachSenseGameDay/35H CoachSenseCourt/36F CoachSenseBoard/37 CoachSenseField/43"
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
    weak var security: DeviceLock?
    private let login = ProviderLogin()
    @Published var onCourt = UserDefaults.standard.bool(forKey:"openScoring")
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
    // Each scoring seat has its own encrypted pair and comparison number.
    // A disconnect or re-pair only retires that seat. Helpers use link.
    private var courts: [Int: Nearby] = [:]
    @Published private var football = UserDefaults.standard.bool(forKey: "footballWorkspace")
    var workspace: Int { onCourt ? (football ? 2 : 1) : 0 }
    func goHome() {
        guard security?.locked == false else { return }
        selectWorkspace(0)
        guard let school = school, trusted(school.url) else { return }
        school.evaluateJavaScript("""
        { const gameHome = document.querySelector('dialog.gd[open] button[data-g="home45"]')
        if (gameHome && !document.querySelector('dialog[open]:not(.gd)')) {
          gameHome.click()
        } else if (!document.querySelector('dialog[open]')) {
          document.querySelector('button[data-act="fb-tab"][data-id="Home"], button[data-act="nav"][data-id="Home"]')?.click()
        } }
        """, completionHandler:nil)
    }
    func selectWorkspace(_ value: Int) {
        UserDefaults.standard.set(value != 0, forKey:"openScoring")
        if value == 0 { onCourt = false; return }
        onCourt = true
        if football != (value == 2) {
            stop()
            football = value == 2
            UserDefaults.standard.set(football, forKey: "footballWorkspace")
            start()
        }
    }
    private var page: URL { Bundle.main.url(forResource: football ? "Football" : "Court", withExtension: "html")! }
    private let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    private var store: StationStore { StationStore(directory: football ? directory.appendingPathComponent("Football", isDirectory: true) : directory) }
    private var courtReady = false
    private var pendingStart: String?
    private var pendingField: String?
    func wake() {
        retrySchool()
        link?.resumeDiscovery()
        courts.values.forEach { $0.resumeDiscovery() }
        event("wake")
        school?.evaluateJavaScript("window.dispatchEvent(new Event('coachSync'))", completionHandler: nil)
    }
    func start() {
        courtReady = false
        web?.loadFileURL(page, allowingReadAccessTo: page)
        if UserDefaults.standard.object(forKey:"openScoring") == nil, let data = try? store.load(), !data.isEmpty {
            DispatchQueue.main.async { if UserDefaults.standard.object(forKey:"openScoring") == nil { self.onCourt = true } }
        }
    }
    func stop() {
        link?.stop(); link = nil
        courts.values.forEach { $0.stop() }
        courts.removeAll()
    }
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
            case "providers":
                reply(login.options,nil); return
            case "authenticate":
                guard let provider = input["provider"], let window = school?.window,
                      !onCourt, security?.locked == false, UIApplication.shared.applicationState == .active else {
                    reply(["error":"unavailable"],nil); return
                }
                login.begin(provider, window:window) { [weak self] result in
                    guard let self = self, self.trusted(self.school?.url), self.security?.locked == false else {
                        reply(["error":"cancelled"],nil); return
                    }
                    reply(result,nil)
                }
                return
            case "fieldStart":
                guard security?.locked == false, let value = input["value"], value.utf8.count < 700000 else {
                    reply(nil,"Unlock the iPad and check the team download."); return
                }
                selectWorkspace(2)
                if courtReady { event("fieldStart",value) }
                else { pendingField = value }
            case "fieldStatus":
                let field = StationStore(directory:directory.appendingPathComponent("Football",isDirectory:true))
                guard security?.locked == false, let data = try? field.load(),
                      let station = try? JSONSerialization.jsonObject(with:data) as? [String:Any],
                      station["role"] as? String == "lead",
                      let binding = station["binding"] as? [String:Any],
                      let uid = input["uid"], let program = input["program"],
                      binding["uid"] as? String == uid, binding["program"] as? String == program,
                      let fixture = binding["fixture"] as? String else { reply("",nil); return }
                reply(fixture,nil); return
            case "fieldResume":
                guard security?.locked == false else { reply(nil,"Unlock CoachSense."); return }
                selectWorkspace(2)
            case "fieldFinal":
                guard football, courtReady, security?.locked == false,
                      let data = try? store.load(),
                      let station = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
                      station["role"] as? String == "lead", station["published"] as? Bool != true,
                      let binding = station["binding"] as? [String:Any],
                      let uid = input["uid"], let program = input["program"],
                      binding["uid"] as? String == uid, binding["program"] as? String == program,
                      let book = station["book"] as? [String:Any], book["final"] as? Bool == true else {
                    reply("",nil); return
                }
                var result: [String:Any] = ["binding":binding,"book":book]
                result["calls"] = station["calls"]
                if let payload = try? JSONSerialization.data(withJSONObject:result) {
                    reply(String(decoding:payload,as:UTF8.self),nil); return
                }
            case "fieldReceipt","fieldNotice":
                if football, courtReady, let data = try? JSONSerialization.data(withJSONObject:input) {
                    event(command,String(decoding:data,as:UTF8.self))
                }
            case "start":
                guard let value = input["value"], value.utf8.count < 700000 else { reply(nil,"Check the roster"); return }
                selectWorkspace(1)
                if courtReady { event("schedule",value) }
                else { pendingStart = value }
            case "court": selectWorkspace(1)
            case "photos":
                if !football, courtReady, let value = input["value"], value.utf8.count < 700000 {
                    event("photos",value)
                }
            case "activeRoster":
                if !football, courtReady, let data = try? store.load(),
                   let station = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
                   station["role"] as? String == "lead",
                   let binding = station["binding"] as? [String:Any],
                   let uid = input["uid"], let program = input["program"],
                   binding["uid"] as? String == uid, binding["program"] as? String == program,
                   let fixture = binding["fixture"] as? String,
                   let game = station["game"] as? [String:Any], game["final"] as? Bool == false,
                   let id = game["id"] as? String, let team = game["team"] as? String {
                    let info = ["uid":uid, "program":program, "fixture":fixture, "game":id, "team":team]
                    if let json = try? JSONSerialization.data(withJSONObject:info) {
                        reply(String(decoding:json,as:UTF8.self),nil); return
                    }
                }
            case "pull":
                if !football, courtReady, let data = try? store.load(),
                   let station = try? JSONSerialization.jsonObject(with: data) as? [String:Any],
                   station["role"] as? String == "lead",
                   let binding = station["binding"] as? [String:Any],
                   let uid = input["uid"], let program = input["program"],
                   binding["uid"] as? String == uid, binding["program"] as? String == program,
                   let game = station["game"] as? [String:Any], let rev = game["rev"] as? Int,
                   station["published"] as? Int != rev {
                    // Publish the active scorebook only. Paused games and
                    // portrait images are never needed by the publisher.
                    var current = station
                    current.removeValue(forKey:"paused")
                    current.removeValue(forKey:"names")
                    current.removeValue(forKey:"scout")
                    var roster = binding
                    for key in ["faces","ids","logos","brief","finals","layout"] { roster.removeValue(forKey:key) }
                    if let plan = binding["brief"] as? [String:Any], binding["coaching"] as? Bool == true {
                        roster["objectives"] = plan["goals"]
                    }
                    current["binding"] = roster
                    if let copy = try? JSONSerialization.data(withJSONObject:current) {
                        reply(String(decoding:copy,as:UTF8.self),nil); return
                    }
                }
            case "receipt","notice":
                if let data = try? JSONSerialization.data(withJSONObject: input) {
                    event(command,String(decoding:data,as:UTF8.self))
                }
            default: reply(nil,"Unknown school action"); return
            }
            reply("",nil); return
        }
        guard message.webView === web, message.frameInfo.isMainFrame, message.frameInfo.request.url?.standardizedFileURL == page.standardizedFileURL,
              let body = message.body as? [String:String], let op = body["op"] else { reply(nil,"Invalid request"); return }
        let value = body["value"] ?? ""
        do {
            if let raw = body["seat"] {
                guard let seat = Int(raw), (2...8).contains(seat) else { reply(nil,"Invalid iPad"); return }
                switch op {
                case "host":
                    courts.removeValue(forKey: seat)?.stop()
                    let occupied = Set(courts.values.map { String($0.code.prefix(3)) })
                    let room = Nearby(host: true, code: "", football: football, occupied: occupied)
                    courts[seat] = room
                    room.notify = { [weak self, weak room] type, text in
                        guard let self = self, let room = room, self.courts[seat] === room else { return }
                        self.event(String(seat) + "." + type, text)
                    }
                    room.begin()
                    reply(room.code,nil); return
                case "stop": courts.removeValue(forKey:seat)?.stop()
                case "approve": courts[seat]?.approve(value)
                case "reject": courts[seat]?.disconnect()
                case "discover": courts[seat]?.resumeDiscovery()
                case "reconnect": reply(courts[seat]?.reconnect() == true ? "retrying" : "",nil); return
                case "send":
                    guard let room = courts[seat] else { reply(nil,"Disconnected"); return }
                    try room.send(value)
                default: reply(nil,"Invalid iPad command"); return
                }
                reply("",nil); return
            }
            switch op {
            case "ready":
                courtReady = true
                if football, let value = pendingField {
                    pendingField = nil
                    event("fieldStart",value)
                }
                if !football, let value = pendingStart {
                    pendingStart = nil
                    event("schedule", value)
                }
            case "load":
                if let data = try store.load() {
                    reply(String(decoding: data, as: UTF8.self), nil); return
                }
            case "recovery":
                reply(try store.recovery(),nil); return
            case "save":
                if try store.write(Data(value.utf8)) == false { reply("single",nil); return }
            case "fieldHome":
                guard football, security?.locked == false else { reply(nil,"Unlock the app first."); return }
                selectWorkspace(0)
            case "scheduleHome":
                guard !football, security?.locked == false else { reply(nil,"Unlock the app first."); return }
                selectWorkspace(0)
                if let school = school, trusted(school.url) {
                    school.evaluateJavaScript("""
                    if (!document.querySelector('dialog[open]')) {
                      document.querySelector('button[data-act="nav"][data-id="Game Day"]')?.click()
                    }
                    """, completionHandler:nil)
                }
            case "season":
                guard !football, let school = school, trusted(school.url), security?.locked == false,
                      let args = try? JSONSerialization.jsonObject(with: Data(value.utf8)) as? [String:String],
                      let program = args["program"], let team = args["team"] else {
                    reply(nil,"Open Program and sign in to this school first."); return
                }
                school.callAsyncJavaScript("return !window.dispatchEvent(new CustomEvent('courtSeason',{detail:{program,team},cancelable:true}))",
                    arguments: ["program":program,"team":team], in: nil, in: .page) { [weak self] result in
                    if case .success(let opened) = result, opened as? Bool == true {
                        self?.selectWorkspace(0)
                        reply("",nil)
                    } else { reply(nil,"Connect to the internet and open this team in Program first.") }
                }
                return
            case "rosterCheck":
                if !football { school?.evaluateJavaScript("window.dispatchEvent(new Event('courtRoster'))",completionHandler:nil) }
            case "sync":
                school?.evaluateJavaScript("window.dispatchEvent(new Event('coachSync'))", completionHandler:nil)
            case "host","join":
                stop()
                let nearby = Nearby(host: op == "host", code: value, football: football)
                link = nearby
                nearby.notify = { [weak self, weak nearby] type, text in
                    guard let self = self, self.link === nearby else { return }
                    self.event(type,text)
                }
                nearby.begin()
                reply(nearby.code,nil); return
            case "approve": link?.approve(value)
            case "discover": link?.resumeDiscovery()
            case "reconnect":
                reply(link?.reconnect() == true ? "retrying" : "",nil); return
            case "reject": link?.disconnect()
            case "stop": stop()
            case "send":
                guard let link = link else { reply(nil,"Disconnected"); return }
                try link.send(value)
            case "export", "report":
                guard op != "report" || !football else { reply(nil,"Unavailable"); return }
                let filename = op == "report" ? "CoachSense-Game.pdf" : (football ? "CoachSense-Football.json" : "CoachIQ-Nearby.json")
                let file = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
                var contents = Data(value.utf8)
                if op == "report" {
                    contents = try JSONDecoder().decode(CourtReport.self, from:contents).pdf()
                }
                try contents.write(to: file, options: [.atomic,.completeFileProtection])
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

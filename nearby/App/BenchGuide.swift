import SwiftUI

struct BenchGuide: View {
    @ObservedObject var pilot: StaffPilot
    @Environment(\.dismiss) private var dismiss
    private var release: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "—"
        let build = info?["CFBundleVersion"] as? String ?? "—"
        return "CoachSense \(version) · Build \(build)"
    }

    var body: some View {
        NavigationStack {
            List {
                Section("First time here?") {
                    Text("Home returns to your program. Use the menu at the top to return to the same sport. Switching sports pauses nearby connections.")
                    NavigationLink("Staff pilot · Try a game together") {
                        PilotSheet(pilot: pilot, release: release, close: { dismiss() })
                    }
                }
                Section("Check the iPads") {
                    Label(release, systemImage: "ipad")
                    Text("Match this build on every device. Update through TestFlight between games, after saving and syncing.")
                    Text("Turn on Wi-Fi and Bluetooth. Allow Local Network access on each iPad. Nearby scoring works without a router, internet or hotspot.")
                    Button("Open CoachSense in Settings") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                }
                Section("Football") {
                    Text("School game? Open Program → Football → Schedule → Start on iPad as head coach while online. Resume in Football. Lock the final and reconnect with the same program open. Wait for Final saved to school before clearing.")
                    Text("On the lead, tap Add iPads. On each helper, open Football → Assistant iPad. Enter its own code. Check the comparison numbers. Use Staff to assign offense, defense and special teams. Unassigned iPads can follow Coach. After a restart, pair using the original iPad number.")
                    Text("Drag Run or Catch onto the final yard line. Check the numbers above your finger. Release to save, or drag outside to cancel. You can also tap the spot and then Run or Catch. Add players from Track or Drives. Tap Game check and compare with the official book.")
                    Text("Only the lead continues when separated. Reconnect and check pending plays before finishing. Export the final from Devices. Local football stays separate from your school schedule.")
                }
                Section("Basketball lead") {
                    Text("Basketball → Start or resume game opens the school schedule. For a saved game, tap My games. Use Upload opponent roster before tip or find it in Game options. Tap a player card to credit a rebound.")
                    Text("For a school game, sign in online. Open Program → Basketball → Game Day and choose how many iPads will score. In a live game, tap Add iPads. Set the count and check assignments. Give each helper their own code. Wait for Saved to school before going offline.")
                    Text("Tap the menu at the top to switch workspaces. For a practice run choose Basketball → Host local game. Local games stay on the iPad.")
                    Text("Tap Make or Miss, tap the court, then tap a jersey. If another iPad maps shots, choose the point value instead. Shot chart shows both teams. Coach opens your game plan and report.")
                }
                Section("Manager iPad") {
                    Text("Stay signed out of the school. Open Basketball → Join game. Type the nine digits for your iPad number. Compare the second number on both screens before the lead approves.")
                }
                Section("If the connection drops") {
                    Text("Keep both apps open. The same pair retries automatically. Never enter waiting plays again. After a restart, get a new code from the lead.")
                    Text("Basketball · Open Sync details. Compare the score and waiting plays. If needed, tap Pair again on both.")
                    Text("Football · Tap Devices. Only the lead keeps scoring. Compare Drives before dismissing a waiting play.")
                    Text("Switching sports pauses the link. Reopen the sport on both iPads and pair again.")
                }
                Section("Basketball final") {
                    Text("Check the log against the book. Every helper taps Ready for final. Lead saves the final. Export your copies. For school games verify Final saved to school and check History before clearing any device.")
                }
            }.navigationTitle("CoachSense help")
             .navigationBarTitleDisplayMode(.inline)
             .toolbar { ToolbarItem(placement: .confirmationAction) {
                Button("Done") { dismiss() }
             }}
        }
    }
}

// Only checklist choices live in memory. The share sheet receives fixed task
// labels and ratings, never names, game records, pairing codes or notes.
final class StaffPilot: ObservableObject {
    @Published var sport = "Football"
    @Published var results: [String: String] = [:]
    var tasks: [String] {
        let football = sport == "Football"
        return [
            football ? "Create a local game with two fictional teams." : "Host a local game with two fictional teams.",
            football ? "Pair a helper. Assign defense to that iPad." : "Pair a helper. Assign rebounds to that iPad.",
            football ? "Start at your 25. Run for 4, then complete a pass for 6. Check for first down at your 35." : "Record a miss, an offensive rebound and a made two. Verify 2 points and 1 rebound.",
            football ? "Record an incomplete pass. Undo it and check the down." : "Undo the basket. Record it again and check the score.",
            "Return Home and reopen the same game. Compare the log on both screens.",
            "Check the score together, finish the test game and find the export."
        ]
    }
    func key(_ task: String) -> String { sport + " / " + task }
    func summary(_ release: String) -> String {
        ([release + " · " + sport + " staff pilot"] + tasks.map { task in
            task + " — " + (results[key(task)] ?? "Untested")
        }).joined(separator: "\n")
    }
}

private struct PilotSheet: View {
    @ObservedObject var pilot: StaffPilot
    let release: String
    let close: () -> Void
    @State private var reset = false
    var body: some View {
        let tasks = pilot.tasks
        let count = tasks.filter { pilot.results[pilot.key($0)] != nil }.count
        List {
            Section {
                Picker("Sport", selection: $pilot.sport) {
                    Text("Basketball").tag("Basketball")
                    Text("Football").tag("Football")
                }.pickerStyle(.segmented)
                Text("Use two free iPads. Keep real games saved. Use Local games only. Have a new coach try each task without hints.")
                Text("Close Help to try a task. Return here to rate it. Ratings stay until the app quits. Share a copy before closing the app.")
                ProgressView("\(count) of \(tasks.count) rated", value: Double(count), total: Double(tasks.count))
            }
            ForEach(tasks, id: \.self) { task in
                Section {
                    Text(task).font(.headline)
                    Picker("Result", selection: Binding(
                        get: { pilot.results[pilot.key(task)] ?? "Untested" },
                        set: { pilot.results[pilot.key(task)] = $0 == "Untested" ? nil : $0 }
                    )) {
                        ForEach(["Untested", "Easy", "Needed help", "Blocked"], id: \.self) { Text($0).tag($0) }
                    }.pickerStyle(.segmented)
                }
            }
            Section {
                Text("Review every task marked Blocked or Needed help before competition.")
                ShareLink(item: pilot.summary(release)) { Label("Share pilot results", systemImage: "square.and.arrow.up") }
                Button("Reset this sport’s ratings", role: .destructive) { reset = true }
                    .confirmationDialog("Clear this sport’s ratings?", isPresented: $reset) {
                        Button("Clear ratings", role: .destructive) {
                            for task in tasks { pilot.results.removeValue(forKey: pilot.key(task)) }
                        }
                    }
            }
        }.navigationTitle("Staff pilot")
         .toolbar { ToolbarItem(placement: .confirmationAction) {
            Button("Try tasks", action: close)
         }}
    }
}

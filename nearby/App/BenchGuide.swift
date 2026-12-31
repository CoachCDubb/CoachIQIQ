import SwiftUI

struct BenchGuide: View {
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
                Section("Check both iPads") {
                    Label(release, systemImage: "ipad")
                    Text("Match this build on both devices. Update through TestFlight between games, after saving and syncing.")
                    Text("Turn on Wi-Fi and Bluetooth. Allow Local Network access on both iPads. A router or hotspot is optional for nearby basketball scoring.")
                    Button("Open CoachSense in Settings") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                }
                Section("Lead iPad") {
                    Text("For a school game, sign in online. Open Program → Basketball → Game Day and choose Two iPads. Assign stats and show the join code. Wait for Saved to school before going offline.")
                    Text("For a practice run, open Game Day → Host local game. Local games stay on the iPad.")
                }
                Section("Manager iPad") {
                    Text("Stay signed out of the school. Open Game Day → Join game. Type the nine digits from the lead. Compare the second number on both screens before the lead approves.")
                }
                Section("If the connection drops") {
                    Text("Open Sync details. Waiting plays retry automatically. Never enter them twice. Use Pair again on both if needed. After a restart, use the lead’s new code.")
                    Text("Only nearby basketball scoring works without internet. Football and school uploads need a connection.")
                }
                Section("Before leaving") {
                    Text("Compare both logs with the book. Manager taps Ready for final. Lead saves the final. Export both copies. For school games verify Final saved to school and check History before clearing either device.")
                }
            }.navigationTitle("Two-iPad setup")
             .navigationBarTitleDisplayMode(.inline)
             .toolbar { ToolbarItem(placement: .confirmationAction) {
                Button("Done") { dismiss() }
             }}
        }
    }
}

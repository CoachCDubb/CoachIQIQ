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
                    Text("Turn on Wi-Fi and Bluetooth. Allow Local Network access on both iPads. Nearby scoring works without a router, internet or hotspot.")
                    Button("Open CoachSense in Settings") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                }
                Section("Local football") {
                    Text("Open Football on both iPads. Start a local game on the lead. Tap Devices, then Pair iPads, enter the code on the assistant and compare both numbers. Use Staff to assign offense, defense and special teams.")
                    Text("Only the lead continues when separated. Reconnect and check pending plays before finishing. Export the final from Devices. Local football stays separate from your school schedule.")
                }
                Section("Basketball lead") {
                    Text("For a school game, sign in online. Open Program → Basketball → Game Day and choose Two iPads. Assign stats and show the join code. Wait for Saved to school before going offline.")
                    Text("For a practice run, open Basketball → Host local game. Local games stay on the iPad.")
                }
                Section("Manager iPad") {
                    Text("Stay signed out of the school. Open Basketball → Join game. Type the nine digits from the lead. Compare the second number on both screens before the lead approves.")
                }
                Section("If the connection drops") {
                    Text("Keep both apps open. The same pair retries automatically. Never enter waiting plays again. After a restart, get a new code from the lead.")
                    Text("Basketball · Open Sync details. Compare the score and waiting plays. If needed, tap Pair again on both.")
                    Text("Football · Tap Devices. Only the lead keeps scoring. Compare Drives before dismissing a waiting play.")
                    Text("Switching sports pauses the link. Reopen the sport on both iPads and pair again.")
                }
                Section("Basketball final") {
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

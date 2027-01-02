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
                    Text("Start a local Football game on the lead. In Devices, pair each helper separately with its own code. Check the comparison numbers. Use Staff to assign offense, defense and special teams. Unassigned iPads can follow Coach. After a restart, pair using the original iPad number.")
                    Text("Only the lead continues when separated. Reconnect and check pending plays before finishing. Export the final from Devices. Local football stays separate from your school schedule.")
                }
                Section("Basketball lead") {
                    Text("Basketball → Start or resume game opens the school schedule. For a saved game, tap My games. Use Upload opponent roster before tip or find it in Game options. Tap a player card to credit a rebound.")
                    Text("For a school game, sign in online. Open Program → Basketball → Game Day and choose One iPad or 2–8 iPads. Set the count and check assignments. Give each helper their own code. Wait for Saved to school before going offline.")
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
            }.navigationTitle("GameDay setup")
             .navigationBarTitleDisplayMode(.inline)
             .toolbar { ToolbarItem(placement: .confirmationAction) {
                Button("Done") { dismiss() }
             }}
        }
    }
}

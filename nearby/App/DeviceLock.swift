import LocalAuthentication
import SwiftUI

// Lock the UI without signing out, closing a live game or stopping Nearby.
final class DeviceLock: ObservableObject {
    @Published private(set) var enabled = UserDefaults.standard.bool(forKey:"coachLock")
    @Published private(set) var locked = UserDefaults.standard.bool(forKey:"coachLock")
    @Published private(set) var busy = false
    @Published var showResult = false
    private(set) var result = ""
    private func report(_ text: String) {
        result = text
        showResult = true
    }
    var explanation: String {
        let state = enabled ? "On" : "Off"
        let how = method == "iPad passcode" ? method : method + " or the iPad passcode"
        return "\(state) · Unlock with \(how). Anyone with the passcode can open CoachSense."
    }
    private var current: LAContext?
    var method: String {
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error:nil) else { return "iPad passcode" }
        switch context.biometryType {
        case .faceID: return "Face ID"
        case .touchID: return "Touch ID"
        default: return "iPad passcode"
        }
    }
    func secure() {
        current?.invalidate()
        current = nil
        busy = false
        locked = enabled
    }
    func verify(change: Bool = false) {
        guard !busy else { return }
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error:nil) else {
            report("Set an iPad passcode in Settings to use app lock."); return
        }
        current = context
        busy = true
        let why = change ? "Change the CoachSense app lock" : "Unlock CoachSense on this iPad"
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason:why) { [weak self] success, _ in
            DispatchQueue.main.async {
                guard let self = self, self.current === context else { return }
                self.current = nil
                self.busy = false
                guard success else {
                    if change { self.report("No change. " + self.explanation) }
                    return
                }
                if change {
                    self.enabled.toggle()
                    UserDefaults.standard.set(self.enabled, forKey:"coachLock")
                    self.report(self.enabled ? self.explanation + " CoachSense locks when you leave the app." : "App lock is off. Sign out before sharing this iPad.")
                }
                self.locked = false
            }
        }
    }
}

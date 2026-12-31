import LocalAuthentication
import SwiftUI

// Lock the UI without signing out, closing a live game or stopping Nearby.
final class DeviceLock: ObservableObject {
    @Published private(set) var enabled = UserDefaults.standard.bool(forKey:"coachLock")
    @Published private(set) var locked = UserDefaults.standard.bool(forKey:"coachLock")
    @Published private(set) var busy = false
    @Published var failure = false
    private var current: LAContext?
    var method: String {
        let context = LAContext()
        _ = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error:nil)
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
            failure = true; return
        }
        current = context
        busy = true
        let why = change ? "Change the CoachSense app lock" : "Unlock CoachSense on this iPad"
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason:why) { [weak self] success, _ in
            DispatchQueue.main.async {
                guard let self = self, self.current === context else { return }
                self.current = nil
                self.busy = false
                guard success else { return }
                if change {
                    self.enabled.toggle()
                    UserDefaults.standard.set(self.enabled, forKey:"coachLock")
                }
                self.locked = false
            }
        }
    }
}

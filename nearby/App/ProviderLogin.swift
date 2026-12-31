import AuthenticationServices
import CryptoKit
import UIKit

// No passwords, web cookies or refresh tokens cross the bridge. Only the
// trusted Program frame can request a single Firebase sign-in credential.
final class ProviderLogin: NSObject, ASWebAuthenticationPresentationContextProviding,
                           ASAuthorizationControllerPresentationContextProviding, ASAuthorizationControllerDelegate {
    typealias Reply = ([String:String]) -> Void
    private var completion: Reply?
    private var browser: ASWebAuthenticationSession?
    private var apple: ASAuthorizationController?
    private var task: URLSessionDataTask?
    private var nonce = ""
    private var anchor: UIWindow?
    private let client = Bundle.main.object(forInfoDictionaryKey: "CoachGoogleClient") as? String
    private let appleEnabled = Bundle.main.object(forInfoDictionaryKey: "CoachApple") as? Bool == true
    var options: [String] {
        var list = [String]()
        if client != nil { list.append("google") }
        if appleEnabled { list.append("apple") }
        return list
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { anchor ?? UIWindow() }
    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { anchor ?? UIWindow() }

    func begin(_ provider: String, window: UIWindow, reply: @escaping Reply) {
        guard completion == nil, options.contains(provider) else { reply(["error":"unavailable"]); return }
        completion = reply
        anchor = window
        if provider == "apple" {
            nonce = Self.random()
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.email]
            request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
            let controller = ASAuthorizationController(authorizationRequests: [request])
            apple = controller
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        } else if let client = client {
            startGoogle(client)
        }
    }
    private static func random() -> String {
        UUID().uuidString + UUID().uuidString
    }
    private func finish(_ value: [String:String]) {
        let callback = completion
        completion = nil
        nonce = ""
        browser = nil
        apple = nil
        task = nil
        anchor = nil
        callback?(value)
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard controller === apple else { return }
        guard let cred = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = cred.identityToken, let token = String(data: data, encoding: .utf8) else {
            finish(["error":"failed"]); return
        }
        finish(["idToken":token, "rawNonce":nonce])
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard controller === apple else { return }
        finish(["error": (error as? ASAuthorizationError)?.code == .canceled ? "cancelled" : "failed"])
    }

    // Google installed-app authorization code flow with PKCE. The system
    // browser owns the account chooser, independent of the Program WKWebView.
    private func startGoogle(_ client: String) {
        let scheme = client.split(separator: ".").reversed().joined(separator: ".")
        let redirect = scheme + ":/oauthredirect"
        let state = Self.random(), verifier = Self.random()
        let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        var url = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        url.queryItems = [
            "client_id":client, "redirect_uri":redirect, "response_type":"code",
            "scope":"openid email profile", "prompt":"select_account", "state":state,
            "code_challenge":challenge, "code_challenge_method":"S256"
        ].map { URLQueryItem(name:$0.key, value:$0.value) }
        let session = ASWebAuthenticationSession(url:url.url!, callbackURLScheme:scheme) { [weak self] callback, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                guard let callback = callback, callback.scheme == scheme, callback.host == nil,
                      callback.path == "/oauthredirect",
                      let items = URLComponents(url:callback, resolvingAgainstBaseURL:false)?.queryItems,
                      items.filter({ $0.name == "state" }).count == 1,
                      items.first(where: { $0.name == "state" })?.value == state,
                      let code = items.first(where: { $0.name == "code" })?.value, !code.isEmpty else {
                    self.finish(["error": (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin ? "cancelled" : "failed"])
                    return
                }
                self.exchange(["client_id":client, "code":code, "redirect_uri":redirect,
                               "code_verifier":verifier, "grant_type":"authorization_code"])
            }
        }
        browser = session
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = true
        if !session.start() { finish(["error":"unavailable"]) }
    }
    private func exchange(_ fields: [String:String]) {
        var params = URLComponents()
        params.queryItems = fields.map { URLQueryItem(name:$0.key, value:$0.value) }
        var request = URLRequest(url:URL(string:"https://oauth2.googleapis.com/token")!, timeoutInterval:30)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField:"Content-Type")
        request.httpBody = params.percentEncodedQuery?.replacingOccurrences(of:"+", with:"%2B").data(using:.utf8)
        let session = URLSession(configuration:.ephemeral)
        task = session.dataTask(with:request) { [weak self] data, response, _ in
            DispatchQueue.main.async {
                guard (response as? HTTPURLResponse)?.statusCode == 200, let data = data,
                      let result = try? JSONSerialization.jsonObject(with:data) as? [String:Any],
                      let token = result["id_token"] as? String else {
                    self?.finish(["error":"failed"]); return
                }
                self?.finish(["idToken":token])
            }
        }
        task?.resume()
        session.finishTasksAndInvalidate()
    }
}

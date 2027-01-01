import Foundation
import MultipeerConnectivity

// One session per court. Only a random room prefix is advertised. A manager
// supplies the remaining digits inside the encrypted session. The host must
// check the manager's screen before releasing any game data.
final class Nearby: NSObject, MCSessionDelegate, MCNearbyServiceAdvertiserDelegate, MCNearbyServiceBrowserDelegate {
    private let service: String
    let host: Bool
    let code: String
    private let peer = MCPeerID(displayName: "Court-" + String(UUID().uuidString.prefix(8)))
    private lazy var session = MCSession(peer: peer, securityIdentity: nil, encryptionPreference: .required)
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var selected: MCPeerID?
    private var trusted: MCPeerID?
    private var challenge: String?
    private var round = 0
    private var attempts = 0
    private var active = false
    private var connected = false
    var notify: ((String,String)->Void)?
    init(host: Bool, code: String, football: Bool = false, occupied: Set<String> = []) {
        service = football ? "ciq-field" : "ciq-court"
        self.host = host
        var room = code
        if host {
            repeat { room = String(Int.random(in:100000000...999999999)) }
            while occupied.contains(String(room.prefix(3)))
        }
        self.code = room
        super.init()
    }
    func begin() {
        active = true
        session.delegate = self
        discover()
    }
    func resumeDiscovery() {
        guard active, selected == nil else { return }
        advertiser?.stopAdvertisingPeer()
        browser?.stopBrowsingForPeers()
        discover()
    }
    private func discover() {
        guard active && selected == nil else { return }
        if host {
            let a = MCNearbyServiceAdvertiser(peer:peer, discoveryInfo:["room":String(code.prefix(3))], serviceType:service)
            advertiser = a; a.delegate = self; a.startAdvertisingPeer()
        } else {
            let b = MCNearbyServiceBrowser(peer:peer, serviceType:service)
            browser = b; b.delegate = self; b.startBrowsingForPeers()
        }
    }
    // A silent session may never deliver .notConnected. Keep the approved
    // peer and room in memory, but retire the old transport and its callbacks.
    func reconnect() -> Bool {
        guard active, trusted != nil else { return false }
        if selected == nil { resumeDiscovery(); return true }
        guard connected else { return true } // handshake already in progress
        round += 1
        connected = false
        challenge = nil
        selected = nil
        session.delegate = nil
        session.disconnect()
        session = MCSession(peer: peer, securityIdentity: nil, encryptionPreference: .required)
        session.delegate = self
        resumeDiscovery()
        return true
    }
    func stop() {
        active = false
        advertiser?.stopAdvertisingPeer(); browser?.stopBrowsingForPeers()
        session.disconnect()
    }
    func disconnect() {
        connected = false; challenge = nil
        session.disconnect()
    }
    func approve(_ number: String) {
        guard host, let other = selected, challenge == number, !connected else { return }
        do {
            try transmit("allow:"+number, other)
            trusted = other; challenge = nil; connected = true
            notify?("connected","")
        } catch { disconnect() }
    }
    private func transmit(_ text: String, _ other: MCPeerID) throws {
        try session.send(Data(text.utf8), toPeers:[other], with:.reliable)
    }
    func send(_ text: String) throws {
        guard connected, let other = selected else { throw CocoaError(.fileWriteUnknown) }
        try transmit("game:"+text,other)
    }
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer other: MCPeerID,
                    withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            guard advertiser === self.advertiser, self.active, self.host, self.selected == nil, self.trusted == nil || self.trusted == other else {
                invitationHandler(false,nil); return
            }
            self.selected = other
            advertiser.stopAdvertisingPeer()
            invitationHandler(true,self.session)
        }
    }
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer other: MCPeerID, withDiscoveryInfo info: [String:String]?) {
        DispatchQueue.main.async {
            guard browser === self.browser, self.active, self.selected == nil, info?["room"] == String(self.code.prefix(3)),
                  self.trusted == nil || self.trusted == other else { return }
            self.selected = other
            browser.stopBrowsingForPeers()
            browser.invitePeer(other,to:self.session,withContext:nil,timeout:12)
        }
    }
    func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {}
    func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) { failure(browser) }
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) { failure(advertiser) }
    private func failure(_ source: AnyObject) {
        DispatchQueue.main.async {
            guard self.active, self.selected == nil,
                  source === self.browser || source === self.advertiser else { return }
            self.stop()
            self.notify?("failed","Check Local Network permission and Wi-Fi, then pair again.")
        }
    }
    func session(_ session: MCSession, peer other: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            guard self.active, session === self.session, self.selected == other else { return }
            if state == .notConnected {
                self.round += 1
                self.connected = false; self.selected = nil; self.challenge = nil
                self.notify?("lost","")
                DispatchQueue.main.asyncAfter(deadline:.now()+1) { self.resumeDiscovery() }
            } else if state == .connected {
                let round = self.round
                if !self.host {
                    let number = String(Int.random(in:100000...999999))
                    self.challenge = number
                    self.notify?("compare",number)
                    do { try self.transmit("join:"+self.code+":"+number,other) }
                    catch { self.disconnect() }
                }
                DispatchQueue.main.asyncAfter(deadline:.now()+60) {
                    if self.active && self.round == round && self.selected == other && !self.connected { self.disconnect() }
                }
            }
        }
    }
    func session(_ session: MCSession, didReceive data: Data, fromPeer other: MCPeerID) {
        guard data.count <= 4000010, let text = String(data:data,encoding:.utf8) else { return }
        DispatchQueue.main.async {
            guard self.active, session === self.session, self.selected == other else { return }
            if self.connected {
                if text.hasPrefix("game:") { self.notify?("data",String(text.dropFirst(5))) }
                return
            }
            if self.host {
                let parts = text.split(separator:":").map(String.init)
                guard parts.count == 3, parts[0]=="join", parts[1]==self.code, parts[2].count==6,
                      parts[2].allSatisfy({$0.isNumber}), self.challenge == nil else {
                    self.attempts += 1
                    if self.attempts >= 4 { self.stop(); self.notify?("failed","Pairing stopped. Create a new code.") }
                    else { self.disconnect() }
                    return
                }
                self.challenge = parts[2]
                if self.trusted == other { self.approve(parts[2]) }
                else { self.notify?("approve",parts[2]) }
            } else if let number = self.challenge, text == "allow:"+number {
                self.connected = true; self.trusted = other; self.challenge = nil
                self.notify?("connected","")
            }
        }
    }
    func session(_ session: MCSession, didReceive stream: InputStream, withName name: String, fromPeer peerID: MCPeerID) {}
    func session(_ session: MCSession, didStartReceivingResourceWithName name: String, fromPeer peerID: MCPeerID, with progress: Progress) {}
    func session(_ session: MCSession, didFinishReceivingResourceWithName name: String, fromPeer peerID: MCPeerID, at url: URL?, withError error: Error?) {}
}

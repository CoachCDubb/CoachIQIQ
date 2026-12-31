import Foundation

// Only the active game. Never interpret a locked device or an I/O error as
// an empty court. The mirror is private to this app and never goes to iCloud.
struct StationStore {
    let directory: URL
    var primary: URL { directory.appendingPathComponent("station.json") }
    var mirror: URL { directory.appendingPathComponent("court-recovery.json") }
    private func read(_ url: URL) throws -> Data? {
        do { return try Data(contentsOf: url) }
        catch let error as CocoaError where error.code == .fileReadNoSuchFile { return nil }
    }
    func load() throws -> Data? {
        if let data = try read(primary), !data.isEmpty { return data }
        // Missing primary with a surviving mirror requires explicit review.
        if let data = try read(mirror), !data.isEmpty { return Data("missing".utf8) }
        return nil
    }
    func recovery() throws -> String {
        guard let data = try read(mirror), data.count <= 4_000_000 else { return "" }
        return String(decoding: data, as: UTF8.self)
    }
    @discardableResult
    func write(_ data: Data) throws -> Bool {
        guard data.count <= 4_000_000 else { throw CocoaError(.fileWriteOutOfSpace) }
        var folder = directory
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var flags = URLResourceValues()
        flags.isExcludedFromBackup = true
        try folder.setResourceValues(flags)
        let options: Data.WritingOptions = [.atomic, .completeFileProtection]
        // Never revive a cleared game. If clearing fails, preserve the primary.
        if data.isEmpty { try data.write(to: mirror, options: options) }
        try data.write(to: primary, options: options)
        if data.isEmpty { return true }
        // The play is committed. Mirror failure must not prompt duplicate entry.
        do { try data.write(to: mirror, options: options); return true }
        catch { return false }
    }
}

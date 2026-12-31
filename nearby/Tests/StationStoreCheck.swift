import Foundation

@main
struct StationStoreCheck {
    static func main() throws {
        let fm = FileManager.default
        let root = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? fm.removeItem(at: root) }
        let store = StationStore(directory: root)
        let empty = try store.load()
        precondition(empty == nil)
        let game = Data("pending request 42".utf8)
        let mirrored = try store.write(game)
        let saved = try store.load()
        precondition(mirrored && saved == game)
        let football = StationStore(directory: root.appendingPathComponent("Football", isDirectory: true))
        try football.write(Data("Friday night".utf8))
        let unchanged = try store.load()
        precondition(unchanged == game)
        for damage in [Data(), Data("broken".utf8)] {
            try damage.write(to: store.primary)
            let loaded = try store.load()
            let copy = try store.recovery()
            precondition(loaded?.isEmpty == false && Data(copy.utf8) == game)
        }
        try fm.removeItem(at: store.primary)
        let missing = try store.load()
        precondition(missing != nil)
        try store.write(Data())
        let cleared = try store.load()
        let mirror = try store.recovery()
        precondition(cleared == nil && mirror.isEmpty)
        try fm.removeItem(at: store.mirror)
        try fm.createDirectory(at: store.mirror, withIntermediateDirectories: false)
        let backedUp = try store.write(game)
        let committed = try store.load()
        precondition(!backedUp && committed == game)
        let independent = try football.load()
        precondition(independent == Data("Friday night".utf8))
        print("PASS · save, damage, missing primary, clear and partial disk failure")
    }
}

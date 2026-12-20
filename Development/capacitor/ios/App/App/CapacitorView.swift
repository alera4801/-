import SwiftUI
import Capacitor
import CryptoKit

private struct Routes: Decodable {
    let primary: URL
    let backup: URL
    let spki: Data

    static func bundled() -> Routes? {
        guard let file = Bundle.main.url(forResource: "routes", withExtension: "json", subdirectory: "public"),
              let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Routes.self, from: data)
    }

    func available(_ secondary: Bool) async -> Bool {
        let nonce = UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: "")
        let url = secondary ? backup.appendingPathComponent("route").appendingPathComponent(nonce) : primary
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 6)
        request.httpShouldHandleCookies = false
        do {
            let (bytes, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, http.statusCode == 200,
                  http.url?.host == url.host, http.url?.scheme == "https" else { return false }
            if !secondary { return String(decoding: bytes, as: UTF8.self).contains("id=\"auth\"") }
            let key = try P256.Signing.PublicKey(derRepresentation: spki)
            let signature = try P256.Signing.ECDSASignature(derRepresentation: bytes)
            return key.isValidSignature(signature, for: Data(((backup.host ?? "") + "|" + nonce).utf8))
        } catch { return false }
    }
}

private final class RoutedController: CAPBridgeViewController {
    var endpoint: String?
    override func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        if let endpoint { descriptor.serverURL = endpoint }
        return descriptor
    }
}

struct ConnectedVolna: View {
    @State private var endpoint: String?
    @Environment(\.scenePhase) private var phase
    var body: some View {
        CapacitorView(endpoint: endpoint).id(endpoint).task(id: phase) {
            guard phase == .active, let routes = Routes.bundled() else { return }
            var misses = 0
            while !Task.isCancelled {
                let secondary = endpoint != nil
                let ok = await routes.available(secondary)
                misses = ok ? 0 : misses + 1
                if misses >= 2, await routes.available(!secondary), !Task.isCancelled {
                    endpoint = secondary ? nil : routes.backup.absoluteString
                    misses = 0
                }
                do { try await Task.sleep(nanoseconds: ok ? 30_000_000_000 : 3_000_000_000) }
                catch { return }
            }
        }
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    var endpoint: String?
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        let controller = RoutedController()
        controller.endpoint = endpoint
        return controller
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

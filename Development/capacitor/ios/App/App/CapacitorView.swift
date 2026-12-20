import SwiftUI
import Capacitor
import CryptoKit

private struct Routes: Decodable {
    let tailscale: URL
    let cloudflare: URL
    let spki: Data

    static func bundled() -> Routes? {
        guard let file = Bundle.main.url(forResource: "routes", withExtension: "json", subdirectory: "public"),
              let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Routes.self, from: data)
    }

    func available(_ usingCloudflare: Bool) async -> Bool {
        let nonce = UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: "")
        let url = usingCloudflare ? cloudflare.appendingPathComponent("route").appendingPathComponent(nonce) : tailscale
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 6)
        request.httpShouldHandleCookies = false
        do {
            let (bytes, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, http.statusCode == 200,
                  http.url?.host == url.host, http.url?.scheme == "https" else { return false }
            if !usingCloudflare { return String(decoding: bytes, as: UTF8.self).contains("id=\"auth\"") }
            let key = try P256.Signing.PublicKey(derRepresentation: spki)
            let signature = try P256.Signing.ECDSASignature(derRepresentation: bytes)
            return key.isValidSignature(signature, for: Data(((cloudflare.host ?? "") + "|" + nonce).utf8))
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
    @State private var ready = false
    @Environment(\.scenePhase) private var phase
    var body: some View {
        Group {
            if ready { CapacitorView(endpoint: endpoint).id(endpoint) }
            else { ProgressView("Подключение…") }
        }.task(id: phase) {
            guard phase == .active else { return }
            guard let routes = Routes.bundled() else { ready = true; return }
            if !ready {
                let verified = await routes.available(true)
                guard !Task.isCancelled else { return }
                endpoint = verified ? routes.cloudflare.absoluteString : nil
                ready = true
            }
            var misses = 0
            while !Task.isCancelled {
                let usingCloudflare = endpoint != nil
                let ok = await routes.available(usingCloudflare)
                misses = ok ? 0 : misses + 1
                if misses >= 2, await routes.available(!usingCloudflare), !Task.isCancelled {
                    endpoint = usingCloudflare ? nil : routes.cloudflare.absoluteString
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

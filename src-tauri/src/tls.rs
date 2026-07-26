pub fn install_crypto_provider() {
    // reqwest/rustls 0.23 cannot choose a provider automatically when the
    // dependency graph enables more than one backend. This happens in the
    // iOS build through LanceDB + Tauri HTTP/updater and otherwise panics with
    // `No provider set` before the first model request is sent.
    let _ = rustls::crypto::ring::default_provider().install_default();
}

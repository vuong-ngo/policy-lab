use k6_cedar_service::{build_router, CedarEngine, CliMode, ServiceConfig};
use std::env;
use std::process;
use std::sync::Arc;

#[tokio::main]
async fn main() {
    let mode = match CliMode::parse_args(env::args().skip(1)) {
        Ok(mode) => mode,
        Err(usage) => {
            eprintln!("{usage}");
            process::exit(2);
        }
    };

    let config = ServiceConfig::from_env();
    let engine = CedarEngine::from_config(&config).unwrap_or_else(|error| {
        eprintln!("Cedar configuration rejected: {error}");
        process::exit(1);
    });

    if mode == CliMode::Check {
        println!(
            "{}",
            serde_json::to_string(engine.health()).expect("serializable Cedar status")
        );
        return;
    }

    let addr = config.parse_bind_addr().unwrap_or_else(|error| {
        eprintln!("Cedar configuration rejected: {error}");
        process::exit(1);
    });

    let health = engine.health();
    eprintln!(
        "k6-cedar-service starting on {} (cedar={}, policies={}, entities={})",
        addr, health.cedar_lang_version, health.policies_count, health.entities_count
    );

    let app = build_router(Arc::new(engine));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Server error");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

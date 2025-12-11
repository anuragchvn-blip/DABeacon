use axum::{
    extract::Query,
    http::StatusCode,
    response::Json,
    routing::get,
    Router,
};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;

#[derive(Deserialize)]
struct FetchParams {
    #[serde(rename = "ref")]
    reference: String,
}

#[derive(Serialize)]
struct FetchResponse {
    status: u16,
    content_length: Option<u64>,
    success: bool,
}

/// Minimal HTTP endpoint: GET /fetch?ref=<url>
/// Fetches the URL and returns status + content-length
async fn fetch_handler(Query(params): Query<FetchParams>) -> Result<Json<FetchResponse>, StatusCode> {
    // Fetch the URL
    match reqwest::get(&params.reference).await {
        Ok(response) => {
            let status = response.status().as_u16();
            let content_length = response.content_length();

            Ok(Json(FetchResponse {
                status,
                content_length,
                success: status >= 200 && status < 300,
            }))
        }
        Err(e) => {
            eprintln!("Fetch error: {:?}", e);
            Err(StatusCode::BAD_GATEWAY)
        }
    }
}

#[tokio::main]
async fn main() {
    // Build router
    let app = Router::new().route("/fetch", get(fetch_handler));

    // Bind to port 8080
    let addr = SocketAddr::from(([127, 0, 0, 1], 8080));
    println!("Rust fetcher listening on http://{}", addr);

    // Run server
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_fetch_handler() {
        // This is a basic test stub
        // In production, you would test with a mock HTTP server
        println!("Tests would go here");
    }
}

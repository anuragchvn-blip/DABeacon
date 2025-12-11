# Rust Fetcher

Optional high-performance HTTP fetcher module for DABeacon.

## Purpose

This is a minimal Rust-based HTTP service that can be used as an alternative to the TypeScript DA fetcher for high-throughput scenarios. It exposes a single endpoint that fetches URLs and returns status codes and content lengths.

## Building

```bash
cd rust-fetcher
cargo build --release
```

## Running

```bash
cargo run --release
```

The service will listen on `http://127.0.0.1:8080`.

## API

### GET /fetch?ref=<url>

Fetches the specified URL and returns:

```json
{
  "status": 200,
  "content_length": 1234,
  "success": true
}
```

## Integration

To integrate with DABeacon:

1. Start the Rust fetcher service
2. Modify `src/daFetcher.ts` to call this endpoint instead of directly fetching
3. This provides a dedicated, high-performance fetcher that can be scaled independently

## Notes

This is a minimal stub provided for future expansion. In production, you would:

- Add content verification (hash checking)
- Implement retry logic
- Add metrics and monitoring
- Support batch fetch requests
- Add authentication if needed

For most deployments, the TypeScript DA fetcher is sufficient.

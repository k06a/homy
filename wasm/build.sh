#!/bin/sh
# Builds the Rust core into wasm/homy_core.wasm (needs: rustup target add wasm32-unknown-unknown).
set -e
cd "$(dirname "$0")"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/homy_core.wasm homy_core.wasm
ls -l homy_core.wasm

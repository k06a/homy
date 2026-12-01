#!/bin/sh
# Builds the Rust core into wasm/homy_core.wasm and the language pack unpacker into wasm/homy_unpack.wasm
# (needs: rustup target add wasm32-unknown-unknown). Both files are committed: the game build needs no Rust.
set -e
cd "$(dirname "$0")"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/homy_core.wasm homy_core.wasm
(cd unpack && cargo build --release --lib --target wasm32-unknown-unknown --target-dir ../target)
cp target/wasm32-unknown-unknown/release/homy_unpack.wasm homy_unpack.wasm
ls -l homy_core.wasm homy_unpack.wasm

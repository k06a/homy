#!/bin/sh
# Builds the Rust core into wasm/homy_core.wasm and the language pack unpacker into wasm/homy_unpack.wasm,
# the liquid flow kernel into wasm/homy_flow.wasm, the gravity kernel into wasm/homy_fall.wasm, the light volume into wasm/homy_light.wasm
# (needs: rustup target add wasm32-unknown-unknown). Both files are committed: the game build needs no Rust.
set -e
cd "$(dirname "$0")"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/homy_core.wasm homy_core.wasm
(cd unpack && cargo build --release --lib --target wasm32-unknown-unknown --target-dir ../target)
cp target/wasm32-unknown-unknown/release/homy_unpack.wasm homy_unpack.wasm
(cd flow && cargo build --release --lib --target wasm32-unknown-unknown --target-dir ../target)
cp target/wasm32-unknown-unknown/release/homy_flow.wasm homy_flow.wasm
(cd fall && cargo build --release --lib --target wasm32-unknown-unknown --target-dir ../target)
cp target/wasm32-unknown-unknown/release/homy_fall.wasm homy_fall.wasm
(cd light && cargo build --release --lib --target wasm32-unknown-unknown --target-dir ../target)
cp target/wasm32-unknown-unknown/release/homy_light.wasm homy_light.wasm
ls -l homy_core.wasm homy_unpack.wasm homy_flow.wasm homy_fall.wasm homy_light.wasm

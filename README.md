# Aevos

Aevos records work reported by coding agents in a local SHA-256 ledger. Its dashboard shows active work, files touched by multiple agents, pending reviews and the sequence of decisions. A review adds a new entry and keeps the original report intact.

## Run on macOS

Use Node.js 24 or newer, npm, a current stable Rust toolchain and Xcode Command Line Tools. Run these commands from the project root.

```sh
npm ci
npm test
npm run lint
npm run build
cargo test --manifest-path rust-hq/Cargo.toml --locked
cargo build --manifest-path rust-hq/Cargo.toml --locked --bins
rust-hq/target/debug/aevos-hq selftest
rust-hq/target/debug/aevos-hq serve
```

Open [the dashboard](http://127.0.0.1:4786) on the same machine. For the native window run `rust-hq/target/debug/aevos-hq-app`. The server binds to loopback. Use it only on a trusted computer. There is no authentication between local processes.

## Try a review

In a second terminal at the project root, run the synthetic exercise with Python 3. Submit the sample report only if the checks pass.

```sh
hq=rust-hq/target/debug/aevos-hq
python3 -B examples/review/test_basic.py &&
  "$hq" deposit --project aevos-hq --agent custom --label "Example runner" \
  --status waiting_review --summary "Four example checks passed" \
  --artifact examples/review/dates.py --verify-runs 1
"$hq" verify
```

Open the review queue, inspect the reported files and record a decision. Run `verify` again to see the changed head. Files reported by agents are labels. Aevos does not read those files or independently execute the reported checks.

## Verify an exact snapshot

Save a trusted `headHash` outside the ledger. Run `aevos-hq verify --expect-head HASH` with that value. A mismatch exits with an error, including when a legitimate entry has been added. The JSON field `valid` describes the chain and `checkpointMatched` describes the comparison. Without an external checkpoint, a valid chain can still have lost its last records or been rewritten in full.

The verifier checks parsed fields, order and hash links. It rejects malformed records, extra blank lines and incomplete final writes. If it fails, stop writing and inspect a separate copy before recovery. An empty, initialized ledger has the head `GENESIS`.

## Data boundaries

This edition stores all 64 hexadecimal digits of each SHA-256 digest. Start with a fresh store. Older ledgers with 16-digit hashes are incompatible and should remain with their original application.

The default store is `aevos-data/`. Keep that folder, exports, environment files and build output out of source control. Optional shell variables are `AEVOS_PUBLIC_ROOT`, `AEVOS_PUBLIC_DATA_DIR`, `AEVOS_PUBLIC_DIST_DIR` and `AEVOS_PUBLIC_URL`. Use the same store for the CLI and server. For direct disk writes pass `--offline` to deposit.

Aevos applies best-effort redaction to deposit summaries, decisions, labels, artifact names and review notes before hashing. Project metadata, shell history and existing stored records are outside that filter. Keep secrets out of inputs. For plain text, try:

```sh
printf '%s\n' 'TOKEN=example-only' | rust-hq/target/debug/aevos-hq redact
```

This prints `TOKEN=[redacted]`. Filtered text may still contain sensitive material. Review it before sharing.

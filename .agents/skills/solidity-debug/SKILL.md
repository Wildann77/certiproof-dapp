---
name: solidity-debug
description: "[AUTO-INVOKE] MUST be invoked when debugging failed on-chain transactions. Covers transaction receipt analysis, gas diagnosis, calldata decoding, revert reason extraction, and state verification. Trigger: any task involving failed tx analysis, revert debugging, or on-chain transaction troubleshooting."
---

# Failed Transaction Debug Workflow

## Language Rule

- **Always respond in the same language the user is using.** If the user asks in Chinese, respond in Chinese. If in English, respond in English.

## Step 1: Fetch Transaction Receipt — Check Success/Failure

Query the transaction receipt with Foundry `cast`:

```bash
cast receipt <TX_HASH> --rpc-url <RPC_URL>
```

**Key fields:**

| Field | Meaning |
|-------|---------|
| `status` | `0` = failed, `1` = success |
| `gasUsed` | Actual gas consumed |
| `logs` | Empty array `[]` = transaction reverted, no events emitted |
| `to` | Target contract address |

## Step 2: Fetch Transaction Details — Check Gas Limit and Input

Query the original transaction payload with `cast`:

```bash
cast tx <TX_HASH> --rpc-url <RPC_URL>
```

**Key fields:**

| Field | Meaning |
|-------|---------|
| `gas` | Gas limit set by sender |
| `input` | Encoded calldata (4-byte selector + ABI-encoded arguments) |
| `from` / `to` | Sender and target contract |
| `value` | Native gas token amount sent (in wei) |

## Step 3: Classify Failure Type — `gasUsed` vs `gas` Limit

| Observation | Diagnosis | Next Step |
|-------------|-----------|-----------|
| `gasUsed / gas` ≈ 100% (e.g., 999,472 / 1,000,000) | **Out of Gas (OOG)** | Increase gas limit or check loops/gas cost |
| `gasUsed` << `gas` (e.g., 50,000 / 1,000,000) | **Revert** | Extract revert reason in Step 6 |
| `gasUsed` normal but `status=0` | **Inner call failed** | Check permissions, balances, allowances, sub-call return values |
| Transaction never mined | **Nonce / Gas Price issue** | Check pending tx pool / nonce gap |

## Step 4: Decode Function Selector — Identify Target Function

Lookup the first 4 bytes of `input` via `cast 4byte`:

```bash
cast 4byte <SELECTOR_4BYTES>
# Example: cast 4byte 0xb51a038a -> unstake(uint256,address[],uint256[])
```

## Step 5: Decode Full Calldata — Recover Arguments

Decode `input` using the signature from Step 4:

```bash
cast calldata-decode "<FUNCTION_SIGNATURE>" <CALLDATA>
```

Use decoded arguments to verify inputs (addresses, hashes, timestamps, lengths) or prepare a corrected retry.

## Step 6: Extract Revert Reason (Non-OOG)

| Method | Command / Notes |
|--------|-----------------|
| Simulated call | `cast call <TO> <CALLDATA> --from <FROM> --block <BLOCK_NUMBER> --rpc-url <RPC_URL>` |
| Trace replay | `cast run <TX_HASH> --rpc-url <RPC_URL>` (requires archive node on non-local chains) |
| Block explorer trace | Inspect internal call trace on block explorer when available |

## Step 7: Query On-Chain State — Confirm Rollback

Query public state variables or view functions via `cast call`:

```bash
cast call <CONTRACT> "<VIEW_SIGNATURE>" <ARGS> --rpc-url <RPC_URL>
```

For struct returns, specify the ABI tuple return type in the signature. Failed transactions roll back all state changes, so verify state remains intact.

## Step 8: Compare Passing vs Failing Transactions

| Dimension | What to Check |
|-----------|---------------|
| Gas usage | Check if OOG occurred |
| Arguments | Compare decoded parameters |
| Target address | Verify contract address matches target network |
| Block timestamp | Check deadline / expiry (`expiresAt`) / timelock constraints |
| Contract state | Check preconditions (e.g., `owner()`, `isIssuer(from)`, duplicate hash) |

## Step 9: Retry Transaction Safely

| Scenario | Approach |
|----------|----------|
| Normal retry | `cast send` without forcing a low gas limit (let node estimate) |
| Custom gas limit needed | `cast send` with explicit safe `--gas-limit` |

Always sign retries with Foundry Keystore (`--account <KEYSTORE_NAME>`) or a gitignored `.env` — never pass literal private keys in CLI commands.

## Safety Rules

| Rule | Detail |
|------|--------|
| Key management | Use `--account <KEYSTORE_NAME>` or gitignored `.env`, never literal keys |
| Simulate first | Always run `cast call` / `cast estimate` before sending a live retry |
| Batch caution | Test one tx first before retrying multiple transactions |
| Post-tx check | Confirm `status == 1` in `cast receipt` and verify state via `cast call` |

## Debug Summary

| Step | Action | Goal |
|------|--------|------|
| 1 | `cast receipt` | Confirm `status == 0` |
| 2 | `cast tx` | Get `gas` limit and `input` calldata |
| 3 | Compare `gasUsed` vs `gas` | Separate OOG from Revert |
| 4 | `cast 4byte` | Identify called function |
| 5 | `cast calldata-decode` | Recover exact arguments |
| 6 | `cast call` / `cast run` | Extract revert reason |
| 7 | `cast call` state | Confirm rollback and preconditions |
| 8 | Diff with passing tx | Isolate root cause |
| 9 | Fix & retry with Keystore | Execute safely and verify |

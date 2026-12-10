// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * =============================================================================
 * CertiProof CertificateRegistry UUPS Deployment Instructions
 * =============================================================================
 * Execution Environment:
 *   - Local simulation: Anvil (chainId 31337, e.g. http://127.0.0.1:8545)
 *   - Staging testnet:  Ethereum Sepolia (chainId 11155111)
 *
 * Configuration:
 *   - Load non-secret RPC config from gitignored `.env` (`source .env`) or export
 *     `RPC_URL`, `KEYSTORE_NAME`, and optional `INITIAL_OWNER`.
 *   - Signing uses Foundry Keystore (`--account <KEYSTORE_NAME>`), never plaintext keys.
 *   - `--ffi` is mandatory so OpenZeppelin Foundry Upgrades can validate implementation safety.
 *
 * Parameters:
 *   - `INITIAL_OWNER` (optional env address): Super Admin owner passed to `initialize(initialOwner)`.
 *     Defaults to `msg.sender` when omitted. If deploying via `--account` without `INITIAL_OWNER`,
 *     also pass `--sender <DEPLOYER_ADDRESS>` so `msg.sender` equals the keystore account.
 *
 * Dry Run (simulates deployment locally without broadcasting any transaction):
 *   forge script script/Deploy.s.sol:DeployScript --rpc-url "$RPC_URL" --ffi -vvvv
 *
 * Live Deployment (SENDS transactions on-chain; signed by KEYSTORE_NAME for gas in ETH/wei):
 *   INITIAL_OWNER="$OWNER_ADDRESS" forge script script/Deploy.s.sol:DeployScript \
 *     --rpc-url "$RPC_URL" --account "$KEYSTORE_NAME" --ffi --broadcast -vvvv
 * =============================================================================
 */

import {Script, console} from "forge-std/Script.sol";
import {Upgrades} from "openzeppelin-foundry-upgrades/Upgrades.sol";
import {CertificateRegistry} from "../src/CertificateRegistry.sol";
import {ICertificateRegistry} from "../src/interfaces/ICertificateRegistry.sol";

/**
 * @title DeployScript
 * @notice Deploys the UUPS implementation, ERC1967Proxy, and atomically initializes CertificateRegistry V1.
 */
contract DeployScript is Script {
    /// @notice Thrown when `INITIAL_OWNER` resolves to `address(0)`.
    error InvalidInitialOwner();

    /// @notice Thrown when post-deployment proxy owner verification fails.
    error PostDeployOwnerMismatch(address expected, address actual);

    /**
     * @notice Executes UUPS proxy deployment and logs web configuration outputs.
     * @return proxy Address of the permanent ERC1967Proxy (`VITE_CONTRACT_ADDRESS`).
     * @return implementation Address of the deployed CertificateRegistry V1 logic contract.
     * @return deployBlock Block number at deployment (`VITE_DEPLOY_BLOCK`).
     */
    function run() external returns (address proxy, address implementation, uint256 deployBlock) {
        address initialOwner = vm.envOr("INITIAL_OWNER", msg.sender);
        if (initialOwner == address(0)) {
            revert InvalidInitialOwner();
        }

        vm.startBroadcast();
        proxy = Upgrades.deployUUPSProxy(
            "CertificateRegistry.sol", abi.encodeCall(ICertificateRegistry.initialize, (initialOwner))
        );
        vm.stopBroadcast();

        implementation = Upgrades.getImplementationAddress(proxy);
        deployBlock = block.number;

        address actualOwner = CertificateRegistry(proxy).owner();
        if (actualOwner != initialOwner) {
            revert PostDeployOwnerMismatch(initialOwner, actualOwner);
        }

        console.log("CertificateRegistry ERC1967Proxy (VITE_CONTRACT_ADDRESS):", proxy);
        console.log("CertificateRegistry V1 Implementation:", implementation);
        console.log("Initial Owner:", actualOwner);
        console.log("Chain ID (VITE_CHAIN_ID):", block.chainid);
        console.log("Deploy Block (VITE_DEPLOY_BLOCK):", deployBlock);
    }
}

/**
 * =============================================================================
 * Post-Deployment Operations (run in order after broadcast)
 * =============================================================================
 * 1. Record `VITE_CONTRACT_ADDRESS` (proxy), `VITE_CHAIN_ID`, and `VITE_DEPLOY_BLOCK` in `.env` / `web/`.
 *    Export `PROXY_ADDRESS=<printed_proxy_address>` for the commands below.
 *
 * 2. Verify initial owner on the deployed proxy (read-only):
 *    cast call "$PROXY_ADDRESS" "owner()(address)" --rpc-url "$RPC_URL"
 *
 * 3. Verify initial certificate count is 0 (read-only):
 *    cast call "$PROXY_ADDRESS" "totalCertificates()(uint256)" --rpc-url "$RPC_URL"
 *
 * 4. Grant an Authorized Issuer (transaction signed by Owner keystore; pays gas in ETH/wei):
 *    cast send "$PROXY_ADDRESS" "grantIssuer(address)" "$ISSUER_ADDRESS" \
 *      --account "$KEYSTORE_NAME" --rpc-url "$RPC_URL"
 *
 * 5. Confirm Authorized Issuer status (read-only, expects `true`):
 *    cast call "$PROXY_ADDRESS" "isIssuer(address)(bool)" "$ISSUER_ADDRESS" --rpc-url "$RPC_URL"
 *
 * 6. Optional — Handover Super Admin ownership in 2 steps (only when transferring to Multisig/new admin):
 *    # Step A: Current Owner initiates transfer (signed by current Owner keystore):
 *    cast send "$PROXY_ADDRESS" "transferOwnership(address)" "$NEW_OWNER_ADDRESS" \
 *      --account "$KEYSTORE_NAME" --rpc-url "$RPC_URL"
 *    # Step B: New Owner accepts ownership (signed by NEW Owner keystore):
 *    cast send "$PROXY_ADDRESS" "acceptOwnership()" \
 *      --account "$NEW_OWNER_KEYSTORE" --rpc-url "$RPC_URL"
 *
 * 7. Optional — Verify implementation source on Sepolia Etherscan (after setting ETHERSCAN_API_KEY):
 *    forge verify-contract "$IMPLEMENTATION_ADDRESS" src/CertificateRegistry.sol:CertificateRegistry \
 *      --chain-id 11155111 --etherscan-api-key "$ETHERSCAN_API_KEY"
 * =============================================================================
 */

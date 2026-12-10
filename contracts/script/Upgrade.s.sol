// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * =============================================================================
 * CertiProof CertificateRegistry UUPS Upgrade Instructions (V1 -> V2)
 * =============================================================================
 * Execution Environment:
 *   - Local simulation: Anvil (chainId 31337, e.g. http://127.0.0.1:8545)
 *   - Staging testnet:  Ethereum Sepolia (chainId 11155111)
 *
 * Configuration:
 *   - Load non-secret config from gitignored `.env` (`source .env`) or export
 *     `RPC_URL`, `PROXY_ADDRESS`, `OWNER_ADDRESS`, and `KEYSTORE_NAME`.
 *   - Signing uses Foundry Keystore (`--account <KEYSTORE_NAME>`), never plaintext keys.
 *   - `--ffi` is mandatory so OpenZeppelin Foundry Upgrades validates V1 -> V2 storage layout.
 *   - `--sender "$OWNER_ADDRESS"` MUST match `owner()` on `PROXY_ADDRESS`, otherwise
 *     `upgradeToAndCall` reverts with `OwnableUnauthorizedAccount`.
 *
 * Dry Run (simulates V1 -> V2 upgrade locally without broadcasting any transaction):
 *   forge script script/Upgrade.s.sol:UpgradeScript \
 *     --rpc-url "$RPC_URL" --sender "$OWNER_ADDRESS" --ffi -vvvv
 *
 * Live Upgrade (SENDS transactions on-chain; signed by OWNER_ADDRESS keystore for gas in ETH/wei):
 *   forge script script/Upgrade.s.sol:UpgradeScript \
 *     --rpc-url "$RPC_URL" --account "$KEYSTORE_NAME" --sender "$OWNER_ADDRESS" --ffi --broadcast -vvvv
 * =============================================================================
 */

import {Script, console} from "forge-std/Script.sol";
import {Upgrades} from "openzeppelin-foundry-upgrades/Upgrades.sol";
import {CertificateRegistryV2} from "../src/CertificateRegistryV2.sol";

/**
 * @title UpgradeScript
 * @notice Validates storage layout compatibility, deploys CertificateRegistryV2, and upgrades the UUPS Proxy.
 */
contract UpgradeScript is Script {
    /// @notice Thrown when `PROXY_ADDRESS` is zero or has no deployed bytecode.
    error InvalidProxyAddress(address proxy);

    /// @notice Thrown when the proxy implementation address does not change after upgrade.
    error ImplementationUnchanged(address implementation);

    /// @notice Thrown when post-upgrade `version()` check does not match `"2.0.0"`.
    error UnexpectedPostUpgradeVersion(string actualVersion);

    /**
     * @notice Executes storage validation and UUPS proxy upgrade from V1 to V2.
     * @return proxy Address of the permanent ERC1967Proxy (`PROXY_ADDRESS`).
     * @return previousImplementation Implementation address prior to upgrade.
     * @return newImplementation Newly activated CertificateRegistryV2 implementation address.
     */
    function run() external returns (address proxy, address previousImplementation, address newImplementation) {
        proxy = vm.envAddress("PROXY_ADDRESS");
        if (proxy == address(0) || proxy.code.length == 0) {
            revert InvalidProxyAddress(proxy);
        }

        previousImplementation = Upgrades.getImplementationAddress(proxy);

        vm.startBroadcast();
        Upgrades.upgradeProxy(proxy, "CertificateRegistryV2.sol", "");
        vm.stopBroadcast();

        newImplementation = Upgrades.getImplementationAddress(proxy);
        if (newImplementation == previousImplementation) {
            revert ImplementationUnchanged(newImplementation);
        }

        string memory currentVersion = CertificateRegistryV2(proxy).version();
        if (keccak256(bytes(currentVersion)) != keccak256(bytes("2.0.0"))) {
            revert UnexpectedPostUpgradeVersion(currentVersion);
        }

        console.log("ERC1967Proxy (unchanged):", proxy);
        console.log("Previous Implementation:", previousImplementation);
        console.log("New V2 Implementation:", newImplementation);
        console.log("Current Owner (preserved):", CertificateRegistryV2(proxy).owner());
        console.log("Registry Version:", currentVersion);
        console.log("Chain ID:", block.chainid);
        console.log("Upgrade Block:", block.number);
    }
}

/**
 * =============================================================================
 * Post-Upgrade Verification Operations (run in order after broadcast)
 * =============================================================================
 * 1. Verify implementation version on the existing proxy (read-only, expects `"2.0.0"`):
 *    cast call "$PROXY_ADDRESS" "version()(string)" --rpc-url "$RPC_URL"
 *
 * 2. Confirm Super Admin owner and certificate count remain preserved (read-only):
 *    cast call "$PROXY_ADDRESS" "owner()(address)" --rpc-url "$RPC_URL"
 *    cast call "$PROXY_ADDRESS" "totalCertificates()(uint256)" --rpc-url "$RPC_URL"
 *
 * 3. Optional — Verify V2 implementation source on Sepolia Etherscan (after setting ETHERSCAN_API_KEY):
 *    forge verify-contract "$NEW_IMPLEMENTATION_ADDRESS" src/CertificateRegistryV2.sol:CertificateRegistryV2 \
 *      --chain-id 11155111 --etherscan-api-key "$ETHERSCAN_API_KEY"
 * =============================================================================
 */

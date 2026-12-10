// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {CertificateRegistryBase} from "./abstract/CertificateRegistryBase.sol";
import {ICertificateRegistry} from "./interfaces/ICertificateRegistry.sol";

/**
 * @title CertificateRegistryV2
 * @notice UUPS V2 upgrade candidate preserving V1 ERC-7201 storage layout and logic.
 * @dev Inherits `CertificateRegistryBase` (`erc7201:certiproof.storage.CertificateRegistry`) and exposes `version()`.
 * @custom:oz-upgrades-from CertificateRegistry
 */
contract CertificateRegistryV2 is CertificateRegistryBase {
    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /// @inheritdoc ICertificateRegistry
    function initialize(address initialOwner) external override initializer {
        __CertificateRegistry_init(initialOwner);
    }

    /**
     * @notice Returns the semantic version identifier of the V2 implementation.
     * @return Semantic version string `"2.0.0"`.
     */
    function version() external pure returns (string memory) {
        return "2.0.0";
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {CertificateRegistryBase} from "./abstract/CertificateRegistryBase.sol";
import {ICertificateRegistry} from "./interfaces/ICertificateRegistry.sol";

/**
 * @title CertificateRegistry
 * @notice UUPS-upgradeable V1 on-chain registry for client-hashed digital certificates.
 * @dev Inherits ERC-7201 namespaced storage and core logic from `CertificateRegistryBase`.
 */
contract CertificateRegistry is CertificateRegistryBase {
    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /// @inheritdoc ICertificateRegistry
    function initialize(address initialOwner) external override initializer {
        __CertificateRegistry_init(initialOwner);
    }
}

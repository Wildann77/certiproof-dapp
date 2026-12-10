// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {IERC1967} from "@openzeppelin/contracts/interfaces/IERC1967.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {Options} from "openzeppelin-foundry-upgrades/Options.sol";
import {Upgrades} from "openzeppelin-foundry-upgrades/Upgrades.sol";
import {CertificateRegistry} from "../src/CertificateRegistry.sol";
import {CertificateRegistryV2} from "../src/CertificateRegistryV2.sol";
import {ICertificateRegistry} from "../src/interfaces/ICertificateRegistry.sol";

contract CertificateRegistryUpgradeTest is Test {
    CertificateRegistry internal registry;

    address internal owner = makeAddr("owner");
    address internal newOwner = makeAddr("newOwner");
    address internal issuer1 = makeAddr("issuer1");
    address internal issuer2 = makeAddr("issuer2");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant HASH_VALID = keccak256("cert-v1-valid");
    bytes32 internal constant HASH_EXPIRED = keccak256("cert-v1-expired");
    bytes32 internal constant HASH_REVOKED = keccak256("cert-v1-revoked");
    bytes32 internal constant HASH_POST_UPGRADE = keccak256("cert-v2-post-upgrade");

    string internal constant REVOKE_REASON = "Incorrect recipient spelling";

    struct SeededState {
        uint256 validId;
        uint256 expiredId;
        uint256 revokedId;
        uint64 issuedAt;
        uint64 expiresAt;
        uint64 revokedAt;
    }

    function setUp() public {
        vm.warp(1_700_000_000);
        address proxy = Upgrades.deployUUPSProxy(
            "CertificateRegistry.sol", abi.encodeCall(ICertificateRegistry.initialize, (owner))
        );
        registry = CertificateRegistry(proxy);
    }

    function _seedPreUpgradeState() internal returns (SeededState memory state) {
        vm.startPrank(owner);
        registry.grantIssuer(issuer1);
        registry.grantIssuer(issuer2);
        vm.stopPrank();

        state.issuedAt = uint64(vm.getBlockTimestamp());
        state.expiresAt = state.issuedAt + 30 days;

        vm.startPrank(issuer1);
        state.validId = registry.issueCertificate(HASH_VALID, "Alice Tan", "Solidity Security", "CertiProof Academy", 0);
        state.expiredId =
            registry.issueCertificate(HASH_EXPIRED, "Bob Lee", "ZK Circuits", "CertiProof Academy", state.expiresAt);
        vm.stopPrank();

        vm.prank(issuer2);
        state.revokedId =
            registry.issueCertificate(HASH_REVOKED, "Carol Lim", "Smart Contract Auditing", "Partner Institute", 0);

        state.revokedAt = state.issuedAt + 1 days;
        vm.warp(state.revokedAt);

        vm.prank(issuer2);
        registry.revokeCertificate(state.revokedId, REVOKE_REASON);

        // Revoke issuer2 and start a 2-step ownership transfer so pendingOwner & revoked-issuer state are tested.
        vm.startPrank(owner);
        registry.revokeIssuer(issuer2);
        registry.transferOwnership(newOwner);
        vm.stopPrank();
    }

    // -------------------------------------------------------------------------
    // Storage Layout & Safety Validation
    // -------------------------------------------------------------------------

    function test_validateUpgrade_V1ToV2StorageAndSafetyChecksPass() public {
        Options memory opts;
        Upgrades.validateUpgrade("CertificateRegistryV2.sol", opts);
    }

    // -------------------------------------------------------------------------
    // Upgrade Authorization
    // -------------------------------------------------------------------------

    function test_upgrade_RevertsForStranger() public {
        CertificateRegistryV2 v2Impl = new CertificateRegistryV2();

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, stranger));
        registry.upgradeToAndCall(address(v2Impl), "");
    }

    function test_upgrade_RevertsForAuthorizedIssuer() public {
        vm.prank(owner);
        registry.grantIssuer(issuer1);

        CertificateRegistryV2 v2Impl = new CertificateRegistryV2();

        vm.prank(issuer1);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, issuer1));
        registry.upgradeToAndCall(address(v2Impl), "");
    }

    function test_upgrade_RevertsForPendingOwnerBeforeAcceptance() public {
        vm.prank(owner);
        registry.transferOwnership(newOwner);

        CertificateRegistryV2 v2Impl = new CertificateRegistryV2();

        vm.prank(newOwner);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, newOwner));
        registry.upgradeToAndCall(address(v2Impl), "");
    }

    function test_upgrade_SucceedsForOwnerAndEmitsUpgradedEvent() public {
        address previousImpl = Upgrades.getImplementationAddress(address(registry));

        Options memory opts;
        address preparedV2Impl = Upgrades.prepareUpgrade("CertificateRegistryV2.sol", opts);
        assertTrue(preparedV2Impl != previousImpl);

        vm.expectEmit(true, false, false, false, address(registry));
        emit IERC1967.Upgraded(preparedV2Impl);

        vm.prank(owner);
        registry.upgradeToAndCall(preparedV2Impl, "");

        assertEq(Upgrades.getImplementationAddress(address(registry)), preparedV2Impl);
        assertEq(CertificateRegistryV2(address(registry)).version(), "2.0.0");
    }

    function test_upgrade_SucceedsForNewOwnerAfterTwoStepHandover() public {
        vm.prank(owner);
        registry.transferOwnership(newOwner);

        vm.prank(newOwner);
        registry.acceptOwnership();

        CertificateRegistryV2 v2Impl = new CertificateRegistryV2();

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, owner));
        registry.upgradeToAndCall(address(v2Impl), "");

        address previousImpl = Upgrades.getImplementationAddress(address(registry));
        Upgrades.upgradeProxy(address(registry), "CertificateRegistryV2.sol", "", newOwner);

        address currentImpl = Upgrades.getImplementationAddress(address(registry));
        assertTrue(currentImpl != previousImpl);
        assertEq(CertificateRegistryV2(address(registry)).version(), "2.0.0");
    }

    // -------------------------------------------------------------------------
    // State Preservation & Post-Upgrade Behavior
    // -------------------------------------------------------------------------

    function test_upgrade_PreservesAllStateAndCertificateRecords() public {
        SeededState memory seeded = _seedPreUpgradeState();
        address previousImpl = Upgrades.getImplementationAddress(address(registry));

        Upgrades.upgradeProxy(address(registry), "CertificateRegistryV2.sol", "", owner);

        CertificateRegistryV2 upgraded = CertificateRegistryV2(address(registry));
        assertTrue(Upgrades.getImplementationAddress(address(registry)) != previousImpl);
        assertEq(upgraded.version(), "2.0.0");

        // Role & ownership state preserved
        assertEq(upgraded.owner(), owner);
        assertEq(upgraded.pendingOwner(), newOwner);
        assertTrue(upgraded.isIssuer(issuer1));
        assertFalse(upgraded.isIssuer(issuer2));
        assertFalse(upgraded.isIssuer(owner));
        assertEq(upgraded.totalCertificates(), 3);

        // Valid certificate preserved
        (ICertificateRegistry.CertificateStatus validStatus, ICertificateRegistry.Certificate memory validCert) =
            upgraded.verifyByHash(HASH_VALID);
        assertEq(uint256(validStatus), uint256(ICertificateRegistry.CertificateStatus.VALID));
        assertEq(validCert.certificateId, seeded.validId);
        assertEq(validCert.documentHash, HASH_VALID);
        assertEq(validCert.issuer, issuer1);
        assertEq(validCert.issuedAt, seeded.issuedAt);
        assertEq(validCert.expiresAt, 0);
        assertEq(validCert.recipientName, "Alice Tan");
        assertEq(validCert.courseTitle, "Solidity Security");
        assertEq(validCert.issuerName, "CertiProof Academy");

        // Revoked certificate & metadata preserved
        (ICertificateRegistry.CertificateStatus revokedStatus, ICertificateRegistry.Certificate memory revokedCert) =
            upgraded.verifyById(seeded.revokedId);
        assertEq(uint256(revokedStatus), uint256(ICertificateRegistry.CertificateStatus.REVOKED));
        assertTrue(revokedCert.revoked);
        assertEq(revokedCert.revokedAt, seeded.revokedAt);
        assertEq(revokedCert.revocationReason, REVOKE_REASON);
        assertEq(revokedCert.issuer, issuer2);

        // Expiring certificate transitions cleanly after expiry warp
        (ICertificateRegistry.CertificateStatus beforeExpiryStatus,) = upgraded.verifyById(seeded.expiredId);
        assertEq(uint256(beforeExpiryStatus), uint256(ICertificateRegistry.CertificateStatus.VALID));

        vm.warp(seeded.expiresAt);
        (ICertificateRegistry.CertificateStatus atExpiryStatus,) = upgraded.verifyByHash(HASH_EXPIRED);
        assertEq(uint256(atExpiryStatus), uint256(ICertificateRegistry.CertificateStatus.EXPIRED));

        // Duplicate documentHash guard remains intact across upgrade
        vm.prank(issuer1);
        vm.expectRevert(
            abi.encodeWithSelector(ICertificateRegistry.DuplicateDocumentHash.selector, HASH_VALID, seeded.validId)
        );
        upgraded.issueCertificate(HASH_VALID, "Alice Tan", "Duplicate", "CertiProof Academy", 0);
    }

    function test_upgrade_PreservesInitLockAndRawV2ImplementationLocked() public {
        Upgrades.upgradeProxy(address(registry), "CertificateRegistryV2.sol", "", owner);

        vm.prank(stranger);
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        registry.initialize(stranger);

        address v2Impl = Upgrades.getImplementationAddress(address(registry));
        vm.prank(stranger);
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        CertificateRegistryV2(v2Impl).initialize(stranger);

        vm.prank(owner);
        vm.expectRevert(ICertificateRegistry.OwnershipRenunciationDisabled.selector);
        registry.renounceOwnership();
    }

    function test_upgrade_PostUpgradeIssuanceRevocationAndRoleManagementWork() public {
        SeededState memory seeded = _seedPreUpgradeState();
        Upgrades.upgradeProxy(address(registry), "CertificateRegistryV2.sol", "", owner);

        CertificateRegistryV2 upgraded = CertificateRegistryV2(address(registry));

        // Sequential certificateId continues from pre-upgrade totalCertificates
        vm.prank(issuer1);
        uint256 newId =
            upgraded.issueCertificate(HASH_POST_UPGRADE, "Diana Wu", "UUPS Mastery", "CertiProof Academy", 0);
        assertEq(newId, 4);
        assertEq(upgraded.totalCertificates(), 4);

        // Pre-upgrade certificate can be revoked post-upgrade
        vm.prank(issuer1);
        upgraded.revokeCertificate(seeded.validId, "Post-upgrade administrative revocation");
        (ICertificateRegistry.CertificateStatus revokedStatus,) = upgraded.verifyById(seeded.validId);
        assertEq(uint256(revokedStatus), uint256(ICertificateRegistry.CertificateStatus.REVOKED));

        // Role management continues working post-upgrade
        vm.startPrank(owner);
        upgraded.grantIssuer(stranger);
        upgraded.revokeIssuer(issuer1);
        vm.stopPrank();

        assertTrue(upgraded.isIssuer(stranger));
        assertFalse(upgraded.isIssuer(issuer1));
    }
}

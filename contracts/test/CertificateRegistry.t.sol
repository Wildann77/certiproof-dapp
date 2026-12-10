// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {CertificateRegistry} from "../src/CertificateRegistry.sol";
import {
    ICertificateRegistry,
    MAX_COURSE_TITLE_BYTES,
    MAX_ISSUER_NAME_BYTES,
    MAX_RECIPIENT_NAME_BYTES,
    MAX_REVOCATION_REASON_BYTES
} from "../src/interfaces/ICertificateRegistry.sol";

contract CertificateRegistryTest is Test {
    CertificateRegistry internal implementation;
    CertificateRegistry internal registry;

    address internal owner = makeAddr("owner");
    address internal newOwner = makeAddr("newOwner");
    address internal issuer1 = makeAddr("issuer1");
    address internal issuer2 = makeAddr("issuer2");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant SAMPLE_HASH_1 = keccak256("certificate-doc-1");
    bytes32 internal constant SAMPLE_HASH_2 = keccak256("certificate-doc-2");

    function setUp() public {
        implementation = new CertificateRegistry();
        bytes memory initData = abi.encodeCall(ICertificateRegistry.initialize, (owner));
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        registry = CertificateRegistry(address(proxy));
    }

    function _repeatChar(uint256 length, bytes1 ch) internal pure returns (string memory) {
        bytes memory buf = new bytes(length);
        for (uint256 i = 0; i < length; ++i) {
            buf[i] = ch;
        }
        return string(buf);
    }

    function _grantIssuerAsOwner(address account) internal {
        vm.prank(owner);
        registry.grantIssuer(account);
    }

    function _issueSample(address issuerAddr, bytes32 docHash, uint64 expiresAt) internal returns (uint256) {
        vm.prank(issuerAddr);
        return
            registry.issueCertificate(
                docHash, "Alice Tan", "Solidity Security Bootcamp", "CertiProof Academy", expiresAt
            );
    }

    // -------------------------------------------------------------------------
    // Initialization & Init Lock
    // -------------------------------------------------------------------------

    function test_initialize_SetsOwnerAndZeroState() public view {
        assertEq(registry.owner(), owner);
        assertEq(registry.pendingOwner(), address(0));
        assertEq(registry.totalCertificates(), 0);
        assertFalse(registry.isIssuer(owner));
    }

    function test_initialize_RevertsWhenInitialOwnerIsZero() public {
        CertificateRegistry freshImpl = new CertificateRegistry();
        bytes memory initData = abi.encodeCall(ICertificateRegistry.initialize, (address(0)));

        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableInvalidOwner.selector, address(0)));
        new ERC1967Proxy(address(freshImpl), initData);
    }

    function test_initialize_RevertsOnReinitializationViaProxy() public {
        vm.prank(stranger);
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        registry.initialize(stranger);
    }

    function test_initialize_RevertsOnRawImplementationContract() public {
        vm.prank(stranger);
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        implementation.initialize(stranger);
    }

    // -------------------------------------------------------------------------
    // 2-Step Ownership & Renounce Lock
    // -------------------------------------------------------------------------

    function test_transferOwnership_RequiresTwoStepAcceptance() public {
        vm.expectEmit(true, true, false, false, address(registry));
        emit Ownable2StepUpgradeable.OwnershipTransferStarted(owner, newOwner);
        vm.prank(owner);
        registry.transferOwnership(newOwner);

        assertEq(registry.owner(), owner);
        assertEq(registry.pendingOwner(), newOwner);

        vm.expectEmit(true, true, false, false, address(registry));
        emit OwnableUpgradeable.OwnershipTransferred(owner, newOwner);
        vm.prank(newOwner);
        registry.acceptOwnership();

        assertEq(registry.owner(), newOwner);
        assertEq(registry.pendingOwner(), address(0));
    }

    function test_acceptOwnership_RevertsForNonPendingOwner() public {
        vm.prank(owner);
        registry.transferOwnership(newOwner);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, stranger));
        registry.acceptOwnership();
    }

    function test_transferOwnership_RevertsForNonOwner() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, stranger));
        registry.transferOwnership(newOwner);
    }

    function test_renounceOwnership_AlwaysReverts() public {
        vm.prank(owner);
        vm.expectRevert(ICertificateRegistry.OwnershipRenunciationDisabled.selector);
        registry.renounceOwnership();
        assertEq(registry.owner(), owner);
    }

    // -------------------------------------------------------------------------
    // Issuer Role Access Control
    // -------------------------------------------------------------------------

    function test_grantIssuer_SucceedsAndEmitsEvent() public {
        vm.expectEmit(true, true, false, false, address(registry));
        emit ICertificateRegistry.IssuerGranted(issuer1, owner);
        vm.prank(owner);
        registry.grantIssuer(issuer1);

        assertTrue(registry.isIssuer(issuer1));
    }

    function test_grantIssuer_RevertsForNonOwner() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, stranger));
        registry.grantIssuer(issuer1);
    }

    function test_grantIssuer_RevertsOnZeroAddress() public {
        vm.prank(owner);
        vm.expectRevert(ICertificateRegistry.ZeroAddress.selector);
        registry.grantIssuer(address(0));
    }

    function test_grantIssuer_RevertsWhenAlreadyIssuer() public {
        _grantIssuerAsOwner(issuer1);

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.AlreadyIssuer.selector, issuer1));
        registry.grantIssuer(issuer1);
    }

    function test_revokeIssuer_SucceedsAndEmitsEvent() public {
        _grantIssuerAsOwner(issuer1);

        vm.expectEmit(true, true, false, false, address(registry));
        emit ICertificateRegistry.IssuerRevoked(issuer1, owner);
        vm.prank(owner);
        registry.revokeIssuer(issuer1);

        assertFalse(registry.isIssuer(issuer1));
    }

    function test_revokeIssuer_RevertsForNonOwner() public {
        _grantIssuerAsOwner(issuer1);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, stranger));
        registry.revokeIssuer(issuer1);
    }

    function test_revokeIssuer_RevertsOnZeroAddress() public {
        vm.prank(owner);
        vm.expectRevert(ICertificateRegistry.ZeroAddress.selector);
        registry.revokeIssuer(address(0));
    }

    function test_revokeIssuer_RevertsWhenNotAnIssuer() public {
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.NotAnIssuer.selector, stranger));
        registry.revokeIssuer(stranger);
    }

    function test_revokeIssuer_BlocksNewIssuanceButPreservesExistingCertificates() public {
        _grantIssuerAsOwner(issuer1);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.prank(owner);
        registry.revokeIssuer(issuer1);

        vm.prank(issuer1);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.NotAuthorizedIssuer.selector, issuer1));
        registry.issueCertificate(SAMPLE_HASH_2, "Bob", "ZK Proofs", "CertiProof Academy", 0);

        (ICertificateRegistry.CertificateStatus byIdStatus, ICertificateRegistry.Certificate memory byIdCert) =
            registry.verifyById(certId);
        (ICertificateRegistry.CertificateStatus byHashStatus, ICertificateRegistry.Certificate memory byHashCert) =
            registry.verifyByHash(SAMPLE_HASH_1);

        assertEq(uint256(byIdStatus), uint256(ICertificateRegistry.CertificateStatus.VALID));
        assertEq(uint256(byHashStatus), uint256(ICertificateRegistry.CertificateStatus.VALID));
        assertEq(byIdCert.certificateId, certId);
        assertEq(byHashCert.certificateId, certId);
    }

    function test_owner_CannotIssueUnlessGrantedIssuer() public {
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.NotAuthorizedIssuer.selector, owner));
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", "Academy", 0);
    }

    // -------------------------------------------------------------------------
    // Certificate Issuance, Validation & Byte Limits
    // -------------------------------------------------------------------------

    function test_issueCertificate_SucceedsWithoutExpiry() public {
        _grantIssuerAsOwner(issuer1);
        uint64 issuedTime = uint64(block.timestamp);

        vm.expectEmit(true, true, true, true, address(registry));
        emit ICertificateRegistry.CertificateIssued(
            1, SAMPLE_HASH_1, issuer1, "Alice Tan", "Solidity Security Bootcamp", "CertiProof Academy", issuedTime, 0
        );

        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);
        assertEq(certId, 1);
        assertEq(registry.totalCertificates(), 1);

        (ICertificateRegistry.CertificateStatus status, ICertificateRegistry.Certificate memory cert) =
            registry.verifyByHash(SAMPLE_HASH_1);
        assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.VALID));
        assertEq(cert.certificateId, 1);
        assertEq(cert.documentHash, SAMPLE_HASH_1);
        assertEq(cert.issuer, issuer1);
        assertEq(cert.issuedAt, issuedTime);
        assertEq(cert.expiresAt, 0);
        assertFalse(cert.revoked);
        assertEq(cert.revokedAt, 0);
        assertEq(cert.recipientName, "Alice Tan");
        assertEq(cert.courseTitle, "Solidity Security Bootcamp");
        assertEq(cert.issuerName, "CertiProof Academy");
        assertEq(cert.revocationReason, "");
    }

    function test_issueCertificate_SucceedsAtMaxByteLengthsWithFutureExpiry() public {
        _grantIssuerAsOwner(issuer1);

        string memory maxRecipient = _repeatChar(MAX_RECIPIENT_NAME_BYTES, "r");
        string memory maxCourse = _repeatChar(MAX_COURSE_TITLE_BYTES, "c");
        string memory maxIssuer = _repeatChar(MAX_ISSUER_NAME_BYTES, "i");
        uint64 expiresAt = uint64(block.timestamp + 30 days);

        vm.prank(issuer1);
        uint256 certId = registry.issueCertificate(SAMPLE_HASH_1, maxRecipient, maxCourse, maxIssuer, expiresAt);
        assertEq(certId, 1);

        (ICertificateRegistry.CertificateStatus status, ICertificateRegistry.Certificate memory cert) =
            registry.verifyById(certId);
        assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.VALID));
        assertEq(cert.expiresAt, expiresAt);
        assertEq(bytes(cert.recipientName).length, MAX_RECIPIENT_NAME_BYTES);
        assertEq(bytes(cert.courseTitle).length, MAX_COURSE_TITLE_BYTES);
        assertEq(bytes(cert.issuerName).length, MAX_ISSUER_NAME_BYTES);
    }

    function test_issueCertificate_RevertsForNonIssuer() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.NotAuthorizedIssuer.selector, stranger));
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", "Academy", 0);
    }

    function test_issueCertificate_RevertsOnZeroDocumentHash() public {
        _grantIssuerAsOwner(issuer1);

        vm.prank(issuer1);
        vm.expectRevert(ICertificateRegistry.EmptyDocumentHash.selector);
        registry.issueCertificate(bytes32(0), "Alice", "Course", "Academy", 0);
    }

    function test_issueCertificate_RevertsOnDuplicateDocumentHash() public {
        _grantIssuerAsOwner(issuer1);
        _grantIssuerAsOwner(issuer2);

        uint256 firstId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.prank(issuer2);
        vm.expectRevert(
            abi.encodeWithSelector(ICertificateRegistry.DuplicateDocumentHash.selector, SAMPLE_HASH_1, firstId)
        );
        registry.issueCertificate(SAMPLE_HASH_1, "Bob", "Other Course", "Issuer Two", 0);
    }

    function test_issueCertificate_RevertsOnEmptyMetadataFields() public {
        _grantIssuerAsOwner(issuer1);

        vm.startPrank(issuer1);

        vm.expectRevert(ICertificateRegistry.EmptyRecipientName.selector);
        registry.issueCertificate(SAMPLE_HASH_1, "", "Course", "Academy", 0);

        vm.expectRevert(ICertificateRegistry.EmptyCourseTitle.selector);
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "", "Academy", 0);

        vm.expectRevert(ICertificateRegistry.EmptyIssuerName.selector);
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", "", 0);

        vm.stopPrank();
    }

    function test_issueCertificate_RevertsWhenMetadataExceedsByteLimit() public {
        _grantIssuerAsOwner(issuer1);

        string memory longRecipient = _repeatChar(MAX_RECIPIENT_NAME_BYTES + 1, "r");
        string memory longCourse = _repeatChar(MAX_COURSE_TITLE_BYTES + 1, "c");
        string memory longIssuer = _repeatChar(MAX_ISSUER_NAME_BYTES + 1, "i");

        vm.startPrank(issuer1);

        vm.expectRevert(
            abi.encodeWithSelector(
                ICertificateRegistry.RecipientNameTooLong.selector,
                MAX_RECIPIENT_NAME_BYTES + 1,
                MAX_RECIPIENT_NAME_BYTES
            )
        );
        registry.issueCertificate(SAMPLE_HASH_1, longRecipient, "Course", "Academy", 0);

        vm.expectRevert(
            abi.encodeWithSelector(
                ICertificateRegistry.CourseTitleTooLong.selector, MAX_COURSE_TITLE_BYTES + 1, MAX_COURSE_TITLE_BYTES
            )
        );
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", longCourse, "Academy", 0);

        vm.expectRevert(
            abi.encodeWithSelector(
                ICertificateRegistry.IssuerNameTooLong.selector, MAX_ISSUER_NAME_BYTES + 1, MAX_ISSUER_NAME_BYTES
            )
        );
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", longIssuer, 0);

        vm.stopPrank();
    }

    function test_issueCertificate_RevertsOnCurrentOrPastExpiresAt() public {
        _grantIssuerAsOwner(issuer1);
        vm.warp(1_700_000_000);
        uint64 nowTs = uint64(block.timestamp);

        vm.startPrank(issuer1);

        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.InvalidExpirationTimestamp.selector, nowTs, nowTs));
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", "Academy", nowTs);

        vm.expectRevert(
            abi.encodeWithSelector(ICertificateRegistry.InvalidExpirationTimestamp.selector, nowTs - 1, nowTs)
        );
        registry.issueCertificate(SAMPLE_HASH_1, "Alice", "Course", "Academy", nowTs - 1);

        vm.stopPrank();
    }

    // -------------------------------------------------------------------------
    // Verification State Machine (NOT_FOUND -> REVOKED -> EXPIRED -> VALID)
    // -------------------------------------------------------------------------

    function test_verify_ReturnsNotFoundForUnknownHashOrId() public view {
        (ICertificateRegistry.CertificateStatus idZeroStatus, ICertificateRegistry.Certificate memory idZeroCert) =
            registry.verifyById(0);
        (ICertificateRegistry.CertificateStatus idMissingStatus,) = registry.verifyById(999);
        (ICertificateRegistry.CertificateStatus hashMissingStatus, ICertificateRegistry.Certificate memory hashCert) =
            registry.verifyByHash(SAMPLE_HASH_1);

        assertEq(uint256(idZeroStatus), uint256(ICertificateRegistry.CertificateStatus.NOT_FOUND));
        assertEq(uint256(idMissingStatus), uint256(ICertificateRegistry.CertificateStatus.NOT_FOUND));
        assertEq(uint256(hashMissingStatus), uint256(ICertificateRegistry.CertificateStatus.NOT_FOUND));
        assertEq(idZeroCert.certificateId, 0);
        assertEq(hashCert.issuer, address(0));
    }

    function test_verify_TransitionsValidToExpiredAtExactTimestamp() public {
        _grantIssuerAsOwner(issuer1);
        vm.warp(1_700_000_000);
        uint64 expiresAt = uint64(block.timestamp + 100);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, expiresAt);

        vm.warp(expiresAt - 1);
        (ICertificateRegistry.CertificateStatus beforeExpiry,) = registry.verifyById(certId);
        assertEq(uint256(beforeExpiry), uint256(ICertificateRegistry.CertificateStatus.VALID));

        vm.warp(expiresAt);
        (ICertificateRegistry.CertificateStatus atExpiry,) = registry.verifyById(certId);
        assertEq(uint256(atExpiry), uint256(ICertificateRegistry.CertificateStatus.EXPIRED));

        vm.warp(expiresAt + 1);
        (ICertificateRegistry.CertificateStatus afterExpiry,) = registry.verifyByHash(SAMPLE_HASH_1);
        assertEq(uint256(afterExpiry), uint256(ICertificateRegistry.CertificateStatus.EXPIRED));
    }

    function test_verify_RevokedOverridesExpired() public {
        _grantIssuerAsOwner(issuer1);
        vm.warp(1_700_000_000);
        uint64 expiresAt = uint64(block.timestamp + 100);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, expiresAt);

        vm.warp(expiresAt + 50);
        (ICertificateRegistry.CertificateStatus expiredStatus,) = registry.verifyById(certId);
        assertEq(uint256(expiredStatus), uint256(ICertificateRegistry.CertificateStatus.EXPIRED));

        vm.prank(issuer1);
        registry.revokeCertificate(certId, "Superseded after expiration");

        (ICertificateRegistry.CertificateStatus revokedStatus, ICertificateRegistry.Certificate memory cert) =
            registry.verifyById(certId);
        assertEq(uint256(revokedStatus), uint256(ICertificateRegistry.CertificateStatus.REVOKED));
        assertTrue(cert.revoked);
    }

    // -------------------------------------------------------------------------
    // Revocation
    // -------------------------------------------------------------------------

    function test_revokeCertificate_OriginalIssuerCanRevokeAtMaxReasonLength() public {
        _grantIssuerAsOwner(issuer1);
        vm.warp(1_700_000_000);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.warp(1_700_001_000);
        string memory maxReason = _repeatChar(MAX_REVOCATION_REASON_BYTES, "x");

        vm.expectEmit(true, true, false, true, address(registry));
        emit ICertificateRegistry.CertificateRevoked(certId, issuer1, uint64(block.timestamp), maxReason);
        vm.prank(issuer1);
        registry.revokeCertificate(certId, maxReason);

        (ICertificateRegistry.CertificateStatus status, ICertificateRegistry.Certificate memory cert) =
            registry.verifyById(certId);
        assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.REVOKED));
        assertTrue(cert.revoked);
        assertEq(cert.revokedAt, uint64(block.timestamp));
        assertEq(cert.revocationReason, maxReason);
    }

    function test_revokeCertificate_OwnerCanRevokeAnyIssuerCertificate() public {
        _grantIssuerAsOwner(issuer1);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.expectEmit(true, true, false, true, address(registry));
        emit ICertificateRegistry.CertificateRevoked(certId, owner, uint64(block.timestamp), "Admin override");
        vm.prank(owner);
        registry.revokeCertificate(certId, "Admin override");

        (ICertificateRegistry.CertificateStatus status,) = registry.verifyByHash(SAMPLE_HASH_1);
        assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.REVOKED));
    }

    function test_revokeCertificate_RevertsForOtherIssuerOrStranger() public {
        _grantIssuerAsOwner(issuer1);
        _grantIssuerAsOwner(issuer2);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.prank(issuer2);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.UnauthorizedRevoker.selector, issuer2, certId));
        registry.revokeCertificate(certId, "Unauthorized issuer attempt");

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.UnauthorizedRevoker.selector, stranger, certId));
        registry.revokeCertificate(certId, "Stranger attempt");
    }

    function test_revokeCertificate_RevertsOnUnknownCertificateId() public {
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.CertificateNotFound.selector, 42));
        registry.revokeCertificate(42, "Does not exist");
    }

    function test_revokeCertificate_RevertsWhenAlreadyRevoked() public {
        _grantIssuerAsOwner(issuer1);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);

        vm.prank(issuer1);
        registry.revokeCertificate(certId, "First revocation");

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.CertificateAlreadyRevoked.selector, certId));
        registry.revokeCertificate(certId, "Second revocation");
    }

    function test_revokeCertificate_RevertsOnEmptyOrOversizedReason() public {
        _grantIssuerAsOwner(issuer1);
        uint256 certId = _issueSample(issuer1, SAMPLE_HASH_1, 0);
        string memory tooLongReason = _repeatChar(MAX_REVOCATION_REASON_BYTES + 1, "x");

        vm.startPrank(issuer1);

        vm.expectRevert(ICertificateRegistry.EmptyRevocationReason.selector);
        registry.revokeCertificate(certId, "");

        vm.expectRevert(
            abi.encodeWithSelector(
                ICertificateRegistry.RevocationReasonTooLong.selector,
                MAX_REVOCATION_REASON_BYTES + 1,
                MAX_REVOCATION_REASON_BYTES
            )
        );
        registry.revokeCertificate(certId, tooLongReason);

        vm.stopPrank();
    }

    // -------------------------------------------------------------------------
    // Fuzz Tests
    // -------------------------------------------------------------------------

    function testFuzz_issueAndVerify_RespectsExpiryAndPreventsDuplicateHash(
        bytes32 docHash,
        uint64 ttl,
        uint64 timeAdvance
    ) public {
        vm.assume(docHash != bytes32(0));
        uint64 boundedTtl = uint64(bound(ttl, 1, 3650 days));
        uint64 boundedAdvance = uint64(bound(timeAdvance, 0, 4000 days));

        _grantIssuerAsOwner(issuer1);
        vm.warp(1_700_000_000);
        uint64 expiresAt = uint64(block.timestamp) + boundedTtl;

        uint256 certId = _issueSample(issuer1, docHash, expiresAt);
        assertEq(certId, 1);

        vm.prank(issuer1);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.DuplicateDocumentHash.selector, docHash, certId));
        registry.issueCertificate(docHash, "Duplicate", "Course", "Academy", 0);

        vm.warp(uint64(block.timestamp) + boundedAdvance);
        (ICertificateRegistry.CertificateStatus status,) = registry.verifyByHash(docHash);

        if (block.timestamp >= expiresAt) {
            assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.EXPIRED));
        } else {
            assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.VALID));
        }
    }

    function testFuzz_accessControl_NonOwnerCannotAdminister(address caller, address target) public {
        vm.assume(caller != owner && caller != address(0));
        vm.assume(target != address(0));

        vm.startPrank(caller);

        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, caller));
        registry.grantIssuer(target);

        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, caller));
        registry.revokeIssuer(target);

        vm.expectRevert(abi.encodeWithSelector(OwnableUpgradeable.OwnableUnauthorizedAccount.selector, caller));
        registry.transferOwnership(target);

        vm.stopPrank();
    }

    function testFuzz_accessControl_NonIssuerCannotIssue(address caller, bytes32 docHash) public {
        vm.assume(caller != address(0));
        vm.assume(!registry.isIssuer(caller));
        vm.assume(docHash != bytes32(0));

        vm.prank(caller);
        vm.expectRevert(abi.encodeWithSelector(ICertificateRegistry.NotAuthorizedIssuer.selector, caller));
        registry.issueCertificate(docHash, "Alice", "Course", "Academy", 0);
    }
}

contract CertificateRegistryHandler is Test {
    // Bound at deployment to avoid redundant SLOADs in invariant fuzz runs.
    CertificateRegistry public immutable registry;
    // Fixed admin actor initialized in constructor for handler-only governance calls.
    address public immutable owner;

    address[] public actors;
    mapping(address => bool) public ghostIsIssuer;
    mapping(bytes32 => uint256) public ghostHashToId;
    mapping(uint256 => bool) public ghostRevoked;
    uint256 public ghostTotalIssued;
    uint256 private nonce;

    constructor(CertificateRegistry _registry, address _owner) {
        registry = _registry;
        owner = _owner;
        actors.push(makeAddr("actor0"));
        actors.push(makeAddr("actor1"));
        actors.push(makeAddr("actor2"));
    }

    function _actorAt(uint256 seed) internal view returns (address) {
        return actors[seed % actors.length];
    }

    function grantIssuer(uint256 actorSeed) external {
        address target = _actorAt(actorSeed);
        if (ghostIsIssuer[target]) return;

        vm.prank(owner);
        registry.grantIssuer(target);
        ghostIsIssuer[target] = true;
    }

    function revokeIssuer(uint256 actorSeed) external {
        address target = _actorAt(actorSeed);
        if (!ghostIsIssuer[target]) return;

        vm.prank(owner);
        registry.revokeIssuer(target);
        ghostIsIssuer[target] = false;
    }

    function issueCertificate(uint256 actorSeed, uint64 ttlSeed) external {
        address issuer = _actorAt(actorSeed);
        if (!ghostIsIssuer[issuer]) return;

        bytes32 docHash = keccak256(abi.encodePacked("cert", ++nonce));
        uint64 expiresAt = ttlSeed % 2 == 0 ? 0 : uint64(block.timestamp + bound(ttlSeed, 1, 365 days));

        vm.prank(issuer);
        uint256 certId = registry.issueCertificate(docHash, "Recipient", "Course", "Academy", expiresAt);

        ghostTotalIssued += 1;
        ghostHashToId[docHash] = certId;
    }

    function revokeCertificate(uint256 idSeed, bool asOwner) external {
        if (ghostTotalIssued == 0) return;
        uint256 certId = bound(idSeed, 1, ghostTotalIssued);
        if (ghostRevoked[certId]) return;

        (, ICertificateRegistry.Certificate memory cert) = registry.verifyById(certId);
        address caller = asOwner ? owner : cert.issuer;

        vm.prank(caller);
        registry.revokeCertificate(certId, "Invariant handler revocation");
        ghostRevoked[certId] = true;
    }

    function warpTime(uint64 deltaSeed) external {
        uint64 delta = uint64(bound(deltaSeed, 0, 30 days));
        vm.warp(block.timestamp + delta);
    }
}

contract CertificateRegistryInvariantTest is StdInvariant, Test {
    CertificateRegistry internal registry;
    CertificateRegistryHandler internal handler;
    address internal owner = makeAddr("invariantOwner");

    function setUp() public {
        vm.warp(1_700_000_000);
        CertificateRegistry impl = new CertificateRegistry();
        bytes memory initData = abi.encodeCall(ICertificateRegistry.initialize, (owner));
        ERC1967Proxy proxy = new ERC1967Proxy(address(impl), initData);
        registry = CertificateRegistry(address(proxy));

        handler = new CertificateRegistryHandler(registry, owner);
        targetContract(address(handler));

        bytes4[] memory selectors = new bytes4[](5);
        selectors[0] = CertificateRegistryHandler.grantIssuer.selector;
        selectors[1] = CertificateRegistryHandler.revokeIssuer.selector;
        selectors[2] = CertificateRegistryHandler.issueCertificate.selector;
        selectors[3] = CertificateRegistryHandler.revokeCertificate.selector;
        selectors[4] = CertificateRegistryHandler.warpTime.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    function invariant_totalCertificatesMatchesGhost() public view {
        assertEq(registry.totalCertificates(), handler.ghostTotalIssued());
    }

    function invariant_ownerNeverZero() public view {
        assertTrue(registry.owner() != address(0));
    }

    function invariant_issuedCertificatesConsistentAndRevocationPermanent() public view {
        uint256 count = registry.totalCertificates();
        for (uint256 id = 1; id <= count; ++id) {
            (ICertificateRegistry.CertificateStatus status, ICertificateRegistry.Certificate memory cert) =
                registry.verifyById(id);

            assertTrue(status != ICertificateRegistry.CertificateStatus.NOT_FOUND);
            assertEq(cert.certificateId, id);
            assertEq(handler.ghostHashToId(cert.documentHash), id);
            assertTrue(cert.issuedAt > 0);

            if (handler.ghostRevoked(id)) {
                assertEq(uint256(status), uint256(ICertificateRegistry.CertificateStatus.REVOKED));
                assertTrue(cert.revoked);
            }
        }
    }
}

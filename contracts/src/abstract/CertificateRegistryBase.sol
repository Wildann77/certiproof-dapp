// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {
    ICertificateRegistry,
    MAX_COURSE_TITLE_BYTES,
    MAX_ISSUER_NAME_BYTES,
    MAX_RECIPIENT_NAME_BYTES,
    MAX_REVOCATION_REASON_BYTES
} from "../interfaces/ICertificateRegistry.sol";

/**
 * @title CertificateRegistryBase
 * @notice Shared upgradeable storage, access control, and certificate lifecycle logic for CertificateRegistry versions.
 * @dev Uses ERC-7201 namespaced storage to prevent storage slot collisions across UUPS proxy upgrades.
 */
abstract contract CertificateRegistryBase is
    Initializable,
    Ownable2StepUpgradeable,
    UUPSUpgradeable,
    ICertificateRegistry
{
    /// @custom:storage-location erc7201:certiproof.storage.CertificateRegistry
    struct CertificateRegistryStorage {
        uint256 totalCertificates;
        mapping(address account => bool authorized) issuers;
        mapping(uint256 certificateId => Certificate certificate) certificates;
        mapping(bytes32 documentHash => uint256 certificateId) hashToCertificateId;
    }

    // Constant ERC-7201 namespace slot (`keccak256(abi.encode(uint256(keccak256("certiproof.storage.CertificateRegistry")) - 1)) & ~bytes32(uint256(0xff))`) to isolate registry state during UUPS upgrades.
    bytes32 private constant CERTIFICATE_REGISTRY_STORAGE_LOCATION =
        0x091b0a13c57da18d839d453525d4cd95c10e46e2a0acc7640475fec588d21a00;

    /// @dev Restricts issuance to addresses explicitly granted Authorized Issuer status.
    modifier onlyAuthorizedIssuer() {
        _checkAuthorizedIssuer();
        _;
    }

    /**
     * @notice Initializes ownership and 2-step ownership state for concrete registry implementations.
     * @param initialOwner Address assigned initial contract ownership.
     */
    function __CertificateRegistry_init(address initialOwner) internal onlyInitializing {
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
    }

    /// @inheritdoc ICertificateRegistry
    function grantIssuer(address issuer) external override onlyOwner {
        if (issuer == address(0)) revert ZeroAddress();

        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        if ($.issuers[issuer]) revert AlreadyIssuer(issuer);

        $.issuers[issuer] = true;
        emit IssuerGranted(issuer, _msgSender());
    }

    /// @inheritdoc ICertificateRegistry
    function revokeIssuer(address issuer) external override onlyOwner {
        if (issuer == address(0)) revert ZeroAddress();

        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        if (!$.issuers[issuer]) revert NotAnIssuer(issuer);

        $.issuers[issuer] = false;
        emit IssuerRevoked(issuer, _msgSender());
    }

    /// @inheritdoc ICertificateRegistry
    function isIssuer(address account) external view override returns (bool) {
        return _getCertificateRegistryStorage().issuers[account];
    }

    /// @inheritdoc ICertificateRegistry
    function issueCertificate(
        bytes32 documentHash,
        string calldata recipientName,
        string calldata courseTitle,
        string calldata issuerName,
        uint64 expiresAt
    ) external override onlyAuthorizedIssuer returns (uint256 certificateId) {
        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        _validateIssuance($, documentHash, recipientName, courseTitle, issuerName, expiresAt);

        certificateId = ++$.totalCertificates;
        _recordCertificate($, certificateId, documentHash, recipientName, courseTitle, issuerName, expiresAt);
    }

    /// @inheritdoc ICertificateRegistry
    function revokeCertificate(uint256 certificateId, string calldata reason) external override {
        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        Certificate storage cert = $.certificates[certificateId];
        if (cert.certificateId == 0) revert CertificateNotFound(certificateId);

        address caller = _msgSender();
        if (caller != owner() && caller != cert.issuer) {
            revert UnauthorizedRevoker(caller, certificateId);
        }
        if (cert.revoked) revert CertificateAlreadyRevoked(certificateId);

        uint256 reasonLength = bytes(reason).length;
        if (reasonLength == 0) revert EmptyRevocationReason();
        if (reasonLength > MAX_REVOCATION_REASON_BYTES) {
            revert RevocationReasonTooLong(reasonLength, MAX_REVOCATION_REASON_BYTES);
        }

        uint64 revokedAt = uint64(block.timestamp);
        cert.revoked = true;
        cert.revokedAt = revokedAt;
        cert.revocationReason = reason;

        emit CertificateRevoked(certificateId, caller, revokedAt, reason);
    }

    /// @inheritdoc ICertificateRegistry
    function verifyByHash(bytes32 documentHash)
        external
        view
        override
        returns (CertificateStatus status, Certificate memory certificate)
    {
        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        return _evaluateCertificate($.certificates[$.hashToCertificateId[documentHash]]);
    }

    /// @inheritdoc ICertificateRegistry
    function verifyById(uint256 certificateId)
        external
        view
        override
        returns (CertificateStatus status, Certificate memory certificate)
    {
        CertificateRegistryStorage storage $ = _getCertificateRegistryStorage();
        return _evaluateCertificate($.certificates[certificateId]);
    }

    /// @inheritdoc ICertificateRegistry
    function totalCertificates() external view override returns (uint256) {
        return _getCertificateRegistryStorage().totalCertificates;
    }

    /**
     * @notice Disabled to prevent stranding the upgradeable registry without an admin.
     */
    function renounceOwnership() public pure override {
        revert OwnershipRenunciationDisabled();
    }

    /**
     * @notice Authorizes UUPS implementation upgrades exclusively for the current owner.
     */
    function _authorizeUpgrade(
        address /* newImplementation */
    )
        internal
        override
        onlyOwner
    {}

    function _checkAuthorizedIssuer() private view {
        address sender = _msgSender();
        if (!_getCertificateRegistryStorage().issuers[sender]) {
            revert NotAuthorizedIssuer(sender);
        }
    }

    function _validateIssuance(
        CertificateRegistryStorage storage $,
        bytes32 documentHash,
        string calldata recipientName,
        string calldata courseTitle,
        string calldata issuerName,
        uint64 expiresAt
    ) private view {
        if (documentHash == bytes32(0)) revert EmptyDocumentHash();

        uint256 existingId = $.hashToCertificateId[documentHash];
        if (existingId != 0) revert DuplicateDocumentHash(documentHash, existingId);

        _validateMetadata(recipientName, courseTitle, issuerName);

        uint64 currentTimestamp = uint64(block.timestamp);
        if (expiresAt != 0 && expiresAt <= currentTimestamp) {
            revert InvalidExpirationTimestamp(expiresAt, currentTimestamp);
        }
    }

    function _recordCertificate(
        CertificateRegistryStorage storage $,
        uint256 certificateId,
        bytes32 documentHash,
        string calldata recipientName,
        string calldata courseTitle,
        string calldata issuerName,
        uint64 expiresAt
    ) private {
        address issuer = _msgSender();
        uint64 issuedAt = uint64(block.timestamp);

        Certificate storage cert = $.certificates[certificateId];
        cert.certificateId = certificateId;
        cert.documentHash = documentHash;
        cert.issuer = issuer;
        cert.issuedAt = issuedAt;
        cert.expiresAt = expiresAt;
        cert.issuerName = issuerName;
        cert.recipientName = recipientName;
        cert.courseTitle = courseTitle;

        $.hashToCertificateId[documentHash] = certificateId;

        emit CertificateIssued(
            certificateId, documentHash, issuer, recipientName, courseTitle, issuerName, issuedAt, expiresAt
        );
    }

    function _validateMetadata(string calldata recipientName, string calldata courseTitle, string calldata issuerName)
        private
        pure
    {
        uint256 recipientLength = bytes(recipientName).length;
        if (recipientLength == 0) revert EmptyRecipientName();
        if (recipientLength > MAX_RECIPIENT_NAME_BYTES) {
            revert RecipientNameTooLong(recipientLength, MAX_RECIPIENT_NAME_BYTES);
        }

        uint256 courseLength = bytes(courseTitle).length;
        if (courseLength == 0) revert EmptyCourseTitle();
        if (courseLength > MAX_COURSE_TITLE_BYTES) {
            revert CourseTitleTooLong(courseLength, MAX_COURSE_TITLE_BYTES);
        }

        uint256 issuerLength = bytes(issuerName).length;
        if (issuerLength == 0) revert EmptyIssuerName();
        if (issuerLength > MAX_ISSUER_NAME_BYTES) {
            revert IssuerNameTooLong(issuerLength, MAX_ISSUER_NAME_BYTES);
        }
    }

    function _evaluateCertificate(Certificate storage cert)
        private
        view
        returns (CertificateStatus status, Certificate memory certificate)
    {
        if (cert.certificateId == 0) {
            return (CertificateStatus.NOT_FOUND, certificate);
        }

        certificate = cert;
        if (cert.revoked) {
            return (CertificateStatus.REVOKED, certificate);
        }
        if (cert.expiresAt != 0 && block.timestamp >= cert.expiresAt) {
            return (CertificateStatus.EXPIRED, certificate);
        }
        return (CertificateStatus.VALID, certificate);
    }

    function _getCertificateRegistryStorage() private pure returns (CertificateRegistryStorage storage $) {
        // Inline assembly binds the storage pointer to the deterministic ERC-7201 namespace slot.
        assembly {
            $.slot := CERTIFICATE_REGISTRY_STORAGE_LOCATION
        }
    }
}

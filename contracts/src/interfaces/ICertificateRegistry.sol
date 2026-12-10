// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Maximum UTF-8 byte length for issuer display names stored on-chain.
uint256 constant MAX_ISSUER_NAME_BYTES = 128;

// Maximum UTF-8 byte length for recipient names stored on-chain.
uint256 constant MAX_RECIPIENT_NAME_BYTES = 128;

// Maximum UTF-8 byte length for course or program titles stored on-chain.
uint256 constant MAX_COURSE_TITLE_BYTES = 256;

// Maximum UTF-8 byte length for certificate revocation reasons stored on-chain.
uint256 constant MAX_REVOCATION_REASON_BYTES = 256;

/**
 * @title ICertificateRegistry
 * @notice Public interface for the CertiProof UUPS upgradeable certificate registry.
 */
interface ICertificateRegistry {
    /**
     * @notice Dynamic verification status evaluated on read.
     * @dev Priority order: NOT_FOUND -> REVOKED -> EXPIRED -> VALID.
     */
    enum CertificateStatus {
        NOT_FOUND,
        VALID,
        REVOKED,
        EXPIRED
    }

    /**
     * @notice On-chain certificate record.
     */
    struct Certificate {
        uint256 certificateId;
        bytes32 documentHash;
        address issuer;
        uint64 issuedAt;
        bool revoked;
        uint64 expiresAt;
        uint64 revokedAt;
        string issuerName;
        string recipientName;
        string courseTitle;
        string revocationReason;
    }

    /// @notice Thrown when an expected non-zero address is `address(0)`.
    error ZeroAddress();

    /// @notice Thrown when granting issuer role to an account that is already an active issuer.
    error AlreadyIssuer(address issuer);

    /// @notice Thrown when revoking issuer role from an account that is not an active issuer.
    error NotAnIssuer(address issuer);

    /// @notice Thrown when a caller without active issuer status attempts to issue a certificate.
    error NotAuthorizedIssuer(address caller);

    /// @notice Thrown when a caller is neither contract owner nor the original issuer of `certificateId`.
    error UnauthorizedRevoker(address caller, uint256 certificateId);

    /// @notice Thrown when attempting to renounce ownership on the UUPS registry.
    error OwnershipRenunciationDisabled();

    /// @notice Thrown when `documentHash` is `bytes32(0)`.
    error EmptyDocumentHash();

    /// @notice Thrown when `documentHash` has already been registered under `existingCertificateId`.
    error DuplicateDocumentHash(bytes32 documentHash, uint256 existingCertificateId);

    /// @notice Thrown when a non-zero `expiresAt` is not strictly in the future relative to `currentTimestamp`.
    error InvalidExpirationTimestamp(uint64 expiresAt, uint64 currentTimestamp);

    /// @notice Thrown when `issuerName` is empty.
    error EmptyIssuerName();

    /// @notice Thrown when `recipientName` is empty.
    error EmptyRecipientName();

    /// @notice Thrown when `courseTitle` is empty.
    error EmptyCourseTitle();

    /// @notice Thrown when `reason` for revocation is empty.
    error EmptyRevocationReason();

    /// @notice Thrown when `issuerName` exceeds `MAX_ISSUER_NAME_BYTES`.
    error IssuerNameTooLong(uint256 length, uint256 maxLength);

    /// @notice Thrown when `recipientName` exceeds `MAX_RECIPIENT_NAME_BYTES`.
    error RecipientNameTooLong(uint256 length, uint256 maxLength);

    /// @notice Thrown when `courseTitle` exceeds `MAX_COURSE_TITLE_BYTES`.
    error CourseTitleTooLong(uint256 length, uint256 maxLength);

    /// @notice Thrown when `reason` exceeds `MAX_REVOCATION_REASON_BYTES`.
    error RevocationReasonTooLong(uint256 length, uint256 maxLength);

    /// @notice Thrown when `certificateId` does not correspond to any issued certificate.
    error CertificateNotFound(uint256 certificateId);

    /// @notice Thrown when attempting to revoke a certificate that is already revoked.
    error CertificateAlreadyRevoked(uint256 certificateId);

    /**
     * @notice Emitted when an account is granted Authorized Issuer privileges.
     * @param issuer Address granted issuer privileges.
     * @param grantedBy Owner address that executed the grant.
     */
    event IssuerGranted(address indexed issuer, address indexed grantedBy);

    /**
     * @notice Emitted when an account has its Authorized Issuer privileges revoked.
     * @param issuer Address whose issuer privileges were revoked.
     * @param revokedBy Owner address that executed the revocation.
     */
    event IssuerRevoked(address indexed issuer, address indexed revokedBy);

    /**
     * @notice Emitted when a new certificate is recorded on-chain.
     * @dev `certificateId` and `documentHash` are indexed alongside `issuer` (3-topic EVM limit) for off-chain log filtering.
     * @param certificateId Unique sequential certificate identifier.
     * @param documentHash SHA-256 digest of the certificate document.
     * @param issuer Address of the Authorized Issuer that issued the certificate.
     * @param recipientName Public recipient name.
     * @param courseTitle Public course or program title.
     * @param issuerName Public issuer institution name.
     * @param issuedAt Block timestamp when the certificate was issued.
     * @param expiresAt Optional expiration timestamp (`0` if non-expiring).
     */
    event CertificateIssued(
        uint256 indexed certificateId,
        bytes32 indexed documentHash,
        address indexed issuer,
        string recipientName,
        string courseTitle,
        string issuerName,
        uint64 issuedAt,
        uint64 expiresAt
    );

    /**
     * @notice Emitted when an existing certificate is permanently revoked.
     * @dev `certificateId` is indexed for direct audit log filtering by certificate.
     * @param certificateId Identifier of the revoked certificate.
     * @param revokedBy Owner or original issuer who executed the revocation.
     * @param revokedAt Block timestamp when revocation occurred.
     * @param reason Public explanation for revocation.
     */
    event CertificateRevoked(uint256 indexed certificateId, address indexed revokedBy, uint64 revokedAt, string reason);

    /**
     * @notice Initializes the upgradeable proxy with `initialOwner` as Super Admin.
     * @param initialOwner Address assigned initial contract ownership.
     */
    function initialize(address initialOwner) external;

    /**
     * @notice Grants Authorized Issuer status to `issuer`.
     * @param issuer Address to authorize for certificate issuance.
     */
    function grantIssuer(address issuer) external;

    /**
     * @notice Revokes Authorized Issuer status from `issuer`.
     * @param issuer Address whose issuance privileges are removed.
     */
    function revokeIssuer(address issuer) external;

    /**
     * @notice Returns whether `account` is currently an Authorized Issuer.
     * @param account Address to check.
     * @return True if `account` can issue certificates.
     */
    function isIssuer(address account) external view returns (bool);

    /**
     * @notice Issues a new certificate for a client-computed SHA-256 `documentHash`.
     * @param documentHash Non-zero SHA-256 digest of the certificate file.
     * @param recipientName Recipient name (1..128 bytes).
     * @param courseTitle Course or program title (1..256 bytes).
     * @param issuerName Issuer institution name (1..128 bytes).
     * @param expiresAt Optional Unix timestamp in seconds (`0` for no expiration, otherwise strictly `> block.timestamp`).
     * @return certificateId Newly assigned sequential certificate identifier.
     */
    function issueCertificate(
        bytes32 documentHash,
        string calldata recipientName,
        string calldata courseTitle,
        string calldata issuerName,
        uint64 expiresAt
    ) external returns (uint256 certificateId);

    /**
     * @notice Permanently revokes a certificate with a mandatory public reason.
     * @param certificateId Identifier of the certificate to revoke.
     * @param reason Non-empty public revocation reason (1..256 bytes).
     */
    function revokeCertificate(uint256 certificateId, string calldata reason) external;

    /**
     * @notice Looks up and evaluates certificate status by `documentHash`.
     * @param documentHash SHA-256 digest of the document being verified.
     * @return status Evaluated `CertificateStatus`.
     * @return certificate Stored certificate record (zeroed if `NOT_FOUND`).
     */
    function verifyByHash(bytes32 documentHash)
        external
        view
        returns (CertificateStatus status, Certificate memory certificate);

    /**
     * @notice Looks up and evaluates certificate status by `certificateId`.
     * @param certificateId Sequential certificate identifier.
     * @return status Evaluated `CertificateStatus`.
     * @return certificate Stored certificate record (zeroed if `NOT_FOUND`).
     */
    function verifyById(uint256 certificateId)
        external
        view
        returns (CertificateStatus status, Certificate memory certificate);

    /**
     * @notice Returns the total number of certificates issued so far.
     * @return Total issued certificate count.
     */
    function totalCertificates() external view returns (uint256);
}

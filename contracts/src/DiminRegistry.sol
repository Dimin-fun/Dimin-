// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Append-only manifest commitments. Publisher trust is established off-chain.
contract DiminRegistry {
    struct Record {
        bytes32 manifestSha256;
        uint256 registeredAtBlock;
    }

    error ZeroReleaseId();
    error ZeroManifestDigest();
    error AlreadyRegistered();

    event Registered(address indexed publisher, bytes32 indexed releaseId, bytes32 indexed manifestSha256);

    mapping(address publisher => mapping(bytes32 releaseId => Record)) private records;

    /// @dev Use the catalog slug and full lowercase immutable upstream revision.
    function deriveReleaseId(string calldata slug, string calldata revision) external pure returns (bytes32) {
        return keccak256(abi.encode("dimin.release.v1", slug, revision));
    }

    function register(bytes32 releaseId, bytes32 manifestSha256) external {
        if (releaseId == bytes32(0)) revert ZeroReleaseId();
        if (manifestSha256 == bytes32(0)) revert ZeroManifestDigest();
        Record storage entry = records[msg.sender][releaseId];
        if (entry.manifestSha256 != bytes32(0)) revert AlreadyRegistered();
        entry.manifestSha256 = manifestSha256;
        entry.registeredAtBlock = block.number;
        emit Registered(msg.sender, releaseId, manifestSha256);
    }

    /// @return manifestSha256 Zero indicates an absent commitment.
    /// @return registeredAtBlock The block containing the registration.
    function lookup(address publisher, bytes32 releaseId)
        external
        view
        returns (bytes32 manifestSha256, uint256 registeredAtBlock)
    {
        Record storage entry = records[publisher][releaseId];
        return (entry.manifestSha256, entry.registeredAtBlock);
    }

    function verify(address publisher, bytes32 releaseId, bytes32 expectedSha256) external view returns (bool) {
        return expectedSha256 != bytes32(0) && records[publisher][releaseId].manifestSha256 == expectedSha256;
    }
}

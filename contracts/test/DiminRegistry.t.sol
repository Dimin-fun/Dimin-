// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {DiminRegistry} from "../src/DiminRegistry.sol";

interface Vm {
    function expectRevert(bytes4 error) external;
    function expectEmit(bool, bool, bool, bool, address) external;
    function prank(address sender) external;
    function roll(uint256 height) external;
    function getBlockNumber() external view returns (uint256);
}

contract RegistryTest {
    Vm private constant VM = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    DiminRegistry private registry;
    bytes32 private constant ID = 0x9afd8d363e5ccf768a606e9c78e5f823e56dd2cc4f680583afdcd59d400e9335;
    bytes32 private constant DIGEST = bytes32(uint256(17));

    function setUp() public {
        registry = new DiminRegistry();
    }

    function testViemVector() public view {
        assert(registry.deriveReleaseId("qwen-qwen2-5-0-5b-instruct", "7ae557604adf67be50417f59c2c2f167def9a775") == ID);
    }

    function testRegisterAndRead() public {
        assert(!registry.verify(address(this), ID, bytes32(0)));
        VM.expectEmit(true, true, true, true, address(registry));
        emit DiminRegistry.Registered(address(this), ID, DIGEST);
        registry.register(ID, DIGEST);
        (bytes32 digest, uint256 height) = registry.lookup(address(this), ID);
        assert(digest == DIGEST && height == block.number);
        assert(registry.verify(address(this), ID, DIGEST));
        assert(!registry.verify(address(this), ID, ~DIGEST));
    }

    function testZeroValues() public {
        VM.expectRevert(DiminRegistry.ZeroReleaseId.selector);
        registry.register(bytes32(0), DIGEST);
        VM.expectRevert(DiminRegistry.ZeroManifestDigest.selector);
        registry.register(ID, bytes32(0));
        registry.register(ID, DIGEST);
    }

    function testDuplicateAndOverwrite() public {
        registry.register(ID, DIGEST);
        VM.expectRevert(DiminRegistry.AlreadyRegistered.selector);
        registry.register(ID, DIGEST);
        VM.expectRevert(DiminRegistry.AlreadyRegistered.selector);
        registry.register(ID, ~DIGEST);
        assert(registry.verify(address(this), ID, DIGEST));
    }

    function testNonpayableAndNoFallback() public {
        assert(address(this).balance > 0);
        (bool accepted,) = address(registry).call{value: 1}(abi.encodeCall(registry.register, (ID, DIGEST)));
        assert(!accepted);
        (accepted,) = address(registry).call{value: 1}("");
        assert(!accepted);
        (accepted,) = address(registry).call(hex"ffffffff");
        assert(!accepted);
        assert(!registry.verify(address(this), ID, DIGEST));
    }

    function testFuzzPublisherSeparation(address other, bytes32 id, bytes32 digest) public {
        if (other == address(this) || other == address(0) || id == 0 || digest == 0) return;
        registry.register(id, digest);
        assert(!registry.verify(other, id, digest));
        VM.prank(other);
        registry.register(id, DIGEST);
        assert(registry.verify(other, id, DIGEST));
        assert(registry.verify(address(this), id, digest));
    }

    function testFuzzDistinctReleases(bytes32 first, bytes32 second) public {
        if (first == second || first == 0 || second == 0) return;
        registry.register(first, DIGEST);
        registry.register(second, ~DIGEST);
        assert(registry.verify(address(this), first, DIGEST));
        assert(registry.verify(address(this), second, ~DIGEST));
    }
}

// A deliberately small key space exercises repeat writes across blocks.
contract Handler {
    Vm private constant VM = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    DiminRegistry private immutable registry;
    mapping(uint256 => bytes32) public first;
    mapping(uint256 => uint256) public height;

    constructor(DiminRegistry target) {
        registry = target;
    }

    function attempt(uint8 slot, bytes32 digest) external {
        uint256 key = 1 + (slot % 8);
        uint256 next = VM.getBlockNumber() + 1;
        VM.roll(next);
        try registry.register(bytes32(key), digest) {
            assert(first[key] == 0 && digest != 0);
            first[key] = digest;
            height[key] = next;
        } catch (bytes memory reason) {
            assert(
                bytes4(reason)
                    == (digest == 0
                            ? DiminRegistry.ZeroManifestDigest.selector
                            : DiminRegistry.AlreadyRegistered.selector)
            );
            assert(digest == 0 || first[key] != 0);
        }
    }
}

contract ImmutabilityTest {
    DiminRegistry private registry;
    Handler private handler;

    function setUp() public {
        registry = new DiminRegistry();
        handler = new Handler(registry);
    }

    // Foundry probes each optional targeting filter. Empty lists leave the handler unrestricted.
    struct Selector {
        address addr;
        bytes4[] selectors;
    }

    struct ArtifactSelector {
        string artifact;
        bytes4[] selectors;
    }

    struct Interface {
        address addr;
        string[] artifacts;
    }

    function targetArtifactSelectors() external pure returns (ArtifactSelector[] memory) {
        return new ArtifactSelector[](0);
    }

    function targetArtifacts() external pure returns (string[] memory) {
        return new string[](0);
    }

    function excludeArtifacts() external pure returns (string[] memory) {
        return new string[](0);
    }

    function targetSenders() external pure returns (address[] memory) {
        return new address[](0);
    }

    function excludeSenders() external pure returns (address[] memory) {
        return new address[](0);
    }

    function excludeContracts() external pure returns (address[] memory) {
        return new address[](0);
    }

    function targetInterfaces() external pure returns (Interface[] memory) {
        return new Interface[](0);
    }

    function targetSelectors() external pure returns (Selector[] memory) {
        return new Selector[](0);
    }

    function excludeSelectors() external pure returns (Selector[] memory) {
        return new Selector[](0);
    }

    function targetContracts() external view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function invariant_firstCommitmentNeverChanges() public view {
        for (uint256 i = 1; i <= 8; ++i) {
            (bytes32 digest, uint256 height) = registry.lookup(address(handler), bytes32(i));
            assert(digest == handler.first(i) && height == handler.height(i));
        }
    }
}

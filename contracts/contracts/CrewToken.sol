// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title Crewtopia Crew Token ($CREW)
/// @notice Hold-to-unlock utility for Crewtopia hires. Fixed supply, no tax,
///         no pauser, no mint function. Escrow stays in U on the audited
///         BNBAgentSDK stack — $CREW never touches money flow.
/// @dev Thresholds (enforced off-chain in buildQuote / explorer):
///      >= 1,000 $CREW  -> 10% off quotes
///      >= 10,000 $CREW -> founding badge
///      Ownership exists only for future migration (transfer/renounce).
contract CrewToken is ERC20, Ownable {
    uint256 public constant TOTAL_SUPPLY = 567_000_000 * 10 ** 18;

    /// @notice Project website. Shown on explorers; owner can update it.
    string public projectURL = "https://crewtopia.vercel.app/";

    /// @notice teamId (e.g. "video-crew") -> agent card URL. Any agent holding
    ///         $CREW can read these onchain to start hiring.
    mapping(string => string) private _teamCards;
    /// @notice All registered teamIds (for enumeration — mappings aren't iterable).
    string[] private _teamIds;
    mapping(string => bool) private _teamKnown;

    event TeamCardUpdated(string indexed teamId, string url);
    event ProjectURLUpdated(string url);

    constructor() ERC20("Crewtopia", "CREW") Ownable(msg.sender) {
        _mint(msg.sender, TOTAL_SUPPLY);
        _setTeamCard("dev-crew", "https://qiaexi0p5k.execute-api.ap-southeast-1.amazonaws.com/prod/.well-known/teams/dev-crew/agent-card.json");
        _setTeamCard("voice-crew", "https://qiaexi0p5k.execute-api.ap-southeast-1.amazonaws.com/prod/.well-known/teams/voice-crew/agent-card.json");
        _setTeamCard("image-crew", "https://qiaexi0p5k.execute-api.ap-southeast-1.amazonaws.com/prod/.well-known/teams/image-crew/agent-card.json");
        _setTeamCard("video-crew", "https://qiaexi0p5k.execute-api.ap-southeast-1.amazonaws.com/prod/.well-known/teams/video-crew/agent-card.json");
    }

    /// @notice Update the project URL (owner only).
    function setProjectURL(string calldata url) external onlyOwner {
        projectURL = url;
        emit ProjectURLUpdated(url);
    }

    /// @notice Read a team's agent card URL. Empty string = unknown team.
    function teamCard(string calldata teamId) external view returns (string memory) {
        return _teamCards[teamId];
    }

    /// @notice Add or update a team's agent card URL (owner only).
    function setTeamCard(string calldata teamId, string calldata url) external onlyOwner {
        _setTeamCard(teamId, url);
    }

    function _setTeamCard(string memory teamId, string memory url) internal {
        if (!_teamKnown[teamId]) {
            _teamKnown[teamId] = true;
            _teamIds.push(teamId);
        }
        _teamCards[teamId] = url;
        emit TeamCardUpdated(teamId, url);
    }

    /// @notice Number of registered teams.
    function teamCount() external view returns (uint256) {
        return _teamIds.length;
    }

    /// @notice teamId at an index (0 .. teamCount()-1), for enumeration.
    function teamIdAt(uint256 i) external view returns (string memory) {
        return _teamIds[i];
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title TipJar
 * @dev A simple tip jar contract for the AI Wallet Agent hackathon project
 * @notice Users can deposit tips and the owner can withdraw them
 */
contract TipJar {
    address public owner;
    uint256 public totalTips;
    uint256 public tipCount;
    
    // Track tips per address
    mapping(address => uint256) public tipsByAddress;
    
    // Events for transparency
    event TipReceived(address indexed from, uint256 amount, string message);
    event Withdrawn(address indexed to, uint256 amount);
    
    constructor() {
        owner = msg.sender;
    }
    
    /**
     * @dev Send a tip to the jar with an optional message
     * @param message A message to include with the tip
     */
    function tip(string calldata message) external payable {
        require(msg.value > 0, "Tip must be greater than 0");
        
        totalTips += msg.value;
        tipCount += 1;
        tipsByAddress[msg.sender] += msg.value;
        
        emit TipReceived(msg.sender, msg.value, message);
    }
    
    /**
     * @dev Get the current balance of the tip jar
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Get tip statistics
     */
    function getStats() external view returns (uint256 balance, uint256 total, uint256 count) {
        return (address(this).balance, totalTips, tipCount);
    }
    
    /**
     * @dev Withdraw all tips (owner only)
     */
    function withdraw() external {
        require(msg.sender == owner, "Only owner can withdraw");
        uint256 balance = address(this).balance;
        require(balance > 0, "No tips to withdraw");
        
        (bool success, ) = payable(owner).call{value: balance}("");
        require(success, "Withdrawal failed");
        
        emit Withdrawn(owner, balance);
    }
    
    // Allow direct ETH transfers
    receive() external payable {
        totalTips += msg.value;
        tipCount += 1;
        tipsByAddress[msg.sender] += msg.value;
        emit TipReceived(msg.sender, msg.value, "Direct tip");
    }
}

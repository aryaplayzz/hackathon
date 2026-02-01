# Demo Video Guide

A simple step-by-step guide for recording your hackathon demo video.

---

## Before Recording

1. Make sure the server is running: `npm start`
2. Open http://localhost:3000 in your browser
3. Have some testnet ETH in your wallet (use faucet if needed)

---

## Demo Script (2-3 minutes)

### Step 1: Introduction (15 seconds)
- Show the app in browser
- Say: "This is AI Wallet Agent - an AI that executes real blockchain transactions from natural language"

### Step 2: Show Wallet Status (10 seconds)
- Point to the wallet status card at the top
- Show the address and balance
- Say: "This is a real wallet on Base Sepolia testnet"

### Step 3: Check Balance with AI (20 seconds)
- Type: "What is my balance?"
- Wait for AI response
- Say: "The AI checked my balance on the blockchain"

### Step 4: Get Wallet Address (15 seconds)
- Type: "What is my wallet address?"
- Wait for AI response
- Say: "It gives me the address and a link to the block explorer"

### Step 5: Send a Transaction (30 seconds)
- Type: "Send 0.00001 ETH to 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
- Wait for AI to execute
- Say: "The AI just sent real ETH on the blockchain"
- Click the explorer link to show the transaction (optional)

### Step 6: Smart Contract Interaction (30 seconds)
- Type: "Send a tip of 0.00001 ETH to the contract with message 'Hello hackathon'"
- Wait for AI response
- Say: "Now the AI is interacting with our Solidity smart contract"

### Step 7: Check Contract Stats (20 seconds)
- Type: "What are the TipJar contract stats?"
- Wait for AI response
- Say: "The AI reads data from our deployed smart contract"

### Step 8: Wrap Up (20 seconds)
- Say: "This project combines AI agents with Ethereum smart contracts"
- Say: "The AI decides which blockchain function to call based on what you say"
- Say: "All transactions are real and verifiable on-chain"

---

## Key Points to Mention

- AI model: Llama 3.3 70B (free via Groq)
- Blockchain: Base Sepolia (Ethereum L2)
- Smart contract: TipJar.sol deployed on testnet
- Everything is real - not mocked

---

## Tips for Recording

- Speak clearly and slowly
- Wait for AI responses before continuing
- Keep it under 3 minutes
- Show the balance changing after transactions
- Enthusiasm helps!

---

## Backup Commands

If something fails, try these:

| Issue | Backup Command |
|-------|----------------|
| Balance check fails | "Check my balance" |
| Send fails | "What is my wallet address?" (simpler) |
| Contract fails | "Get me faucet links" (always works) |

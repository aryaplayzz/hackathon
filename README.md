# AI Wallet Agent

**An AI agent that turns conversation into on-chain transactions.**

An autonomous AI-powered cryptocurrency wallet assistant that interprets natural language commands and executes real blockchain transactions on Base Sepolia (Ethereum L2).

---

## Features

- **Natural Language Interface** - Talk to your wallet like you would to a person
- **Real Blockchain Transactions** - Not a simulation, actual on-chain operations
- **Smart Contract Integration** - Deployed TipJar Solidity contract
- **AI-Powered Decision Making** - AI autonomously decides which blockchain function to call
- **Live Balance Tracking** - Real-time wallet balance updates

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| AI Model | Llama 3.3 70B via Groq (free) |
| Blockchain | Base Sepolia (Ethereum L2) |
| Smart Contracts | Solidity 0.8.19 |
| Backend | Node.js + Express |
| Blockchain Library | ethers.js v6 |
| Frontend | HTML/CSS/JavaScript |

---

## How It Works

```
User Input          AI Processing         Blockchain
    |                    |                    |
    v                    v                    v
"Send 0.001    -->  AI analyzes    -->  Executes
 ETH to 0x..."      and calls           transaction
                    send_eth()          on Base Sepolia
```

### Detailed Flow

1. **User sends message** - "Send 0.001 ETH to 0xABC..."
2. **Server sends to Groq API** - Message + available tools
3. **AI decides which tool to use** - Returns `send_eth` with parameters
4. **Server executes the tool** - Calls ethers.js to send transaction
5. **Blockchain processes** - Transaction confirmed on Base Sepolia
6. **AI responds** - "Successfully sent 0.001 ETH! Transaction: 0x..."

---

## Project Structure

```
hackathon/
├── server.js              # Main Express server + AI logic
├── deploy.js              # Smart contract deployment script
├── package.json           # Dependencies
├── .env                   # API keys (not committed)
├── .gitignore             # Ignored files
├── wallet_data.json       # Wallet private key (auto-generated)
├── public/
│   └── index.html         # Frontend chat interface
├── contracts/
│   ├── TipJar.sol         # Solidity smart contract
│   ├── TipJar.json        # Compiled ABI + bytecode
│   └── deployed.json      # Deployed contract address
└── SMART_CONTRACT_EXPLAINED.md  # Contract documentation
```

---

## Installation

### Prerequisites

- Node.js v18+
- npm
- A Groq API key (free at https://console.groq.com)

### Setup

1. **Clone the repository**
   ```bash
   cd hackathon
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create `.env` file**
   ```
   GROQ_API_KEY=your_groq_api_key_here
   SUPABASE_URL=your_supabase_project_url
   SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
   
   **Getting Supabase credentials:**
   - Go to https://supabase.com and create a free account
   - Create a new project
   - Go to Project Settings > API
   - Copy the "Project URL" (SUPABASE_URL)
   - Copy the "anon public" key (SUPABASE_ANON_KEY)
   
   **Setting up the database:**
   - See `SUPABASE_SETUP.md` for detailed instructions
   - Run the SQL migration file in Supabase SQL Editor: `supabase/migrations/001_create_users_table.sql`
   - This creates the `users` table to store usernames, emails, and link to auth users
   
   **Note:** If you don't configure Supabase credentials, the app will still work but without authentication (backward compatible).

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open in browser**
   ```
   http://localhost:3000
   ```

6. **Get testnet ETH**
   - Go to https://portal.cdp.coinbase.com/products/faucet
   - Paste your wallet address (shown in the app)
   - Request free testnet ETH

---

## Deploying the Smart Contract

If you want to deploy your own TipJar contract:

```bash
npm run deploy
```

This will:
1. Compile `contracts/TipJar.sol`
2. Deploy to Base Sepolia testnet
3. Save the contract address to `contracts/deployed.json`

---

## Usage

### Available Commands

Talk naturally to the AI. Example commands:

| What you say | What happens |
|--------------|--------------|
| "What's my balance?" | Checks wallet ETH balance |
| "What's my address?" | Shows wallet address + explorer link |
| "Send 0.001 ETH to 0x..." | Sends ETH to the address |
| "Get faucet links" | Shows where to get free testnet ETH |
| "Send a tip to the contract" | Interacts with TipJar smart contract |
| "What are the contract stats?" | Shows TipJar total tips and count |

### Quick Action Buttons

The UI includes quick action buttons:
- **Get free ETH** - Shows faucet links
- **Check balance** - Shows current balance
- **My address** - Shows wallet address
- **Transactions** - Shows transaction history

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Serves the frontend |
| `/api/chat` | POST | Send message to AI agent |
| `/api/wallet` | GET | Get wallet info (address, balance) |
| `/api/health` | GET | Health check |

### POST /api/chat

**Request:**
```json
{
  "message": "What is my balance?"
}
```

**Response:**
```json
{
  "response": "Your current balance is 0.001 ETH on Base Sepolia testnet."
}
```

---

## Smart Contract

### TipJar.sol

A simple tip jar contract deployed on Base Sepolia.

**Contract Address:** `0xfE7B2604B5Ed083C6607518cD0C4E6d4e5b3AE77`

**View on Explorer:** https://sepolia.basescan.org/address/0xfE7B2604B5Ed083C6607518cD0C4E6d4e5b3AE77

### Functions

| Function | Description |
|----------|-------------|
| `tip(message)` | Send ETH with a message |
| `getBalance()` | Get contract ETH balance |
| `getStats()` | Get total tips, count, and balance |
| `withdraw()` | Owner withdraws all tips |

### How AI Interacts with the Contract

When you say "Send a tip to the contract", the AI:
1. Recognizes the intent
2. Calls `tipJarContract.tip(message, { value: amount })`
3. Waits for transaction confirmation
4. Reports the result

---

## AI Tools

The AI has access to these tools:

| Tool | Description |
|------|-------------|
| `get_balance` | Get wallet ETH balance |
| `get_wallet_address` | Get wallet public address |
| `send_eth` | Send ETH to an address |
| `get_faucet_link` | Get testnet faucet links |
| `get_gas_price` | Get current gas price |
| `send_tip_to_contract` | Send tip to TipJar contract |
| `get_tipjar_stats` | Get TipJar statistics |
| `get_contract_address` | Get TipJar contract address |

The AI autonomously decides which tool to use based on the user's natural language input.

---

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GROQ_API_KEY` | Groq API key for Llama 3.3 | Yes |
| `SUPABASE_URL` | Supabase project URL | No (optional) |
| `SUPABASE_ANON_KEY` | Supabase anonymous/public key | No (optional) |

---

## Network Information

| Property | Value |
|----------|-------|
| Network | Base Sepolia |
| Chain ID | 84532 |
| RPC URL | https://sepolia.base.org |
| Explorer | https://sepolia.basescan.org |
| Currency | ETH (testnet) |

---

## Hackathon Requirements Met

This project satisfies:

### Ethereum Requirement
- Solidity smart contract (`TipJar.sol`)
- Deployed to Base Sepolia testnet
- Real on-chain transactions

### AI Agents Requirement
- Autonomous AI agent (Llama 3.3 70B)
- Interprets natural language
- Executes real on-chain tasks
- Makes decisions about which blockchain functions to call

---

## Demo Script

For hackathon demo:

1. Open http://localhost:3000
2. Show the wallet status (address, balance)
3. Ask: "What is my wallet address?"
4. Ask: "Check my balance"
5. Ask: "Send 0.00001 ETH to 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
6. Show the transaction on the block explorer
7. Ask: "Send a tip to the smart contract with message 'Hello hackathon!'"
8. Ask: "What are the contract stats?"
9. Show the contract on the block explorer

---

## Troubleshooting

### "Insufficient funds"
Get free testnet ETH from: https://portal.cdp.coinbase.com/products/faucet

### Server won't start
Make sure `.env` file exists with your `GROQ_API_KEY`

### Contract not found
Run `npm run deploy` to deploy the TipJar contract

### Cached UI
Hard refresh with `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows)

---

## License

MIT

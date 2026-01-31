import express from 'express';
import { Groq } from 'groq-sdk';
import { ethers } from 'ethers';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import 'dotenv/config';

const app = express();
app.use(express.json());
app.use(express.static('public'));

// Initialize Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Base Sepolia RPC (free public endpoint)
const RPC_URL = 'https://sepolia.base.org';
const provider = new ethers.JsonRpcProvider(RPC_URL);

// Wallet management
let wallet = null;
let walletAddress = null;

// Smart contract
let tipJarContract = null;
let tipJarAddress = null;

async function initWallet() {
  const walletPath = './wallet_data.json';
  
  try {
    if (existsSync(walletPath)) {
      console.log('Loading existing wallet...');
      const walletData = JSON.parse(readFileSync(walletPath, 'utf8'));
      wallet = new ethers.Wallet(walletData.privateKey, provider);
    } else {
      console.log('Creating new wallet...');
      wallet = ethers.Wallet.createRandom().connect(provider);
      writeFileSync(walletPath, JSON.stringify({ 
        privateKey: wallet.privateKey,
        address: wallet.address 
      }, null, 2));
      console.log('New wallet created and saved');
    }
    
    walletAddress = wallet.address;
    console.log(`Wallet address: ${walletAddress}`);
    
    // Load smart contract if deployed
    const deployedPath = './contracts/deployed.json';
    const abiPath = './contracts/TipJar.json';
    
    if (existsSync(deployedPath) && existsSync(abiPath)) {
      const deployed = JSON.parse(readFileSync(deployedPath, 'utf8'));
      const { abi } = JSON.parse(readFileSync(abiPath, 'utf8'));
      
      tipJarAddress = deployed.address;
      tipJarContract = new ethers.Contract(tipJarAddress, abi, wallet);
      console.log(`TipJar contract loaded: ${tipJarAddress}`);
    } else {
      console.log('TipJar contract not deployed yet. Run: npm run deploy');
    }
    
    return true;
  } catch (error) {
    console.error('Wallet initialization error:', error.message);
    return false;
  }
}

// Get balance
async function getBalance() {
  const balance = await provider.getBalance(walletAddress);
  return ethers.formatEther(balance);
}

// Available tools for the AI
const tools = [
  {
    type: "function",
    function: {
      name: "get_balance",
      description: "Get the current ETH balance of the wallet",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "get_wallet_address",
      description: "Get the wallet's public address",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "send_eth",
      description: "Send ETH to an address",
      parameters: {
        type: "object",
        properties: {
          to: { type: "string", description: "Recipient address (0x...)" },
          amount: { type: "string", description: "Amount of ETH to send (e.g. '0.001')" }
        },
        required: ["to", "amount"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_faucet_link",
      description: "Get the link to request free testnet ETH",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "get_gas_price",
      description: "Get the current gas price on the network",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "send_tip_to_contract",
      description: "Send a tip to the TipJar smart contract with an optional message",
      parameters: {
        type: "object",
        properties: {
          amount: { type: "string", description: "Amount of ETH to tip (e.g. '0.0001')" },
          message: { type: "string", description: "Optional message to include with the tip" }
        },
        required: ["amount"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_tipjar_stats",
      description: "Get statistics from the TipJar smart contract (total tips, count, balance)",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "get_contract_address",
      description: "Get the TipJar smart contract address",
      parameters: { type: "object", properties: {}, required: [] }
    }
  }
];

// Execute tool calls
async function executeTool(name, args) {
  console.log(`Executing tool: ${name}`, args);
  
  try {
    switch (name) {
      case 'get_balance': {
        const balance = await getBalance();
        return `Current balance: ${balance} ETH on Base Sepolia testnet`;
      }
      
      case 'get_wallet_address': {
        return `Wallet address: ${walletAddress}\n\nView on explorer: https://sepolia.basescan.org/address/${walletAddress}`;
      }
      
      case 'send_eth': {
        const { to, amount } = args;
        console.log(`Sending ${amount} ETH to ${to}...`);
        
        const tx = await wallet.sendTransaction({
          to: to,
          value: ethers.parseEther(amount)
        });
        
        console.log(`Transaction sent: ${tx.hash}`);
        const receipt = await tx.wait();
        
        return `Successfully sent ${amount} ETH to ${to}!\n\nTransaction hash: ${tx.hash}\nBlock: ${receipt.blockNumber}\nView on explorer: https://sepolia.basescan.org/tx/${tx.hash}`;
      }
      
      case 'get_faucet_link': {
        return `To get free testnet ETH, visit one of these faucets:\n\n1. Coinbase Faucet: https://portal.cdp.coinbase.com/products/faucet\n2. Alchemy Faucet: https://www.alchemy.com/faucets/base-sepolia\n\nPaste your wallet address: ${walletAddress}\n\nThe ETH should arrive within a few seconds!`;
      }
      
      case 'get_gas_price': {
        const feeData = await provider.getFeeData();
        const gasPrice = ethers.formatUnits(feeData.gasPrice || 0n, 'gwei');
        return `Current gas price: ${gasPrice} Gwei`;
      }
      
      // Smart Contract Tools
      case 'send_tip_to_contract': {
        if (!tipJarContract) {
          return 'TipJar contract not deployed yet. Deploy it first with: npm run deploy';
        }
        
        const { amount, message = 'Tip from AI Wallet Agent' } = args;
        console.log(`Sending ${amount} ETH tip to TipJar contract...`);
        
        const tx = await tipJarContract.tip(message, {
          value: ethers.parseEther(amount)
        });
        
        console.log(`Tip transaction sent: ${tx.hash}`);
        const receipt = await tx.wait();
        
        return `Successfully sent ${amount} ETH tip to the TipJar contract!\n\nMessage: "${message}"\nTransaction hash: ${tx.hash}\nBlock: ${receipt.blockNumber}\nView on explorer: https://sepolia.basescan.org/tx/${tx.hash}`;
      }
      
      case 'get_tipjar_stats': {
        if (!tipJarContract) {
          return 'TipJar contract not deployed yet. Deploy it first with: npm run deploy';
        }
        
        const [balance, totalTips, tipCount] = await tipJarContract.getStats();
        
        return `TipJar Contract Statistics:\n\n` +
          `📍 Contract Address: ${tipJarAddress}\n` +
          `💰 Current Balance: ${ethers.formatEther(balance)} ETH\n` +
          `📊 Total Tips Received: ${ethers.formatEther(totalTips)} ETH\n` +
          `🔢 Number of Tips: ${tipCount.toString()}\n\n` +
          `View contract: https://sepolia.basescan.org/address/${tipJarAddress}`;
      }
      
      case 'get_contract_address': {
        if (!tipJarContract) {
          return 'TipJar contract not deployed yet. Deploy it first with: npm run deploy';
        }
        return `TipJar Contract Address: ${tipJarAddress}\n\nView on explorer: https://sepolia.basescan.org/address/${tipJarAddress}`;
      }
      
      default:
        return `Unknown tool: ${name}`;
    }
  } catch (error) {
    console.error(`Tool error (${name}):`, error.message);
    if (error.message.includes('insufficient funds')) {
      return `Error: Insufficient funds. You need testnet ETH to send transactions. Use the faucet to get some free ETH first!`;
    }
    return `Error: ${error.message}`;
  }
}

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  const { message } = req.body;
  
  if (!wallet) {
    return res.json({ response: 'Wallet not initialized. Please wait and try again.' });
  }
  
  const balance = await getBalance();
  const contractStatus = tipJarContract ? `TipJar contract deployed at: ${tipJarAddress}` : 'TipJar contract not deployed yet';
  
  const systemPrompt = `You are an AI crypto wallet assistant. You help users manage their Base Sepolia testnet wallet AND interact with the TipJar smart contract.

Current wallet address: ${walletAddress}
Current balance: ${balance} ETH
${contractStatus}

You can:
- Check wallet balance
- Get wallet address  
- Send ETH to any address
- Get faucet links for free testnet ETH
- Check gas prices
- Send tips to the TipJar smart contract (using send_tip_to_contract)
- Check TipJar contract statistics (using get_tipjar_stats)
- Get the TipJar contract address

Be helpful and concise. When users first interact, check their balance.
For sending ETH or tips, always confirm the amount before executing.
This is a TESTNET wallet - the ETH has no real monetary value, it's for testing purposes.
Highlight when you're interacting with the smart contract - that's a key feature!`;

  try {
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message }
    ];
    
    let response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages,
      tools,
      tool_choice: 'auto',
      max_tokens: 1024,
    });
    
    let assistantMessage = response.choices[0].message;
    
    // Handle tool calls
    while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      messages.push(assistantMessage);
      
      for (const toolCall of assistantMessage.tool_calls) {
        const args = JSON.parse(toolCall.function.arguments || '{}');
        const result = await executeTool(toolCall.function.name, args);
        
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: result
        });
      }
      
      response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages,
        tools,
        tool_choice: 'auto',
        max_tokens: 1024,
      });
      
      assistantMessage = response.choices[0].message;
    }
    
    res.json({ response: assistantMessage.content });
    
  } catch (error) {
    console.error('Chat error:', error);
    res.json({ response: `Error: ${error.message}` });
  }
});

// Get wallet info endpoint
app.get('/api/wallet', async (req, res) => {
  if (!wallet) {
    return res.json({ initialized: false });
  }
  
  try {
    const balance = await getBalance();
    res.json({
      initialized: true,
      address: walletAddress,
      balance: balance,
      network: 'Base Sepolia (Testnet)',
      contract: tipJarAddress || null
    });
  } catch (error) {
    res.json({ initialized: true, address: walletAddress, balance: '0', error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', wallet: !!wallet, contract: !!tipJarContract });
});

// Start server
const PORT = 3000;

initWallet().then((success) => {
  if (success) {
    app.listen(PORT, () => {
      console.log(`\n🚀 AI Wallet Agent running at http://localhost:${PORT}`);
      console.log(`📍 Wallet: ${walletAddress}`);
      console.log(`🔗 Network: Base Sepolia (Testnet)`);
      if (tipJarContract) {
        console.log(`📜 TipJar Contract: ${tipJarAddress}`);
      }
      console.log(`\n💡 Get free testnet ETH at: https://portal.cdp.coinbase.com/products/faucet\n`);
    });
  } else {
    console.error('Failed to initialize wallet.');
    process.exit(1);
  }
});

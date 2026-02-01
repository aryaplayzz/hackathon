import express from 'express';
import { Groq } from 'groq-sdk';
import { ethers } from 'ethers';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
import cookieParser from 'cookie-parser';
import 'dotenv/config';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

// Initialize Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Optional, for admin operations

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Warning: Supabase credentials not found. Authentication features will be disabled.');
}

// Create regular client for user operations
const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false, // We'll handle sessions manually
        autoRefreshToken: false
      }
    })
  : null;

// Create admin client if service role key is available (for bypassing email confirmations)
const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

// Initialize Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Base Sepolia RPC (free public endpoint)
const RPC_URL = 'https://sepolia.base.org';
const provider = new ethers.JsonRpcProvider(RPC_URL);

// Wallet management - per user
const userWallets = new Map(); // userId -> { wallet, walletAddress, tipJarContract, tipJarAddress }

// Initialize wallet for a user
async function initWalletForUser(userId) {
  if (userWallets.has(userId)) {
    return userWallets.get(userId);
  }
  
  const walletPath = `./wallet_data_${userId}.json`;
  
  try {
    let wallet, walletAddress;
    
    if (existsSync(walletPath)) {
      console.log(`Loading existing wallet for user ${userId}...`);
      const walletData = JSON.parse(readFileSync(walletPath, 'utf8'));
      wallet = new ethers.Wallet(walletData.privateKey, provider);
      walletAddress = wallet.address;
    } else {
      console.log(`Creating new wallet for user ${userId}...`);
      wallet = ethers.Wallet.createRandom().connect(provider);
      walletAddress = wallet.address;
      writeFileSync(walletPath, JSON.stringify({ 
        privateKey: wallet.privateKey,
        address: wallet.address 
      }, null, 2));
      console.log(`New wallet created for user ${userId}`);
    }
    
    let tipJarContract = null;
    let tipJarAddress = null;
    
    // Load smart contract if deployed
    const deployedPath = './contracts/deployed.json';
    const abiPath = './contracts/TipJar.json';
    
    if (existsSync(deployedPath) && existsSync(abiPath)) {
      const deployed = JSON.parse(readFileSync(deployedPath, 'utf8'));
      const { abi } = JSON.parse(readFileSync(abiPath, 'utf8'));
      
      tipJarAddress = deployed.address;
      tipJarContract = new ethers.Contract(tipJarAddress, abi, wallet);
      console.log(`TipJar contract loaded for user ${userId}: ${tipJarAddress}`);
    }
    
    const walletData = { wallet, walletAddress, tipJarContract, tipJarAddress };
    userWallets.set(userId, walletData);
    
    return walletData;
  } catch (error) {
    console.error(`Wallet initialization error for user ${userId}:`, error.message);
    return null;
  }
}

// Get wallet for user (helper function)
function getUserWallet(userId) {
  return userWallets.get(userId);
}

// Get balance
async function getBalance(walletAddress) {
  const balance = await provider.getBalance(walletAddress);
  return ethers.formatEther(balance);
}

// Authentication middleware
async function authenticateUser(req, res, next) {
  if (!supabase) {
    // If Supabase not configured, use a default user ID for backward compatibility
    const defaultUserId = 'default_user';
    req.userId = defaultUserId;
    
    // Initialize wallet for default user if not already done
    if (!userWallets.has(defaultUserId)) {
      await initWalletForUser(defaultUserId);
    }
    
    return next();
  }
  
  const token = req.cookies?.supabase_auth_token || req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    req.user = user;
    req.userId = user.id;
    
    // Initialize wallet for user if not already done
    if (!userWallets.has(user.id)) {
      await initWalletForUser(user.id);
    }
    
    next();
  } catch (error) {
    console.error('Auth error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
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
async function executeTool(name, args, walletData) {
  const { wallet, walletAddress, tipJarContract, tipJarAddress } = walletData;
  console.log(`Executing tool: ${name}`, args);
  
  try {
    switch (name) {
      case 'get_balance': {
        const balance = await getBalance(walletAddress);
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
          `Contract Address: ${tipJarAddress}\n` +
          `Current Balance: ${ethers.formatEther(balance)} ETH\n` +
          `Total Tips Received: ${ethers.formatEther(totalTips)} ETH\n` +
          `Number of Tips: ${tipCount.toString()}\n\n` +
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

// Helper function to get user data from database
async function getUserData(userId) {
  if (!supabase) return null;
  
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    
    // If error is not "not found", it's a real error
    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching user data:', error);
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('Error in getUserData:', error);
    return null;
  }
}

// Authentication endpoints
app.post('/api/auth/signup', async (req, res) => {
  if (!supabase) {
    return res.status(503).json({ error: 'Supabase not configured' });
  }
  
  const { email, password, username } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }
  
  if (!username) {
    return res.status(400).json({ error: 'Username is required' });
  }
  
  // Validate username format
  if (username.length < 3 || username.length > 50) {
    return res.status(400).json({ error: 'Username must be between 3 and 50 characters' });
  }
  
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
  }
  
  try {
    // Check if username already exists
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('username')
      .eq('username', username)
      .maybeSingle();
    
    // If error is not "not found", it's a real error
    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Error checking username:', checkError);
      return res.status(500).json({ error: 'Failed to check username availability' });
    }
    
    if (existingUser) {
      return res.status(400).json({ error: 'Username already taken' });
    }
    
    // Create auth user - use admin API if available to bypass email confirmations
    let data, error;
    
    if (supabaseAdmin) {
      // Use admin API to create user without email confirmation (bypasses rate limits)
      const result = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true, // Auto-confirm email
      });
      data = { user: result.data?.user, session: null };
      error = result.error;
    } else {
      // Use regular signup (may hit email rate limits)
      const result = await supabase.auth.signUp({
        email,
        password,
      });
      data = result.data;
      error = result.error;
    }
    
    if (error) {
      // Provide helpful error message for rate limits
      if (error.message.includes('rate limit')) {
        return res.status(429).json({ 
          error: 'Email rate limit exceeded. Please wait a few minutes or disable email confirmations in Supabase settings. See FIX_EMAIL_RATE_LIMIT.md for details.' 
        });
      }
      return res.status(400).json({ error: error.message });
    }
    
    // Create user record in database
    if (data.user) {
      const { error: dbError } = await supabase
        .from('users')
        .insert({
          id: data.user.id,
          username: username,
          email: email
        });
      
      if (dbError) {
        console.error('Error creating user record:', dbError);
        // Try to delete the auth user if database insert fails
        // Note: Supabase doesn't allow deleting users via API, but we'll log the error
        return res.status(500).json({ error: 'Failed to create user profile' });
      }
      
      // Initialize wallet for new user
      await initWalletForUser(data.user.id);
      
      // If using admin API, we need to create a session by signing in
      let session = data.session;
      if (!session && supabaseAdmin) {
        // Sign in to get a session token
        const signInResult = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        session = signInResult.data?.session;
      }
      
      // Set session cookie if available
      if (session?.access_token) {
        res.cookie('supabase_auth_token', session.access_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 60 * 60 * 24 * 7 * 1000 // 7 days
        });
      }
      
      // Fetch complete user data
      const userData = await getUserData(data.user.id);
      
      res.json({ 
        user: {
          ...data.user,
          username: userData?.username || username
        },
        session: session 
      });
    } else {
      return res.status(500).json({ error: 'Failed to create user' });
    }
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  if (!supabase) {
    return res.status(503).json({ error: 'Supabase not configured' });
  }
  
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }
  
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) {
      return res.status(401).json({ error: error.message });
    }
    
    // Initialize wallet for user
    if (data.user) {
      await initWalletForUser(data.user.id);
    }
    
    res.cookie('supabase_auth_token', data.session?.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7 * 1000 // 7 days
    });
    
    // Fetch complete user data including username
    const userData = await getUserData(data.user.id);
    
    res.json({ 
      user: {
        ...data.user,
        username: userData?.username || null
      },
      session: data.session 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  res.clearCookie('supabase_auth_token');
  res.json({ message: 'Logged out successfully' });
});

app.get('/api/auth/session', authenticateUser, async (req, res) => {
  const userData = await getUserData(req.userId);
  
  // Handle case where Supabase is not configured (backward compatibility)
  if (!supabase || !req.user) {
    return res.json({ 
      user: {
        id: req.userId,
        username: null
      }
    });
  }
  
  res.json({ 
    user: {
      ...req.user,
      username: userData?.username || null
    }
  });
});

// Chat endpoint
app.post('/api/chat', authenticateUser, async (req, res) => {
  const { message } = req.body;
  const userId = req.userId;
  const walletData = getUserWallet(userId);
  
  if (!walletData || !walletData.wallet) {
    return res.json({ response: 'Wallet not initialized. Please wait and try again.' });
  }
  
  const { wallet, walletAddress, tipJarContract, tipJarAddress } = walletData;
  const balance = await getBalance(walletAddress);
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
        const result = await executeTool(toolCall.function.name, args, walletData);
        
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
app.get('/api/wallet', authenticateUser, async (req, res) => {
  const userId = req.userId;
  const walletData = getUserWallet(userId);
  
  if (!walletData || !walletData.wallet) {
    return res.json({ initialized: false });
  }
  
  try {
    const balance = await getBalance(walletData.walletAddress);
    res.json({
      initialized: true,
      address: walletData.walletAddress,
      balance: balance,
      network: 'Base Sepolia (Testnet)',
      contract: walletData.tipJarAddress || null
    });
  } catch (error) {
    res.json({ initialized: true, address: walletData.walletAddress, balance: '0', error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    supabase: !!supabase,
    wallets: userWallets.size 
  });
});

// Start server
const PORT = 3000;

app.listen(PORT, () => {
  console.log(`\nAI Wallet Agent running at http://localhost:${PORT}`);
  console.log(`Network: Base Sepolia (Testnet)`);
  if (supabase) {
    console.log(`Supabase authentication: Enabled`);
  } else {
    console.log(`Supabase authentication: Disabled (credentials not configured)`);
  }
  console.log(`\nGet free testnet ETH at: https://portal.cdp.coinbase.com/products/faucet\n`);
});

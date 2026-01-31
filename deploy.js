import { ethers } from 'ethers';
import solc from 'solc';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import 'dotenv/config';

const RPC_URL = 'https://sepolia.base.org';

async function main() {
  console.log('🔨 Compiling TipJar contract...\n');
  
  // Read the contract source
  const source = readFileSync('./contracts/TipJar.sol', 'utf8');
  
  // Compile the contract
  const input = {
    language: 'Solidity',
    sources: {
      'TipJar.sol': { content: source }
    },
    settings: {
      outputSelection: {
        '*': { '*': ['abi', 'evm.bytecode'] }
      }
    }
  };
  
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  
  // Check for errors
  if (output.errors) {
    const errors = output.errors.filter(e => e.severity === 'error');
    if (errors.length > 0) {
      console.error('Compilation errors:');
      errors.forEach(e => console.error(e.formattedMessage));
      process.exit(1);
    }
  }
  
  const contract = output.contracts['TipJar.sol']['TipJar'];
  const abi = contract.abi;
  const bytecode = contract.evm.bytecode.object;
  
  console.log('✅ Contract compiled successfully!\n');
  
  // Save ABI for later use
  writeFileSync('./contracts/TipJar.json', JSON.stringify({ abi, bytecode }, null, 2));
  console.log('📄 ABI saved to contracts/TipJar.json\n');
  
  // Load wallet
  if (!existsSync('./wallet_data.json')) {
    console.error('❌ No wallet found. Run the server first to create a wallet.');
    process.exit(1);
  }
  
  const walletData = JSON.parse(readFileSync('./wallet_data.json', 'utf8'));
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(walletData.privateKey, provider);
  
  console.log(`📍 Deploying from: ${wallet.address}`);
  
  // Check balance
  const balance = await provider.getBalance(wallet.address);
  console.log(`💰 Balance: ${ethers.formatEther(balance)} ETH\n`);
  
  if (balance === 0n) {
    console.error('❌ No ETH balance. Get some testnet ETH first.');
    process.exit(1);
  }
  
  // Deploy
  console.log('🚀 Deploying TipJar contract to Base Sepolia...\n');
  
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contractInstance = await factory.deploy();
  
  console.log(`⏳ Transaction hash: ${contractInstance.deploymentTransaction().hash}`);
  console.log('⏳ Waiting for confirmation...\n');
  
  await contractInstance.waitForDeployment();
  const contractAddress = await contractInstance.getAddress();
  
  console.log('✅ Contract deployed successfully!');
  console.log(`📍 Contract address: ${contractAddress}`);
  console.log(`🔗 View on explorer: https://sepolia.basescan.org/address/${contractAddress}\n`);
  
  // Save contract address
  writeFileSync('./contracts/deployed.json', JSON.stringify({
    address: contractAddress,
    network: 'base-sepolia',
    deployedAt: new Date().toISOString(),
    deployer: wallet.address
  }, null, 2));
  
  console.log('📄 Contract address saved to contracts/deployed.json');
  console.log('\n🎉 Done! Restart the server to use the contract with the AI agent.');
}

main().catch(console.error);

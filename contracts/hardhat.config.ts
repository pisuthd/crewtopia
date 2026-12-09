import "dotenv/config";
import type { HardhatUserConfig } from "hardhat/config";
import { configVariable } from "hardhat/config";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatVerify from "@nomicfoundation/hardhat-verify";

const config: HardhatUserConfig = {
  plugins: [hardhatEthers, hardhatVerify],
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    bsc: {
      type: "http",
      chainType: "l1",
      url: "https://bsc-dataseed.binance.org/",
      chainId: 56,
      // Deployer key via CREW_DEPLOYER_KEY env (contracts/.env, gitignored).
      accounts: [configVariable("CREW_DEPLOYER_KEY")],
    },
  },
  verify: {
    etherscan: {
      // Key lives in contracts/.env (gitignored) — never commit it.
      // Chain routes automatically by chainId (56 = BscScan).
      apiKey: configVariable("BSCSCAN_API_KEY"),
    },
  },
};

export default config;

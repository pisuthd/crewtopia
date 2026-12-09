import { network } from "hardhat";

// Deployer key via CREW_DEPLOYER_KEY in contracts/.env (gitignored).
// Run: npx hardhat run scripts/deploy.ts --network bsc
const { ethers } = await network.connect();

const Crew = await ethers.getContractFactory("CrewToken");
const crew: any = await Crew.deploy();
await crew.waitForDeployment();
const address = await crew.getAddress();
const tx = crew.deploymentTransaction();
console.log("CREW deployed at:", address);
console.log("deploy tx:", tx?.hash);
console.log("deployer:", tx?.from);

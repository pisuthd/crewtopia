import { network } from "hardhat";

const { ethers } = await network.connect();
const [deployer] = await ethers.getSigners();
const Crew = await ethers.getContractFactory("CrewToken");
const crew: any = await Crew.deploy();
await crew.waitForDeployment();
const total = await crew.totalSupply();
const bal = await crew.balanceOf(deployer.address);
const owner = await crew.owner();
console.log("totalSupply =", total.toString());
console.log("deployer   =", bal.toString());
console.log("owner      =", owner);
console.log("EXPECT     = 567000000000000000000000000");
if (total.toString() !== "567000000000000000000000000") throw new Error("supply mismatch");
if (bal.toString() !== total.toString()) throw new Error("balance mismatch");
console.log("PHASE1 OK");
const url = await crew.projectURL();
console.log("projectURL =", url);
if (url !== "https://crewtopia.vercel.app/") throw new Error("url mismatch");
for (const t of ["dev-crew", "voice-crew", "image-crew", "video-crew"]) {
  const card: string = await crew.teamCard(t);
  console.log(t, "=", card.slice(0, 60) + "...");
  if (!card.includes(`/.well-known/teams/${t}/agent-card.json`)) throw new Error(`card mismatch: ${t}`);
}
console.log("CARDS OK");
const n: bigint = await crew.teamCount();
console.log("teamCount =", n.toString());
if (n !== 4n) throw new Error("count mismatch");
for (let i = 0n; i < n; i++) console.log("teamIdAt", i.toString(), "=", await crew.teamIdAt(i));
console.log("ENUM OK");

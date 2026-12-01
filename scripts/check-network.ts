import { createPublicClient, http } from "viem";
import {
  chain,
  rpc,
  easAddress,
  registryAddress,
  ZERO_HASH,
} from "../src/lib/config";
import { easAbi } from "../src/lib/eas";
const client = createPublicClient({
  chain,
  transport: http(rpc, { timeout: 15000, retryCount: 0 }),
});
const [id, eas, registry, empty] = await Promise.all([
  client.getChainId(),
  client.getCode({ address: easAddress }),
  client.getCode({ address: registryAddress }),
  client.readContract({
    address: easAddress,
    abi: easAbi,
    functionName: "getAttestation",
    args: [ZERO_HASH],
  }),
]);
if (id !== chain.id || !eas || !registry || empty.uid !== ZERO_HASH)
  throw new Error("Network/contract validation failed");
console.log(
  JSON.stringify(
    {
      chainId: id,
      easAddress,
      registryAddress,
      easCodeBytes: (eas.length - 2) / 2,
      registryCodeBytes: (registry.length - 2) / 2,
      zeroUidIsEmpty: empty.uid === ZERO_HASH,
      transactionsSent: 0,
    },
    null,
    2,
  ),
);

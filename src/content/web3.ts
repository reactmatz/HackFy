import type { Track } from "./types";

// The gated advanced track. Titles are visible; lessons/cards stay blurred until the flag is found.
export const web3: Track = {
  id: "web3",
  title: "Solidity, Blockchain & Smart Contracts",
  tagline: "The final level. Unlock it once you're earning from bug bounty and ready for Immunefi-grade web3 targets.",
  level: "Advanced",
  modules: [
    {
      id: "evm",
      title: "EVM, gas & accounts",
      minutes: 20,
      lesson: `The **Ethereum Virtual Machine** runs smart contracts deterministically on every node. Two account types: **EOAs** (controlled by a private key) and **contract accounts** (controlled by code).

### State and storage
- Contract **storage** is a key→value map of 32-byte slots, persistent and public — "private" variables are only private to Solidity, not to the chain. Anyone can read any slot.
- **Memory** is scratch space per call; **calldata** is the read-only input.

### Gas
Every opcode costs gas; the sender pays. Gas limits make some patterns (unbounded loops over user-controlled arrays) a **denial-of-service** vector.

### Transactions
A tx is signed by an EOA, can call a contract, which can call other contracts (**composability** — and the root of many exploits). Everything in the mempool is **public before** it is mined, enabling front-running (MEV).`,
      cards: [
        ["f", "Are Solidity `private` variables secret on-chain?", "No. Storage is public — anyone can read any slot. `private` only blocks other Solidity contracts from referencing it."],
        ["c", "Which account type is controlled by code, not a key?", ["Contract account", "EOA", "Validator", "Multisig signer"], 0],
        ["f", "Why can an unbounded loop over a user-controlled array be a DoS?", "It can exceed the block gas limit, making the function always revert (gas-griefing / denial of service)."],
        ["c", "Pending transactions in the mempool are:", ["Public before mining — enabling front-running (MEV)", "Encrypted", "Private to the sender", "Invisible to validators"], 0],
        ["f", "What is composability and why does it matter for security?", "Contracts freely call other contracts; this lets attackers combine protocols (e.g. flash-loan + a vulnerable function) in one transaction."],
      ],
    },
    {
      id: "solidity",
      title: "Solidity security model",
      minutes: 25,
      lesson: `### Visibility & access control
- \`public\`/\`external\`/\`internal\`/\`private\`. A function missing an access modifier (e.g. a forgotten \`onlyOwner\`) is callable by anyone — a top cause of drained contracts.
- Constructor vs \`initialize()\` in upgradeable proxies: an **uninitialized** implementation can be taken over.

### Common vulnerability classes (recognise, then report)
- **Reentrancy**: an external call made *before* state is updated lets the callee re-enter and act on stale state. Defence: checks-effects-interactions and reentrancy guards.
- **Integer issues**: pre-0.8 overflow/underflow; unchecked blocks; unsafe casts.
- **Oracle / price manipulation**: trusting a spot price (e.g. an AMM reserve) that a flash loan can move within one transaction.
- **Access-control gaps**: missing modifiers, \`tx.origin\` auth, delegatecall to attacker-controlled code.
- **Bad randomness**: using block values for randomness (predictable/manipulable).
- **Approval / allowance abuse**, signature replay (missing nonce/chainId in EIP-712).

### The auditor's habit
For each external/public function ask: who can call it, what state it changes, what external calls it makes, and what assumptions it trusts. Most bugs live in the gap between those assumptions and reality.`,
      cards: [
        ["f", "What is the checks-effects-interactions pattern?", "Do validation, then update state, then make external calls last — so a re-entrant callee can't act on stale state. The main reentrancy defence."],
        ["c", "A function that should be admin-only but has no modifier is:", ["Callable by anyone — a critical access-control bug", "Safe because it's complex", "Protected by gas", "Only callable by the owner"], 0],
        ["f", "Why is trusting an AMM spot price dangerous?", "A flash loan can move the reserves within a single transaction, so the price can be manipulated to drain a protocol that reads it directly."],
        ["c", "Using `tx.origin` for authorization is risky because:", ["A malicious intermediary contract passes the check via phishing", "It costs gas", "It's deprecated syntax", "It only works off-chain"], 0],
        ["f", "Why is an uninitialized upgradeable implementation dangerous?", "Anyone can call `initialize()` and become owner, then take over the contract (or self-destruct the logic)."],
        ["c", "Block values (timestamp, blockhash) as randomness are:", ["Predictable/manipulable by validators — unsafe", "Cryptographically secure", "Encrypted", "Fine for lotteries"], 0],
      ],
    },
    {
      id: "defi",
      title: "DeFi attack surface",
      minutes: 25,
      lesson: `DeFi is where the money — and the bounties — are. You compose protocols, so you inherit every protocol's assumptions.

### Primitives
- **AMMs** (Uniswap-style \`x*y=k\`): price = reserve ratio; vulnerable to manipulation if read naively.
- **Lending** (Aave/Compound): collateral, borrow, liquidation thresholds, health factor.
- **Flash loans**: borrow and repay within one transaction — the great equaliser that turns many "theoretical" bugs into drains.

### Where money leaks
- **Price-oracle manipulation** via flash loans against protocols using spot prices.
- **Rounding / precision** errors accumulating value to the attacker.
- **Liquidation logic** abuse, bad-debt socialisation.
- **Reward / fee accounting** off-by-one or double-claim.
- **Cross-protocol assumptions** (a token with transfer hooks, fee-on-transfer, or rebasing breaking a pool's maths).

### How to study safely
Read audited codebases and their public post-mortems (Immunefi, Rekt, Code4rena reports). Reproduce findings on a **local fork** with Foundry — never on live funds. In a bounty, prove the exploit in a test, state the funds at risk, and report; do not execute against real users' money.`,
      cards: [
        ["f", "What makes flash loans so central to DeFi exploits?", "They provide huge capital with no collateral inside one transaction, turning price-manipulation and accounting bugs into real drains."],
        ["c", "In a constant-product AMM, the price is set by:", ["The ratio of the two reserves", "An admin", "A Chainlink key", "The gas price"], 0],
        ["f", "Why can a fee-on-transfer token break a pool?", "The pool's maths assume the amount sent equals the amount received; the hidden fee makes balances and accounting drift, which can be abused."],
        ["c", "The safest way to reproduce a DeFi exploit while studying is:", ["On a local Foundry mainnet fork", "On live mainnet with real funds", "On a victim's wallet", "By front-running a user"], 0],
        ["f", "Name two public sources of DeFi post-mortems.", "Immunefi write-ups, Rekt.news, and Code4rena / Sherlock audit reports."],
        ["c", "A health-factor / liquidation bug typically risks:", ["Bad debt and drained collateral", "Only gas waste", "A cosmetic issue", "Front-end XSS"], 0],
      ],
    },
    {
      id: "tooling-web3",
      title: "Foundry & audit workflow",
      minutes: 20,
      lesson: `### Foundry
The standard toolkit for offensive and defensive smart-contract work.
- \`forge test\` runs Solidity tests; write a **proof-of-concept test** that demonstrates the exploit.
- **Mainnet forking** (\`forge test --fork-url …\`) lets you reproduce against real deployed state locally.
- \`forge fuzz\` / invariant testing throws random inputs to break assumptions — the same idea auditors use to find edge cases.
- \`cast\` reads/writes chain state from the CLI; \`chisel\` is a Solidity REPL.

### Static & assisted analysis
- **Slither** flags common patterns (reentrancy, unchecked calls, bad access control).
- **Echidna / Medusa** for property-based fuzzing; **Halmos** for symbolic checks.
- They triage; **human reading** closes real bugs.

### Audit workflow for a bounty
1. Understand the protocol's intended invariants ("the vault can never pay out more than deposited").
2. Map external entry points and trust assumptions.
3. Write invariant/PoC tests that try to break each one on a fork.
4. When one breaks, quantify funds at risk and write it up with the PoC test.

This mirrors your web workflow: understand intent, map the surface, prove impact minimally, report clearly.`,
      cards: [
        ["f", "What is a Foundry mainnet fork used for?", "Reproducing an exploit against real deployed contract state locally, without touching live funds."],
        ["c", "`forge test` runs:", ["Solidity-based tests, including exploit PoCs", "Only gas reports", "A block explorer", "The mempool"], 0],
        ["f", "What is invariant/property fuzzing?", "Automatically throwing many inputs/sequences at the contract to find states that violate a stated rule (e.g. 'total supply never decreases unexpectedly')."],
        ["c", "Slither is a:", ["Static analyzer for Solidity", "Fuzzer only", "Wallet", "Block explorer"], 0],
        ["f", "First step of auditing a protocol?", "Identify its intended invariants/assumptions — the properties that must always hold — then try to break each one."],
        ["c", "How do you prove a smart-contract bug in a bounty?", ["A PoC test on a fork + funds-at-risk, reported — not executed on real users", "Drain the contract live", "Front-run users", "Post the exploit publicly first"], 0],
      ],
    },
  ],
};

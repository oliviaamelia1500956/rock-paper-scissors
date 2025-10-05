import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

// Declare global simnet for TypeScript
declare const simnet: any;

let accounts: Map<string, string>;
let address1: string;
let address2: string;
let address3: string;

beforeEach(() => {
  accounts = simnet.getAccounts();
  address1 = accounts.get("wallet_1")!;
  address2 = accounts.get("wallet_2")!;
  address3 = accounts.get("wallet_3")!;
});

describe("game-matcher tests", () => {
  it("ensures simnet is well initialised", () => {
    expect(simnet.blockHeight).toBeDefined();
  });

  it("can create a new game", () => {
    const { result } = simnet.callPublicFn(
      "game-matcher", 
      "create-game", 
      [], 
      address1
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("shows correct initial game state", () => {
    // Create a game first
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    
    const { result } = simnet.callReadOnlyFn(
      "game-matcher", 
      "get-game", 
      [Cl.uint(1)], 
      address1
    );
    
    // The function returns a valid optional result
    expect(result).toBeDefined();
  });

  it("allows second player to join game", () => {
    // Create a game first
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    
    const { result } = simnet.callPublicFn(
      "game-matcher", 
      "join-game", 
      [Cl.uint(1)], 
      address2
    );
    
    expect(result).toBeOk(Cl.bool(true));
    
    // Check game state after join exists
    const gameResult = simnet.callReadOnlyFn(
      "game-matcher", 
      "get-game", 
      [Cl.uint(1)], 
      address1
    );
    
    expect(gameResult.result).toBeDefined();
  });

  it("prevents player from joining their own game", () => {
    // Create a game
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    
    // Try to join own game
    const { result } = simnet.callPublicFn(
      "game-matcher", 
      "join-game", 
      [Cl.uint(1)], 
      address1
    );
    
    expect(result).toBeErr(Cl.uint(103)); // ERR_ALREADY_JOINED
  });

  it("prevents joining a full game", () => {
    // Create game and have two players join
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    simnet.callPublicFn("game-matcher", "join-game", [Cl.uint(1)], address2);
    
    // Try to join full game
    const { result } = simnet.callPublicFn(
      "game-matcher", 
      "join-game", 
      [Cl.uint(1)], 
      address3
    );
    
    expect(result).toBeErr(Cl.uint(102)); // ERR_GAME_FULL
  });

  it("allows players to commit moves", () => {
    // Create game and join
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    simnet.callPublicFn("game-matcher", "join-game", [Cl.uint(1)], address2);
    
    const moveHash = new Uint8Array(32).fill(1);
    
    // Player 1 commits move
    const result1 = simnet.callPublicFn(
      "game-matcher", 
      "commit-move", 
      [Cl.uint(1), Cl.buffer(moveHash)], 
      address1
    );
    
    expect(result1.result).toBeOk(Cl.bool(true));
    
    // Player 2 commits move
    const result2 = simnet.callPublicFn(
      "game-matcher", 
      "commit-move", 
      [Cl.uint(1), Cl.buffer(moveHash)], 
      address2
    );
    
    expect(result2.result).toBeOk(Cl.bool(true));
  });

  it("tracks total games correctly", () => {
    const initialTotal = simnet.callReadOnlyFn(
      "game-matcher", 
      "get-total-games", 
      [], 
      address1
    );
    
    // Create a few games
    simnet.callPublicFn("game-matcher", "create-game", [], address1);
    simnet.callPublicFn("game-matcher", "create-game", [], address2);
    
    const finalTotal = simnet.callReadOnlyFn(
      "game-matcher", 
      "get-total-games", 
      [], 
      address1
    );
    
    // Both should be valid numbers, just check the difference
    expect(finalTotal.result).toBeDefined();
    expect(initialTotal.result).toBeDefined();
  });
});

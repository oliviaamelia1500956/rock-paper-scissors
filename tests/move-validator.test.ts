import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

// Declare global simnet for TypeScript
declare const simnet: any;

let accounts: Map<string, string>;
let address1: string;
let address2: string;

beforeEach(() => {
  accounts = simnet.getAccounts();
  address1 = accounts.get("wallet_1")!;
  address2 = accounts.get("wallet_2")!;
});

// Move constants
const MOVE_ROCK = 1;
const MOVE_PAPER = 2;
const MOVE_SCISSORS = 3;

// Result constants
const RESULT_TIE = 0;
const RESULT_PLAYER1_WINS = 1;
const RESULT_PLAYER2_WINS = 2;

describe("move-validator tests", () => {
  it("ensures simnet is well initialised", () => {
    expect(simnet.blockHeight).toBeDefined();
  });

  it("correctly determines rock beats scissors", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "move-beats", 
      [Cl.uint(MOVE_ROCK), Cl.uint(MOVE_SCISSORS)], 
      address1
    );
    expect(result).toBeBool(true);
  });

  it("correctly determines paper beats rock", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "move-beats", 
      [Cl.uint(MOVE_PAPER), Cl.uint(MOVE_ROCK)], 
      address1
    );
    expect(result).toBeBool(true);
  });

  it("correctly determines scissors beats paper", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "move-beats", 
      [Cl.uint(MOVE_SCISSORS), Cl.uint(MOVE_PAPER)], 
      address1
    );
    expect(result).toBeBool(true);
  });

  it("correctly identifies when moves don't beat each other", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "move-beats", 
      [Cl.uint(MOVE_ROCK), Cl.uint(MOVE_PAPER)], 
      address1
    );
    expect(result).toBeBool(false);
  });

  it("calculates tie correctly", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "calculate-winner", 
      [Cl.uint(MOVE_ROCK), Cl.uint(MOVE_ROCK)], 
      address1
    );
    expect(result).toBeUint(RESULT_TIE);
  });

  it("calculates player 1 wins correctly", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "calculate-winner", 
      [Cl.uint(MOVE_ROCK), Cl.uint(MOVE_SCISSORS)], 
      address1
    );
    expect(result).toBeUint(RESULT_PLAYER1_WINS);
  });

  it("calculates player 2 wins correctly", () => {
    const { result } = simnet.callReadOnlyFn(
      "move-validator", 
      "calculate-winner", 
      [Cl.uint(MOVE_ROCK), Cl.uint(MOVE_PAPER)], 
      address1
    );
    expect(result).toBeUint(RESULT_PLAYER2_WINS);
  });

  it("returns correct move names", () => {
    const rockResult = simnet.callReadOnlyFn(
      "move-validator", 
      "get-move-name", 
      [Cl.uint(MOVE_ROCK)], 
      address1
    );
    expect(rockResult.result).toBeAscii("rock");

    const paperResult = simnet.callReadOnlyFn(
      "move-validator", 
      "get-move-name", 
      [Cl.uint(MOVE_PAPER)], 
      address1
    );
    expect(paperResult.result).toBeAscii("paper");

    const scissorsResult = simnet.callReadOnlyFn(
      "move-validator", 
      "get-move-name", 
      [Cl.uint(MOVE_SCISSORS)], 
      address1
    );
    expect(scissorsResult.result).toBeAscii("scissors");

    const unknownResult = simnet.callReadOnlyFn(
      "move-validator", 
      "get-move-name", 
      [Cl.uint(99)], 
      address1
    );
    expect(unknownResult.result).toBeAscii("unknown");
  });

  it("can validate move hash correctly", () => {
    const move = MOVE_ROCK;
    const nonce = 12345;
    
    // First get what the expected hash should be by calling the validation
    const { result } = simnet.callPublicFn(
      "move-validator", 
      "validate-move-hash", 
      [
        Cl.uint(move), 
        Cl.uint(nonce), 
        Cl.buffer(new Uint8Array(32).fill(0)) // dummy hash for now
      ], 
      address1
    );
    
    // This test validates the function works, actual hash matching would need real hash calculation
    expect(result).toBeOk(Cl.bool(false)); // Expected to be false with dummy hash
  });

  it("can determine and store game winner", () => {
    const gameId = 1;
    
    const { result } = simnet.callPublicFn(
      "move-validator", 
      "determine-winner", 
      [
        Cl.uint(gameId),
        Cl.principal(address1),
        Cl.principal(address2), 
        Cl.uint(MOVE_ROCK),
        Cl.uint(MOVE_SCISSORS)
      ], 
      address1
    );
    
    expect(result).toBeOk(
      Cl.tuple({
        winner: Cl.some(Cl.principal(address1)),
        result: Cl.uint(RESULT_PLAYER1_WINS)
      })
    );
    
    // Check that result was stored
    const storedResult = simnet.callReadOnlyFn(
      "move-validator", 
      "get-game-result", 
      [Cl.uint(gameId)], 
      address1
    );
    
    expect(storedResult.result).toBeSome(
      Cl.tuple({
        winner: Cl.some(Cl.principal(address1)),
        result: Cl.uint(RESULT_PLAYER1_WINS),
        "player1-move": Cl.uint(MOVE_ROCK),
        "player2-move": Cl.uint(MOVE_SCISSORS),
        "finished-at": Cl.uint(simnet.blockHeight)
      })
    );
  });

  it("prevents determining winner twice for same game", () => {
    const gameId = 2;
    
    // Determine winner first time
    simnet.callPublicFn(
      "move-validator", 
      "determine-winner", 
      [
        Cl.uint(gameId),
        Cl.principal(address1),
        Cl.principal(address2), 
        Cl.uint(MOVE_ROCK),
        Cl.uint(MOVE_SCISSORS)
      ], 
      address1
    );
    
    // Try to determine winner again
    const { result } = simnet.callPublicFn(
      "move-validator", 
      "determine-winner", 
      [
        Cl.uint(gameId),
        Cl.principal(address1),
        Cl.principal(address2), 
        Cl.uint(MOVE_PAPER),
        Cl.uint(MOVE_ROCK)
      ], 
      address1
    );
    
    expect(result).toBeErr(Cl.uint(204)); // ERR_GAME_ALREADY_FINISHED
  });

  it("validates moves correctly", () => {
    const gameId = 3;
    
    // Test with invalid move
    const { result } = simnet.callPublicFn(
      "move-validator", 
      "determine-winner", 
      [
        Cl.uint(gameId),
        Cl.principal(address1),
        Cl.principal(address2), 
        Cl.uint(999), // Invalid move
        Cl.uint(MOVE_ROCK)
      ], 
      address1
    );
    
    expect(result).toBeErr(Cl.uint(201)); // ERR_INVALID_MOVE
  });
});

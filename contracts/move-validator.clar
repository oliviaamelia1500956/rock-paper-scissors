;; title: move-validator
;; version: 1.0.0
;; summary: Smart contract for validating moves and determining winners in rock-paper-scissors games
;; description: Handles move validation, winner determination, and game result processing

;; traits
;;

;; token definitions
;;

;; constants
(define-constant ERR_UNAUTHORIZED (err u200))
(define-constant ERR_INVALID_MOVE (err u201))
(define-constant ERR_GAME_NOT_FOUND (err u202))
(define-constant ERR_MOVES_NOT_REVEALED (err u203))
(define-constant ERR_GAME_ALREADY_FINISHED (err u204))

;; Move types
(define-constant MOVE_ROCK u1)
(define-constant MOVE_PAPER u2)
(define-constant MOVE_SCISSORS u3)

;; Game results
(define-constant RESULT_TIE u0)
(define-constant RESULT_PLAYER1_WINS u1)
(define-constant RESULT_PLAYER2_WINS u2)

;; data vars
(define-data-var game-matcher-contract principal .game-matcher)

;; data maps
(define-map game-results
  { game-id: uint }
  {
    winner: (optional principal),
    result: uint,
    player1-move: uint,
    player2-move: uint,
    finished-at: uint
  }
)

;; public functions

;; Validate move hash (simplified version)
(define-public (validate-move-hash (move uint) (nonce uint) (expected-hash (buff 32)))
  (let
    (
      (move-buff (unwrap-panic (to-consensus-buff? move)))
      (nonce-buff (unwrap-panic (to-consensus-buff? nonce)))
      (calculated-hash (sha256 (concat move-buff nonce-buff)))
    )
    (asserts! (is-valid-move move) ERR_INVALID_MOVE)
    (ok (is-eq calculated-hash expected-hash))
  )
)

;; Determine winner between two moves and store result
(define-public (determine-winner (game-id uint) (player1 principal) (player2 principal) (move1 uint) (move2 uint))
  (let
    (
      (result (calculate-winner move1 move2))
      (winner (if (is-eq result RESULT_PLAYER1_WINS)
                 (some player1)
                 (if (is-eq result RESULT_PLAYER2_WINS)
                    (some player2)
                    none)))
    )
    ;; Check if game is already finished
    (asserts! (is-none (map-get? game-results { game-id: game-id })) ERR_GAME_ALREADY_FINISHED)
    (asserts! (is-valid-move move1) ERR_INVALID_MOVE)
    (asserts! (is-valid-move move2) ERR_INVALID_MOVE)
    
    ;; Store the result
    (map-set game-results
      { game-id: game-id }
      {
        winner: winner,
        result: result,
        player1-move: move1,
        player2-move: move2,
        finished-at: stacks-block-height
      }
    )
    (ok { winner: winner, result: result })
  )
)

;; read only functions

;; Get game result
(define-read-only (get-game-result (game-id uint))
  (map-get? game-results { game-id: game-id })
)

;; Check if move beats another move
(define-read-only (move-beats (move1 uint) (move2 uint))
  (or
    (and (is-eq move1 MOVE_ROCK) (is-eq move2 MOVE_SCISSORS))
    (and (is-eq move1 MOVE_PAPER) (is-eq move2 MOVE_ROCK))
    (and (is-eq move1 MOVE_SCISSORS) (is-eq move2 MOVE_PAPER))
  )
)

;; Calculate winner between two moves
(define-read-only (calculate-winner (move1 uint) (move2 uint))
  (if (is-eq move1 move2)
    RESULT_TIE
    (if (move-beats move1 move2)
      RESULT_PLAYER1_WINS
      RESULT_PLAYER2_WINS
    )
  )
)

;; Get move name as string
(define-read-only (get-move-name (move uint))
  (if (is-eq move MOVE_ROCK)
    "rock"
    (if (is-eq move MOVE_PAPER)
      "paper"
      (if (is-eq move MOVE_SCISSORS)
        "scissors"
        "unknown"
      )
    )
  )
)

;; private functions

;; Check if move is valid
(define-private (is-valid-move (move uint))
  (or (is-eq move MOVE_ROCK)
      (is-eq move MOVE_PAPER)
      (is-eq move MOVE_SCISSORS))
)

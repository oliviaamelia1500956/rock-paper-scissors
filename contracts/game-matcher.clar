;; title: game-matcher
;; version: 1.0.0
;; summary: Smart contract for matching two players in rock-paper-scissors games
;; description: Handles player registration, matching, and move commitment for rock-paper-scissors games

;; traits
;;

;; token definitions
;;

;; constants
(define-constant CONTRACT_OWNER tx-sender)
(define-constant ERR_UNAUTHORIZED (err u100))
(define-constant ERR_GAME_NOT_FOUND (err u101))
(define-constant ERR_GAME_FULL (err u102))
(define-constant ERR_ALREADY_JOINED (err u103))
(define-constant ERR_INVALID_MOVE (err u104))
(define-constant ERR_GAME_NOT_READY (err u105))
(define-constant ERR_MOVES_NOT_COMMITTED (err u106))

;; Move types
(define-constant MOVE_ROCK u1)
(define-constant MOVE_PAPER u2)
(define-constant MOVE_SCISSORS u3)

;; data vars
(define-data-var next-game-id uint u1)
(define-data-var total-games uint u0)

;; data maps
(define-map games
  { game-id: uint }
  {
    player1: principal,
    player2: (optional principal),
    player1-move-hash: (optional (buff 32)),
    player2-move-hash: (optional (buff 32)),
    player1-move: (optional uint),
    player2-move: (optional uint),
    winner: (optional principal),
    status: (string-ascii 20),
    created-at: uint
  }
)

;; public functions

;; Create a new game
(define-public (create-game)
  (let
    (
      (game-id (var-get next-game-id))
    )
    (map-set games
      { game-id: game-id }
      {
        player1: tx-sender,
        player2: none,
        player1-move-hash: none,
        player2-move-hash: none,
        player1-move: none,
        player2-move: none,
        winner: none,
        status: "waiting",
        created-at: stacks-block-height
      }
    )
    (var-set next-game-id (+ game-id u1))
    (var-set total-games (+ (var-get total-games) u1))
    (ok game-id)
  )
)

;; Join an existing game
(define-public (join-game (game-id uint))
  (let
    (
      (game (unwrap! (map-get? games { game-id: game-id }) ERR_GAME_NOT_FOUND))
    )
    (asserts! (is-none (get player2 game)) ERR_GAME_FULL)
    (asserts! (not (is-eq tx-sender (get player1 game))) ERR_ALREADY_JOINED)
    (map-set games
      { game-id: game-id }
      (merge game {
        player2: (some tx-sender),
        status: "active"
      })
    )
    (ok true)
  )
)

;; Commit a move (hash of move + nonce for privacy)
(define-public (commit-move (game-id uint) (move-hash (buff 32)))
  (let
    (
      (game (unwrap! (map-get? games { game-id: game-id }) ERR_GAME_NOT_FOUND))
      (player1 (get player1 game))
      (player2 (get player2 game))
    )
    (asserts! (is-some player2) ERR_GAME_NOT_READY)
    (asserts! (is-eq (get status game) "active") ERR_GAME_NOT_READY)
    
    (if (is-eq tx-sender player1)
      (begin
        (asserts! (is-none (get player1-move-hash game)) ERR_ALREADY_JOINED)
        (map-set games
          { game-id: game-id }
          (merge game { player1-move-hash: (some move-hash) })
        )
        (ok true)
      )
      (if (is-eq tx-sender (unwrap-panic player2))
        (begin
          (asserts! (is-none (get player2-move-hash game)) ERR_ALREADY_JOINED)
          (map-set games
            { game-id: game-id }
            (merge game { player2-move-hash: (some move-hash) })
          )
          (ok true)
        )
        ERR_UNAUTHORIZED
      )
    )
  )
)

;; read only functions

;; Get game information
(define-read-only (get-game (game-id uint))
  (map-get? games { game-id: game-id })
)

;; Get total number of games
(define-read-only (get-total-games)
  (var-get total-games)
)

;; Get next game ID
(define-read-only (get-next-game-id)
  (var-get next-game-id)
)

;; private functions

;; Check if move is valid
(define-private (is-valid-move (move uint))
  (or (is-eq move MOVE_ROCK)
      (is-eq move MOVE_PAPER)
      (is-eq move MOVE_SCISSORS))
)

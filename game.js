const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const boardElement = document.querySelector("#board");
const cells = [...document.querySelectorAll("[data-cell]")];
const statusElement = document.querySelector("#status");
const scoreElements = {
  player1: document.querySelector("#score-player-1"),
  player2: document.querySelector("#score-player-2"),
};
const playerMarkElements = {
  player1: document.querySelector("#player-1-mark"),
  player2: document.querySelector("#player-2-mark"),
};
const playerCardElements = {
  player1: document.querySelector("#player-1-card"),
  player2: document.querySelector("#player-2-card"),
};
const nextRoundButton = document.querySelector("#next-round");

let board = Array(9).fill(null);
let playerMarks = { player1: "X", player2: "O" };
let currentPlayer = "player1";
let scores = { player1: 0, player2: 0 };
let roundOver = false;

function getWinningLine() {
  return winningLines.find(([first, second, third]) =>
    board[first] &&
    board[first] === board[second] &&
    board[first] === board[third]
  );
}

function render() {
  cells.forEach((cell, index) => {
    const mark = board[index];
    cell.textContent = mark ?? "";
    cell.disabled = roundOver || mark !== null;
    cell.classList.toggle("mark-x", mark === "X");
    cell.classList.toggle("mark-o", mark === "O");
    cell.classList.remove("winning-cell");
    cell.setAttribute(
      "aria-label",
      `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}${mark ? `, ${mark}` : ""}`,
    );
  });

  for (const player of ["player1", "player2"]) {
    const mark = playerMarks[player];
    scoreElements[player].textContent = scores[player];
    playerMarkElements[player].textContent = mark;
    playerCardElements[player].classList.toggle("score-x", mark === "X");
    playerCardElements[player].classList.toggle("score-o", mark === "O");
  }
  nextRoundButton.hidden = !roundOver;
}

function play(index) {
  if (roundOver || board[index] !== null) return;

  board[index] = playerMarks[currentPlayer];
  const winningLine = getWinningLine();

  if (winningLine) {
    scores[currentPlayer] += 1;
    roundOver = true;
    statusElement.textContent = `${currentPlayer === "player1" ? "Player 1" : "Player 2"} wins!`;
  } else if (board.every((cell) => cell !== null)) {
    roundOver = true;
    statusElement.textContent = "It's a draw!";
  } else {
    currentPlayer = currentPlayer === "player1" ? "player2" : "player1";
    statusElement.textContent = `${currentPlayer === "player1" ? "Player 1" : "Player 2"}'s turn`;
  }

  render();
  if (winningLine) {
    winningLine.forEach((cellIndex) => cells[cellIndex].classList.add("winning-cell"));
  }
}

function startNextRound() {
  board = Array(9).fill(null);
  playerMarks = { player1: playerMarks.player2, player2: playerMarks.player1 };
  currentPlayer = playerMarks.player1 === "X" ? "player1" : "player2";
  roundOver = false;
  statusElement.textContent = `${currentPlayer === "player1" ? "Player 1" : "Player 2"}'s turn`;
  render();
}

boardElement.addEventListener("click", (event) => {
  const cell = event.target.closest("[data-cell]");
  if (cell) play(Number(cell.dataset.cell));
});

nextRoundButton.addEventListener("click", startNextRound);

render();

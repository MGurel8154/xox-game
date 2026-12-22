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
const scoreXElement = document.querySelector("#score-x");
const scoreOElement = document.querySelector("#score-o");
const nextRoundButton = document.querySelector("#next-round");

let board = Array(9).fill(null);
let currentPlayer = "X";
let scores = { X: 0, O: 0 };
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

  scoreXElement.textContent = scores.X;
  scoreOElement.textContent = scores.O;
  nextRoundButton.hidden = !roundOver;
}

function play(index) {
  if (roundOver || board[index] !== null) return;

  board[index] = currentPlayer;
  const winningLine = getWinningLine();

  if (winningLine) {
    scores[currentPlayer] += 1;
    roundOver = true;
    statusElement.textContent = `Player ${currentPlayer} wins!`;
  } else if (board.every((cell) => cell !== null)) {
    roundOver = true;
    statusElement.textContent = "It's a draw!";
  } else {
    currentPlayer = currentPlayer === "X" ? "O" : "X";
    statusElement.textContent = `Player ${currentPlayer}'s turn`;
  }

  render();
  if (winningLine) {
    winningLine.forEach((cellIndex) => cells[cellIndex].classList.add("winning-cell"));
  }
}

function startNextRound() {
  board = Array(9).fill(null);
  currentPlayer = "X";
  roundOver = false;
  statusElement.textContent = "Player X's turn";
  render();
}

boardElement.addEventListener("click", (event) => {
  const cell = event.target.closest("[data-cell]");
  if (cell) play(Number(cell.dataset.cell));
});

nextRoundButton.addEventListener("click", startNextRound);

render();

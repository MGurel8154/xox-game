import { firebaseConfig } from "./firebase-config.js";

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
const players = ["player1", "player2"];
const roomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const boardElement = document.querySelector("#board");
const cells = [...document.querySelectorAll("[data-cell]")];
const statusMessageElement =
  document.querySelector("#status-message") ?? document.querySelector("#status");
const connectionModeElement = document.querySelector("#connection-mode");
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
const createRoomButton = document.querySelector("#create-room");
const joinRoomButton = document.querySelector("#join-room");
const roomCodeInput = document.querySelector("#room-code");
const roomStatusElement = document.querySelector("#room-status");
const copyRoomLinkButton = document.querySelector("#copy-room-link");

let board = Array(9).fill(null);
let playerMarks = { player1: "X", player2: "O" };
let currentPlayer = "player1";
let scores = { player1: 0, player2: 0 };
let roundOver = false;
let winner = null;
let databaseApi = null;
let currentUser = null;
let onlineRoom = null;
let latestRoomData = null;
let unsubscribeFromRoom = null;

function playerName(player) {
  return player === "player1" ? "Player 1" : "Player 2";
}

function otherPlayer(player) {
  return player === "player1" ? "player2" : "player1";
}

function getWinningLine(cellsToCheck = board) {
  return winningLines.find(([first, second, third]) =>
    (cellsToCheck[first] === "X" || cellsToCheck[first] === "O") &&
    cellsToCheck[first] === cellsToCheck[second] &&
    cellsToCheck[first] === cellsToCheck[third]
  );
}

function render() {
  const bothPlayersJoined = !onlineRoom ||
    (latestRoomData?.players?.player1 && latestRoomData?.players?.player2);

  cells.forEach((cell, index) => {
    const mark = board[index];
    cell.textContent = mark ?? "";
    cell.disabled = roundOver ||
      mark !== null ||
      !bothPlayersJoined ||
      (onlineRoom !== null && currentPlayer !== onlineRoom.player);
    cell.classList.toggle("mark-x", mark === "X");
    cell.classList.toggle("mark-o", mark === "O");
    cell.classList.toggle("winning-cell", Boolean(getWinningLine()?.includes(index)));
    cell.setAttribute(
      "aria-label",
      `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}${mark ? `, ${mark}` : ""}`,
    );
  });

  for (const player of players) {
    const mark = playerMarks[player];
    scoreElements[player].textContent = scores[player];
    playerMarkElements[player].textContent = mark;
    playerCardElements[player].classList.toggle("score-x", mark === "X");
    playerCardElements[player].classList.toggle("score-o", mark === "O");
  }

  if (roundOver) {
    statusMessageElement.textContent = winner ? `${playerName(winner)} wins!` : "It's a draw!";
  } else if (onlineRoom && !bothPlayersJoined) {
    statusMessageElement.textContent = "Waiting for Player 2 to join...";
  } else {
    statusMessageElement.textContent = `${playerName(currentPlayer)}'s turn`;
  }
  if (connectionModeElement) {
    connectionModeElement.textContent = onlineRoom ? "Online" : "Offline";
  }

  nextRoundButton.hidden = !roundOver || !bothPlayersJoined;
}

function updateRoomMessage(message, isError = false) {
  roomStatusElement.textContent = message;
  roomStatusElement.classList.toggle("error", isError);
}

function applyRoomData(roomData) {
  latestRoomData = roomData;
  const state = roomData.state;

  if (!state || typeof state.board !== "string" || state.board.length !== 9) {
    updateRoomMessage("This room has invalid game data.", true);
    return;
  }

  board = [...state.board].map((mark) => mark === "-" ? null : mark);
  playerMarks = state.xPlayer === "player1"
    ? { player1: "X", player2: "O" }
    : { player1: "O", player2: "X" };
  currentPlayer = state.turn;
  scores = state.scores;
  roundOver = state.roundOver;
  winner = state.winner ?? null;

  const myPlayer = roomData.players.player1 === currentUser.uid ? "player1" : "player2";
  onlineRoom.player = myPlayer;
  const roomReady = Boolean(roomData.players.player1 && roomData.players.player2);
  updateRoomMessage(
    `Room ${onlineRoom.code} - You are ${playerName(myPlayer)} - ${
      roomReady ? "Both players connected." : "Share the invite link with Player 2."
    }`,
  );
  render();
}

function makeRoomState() {
  return {
    board: "---------",
    xPlayer: "player1",
    turn: "player1",
    scores: { player1: 0, player2: 0 },
    roundOver: false,
    winner: null,
  };
}

function makeRoomCode() {
  const randomValues = crypto.getRandomValues(new Uint8Array(8));
  return [...randomValues]
    .map((value) => roomAlphabet[value % roomAlphabet.length])
    .join("");
}

async function createRoom() {
  createRoomButton.disabled = true;
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeRoomCode();
      const roomRef = databaseApi.ref(databaseApi.database, `rooms/${code}`);
      const result = await databaseApi.runTransaction(roomRef, (currentData) =>
        currentData === null
          ? {
              players: { player1: currentUser.uid, player2: null },
              state: makeRoomState(),
            }
          : undefined
      );

      if (result.committed) {
        openRoom(code, "player1");
        return;
      }
    }
    throw new Error("Could not allocate a unique room code. Please try again.");
  } finally {
    createRoomButton.disabled = false;
  }
}

async function joinRoom(code) {
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{8}$/.test(normalizedCode)) {
    throw new Error("Enter a valid 8-character room code.");
  }

  joinRoomButton.disabled = true;
  try {
    const roomRef = databaseApi.ref(databaseApi.database, `rooms/${normalizedCode}`);
    const roomSnapshot = await databaseApi.get(roomRef);
    if (!roomSnapshot.exists()) {
      throw new Error("That room does not exist. Check the invite link or room code.");
    }

    const roomData = roomSnapshot.val();
    if (roomData.players.player1 === currentUser.uid) {
      openRoom(normalizedCode, "player1");
      return;
    }
    if (roomData.players.player2 === currentUser.uid) {
      openRoom(normalizedCode, "player2");
      return;
    }
    if (roomData.players.player2) {
      throw new Error("That room is already full.");
    }

    const player2Ref = databaseApi.ref(
      databaseApi.database,
      `rooms/${normalizedCode}/players/player2`,
    );
    const result = await databaseApi.runTransaction(player2Ref, (player2Uid) => {
      if (player2Uid === null || player2Uid === currentUser.uid) {
        return currentUser.uid;
      }
      return;
    });

    if (!result.committed) {
      throw new Error("That room was just filled by another player.");
    }

    openRoom(normalizedCode, "player2");
  } finally {
    joinRoomButton.disabled = false;
  }
}

function openRoom(code, player) {
  unsubscribeFromRoom?.();
  latestRoomData = null;
  onlineRoom = {
    code,
    player,
    ref: databaseApi.ref(databaseApi.database, `rooms/${code}`),
  };
  roomCodeInput.value = code;
  copyRoomLinkButton.hidden = false;
  render();

  const inviteUrl = new URL(window.location.href);
  inviteUrl.searchParams.set("room", code);
  window.history.replaceState({}, "", inviteUrl);

  unsubscribeFromRoom = databaseApi.onValue(
    onlineRoom.ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        updateRoomMessage("This room no longer exists.", true);
        return;
      }
      applyRoomData(snapshot.val());
    },
    (error) => updateRoomMessage(`Room connection failed: ${error.message}`, true),
  );
}

async function playOnline(index) {
  const room = onlineRoom;
  if (!room || currentPlayer !== room.player || board[index] !== null || roundOver) return;

  const result = await databaseApi.runTransaction(room.ref, (roomData) => {
    if (!roomData || roomData.state.roundOver || roomData.state.turn !== room.player) return;
    if (!roomData.players.player1 || !roomData.players.player2) return;

    const state = roomData.state;
    const nextBoard = [...state.board];
    if (nextBoard[index] !== "-") return;
    nextBoard[index] = state.xPlayer === room.player ? "X" : "O";

    const line = getWinningLine(nextBoard);
    const isDraw = !line && nextBoard.every((mark) => mark !== "-");
    const nextScores = { ...state.scores };
    const nextWinner = line ? room.player : null;
    if (nextWinner) nextScores[room.player] += 1;

    return {
      ...roomData,
      state: {
        ...state,
        board: nextBoard.join(""),
        turn: line || isDraw ? state.turn : otherPlayer(room.player),
        scores: nextScores,
        roundOver: Boolean(line || isDraw),
        winner: nextWinner,
      },
    };
  });

  if (!result.committed) {
    updateRoomMessage("Move was not accepted. The game may have changed; try again.", true);
  }
}

async function startNextOnlineRound() {
  if (!onlineRoom) return;
  const room = onlineRoom;
  const result = await databaseApi.runTransaction(room.ref, (roomData) => {
    if (!roomData?.state.roundOver || !roomData.players.player2) return;
    const xPlayer = otherPlayer(roomData.state.xPlayer);
    return {
      ...roomData,
      state: {
        ...roomData.state,
        board: "---------",
        xPlayer,
        turn: xPlayer,
        roundOver: false,
        winner: null,
      },
    };
  });

  if (!result.committed) {
    updateRoomMessage("Could not start the next round. Please try again.", true);
  }
}

function playLocal(index) {
  if (roundOver || board[index] !== null) return;

  board[index] = playerMarks[currentPlayer];
  const winningLine = getWinningLine();

  if (winningLine) {
    scores[currentPlayer] += 1;
    winner = currentPlayer;
    roundOver = true;
  } else if (board.every((cell) => cell !== null)) {
    roundOver = true;
  } else {
    currentPlayer = otherPlayer(currentPlayer);
  }

  render();
}

function startNextLocalRound() {
  board = Array(9).fill(null);
  playerMarks = { player1: playerMarks.player2, player2: playerMarks.player1 };
  currentPlayer = playerMarks.player1 === "X" ? "player1" : "player2";
  roundOver = false;
  winner = null;
  render();
}

async function initializeFirebase() {
  const requiredConfigFields = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
  const configured = requiredConfigFields.every((field) =>
    typeof firebaseConfig[field] === "string" && firebaseConfig[field].trim() !== ""
  );
  if (!configured) {
    updateRoomMessage("Add your Firebase web app settings, including databaseURL, to firebase-config.js.");
    return;
  }

  try {
    const [appSdk, authSdk, databaseSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js"),
    ]);
    const app = appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const credential = await authSdk.signInAnonymously(auth);
    currentUser = credential.user;

    databaseApi = {
      database: databaseSdk.getDatabase(app),
      get: databaseSdk.get,
      onValue: databaseSdk.onValue,
      ref: databaseSdk.ref,
      runTransaction: databaseSdk.runTransaction,
    };
    createRoomButton.disabled = false;
    joinRoomButton.disabled = false;
    updateRoomMessage("Firebase connected. Create a room or join with a code.");
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    updateRoomMessage(`Online play is unavailable: ${error.message}`, true);
    return;
  }

  const roomFromUrl = new URLSearchParams(window.location.search).get("room");
  if (roomFromUrl) {
    roomCodeInput.value = roomFromUrl;
    try {
      await joinRoom(roomFromUrl);
    } catch (error) {
      updateRoomMessage(error.message, true);
    }
  }
}

boardElement.addEventListener("click", (event) => {
  const cell = event.target.closest("[data-cell]");
  if (!cell) return;
  const index = Number(cell.dataset.cell);
  if (onlineRoom) {
    playOnline(index).catch((error) => {
      console.error("Online move failed:", error);
      updateRoomMessage(`Move failed: ${error.message}`, true);
    });
  } else {
    playLocal(index);
  }
});

nextRoundButton.addEventListener("click", () => {
  if (onlineRoom) {
    startNextOnlineRound().catch((error) => {
      console.error("Starting the next round failed:", error);
      updateRoomMessage(`Could not start the next round: ${error.message}`, true);
    });
  } else {
    startNextLocalRound();
  }
});

createRoomButton.addEventListener("click", () => {
  createRoom().catch((error) => {
    console.error("Creating a room failed:", error);
    updateRoomMessage(`Could not create a room: ${error.message}`, true);
  });
});

joinRoomButton.addEventListener("click", () => {
  joinRoom(roomCodeInput.value).catch((error) => {
    console.error("Joining a room failed:", error);
    updateRoomMessage(error.message, true);
  });
});

copyRoomLinkButton.addEventListener("click", async () => {
  const inviteUrl = new URL(window.location.href);
  inviteUrl.searchParams.set("room", onlineRoom.code);
  try {
    await navigator.clipboard.writeText(inviteUrl.href);
    updateRoomMessage("Invite link copied.");
  } catch (error) {
    console.error("Copying the invite link failed:", error);
    updateRoomMessage(`Could not copy the link: ${error.message}`, true);
  }
});

render();
initializeFirebase().catch((error) => {
  console.error("Firebase startup failed:", error);
  updateRoomMessage(`Online play is unavailable: ${error.message}`, true);
});

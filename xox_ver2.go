package main

import (
	"fmt"
	"os"

	"golang.org/x/term"
)

func main() {
	var arr [3][3]string
	startGame(&arr)

	xWin := 0
	oWin := 0

	player := "X"
	firstDraw := true
	clearLines := 6

	for count := 1; count <= 9; count++ {
		if !firstDraw {
			fmt.Printf("\033[%dA\r\033[J", clearLines)
		}
		firstDraw = false
		clearLines = 6

		drawBoard(arr, xWin, oWin)
		fmt.Printf("			Choose for %s: (1-9, q to quit) ", player)

		temp, err := getch()
		if err != nil {
			panic(err)
		}

		if temp == 3 || temp == 'q' || temp == 'Q' {
			fmt.Println("\nExited.")
			break
		}

		loc := int(temp - '0')
		if loc < 1 || loc > 9 {
			count--
			continue
		}

		row := 2 - (loc-1)/3
		column := (loc - 1) % 3

		if arr[row][column] == "X" || arr[row][column] == "O" {
			count--
			continue
		}

		arr[row][column] = player

		winner := ""
		if count >= 5 {
			winner = checkWinner(&arr)
		}

		if winner != "" || count == 9 {
			if winner == "X" {
				xWin++
			} else if winner == "O" {
				oWin++
			}

			fmt.Printf("\033[%dA\r\033[J", clearLines)
			drawBoard(arr, xWin, oWin)

			if winner != "" {
				fmt.Printf("			>>> Winner: %s! <<<\n", winner)
			} else {
				fmt.Println("			>>> It's a Draw! <<<")
			}
			fmt.Print("			Press any key for next round (q to quit)... ")

			key, _ := getch()
			if key == 3 || key == 'q' || key == 'Q' {
				fmt.Println("\nExited.")
				break
			}

			startGame(&arr)
			player = "X"
			count = 0
			clearLines = 7
			continue
		}

		if player == "X" {
			player = "O"
		} else {
			player = "X"
		}
	}
}

func drawBoard(arr [3][3]string, xWin, oWin int) {
	fmt.Printf("			 Total Score %d - %d\n", xWin, oWin)
	fmt.Printf(`			--|----|----|----|--
			--| %2v | %2v | %2v |--
			--| %2v | %2v | %2v |--
			--| %2v | %2v | %2v |--
			--|----|----|----|--
`, arr[0][0], arr[0][1], arr[0][2], arr[1][0], arr[1][1], arr[1][2], arr[2][0], arr[2][1], arr[2][2])
}

func startGame(arr *[3][3]string) {
	*arr = [3][3]string{
		{"7", "8", "9"},
		{"4", "5", "6"},
		{"1", "2", "3"},
	}
}

func checkWinner(arr *[3][3]string) string {
	winLines := [8][3][2]int{
		{{0, 0}, {0, 1}, {0, 2}}, // horizontal
		{{1, 0}, {1, 1}, {1, 2}},
		{{2, 0}, {2, 1}, {2, 2}},
		{{0, 0}, {1, 0}, {2, 0}}, // vertical
		{{0, 1}, {1, 1}, {2, 1}},
		{{0, 2}, {1, 2}, {2, 2}},
		{{0, 0}, {1, 1}, {2, 2}}, // diagonal
		{{0, 2}, {1, 1}, {2, 0}},
	}

	for _, line := range winLines {
		a, b, c := line[0], line[1], line[2]
		if arr[a[0]][a[1]] == arr[b[0]][b[1]] && arr[b[0]][b[1]] == arr[c[0]][c[1]] {
			winner := arr[a[0]][a[1]]
			// Kazanan 3 hücreyi yeşil renge boya
			arr[a[0]][a[1]] = " \033[32m" + winner + "\033[0m"
			arr[b[0]][b[1]] = " \033[32m" + winner + "\033[0m"
			arr[c[0]][c[1]] = " \033[32m" + winner + "\033[0m"
			return winner
		}
	}
	return ""
}

func getch() (byte, error) {
	fd := int(os.Stdin.Fd())
	oldState, err := term.MakeRaw(fd)
	if err != nil {
		return 0, err
	}
	defer term.Restore(fd, oldState)

	// 3 byte'lık buffer: Ok tuşları gibi çoklu byte dizilerini tek seferde yutar
	buf := make([]byte, 3)
	n, err := os.Stdin.Read(buf)
	if err != nil {
		return 0, err
	}
	// Eğer tek karakter basıldıysa onu döndür, çoklu byte (ok tuşu vb.) ise 0 döndür
	if n == 1 {
		return buf[0], nil
	}
	return 0, nil
}

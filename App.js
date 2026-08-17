
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';

// ---------- Paleta (mesmos tokens da versão web) ----------
const COLORS = {
  paper: '#deeeea',
  ink: '#1f062e',
  lineThin: '#c9c0ac',
  lineThick: '#780022',
  accent: '#8a4b2e',
  accentSoft: '#e7c9a8',
  given: '#e3a4ce',
  user: '#8a4b2e',
  error: '#b23a3a',
  success: '#3a7d5c',
  peer: '#e9e2d2',
  sameValue: '#561845',
};

const MAX_MISTAKES = 3;

// ---------- Funções puras de geração/validação do Sudoku ----------
function emptyGrid() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function isValid(grid, r, c, val) {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === val) return false;
    if (grid[i][c] === val) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (grid[br + i][bc + j] === val) return false;
    }
  }
  return true;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fillGrid(grid) {
  for (let pos = 0; pos < 81; pos++) {
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    if (grid[r][c] !== 0) continue;
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const n of nums) {
      if (isValid(grid, r, c, n)) {
        grid[r][c] = n;
        if (fillGrid(grid)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }
  return true;
}

function countSolutions(grid, limit) {
  let count = 0;
  function solve() {
    if (count >= limit) return;
    for (let pos = 0; pos < 81; pos++) {
      const r = Math.floor(pos / 9);
      const c = pos % 9;
      if (grid[r][c] === 0) {
        for (let n = 1; n <= 9; n++) {
          if (isValid(grid, r, c, n)) {
            grid[r][c] = n;
            solve();
            grid[r][c] = 0;
            if (count >= limit) return;
          }
        }
        return;
      }
    }
    count++;
  }
  solve();
  return count;
}

function generatePuzzle(clues) {
  const full = emptyGrid();
  fillGrid(full);
  const puz = full.map((row) => row.slice());
  const cells = shuffle(Array.from({ length: 81 }, (_, i) => i));
  let removed = 0;
  const toRemove = 81 - clues;
  for (const pos of cells) {
    if (removed >= toRemove) break;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const backup = puz[r][c];
    if (backup === 0) continue;
    puz[r][c] = 0;
    const copy = puz.map((row) => row.slice());
    const sol = countSolutions(copy, 2);
    if (sol !== 1) {
      puz[r][c] = backup;
    } else {
      removed++;
    }
  }
  return { full, puz };
}

function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

// ---------- Componente principal ----------
export default function App() {
  const [solution, setSolution] = useState(emptyGrid());
  const [puzzle, setPuzzle] = useState(emptyGrid());
  const [board, setBoard] = useState(emptyGrid());
  const [given, setGiven] = useState(
    Array.from({ length: 9 }, () => Array(9).fill(false))
  );
  const [notes, setNotes] = useState(
    Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()))
  );
  const [selected, setSelected] = useState(null); // {r,c}
  const [notesMode, setNotesMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [difficulty, setDifficulty] = useState(30); // clues
  const timerRef = useRef(null);

  const startTimer = useCallback(() => {
    setSeconds(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
  }, []);

  const startNewGame = useCallback((clues) => {
    const { full, puz } = generatePuzzle(clues);
    setSolution(full);
    setPuzzle(puz.map((row) => row.slice()));
    setBoard(puz.map((row) => row.slice()));
    setGiven(puz.map((row) => row.map((v) => v !== 0)));
    setNotes(Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set())));
    setSelected(null);
    setMistakes(0);
    setGameOver(false);
    setWon(false);
    startTimer();
  }, [startTimer]);

  useEffect(() => {
    startNewGame(difficulty);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restartBoard = () => {
    setBoard(puzzle.map((row) => row.slice()));
    setGiven(puzzle.map((row) => row.map((v) => v !== 0)));
    setNotes(Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set())));
    setMistakes(0);
    setGameOver(false);
    setWon(false);
    startTimer();
  };

  const isBoardComplete = (b) => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (b[r][c] !== solution[r][c]) return false;
      }
    }
    return true;
  };

  const endGame = (didWin) => {
    setGameOver(true);
    setWon(didWin);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const selectCell = (r, c) => {
    if (gameOver) return;
    setSelected({ r, c });
  };

  const inputNumber = (n) => {
    if (!selected || gameOver) return;
    const { r, c } = selected;
    if (given[r][c]) return;

    if (notesMode) {
      if (board[r][c] !== 0) return;
      setNotes((prev) => {
        const next = prev.map((row) => row.map((s) => new Set(s)));
        if (next[r][c].has(n)) next[r][c].delete(n);
        else next[r][c].add(n);
        return next;
      });
      return;
    }

    const newBoard = board.map((row) => row.slice());
    newBoard[r][c] = n;
    setBoard(newBoard);

    setNotes((prev) => {
      const next = prev.map((row) => row.map((s) => new Set(s)));
      next[r][c] = new Set();
      return next;
    });

    if (solution[r][c] !== n) {
      const newMistakes = mistakes + 1;
      setMistakes(newMistakes);
      if (newMistakes >= MAX_MISTAKES) {
        endGame(false);
      }
    } else if (isBoardComplete(newBoard)) {
      endGame(true);
    }
  };

  const eraseCell = () => {
    if (!selected || gameOver) return;
    const { r, c } = selected;
    if (given[r][c]) return;
    const newBoard = board.map((row) => row.slice());
    newBoard[r][c] = 0;
    setBoard(newBoard);
    setNotes((prev) => {
      const next = prev.map((row) => row.map((s) => new Set(s)));
      next[r][c] = new Set();
      return next;
    });
  };

  const giveHint = () => {
    if (gameOver) return;
    let target = selected;
    if (!target || board[target.r][target.c] === solution[target.r][target.c]) {
      target = null;
      outer: for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board[r][c] !== solution[r][c]) {
            target = { r, c };
            break outer;
          }
        }
      }
    }
    if (!target) return;
    const { r, c } = target;
    const newBoard = board.map((row) => row.slice());
    newBoard[r][c] = solution[r][c];
    setBoard(newBoard);
    setGiven((prev) => {
      const next = prev.map((row) => row.slice());
      next[r][c] = true;
      return next;
    });
    setNotes((prev) => {
      const next = prev.map((row) => row.map((s) => new Set(s)));
      next[r][c] = new Set();
      return next;
    });
    setSelected(target);
    if (isBoardComplete(newBoard)) endGame(true);
  };

  // ---------- Helpers de estilo por célula ----------
  const cellStyle = (r, c) => {
    const styles_ = [gridStyles.cell];
    if (c % 3 === 2 && c !== 8) styles_.push(gridStyles.borderRight);
    if (r % 3 === 2 && r !== 8) styles_.push(gridStyles.borderBottom);

    if (selected) {
      const { r: sr, c: sc } = selected;
      const sameRow = r === sr;
      const sameCol = c === sc;
      const sameBox = Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3);
      const sameVal = board[sr][sc] !== 0 && board[r][c] === board[sr][sc];
      if (sameRow || sameCol || sameBox) styles_.push(gridStyles.peer);
      if (sameVal) styles_.push(gridStyles.sameValue);
      if (r === sr && c === sc) styles_.push(gridStyles.selected);
    }
    return styles_;
  };

  const cellTextStyle = (r, c) => {
    const val = board[r][c];
    if (given[r][c]) return gridStyles.givenText;
    if (val !== 0 && val !== solution[r][c]) return gridStyles.errorText;
    return gridStyles.userText;
  };

  const mistakesLabel = `${mistakes}/${MAX_MISTAKES}`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.sheet}>
          {/* Cabeçalho */}
          <View style={styles.header}>
            <Text style={styles.title}>
              SUDO<Text style={{ color: COLORS.accent }}>KU</Text>
            </Text>
            <View>
              <Text style={styles.metaText}></Text>
              <Text style={[styles.metaText, mistakes > 0 && styles.metaWarn]}>
                Erros: {mistakesLabel}
              </Text>
            </View>
          </View>

          {/* Barra de ferramentas */}
          <View style={styles.toolbar}>
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={difficulty}
                onValueChange={(val) => {
                  setDifficulty(val);
                  startNewGame(val);
                }}
                style={styles.picker}
                dropdownIconColor={COLORS.ink}
              >
                <Picker.Item label="Fácil" value={36} />
                <Picker.Item label="Médio" value={30} />
                <Picker.Item label="Difícil" value={24} />
              </Picker>
            </View>

            <TouchableOpacity style={styles.btn} onPress={() => startNewGame(difficulty)}>
              <Text style={styles.btnText}>Novo jogo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btn}
              onPress={() => setNotesMode((v) => !v)}
            >
              <Text style={styles.btnText}>Notas: {notesMode ? 'On' : 'Off'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.toolbar}>
            <TouchableOpacity style={styles.btn} onPress={eraseCell}>
              <Text style={styles.btnText}>Apagar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btn} onPress={giveHint}>
              <Text style={styles.btnText}>Dica</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btn} onPress={restartBoard}>
              <Text style={styles.btnText}>Reiniciar</Text>
            </TouchableOpacity>
          </View>

          {/* Tabuleiro */}
          <View style={gridStyles.board}>
            {board.map((row, r) => (
              <View key={r} style={gridStyles.row}>
                {row.map((val, c) => {
                  const showNotes = val === 0 && notes[r][c] && notes[r][c].size > 0;
                  return (
                    <TouchableOpacity
                      key={c}
                      style={cellStyle(r, c)}
                      onPress={() => selectCell(r, c)}
                      activeOpacity={0.7}
                    >
                      {val !== 0 ? (
                        <Text style={cellTextStyle(r, c)}>{val}</Text>
                      ) : showNotes ? (
                        <View style={gridStyles.notesGrid}>
                          {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                            <Text key={n} style={gridStyles.noteText}>
                              {notes[r][c].has(n) ? n : ''}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Teclado numérico */}
          <View style={styles.numpad}>
            {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
              <TouchableOpacity
                key={n}
                style={styles.numBtn}
                onPress={() => inputNumber(n)}
              >
                <Text style={styles.numBtnText}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Banner de vitória/derrota */}
          {gameOver && (
            <View
              style={[
                styles.banner,
                { backgroundColor: won ? COLORS.success : COLORS.error },
              ]}
            >
              <Text style={styles.bannerText}>
                {won
                  ? `Parabéns! Sudoku concluído em ${formatTime(seconds)} 🎉`
                  : 'Fim de jogo — muitos erros. Tente de novo!'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- Estilos gerais ----------
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.ink,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: COLORS.paper,
    borderRadius: 4,
    padding: 16,
    width: '100%',
    maxWidth: 480,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.ink,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  metaText: {
    fontSize: 12,
    color: COLORS.ink,
    textAlign: 'right',
    opacity: 0.75,
  },
  metaWarn: {
    color: COLORS.error,
    fontWeight: '700',
    opacity: 1,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  pickerWrap: {
    borderWidth: 1,
    borderColor: COLORS.lineThick,
    borderRadius: 15,
    overflow: 'hidden',
    minWidth: 110,
  },
  picker: {
    height: 36,
    color: COLORS.ink,
  },
  btn: {
    borderWidth: 1,
    borderColor: COLORS.lineThick,
    borderRadius: 2,
    paddingVertical: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 12,
    color: COLORS.ink,
    fontWeight: '600',
  },
  numpad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  numBtn: {
    width: '10.5%',
    aspectRatio: 1,
    borderWidth: 1,
    borderColor: COLORS.lineThick,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  numBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  banner: {
    marginTop: 12,
    padding: 12,
    borderRadius: 2,
  },
  bannerText: {
    color: COLORS.paper,
    fontWeight: '700',
    textAlign: 'center',
  },
});

// ---------- Estilos do tabuleiro ----------
const gridStyles = StyleSheet.create({
  board: {
    borderWidth: 3,
    borderColor: COLORS.lineThick,
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderWidth: 0.5,
    borderColor: COLORS.lineThin,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  borderRight: {
    borderRightWidth: 2,
    borderRightColor: COLORS.lineThick,
  },
  borderBottom: {
    borderBottomWidth: 2,
    borderBottomColor: COLORS.lineThick,
  },
  selected: {
    backgroundColor: COLORS.accentSoft,
  },
  peer: {
    backgroundColor: COLORS.peer,
  },
  sameValue: {
    backgroundColor: COLORS.sameValue,
  },
  givenText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.given,
  },
  userText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.user,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.error,
  },
  notesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    height: '100%',
  },
  noteText: {
    width: '33.33%',
    height: '33.33%',
    fontSize: 8,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#7a7263',
  },
});
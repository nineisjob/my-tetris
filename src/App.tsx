import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Pause, RotateCcw, ArrowLeft, ArrowRight, ArrowDown, ArrowUp } from 'lucide-react';

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;

type TetrominoType = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z';

const SHAPES: Record<TetrominoType, number[][]> = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
};

const COLORS: Record<TetrominoType, string> = {
  I: 'bg-cyan-400',
  J: 'bg-blue-500',
  L: 'bg-orange-500',
  O: 'bg-yellow-400',
  S: 'bg-green-500',
  T: 'bg-purple-500',
  Z: 'bg-red-500',
};

type Board = (TetrominoType | null)[][];

interface Player {
  pos: { x: number; y: number };
  tetromino: TetrominoType;
  shape: number[][];
}

const createEmptyBoard = (): Board =>
  Array.from({ length: BOARD_HEIGHT }, () => Array(BOARD_WIDTH).fill(null));

const checkCollision = (
  piece: Player,
  board: Board,
  { x: moveX, y: moveY }: { x: number; y: number }
) => {
  for (let y = 0; y < piece.shape.length; y++) {
    for (let x = 0; x < piece.shape[y].length; x++) {
      if (piece.shape[y][x] !== 0) {
        const newY = piece.pos.y + y + moveY;
        const newX = piece.pos.x + x + moveX;
        if (
          newY >= BOARD_HEIGHT ||
          newX < 0 ||
          newX >= BOARD_WIDTH ||
          (newY >= 0 && board[newY][newX] !== null)
        ) {
          return true;
        }
      }
    }
  }
  return false;
};

function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay !== null) {
      const id = setInterval(() => savedCallback.current(), delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}

const generateBag = (): TetrominoType[] => {
  const bag: TetrominoType[] = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
};

export default function App() {
  const [dropTime, setDropTime] = useState<number | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lines, setLines] = useState(0);
  const [board, setBoard] = useState<Board>(createEmptyBoard());
  const [nextTetromino, setNextTetromino] = useState<TetrominoType>('I');
  const [player, setPlayer] = useState<Player>({
    pos: { x: 0, y: 0 },
    tetromino: 'I',
    shape: SHAPES['I'],
  });

  const bagRef = useRef<TetrominoType[]>([]);

  const getNextPiece = useCallback(() => {
    if (bagRef.current.length === 0) {
      bagRef.current = generateBag();
    }
    return bagRef.current.pop()!;
  }, []);

  const resetPlayer = useCallback(() => {
    const next = nextTetromino;
    const newNext = getNextPiece();
    setNextTetromino(newNext);
    setPlayer({
      pos: { x: BOARD_WIDTH / 2 - Math.floor(SHAPES[next][0].length / 2), y: 0 },
      tetromino: next,
      shape: SHAPES[next],
    });
  }, [nextTetromino, getNextPiece]);

  const lockPiece = useCallback(
    (currentPlayer: Player) => {
      if (currentPlayer.pos.y < 1) {
        setGameOver(true);
        setDropTime(null);
      }

      setBoard((prevBoard) => {
        const newBoard = prevBoard.map((row) => [...row]);
        currentPlayer.shape.forEach((row, y) => {
          row.forEach((value, x) => {
            if (value !== 0) {
              const boardY = y + currentPlayer.pos.y;
              const boardX = x + currentPlayer.pos.x;
              if (boardY >= 0 && boardY < BOARD_HEIGHT) {
                newBoard[boardY][boardX] = currentPlayer.tetromino;
              }
            }
          });
        });

        let linesCleared = 0;
        const finalBoard = newBoard.reduce((acc, row) => {
          if (row.every((cell) => cell !== null)) {
            linesCleared += 1;
            acc.unshift(Array(BOARD_WIDTH).fill(null));
            return acc;
          }
          acc.push(row);
          return acc;
        }, [] as Board);

        if (linesCleared > 0) {
          setLines((prev) => {
            const newLines = prev + linesCleared;
            setLevel((prevLevel) => {
              const newLevel = Math.floor(newLines / 10) + 1;
              if (newLevel > prevLevel) {
                setDropTime(1000 / newLevel + 200);
              }
              return newLevel;
            });
            return newLines;
          });
          setScore((prev) => prev + [0, 40, 100, 300, 1200][linesCleared] * level);
        }
        return finalBoard;
      });

      resetPlayer();
    },
    [level, resetPlayer]
  );

  const drop = useCallback(() => {
    if (!checkCollision(player, board, { x: 0, y: 1 })) {
      setPlayer((prev) => ({ ...prev, pos: { x: prev.pos.x, y: prev.pos.y + 1 } }));
    } else {
      lockPiece(player);
    }
  }, [player, board, lockPiece]);

  const hardDrop = useCallback(() => {
    let dropY = 0;
    while (!checkCollision(player, board, { x: 0, y: dropY + 1 })) {
      dropY += 1;
    }
    const droppedPlayer = { ...player, pos: { x: player.pos.x, y: player.pos.y + dropY } };
    lockPiece(droppedPlayer);
  }, [player, board, lockPiece]);

  const movePlayer = useCallback(
    (dir: number) => {
      if (!checkCollision(player, board, { x: dir, y: 0 })) {
        setPlayer((prev) => ({ ...prev, pos: { x: prev.pos.x + dir, y: prev.pos.y } }));
      }
    },
    [player, board]
  );

  const rotate = (matrix: number[][]) => {
    const rotated = matrix[0].map((_, index) => matrix.map((col) => col[index]));
    return rotated.map((row) => row.reverse());
  };

  const playerRotate = useCallback(() => {
    const clonedPlayer = JSON.parse(JSON.stringify(player));
    clonedPlayer.shape = rotate(clonedPlayer.shape);

    const pos = clonedPlayer.pos.x;
    let offset = 1;
    while (checkCollision(clonedPlayer, board, { x: 0, y: 0 })) {
      clonedPlayer.pos.x += offset;
      offset = -(offset + (offset > 0 ? 1 : -1));
      if (offset > clonedPlayer.shape[0].length) {
        return; // Cannot rotate
      }
    }
    setPlayer(clonedPlayer);
  }, [player, board]);

  useInterval(() => {
    drop();
  }, isPaused || gameOver ? null : dropTime);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOver || isPaused) return;
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          movePlayer(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          movePlayer(1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          drop();
          break;
        case 'ArrowUp':
          e.preventDefault();
          playerRotate();
          break;
        case ' ':
          e.preventDefault();
          hardDrop();
          break;
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [movePlayer, drop, playerRotate, hardDrop, gameOver, isPaused]);

  const startGame = () => {
    setBoard(createEmptyBoard());
    setDropTime(1000);
    setScore(0);
    setLevel(1);
    setLines(0);
    setGameOver(false);
    setIsPaused(false);
    bagRef.current = generateBag();
    const firstPiece = getNextPiece();
    setNextTetromino(getNextPiece());
    setPlayer({
      pos: { x: BOARD_WIDTH / 2 - Math.floor(SHAPES[firstPiece][0].length / 2), y: 0 },
      tetromino: firstPiece,
      shape: SHAPES[firstPiece],
    });
  };

  const togglePause = () => {
    if (!gameOver && dropTime) {
      setIsPaused((prev) => !prev);
    }
  };

  // Render display board
  const displayBoard = board.map((row) => [...row]);

  let ghostPos = { ...player.pos };
  if (player.tetromino && !gameOver && !isPaused) {
    while (!checkCollision({ ...player, pos: ghostPos }, board, { x: 0, y: 1 })) {
      ghostPos.y += 1;
    }
    player.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          const boardY = y + ghostPos.y;
          const boardX = x + ghostPos.x;
          if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
            if (displayBoard[boardY][boardX] === null) {
              displayBoard[boardY][boardX] = `GHOST-${player.tetromino}` as any;
            }
          }
        }
      });
    });

    player.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          const boardY = y + player.pos.y;
          const boardX = x + player.pos.x;
          if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
            displayBoard[boardY][boardX] = player.tetromino;
          }
        }
      });
    });
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-mono flex flex-col items-center justify-center p-4">
      <h1 className="text-4xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">
        TETRIS
      </h1>

      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Game Board */}
        <div className="bg-zinc-900 p-2 rounded-xl border border-zinc-800 shadow-2xl relative">
          <div className="grid grid-cols-10 grid-rows-20 gap-[1px] bg-zinc-800 w-[240px] h-[480px] md:w-[300px] md:h-[600px]">
            {displayBoard.map((row, y) =>
              row.map((cell, x) => {
                let colorClass = 'bg-zinc-900';
                let borderClass = 'border-zinc-800/50';
                if (cell) {
                  if (typeof cell === 'string' && cell.startsWith('GHOST-')) {
                    const type = cell.split('-')[1] as TetrominoType;
                    colorClass = COLORS[type].replace('bg-', 'bg-').concat('/20');
                    borderClass = 'border-white/10';
                  } else {
                    colorClass = COLORS[cell as TetrominoType];
                    borderClass = 'border-t-white/30 border-l-white/30 border-b-black/30 border-r-black/30';
                  }
                }
                return (
                  <div
                    key={`${y}-${x}`}
                    className={`w-full h-full border-2 ${colorClass} ${borderClass}`}
                  />
                );
              })
            )}
          </div>

          {gameOver && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center rounded-xl">
              <h2 className="text-3xl font-bold text-red-500 mb-4">GAME OVER</h2>
              <button
                onClick={startGame}
                className="px-6 py-2 bg-zinc-100 text-zinc-900 font-bold rounded hover:bg-zinc-300 transition-colors"
              >
                PLAY AGAIN
              </button>
            </div>
          )}

          {isPaused && !gameOver && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-xl">
              <h2 className="text-3xl font-bold text-yellow-400">PAUSED</h2>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4 w-full md:w-48">
          {/* Next Piece */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col items-center">
            <h3 className="text-zinc-400 text-sm mb-2">NEXT</h3>
            <div className="grid grid-cols-4 grid-rows-4 gap-[1px] w-16 h-16">
              {Array.from({ length: 4 }).map((_, y) =>
                Array.from({ length: 4 }).map((_, x) => {
                  const shape = SHAPES[nextTetromino];
                  const isFilled = shape[y] && shape[y][x] !== 0;
                  return (
                    <div
                      key={`next-${y}-${x}`}
                      className={`w-full h-full ${
                        isFilled
                          ? `${COLORS[nextTetromino]} border-2 border-t-white/30 border-l-white/30 border-b-black/30 border-r-black/30`
                          : 'bg-transparent'
                      }`}
                    />
                  );
                })
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-zinc-400 text-sm">SCORE</h3>
              <p className="text-xl font-bold">{score}</p>
            </div>
            <div>
              <h3 className="text-zinc-400 text-sm">LEVEL</h3>
              <p className="text-xl font-bold">{level}</p>
            </div>
            <div>
              <h3 className="text-zinc-400 text-sm">LINES</h3>
              <p className="text-xl font-bold">{lines}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex gap-2">
            <button
              onClick={startGame}
              className="flex-1 bg-zinc-800 hover:bg-zinc-700 p-3 rounded-lg flex justify-center items-center transition-colors"
            >
              <RotateCcw size={20} />
            </button>
            <button
              onClick={togglePause}
              disabled={!dropTime && !isPaused}
              className="flex-1 bg-zinc-800 hover:bg-zinc-700 p-3 rounded-lg flex justify-center items-center transition-colors disabled:opacity-50"
            >
              {isPaused ? <Play size={20} /> : <Pause size={20} />}
            </button>
          </div>

          {/* Instructions */}
          <div className="hidden md:block bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-xs text-zinc-400">
            <p className="mb-1">← → : Move</p>
            <p className="mb-1">↑ : Rotate</p>
            <p className="mb-1">↓ : Soft Drop</p>
            <p>Space : Hard Drop</p>
          </div>
        </div>
      </div>

      {/* Mobile Controls */}
      <div className="mt-6 grid grid-cols-3 gap-2 md:hidden w-[240px]">
        <button
          onClick={() => movePlayer(-1)}
          className="bg-zinc-800 p-4 rounded-lg flex justify-center active:bg-zinc-700"
        >
          <ArrowLeft size={24} />
        </button>
        <button
          onClick={playerRotate}
          className="bg-zinc-800 p-4 rounded-lg flex justify-center active:bg-zinc-700"
        >
          <ArrowUp size={24} />
        </button>
        <button
          onClick={() => movePlayer(1)}
          className="bg-zinc-800 p-4 rounded-lg flex justify-center active:bg-zinc-700"
        >
          <ArrowRight size={24} />
        </button>
        <button
          onClick={drop}
          className="bg-zinc-800 p-4 rounded-lg flex justify-center active:bg-zinc-700 col-span-1"
        >
          <ArrowDown size={24} />
        </button>
        <button
          onClick={hardDrop}
          className="bg-zinc-800 p-4 rounded-lg flex justify-center active:bg-zinc-700 col-span-2 font-bold"
        >
          DROP
        </button>
      </div>
    </div>
  );
}

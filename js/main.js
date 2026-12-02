// js/main.js
import { Game } from './Game.js';
import { BoardRenderer } from './BoardRenderer.js';
import { BoardInput } from './BoardInput.js';
import { HUD } from './HUD.js';
import { CLASSIC_PRESETS, DIAGONAL_PRESETS } from './config.js';

// 1. Находим DOM-элементы 
const canvas = document.getElementById('board');
const counterEl = document.getElementById('moves-value'); 
const buttonEl = document.getElementById('restart-button'); 
const restartLevelBtn = document.getElementById('restart-level-button');
const winMessageEl = document.getElementById('win-message'); // ID из твоего HUD
const sizeButtons = document.querySelectorAll('.size-btn');
const currentLevelEl = document.getElementById('current-level');
const maxLevelEl = document.getElementById('max-level');
const scoreEl = document.getElementById('score-value');
const highscoreEl = document.getElementById('highscore-value');
const modeInterface = document.getElementById('mode-interface');

// 2. Создаем экземпляры классов
const initialPreset = CLASSIC_PRESETS[5];
const game = new Game(initialPreset);
const renderer = new BoardRenderer(
    canvas,
    initialPreset.size
);
const hud = new HUD(
    counterEl,
    buttonEl,
    restartLevelBtn,
    winMessageEl,
    sizeButtons,
    currentLevelEl,
    maxLevelEl,
    scoreEl,
    highscoreEl
);

const input = new BoardInput(
    canvas,
    game,
    renderer,
    initialPreset.size
);

// Состояние Canvas:
// game — обычная игра;
// editing — создание пользовательской фигуры;
// applied — фигура применена, редактор завершён.
let sandboxCanvasState = 'game';
// Выбранный размер игрового поля песочницы.
// Фигура всегда рисуется на редакторе 3×3, но играть
// ею можно на 3×3, 5×5 или 7×7.
let sandboxBoardSize = 3;

// ==================================================
// ИНИЦИАЛИЗАЦИЯ ИНТЕРФЕЙСА ИГРОВЫХ РЕЖИМОВ
// ==================================================

hud.initModeDrawer({
    root: document.getElementById('mode-interface'),
    drawer: document.getElementById('mode-drawer'),
    toggle: document.getElementById('mode-drawer-toggle'),
    close: document.getElementById('mode-drawer-close'),
    backdrop: document.getElementById('mode-backdrop'),
    applyButton: document.getElementById('apply-sandbox-figure'),

    // Обработка переключения режимов.
    onModeChange: (mode) => {

        if (mode === 'sandbox') {
        // Сначала помечаем состояние как редактирование, чтобы
        // последующий notify не перерисовал классическое поле.
        sandboxCanvasState = 'editing';

        // Если песочница уже активна, останавливаем её,
        // чтобы открыть чистый редактор.
        if (game.isSandbox) {
            game.stopSandbox();
        }

        // Подсвечиваем выбранный размер игрового поля песочницы.
        hud.setActiveBoardSize(sandboxBoardSize);

        // Переводим Canvas и обработчик нажатий в режим редактора.
        input.startFigureEditing();
        } else {
        // Выход из песочницы: сначала восстанавливаем классическую
        // партию из снимка, чтобы game.boardSize вернулся к исходному,
        // а затем геометрию ввода и отрисовки.
        if (game.isSandbox) {
            game.stopSandbox();
        }

        sandboxCanvasState = 'game';

        // Возвращаем обычное игровое поле и его размер.
        input.stopFigureEditing();

        // Выбираем пресет по режиму, сохраняя размер поля.
        // Если пользователь играл на 5×5 классике и выбрал диагональ,
        // он остаётся на 5×5 диагонали.
        const presets = mode === 'diagonal' ? DIAGONAL_PRESETS : CLASSIC_PRESETS;
        const preset = presets[game.boardSize];

        if (preset)
            game.setPreset(preset);

        // Возвращаем подсветку настоящего размера игры.
        hud.setActiveBoardSize(game.boardSize);
        }
    },

    // Обработка нажатия «Применить фигуру».
    onSandboxApply: () => {
        // Получаем выбранную комбинацию ДО завершения редактирования,
        // иначе фигура будет очищена.
        const offsets = input.getFigureOffsets();

        // Пустая фигура не применяется.
        if (input.isFigureEmpty()) return;

        sandboxCanvasState = 'applied';

        // Запускаем игру песочницы: поле 3×3, генерация обратным
        // ходом по выбранной фигуре, без уровней и очков.
        game.startSandbox(offsets, sandboxBoardSize);

        // Завершаем редактирование: сбрасываем флаги редактора,
        // чтобы клики проходили в игру песочницы.
        // Геометрия остаётся 3×3, так как game.boardSize уже равен 3.
        input.stopFigureEditing();
    }
});

// 3. Подписки на изменения состояния игры (Observer)
game.subscribe((g) => {

    // Обновляем игровое поле только в обычном режиме.
    // В режиме редактирования и после применения фигуры
    // Canvas управляется отдельно, поэтому возвращать его
    // к размеру основной игры нельзя.
    if (sandboxCanvasState !== 'editing') {

        // Обновляем геометрию только при смене размера.
        if (renderer.SIZE !== g.boardSize) {
            renderer.setBoardSize(g.boardSize);
        }

        if (input.SIZE !== g.boardSize) {
            input.setBoardSize(g.boardSize);
        }

        // Отрисовываем обычное игровое поле.
        renderer.draw(g.grid, g.isGameOver);
    }

    // Обновляем счётчик
    hud.updateCounter(g.moves);

    // Обновляем номер текущего и максимального уровня
    hud.updateLevelInfo(g.level, g.maxLevel);

    // Обновление очков и рекорда при любом изменении состояния игры
    hud.updateScore(g.totalScore);
    hud.updateHighScore(g.getHighScore());

    // Меняем цвет рекорда, если он побит
    hud.setHighScoreColor(g.isHighScoreBeaten);

    // Вызов анимации очков
    if (g.lastEarnedPoints > 0) {
        hud.showScorePopup(g.lastEarnedPoints);
        //Сбрасываем, чтобы анимация не повторялась при каждом клике на новом уровне
        g.lastEarnedPoints = 0; 
    }

    // Обновляем подсветку размера только в обычном режиме.
    // В песочнице размер 3×3 устанавливается отдельно.
    if (sandboxCanvasState === 'game') {
        hud.setActiveBoardSize(g.boardSize);
    }

    // Сообщение о победе
    if (g.isGameOver)
    {
        hud.showWinMessage();
        hud.setRestartLevelDisabled(true); // Блокируем кнопку уровня
    }
    else
    {
        hud.hideWinMessage();
        hud.setRestartLevelDisabled(false); // Разблокируем кнопку уровня
    }
});

// 4. Обработка кнопок размера
hud.onBoardSizeChange((size) => {
    // В песочнице кнопки размера меняют игровое поле песочницы,
    // а не классическую партию.
    if (sandboxCanvasState === 'editing' || sandboxCanvasState === 'applied') {
        if (![3, 5, 7].includes(size)) return;
        if (size === sandboxBoardSize) return;

        sandboxBoardSize = size;
        hud.setActiveBoardSize(size);

        // Если игра песочницы уже запущена, перегенерируем поле
        // на новом размере с той же фигурой.
        if (sandboxCanvasState === 'applied' && game.isSandbox) {
            game.setSandboxBoardSize(size);
        }
        return;
    }

    // Обычный режим — выбираем пресет по активному режиму.
    const mode = hud.getSelectedGameMode();
    const presets = mode === 'diagonal' ? DIAGONAL_PRESETS : CLASSIC_PRESETS;
    const preset = presets[size];

    if (!preset) return;
    if (size === game.boardSize) return;

    game.setPreset(preset);
});

// 5. Инициализация первого уровня (вызовет notify и отрисовывает поле)
try {
    game.restart();
} catch (error) {
    console.error(error);
    hud.showLevelGenerationError();
}

// 6. Обработка кнопки "Перезапустить игру"
hud.onRestartClick(() => {
    try {
        game.restart();
    } catch (error) {
        console.error(error);
        hud.showLevelGenerationError();
    }
});

// 7. Обработка кнопки "Перезапустить уровень"
hud.onRestartLevelClick(() => {
    try {
        game.restartLevel();
    } catch (error) {
        console.error(error);
        hud.showLevelGenerationError();
    }
});

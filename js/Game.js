import { CLASSIC_TEMPLATES, DIAGONAL_TEMPLATES } from './config.js';

export class Game {
    constructor(preset) 
    {
    if (!preset)
        throw new Error('Game: preset is required');

    this.boardSize = preset.size;
    this.maxLevel = preset.maxLevel;
    this.generator = preset.generator;
    this.rule = preset.rule ?? 'classic';
    this.grid = [];

    this.grid = [];
    this.moves = 0;
    this.level = 1;
    this.isGameOver = false;
    this.lastEarnedPoints = 0;
    // Флаг того, что рекорд побит в текущей сессии
    this.isHighScoreBeaten = false;

    // Режим песочницы: активна ли свободная игра
    // с пользовательской фигурой.
    this.isSandbox = false;

    // Снимок классической партии для восстановления
    // при выходе из песочницы.
    this._classicSnapshot = null;

    // Пользовательская фигура для песочницы: список смещений
    // [dr, dc] относительно клетки клика. Пока фигура не задана,
    // используется классический крест (см. toggle()).
    this.customFigure = null;

    // Инициализация очков и накопителя ходов для текущего уровня
    this.totalScore = 0;
    this.levelMovesAccumulator = 0;

    // Хранилище рекордов
    // Ключи: 3, 5, 7 — значения: число
    this.highScores = {
        3: 0,
        5: 0,
        7: 0
    };

    this.listeners = [];
    }

    // регистрация колбэка
    subscribe(callback) {
        if (typeof callback !== 'function')
            throw new Error('subscribe: callback must be a function');
        this.listeners.push(callback);
    }

    // оповещение всех
    notify() {
        for (const fn of this.listeners) fn(this);
    }
    
    // Обработка клика
    handleClick(r, c) 
    {
        if (this.isGameOver) 
            return;

        // Инверсия клеток
        this.toggle(r, c);
        
        // Увеличение счётчика ходов (видимого и внутреннего накопителя)
        this.moves++;

        // Песочница: без уровней, очков и рекордов.
        // При победе генерируется новое случайное поле
        // с той же пользовательской фигурой.
        if (this.isSandbox) 
        {
            if (this.checkWin())
                this.generateSandboxBoard();

            this.notify();
            return;
        }

        // Классическая логика.
        this.levelMovesAccumulator++;

        // Проверка победы
        if (this.checkWin()) 
        {
            // Формула: P = floor(100 × min(1, N / M))
            const points = Math.floor(100 * Math.min(1, this.level / this.levelMovesAccumulator));
            this.totalScore += points;

            this.lastEarnedPoints = points; // Сохраняем для анимации

            // Обновление рекорда
            this.#updateHighScore();

            if (this.level < this.maxLevel) 
            {
                this.level++;
                this.levelMovesAccumulator = 0; // Сброс накопителя для нового уровня
                this.generateLevel(this.level); // Вызываем генерацию
            } 
            else
                this.isGameOver = true; // Победа на последнем уровне
        }

        // в самом конце сообщаем, что состояние изменилось
        this.notify();
    }

    // Метод инверсии клетки и её соседей
    toggle(r, c) 
    {
        // Приоритет: пользовательская фигура (песочница) > правило режима.
        // Если customFigure задан, используется она.
        // Иначе выбирается фигура по this.rule: classic или diagonal.
        const dirs = this.customFigure ?? this.#getDirectionsByRule();

        for (let [dr, dc] of dirs) 
        {
            const nr = r + dr;
            const nc = c + dc;
            
            // Проверка на выход за границы поля 5x5
            if (nr >= 0 && nr < this.boardSize && nc >= 0 && nc < this.boardSize)
                // XOR-инверсия: 0 становится 1, 1 становится 0
                this.grid[nr][nc] = this.grid[nr][nc] === 0 ? 1 : 0;
        }
    }

    // Возвращает массив смещений [dr, dc] для текущего правила режима.
    #getDirectionsByRule()
    {
        if (this.rule === 'diagonal') {
            return [
                [0, 0],    // сама клетка
                [-1, -1],  // верхний левый
                [-1, 1],   // верхний правый
                [1, -1],   // нижний левый
                [1, 1]     // нижний правый
            ];
        }
        // По умолчанию — классический крест
        return [
            [0, 0],   // сама клетка
            [-1, 0],  // вверх
            [1, 0],   // вниз
            [0, -1],  // влево
            [0, 1]    // вправо
        ];
    }

    // Метод проверки победы
    checkWin() 
    {
        for (let r = 0; r < this.boardSize; r++) 
        {
            for (let c = 0; c < this.boardSize; c++) 
            {
                if (this.grid[r][c] === 1)
                    return false; // Есть включенная клетка
            }
        }

        return true; // Все выключены
    }

    // Метод генерации уровня
    generateLevel(n)
    {
        if (
            !Number.isInteger(n) ||
            n < 1 ||
            n > this.maxLevel ||
            n > this.boardSize ** 2
        )
            throw new Error(`Invalid level: ${n}`);

        let attempts = 0;
        const maxAttempts = 10;
        let isGenerated = false;
        while (attempts < maxAttempts && !isGenerated) 
        {
            this.moves = 0;

            // Создаём пустое поле нужного размера
            this.grid = Array.from(
                { length: this.boardSize },
                () => Array(this.boardSize).fill(0)
            );

            let selectedMoves;

            if (this.generator === 'template')
                selectedMoves = this.#generateFromTemplate(n);
            else if (this.generator === 'random')
                selectedMoves = this.#generateRandom(n);
            else
                throw new Error('Unknown generator');

            if (selectedMoves.length !== n)
                throw new Error('Generator returned incorrect number of moves');

            // Применяем выбранные ходы
            for (const [r, c] of selectedMoves)
                this.toggle(r, c);

            // Проверяем, не осталось ли поле полностью выключенным
            if (!this.checkWin())
                isGenerated = true; // Поле не пустое, успех!

            attempts++;
        }

        // Если после 10 попыток не удалось — выбрасываем ошибку
        if (!isGenerated)
            throw new Error('Не удалось сгенерировать уровень после 10 попыток.');
    }

    // Метод генерации поля песочницы «обратным ходом».
    // К пустому полю применяется набор случайных различных клеток
    // с пользовательской фигурой. Такая конфигурация гарантированно
    // решаема: её решение — тот же набор нажатий. Поэтому в песочнице
    // не бывает нерешаемых полей независимо от выбранной фигуры.
    // Система уровней не используется: сложность задаётся случайным
    // числом обратных ходов, а не номером уровня.
    generateSandboxBoard()
    {
        let attempts = 0;
        const maxAttempts = 10;
        let isGenerated = false;

        while (attempts < maxAttempts && !isGenerated)
        {
            this.moves = 0;

            // Создаём пустое поле текущего размера
            this.grid = Array.from(
                { length: this.boardSize },
                () => Array(this.boardSize).fill(0)
            );

            // Случайное число обратных ходов: от 1 до всех клеток поля.
            // Клетки не повторяются — повторное нажатие одной клетки
            // взаимоуничтожается и не добавляет сложности.
            const maxMoves = this.boardSize * this.boardSize;
            const moveCount = 1 + Math.floor(Math.random() * maxMoves);
            const selectedMoves = this.#generateRandom(moveCount);

            // Применяем выбранные ходы.
            // toggle() использует пользовательскую фигуру (коммит 2).
            for (const [r, c] of selectedMoves)
                this.toggle(r, c);

            // Поле не должно оказаться полностью выключенным,
            // иначе победа наступит мгновенно.
            if (!this.checkWin())
                isGenerated = true;

            attempts++;
        }

        if (!isGenerated)
            throw new Error('Не удалось сгенерировать поле песочницы после 10 попыток.');
    }

    #generateFromTemplate(n) 
    {
        const templates = this.#getTemplatesByRule();
        const maxLevel = Math.max(...templates.map(t => t.length));

        if (n > maxLevel) 
            throw new Error(`Template contains only ${maxLevel} moves`);

        // Берём только шаблоны, в которых хватает ходов
        const eligible = templates.filter(t => t.length >= n);
        const template = eligible[Math.floor(Math.random() * eligible.length)];

        return this.#shuffle([...template]).slice(0, n);
    }

    // Возвращает массив шаблонов для текущего правила режима.
    #getTemplatesByRule()
    {
        if (this.rule === 'diagonal') {
            return DIAGONAL_TEMPLATES;
        }
        return CLASSIC_TEMPLATES;
    }

    #generateRandom(n) 
    {
        const cells = [];

        for (let r = 0; r < this.boardSize; r++) 
        {
            for (let c = 0; c < this.boardSize; c++)
                cells.push([r, c]);
        }

        return this.#shuffle(cells).slice(0, n);
    }

    #shuffle(array) 
    {
        for (let i = array.length - 1; i > 0; i--) 
        {
            const j = Math.floor(Math.random() * (i + 1));

            [array[i], array[j]] = [array[j], array[i]];
        }

        return array;
    }

    // Метод перезапуска игры
    restart() 
    {
        // В песочнице перезапуск даёт новое случайное поле
        // с той же пользовательской фигурой.
        if (this.isSandbox) 
        {
            this.generateSandboxBoard();
            this.notify();
            return;
        }

        this.level = 1;
        this.isGameOver = false;
        this.totalScore = 0;                 // Сброс общего счёта
        this.levelMovesAccumulator = 0;      // Сброс накопителя ходов
        
        this.isHighScoreBeaten = false;
        
        this.generateLevel(this.level);
        this.notify();
    }

    // Метод перезапуска текущего уровня
    restartLevel() 
    {
        // Если игра завершена (победа на 15 уровне), рестарт уровня запрещен
        if (this.isGameOver) return;

        // В песочнице нет уровней — перезапуск уровня невозможен.
        if (this.isSandbox) return;
        
        this.generateLevel(this.level); // Генерируем новый уровень той же сложности
        this.notify(); // Оповещаем HUD и Renderer об изменениях
    }

    //Меняет поле
    setPreset(preset) 
    {
        if (!preset ||
            !Number.isInteger(preset.size) ||
            !Number.isInteger(preset.maxLevel) ||
            preset.size < 1 ||
            preset.maxLevel < 1 ||
            preset.maxLevel > preset.size ** 2)
            throw new Error('Game: invalid preset');

        if (!['template', 'random'].includes(preset.generator))
            throw new Error('Game: unknown generator');

        if (preset.generator === 'template' && preset.size !== 5)
            throw new Error('Template generator supports only 5x5');

        this.boardSize = preset.size;
        this.maxLevel = preset.maxLevel;
        this.generator = preset.generator;
        this.rule = preset.rule ?? 'classic';

        // Сброс состояния партии при смене размера поля
        this.totalScore = 0;
        this.levelMovesAccumulator = 0;

        this.restart();
    }

    // ---------------------------------------------------------------
    // Песочница: вход, выход и восстановление классической игры
    // ---------------------------------------------------------------

    // Вход в песочницу: принимает пользовательскую фигуру и размер
    // игрового поля. Фигура рисуется на редакторе 3×3, но играть
    // ею можно на 3×3, 5×5 или 7×7.
    startSandbox(figureOffsets, boardSize = 3) 
    {
        if (!Array.isArray(figureOffsets) || figureOffsets.length === 0)
            throw new Error('Game: sandbox figure must not be empty');

        // Допустимые размеры игрового поля песочницы.
        if (![3, 5, 7].includes(boardSize))
            boardSize = 3;

        // Снимок классики делаем только при первом входе.
        if (!this.isSandbox) 
        {
            this._classicSnapshot = {
                boardSize: this.boardSize,
                maxLevel: this.maxLevel,
                generator: this.generator,
                grid: this.grid.map(row => row.slice()),
                moves: this.moves,
                level: this.level,
                isGameOver: this.isGameOver,
                totalScore: this.totalScore,
                levelMovesAccumulator: this.levelMovesAccumulator,
                isHighScoreBeaten: this.isHighScoreBeaten
            };
        }

        // Переключаем игру в режим песочницы.
        this.setCustomFigure(figureOffsets);
        this.isSandbox = true;
        this.boardSize = boardSize;
        this.isGameOver = false;

        this.generateSandboxBoard();
        this.notify();
    }

    // Выход из песочницы: возвращает классическую партию
    // в том состоянии, в котором она была до входа.
    stopSandbox() 
    {
        if (!this.isSandbox) return;

        this.isSandbox = false;
        this.clearCustomFigure();

        const s = this._classicSnapshot;
        if (s) 
        {
            this.boardSize = s.boardSize;
            this.maxLevel = s.maxLevel;
            this.generator = s.generator;
            this.grid = s.grid;
            this.moves = s.moves;
            this.level = s.level;
            this.isGameOver = s.isGameOver;
            this.totalScore = s.totalScore;
            this.levelMovesAccumulator = s.levelMovesAccumulator;
            this.isHighScoreBeaten = s.isHighScoreBeaten;
            this._classicSnapshot = null;
        }

        this.notify();
    }

    // Меняет размер игрового поля уже запущенной песочницы
    // и генерирует новое поле с той же пользовательской фигурой.
    setSandboxBoardSize(size) 
    {
        if (!this.isSandbox) return;
        if (![3, 5, 7].includes(size)) return;
        if (size === this.boardSize) return;

        this.boardSize = size;
        this.moves = 0;

        this.generateSandboxBoard();
        this.notify();
    }

    #updateHighScore() 
    {
        const currentHighScore = this.highScores[this.boardSize] || 0;
        if (this.totalScore > currentHighScore) {
            this.highScores[this.boardSize] = this.totalScore;
            this.isHighScoreBeaten = true;
        }
    }

    // Публичный метод для получения актуального рекорда (нужен для HUD)
    getHighScore() 
    {
        return this.highScores[this.boardSize] || 0;
    }

    /**
     * Принимает пользовательскую фигуру как список смещений
     * [dr, dc] относительно клетки клика. Формат совпадает
     * с getFigureOffsets() из BoardInput и с массивом в toggle().
     */
    setCustomFigure(offsets) 
    {
        if (!Array.isArray(offsets))
            throw new Error('Game: figure must be an array of offsets');

        for (const offset of offsets) 
        {
            if (!Array.isArray(offset) || offset.length !== 2)
                throw new Error('Game: each offset must be a pair [dr, dc]');

            if (!Number.isInteger(offset[0]) || !Number.isInteger(offset[1]))
                throw new Error('Game: offset values must be integers');
        }

        this.customFigure = offsets;
    }

    // Возврат к классическому кресту (выход из песочницы).
    clearCustomFigure() 
    {
        this.customFigure = null;
    }

    // Признак пользовательской фигуры (нужен для ветвления логики
    // в следующих коммитах: генерация песочницы, отключение очков).
    hasCustomFigure() 
    {
        return Array.isArray(this.customFigure) && this.customFigure.length > 0;
    }
}
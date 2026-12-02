import { CONFIG } from './config.js';

export class BoardInput {
    constructor(canvas, game, renderer, boardSize) 
    {
        this.canvas = canvas;
        
        // Зависимости
        this.game = game;
        this.renderer = renderer;
        // Состояние редактора пользовательской фигуры.
        this.isFigureEditing = false;
        this.isFigurePreview = false;
        this.figureGrid = null;
        
        // константы
        this.PADDING = CONFIG.GLOW_MARGIN_PX;
        this.setBoardSize(boardSize);

        // Вызываем метод для настройки событий
        this.#setupEvents();
    }

    // Включение редактора пользовательской фигуры.
    startFigureEditing() {
        this.isFigureEditing = true;
        this.isFigurePreview = false;

        // Центральная клетка обязательна — она соответствует
        // клетке, по которой пользователь нажимает в игре.
        this.figureGrid = [
            [0, 0, 0],
            [0, 1, 0],
            [0, 0, 0]
        ];

        // Меняем геометрию ввода и отрисовки,
        // не меняя размер настоящей игры.
        this.setBoardSize(3);
        this.renderer.setBoardSize(3);

        this.renderer.draw(this.figureGrid, false);
    }

    // Применение фигуры: сохраняем изображение на Canvas,
    // но прекращаем редактирование.
    finishFigureEditing() {
        this.isFigureEditing = false;
        this.isFigurePreview = true;

        this.setBoardSize(3);
        this.renderer.setBoardSize(3);

        this.renderer.draw(this.figureGrid, false);
    }

    // Выход из песочницы и возвращение к обычной игре.
    stopFigureEditing() {
        this.isFigureEditing = false;
        this.isFigurePreview = false;
        this.figureGrid = null;

        const size = this.game.boardSize;

        this.setBoardSize(size);
        this.renderer.setBoardSize(size);

        this.renderer.draw(
            this.game.grid,
            this.game.isGameOver
        );
    }

    // Получение матрицы, которую сейчас нужно рисовать.
    getVisibleGrid() {
        if (this.isFigureEditing || this.isFigurePreview) {
            return this.figureGrid;
        }

        return this.game.grid;
    }

    // Определение состояния завершения игры для текущего режима.
    getVisibleGameOver() {
        if (this.isFigureEditing || this.isFigurePreview) {
            return false;
        }

        return this.game.isGameOver;
    }

    // Возвращает фигуру как список смещений [dr, dc] относительно
    // центральной клетки редактора (1, 1). Формат совпадает с массивом
    // dirs в Game.toggle и готов к передаче в игровую логику без адаптеров.
    getFigureOffsets() 
    {
        if (!this.figureGrid) return [];

        const center = 1; // центр сетки 3×3
        const offsets = [];

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                if (this.figureGrid[r][c] === 1)
                    offsets.push([r - center, c - center]);
            }
        }

        return offsets;
    }

    // Признак пустой фигуры. Используется для блокировки
    // кнопки «Применить фигуру», чтобы не применять вырожденный режим.
    isFigureEmpty() 
    {
        if (!this.figureGrid) return true;
        return this.figureGrid.every(row => row.every(v => v === 0));
    }

    // Обработка клика
   onCanvasClick(event) {

        // Режим создания пользовательской фигуры.
        if (this.isFigureEditing) {

            const cell = this.getCell(event.clientX, event.clientY);

            if (!cell) return;

            // Центральную клетку нельзя отключить.
            if (cell.r === 1 && cell.c === 1) return;

            const currentValue = this.figureGrid[cell.r][cell.c];

            // Переключаем только ту клетку, на которую нажал пользователь.
            this.figureGrid[cell.r][cell.c] =
                currentValue === 1 ? 0 : 1;

            this.renderer.setPressed(-1, -1);

            this.renderer.draw(this.figureGrid, false);

            return;
        }

        // После применения фигуры редактор блокируется.
        if (this.isFigurePreview) return;

        // Обычная игровая логика остаётся прежней.
        if (this.game.isGameOver) return;

        const cell = this.getCell(event.clientX, event.clientY);

        if (cell) {
            this.renderer.setPressed(-1, -1);
            this.game.handleClick(cell.r, cell.c);
        }
    }

    // Обработка движения мыши
    onCanvasMouseMove(event) 
    {
        // Предпросмотр статичен: фигура применена, эффектов нет.
        if (this.isFigurePreview) return;

        // Завершение классической игры влияет только на обычное поле.
        if (!this.isFigureEditing && this.game.isGameOver) return;

        const cell = this.getCell(event.clientX, event.clientY);
        
        if (cell) 
            this.renderer.setHover(cell.r, cell.c);
        else
            this.renderer.setHover(-1, -1); 
        
        this.renderer.draw(this.getVisibleGrid(), this.getVisibleGameOver());
    }

    // Перевод координат курсора (пиксели) в индексы матрицы (строка, столбец)
    getCell(clientX, clientY) 
    {
        const rect = this.canvas.getBoundingClientRect();
        
        // Учитываем масштабирование
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;

        // Координаты мыши относительно самого холста
        const mouseX = (clientX - rect.left) * scaleX;
        const mouseY = (clientY - rect.top) * scaleY;

        for (let r = 0; r < this.SIZE; r++) 
        {
            for (let c = 0; c < this.SIZE; c++) 
            {
                // Вычисляем границы текущей клетки
                const x = this.PADDING + c * (this.CELL + this.GAP);
                const y = this.PADDING + r * (this.CELL + this.GAP);
                
                // Проверяем, попал ли клик в границы этой клетки
                if (mouseX >= x && mouseX <= x + this.CELL && mouseY >= y && mouseY <= y + this.CELL)
                    return { r, c };
            }
        }

        return null; // Если кликнули мимо клеток
    }

    // Обработка нажатия кнопки мыши (для эффекта утопания)
    onCanvasMouseDown(event) 
    {
        if (this.isFigurePreview) return;

        if (!this.isFigureEditing && this.game.isGameOver) return;

        const cell = this.getCell(event.clientX, event.clientY);
        
        if (cell) 
        {
            this.renderer.setPressed(cell.r, cell.c);
            this.renderer.draw(this.getVisibleGrid(), this.getVisibleGameOver());
        }
    }

    // Обработка отпускания кнопки мыши (сброс эффекта утопания)
    onCanvasMouseUp(event) 
    {
        if (this.isFigurePreview) return;

        if (!this.isFigureEditing && this.game.isGameOver) return;

        // Всегда сбрасываем эффект нажатия
        this.renderer.setPressed(-1, -1);
        this.renderer.draw(this.getVisibleGrid(), this.getVisibleGameOver());
    }

    // Обработка ухода курсора с поля (сброс всех эффектов)
    onCanvasMouseLeave(event) 
    {
        // Сбрасываем и наведение, и нажатие (на случай, если увели мышку с зажатой кнопкой)
        this.renderer.setHover(-1, -1);
        this.renderer.setPressed(-1, -1);
        
        // Перерисовываем
        this.renderer.draw(this.getVisibleGrid(), this.getVisibleGameOver());
    }

    // Приватный метод для настройки всех слушателей событий
    #setupEvents() {
        // Привязываем контекст (this), чтобы методы знали о классе
        this.onCanvasClick = this.onCanvasClick.bind(this);
        this.onCanvasMouseMove = this.onCanvasMouseMove.bind(this);
        this.onCanvasMouseDown = this.onCanvasMouseDown.bind(this);
        this.onCanvasMouseUp = this.onCanvasMouseUp.bind(this);
        this.onCanvasMouseLeave = this.onCanvasMouseLeave.bind(this);

        // Подписываемся на события Canvas
        this.canvas.addEventListener('click', this.onCanvasClick);
        this.canvas.addEventListener('mousemove', this.onCanvasMouseMove);
        this.canvas.addEventListener('mousedown', this.onCanvasMouseDown);
        this.canvas.addEventListener('mouseup', this.onCanvasMouseUp);
        this.canvas.addEventListener('mouseleave', this.onCanvasMouseLeave);
    }

    // Метод для установки размера поля
    setBoardSize(size) 
    {
        this.SIZE = size;

        const width = this.canvas.width;

        this.GAP = width * CONFIG.GAP_RATIO;

        this.CELL = (
            width -
            this.PADDING * 2 -
            this.GAP * (this.SIZE - 1)
        ) / this.SIZE;
    }
}
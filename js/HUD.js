// js/HUD.js

/**
 * HUD.js - Управление интерфейсом (Boundary).
 * Отвечает за обновление счетчика ходов, показ сообщения о победе
 * и обработку нажатия на кнопку перезапуска.
 */
export class HUD {
    constructor(
    counterEl,
    buttonEl,
    restartLevelEl,
    winMessageEl,
    sizeButtons,
    currentLevelEl,
    maxLevelEl,
    scoreEl,
    highscoreEl
    ) {
    this.counterEl = counterEl;
    this.buttonEl = buttonEl;
    this.restartLevelEl = restartLevelEl;
    this.winMessageEl = winMessageEl;

    this.sizeButtons = Array.from(sizeButtons ?? []);
    this.currentLevelEl = currentLevelEl;
    this.maxLevelEl = maxLevelEl;

    this.scoreEl = scoreEl;
    this.highscoreEl = highscoreEl;
    }

    /**
     * [UI-2 / FR-5 / NFR-6]: Обновление счетчика ходов.
     * Используем textContent для безопасности (защита от XSS).
     * @param {number} moves - Текущее количество ходов
     */
    updateCounter(moves) {
        if (this.counterEl) {
            this.counterEl.textContent = moves;
        }
    }

    updateScore(score) {
        if (this.scoreEl)
            this.scoreEl.textContent = score;
    }

    showScorePopup(points) {
        if (!points || points <= 0) return;
        
        // Находим родительский блок (колонку) для очков
        const scoreMetricEl = this.scoreEl ? this.scoreEl.closest('.metric') : null;

        if (!scoreMetricEl) return;

        // Создаем элемент
        const popup = document.createElement('div');
        popup.className = 'score-popup';
        popup.textContent = `+${points}`;
        
        // Добавляем внутрь колонки с очками
        scoreMetricEl.appendChild(popup);

        // Запускаем анимацию
        setTimeout(() => popup.classList.add('animate'), 10);
        // Удаляем через 1.5 секунды
        setTimeout(() => popup.remove(), 1500);
    }

    updateHighScore(highscore) {
        if (this.highscoreEl)
            this.highscoreEl.textContent = highscore;
    }

    // Обновление цвета у рекорда, если он побит
    setHighScoreColor(isBeaten) {
        if (this.highscoreEl) {
            // Добавляем или убираем класс, который меняет цвет
            this.highscoreEl.classList.toggle('highscore-beaten', isBeaten);
        }
    }

    /**
     * [UI-6 / FR-13]: Показ сообщения о победе.
     * Убираем атрибут hidden, чтобы текст появился на экране.
     */
    showWinMessage() {
        if (this.winMessageEl) {
            this.winMessageEl.hidden = false;
        }
    }

    /**
     * [FR-12]: Скрытие сообщения о победе (при перезапуске игры).
     * Возвращаем атрибут hidden.
     */
    hideWinMessage() {
        if (this.winMessageEl) {
            this.winMessageEl.hidden = true;
        }
    }

    /**
     * [FR-7]: Показ сообщения об ошибке генерации уровня.
     */
    showLevelGenerationError() {
        alert("Не удалось сгенерировать уровень. Пожалуйста, перезапустите игру.");
    }

    /**
     * [UI-3 / FR-11 / FR-12]: Подписка на клик по кнопке перезапуска.
     * Мы передаем callback-функцию, чтобы HUD не зависел напрямую от класса Game.
     * @param {Function} callback - Функция, которая вызовется при клике
     */
    onRestartClick(callback) {
    if (!this.buttonEl) return;

    // снимаем предыдущий подписчик, если был
    if (this._restartHandler) {
        this.buttonEl.removeEventListener('click', this._restartHandler);
    }

    this._restartHandler = () => callback();
    this.buttonEl.addEventListener('click', this._restartHandler);    
    }

    /**
     * Подписка на клик по кнопке перезапуска уровня.
     */
    onRestartLevelClick(callback) {
        if (!this.restartLevelEl) return;

        if (this._restartLevelHandler) {
            this.restartLevelEl.removeEventListener('click', this._restartLevelHandler);
        }

        this._restartLevelHandler = () => callback();
        this.restartLevelEl.addEventListener('click', this._restartLevelHandler);
    }

    onBoardSizeChange(callback) 
    {
        this.sizeButtons.forEach(button => {
            button.addEventListener('click', () => {
                const size = Number(button.dataset.size);

                if (Number.isInteger(size))
                    callback(size);
            });
        });
    }

    updateLevelInfo(level, maxLevel) 
    {
        if (this.currentLevelEl)
            this.currentLevelEl.textContent = level;

        if (this.maxLevelEl)
            this.maxLevelEl.textContent = maxLevel;
    }

    setActiveBoardSize(size) 
    {
        this.sizeButtons.forEach(button => {
            const isActive =
                Number(button.dataset.size) === size;

            button.classList.toggle('active', isActive);
            button.setAttribute('aria-pressed', String(isActive));
        });
    }

    // Блокировка/разблокировка кнопки перезапуска уровня
    setRestartLevelDisabled(isDisabled) 
    {
        if (this.restartLevelEl) 
        {
            this.restartLevelEl.disabled = isDisabled;
            this.restartLevelEl.classList.toggle('disabled', isDisabled); 
        }
    }

    /**
     * Регистрация обработчика с автоматической очисткой.
     * Нужна, чтобы повторный initModeDrawer() не дублировал подписки.
     */
    #listen(target, type, handler) {
        if (!target) return;

        target.addEventListener(type, handler);
        this._modeDrawerTeardown.push(() =>
            target.removeEventListener(type, handler)
        );
    }

    // Снятие всех обработчиков предыдущей инициализации шторки.
    #teardownModeDrawer() {
        if (!Array.isArray(this._modeDrawerTeardown)) return;

        for (const off of this._modeDrawerTeardown) off();
        this._modeDrawerTeardown = [];
    }

    /**
     * Открытие и закрытие шторки из вызывающего кода (main.js).
     */
    setModeDrawerOpen(isOpen) 
    {
        if (this._setDrawerOpen)
            this._setDrawerOpen(Boolean(isOpen));
    }

    isModeDrawerOpen() 
    {
        return Boolean(this.modeDrawer?.classList.contains('is-open'));
    }

    getSelectedGameMode() 
    {
        return this.selectedGameMode ?? 'classic';
    }

    /**
     * Управление визуальным состоянием песочницы.
     * 'editing' — пользователь рисует фигуру;
     * 'applied' — фигура применена;
     * null      — обычный режим, состояния песочницы сняты.
     */
    setSandboxState(state) 
    {
        if (!this.modeRoot) return;

        this.modeRoot.classList.remove(
            'is-sandbox-editing',
            'is-sandbox-applied'
        );

        if (state === 'editing') 
        {
            this.modeRoot.classList.add('is-sandbox-editing');
            this.setSandboxApplyEnabled(true);
            return;
        }

        if (state === 'applied')
            this.modeRoot.classList.add('is-sandbox-applied');

        this.setSandboxApplyEnabled(false);
    }

    /**
     * Блокировка кнопки «Применить фигуру».
     * Используется, когда выбранная комбинация пуста.
     */
    setSandboxApplyEnabled(isEnabled) 
    {
        if (!this.sandboxApplyButton) return;

        this.sandboxApplyButton.disabled = !isEnabled;
        this.sandboxApplyButton.classList.toggle('disabled', !isEnabled);
    }

    /**
     * Управление шторкой и визуальными состояниями игровых режимов.
     * Редактирование пользовательской фигуры выполняется
     * непосредственно на основном Canvas, поэтому HUD
     * не содержит отдельной HTML-сетки и не обрабатывает
     * координаты нажатий по игровому полю.
     * Игровая логика на данном этапе не изменяется.
     */
    initModeDrawer({
    root,
    drawer,
    toggle,
    close,
    backdrop,
    applyButton,
    onModeChange,
    onSandboxApply
    } = {}) {
        if (!root || !drawer || !toggle) {
            console.error('Не найдены элементы панели режимов.');
            return;
        }

        const modeButtons = Array.from(
            drawer.querySelectorAll('[data-game-mode]')
        );

        if (!modeButtons.length) {
            console.error('Не найдены кнопки выбора игровых режимов.');
            return;
        }

        // Снимаем обработчики прежней инициализации.
        this.#teardownModeDrawer();
        this._modeDrawerTeardown = [];

        // Сохраняем элементы для публичных методов HUD.
        this.modeRoot = root;
        this.modeDrawer = drawer;
        this.modeToggle = toggle;
        this.modeCloseButton = close ?? null;
        this.modeBackdrop = backdrop ?? null;
        this.sandboxApplyButton = applyButton ?? null;
        this.modeButtons = modeButtons;

        // --------------------------------------------------
        // Открытие и закрытие шторки
        // --------------------------------------------------
        const setOpen = (isOpen) => {
            drawer.classList.toggle('is-open', isOpen);
            root.classList.toggle('drawer-open', isOpen);

            drawer.setAttribute('aria-hidden', String(!isOpen));
            drawer.inert = !isOpen;
            toggle.setAttribute('aria-expanded', String(isOpen));
            toggle.setAttribute(
                'aria-label',
                isOpen ? 'Закрыть меню режимов' : 'Открыть меню режимов'
            );

            if (backdrop)
                backdrop.hidden = !isOpen;

            // Фокус не должен оставаться внутри скрытой inert-шторки.
            if (!isOpen && drawer.contains(document.activeElement))
                toggle.focus();
        };

        this._setDrawerOpen = setOpen;

        // --------------------------------------------------
        // Визуальное выделение выбранного режима
        // --------------------------------------------------
        const setActiveMode = (mode) => {
            modeButtons.forEach(button => {
                const isActive = button.dataset.gameMode === mode;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
        };

        // --------------------------------------------------
        // Переключение состояния режима
        // --------------------------------------------------
        const setModeState = (mode) => {
            this.selectedGameMode = mode;
            this.setSandboxState(mode === 'sandbox' ? 'editing' : null);
            setActiveMode(mode);

            if (typeof onModeChange === 'function')
                onModeChange(mode);
        };

        // --------------------------------------------------
        // Открытие и закрытие
        // --------------------------------------------------
        this.#listen(toggle, 'click', () => {
            setOpen(!drawer.classList.contains('is-open'));
        });

        this.#listen(close, 'click', () => setOpen(false));
        this.#listen(backdrop, 'click', () => setOpen(false));

        this.#listen(document, 'keydown', (event) => {
            if (
                event.key === 'Escape' &&
                drawer.classList.contains('is-open')
            ) {
                setOpen(false);
            }
        });

        // --------------------------------------------------
        // Выбор одного из трёх режимов
        // --------------------------------------------------
        modeButtons.forEach(button => {
            this.#listen(button, 'click', () => {
                const selectedMode = button.dataset.gameMode;

                if (!['classic', 'diagonal', 'sandbox'].includes(selectedMode))
                    return;

                const isSameMode = selectedMode === this.selectedGameMode;
                const isSandboxApplied =
                    root.classList.contains('is-sandbox-applied');

                // Повторный выбор активного режима не перезапускает партию.
                // Исключение: возврат в песочницу после применения фигуры —
                // пользователь хочет нарисовать новую комбинацию.
                if (isSameMode && !(selectedMode === 'sandbox' && isSandboxApplied)) {
                    setOpen(selectedMode === 'sandbox');
                    return;
                }

                setModeState(selectedMode);

                if (selectedMode === 'sandbox') {
                    setOpen(true);
                    return;
                }

                setOpen(false);
            });
        });

        // --------------------------------------------------
        // Применение пользовательской фигуры
        // --------------------------------------------------
        this.#listen(applyButton, 'click', () => {
            if (this.selectedGameMode !== 'sandbox')
                return;

            if (!root.classList.contains('is-sandbox-editing'))
                return;

            if (applyButton.disabled)
                return;

            this.setSandboxState('applied');
            setOpen(false);

            if (typeof onSandboxApply === 'function')
                onSandboxApply();
        });

        // --------------------------------------------------
        // Начальное состояние интерфейса
        // --------------------------------------------------
        this.selectedGameMode = 'classic';
        setActiveMode('classic');
        this.setSandboxState(null);
        setOpen(false);
    }
}
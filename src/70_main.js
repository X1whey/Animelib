/**
 * Точка входа: локализация, CSS, настройки и кнопка в карточке Lampa.
 *
 * Плагин НЕ добавляет разделов каталога, пунктов бокового меню и своих
 * экранов — только кнопку в стандартной карточке аниме.
 */
AL.init = function () {
    if (AL._inited) return;
    AL._inited = true;

    AL.lang();
    AL.registerCss();
    AL.settings();
    AL.cardButton.init();

    console.log('AnimeLib', 'plugin v' + AL.cfg.version + ' ready');
};

/* Запуск после готовности приложения */
if (win.appready) AL.init();
else Lampa.Listener.follow('app', function (e) {
    if (e.type === 'ready') AL.init();
});

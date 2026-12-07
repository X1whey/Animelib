/**
 * Точка входа: регистрация шаблонов, компонентов, настроек, меню и событий.
 */
AL.init = function () {
    if (AL._inited) return;
    AL._inited = true;

    AL.lang();
    AL.registerCss();

    /* --- Компоненты экранов ------------------------------------------ */
    Lampa.Component.add('animelib_home', AL.screens.home);
    Lampa.Component.add('animelib_catalog', AL.screens.catalog);
    Lampa.Component.add('animelib_title', AL.screens.title);

    /* --- Настройки ---------------------------------------------------- */
    AL.settings();

    /* --- Пункт главного меню ------------------------------------------ */
    function addMenuItem() {
        if ($('.menu .menu__list .animelib-menu-item').length) return;

        var btn = $(
            '<li class="menu__item selector animelib-menu-item">' +
            '<div class="menu__ico">' +
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
            '<path fill="#e45c5c" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3zm0 14.2a7.2 7.2 0 0 1-6.32-3.7c.03-2.09 4.22-3.23 6.32-3.23 2.09 0 6.29 1.14 6.32 3.23A7.2 7.2 0 0 1 12 19.2z"/>' +
            '</svg>' +
            '</div>' +
            '<div class="menu__text">AnimeLib</div>' +
            '</li>'
        );

        btn.on('hover:enter', function () {
            Lampa.Activity.push({
                url: '',
                title: Lampa.Lang.translate('animelib_home'),
                component: 'animelib_home',
                page: 1
            });
        });

        $('.menu .menu__list').eq(0).append(btn);
    }

    /* --- Контекстное меню карточки ------------------------------------ */
    Lampa.Manifest.plugins = {
        type: 'video',
        onContextMenu: function () {
            return { title: 'Открыть в AnimeLib' };
        },
        onContextLauch: function (card) {
            var query = card.title || card.original_title || card.name || '';

            if (!query) {
                AL.ui.noty(Lampa.Lang.translate('animelib_err_404'), 'error');
                return;
            }

            Lampa.Activity.push({
                url: '',
                title: Lampa.Lang.translate('animelib_search') + ': ' + query,
                component: 'animelib_catalog',
                q: query,
                page: 1
            });
        }
    };

    /* --- Открытие тайтла извне (по slug) ------------------------------ */
    AL.openTitle = function (slug, title) {
        Lampa.Activity.push({
            url: '',
            title: title || 'AnimeLib',
            component: 'animelib_title',
            slug: slug,
            page: 1
        });
    };

    addMenuItem();

    console.log('AnimeLib', 'plugin v' + AL.cfg.version + ' ready');
};

/* Запуск после готовности приложения */
if (win.appready) AL.init();
else Lampa.Listener.follow('app', function (e) {
    if (e.type === 'ready') AL.init();
});

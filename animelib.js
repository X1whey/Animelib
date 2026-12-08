// ============================================================================
// src/00_header.js
// ============================================================================

/*!
 * AnimeLib for Lampa — полноценный плагин каталога и просмотра AnimeLib
 * Version: 1.0.0
 * Repository: https://github.com/X1whey/Animelib
 * License: MIT
 *
 * Работает исключительно с публичным API AnimeLib (api.cdnlibs.org).
 * Токен пользователя хранится только локально (Lampa.Storage) и отправляется
 * исключительно на адрес API AnimeLib в заголовке Authorization.
 */
(function () {
    'use strict';

    var win = typeof window !== 'undefined' ? window : {};

    /* Защита от повторной загрузки плагина */
    if (win.animelib_plugin_ready) return;
    win.animelib_plugin_ready = true;

    /* Пространство имён плагина (все модули вешаются на него) */
    var AL = {};


// ============================================================================
// src/10_config.js
// ============================================================================

/**
 * Конфигурация плагина: адреса, ключи хранилища, справочники.
 */
AL.cfg = {
    version: '1.0.0',

    /* Публичный API AnimeLib (его же использует сам сайт anilib.me / animelib.org) */
    api_default: 'https://api.cdnlibs.org/api',
    /* Официальное зеркало API (тот же бэкенд сети lib.social) */
    api_mirror: 'https://api.lib.social/api',
    /* Актуальныйрабочий адрес сайта AnimeLib — источник для Referer/Origin */
    site_default: 'https://v5.animelib.org',
    /* Site-Id: 5 — AnimeLib в сети lib.social (MangaLib=1, RanobeLib=3, ...) */
    site_id: '5',

    /* Сколько тайтлов запрашиваем за раз (API отдаёт до 60 на страницу) */
    per_page: 30,

    /* Ключи Lampa.Storage (всегда с префиксом плагина) */
    keys: {
        token: 'animelib_token',
        refresh: 'animelib_refresh',
        user: 'animelib_user',
        api: 'animelib_api_base',
        site: 'animelib_site_base',
        quality: 'animelib_quality',
        server: 'animelib_video_server',
        skip_opening: 'animelib_skip_opening',
        remember_voice: 'animelib_remember_voice',
        mark_viewed: 'animelib_mark_viewed'
    },

    /* Качество по умолчанию: 'max' — без ограничения */
    quality_default: 'max',

    /* Известные типы (fallback — сверено живым прогоном /constants: 16..22) */
    types_fallback: [
        { id: 16, label: 'TV Сериал' },
        { id: 17, label: 'Фильм' },
        { id: 18, label: 'Короткометражка' },
        { id: 19, label: 'Спешл' },
        { id: 20, label: 'OVA' },
        { id: 21, label: 'ONA' },
        { id: 22, label: 'Клип' }
    ],

    /* Статусы тайтлов (по документации API) */
    statuses: [
        { id: 1, label: 'Онгоинг', label_en: 'Ongoing' },
        { id: 2, label: 'Завершён', label_en: 'Finished' },
        { id: 3, label: 'Анонс', label_en: 'Announced' }
    ],

    /* Варианты сортировки каталога */
    sorts: [
        { id: 'rating',    label: 'По рейтингу',        label_en: 'By rating' },
        { id: 'updated_at', label: 'По обновлению',      label_en: 'Recently updated' },
        { id: 'views',     label: 'По просмотрам',       label_en: 'By views' },
        { id: 'name',      label: 'По названию',         label_en: 'By name' }
    ],

    /* Известные видео-серверы AnimeLib (fallback для /constants?fields[]=videoServers) */
    video_servers_fallback: [
        { id: 'main', url: 'https://video1.cdnlibs.org/.аs/' },
        { id: 'secondary_1', url: 'https://video2.cdnlibs.org/' },
        { id: 'secondary_2', url: 'https://video1.imglib.info/' }
    ],

    /* Доля просмотра, после которой серия помечается просмотренной (как на сайте — 85%) */
    watched_percent: 0.85
};

/** Текущий базовый адрес API (настройка или значение по умолчанию). */
AL.cfg.apiBase = function () {
    var custom = '';
    try { custom = String(Lampa.Storage.get(AL.cfg.keys.api, '') || '').trim(); } catch (e) {}
    custom = custom.replace(/\/+$/, '');
    return custom || AL.cfg.api_default;
};

/** Текущий адрес сайта (для Referer/Origin запросов). */
AL.cfg.siteBase = function () {
    var custom = '';
    try { custom = String(Lampa.Storage.get(AL.cfg.keys.site, '') || '').trim(); } catch (e) {}
    custom = custom.replace(/\/+$/, '');
    return custom || AL.cfg.site_default;
};


// ============================================================================
// src/11_lang.js
// ============================================================================

/**
 * Локализация (ru + en — минимум по правилам Lampa).
 */
AL.lang = function () {
    Lampa.Lang.add({
        animelib_menu: { ru: 'AnimeLib', en: 'AnimeLib' },
        animelib_home: { ru: 'AnimeLib — каталог', en: 'AnimeLib — catalog' },

        animelib_account: { ru: 'Аккаунт', en: 'Account' },
        animelib_not_logged: { ru: 'Войти по токену AnimeLib', en: 'Sign in with AnimeLib token' },
        animelib_logged: { ru: 'Аккаунт: %s', en: 'Account: %s' },
        animelib_token_ask: { ru: 'Введите токен AnimeLib', en: 'Enter AnimeLib token' },
        animelib_token_saved: { ru: 'Токен сохранён. Пользователь: %s', en: 'Token saved. User: %s' },
        animelib_token_bad: { ru: 'Токен не принят: %s', en: 'Token rejected: %s' },
        animelib_token_removed: { ru: 'Токен удалён', en: 'Token removed' },
        animelib_token_actions: { ru: 'Действия с токеном', en: 'Token actions' },
        animelib_token_change: { ru: 'Изменить токен', en: 'Change token' },
        animelib_token_remove: { ru: 'Удалить токен', en: 'Remove token' },
        animelib_token_hint: {
            ru: 'Токен берётся на сайте AnimeLib: F12 → Console → JSON.parse(localStorage.auth).token.access_token',
            en: 'Get the token on the AnimeLib site: F12 → Console → JSON.parse(localStorage.auth).token.access_token'
        },
        animelib_token_required: {
            ru: 'Нужен токен AnimeLib: войдите на сайте и скопируйте токен',
            en: 'AnimeLib token required: sign in on the site and copy the token'
        },

        animelib_search: { ru: 'Поиск AnimeLib', en: 'Search AnimeLib' },
        animelib_search_hint: { ru: 'Введите название аниме', en: 'Enter anime title' },
        animelib_popular: { ru: 'Популярное', en: 'Popular' },
        animelib_recent: { ru: 'Новое', en: 'New releases' },
        animelib_catalog: { ru: 'Весь каталог', en: 'Full catalog' },
        animelib_all_popular: { ru: 'Все популярные', en: 'All popular' },
        animelib_all_recent: { ru: 'Все новые', en: 'All new' },

        animelib_filters: { ru: 'Фильтры', en: 'Filters' },
        animelib_sort: { ru: 'Сортировка', en: 'Sort' },
        animelib_type: { ru: 'Тип', en: 'Type' },
        animelib_status: { ru: 'Статус', en: 'Status' },
        animelib_all: { ru: 'Все', en: 'All' },
        animelib_reset: { ru: 'Сбросить фильтры', en: 'Reset filters' },
        animelib_more: { ru: 'Показать ещё', en: 'Show more' },

        animelib_episodes: { ru: 'Серии', en: 'Episodes' },
        animelib_series: { ru: 'Серия', en: 'Episode' },
        animelib_season: { ru: 'Сезон', en: 'Season' },
        animelib_watch: { ru: 'Смотреть', en: 'Watch' },
        animelib_watch_first: { ru: 'Смотреть с первой серии', en: 'Watch from episode 1' },
        animelib_voice: { ru: 'Выбор озвучки', en: 'Choose voice' },
        animelib_quality: { ru: 'Качество', en: 'Quality' },
        animelib_no_episodes: { ru: 'Серии не найдены', en: 'No episodes found' },
        animelib_no_sources: {
            ru: 'Нет источников воспроизведения. Собственный плеер AnimeLib доступен после входа по токену.',
            en: 'No playback sources. The native AnimeLib player requires a token sign-in.'
        },
        animelib_kodik_note: {
            ru: 'Kodik: управление встроенным окном может потребовать мыши/тача',
            en: 'Kodik: the embedded window may require a mouse/touch'
        },
        animelib_loading: { ru: 'Загрузка…', en: 'Loading…' },

        animelib_err_network: {
            ru: 'Сетевая ошибка или API запрещает CORS-запросы. Проверьте адрес API в настройках.',
            en: 'Network error or the API blocks CORS requests. Check the API address in settings.'
        },
        animelib_err_auth: { ru: 'Токен недействителен или истёк', en: 'Token is invalid or expired' },
        animelib_err_404: { ru: 'Не найдено', en: 'Not found' },
        animelib_err_rate: { ru: 'Слишком много запросов, подождите немного', en: 'Too many requests, please wait' },
        animelib_err_server: { ru: 'Ошибка сервера AnimeLib (%s)', en: 'AnimeLib server error (%s)' },
        animelib_err_unknown: { ru: 'Ошибка запроса: %s', en: 'Request error: %s' },
        animelib_mirror_used: {
            ru: 'Основной API недоступен — запросы идут через зеркало api.lib.social',
            en: 'Main API is unreachable — requests are using the api.lib.social mirror'
        },

        animelib_settings_title: { ru: 'AnimeLib', en: 'AnimeLib' },
        animelib_set_token: { ru: 'Токен AnimeLib', en: 'AnimeLib token' },
        animelib_set_token_d: {
            ru: 'Access-токен с сайта AnimeLib (см. подсказку на главном экране плагина)',
            en: 'Access token from the AnimeLib site (see the hint on the plugin home screen)'
        },
        animelib_set_refresh: { ru: 'Refresh-токен (необязательно)', en: 'Refresh token (optional)' },
        animelib_set_refresh_d: {
            ru: 'Позволяет плагину автоматически обновлять access-токен',
            en: 'Lets the plugin refresh the access token automatically'
        },
        animelib_set_api: { ru: 'Адрес API', en: 'API address' },
        animelib_set_api_d: {
            ru: 'По умолчанию https://api.cdnlibs.org/api; зеркало: https://api.lib.social/api',
            en: 'Default https://api.cdnlibs.org/api; mirror: https://api.lib.social/api'
        },
        animelib_set_site: { ru: 'Адрес сайта (Referer)', en: 'Site address (Referer)' },
        animelib_set_site_d: {
            ru: 'Используется в заголовках Referer/Origin запросов к API и видео',
            en: 'Used in Referer/Origin headers for API and video requests'
        },
        animelib_set_quality: { ru: 'Максимальное качество', en: 'Maximum quality' },
        animelib_set_server: { ru: 'Видео-сервер', en: 'Video server' },
        animelib_set_server_d: {
            ru: 'auto — брать сервер из API; иначе предпочтительный базовый адрес видео',
            en: 'auto — use the API-provided server; otherwise preferred video base URL'
        },
        animelib_set_skip: { ru: 'Пропускать опенинг', en: 'Skip opening' },
        animelib_set_skip_d: { ru: 'Если на сайте есть разметка опенинга', en: 'When the site provides opening timecodes' },
        animelib_set_remember: { ru: 'Запоминать озвучку', en: 'Remember voice' },
        animelib_set_remember_d: { ru: 'Последняя выбранная озвучка для тайтла', en: 'Last selected voice per title' },
        animelib_set_mark: { ru: 'Отмечать просмотренное', en: 'Mark as watched' },
        animelib_set_mark_d: {
            ru: 'Помечать серию на сайте после 85% просмотра (как в браузере)',
            en: 'Mark the episode on the site after 85% watched (same as in the browser)'
        }
    });
};


// ============================================================================
// src/12_css.js
// ============================================================================

/**
 * CSS плагина: вшивается сборщиком из css/style.css по маркеру в строке ниже.
 */
AL.cssText = "/* AnimeLib for Lampa — стили плагина */\n\n.animelib-wrap {\n    padding: 2.5em 4.5em 4em 4.5em;\n    width: 100%;\n    box-sizing: border-box;\n}\n\n/* --- Сетка карточек ------------------------------------------------------ */\n.animelib-grid {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 1em;\n    align-items: flex-start;\n}\n\n.animelib-grid .card {\n    flex: 0 0 auto;\n    cursor: pointer;\n}\n\n/* --- Заголовки секций ---------------------------------------------------- */\n.animelib-section {\n    font-size: 1.7em;\n    font-weight: 700;\n    margin: 1.4em 0 0.7em 0;\n    color: #fff;\n}\n\n.animelib-section:first-child {\n    margin-top: 0;\n}\n\n/* --- Строки (меню/настройки на экранах плагина) -------------------------- */\n.animelib-line {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    background: #1b1e27;\n    border-radius: 0.7em;\n    padding: 0.9em 1.2em;\n    margin-bottom: 0.6em;\n    min-height: 2.4em;\n    box-sizing: border-box;\n    width: 100%;\n}\n\n.animelib-line__title {\n    font-size: 1.15em;\n    color: #fff;\n}\n\n.animelib-line__value {\n    font-size: 1em;\n    color: #a5a5a5;\n    margin-left: 1em;\n    text-align: right;\n    max-width: 55%;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n}\n\n.animelib-line--muted .animelib-line__title {\n    color: #a5a5a5;\n}\n\n.animelib-line--text {\n    background: transparent;\n    padding-left: 0.2em;\n}\n\n.animelib-line--text .animelib-line__title {\n    color: #8b8b8b;\n    font-size: 1em;\n    font-weight: 400;\n    white-space: normal;\n}\n\n/* --- Экран тайтла -------------------------------------------------------- */\n.animelib-hero {\n    position: relative;\n    display: flex;\n    gap: 2em;\n    padding: 1.5em;\n    border-radius: 1em;\n    overflow: hidden;\n    background: #171a22;\n    margin-bottom: 1.5em;\n}\n\n.animelib-hero__bg {\n    position: absolute;\n    top: -10%;\n    left: -5%;\n    width: 110%;\n    height: 120%;\n    object-fit: cover;\n    filter: blur(1.2em) brightness(0.35);\n    transform: scale(1.1);\n    z-index: 0;\n}\n\n.animelib-hero__poster {\n    position: relative;\n    z-index: 1;\n    width: 12.75em;\n    flex: 0 0 auto;\n    border-radius: 1em;\n    overflow: hidden;\n    background: #242835;\n    align-self: flex-start;\n}\n\n.animelib-hero__poster img {\n    display: block;\n    width: 100%;\n    height: auto;\n}\n\n.animelib-hero__body {\n    position: relative;\n    z-index: 1;\n    min-width: 0;\n    flex: 1;\n}\n\n.animelib-hero__title {\n    font-size: 2em;\n    font-weight: 700;\n    color: #fff;\n    line-height: 1.2;\n    margin-bottom: 0.15em;\n}\n\n.animelib-hero__original {\n    font-size: 1.1em;\n    color: #9a9db0;\n    margin-bottom: 0.6em;\n}\n\n.animelib-hero__meta {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 0.5em;\n    margin-bottom: 0.8em;\n}\n\n.animelib-chip {\n    background: rgba(255, 255, 255, 0.09);\n    border-radius: 2em;\n    padding: 0.25em 0.8em;\n    font-size: 0.95em;\n    color: #d7d7de;\n    white-space: nowrap;\n}\n\n.animelib-chip--vote {\n    background: #3b72ff;\n    color: #fff;\n    font-weight: 700;\n}\n\n.animelib-chip--age {\n    background: rgba(220, 60, 60, 0.35);\n    color: #ffb4b4;\n}\n\n.animelib-hero__genres {\n    color: #b9bcc9;\n    font-size: 1em;\n    margin-bottom: 0.8em;\n}\n\n.animelib-hero__text {\n    color: #c9ccd6;\n    font-size: 1em;\n    line-height: 1.5;\n    max-height: 8.5em;\n    overflow: hidden;\n    white-space: pre-line;\n}\n\n.animelib-hero__buttons {\n    display: flex;\n    gap: 0.8em;\n    margin-top: 1.1em;\n}\n\n.animelib-btn {\n    background: #3b72ff;\n    color: #fff;\n    border-radius: 2.4em;\n    padding: 0.7em 1.8em;\n    font-size: 1.1em;\n    font-weight: 600;\n    display: inline-flex;\n    align-items: center;\n    gap: 0.5em;\n}\n\n.animelib-btn svg {\n    width: 1.3em;\n    height: 1.3em;\n    fill: currentColor;\n}\n\n/* --- Список серий -------------------------------------------------------- */\n.animelib-episode {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    background: #1b1e27;\n    border-radius: 0.7em;\n    padding: 0.85em 1.2em;\n    margin-bottom: 0.5em;\n    width: 100%;\n    box-sizing: border-box;\n}\n\n.animelib-episode__name {\n    color: #fff;\n    font-size: 1.1em;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n}\n\n.animelib-episode__sub {\n    color: #8b8f9e;\n    font-size: 0.95em;\n    margin-left: 1em;\n    flex: 0 0 auto;\n    max-width: 40%;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n}\n\n.animelib-episode__num {\n    color: #6f7484;\n    font-size: 1em;\n    margin-right: 0.8em;\n    flex: 0 0 auto;\n}\n\n/* --- Пустые состояния ---------------------------------------------------- */\n.animelib-empty {\n    color: #9a9db0;\n    font-size: 1.15em;\n    padding: 2em 0;\n    text-align: center;\n}\n";

AL.registerCss = function () {
    if (AL._css_inited) return;
    AL._css_inited = true;

    Lampa.Template.add('animelib_css', '<style>' + AL.cssText + '</style>');
    $('body').append(Lampa.Template.get('animelib_css', {}, true));
};


// ============================================================================
// src/20_http.js
// ============================================================================

/**
 * Сетевой слой: fetch (с XHR-фолбэком), заголовки AnimeLib, таймауты, ретраи.
 *
 * Заголовки:
 *   Site-Id: 5       — скоуп API на AnimeLib;
 *   Referer/Origin   — требование WAF (непустой Referer);
 *   Authorization    — только при наличии токена и только на адрес API AnimeLib.
 *
 * Ошибки классифицируются: {type: 'network'|'http', status, message}.
 * type='network' покрывает и обрыв сети, и запрет CORS — браузер не различает их.
 */
AL.http = (function () {

    function trimSlash(url) {
        return String(url || '').replace(/\/+$/, '');
    }

    function apiBase() {
        return trimSlash(AL.cfg.apiBase());
    }

    function siteBase() {
        return trimSlash(AL.cfg.siteBase());
    }

    function token() {
        try {
            return String(Lampa.Storage.get(AL.cfg.keys.token, '') || '').trim();
        } catch (e) {
            return '';
        }
    }

    function refreshToken() {
        try {
            return String(Lampa.Storage.get(AL.cfg.keys.refresh, '') || '').trim();
        } catch (e) {
            return '';
        }
    }

    /**
     * Построить URL запроса к API.
     * @param {string} path путь без базы, напр. '/anime'
     * @param {object} [query] параметры (массивы поддерживаются: {fields: ['a','b']} → fields[]=a&fields[]=b)
     */
    function buildUrl(path, query) {
        var base = apiBase() + (path.charAt(0) === '/' ? path : '/' + path);
        var parts = [];

        if (query) {
            Object.keys(query).forEach(function (key) {
                var value = query[key];
                if (value === undefined || value === null || value === '') return;

                /* Ключи вида 'fields[]' кодируем так, чтобы скобки остались литерально */
                var isList = /\[\]$/.test(key);
                var baseKey = isList ? key.replace(/\[\]$/, '') : key;
                var encKey = isList ? encodeURIComponent(baseKey) + '[]' : encodeURIComponent(baseKey);

                if (Array.isArray(value)) {
                    value.forEach(function (v) {
                        if (v === undefined || v === null || v === '') return;
                        parts.push(encKey + '=' + encodeURIComponent(v));
                    });
                } else {
                    parts.push(encKey + '=' + encodeURIComponent(value));
                }
            });
        }

        return base + (parts.length ? '?' + parts.join('&') : '');
    }

    /**
     * Заголовки запроса к API.
     * @param {object} [opts] {token: '...' — явный токен, auth: false — без токена}
     */
    function headers(opts) {
        opts = opts || {};

        var site = siteBase();
        var h = {
            'Site-Id': AL.cfg.site_id,
            'Accept': 'application/json',
            'Referer': site + '/',
            'Origin': site
        };

        var t = opts.token !== undefined ? opts.token : token();
        if (opts.auth !== false && t) h['Authorization'] = 'Bearer ' + t;

        return h;
    }

    function humanMessage(status, data) {
        if (status === 401) return Lampa.Lang.translate('animelib_err_auth');
        if (status === 404) return Lampa.Lang.translate('animelib_err_404');
        if (status === 429) return Lampa.Lang.translate('animelib_err_rate');
        if (status >= 500) {
            return Lampa.Lang.translate('animelib_err_server').replace('%s', status);
        }

        var text = '';

        if (data && typeof data === 'object') {
            text = data.message || data.error_description || data.error || data.text || '';
        }

        return Lampa.Lang.translate('animelib_err_unknown').replace('%s', status + (text ? ' — ' + text : ''));
    }

    function makeError(props) {
        var err = new Error(props.message || 'request error');
        err.type = props.type || 'http';
        err.status = props.status || 0;
        err.data = props.data;
        err.message = props.message || '';
        return err;
    }

    function parseBody(xhr) {
        var text = xhr.responseText;
        if (!text) return null;

        try {
            return JSON.parse(text);
        } catch (e) {
            return null;
        }
    }

    function requestXhr(opts) {
        return new Promise(function (resolve, reject) {
            var xhr = new XMLHttpRequest();

            try {
                xhr.open(opts.method, opts.url, true);
            } catch (e) {
                reject(makeError({ type: 'network', status: 0, message: e.message }));
                return;
            }

            xhr.timeout = opts.timeout;

            var h = opts.headers;
            Object.keys(h).forEach(function (name) {
                /* Origin/Referer запрещены для установки из скрипта — браузер проигнорирует */
                try { xhr.setRequestHeader(name, h[name]); } catch (e) {}
            });

            xhr.onload = function () {
                var data = parseBody(xhr);
                var status = xhr.status;

                if (status >= 200 && status < 300) {
                    resolve({ status: status, data: data, headers: {} });
                } else {
                    reject(makeError({
                        type: 'http',
                        status: status,
                        data: data,
                        message: humanMessage(status, data)
                    }));
                }
            };

            xhr.onerror = function () {
                reject(makeError({
                    type: 'network',
                    status: 0,
                    message: Lampa.Lang.translate('animelib_err_network')
                }));
            };

            xhr.ontimeout = function () {
                reject(makeError({
                    type: 'network',
                    status: 0,
                    message: Lampa.Lang.translate('animelib_err_network')
                }));
            };

            xhr.send(opts.body ? JSON.stringify(opts.body) : null);
        });
    }

    function requestFetch(opts) {
        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = null;

        if (controller) {
            timer = setTimeout(function () {
                try { controller.abort(); } catch (e) {}
            }, opts.timeout);
        }

        var fetchOpts = {
            method: opts.method,
            headers: opts.headers,
            /* Referer: браузер при cross-origin может заменить его на origin —
               WAF AnimeLib требует лишь непустой Referer, этого достаточно */
            referrer: siteBase() + '/',
            referrerPolicy: 'strict-origin-when-cross-origin'
        };

        if (opts.body) {
            fetchOpts.body = JSON.stringify(opts.body);
        }

        if (controller) fetchOpts.signal = controller.signal;

        return fetch(opts.url, fetchOpts).then(function (response) {
            return response.text().then(function (text) {
                var data = null;

                if (text) {
                    try { data = JSON.parse(text); } catch (e) { data = null; }
                }

                if (response.ok) {
                    return { status: response.status, data: data, headers: response.headers };
                }

                throw makeError({
                    type: 'http',
                    status: response.status,
                    data: data,
                    message: humanMessage(response.status, data)
                });
            });
        }).catch(function (err) {
            if (err && err.type) throw err;

            /* Браузер не различает обрыв сети и CORS-отказ — общий тип 'network' */
            throw makeError({
                type: 'network',
                status: 0,
                message: Lampa.Lang.translate('animelib_err_network')
            });
        }).then(function (result) {
            if (timer) clearTimeout(timer);
            return result;
        }, function (err) {
            if (timer) clearTimeout(timer);
            throw err;
        });
    }

    /**
     * Подменить основной адрес API на зеркало (только если адрес — стандартный).
     * DDoS-Guard периодически геоблокирует основной домен; зеркало api.lib.social
     * отдаёт тот же бэкенд сети lib.social с открытым CORS (ACAO: *).
     */
    function toMirror(url) {
        var def = trimSlash(AL.cfg.api_default);
        if (url.indexOf(def) === 0) {
            return trimSlash(AL.cfg.api_mirror) + url.slice(def.length);
        }
        return url;
    }

    function customApiConfigured() {
        try {
            return !!String(Lampa.Storage.get(AL.cfg.keys.api, '') || '').trim();
        } catch (e) {
            return false;
        }
    }

    function notifyMirror() {
        if (AL._mirrorNotified) return;
        AL._mirrorNotified = true;
        try {
            Lampa.Noty.show(Lampa.Lang.translate('animelib_mirror_used'), { style: 'info' });
        } catch (e) {}
    }

    /**
     * Выполнить запрос к API AnimeLib.
     * @param {object} opts {method, path, query, body, token, auth, timeout, retries}
     * @returns {Promise<{status:number, data:*}>}
     */
    function request(opts) {
        opts = opts || {};

        /* После успешного переключения все последующие запросы сразу идут на зеркало */
        if (AL._mirrorFallback && !customApiConfigured()) {
            opts = Object.assign({}, opts);
            opts.url = toMirror(opts.url || buildUrl(opts.path || '/', opts.query));
        }

        var attempt = 0;
        var maxRetries = opts.retries !== undefined ? opts.retries : (opts.method === 'GET' || !opts.method ? 1 : 0);
        var lastUrl = '';

        function run() {
            lastUrl = opts.url || buildUrl(opts.path || '/', opts.query);
            var params = {
                method: (opts.method || 'GET').toUpperCase(),
                url: lastUrl,
                headers: headers(opts),
                body: opts.body,
                timeout: opts.timeout || 15000
            };

            var transport = typeof fetch === 'function' ? requestFetch : requestXhr;

            return transport(params).catch(function (err) {
                var retryable = err && (
                    err.type === 'network' ||
                    (err.type === 'http' && err.status >= 500 && err.status !== 501)
                );

                if (retryable && attempt < maxRetries) {
                    attempt++;
                    return new Promise(function (resolve) {
                        setTimeout(resolve, 400 * attempt);
                    }).then(run);
                }

                throw err;
            });
        }

        return run().catch(function (err) {
            var blocked = err && (
                (err.type === 'http' && err.status === 403) ||
                err.type === 'network'
            );

            var canFallback =
                blocked &&
                !AL._mirrorFallback &&
                !customApiConfigured() &&
                lastUrl.indexOf(trimSlash(AL.cfg.api_default)) === 0;

            if (canFallback) {
                AL._mirrorFallback = true;
                attempt = 0;
                opts = Object.assign({}, opts);
                opts.url = toMirror(lastUrl);
                notifyMirror();
                return run();
            }

            throw err;
        });
    }

    function get(path, query, opts) {
        return request(Object.assign({ method: 'GET', path: path, query: query }, opts || {}));
    }

    function post(path, body, opts) {
        return request(Object.assign({ method: 'POST', path: path, body: body || {} }, opts || {}));
    }

    return {
        buildUrl: buildUrl,
        headers: headers,
        request: request,
        get: get,
        post: post,
        apiBase: apiBase,
        siteBase: siteBase,
        token: token,
        refreshToken: refreshToken,
        makeError: makeError
    };
})();


// ============================================================================
// src/21_auth.js
// ============================================================================

/**
 * Авторизация: хранение, проверка и обновление пользовательского токена.
 *
 * Безопасность:
 *  - токен живёт только в Lampa.Storage (localStorage этого устройства);
 *  - уходит исключительно на адрес API AnimeLib (AL.cfg.apiBase()) как Authorization: Bearer;
 *  - никогда не пишется в console/логи и не передаётся третьим сторонам.
 */
AL.auth = (function () {

    var KEY = AL.cfg.keys;

    function token() {
        return AL.http.token();
    }

    function refreshToken() {
        return AL.http.refreshToken();
    }

    function user() {
        try {
            var raw = Lampa.Storage.get(KEY.user, '');
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function setToken(access, refresh, userData) {
        if (access) Lampa.Storage.set(KEY.token, access);
        if (refresh !== undefined) Lampa.Storage.set(KEY.refresh, refresh || '');
        if (userData) Lampa.Storage.set(KEY.user, JSON.stringify(userData));
    }

    function clear() {
        Lampa.Storage.set(KEY.token, '');
        Lampa.Storage.set(KEY.refresh, '');
        Lampa.Storage.set(KEY.user, '');
    }

    function isLoggedIn() {
        return Boolean(token());
    }

    function userName() {
        var u = user();
        if (!u) return '';
        return u.username || u.login || u.name || (u.id ? '#' + u.id : '');
    }

    /**
     * Проверить токен через GET /auth/me.
     * @param {string} [explicitToken] токен для проверки (если ещё не сохранён)
     * @returns {Promise<object>} данные пользователя {id, username, ...}
     */
    function check(explicitToken) {
        var t = explicitToken !== undefined ? explicitToken : token();

        if (!t) {
            return Promise.reject(AL.http.makeError({
                type: 'http',
                status: 401,
                message: Lampa.Lang.translate('animelib_token_required')
            }));
        }

        return AL.http.get('/auth/me', null, { token: t, retries: 0 }).then(function (res) {
            var data = res.data && typeof res.data === 'object' && res.data.data ? res.data.data : (res.data || {});
            if (!data || (!data.id && !data.username)) {
                throw AL.http.makeError({
                    type: 'http',
                    status: 401,
                    message: Lampa.Lang.translate('animelib_err_auth')
                });
            }
            return data;
        });
    }

    /**
     * Проверить и сохранить токен.
     * @param {string} access
     * @param {string} [refresh]
     * @returns {Promise<object>} пользователь
     */
    function login(access, refresh) {
        return check(access).then(function (me) {
            setToken(access, refresh, { id: me.id, username: me.username });
            return me;
        });
    }

    /**
     * Обновить access-токен через refresh-токен (POST /auth/oauth/token).
     * @returns {Promise<string>} новый access-токен
     */
    function refresh() {
        var rt = refreshToken();

        if (!rt) {
            return Promise.reject(AL.http.makeError({
                type: 'http',
                status: 401,
                message: Lampa.Lang.translate('animelib_err_auth')
            }));
        }

        return AL.http.post('/auth/oauth/token', {
            grant_type: 'refresh_token',
            client_id: '1',
            refresh_token: rt,
            scope: ''
        }, { auth: false, retries: 0 }).then(function (res) {
            var data = res.data && res.data.data ? res.data.data : (res.data || {});
            var access = data.access_token;

            if (!access) {
                throw AL.http.makeError({
                    type: 'http',
                    status: 401,
                    message: Lampa.Lang.translate('animelib_err_auth')
                });
            }

            setToken(access, data.refresh_token || rt, user() || undefined);
            return access;
        });
    }

    /**
     * Гарантировать рабочий токен: при 401 пробуем refresh.
     * @returns {Promise<string>} access-токен или отклонённый промис
     */
    function ensure() {
        var t = token();

        if (!t) {
            return Promise.reject(AL.http.makeError({
                type: 'http',
                status: 401,
                message: Lampa.Lang.translate('animelib_token_required')
            }));
        }

        return check(t).then(function () {
            return t;
        }).catch(function (err) {
            if (err && err.status === 401 && refreshToken()) {
                return refresh();
            }
            throw err;
        });
    }

    return {
        token: token,
        refreshToken: refreshToken,
        user: user,
        userName: userName,
        isLoggedIn: isLoggedIn,
        setToken: setToken,
        clear: clear,
        check: check,
        login: login,
        refresh: refresh,
        ensure: ensure
    };
})();


// ============================================================================
// src/22_api.js
// ============================================================================

/**
 * Методы публичного API AnimeLib.
 * Документация эндпоинтов: docs/API.md
 */
AL.api = (function () {

    /* Простой in-memory кэш (TTL) — экономим квоту 100 запросов/мин на аккаунт */
    var store = {};

    function cacheGet(key, ttl) {
        var rec = store[key];
        if (!rec) return null;
        if (Date.now() - rec.time > ttl * 1000) {
            delete store[key];
            return null;
        }
        return rec.value;
    }

    function cacheSet(key, value) {
        /* Ограничиваем размер кэша */
        var keys = Object.keys(store);
        if (keys.length > 80) delete store[keys[0]];
        store[key] = { time: Date.now(), value: value };
    }

    function clearCache() {
        store = {};
    }

    /* Живая проверка API (бисект полей): status/type/ageRestriction/releaseDateString
       входят в ответ по умолчанию, но как fields[]= дают 422 — не запрашиваем их.
       Валидные fields: summary, genres, releaseDate, background, episodes_count, rate_avg. */
    var ANIME_FIELDS = ['summary', 'genres', 'releaseDate', 'background', 'episodes_count', 'rate_avg'];
    var LIST_FIELDS = ['rate_avg', 'releaseDate'];

    /**
     * Каталог/поиск: GET /anime
     * @param {object} opts {q, page, sort, type, status, limit}
     * @returns {Promise<{items: Array, has_next: boolean, page: number}>}
     */
    function animeList(opts) {
        opts = opts || {};

        var query = {
            page: opts.page || 1,
            limit: opts.limit || AL.cfg.per_page,
            'fields[]': LIST_FIELDS
        };

        if (opts.q) query.q = opts.q;

        if (opts.sort) {
            /* Живая проверка API: sort=-rating (и др.) работает, а sort_by=rating
               отдаёт 422 — используем только стиль sort=-поле */
            query.sort = (opts.sort_desc === false ? '' : '-') + opts.sort;
        }

        if (opts.type) query.type = opts.type;
        if (opts.status) query.status = opts.status;

        return AL.http.get('/anime', query).then(function (res) {
            var data = res.data || {};
            var items = Array.isArray(data) ? data : (data.data || []);
            var links = (data && data.links) || {};
            var has_next = links.next ? true : items.length >= (opts.limit || AL.cfg.per_page);

            return { items: items, has_next: has_next, page: query.page };
        });
    }

    /** Популярное (по рейтингу). */
    function popular(opts) {
        return animeList(Object.assign({ sort: 'rating' }, opts || {}));
    }

    /** Недавно обновлённые. */
    function recent(opts) {
        return animeList(Object.assign({ sort: 'updated_at' }, opts || {}));
    }

    /**
     * Карточка тайтла: GET /anime/{slug_url}
     * @param {string} slug
     */
    function title(slug) {
        var key = 'title:' + slug;
        var cached = cacheGet(key, 300);
        if (cached) return Promise.resolve(cached);

        return AL.http.get('/anime/' + encodeURIComponent(slug), { 'fields[]': ANIME_FIELDS }).then(function (res) {
            var data = res.data && res.data.data ? res.data.data : res.data;
            cacheSet(key, data);
            return data;
        });
    }

    /**
     * Список эпизодов: GET /episodes?anime_id={slug}
     * @param {string} slug
     */
    function episodes(slug) {
        var key = 'episodes:' + slug;
        var cached = cacheGet(key, 300);
        if (cached) return Promise.resolve(cached);

        return AL.http.get('/episodes', { anime_id: slug }).then(function (res) {
            var data = res.data && res.data.data ? res.data.data : res.data;
            var items = Array.isArray(data) ? data : [];
            cacheSet(key, items);
            return items;
        });
    }

    /**
     * Детали эпизода со списком плееров: GET /episodes/{id}
     * @param {number} id
     */
    function episode(id) {
        var key = 'episode:' + id;
        var cached = cacheGet(key, 120);
        if (cached) return Promise.resolve(cached);

        return AL.http.get('/episodes/' + encodeURIComponent(id)).then(function (res) {
            var data = res.data && res.data.data ? res.data.data : res.data;
            cacheSet(key, data);
            return data;
        });
    }

    /**
     * Справочники: GET /constants?fields[]=...
     * @param {Array<string>} fields
     */
    function constants(fields) {
        var key = 'constants:' + fields.join(',');
        var cached = cacheGet(key, 3600);
        if (cached) return Promise.resolve(cached);

        return AL.http.get('/constants', { 'fields[]': fields }).then(function (res) {
            var data = res.data && res.data.data ? res.data.data : res.data;
            cacheSet(key, data);
            return data || {};
        });
    }

    /** Видео-серверы AnimeLib (с fallback на встроенный список). */
    function videoServers() {
        return constants(['videoServers']).then(function (data) {
            var servers = data && data.videoServers;
            return Array.isArray(servers) && servers.length ? servers : AL.cfg.video_servers_fallback;
        }).catch(function () {
            return AL.cfg.video_servers_fallback;
        });
    }

    /** Типы тайтлов для фильтров (с fallback). */
    function types() {
        return constants(['types']).then(function (data) {
            var list = data && Array.isArray(data.types) ? data.types : [];
            list = list.filter(function (t) {
                return !t.site_ids || t.site_ids.indexOf(5) >= 0;
            });
            return list.length ? list : AL.cfg.types_fallback;
        }).catch(function () {
            return AL.cfg.types_fallback;
        });
    }

    /**
     * Пометить эпизод просмотренным (POST /anime/{anime_id}/players/{player_id}/view).
     * Отправляется только при наличии токена; ошибки игнорируются.
     */
    function markViewed(animeId, playerId) {
        if (!AL.http.token() || !animeId || !playerId) return Promise.resolve();

        return AL.http.post(
            '/anime/' + encodeURIComponent(animeId) + '/players/' + encodeURIComponent(playerId) + '/view',
            {},
            { retries: 0 }
        ).catch(function () {});
    }

    return {
        animeList: animeList,
        popular: popular,
        recent: recent,
        title: title,
        episodes: episodes,
        episode: episode,
        constants: constants,
        videoServers: videoServers,
        types: types,
        markViewed: markViewed,
        clearCache: clearCache
    };
})();


// ============================================================================
// src/23_mappers.js
// ============================================================================

/**
 * Преобразование ответов API в модели плагина.
 */
AL.mappers = (function () {

    /**
     * Текст описания: строка или ProseMirror-документ (как в API).
     */
    function summaryText(summary) {
        if (!summary) return '';
        if (typeof summary === 'string') return summary;

        var parts = [];

        function walk(node, out) {
            if (Array.isArray(node)) {
                node.forEach(function (n) { walk(n, out); });
                return;
            }
            if (!node || typeof node !== 'object') return;

            if (node.type === 'text') out.push(node.text || '');
            else if (node.type === 'hardBreak') out.push('\n');

            walk(node.content, out);
        }

        (summary.content || []).forEach(function (block) {
            var buf = [];
            walk(block, buf);
            var line = buf.join('');
            if (line) parts.push(line);
        });

        return parts.join('\n');
    }

    function ratingOf(item) {
        var rating = item && item.rating;

        if (rating && typeof rating === 'object') {
            var avg = rating.average !== undefined && rating.average !== null ? rating.average : rating.averageFormated;
            var parsed = parseFloat(avg);
            if (!isNaN(parsed)) return parsed;
        }

        var shiki = parseFloat(item && item.shiki_rate);
        return isNaN(shiki) ? 0 : shiki;
    }

    /**
     * Модель тайтла (из элемента каталога или карточки).
     */
    function title(item) {
        if (!item) return null;

        var cover = item.cover || {};
        var releaseDate = item.releaseDate || '';

        return {
            id: item.id,
            slug: item.slug_url || '',
            title: item.rus_name || item.eng_name || item.name || item.slug_url || '',
            original: item.name || '',
            eng: item.eng_name || '',
            poster: cover.default || cover.thumbnail || cover.md || '',
            thumb: cover.thumbnail || cover.default || '',
            rating: ratingOf(item),
            year: releaseDate ? String(releaseDate).slice(0, 4) : '',
            release: item.releaseDateString || releaseDate || '',
            status: (item.status && item.status.label) || '',
            type: (item.type && item.type.label) || '',
            age: (item.ageRestriction && item.ageRestriction.label) || '',
            ageId: (item.ageRestriction && item.ageRestriction.id) || 0,
            summary: summaryText(item.summary),
            genres: Array.isArray(item.genres) ? item.genres.map(function (g) { return g.name || g; }) : [],
            episodesCount: item.episodes_count || 0,
            background: (item.background && item.background.url) || '',
            raw: item
        };
    }

    /**
     * Модель эпизода из списка.
     */
    function episode(item, index) {
        return {
            id: item.id,
            number: item.number !== undefined && item.number !== null && item.number !== '' ? item.number : (item.item_number || index + 1),
            itemNumber: item.item_number !== undefined && item.item_number !== null ? item.item_number : (item.number || index + 1),
            season: item.season || 1,
            name: item.name || '',
            raw: item
        };
    }

    function isNative(player) {
        return String((player && player.player) || '').toLowerCase() === 'animelib';
    }

    function isKodik(player) {
        return String((player && player.player) || '').toLowerCase() === 'kodik';
    }

    /** Нативный плеер поддерживается, если есть список качеств. */
    function nativeSupported(player) {
        return isNative(player) && Array.isArray(player.video && player.video.quality) && player.video.quality.length > 0;
    }

    /** Kodik поддерживается встроенным окном, если есть src. */
    function kodikSupported(player) {
        return isKodik(player) && Boolean(player.src);
    }

    /**
     * Человекочитаемая подпись озвучки: «Команда · Озвучка · AnimeLib 1080p».
     */
    function describePlayer(player) {
        var parts = [];
        var team = (player.team && player.team.name) || '';
        var ttype = (player.translation_type && player.translation_type.label) || '';

        if (team) parts.push(team);
        if (ttype) parts.push(ttype);

        if (isNative(player)) {
            var best = bestQuality(player);
            parts.push('AnimeLib' + (best ? ' ' + best + 'p' : ''));
        } else if (isKodik(player)) {
            parts.push('Kodik');
        }

        var views = player.views || 0;
        if (views) parts.push(String(views));

        return parts.join(' · ') || '—';
    }

    function voiceKey(player) {
        return [
            (player.team && (player.team.id || player.team.slug)) || '',
            (player.translation_type && player.translation_type.id) || '',
            player.player || ''
        ].join('|');
    }

    /**
     * Качества нативного плеера: [{quality: 1080, href: '...'}] по убыванию.
     */
    function nativeQualities(player) {
        var list = ((player.video && player.video.quality) || []).map(function (v) {
            return {
                quality: parseInt(v.quality, 10) || 0,
                href: v.href || ''
            };
        }).filter(function (v) {
            return v.href && v.quality > 0;
        });

        list.sort(function (a, b) { return b.quality - a.quality; });
        return list;
    }

    function bestQuality(player) {
        var q = nativeQualities(player);
        return q.length ? q[0].quality : 0;
    }

    /**
     * Список воспроизводимых источников эпизода.
     * Приоритет — собственный плеер AnimeLib; Kodik — резерв (встроенное окно).
     */
    function players(episodeData) {
        var list = (episodeData && episodeData.players) || [];

        var native = list.filter(nativeSupported);
        var kodik = list.filter(kodikSupported);

        native.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
        kodik.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });

        return { native: native, kodik: kodik };
    }

    /**
     * Собрать полный URL видео:
     *  - абсолютный href — как есть;
     *  - относительный — склеивается с базой видео-сервера (как на сайте).
     */
    function joinServer(base, href) {
        if (!href) return '';
        if (/^(https?:)?\/\//i.test(href)) {
            return href.indexOf('//') === 0 ? 'https:' + href : href;
        }

        var b = String(base || '').replace(/\/+$/, '');
        var h = String(href).replace(/^\/+/, '');
        return b + '/' + h;
    }

    /**
     * Собрать карту качеств для Lampa.Player: {'1080p': url, ...}
     * @param {object} player нативный плеер
     * @param {object} opts {maxQuality: число|0, serverId, servers}
     * @returns {{url: string, quality: object, subtitles: Array, opening: object|null, playerId: *}}
     */
    function resolveNative(player, opts) {
        opts = opts || {};

        var qualities = nativeQualities(player);
        if (!qualities.length) return null;

        var max = opts.maxQuality || 0;
        var allowed = qualities.filter(function (q) { return !max || q.quality <= max; });
        if (!allowed.length) allowed = [qualities[qualities.length - 1]];

        var bases = serverBases(opts.servers, opts.serverId);
        var qualityMap = {};
        var urls = [];

        allowed.forEach(function (q) {
            var url = joinServer(pickBase(bases, opts.serverId), q.href);
            qualityMap[q.quality + 'p'] = url;
            urls.push(url);
        });

        var subtitles = (player.subtitles || []).map(function (s) {
            var src = s.src || s.url || '';
            if (!src) return null;
            if (src.indexOf('//') === 0) src = 'https:' + src;
            return { url: src, label: s.label || s.lang || 'ru' };
        }).filter(Boolean);

        var opening = null;
        (player.timecode || []).forEach(function (t) {
            if (t && t.type === 'opening' && t.to) opening = { from: t.from || 0, to: t.to };
        });

        return {
            url: qualityMap[Object.keys(qualityMap).sort(function (a, b) {
                return parseInt(b, 10) - parseInt(a, 10);
            })[0]],
            quality: qualityMap,
            subtitles: subtitles,
            opening: opening,
            playerId: player.id
        };
    }

    /**
     * Базовые адреса видео-серверов: предпочтительный первый, затем из API, затем fallback.
     * (API отдаёт региональные серверы, часть из них может отвечать 403.)
     */
    function serverBases(servers, serverId) {
        var combined = (servers || []).slice().concat(AL.cfg.video_servers_fallback);
        var preferred = [];
        var rest = [];

        combined.forEach(function (s) {
            var url = s && s.url ? String(s.url) : '';
            if (!url) return;

            if (serverId && serverId !== 'auto' && s.id === serverId) preferred.push(url);
            else rest.push(url);
        });

        var bases = [];

        preferred.concat(rest).forEach(function (url) {
            if (bases.indexOf(url) === -1) bases.push(url);
        });

        return bases;
    }

    function pickBase(bases, serverId) {
        return bases.length ? bases[0] : '';
    }

    return {
        summaryText: summaryText,
        ratingOf: ratingOf,
        title: title,
        episode: episode,
        isNative: isNative,
        isKodik: isKodik,
        nativeSupported: nativeSupported,
        kodikSupported: kodikSupported,
        describePlayer: describePlayer,
        voiceKey: voiceKey,
        nativeQualities: nativeQualities,
        bestQuality: bestQuality,
        players: players,
        joinServer: joinServer,
        resolveNative: resolveNative,
        serverBases: serverBases
    };
})();


// ============================================================================
// src/30_ui.js
// ============================================================================

/**
 * UI-хелперы: карточки, сетки, диалоги, сообщения об ошибках.
 */
AL.ui = (function () {

    function noty(text, style) {
        Lampa.Noty.show(text, style ? { style: style } : undefined);
    }

    /** Сообщение об ошибке сетевого слоя (AL.http). */
    function httpError(err) {
        if (!err) return;

        var message = err.message || '';

        if (!message) {
            if (err.type === 'network') message = Lampa.Lang.translate('animelib_err_network');
            else if (err.status) message = Lampa.Lang.translate('animelib_err_unknown').replace('%s', err.status);
            else message = Lampa.Lang.translate('animelib_err_unknown').replace('%s', 'unknown');
        }

        noty(message, 'error');
    }

    /**
     * Карточка тайтла по шаблону Lampa 'card'.
     * @param {object} m модель из AL.mappers.title
     * @param {function} onEnter колбэк hover:enter
     * @returns {JQuery}
     */
    function card(m, onEnter) {
        var el = Lampa.Template.get('card', {});

        el.find('.card__title').text(m.title || m.original || '');
        el.find('.card__age').text(m.year || '');

        var view = el.find('.card__view');
        var img = el.find('.card__img');

        if (m.rating > 0) {
            var vote = $('<div class="card__vote"></div>');
            vote.text(m.rating >= 10 ? '10' : m.rating.toFixed(1));
            view.append(vote);
        }

        if (m.poster) {
            img.on('load', function () {
                el.addClass('card--loaded');
            });

            img.on('error', function () {
                img.attr('src', './img/img_broken.svg');
            });

            img.attr('src', m.poster);
        } else {
            el.addClass('card--loaded');
        }

        if (onEnter) el.on('hover:enter', onEnter);

        return el;
    }

    /**
     * Добавить сетку карточек в скролл.
     * @param {JQuery|Element} container куда добавлять
     * @param {Array} items модели тайтлов
     * @param {function} onOpen (model) => void
     * @returns {Array} jQuery-элементы карточек
     */
    function appendCards(container, items, onOpen) {
        var added = [];

        items.forEach(function (m) {
            if (!m || !m.slug) return;

            var el = card(m, function () {
                onOpen(m);
            });

            container.append(el);
            added.push(el);
        });

        return added;
    }

    /** Строка-меню для экранов плагина. */
    function line(opts) {
        var el = $('<div class="animelib-line selector"></div>');

        el.append($('<div class="animelib-line__title"></div>').text(opts.title || ''));

        if (opts.value) {
            el.append($('<div class="animelib-line__value"></div>').text(opts.value));
        }

        if (opts.muted) el.addClass('animelib-line--muted');
        if (opts.onEnter) el.on('hover:enter', opts.onEnter);

        return el;
    }

    /** Неинтерактивная подсказка. */
    function hint(text) {
        return $('<div class="animelib-line animelib-line--text"></div>').append(
            $('<div class="animelib-line__title"></div>').text(text)
        );
    }

    /** Заголовок секции. */
    function section(title) {
        return $('<div class="animelib-section"></div>').text(title);
    }

    /**
     * Диалог выбора (с корректным возвратом фокуса в контент).
     */
    function select(title, items, onSelect) {
        Lampa.Select.show({
            title: title,
            items: items,
            onSelect: onSelect,
            onBack: function () {
                Lampa.Controller.toggle('content');
            }
        });
    }

    /** Пустое состояние экрана. */
    function emptyScreen(title, descr) {
        return new Lampa.Empty({
            title: title || Lampa.Lang.translate('empty_title_two'),
            descr: descr || '',
            noicon: false
        });
    }

    return {
        noty: noty,
        httpError: httpError,
        card: card,
        appendCards: appendCards,
        line: line,
        hint: hint,
        section: section,
        select: select,
        emptyScreen: emptyScreen
    };
})();


// ============================================================================
// src/40_home.js
// ============================================================================

/**
 * Главный экран плагина: аккаунт, поиск, популярное, новое.
 */
AL.screens = AL.screens || {};

AL.screens.home = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250 });
    var html = $('<div class="animelib-wrap"></div>');
    var inited = false;

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Аккаунт                                                            */
    /* ------------------------------------------------------------------ */

    function openTokenDialog() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_token_ask'),
            value: '',
            password: true,
            free: true
        }, function (value) {
            value = String(value || '').trim();
            if (!value) return;

            AL.auth.login(value).then(function (me) {
                ui.noty(
                    Lampa.Lang.translate('animelib_token_saved').replace('%s', me.username || me.id || ''),
                    'success'
                );
                reload();
            }).catch(function (err) {
                ui.httpError(err);
            });
        });
    }

    function tokenActions() {
        ui.select(Lampa.Lang.translate('animelib_token_actions'), [
            { title: Lampa.Lang.translate('animelib_token_change'), id: 'change' },
            { title: Lampa.Lang.translate('animelib_token_remove'), id: 'remove' }
        ], function (item) {
            if (item.id === 'change') {
                openTokenDialog();
            } else {
                AL.auth.clear();
                AL.api.clearCache();
                ui.noty(Lampa.Lang.translate('animelib_token_removed'));
                reload();
            }
        });
    }

    function renderAccount() {
        if (AL.auth.isLoggedIn()) {
            var name = AL.auth.userName();
            return ui.line({
                title: Lampa.Lang.translate('animelib_logged').replace('%s', name || '…'),
                value: '⚙',
                onEnter: tokenActions
            });
        }

        return ui.line({
            title: Lampa.Lang.translate('animelib_not_logged'),
            value: '+',
            onEnter: openTokenDialog
        });
    }

    /* ------------------------------------------------------------------ */
    /* Навигация                                                          */
    /* ------------------------------------------------------------------ */

    function openTitle(m) {
        Lampa.Activity.push({
            url: '',
            title: m.title,
            component: 'animelib_title',
            slug: m.slug,
            page: 1
        });
    }

    function openCatalog(params) {
        Lampa.Activity.push(Object.assign({
            url: '',
            title: Lampa.Lang.translate('animelib_catalog'),
            component: 'animelib_catalog',
            page: 1
        }, params || {}));
    }

    function openSearch() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_search'),
            value: '',
            free: true
        }, function (value) {
            value = String(value || '').trim();
            if (!value) return;

            openCatalog({ q: value, title: Lampa.Lang.translate('animelib_search') + ': ' + value });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Загрузка                                                           */
    /* ------------------------------------------------------------------ */

    function renderSections(popular, recent) {
        scroll.clear();

        scroll.append(renderAccount());

        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_search'),
            value: '⌕',
            onEnter: openSearch
        }));

        scroll.append(ui.section(Lampa.Lang.translate('animelib_popular')));
        ui.appendCards(scroll.render(), popular, openTitle);
        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_all_popular'),
            value: '→',
            onEnter: function () { openCatalog({ sort: 'rating', title: Lampa.Lang.translate('animelib_popular') }); }
        }));

        scroll.append(ui.section(Lampa.Lang.translate('animelib_recent')));
        ui.appendCards(scroll.render(), recent, openTitle);
        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_all_recent'),
            value: '→',
            onEnter: function () { openCatalog({ sort: 'updated_at', title: Lampa.Lang.translate('animelib_recent') }); }
        }));

        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_catalog'),
            value: '→',
            onEnter: function () { openCatalog({}); }
        }));

        scroll.append(ui.hint(Lampa.Lang.translate('animelib_token_hint')));
    }

    function reload() {
        if (!inited) return;

        if (self.activity && self.activity.loader) self.activity.loader(true);

        var reqPopular = AL.api.popular({ limit: 20 }).catch(function (err) {
            ui.httpError(err);
            return { items: [] };
        });

        var reqRecent = AL.api.recent({ limit: 20 }).catch(function (err) {
            ui.httpError(err);
            return { items: [] };
        });

        Promise.all([reqPopular, reqRecent]).then(function (results) {
            if (!inited) return;

            if (self.activity && self.activity.loader) self.activity.loader(false);

            var popular = results[0].items.map(AL.mappers.title).filter(Boolean);
            var recent = results[1].items.map(AL.mappers.title).filter(Boolean);

            renderSections(popular, recent);
            scroll.reset();

            if (self.activity && self.activity.toggle) self.activity.toggle();
        });
    }

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;
        reload();
        return this.render();
    };

    this.start = function () {
        Lampa.Controller.add('content', {
            toggle: function () {
                Lampa.Controller.collectionSet(scroll.render());
                Lampa.Controller.collectionFocus(false, scroll.render());
            },
            left: function () {
                if (Lampa.Navigator.canmove('left')) Lampa.Navigator.move('left');
                else Lampa.Controller.toggle('menu');
            },
            right: function () {
                Lampa.Navigator.move('right');
            },
            up: function () {
                if (Lampa.Navigator.canmove('up')) Lampa.Navigator.move('up');
                else Lampa.Controller.toggle('head');
            },
            down: function () {
                Lampa.Navigator.move('down');
            },
            back: function () {
                Lampa.Activity.backward();
            }
        });

        Lampa.Controller.toggle('content');
    };

    this.stop = function () {};

    this.destroy = function () {
        inited = false;
        scroll.destroy();
        html.remove();
    };

    this.render = function () {
        return html;
    };

    this.empty = function () {
        if (self.activity && self.activity.loader) self.activity.loader(false);
        if (self.activity && self.activity.empty) self.activity.empty();
    };
};


// ============================================================================
// src/41_catalog.js
// ============================================================================

/**
 * Каталог: поиск, фильтры (тип/статус/сортировка), пагинация.
 *
 * Параметры activity: {q, sort, type, status}
 */
AL.screens = AL.screens || {};

AL.screens.catalog = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250, end_ratio: 1.5 });
    var html = $('<div class="animelib-wrap"></div>');
    var grid = $('<div class="animelib-grid"></div>');
    var head = $('<div></div>');
    var inited = false;
    var loading = false;
    var hasNext = false;
    var currentPage = 1;
    var typesList = null;

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Фильтры                                                            */
    /* ------------------------------------------------------------------ */

    function sortLabel() {
        var found = AL.cfg.sorts.filter(function (s) { return s.id === (object.sort || 'rating'); })[0];
        return found ? found.label : AL.cfg.sorts[0].label;
    }

    function typeLabel() {
        if (!object.type) return Lampa.Lang.translate('animelib_all');

        if (typesList) {
            var found = typesList.filter(function (t) { return String(t.id) === String(object.type); })[0];
            if (found) return found.label || String(object.type);
        }

        return String(object.type);
    }

    function statusLabel() {
        if (!object.status) return Lampa.Lang.translate('animelib_all');
        var found = AL.cfg.statuses.filter(function (s) { return String(s.id) === String(object.status); })[0];
        return found ? found.label : String(object.status);
    }

    function applyFilters(patch) {
        Object.keys(patch).forEach(function (key) {
            object[key] = patch[key];
        });

        Lampa.Activity.replace({
            q: object.q,
            sort: object.sort,
            type: object.type,
            status: object.status,
            title: object.q
                ? Lampa.Lang.translate('animelib_search') + ': ' + object.q
                : Lampa.Lang.translate('animelib_catalog')
        });

        renderHead();
        load(true);
    }

    function chooseSort() {
        var items = AL.cfg.sorts.map(function (s) {
            return { title: s.label, id: s.id };
        });

        ui.select(Lampa.Lang.translate('animelib_sort'), items, function (item) {
            applyFilters({ sort: item.id });
        });
    }

    function chooseType() {
        var build = function (types) {
            var items = [{ title: Lampa.Lang.translate('animelib_all'), id: '' }].concat(
                types.map(function (t) {
                    return { title: t.label || String(t.id), id: t.id };
                })
            );

            ui.select(Lampa.Lang.translate('animelib_type'), items, function (item) {
                applyFilters({ type: item.id });
            });
        };

        if (typesList) build(typesList);
        else {
            AL.api.types().then(function (types) {
                typesList = types;
                renderHead();
                build(types);
            }).catch(function (err) {
                ui.httpError(err);
            });
        }
    }

    function chooseStatus() {
        var items = [{ title: Lampa.Lang.translate('animelib_all'), id: '' }].concat(
            AL.cfg.statuses.map(function (s) {
                return { title: s.label, id: s.id };
            })
        );

        ui.select(Lampa.Lang.translate('animelib_status'), items, function (item) {
            applyFilters({ status: item.id });
        });
    }

    function chooseSearch() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_search'),
            value: object.q || '',
            free: true
        }, function (value) {
            applyFilters({ q: String(value || '').trim() });
        });
    }

    function resetFilters() {
        applyFilters({ q: '', type: '', status: '', sort: 'rating' });
    }

    function renderHead() {
        head.empty();

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_search'),
            value: object.q || '…',
            onEnter: chooseSearch
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_sort'),
            value: sortLabel(),
            onEnter: chooseSort
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_type'),
            value: typeLabel(),
            onEnter: chooseType
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_status'),
            value: statusLabel(),
            onEnter: chooseStatus
        }));

        if (object.q || object.type || object.status || (object.sort && object.sort !== 'rating')) {
            head.append(ui.line({
                title: Lampa.Lang.translate('animelib_reset'),
                muted: true,
                onEnter: resetFilters
            }));
        }
    }

    /* ------------------------------------------------------------------ */
    /* Данные                                                             */
    /* ------------------------------------------------------------------ */

    function openTitle(m) {
        Lampa.Activity.push({
            url: '',
            title: m.title,
            component: 'animelib_title',
            slug: m.slug,
            page: 1
        });
    }

    function showMore(show) {
        moreLine.toggle(Boolean(show));
    }

    function load(reset) {
        if (!inited || loading) return;

        if (reset) {
            currentPage = 1;
            grid.empty();
            showMore(false);
        }

        loading = true;
        if (self.activity && self.activity.loader) self.activity.loader(true);

        AL.api.animeList({
            q: object.q,
            page: currentPage,
            sort: object.sort || 'rating',
            type: object.type,
            status: object.status
        }).then(function (result) {
            if (!inited) return;

            loading = false;
            if (self.activity && self.activity.loader) self.activity.loader(false);

            var items = result.items.map(AL.mappers.title).filter(Boolean);

            if (!items.length && reset && currentPage === 1) {
                if (self.activity && self.activity.empty) self.activity.empty();
                return;
            }

            ui.appendCards(grid, items, openTitle);

            hasNext = result.has_next;
            showMore(hasNext);

            if (self.activity && self.activity.toggle) self.activity.toggle();
        }).catch(function (err) {
            if (!inited) return;

            loading = false;
            if (self.activity && self.activity.loader) self.activity.loader(false);
            ui.httpError(err);
        });
    }

    function loadNext() {
        if (!hasNext || loading) return;
        currentPage++;
        load(false);
    }

    var moreLine = ui.line({
        title: Lampa.Lang.translate('animelib_more'),
        value: '↓',
        onEnter: loadNext
    });

    moreLine.hide();

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;

        renderHead();
        scroll.append(head);
        scroll.append(grid);
        scroll.append(moreLine);

        scroll.onEnd = loadNext;

        load(true);

        /* Справочник типов — чтобы показывать названия, а не числовые id */
        AL.api.types().then(function (types) {
            if (!inited) return;
            typesList = types;
            renderHead();
        }).catch(function () {});

        return this.render();
    };

    this.start = function () {
        Lampa.Controller.add('content', {
            toggle: function () {
                Lampa.Controller.collectionSet(scroll.render());
                Lampa.Controller.collectionFocus(false, scroll.render());
            },
            left: function () {
                if (Lampa.Navigator.canmove('left')) Lampa.Navigator.move('left');
                else Lampa.Controller.toggle('menu');
            },
            right: function () {
                Lampa.Navigator.move('right');
            },
            up: function () {
                if (Lampa.Navigator.canmove('up')) Lampa.Navigator.move('up');
                else Lampa.Controller.toggle('head');
            },
            down: function () {
                Lampa.Navigator.move('down');
            },
            back: function () {
                Lampa.Activity.backward();
            }
        });

        Lampa.Controller.toggle('content');
    };

    this.stop = function () {};

    this.destroy = function () {
        inited = false;
        scroll.destroy();
        html.remove();
    };

    this.render = function () {
        return html;
    };

    this.empty = function () {
        if (self.activity && self.activity.loader) self.activity.loader(false);
        if (self.activity && self.activity.empty) self.activity.empty();
    };
};


// ============================================================================
// src/42_title.js
// ============================================================================

/**
 * Страница тайтла: информация, описание, список серий, запуск воспроизведения.
 *
 * Параметры activity: {slug}
 */
AL.screens = AL.screens || {};

AL.screens.title = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250 });
    var html = $('<div class="animelib-wrap"></div>');
    var body = $('<div></div>');
    var inited = false;
    var model = null;
    var episodes = [];

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Рендер                                                             */
    /* ------------------------------------------------------------------ */

    function playFrom(index) {
        if (!model || !episodes.length) return;

        AL.player.play({
            anime: model,
            episodes: episodes,
            index: index
        });
    }

    function renderHero() {
        var hero = $('<div class="animelib-hero"></div>');

        var bgSrc = model.background || model.poster;
        if (bgSrc) {
            hero.append($('<img class="animelib-hero__bg" alt="">').attr('src', bgSrc));
        }

        var poster = $('<div class="animelib-hero__poster"></div>');
        if (model.poster) {
            poster.append($('<img alt="">').attr('src', model.poster));
        }
        hero.append(poster);

        var wrap = $('<div class="animelib-hero__body"></div>');
        wrap.append($('<div class="animelib-hero__title"></div>').text(model.title || model.original || ''));

        if (model.original && model.original !== model.title) {
            wrap.append($('<div class="animelib-hero__original"></div>').text(model.original));
        }

        var meta = $('<div class="animelib-hero__meta"></div>');

        if (model.rating > 0) {
            meta.append(
                $('<div class="animelib-chip animelib-chip--vote"></div>').text(model.rating.toFixed(1))
            );
        }
        if (model.type) meta.append($('<div class="animelib-chip"></div>').text(model.type));
        if (model.status) meta.append($('<div class="animelib-chip"></div>').text(model.status));
        if (model.year) meta.append($('<div class="animelib-chip"></div>').text(model.year));
        if (model.release && !model.year) meta.append($('<div class="animelib-chip"></div>').text(model.release));
        if (model.episodesCount) {
            meta.append(
                $('<div class="animelib-chip"></div>').text(
                    Lampa.Lang.translate('animelib_episodes') + ': ' + model.episodesCount
                )
            );
        }
        if (model.age) meta.append($('<div class="animelib-chip animelib-chip--age"></div>').text(model.age));

        wrap.append(meta);

        if (model.genres.length) {
            wrap.append($('<div class="animelib-hero__genres"></div>').text(model.genres.join(', ')));
        }

        if (model.summary) {
            wrap.append($('<div class="animelib-hero__text"></div>').text(model.summary));
        }

        var buttons = $('<div class="animelib-hero__buttons"></div>');
        var watch = $(
            '<div class="animelib-btn selector">' +
            '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>' +
            '<span>' + Lampa.Lang.translate('animelib_watch_first') + '</span>' +
            '</div>'
        );

        watch.on('hover:enter', function () {
            playFrom(0);
        });

        buttons.append(watch);
        wrap.append(buttons);

        hero.append(wrap);
        return hero;
    }

    function episodeLine(ep, index) {
        var multiSeason = episodes.some(function (e) { return String(e.season) !== String(ep.season); });
        var label = Lampa.Lang.translate('animelib_series') + ' ' + ep.number;

        if (multiSeason) {
            label = Lampa.Lang.translate('animelib_season') + ' ' + ep.season + ' · ' + label;
        }

        var el = $('<div class="animelib-episode selector"></div>');
        el.append($('<div class="animelib-episode__name"></div>').text(label));

        if (ep.name) {
            el.append($('<div class="animelib-episode__sub"></div>').text(ep.name));
        }

        el.on('hover:enter', function () {
            playFrom(index);
        });

        return el;
    }

    function renderEpisodes() {
        body.append(ui.section(Lampa.Lang.translate('animelib_episodes')));

        if (!episodes.length) {
            body.append(ui.hint(Lampa.Lang.translate('animelib_no_episodes')));
            return;
        }

        if (!AL.auth.isLoggedIn()) {
            body.append(ui.hint(Lampa.Lang.translate('animelib_token_required')));
        }

        episodes.forEach(function (ep, index) {
            body.append(episodeLine(ep, index));
        });
    }

    function render() {
        scroll.clear();
        scroll.append(renderHero());
        scroll.append(body);
        scroll.reset();
    }

    /* ------------------------------------------------------------------ */
    /* Загрузка                                                           */
    /* ------------------------------------------------------------------ */

    function load() {
        if (self.activity && self.activity.loader) self.activity.loader(true);

        var reqTitle = AL.api.title(object.slug);
        var reqEpisodes = AL.api.episodes(object.slug);

        Promise.all([reqTitle, reqEpisodes]).then(function (results) {
            if (!inited) return;

            model = AL.mappers.title(results[0]);
            episodes = (results[1] || []).map(AL.mappers.episode);

            if (self.activity && self.activity.loader) self.activity.loader(false);

            if (!model) {
                if (self.activity && self.activity.empty) self.activity.empty();
                return;
            }

            render();

            if (self.activity && self.activity.toggle) self.activity.toggle();
        }).catch(function (err) {
            if (!inited) return;

            if (self.activity && self.activity.loader) self.activity.loader(false);
            ui.httpError(err);

            if (self.activity && self.activity.empty) self.activity.empty();
        });
    }

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;
        load();
        return this.render();
    };

    this.start = function () {
        Lampa.Controller.add('content', {
            toggle: function () {
                Lampa.Controller.collectionSet(scroll.render());
                Lampa.Controller.collectionFocus(false, scroll.render());
            },
            left: function () {
                if (Lampa.Navigator.canmove('left')) Lampa.Navigator.move('left');
                else Lampa.Controller.toggle('menu');
            },
            right: function () {
                Lampa.Navigator.move('right');
            },
            up: function () {
                if (Lampa.Navigator.canmove('up')) Lampa.Navigator.move('up');
                else Lampa.Controller.toggle('head');
            },
            down: function () {
                Lampa.Navigator.move('down');
            },
            back: function () {
                Lampa.Activity.backward();
            }
        });

        Lampa.Controller.toggle('content');
    };

    this.stop = function () {};

    this.destroy = function () {
        inited = false;
        scroll.destroy();
        html.remove();
    };

    this.render = function () {
        return html;
    };

    this.empty = function () {
        if (self.activity && self.activity.loader) self.activity.loader(false);
        if (self.activity && self.activity.empty) self.activity.empty();
    };
};


// ============================================================================
// src/50_player.js
// ============================================================================

/**
 * Воспроизведение: выбор озвучки → выбор качества → Lampa.Player.
 *
 * Приоритет — собственный авторизованный плеер AnimeLib (mp4-ссылки до 2160p).
 * Kodik — резервный вариант через встроенное окно Lampa.Iframe.
 */
AL.player = (function () {

    var TEAM_CACHE_KEY = 'animelib_team_cache';

    /* --------------------------------------------------------------- */
    /* Настройки                                                       */
    /* --------------------------------------------------------------- */

    function maxQuality() {
        var value;
        try {
            value = String(Lampa.Storage.get(AL.cfg.keys.quality, AL.cfg.quality_default) || AL.cfg.quality_default);
        } catch (e) {
            value = AL.cfg.quality_default;
        }

        if (value === 'max') return 0;

        var parsed = parseInt(value, 10);
        return isNaN(parsed) ? 0 : parsed;
    }

    function serverId() {
        try {
            return String(Lampa.Storage.get(AL.cfg.keys.server, 'auto') || 'auto');
        } catch (e) {
            return 'auto';
        }
    }

    function rememberVoice() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.remember_voice, true) !== false;
        } catch (e) {
            return true;
        }
    }

    function markViewedEnabled() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.mark_viewed, true) !== false;
        } catch (e) {
            return true;
        }
    }

    function skipOpeningEnabled() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.skip_opening, false) === true;
        } catch (e) {
            return false;
        }
    }

    /* --------------------------------------------------------------- */
    /* Запомненная озвучка                                             */
    /* --------------------------------------------------------------- */

    function readTeamMap() {
        try {
            var raw = Lampa.Storage.get(TEAM_CACHE_KEY, '{}');
            var map = JSON.parse(raw);
            return map && typeof map === 'object' ? map : {};
        } catch (e) {
            return {};
        }
    }

    function rememberTeam(slug, player) {
        if (!slug || !rememberVoice()) return;

        var map = readTeamMap();
        map[slug] = AL.mappers.voiceKey(player);

        try {
            Lampa.Storage.set(TEAM_CACHE_KEY, JSON.stringify(map));
        } catch (e) {}
    }

    function findRemembered(slug, candidates) {
        if (!slug || !rememberVoice()) return null;

        var key = readTeamMap()[slug];
        if (!key) return null;

        for (var i = 0; i < candidates.length; i++) {
            if (AL.mappers.voiceKey(candidates[i]) === key) return candidates[i];
        }

        return null;
    }

    /* --------------------------------------------------------------- */
    /* Запуск                                                          */
    /* --------------------------------------------------------------- */

    function noSources() {
        AL.ui.noty(Lampa.Lang.translate('animelib_no_sources'), 'error');
    }

    /**
     * Запустить серию.
     * @param {object} ctx {anime, episodes, index}
     */
    function play(ctx) {
        var ep = ctx.episodes && ctx.episodes[ctx.index];

        if (!ep || !ep.id) {
            AL.ui.noty(Lampa.Lang.translate('animelib_no_episodes'), 'error');
            return;
        }

        AL.api.episode(ep.id).then(function (data) {
            var sources = AL.mappers.players(data);

            if (!sources.native.length) {
                if (sources.kodik.length) {
                    kodikFlow(sources.kodik, ctx);
                } else {
                    noSources();
                }
                return;
            }

            var remembered = findRemembered(ctx.anime.slug, sources.native);
            var chosen = remembered || (sources.native.length === 1 ? sources.native[0] : null);

            if (chosen) {
                voiceSelected(chosen, ctx, data);
                return;
            }

            var items = sources.native.map(function (p) {
                return {
                    title: AL.mappers.describePlayer(p),
                    _player: p
                };
            });

            AL.ui.select(Lampa.Lang.translate('animelib_voice'), items, function (item) {
                voiceSelected(item._player, ctx, data);
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    function voiceSelected(player, ctx, episodeData) {
        rememberTeam(ctx.anime.slug, player);

        AL.api.videoServers().then(function (servers) {
            var resolved = AL.mappers.resolveNative(player, {
                maxQuality: maxQuality(),
                serverId: serverId(),
                servers: servers
            });

            if (!resolved) {
                noSources();
                return;
            }

            startPlayback(resolved, player, ctx, episodeData);
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    function startPlayback(resolved, player, ctx, episodeData) {
        var ep = ctx.episodes[ctx.index];
        var title = (ctx.anime.title || ctx.anime.original || '') +
            ' — ' + Lampa.Lang.translate('animelib_series') + ' ' + ep.number;

        var playData = {
            url: resolved.url,
            title: title,
            subtitles: resolved.subtitles
        };

        var qualityKeys = Object.keys(resolved.quality);
        if (qualityKeys.length > 1) playData.quality = resolved.quality;

        attachLifecycle(playData, resolved, player, ctx, episodeData);

        Lampa.Player.play(playData);
    }

    /* --------------------------------------------------------------- */
    /* События плеера: следующая серия, метка просмотра, пропуск OP     */
    /* --------------------------------------------------------------- */

    function attachLifecycle(playData, resolved, player, ctx, episodeData) {
        /* Один набор слушателей на каждый запуск: старый снимаем */
        detachPending();

        var pending = { start: null };

        function detachAll() {
            if (pending.start) {
                Lampa.Player.listener.remove('start', pending.start);
                pending.start = null;
            }

            Lampa.PlayerVideo.listener.remove('ended', onEnded);
            Lampa.PlayerVideo.listener.remove('timeupdate', onTime);
            Lampa.Player.listener.remove('destroy', onDestroy);

            if (AL.player._pending === pending) AL.player._pending = null;
        }

        function onEnded() {
            detachAll();

            var next = ctx.index + 1;
            if (ctx.episodes && next < ctx.episodes.length) {
                play({ anime: ctx.anime, episodes: ctx.episodes, index: next });
            }
        }

        function onDestroy() {
            detachAll();
        }

        var marked = false;
        var opening = skipOpeningEnabled() ? resolved.opening : null;

        function onTime(e) {
            var current = Number(e && e.current) || 0;
            var duration = Number(e && e.duration) || 0;

            /* Пропуск опенинга (разметка с сайта) */
            if (opening && duration && current >= opening.from && current < opening.to - 1) {
                var video = Lampa.PlayerVideo.video;
                if (video) {
                    try { video.currentTime = opening.to; } catch (err) {}
                }
            }

            /* Метка «просмотрено» после 85% — как на сайте */
            if (!marked && markViewedEnabled() && duration && current / duration >= AL.cfg.watched_percent) {
                marked = true;
                var animeId = episodeData && episodeData.anime_id;
                AL.api.markViewed(animeId, resolved.playerId);
            }
        }

        function onStart(data) {
            /* Чужое воспроизведение (не наше) — просто снимаем свои слушатели */
            if (data && data !== playData) {
                detachAll();
                return;
            }

            Lampa.PlayerVideo.listener.follow('ended', onEnded);
            Lampa.PlayerVideo.listener.follow('timeupdate', onTime);
            Lampa.Player.listener.follow('destroy', onDestroy);
        }

        pending.start = onStart;
        AL.player._pending = pending;

        Lampa.Player.listener.follow('start', onStart);
    }

    function detachPending() {
        var pending = AL.player._pending;
        if (pending && pending.start) {
            Lampa.Player.listener.remove('start', pending.start);
        }
        AL.player._pending = null;
    }

    /* --------------------------------------------------------------- */
    /* Kodik — резерв через встроенное окно                             */
    /* --------------------------------------------------------------- */

    function kodikUrl(src) {
        if (!src) return '';
        if (/^https?:\/\//i.test(src)) return src;
        if (src.indexOf('//') === 0) return 'https:' + src;
        if (src.charAt(0) === '/') return 'https://kodik.info' + src;
        return 'https://' + src;
    }

    function kodikFlow(candidates, ctx) {
        var items = candidates.map(function (p) {
            return {
                title: AL.mappers.describePlayer(p),
                _player: p
            };
        });

        var open = function (player) {
            var url = kodikUrl(player.src);
            if (!url) {
                noSources();
                return;
            }

            AL.ui.noty(Lampa.Lang.translate('animelib_kodik_note'));

            Lampa.Iframe.show({
                url: url,
                onBack: function () {
                    Lampa.Controller.toggle('content');
                }
            });
        };

        if (items.length === 1) {
            open(items[0]._player);
            return;
        }

        AL.ui.select(Lampa.Lang.translate('animelib_voice'), items, function (item) {
            open(item._player);
        });
    }

    return {
        play: play,
        maxQuality: maxQuality,
        serverId: serverId,
        kodikUrl: kodikUrl,
        _pending: null
    };
})();


// ============================================================================
// src/60_settings.js
// ============================================================================

/**
 * Секция настроек плагина (Lampa.SettingsApi).
 */
AL.settings = function () {
    var K = AL.cfg.keys;
    var component = 'animelib';

    Lampa.SettingsApi.addComponent({
        component: component,
        name: Lampa.Lang.translate('animelib_settings_title'),
        icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#e45c5c" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3zm0 14.2a7.2 7.2 0 0 1-6.32-3.7c.03-2.09 4.22-3.23 6.32-3.23 2.09 0 6.29 1.14 6.32 3.23A7.2 7.2 0 0 1 12 19.2z"/></svg>'
    });

    /* --- Токен ------------------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.token,
            type: 'input',
            value: '',
            default: ''
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_token'),
            description: Lampa.Lang.translate('animelib_set_token_d')
        },
        onChange: function (value) {
            value = String(value || '').trim();
            var previous = AL.http.token();

            if (!value) {
                /* Поле очистили — удаляем токен */
                Lampa.Storage.set(K.token, '');
                Lampa.Storage.set(K.user, '');
                AL.api.clearCache();
                return;
            }

            /* Проверяем токен сразу при сохранении */
            AL.auth.check(value).then(function (me) {
                AL.auth.setToken(value, undefined, { id: me.id, username: me.username });
                AL.ui.noty(
                    Lampa.Lang.translate('animelib_token_saved').replace('%s', me.username || me.id || ''),
                    'success'
                );
            }).catch(function (err) {
                /* Невалидный токен не оставляем в хранилище — возвращаем прежний */
                try {
                    Lampa.Storage.set(K.token, previous || '');
                    if (!previous) Lampa.Storage.set(K.user, '');
                } catch (e) {}

                AL.ui.httpError(err);
            });
        }
    });

    /* --- Refresh-токен ------------------------------------------------ */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.refresh,
            type: 'input',
            value: '',
            default: ''
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_refresh'),
            description: Lampa.Lang.translate('animelib_set_refresh_d')
        }
    });

    /* --- Адрес API ---------------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.api,
            type: 'input',
            value: AL.cfg.api_default,
            default: AL.cfg.api_default
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_api'),
            description: Lampa.Lang.translate('animelib_set_api_d')
        },
        onChange: function () {
            AL.api.clearCache();
        }
    });

    /* --- Адрес сайта (Referer) ---------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.site,
            type: 'input',
            value: AL.cfg.site_default,
            default: AL.cfg.site_default
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_site'),
            description: Lampa.Lang.translate('animelib_set_site_d')
        }
    });

    /* --- Качество ------------------------------------------------------ */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.quality,
            type: 'select',
            values: 'max,2160,1440,1080,720,480,360',
            default: 'max'
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_quality')
        }
    });

    /* --- Видео-сервер --------------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.server,
            type: 'select',
            values: 'auto,main,secondary_1,secondary_2',
            default: 'auto'
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_server'),
            description: Lampa.Lang.translate('animelib_set_server_d')
        }
    });

    /* --- Пропуск опенинга ---------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.skip_opening,
            type: 'trigger',
            default: false
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_skip'),
            description: Lampa.Lang.translate('animelib_set_skip_d')
        }
    });

    /* --- Запоминать озвучку --------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.remember_voice,
            type: 'trigger',
            default: true
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_remember'),
            description: Lampa.Lang.translate('animelib_set_remember_d')
        }
    });

    /* --- Отмечать просмотренное ----------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: K.mark_viewed,
            type: 'trigger',
            default: true
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_mark'),
            description: Lampa.Lang.translate('animelib_set_mark_d')
        }
    });
};


// ============================================================================
// src/70_main.js
// ============================================================================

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


// ============================================================================
// src/99_footer.js
// ============================================================================

    /* --- Экспорт для тестов / отладки ---------------------------------- */
    win.AnimelibPlugin = AL;

    if (typeof module === 'object' && module.exports) {
        module.exports = AL;
    }
})();

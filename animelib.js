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
        /* Кнопка в карточке */
        animelib_button: { ru: 'Смотреть через AnimeLib', en: 'Watch via AnimeLib' },

        /* Токен */
        animelib_token_ask: { ru: 'Введите токен AnimeLib', en: 'Enter AnimeLib token' },
        animelib_token_saved: { ru: 'Токен сохранён. Пользователь: %s', en: 'Token saved. User: %s' },
        animelib_token_removed: { ru: 'Токен удалён', en: 'Token removed' },
        animelib_token_required: {
            ru: 'Нужен токен AnimeLib: войдите на сайте и скопируйте токен',
            en: 'AnimeLib token required: sign in on the site and copy the token'
        },
        animelib_token_hint: {
            ru: 'Токен берётся на сайте AnimeLib: F12 → Console → JSON.parse(localStorage.auth).token.access_token',
            en: 'Get the token on the AnimeLib site: F12 → Console → JSON.parse(localStorage.auth).token.access_token'
        },

        /* Сценарий просмотра */
        animelib_pick_title: { ru: 'Выберите тайтл', en: 'Choose a title' },
        animelib_pick_episode: { ru: 'Выберите серию', en: 'Choose an episode' },
        animelib_episodes: { ru: 'Серии', en: 'Episodes' },
        animelib_series: { ru: 'Серия', en: 'Episode' },
        animelib_season: { ru: 'Сезон', en: 'Season' },
        animelib_voice: { ru: 'Выбор озвучки', en: 'Choose voice' },
        animelib_no_episodes: { ru: 'Серии не найдены', en: 'No episodes found' },
        animelib_not_found: { ru: 'Не найдено в AnimeLib: %s', en: 'Not found in AnimeLib: %s' },
        animelib_no_sources: {
            ru: 'Нет источников воспроизведения. Собственный плеер AnimeLib доступен после входа по токену.',
            en: 'No playback sources. The native AnimeLib player requires a token sign-in.'
        },
        animelib_kodik_note: {
            ru: 'Kodik: управление встроенным окном может потребовать мыши/тача',
            en: 'Kodik: the embedded window may require a mouse/touch'
        },
        animelib_loading: { ru: 'Загрузка…', en: 'Loading…' },

        /* Ошибки */
        animelib_err_network: {
            ru: 'Сетевая ошибка или API запрещает CORS-запросы.',
            en: 'Network error or the API blocks CORS requests.'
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

        /* Настройки */
        animelib_settings_title: { ru: 'AnimeLib', en: 'AnimeLib' },
        animelib_set_token: { ru: 'Токен AnimeLib', en: 'AnimeLib token' },
        animelib_set_token_d: {
            ru: 'Вставьте токен и нажмите ОК — плагин проверит его через /auth/me. Очистите поле, чтобы удалить.',
            en: 'Paste the token and press OK — the plugin validates it via /auth/me. Clear the field to remove it.'
        },
        animelib_set_delete: { ru: 'Удалить токен', en: 'Remove token' },
        animelib_set_delete_d: {
            ru: 'Включите, чтобы удалить сохранённый токен (и выключите обратно)',
            en: 'Toggle on to delete the saved token (then toggle back)'
        }
    });
};


// ============================================================================
// src/12_css.js
// ============================================================================

/**
 * CSS плагина: вшивается сборщиком из css/style.css по маркеру в строке ниже.
 */
AL.cssText = "/* AnimeLib for Lampa — стили плагина.\n *\n * Кнопка «Смотреть через AnimeLib» использует штатные классы Lampa\n * (.full-start__button .selector), поэтому отдельных стилей не требует:\n * плагин не меняет внешний вид интерфейса.\n */\n";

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
        title: title,
        episodes: episodes,
        episode: episode,
        constants: constants,
        videoServers: videoServers,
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
 * UI-хелперы: сообщения и диалог выбора.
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

    /** Диалог выбора (с корректным возвратом фокуса в контент). */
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

    return {
        noty: noty,
        httpError: httpError,
        select: select
    };
})();


// ============================================================================
// src/45_card.js
// ============================================================================

/**
 * Кнопка «Смотреть через AnimeLib» в стандартной карточке Lampa.
 *
 * Механизм (проверен по lampa-source):
 *   - Lampa.Listener.follow('full', e) — события страницы карточки;
 *   - e.type === 'complite' — карточка построена (после build, до activity.toggle,
 *     то есть кнопка попадает в collectionSet контроллера full_start);
 *   - e.body — jQuery-обёртка html полной карточки;
 *   - e.data.movie — объект карточки TMDB (title/original_title/name/original_language…).
 *
 * Кнопка добавляется в ряд .full-start-new__buttons рядом со штатными
 * «Смотреть»/«Закладки» и использует их классы — выглядит органично.
 * Срабатывает только на карточках аниме (японский оригинал — как в самом Lampa,
 * см. core/favorite.js: original_language == 'ja' || иероглифы в названии).
 */
AL.cardButton = (function () {

    var BTN = 'animelib-button';

    /** Японский оригинал / иероглифы в названии — признак аниме (как в Lampa). */
    function containsJapanese(text) {
        return /[぀-ヿㇰ-ㇿｦ-ﾟ一-鿿]/.test(String(text || ''));
    }

    function isAnime(movie) {
        if (!movie) return false;

        var original = movie.original_name || movie.original_title || '';
        var title = movie.name || movie.title || '';

        if (movie.original_language === 'ja') return true;
        return containsJapanese(original) || containsJapanese(title);
    }

    function buttonHtml() {
        /* Иконка — sprite-anime из Lampa, встроена инлайном (не зависит от сборки) */
        return $('<div class="full-start__button selector ' + BTN + '">' +
            '<svg viewBox="0 0 39 39" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M4.10938 7.84473L0.540039 11.2682C0.540039 11.2682 11.5933 14.2557 18.8397 14.3477C26.6781 14.4473 38.6752 11.2682 38.6752 11.2682L34.53 7.84473C32.1503 8.76586 25.1138 10.8878 18.8397 10.8021C12.9311 10.7213 6.76589 8.9335 4.10938 7.84473Z" fill="currentColor"/>' +
            '<path d="M10.521 23.8809C12.591 19.2814 13.2995 15.2089 13.395 13.7476L17.2589 14.132C16.9954 15.6892 15.9509 20.2695 13.8811 26.134C11.8113 31.9984 8.41913 36.9621 6.98177 38.7109L4.19629 34.8766C5.442 33.1278 8.45093 28.4803 10.521 23.8809Z" fill="currentColor"/>' +
            '<path d="M29.2622 23.8809C27.1922 19.2814 26.4837 15.2089 26.3882 13.7476L22.5243 14.132C22.7878 15.6892 23.8323 20.2695 25.9021 26.134C27.9719 31.9984 31.3641 36.9621 32.8014 38.7109L35.5869 34.8766C34.3412 33.1278 31.3323 28.4803 29.2622 23.8809Z" fill="currentColor"/>' +
            '<path d="M19.3691 5.729C15.4022 5.729 11.823 3.76481 10.5293 2.78271L13.179 0.495059C14.1612 1.35753 16.9543 2.78271 19.3691 2.78271C21.784 2.78271 24.4579 1.2138 25.2004 0.495059L28.6869 2.78271C27.7287 3.4774 23.3361 5.729 19.3691 5.729Z" fill="currentColor"/>' +
            '<path d="M19.4619 27.8662C15.4949 27.8662 12.6749 26.6323 11.9158 25.9021L13.2718 22.6323C14.254 23.4947 17.047 24.9199 19.4619 24.9199C21.8768 24.9199 24.5507 23.351 25.2932 22.6323L26.6492 25.9021C25.8901 26.6323 23.0449 27.8662 19.4619 27.8662Z" fill="currentColor"/>' +
            '</svg>' +
            '<span>' + Lampa.Lang.translate('animelib_button') + '</span>' +
            '</div>');
    }

    /** Обработчик события полной карточки. */
    function onFull(e) {
        if (!e || e.type !== 'complite') return;

        var movie = e.data && e.data.movie;
        if (!isAnime(movie)) return;

        var body = e.body;
        if (!body || typeof body.find !== 'function') return;

        var row = body.find('.full-start-new__buttons');
        if (!row || !row.length) return;

        /* Один раз на карточку */
        var exists = row.find('.' + BTN);
        if (exists && exists.length) return;

        var btn = buttonHtml();

        btn.on('hover:enter', function () {
            AL.flow.start(movie);
        });

        row.append(btn);
    }

    function init() {
        Lampa.Listener.follow('full', onFull);
    }

    return {
        init: init,
        onFull: onFull,
        isAnime: isAnime
    };
})();


// ============================================================================
// src/46_flow.js
// ============================================================================

/**
 * Сценарий кнопки: карточка Lampa → поиск в AnimeLib → серия → озвучка → плеер.
 *
 * Ничего не грузит заранее: все запросы к AnimeLib выполняются только после
 * нажатия кнопки «Смотреть через AnimeLib».
 *
 * Шаги:
 *   1. Названия из карточки TMDB (оригинальное + локальное).
 *   2. Поиск GET /anime?q=… (до двух запросов при слабом совпадении).
 *   3. Скоринг кандидатов: точное совпадение > префикс > вхождение > токены
 *      + бонус/штраф за год. Уверенное совпадение — авто, иначе выбор из списка.
 *   4. GET /episodes?anime_id= → выбор серии.
 *   5. AL.player.play: выбор озвучки (помнятся), качество, Lampa.Player.
 */
AL.flow = (function () {

    var STRONG = 75;   /* авто-выбор тайтла */
    var MIN = 40;      /* ниже — не считаем совпадением */

    /* --------------------------------------------------------------- */
    /* Нормализация и скоринг                                          */
    /* --------------------------------------------------------------- */

    function norm(s) {
        return String(s || '')
            .toLowerCase()
            .replace(/[«»"'`.,:;!?()\[\]{}]/g, ' ')
            .replace(/[-–—/]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /** Названия для запроса: оригинал и локальное, без года в скобках. */
    function queries(movie) {
        var out = [];

        function push(s) {
            s = String(s || '').trim().replace(/\s*\(\d{4}\)\s*$/, '');
            if (s && out.indexOf(s) < 0) out.push(s);
        }

        push(movie && (movie.original_name || movie.original_title));
        push(movie && (movie.name || movie.title));

        return out.slice(0, 2);
    }

    function yearOf(movie) {
        var release = (movie && (movie.release_date || movie.first_air_date)) || '';
        return String(release).slice(0, 4);
    }

    /** Скор одного элемента AnimeLib для набора запросов (0..100+). */
    function scoreItem(item, qs, year) {
        var fields = [item.rus_name, item.eng_name, item.name]
            .map(norm)
            .filter(Boolean);

        var best = 0;

        qs.forEach(function (qRaw) {
            var q = norm(qRaw);
            if (q.length < 2) return;

            fields.forEach(function (f) {
                var s = 0;

                if (f === q) s = 100;
                else if (f.indexOf(q) === 0 || q.indexOf(f) === 0) s = 75;
                else if (f.indexOf(q) >= 0 || q.indexOf(f) >= 0) s = 55;
                else {
                    var qt = q.split(' ');
                    var ft = f.split(' ');
                    var hit = qt.filter(function (t) {
                        return t.length > 1 && ft.indexOf(t) >= 0;
                    }).length;

                    if (hit && qt.length) {
                        s = Math.round(50 * hit / Math.max(1, Math.min(qt.length, ft.length)));
                    }
                }

                if (s > best) best = s;
            });
        });

        if (best > 0 && year && item.releaseDate) {
            var itemYear = String(item.releaseDate).slice(0, 4);
            if (itemYear === year) best += 10;
            else best -= 15;
        }

        return Math.max(0, best);
    }

    function displayName(item) {
        return item.rus_name || item.eng_name || item.name || '';
    }

    function subtitle(item) {
        var parts = [];

        if (item.releaseDate) parts.push(String(item.releaseDate).slice(0, 4));
        if (item.type && item.type.label) parts.push(item.type.label);
        if (item.rating && Number(item.rating.average) > 0) {
            parts.push('★ ' + Number(item.rating.average).toFixed(1));
        }

        var alt = [item.eng_name, item.rus_name, item.name]
            .filter(function (n) { return n && n !== displayName(item); })
            .slice(0, 1);

        if (alt.length) parts.push(alt[0]);

        return parts.join(' · ');
    }

    /* --------------------------------------------------------------- */
    /* Поиск по AnimeLib                                               */
    /* --------------------------------------------------------------- */

    function search(movie) {
        var qs = queries(movie);
        var year = yearOf(movie);

        if (!qs.length) return Promise.resolve([]);

        function fetchQ(q) {
            return AL.api.animeList({ q: q, limit: 20 }).then(function (res) {
                return res.items || [];
            }).catch(function () {
                return [];
            });
        }

        return fetchQ(qs[0]).then(function (first) {
            var bestFirst = rank(first, qs, year)[0];

            /* Слабое совпадение — пробуем второе название и объединяем */
            if (qs[1] && (!bestFirst || bestFirst.score < STRONG)) {
                return fetchQ(qs[1]).then(function (second) {
                    return rank(merge(first, second), qs, year);
                });
            }

            return rank(first, qs, year);
        });
    }

    function merge(a, b) {
        var seen = {};
        var out = [];

        a.concat(b).forEach(function (item) {
            var key = String(item.id || item.slug_url || '');
            if (!key || seen[key]) return;
            seen[key] = true;
            out.push(item);
        });

        return out;
    }

    function rank(items, qs, year) {
        return items
            .filter(function (item) { return item && (item.slug_url || item.id); })
            .map(function (item) {
                return { item: item, score: scoreItem(item, qs, year) };
            })
            .filter(function (row) { return row.score >= MIN; })
            .sort(function (a, b) { return b.score - a.score; });
    }

    /* --------------------------------------------------------------- */
    /* Сценарий                                                         */
    /* --------------------------------------------------------------- */

    function notFound(movie) {
        var name = queries(movie)[0] || '';
        AL.ui.noty(Lampa.Lang.translate('animelib_not_found').replace('%s', name), 'error');
    }

    /** Шаг 1–3: поиск → (выбор) → список серий. Возвращает Promise. */
    function start(movie) {
        return ensureToken().then(function () {
            return search(movie);
        }).then(function (rows) {
            if (!rows.length) {
                notFound(movie);
                return;
            }

            var top = rows[0];
            var second = rows[1];

            var confident =
                top.score >= STRONG &&
                (!second || top.score - second.score >= 25);

            if (confident) {
                return openEpisodes(top.item);
            }

            var items = rows.slice(0, 8).map(function (row) {
                return {
                    title: displayName(row.item),
                    subtitle: subtitle(row.item),
                    _item: row.item
                };
            });

            return new Promise(function (resolve) {
                AL.ui.select(Lampa.Lang.translate('animelib_pick_title'), items, function (chosen) {
                    resolve(openEpisodes(chosen._item));
                });
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    /** Шаг 4: список серий → выбор → воспроизведение. Возвращает Promise. */
    function openEpisodes(item) {
        return AL.api.episodes(item.slug_url).then(function (episodes) {
            if (!episodes || !episodes.length) {
                AL.ui.noty(Lampa.Lang.translate('animelib_no_episodes'), 'error');
                return;
            }

            var anime = {
                slug: item.slug_url,
                title: displayName(item)
            };

            function play(index) {
                return AL.player.play({ anime: anime, episodes: episodes, index: index });
            }

            if (episodes.length === 1) {
                return play(0);
            }

            var items = episodes.map(function (ep, index) {
                var num = ep.number || ep.item_number || index + 1;
                var season = Number(ep.season) || 1;
                var title = (season > 1 ? 'S' + season + ' · ' : '') +
                    Lampa.Lang.translate('animelib_series') + ' ' + num;

                return {
                    title: title,
                    subtitle: ep.name || '',
                    _index: index
                };
            });

            return new Promise(function (resolve) {
                AL.ui.select(Lampa.Lang.translate('animelib_pick_episode'), items, function (chosen) {
                    resolve(play(chosen._index));
                });
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    /* --------------------------------------------------------------- */
    /* Токен: запросить при первом нажатии, если его нет               */
    /* --------------------------------------------------------------- */

    function ensureToken() {
        if (AL.http.token()) return Promise.resolve();

        return new Promise(function (resolve) {
            Lampa.Input.edit({
                title: Lampa.Lang.translate('animelib_token_ask'),
                value: '',
                password: true,
                free: true
            }, function (value) {
                value = String(value || '').trim();

                if (!value) {
                    /* Продолжаем без токена: нативный плеер может быть недоступен,
                       озвучит это animelib_no_sources */
                    resolve();
                    return;
                }

                AL.auth.check(value).then(function (me) {
                    AL.auth.setToken(value, undefined, { id: me.id, username: me.username });
                    AL.ui.noty(
                        Lampa.Lang.translate('animelib_token_saved').replace('%s', me.username || me.id || ''),
                        'success'
                    );
                    resolve();
                }).catch(function (err) {
                    AL.ui.httpError(err);
                    resolve();
                });
            });
        });
    }

    return {
        start: start,
        search: search,
        norm: norm,
        queries: queries,
        scoreItem: scoreItem,
        subtitle: subtitle
    };
})();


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
 * Настройки плагина — только токен AnimeLib:
 *   ввод с проверкой (/auth/me), изменение, удаление.
 */
AL.settings = function () {
    var K = AL.cfg.keys;
    var component = 'animelib';

    Lampa.SettingsApi.addComponent({
        component: component,
        name: Lampa.Lang.translate('animelib_settings_title'),
        icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#e45c5c" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3zm0 14.2a7.2 7.2 0 0 1-6.32-3.7c.03-2.09 4.22-3.23 6.32-3.23 2.09 0 6.29 1.14 6.32 3.23A7.2 7.2 0 0 1 12 19.2z"/></svg>'
    });

    /* --- Токен: ввод / проверка / изменение -------------------------- */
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
                AL.ui.noty(Lampa.Lang.translate('animelib_token_removed'));
                return;
            }

            /* Неизменённое значение — ничего не проверяем */
            if (value === previous) return;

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

    /* --- Удаление токена --------------------------------------------- */
    Lampa.SettingsApi.addParam({
        component: component,
        param: {
            name: 'animelib_token_delete',
            type: 'trigger',
            default: false
        },
        field: {
            name: Lampa.Lang.translate('animelib_set_delete'),
            description: Lampa.Lang.translate('animelib_set_delete_d')
        },
        onChange: function (value) {
            if (!value) return;

            AL.auth.clear();
            AL.api.clearCache();
            AL.ui.noty(Lampa.Lang.translate('animelib_token_removed'));

            /* Возвращаем тумблер в исходное положение */
            try { Lampa.Storage.set('animelib_token_delete', false); } catch (e) {}
        }
    });
};


// ============================================================================
// src/70_main.js
// ============================================================================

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


// ============================================================================
// src/99_footer.js
// ============================================================================

    /* --- Экспорт для тестов / отладки ---------------------------------- */
    win.AnimelibPlugin = AL;

    if (typeof module === 'object' && module.exports) {
        module.exports = AL;
    }
})();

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

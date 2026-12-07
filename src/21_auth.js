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

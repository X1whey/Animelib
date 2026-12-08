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

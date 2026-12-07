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

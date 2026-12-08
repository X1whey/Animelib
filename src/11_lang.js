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

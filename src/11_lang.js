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

/**
 * Конфигурация плагина: адреса, ключи хранилища, справочники.
 */
AL.cfg = {
    version: '__VERSION__',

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

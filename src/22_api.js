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

    var ANIME_FIELDS = ['summary', 'genres', 'releaseDate', 'releaseDateString', 'background', 'episodes_count', 'rate_avg', 'status', 'type', 'ageRestriction'];
    var LIST_FIELDS = ['rate_avg', 'releaseDate', 'releaseDateString'];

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
            /* API принимает и sort=-rating, и sort_by+sort_type — используем оба стиля совместимо */
            query.sort = (opts.sort_desc === false ? '' : '-') + opts.sort;
            query.sort_by = opts.sort;
            query.sort_type = opts.sort_desc === false ? 'asc' : 'desc';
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

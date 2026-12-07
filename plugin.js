/* AnimeLib search and watch hand-off for Lampa. */
(function () {
    'use strict';
    var VERSION_FLAG = 'animelib_lampa_native_v3';
    if (window[VERSION_FLAG] || window.animelib_lampa_native_v3_pending) return;
    window.animelib_lampa_native_v3_pending = true;

    var API_HOSTS = ['https://api.cdnlibs.org', 'https://hapi.hentaicdn.org'];
    var SITE_ID = '5';
    var CATALOG_URL = 'https://animelib.org/ru/catalog';
    var MENU_ICON = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg>';

    function animeFrom(raw) {
        if (!raw || !raw.slug_url) return null;
        var slug = String(raw.slug_url).replace(/^\/+|\/+$/g, '');
        if (!slug || slug.indexOf('..') >= 0) return null;
        var cover = raw.cover && (raw.cover.thumbnail || raw.cover.default);
        var year = raw.releaseDateString || (raw.releaseDate || '').slice(0, 4);
        return {
            title: String(raw.rus_name || raw.name || raw.eng_name || 'Аниме'),
            subtitle: [raw.type && raw.type.label, year].filter(Boolean).join(' · '),
            cover: typeof cover === 'string' ? cover : '',
            url: 'https://animelib.org/ru/anime/' + encodeURIComponent(slug)
        };
    }

    function openPage(url) {
        if (Lampa.Android && typeof Lampa.Android.openBrowser === 'function') {
            Lampa.Android.openBrowser(url);
            return;
        }
        var tab = window.open(url, '_blank');
        if (!tab && Lampa.Noty) Lampa.Noty.show('Не удалось открыть браузер. Ссылка: ' + url);
    }

    function chooseWatchMode(anime) {
        Lampa.Select.show({
            title: anime.title,
            items: [
                {
                    title: 'Смотреть онлайн — выбрать эпизод и озвучку',
                    subtitle: 'Откроется плеер AnimeLib',
                    onSelect: function () { openPage(anime.url + '/watch'); }
                },
                {
                    title: 'Страница тайтла',
                    subtitle: 'Информация и связанные сезоны',
                    onSelect: function () { openPage(anime.url); }
                }
            ]
        });
    }

    function manualFallback(query, message) {
        Lampa.Noty.show(message || 'Поиск AnimeLib временно недоступен. Можно открыть каталог и найти тайтл вручную.');
        Lampa.Select.show({
            title: 'AnimeLib · ' + query,
            items: [{
                title: 'Открыть каталог AnimeLib',
                subtitle: 'Найдите «' + query + '» на сайте',
                onSelect: function () { openPage(CATALOG_URL); }
            }]
        });
    }

    function displayResults(payload, query) {
        var raw = payload && Array.isArray(payload.data) ? payload.data : [];
        var seen = {};
        var animes = raw.map(animeFrom).filter(function (anime) {
            if (!anime || seen[anime.url]) return false;
            seen[anime.url] = true;
            return true;
        });
        if (!animes.length) return false;

        Lampa.Select.show({
            title: 'AnimeLib · ' + query,
            items: animes.map(function (anime) {
                return {
                    title: anime.title,
                    subtitle: anime.subtitle || 'AnimeLib',
                    thumbnail: anime.cover,
                    onSelect: function () { chooseWatchMode(anime); }
                };
            }),
            onBack: function () { Lampa.Controller.toggle('content'); }
        });
        return true;
    }

    function isAndroidNative(network) {
        return !!(Lampa.Platform && Lampa.Platform.is && Lampa.Platform.is('android') && network.native);
    }

    function searchAt(query, hostIndex, network, done) {
        if (hostIndex >= API_HOSTS.length) return done(null);
        var url = API_HOSTS[hostIndex] + '/api/anime?q=' + encodeURIComponent(query) + '&site_id%5B%5D=' + SITE_ID;
        var androidNative = isAndroidNative(network);
        var send = androidNative ? network.native.bind(network) : network.silent.bind(network);
        var headers = { Accept: 'application/json', 'Site-Id': SITE_ID };
        // AnimeLib's API checks Referer. The Android bridge permits this header;
        // browser JavaScript cannot set it and the API rejects those requests.
        if (androidNative) headers.Referer = 'https://animelib.org/';
        send(url, function (payload) {
            var hasResults = payload && Array.isArray(payload.data) && payload.data.length;
            if (hasResults) done(payload);
            else searchAt(query, hostIndex + 1, network, done);
        }, function () {
            searchAt(query, hostIndex + 1, network, done);
        }, false, { headers: headers });
    }

    function search(query, alternateQuery) {
        query = String(query || '').trim();
        if (!query) return;

        var network = new Lampa.Reguest();
        // On iOS and browser Lampa the AnimeLib API rejects cross-origin calls
        // (the required Referer header is browser-controlled). Go straight to
        // the real catalogue from the user's click instead of showing a dead
        // empty result screen.
        if (!isAndroidNative(network)) {
            Lampa.Noty.show('Откройте поиск AnimeLib и введите: ' + query);
            openPage(CATALOG_URL);
            return;
        }

        Lampa.Noty.show('Ищем «' + query + '» на AnimeLib…');
        network.timeout(12000);
        searchAt(query, 0, network, function (payload) {
            if (payload && displayResults(payload, query)) return;
            if (alternateQuery && String(alternateQuery).trim().toLowerCase() !== query.toLowerCase()) {
                search(alternateQuery);
            } else {
                manualFallback(query, 'Не удалось загрузить результаты из AnimeLib. Откройте каталог и выберите аниме вручную.');
            }
        });
    }

    function askSearch() {
        Lampa.Input.edit({ title: 'Поиск аниме на AnimeLib', value: '', free: true, nosave: true }, function (query) {
            if (query) search(query);
        });
    }

    function addMovieButton() {
        Lampa.Listener.follow('full', function (event) {
            if (event.type !== 'complite' || !event.data || !event.data.movie || !event.object || !event.object.activity) return;
            var movie = event.data.movie;
            var title = movie.title || movie.original_title || '';
            if (!title) return;

            var area = event.object.activity.render();
            if (area.find('.view--animelib-v3').length) return;
            var button = $('<div class="full-start__button selector view--animelib-v3" data-subtitle="Поиск на AnimeLib"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg><span>Смотреть AnimeLib</span></div>');
            button.on('hover:enter', function () { search(title, movie.original_title); });
            var torrentButton = area.find('.view--torrent').last();
            if (torrentButton.length) torrentButton.after(button);
            else area.find('.full-start__buttons').append(button);
        });
    }

    function initialize() {
        if (window[VERSION_FLAG] || !window.Lampa || !Lampa.Menu || !Lampa.Menu.addButton || !Lampa.Listener) return false;
        window[VERSION_FLAG] = true;
        window.animelib_lampa_native_v3_pending = false;
        Lampa.Menu.addButton(MENU_ICON, 'AnimeLib', askSearch);
        addMovieButton();
        return true;
    }

    // Plugins may be fetched before Lampa has finished booting. Listen for the
    // documented ready event and also retry briefly for builds with late globals.
    var attempts = 0;
    function boot() {
        if (window[VERSION_FLAG]) return;
        attempts++;
        if (window.appready) {
            if (initialize()) return;
        } else if (window.Lampa && Lampa.Listener && !window.animelib_lampa_native_v3_waiting) {
            window.animelib_lampa_native_v3_waiting = true;
            Lampa.Listener.follow('app', function (event) {
                if (event.type === 'ready') initialize();
            });
        }
        if (attempts < 120) window.setTimeout(boot, 250);
    }
    boot();
})();

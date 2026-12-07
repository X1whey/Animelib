/* AnimeLib search integration for Lampa. Catalog and episode playback remain on AnimeLib. */
(function () {
    'use strict';
    if (window.animelib_lampa_ready) return;
    window.animelib_lampa_ready = true;

    var API = 'https://api.cdnlibs.org/api/anime';
    var SITE_ID = '5';
    var CATALOG = 'https://animelib.org/ru/catalog';
    var icon = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg>';

    function animeFrom(item) {
        if (!item || !item.slug_url) return null;
        var title = item.rus_name || item.name || item.eng_name || 'Аниме';
        var format = item.type && item.type.label ? item.type.label : '';
        var year = item.releaseDateString || (item.releaseDate || '').slice(0, 4);
        var cover = item.cover && (item.cover.thumbnail || item.cover.default);
        return {
            title: String(title),
            subtitle: [format, year].filter(Boolean).join(' · '),
            url: 'https://animelib.org/ru/anime/' + encodeURIComponent(String(item.slug_url)),
            cover: cover || ''
        };
    }

    function openAnimePage(url) {
        // AnimeLib's own page provides season/episode selection, voice tracks,
        // and its supported player. We don't extract or bypass protected streams.
        if (Lampa.Android && typeof Lampa.Android.openBrowser === 'function') {
            Lampa.Android.openBrowser(url);
            return;
        }
        var tab = window.open(url, '_blank');
        if (!tab && Lampa.Noty) Lampa.Noty.show('Откройте страницу AnimeLib: ' + url);
    }

    function showResults(data, query) {
        var rows = data && Array.isArray(data.data) ? data.data : [];
        var items = rows.map(animeFrom).filter(Boolean);
        if (!items.length) {
            Lampa.Noty.show('По запросу «' + query + '» AnimeLib ничего не нашёл.');
            return;
        }
        Lampa.Select.show({
            title: 'AnimeLib · ' + query,
            items: items.map(function (anime) {
                return {
                    title: anime.title,
                    subtitle: anime.subtitle,
                    thumbnail: anime.cover,
                    onSelect: function () { openAnimePage(anime.url); }
                };
            }),
            onSelect: function (anime) {
                if (anime && anime.onSelect) anime.onSelect();
            },
            onBack: function () { Lampa.Controller.toggle('content'); }
        });
    }

    function search(query) {
        query = String(query || '').trim();
        if (!query) return;
        Lampa.Loading.start();
        var network = new Lampa.Reguest();
        network.timeout(15000);
        var url = API + '?q=' + encodeURIComponent(query) + '&site_id%5B%5D=' + SITE_ID;
        network.silent(url, function (data) {
            Lampa.Loading.stop();
            showResults(data, query);
        }, function () {
            Lampa.Loading.stop();
            Lampa.Noty.show('Не удалось получить каталог AnimeLib. Проверьте соединение и попробуйте ещё раз.');
        }, false, {
            headers: { Accept: 'application/json', 'Site-Id': SITE_ID }
        });
    }

    function askSearch() {
        Lampa.Input.edit({ title: 'Поиск аниме на AnimeLib', value: '', free: true, nosave: true }, function (value) {
            if (value) search(value);
        });
    }

    function addFullButton() {
        Lampa.Listener.follow('full', function (event) {
            if (event.type !== 'complite' || !event.data || !event.data.movie || !event.object || !event.object.activity) return;
            var movie = event.data.movie;
            var title = movie.title || movie.original_title || '';
            if (!title) return;

            var buttons = event.object.activity.render();
            if (buttons.find('.view--animelib').length) return;
            var button = $('<div class="full-start__button selector view--animelib" data-subtitle="Поиск на AnimeLib"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg><span>Смотреть на AnimeLib</span></div>');
            button.on('hover:enter', function () { search(title); });
            var torrent = buttons.find('.view--torrent').last();
            if (torrent.length) torrent.after(button);
            else buttons.find('.full-start__buttons').append(button);
        });
    }

    function addMenu() {
        if (!window.Lampa || !Lampa.Menu || !Lampa.Menu.addButton || !Lampa.Component) return;
        Lampa.Menu.addButton(icon, 'AnimeLib', askSearch);
        addFullButton();
    }

    if (window.appready) addMenu();
    else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') addMenu();
        });
    }
})();

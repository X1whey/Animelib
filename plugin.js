/* AniMeLib catalogue plugin for Lampa. */
(function () {
    'use strict';
    if (window.animelib_lampa_loaded) return;
    window.animelib_lampa_loaded = true;

    var ROOT = 'https://animelib.org';
    var COMPONENT = 'animelib_plugin';

    function request(url, done, fail) {
        var network = new Lampa.Reguest();
        network.timeout(15000);
        network.silent(url, function (data) {
            done(typeof data === 'string' ? data : (data && data.responseText) || '');
        }, function (a, b) {
            if (fail) fail(b || a);
        });
    }

    function abs(url) {
        try { return new URL(url, ROOT).href; } catch (e) { return ROOT; }
    }

    function parseCards(source) {
        var doc = new DOMParser().parseFromString(source, 'text/html');
        var result = [], seen = {};
        Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (link) {
            var href = abs(link.getAttribute('href') || '');
            if (!/^https?:\/\/animelib\.org\/(?:anime|manga)\//i.test(href) || seen[href]) return;
            var img = link.querySelector('img');
            var title = (link.getAttribute('title') || (img && img.getAttribute('alt')) || link.textContent || '').trim().replace(/\s+/g, ' ');
            if (!title) return;
            seen[href] = true;
            result.push({ title: title, url: href, poster: img ? abs(img.getAttribute('data-src') || img.getAttribute('src') || '') : '' });
        });
        return result;
    }

    function Component(object) {
        var html = $('<div class="animelib-screen"><div class="animelib-list"></div></div>');
        var list = html.find('.animelib-list');
        var scroll = new Lampa.Scroll({ mask: true, over: true });
        var self = this;
        var currentTitle = 'AniMeLib';
        var loading = false;

        this.create = function () {
            html.empty().append(scroll.render());
            return html;
        };
        this.render = function () { return html; };
        this.start = function () {
            Lampa.Controller.add('content', {
                toggle: function () { Lampa.Controller.collectionSet(html.find('.selector')); Lampa.Controller.collectionFocus(false, html); },
                left: function () { Lampa.Controller.toggle('menu'); },
                back: function () { Lampa.Activity.backward(); }
            });
            Lampa.Controller.toggle('content');
            home();
        };
        this.pause = function () {};
        this.stop = function () {};
        this.destroy = function () { scroll.destroy && scroll.destroy(); html.remove(); };

        function clear() { scroll.clear(); scroll.reset(); }
        function row(title, subtitle, action, poster) {
            var item = $('<div class="animelib-row selector"><div class="animelib-poster"></div><div class="animelib-copy"><div class="animelib-title"></div><div class="animelib-subtitle"></div></div></div>');
            item.find('.animelib-title').text(title);
            item.find('.animelib-subtitle').text(subtitle || '');
            if (poster) item.find('.animelib-poster').css('background-image', 'url(' + JSON.stringify(poster).slice(1, -1) + ')');
            item.on('hover:enter', action);
            item.on('hover:focus', function () { scroll.update(item); });
            scroll.append(item);
            return item;
        }
        function home() {
            currentTitle = 'AniMeLib';
            clear();
            row('Популярное', 'Каталог AniMeLib', function () { catalog(ROOT + '/anime', 'Популярное'); });
            row('Поиск аниме', 'Найти по названию', function () {
                Lampa.Input.edit({ title: 'Поиск AniMeLib', value: '', free: true, nosave: true }, function (value) {
                    if (value) catalog(ROOT + '/search?keyword=' + encodeURIComponent(value), 'Поиск: ' + value);
                });
            });
            row('Открыть сайт AniMeLib', ROOT, function () { external(ROOT); });
            Lampa.Controller.collectionSet(html.find('.selector'));
            Lampa.Controller.collectionFocus(false, html);
        }
        function catalog(url, title) {
            if (loading) return;
            loading = true;
            currentTitle = title;
            clear();
            Lampa.Loading.start();
            request(url, function (source) {
                loading = false;
                Lampa.Loading.stop();
                var entries = parseCards(source);
                if (!entries.length) {
                    row('Каталог не загрузился', 'Проверьте доступность сайта или откройте его напрямую', function () { external(url); });
                    return;
                }
                entries.forEach(function (entry) {
                    row(entry.title, '', function () { detail(entry); }, entry.poster);
                });
                row('← Назад', 'К выбору раздела', home);
                Lampa.Controller.collectionSet(html.find('.selector'));
                Lampa.Controller.collectionFocus(false, html);
            }, function () {
                loading = false;
                Lampa.Loading.stop();
                row('Ошибка соединения', 'Откройте AniMeLib напрямую или попробуйте позже', function () { external(url); });
            });
        }
        function detail(entry) {
            clear();
            row(entry.title, 'Загрузка списка эпизодов…', function () {} , entry.poster);
            request(entry.url, function (source) {
                var doc = new DOMParser().parseFromString(source, 'text/html');
                var found = [], seen = {};
                Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
                    var href = abs(a.getAttribute('href') || '');
                    var label = (a.textContent || a.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
                    if (/episode|series|серия|эпизод|\d+\s*сер/i.test(label) && href.indexOf('animelib.org') >= 0 && !seen[href]) {
                        seen[href] = true;
                        found.push({ title: label || 'Эпизод', url: href });
                    }
                });
                clear();
                if (!found.length) row('Эпизоды не найдены', 'Можно открыть страницу AniMeLib в браузере', function () { external(entry.url); });
                else found.forEach(function (episode) { row(episode.title, 'Открыть эпизод', function () { episodePage(episode, entry.title); }); });
                row('Открыть страницу аниме', entry.title, function () { external(entry.url); });
                row('← Назад', currentTitle, function () { catalog(ROOT + '/anime', currentTitle); });
                Lampa.Controller.collectionSet(html.find('.selector'));
                Lampa.Controller.collectionFocus(false, html);
            }, function () {
                clear();
                row('Не удалось загрузить аниме', 'Попробуйте открыть страницу на AniMeLib', function () { external(entry.url); });
            });
        }
        function episodePage(episode, animeTitle) {
            Lampa.Loading.start();
            request(episode.url, function (source) {
                Lampa.Loading.stop();
                var doc = new DOMParser().parseFromString(source, 'text/html');
                var node = doc.querySelector('video source[src], video[src]');
                var media = node && node.getAttribute('src');
                if (!media) {
                    node = doc.querySelector('iframe[src]');
                    media = node && node.getAttribute('src');
                }
                media = media && abs(media);
                if (media && /\.(m3u8|mp4)(\?|$)/i.test(media) && Lampa.Player && Lampa.Player.play) {
                    Lampa.Player.play({ url: media, title: animeTitle + ' — ' + episode.title, autoplay: true });
                } else {
                    Lampa.Noty.show('Сайт не предоставил прямой видеофайл. Открываю страницу эпизода.');
                    external(episode.url);
                }
            }, function () {
                Lampa.Loading.stop();
                external(episode.url);
            });
        }
        function external(url) {
            if (Lampa.Platform && Lampa.Platform.openUrl) Lampa.Platform.openUrl(url);
            else if (window.AndroidJS && window.AndroidJS.openBrowser) window.AndroidJS.openBrowser(url);
            else Lampa.Noty.show('Откройте страницу AniMeLib в браузере: ' + url);
        }
    }

    function addMenu() {
        if (!window.Lampa || !Lampa.Component || !Lampa.Menu) return;
        if (Lampa.Component.add) Lampa.Component.add(COMPONENT, Component);
        if (!document.getElementById('animelib-plugin-style')) {
            $('<style id="animelib-plugin-style">.animelib-screen{padding:2em}.animelib-row{display:flex;align-items:center;min-height:5em;padding:1em;margin:.35em 0;background:rgba(255,255,255,.06);border-radius:.35em}.animelib-row.focus,.animelib-row.hover{background:rgba(255,255,255,.18)}.animelib-poster{width:3em;height:4em;flex:0 0 3em;margin-right:1em;background-size:cover;background-position:center;border-radius:.2em}.animelib-copy{min-width:0}.animelib-title{font-size:1.15em}.animelib-subtitle{opacity:.65;font-size:.85em;margin-top:.3em}</style>').appendTo('head');
        }
        Lampa.Menu.addButton('<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg>', 'AniMeLib', function () {
            Lampa.Activity.push({ url: '', title: 'AniMeLib', component: COMPONENT, page: 1 });
        });
    }

    if (window.appready) addMenu();
    else if (window.Lampa && Lampa.Listener) Lampa.Listener.follow('app', function (event) { if (event.type === 'ready') addMenu(); });
})();

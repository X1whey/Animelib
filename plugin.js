/*
 * AniMeLib for Lampa
 * Install this file as a Lampa plugin. This plugin reads the public AniMeLib
 * catalogue and lets the user open anime/episode pages. It does not use a
 * GitHub token or any private API.
 */
(function () {
    'use strict';

    var ROOT = 'https://animelib.org';
    var COMPONENT = 'animelib';
    var REQUEST = window.Lampa && Lampa.Reguest;

    function request(url, callback, error) {
        if (!REQUEST || !REQUEST.silent) {
            if (error) error(new Error('Lampa.Reguest is unavailable'));
            return;
        }
        REQUEST.silent(url, function (html) { callback(typeof html === 'string' ? html : ''); }, error || function () {});
    }

    function parse(html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        return doc;
    }

    function text(node, selector) {
        var el = node.querySelector(selector);
        return el ? el.textContent.trim().replace(/\s+/g, ' ') : '';
    }

    function abs(url) {
        try { return new URL(url, ROOT).href; } catch (e) { return ROOT; }
    }

    function cards(html) {
        var doc = parse(html);
        var found = [], seen = {};
        // Site markup has changed over time; select by anime-like links rather
        // than relying on a single generated class name.
        Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
            var href = abs(a.getAttribute('href') || '');
            if (!/^https?:\/\/animelib\.org\/(?:anime|manga)\//i.test(href) || seen[href]) return;
            var title = (a.getAttribute('title') || text(a, 'h3, h2, .name, .title') || a.textContent || '').trim().replace(/\s+/g, '');
            var image = a.querySelector('img');
            var poster = image ? (image.getAttribute('data-src') || image.getAttribute('src') || '') : '';
            if (!title && image) title = image.getAttribute('alt') || '';
            if (!title) return;
            seen[href] = true;
            found.push({ title: title, url: href, poster: abs(poster), description: '' });
        });
        return found;
    }

    function openItem(item, back) {
        request(item.url, function (html) {
            var doc = parse(html);
            var description = text(doc, '.description, .description__text, [itemprop="description"]');
            var title = text(doc, 'h1') || item.title;
            var episodes = [];
            Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
                var href = abs(a.getAttribute('href') || '');
                var label = (a.textContent || a.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
                if (/episode|series|серия|эпизод|\d+\s*сер/i.test(label) && href.indexOf('animelib.org') >= 0 && !episodes.some(function (x) { return x.url === href; })) {
                    episodes.push({ title: label || 'Эпизод', url: href });
                }
            });
            var sources = [];
            Array.prototype.forEach.call(doc.querySelectorAll('video source, video[src], iframe[src]'), function (el) {
                var src = el.getAttribute('src');
                if (src) sources.push(abs(src));
            });
            var body = '<div class="animelib-detail"><h2>' + escapeHtml(title) + '</h2>' +
                (description ? '<p>' + escapeHtml(description) + '</p>' : '') +
                '<p>Откройте эпизод для проверки доступных источников.</p></div>';
            var items = episodes.map(function (ep) {
                return { title: ep.title, url: ep.url, selectable: true, onSelect: function () { playEpisode(ep.url, ep.title, back); } };
            });
            if (!items.length) items.push({ title: 'Открыть страницу AniMeLib', url: item.url, selectable: true, onSelect: function () { playEpisode(item.url, title, back); } });
            Lampa.Modal.open({ title: title, html: body, items: items, onBack: back });
        }, function () { Lampa.Noty.show('Не удалось загрузить страницу AniMeLib'); });
    }

    function playEpisode(url, title, back) {
        request(url, function (html) {
            var doc = parse(html), src = '';
            var video = doc.querySelector('video source[src], video[src]');
            if (video) src = video.getAttribute('src');
            if (!src) {
                var frame = doc.querySelector('iframe[src]');
                if (frame) src = frame.getAttribute('src');
            }
            if (src && /^https?:/i.test(src)) {
                // Native file sources can be played by Lampa. Third-party embeds
                // are opened as a web page instead of being misidentified as video.
                if (/\.(m3u8|mp4)(\?|$)/i.test(src) && Lampa.Player && Lampa.Player.play) {
                    Lampa.Player.play({ url: abs(src), title: title, autoplay: true });
                } else openExternal(abs(src));
            } else openExternal(url);
        }, function () { openExternal(url); });
    }

    function openExternal(url) {
        if (Lampa.Platform && Lampa.Platform.openUrl) Lampa.Platform.openUrl(url);
        else if (Lampa.Noty) Lampa.Noty.show('Источник открывается на AniMeLib: ' + url);
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
    }

    function showCatalog(url, title, searchValue) {
        Lampa.Loading.start();
        request(url, function (html) {
            Lampa.Loading.stop();
            var list = cards(html);
            if (!list.length) {
                Lampa.Noty.show('AniMeLib не вернул каталог. Возможно, сайт изменил разметку или ограничил запросы.');
                return;
            }
            Lampa.Select.show({ title: title, items: list.map(function (item) {
                return { title: item.title, img: item.poster, url: item.url, selectable: true, onSelect: function () { openItem(item, function () { showCatalog(url, title, searchValue); }); } };
            }), onBack: function () { Lampa.Controller.toggle('content'); } });
        }, function () { Lampa.Loading.stop(); Lampa.Noty.show('Ошибка соединения с AniMeLib'); });
    }

    function component(object) {
        var comp = new Lampa.InteractionController(object);
        comp.create = function () {
            var self = this;
            this.activity.loader(true);
            this.activity.render().find('.activity__body').append('<div class="animelib-home"><div class="menu__item selector" data-action="popular"><span>Популярное</span></div><div class="menu__item selector" data-action="ongoing"><span>Онгоинги</span></div><div class="menu__item selector" data-action="search"><span>Поиск аниме</span></div></div>');
            this.activity.render().find('[data-action]').on('hover:enter', function () {
                var action = this.getAttribute('data-action');
                if (action === 'popular') showCatalog(ROOT + '/anime', 'Аниме');
                else if (action === 'ongoing') showCatalog(ROOT + '/anime?sort=updated_at', 'Обновления');
                else if (action === 'search') {
                    Lampa.Input.edit('', function (value) {
                        if (value) showCatalog(ROOT + '/search?keyword=' + encodeURIComponent(value), 'Поиск: ' + value, value);
                    }, 'Название аниме');
                }
            });
            this.activity.loader(false);
            Lampa.Controller.add('content', { toggle: function () { Lampa.Controller.collectionSet(self.activity.render().find('.selector'), self.activity.render()); }, update: function () {} });
            Lampa.Controller.toggle('content');
        };
        comp.start = function () { this.create(); };
        comp.pause = function () {};
        comp.stop = function () {};
        comp.render = function () { return this.activity.render(); };
        return comp;
    }

    var started = false;
    function start() {
        if (started || !window.Lampa || !Lampa.Component || !Lampa.Component.add) return;
        started = true;
        Lampa.Component.add(COMPONENT, component);
        if (Lampa.Menu && Lampa.Menu.add) {
            Lampa.Menu.add({ title: 'AniMeLib', component: COMPONENT, search: false, number: 100 });
        }
    }

    if (window.appready) start();
    else if (window.Lampa && Lampa.Listener) Lampa.Listener.follow('app', function (event) {
        if (event.type === 'ready') start();
    });
    else document.addEventListener('DOMContentLoaded', start);
})();

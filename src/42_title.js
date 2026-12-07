/**
 * Страница тайтла: информация, описание, список серий, запуск воспроизведения.
 *
 * Параметры activity: {slug}
 */
AL.screens = AL.screens || {};

AL.screens.title = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250 });
    var html = $('<div class="animelib-wrap"></div>');
    var body = $('<div></div>');
    var inited = false;
    var model = null;
    var episodes = [];

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Рендер                                                             */
    /* ------------------------------------------------------------------ */

    function playFrom(index) {
        if (!model || !episodes.length) return;

        AL.player.play({
            anime: model,
            episodes: episodes,
            index: index
        });
    }

    function renderHero() {
        var hero = $('<div class="animelib-hero"></div>');

        var bgSrc = model.background || model.poster;
        if (bgSrc) {
            hero.append($('<img class="animelib-hero__bg" alt="">').attr('src', bgSrc));
        }

        var poster = $('<div class="animelib-hero__poster"></div>');
        if (model.poster) {
            poster.append($('<img alt="">').attr('src', model.poster));
        }
        hero.append(poster);

        var wrap = $('<div class="animelib-hero__body"></div>');
        wrap.append($('<div class="animelib-hero__title"></div>').text(model.title || model.original || ''));

        if (model.original && model.original !== model.title) {
            wrap.append($('<div class="animelib-hero__original"></div>').text(model.original));
        }

        var meta = $('<div class="animelib-hero__meta"></div>');

        if (model.rating > 0) {
            meta.append(
                $('<div class="animelib-chip animelib-chip--vote"></div>').text(model.rating.toFixed(1))
            );
        }
        if (model.type) meta.append($('<div class="animelib-chip"></div>').text(model.type));
        if (model.status) meta.append($('<div class="animelib-chip"></div>').text(model.status));
        if (model.year) meta.append($('<div class="animelib-chip"></div>').text(model.year));
        if (model.release && !model.year) meta.append($('<div class="animelib-chip"></div>').text(model.release));
        if (model.episodesCount) {
            meta.append(
                $('<div class="animelib-chip"></div>').text(
                    Lampa.Lang.translate('animelib_episodes') + ': ' + model.episodesCount
                )
            );
        }
        if (model.age) meta.append($('<div class="animelib-chip animelib-chip--age"></div>').text(model.age));

        wrap.append(meta);

        if (model.genres.length) {
            wrap.append($('<div class="animelib-hero__genres"></div>').text(model.genres.join(', ')));
        }

        if (model.summary) {
            wrap.append($('<div class="animelib-hero__text"></div>').text(model.summary));
        }

        var buttons = $('<div class="animelib-hero__buttons"></div>');
        var watch = $(
            '<div class="animelib-btn selector">' +
            '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>' +
            '<span>' + Lampa.Lang.translate('animelib_watch_first') + '</span>' +
            '</div>'
        );

        watch.on('hover:enter', function () {
            playFrom(0);
        });

        buttons.append(watch);
        wrap.append(buttons);

        hero.append(wrap);
        return hero;
    }

    function episodeLine(ep, index) {
        var multiSeason = episodes.some(function (e) { return String(e.season) !== String(ep.season); });
        var label = Lampa.Lang.translate('animelib_series') + ' ' + ep.number;

        if (multiSeason) {
            label = Lampa.Lang.translate('animelib_season') + ' ' + ep.season + ' · ' + label;
        }

        var el = $('<div class="animelib-episode selector"></div>');
        el.append($('<div class="animelib-episode__name"></div>').text(label));

        if (ep.name) {
            el.append($('<div class="animelib-episode__sub"></div>').text(ep.name));
        }

        el.on('hover:enter', function () {
            playFrom(index);
        });

        return el;
    }

    function renderEpisodes() {
        body.append(ui.section(Lampa.Lang.translate('animelib_episodes')));

        if (!episodes.length) {
            body.append(ui.hint(Lampa.Lang.translate('animelib_no_episodes')));
            return;
        }

        if (!AL.auth.isLoggedIn()) {
            body.append(ui.hint(Lampa.Lang.translate('animelib_token_required')));
        }

        episodes.forEach(function (ep, index) {
            body.append(episodeLine(ep, index));
        });
    }

    function render() {
        scroll.clear();
        scroll.append(renderHero());
        scroll.append(body);
        scroll.reset();
    }

    /* ------------------------------------------------------------------ */
    /* Загрузка                                                           */
    /* ------------------------------------------------------------------ */

    function load() {
        if (self.activity && self.activity.loader) self.activity.loader(true);

        var reqTitle = AL.api.title(object.slug);
        var reqEpisodes = AL.api.episodes(object.slug);

        Promise.all([reqTitle, reqEpisodes]).then(function (results) {
            if (!inited) return;

            model = AL.mappers.title(results[0]);
            episodes = (results[1] || []).map(AL.mappers.episode);

            if (self.activity && self.activity.loader) self.activity.loader(false);

            if (!model) {
                if (self.activity && self.activity.empty) self.activity.empty();
                return;
            }

            render();

            if (self.activity && self.activity.toggle) self.activity.toggle();
        }).catch(function (err) {
            if (!inited) return;

            if (self.activity && self.activity.loader) self.activity.loader(false);
            ui.httpError(err);

            if (self.activity && self.activity.empty) self.activity.empty();
        });
    }

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;
        load();
        return this.render();
    };

    this.start = function () {
        Lampa.Controller.add('content', {
            toggle: function () {
                Lampa.Controller.collectionSet(scroll.render());
                Lampa.Controller.collectionFocus(false, scroll.render());
            },
            left: function () {
                if (Lampa.Navigator.canmove('left')) Lampa.Navigator.move('left');
                else Lampa.Controller.toggle('menu');
            },
            right: function () {
                Lampa.Navigator.move('right');
            },
            up: function () {
                if (Lampa.Navigator.canmove('up')) Lampa.Navigator.move('up');
                else Lampa.Controller.toggle('head');
            },
            down: function () {
                Lampa.Navigator.move('down');
            },
            back: function () {
                Lampa.Activity.backward();
            }
        });

        Lampa.Controller.toggle('content');
    };

    this.stop = function () {};

    this.destroy = function () {
        inited = false;
        scroll.destroy();
        html.remove();
    };

    this.render = function () {
        return html;
    };

    this.empty = function () {
        if (self.activity && self.activity.loader) self.activity.loader(false);
        if (self.activity && self.activity.empty) self.activity.empty();
    };
};

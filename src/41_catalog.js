/**
 * Каталог: поиск, фильтры (тип/статус/сортировка), пагинация.
 *
 * Параметры activity: {q, sort, type, status}
 */
AL.screens = AL.screens || {};

AL.screens.catalog = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250, end_ratio: 1.5 });
    var html = $('<div class="animelib-wrap"></div>');
    var grid = $('<div class="animelib-grid"></div>');
    var head = $('<div></div>');
    var inited = false;
    var loading = false;
    var hasNext = false;
    var currentPage = 1;
    var typesList = null;

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Фильтры                                                            */
    /* ------------------------------------------------------------------ */

    function sortLabel() {
        var found = AL.cfg.sorts.filter(function (s) { return s.id === (object.sort || 'rating'); })[0];
        return found ? found.label : AL.cfg.sorts[0].label;
    }

    function typeLabel() {
        if (!object.type) return Lampa.Lang.translate('animelib_all');

        if (typesList) {
            var found = typesList.filter(function (t) { return String(t.id) === String(object.type); })[0];
            if (found) return found.label || String(object.type);
        }

        return String(object.type);
    }

    function statusLabel() {
        if (!object.status) return Lampa.Lang.translate('animelib_all');
        var found = AL.cfg.statuses.filter(function (s) { return String(s.id) === String(object.status); })[0];
        return found ? found.label : String(object.status);
    }

    function applyFilters(patch) {
        Object.keys(patch).forEach(function (key) {
            object[key] = patch[key];
        });

        Lampa.Activity.replace({
            q: object.q,
            sort: object.sort,
            type: object.type,
            status: object.status,
            title: object.q
                ? Lampa.Lang.translate('animelib_search') + ': ' + object.q
                : Lampa.Lang.translate('animelib_catalog')
        });

        renderHead();
        load(true);
    }

    function chooseSort() {
        var items = AL.cfg.sorts.map(function (s) {
            return { title: s.label, id: s.id };
        });

        ui.select(Lampa.Lang.translate('animelib_sort'), items, function (item) {
            applyFilters({ sort: item.id });
        });
    }

    function chooseType() {
        var build = function (types) {
            var items = [{ title: Lampa.Lang.translate('animelib_all'), id: '' }].concat(
                types.map(function (t) {
                    return { title: t.label || String(t.id), id: t.id };
                })
            );

            ui.select(Lampa.Lang.translate('animelib_type'), items, function (item) {
                applyFilters({ type: item.id });
            });
        };

        if (typesList) build(typesList);
        else {
            AL.api.types().then(function (types) {
                typesList = types;
                renderHead();
                build(types);
            }).catch(function (err) {
                ui.httpError(err);
            });
        }
    }

    function chooseStatus() {
        var items = [{ title: Lampa.Lang.translate('animelib_all'), id: '' }].concat(
            AL.cfg.statuses.map(function (s) {
                return { title: s.label, id: s.id };
            })
        );

        ui.select(Lampa.Lang.translate('animelib_status'), items, function (item) {
            applyFilters({ status: item.id });
        });
    }

    function chooseSearch() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_search'),
            value: object.q || '',
            free: true
        }, function (value) {
            applyFilters({ q: String(value || '').trim() });
        });
    }

    function resetFilters() {
        applyFilters({ q: '', type: '', status: '', sort: 'rating' });
    }

    function renderHead() {
        head.empty();

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_search'),
            value: object.q || '…',
            onEnter: chooseSearch
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_sort'),
            value: sortLabel(),
            onEnter: chooseSort
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_type'),
            value: typeLabel(),
            onEnter: chooseType
        }));

        head.append(ui.line({
            title: Lampa.Lang.translate('animelib_status'),
            value: statusLabel(),
            onEnter: chooseStatus
        }));

        if (object.q || object.type || object.status || (object.sort && object.sort !== 'rating')) {
            head.append(ui.line({
                title: Lampa.Lang.translate('animelib_reset'),
                muted: true,
                onEnter: resetFilters
            }));
        }
    }

    /* ------------------------------------------------------------------ */
    /* Данные                                                             */
    /* ------------------------------------------------------------------ */

    function openTitle(m) {
        Lampa.Activity.push({
            url: '',
            title: m.title,
            component: 'animelib_title',
            slug: m.slug,
            page: 1
        });
    }

    function showMore(show) {
        moreLine.toggle(Boolean(show));
    }

    function load(reset) {
        if (!inited || loading) return;

        if (reset) {
            currentPage = 1;
            grid.empty();
            showMore(false);
        }

        loading = true;
        if (self.activity && self.activity.loader) self.activity.loader(true);

        AL.api.animeList({
            q: object.q,
            page: currentPage,
            sort: object.sort || 'rating',
            type: object.type,
            status: object.status
        }).then(function (result) {
            if (!inited) return;

            loading = false;
            if (self.activity && self.activity.loader) self.activity.loader(false);

            var items = result.items.map(AL.mappers.title).filter(Boolean);

            if (!items.length && reset && currentPage === 1) {
                if (self.activity && self.activity.empty) self.activity.empty();
                return;
            }

            ui.appendCards(grid, items, openTitle);

            hasNext = result.has_next;
            showMore(hasNext);

            if (self.activity && self.activity.toggle) self.activity.toggle();
        }).catch(function (err) {
            if (!inited) return;

            loading = false;
            if (self.activity && self.activity.loader) self.activity.loader(false);
            ui.httpError(err);
        });
    }

    function loadNext() {
        if (!hasNext || loading) return;
        currentPage++;
        load(false);
    }

    var moreLine = ui.line({
        title: Lampa.Lang.translate('animelib_more'),
        value: '↓',
        onEnter: loadNext
    });

    moreLine.hide();

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;

        renderHead();
        scroll.append(head);
        scroll.append(grid);
        scroll.append(moreLine);

        scroll.onEnd = loadNext;

        load(true);

        /* Справочник типов — чтобы показывать названия, а не числовые id */
        AL.api.types().then(function (types) {
            if (!inited) return;
            typesList = types;
            renderHead();
        }).catch(function () {});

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

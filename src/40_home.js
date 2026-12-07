/**
 * Главный экран плагина: аккаунт, поиск, популярное, новое.
 */
AL.screens = AL.screens || {};

AL.screens.home = function (object) {
    object = object || {};

    var ui = AL.ui;
    var self = this;

    var scroll = new Lampa.Scroll({ mask: true, over: true, step: 250 });
    var html = $('<div class="animelib-wrap"></div>');
    var inited = false;

    html.append(scroll.render());

    /* ------------------------------------------------------------------ */
    /* Аккаунт                                                            */
    /* ------------------------------------------------------------------ */

    function openTokenDialog() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_token_ask'),
            value: '',
            password: true,
            free: true
        }, function (value) {
            value = String(value || '').trim();
            if (!value) return;

            AL.auth.login(value).then(function (me) {
                ui.noty(
                    Lampa.Lang.translate('animelib_token_saved').replace('%s', me.username || me.id || ''),
                    'success'
                );
                reload();
            }).catch(function (err) {
                ui.httpError(err);
            });
        });
    }

    function tokenActions() {
        ui.select(Lampa.Lang.translate('animelib_token_actions'), [
            { title: Lampa.Lang.translate('animelib_token_change'), id: 'change' },
            { title: Lampa.Lang.translate('animelib_token_remove'), id: 'remove' }
        ], function (item) {
            if (item.id === 'change') {
                openTokenDialog();
            } else {
                AL.auth.clear();
                AL.api.clearCache();
                ui.noty(Lampa.Lang.translate('animelib_token_removed'));
                reload();
            }
        });
    }

    function renderAccount() {
        if (AL.auth.isLoggedIn()) {
            var name = AL.auth.userName();
            return ui.line({
                title: Lampa.Lang.translate('animelib_logged').replace('%s', name || '…'),
                value: '⚙',
                onEnter: tokenActions
            });
        }

        return ui.line({
            title: Lampa.Lang.translate('animelib_not_logged'),
            value: '+',
            onEnter: openTokenDialog
        });
    }

    /* ------------------------------------------------------------------ */
    /* Навигация                                                          */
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

    function openCatalog(params) {
        Lampa.Activity.push(Object.assign({
            url: '',
            title: Lampa.Lang.translate('animelib_catalog'),
            component: 'animelib_catalog',
            page: 1
        }, params || {}));
    }

    function openSearch() {
        Lampa.Input.edit({
            title: Lampa.Lang.translate('animelib_search'),
            value: '',
            free: true
        }, function (value) {
            value = String(value || '').trim();
            if (!value) return;

            openCatalog({ q: value, title: Lampa.Lang.translate('animelib_search') + ': ' + value });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Загрузка                                                           */
    /* ------------------------------------------------------------------ */

    function renderSections(popular, recent) {
        scroll.clear();

        scroll.append(renderAccount());

        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_search'),
            value: '⌕',
            onEnter: openSearch
        }));

        scroll.append(ui.section(Lampa.Lang.translate('animelib_popular')));
        ui.appendCards(scroll.render(), popular, openTitle);
        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_all_popular'),
            value: '→',
            onEnter: function () { openCatalog({ sort: 'rating', title: Lampa.Lang.translate('animelib_popular') }); }
        }));

        scroll.append(ui.section(Lampa.Lang.translate('animelib_recent')));
        ui.appendCards(scroll.render(), recent, openTitle);
        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_all_recent'),
            value: '→',
            onEnter: function () { openCatalog({ sort: 'updated_at', title: Lampa.Lang.translate('animelib_recent') }); }
        }));

        scroll.append(ui.line({
            title: Lampa.Lang.translate('animelib_catalog'),
            value: '→',
            onEnter: function () { openCatalog({}); }
        }));

        scroll.append(ui.hint(Lampa.Lang.translate('animelib_token_hint')));
    }

    function reload() {
        if (!inited) return;

        if (self.activity && self.activity.loader) self.activity.loader(true);

        var reqPopular = AL.api.popular({ limit: 20 }).catch(function (err) {
            ui.httpError(err);
            return { items: [] };
        });

        var reqRecent = AL.api.recent({ limit: 20 }).catch(function (err) {
            ui.httpError(err);
            return { items: [] };
        });

        Promise.all([reqPopular, reqRecent]).then(function (results) {
            if (!inited) return;

            if (self.activity && self.activity.loader) self.activity.loader(false);

            var popular = results[0].items.map(AL.mappers.title).filter(Boolean);
            var recent = results[1].items.map(AL.mappers.title).filter(Boolean);

            renderSections(popular, recent);
            scroll.reset();

            if (self.activity && self.activity.toggle) self.activity.toggle();
        });
    }

    /* ------------------------------------------------------------------ */
    /* Жизненный цикл                                                     */
    /* ------------------------------------------------------------------ */

    this.create = function () {
        inited = true;
        reload();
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

'use strict';

/**
 * Минимальный мок окружения Lampa для загрузки и тестирования плагина в Node.
 * Покрывает только те API, которые использует плагин, и записывает вызовы
 * для последующих проверок.
 */

function createJqStub() {
    const handlers = {};
    const obj = {
        length: 0,
        _handlers: handlers,
        find: () => obj,
        filter: () => obj,
        text: () => obj,
        html: () => obj,
        attr: () => obj,
        removeAttr: () => obj,
        on: (ev, fn) => {
            (handlers[ev] = handlers[ev] || []).push(fn);
            return obj;
        },
        off: () => obj,
        one: () => obj,
        append: () => obj,
        prepend: () => obj,
        after: () => obj,
        before: () => obj,
        addClass: () => obj,
        removeClass: () => obj,
        toggleClass: () => obj,
        toggle: () => obj,
        hide: () => obj,
        show: () => obj,
        empty: () => obj,
        remove: () => obj,
        detach: () => obj,
        eq: () => obj,
        get: () => null,
        val: () => '',
        data: () => undefined,
        css: () => obj
    };
    return obj;
}

function createLampaMock(calls) {
    const record = (name) => (...args) => {
        calls.push({ name, args });
        return undefined;
    };

    const listenerStore = {};

    const Lampa = {
        Lang: {
            add: record('lang.add'),
            translate: (key) => ({
                animelib_series: 'Серия',
                animelib_episodes: 'Серии',
                animelib_season: 'Сезон',
                animelib_button: 'Смотреть через AnimeLib',
                animelib_pick_title: 'Выберите тайтл',
                animelib_pick_episode: 'Выберите серию',
                animelib_voice: 'Выбор озвучки',
                animelib_not_found: 'Не найдено в AnimeLib: %s',
                animelib_token_saved: 'Токен сохранён. Пользователь: %s',
                animelib_token_removed: 'Токен удалён'
            }[key] || key)
        },
        Template: {
            add: record('template.add'),
            get: (name) => {
                calls.push({ name: 'template.get', args: [name] });
                return createJqStub();
            }
        },
        Component: {
            add: (name, ctor) => {
                calls.push({ name: 'component.add', args: [name, ctor] });
            },
            get: () => null
        },
        SettingsApi: {
            addComponent: record('settings.component'),
            addParam: (param) => {
                calls.push({ name: 'settings.param', args: [param] });
            },
            removeComponent: record('settings.remove')
        },
        Manifest: { plugins: null },
        Activity: {
            push: record('activity.push'),
            replace: record('activity.replace'),
            backward: record('activity.backward'),
            active: () => null
        },
        Controller: {
            add: record('controller.add'),
            toggle: record('controller.toggle'),
            collectionSet: record('controller.collectionSet'),
            collectionFocus: record('controller.collectionFocus'),
            enabled: () => ({ name: 'content' }),
            back: record('controller.back')
        },
        Navigator: {
            canmove: () => false,
            move: record('navigator.move')
        },
        Scroll: function ScrollMock() {
            const el = createJqStub();
            this.append = record('scroll.append');
            this.clear = record('scroll.clear');
            this.reset = record('scroll.reset');
            this.minus = record('scroll.minus');
            this.update = record('scroll.update');
            this.destroy = record('scroll.destroy');
            this.render = () => el;
            this.body = () => el;
            this.onEnd = null;
        },
        Select: {
            show: record('select.show'),
            close: record('select.close')
        },
        Modal: {
            open: record('modal.open'),
            close: record('modal.close'),
            title: record('modal.title')
        },
        Noty: {
            show: (text, opts) => {
                calls.push({ name: 'noty', args: [text, opts] });
            }
        },
        Empty: function EmptyMock(params) {
            calls.push({ name: 'empty', args: [params] });
            this.start = () => {};
            this.render = () => createJqStub();
        },
        Input: {
            edit: record('input.edit')
        },
        Iframe: {
            show: record('iframe.show')
        },
        Player: {
            play: record('player.play'),
            listener: {
                follow: (type, fn) => {
                    (listenerStore['player:' + type] = listenerStore['player:' + type] || []).push(fn);
                },
                remove: (type, fn) => {
                    const list = listenerStore['player:' + type] || [];
                    const idx = list.indexOf(fn);
                    if (idx >= 0) list.splice(idx, 1);
                },
                send: (type, data) => {
                    (listenerStore['player:' + type] || []).slice().forEach((fn) => fn(data));
                },
                _store: listenerStore
            }
        },
        PlayerVideo: {
            video: null,
            listener: {
                follow: (type, fn) => {
                    (listenerStore['video:' + type] = listenerStore['video:' + type] || []).push(fn);
                },
                remove: (type, fn) => {
                    const list = listenerStore['video:' + type] || [];
                    const idx = list.indexOf(fn);
                    if (idx >= 0) list.splice(idx, 1);
                },
                send: (type, data) => {
                    (listenerStore['video:' + type] || []).slice().forEach((fn) => fn(data));
                },
                _store: listenerStore
            }
        },
        PlayerPanel: {
            setTracks: record('player.setTracks'),
            setSubs: record('player.setSubs')
        },
        Storage: (() => {
            const data = {};
            return {
                get: (key, def) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : def),
                set: (key, value) => {
                    data[key] = value;
                },
                field: (key) => data[key],
                add: record('storage.add'),
                remove: record('storage.remove'),
                cache: (key, size, def) => def || {},
                listener: { follow: record('storage.listener'), remove: record('storage.unlisten') },
                _data: data
            };
        })(),
        Listener: {
            follow: (type, fn) => {
                (listenerStore['app:' + type] = listenerStore['app:' + type] || []).push(fn);
                calls.push({ name: 'listener.follow', args: [type, fn] });
            },
            remove: (type, fn) => {
                const list = listenerStore['app:' + type] || [];
                const idx = list.indexOf(fn);
                if (idx >= 0) list.splice(idx, 1);
            },
            send: (type, data) => {
                (listenerStore['app:' + type] || []).slice().forEach((fn) => fn(data));
            },
            _store: listenerStore
        },
        Bell: { push: record('bell.push') },
        Loading: {
            show: record('loading.show'),
            hide: record('loading.hide')
        }
    };

    return Lampa;
}

module.exports = { createLampaMock, createJqStub };

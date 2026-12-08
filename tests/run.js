'use strict';

/**
 * Тесты плагина AnimeLib для Lampa (без внешних зависимостей).
 *
 * Запуск: node tests/run.js
 *
 * Покрытие:
 *   1. Сборка: синтаксис, маркеры, защита от двойной загрузки.
 *   2. HTTP-слой: URL, заголовки (Site-Id/Referer/Authorization), ошибки.
 *   3. Мапперы: описание, карточки, плееры, качество, видео-серверы.
 *   4. API: построение запросов каталога/эпизодов.
 *   5. Авторизация: проверка/сохранение/очистка токена, refresh.
 *   6. Плеер: полный путь «эпизод → озвучка → качество → Lampa.Player»,
 *      метка просмотра, пропуск опенинга, автоследующая серия.
 *   7. Инициализация: регистрация компонентов, настроек, меню, манифеста.
 */

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const { createLampaMock, createJqStub } = require('./lampa-mock');

let passed = 0;
let failed = 0;
const failures = [];

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log('  ok  ' + name);
    } catch (err) {
        failed++;
        failures.push({ name, err });
        console.error('FAIL  ' + name);
        console.error('      ' + (err && err.message ? err.message.split('\n')[0] : err));
    }
}

function section(title) {
    console.log('\n== ' + title + ' ==');
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ------------------------------------------------------------------ */
/* 1. Окружение и загрузка плагина                                    */
/* ------------------------------------------------------------------ */

global.window = { appready: false };

let appReadyCallback = null;

global.Lampa = {
    Listener: {
        follow: (type, fn) => {
            if (type === 'app') appReadyCallback = fn;
        }
    }
};

global.$ = () => createJqStub();

const calls = [];
const AL = require(path.join(ROOT, 'animelib.js'));

/* Полный мок Lampa */
global.Lampa = createLampaMock(calls);

/* Фейковый fetch */
const fetchLog = [];
let fetchRouter = () => null;
const realFetch = global.fetch;

function installFakeFetch() {
    global.fetch = function (url, opts) {
        fetchLog.push({ url: String(url), opts: opts || {} });
        const route = fetchRouter(String(url), opts || {});

        if (!route) {
            return Promise.reject(new TypeError('Failed to fetch'));
        }

        return Promise.resolve({
            ok: route.status >= 200 && route.status < 300,
            status: route.status,
            headers: { get: () => null },
            text: () => Promise.resolve(typeof route.body === 'string' ? route.body : JSON.stringify(route.body || {}))
        });
    };
}

installFakeFetch();

/* ------------------------------------------------------------------ */
/* Тесты                                                               */
/* ------------------------------------------------------------------ */

async function main() {

    /* --- Сборка ----------------------------------------------------- */
    section('Сборка');

    await test('animelib.js проходит node --check', () => {
        execSync('node --check ' + JSON.stringify(path.join(ROOT, 'animelib.js')), { stdio: 'pipe' });
    });

    await test('в сборке нет незаполненных маркеров', () => {
        const bundle = fs.readFileSync(path.join(ROOT, 'animelib.js'), 'utf8');
        assert.ok(bundle.indexOf('__VERSION__') === -1, 'остался __VERSION__');
        assert.ok(bundle.indexOf('__CSS__') === -1, 'остался __CSS__');
    });

    await test('есть защита от двойной загрузки', () => {
        const bundle = fs.readFileSync(path.join(ROOT, 'animelib.js'), 'utf8');
        assert.ok(bundle.indexOf('animelib_plugin_ready') !== -1, 'нет флага animelib_plugin_ready');
    });

    await test('плагин не содержит вшитых секретов', () => {
        const bundle = fs.readFileSync(path.join(ROOT, 'animelib.js'), 'utf8');
        assert.ok(!/eyJ[A-Za-z0-9_-]{10,}/.test(bundle), 'похоже на JWT');
        assert.ok(bundle.indexOf('refresh_token":') === -1, 'внедрён refresh_token');
    });

    await test('исходники склеиваются в один внешний IIFE', () => {
        const bundle = fs.readFileSync(path.join(ROOT, 'animelib.js'), 'utf8');
        assert.ok(bundle.indexOf('var win = typeof window') < bundle.indexOf('AL.cfg'), 'нет внешней обёртки');
        assert.ok(bundle.trim().endsWith('})();'), 'IIFE не закрыт');
        assert.strictEqual((bundle.match(/module\.exports = AL/g) || []).length, 1, 'экспорт должен быть ровно один');
    });

    /* --- Инициализация ---------------------------------------------- */
    section('Инициализация (Lampa-интеграция)');

    await test('плагин подписывается на app:ready', () => {
        assert.strictEqual(typeof appReadyCallback, 'function', 'нет подписки на app:ready');
    });

    await test('init(): нет своих экранов, пунктов меню и контекстного меню', () => {
        appReadyCallback({ type: 'ready' });

        const components = calls.filter((c) => c.name === 'component.add');
        assert.strictEqual(components.length, 0, 'плагин не должен регистрировать компоненты-экраны');

        const pushes = calls.filter((c) => c.name === 'activity.push');
        assert.strictEqual(pushes.length, 0, 'плагин не должен открывать свои экраны');

        assert.strictEqual(global.Lampa.Manifest.plugins, null,
            'Manifest.plugins не должен использоваться (кнопка в карточке вместо меню)');

        const menuAdds = calls.filter((c) => c.name === 'menu.add' || c.name === 'menu.item');
        assert.strictEqual(menuAdds.length, 0, 'плагин не должен добавлять пункты бокового меню');
    });

    await test('init() подписывается на события полной карточки (full)', () => {
        const fullFollow = calls.find((c) => c.name === 'listener.follow' && c.args[0] === 'full');
        assert.ok(fullFollow, 'нет подписки Lampa.Listener.follow("full")');
        assert.strictEqual(typeof fullFollow.args[1], 'function');
    });

    await test('init() регистрирует только настройки токена', () => {
        const components = calls.filter((c) => c.name === 'settings.component');
        assert.strictEqual(components.length, 1, 'settings.addComponent не вызван');

        const params = calls.filter((c) => c.name === 'settings.param').map((c) => c.args[0]);
        const paramNames = params.map((p) => p.param.name);

        assert.deepStrictEqual(paramNames.sort(), ['animelib_token', 'animelib_token_delete'],
            'настройки должны быть только про токен: ' + paramNames.join(', '));

        const token = params.find((p) => p.param.name === 'animelib_token');
        assert.strictEqual(token.param.type, 'input');
        assert.strictEqual(typeof token.onChange, 'function', 'у токена нет проверки в onChange');
    });

    await test('init() добавляет пункты локализации ru/en', () => {
        const langAdd = calls.find((c) => c.name === 'lang.add');
        assert.ok(langAdd, 'Lang.add не вызван');

        const dict = langAdd.args[0];
        assert.ok(dict.animelib_button, 'нет ключа animelib_button');
        assert.ok(dict.animelib_button.ru === 'Смотреть через AnimeLib', 'нет ru-текста кнопки');
        assert.ok(dict.animelib_button.en, 'нет en-перевода кнопки');
        assert.ok(dict.animelib_token_ask && dict.animelib_token_ask.ru, 'нет подсказки токена');
    });

    await test('init() регистрирует CSS-шаблон', () => {
        const css = calls.find((c) => c.name === 'template.add' && c.args[0] === 'animelib_css');
        assert.ok(css, 'шаблон animelib_css не добавлен');
    });

    await test('повторный init() не дублирует регистрацию', () => {
        const before = calls.filter((c) => c.name === 'listener.follow' && c.args[0] === 'full').length;
        AL.init();
        const after = calls.filter((c) => c.name === 'listener.follow' && c.args[0] === 'full').length;
        assert.strictEqual(before, after, 'init() отработал повторно');
    });

    /* --- Кнопка в стандартной карточке ------------------------------- */
    section('Кнопка в стандартной карточке Lampa');

    function fakeCardBody() {
        const appended = [];
        const row = {
            length: 1,
            find: (sel) => ({ length: sel === '.animelib-button' && appended.length ? 1 : 0 }),
            append: (el) => appended.push(el)
        };
        const body = {
            find: (sel) => (sel === '.full-start-new__buttons' ? row : { length: 0 })
        };
        return { body, appended };
    }

    await test('isAnime: японский оригинал или иероглифы в названии', () => {
        assert.strictEqual(AL.cardButton.isAnime({ original_language: 'ja' }), true);
        assert.strictEqual(AL.cardButton.isAnime({ original_language: 'ja', title: 'Naruto' }), true);
        assert.strictEqual(AL.cardButton.isAnime({ title: 'ナルト', name: 'ナルト' }), true);
        assert.strictEqual(AL.cardButton.isAnime({ original_language: 'en', title: 'Coco', name: 'Coco' }), false);
        assert.strictEqual(AL.cardButton.isAnime(null), false);
    });

    await test('кнопка добавляется в ряд кнопок карточки только для аниме', () => {
        const animeMovie = { original_language: 'ja', name: 'Наруто', title: 'Наруто' };

        const { body, appended } = fakeCardBody();
        AL.cardButton.onFull({ type: 'complite', data: { movie: animeMovie }, body });
        assert.strictEqual(appended.length, 1, 'кнопка не добавлена');

        const plain = fakeCardBody();
        AL.cardButton.onFull({ type: 'complite', data: { movie: { original_language: 'en', title: 'Coco' } }, body: plain.body });
        assert.strictEqual(plain.appended.length, 0, 'кнопка не должна быть в не-аниме карточке');
    });

    await test('повторное событие не дублирует кнопку; другие типы событий игнорируются', () => {
        const { body, appended } = fakeCardBody();
        const movie = { original_language: 'ja', name: 'Наруто' };

        AL.cardButton.onFull({ type: 'start', data: { movie }, body });
        assert.strictEqual(appended.length, 0, 'type=start не должен добавлять кнопку');

        AL.cardButton.onFull({ type: 'complite', data: { movie }, body });
        AL.cardButton.onFull({ type: 'complite', data: { movie }, body });
        assert.strictEqual(appended.length, 1, 'кнопка продублирована');
    });

    await test('hover:enter по кнопке запускает сценарий просмотра', () => {
        const { body, appended } = fakeCardBody();
        const movie = { original_language: 'ja', name: 'Наруто' };

        AL.cardButton.onFull({ type: 'complite', data: { movie }, body });

        const handlers = appended[0]._handlers['hover:enter'];
        assert.ok(handlers && handlers.length, 'нет обработчика hover:enter');

        const realStart = AL.flow.start;
        let called = null;
        AL.flow.start = (m) => { called = m; };

        try {
            handlers[0]();
        } finally {
            AL.flow.start = realStart;
        }

        assert.strictEqual(called, movie, 'flow.start не вызван с карточкой');
    });

    /* --- Сценарий просмотра ------------------------------------------- */
    section('Сценарий «Смотреть через AnimeLib»');

    await test('queries: оригинал + локальное название, год в скобках убирается', () => {
        const qs = AL.flow.queries({
            original_name: 'Naruto (2002)',
            name: 'Наруто',
            title: 'Наруто'
        });
        assert.deepStrictEqual(qs, ['Naruto', 'Наруто']);
    });

    await test('scoreItem: точное совпадение > префикс > постороннее', () => {
        const qs = ['Наруто'];
        const exact = AL.flow.scoreItem({ rus_name: 'Наруто' }, qs, '');
        const prefix = AL.flow.scoreItem({ rus_name: 'Наруто: Шиппуден' }, qs, '');
        const other = AL.flow.scoreItem({ rus_name: 'Ван-Пис' }, qs, '');

        assert.ok(exact >= 100, 'exact=' + exact);
        assert.ok(prefix >= 55 && prefix < exact, 'prefix=' + prefix);
        assert.ok(other < 40, 'other=' + other);

        const yearBonus = AL.flow.scoreItem({ rus_name: 'Наруто', releaseDate: '2002-10-03' }, qs, '2002');
        assert.ok(yearBonus > exact, 'год должен добавлять очки');
    });

    await test('полный путь: кнопка → поиск → серия → Lampa.Player (без предзагрузки)', async () => {
        fetchLog.length = 0;
        Lampa.Storage.set('animelib_token', 'tok-flow-test');

        const movie = {
            original_language: 'ja',
            original_name: 'Naruto',
            name: 'Наруто',
            title: 'Наруто',
            release_date: '2002-10-03'
        };

        const native = {
            id: 555,
            player: 'Animelib',
            team: { id: 9, name: 'AniLibria.TV', slug: 'anilibriatv' },
            translation_type: { id: 2, label: 'Озвучка' },
            video: {
                quality: [
                    { quality: '1080', href: '/video/v_1080.mp4' },
                    { quality: '720', href: '/video/v_720.mp4' }
                ]
            }
        };

        fetchRouter = (url) => {
            const u = String(url);

            if (u.indexOf('/anime?') >= 0) {
                return {
                    status: 200,
                    body: {
                        data: [{
                            id: 11,
                            slug_url: '11--naruto-anime',
                            rus_name: 'Наруто',
                            eng_name: 'Naruto',
                            name: 'Naruto',
                            releaseDate: '2002-10-03',
                            rating: { average: '8.98' },
                            type: { id: 16, label: 'TV Сериал' }
                        }],
                        links: {}
                    }
                };
            }

            if (u.indexOf('/episodes?') >= 0) {
                return {
                    status: 200,
                    body: {
                        data: [
                            { id: 1, number: 1, season: 1, name: 'Начало пути' },
                            { id: 2, number: 2, season: 1, name: '' }
                        ]
                    }
                };
            }

            if (u.indexOf('/episodes/1') >= 0) {
                return { status: 200, body: { data: { id: 1, anime_id: 11, players: [native] } } };
            }

            if (u.indexOf('/constants') >= 0) {
                return {
                    status: 200,
                    body: {
                        data: {
                            videoServers: [
                                { id: 'main', url: 'https://video1.cdnlibs.org/.аs/' },
                                { id: 'secondary_1', url: 'https://video2.cdnlibs.org/' }
                            ]
                        }
                    }
                };
            }

            return null;
        };

        /* До нажатия кнопки запросов нет */
        assert.strictEqual(fetchLog.length, 0, 'данные не должны грузиться заранее');

        const flowDone = AL.flow.start(movie);
        await new Promise((r) => setTimeout(r, 40));

        /* Найдено совпадение → выбор серии (их две) */
        const episodeSelect = calls.filter((c) => c.name === 'select.show')
            .find((c) => c.args[0].title === 'Выберите серию');
        assert.ok(episodeSelect, 'не показан выбор серии');

        /* Первый запрос — поиск по названию из карточки */
        assert.ok(fetchLog[0].url.indexOf('/anime?') > 0, fetchLog[0].url);
        assert.ok(fetchLog[0].url.indexOf('q=Naruto') > 0, 'пошёл не по оригинальному названию: ' + fetchLog[0].url);

        episodeSelect.args[0].onSelect(episodeSelect.args[0].items[0]);
        await flowDone;
        await new Promise((r) => setTimeout(r, 40));

        const played = calls.filter((c) => c.name === 'player.play');
        assert.ok(played.length >= 1, 'Lampa.Player.play не вызван');

        const data = played[played.length - 1].args[0];
        assert.ok(String(data.url).indexOf('https://video1.cdnlibs.org/') === 0, 'url=' + data.url);
        assert.ok(data.quality && data.quality['1080p'], 'нет quality-карты для плеера');
        assert.ok(data.title.indexOf('Наруто') >= 0, 'нет названия в title: ' + data.title);

        /* Все запросы — только к API AnimeLib (поиск, серии, плеер, справочник) */
        fetchLog.forEach((f) => {
            assert.ok(
                f.url.indexOf('https://api.cdnlibs.org/api/') === 0 ||
                f.url.indexOf('https://api.lib.social/api/') === 0,
                'неожиданный адрес: ' + f.url
            );
        });

        fetchRouter = () => null;
    });

    /* --- HTTP-слой --------------------------------------------------- */
    section('HTTP-слой');

    await test('buildUrl: базовый URL, query, поля-массивы', () => {
        const url = AL.http.buildUrl('/anime', { q: 'naruto', page: 2, 'fields[]': ['a', 'b'], empty: '' });
        assert.strictEqual(
            url,
            'https://api.cdnlibs.org/api/anime?q=naruto&page=2&fields[]=a&fields[]=b'
        );
    });

    await test('headers: Site-Id, Referer, Origin, Authorization', () => {
        Lampa.Storage.set('animelib_token', 'tok-abc');
        Lampa.Storage.set('animelib_site_base', '');

        const h = AL.http.headers();
        assert.strictEqual(h['Site-Id'], '5');
        assert.strictEqual(h['Referer'], 'https://v5.animelib.org/');
        assert.strictEqual(h['Origin'], 'https://v5.animelib.org');
        assert.strictEqual(h['Authorization'], 'Bearer tok-abc');

        const noAuth = AL.http.headers({ auth: false });
        assert.ok(!noAuth.Authorization, 'auth:false не должен добавлять Authorization');
    });

    await test('headers: зеркало API меняет только адрес', () => {
        Lampa.Storage.set('animelib_api_base', 'https://api.lib.social/api/');
        assert.strictEqual(AL.http.apiBase(), 'https://api.lib.social/api');
        Lampa.Storage.set('animelib_api_base', '');
    });

    /* --- Мапперы ------------------------------------------------------ */
    section('Мапперы');

    await test('summaryText: строка и ProseMirror', () => {
        assert.strictEqual(AL.mappers.summaryText('Просто текст'), 'Просто текст');

        const doc = {
            type: 'doc',
            content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Абзац один.' }] },
                { type: 'paragraph', content: [
                    { type: 'text', text: 'Абзац ' },
                    { type: 'hardBreak' },
                    { type: 'text', text: 'два.' }
                ] }
            ]
        };

        assert.strictEqual(AL.mappers.summaryText(doc), 'Абзац один.\nАбзац \nдва.');
        assert.strictEqual(AL.mappers.summaryText(null), '');
    });

    await test('title: маппинг полей каталога', () => {
        const m = AL.mappers.title({
            id: 16133,
            slug_url: '16133--jujutsu-kaisen-anime',
            rus_name: 'Джуджуцу Кайсен',
            eng_name: 'Jujutsu Kaisen',
            name: '呪術廻戦',
            cover: { thumbnail: 'https://img/t.jpg', default: 'https://img/d.jpg' },
            rating: { average: '8.66' },
            releaseDate: '2023-01-01',
            status: { id: 2, label: 'Завершён' },
            type: { id: 16, label: 'TV сериал' },
            ageRestriction: { id: 3, label: '16+' },
            genres: [{ id: 1, name: 'Экшн' }],
            episodes_count: 47
        });

        assert.strictEqual(m.title, 'Джуджуцу Кайсен');
        assert.strictEqual(m.original, '呪術廻戦');
        assert.strictEqual(m.poster, 'https://img/d.jpg');
        assert.strictEqual(m.rating, 8.66);
        assert.strictEqual(m.year, '2023');
        assert.strictEqual(m.status, 'Завершён');
        assert.strictEqual(m.type, 'TV сериал');
        assert.strictEqual(m.age, '16+');
        assert.deepStrictEqual(m.genres, ['Экшн']);
        assert.strictEqual(m.episodesCount, 47);
    });

    await test('players: разделение на нативные и Kodik', () => {
        const sources = AL.mappers.players({
            players: [
                { id: 1, player: 'Kodik', src: '//kodik.info/seria/1', views: 100 },
                { id: 2, player: 'Animelib', views: 50, video: { quality: [{ quality: '1080', href: '/v/1080.mp4' }] } },
                { id: 3, player: 'Animelib', views: 90, video: { quality: [] } }
            ]
        });

        assert.strictEqual(sources.native.length, 1, 'нужен только плеер с качествами');
        assert.strictEqual(sources.native[0].id, 2);
        assert.strictEqual(sources.kodik.length, 1);
        assert.strictEqual(sources.kodik[0].id, 1);
    });

    await test('nativeQualities: сортировка по убыванию', () => {
        const q = AL.mappers.nativeQualities({
            video: { quality: [
                { quality: '480', href: '/480.mp4' },
                { quality: '1080', href: '/1080.mp4' },
                { quality: '720', href: '/720.mp4' },
                { quality: '0', href: '/broken.mp4' }
            ] }
        });

        assert.deepStrictEqual(q.map((x) => x.quality), [1080, 720, 480]);
    });

    await test('joinServer: абсолютные, protocol-relative и относительные ссылки', () => {
        assert.strictEqual(
            AL.mappers.joinServer('https://video1.cdnlibs.org/.аs/', '/video/abc.mp4'),
            'https://video1.cdnlibs.org/.аs/video/abc.mp4'
        );
        assert.strictEqual(
            AL.mappers.joinServer('https://x/', '//video1.cdnlibs.org/v.mp4'),
            'https://video1.cdnlibs.org/v.mp4'
        );
        assert.strictEqual(
            AL.mappers.joinServer('https://x/', 'https://other/v.mp4'),
            'https://other/v.mp4'
        );
    });

    await test('resolveNative: лимит качества, карта для Lampa, субтитры, опенинг', () => {
        const player = {
            id: 777,
            player: 'Animelib',
            video: { quality: [
                { quality: '2160', href: '/v/2160.mp4' },
                { quality: '1080', href: '/v/1080.mp4' },
                { quality: '720', href: '/v/720.mp4' }
            ] },
            subtitles: [{ src: '//subs/ru.vtt', lang: 'ru' }],
            timecode: [{ type: 'opening', from: 5, to: 90 }, { type: 'ending', from: 100, to: 120 }]
        };

        const servers = [{ id: 'main', url: 'https://video1.cdnlibs.org/.аs/' }];

        const resolved = AL.mappers.resolveNative(player, {
            maxQuality: 1080,
            serverId: 'auto',
            servers: servers
        });

        assert.deepStrictEqual(Object.keys(resolved.quality).sort(), ['1080p', '720p']);
        assert.strictEqual(resolved.url, 'https://video1.cdnlibs.org/.аs/v/1080.mp4');
        assert.strictEqual(resolved.playerId, 777);
        assert.strictEqual(resolved.subtitles.length, 1);
        assert.strictEqual(resolved.subtitles[0].url, 'https://subs/ru.vtt');
        assert.deepStrictEqual(resolved.opening, { from: 5, to: 90 });
    });

    await test('resolveNative: без лимита берётся максимальное качество', () => {
        const player = {
            id: 1,
            video: { quality: [
                { quality: '1080', href: '/1080.mp4' },
                { quality: '720', href: '/720.mp4' }
            ] }
        };

        const resolved = AL.mappers.resolveNative(player, {
            maxQuality: 0,
            serverId: 'auto',
            servers: [{ id: 'main', url: 'https://v1/' }]
        });

        assert.strictEqual(resolved.url, 'https://v1/1080.mp4');
    });

    await test('resolveNative: предпочтительный видео-сервер идёт первым', () => {
        const player = {
            id: 1,
            video: { quality: [{ quality: '720', href: '/720.mp4' }] }
        };

        const servers = [
            { id: 'main', url: 'https://video1.cdnlibs.org/.аs/' },
            { id: 'secondary_1', url: 'https://video2.cdnlibs.org/' }
        ];

        const auto = AL.mappers.resolveNative(player, { maxQuality: 0, serverId: 'auto', servers: servers });
        assert.strictEqual(auto.url, 'https://video1.cdnlibs.org/.аs/720.mp4');

        const second = AL.mappers.resolveNative(player, { maxQuality: 0, serverId: 'secondary_1', servers: servers });
        assert.strictEqual(second.url, 'https://video2.cdnlibs.org/720.mp4');
    });

    await test('describePlayer и voiceKey', () => {
        const p = {
            player: 'Animelib',
            team: { name: 'AniLibria.TV', slug: 'anilibriatv' },
            translation_type: { id: 2, label: 'Озвучка' },
            views: 141,
            video: { quality: [{ quality: '1080', href: '/x.mp4' }] }
        };

        assert.strictEqual(AL.mappers.describePlayer(p), 'AniLibria.TV · Озвучка · AnimeLib 1080p · 141');
        assert.strictEqual(AL.mappers.voiceKey(p), 'anilibriatv|2|Animelib');

        assert.strictEqual(AL.mappers.isNative({ player: 'animelib' }), true);
        assert.strictEqual(AL.mappers.isKodik({ player: 'Kodik' }), true);
    });

    /* --- API-запросы -------------------------------------------------- */
    section('API-запросы');

    await test('api.animeList: параметры каталога', async () => {
        fetchRouter = () => ({ status: 200, body: { data: [], links: {} } });

        await AL.api.animeList({ q: 'naruto', page: 2, sort: 'rating', type: 16, status: 1 });

        const url = fetchLog[fetchLog.length - 1].url;
        assert.ok(url.indexOf('https://api.cdnlibs.org/api/anime?') === 0, url);
        assert.ok(url.indexOf('q=naruto') >= 0, 'нет q');
        assert.ok(url.indexOf('page=2') >= 0, 'нет page');
        assert.ok(url.indexOf('sort=-rating') >= 0, 'нет sort=-rating');
        assert.strictEqual(url.indexOf('sort_by='), -1, 'sort_by=rating даёт 422 на живом API — не отправлять');
        assert.ok(url.indexOf('type=16') >= 0, 'нет type');
        assert.ok(url.indexOf('status=1') >= 0, 'нет status');
        assert.ok(url.indexOf('fields[]=rate_avg') >= 0, 'нет fields');
        assert.strictEqual(url.indexOf('releaseDateString'), -1,
            'releaseDateString как fields[] даёт 422 на живом API');
    });

    await test('api.title: не шлёт поля, дающие 422 (бисект живого API)', async () => {
        fetchRouter = () => ({ status: 200, body: { data: { id: 1, slug_url: 'x' } } });

        await AL.api.title('bisect-check-slug');
        const url = fetchLog[fetchLog.length - 1].url;

        ['releaseDateString', 'fields[]=status', 'fields[]=type', 'fields[]=ageRestriction'].forEach((bad) => {
            assert.strictEqual(url.indexOf(bad), -1, 'нельзя отправлять ' + bad + ': ' + url);
        });
        assert.ok(url.indexOf('fields[]=summary') >= 0, 'нет summary');
        assert.ok(url.indexOf('fields[]=episodes_count') >= 0, 'нет episodes_count');
    });

    await test('api.episodes: anime_id=slug', async () => {
        fetchRouter = () => ({ status: 200, body: { data: [{ id: 1, number: 1 }] } });

        const items = await AL.api.episodes('16133--jujutsu-kaisen-anime');
        const url = fetchLog[fetchLog.length - 1].url;
        assert.ok(url.indexOf('/api/episodes?') > 0, url);
        assert.ok(url.indexOf('anime_id=16133--jujutsu-kaisen-anime') > 0, 'нет anime_id');
        assert.strictEqual(items.length, 1);
    });

    await test('ошибка 401 классифицируется как http-ошибка', async () => {
        fetchRouter = () => ({ status: 401, body: { message: 'unauthorized' } });

        try {
            await AL.http.get('/auth/me');
            throw new Error('ожидался отказ');
        } catch (err) {
            assert.strictEqual(err.type, 'http');
            assert.strictEqual(err.status, 401);
            assert.strictEqual(err.message, 'animelib_err_auth');
        }
    });

    await test('сетевая ошибка (CORS/обрыв) классифицируется как network', async () => {
        fetchRouter = () => null; /* fetch бросит TypeError */

        try {
            await AL.http.get('/anime');
            throw new Error('ожидался отказ');
        } catch (err) {
            assert.strictEqual(err.type, 'network');
            assert.strictEqual(err.status, 0);
            assert.strictEqual(err.message, 'animelib_err_network');
        } finally {
            /* фоллбэк на зеркало в этом тесте срабатывает — сбрасываем для детерминизма */
            AL._mirrorFallback = false;
            AL._mirrorNotified = false;
        }
    });

    await test('403 на основном API → автофоллбэк на зеркало api.lib.social', async () => {
        AL._mirrorFallback = false;
        AL._mirrorNotified = false;

        fetchRouter = (url) => {
            if (String(url).indexOf('https://api.lib.social') === 0) {
                return { status: 200, body: { data: [{ id: 1, slug_url: 'x' }], links: {} } };
            }
            return { status: 403, body: { message: 'geoblocked' } };
        };

        const res = await AL.http.get('/anime', { limit: 10 });
        assert.strictEqual(res.status, 200, 'фоллбэк не вернул 200');
        assert.strictEqual(AL._mirrorFallback, true, 'флаг зеркала не выставлен');

        /* следующий запрос сразу идёт на зеркало */
        await AL.http.get('/anime', { limit: 10 });
        const last = fetchLog[fetchLog.length - 1].url;
        assert.ok(last.indexOf('https://api.lib.social/api/anime') === 0, last);

        AL._mirrorFallback = false;
        AL._mirrorNotified = false;
    });

    await test('пользовательский адрес API не подменяется зеркалом', async () => {
        AL._mirrorFallback = false;
        AL._mirrorNotified = false;
        Lampa.Storage.set('animelib_api_base', 'https://custom.example/api');

        fetchRouter = () => ({ status: 403, body: { message: 'blocked' } });

        try {
            await AL.http.get('/anime', { limit: 10 });
            throw new Error('ожидался отказ');
        } catch (err) {
            assert.strictEqual(err.status, 403);
            const last = fetchLog[fetchLog.length - 1].url;
            assert.ok(last.indexOf('https://custom.example/api') === 0, 'запрос ушёл не на свой адрес: ' + last);
            assert.notStrictEqual(AL._mirrorFallback, true, 'зеркало не должно подключаться при своём адресе');
        } finally {
            Lampa.Storage.set('animelib_api_base', '');
        }
    });

    await test('5xx повторяется один раз', async () => {
        let attempts = 0;
        fetchRouter = () => {
            attempts++;
            return attempts === 1 ? { status: 502, body: {} } : { status: 200, body: { data: [] } };
        };

        const res = await AL.http.get('/anime');
        assert.strictEqual(res.status, 200);
        assert.strictEqual(attempts, 2, 'должна быть одна повторная попытка');
    });

    /* --- Авторизация -------------------------------------------------- */
    section('Авторизация');

    await test('настройка токена: валидный сохраняется, невалидный откатывается', async () => {
        const tokenParam = calls.filter((c) => c.name === 'settings.param')
            .map((c) => c.args[0])
            .find((p) => p.param.name === 'animelib_token');
        assert.ok(tokenParam && tokenParam.onChange, 'нет onChange у параметра токена');

        Lampa.Storage.set('animelib_token', '');
        Lampa.Storage.set('animelib_user', '');

        fetchRouter = (url) => {
            if (String(url).indexOf('/auth/me') >= 0) {
                return { status: 200, body: { id: 7, username: 'tester' } };
            }
            return null;
        };

        tokenParam.onChange('good-token');
        await new Promise((r) => setTimeout(r, 30));
        assert.strictEqual(Lampa.Storage.get('animelib_token', ''), 'good-token', 'валидный не сохранён');

        fetchRouter = (url) => {
            if (String(url).indexOf('/auth/me') >= 0) {
                return { status: 401, body: { message: 'unauthorized' } };
            }
            return null;
        };

        tokenParam.onChange('bad-token');
        await new Promise((r) => setTimeout(r, 30));
        assert.strictEqual(Lampa.Storage.get('animelib_token', ''), 'good-token',
            'невалидный токен должен откатиться к прежнему');

        /* Очистка поля удаляет токен */
        fetchRouter = () => null;
        tokenParam.onChange('');
        assert.strictEqual(AL.http.token(), '', 'очистка поля не удалила токен');
    });

    await test('login: проверка /auth/me и сохранение токена', async () => {
        fetchRouter = (url) => {
            if (url.indexOf('/auth/me') >= 0) {
                return { status: 200, body: { id: 42, username: 'tester' } };
            }
            return null;
        };

        Lampa.Storage.set('animelib_token', '');
        Lampa.Storage.set('animelib_user', '');

        const me = await AL.auth.login('good-token');
        assert.strictEqual(me.username, 'tester');
        assert.strictEqual(Lampa.Storage.get('animelib_token'), 'good-token');
        assert.strictEqual(AL.auth.userName(), 'tester');

        const last = fetchLog[fetchLog.length - 1];
        assert.strictEqual(last.opts.headers['Authorization'], 'Bearer good-token');
        assert.strictEqual(last.opts.headers['Site-Id'], '5');
    });

    await test('login: невалидный токен не сохраняется', async () => {
        fetchRouter = (url) => {
            if (url.indexOf('/auth/me') >= 0) return { status: 401, body: {} };
            return null;
        };

        Lampa.Storage.set('animelib_token', '');

        try {
            await AL.auth.login('bad-token');
            throw new Error('ожидался отказ');
        } catch (err) {
            assert.strictEqual(err.status, 401);
            assert.strictEqual(Lampa.Storage.get('animelib_token'), '', 'токен не должен сохраниться');
        }
    });

    await test('refresh: обновление access-токена', async () => {
        fetchRouter = (url, opts) => {
            if (url.indexOf('/auth/oauth/token') >= 0) {
                assert.strictEqual(opts.method, 'POST');
                const body = JSON.parse(opts.body);
                assert.strictEqual(body.grant_type, 'refresh_token');
                assert.strictEqual(body.refresh_token, 'my-refresh');
                return { status: 200, body: { access_token: 'new-access', refresh_token: 'new-refresh' } };
            }
            return null;
        };

        Lampa.Storage.set('animelib_refresh', 'my-refresh');

        const access = await AL.auth.refresh();
        assert.strictEqual(access, 'new-access');
        assert.strictEqual(Lampa.Storage.get('animelib_token'), 'new-access');
        assert.strictEqual(Lampa.Storage.get('animelib_refresh'), 'new-refresh');
    });

    await test('clear: удаление токена', () => {
        Lampa.Storage.set('animelib_token', 'x');
        Lampa.Storage.set('animelib_refresh', 'y');
        Lampa.Storage.set('animelib_user', 'z');

        AL.auth.clear();

        assert.strictEqual(Lampa.Storage.get('animelib_token'), '');
        assert.strictEqual(Lampa.Storage.get('animelib_refresh'), '');
        assert.strictEqual(Lampa.Storage.get('animelib_user'), '');
    });

    /* --- Воспроизведение ---------------------------------------------- */
    section('Воспроизведение');

    const nativePlayer = {
        id: 555,
        player: 'Animelib',
        team: { id: 9, name: 'AniLibria.TV' },
        translation_type: { id: 2, label: 'Озвучка' },
        views: 10,
        video: { quality: [
            { quality: '1080', href: '/video/ep1_1080.mp4' },
            { quality: '720', href: '/video/ep1_720.mp4' }
        ] },
        subtitles: [{ src: '//subs/ru.vtt' }],
        timecode: [{ type: 'opening', from: 10, to: 95 }]
    };

    await test('play: эпизод → нативный плеер → Lampa.Player.play', async () => {
        Lampa.Storage.set('animelib_token', 'tok');
        Lampa.Storage.set('animelib_quality', 'max');
        Lampa.Storage.set('animelib_video_server', 'auto');
        Lampa.Storage.set('animelib_team_cache', '{}');
        Lampa.Storage.set('animelib_skip_opening', true);
        AL.api.clearCache();

        fetchRouter = (url) => {
            if (url.indexOf('/api/episodes/1') >= 0) {
                return { status: 200, body: { id: 1, anime_id: 55, players: [nativePlayer] } };
            }
            if (url.indexOf('/api/constants') >= 0) {
                return { status: 200, body: { videoServers: [{ id: 'main', url: 'https://video1.cdnlibs.org/.аs/' }] } };
            }
            if (url.indexOf('/view') >= 0) {
                return { status: 200, body: {} };
            }
            return null;
        };

        const before = calls.filter((c) => c.name === 'player.play').length;

        AL.player.play({
            anime: { slug: 'test-slug', title: 'Тест' },
            episodes: [
                { id: 1, number: 1, season: 1 },
                { id: 2, number: 2, season: 1 }
            ],
            index: 0
        });

        await wait(60);

        const plays = calls.filter((c) => c.name === 'player.play');
        assert.strictEqual(plays.length, before + 1, 'Player.play не вызван');

        const data = plays[plays.length - 1].args[0];
        assert.strictEqual(data.url, 'https://video1.cdnlibs.org/.аs/video/ep1_1080.mp4');
        assert.strictEqual(data.title, 'Тест — Серия 1');
        assert.ok(data.quality && data.quality['1080p'] && data.quality['720p'], 'нет карты качеств');
        assert.strictEqual(data.subtitles[0].url, 'https://subs/ru.vtt');
        assert.strictEqual(data.subtitles[0].label, 'ru');

        /* озвучка запомнена */
        const teamMap = JSON.parse(Lampa.Storage.get('animelib_team_cache', '{}'));
        assert.ok(teamMap['test-slug'], 'озвучка не запомнена');

        /* --- старт: метка просмотра на 85% --- */
        Lampa.Player.listener.send('start', data);
        Lampa.PlayerVideo.listener.send('timeupdate', { current: 90, duration: 100 });

        await wait(30);

        const views = fetchLog.filter((f) => f.url.indexOf('/players/555/view') >= 0);
        assert.strictEqual(views.length, 1, 'markViewed не отправлен');
        assert.strictEqual(views[0].opts.headers['Authorization'], 'Bearer tok');
        assert.ok(views[0].url.indexOf('/anime/55/') >= 0, 'не тот anime_id: ' + views[0].url);

        /* --- пропуск опенинга --- */
        let seeked = null;
        Lampa.PlayerVideo.video = {
            set currentTime(v) { seeked = v; },
            get currentTime() { return seeked; }
        };
        Lampa.PlayerVideo.listener.send('timeupdate', { current: 30, duration: 100 });
        assert.strictEqual(seeked, 95, 'опенинг не пропущен');

        /* --- следующая серия после ended --- */
        fetchRouter = (url) => {
            if (url.indexOf('/api/episodes/2') >= 0) {
                return { status: 200, body: { id: 2, anime_id: 55, players: [nativePlayer] } };
            }
            if (url.indexOf('/api/constants') >= 0) {
                return { status: 200, body: { videoServers: [{ id: 'main', url: 'https://video1.cdnlibs.org/.аs/' }] } };
            }
            return null;
        };

        const beforeNext = calls.filter((c) => c.name === 'player.play').length;
        Lampa.PlayerVideo.listener.send('ended', {});

        await wait(60);

        const playsNow = calls.filter((c) => c.name === 'player.play');
        assert.strictEqual(playsNow.length, beforeNext + 1, 'следующая серия не запущена');
        assert.strictEqual(playsNow[playsNow.length - 1].args[0].title, 'Тест — Серия 2');
    });

    await test('play: нет нативных источников → сообщение об ошибке', async () => {
        AL.api.clearCache();
        fetchRouter = (url) => {
            if (url.indexOf('/api/episodes/9') >= 0) {
                return { status: 200, body: { id: 9, players: [] } };
            }
            return null;
        };

        const notyBefore = calls.filter((c) => c.name === 'noty').length;

        AL.player.play({
            anime: { slug: 's', title: 'T' },
            episodes: [{ id: 9, number: 1 }],
            index: 0
        });

        await wait(60);

        const noties = calls.filter((c) => c.name === 'noty');
        assert.strictEqual(noties.length, notyBefore + 1);
        assert.strictEqual(noties[noties.length - 1].args[0], 'animelib_no_sources');
        assert.deepStrictEqual(noties[noties.length - 1].args[1], { style: 'error' });
    });

    await test('kodikUrl: нормализация ссылок Kodik', () => {
        assert.strictEqual(AL.player.kodikUrl('//kodik.info/seria/1'), 'https://kodik.info/seria/1');
        assert.strictEqual(AL.player.kodikUrl('https://kodik.info/seria/2'), 'https://kodik.info/seria/2');
        assert.strictEqual(AL.player.kodikUrl('/seria/3'), 'https://kodik.info/seria/3');
    });

    /* --- Итог ---------------------------------------------------------- */
    global.fetch = realFetch;

    console.log('\n----------------------------------------');
    console.log('Пройдено: ' + passed + ', провалено: ' + failed);

    if (failed) {
        console.error('\nОшибки:');
        failures.forEach((f) => {
            console.error('- ' + f.name);
            console.error('  ' + (f.err && f.err.stack ? f.err.stack.split('\n').slice(0, 5).join('\n  ') : f.err));
        });
        process.exit(1);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});

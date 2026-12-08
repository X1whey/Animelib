#!/usr/bin/env node
/**
 * Живая проверка API AnimeLib и политик браузера (CORS / Referer / frame).
 *
 * Запуск:  node scripts/live-check.js
 * Или:     ANIMELIB_TOKEN=... node scripts/live-check.js   (с авторизацией)
 *
 * Что проверяется:
 *   1. OPTIONS preflight к API с Origin плагина (CORS-разрешения).
 *   2. GET /anime (каталог/поиск): статус, CORS-заголовки, поля ответа.
 *   3. Оба стиля сортировки (sort=-rating и sort_by+sort_type).
 *   4. GET /anime/{slug}, GET /episodes, GET /episodes/{id} (структура players).
 *   5. GET /auth/me без токена (ожидается 401) и с токеном (если задан).
 *   6. GET /constants (videoServers, types).
 *   7. Политика Referer на видео-серверах video1/video2.cdnlibs.org.
 *   8. Заголовки Kodik (X-Frame-Options / CSP frame-ancestors) — можно ли
 *      открыть плеер во встроенном окне.
 *
 * В GitHub Actions результат пишется в Step Summary; код возврата != 0,
 * если критические проверки (JSON API + CORS) не прошли.
 */
'use strict';

const SITE = process.env.ANIMELIB_SITE || 'https://v5.animelib.org';
const API = process.env.ANIMELIB_API || 'https://api.cdnlibs.org/api';
const ORIGIN = process.env.ANIMELIB_ORIGIN || 'https://x1whey.github.io';
const TOKEN = process.env.ANIMELIB_TOKEN || '';

const results = [];

function log(name, ok, details) {
    results.push({ name, ok, details: details || '' });
    console.log((ok ? '[PASS] ' : '[FAIL] ') + name + (details ? ' — ' + details : ''));
}

function info(name, details) {
    results.push({ name, ok: null, details: details || '' });
    console.log('[INFO] ' + name + (details ? ' — ' + details : ''));
}

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

async function req(url, opts, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 20000);

    try {
        return await fetch(url, Object.assign({ signal: controller.signal, redirect: 'manual' }, opts || {}));
    } finally {
        clearTimeout(timer);
    }
}

async function json(url, opts) {
    const res = await req(url, opts);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    return { res, data, text };
}

async function main() {
    const CHROME_UA =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

    const baseHeaders = {
        'Site-Id': '5',
        'Accept': 'application/json',
        'Referer': SITE + '/',
        'Origin': ORIGIN
    };

    if (TOKEN) baseHeaders['Authorization'] = 'Bearer ' + TOKEN;

    /* 1. Матрица вариантов: что реально принимает API (WAF/DDoS-Guard) ---- */
    const MIRROR = 'https://api.lib.social/api';
    const Q = 'q=naruto&limit=10'; /* API требует limit от 10 до 60 */
    const variants = [
        {
            name: 'как в плагине (Site-Id+Referer+Origin)',
            url: API + '/anime?' + Q,
            headers: Object.assign({}, baseHeaders)
        },
        {
            name: '+ браузерный User-Agent',
            url: API + '/anime?' + Q,
            headers: Object.assign({}, baseHeaders, { 'User-Agent': CHROME_UA })
        },
        {
            name: '+ Accept-Language',
            url: API + '/anime?' + Q,
            headers: Object.assign({}, baseHeaders, {
                'User-Agent': CHROME_UA,
                'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8'
            })
        },
        {
            name: 'без Origin (как curl)',
            url: API + '/anime?' + Q,
            headers: {
                'Site-Id': '5',
                'Accept': 'application/json',
                'Referer': SITE + '/',
                'User-Agent': CHROME_UA
            }
        },
        {
            name: 'Origin = сайт AnimeLib',
            url: API + '/anime?' + Q,
            headers: Object.assign({}, baseHeaders, {
                'User-Agent': CHROME_UA,
                'Origin': SITE
            })
        },
        {
            name: 'зеркало api.lib.social + UA',
            url: MIRROR + '/anime?' + Q,
            headers: {
                'Site-Id': '5',
                'Accept': 'application/json',
                'Referer': SITE + '/',
                'Origin': ORIGIN,
                'User-Agent': CHROME_UA
            }
        },
        {
            name: 'параметр site_id[] вместо заголовка',
            url: API + '/anime?' + Q + '&site_id[]=5',
            headers: {
                'Accept': 'application/json',
                'Referer': SITE + '/',
                'User-Agent': CHROME_UA
            }
        },
        {
            name: 'зеркало: site_id[]=5 параметром',
            url: MIRROR + '/anime?' + Q + '&site_id[]=5',
            headers: {
                'Accept': 'application/json',
                'Referer': SITE + '/',
                'Origin': ORIGIN,
                'User-Agent': CHROME_UA
            }
        },
        {
            name: 'зеркало: Site-Id + site_id[] вместе',
            url: MIRROR + '/anime?' + Q + '&site_id[]=5',
            headers: Object.assign({}, baseHeaders, { 'User-Agent': CHROME_UA })
        },
        {
            name: 'зеркало: только Accept+UA',
            url: MIRROR + '/anime?' + Q,
            headers: {
                'Accept': 'application/json',
                'User-Agent': CHROME_UA
            }
        }
    ];

    let active = null; /* первый успешный вариант для последующих проверок */

    for (const v of variants) {
        try {
            const { res, data, text } = await json(v.url, { headers: v.headers });
            const acao = res.headers.get('access-control-allow-origin');
            const ok = res.status === 200 && !!data && !!acao;

            /* При ошибке показываем тело — иначе невозможно понять причину (422/403) */
            const body = !ok && text ? ' body=' + String(text).replace(/\s+/g, ' ').slice(0, 220) : '';

            log(
                'GET /anime · ' + v.name,
                ok,
                'status=' + res.status + ' ACAO=' + acao + body
            );

            if (ok && !active) active = v;
        } catch (err) {
            log('GET /anime · ' + v.name, false, String(err.message || err));
        }
        await sleep(300);
    }

    if (!active) {
        log('активный набор заголовков не найден', false,
            'все варианты GET /anime не прошли — вероятно, WAF блокирует IP CI-раннера');
    } else {
        info('используется рабочий вариант', active.name);
    }

    const useHeaders = active ? active.headers : Object.assign({}, baseHeaders);
    const apiUrl = active && active.url.indexOf(MIRROR) === 0 ? MIRROR : API;

    /* 2. CORS preflight (OPTIONS) по обоим адресам ----------------------- */
    for (const base of [API, MIRROR]) {
        try {
            const res = await req(base + '/anime', {
                method: 'OPTIONS',
                headers: {
                    'Origin': ORIGIN,
                    'Access-Control-Request-Method': 'GET',
                    'Access-Control-Request-Headers': 'site-id,authorization,accept'
                }
            });

            const acao = res.headers.get('access-control-allow-origin');
            const acrh = res.headers.get('access-control-allow-headers');
            const acam = res.headers.get('access-control-allow-methods');
            const label = 'CORS preflight (OPTIONS) · ' + (base === API ? 'основной API' : 'зеркало');

            /* На зеркале preflight обязан пройти; основной может быть закрыт гео-блоком WAF */
            const required = base === MIRROR;
            const ok = base === MIRROR
                ? (res.status < 400 && !!acao)
                : (res.status < 400 && !!acao);

            log(
                label,
                ok,
                'status=' + res.status + ' ACAO=' + acao + ' ACAH=' + acrh + ' ACAM=' + acam +
                (required ? '' : ' (WAF-геоблок допустим)')
            );
        } catch (err) {
            log('CORS preflight (OPTIONS) · ' + (base === API ? 'основной API' : 'зеркало'),
                base === MIRROR, String(err.message || err));
        }
        await sleep(300);
    }

    /* 3. Каталог активным вариантом ------------------------------------- */
    let firstSlug = '';
    let firstId = '';

    if (active) {
        try {
            const { res, data } = await json(
                apiUrl + '/anime?q=naruto&limit=10&fields[]=rate_avg&fields[]=releaseDate',
                { headers: useHeaders }
            );

            const acao = res.headers.get('access-control-allow-origin');
            const items = data ? (Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : [])) : [];

            log(
                'GET /anime (поиск) — JSON + CORS',
                res.status === 200 && items.length > 0 && !!acao,
                'status=' + res.status + ' ACAO=' + acao + ' items=' + items.length
            );

            if (items.length) {
                const item = items[0];
                firstSlug = item.slug_url || '';
                firstId = String(item.id || '');

                info('Поля элемента каталога', Object.keys(item).slice(0, 30).join(', '));
                info('Пример', [
                    'slug=' + firstSlug,
                    'rus_name=' + (item.rus_name || item.eng_name || item.name || ''),
                    'rating=' + JSON.stringify(item.rating || null),
                    'cover=' + JSON.stringify(item.cover || null).slice(0, 120)
                ].join(' | '));
            }
        } catch (err) {
            log('GET /anime (поиск) — JSON + CORS', false, String(err.message || err));
        }
    } else {
        log('GET /anime (поиск) — JSON + CORS', false, 'нет рабочего варианта заголовков');
    }

    await sleep(300);

    /* 4. Сортировки (стиль sort=-поле — его использует плагин) ------------ */
    for (const style of ['sort=-rating', 'sort=-updated_at', 'sort=-views', 'sort=-name']) {
        try {
            const { res, data, text } = await json(apiUrl + '/anime?limit=10&' + style, { headers: useHeaders });
            const body = res.status !== 200 && text ? ' body=' + String(text).replace(/\s+/g, ' ').slice(0, 160) : '';
            log(
                'Сортировка: ' + style,
                res.status === 200 && !!data,
                'status=' + res.status + body
            );
        } catch (err) {
            log('Сортировка: ' + style, false, String(err.message || err));
        }
        await sleep(250);
    }

    /* 5. Карточка тайтла: фактический список полей плагина + бисект ------- */
    /* Поля, подтверждённые живым бисектом как валидные (без них — 422). */
    const PLUGIN_CARD_FIELDS = ['summary', 'genres', 'releaseDate', 'background', 'episodes_count', 'rate_avg'];
    /* Полный список для бисекта — включает заведомо невалидные (info о 422). */
    const CARD_FIELDS = PLUGIN_CARD_FIELDS.concat(['releaseDateString', 'status', 'type', 'ageRestriction']);

    if (firstSlug) {
        try {
            const query = PLUGIN_CARD_FIELDS.map((f) => 'fields[]=' + f).join('&');
            const { res, data, text } = await json(
                apiUrl + '/anime/' + encodeURIComponent(firstSlug) + '?' + query,
                { headers: useHeaders }
            );
            const body = res.status !== 200 && text ? ' body=' + String(text).replace(/\s+/g, ' ').slice(0, 220) : '';

            log(
                'GET /anime/{slug} (карточка, поля плагина)',
                res.status === 200 && !!data,
                'status=' + res.status + ' keys=' + (data ? Object.keys(data).slice(0, 25).join(',') : '-') + body
            );
        } catch (err) {
            log('GET /anime/{slug} (карточка, поля плагина)', false, String(err.message || err));
        }

        /* Бисект: какое поле вызывает 422 (информация, не критично) */
        for (const field of CARD_FIELDS) {
            await sleep(200);
            try {
                const { res, text } = await json(
                    apiUrl + '/anime/' + encodeURIComponent(firstSlug) + '?fields[]=' + field,
                    { headers: useHeaders }
                );
                if (res.status !== 200) {
                    log('Поле карточки: ' + field, false,
                        'status=' + res.status + ' body=' + String(text || '').replace(/\s+/g, ' ').slice(0, 160));
                }
            } catch (err) {
                log('Поле карточки: ' + field, false, String(err.message || err));
            }
        }
        info('Бисект полей карточки', 'в отчёте только провалившиеся поля (200 — ок)');
    } else {
        log('GET /anime/{slug} (карточка, все поля плагина)', false, 'нет slug из поиска');
    }

    await sleep(300);

    /* 6. Эпизоды -------------------------------------------------------- */
    let episodeId = '';

    if (firstSlug) {
        try {
            const { res, data } = await json(apiUrl + '/episodes?anime_id=' + encodeURIComponent(firstSlug), {
                headers: useHeaders
            });

            const items = data && (Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []));

            log(
                'GET /episodes (список серий)',
                res.status === 200 && Array.isArray(items) && items.length > 0,
                'status=' + res.status + ' count=' + items.length
            );

            if (items.length) {
                info('Поля эпизода', Object.keys(items[0]).join(', '));
                episodeId = String(items[0].id || '');
            }
        } catch (err) {
            log('GET /episodes (список серий)', false, String(err.message || err));
        }
    }

    await sleep(300);

    if (episodeId) {
        try {
            const { res, data } = await json(apiUrl + '/episodes/' + episodeId, { headers: useHeaders });

            /* Ответ завёрнут в {data:{...}} — распаковываем как в плагине */
            const ep = data && data.data ? data.data : data;
            const players = ep && Array.isArray(ep.players) ? ep.players : [];
            const kinds = Array.from(new Set(players.map((p) => p.player)));
            const native = players.filter((p) => String(p.player || '').toLowerCase() === 'animelib');
            const nativeWithQuality = native.filter((p) => p.video && Array.isArray(p.video.quality) && p.video.quality.length);
            const kodik = players.filter((p) => String(p.player || '').toLowerCase() === 'kodik');

            log(
                'GET /episodes/{id} (плееры)',
                res.status === 200 && players.length > 0,
                'status=' + res.status + ' players=' + players.length + ' kinds=' + kinds.join('|')
            );

            info('Поля ответа эпизода', Object.keys(ep || {}).join(', '));
            info('Нативных плееров (AnimeLib)', String(nativeWithQuality.length) + (TOKEN ? '' : ' (без токена обычно 0 — ожидаемо)'));
            info('Kodik плееров', String(kodik.length));

            if (players.length) {
                const p = players[0];
                info('Структура игрока', Object.keys(p).join(', '));
                if (p.video && p.video.quality) {
                    info('Качества нативного плеера', JSON.stringify(p.video.quality).slice(0, 300));
                }
                if (p.timecode) info('timecode', JSON.stringify(p.timecode).slice(0, 200));
                if (p.subtitles) info('subtitles', JSON.stringify(p.subtitles).slice(0, 200));
            }
        } catch (err) {
            log('GET /episodes/{id} (плееры)', false, String(err.message || err));
        }
    }

    await sleep(300);

    /* 6. Авторизация ---------------------------------------------------- */
    try {
        const noTokenHeaders = Object.assign({}, useHeaders);
        delete noTokenHeaders.Authorization;

        const r2 = await json(apiUrl + '/auth/me', { headers: noTokenHeaders });
        log(
            'GET /auth/me без токена → 401',
            r2.res.status === 401,
            'status=' + r2.res.status
        );
    } catch (err) {
        log('GET /auth/me без токена → 401', false, String(err.message || err));
    }

    if (TOKEN) {
        await sleep(300);
        try {
            const { res, data } = await json(apiUrl + '/auth/me', { headers: useHeaders });
            const user = data && (data.data || data);
            log(
                'GET /auth/me с токеном → 200',
                res.status === 200 && !!(user && (user.id || user.username)),
                'status=' + res.status + ' user=' + (user && (user.username || user.id) || '-')
            );
        } catch (err) {
            log('GET /auth/me с токеном → 200', false, String(err.message || err));
        }
    } else {
        info('GET /auth/me с токеном', 'пропущено (ANIMELIB_TOKEN не задан)');
    }

    await sleep(300);

    /* 7. Справочники ----------------------------------------------------- */
    try {
        const { res, data, text } = await json(apiUrl + '/constants?fields[]=videoServers&fields[]=types&fields[]=genres', {
            headers: useHeaders
        });

        /* Ответ завёрнут в {data:{...}} — распаковываем как в плагине */
        const consts = data && data.data ? data.data : data;
        const servers = consts && consts.videoServers;
        const body = res.status !== 200 && text ? ' body=' + String(text).replace(/\s+/g, ' ').slice(0, 200) : '';

        log(
            'GET /constants (videoServers/types)',
            res.status === 200 && Array.isArray(servers) && servers.length > 0,
            'status=' + res.status + ' servers=' + (Array.isArray(servers) ? servers.length : 0) + body
        );

        if (Array.isArray(servers)) {
            info('Видео-серверы', servers.map((s) => s.id + ' → ' + s.url).join(' ; '));
        }
        if (consts && consts.types) {
            info('Типы', consts.types.filter((t) => !t.site_ids || t.site_ids.indexOf(5) >= 0)
                .map((t) => t.id + '=' + t.label).join(', '));
        }
    } catch (err) {
        log('GET /constants (videoServers/types)', false, String(err.message || err));
    }

    /* 8. Политика Referer на видео-серверах ------------------------------ */
    const videoHosts = ['https://video1.cdnlibs.org', 'https://video2.cdnlibs.org'];
    const referers = [
        { name: 'без Referer', value: undefined },
        { name: 'Origin GitHub Pages (' + ORIGIN + ')', value: ORIGIN + '/' },
        { name: 'Сайт AnimeLib (' + SITE + ')', value: SITE + '/' }
    ];

    for (const host of videoHosts) {
        for (const ref of referers) {
            await sleep(200);
            try {
                const headers = { 'Range': 'bytes=0-1' };
                if (ref.value) headers['Referer'] = ref.value;

                const res = await req(host + '/animelib-live-check-' + Date.now() + '.mp4', { headers });
                /* 403 = hotlink-защита по Referer; 404/400/206 = Referer не проверяется (или принят) */
                const detail = 'status=' + res.status;
                if (res.status === 403) {
                    log('Видео ' + host + ' · ' + ref.name, false, detail + ' → сервер требует правильный Referer');
                } else {
                    log('Видео ' + host + ' · ' + ref.name, true, detail + ' → запрос принят');
                }
            } catch (err) {
                log('Видео ' + host + ' · ' + ref.name, false, String(err.message || err));
            }
        }
    }

    /* 9. Kodik: можно ли встроить во iframe ------------------------------ */
    if (episodeId) {
        try {
            const { data } = await json(apiUrl + '/episodes/' + episodeId, { headers: useHeaders });
            const ep = data && data.data ? data.data : data;
            const players = (ep && ep.players) || [];
            const kodik = players.find((p) => p.src);

            if (kodik) {
                await sleep(300);

                let src = kodik.src;
                if (src.indexOf('//') === 0) src = 'https:' + src;
                else if (src.charAt(0) === '/') src = 'https://kodik.info' + src;

                const res = await req(src, { headers: { 'Referer': SITE + '/' } });
                const xfo = res.headers.get('x-frame-options');
                const csp = res.headers.get('content-security-policy');
                const frameOk = !xfo || /SAMEORIGIN/i.test(xfo) === false && !/deny/i.test(xfo);
                const cspOk = !csp || !/frame-ancestors/i.test(csp) || /frame-ancestors[^;]*\*/.test(csp);

                log(
                    'Kodik iframe (X-Frame-Options/CSP)',
                    res.status === 200 && frameOk && cspOk,
                    'status=' + res.status + ' XFO=' + xfo + ' CSP=' + (csp ? csp.slice(0, 160) : '-')
                );
            } else {
                info('Kodik iframe', 'в ответе нет src плееров');
            }
        } catch (err) {
            log('Kodik iframe (X-Frame-Options/CSP)', false, String(err.message || err));
        }
    }

    /* Итог --------------------------------------------------------------- */
    const failed = results.filter((r) => r.ok === false);
    const passed = results.filter((r) => r.ok === true);

    console.log('\n----------------------------------------');
    console.log('PASS: ' + passed.length + ', FAIL: ' + failed.length + ', INFO: ' + results.filter((r) => r.ok === null).length);

    /* Markdown-отчёт: в Step Summary и (для скачивания) в файл */
    {
        const fs = require('fs');
        const lines = ['# Live check AnimeLib API', ''];
        lines.push('| Результат | Проверка | Детали |');
        lines.push('|---|---|---|');
        results.forEach((r) => {
            const mark = r.ok === true ? '✅' : r.ok === false ? '❌' : 'ℹ️';
            lines.push('| ' + mark + ' | ' + r.name.replace(/\|/g, '\\|') + ' | ' + String(r.details).replace(/\|/g, '\\|').slice(0, 300) + ' |');
        });
        lines.push('');

        try {
            fs.writeFileSync('live-report.md', lines.join('\n') + '\n');
        } catch (e) { /* файл не обязателен локально */ }

        if (process.env.GITHUB_STEP_SUMMARY) {
            fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
        }
    }

    /* Критические проверки: работа API (через зеркало, если основное закрыто WAF)
       и CORS-заголовки зеркала. Основной домен может быть геоблокирован — это
       не считается провалом: плагин имеет автофоллбэк на зеркало. */
    const critical = results.filter((r) =>
        r.name.indexOf('GET /anime (поиск)') === 0 ||
        (r.name.indexOf('CORS preflight') === 0 && r.name.indexOf('зеркало') >= 0)
    );

    const criticalFailed = critical.filter((r) => r.ok === false);

    if (criticalFailed.length) {
        console.error('\nКритические проверки не прошли: ' + criticalFailed.map((r) => r.name).join(', '));
        process.exit(1);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});

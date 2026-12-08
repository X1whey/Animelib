/**
 * Сценарий кнопки: карточка Lampa → поиск в AnimeLib → серия → озвучка → плеер.
 *
 * Ничего не грузит заранее: все запросы к AnimeLib выполняются только после
 * нажатия кнопки «Смотреть через AnimeLib».
 *
 * Шаги:
 *   1. Названия из карточки TMDB (оригинальное + локальное).
 *   2. Поиск GET /anime?q=… (до двух запросов при слабом совпадении).
 *   3. Скоринг кандидатов: точное совпадение > префикс > вхождение > токены
 *      + бонус/штраф за год. Уверенное совпадение — авто, иначе выбор из списка.
 *   4. GET /episodes?anime_id= → выбор серии.
 *   5. AL.player.play: выбор озвучки (помнятся), качество, Lampa.Player.
 */
AL.flow = (function () {

    var STRONG = 75;   /* авто-выбор тайтла */
    var MIN = 40;      /* ниже — не считаем совпадением */

    /* --------------------------------------------------------------- */
    /* Нормализация и скоринг                                          */
    /* --------------------------------------------------------------- */

    function norm(s) {
        return String(s || '')
            .toLowerCase()
            .replace(/[«»"'`.,:;!?()\[\]{}]/g, ' ')
            .replace(/[-–—/]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /** Названия для запроса: оригинал и локальное, без года в скобках. */
    function queries(movie) {
        var out = [];

        function push(s) {
            s = String(s || '').trim().replace(/\s*\(\d{4}\)\s*$/, '');
            if (s && out.indexOf(s) < 0) out.push(s);
        }

        push(movie && (movie.original_name || movie.original_title));
        push(movie && (movie.name || movie.title));

        return out.slice(0, 2);
    }

    function yearOf(movie) {
        var release = (movie && (movie.release_date || movie.first_air_date)) || '';
        return String(release).slice(0, 4);
    }

    /** Скор одного элемента AnimeLib для набора запросов (0..100+). */
    function scoreItem(item, qs, year) {
        var fields = [item.rus_name, item.eng_name, item.name]
            .map(norm)
            .filter(Boolean);

        var best = 0;

        qs.forEach(function (qRaw) {
            var q = norm(qRaw);
            if (q.length < 2) return;

            fields.forEach(function (f) {
                var s = 0;

                if (f === q) s = 100;
                else if (f.indexOf(q) === 0 || q.indexOf(f) === 0) s = 75;
                else if (f.indexOf(q) >= 0 || q.indexOf(f) >= 0) s = 55;
                else {
                    var qt = q.split(' ');
                    var ft = f.split(' ');
                    var hit = qt.filter(function (t) {
                        return t.length > 1 && ft.indexOf(t) >= 0;
                    }).length;

                    if (hit && qt.length) {
                        s = Math.round(50 * hit / Math.max(1, Math.min(qt.length, ft.length)));
                    }
                }

                if (s > best) best = s;
            });
        });

        if (best > 0 && year && item.releaseDate) {
            var itemYear = String(item.releaseDate).slice(0, 4);
            if (itemYear === year) best += 10;
            else best -= 15;
        }

        return Math.max(0, best);
    }

    function displayName(item) {
        return item.rus_name || item.eng_name || item.name || '';
    }

    function subtitle(item) {
        var parts = [];

        if (item.releaseDate) parts.push(String(item.releaseDate).slice(0, 4));
        if (item.type && item.type.label) parts.push(item.type.label);
        if (item.rating && Number(item.rating.average) > 0) {
            parts.push('★ ' + Number(item.rating.average).toFixed(1));
        }

        var alt = [item.eng_name, item.rus_name, item.name]
            .filter(function (n) { return n && n !== displayName(item); })
            .slice(0, 1);

        if (alt.length) parts.push(alt[0]);

        return parts.join(' · ');
    }

    /* --------------------------------------------------------------- */
    /* Поиск по AnimeLib                                               */
    /* --------------------------------------------------------------- */

    function search(movie) {
        var qs = queries(movie);
        var year = yearOf(movie);

        if (!qs.length) return Promise.resolve([]);

        function fetchQ(q) {
            return AL.api.animeList({ q: q, limit: 20 }).then(function (res) {
                return res.items || [];
            }).catch(function () {
                return [];
            });
        }

        return fetchQ(qs[0]).then(function (first) {
            var bestFirst = rank(first, qs, year)[0];

            /* Слабое совпадение — пробуем второе название и объединяем */
            if (qs[1] && (!bestFirst || bestFirst.score < STRONG)) {
                return fetchQ(qs[1]).then(function (second) {
                    return rank(merge(first, second), qs, year);
                });
            }

            return rank(first, qs, year);
        });
    }

    function merge(a, b) {
        var seen = {};
        var out = [];

        a.concat(b).forEach(function (item) {
            var key = String(item.id || item.slug_url || '');
            if (!key || seen[key]) return;
            seen[key] = true;
            out.push(item);
        });

        return out;
    }

    function rank(items, qs, year) {
        return items
            .filter(function (item) { return item && (item.slug_url || item.id); })
            .map(function (item) {
                return { item: item, score: scoreItem(item, qs, year) };
            })
            .filter(function (row) { return row.score >= MIN; })
            .sort(function (a, b) { return b.score - a.score; });
    }

    /* --------------------------------------------------------------- */
    /* Сценарий                                                         */
    /* --------------------------------------------------------------- */

    function notFound(movie) {
        var name = queries(movie)[0] || '';
        AL.ui.noty(Lampa.Lang.translate('animelib_not_found').replace('%s', name), 'error');
    }

    /** Шаг 1–3: поиск → (выбор) → список серий. Возвращает Promise. */
    function start(movie) {
        return ensureToken().then(function () {
            return search(movie);
        }).then(function (rows) {
            if (!rows.length) {
                notFound(movie);
                return;
            }

            var top = rows[0];
            var second = rows[1];

            var confident =
                top.score >= STRONG &&
                (!second || top.score - second.score >= 25);

            if (confident) {
                return openEpisodes(top.item);
            }

            var items = rows.slice(0, 8).map(function (row) {
                return {
                    title: displayName(row.item),
                    subtitle: subtitle(row.item),
                    _item: row.item
                };
            });

            return new Promise(function (resolve) {
                AL.ui.select(Lampa.Lang.translate('animelib_pick_title'), items, function (chosen) {
                    resolve(openEpisodes(chosen._item));
                });
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    /** Шаг 4: список серий → выбор → воспроизведение. Возвращает Promise. */
    function openEpisodes(item) {
        return AL.api.episodes(item.slug_url).then(function (episodes) {
            if (!episodes || !episodes.length) {
                AL.ui.noty(Lampa.Lang.translate('animelib_no_episodes'), 'error');
                return;
            }

            var anime = {
                slug: item.slug_url,
                title: displayName(item)
            };

            function play(index) {
                return AL.player.play({ anime: anime, episodes: episodes, index: index });
            }

            if (episodes.length === 1) {
                return play(0);
            }

            var items = episodes.map(function (ep, index) {
                var num = ep.number || ep.item_number || index + 1;
                var season = Number(ep.season) || 1;
                var title = (season > 1 ? 'S' + season + ' · ' : '') +
                    Lampa.Lang.translate('animelib_series') + ' ' + num;

                return {
                    title: title,
                    subtitle: ep.name || '',
                    _index: index
                };
            });

            return new Promise(function (resolve) {
                AL.ui.select(Lampa.Lang.translate('animelib_pick_episode'), items, function (chosen) {
                    resolve(play(chosen._index));
                });
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    /* --------------------------------------------------------------- */
    /* Токен: запросить при первом нажатии, если его нет               */
    /* --------------------------------------------------------------- */

    function ensureToken() {
        if (AL.http.token()) return Promise.resolve();

        return new Promise(function (resolve) {
            Lampa.Input.edit({
                title: Lampa.Lang.translate('animelib_token_ask'),
                value: '',
                password: true,
                free: true
            }, function (value) {
                value = String(value || '').trim();

                if (!value) {
                    /* Продолжаем без токена: нативный плеер может быть недоступен,
                       озвучит это animelib_no_sources */
                    resolve();
                    return;
                }

                AL.auth.check(value).then(function (me) {
                    AL.auth.setToken(value, undefined, { id: me.id, username: me.username });
                    AL.ui.noty(
                        Lampa.Lang.translate('animelib_token_saved').replace('%s', me.username || me.id || ''),
                        'success'
                    );
                    resolve();
                }).catch(function (err) {
                    AL.ui.httpError(err);
                    resolve();
                });
            });
        });
    }

    return {
        start: start,
        search: search,
        norm: norm,
        queries: queries,
        scoreItem: scoreItem,
        subtitle: subtitle
    };
})();

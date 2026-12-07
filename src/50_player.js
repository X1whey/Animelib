/**
 * Воспроизведение: выбор озвучки → выбор качества → Lampa.Player.
 *
 * Приоритет — собственный авторизованный плеер AnimeLib (mp4-ссылки до 2160p).
 * Kodik — резервный вариант через встроенное окно Lampa.Iframe.
 */
AL.player = (function () {

    var TEAM_CACHE_KEY = 'animelib_team_cache';

    /* --------------------------------------------------------------- */
    /* Настройки                                                       */
    /* --------------------------------------------------------------- */

    function maxQuality() {
        var value;
        try {
            value = String(Lampa.Storage.get(AL.cfg.keys.quality, AL.cfg.quality_default) || AL.cfg.quality_default);
        } catch (e) {
            value = AL.cfg.quality_default;
        }

        if (value === 'max') return 0;

        var parsed = parseInt(value, 10);
        return isNaN(parsed) ? 0 : parsed;
    }

    function serverId() {
        try {
            return String(Lampa.Storage.get(AL.cfg.keys.server, 'auto') || 'auto');
        } catch (e) {
            return 'auto';
        }
    }

    function rememberVoice() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.remember_voice, true) !== false;
        } catch (e) {
            return true;
        }
    }

    function markViewedEnabled() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.mark_viewed, true) !== false;
        } catch (e) {
            return true;
        }
    }

    function skipOpeningEnabled() {
        try {
            return Lampa.Storage.get(AL.cfg.keys.skip_opening, false) === true;
        } catch (e) {
            return false;
        }
    }

    /* --------------------------------------------------------------- */
    /* Запомненная озвучка                                             */
    /* --------------------------------------------------------------- */

    function readTeamMap() {
        try {
            var raw = Lampa.Storage.get(TEAM_CACHE_KEY, '{}');
            var map = JSON.parse(raw);
            return map && typeof map === 'object' ? map : {};
        } catch (e) {
            return {};
        }
    }

    function rememberTeam(slug, player) {
        if (!slug || !rememberVoice()) return;

        var map = readTeamMap();
        map[slug] = AL.mappers.voiceKey(player);

        try {
            Lampa.Storage.set(TEAM_CACHE_KEY, JSON.stringify(map));
        } catch (e) {}
    }

    function findRemembered(slug, candidates) {
        if (!slug || !rememberVoice()) return null;

        var key = readTeamMap()[slug];
        if (!key) return null;

        for (var i = 0; i < candidates.length; i++) {
            if (AL.mappers.voiceKey(candidates[i]) === key) return candidates[i];
        }

        return null;
    }

    /* --------------------------------------------------------------- */
    /* Запуск                                                          */
    /* --------------------------------------------------------------- */

    function noSources() {
        AL.ui.noty(Lampa.Lang.translate('animelib_no_sources'), 'error');
    }

    /**
     * Запустить серию.
     * @param {object} ctx {anime, episodes, index}
     */
    function play(ctx) {
        var ep = ctx.episodes && ctx.episodes[ctx.index];

        if (!ep || !ep.id) {
            AL.ui.noty(Lampa.Lang.translate('animelib_no_episodes'), 'error');
            return;
        }

        AL.api.episode(ep.id).then(function (data) {
            var sources = AL.mappers.players(data);

            if (!sources.native.length) {
                if (sources.kodik.length) {
                    kodikFlow(sources.kodik, ctx);
                } else {
                    noSources();
                }
                return;
            }

            var remembered = findRemembered(ctx.anime.slug, sources.native);
            var chosen = remembered || (sources.native.length === 1 ? sources.native[0] : null);

            if (chosen) {
                voiceSelected(chosen, ctx, data);
                return;
            }

            var items = sources.native.map(function (p) {
                return {
                    title: AL.mappers.describePlayer(p),
                    _player: p
                };
            });

            AL.ui.select(Lampa.Lang.translate('animelib_voice'), items, function (item) {
                voiceSelected(item._player, ctx, data);
            });
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    function voiceSelected(player, ctx, episodeData) {
        rememberTeam(ctx.anime.slug, player);

        AL.api.videoServers().then(function (servers) {
            var resolved = AL.mappers.resolveNative(player, {
                maxQuality: maxQuality(),
                serverId: serverId(),
                servers: servers
            });

            if (!resolved) {
                noSources();
                return;
            }

            startPlayback(resolved, player, ctx, episodeData);
        }).catch(function (err) {
            AL.ui.httpError(err);
        });
    }

    function startPlayback(resolved, player, ctx, episodeData) {
        var ep = ctx.episodes[ctx.index];
        var title = (ctx.anime.title || ctx.anime.original || '') +
            ' — ' + Lampa.Lang.translate('animelib_series') + ' ' + ep.number;

        var playData = {
            url: resolved.url,
            title: title,
            subtitles: resolved.subtitles
        };

        var qualityKeys = Object.keys(resolved.quality);
        if (qualityKeys.length > 1) playData.quality = resolved.quality;

        attachLifecycle(playData, resolved, player, ctx, episodeData);

        Lampa.Player.play(playData);
    }

    /* --------------------------------------------------------------- */
    /* События плеера: следующая серия, метка просмотра, пропуск OP     */
    /* --------------------------------------------------------------- */

    function attachLifecycle(playData, resolved, player, ctx, episodeData) {
        /* Один набор слушателей на каждый запуск: старый снимаем */
        detachPending();

        var pending = { start: null };

        function detachAll() {
            if (pending.start) {
                Lampa.Player.listener.remove('start', pending.start);
                pending.start = null;
            }

            Lampa.PlayerVideo.listener.remove('ended', onEnded);
            Lampa.PlayerVideo.listener.remove('timeupdate', onTime);
            Lampa.Player.listener.remove('destroy', onDestroy);

            if (AL.player._pending === pending) AL.player._pending = null;
        }

        function onEnded() {
            detachAll();

            var next = ctx.index + 1;
            if (ctx.episodes && next < ctx.episodes.length) {
                play({ anime: ctx.anime, episodes: ctx.episodes, index: next });
            }
        }

        function onDestroy() {
            detachAll();
        }

        var marked = false;
        var opening = skipOpeningEnabled() ? resolved.opening : null;

        function onTime(e) {
            var current = Number(e && e.current) || 0;
            var duration = Number(e && e.duration) || 0;

            /* Пропуск опенинга (разметка с сайта) */
            if (opening && duration && current >= opening.from && current < opening.to - 1) {
                var video = Lampa.PlayerVideo.video;
                if (video) {
                    try { video.currentTime = opening.to; } catch (err) {}
                }
            }

            /* Метка «просмотрено» после 85% — как на сайте */
            if (!marked && markViewedEnabled() && duration && current / duration >= AL.cfg.watched_percent) {
                marked = true;
                var animeId = episodeData && episodeData.anime_id;
                AL.api.markViewed(animeId, resolved.playerId);
            }
        }

        function onStart(data) {
            /* Чужое воспроизведение (не наше) — просто снимаем свои слушатели */
            if (data && data !== playData) {
                detachAll();
                return;
            }

            Lampa.PlayerVideo.listener.follow('ended', onEnded);
            Lampa.PlayerVideo.listener.follow('timeupdate', onTime);
            Lampa.Player.listener.follow('destroy', onDestroy);
        }

        pending.start = onStart;
        AL.player._pending = pending;

        Lampa.Player.listener.follow('start', onStart);
    }

    function detachPending() {
        var pending = AL.player._pending;
        if (pending && pending.start) {
            Lampa.Player.listener.remove('start', pending.start);
        }
        AL.player._pending = null;
    }

    /* --------------------------------------------------------------- */
    /* Kodik — резерв через встроенное окно                             */
    /* --------------------------------------------------------------- */

    function kodikUrl(src) {
        if (!src) return '';
        if (/^https?:\/\//i.test(src)) return src;
        if (src.indexOf('//') === 0) return 'https:' + src;
        if (src.charAt(0) === '/') return 'https://kodik.info' + src;
        return 'https://' + src;
    }

    function kodikFlow(candidates, ctx) {
        var items = candidates.map(function (p) {
            return {
                title: AL.mappers.describePlayer(p),
                _player: p
            };
        });

        var open = function (player) {
            var url = kodikUrl(player.src);
            if (!url) {
                noSources();
                return;
            }

            AL.ui.noty(Lampa.Lang.translate('animelib_kodik_note'));

            Lampa.Iframe.show({
                url: url,
                onBack: function () {
                    Lampa.Controller.toggle('content');
                }
            });
        };

        if (items.length === 1) {
            open(items[0]._player);
            return;
        }

        AL.ui.select(Lampa.Lang.translate('animelib_voice'), items, function (item) {
            open(item._player);
        });
    }

    return {
        play: play,
        maxQuality: maxQuality,
        serverId: serverId,
        kodikUrl: kodikUrl,
        _pending: null
    };
})();

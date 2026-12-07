/**
 * Преобразование ответов API в модели плагина.
 */
AL.mappers = (function () {

    /**
     * Текст описания: строка или ProseMirror-документ (как в API).
     */
    function summaryText(summary) {
        if (!summary) return '';
        if (typeof summary === 'string') return summary;

        var parts = [];

        function walk(node, out) {
            if (Array.isArray(node)) {
                node.forEach(function (n) { walk(n, out); });
                return;
            }
            if (!node || typeof node !== 'object') return;

            if (node.type === 'text') out.push(node.text || '');
            else if (node.type === 'hardBreak') out.push('\n');

            walk(node.content, out);
        }

        (summary.content || []).forEach(function (block) {
            var buf = [];
            walk(block, buf);
            var line = buf.join('');
            if (line) parts.push(line);
        });

        return parts.join('\n');
    }

    function ratingOf(item) {
        var rating = item && item.rating;

        if (rating && typeof rating === 'object') {
            var avg = rating.average !== undefined && rating.average !== null ? rating.average : rating.averageFormated;
            var parsed = parseFloat(avg);
            if (!isNaN(parsed)) return parsed;
        }

        var shiki = parseFloat(item && item.shiki_rate);
        return isNaN(shiki) ? 0 : shiki;
    }

    /**
     * Модель тайтла (из элемента каталога или карточки).
     */
    function title(item) {
        if (!item) return null;

        var cover = item.cover || {};
        var releaseDate = item.releaseDate || '';

        return {
            id: item.id,
            slug: item.slug_url || '',
            title: item.rus_name || item.eng_name || item.name || item.slug_url || '',
            original: item.name || '',
            eng: item.eng_name || '',
            poster: cover.default || cover.thumbnail || cover.md || '',
            thumb: cover.thumbnail || cover.default || '',
            rating: ratingOf(item),
            year: releaseDate ? String(releaseDate).slice(0, 4) : '',
            release: item.releaseDateString || releaseDate || '',
            status: (item.status && item.status.label) || '',
            type: (item.type && item.type.label) || '',
            age: (item.ageRestriction && item.ageRestriction.label) || '',
            ageId: (item.ageRestriction && item.ageRestriction.id) || 0,
            summary: summaryText(item.summary),
            genres: Array.isArray(item.genres) ? item.genres.map(function (g) { return g.name || g; }) : [],
            episodesCount: item.episodes_count || 0,
            background: (item.background && item.background.url) || '',
            raw: item
        };
    }

    /**
     * Модель эпизода из списка.
     */
    function episode(item, index) {
        return {
            id: item.id,
            number: item.number !== undefined && item.number !== null && item.number !== '' ? item.number : (item.item_number || index + 1),
            itemNumber: item.item_number !== undefined && item.item_number !== null ? item.item_number : (item.number || index + 1),
            season: item.season || 1,
            name: item.name || '',
            raw: item
        };
    }

    function isNative(player) {
        return String((player && player.player) || '').toLowerCase() === 'animelib';
    }

    function isKodik(player) {
        return String((player && player.player) || '').toLowerCase() === 'kodik';
    }

    /** Нативный плеер поддерживается, если есть список качеств. */
    function nativeSupported(player) {
        return isNative(player) && Array.isArray(player.video && player.video.quality) && player.video.quality.length > 0;
    }

    /** Kodik поддерживается встроенным окном, если есть src. */
    function kodikSupported(player) {
        return isKodik(player) && Boolean(player.src);
    }

    /**
     * Человекочитаемая подпись озвучки: «Команда · Озвучка · AnimeLib 1080p».
     */
    function describePlayer(player) {
        var parts = [];
        var team = (player.team && player.team.name) || '';
        var ttype = (player.translation_type && player.translation_type.label) || '';

        if (team) parts.push(team);
        if (ttype) parts.push(ttype);

        if (isNative(player)) {
            var best = bestQuality(player);
            parts.push('AnimeLib' + (best ? ' ' + best + 'p' : ''));
        } else if (isKodik(player)) {
            parts.push('Kodik');
        }

        var views = player.views || 0;
        if (views) parts.push(String(views));

        return parts.join(' · ') || '—';
    }

    function voiceKey(player) {
        return [
            (player.team && (player.team.id || player.team.slug)) || '',
            (player.translation_type && player.translation_type.id) || '',
            player.player || ''
        ].join('|');
    }

    /**
     * Качества нативного плеера: [{quality: 1080, href: '...'}] по убыванию.
     */
    function nativeQualities(player) {
        var list = ((player.video && player.video.quality) || []).map(function (v) {
            return {
                quality: parseInt(v.quality, 10) || 0,
                href: v.href || ''
            };
        }).filter(function (v) {
            return v.href && v.quality > 0;
        });

        list.sort(function (a, b) { return b.quality - a.quality; });
        return list;
    }

    function bestQuality(player) {
        var q = nativeQualities(player);
        return q.length ? q[0].quality : 0;
    }

    /**
     * Список воспроизводимых источников эпизода.
     * Приоритет — собственный плеер AnimeLib; Kodik — резерв (встроенное окно).
     */
    function players(episodeData) {
        var list = (episodeData && episodeData.players) || [];

        var native = list.filter(nativeSupported);
        var kodik = list.filter(kodikSupported);

        native.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
        kodik.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });

        return { native: native, kodik: kodik };
    }

    /**
     * Собрать полный URL видео:
     *  - абсолютный href — как есть;
     *  - относительный — склеивается с базой видео-сервера (как на сайте).
     */
    function joinServer(base, href) {
        if (!href) return '';
        if (/^(https?:)?\/\//i.test(href)) {
            return href.indexOf('//') === 0 ? 'https:' + href : href;
        }

        var b = String(base || '').replace(/\/+$/, '');
        var h = String(href).replace(/^\/+/, '');
        return b + '/' + h;
    }

    /**
     * Собрать карту качеств для Lampa.Player: {'1080p': url, ...}
     * @param {object} player нативный плеер
     * @param {object} opts {maxQuality: число|0, serverId, servers}
     * @returns {{url: string, quality: object, subtitles: Array, opening: object|null, playerId: *}}
     */
    function resolveNative(player, opts) {
        opts = opts || {};

        var qualities = nativeQualities(player);
        if (!qualities.length) return null;

        var max = opts.maxQuality || 0;
        var allowed = qualities.filter(function (q) { return !max || q.quality <= max; });
        if (!allowed.length) allowed = [qualities[qualities.length - 1]];

        var bases = serverBases(opts.servers, opts.serverId);
        var qualityMap = {};
        var urls = [];

        allowed.forEach(function (q) {
            var url = joinServer(pickBase(bases, opts.serverId), q.href);
            qualityMap[q.quality + 'p'] = url;
            urls.push(url);
        });

        var subtitles = (player.subtitles || []).map(function (s) {
            var src = s.src || s.url || '';
            if (!src) return null;
            if (src.indexOf('//') === 0) src = 'https:' + src;
            return { url: src, label: s.label || s.lang || 'ru' };
        }).filter(Boolean);

        var opening = null;
        (player.timecode || []).forEach(function (t) {
            if (t && t.type === 'opening' && t.to) opening = { from: t.from || 0, to: t.to };
        });

        return {
            url: qualityMap[Object.keys(qualityMap).sort(function (a, b) {
                return parseInt(b, 10) - parseInt(a, 10);
            })[0]],
            quality: qualityMap,
            subtitles: subtitles,
            opening: opening,
            playerId: player.id
        };
    }

    /**
     * Базовые адреса видео-серверов: предпочтительный первый, затем из API, затем fallback.
     * (API отдаёт региональные серверы, часть из них может отвечать 403.)
     */
    function serverBases(servers, serverId) {
        var combined = (servers || []).slice().concat(AL.cfg.video_servers_fallback);
        var preferred = [];
        var rest = [];

        combined.forEach(function (s) {
            var url = s && s.url ? String(s.url) : '';
            if (!url) return;

            if (serverId && serverId !== 'auto' && s.id === serverId) preferred.push(url);
            else rest.push(url);
        });

        var bases = [];

        preferred.concat(rest).forEach(function (url) {
            if (bases.indexOf(url) === -1) bases.push(url);
        });

        return bases;
    }

    function pickBase(bases, serverId) {
        return bases.length ? bases[0] : '';
    }

    return {
        summaryText: summaryText,
        ratingOf: ratingOf,
        title: title,
        episode: episode,
        isNative: isNative,
        isKodik: isKodik,
        nativeSupported: nativeSupported,
        kodikSupported: kodikSupported,
        describePlayer: describePlayer,
        voiceKey: voiceKey,
        nativeQualities: nativeQualities,
        bestQuality: bestQuality,
        players: players,
        joinServer: joinServer,
        resolveNative: resolveNative,
        serverBases: serverBases
    };
})();

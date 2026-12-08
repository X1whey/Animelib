# Live check AnimeLib API

| Результат | Проверка | Детали |
|---|---|---|
| ❌ | GET /anime · как в плагине (Site-Id+Referer+Origin) | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ❌ | GET /anime · + браузерный User-Agent | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ❌ | GET /anime · + Accept-Language | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ❌ | GET /anime · без Origin (как curl) | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ❌ | GET /anime · Origin = сайт AnimeLib | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ✅ | GET /anime · зеркало api.lib.social + UA | status=200 ACAO=* |
| ❌ | GET /anime · параметр site_id[] вместо заголовка | status=403 ACAO=null body=<!DOCTYPE html><html><head><title>DDoS-Guard</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/.well-known/ddos-guard/geoblocked.css"></head><bo |
| ✅ | GET /anime · зеркало: site_id[]=5 параметром | status=200 ACAO=* |
| ✅ | GET /anime · зеркало: Site-Id + site_id[] вместе | status=200 ACAO=* |
| ✅ | GET /anime · зеркало: только Accept+UA | status=200 ACAO=* |
| ℹ️ | используется рабочий вариант | зеркало api.lib.social + UA |
| ❌ | CORS preflight (OPTIONS) · основной API | status=403 ACAO=null ACAH=null ACAM=null (WAF-геоблок допустим) |
| ✅ | CORS preflight (OPTIONS) · зеркало | status=204 ACAO=* ACAH=site-id,authorization,accept ACAM=GET |
| ✅ | GET /anime (поиск) — JSON + CORS | status=200 ACAO=* items=31 |
| ℹ️ | Поля элемента каталога | id, name, rus_name, eng_name, model, slug, slug_url, cover, ageRestriction, site, type, releaseDate, rating, content_marking, status, releaseDateString, anilist_id, shiki_rate |
| ℹ️ | Пример | slug=11--naruto-anime \| rus_name=Наруто \| rating={"average":"8.98","averageFormated":"9.0","votes":0,"votesFormated":"0","user":0} \| cover={"filename":"bbf77bf3-26e9-40ad-b21b-57a6b90a4b0d","thumbnail":"https://cover.cdnlibs.org/uploads/anime/11/cover/bbf77bf |
| ✅ | Сортировка: sort=-rating | status=200 |
| ✅ | Сортировка: sort=-updated_at | status=200 |
| ✅ | Сортировка: sort=-views | status=200 |
| ✅ | Сортировка: sort=-name | status=200 |
| ✅ | GET /anime/{slug} (карточка, поля плагина) | status=200 keys=data,meta |
| ❌ | Поле карточки: releaseDateString | status=422 body={"data":{"fields.0":["\u0412\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 releaseDateString \u0434\u043b\u04 |
| ❌ | Поле карточки: status | status=422 body={"data":{"fields.0":["\u0412\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 status \u0434\u043b\u044f fields.0 |
| ❌ | Поле карточки: type | status=422 body={"data":{"fields.0":["\u0412\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 type \u0434\u043b\u044f fields.0 \ |
| ❌ | Поле карточки: ageRestriction | status=422 body={"data":{"fields.0":["\u0412\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 ageRestriction \u0434\u043b\u044f  |
| ℹ️ | Бисект полей карточки | в отчёте только провалившиеся поля (200 — ок) |
| ✅ | GET /episodes (список серий) | status=200 count=220 |
| ℹ️ | Поля эпизода | id, model, name, number, number_secondary, season, status, anime_id, created_at, item_number, type |
| ✅ | GET /episodes/{id} (плееры) | status=200 players=5 kinds=Kodik |
| ℹ️ | Поля ответа эпизода | id, model, name, number, number_secondary, season, status, anime_id, created_at, players, type |
| ℹ️ | Нативных плееров (AnimeLib) | 0 (без токена обычно 0 — ожидаемо) |
| ℹ️ | Kodik плееров | 5 |
| ℹ️ | Структура игрока | id, episode_id, player, translation_type, team, created_at, views, src, video_domain, timecode |
| ℹ️ | timecode | [] |
| ✅ | GET /auth/me без токена → 401 | status=401 |
| ℹ️ | GET /auth/me с токеном | пропущено (ANIMELIB_TOKEN не задан) |
| ✅ | GET /constants (videoServers/types) | status=200 servers=3 |
| ℹ️ | Видео-серверы | main → https://video1.cdnlibs.org/.аs/ ; secondary_1 → https://video2.cdnlibs.org/ ; secondary_2 → https://video1.imglib.info/ |
| ℹ️ | Типы | 16=TV Сериал, 17=Фильм, 18=Короткометражка, 19=Спешл, 20=OVA, 21=ONA, 22=Клип |
| ❌ | Видео https://video1.cdnlibs.org · без Referer | status=403 → сервер требует правильный Referer |
| ✅ | Видео https://video1.cdnlibs.org · Origin GitHub Pages (https://x1whey.github.io) | status=404 → запрос принят |
| ✅ | Видео https://video1.cdnlibs.org · Сайт AnimeLib (https://v5.animelib.org) | status=404 → запрос принят |
| ❌ | Видео https://video2.cdnlibs.org · без Referer | status=403 → сервер требует правильный Referer |
| ✅ | Видео https://video2.cdnlibs.org · Origin GitHub Pages (https://x1whey.github.io) | status=404 → запрос принят |
| ✅ | Видео https://video2.cdnlibs.org · Сайт AnimeLib (https://v5.animelib.org) | status=404 → запрос принят |
| ✅ | Kodik iframe (X-Frame-Options/CSP) | status=200 XFO=null CSP=- |


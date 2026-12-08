# API AnimeLib — справочник для плагина

Базовый адрес: `https://api.cdnlibs.org/api` (зеркало: `https://api.lib.social/api`).
Он же используется сайтом AnimeLib (anilib.me / animelib.org / v5.animelib.org).
Принадлежит сети lib.social (тот же бэкенд у MangaLib, RanobeLib и др.).

Источники знаний: [Rian-AP/animelib-api](https://github.com/Rian-AP/animelib-api),
[felix-lp/AnimeLib_kodi](https://github.com/felix-lp/AnimeLib_kodi),
[quvok/Aniwatch0](https://github.com/quvok/Aniwatch0) (браузерные запросы),
[aндроид-клиент LibKitKat](https://github.com/felix-lp/LibKitKat).

## Обязательные заголовки

| Заголовок | Значение | Назначение |
|---|---|---|
| `Site-Id` | `5` | Скоуп API на AnimeLib (MangaLib=1, RanobeLib=3, HentaiLib=4) |
| `Accept` | `application/json` | Формат ответа |
| `Referer` | `https://v5.animelib.org/` | Требование WAF (непустой Referer) |
| `Authorization` | `Bearer <access_token>` | Только для авторизованных запросов |

`Origin` в браузере устанавливается автоматически; установить его из скрипта нельзя
(forbidden header). Сайт при этом продолжает работать — серверу достаточно
непустого `Referer` (браузер шлёт origin кросс-доменного запроса).

## Эндпоинты

### Каталог и поиск

```
GET /anime
    ?q=<поиск>                — строка поиска (опционально)
    &page=<n>                 — страница (по умолчанию 1)
    &limit=<n>                — размер страницы, ОБЯЗАТЕЛЬНО 10…60 (иначе 422)
    &sort=<поле>              — сортировка в стиле -rating / -updated_at / -views / -name
                                (проверено живым прогоном: все четыре → 200)
    &sort_by=<поле>&sort_type=desc|asc — второй стиль; sort_by=rating → 422 (!),
                                sort_by=views работает — плагин использует только sort=
    &type=<id>                — 16=TV Сериал, 17=Фильм, 18=Короткометражка,
                                19=Спешл, 20=OVA, 21=ONA, 22=Клип
    &status=<id>              — 1=Онгоинг, 2=Завершён, 3=Анонс
    &fields[]=rate_avg&fields[]=releaseDate   — см. «Поля fields[]»
```

### Поля `fields[]` (живой бисект)

**Валидные:** `summary`, `genres`, `releaseDate`, `background`, `episodes_count`,
`rate_avg` (+ вероятно `rate`).

**Невалидные** (дают 422 «Выбранное значение … ошибочно»):
`releaseDateString`, `status`, `type`, `ageRestriction` — при этом **все они
приходят в ответ по умолчанию**, запрашивать их не нужно.

Ответ (все ответы завёрнуты в `{data: …}`):

```json
{
  "data": [ { "id": 16133, "slug_url": "11--naruto-anime", "...": "..." } ],
  "links": { "next": "https://..." }
}
```

Поля элемента (используемые плагином): `id`, `slug_url`, `rus_name`, `eng_name`,
`name`, `cover.{thumbnail,default,md}`, `rating.average`, `shiki_rate`,
`releaseDate` (`YYYY-MM-DD`), `releaseDateString`, `status.{id,label}`,
`type.{id,label}`, `ageRestriction.{id,label}`, `genres[].name`,
`episodes_count`, `background.url`, `summary` (строка или ProseMirror-документ).

### Карточка тайтла

```
GET /anime/{slug_url}?fields[]=summary&fields[]=genres&fields[]=releaseDate
                     &fields[]=background&fields[]=episodes_count
                     &fields[]=status&fields[]=type&fields[]=rate_avg
```

Ответ — объект тайтла (те же поля, что у элемента каталога, плюс запрошенные).

### Список эпизодов

```
GET /episodes?anime_id={slug_url}
```

Ответ: `{ "data": [ { "id", "number", "season", "name", "item_number", ... } ] }`.

### Детали эпизода (источники видео)

```
GET /episodes/{id}
```

Ответ:

```json
{
  "id": 41924,
  "anime_id": 16133,
  "players": [
    {
      "id": 555,
      "player": "Animelib",
      "team": { "id": 9, "name": "AniLibria.TV", "slug": "anilibriatv" },
      "translation_type": { "id": 2, "label": "Озвучка" },
      "views": 141,
      "video": {
        "quality": [
          { "quality": "1080", "href": "/video/....mp4" },
          { "quality": "720",  "href": "/video/....mp4" }
        ]
      },
      "subtitles": [ { "src": "//....vtt" } ],
      "timecode": [ { "type": "opening", "from": 10, "to": 95 } ]
    },
    {
      "player": "Kodik",
      "src": "//kodik.info/seria/...",
      "translation_type": { "id": 2, "label": "Озвучка" }
    }
  ]
}
```

* **`player: "Animelib"`** — собственный плеер AnimeLib: mp4 360p…2160p.
  **Появляется в ответе только при авторизованным запросе** (без токена API
  отдаёт только Kodik, обычно до 720p).
* `video.quality[].href` — путь к файлу **относительно видео-сервера**
  (см. `/constants?fields[]=videoServers`) либо абсолютный URL.
* `timecode` — разметка опенинга/эндинга для пропуска.
* **`player: "Kodik"`** — внешний плеер; `src` — готовая страница плеера
  (`//kodik.info/seria/...`), пригодная для встраивания в iframe.

### Видео-серверы и справочники

```
GET /constants?fields[]=videoServers&fields[]=types&fields[]=genres
```

`videoServers` — базовые адреса для склейки с относительными `href`:

```json
[
  { "id": "main",        "url": "https://video1.cdnlibs.org/.аs/" },
  { "id": "secondary_1", "url": "https://video2.cdnlibs.org/" },
  { "id": "secondary_2", "url": "https://video1.imglib.info/" }
]
```

> У `main` в URL есть кириллическая буква (`.аs`) — так же, как на сайте.

### Авторизация

```
GET  /auth/me                          → { "id": 42, "username": "..." }  (Bearer)
POST /auth/oauth/token                 → токены (grant_type: authorization_code | refresh_token)
```

Полный OAuth-флоу (auth.lib.social + PKCE + ALTCHA) описан в
[felix-lp/AnimeLib_kodi/auth.py](https://github.com/felix-lp/AnimeLib_kodi).
Плагин его не реализует: пользователь вставляет готовый `access_token`
(и опционально `refresh_token`), плагин при необходимости обновляет access
через `grant_type=refresh_token` (`client_id=1`).

### Отметка просмотра

```
POST /anime/{anime_id}/players/{player_id}/view     (Bearer)
```

Тот же запрос, что шлёт сайт при просмотре серии до конца (~85%).

## Квоты и надёжность

* Авторизованные запросы: **100 запросов в минуту** на аккаунт (затем 429).
  Анонимные — в отдельной квоте.
* Анонимный запрос, получивший 404, можно повторить с токеном (часть тайтлов
  видна только вошедшим пользователям).
* WAF может отвечать 403 при пустом/отсутствующем `Referer`.

## CORS и браузер (факты живого прогона, CI 2026-12-07)

Скрипт `scripts/live-check.js` (GitHub Actions → job `live`, отчёт также
публикуется в ветку `live-reports`):

| Факт | Результат |
|---|---|
| `api.cdnlibs.org` (основной домен) | **403 DDoS-Guard с гео-блоком** для IP дата-центров (`geoblocked.css`); заголовки не влияют |
| `api.lib.social` (зеркало) | **200 + `ACAO: *`** — CORS полностью открыт, preflight 204 с `ACAH: site-id,authorization,accept` |
| Автофоллбэк плагина | при 403/сети на основном домене запрос автоматически повторяется на зеркале (Noty-уведомление, флаг на сессию) |
| Сортировки `sort=-rating/-updated_at/-views/-name` | 200 |
| `GET /episodes?anime_id=` | 200, 220 серий у Naruto |
| `GET /episodes/{id}` анонимно | 200, только Kodik-плееры (5 шт.); нативные `player: Animelib` появляются **только с токеном** |
| `GET /constants` | 200: videoServers = `video1.cdnlibs.org/.аs/`, `video2.cdnlibs.org/`, `video1.imglib.info/` |
| `GET /auth/me` без токена | 401 (корректно) |
| Видео-CDN `video1/video2.cdnlibs.org` | **без Referer → 403**; с **любым** непустым Referer (в т.ч. origin стороннего сайта) → запрос принимается (404 для несуществующего файла = фильтр пройден) |
| Kodik страница плеера | 200, `X-Frame-Options` отсутствует, CSP без `frame-ancestors` → **открывается во встроенном окне** |

Вывод: поиск/авторизация/воспроизведение работают **без сервера** из обычного
браузера; если основной домен закрыт гео-блоком — плагин прозрачно уходит на
зеркало. Серверная часть нужна только для Kodik-прямых ссылок (здесь не
используется — Kodik идёт через iframe).

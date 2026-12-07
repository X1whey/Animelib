/*!
 * AnimeLib for Lampa — полноценный плагин каталога и просмотра AnimeLib
 * Version: __VERSION__
 * Repository: https://github.com/X1whey/Animelib
 * License: MIT
 *
 * Работает исключительно с публичным API AnimeLib (api.cdnlibs.org).
 * Токен пользователя хранится только локально (Lampa.Storage) и отправляется
 * исключительно на адрес API AnimeLib в заголовке Authorization.
 */
(function () {
    'use strict';

    var win = typeof window !== 'undefined' ? window : {};

    /* Защита от повторной загрузки плагина */
    if (win.animelib_plugin_ready) return;
    win.animelib_plugin_ready = true;

    /* Пространство имён плагина (все модули вешаются на него) */
    var AL = {};

/**
 * Кнопка «Смотреть через AnimeLib» в стандартной карточке Lampa.
 *
 * Механизм (проверен по lampa-source):
 *   - Lampa.Listener.follow('full', e) — события страницы карточки;
 *   - e.type === 'complite' — карточка построена (после build, до activity.toggle,
 *     то есть кнопка попадает в collectionSet контроллера full_start);
 *   - e.body — jQuery-обёртка html полной карточки;
 *   - e.data.movie — объект карточки TMDB (title/original_title/name/original_language…).
 *
 * Кнопка добавляется в ряд .full-start-new__buttons рядом со штатными
 * «Смотреть»/«Закладки» и использует их классы — выглядит органично.
 * Срабатывает только на карточках аниме (японский оригинал — как в самом Lampa,
 * см. core/favorite.js: original_language == 'ja' || иероглифы в названии).
 */
AL.cardButton = (function () {

    var BTN = 'animelib-button';

    /** Японский оригинал / иероглифы в названии — признак аниме (как в Lampa). */
    function containsJapanese(text) {
        return /[぀-ヿㇰ-ㇿｦ-ﾟ一-鿿]/.test(String(text || ''));
    }

    function isAnime(movie) {
        if (!movie) return false;

        var original = movie.original_name || movie.original_title || '';
        var title = movie.name || movie.title || '';

        if (movie.original_language === 'ja') return true;
        return containsJapanese(original) || containsJapanese(title);
    }

    function buttonHtml() {
        /* Иконка — sprite-anime из Lampa, встроена инлайном (не зависит от сборки) */
        return $('<div class="full-start__button selector ' + BTN + '">' +
            '<svg viewBox="0 0 39 39" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M4.10938 7.84473L0.540039 11.2682C0.540039 11.2682 11.5933 14.2557 18.8397 14.3477C26.6781 14.4473 38.6752 11.2682 38.6752 11.2682L34.53 7.84473C32.1503 8.76586 25.1138 10.8878 18.8397 10.8021C12.9311 10.7213 6.76589 8.9335 4.10938 7.84473Z" fill="currentColor"/>' +
            '<path d="M10.521 23.8809C12.591 19.2814 13.2995 15.2089 13.395 13.7476L17.2589 14.132C16.9954 15.6892 15.9509 20.2695 13.8811 26.134C11.8113 31.9984 8.41913 36.9621 6.98177 38.7109L4.19629 34.8766C5.442 33.1278 8.45093 28.4803 10.521 23.8809Z" fill="currentColor"/>' +
            '<path d="M29.2622 23.8809C27.1922 19.2814 26.4837 15.2089 26.3882 13.7476L22.5243 14.132C22.7878 15.6892 23.8323 20.2695 25.9021 26.134C27.9719 31.9984 31.3641 36.9621 32.8014 38.7109L35.5869 34.8766C34.3412 33.1278 31.3323 28.4803 29.2622 23.8809Z" fill="currentColor"/>' +
            '<path d="M19.3691 5.729C15.4022 5.729 11.823 3.76481 10.5293 2.78271L13.179 0.495059C14.1612 1.35753 16.9543 2.78271 19.3691 2.78271C21.784 2.78271 24.4579 1.2138 25.2004 0.495059L28.6869 2.78271C27.7287 3.4774 23.3361 5.729 19.3691 5.729Z" fill="currentColor"/>' +
            '<path d="M19.4619 27.8662C15.4949 27.8662 12.6749 26.6323 11.9158 25.9021L13.2718 22.6323C14.254 23.4947 17.047 24.9199 19.4619 24.9199C21.8768 24.9199 24.5507 23.351 25.2932 22.6323L26.6492 25.9021C25.8901 26.6323 23.0449 27.8662 19.4619 27.8662Z" fill="currentColor"/>' +
            '</svg>' +
            '<span>' + Lampa.Lang.translate('animelib_button') + '</span>' +
            '</div>');
    }

    /** Обработчик события полной карточки. */
    function onFull(e) {
        if (!e || e.type !== 'complite') return;

        var movie = e.data && e.data.movie;
        if (!isAnime(movie)) return;

        var body = e.body;
        if (!body || typeof body.find !== 'function') return;

        var row = body.find('.full-start-new__buttons');
        if (!row || !row.length) return;

        /* Один раз на карточку */
        var exists = row.find('.' + BTN);
        if (exists && exists.length) return;

        var btn = buttonHtml();

        btn.on('hover:enter', function () {
            AL.flow.start(movie);
        });

        row.append(btn);
    }

    function init() {
        Lampa.Listener.follow('full', onFull);
    }

    return {
        init: init,
        onFull: onFull,
        isAnime: isAnime
    };
})();

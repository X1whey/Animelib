/**
 * UI-хелперы: карточки, сетки, диалоги, сообщения об ошибках.
 */
AL.ui = (function () {

    function noty(text, style) {
        Lampa.Noty.show(text, style ? { style: style } : undefined);
    }

    /** Сообщение об ошибке сетевого слоя (AL.http). */
    function httpError(err) {
        if (!err) return;

        var message = err.message || '';

        if (!message) {
            if (err.type === 'network') message = Lampa.Lang.translate('animelib_err_network');
            else if (err.status) message = Lampa.Lang.translate('animelib_err_unknown').replace('%s', err.status);
            else message = Lampa.Lang.translate('animelib_err_unknown').replace('%s', 'unknown');
        }

        noty(message, 'error');
    }

    /**
     * Карточка тайтла по шаблону Lampa 'card'.
     * @param {object} m модель из AL.mappers.title
     * @param {function} onEnter колбэк hover:enter
     * @returns {JQuery}
     */
    function card(m, onEnter) {
        var el = Lampa.Template.get('card', {});

        el.find('.card__title').text(m.title || m.original || '');
        el.find('.card__age').text(m.year || '');

        var view = el.find('.card__view');
        var img = el.find('.card__img');

        if (m.rating > 0) {
            var vote = $('<div class="card__vote"></div>');
            vote.text(m.rating >= 10 ? '10' : m.rating.toFixed(1));
            view.append(vote);
        }

        if (m.poster) {
            img.on('load', function () {
                el.addClass('card--loaded');
            });

            img.on('error', function () {
                img.attr('src', './img/img_broken.svg');
            });

            img.attr('src', m.poster);
        } else {
            el.addClass('card--loaded');
        }

        if (onEnter) el.on('hover:enter', onEnter);

        return el;
    }

    /**
     * Добавить сетку карточек в скролл.
     * @param {JQuery|Element} container куда добавлять
     * @param {Array} items модели тайтлов
     * @param {function} onOpen (model) => void
     * @returns {Array} jQuery-элементы карточек
     */
    function appendCards(container, items, onOpen) {
        var added = [];

        items.forEach(function (m) {
            if (!m || !m.slug) return;

            var el = card(m, function () {
                onOpen(m);
            });

            container.append(el);
            added.push(el);
        });

        return added;
    }

    /** Строка-меню для экранов плагина. */
    function line(opts) {
        var el = $('<div class="animelib-line selector"></div>');

        el.append($('<div class="animelib-line__title"></div>').text(opts.title || ''));

        if (opts.value) {
            el.append($('<div class="animelib-line__value"></div>').text(opts.value));
        }

        if (opts.muted) el.addClass('animelib-line--muted');
        if (opts.onEnter) el.on('hover:enter', opts.onEnter);

        return el;
    }

    /** Неинтерактивная подсказка. */
    function hint(text) {
        return $('<div class="animelib-line animelib-line--text"></div>').append(
            $('<div class="animelib-line__title"></div>').text(text)
        );
    }

    /** Заголовок секции. */
    function section(title) {
        return $('<div class="animelib-section"></div>').text(title);
    }

    /**
     * Диалог выбора (с корректным возвратом фокуса в контент).
     */
    function select(title, items, onSelect) {
        Lampa.Select.show({
            title: title,
            items: items,
            onSelect: onSelect,
            onBack: function () {
                Lampa.Controller.toggle('content');
            }
        });
    }

    /** Пустое состояние экрана. */
    function emptyScreen(title, descr) {
        return new Lampa.Empty({
            title: title || Lampa.Lang.translate('empty_title_two'),
            descr: descr || '',
            noicon: false
        });
    }

    return {
        noty: noty,
        httpError: httpError,
        card: card,
        appendCards: appendCards,
        line: line,
        hint: hint,
        section: section,
        select: select,
        emptyScreen: emptyScreen
    };
})();

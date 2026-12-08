/**
 * UI-хелперы: сообщения и диалог выбора.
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

    /** Диалог выбора (с корректным возвратом фокуса в контент). */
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

    return {
        noty: noty,
        httpError: httpError,
        select: select
    };
})();

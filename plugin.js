/* Open the public AnimeLib catalogue from Lampa's side menu. */
(function () {
    'use strict';

    if (window.animelib_lampa_link_added) return;

    var SITE_URL = 'https://animelib.org/ru/catalog';

    function openSite() {
        // Lampa Android exposes its browser bridge through Lampa.Android.
        if (Lampa.Android && typeof Lampa.Android.openBrowser === 'function') {
            Lampa.Android.openBrowser(SITE_URL);
            return;
        }

        // Desktop/web Lampa: this runs directly from a user click, so pop-up
        // blockers normally allow the new tab.
        var tab = window.open(SITE_URL, '_blank');
        if (tab) return;

        if (Lampa.Noty) Lampa.Noty.show('Откройте каталог AnimeLib: ' + SITE_URL);
    }

    function addButton() {
        if (window.animelib_lampa_link_added || !window.Lampa || !Lampa.Menu || !Lampa.Menu.addButton) return;
        window.animelib_lampa_link_added = true;

        Lampa.Menu.addButton(
            '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 1 7l11 5 9-4.09V17h2V7L12 2zm-7 9.18V16l7 4 7-4v-4.82l-7 3.18-7-3.18z"/></svg>',
            'AnimeLib',
            openSite
        );
    }

    if (window.appready) addButton();
    else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') addButton();
        });
    }
})();

/**
 * CSS плагина: вшивается сборщиком из css/style.css по маркеру в строке ниже.
 */
AL.cssText = /*__CSS__*/'';

AL.registerCss = function () {
    if (AL._css_inited) return;
    AL._css_inited = true;

    Lampa.Template.add('animelib_css', '<style>' + AL.cssText + '</style>');
    $('body').append(Lampa.Template.get('animelib_css', {}, true));
};

#!/usr/bin/env node
/**
 * Сборка плагина: склейка src/*.js в один файл animelib.js + вшивание CSS.
 *
 * Использование:  node tools/build.js
 * Результат:      animelib.js (в корне репозитория — адрес для Lampa).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const CSS = path.join(ROOT, 'css', 'style.css');
const OUT = path.join(ROOT, 'animelib.js');

const pkgVersion = (() => {
    try {
        return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || '0.0.0';
    } catch (e) {
        return '1.0.0';
    }
})();

function readVersion() {
    /* Версия берётся из package.json, если он есть, иначе — VERSION-файла/константа */
    const versionFile = path.join(ROOT, 'VERSION');
    try {
        return fs.readFileSync(versionFile, 'utf8').trim() || pkgVersion;
    } catch (e) {
        return pkgVersion;
    }
}

function main() {
    const version = readVersion();

    const files = fs.readdirSync(SRC)
        .filter((name) => name.endsWith('.js'))
        .sort();

    if (!files.length) {
        console.error('build: no source files in src/');
        process.exit(1);
    }

    const css = fs.readFileSync(CSS, 'utf8');

    let bundle = files.map((name) => {
        const code = fs.readFileSync(path.join(SRC, name), 'utf8');
        return '// ' + '='.repeat(76) + '\n// src/' + name + '\n// ' + '='.repeat(76) + '\n\n' + code;
    }).join('\n\n');

    /* Версия */
    bundle = bundle.replace(/__VERSION__/g, version);

    /* CSS: маркер в 12_css.js подменяется строковым литералом */
    const cssLiteral = JSON.stringify(css);
    const markerIndex = bundle.indexOf('/*__CSS__*/');
    if (markerIndex === -1) {
        console.error('build: CSS marker not found');
        process.exit(1);
    }
    /* Заменяем только присваивание: маркер + пустая строка после него */
    bundle = bundle.replace('/*__CSS__*/\'\'', cssLiteral);
    bundle = bundle.replace('/*__CSS__*/""', cssLiteral);

    if (bundle.indexOf('/*__CSS__*/') !== -1) {
        console.error('build: CSS marker left unresolved');
        process.exit(1);
    }

    fs.writeFileSync(OUT, bundle, 'utf8');

    const size = fs.statSync(OUT).size;
    console.log('build: wrote ' + path.relative(ROOT, OUT) + ' (' + size + ' bytes, v' + version + ')');
}

main();

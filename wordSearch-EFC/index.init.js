document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: 'WordSearch', gameIcon: '🔍', rootPath: '../' });
    WordSearchGame.init();

    // Show level on results screen
    const origRender = WordSearchGame._renderResults.bind(WordSearchGame);
    WordSearchGame._renderResults = function(opts) {
        origRender(opts);
        const lvEl = document.getElementById('ws-final-level');
        if (lvEl) lvEl.textContent = this._level;
    };
});

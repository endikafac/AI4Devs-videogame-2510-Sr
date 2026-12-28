document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: 'Irregular Verbs', gameIcon: '🇬🇧', rootPath: '../' });
    EnglishVerbsGame.init();
});
PlatformActions.bind(document, EnglishVerbsGame);

document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: 'Nor-Nori-Nork', gameIcon: '🏔️', rootPath: '../' });
    EuskeraGame.init();
});
PlatformActions.bind(document, EuskeraGame);

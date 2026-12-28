document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });
    PlatformAttempts.mountPage(document.getElementById('main-content'), { rootPath: '' });
});

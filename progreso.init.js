document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });
    PlatformProgress.mountPage(document.getElementById('main-content'), { rootPath: '' });
});

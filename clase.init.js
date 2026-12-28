document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });
    PlatformClassesUI.mountStudent(document.getElementById('main-content'), { rootPath: '' });
});

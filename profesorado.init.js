document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });
    PlatformClassesUI.mountTeacher(document.getElementById('main-content'), { rootPath: '' });
});

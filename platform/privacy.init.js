const TXT = {
    es: { title: 'Tus datos', desc: 'Descarga una copia de tus datos o bórralos por completo (cuenta, estadísticas, ranking y apodo).', exp: 'Descargar mis datos', del: 'Borrar mi cuenta y mis datos', confirm: 'Esto no se puede deshacer. ¿Seguro?', yes: 'Sí, borrar todo', no: 'Cancelar', done: 'Datos borrados. Hasta pronto.', err: 'No se pudo completar. Inténtalo de nuevo.', guest: 'Estás jugando como invitado: tus datos solo están en este dispositivo. Para borrarlos, limpia los datos del sitio en tu navegador. Si inicias sesión, aquí podrás descargarlos o borrarlos.' },
    en: { title: 'Your data', desc: 'Download a copy of your data or erase it completely (account, statistics, ranking and nickname).', exp: 'Download my data', del: 'Delete my account and data', confirm: 'This cannot be undone. Are you sure?', yes: 'Yes, delete everything', no: 'Cancel', done: 'Data deleted. See you soon.', err: 'Could not complete. Please try again.', guest: 'You are playing as a guest: your data only lives on this device. To erase it, clear this site\'s data in your browser. If you sign in, you can download or delete it here.' },
    eu: { title: 'Zure datuak', desc: 'Deskargatu zure datuen kopia bat edo ezabatu guztiz (kontua, estatistikak, sailkapena eta ezizena).', exp: 'Deskargatu nire datuak', del: 'Ezabatu nire kontua eta datuak', confirm: 'Ezin da desegin. Ziur zaude?', yes: 'Bai, ezabatu dena', no: 'Utzi', done: 'Datuak ezabatu dira. Laster arte.', err: 'Ezin izan da osatu. Saiatu berriro.', guest: 'Gonbidatu gisa ari zara jokatzen: zure datuak gailu honetan bakarrik daude. Ezabatzeko, garbitu gune honen datuak nabigatzailean. Saioa hasten baduzu, hemen deskargatu edo ezabatu ahal izango dituzu.' }
};
const $ = id => document.getElementById(id);
const lang = () => (PlatformI18n.currentLanguage || 'es-ES').slice(0, 2);
function render() {
    const l = lang(), t = TXT[l] || TXT.es;
    document.getElementById('html-root').lang = l;
    document.querySelectorAll('[data-l]').forEach(el => el.classList.toggle('on', el.dataset.l === l));
    $('pv-t-title').textContent = t.title; $('pv-t-desc').textContent = t.desc;
    $('pv-export').textContent = t.exp; $('pv-delete').textContent = t.del;
    $('pv-t-confirm').textContent = t.confirm; $('pv-delete-yes').textContent = t.yes; $('pv-delete-no').textContent = t.no;
    $('pv-guest').textContent = t.guest;
}
function msg(k) { $('pv-msg').textContent = (TXT[lang()] || TXT.es)[k]; }
let uid = null;
PlatformAuth.onAuthStateChanged(u => {
    uid = u ? u.uid : null;
    $('pv-actions').hidden = !uid;
    $('pv-guest').hidden = !!uid;
});
$('pv-export').addEventListener('click', async () => {
    try {
        const data = await PlatformIdentity.exportData(uid);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        a.download = 'games-hub-mis-datos.json';
        a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { console.error(e); msg('err'); }
});
$('pv-delete').addEventListener('click', () => { $('pv-confirm-row').hidden = false; });
$('pv-delete-no').addEventListener('click', () => { $('pv-confirm-row').hidden = true; });
$('pv-delete-yes').addEventListener('click', async () => {
    try { await PlatformIdentity.deleteAccount(uid); $('pv-confirm-row').hidden = true; msg('done'); }
    catch (e) { console.error(e); msg('err'); }
});
document.addEventListener('platformLanguageChanged', render);
PlatformHeader.init({ gameName: 'Privacidad', gameIcon: '🔒', rootPath: '../' });
render();

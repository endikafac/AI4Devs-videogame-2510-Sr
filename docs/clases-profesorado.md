# Clases y profesorado (docentes con su alumnado, sin exponer a los niños)

Estado: implementado sobre el backend open source (Postgres + Neon Auth, ver `docs/backend-opensource.md`). Producción sigue en Firebase hasta que el titular cambie el interruptor; con Firebase ninguna pantalla nueva aparece (el bloque de clases de la pantalla Familia y la baldosa del inicio se ocultan, y `profesorado.html` y `clase.html` avisan de que necesitan el servidor abierto).

Este documento no es asesoramiento jurídico. La sección 8 resume el marco español para que el titular lo hable con un delegado de protección de datos o con un abogado antes de ofrecerlo a centros.

## 1. Qué se quiere y principios

Un docente puede usar Games Hub con su clase de forma que los niños queden protegidos:

1. **Solo apodos.** El alumnado de clase no tiene nombre real, ni correo, ni fecha de nacimiento, ni foto en el sistema. La pantalla avisa al docente de que no escriba nombres reales y señala los apodos que lo parecen.
2. **Cada rol ve solo lo suyo.** Un docente nunca ve datos de familia, y una familia nunca ve datos de clase de otros niños.
3. **La familia manda.** Un docente solo ve el progreso de un niño de una familia si el adulto titular lo ha permitido, con alcance elegido, y puede retirarlo en cualquier momento. Efecto inmediato.
4. **Sin notas ni rankings.** El panel de clase reutiliza la agregación de `platform/progress-panel.js` (zonas, estrellas, palabras de ánimo). Los alumnos salen por orden alfabético y nunca se comparan entre sí.
5. **Mínimo privilegio.** Mismo estilo que la fase 1: denegar por defecto, permisos tabla a tabla (y columna a columna cuando hay un secreto), RLS en todas las tablas, políticas recreadas en cada ejecución.

## 2. Roles y alcance

Solo hay tres papeles. No hay "administrador de centro".

| Papel | Cómo se es | Qué ve | Qué nunca ve |
|---|---|---|---|
| Familia (guardian) | Adulto con cuenta Google (ya existía) | Sus hijos, sus códigos, peticiones y permisos que ha dado | Clases, alumnado, otros niños |
| Docente (teacher) | Adulto con cuenta Google que se declara docente (autodeclarado, sin verificar; nota opcional del centro) | Sus clases, su alumnado alias, su progreso, sus tareas; el progreso de niños de familia solo con permiso activo | Datos de adulto, hermanos no elegidos, familias sin permiso, el PIN de nadie |
| Alumno de clase | Código de clase + apodo + PIN, sin cuenta Google | Su fila, su progreso, el nombre de su clase y las tareas de su clase | Compañeros, familias, ranking, cualquier tabla familiar |

Un mismo adulto puede ser familia y docente a la vez: son dos ámbitos separados por las políticas, no se mezclan.

## 3. Modelo de datos (`db/gameshub/migrations/0003_classes.sql`)

| Tabla | Para qué | Notas de privacidad |
|---|---|---|
| `teachers` | Docente (id = usuario de Neon Auth) | `display_name` (40) y `school_note` (80, libre, no verificada) |
| `classes` | Clase: nombre, etapa, código de 6 caracteres, código abierto o cerrado | El código lo genera la base de datos (aleatorio criptográfico, alfabeto sin I, O, 0, 1); nadie lo escribe a mano |
| `class_students` | Alumno alias | Solo `alias` (16), `avatar` (emoji), `pin` (hash PBKDF2 con sal), `auth_id` (lo pone el servicio de acceso), xp. No hay columna para nombre, correo ni nacimiento. Alias único por clase sin distinguir mayúsculas |
| `student_game_stats` | Progreso del alumno (misma forma que el de los niños de familia) | Solo lo escribe el propio alumno; el docente de la clase lo lee |
| `class_links` | Código de vinculación (8 caracteres, 14 días) de un alumno con un niño de familia | El docente no ve `owner_id` ni `pid` |
| `access_requests` | Petición de un docente a una familia con su código de compartir | El docente no ve `owner_id` |
| `family_codes` | Código de compartir de la familia (8 caracteres, regenerable) | Por sí solo no da acceso a nada |
| `consents` | Permisos: quién, qué alcance, cuándo, hasta cuándo | Fuente de verdad de lo que un docente puede leer; solo se escribe con funciones |
| `assignments` | Tarea de la semana: juego + nivel, texto de lectura o libro | Una sugerencia, no un examen |
| `rate_limits` | Intentos fallidos (PIN, códigos) | Sin ningún permiso para clientes |

Funciones relevantes (todas `security definer` con `search_path` fijo, `revoke` a PUBLIC y `grant` una a una): `rotate_class_code`, `create_link_code`, `end_link`, `request_family_access`, `family_code`, `my_access_requests`, `answer_access_request`, `accept_link`, `my_consents`, `set_consent_scope`, `revoke_consent`, `teacher_consented`, `teacher_consent_stats`, `teacher_release`, `kid_assignments`, `student_context`, `student_bump`, `set_student_pin`, `export_my_class_data`, y `delete_my_data` (sustituye a la de 0002 y cubre todo lo nuevo).

Decisiones de diseño que importan:

- **El docente nunca lee tablas familiares.** Ni siquiera con permiso: lee a través de `teacher_consented()` y `teacher_consent_stats()`, que devuelven solo estadísticas de los niños con permiso activo y alcance `progress`, sin `owner_id`, sin `pid`, y sin el apodo del niño cuando el permiso viene de un código de vinculación (el docente ya tiene su alias de clase). Revocar es efectivo en la siguiente lectura porque cada lectura comprueba `revoked_at`.
- **Los alumnos no pueden tocar la parte familiar.** Políticas `RESTRICTIVE` (`no_students_*`) cierran a una sesión de alumno `adults`, `players`, sus estadísticas, `guardians`, `invites`, `nicknames` y `leaderboard`. Un alumno no entra en rankings.
- **Los fallos se cuentan sin lanzar excepción.** `request_family_access`, `accept_link` y `student_login_begin` responden `{ok:false}` en lugar de fallar, porque una excepción deshace la transacción y con ella el contador de intentos.
- **Menores de 14 años.** Un permiso solo lo da la persona titular de la cuenta (`owner_id`), nunca un co-tutor con rol de edición.
- **Borrar y exportar.** `delete_my_data` borra la fila de docente (en cascada clases, alumnado y su progreso, tareas, vínculos, peticiones y los permisos que tenía) y todo lo familiar (permisos dados, peticiones recibidas, código de compartir). Quitar un alumno o una clase **revoca** el permiso (no lo borra), para que la familia conserve su historial. Borrar a un niño corta sus vínculos. `export_my_class_data` devuelve al docente su clase (alias, progreso, tareas, peticiones, permisos que tiene, sin PIN ni hashes) y a la familia sus permisos dados, peticiones recibidas y código de compartir.
- **Límites contra abuso**: 20 clases por docente, 40 alumnos por clase, 60 tareas por clase (error `54000`).

## 4. Cómo entra un alumno sin cuenta Google

### El problema

La Data API de Neon solo acepta JWT firmados por Neon Auth y ejecuta cada consulta como `authenticated` con `auth.uid()` del JWT. Un niño sin cuenta Google no tiene JWT. Con solo el PIN en el navegador no hay autenticación real: cualquiera podría escribir en la base de datos con otra identidad. Verificar el PIN dentro de Postgres tampoco sirve: PBKDF2 con 100 000 iteraciones no se calcula en SQL, y aunque se pudiera, quien llama sin JWT tiene el rol anónimo y la Data API no le dejaría llegar.

### Lo que hace este repositorio (implementado y probado)

El lado SQL y el lado cliente están completos; falta solo el servicio intermedio de la sección siguiente.

1. **El docente fija el PIN** en su navegador: `PlatformFirestore.hashPin` (PBKDF2-SHA256, sal aleatoria, 100 000 iteraciones). Solo viaja el registro `{v, alg, iter, salt, hash}`; los cuatro dígitos no salen de esa función. La columna `pin` pasa la misma validación `valid_pin` que el PIN de un niño de familia. El docente no puede leer la columna (permiso por columna), solo `has_pin`.
2. **Funciones SQL para el servicio de acceso** (rol propio `gameshub_classlogin`, sin acceso a tablas, tres funciones):
   - `class_roster(código)`: apodo y avatar de los alumnos con PIN de una clase con código abierto. Devuelve `null` igual para código inexistente y cerrado.
   - `student_login_begin(código, alumno)`: cuenta el intento **antes** de comprobar el PIN y bloquea tras 5 intentos en 15 minutos (por alumno); si no está bloqueado, devuelve el registro del PIN al servicio y nada más. Un servicio que no informe del resultado igualmente paga el intento.
   - `student_login_ok(alumno, auth_id)`: PIN correcto: borra el contador y vincula el alumno a una identidad de Neon Auth, una sola vez (no se puede reasignar).
3. **Sesión de alumno en el cliente** (`platform/backend-pg.js`): `startStudentSession(token, expira, alumno)` guarda el token solo en `sessionStorage` de la pestaña, el cliente usa ese token para la Data API y **nunca intenta refrescar una sesión de Google**; cuando caduca la sesión termina y hay que repetir el PIN. En modo alumno, `PlatformFirestore` escribe solo en `student_game_stats`, usa `student_bump` y no toca marcador, familias ni jugadores. `PlatformAuth` recibe un usuario con `isStudent` y la identidad (`needsSetup`) nunca se le pide.
4. **Servicio de referencia**: `scripts/class-login-handler.mjs` contiene `handleRoster` y `handleLogin` como funciones puras con dependencias inyectadas, con pruebas (`tests/unit/classes.test.mjs`). Verifica el PIN con las mismas reglas que el navegador y responde igual (401) a código incorrecto, alumno incorrecto, PIN incorrecto y alumno sin PIN.
5. **Cliente del servicio**: `PlatformClasses.loginClient(url)`. Peticiones sin cookies (`credentials: 'omit'`), el PIN solo en el cuerpo de un POST, nunca en una URL.

### Fase 2: lo que necesita un servidor (especificación)

Un servicio pequeño y sin estado, por ejemplo una función serverless en Vercel o Cloudflare, con dos rutas que envuelven `handleRoster` y `handleLogin`:

```
GET  {classLoginUrl}/roster?code=ABCDEF
       200 { class_name, students: [{ id, alias, avatar }] }   404 (código inexistente o cerrado)
POST {classLoginUrl}/login   { code, student, pin }
       200 { token, expires_in: 7200, student: { id, alias, avatar, class_id, class_name } }
       401 { error: "invalid" }   429 { error: "locked", retry_after }   400
```

Lo que debe hacer, en este orden:

1. **Base de datos**: conexión con el rol `gameshub_classlogin` (se crea a mano en la consola de Neon con contraseña propia; la contraseña va en una variable de entorno del servicio, nunca en el repositorio ni en la línea de comandos). Solo ejecuta `class_roster`, `student_login_begin` y `student_login_ok`.
2. **Identidad**: la primera vez que un alumno acierta, el servicio crea en Neon Auth un usuario **sin correo** (nombre vacío, correo sintético no entregable o campo vacío si el plugin lo admite) y guarda su id con `student_login_ok`. Las siguientes veces reutiliza `auth_id`.
3. **Token**: pide a Neon Auth una sesión corta de ese usuario y devuelve su JWT con duración de dos horas. Opciones a validar en la consola de Neon antes de implementar (no se han podido comprobar desde este repositorio): el plugin de administración de Better Auth para crear usuarios y suplantar sesión, o el endpoint de JWT con el usuario creado. Si Neon no permitiera emitir un JWT para un usuario sin sesión de inicio de sesión, la alternativa es registrar el JWKS de una clave propia del servicio como segundo proveedor en la Data API, con las mismas notas `sub` = `auth_id`, o autoalojar PostgREST.
4. **Límites de abuso fuera de la base de datos**: limitación por IP (por ejemplo 30 peticiones por minuto a `/roster` y 10 a `/login`), porque el contador SQL protege a cada alumno pero no impide probar muchos códigos de clase. CORS solo para el origen de la web. Sin cookies. Sin registrar el cuerpo de las peticiones.
5. **Despliegue**: añadir el host del servicio a `connect-src` en `firebase.json`, rellenar `neon.classLoginUrl` en `platform/backend-config.js`, y en Neon Auth confirmar que los usuarios sin correo no pueden entrar por ninguna otra vía (sin Google, sin enlace mágico).

Hasta que ese servicio exista, `neon.classLoginUrl` está vacío y `clase.html` explica que la entrada con código aún no está activa. Todo lo demás (docentes, clases, alias, PIN, vínculos con familias, tareas, panel) funciona con el backend abierto.

**Riesgo asumido**: un PIN de cuatro dígitos tiene 10 000 combinaciones. La protección real es el bloqueo (5 intentos por 15 minutos y alumno) y que el registro del PIN solo lo lee el servicio. Es una cerradura de aula, no seguridad de cuenta, como el PIN de los niños de familia.

## 5. Vincular con familias

Dos caminos, ambos terminan en una fila de `consents` que la familia puede ver y retirar:

1. **El docente ofrece, la familia vincula.** El docente genera un código de vinculación para un alumno (8 caracteres, 14 días, un solo uso). La familia lo escribe en la pantalla Familia, elige a su hijo o hija y qué puede ver el docente: `progress` (juegos, tiempo y zonas) y, opcionalmente, `assignments` (las tareas de la clase en el inicio del niño). El docente ve el progreso de casa junto al de clase, con el alias de clase.
2. **El docente pide, la familia acepta.** La familia genera su código de compartir (botón "Tu código para compartir") y se lo da al docente. El docente envía una petición; la familia la ve en Familia con quién la hace (nombre y nota del centro, marcados como **no verificados**), elige qué hijos y qué alcance (nunca más de lo pedido) y acepta o rechaza. Un código incorrecto no revela nada y tras 10 fallos por hora se bloquea.

La familia ve en todo momento "quién puede ver qué, desde cuándo" y, para los retirados, "ya no ve a X, retirado el día Y". Puede estrechar el alcance o retirar el permiso con efecto inmediato. El docente también puede dejar de ver (`teacher_release`, `end_link`), lo que revoca el permiso.

Qué nunca llega al docente: apodos de hermanos no elegidos, datos del adulto (correo, nombre), identificadores internos, el hash del PIN.

## 6. Pantallas e integración

| Pieza | Archivo | Notas |
|---|---|---|
| Pantalla del docente | `profesorado.html` | Declaración como docente, clases, código (cambiar, cerrar, abrir), alumnado (uno y lista, apodos de animales sugeridos, PIN al azar mostrado una sola vez, reiniciar PIN, quitar), panel, familias, tareas |
| Entrada del alumno | `clase.html` | Código de clase, selector de apodo con avatar, PIN, tarea de la semana |
| Bloque en Familia | `platform/identity.js` (`_classesSection`) + `platform/classes-ui.js` (`guardianSection`) | Solo con el backend abierto |
| Baldosa del inicio | `PlatformClassesUI.mountHubTile()` | **Pendiente de integrar** (ver abajo) |
| Textos | `platform/i18n-classes.js` | es, en, eu, gl, ca, fr, sin rayas largas |
| Lógica y acceso a datos | `platform/classes.js` | Funciones puras con pruebas y `createApi` sobre el cliente Neon |

Para activar la baldosa "Entrar a mi clase" y la tarea de la semana en el inicio (no se ha tocado `index.html` ni `sw.js` en este trabajo), añadir en `index.html` tras los scripts de la plataforma:

```html
<script src="platform/backend-config.js"></script>   <!-- y backend-pg.js, antes de auth.js -->
<script src="platform/i18n-classes.js"></script>
<script src="platform/classes.js"></script>
<script src="platform/classes-ui.js"></script>
<script>document.addEventListener('DOMContentLoaded', () => PlatformClassesUI.mountHubTile({ rootPath: '' }));</script>
```

y añadir a la lista de precacheado de `sw.js`: `/profesorado.html`, `/clase.html`, `/platform/i18n-classes.js`, `/platform/classes.js`, `/platform/classes-ui.js`. Con Firebase como backend `mountHubTile` no hace nada.

## 7. Decisiones de privacidad tomadas

- Alias y PIN: no se guarda nada personal del alumno; aun así se tratan como datos personales (el docente sabe quién es "Zorro 3").
- El progreso de clase y el de casa se muestran separados y nunca se mezclan en un número.
- El panel no ofrece ordenar por resultado, ni "mejor de la clase", ni comparar niños.
- El docente declara su papel; el centro es un texto libre no verificado, y la familia lo ve con esa advertencia. Verificación real (por ejemplo dominio del centro) queda como mejora.
- Un permiso lo da el titular de la cuenta; un co-tutor con rol de edición no puede darlo ni retirarlo.
- Los permisos retirados se conservan como historial para la familia hasta que borre al niño o su cuenta.
- El token de alumno vive en la pestaña y caduca a las dos horas.
- Sin analítica con identificadores de alumnos; los alumnos no escriben en el marcador.

## 8. Contexto legal en España (orientativo, no es asesoramiento)

Para hablarlo con un delegado de protección de datos (DPD) o un abogado. Las referencias son las que hay que revisar, no una conclusión.

- **RGPD** (Reglamento UE 2016/679): principios de minimización y limitación de la finalidad (art. 5), bases de legitimación (art. 6), condiciones aplicables al consentimiento de menores (art. 8), información y derechos (arts. 12 a 22), protección de datos desde el diseño y por defecto (art. 25), responsable y encargado (arts. 24, 26, 28), seguridad (art. 32), notificación de brechas (arts. 33 y 34) y evaluación de impacto (art. 35).
- **LOPDGDD** (Ley Orgánica 3/2018): el **art. 7** fija en **14 años** la edad a partir de la cual un menor puede consentir por sí mismo el tratamiento de sus datos; por debajo, consiente quien tenga la patria potestad o la tutela. Los arts. 84 y 92 tratan de la protección de los menores en internet y de sus datos en servicios de la sociedad de la información. Verificar también la disposición adicional sobre datos de alumnos de la Ley Orgánica de Educación (LOE, redacción LOMLOE) para qué datos pueden recoger los centros.
- **Papeles**: cuando el centro decide usar Games Hub con su alumnado, el **centro es el responsable del tratamiento** (decide fines y medios, normalmente por su misión educativa, no por consentimiento) y **la aplicación actúa como encargada** (art. 28). Es obligatorio un **contrato o acuerdo de encargo del tratamiento** (DPA) por escrito con cada centro: objeto y duración, tipo de datos (apodos, progreso de juego), categorías de interesados (menores), instrucciones del responsable, confidencialidad, medidas de seguridad, subencargados (Neon como proveedor de base de datos, el hosting de la web, el servicio de acceso de la fase 2), asistencia en el ejercicio de derechos, notificación de brechas sin dilación, y devolución o supresión al terminar.
- **Cuando una familia usa la app por su cuenta** el titular de Games Hub es el responsable de esos datos (la situación ya documentada en `docs/backend-opensource.md`, apartado 1.1). Cuando una familia **vincula** a su hijo con una clase, el permiso es de la familia (consentimiento revocable, art. 6.1.a); el docente o el centro reciben solo el alcance elegido. Para menores de 14 años lo da siempre un adulto titular: la aplicación no ofrece ninguna vía para que un menor lo dé por sí mismo.
- **Un docente por su cuenta**, sin autorización de su centro, no es una base sólida: lo prudente es que el centro (dirección) apruebe el uso y firme el acuerdo, y que informe a las familias.
- **Evaluación de impacto (art. 35)** y registro de actividades de tratamiento (art. 30): lo habitual es que el centro las valore al tratar datos de menores con un servicio nuevo; conviene aportarle esta documentación y el inventario de datos de la sección 3.
- **Ubicación de los datos**: comprobar la región elegida en Neon (preferible la UE) y las cláusulas si algún subencargado está fuera del EEE.
- **Derechos**: acceso y portabilidad (`export_my_class_data`) y supresión (`delete_my_data`) cubren al docente y a la familia; los derechos de un alumno los atiende el centro como responsable, con ayuda del encargado.
- **Plazos de conservación**: no hay borrado automático al terminar el curso. Es una decisión pendiente (sección 10).

Decisión para el titular antes de ofrecerlo a centros: cargar una plantilla de acuerdo de encargo revisada por un profesional, y publicar un aviso de privacidad específico para centros (en `platform/privacy.html`, hoy dirigido a familias).

## 9. Pruebas

| Prueba | Qué cubre |
|---|---|
| `tests/back-pg/classes.pg.test.mjs` (PGlite) | El docente ve solo sus clases y a los alumnos con permiso, revocar quita el acceso al instante, una familia no ve datos de clase, un docente no lee a un niño sin petición aceptada, un extraño no lee nada, una sesión de alumno solo escribe su progreso y no puede crear identidad familiar, límite del PIN, rotación y cierre del código, alias, borrado en cascada y exportación, permisos y que reaplicarlos no los reabre, y una **comprobación por mutación** (rompe seis protecciones en una base nueva y exige que la prueba correspondiente falle) |
| `tests/unit/classes.test.mjs` | Textos en seis idiomas sin rayas largas, validación de alias y listas, códigos, tareas, panel, capa de datos con cliente simulado (el PIN nunca sale en claro), cliente de acceso, modo alumno del adaptador, y el servicio de referencia |
| `tests/front/classes.test.mjs` | Pantalla del docente, entrada del alumno, bloque de Familia y baldosa del inicio con backend simulado, Chrome con `serviceWorkers: 'block'`, 390x844 y 1280x800, sin errores de consola ni desplazamiento horizontal |

## 10. Pendientes y decisiones para el titular

1. **Servicio de acceso de la fase 2** (sección 4). Sin él los alumnos no pueden entrar con el código; es lo único que falta para el flujo completo. Hay que validar en la consola de Neon cómo emitir un JWT de usuario sin correo.
2. **Verificación del docente.** Hoy es autodeclarada. Opciones: dominio de correo del centro, o alta manual por el titular, o aprobación de la dirección del centro.
3. **Borrado automático** de clases tras un periodo de inactividad (por ejemplo 12 meses) o a final de curso.
4. **Acuerdo de encargo y aviso de privacidad para centros** (sección 8).
5. **Integrar la baldosa en `index.html` y `sw.js`** (sección 6), cuando se cambie a Neon.
6. **Fotos o nombres de alumnos**: no se ofrecen y se recomienda no hacerlo nunca.
7. **Co-tutores** con rol de edición no pueden dar permisos a docentes; decidir si se quiere permitir.

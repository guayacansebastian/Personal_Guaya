/**
 * Recibe las respuestas del formulario y las agrega como tabla a un archivo
 * Markdown del repositorio de GitHub.
 *
 * Se pega en https://script.google.com y se publica como aplicación web.
 * El token de GitHub NO va aquí: va en Configuración del proyecto →
 * Propiedades de la secuencia de comandos → GITHUB_TOKEN.
 */
const REPO = 'guayacansebastian/Personal_Guaya';
const BRANCH = 'main';
const FILE = 'respuestas/respuestas.md';
const ZONA = 'America/Bogota';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 30000) return json_({ ok: false, error: 'demasiado largo' });
    const data = JSON.parse(raw);
    if (!Array.isArray(data.respuestas) || !data.respuestas.length) return json_({ ok: false, error: 'sin respuestas' });

    const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
    const url = 'https://api.github.com/repos/' + REPO + '/contents/' + FILE;
    const headers = {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };

    // Lee el archivo actual (si existe) para agregar al final
    let sha = null;
    let actual = '# Respuestas de Angie Valeria 💛\n';
    const r = UrlFetchApp.fetch(url + '?ref=' + BRANCH, { headers: headers, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) {
      const j = JSON.parse(r.getContentText());
      sha = j.sha;
      actual = Utilities.newBlob(Utilities.base64Decode(j.content.replace(/\n/g, ''))).getDataAsString('UTF-8');
    }

    const fecha = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm');
    const celda = s => String(s).slice(0, 2000).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
    const tabla = '\n## ' + fecha + '\n\n| Pregunta | Respuesta |\n|---|---|\n' +
      data.respuestas.map(p => '| ' + celda(p[0]) + ' | ' + celda(p[1]) + ' |').join('\n') + '\n';

    const body = {
      message: 'Nuevas respuestas ' + fecha,
      content: Utilities.base64Encode(actual + tabla, Utilities.Charset.UTF_8),
      branch: BRANCH
    };
    if (sha) body.sha = sha;

    const w = UrlFetchApp.fetch(url, {
      method: 'put', contentType: 'application/json', headers: headers,
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
    const ok = w.getResponseCode() < 300;
    return json_(ok ? { ok: true } : { ok: false, error: 'GitHub ' + w.getResponseCode() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Ejecuta esta función una vez desde el editor para probar que el token funciona.
function prueba() {
  const res = doPost({ postData: { contents: JSON.stringify({ respuestas: [['Prueba', 'Funciona ✅']] }) } });
  Logger.log(res.getContent());
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

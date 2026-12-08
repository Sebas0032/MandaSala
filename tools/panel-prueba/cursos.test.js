'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const panel = path.join(__dirname, '../../panel');
const toeic = 'TOEIC® Official Learning and Preparation Course 1';
const beginners = 'UPB Beginners 2';
const repo = '/repos/Sebas0032/MandaSala';
const ahora = new Date().toISOString();
const comentario = (id, datos) => ({
  id,
  body: `<!-- datos:${Buffer.from(JSON.stringify({ hora: ahora, ...datos })).toString('base64')} -->`
});

async function probar() {
  const dom = new JSDOM(fs.readFileSync(path.join(panel, 'index.html'), 'utf8'), {
    url: 'https://panel.example.test/', runScripts: 'outside-only'
  });
  const w = dom.window, d = w.document, pedidos = [];
  const $ = selector => d.querySelector(selector);
  const enviar = f => f.onsubmit({ target: f, preventDefault() {} });
  const nom = (f, name) => f.elements.namedItem(name);
  const abrirOpciones = () => $('.cuenta[data-id="1"] [data-a="mas"]').click();
  const confirmarClave = async () => {
    const f = $('#f-clave');
    nom(f, 'c').value = 'clave-de-prueba';
    await enviar(f);
    await new Promise(resolve => setImmediate(resolve));
  };
  const caja = { token: 'token-de-prueba', lista: ['usuario clave-de-prueba Cuenta', 'otro clave-de-prueba Otra'] };
  w.Cripto = { descifrar: async () => JSON.stringify(caja) };
  w.TextDecoder = TextDecoder;
  w.localStorage.setItem('edpanel:v1', JSON.stringify({ repo: 'Sebas0032/MandaSala', caja: {}, visto: true }));

  // JSDOM omite algunas propiedades de formularios y botones implementadas en Chrome.
  Object.defineProperty(w.HTMLFormElement.prototype, 'c', { get() { return nom(this, 'c'); } });
  Object.defineProperty(w.HTMLFormElement.prototype, 'clave', { get() { return nom(this, 'clave'); } });
  Object.defineProperty(w.HTMLFormElement.prototype, 'tokenNuevo', { get() { return nom(this, 'tokenNuevo'); } });
  w.fetch = async (url, opts) => {
    const ruta = new URL(url).pathname.slice(repo.length);
    if (opts.method === 'POST') pedidos.push(JSON.parse(opts.body));
    let cuerpo;
    if (ruta === '/issues') cuerpo = [{ number: 1, title: '📊 Tablero del bot (se actualiza solo mientras corre la nube)' }];
    if (ruta === '/issues/1/comments') cuerpo = [
      comentario(1, { cuenta: '1', nombre: 'Cuenta', curso: beginners, comp: 100, avg: 100, estado: 'fin' }),
      comentario(2, { cuenta: '1', tipo: 'cursos', cursos: [beginners, toeic] }),
      comentario(3, { cuenta: '2', tipo: 'cursos', cursos: ['UPB Intermediate 1'] })
    ];
    if (ruta === '/actions/workflows/nube.yml/runs') cuerpo = { workflow_runs: [] };
    if (ruta === '/actions/secrets') cuerpo = { secrets: [] };
    return { ok: true, status: opts.method === 'POST' ? 204 : 200, text: async () => JSON.stringify(cuerpo || {}) };
  };
  try {
    w.eval(fs.readFileSync(path.join(panel, 'app.js'), 'utf8'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    const f = $('#f-abrir');
    nom(f, 'clave').value = 'clave-de-prueba';
    await enviar(f);
    await new Promise(resolve => setImmediate(resolve));

    assert($('.cuenta[data-id="1"]').classList.contains('perfecta'));
    abrirOpciones();
    assert.deepEqual([...$('#cuenta-curso').options].map(o => o.value), ['', beginners, toeic]);
    $('#cuenta-curso').value = toeic;
    $('#cuenta-curso').dispatchEvent(new w.Event('change', { bubbles: true }));
    assert.equal(JSON.parse(w.localStorage.getItem('edpanel:v1')).porCuenta['1'].curso, toeic);
    assert(!$('.cuenta[data-id="1"]').classList.contains('perfecta'));
    assert.match($('.cuenta[data-id="1"] .ahora').textContent, /Sin datos/);
    assert.match($('#resumen-curso').textContent, /TOEIC/);

    $('[data-m="auditoria"]').click();
    await confirmarClave();
    assert.equal(pedidos.at(-1).inputs.modo, 'auditoria');
    assert.deepEqual(JSON.parse(pedidos.at(-1).inputs.curso), { 1: toeic });

    $('.cuenta[data-id="1"] .marca').click();
    $('.cuenta[data-id="2"] .marca').click();
    $('#b-correr-sel').click();
    await confirmarClave();
    assert.equal(pedidos.at(-1).inputs.cuentas, '1,2');
    assert.deepEqual(JSON.parse(pedidos.at(-1).inputs.curso), { 1: toeic });

    abrirOpciones();
    $('[data-buscar-cursos]').click();
    await confirmarClave();
    assert.equal(pedidos.at(-1).inputs.modo, 'cursos');
    assert(!('curso' in pedidos.at(-1).inputs));
    console.log('✓ panel: muestra y guarda el curso por cuenta, separa porcentajes y envía la elección');
  } finally {
    w.close();
  }
}

probar().catch(error => { console.error(error); process.exitCode = 1; });

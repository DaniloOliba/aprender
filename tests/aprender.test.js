// Correr con: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { aplicar, COMANDO } = require('../hooks/aprender.js');

const HOOK = path.join(__dirname, '..', 'hooks', 'aprender.js');

test('sin argumentos prende en nivel alto', () => {
  assert.deepStrictEqual(aplicar(null, ''), { nivel: 'alto' });
});

test('sin argumentos no pisa el nivel ya elegido', () => {
  assert.deepStrictEqual(aplicar({ nivel: 'medio' }, ''), { nivel: 'medio' });
});

test('nivel y escenario en cualquier orden', () => {
  const esperado = { nivel: 'medio', escenario: 'estudio' };
  assert.deepStrictEqual(aplicar(null, 'medio estudio Docker'), esperado);
  assert.deepStrictEqual(aplicar(null, 'estudio medio Docker'), esperado);
});

test('un tema que empieza igual que un nivel no se confunde', () => {
  assert.deepStrictEqual(aplicar(null, 'bajorrelieve'), { nivel: 'alto' });
});

test('bajo con un archivo es solo para ese archivo', () => {
  assert.deepStrictEqual(aplicar({ nivel: 'alto' }, 'bajo src/pagos.ts'), {
    nivel: 'alto',
    foco: 'src/pagos.ts',
  });
});

test('bajo solo cambia toda la sesión y saca el foco', () => {
  assert.deepStrictEqual(aplicar({ nivel: 'alto', foco: 'x' }, 'bajo'), { nivel: 'bajo' });
});

test('off apaga y estado no cambia nada', () => {
  assert.strictEqual(aplicar({ nivel: 'alto' }, 'off'), null);
  assert.deepStrictEqual(aplicar({ nivel: 'medio' }, 'estado'), { nivel: 'medio' });
  assert.strictEqual(aplicar(null, 'estado'), null);
});

test('solo reconoce su propio comando', () => {
  assert.ok(COMANDO.test('/aprender'));
  assert.ok(COMANDO.test('/aprender:aprender medio'));
  assert.ok(!COMANDO.test('/aprender-otra-cosa'));
  assert.ok(!COMANDO.test('quiero /aprender algo'));
});

test('recuerda el modo por sesión hasta que se apaga', () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'aprender-'));
  const enviar = (session_id, prompt, hook_event_name = 'UserPromptSubmit') => {
    const r = spawnSync(process.execPath, [HOOK], {
      input: JSON.stringify({ session_id, prompt, hook_event_name }),
      env: { ...process.env, CLAUDE_PLUGIN_DATA: datos },
      encoding: 'utf8',
    });
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.stderr, '');
    return r.stdout;
  };
  assert.strictEqual(enviar('a', 'hola'), '');
  enviar('a', '/aprender:aprender medio', 'UserPromptExpansion');
  assert.match(enviar('a', 'hola'), /nivel medio/);
  assert.strictEqual(enviar('b', 'hola'), '');
  assert.match(enviar('a', '/aprender off', 'UserPromptExpansion'), /apagado/);
  assert.strictEqual(enviar('a', 'hola'), '');
  fs.rmSync(datos, { recursive: true });
});

test('recuerda guardar la memoria solo si hay carpeta de notas', () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'aprender-'));
  const enviar = (prompt, notas) => spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ session_id: 'a', prompt, hook_event_name: 'UserPromptSubmit' }),
    env: { ...process.env, CLAUDE_PLUGIN_DATA: datos, CLAUDE_PLUGIN_OPTION_CEREBRO: notas },
    encoding: 'utf8',
  }).stdout;
  enviar('/aprender', '');
  assert.match(enviar('hola', '/mis/notas'), /memoria en \/mis\/notas/);
  assert.doesNotMatch(enviar('hola', ''), /memoria/);
  fs.rmSync(datos, { recursive: true });
});

test('una entrada rota no traba el mensaje', () => {
  const r = spawnSync(process.execPath, [HOOK], { input: 'no es json', encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, '');
});

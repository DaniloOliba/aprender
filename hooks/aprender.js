// Guarda si el modo aprender está prendido en cada sesión y, mientras lo esté,
// le recuerda a Claude las reglas en cada mensaje. Sin esto, en sesiones largas
// el modo se diluye y Claude vuelve a resolver todo solo.
const fs = require('fs');
const os = require('os');
const path = require('path');

const NIVELES = ['alto', 'medio', 'bajo'];
const ESCENARIOS = ['estudio', 'trabajo', 'repaso'];
const COMANDO = /^\s*\/(?:aprender:)?aprender(?![\w:-])([\s\S]*)$/;
const DIAS_QUE_SE_GUARDA = 30;

// Devuelve el estado nuevo, o null si el modo queda apagado.
function aplicar(previo, args) {
  const palabras = args.trim().split(/\s+/).filter(Boolean);
  const primera = (palabras[0] || '').toLowerCase();
  if (primera === 'off') return null;
  if (primera === 'estado') return previo;

  const estado = previo ? { ...previo } : { nivel: 'alto' };
  let nivel = null;
  while (palabras.length) {
    const palabra = palabras[0].toLowerCase();
    if (!nivel && NIVELES.includes(palabra)) nivel = palabra;
    else if (ESCENARIOS.includes(palabra)) estado.escenario = palabra;
    else break;
    palabras.shift();
  }

  const tema = palabras.join(' ').slice(0, 200);
  if (nivel === 'bajo' && tema) {
    // "bajo <algo>" baja el nivel solo para eso; el resto sigue como estaba.
    estado.foco = tema;
  } else if (nivel) {
    estado.nivel = nivel;
    delete estado.foco;
  }
  return estado;
}

function describir(estado) {
  if (!estado) return 'apagado';
  const partes = [`prendido, nivel ${estado.nivel}`];
  if (estado.escenario) partes.push(`escenario ${estado.escenario}`);
  if (estado.foco) partes.push(`nivel bajo solo para «${estado.foco}»`);
  return partes.join(', ');
}

function recordatorio(estado, rutaSkill, carpetaNotas) {
  return [
    `Modo aprender ${describir(estado)}.`,
    'Mensajes cortos, con una sola pregunta abierta, y esperá la respuesta.',
    'Frená en las decisiones (entender el pedido, elegir el enfoque, un imprevisto, el cierre); lo mecánico hacelo sin preguntar.',
    'El usuario propone primero: no adelantes tu respuesta ni le des opciones para elegir.',
    'Si no le sale, repreguntá más simple hasta que lo entienda o pida avanzar.',
    'Esto vale aunque el estilo de salida pida no hacer preguntas.',
    carpetaNotas && `Cuando se cierre la tarea o el tema, actualizá la nota de memoria en ${carpetaNotas} antes de responder.`,
    `Si las reglas completas no están en la conversación, leelas en ${rutaSkill}`,
  ].filter(Boolean).join(' ');
}

function leer(archivo) {
  try {
    return JSON.parse(fs.readFileSync(archivo, 'utf8'));
  } catch {
    return null;
  }
}

function guardar(archivo, estado) {
  if (!estado) {
    fs.rmSync(archivo, { force: true });
    return;
  }
  const carpeta = path.dirname(archivo);
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(archivo, JSON.stringify(estado));

  const limite = Date.now() - DIAS_QUE_SE_GUARDA * 24 * 60 * 60 * 1000;
  for (const nombre of fs.readdirSync(carpeta)) {
    const otro = path.join(carpeta, nombre);
    if (fs.statSync(otro).mtimeMs < limite) fs.rmSync(otro, { force: true });
  }
}

function main() {
  const entrada = JSON.parse(fs.readFileSync(0, 'utf8'));
  const datos = process.env.CLAUDE_PLUGIN_DATA || path.join(os.homedir(), '.claude', 'aprender');
  const sesion = String(entrada.session_id || '').replace(/[^\w-]/g, '');
  if (!sesion) return;
  const archivo = path.join(datos, 'sesiones', `${sesion}.json`);
  const previo = leer(archivo);
  const evento = entrada.hook_event_name;

  const comando = COMANDO.exec(entrada.prompt || '');
  let contexto = '';
  if (comando) {
    const estado = aplicar(previo, comando[1]);
    guardar(archivo, estado);
    if (evento === 'UserPromptExpansion') contexto = `Modo aprender: ${describir(estado)}.`;
  } else if (evento === 'UserPromptSubmit' && previo) {
    contexto = recordatorio(
      previo,
      path.join(__dirname, '..', 'skills', 'aprender', 'SKILL.md'),
      process.env.CLAUDE_PLUGIN_OPTION_CEREBRO,
    );
  }
  if (!contexto) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: evento, additionalContext: contexto },
  }));
}

if (require.main === module) {
  // Un error acá nunca debe trabar el mensaje del usuario.
  try {
    main();
  } catch (error) {
    process.stderr.write(`aprender: ${error.message}\n`);
  }
}

module.exports = { aplicar, describir, COMANDO };

# aprender

Plugin para Claude Code que cambia la forma de trabajar: en vez de resolver todo solo, Claude avanza en
pasos cortos y te hace preguntas para que entiendas qué se hace y por qué.

La meta es poder explicar tu proyecto y responder preguntas sobre él. No es aprender sintaxis: el código
lo sigue escribiendo Claude.

## Uso

Está apagado por defecto. Se prende a mano y dura lo que dure la sesión.

| Comando | Qué hace |
|---|---|
| `/aprender` | Prende el modo en nivel alto |
| `/aprender medio` | Suma cómo se conectan las partes |
| `/aprender bajo` | Baja a código: estructuras, patrones, alternativas |
| `/aprender bajo src/pagos.ts` | Nivel bajo solo para ese archivo o tema |
| `/aprender estudio Docker` | Sesión para aprender una herramienta |
| `/aprender repaso` | Ponerte al día con algo que ya está hecho |
| `/aprender estado` | Dice si está prendido y en qué nivel |
| `/aprender off` | Guarda lo pendiente y apaga |

Si no nombrás el escenario (`trabajo`, `estudio` o `repaso`), Claude lo deduce.

Cuando no te sale una respuesta, repregunta más simple hasta que lo entiendas. Para saltearla alcanza con
decir «avancemos».

## Instalación

Necesita Node.js.

```
claude plugin marketplace add DaniloOliba/aprender
claude plugin install aprender@danilo
```

Con memoria entre sesiones, indicando una carpeta de notas de ese equipo (por ejemplo, un vault de Obsidian):

```
claude plugin install aprender@danilo --config cerebro=/ruta/a/tus/notas
```

Ahí guarda, por proyecto o herramienta, lo que ya tenés claro y lo que conviene repasar. Sin esa carpeta
funciona igual, pero cada sesión arranca de cero.

Para actualizarlo:

```
claude plugin marketplace update danilo
claude plugin update aprender@danilo
```

## Cómo está hecho

- `skills/aprender/SKILL.md`: las reglas del modo. Es lo que hay que tocar para cambiar cómo se comporta.
- `hooks/aprender.js`: recuerda si el modo está prendido en cada sesión y le repite a Claude lo esencial en
  cada mensaje, para que no se diluya en sesiones largas.
- `tests/`: pruebas del hook. Se corren con `node --test`.

Al publicar un cambio, subí `version` en `.claude-plugin/plugin.json`: sin eso los otros equipos no lo reciben.

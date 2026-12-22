# Datos que se envían a OpenAI

Alcance: lo que sale del servidor hacia `https://api.openai.com/v1/responses` desde `openai.ts`. Es el único archivo que llama a OpenAI (sin SDK). Sin `OPENAI_API_KEY` o sin modelo configurado no se envía nada: `crearClienteSegunEntorno` devuelve `null` y `conversar` termina con `sin_cliente`.

## Qué viaja en cada llamada

| Campo | Contenido | Quién lo decide |
|---|---|---|
| Cabecera `authorization` | La clave del servidor | `OPENAI_API_KEY`, nunca llega al navegador |
| `model` | Nombre del modelo | Configuración del agente |
| `store` | Siempre `false`: se pide a OpenAI no guardar la respuesta para consultarla después | Fijo en el adaptador |
| `max_output_tokens` | Tope de tokens de salida | Configuración del agente |
| `input` | Mensajes `sistema` y `usuario`, el texto previo del modelo, sus llamadas a herramientas y los resultados de esas herramientas | Quien arma la conversación (el agente) y las herramientas |
| `input` (continuación) | Los elementos de salida de la respuesta anterior tal como OpenAI los devolvió, incluido el razonamiento cifrado | OpenAI, reenviado sin tocar |
| `tools` | Nombre, descripción y esquema JSON de cada herramienta de lectura | Definición de cada herramienta |

## Qué datos del comercio pueden ir dentro de `input`

El adaptador no filtra: envía lo que le entregan. Por eso la regla está en quien arma los mensajes y en las herramientas:

- Solo van cifras y textos que el código ya calculó o leyó con el alcance del usuario (existencias, quiebres, pedidos y entregas atrasados, proveedores y reglas de reorden).
- Texto escrito por personas (`cliente_nombre`, dirección, `motivo`) solo dentro de un bloque de datos y cortado a un largo máximo. Idealmente no se envía si el agente no lo necesita para ordenar o explicar.
- Cada resultado de herramienta se corta a `maximoDeCaracteresPorHerramienta` (8000 por defecto) antes de enviarse.
- No deben enviarse: contraseñas, tokens de sesión, hashes, claves, datos de pago ni cualquier campo que no sea necesario para la explicación.
- Los argumentos que el modelo pide para una herramienta se validan con su esquema Zod antes de ejecutarla; lo que no cumpla no se ejecuta y el modelo solo recibe el nombre de los campos inválidos.

## Qué no se envía

- Ninguna herramienta de escritura: el modelo no puede cambiar inventario, pedidos ni entregas.
- Las propuestas, aprobaciones y el historial de la base: salvo lo que una herramienta de lectura devuelva en esa conversación.
- Credenciales de la base ni otras variables de entorno.

## Límites de cada conversación

- Máximo de llamadas al modelo y de llamadas a herramientas (configuración del agente).
- Plazo total de la conversación (120 s por defecto, `plazoTotalEnMilisegundos` de la configuración del agente); al vencer se cancela la petición en curso.
- Respuesta final de hasta 16 000 caracteres (`maximoDeCaracteresDeRespuesta`); una más larga se rechaza, no se corta.
- Antes de cada llamada se reserva el costo máximo en un `PresupuestoDeGasto`; si no cabe, no se llama.

## Lo que OpenAI recibe además del contenido

La dirección IP del servidor, la clave de la cuenta y los tiempos de cada petición. `store: false` indica que la respuesta no se guarda para consultarla; la retención que OpenAI aplique por su cuenta (por ejemplo para detectar abuso) depende de su política y de la configuración de la cuenta, y no está verificada aquí. Revisarla antes de enviar datos reales de un comercio. Los datos del demo son inventados.

## Cómo comprobarlo

`pruebas/servidor/agente-openai.test.ts` fija el cuerpo exacto que se envía (`store: false`, mensajes, herramientas) con un envío simulado. Ninguna prueba llama a la API real.

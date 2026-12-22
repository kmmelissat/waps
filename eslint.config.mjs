import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import reglasLocales from "./eslint/reglas-locales.mjs";

function prohibirImportar(grupos) {
  return {
    "no-restricted-imports": [
      "error",
      {
        patterns: grupos.map(([destino, message]) =>
          Array.isArray(destino) ? { group: destino, message } : { regex: destino, message },
        ),
      },
    ],
  };
}

const datosSinValidar = {
  selector: "TSAsExpression > CallExpression[callee.object.name='JSON'][callee.property.name='parse']",
  message: "No le pongas tipo a JSON.parse con `as`: valida lo leído con un esquema zod (ejemplo: src/app/_componentes/tienda/carrito/almacen.ts).",
};

const importarDatos = ["@/datos/**", "**/datos/**"];
const importarServidor = ["@/servidor/**", "**/servidor/**"];
const importarApp = ["@/app/**", "**/app/**"];
const importarConfig = ["@/config/**", "**/config/**"];
const librerias = ["react", "react-dom", "react/*", "next", "next/*", "next-auth", "next-auth/*"];
const entradaSalida = ["drizzle-orm", "drizzle-orm/*", "postgres", "node:*", "fs", "path", "child_process"];

export default defineConfig(
  { ignores: [".next/**", "node_modules/**", "drizzle/**", "evidencia/**", "docs/propuestas/**", "next-env.d.ts", ".playwright-browsers/**", "test-results/**", "playwright-report/**"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { local: reglasLocales },
    rules: {
      "local/solo-jsdoc-de-una-linea": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  { files: ["**/*.mjs"], extends: [tseslint.configs.disableTypeChecked] },
  {
    files: [".claude/hooks/*.mjs"],
    languageOptions: { globals: { process: "readonly", Buffer: "readonly" } },
  },
  {
    files: ["src/**", "scripts/**"],
    rules: { "no-restricted-syntax": ["error", datosSinValidar] },
  },
  {
    files: ["src/dominio/**"],
    rules: {
      ...prohibirImportar([
        [importarDatos, "dominio/ es cálculo puro: pide los datos como parámetros en lugar de importar datos/."],
        [importarServidor, "dominio/ es cálculo puro: no puede depender de servidor/."],
        [importarApp, "dominio/ es cálculo puro: no puede depender de pantallas."],
        [importarConfig, "dominio/ es cálculo puro: recibe la configuración como parámetro, no importes config/."],
        [librerias, "dominio/ no usa React ni Next: mueve ese código a app/ o servidor/."],
        [entradaSalida, "dominio/ no hace entrada/salida ni usa Node: mueve ese código a datos/."],
      ]),
      "no-restricted-syntax": [
        "error",
        datosSinValidar,
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "dominio/ no lee el reloj: recibe la fecha como parámetro." },
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: "dominio/ no lee el reloj: recibe la fecha como parámetro." },
        { selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']", message: "dominio/ es determinista: recibe el azar como parámetro." },
      ],
    },
  },
  {
    files: ["src/config/**"],
    rules: prohibirImportar([
      [importarDatos, "config/ no depende de datos/."],
      [importarServidor, "config/ no depende de servidor/."],
      [importarApp, "config/ no depende de pantallas."],
    ]),
  },
  {
    files: ["src/datos/**"],
    rules: prohibirImportar([
      [importarServidor, "datos/ no conoce a servidor/: servidor/ llama a datos/, no al revés."],
      [importarApp, "datos/ no conoce las pantallas."],
      [librerias, "datos/ no usa React ni Next."],
    ]),
  },
  {
    files: ["src/servidor/**"],
    rules: prohibirImportar([[importarApp, "servidor/ no conoce las pantallas: las pantallas llaman a servidor/acciones."]]),
  },
  {
    files: ["src/app/**"],
    rules: prohibirImportar([
      [importarDatos, "Las pantallas no leen la base: llama a una acción de servidor/acciones."],
      ["^(@/|(\\.\\./)+)servidor/(?!acciones/)", "Las pantallas solo importan servidor/acciones/*."],
      [["drizzle-orm", "drizzle-orm/*", "postgres", "bcryptjs", "node:*"], "Las pantallas no usan librerías de servidor: llama a una acción."],
    ]),
  },
  {
    files: ["src/app/api/auth/**"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/app/api/tareas/**"],
    rules: prohibirImportar([
      [importarDatos, "Las rutas de tareas no leen la base: llaman a servidor/."],
      [["drizzle-orm", "drizzle-orm/*", "postgres", "bcryptjs", "node:*"], "Las rutas de tareas no usan librerías de servidor: llaman a servidor/."],
    ]),
  },
  {
    files: ["src/app/api/fotos/**"],
    rules: prohibirImportar([
      [importarDatos, "Las rutas de fotos no leen la base: llaman a servidor/."],
      [["drizzle-orm", "drizzle-orm/*", "postgres", "bcryptjs", "node:*"], "Las rutas de fotos no usan librerías de servidor: llaman a servidor/."],
    ]),
  },
  {
    files: ["src/**"],
    ignores: ["src/config/entorno.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Lee variables de entorno solo en src/config/entorno.ts (leerEntorno) y pásalas como parámetro.",
        },
      ],
    },
  },
  {
    files: ["scripts/**", "pruebas/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/datos/cliente",
              importNames: ["crearConexion", "baseDeDatos"],
              message: "Conéctate con conectarBaseLocal (@/datos/base-local): rechaza bases que no sean locales _dev o _test.",
            },
            { name: "postgres", message: "Conéctate con conectarBaseLocal (@/datos/base-local): rechaza bases que no sean locales _dev o _test." },
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/demo-nube.ts", "scripts/waps-nube.ts", "scripts/migrar-nube.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/**"],
    rules: { "no-console": "error" },
  },
);

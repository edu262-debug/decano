// Extrai do script do mapa do site só o motor de cálculo (sem tela) e gera motor.js.
// Uso: node extrai.mjs ../mapa/index.html
import fs from "node:fs";
import * as acorn from "acorn";
import * as walk from "acorn-walk";
const arq = process.argv[2] || "../mapa/index.html";
const html = fs.readFileSync(arq, "utf8");
const blocos = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const codigo = blocos.find((b) => /function\s+calculaMapa|const\s+calculaMapa/.test(b));
if (!codigo) throw new Error("não achei o script do mapa em " + arq);
const ast = acorn.parse(codigo, { ecmaVersion: 2022, sourceType: "script", allowReturnOutsideFunction: true });
const decl = new Map();
for (const st of ast.body) {
  if (st.type === "FunctionDeclaration") decl.set(st.id.name, st);
  else if (st.type === "VariableDeclaration") for (const d of st.declarations) walk.simple(d.id, { Identifier(n) { decl.set(n.name, st); } });
}
const EXPORTA = "calculaMapa exatosJanela horoSky pontosDe decanoDe SW_FRASE SW_FERRAO SW_DIA_EL SW_PL SW_ALVO AREAS AR_PLS AR_FR AR_DICA AR_SGN AR_HW AR_TAG TOMF W_TR FAST LENTOS PESO tema cap alvoCurto casaDe signoDe eRetro fasesDaLua ingressosJanela estacoesJanela GLIFO_PL ELEM_DE CASA_T msParaD dParaMs MESES".split(" ");
const faltam = EXPORTA.filter((n) => !decl.has(n));
if (faltam.length) throw new Error("o site mudou: não achei " + faltam.join(", "));
const usados = new Set(), fila = [...EXPORTA];
while (fila.length) {
  const nome = fila.pop(); if (usados.has(nome)) continue;
  const st = decl.get(nome); if (!st) continue;
  usados.add(nome);
  walk.full(st, (n) => { if (n.type === "Identifier" && decl.has(n.name) && !usados.has(n.name)) fila.push(n.name); });
}
// instruções soltas (ex.: um laço que preenche ELEM_DE) entram se mexem no que já é usado e não tocam na tela
const declaradas = new Set(decl.values());
const soltas = ast.body.filter((st) => !declaradas.has(st) && st.type !== "EmptyStatement" && !/\b(document|window|localStorage|addEventListener|navigator|location)\b/.test(codigo.slice(st.start, st.end)));
const extras = new Set();
for (let mudou = true; mudou;) {
  mudou = false;
  for (const st of soltas) {
    if (extras.has(st)) continue;
    const refs = []; walk.full(st, (n) => { if (n.type === "Identifier" && decl.has(n.name)) refs.push(n.name); });
    if (!refs.some((n) => usados.has(n))) continue;
    extras.add(st); mudou = true;
    const f2 = [...refs]; while (f2.length) { const nome = f2.pop(); if (usados.has(nome)) continue; usados.add(nome); walk.full(decl.get(nome), (n) => { if (n.type === "Identifier" && decl.has(n.name) && !usados.has(n.name)) f2.push(n.name); }); }
  }
}
console.log("instruções soltas incluídas:", extras.size);
const stmts = [...new Set([...[...usados].map((n) => decl.get(n)), ...extras])].sort((a, b) => a.start - b.start);
const corpo = stmts.map((s) => codigo.slice(s.start, s.end)).join("\n");
if (/\b(document|window|localStorage)\b/.test(corpo)) throw new Error("o motor extraído ainda usa a tela; ajuste o extrator");
fs.writeFileSync("motor.js", '// GERADO por extrai.mjs a partir de mapa/index.html. Não editar à mão.\n"use strict";\n' + corpo + "\nexport { " + EXPORTA.join(", ") + " };\n");
console.log("motor.js gerado:", stmts.length, "declarações,", corpo.length, "bytes");

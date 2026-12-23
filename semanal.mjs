// Robô da semana personalizada: busca quem pediu (no Cloudflare), calcula o mapa e os trânsitos de cada um
// e devolve os textos prontos para o Cloudflare enviar. Variáveis: WORKER_URL, ADMIN_KEY. SECO=1 só calcula e mostra.
import { semanaPessoal, segundaDe, criarCeu, validaNasc } from "./semana.js";
const URL_ = (process.env.WORKER_URL || "https://decano-pagamento.edu262.workers.dev").replace(/\/$/, "");
const CHAVE = process.env.ADMIN_KEY || "";
const SECO = process.env.SECO === "1";
if (!CHAVE) { console.error("falta ADMIN_KEY"); process.exit(1); }
const chama = async (corpo) => {
  const r = await fetch(URL_ + "/api/admin/aviso", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + CHAVE }, body: JSON.stringify(corpo) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { erro: t.slice(0, 200) }; }
  if (!r.ok) throw new Error(`Worker respondeu ${r.status}: ${j.erro || t.slice(0, 200)}`);
  return j;
};
// a semana é a que COMEÇA na segunda em que o robô roda (ou a próxima, se rodar antes de segunda)
const agora = Date.now();
let seg = segundaDe(agora + 2 * 86400000); // sáb/dom/seg/ter... apontam para a segunda desta semana ou da próxima; qui/sex ficam na atual
if (process.env.SEMANA) seg = segundaDe(Date.parse(process.env.SEMANA + "T12:00:00Z"));
const rotulo = new Date(seg - 3 * 3600 * 1000).toISOString().slice(0, 10);
const { perfis } = await chama({ acao: "perfis" });
console.log(`semana ${rotulo}: ${perfis.length} perfil(is)`);
const ceu = criarCeu();
const itens = []; let ruins = 0;
for (const p of perfis) {
  const nasc = validaNasc(p.nasc);
  if (!nasc) { ruins++; console.log("perfil inválido, pulei"); continue; }
  try { itens.push({ email: p.email, dados: semanaPessoal(nasc, seg, ceu) }); }
  catch (e) { ruins++; console.log("falha ao calcular um perfil:", e.message); }
}
console.log(`calculados ${itens.length}, com problema ${ruins}`);
if (SECO) { console.log(JSON.stringify(itens[0] || null).slice(0, 600)); process.exit(0); }
let tot = { enviados: 0, falhas: 0, repetidos: 0, ignorados: 0 };
const BLOCO = 10; // poucos por chamada: o Worker do plano gratuito tem limite curto de processamento
for (let i = 0; i < itens.length; i += BLOCO) {
  const r = await chama({ acao: "pessoais", semana: rotulo, itens: itens.slice(i, i + BLOCO) });
  for (const k of Object.keys(tot)) tot[k] += r[k] || 0;
}
console.log("resultado:", JSON.stringify(tot));
if (tot.falhas > 0) process.exit(2);

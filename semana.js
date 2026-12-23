// "Sua semana, sem passar pano" para o e-mail: mesma lógica da aba Semana do mapa (site), devolvendo dados em vez de HTML.
import * as M from "./motor.js";

const BRT = 3 * 3600 * 1000; // Brasil sem horário de verão: UTC-3 (usado só para rotular datas)
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const rot = (d) => new Date(M.dParaMs(d) - BRT);
export const dataSemBR = (d) => { const t = rot(d); return `${DIAS[t.getUTCDay()]} ${String(t.getUTCDate()).padStart(2, "0")} ${M.MESES[t.getUTCMonth()]}`; };
export const dataCurtaBR = (d) => { const t = rot(d); return `${String(t.getUTCDate()).padStart(2, "0")} ${M.MESES[t.getUTCMonth()]}`; };

// segunda-feira 00:00 (Brasília) da semana que contém "agoraMs"; se já for segunda passa dela, pega a mesma segunda
export function segundaDe(agoraMs) {
  const t = new Date(agoraMs - BRT);
  const dow = t.getUTCDay(); // 0=dom
  const voltaDias = (dow + 6) % 7;
  const seg = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - voltaDias, 0, 0, 0) + BRT;
  return seg; // instante UTC em que é segunda 00:00 em Brasília
}

export function validaNasc(n) {
  if (!n || typeof n !== "object") return null;
  const i = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  const f = (v, a, b) => (typeof v === "number" && Number.isFinite(v) && v >= a && v <= b ? v : null);
  const o = { y: i(n.y, 1900, 2100), mo: i(n.mo, 1, 12), dd: i(n.dd, 1, 31), hh: i(n.hh, 0, 23), mi: i(n.mi, 0, 59), lat: f(n.lat, -90, 90), lon: f(n.lon, -180, 180) };
  if (Object.values(o).some((v) => v === null)) return null;
  const tz = typeof n.tz === "string" && n.tz.length <= 64 ? n.tz : null;
  if (!tz) return null;
  try { new Intl.DateTimeFormat("pt-BR", { timeZone: tz }); } catch { return null; }
  const d = new Date(Date.UTC(o.y, o.mo - 1, o.dd));
  if (d.getUTCMonth() !== o.mo - 1 || d.getUTCDate() !== o.dd) return null;
  return { ...o, tz, local: typeof n.local === "string" ? n.local.slice(0, 80) : "" };
}

const prio = (e) => (M.PESO[e.alvo] || 2) + (M.LENTOS.includes(e.planeta) ? 2 : 0) + (e.aspecto === "Trígono" || e.aspecto === "Sextil" ? 0 : 1);

// céu compartilhado entre várias pessoas da mesma rodada (as posições dos planetas não dependem de quem lê)
export function criarCeu() { return M.horoSky(); }

export function semanaPessoal(nasc, segundaMs, posD) {
  const mapa = M.calculaMapa(nasc.y, nasc.mo, nasc.dd, nasc.hh, nasc.mi, nasc.lat, nasc.lon, nasc.tz, nasc.local || "");
  const sky = posD || M.horoSky();
  const d0 = M.msParaD(segundaMs), d1 = d0 + 7, mid = (d0 + d1) / 2;
  const natal = M.pontosDe(mapa);
  const casaL = (l) => M.casaDe(l, mapa.cusp);
  const asp = M.exatosJanela(natal, sky, d0, d1, [...M.FAST, ...M.LENTOS], 0.5);
  const escolhidos0 = [...asp].sort((a, b) => prio(b) - prio(a)).slice(0, 12);
  const vis0 = new Set();
  const escolhidos = escolhidos0.filter((e) => { const k = [e.planeta, e.alvo].sort().join("|") + e.aspecto + Math.round(e.d * 2); if (vis0.has(k)) return false; vis0.add(k); return true; });
  const solN = mapa.corpos.find((c) => c.nome === "Sol"), dn = M.decanoDe(solN.lon);
  const fra = (e, tipo, k) => {
    const a = M.SW_PL[e.planeta] || M.cap(M.tema(e.planeta)), b = M.SW_ALVO[e.alvo] || M.alvoCurto(e.alvo);
    return M.SW_FRASE[tipo][k % 2](a, b) + " " + M.SW_FERRAO[tipo][k % 2];
  };
  const vistos = new Set();
  const pega = (f) => { const l = escolhidos.filter(f).sort((x, y) => prio(y) - prio(x)).find((e) => !vistos.has(e)); if (l) vistos.add(l); return l; };
  const dest = pega(() => true), cuid = pega((e) => e.tom === "atrito"), apro = pega((e) => e.tom === "fluido");
  const bloco = (rotulo, e, k) => e && ({ rotulo, tom: e.tom, data: dataSemBR(e.d), glifo: M.GLIFO_PL[e.planeta], titulo: `${e.planeta} ${e.aspecto.toLowerCase()} ${e.alvo} natal`, texto: fra(e, e.tom, k) });
  const pm = sky(mid), sS = M.signoDe(pm["Sol"]), elem = M.ELEM_DE[sS.signo], cS = casaL(pm["Sol"]);
  const mRet = M.eRetro(sky, "Mercúrio", mid);

  // áreas da vida (mesma conta de horoAreas)
  const contAr = asp.map((e) => ({ pl: e.planeta, alvo: e.alvo, asp: e.aspecto, tom: e.tom, w: M.W_TR[e.planeta] || 2, d: e.d }));
  const areas = [];
  for (const A of M.AREAS) {
    const fat = [];
    for (const pl of M.AR_PLS) { if (pl === "Lua") continue; const hc = casaL(pm[pl]); if (A.casas.includes(hc)) fat.push({ pl, w: M.AR_HW[pl], sg: M.AR_SGN[pl] || 0 }); }
    for (const c of contAr) {
      if (!A.rul.includes(c.pl) || !A.alvos.includes(c.alvo)) continue;
      const sg = c.tom === "fluido" ? 1 : c.tom === "atrito" ? -1 : (M.AR_SGN[c.pl] || 0);
      fat.push({ pl: c.pl, w: c.w, sg });
    }
    let pos = 0, neg = 0; fat.forEach((f) => { const v = f.w * f.sg; if (v > 0) pos += v; else neg -= v; });
    let tom = "calmo";
    if (fat.length) { if (pos >= 2 && pos >= 1.5 * neg) tom = "fluido"; else if (neg >= 2 && neg >= 1.5 * pos) tom = "atrito"; else tom = "intenso"; }
    fat.sort((a, b) => b.w - a.w);
    let prin = fat[0];
    if (tom === "fluido") prin = fat.find((f) => f.sg > 0) || prin;
    if (tom === "atrito") prin = fat.find((f) => f.sg < 0) || prin;
    areas.push({ chave: A.k, rotulo: A.rot, glifo: A.gl, tom, etiqueta: M.AR_TAG[tom],
      resumo: prin ? `Tema na semana: ${M.AR_FR[A.k][prin.pl]}.` : "Nenhum contato forte do céu com esta área na semana. Fica no automático.",
      dica: M.AR_DICA[A.k][tom] });
  }

  // o que muda na semana: contatos escolhidos + Lua + planetas rápidos
  const eventos = [];
  for (const e of escolhidos.slice(0, 6)) eventos.push({ d: e.d, tom: e.tom, titulo: `${M.GLIFO_PL[e.planeta]} ${e.planeta} ${e.aspecto.toLowerCase()} ${e.alvo} natal`, resumo: `${M.cap(M.tema(e.planeta))} × ${M.alvoCurto(e.alvo)}: ${M.TOMF[e.tom]}.` });
  for (const f of M.fasesDaLua(sky, d0, d1)) { const s = M.signoDe(sky(f.d)["Lua"]); eventos.push({ d: f.d, tom: "", titulo: `${f.nome === "Lua nova" ? "●" : "○"} ${f.nome} em ${s.signo}`, resumo: f.nome === "Lua nova" ? "Começos e intenções." : "Emoções à mostra e resultados." }); }
  for (const e of M.ingressosJanela(sky, d0, d1, M.FAST)) eventos.push({ d: e.d, tom: "", titulo: `${M.GLIFO_PL[e.planeta]} ${e.planeta} entra em ${e.para}`, resumo: `${M.cap(M.tema(e.planeta))} muda de estilo: ${e.para}.` });
  for (const e of M.estacoesJanela(sky, d0, d1, ["Mercúrio", "Vênus", "Marte"])) eventos.push({ d: e.d, tom: "", titulo: `${M.GLIFO_PL[e.planeta]} ${e.planeta} fica ${e.tipo}`, resumo: e.tipo === "retrógrado" ? "O tema entra em revisão." : "O tema volta a andar." });
  eventos.sort((a, b) => a.d - b.d);
  eventos.forEach((e) => { e.data = dataSemBR(e.d); });

  const n = (t) => escolhidos.filter((e) => e.tom === t).length;
  return {
    ini: dataCurtaBR(d0 + 0.2), fim: dataCurtaBR(d1 - 0.8),
    ancora: { signo: dn.signo, n: dn.n, reg: dn.reg, contatos: escolhidos.length },
    destaque: bloco("Destaque", dest, 0), cuidado: bloco("Cuidado", cuid, 1), aproveite: bloco("Aproveite", apro, 1),
    dica: M.SW_DIA_EL[elem], areas, eventos: eventos.slice(0, 9),
    panorama: `O Sol ilumina a casa ${cS} do seu mapa (${M.CASA_T[cS][0].toLowerCase()}). Mercúrio está ${mRet ? "retrógrado: revisão, reencontro e cuidado com mal-entendidos" : "direto: comunicação sem pegadinha cósmica"}. Entre os contatos mais fortes há ${n("fluido")} fluidos, ${n("intenso")} intensos e ${n("atrito")} de atrito.`,
  };
}

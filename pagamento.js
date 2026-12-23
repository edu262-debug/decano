/* Decano · compra e acesso. Fala com a função de pagamento (Cloudflare Worker). */
(function () {
  "use strict";
  /* TROCAR na implantação: endereço da função de pagamento, sem barra no final */
  var API = "https://decano-pagamento.edu262.workers.dev";
  var CHAVE = "decano_acesso_v1";
  var PRODS = {
    mapa: ["Mapa astral completo", "R$ 34,90"],
    numerologia: ["Numerologia completa", "R$ 19,90"],
    combo: ["Combo mapa + numerologia", "R$ 44,90"],
    assinatura_mensal: ["Assinatura de leituras (mensal)", "R$ 14,90 por mês"],
    assinatura_anual: ["Assinatura de leituras (anual)", "R$ 119 por ano"],
    assinatura_mapa_mensal: ["Assinatura do mapa completo (mensal)", "R$ 19,90 por mês"],
    assinatura_mapa_anual: ["Assinatura do mapa completo (anual)", "R$ 159 por ano"],
    assinatura_numero_mensal: ["Assinatura da numerologia (mensal)", "R$ 9,90 por mês"],
    assinatura_numero_anual: ["Assinatura da numerologia (anual)", "R$ 79 por ano"]
  };
  var D = (window.Decano = window.Decano || {});
  var ativo = API.indexOf("SEU-USUARIO") < 0;

  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch (e) { return null; } }
  function gravar(o) { try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch (e) {} }
  function limpar() { try { localStorage.removeItem(CHAVE); } catch (e) {} }

  /* o que a pessoa já comprou, lido do cache do aparelho */
  D.acesso = function () { var c = ler(); return (c && c.acesso) || []; };
  D.token = function () { var c = ler(); return (c && c.t) || ""; };
  D.perfil = function (acao, extra) {
    var t = D.token(); if (!ativo || !t) return Promise.resolve(null);
    return fetch(API + "/api/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ t: t, acao: acao }, extra || {})) })
      .then(function (r) { return r.json().then(function (d) { d.status = r.status; return d; }); })
      .catch(function () { return null; });
  };
  D.email = function () { var c = ler(); return (c && c.email) || ""; };
  D.tem = function (k) { return D.acesso().indexOf(k) >= 0; };
  D.ativo = ativo;

  /* confere o link/token com o servidor e guarda o resultado */
  D.verificar = function (token) {
    if (!ativo || !token) return Promise.resolve(null);
    return fetch(API + "/api/status?t=" + encodeURIComponent(token))
      .then(function (r) { return r.status === 401 ? { ok: false } : r.json(); })
      .then(function (d) {
        if (d && d.ok) { gravar({ t: token, email: d.email, acesso: d.acesso, em: Date.now() }); return d; }
        if (d && d.ok === false) limpar();
        return d;
      })
      .catch(function () { return null; }); /* sem internet: mantém o que já tinha */
  };
  D.reenviar = function (email) {
    return fetch(API + "/api/reenviar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email }) })
      .then(function () { return true; }).catch(function () { return false; });
  };

  /* renova em segundo plano se o cache tem mais de 6 horas (pega assinatura cancelada) */
  (function () { var c = ler(); if (c && c.t && Date.now() - (c.em || 0) > 6 * 3600 * 1000) D.verificar(c.t); })();

  /* ---------- janelinha de compra ---------- */
  var css = "#dpay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,5,12,.78);backdrop-filter:blur(4px);font-family:system-ui,-apple-system,Segoe UI,sans-serif}" +
    "#dpay[hidden]{display:none}#dpay .c{width:100%;max-width:420px;max-height:92vh;overflow:auto;background:#0d1226;color:#f0ece4;border:1px solid #e4bb7255;border-radius:20px;padding:24px 22px;box-shadow:0 20px 60px #000a}" +
    "#dpay h2{margin:0 0 4px;font:500 22px/1.2 Georgia,serif}#dpay .pr{margin:0 0 16px;color:#e4bb72;font-weight:600}" +
    "#dpay label{display:block;font-size:13px;color:#a2abc0;margin:0 0 6px}#dpay input[type=email]{width:100%;box-sizing:border-box;padding:13px 14px;font-size:16px;border-radius:12px;border:1px solid #262e44;background:#080b18;color:#f0ece4}" +
    "#dpay input[type=email]:focus{outline:2px solid #e4bb72;outline-offset:1px}#dpay .ac{display:flex;gap:10px;align-items:flex-start;margin:14px 0;font-size:13px;line-height:1.45;color:#a2abc0}#dpay .ac input{margin-top:3px;flex:0 0 auto;width:18px;height:18px}#dpay .ac a{color:#8fa6ff}" +
    "#dpay .go{width:100%;padding:14px;border:0;border-radius:99px;font:600 16px system-ui,sans-serif;background:linear-gradient(135deg,#fff0c8,#e4bb72);color:#1a1206;cursor:pointer}#dpay .go[disabled]{opacity:.6;cursor:wait}" +
    "#dpay .x{float:right;background:none;border:0;color:#a2abc0;font-size:26px;line-height:1;cursor:pointer;padding:0 0 0 12px}#dpay .er{color:#f09a84;font-size:14px;margin:10px 0 0}#dpay .nt{font-size:12px;color:#8a93ab;margin:12px 0 0;text-align:center}";

  var caixa, ultimoFoco;
  function montar() {
    if (caixa) return;
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    caixa = document.createElement("div"); caixa.id = "dpay"; caixa.hidden = true;
    caixa.innerHTML = '<div class="c" role="dialog" aria-modal="true" aria-labelledby="dpayT">' +
      '<button type="button" class="x" aria-label="Fechar">×</button><h2 id="dpayT"></h2><p class="pr" id="dpayP"></p>' +
      '<form novalidate><label for="dpayE">Seu e-mail (o link de acesso chega nele)</label>' +
      '<input type="email" id="dpayE" autocomplete="email" inputmode="email" placeholder="voce@email.com" required>' +
      '<label class="ac"><input type="checkbox" id="dpayA"><span>Li e concordo com a <a href="/privacidade/" target="_blank" rel="noopener">política de privacidade</a>.</span></label>' +
      '<button class="go" type="submit">Ir para o pagamento</button><p class="er" role="alert" hidden></p></form>' +
      '<p class="nt">Pagamento seguro pelo Mercado Pago. Pix, cartão ou boleto.</p></div>';
    document.body.appendChild(caixa);
    caixa.addEventListener("click", function (e) { if (e.target === caixa || e.target.classList.contains("x")) fechar(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !caixa.hidden) fechar(); });
  }
  function fechar() { caixa.hidden = true; document.documentElement.style.overflow = ""; if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); }

  D.comprar = function (produto) {
    var p = PRODS[produto]; if (!p) return;
    if (!ativo) { alert("O pagamento ainda não está ativo. Em breve!"); return; }
    montar(); ultimoFoco = document.activeElement;
    var f = caixa.querySelector("form"), er = caixa.querySelector(".er"), go = caixa.querySelector(".go"), em = caixa.querySelector("#dpayE");
    caixa.querySelector("#dpayT").textContent = p[0]; caixa.querySelector("#dpayP").textContent = p[1];
    em.value = D.email() || em.value; er.hidden = true; go.disabled = false; go.textContent = "Ir para o pagamento";
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var m = em.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { er.textContent = "Confira o e-mail digitado."; er.hidden = false; return; }
      if (!caixa.querySelector("#dpayA").checked) { er.textContent = "Marque a caixa para continuar."; er.hidden = false; return; }
      er.hidden = true; go.disabled = true; go.textContent = "Abrindo o pagamento…";
      fetch(API + "/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ produto: produto, email: m }) })
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.url) { location.href = d.url; } else throw new Error("sem url"); })
        .catch(function () { go.disabled = false; go.textContent = "Ir para o pagamento"; er.textContent = "Não deu para abrir o pagamento agora. Tente de novo em instantes."; er.hidden = false; });
    };
    caixa.hidden = false; document.documentElement.style.overflow = "hidden"; setTimeout(function () { em.focus(); }, 50);
  };

  /* qualquer elemento com data-comprar="mapa" abre a janelinha */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-comprar]");
    if (b) { e.preventDefault(); D.comprar(b.getAttribute("data-comprar")); }
  });
  /* semana personalizada por e-mail: benefício só da assinatura de leituras (compra única não inclui) */
  (function () {
    var box = document.getElementById("semmail");
    if (!box || typeof MutationObserver === "undefined") return;
    var PROMO = '<b class="t" data-promo="1">Semana por e-mail: benefício da assinatura</b><p>Toda segunda de manhã, um e-mail com o céu da semana calculado para o <b>seu</b> mapa. Esse envio faz parte da assinatura de <b>Leituras personalizadas</b>. Sua compra única continua com o mapa e a numerologia completos, sem mensalidade.</p><a class="lk-buy" href="../#planos" style="text-decoration:none;text-align:center;box-sizing:border-box">Ver a assinatura</a>';
    var obs = new MutationObserver(function () {
      if (box.hidden || D.tem("assinatura") || box.querySelector("[data-promo]")) return;
      obs.disconnect(); box.innerHTML = PROMO; obs.observe(box, OPC);
    });
    var OPC = { childList: true, attributes: true, attributeFilter: ["hidden"] };
    obs.observe(box, OPC);
  })();
})();

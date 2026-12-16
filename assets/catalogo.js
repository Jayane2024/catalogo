/* Jay Studio Digital — catálogo estático.
 * Lê produtos.csv (editável no GitHub, Google Planilhas ou Excel) e configuracoes.json.
 * Não há pagamento no site: o pedido vai para o WhatsApp com a mensagem pronta. */
(() => {
  "use strict";

  const CHAVE_LISTA = "jsd-catalogo-lista";
  let CFG = {};
  let PRODUTOS = [];
  let colecaoAtual = "";
  let soDisponiveis = false;
  // controle do histórico da janela do produto (#código no endereço)
  let codigoAberto = "", abertoComHistorico = false, fechandoPorNavegacao = false;

  /* ---------- utilitários ---------- */
  const $ = (s) => document.querySelector(s);
  function el(tag, attrs = {}, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) n.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return n;
  }
  const anexar = (pai, ...filhos) => pai.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false && f !== ""));
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function centavos(txt) {
    const s = String(txt || "").replace(/[^\d,.-]/g, "").trim();
    if (!s) return null;
    // aceita 10 | 10,00 | 10.00 | 1.234,56
    const normal = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
    const v = Math.round(parseFloat(normal) * 100);
    return Number.isFinite(v) && v > 0 ? v : null;
  }
  const brl = (c) => "R$ " + (c / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sim = (v, padrao) => {
    const s = semAcento(v).trim();
    if (!s) return padrao;
    return ["sim", "s", "yes", "y", "1", "x", "verdadeiro", "true"].includes(s);
  };

  /* ---------- CSV ---------- */
  function decodificar(buf) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^﻿/, ""); }
    catch { return new TextDecoder("windows-1252").decode(buf); } // CSV salvo pelo Excel em português
  }
  function separador(texto) {
    const primeira = texto.split(/\r?\n/, 1)[0] || "";
    let dentro = false, virg = 0, pv = 0;
    for (const ch of primeira) {
      if (ch === '"') dentro = !dentro;
      else if (!dentro && ch === ",") virg++;
      else if (!dentro && ch === ";") pv++;
    }
    return pv > virg ? ";" : ",";
  }
  function lerCSV(texto) {
    const sep = separador(texto);
    const linhas = [];
    let campo = "", linha = [], aspas = false;
    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      if (aspas) {
        if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (ch === '"') aspas = false;
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && texto[i + 1] === "\n") i++;
        linha.push(campo); campo = "";
        if (linha.some((c) => c.trim() !== "")) linhas.push(linha);
        linha = [];
      } else campo += ch;
    }
    linha.push(campo);
    if (linha.some((c) => c.trim() !== "")) linhas.push(linha);
    if (!linhas.length) return [];
    const cab = linhas[0].map((h) => semAcento(h).trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
    return linhas.slice(1).map((l) => Object.fromEntries(cab.map((h, i) => [h, (l[i] ?? "").trim()])));
  }
  const lista = (s) => String(s || "").split("|").map((x) => x.trim()).filter(Boolean);

  function montarProduto(r, i) {
    const codigo = r.codigo || `P${i + 1}`;
    const previas = lista(r.previas).map((f) => (f.includes("/") ? f : "previas/" + f));
    const caminho = (f) => (f.includes("/") || f.startsWith("http") ? f : "imagens/" + f);
    const fotos = lista(r.foto).map(caminho);
    const artePdf = lista(r.arte_pdf).map(caminho)[0] || "";
    const arteImpresso = lista(r.arte_impresso).map(caminho)[0] || "";
    return {
      codigo,
      mostrar: sim(r.mostrar, true),
      disponivel: sim(r.disponivel, true),
      destaque: sim(r.destaque, false),
      nome: r.nome || codigo,
      colecao: r.colecao || "Outros",
      tipo: r.tipo || "",
      frase: r.frase || "",
      descricao: r.descricao || "",
      itens: lista(r.o_que_tem_dentro),
      espec: r.especificacoes || "",
      paginas: r.paginas || "",
      pdf: centavos(r.preco_pdf),
      impresso: centavos(r.preco_impresso),
      sufixo: r.sufixo_preco || "",
      obs: r.observacao_impresso || "",
      imagens: [...fotos, artePdf, arteImpresso, ...previas].filter(Boolean),
      artePdf, arteImpresso,
      temFoto: fotos.length > 0,
    };
  }

  /* ---------- WhatsApp ---------- */
  function mensagemAviso(p) {
    return `Oi, Jay! Vi no catálogo o ${p.nome} (${p.codigo}), que está indisponível no momento. Pode me avisar quando estiver pronto?`;
  }
  function linkWhats(texto) {
    const num = String(CFG.whatsapp || "").replace(/\D/g, "");
    return `https://wa.me/${num}${texto ? "?text=" + encodeURIComponent(texto) : ""}`;
  }
  function mensagemPedido(itens) {
    const linhas = [CFG.saudacao || "Oi! Vim pelo catálogo e quero:", ""];
    let total = 0, temImpresso = false;
    for (const it of itens) {
      const p = PRODUTOS.find((x) => x.codigo === it.codigo);
      if (!p || !p.disponivel) continue;
      const preco = it.versao === "pdf" ? p.pdf : p.impresso;
      if (!preco) continue;
      const qtd = it.versao === "pdf" ? 1 : Math.max(1, it.qtd | 0);
      total += preco * qtd;
      const suf = p.sufixo ? ` ${p.sufixo}` : "";
      if (it.versao === "pdf") linhas.push(`• ${p.nome} (${p.codigo}) — PDF — ${brl(preco)}${suf}`);
      else {
        temImpresso = true;
        linhas.push(`• ${p.nome} (${p.codigo}) — Impresso — ${qtd} × ${brl(preco)}${suf}`);
      }
      if (it.versao === "impresso" && p.obs) linhas.push(`   ${p.obs}`);
      else if (it.versao === "pdf" && p.sufixo) linhas.push("   (vou te dizer quais quero)");
    }
    linhas.push("", `Total: ${brl(total)}${temImpresso ? " + taxa de entrega" : ""}`);
    if (temImpresso) linhas.push(`Impresso para entrega em ${CFG.cidade || "Tefé-AM"}. Meu bairro: `);
    linhas.push("", CFG.fechamento || "Como faço o pagamento no Pix?");
    return linhas.join("\n");
  }

  /* ---------- lista (vários produtos numa mensagem) ---------- */
  function lerLista() {
    try { return JSON.parse(localStorage.getItem(CHAVE_LISTA) || "[]").filter((i) => PRODUTOS.some((p) => p.codigo === i.codigo && p.disponivel)); }
    catch { return []; }
  }
  let LISTA = [];
  function salvarLista() {
    try { localStorage.setItem(CHAVE_LISTA, JSON.stringify(LISTA)); } catch { /* navegador sem armazenamento: a lista vale só nesta visita */ }
    desenharBarra();
  }
  function adicionar(codigo, versao, qtd) {
    const ex = LISTA.find((i) => i.codigo === codigo && i.versao === versao);
    if (ex) ex.qtd = versao === "pdf" ? 1 : ex.qtd + qtd;
    else LISTA.push({ codigo, versao, qtd: versao === "pdf" ? 1 : qtd });
    salvarLista();
  }
  function totalLista() {
    return LISTA.reduce((s, it) => {
      const p = PRODUTOS.find((x) => x.codigo === it.codigo);
      const preco = p && (it.versao === "pdf" ? p.pdf : p.impresso);
      return s + (preco ? preco * (it.versao === "pdf" ? 1 : it.qtd) : 0);
    }, 0);
  }
  function desenharBarra() {
    const n = LISTA.reduce((s, i) => s + (i.versao === "pdf" ? 1 : i.qtd), 0);
    $("#barra-lista").hidden = n === 0;
    $("#lista-qtd").textContent = n;
    $("#lista-total").textContent = n ? "· " + brl(totalLista()) : "";
  }
  function desenharLista() {
    const ul = $("#lista-itens");
    ul.replaceChildren();
    for (const it of LISTA) {
      const p = PRODUTOS.find((x) => x.codigo === it.codigo);
      if (!p) continue;
      const preco = it.versao === "pdf" ? p.pdf : p.impresso;
      ul.append(el("li", {},
        el("div", {}, el("strong", { text: p.nome }), el("small", { text: `${it.versao === "pdf" ? "PDF" : "Impresso (Tefé)"} · ${brl(preco)}${p.sufixo ? " " + p.sufixo : ""}` })),
        it.versao === "pdf" ? el("span", { text: "1" }) : el("input", {
          type: "number", min: "1", max: "50", value: String(it.qtd), "aria-label": `Quantidade de ${p.nome}`,
          onchange: (e) => { it.qtd = Math.min(50, Math.max(1, parseInt(e.target.value, 10) || 1)); salvarLista(); desenharLista(); },
        }),
        el("button", { type: "button", text: "remover", onclick: () => { LISTA = LISTA.filter((x) => x !== it); salvarLista(); LISTA.length ? desenharLista() : $("#dlg-lista").close(); } }),
      ));
    }
    $("#lista-total-dlg").textContent = brl(totalLista()) + (LISTA.some((i) => i.versao === "impresso") ? " + entrega" : "");
    $("#lista-enviar").href = linkWhats(mensagemPedido(LISTA));
  }

  /* ---------- vitrine ---------- */
  function imagem(p, cls) {
    if (!p.imagens.length) return el("div", { class: "capa-texto", text: p.nome });
    return el("img", { src: p.imagens[0], alt: p.temFoto ? `Capa de ${p.nome} (amostra)` : `Prévia das páginas internas de ${p.nome}`, loading: "lazy", width: "1100", height: "778", class: cls });
  }
  function cartao(p) {
    const abrir = () => abrirProduto(p.codigo);
    const versaoPadrao = p.pdf ? "pdf" : "impresso";
    return el("article", { class: "cartao" + (p.disponivel ? "" : " indisponivel"), "data-codigo": p.codigo },
      el("button", { class: "capa", type: "button", onclick: abrir, "aria-label": `Ver detalhes de ${p.nome}` }, imagem(p),
        p.disponivel ? null : el("span", { class: "selo-indisponivel", text: "Indisponível no momento" })),
      el("div", { class: "corpo" },
        el("span", { class: "colecao", text: p.colecao }),
        el("h3", {}, el("button", { type: "button", onclick: abrir, text: p.nome })),
        p.frase && el("p", { class: "frase", text: p.frase }),
        el("div", { class: "precos" },
          p.pdf && el("span", { class: "etiqueta", text: `PDF ${brl(p.pdf)}` }),
          p.impresso && el("span", { class: "etiqueta imp", text: `Impresso ${brl(p.impresso)}` })),
        el("div", { class: "botoes" },
          el("button", { class: "btn sec", type: "button", onclick: abrir, text: "Ver por dentro" }),
          p.disponivel
            ? el("a", { class: "btn whats", href: linkWhats(mensagemPedido([{ codigo: p.codigo, versao: versaoPadrao, qtd: 1 }])), target: "_blank", rel: "noopener", "data-pedir": p.codigo, text: "Pedir" })
            : el("a", { class: "btn sec avise", href: linkWhats(mensagemAviso(p)), target: "_blank", rel: "noopener", "data-avise": p.codigo, text: "Avise-me" }))));
  }
  function filtrar() {
    const q = semAcento($("#busca").value).trim();
    const termos = q.split(/\s+/).filter(Boolean);
    const vis = PRODUTOS.filter((p) => p.mostrar)
      .filter((p) => !colecaoAtual || p.colecao === colecaoAtual)
      .filter((p) => !soDisponiveis || p.disponivel)
      .filter((p) => {
        if (!termos.length) return true;
        const alvo = semAcento([p.nome, p.frase, p.tipo, p.colecao, p.descricao, p.codigo, p.itens.join(" ")].join(" "));
        return termos.every((t) => alvo.includes(t));
      })
      .sort((a, b) => (b.disponivel - a.disponivel) || (b.destaque - a.destaque));
    const grade = $("#grade");
    grade.replaceChildren(...vis.map(cartao));
    $("#vazio").hidden = vis.length > 0;
    const disp = vis.filter((p) => p.disponivel).length;
    $("#contagem").textContent = `${vis.length} ${vis.length === 1 ? "produto" : "produtos"}${q ? ` para “${$("#busca").value.trim()}”` : ""}${colecaoAtual ? ` em ${colecaoAtual}` : ""} · ${disp} ${disp === 1 ? "disponível" : "disponíveis"} agora`;
  }
  function desenharColecoes() {
    const nomes = [...new Set(PRODUTOS.filter((p) => p.mostrar).map((p) => p.colecao))];
    const nav = $("#colecoes");
    const botao = (rotulo, valor) => el("button", {
      type: "button", "aria-pressed": String(colecaoAtual === valor), text: rotulo,
      onclick: () => { colecaoAtual = valor; desenharColecoes(); filtrar(); },
    });
    const filtroDisp = el("button", {
      type: "button", class: "chip-disp", "aria-pressed": String(soDisponiveis), text: "✓ Só disponíveis",
      onclick: () => { soDisponiveis = !soDisponiveis; desenharColecoes(); filtrar(); },
    });
    nav.replaceChildren(filtroDisp, botao("Todos", ""), ...nomes.map((n) => botao(n, n)));
  }

  /* ---------- página do produto ---------- */
  function abrirProduto(codigo, semHistorico) {
    const p = PRODUTOS.find((x) => x.codigo === codigo && x.mostrar);
    if (!p) return;
    let versao = p.pdf ? "pdf" : "impresso";
    let qtd = 1;

    // galeria: capa, artes de cada versão e prévias internas
    const principal = el("div", { class: "principal" });
    const minis = el("div", { class: "miniaturas" });
    const legenda = el("p", { class: "legenda" });
    function legendaDe(src) {
      if (src === p.artePdf) return "Arte de divulgação da versão PDF.";
      if (src === p.arteImpresso) return "Arte de divulgação da versão impressa (ilustração).";
      if (src.includes("previas/")) return "Prévia das páginas internas (amostra em baixa resolução).";
      return p.temFoto ? "Capa e contracapa (amostra)." : "";
    }
    function mostrar(src) {
      principal.replaceChildren(src ? el("img", { src, alt: `${p.nome} — ${legendaDe(src) || "imagem"}`, width: "1100", height: "778" }) : imagem(p));
      legenda.textContent = src ? legendaDe(src) : "";
      minis.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.src === src)));
    }
    if (p.imagens.length > 1) {
      for (const [i, src] of p.imagens.entries()) {
        minis.append(el("button", { type: "button", "aria-label": `Imagem ${i + 1}`, "data-src": src, onclick: () => mostrar(src) }, el("img", { src, alt: "", loading: "lazy" })));
      }
    }

    const info = el("div", { class: "info" },
      el("span", { class: "colecao", text: [p.colecao, p.tipo].filter(Boolean).join(" · ") }),
      el("h2", { id: "dlg-titulo", text: p.nome }),
      p.frase && el("p", { class: "frase", text: p.frase }));

    if (p.disponivel) {
      const pedir = el("a", { class: "btn whats largo", target: "_blank", rel: "noopener", id: "pedir-produto", text: "Pedir pelo WhatsApp" });
      const qtdBox = el("label", { class: "quantidade" }, "Quantidade",
        el("input", { type: "number", min: "1", max: "50", value: "1", oninput: (e) => { qtd = Math.min(50, Math.max(1, parseInt(e.target.value, 10) || 1)); atualizar(); } }));
      const obs = p.obs ? el("p", { class: "obs", text: p.obs }) : null;
      function atualizar(trocarImagem) {
        pedir.href = linkWhats(mensagemPedido([{ codigo: p.codigo, versao, qtd }]));
        qtdBox.hidden = versao !== "impresso";
        if (obs) obs.hidden = versao !== "impresso";
        const arte = versao === "pdf" ? p.artePdf : p.arteImpresso;
        if (trocarImagem && arte) mostrar(arte);
      }
      const opcao = (valor, titulo, detalhe, preco) => el("label", { class: "opcao" },
        el("input", { type: "radio", name: "versao", value: valor, checked: versao === valor, onchange: () => { versao = valor; atualizar(true); } }),
        el("span", { class: "rotulo" }, el("strong", { text: titulo }), el("small", { text: detalhe })),
        el("span", { class: "valor", text: brl(preco) + (p.sufixo ? ` ${p.sufixo}` : "") }));
      anexar(info, 
        el("fieldset", { class: "opcoes" }, el("legend", { text: "Escolha a versão" }),
          p.pdf && opcao("pdf", "PDF para imprimir", "Enviado no seu WhatsApp depois do Pix. Uso pessoal.", p.pdf),
          p.impresso && opcao("impresso", "Impresso por encomenda", `Entrega somente em ${CFG.cidade || "Tefé-AM"}; taxa combinada.`, p.impresso)),
        qtdBox, obs,
        el("div", { class: "acoes-produto" }, pedir,
          el("button", { class: "btn sec largo", type: "button", id: "adicionar-lista", text: "Adicionar à minha lista", onclick: (e) => {
            const b = e.currentTarget;
            adicionar(p.codigo, versao, qtd); b.textContent = "Adicionado ✓"; setTimeout(() => { b.textContent = "Adicionar à minha lista"; }, 1600);
          } })));
      atualizar(false);
    } else {
      anexar(info, 
        el("div", { class: "aviso-indisponivel", role: "status" },
          el("strong", { text: "Indisponível no momento" }),
          el("p", { text: "Este produto ainda está sendo finalizado. Toque abaixo e eu te aviso no WhatsApp quando ficar pronto." })),
        el("ul", { class: "precos-previstos" },
          p.pdf && el("li", { text: `PDF: ${brl(p.pdf)}${p.sufixo ? " " + p.sufixo : ""}` }),
          p.impresso && el("li", { text: `Impresso (Tefé): ${brl(p.impresso)}${p.sufixo ? " " + p.sufixo : ""}` })),
        el("div", { class: "acoes-produto" },
          el("a", { class: "btn sec largo", id: "avise-produto", href: linkWhats(mensagemAviso(p)), target: "_blank", rel: "noopener", text: "Me avise quando chegar" })));
    }

    const urlProduto = location.href.split("#")[0] + "#" + p.codigo;
    anexar(info, 
      p.descricao && el("div", {}, p.descricao.split(/\n\s*\n/).map((par) => el("p", { text: par }))),
      p.itens.length ? el("div", {}, el("h3", { text: "O que tem dentro" }), el("ul", {}, p.itens.map((t) => el("li", { text: t })))) : null,
      p.espec && el("p", { class: "espec", text: p.espec }),
      el("p", { class: "compartilhar" }, "Link deste produto: ", el("a", { href: urlProduto, text: "copiar", onclick: (e) => {
        e.preventDefault();
        navigator.clipboard?.writeText(urlProduto).then(() => { e.target.textContent = "copiado ✓"; }).catch(() => { e.target.textContent = urlProduto; });
      } })));

    $("#produto").replaceChildren(el("div", { class: "galeria" }, principal, p.imagens.length > 1 ? minis : null, legenda), info);
    mostrar(p.imagens[0] || "");
    const dlg = $("#dlg-produto");
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    codigoAberto = p.codigo;
    abertoComHistorico = false;
    if (!semHistorico && location.hash !== "#" + p.codigo) { history.pushState(null, "", "#" + p.codigo); abertoComHistorico = true; }
  }

  /* ---------- início ---------- */
  function aplicarConfig() {
    const geral = linkWhats(CFG.saudacao_geral || "Oi, Jay! Vim pelo catálogo do site e quero saber mais.");
    document.querySelectorAll("[data-whats-geral]").forEach((a) => { a.href = geral; });
    document.querySelectorAll("[data-whats-exibicao]").forEach((s) => { s.textContent = CFG.whatsapp_exibicao || ""; });
    document.querySelectorAll("[data-instagram]").forEach((a) => { a.href = `https://instagram.com/${CFG.instagram}`; });
    document.querySelectorAll("[data-instagram-exibicao]").forEach((s) => { s.textContent = "@" + CFG.instagram; });
    document.querySelectorAll("[data-cidade]").forEach((s) => { s.textContent = CFG.cidade || "Tefé-AM"; });
    document.querySelectorAll("[data-aviso-pdf]").forEach((s) => { s.textContent = CFG.aviso_pdf || ""; });
    document.querySelectorAll("[data-aviso-impresso]").forEach((s) => { s.textContent = CFG.aviso_impresso || ""; });
    document.querySelectorAll("[data-ano]").forEach((s) => { s.textContent = new Date().getFullYear(); });
  }
  function abrirPeloEndereco() {
    const cod = decodeURIComponent(location.hash.slice(1));
    const dlg = $("#dlg-produto");
    if (cod && PRODUTOS.some((p) => p.codigo === cod && p.mostrar)) abrirProduto(cod, true);
    else if (dlg.open) { fechandoPorNavegacao = true; dlg.close(); }
  }

  async function iniciar() {
    try {
      const [cfg, csv] = await Promise.all([
        fetch("configuracoes.json", { cache: "no-cache" }).then((r) => r.json()),
        fetch("produtos.csv", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("csv " + r.status); return r.arrayBuffer(); }),
      ]);
      CFG = cfg;
      PRODUTOS = lerCSV(decodificar(csv)).map(montarProduto);
    } catch (e) {
      console.error(e);
      $("#erro-carga").hidden = false;
      return;
    }
    aplicarConfig();
    const precos = PRODUTOS.filter((p) => p.mostrar && p.pdf).map((p) => p.pdf);
    if (precos.length) document.querySelectorAll("[data-preco-minimo]").forEach((s) => { s.textContent = brl(Math.min(...precos)); });
    LISTA = lerLista();
    desenharColecoes();
    filtrar();
    desenharBarra();
    abrirPeloEndereco();

    $("#busca").addEventListener("input", filtrar);
    window.addEventListener("hashchange", abrirPeloEndereco);
    window.addEventListener("popstate", abrirPeloEndereco);
    for (const d of document.querySelectorAll("dialog")) {
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      d.querySelector("[data-fechar]").addEventListener("click", () => d.close());
    }
    $("#dlg-produto").addEventListener("close", () => {
      if (fechandoPorNavegacao) { fechandoPorNavegacao = false; return; }
      // fechou pela pessoa (X, Esc ou clique fora): tira o #código do endereço sem criar páginas extras no "voltar"
      if (location.hash !== "#" + codigoAberto) return;
      if (abertoComHistorico) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    });
    $("#abrir-lista").addEventListener("click", () => { desenharLista(); $("#dlg-lista").showModal(); });
    $("#lista-limpar").addEventListener("click", () => { LISTA = []; salvarLista(); $("#dlg-lista").close(); });
  }

  // exposto para os testes automáticos
  window.__catalogo = { lerCSV, decodificar, centavos, mensagemPedido: (i) => mensagemPedido(i), produtos: () => PRODUTOS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();

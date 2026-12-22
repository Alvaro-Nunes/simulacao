// Acréscimo total da maquininha por parcela (derivado da simulação de R$ 5.000:
// total ÷ 5.000 − 1). Índice 0 = 1x (à vista), índice 17 = 18x.
const TAXAS_CARTAO = [
  0.034234, 0.051636, 0.061010, 0.070322, 0.079798, 0.089326,
  0.103754, 0.113340, 0.123092, 0.133018, 0.142858, 0.152870,
  0.169592, 0.179802, 0.190050, 0.200192, 0.210656, 0.221004
];

function taxaCartaoPadrao(prazo) {
  return TAXAS_CARTAO[prazo - 1];
}

const LOJAS = {
  elite: {
    nome: "Elite Veículos",
    descricao: "Veja as condições de pagamento para o seu próximo veículo.",
    logoClaro: "assets/elite-tema-claro.png",
    logoEscuro: "assets/elite-tema-escuro.png",
    parcelasBoleto: [12, 24, 36],
    taxasBoleto: { 12: 0.04, 24: 0.035, 36: 0.032 }
  },
  itroca: {
    nome: "iTroca Phone",
    descricao: "Veja as condições de pagamento para seu próximo iPhone.",
    logoClaro: "assets/itroca-tema-claro.png",
    logoEscuro: "assets/itroca-tema-escuro.png",
    parcelasBoleto: [6, 12, 18],
    taxasBoleto: { 6: 0.04, 12: 0.037, 18: 0.035 }
  }
};

const app = document.querySelector("#app");
const storeSelect = document.querySelector("#store-select");
const simulator = document.querySelector("#simulator");
const brand = document.querySelector("#brand-home");
const brandLogo = document.querySelector("#brand-logo");
const brandName = document.querySelector("#brand-name");
const themeToggle = document.querySelector("#theme-toggle");
const themeLabel = document.querySelector("#theme-label");
const storeSwitch = document.querySelector("#store-switch");
const adminOpen = document.querySelector("#admin-open");
const productInput = document.querySelector("#product-value");
const entryInput = document.querySelector("#down-payment");
const installmentsSelect = document.querySelector("#installments");
const installmentField = document.querySelector("#installment-field");
const resultEmpty = document.querySelector("#result-empty");
const resultContent = document.querySelector("#result-content");
const cardHighlight = document.querySelector("#card-highlight");
const boletoOptions = document.querySelector("#boleto-options");
const adminDialog = document.querySelector("#admin-dialog");
const restoreDialog = document.querySelector("#restore-dialog");

let lojaAtual = "elite";
let lojaAdmin = "elite";
let formaPagamento = "boleto";

function formaSelecionada() {
  return document.querySelector("input[name='payment']:checked")?.value ?? "boleto";
}
let configuracoes = {
  elite: carregarConfiguracoes("elite"),
  itroca: carregarConfiguracoes("itroca")
};

function configuracaoPadrao(loja) {
  return {
    fatorPlanilha: 0.2,
    taxasBoleto: { ...LOJAS[loja].taxasBoleto },
    acrescimosCartao: Object.fromEntries(
      Array.from({ length: 18 }, (_, indice) => [indice + 1, taxaCartaoPadrao(indice + 1)])
    )
  };
}

function configuracaoValida(loja, config) {
  if (!config || typeof config !== "object" || !Number.isFinite(config.fatorPlanilha) || config.fatorPlanilha < 0) return false;
  return LOJAS[loja].parcelasBoleto.every((prazo) => Number.isFinite(config.taxasBoleto?.[prazo]) && config.taxasBoleto[prazo] >= 0)
    && Array.from({ length: 18 }, (_, indice) => indice + 1).every((prazo) => Number.isFinite(config.acrescimosCartao?.[prazo]) && config.acrescimosCartao[prazo] >= 0);
}

// Chave "v2": configurações antigas do cartão não sobrescrevem as novas taxas.
const CHAVE_CONFIG = (loja) => `simulador-config-v3-${loja}`;

function carregarConfiguracoes(loja) {
  const padrao = configuracaoPadrao(loja);
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CONFIG(loja)));
    return configuracaoValida(loja, salvo) ? salvo : padrao;
  } catch {
    return padrao;
  }
}

function salvarConfiguracoes(loja) {
  try {
    localStorage.setItem(CHAVE_CONFIG(loja), JSON.stringify(configuracoes[loja]));
    return true;
  } catch {
    return false;
  }
}

function definirTema(tema) {
  const escuro = tema === "dark";
  app.dataset.theme = escuro ? "dark" : "light";
  themeLabel.textContent = escuro ? "Tema claro" : "Tema escuro";
  themeToggle.setAttribute("aria-label", escuro ? "Ativar tema claro" : "Ativar tema escuro");
  document.querySelector(".theme-glyph").textContent = escuro ? "☼" : "◐";
  try { localStorage.setItem("simulador-tema", app.dataset.theme); } catch {}
  atualizarIdentidade();
}

function atualizarIdentidade() {
  const loja = LOJAS[lojaAtual];
  const caminhoLogo = app.dataset.theme === "dark" ? loja.logoEscuro : loja.logoClaro;
  app.dataset.shop = lojaAtual;
  brand.dataset.shop = lojaAtual;
  brandLogo.src = caminhoLogo;
  brandLogo.alt = loja.nome;
  brandName.textContent = loja.nome;
  document.querySelector("#shop-title").textContent = loja.nome;
  document.querySelector("#shop-description").textContent = loja.descricao;
  for (const [id, dados] of Object.entries(LOJAS)) {
    const logo = document.querySelector(`[data-shop-choice="${id}"] img`);
    logo.src = app.dataset.theme === "dark" ? dados.logoEscuro : dados.logoClaro;
  }
  document.querySelector("meta[name='theme-color']").content = app.dataset.theme === "dark" ? "#17191c" : "#f3f4f5";
}

function mostrarSelecaoLojas() {
  storeSelect.hidden = false;
  simulator.hidden = true;
  storeSwitch.hidden = true;
  adminOpen.hidden = true;
}

function mostrarSimulador() {
  storeSelect.hidden = true;
  simulator.hidden = false;
  storeSwitch.hidden = false;
  adminOpen.hidden = false;
}

function escolherLoja(loja) {
  if (!LOJAS[loja]) return;
  const anterior = lojaAtual;
  const prazoAnterior = Number(installmentsSelect.value);
  lojaAtual = loja;
  atualizarIdentidade();
  atualizarOpcoesParcelas(prazoAnterior);
  if (anterior !== loja) limparResultado();
  mostrarSimulador();
}

function obterPrazos() {
  return formaPagamento === "boleto"
    ? LOJAS[lojaAtual].parcelasBoleto
    : Array.from({ length: 18 }, (_, indice) => indice + 1);
}

function atualizarOpcoesParcelas(prazoPreferido) {
  formaPagamento = formaSelecionada();
  const prazos = obterPrazos();
  installmentsSelect.replaceChildren(...prazos.map((prazo) => {
    const opcao = document.createElement("option");
    opcao.value = prazo;
    opcao.textContent = `${prazo}x`;
    return opcao;
  }));
  installmentsSelect.value = prazos.includes(prazoPreferido) ? String(prazoPreferido) : String(prazos[0]);
  // No boleto todas as opções são mostradas no resultado, então o seletor fica oculto.
  if (installmentField) installmentField.hidden = formaPagamento === "boleto";
  document.querySelector("#installments-hint").textContent = "Escolha de 1 a 18 parcelas.";
}

function limparErros() {
  for (const id of ["product", "entry", "installments"]) {
    document.querySelector(`#${id}-error`).textContent = "";
  }
  for (const input of [productInput, entryInput, installmentsSelect]) input.removeAttribute("aria-invalid");
  document.querySelector("#form-error").hidden = true;
}

function mostrarErroCampo(id, mensagem) {
  const inputId = id === "product" ? "product-value" : id === "entry" ? "down-payment" : "installments";
  document.querySelector(`#${id}-error`).textContent = mensagem;
  document.querySelector(`#${inputId}`).setAttribute("aria-invalid", "true");
}

function lerValorMonetario(valor) {
  let texto = valor.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!texto) return null;
  if (texto.includes(",")) {
    if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(texto)) return NaN;
    texto = texto.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, "");
  } else if (!/^-?\d+(?:\.\d{1,2})?$/.test(texto)) {
    return NaN;
  }
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : NaN;
}

function formatarMoeda(valor) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

function calcularParcelaFixa(valorPresente, taxa, quantidade) {
  if (taxa === 0) return valorPresente / quantidade;
  return valorPresente * taxa / (1 - Math.pow(1 + taxa, -quantidade));
}

function validarSimulacao() {
  limparErros();
  const produto = lerValorMonetario(productInput.value);
  const entrada = entryInput.value.trim() ? lerValorMonetario(entryInput.value) : 0;
  let valido = true;
  if (produto === null) { mostrarErroCampo("product", "Informe o valor do produto."); valido = false; }
  else if (!Number.isFinite(produto)) { mostrarErroCampo("product", "Informe um valor monetário válido."); valido = false; }
  else if (produto <= 0) { mostrarErroCampo("product", "O valor do produto deve ser maior que zero."); valido = false; }
  if (entrada === null || !Number.isFinite(entrada)) { mostrarErroCampo("entry", "Informe um valor de entrada válido."); valido = false; }
  else if (entrada < 0) { mostrarErroCampo("entry", "A entrada não pode ser negativa."); valido = false; }
  else if (Number.isFinite(produto) && entrada > produto) { mostrarErroCampo("entry", "A entrada não pode ser maior que o valor do produto."); valido = false; }
  let quantidade = null;
  if (formaPagamento === "cartao") {
    quantidade = Number(installmentsSelect.value);
    if (!obterPrazos().includes(quantidade)) { mostrarErroCampo("installments", "Selecione uma quantidade de parcelas válida."); valido = false; }
  }
  return valido ? { produto, entrada, quantidade } : null;
}

function calcularBoleto(produto, entrada, quantidade) {
  const config = configuracoes[lojaAtual];
  const valorLiquido = produto - entrada;
  // As duas planilhas aplicam este acréscimo antes de calcular o PMT.
  const valorBase = valorLiquido * (1 + config.fatorPlanilha);
  const taxa = config.taxasBoleto[quantidade];
  const parcela = calcularParcelaFixa(valorBase, taxa, quantidade);
  let saldo = valorBase;
  const parcelas = [];
  for (let numero = 1; numero <= quantidade; numero += 1) {
    const juros = saldo * taxa;
    const amortizacao = parcela - juros;
    saldo = Math.max(0, saldo - amortizacao);
    parcelas.push({ numero, valor: parcela, juros, amortizacao, saldo });
  }
  return { quantidade, parcela, parcelas };
}

function calcularCartao(produto, entrada, quantidade) {
  const valorLiquido = produto - entrada;
  const acrescimo = configuracoes[lojaAtual].acrescimosCartao[quantidade];
  const totalParcelas = valorLiquido * (1 + acrescimo);
  return { quantidade, parcela: totalParcelas / quantidade };
}

function renderizarCabecalhoResultado(produto, entrada) {
  resultEmpty.hidden = true;
  resultContent.hidden = false;
  document.querySelector("#result-product").textContent = formatarMoeda(produto);
  document.querySelector("#result-entry").textContent = formatarMoeda(entrada);
}

function renderizarCartao(resultado, produto, entrada) {
  renderizarCabecalhoResultado(produto, entrada);
  cardHighlight.hidden = false;
  boletoOptions.hidden = true;
  boletoOptions.replaceChildren();
  document.querySelector("#result-installment").textContent = formatarMoeda(resultado.parcela);
  document.querySelector("#result-count").textContent = resultado.quantidade === 1
    ? "à vista"
    : `em ${resultado.quantidade} parcelas`;
}

function htmlOpcaoBoleto(opcao) {
  return `
    <div class="installment-highlight">
      <span class="result-label">Valor de cada parcela</span>
      <strong>${formatarMoeda(opcao.parcela)}</strong>
      <span class="installment-count">em ${opcao.quantidade} parcelas</span>
    </div>`;
}

function renderizarBoleto(opcoes, produto, entrada) {
  renderizarCabecalhoResultado(produto, entrada);
  cardHighlight.hidden = true;
  boletoOptions.hidden = false;
  boletoOptions.innerHTML = opcoes.map(htmlOpcaoBoleto).join("");
}

function limparResultado() {
  resultEmpty.hidden = false;
  resultContent.hidden = true;
  cardHighlight.hidden = false;
  boletoOptions.hidden = true;
  boletoOptions.replaceChildren();
}

function formatarPercentualInput(taxa) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 }).format(taxa * 100);
}

function renderizarConfiguracoes() {
  const config = configuracoes[lojaAdmin];
  const linhasBoleto = LOJAS[lojaAdmin].parcelasBoleto.map((prazo) => `
    <div class="admin-rate">
      <label for="admin-boleto-${prazo}">${prazo}x</label>
      <input id="admin-boleto-${prazo}" data-config-key="boleto:${prazo}" type="text" inputmode="decimal" value="${formatarPercentualInput(config.taxasBoleto[prazo])}" aria-label="Taxa mensal do boleto em ${prazo} parcelas">
      <small>Taxa mensal (%)</small>
      <small class="field-error"></small>
    </div>`).join("");
  const linhasCartao = Array.from({ length: 18 }, (_, indice) => indice + 1).map((prazo) => `
    <div class="admin-rate">
      <label for="admin-cartao-${prazo}">${prazo}x</label>
      <input id="admin-cartao-${prazo}" data-config-key="cartao:${prazo}" type="text" inputmode="decimal" value="${formatarPercentualInput(config.acrescimosCartao[prazo])}" aria-label="Taxa da maquininha em ${prazo} parcelas">
      <small>Taxa da maquininha (%)</small>
      <small class="field-error"></small>
    </div>`).join("");
  document.querySelector("#admin-content").innerHTML = `
    <section class="admin-section">
      <h3>Financiamento próprio</h3>
      <p>Taxas editáveis para os prazos desta loja. Não aparecem na proposta do cliente.</p>
      <label class="field admin-field" for="admin-fator-planilha"><span>Acréscimo da base da planilha (%)</span><input class="admin-rate-input" id="admin-fator-planilha" data-config-key="fator" type="text" inputmode="decimal" value="${formatarPercentualInput(config.fatorPlanilha)}" aria-label="Acréscimo percentual aplicado à base do boleto"><small class="field-error"></small></label>
      <div class="admin-rate-grid">${linhasBoleto}</div>
    </section>
    <section class="admin-section">
      <h3>Cartão de crédito</h3>
      <p>Taxa da maquininha por prazo (à vista = 1x). Aplicada sobre o valor financiado.</p>
      <div class="admin-rate-grid">${linhasCartao}</div>
    </section>`;
  document.querySelectorAll("[data-admin-shop]").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.adminShop === lojaAdmin)));
  document.querySelector("#admin-status").textContent = "";
}

function lerPercentual(texto) {
  const valor = texto.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(valor)) return NaN;
  return Number(valor) / 100;
}

function validarConfiguracao(formulario) {
  let valido = true;
  const nova = configuracaoPadrao(lojaAdmin);
  for (const campo of formulario.querySelectorAll("[data-config-key]")) {
    const taxa = lerPercentual(campo.value);
    const erro = !Number.isFinite(taxa) || taxa < 0;
    campo.setAttribute("aria-invalid", String(erro));
    const mensagem = campo.parentElement.querySelector(".field-error");
    if (mensagem) mensagem.textContent = erro ? "Informe uma taxa válida, igual ou maior que zero." : "";
    if (erro) { valido = false; continue; }
    const [tipo, prazo] = campo.dataset.configKey.split(":");
    if (tipo === "fator") nova.fatorPlanilha = taxa;
    else if (tipo === "boleto") nova.taxasBoleto[prazo] = taxa;
    else nova.acrescimosCartao[prazo] = taxa;
  }
  return valido ? nova : null;
}

function abrirConfiguracoes() {
  lojaAdmin = lojaAtual;
  renderizarConfiguracoes();
  adminDialog.showModal();
}

document.querySelectorAll("[data-shop-choice]").forEach((botao) => botao.addEventListener("click", () => escolherLoja(botao.dataset.shopChoice)));
document.querySelector("#back-to-stores").addEventListener("click", mostrarSelecaoLojas);
storeSwitch.addEventListener("click", mostrarSelecaoLojas);
brand.addEventListener("click", (evento) => { evento.preventDefault(); mostrarSelecaoLojas(); });
themeToggle.addEventListener("click", () => definirTema(app.dataset.theme === "dark" ? "light" : "dark"));

document.querySelectorAll("input[name='payment']").forEach((radio) => radio.addEventListener("change", () => {
  if (!radio.checked) return;
  formaPagamento = formaSelecionada();
  atualizarOpcoesParcelas(Number(installmentsSelect.value));
  limparErros();
  limparResultado();
}));

productInput.addEventListener("input", () => { productInput.removeAttribute("aria-invalid"); document.querySelector("#product-error").textContent = ""; });
entryInput.addEventListener("input", () => { entryInput.removeAttribute("aria-invalid"); document.querySelector("#entry-error").textContent = ""; });
installmentsSelect.addEventListener("change", () => { installmentsSelect.removeAttribute("aria-invalid"); document.querySelector("#installments-error").textContent = ""; });

document.querySelector("#simulation-form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  formaPagamento = formaSelecionada();
  const dados = validarSimulacao();
  if (!dados) return;
  if (formaPagamento === "boleto") {
    const opcoes = LOJAS[lojaAtual].parcelasBoleto.map((prazo) => calcularBoleto(dados.produto, dados.entrada, prazo));
    renderizarBoleto(opcoes, dados.produto, dados.entrada);
  } else {
    const resultado = calcularCartao(dados.produto, dados.entrada, dados.quantidade);
    renderizarCartao(resultado, dados.produto, dados.entrada);
  }
});

document.querySelector("#new-simulation").addEventListener("click", () => {
  productInput.value = "";
  entryInput.value = "";
  limparErros();
  limparResultado();
  productInput.focus();
});

adminOpen.addEventListener("click", abrirConfiguracoes);
document.querySelector("#admin-close").addEventListener("click", () => adminDialog.close());
document.querySelectorAll("[data-admin-shop]").forEach((tab) => tab.addEventListener("click", () => {
  lojaAdmin = tab.dataset.adminShop;
  renderizarConfiguracoes();
}));

document.querySelector("#admin-form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const nova = validarConfiguracao(evento.currentTarget);
  if (!nova) {
    document.querySelector("#admin-status").textContent = "Revise os campos destacados antes de salvar.";
    return;
  }
  configuracoes[lojaAdmin] = nova;
  const salvou = salvarConfiguracoes(lojaAdmin);
  renderizarConfiguracoes();
  document.querySelector("#admin-status").textContent = salvou
    ? "Configurações salvas neste navegador."
    : "Não foi possível salvar neste navegador.";
});

document.querySelector("#restore-open").addEventListener("click", () => restoreDialog.showModal());
document.querySelector("#restore-cancel").addEventListener("click", () => restoreDialog.close());
document.querySelector("#restore-confirm").addEventListener("click", () => {
  configuracoes[lojaAdmin] = configuracaoPadrao(lojaAdmin);
  const salvou = salvarConfiguracoes(lojaAdmin);
  restoreDialog.close();
  renderizarConfiguracoes();
  document.querySelector("#admin-status").textContent = salvou
    ? "Configurações originais restauradas."
    : "Valores originais aplicados; não foi possível gravá-los no navegador.";
});

try { definirTema(localStorage.getItem("simulador-tema") === "dark" ? "dark" : "light"); }
catch { definirTema("light"); }
atualizarOpcoesParcelas(LOJAS[lojaAtual].parcelasBoleto[0]);
atualizarIdentidade();


import { supabase } from "../adm/js/config.js";

// ==========================================
// LAEF — HORÁRIOS DOS MONITORES
// ==========================================

const listaMonitores = document.getElementById("monitores-lista");
const filtroDia = document.getElementById("filtro-dia");

const tabela = document.querySelector(".monitores-tabela");

const containerTabela = document.querySelector(
    ".monitores-tabela-container"
);

const cabecalhoTabela = tabela.querySelector("thead tr");


// ==========================================
// DIAS DA SEMANA
// ==========================================

const dias = [
    "segunda",
    "terca",
    "quarta",
    "quinta",
    "sexta",
    "sabado"
];

const nomesDias = {
    segunda: "Segunda",
    terca: "Terça",
    quarta: "Quarta",
    quinta: "Quinta",
    sexta: "Sexta",
    sabado: "Sábado"
};


// ==========================================
// ESTADO DA PÁGINA
// ==========================================

let monitoresCarregados = [];

let carregando = false;
let erroCarregamento = false;


// ==========================================
// VALIDAR HORÁRIO
// ==========================================

function possuiHorarioNoDia(monitor, dia) {

    const valor = monitor[dia];

    if (valor === null || valor === undefined) {
        return false;
    }

    const texto = String(valor).trim();

    return (
        texto !== "" &&
        texto !== "—" &&
        texto !== "–" &&
        texto !== "-"
    );

}


// ==========================================
// OBTER DIAS VISÍVEIS
// ==========================================

function obterDiasVisiveis() {

    const diaSelecionado = filtroDia.value;

    if (dias.includes(diaSelecionado)) {
        return [diaSelecionado];
    }

    return dias;

}


// ==========================================
// ATUALIZAR CABEÇALHO DA TABELA
// ==========================================

function atualizarCabecalho(diasVisiveis) {

    cabecalhoTabela.replaceChildren();

    const colunaMonitor = document.createElement("th");

    colunaMonitor.textContent = "Monitor";
    colunaMonitor.scope = "col";

    cabecalhoTabela.appendChild(colunaMonitor);

    diasVisiveis.forEach((dia) => {

        const coluna = document.createElement("th");

        coluna.textContent = nomesDias[dia];
        coluna.scope = "col";
        coluna.dataset.dia = dia;

        cabecalhoTabela.appendChild(coluna);

    });

    // Ativa o layout compacto quando
    // apenas um dia estiver selecionado.

    tabela.classList.toggle(
        "filtro-ativo",
        diasVisiveis.length === 1
    );

    // Retorna a rolagem ao início da tabela.

    if (containerTabela) {
        containerTabela.scrollLeft = 0;
    }

}


// ==========================================
// EXIBIR MENSAGENS NA TABELA
// ==========================================

function exibirMensagem(mensagem, quantidadeColunas) {

    listaMonitores.replaceChildren();

    const linha = document.createElement("tr");

    const celula = document.createElement("td");

    celula.colSpan = quantidadeColunas;
    celula.textContent = mensagem;

    celula.classList.add("monitores-estado");

    linha.appendChild(celula);

    listaMonitores.appendChild(linha);

}


// ==========================================
// CRIAR CÉLULA DE HORÁRIO
// ==========================================

function criarCelulaHorario(monitor, dia) {

    const celula = document.createElement("td");

    celula.dataset.dia = dia;

    if (possuiHorarioNoDia(monitor, dia)) {

        celula.textContent = String(monitor[dia]).trim();

        celula.classList.add("horario-disponivel");

    } else {

        celula.textContent = "—";

        celula.classList.add("horario-vazio");

    }

    return celula;

}


// ==========================================
// CRIAR LINHA DO MONITOR
// ==========================================

function criarLinhaMonitor(monitor, diasVisiveis) {

    const linha = document.createElement("tr");

    const nome = document.createElement("td");

    nome.textContent = monitor.nome || "Monitor";

    linha.appendChild(nome);

    diasVisiveis.forEach((dia) => {

        const celula = criarCelulaHorario(monitor, dia);

        linha.appendChild(celula);

    });

    return linha;

}


// ==========================================
// RENDERIZAR TABELA
// ==========================================

function renderizarMonitores() {

    const diasVisiveis = obterDiasVisiveis();

    const quantidadeColunas = diasVisiveis.length + 1;

    const filtroAtivo = diasVisiveis.length === 1;

    atualizarCabecalho(diasVisiveis);


    // ======================================
    // ESTADO DE CARREGAMENTO
    // ======================================

    if (carregando) {

        exibirMensagem(
            "Carregando horários dos monitores...",
            quantidadeColunas
        );

        return;

    }


    // ======================================
    // ESTADO DE ERRO
    // ======================================

    if (erroCarregamento) {

        exibirMensagem(
            "Não foi possível carregar os horários.",
            quantidadeColunas
        );

        return;

    }


    // ======================================
    // FILTRAR MONITORES
    // ======================================

    const monitoresFiltrados = filtroAtivo

        ? monitoresCarregados.filter((monitor) => {

            return possuiHorarioNoDia(
                monitor,
                diasVisiveis[0]
            );

        })

        : monitoresCarregados;


    // ======================================
    // NENHUM RESULTADO
    // ======================================

    if (monitoresFiltrados.length === 0) {

        const mensagem = filtroAtivo

            ? "Nenhum monitor com horário cadastrado para este dia."

            : "Nenhum horário de monitor disponível no momento.";

        exibirMensagem(
            mensagem,
            quantidadeColunas
        );

        return;

    }


    // ======================================
    // CONSTRUIR TABELA
    // ======================================

    const fragmento = document.createDocumentFragment();

    monitoresFiltrados.forEach((monitor) => {

        const linha = criarLinhaMonitor(
            monitor,
            diasVisiveis
        );

        fragmento.appendChild(linha);

    });

    listaMonitores.replaceChildren(fragmento);

}


// ==========================================
// FILTRO POR DIA DA SEMANA
// ==========================================

filtroDia.addEventListener("change", () => {

    renderizarMonitores();

});


// ==========================================
// CARREGAR MONITORES DO SUPABASE
// ==========================================

async function carregarMonitores() {

    carregando = true;
    erroCarregamento = false;

    filtroDia.disabled = true;

    renderizarMonitores();

    try {

        const { data, error } = await supabase

            .from("monitores")

            .select(`
                nome,
                segunda,
                terca,
                quarta,
                quinta,
                sexta,
                sabado,
                ordem
            `)

            .eq("status", "publicado")

            .order("ordem", {
                ascending: true
            })

            .order("nome", {
                ascending: true
            });

        if (error) {
            throw error;
        }

        monitoresCarregados = data || [];

    } catch (error) {

        console.error(
            "LAEF — Erro ao carregar monitores:",
            error
        );

        monitoresCarregados = [];

        erroCarregamento = true;

    } finally {

        carregando = false;

        filtroDia.disabled = false;

        renderizarMonitores();

    }

}


// ==========================================
// INICIALIZAÇÃO
// ==========================================

carregarMonitores();

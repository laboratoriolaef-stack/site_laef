
import { supabase } from "./config.js";

// ==========================================
// LAEF — ADMINISTRAÇÃO DA AGENDA
// ==========================================

const formulario = document.getElementById("evento-form");
const listaEventos = document.getElementById("eventos-list");

const campoId = document.getElementById("evento-id");
const campoTitulo = document.getElementById("titulo");
const campoDescricao = document.getElementById("descricao");
const campoData = document.getElementById("data_evento");
const campoDataFim = document.getElementById("data_fim");
const campoHoraInicio = document.getElementById("hora_inicio");
const campoHoraFim = document.getElementById("hora_fim");
const campoLocal = document.getElementById("local");
const campoCategoria = document.getElementById("categoria");
const campoLink = document.getElementById("link");
const campoOrdem = document.getElementById("ordem");
const campoStatus = document.getElementById("status");

const mensagemFormulario = document.getElementById("form-message");

const tituloFormulario = document.getElementById("form-title");
const botaoSalvar = document.getElementById("save-evento");
const botaoCancelar = document.getElementById("cancel-edit");

const totalEventos = document.getElementById("total-eventos");
const totalPublicados = document.getElementById("total-publicados");
const totalRascunhos = document.getElementById("total-rascunhos");

const statusLista = document.getElementById("list-status");
const contadorLista = document.getElementById("list-count");

const campoPesquisa = document.getElementById("search-evento");
const filtroStatus = document.getElementById("filter-status");

const botaoSair = document.getElementById("logout-button");

let eventos = [];


// ==========================================
// AUTENTICAÇÃO
// ==========================================

async function verificarAdministrador() {

    const { data: sessaoData, error: erroSessao } =
        await supabase.auth.getSession();

    if (erroSessao || !sessaoData.session) {
        window.location.href = "login.html";
        return false;
    }

    const usuario = sessaoData.session.user;

    const { data: perfil, error } = await supabase
        .from("perfis")
        .select("nome, ativo, cargo")
        .eq("id", usuario.id)
        .maybeSingle();

    if (
        error ||
        !perfil ||
        !perfil.ativo ||
        perfil.cargo !== "Administrador"
    ) {
        await supabase.auth.signOut();
        window.location.href = "login.html";
        return false;
    }

    document.getElementById("admin-name").textContent =
        perfil.nome || "Administrador";

    document.getElementById("admin-initial").textContent =
        (perfil.nome || "A").charAt(0).toUpperCase();

    return true;
}


// ==========================================
// MENSAGENS
// ==========================================

function mostrarMensagem(texto, tipo = "sucesso") {

    mensagemFormulario.textContent = texto;

    mensagemFormulario.className =
        `form-message ${tipo}`;

}


function limparMensagem() {

    mensagemFormulario.textContent = "";
    mensagemFormulario.className = "form-message";

}


// ==========================================
// FORMATAÇÃO
// ==========================================

function formatarData(data) {

    if (!data) return "Data não informada";

    const [ano, mes, dia] = data.split("-").map(Number);

    return new Date(ano, mes - 1, dia).toLocaleDateString(
        "pt-BR"
    );

}


function formatarPeriodo(dataInicio, dataFim) {

    if (!dataInicio) return "Data não informada";

    if (!dataFim || dataInicio === dataFim) {
        return formatarData(dataInicio);
    }

    return `${formatarData(dataInicio)} a ${formatarData(dataFim)}`;

}


function formatarHora(hora) {

    return hora ? hora.slice(0, 5) : "";

}


function criarElemento(tag, texto, classe = "") {

    const elemento = document.createElement(tag);

    elemento.textContent = texto;

    if (classe) {
        elemento.className = classe;
    }

    return elemento;

}


// ==========================================
// CARREGAR EVENTOS
// ==========================================

async function carregarEventos() {

    statusLista.textContent = "Carregando eventos...";

    const { data, error } = await supabase
        .from("eventos")
        .select("*")
        .order("data_evento", { ascending: true })
        .order("hora_inicio", { ascending: true });

    if (error) {

        console.error("Erro ao carregar eventos:", error);

        statusLista.textContent = "Erro ao carregar eventos.";

        listaEventos.replaceChildren();

        const linha = document.createElement("tr");
        const celula = criarElemento(
            "td",
            "Não foi possível carregar os eventos."
        );

        celula.colSpan = 5;

        linha.appendChild(celula);
        listaEventos.appendChild(linha);

        return;
    }

    eventos = data || [];

    atualizarIndicadores();
    renderizarLista();

    statusLista.textContent = "Eventos atualizados.";

}


// ==========================================
// INDICADORES
// ==========================================

function atualizarIndicadores() {

    const publicados = eventos.filter(
        evento => evento.status === "publicado"
    ).length;

    const rascunhos = eventos.filter(
        evento => evento.status === "rascunho"
    ).length;

    totalEventos.textContent = eventos.length;
    totalPublicados.textContent = publicados;
    totalRascunhos.textContent = rascunhos;

}


// ==========================================
// RENDERIZAR LISTAGEM
// ==========================================

function renderizarLista() {

    listaEventos.replaceChildren();

    const pesquisa = campoPesquisa.value
        .trim()
        .toLowerCase();

    const statusSelecionado = filtroStatus.value;

    const filtrados = eventos.filter(evento => {

        const correspondePesquisa =
            evento.titulo.toLowerCase().includes(pesquisa) ||
            (evento.local || "").toLowerCase().includes(pesquisa) ||
            (evento.categoria || "").toLowerCase().includes(pesquisa);

        const correspondeStatus =
            !statusSelecionado ||
            evento.status === statusSelecionado;

        return correspondePesquisa && correspondeStatus;

    });

    if (filtrados.length === 0) {

        const linha = document.createElement("tr");
        const celula = criarElemento(
            "td",
            "Nenhum evento encontrado."
        );

        celula.colSpan = 5;

        linha.appendChild(celula);
        listaEventos.appendChild(linha);

    }

    filtrados.forEach(evento => {

        const linha = document.createElement("tr");

        // EVENTO

        const celulaEvento = document.createElement("td");

        const titulo = criarElemento("strong", evento.titulo);

        celulaEvento.appendChild(titulo);

        if (evento.local) {

            const local = criarElemento(
                "small",
                evento.local
            );

            celulaEvento.appendChild(
                document.createElement("br")
            );

            celulaEvento.appendChild(local);

        }

        // PERÍODO E HORÁRIO

        const celulaData = document.createElement("td");

        const periodo = criarElemento(
            "span",
            formatarPeriodo(
                evento.data_evento,
                evento.data_fim
            )
        );

        celulaData.appendChild(periodo);

        if (evento.hora_inicio) {

            const horario = evento.hora_fim
                ? `${formatarHora(evento.hora_inicio)} às ${formatarHora(evento.hora_fim)}`
                : formatarHora(evento.hora_inicio);

            const detalheHorario = criarElemento(
                "small",
                horario
            );

            celulaData.appendChild(
                document.createElement("br")
            );

            celulaData.appendChild(detalheHorario);

        }

        // CATEGORIA

        const celulaCategoria = criarElemento(
            "td",
            evento.categoria || "—"
        );

        // STATUS

        const celulaStatus = document.createElement("td");

        const status = criarElemento(
            "span",
            evento.status === "publicado"
                ? "Publicado"
                : "Rascunho",
            `event-status ${evento.status}`
        );

        celulaStatus.appendChild(status);

        // AÇÕES

        const celulaAcoes = document.createElement("td");

        const botaoEditar = criarElemento(
            "button",
            "Editar"
        );

        botaoEditar.type = "button";
        botaoEditar.className = "button-secondary";
        botaoEditar.dataset.action = "editar";
        botaoEditar.dataset.id = evento.id;

        const botaoExcluir = criarElemento(
            "button",
            "Excluir"
        );

        botaoExcluir.type = "button";
        botaoExcluir.className = "button-secondary";
        botaoExcluir.dataset.action = "excluir";
        botaoExcluir.dataset.id = evento.id;

        celulaAcoes.append(botaoEditar, botaoExcluir);

        linha.append(
            celulaEvento,
            celulaData,
            celulaCategoria,
            celulaStatus,
            celulaAcoes
        );

        listaEventos.appendChild(linha);

    });

    contadorLista.textContent =
        `${filtrados.length} evento${filtrados.length !== 1 ? "s" : ""} encontrado${filtrados.length !== 1 ? "s" : ""}`;

}


// ==========================================
// LIMPAR FORMULÁRIO
// ==========================================

function limparFormulario() {

    formulario.reset();

    campoId.value = "";
    campoOrdem.value = 0;
    campoStatus.value = "rascunho";

    tituloFormulario.textContent = "Novo evento.";

    botaoSalvar.innerHTML = `
        Salvar evento
        <span>↗</span>
    `;

    botaoCancelar.hidden = true;

    limparMensagem();

}


// ==========================================
// EDITAR EVENTO
// ==========================================

function editarEvento(id) {

    const evento = eventos.find(
        item => item.id === id
    );

    if (!evento) return;

    campoId.value = evento.id;
    campoTitulo.value = evento.titulo || "";
    campoDescricao.value = evento.descricao || "";
    campoData.value = evento.data_evento || "";
    campoDataFim.value = evento.data_fim || evento.data_evento || "";
    campoHoraInicio.value = formatarHora(evento.hora_inicio);
    campoHoraFim.value = formatarHora(evento.hora_fim);
    campoLocal.value = evento.local || "";
    campoCategoria.value = evento.categoria || "";
    campoLink.value = evento.link || "";
    campoOrdem.value = evento.ordem ?? 0;
    campoStatus.value = evento.status || "rascunho";

    tituloFormulario.textContent = "Editar evento.";

    botaoSalvar.innerHTML = `
        Atualizar evento
        <span>↗</span>
    `;

    botaoCancelar.hidden = false;

    limparMensagem();

    document.getElementById("form-section").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


// ==========================================
// SALVAR EVENTO
// ==========================================

async function salvarEvento(event) {

    event.preventDefault();

    limparMensagem();

    const titulo = campoTitulo.value.trim();
    const dataEvento = campoData.value;
    const dataFim = campoDataFim.value;

    if (!titulo || !dataEvento || !dataFim) {

        mostrarMensagem(
            "Preencha o título, a data de início e a data de encerramento.",
            "erro"
        );

        return;
    }

    if (dataFim < dataEvento) {

        mostrarMensagem(
            "A data de encerramento não pode ser anterior à data de início.",
            "erro"
        );

        return;
    }

    const horaInicio = campoHoraInicio.value || null;
    const horaFim = campoHoraFim.value || null;

    if (horaInicio && horaFim && horaFim < horaInicio) {

        mostrarMensagem(
            "O horário de encerramento não pode ser anterior ao início.",
            "erro"
        );

        return;
    }

    const link = campoLink.value.trim();

    if (link) {

        try {

            const url = new URL(link);

            if (
                url.protocol !== "https:" &&
                url.protocol !== "http:"
            ) {
                throw new Error("Protocolo inválido.");
            }

        } catch {

            mostrarMensagem(
                "Informe um endereço válido começando com http:// ou https://.",
                "erro"
            );

            return;
        }
    }

    const dadosEvento = {

        titulo,

        descricao: campoDescricao.value.trim() || null,

        data_evento: dataEvento,

        data_fim: dataFim,

        hora_inicio: horaInicio,

        hora_fim: horaFim,

        local: campoLocal.value.trim() || null,

        categoria: campoCategoria.value || null,

        link: link || null,

        ordem: Number(campoOrdem.value) || 0,

        status: campoStatus.value,

        updated_at: new Date().toISOString()

    };

    const id = campoId.value;

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    let resultado;

    if (id) {

        resultado = await supabase
            .from("eventos")
            .update(dadosEvento)
            .eq("id", id);

    } else {

        resultado = await supabase
            .from("eventos")
            .insert([dadosEvento]);

    }

    botaoSalvar.disabled = false;

    botaoSalvar.innerHTML = id
        ? 'Atualizar evento <span>↗</span>'
        : 'Salvar evento <span>↗</span>';

    if (resultado.error) {

        console.error(
            "Erro ao salvar evento:",
            resultado.error
        );

        mostrarMensagem(
            "Não foi possível salvar o evento. Verifique os dados e tente novamente.",
            "erro"
        );

        return;
    }

    limparFormulario();

    mostrarMensagem(
        id
            ? "Evento atualizado com sucesso!"
            : "Evento cadastrado com sucesso!"
    );

    await carregarEventos();

    document.getElementById("form-section").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


// ==========================================
// EXCLUIR EVENTO
// ==========================================

async function excluirEvento(id) {

    const evento = eventos.find(
        item => item.id === id
    );

    if (!evento) return;

    const confirmar = window.confirm(
        `Deseja realmente excluir o evento "${evento.titulo}"?`
    );

    if (!confirmar) return;

    const { error } = await supabase
        .from("eventos")
        .delete()
        .eq("id", id);

    if (error) {

        console.error("Erro ao excluir evento:", error);

        alert("Não foi possível excluir o evento.");

        return;
    }

    if (campoId.value === id) {
        limparFormulario();
    }

    await carregarEventos();

}


// ==========================================
// EVENTOS DOS BOTÕES DA LISTAGEM
// ==========================================

listaEventos.addEventListener("click", event => {

    const botao = event.target.closest("button[data-action]");

    if (!botao) return;

    const id = botao.dataset.id;
    const acao = botao.dataset.action;

    if (acao === "editar") {
        editarEvento(id);
    }

    if (acao === "excluir") {
        excluirEvento(id);
    }

});


// ==========================================
// PESQUISA E FILTROS
// ==========================================

campoPesquisa.addEventListener("input", renderizarLista);

filtroStatus.addEventListener("change", renderizarLista);


// ==========================================
// FORMULÁRIO
// ==========================================

formulario.addEventListener("submit", salvarEvento);

formulario.addEventListener("reset", () => {

    setTimeout(() => {

        campoId.value = "";
        campoOrdem.value = 0;
        campoStatus.value = "rascunho";

        tituloFormulario.textContent = "Novo evento.";

        botaoSalvar.innerHTML = `
            Salvar evento
            <span>↗</span>
        `;

        botaoCancelar.hidden = true;

        limparMensagem();

    }, 0);

});

botaoCancelar.addEventListener("click", limparFormulario);


// ==========================================
// SAIR DO PAINEL
// ==========================================

botaoSair.addEventListener("click", async () => {

    await supabase.auth.signOut();

    window.location.href = "login.html";

});


// ==========================================
// INICIALIZAÇÃO
// ==========================================

async function iniciarPainel() {

    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarEventos();

}

iniciarPainel();

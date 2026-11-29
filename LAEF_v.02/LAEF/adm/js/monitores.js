
import { supabase } from "./config.js";

// ==========================================
// LAEF — GERENCIAMENTO DOS MONITORES
// ==========================================

const form = document.getElementById("monitor-form");
const mensagem = document.getElementById("form-message");
const lista = document.getElementById("monitores-list");
const botaoSalvar = document.getElementById("save-monitor");

let monitores = [];
let usuarioAutorizado = false;

// ==========================================
// CAMPOS
// ==========================================

const campos = {
    id: document.getElementById("monitor-id"),
    nome: document.getElementById("nome"),
    segunda: document.getElementById("segunda"),
    terca: document.getElementById("terca"),
    quarta: document.getElementById("quarta"),
    quinta: document.getElementById("quinta"),
    sexta: document.getElementById("sexta"),
    sabado: document.getElementById("sabado"),
    ordem: document.getElementById("ordem"),
    status: document.getElementById("status")
};

const dias = [
    "segunda",
    "terca",
    "quarta",
    "quinta",
    "sexta",
    "sabado"
];

// ==========================================
// PROTEÇÃO ADMINISTRATIVA
// ==========================================

async function verificarAdministrador() {

    const {
        data: { session },
        error: sessionError
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
        window.location.replace("login.html");
        return false;
    }

    const { data: perfil, error } = await supabase
        .from("perfis")
        .select("nome, ativo, cargo")
        .eq("id", session.user.id)
        .maybeSingle();

    if (
        error ||
        !perfil ||
        !perfil.ativo ||
        perfil.cargo !== "Administrador"
    ) {
        await supabase.auth.signOut();
        window.location.replace("login.html");
        return false;
    }

    const nome = perfil.nome.trim();

    document.getElementById("admin-name").textContent = nome;

    document.getElementById("admin-initial").textContent =
        nome.charAt(0).toUpperCase();

    usuarioAutorizado = true;

    return true;
}

// ==========================================
// MENSAGENS
// ==========================================

function mostrarMensagem(texto, tipo = "") {

    mensagem.textContent = texto;
    mensagem.className = "form-message";

    if (tipo) {
        mensagem.classList.add(tipo);
    }
}

// ==========================================
// LIMPAR FORMULÁRIO
// ==========================================

function limparFormulario() {

    form.reset();

    campos.id.value = "";
    campos.status.value = "rascunho";
    campos.ordem.value = 0;

    document.getElementById("form-title").textContent =
        "Novo monitor.";

    botaoSalvar.innerHTML =
        'Salvar monitor <span>↗</span>';

    document.getElementById("cancel-edit").hidden = true;

    mostrarMensagem("");
}

// ==========================================
// INDICADORES
// ==========================================

function atualizarIndicadores() {

    const total = monitores.length;

    const publicados = monitores.filter(
        item => item.status === "publicado"
    ).length;

    const rascunhos = monitores.filter(
        item => item.status === "rascunho"
    ).length;

    document.getElementById("total-monitores").textContent = total;

    document.getElementById("total-publicados").textContent =
        publicados;

    document.getElementById("total-rascunhos").textContent =
        rascunhos;
}

// ==========================================
// CARREGAR MONITORES
// ==========================================

async function carregarMonitores() {

    document.getElementById("list-status").textContent =
        "Carregando monitores...";

    const { data, error } = await supabase
        .from("monitores")
        .select("*")
        .order("ordem", { ascending: true })
        .order("nome", { ascending: true });

    if (error) {

        console.error(error);

        document.getElementById("list-status").textContent =
            "Erro ao carregar monitores.";

        mostrarMensagem(
            "Não foi possível carregar os monitores.",
            "error"
        );

        return;
    }

    monitores = data || [];

    atualizarIndicadores();
    renderizarMonitores();

    document.getElementById("list-status").textContent =
        "Dados atualizados";
}

// ==========================================
// RENDERIZAR LISTAGEM
// ==========================================

function renderizarMonitores() {

    const pesquisa = document
        .getElementById("search-monitor")
        .value.trim()
        .toLowerCase();

    const status = document.getElementById("filter-status").value;

    const filtrados = monitores.filter(item => {

        const correspondePesquisa =
            item.nome.toLowerCase().includes(pesquisa);

        const correspondeStatus =
            !status || item.status === status;

        return correspondePesquisa && correspondeStatus;
    });

    lista.replaceChildren();

    if (filtrados.length === 0) {

        const linha = document.createElement("tr");
        const celula = document.createElement("td");

        celula.colSpan = 5;
        celula.textContent = "Nenhum monitor encontrado.";

        linha.appendChild(celula);
        lista.appendChild(linha);

    } else {

        filtrados.forEach(item => {

            const linha = document.createElement("tr");

            // NOME

            const nome = document.createElement("td");
            nome.textContent = item.nome;

            // HORÁRIOS

            const horarios = document.createElement("td");

            const diasPreenchidos = dias.filter(
                dia => item[dia]?.trim()
            );

            horarios.textContent =
                `${diasPreenchidos.length} de 6 dias preenchidos`;

            // ORDEM

            const ordem = document.createElement("td");
            ordem.textContent = item.ordem ?? 0;

            // STATUS

            const statusCelula = document.createElement("td");
            const etiqueta = document.createElement("span");

            etiqueta.className =
                item.status === "publicado"
                    ? "status-label status-publicado"
                    : "status-label status-rascunho";

            etiqueta.textContent =
                item.status === "publicado"
                    ? "Publicado"
                    : "Rascunho";

            statusCelula.appendChild(etiqueta);

            // AÇÕES

            const acoes = document.createElement("td");
            const grupo = document.createElement("div");

            grupo.className = "table-actions";

            const editar = document.createElement("button");

            editar.type = "button";
            editar.textContent = "Editar";

            editar.addEventListener("click", () => {
                editarMonitor(item.id);
            });

            const excluir = document.createElement("button");

            excluir.type = "button";
            excluir.className = "delete-button";
            excluir.textContent = "Excluir";

            excluir.addEventListener("click", () => {
                excluirMonitor(item.id);
            });

            grupo.append(editar, excluir);
            acoes.appendChild(grupo);

            linha.append(
                nome,
                horarios,
                ordem,
                statusCelula,
                acoes
            );

            lista.appendChild(linha);
        });
    }

    document.getElementById("list-count").textContent =
        `${filtrados.length} monitor(es) encontrado(s)`;
}

// ==========================================
// CADASTRAR / EDITAR
// ==========================================

form.addEventListener("submit", async event => {

    event.preventDefault();

    if (!usuarioAutorizado || botaoSalvar.disabled) return;

    const id = campos.id.value;

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    mostrarMensagem("");

    try {

        const dados = {

            nome: campos.nome.value.trim(),

            segunda: campos.segunda.value.trim() || null,
            terca: campos.terca.value.trim() || null,
            quarta: campos.quarta.value.trim() || null,
            quinta: campos.quinta.value.trim() || null,
            sexta: campos.sexta.value.trim() || null,
            sabado: campos.sabado.value.trim() || null,

            ordem: Number(campos.ordem.value) || 0,

            status: campos.status.value,

            updated_at: new Date().toISOString()
        };

        if (!dados.nome) {
            throw new Error("Informe o nome do monitor.");
        }

        let resultado;

        if (id) {

            resultado = await supabase
                .from("monitores")
                .update(dados)
                .eq("id", id)
                .select("id")
                .maybeSingle();

        } else {

            resultado = await supabase
                .from("monitores")
                .insert(dados)
                .select("id")
                .single();
        }

        if (resultado.error) {
            throw resultado.error;
        }

        if (!resultado.data) {
            throw new Error(
                "Não foi possível confirmar a gravação."
            );
        }

        limparFormulario();

        mostrarMensagem(
            id
                ? "Monitor atualizado com sucesso!"
                : "Monitor cadastrado com sucesso!",
            "success"
        );

        await carregarMonitores();

    } catch (error) {

        console.error("Erro ao salvar monitor:", error);

        mostrarMensagem(
            error.message || "Não foi possível salvar o monitor.",
            "error"
        );

    } finally {

        botaoSalvar.disabled = false;

        botaoSalvar.innerHTML =
            campos.id.value
                ? 'Atualizar monitor <span>↗</span>'
                : 'Salvar monitor <span>↗</span>';
    }
});

// ==========================================
// EDITAR MONITOR
// ==========================================

function editarMonitor(id) {

    if (!usuarioAutorizado || botaoSalvar.disabled) return;

    const item = monitores.find(
        monitor => monitor.id === id
    );

    if (!item) return;

    campos.id.value = item.id;
    campos.nome.value = item.nome;

    dias.forEach(dia => {
        campos[dia].value = item[dia] || "";
    });

    campos.ordem.value = item.ordem ?? 0;
    campos.status.value = item.status;

    document.getElementById("form-title").textContent =
        "Editar monitor.";

    botaoSalvar.innerHTML =
        'Atualizar monitor <span>↗</span>';

    document.getElementById("cancel-edit").hidden = false;

    mostrarMensagem("");

    document.getElementById("form-section").scrollIntoView({
        behavior: "smooth"
    });
}

// ==========================================
// EXCLUIR MONITOR
// ==========================================

async function excluirMonitor(id) {

    if (!usuarioAutorizado || botaoSalvar.disabled) return;

    const item = monitores.find(
        monitor => monitor.id === id
    );

    if (!item) return;

    const confirmar = confirm(
        `Deseja realmente excluir o monitor ${item.nome}?`
    );

    if (!confirmar) return;

    try {

        const { data, error } = await supabase
            .from("monitores")
            .delete()
            .eq("id", id)
            .select("id")
            .single();

        if (error) {
            throw error;
        }

        if (!data) {
            throw new Error("Não foi possível confirmar a exclusão.");
        }

        await carregarMonitores();

        mostrarMensagem(
            "Monitor excluído com sucesso.",
            "success"
        );

    } catch (error) {

        console.error("Erro ao excluir monitor:", error);

        mostrarMensagem(
            error.message || "Não foi possível excluir o monitor.",
            "error"
        );
    }
}

// ==========================================
// FILTROS E PESQUISA
// ==========================================

document
    .getElementById("search-monitor")
    .addEventListener("input", renderizarMonitores);

document
    .getElementById("filter-status")
    .addEventListener("change", renderizarMonitores);

// ==========================================
// CANCELAR EDIÇÃO
// ==========================================

document
    .getElementById("cancel-edit")
    .addEventListener("click", () => {

        if (!botaoSalvar.disabled) {
            limparFormulario();
        }
    });

// ==========================================
// RESET DO FORMULÁRIO
// ==========================================

form.addEventListener("reset", () => {

    campos.id.value = "";

    setTimeout(() => {
        campos.status.value = "rascunho";
        campos.ordem.value = 0;
    }, 0);

    mostrarMensagem("");
});

// ==========================================
// ENCERRAR SESSÃO
// ==========================================

document
    .getElementById("logout-button")
    .addEventListener("click", async () => {

        const botao = document.getElementById("logout-button");

        botao.disabled = true;

        const { error } = await supabase.auth.signOut();

        if (error) {

            console.error(error);

            alert("Não foi possível encerrar a sessão.");

            botao.disabled = false;

            return;
        }

        window.location.replace("login.html");
    });

// ==========================================
// INICIALIZAÇÃO
// ==========================================

async function iniciarMonitores() {

    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarMonitores();
}

iniciarMonitores();

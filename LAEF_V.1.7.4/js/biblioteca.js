import { supabase } from "../adm/js/config.js";

// ==========================================
// 1. CONFIGURAÇÕES E ESTADO DA BIBLIOTECA
// ==========================================

let estantes = [];
let acervo = [];

let modoVisualizacao = "lombadas";
let carregando = true;
let erroCarregamento = false;

// ==========================================
// 2. ELEMENTOS DO HTML
// ==========================================

const listaEl = document.getElementById("estantes-lista");
const contadorEl = document.getElementById("biblioteca-contador");
const buscaEl = document.getElementById("busca-livro");
const filtroEstanteEl = document.getElementById("filtro-estante");
const filtroStatusEl = document.getElementById("filtro-status");
const modalEl = document.getElementById("modal-ficha");

// ==========================================
// 3. FUNÇÕES AUXILIARES
// ==========================================

function escapar(texto = "") {
    return String(texto ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function corSegura(cor = "") {
    return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(cor)
        ? cor
        : "#192D49";
}

function urlSegura(valor = "") {

    if (!valor) return "";

    try {

        const url = new URL(valor, document.baseURI);

        if (["http:", "https:"].includes(url.protocol)) {
            return url.href;
        }

    } catch {

        return "";

    }

    return "";
}

function normalizarTexto(texto = "") {

    return String(texto ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

}

function formatarDataBR(dataIso) {

    if (!dataIso) return null;

    const data = String(dataIso);

    const partes = data.match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (partes) {
        return `${partes[3]}/${partes[2]}/${partes[1]}`;
    }

    return data;

}

// ==========================================
// 4. NORMALIZAÇÃO DOS DADOS
// ==========================================

function normalizarLivro(row) {

    return {
        id: row.id,
        titulo: row.titulo || "",
        autor: row.autor || "",
        estanteId: row.estante_id ?? "",
        capa: urlSegura(row.capa_url),
        cor: corSegura(row.cor_lombada),
        cdd: row.cdd || "",
        chamada: row.chamada || "",
        tombo: row.tombo || "",
        editora: row.editora || "",
        edicao: row.edicao || "",
        isbn: row.isbn || "",
        assuntos: row.assuntos || "",
        disponivel: row.disponivel === true,
        devolucao: formatarDataBR(row.data_devolucao),
        resumo: row.resumo || ""
    };

}

// ==========================================
// 5. CARREGAMENTO DOS DADOS DO SUPABASE
// ==========================================

async function carregarDadosSupabase() {

    carregando = true;
    erroCarregamento = false;

    // Não utilizar dados demonstrativos.

    estantes = [];
    acervo = [];

    renderizar();

    try {

        const [
            respostaEstantes,
            respostaLivros
        ] = await Promise.all([

            supabase
                .from("estantes_biblioteca")
                .select("id, codigo, nome, ordem")
                .order("ordem", {
                    ascending: true
                }),

            supabase
                .from("acervo_publico_biblioteca")
                .select(`
                    id,
                    titulo,
                    autor,
                    estante_id,
                    capa_url,
                    cor_lombada,
                    cdd,
                    chamada,
                    tombo,
                    editora,
                    edicao,
                    isbn,
                    assuntos,
                    disponivel,
                    data_devolucao,
                    resumo,
                    created_at
                `)
                .order("created_at", {
                    ascending: true
                })

        ]);

        // Verificar possíveis erros.

        if (respostaEstantes.error) {
            throw respostaEstantes.error;
        }

        if (respostaLivros.error) {
            throw respostaLivros.error;
        }

        // Aceitar resultados vazios normalmente.

        estantes = Array.isArray(respostaEstantes.data)
            ? respostaEstantes.data
            : [];

        acervo = Array.isArray(respostaLivros.data)
            ? respostaLivros.data.map(normalizarLivro)
            : [];

    } catch (erro) {

        console.error(
            "Erro ao carregar a biblioteca:",
            erro
        );

        estantes = [];
        acervo = [];

        erroCarregamento = true;

    } finally {

        carregando = false;

        popularEstantesSelect();
        renderizar();

    }

}

// ==========================================
// 6. ORGANIZAÇÃO DAS ESTANTES
// ==========================================

function obterNomeEstante(estanteId) {

    const encontrada = estantes.find(
        estante => String(estante.id) === String(estanteId)
    );

    return encontrada
        ? `${encontrada.codigo} · ${encontrada.nome}`
        : "Estante não informada";

}

function popularEstantesSelect() {

    if (!filtroEstanteEl) return;

    const atual = filtroEstanteEl.value;

    filtroEstanteEl.innerHTML = `
        <option value="todas">
            Todas as estantes
        </option>
    `;

    estantes.forEach(estante => {

        const option = document.createElement("option");

        option.value = String(estante.id);

        option.textContent =
            `${estante.codigo} · ${estante.nome}`;

        filtroEstanteEl.appendChild(option);

    });

    const existe = [...filtroEstanteEl.options].some(
        option => option.value === atual
    );

    filtroEstanteEl.value = existe
        ? atual
        : "todas";

}

// ==========================================
// 7. CAPA ALTERNATIVA DOS LIVROS
// ==========================================

function criarFallbackCapa(livro) {

    const div = document.createElement("div");

    div.className = "capa-fallback";

    const titulo = document.createElement("h4");

    titulo.className = "capa-fallback-titulo";
    titulo.textContent = livro.titulo;

    const autor = document.createElement("p");

    autor.className = "capa-fallback-autor";
    autor.textContent = livro.autor;

    div.append(titulo, autor);

    return div;

}

// ==========================================
// 8. MONTAGEM DOS EXEMPLARES
// ==========================================

function montarItemLivro(livro) {

    const cor = corSegura(livro.cor);

    const statusClass = livro.disponivel
        ? "disponivel"
        : "emprestado";

    const statusTexto = livro.disponivel
        ? "Disponível"
        : "Emprestado";

    // Visualização por lombadas.

    if (modoVisualizacao === "lombadas") {

        return `
            <button
                type="button"
                class="lombada-btn"
                style="--cor-livro: ${cor};"
                data-livro-id="${escapar(livro.id)}"
                title="${escapar(livro.titulo)} — ${escapar(livro.autor)}"
                aria-label="Abrir ficha de ${escapar(livro.titulo)}. ${statusTexto}"
            >

                <span
                    class="lombada-ponto ${statusClass}"
                    aria-hidden="true"
                ></span>

                <span class="lombada-titulo-vertical">
                    ${escapar(livro.titulo)}
                </span>

                <span class="lombada-etiqueta">
                    ${escapar(livro.cdd)}
                </span>

            </button>
        `;

    }

    // Visualização por capas.

    const conteudoCapa = livro.capa

        ? `
            <img
                src="${escapar(livro.capa)}"
                alt="Capa de ${escapar(livro.titulo)}"
                class="capa-img"
                loading="lazy"
            >
        `

        : `
            <div class="capa-fallback">

                <h4 class="capa-fallback-titulo">
                    ${escapar(livro.titulo)}
                </h4>

                <p class="capa-fallback-autor">
                    ${escapar(livro.autor)}
                </p>

            </div>
        `;

    return `
        <button
            type="button"
            class="capa-btn"
            style="--cor-livro: ${cor};"
            data-livro-id="${escapar(livro.id)}"
            title="${escapar(livro.titulo)} — ${escapar(livro.autor)}"
            aria-label="Abrir ficha de ${escapar(livro.titulo)}. ${statusTexto}"
        >

            <span
                class="capa-ponto ${statusClass}"
                aria-hidden="true"
            ></span>

            ${conteudoCapa}

            <span class="capa-etiqueta">
                ${escapar(livro.cdd)}
            </span>

        </button>
    `;

}

// ==========================================
// 9. TRATAMENTO DE IMAGENS INDISPONÍVEIS
// ==========================================

function aplicarFallbacks(container) {

    container.querySelectorAll(".capa-img").forEach(img => {

        function substituirImagem() {

            const btn = img.closest("[data-livro-id]");

            const livro = acervo.find(
                item => String(item.id) === String(btn?.dataset.livroId)
            );

            if (livro) {
                img.replaceWith(criarFallbackCapa(livro));
            }

        }

        img.addEventListener(
            "error",
            substituirImagem,
            { once: true }
        );

        if (img.complete && img.naturalWidth === 0) {
            substituirImagem();
        }

    });

}

// ==========================================
// 10. FILTROS DA BIBLIOTECA
// ==========================================

function filtrarLivros() {

    const termo = normalizarTexto(
        buscaEl?.value || ""
    );

    const estanteSel =
        filtroEstanteEl?.value || "todas";

    const statusSel =
        filtroStatusEl?.value || "todos";

    return acervo.filter(livro => {

        const matchTexto = !termo || [

            livro.titulo,
            livro.autor,
            livro.cdd,
            livro.chamada,
            livro.tombo,
            livro.isbn,
            livro.assuntos

        ].some(campo =>
            normalizarTexto(campo).includes(termo)
        );

        const matchEstante =

            estanteSel === "todas" ||

            String(livro.estanteId) ===
            String(estanteSel);

        const matchStatus =

            statusSel === "todos" ||

            (
                statusSel === "disponivel" &&
                livro.disponivel
            ) ||

            (
                statusSel === "emprestado" &&
                !livro.disponivel
            );

        return (
            matchTexto &&
            matchEstante &&
            matchStatus
        );

    });

}

// ==========================================
// 11. MENSAGENS DA BIBLIOTECA
// ==========================================

function mostrarMensagem(
    simbolo,
    titulo,
    descricao,
    contador = ""
) {

    if (listaEl) {

        listaEl.innerHTML = `
            <div class="materials-empty" role="status">

                <span aria-hidden="true">
                    ${escapar(simbolo)}
                </span>

                <h3>
                    ${escapar(titulo)}
                </h3>

                <p>
                    ${escapar(descricao)}
                </p>

            </div>
        `;

    }

    if (contadorEl) {
        contadorEl.textContent = contador;
    }

}

// ==========================================
// 12. RENDERIZAÇÃO DA BIBLIOTECA
// ==========================================

function renderizar() {

    if (!listaEl) return;

    // Estado de carregamento.

    if (carregando) {

        mostrarMensagem(
            "…",
            "Carregando biblioteca",
            "Aguarde enquanto consultamos o acervo do laboratório.",
            "Carregando exemplares..."
        );

        return;

    }

    // Estado de erro.

    if (erroCarregamento) {

        mostrarMensagem(
            "!",
            "Não foi possível carregar o acervo",
            "Tente atualizar a página novamente em alguns instantes.",
            "Acervo indisponível"
        );

        return;

    }

    // Acervo realmente vazio.

    if (acervo.length === 0) {

        mostrarMensagem(
            "∅",
            "Acervo em organização",
            "Ainda não existem exemplares cadastrados na biblioteca do LAEF.",
            "0 exemplares cadastrados"
        );

        return;

    }

    const filtrados = filtrarLivros();

    // Nenhum resultado correspondente aos filtros.

    if (filtrados.length === 0) {

        mostrarMensagem(
            "∅",
            "Nenhum exemplar encontrado",
            "Tente ajustar os termos da busca ou os filtros de estante e disponibilidade.",
            "0 exemplares encontrados"
        );

        return;

    }

    const estanteSelecionada =
        filtroEstanteEl?.value || "todas";

    const estantesAlvo =

        estanteSelecionada === "todas"

            ? estantes

            : estantes.filter(
                estante =>
                    String(estante.id) ===
                    String(estanteSelecionada)
            );

    const classeModo =

        modoVisualizacao === "lombadas"

            ? "modo-lombadas"

            : "modo-capas";

    // Montagem das estantes.

    function montarEstante(estante, livros) {

        const itensHtml = livros
            .map(montarItemLivro)
            .join("");

        return `
            <article class="estante-bloco">

                <header class="estante-cabecalho">

                    <div class="estante-titulo-grupo">

                        <span class="estante-tag">
                            ${escapar(estante.codigo)}
                        </span>

                        <h3 class="estante-nome">
                            ${escapar(estante.nome)}
                        </h3>

                    </div>

                    <span class="estante-total">

                        ${livros.length}

                        ${livros.length === 1
                            ? "exemplar"
                            : "exemplares"}

                    </span>

                </header>

                <div class="prateleira-container">

                    <div class="prateleira-fileira ${classeModo}">

                        ${itensHtml}

                    </div>

                    <div class="prateleira-regua"></div>

                </div>

            </article>
        `;

    }

    let htmlEstantes = estantesAlvo.map(estante => {

        const livrosDaEstante = filtrados.filter(

            livro =>
                String(livro.estanteId) ===
                String(estante.id)

        );

        if (!livrosDaEstante.length) {
            return "";
        }

        return montarEstante(
            estante,
            livrosDaEstante
        );

    }).join("");

    // Exibir livros reais que ainda não possuem
    // uma estante válida associada.

    if (estanteSelecionada === "todas") {

        const livrosSemEstante = filtrados.filter(livro =>

            !estantes.some(estante =>
                String(estante.id) ===
                String(livro.estanteId)
            )

        );

        if (livrosSemEstante.length > 0) {

            htmlEstantes += montarEstante(

                {
                    codigo: "—",
                    nome: "Exemplares sem estante definida"
                },

                livrosSemEstante

            );

        }

    }

    listaEl.innerHTML = htmlEstantes;

    // Atualização do contador.

    if (contadorEl) {

        contadorEl.textContent =

            `${filtrados.length} ${

                filtrados.length === 1

                    ? "exemplar encontrado"

                    : "exemplares encontrados"

            }`;

    }

    aplicarFallbacks(listaEl);

}

// ==========================================
// 13. CAPA DA FICHA CATALOGRÁFICA
// ==========================================

function renderizarCapaFicha(container, livro) {

    container.innerHTML = "";

    const cor = corSegura(livro.cor);

    function criarBox() {

        const box = document.createElement("div");

        box.className = "ficha-capa-box";

        box.style.background =
            `linear-gradient(155deg, ${cor} 0%, #101F35 100%)`;

        box.textContent = livro.titulo;

        return box;

    }

    // Livro sem imagem cadastrada.

    if (!livro.capa) {

        container.appendChild(criarBox());

        return;

    }

    const img = document.createElement("img");

    img.alt = `Capa de ${livro.titulo}`;
    img.className = "ficha-capa-img";

    img.addEventListener("error", () => {

        img.replaceWith(criarBox());

    }, { once: true });

    img.src = livro.capa;

    container.appendChild(img);

}

// ==========================================
// 14. PREENCHIMENTO DA FICHA CATALOGRÁFICA
// ==========================================

function preencherCampo(id, valor) {

    const elemento = document.getElementById(id);

    if (elemento) {

        elemento.textContent = valor ?? "";

    }

}

function abrirFicha(livroId) {

    const livro = acervo.find(

        item =>
            String(item.id) ===
            String(livroId)

    );

    if (!livro || !modalEl) return;

    preencherCampo(
        "ficha-cdd",
        livro.cdd
    );

    preencherCampo(
        "ficha-titulo",
        livro.titulo
    );

    preencherCampo(
        "ficha-autor",
        livro.autor
    );

    preencherCampo(
        "ficha-estante",
        obterNomeEstante(livro.estanteId)
    );

    preencherCampo(
        "ficha-chamada",
        livro.chamada || "—"
    );

    preencherCampo(
        "ficha-tombo",
        livro.tombo || "—"
    );

    preencherCampo(
        "ficha-editora",
        livro.editora || "—"
    );

    preencherCampo(
        "ficha-edicao",
        livro.edicao || "—"
    );

    preencherCampo(
        "ficha-isbn",
        livro.isbn || "—"
    );

    preencherCampo(
        "ficha-assuntos",
        livro.assuntos || "—"
    );

    preencherCampo(
        "ficha-resumo",
        livro.resumo
    );

    // Imagem da ficha.

    const capaArea = document.getElementById(
        "ficha-capa-area"
    );

    if (capaArea) {

        renderizarCapaFicha(capaArea, livro);

    }

    // Disponibilidade do exemplar.

    const badge = document.getElementById(
        "ficha-status"
    );

    if (badge) {

        badge.textContent = livro.disponivel

            ? "Disponível"

            : "Emprestado";

        badge.className = `ficha-status ${

            livro.disponivel

                ? "disponivel"

                : "emprestado"

        }`;

    }

    // Previsão de devolução.

    const linhaDev = document.getElementById(
        "ficha-linha-devolucao"
    );

    if (linhaDev) {

        const mostrarDevolucao =

            !livro.disponivel &&
            Boolean(livro.devolucao);

        linhaDev.hidden = !mostrarDevolucao;

        preencherCampo(

            "ficha-devolucao",

            mostrarDevolucao
                ? livro.devolucao
                : ""

        );

    }

    // Abertura da ficha.

    if (!modalEl.open) {

        modalEl.showModal();

    }

}

// ==========================================
// 15. EVENTOS DOS EXEMPLARES
// ==========================================

listaEl?.addEventListener("click", evento => {

    const btn = evento.target.closest(
        "[data-livro-id]"
    );

    if (btn) {

        abrirFicha(btn.dataset.livroId);

    }

});

// ==========================================
// 16. ALTERNAÇÃO ENTRE CAPAS E LOMBADAS
// ==========================================

document.querySelectorAll(".vista-btn").forEach(btn => {

    btn.setAttribute(

        "aria-pressed",

        String(btn.dataset.vista === modoVisualizacao)

    );

    btn.addEventListener("click", () => {

        const vista = btn.dataset.vista;

        if (!["lombadas", "capas"].includes(vista)) {
            return;
        }

        modoVisualizacao = vista;

        document.querySelectorAll(".vista-btn").forEach(botao => {

            const ativo = botao === btn;

            botao.classList.toggle(
                "ativa",
                ativo
            );

            botao.setAttribute(
                "aria-pressed",
                String(ativo)
            );

        });

        renderizar();

    });

});

// ==========================================
// 17. FECHAMENTO DA FICHA
// ==========================================

document.getElementById("fechar-ficha")
    ?.addEventListener("click", () => {

        modalEl?.close();

    });

modalEl?.addEventListener("click", evento => {

    if (evento.target === modalEl) {

        modalEl.close();

    }

});

// ==========================================
// 18. EVENTOS DOS FILTROS
// ==========================================

buscaEl?.addEventListener(
    "input",
    renderizar
);

filtroEstanteEl?.addEventListener(
    "change",
    renderizar
);

filtroStatusEl?.addEventListener(
    "change",
    renderizar
);

// ==========================================
// 19. INICIALIZAÇÃO DA BIBLIOTECA
// ==========================================

await carregarDadosSupabase();
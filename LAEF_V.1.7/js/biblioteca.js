import { supabase } from "../adm/js/config.js";

let estantes = [];
let acervo = [];
let modoVisualizacao = "lombadas";

const listaEl = document.getElementById("estantes-lista");
const contadorEl = document.getElementById("biblioteca-contador");
const buscaEl = document.getElementById("busca-livro");
const filtroEstanteEl = document.getElementById("filtro-estante");
const filtroStatusEl = document.getElementById("filtro-status");
const modalEl = document.getElementById("modal-ficha");

function escapar(texto = "") {
    return String(texto)
        .replaceAll("&", "&")
        .replaceAll("<", "<")
        .replaceAll(">", ">")
        .replaceAll('-', "-")
        .replaceAll("'", "'");
}

function corSegura(cor = "") {
    return /^#[0-9a-fA-F]{3,8}$/.test(cor) ? cor : "#27303f";
}

function formatarDataBR(dataIso) {
    if (!dataIso) return null;
    const partes = String(dataIso).split("-");
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataIso;
}

function normalizarLivro(row) {
    return {
        id: row.id,
        titulo: row.titulo || "",
        autor: row.autor || "",
        estanteId: row.estante_id || "",
        capa: row.capa_url || "",
        cor: row.cor_lombada || "#27303f",
        cdd: row.cdd || "",
        chamada: row.chamada || "",
        tombo: row.tombo || "",
        editora: row.editora || "",
        edicao: row.edicao || "",
        isbn: row.isbn || "",
        assuntos: row.assuntos || "",
        disponivel: Boolean(row.disponivel),
        devolucao: formatarDataBR(row.data_devolucao),
        resumo: row.resumo || ""
    };
}

async function carregarDadosSupabase() {
    try {
        const [{ data: estRows, error: estErr }, { data: livRows, error: livErr }] = await Promise.all([
            supabase.from("estantes_biblioteca").select("*").order("ordem", { ascending: true }),
            supabase.from("livros_biblioteca").select("*").order("created_at", { ascending: true })
        ]);

        if (!estErr && Array.isArray(estRows)) {
            estantes = estRows;
        }

        if (!livErr && Array.isArray(livRows)) {
            acervo = livRows.map(normalizarLivro);
        }
    } catch (erro) {
        console.warn("Erro ao carregar acervo da biblioteca:", erro);
    }
}

function obterNomeEstante(estanteId) {
    const encontrada = estantes.find(e => e.id === estanteId);
    return encontrada ? `${encontrada.codigo} · ${encontrada.nome}` : "Estante não informada";
}

function popularEstantesSelect() {
    if (!filtroEstanteEl) return;
    const atual = filtroEstanteEl.value;
    filtroEstanteEl.innerHTML =
        `<option value="todas">Todas as estantes</option>` +
        estantes.map(e => `<option value="${escapar(e.id)}">${escapar(e.codigo)} · ${escapar(e.nome)}</option>`).join("");

    if ([...filtroEstanteEl.options].some(o => o.value === atual)) {
        filtroEstanteEl.value = atual;
    }
}

function criarFallbackCapa(livro) {
    const div = document.createElement("div");
    div.className = "capa-fallback";

    const h4 = document.createElement("h4");
    h4.className = "capa-fallback-titulo";
    h4.textContent = livro.titulo;

    const p = document.createElement("p");
    p.className = "capa-fallback-autor";
    p.textContent = livro.autor;

    div.append(h4, p);
    return div;
}

function montarItemLivro(livro) {
    const cor = corSegura(livro.cor);
    const statusClass = livro.disponivel ? "disponivel" : "emprestado";

    if (modoVisualizacao === "lombadas") {
        return `
            <button
                type="button"
                class="lombada-btn"
                style="--cor-livro: ${cor};"
                data-livro-id="${escapar(livro.id)}"
                title="${escapar(livro.titulo)} — ${escapar(livro.autor)}"
                aria-label="Abrir ficha de ${escapar(livro.titulo)}"
            >
                <span class="lombada-ponto ${statusClass}"></span>
                <span class="lombada-titulo-vertical">${escapar(livro.titulo)}</span>
                <span class="lombada-etiqueta">${escapar(livro.cdd)}</span>
            </button>
        `;
    }

    const conteudoCapa = livro.capa
        ? `<img src="${escapar(livro.capa)}" alt="Capa de ${escapar(livro.titulo)}" class="capa-img" loading="lazy">`
        : `
            <div class="capa-fallback">
                <h4 class="capa-fallback-titulo">${escapar(livro.titulo)}</h4>
                <p class="capa-fallback-autor">${escapar(livro.autor)}</p>
            </div>
        `;

    return `
        <button
            type="button"
            class="capa-btn"
            style="--cor-livro: ${cor};"
            data-livro-id="${escapar(livro.id)}"
            title="${escapar(livro.titulo)} — ${escapar(livro.autor)}"
            aria-label="Abrir ficha de ${escapar(livro.titulo)}"
        >
            <span class="capa-ponto ${statusClass}"></span>
            ${conteudoCapa}
            <span class="capa-etiqueta">${escapar(livro.cdd)}</span>
        </button>
    `;
}

function aplicarFallbacks(container) {
    container.querySelectorAll(".capa-img").forEach(img => {
        img.addEventListener("error", () => {
            const btn = img.closest("[data-livro-id]");
            const livro = acervo.find(item => String(item.id) === String(btn?.dataset.livroId));
            if (livro) {
                img.replaceWith(criarFallbackCapa(livro));
            }
        }, { once: true });
    });
}

function filtrarLivros() {
    const termo = (buscaEl?.value || "").trim().toLowerCase();
    const estanteSel = filtroEstanteEl?.value || "todas";
    const statusSel = filtroStatusEl?.value || "todos";

    return acervo.filter(livro => {
        const matchTexto = !termo || [
            livro.titulo,
            livro.autor,
            livro.cdd,
            livro.chamada,
            livro.tombo,
            livro.isbn,
            livro.assuntos
        ].some(campo => typeof campo === "string" && campo.toLowerCase().includes(termo));

        const matchEstante = estanteSel === "todas" || String(livro.estanteId) === String(estanteSel);
        const matchStatus =
            statusSel === "todos" ||
            (statusSel === "disponivel" && livro.disponivel) ||
            (statusSel === "emprestado" && !livro.disponivel);

        return matchTexto && matchEstante && matchStatus;
    });
}

function renderizar() {
    if (!listaEl) return;

    const filtrados = filtrarLivros();
    const estantesAlvo = filtroEstanteEl?.value === "todas"
        ? estantes
        : estantes.filter(e => String(e.id) === String(filtroEstanteEl.value));

    if (!filtrados.length) {
        listaEl.innerHTML = `
            <div class="materials-empty">
                <span>∅</span>
                <h3>Aproveite que está vazio e doe um livro pro LAEF</h3>
                <p>O acervo ainda não possui exemplares cadastrados ou nenhum livro corresponde aos filtros atuais.</p>
            </div>
        `;
        if (contadorEl) contadorEl.textContent = "0 exemplares exibidos";
        return;
    }

    const htmlEstantes = estantesAlvo.map(est => {
        const livrosDaEstante = filtrados.filter(l => String(l.estanteId) === String(est.id));
        if (!livrosDaEstante.length && filtroEstanteEl?.value === "todas") return "";

        const classeModo = modoVisualizacao === "lombadas" ? "modo-lombadas" : "modo-capas";
        const itensHtml = livrosDaEstante.map(montarItemLivro).join("");

        return `
            <article class="estante-bloco">
                <header class="estante-cabecalho">
                    <div class="estante-titulo-grupo">
                        <span class="estante-tag">${escapar(est.codigo)}</span>
                        <h3 class="estante-nome">${escapar(est.nome)}</h3>
                    </div>
                    <span class="estante-total">
                        ${livrosDaEstante.length} ${livrosDaEstante.length === 1 ? "exemplar" : "exemplares"}
                    </span>
                </header>

                <div class="prateleira-container">
                    <div class="prateleira-fileira ${classeModo}">
                        ${itensHtml || `<p style="opacity:.65;font-size:.88rem;margin:auto 0;">Aproveite que está vazio e doe um livro pro LAEF</p>`}
                    </div>
                    <div class="prateleira-regua"></div>
                </div>
            </article>
        `;
    }).join("");

    listaEl.innerHTML = htmlEstantes || `
        <div class="materials-empty">
            <span>∅</span>
            <h3>Aproveite que está vazio e doe um livro pro LAEF</h3>
            <p>Não há exemplares nesta estante para o filtro selecionado.</p>
        </div>
    `;

    if (contadorEl) {
        contadorEl.textContent = `${filtrados.length} ${filtrados.length === 1 ? "exemplar encontrado" : "exemplares encontrados"}`;
    }

    aplicarFallbacks(listaEl);
}

function renderizarCapaFicha(container, livro) {
    container.innerHTML = "";
    const cor = corSegura(livro.cor);

    const criarBox = () => {
        const box = document.createElement("div");
        box.className = "ficha-capa-box";
        box.style.background = `linear-gradient(155deg, ${cor} 0%, #14171d 100%)`;
        box.textContent = livro.titulo;
        return box;
    };

    if (!livro.capa) {
        container.appendChild(criarBox());
        return;
    }

    const img = document.createElement("img");
    img.src = livro.capa;
    img.alt = `Capa de ${livro.titulo}`;
    img.className = "ficha-capa-img";
    img.addEventListener("error", () => {
        img.replaceWith(criarBox());
    }, { once: true });

    container.appendChild(img);
}

function abrirFicha(livroId) {
    const livro = acervo.find(item => String(item.id) === String(livroId));
    if (!livro || !modalEl) return;

    document.getElementById("ficha-cdd").textContent = livro.cdd || "";
    document.getElementById("ficha-titulo").textContent = livro.titulo || "";
    document.getElementById("ficha-autor").textContent = livro.autor || "";
    document.getElementById("ficha-estante").textContent = obterNomeEstante(livro.estanteId);
    document.getElementById("ficha-chamada").textContent = livro.chamada || "—";
    document.getElementById("ficha-tombo").textContent = livro.tombo || "—";
    document.getElementById("ficha-editora").textContent = livro.editora || "—";
    document.getElementById("ficha-edicao").textContent = livro.edicao || "—";
    document.getElementById("ficha-isbn").textContent = livro.isbn || "—";
    document.getElementById("ficha-assuntos").textContent = livro.assuntos || "—";
    document.getElementById("ficha-resumo").textContent = livro.resumo || "";

    const capaArea = document.getElementById("ficha-capa-area");
    if (capaArea) renderizarCapaFicha(capaArea, livro);

    const badge = document.getElementById("ficha-status");
    badge.textContent = livro.disponivel ? "Disponível" : "Emprestado";
    badge.className = `ficha-status ${livro.disponivel ? "disponivel" : "emprestado"}`;

    const linhaDev = document.getElementById("ficha-linha-devolucao");
    if (!livro.disponivel && livro.devolucao) {
        linhaDev.hidden = false;
        document.getElementById("ficha-devolucao").textContent = livro.devolucao;
    } else {
        linhaDev.hidden = true;
    }

    if (!modalEl.open) {
        modalEl.showModal();
    }
}

listaEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-livro-id]");
    if (btn) abrirFicha(btn.dataset.livroId);
});

document.querySelectorAll(".vista-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        modoVisualizacao = btn.dataset.vista;
        document.querySelectorAll(".vista-btn").forEach(b => {
            b.classList.toggle("ativa", b === btn);
        });
        renderizar();
    });
});

document.getElementById("fechar-ficha")?.addEventListener("click", () => modalEl?.close());
modalEl?.addEventListener("click", (e) => {
    if (e.target === modalEl) modalEl.close();
});

buscaEl?.addEventListener("input", renderizar);
filtroEstanteEl?.addEventListener("change", renderizar);
filtroStatusEl?.addEventListener("change", renderizar);

popularEstantesSelect();
renderizar();

await carregarDadosSupabase();
popularEstantesSelect();
renderizar();
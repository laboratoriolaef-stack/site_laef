/* ==================================================
   LAEF — PÁGINA PÚBLICA
   MÓDULO: BLOG DE DESTAQUES
================================================== */

import { supabase } from "../adm/js/config.js";

const TABELA = "destaques";

let publicacoes = [];
let categoriaAtiva = "";

const el = {
    status: document.getElementById("blog-status"),
    statusTitulo: document.getElementById("blog-status-titulo"),
    statusTexto: document.getElementById("blog-status-texto"),
    featured: document.getElementById("blog-featured"),
    feedHeader: document.getElementById("blog-feed-header"),
    contador: document.getElementById("blog-contador"),
    grid: document.getElementById("blog-grid"),
    busca: document.getElementById("blog-busca"),
    categorias: document.getElementById("blog-categories"),

    modal: document.getElementById("modal-artigo"),
    modalCategoria: document.getElementById("modal-categoria"),
    modalData: document.getElementById("modal-data"),
    modalLeitura: document.getElementById("modal-leitura"),
    modalMedia: document.getElementById("modal-media"),
    modalImg: document.getElementById("modal-img"),
    modalTitulo: document.getElementById("modal-titulo"),
    modalSubtitulo: document.getElementById("modal-subtitulo"),
    modalDescricao: document.getElementById("modal-descricao"),
    modalAnexo: document.getElementById("modal-anexo"),
    modalArquivoNome: document.getElementById("modal-arquivo-nome"),
    modalArquivoLink: document.getElementById("modal-arquivo-link"),
    modalLink: document.getElementById("modal-link"),
    fecharModal: document.getElementById("fechar-modal"),
    fecharModalRodape: document.getElementById("fechar-modal-rodape")
};

function normalizarTexto(valor = "") {
    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function aplicarCategoriaElemento(elemento, categoria) {
    if (!elemento) return;
    const slug = normalizarTexto(categoria);
    if (slug) {
        elemento.setAttribute("data-cat", slug);
    } else {
        elemento.removeAttribute("data-cat");
    }
}

function formatarDataBR(data) {
    if (!data) return "";
    const partes = String(data).slice(0, 10).split("-");
    if (partes.length !== 3) return "";
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function estimarLeitura(texto = "") {
    const palavras = String(texto).trim().split(/\s+/).filter(Boolean).length;
    const minutos = Math.max(1, Math.ceil(palavras / 200));
    return `${minutos} min de leitura`;
}

function obterUrlSegura(valor) {
    if (!valor) return "";
    try {
        const url = new URL(valor, window.location.href);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function resolverLink(valor) {
    const raw = String(valor ?? "").trim();
    if (!raw || /[\s\\]/.test(raw)) return null;

    if (/^https?:\/\//i.test(raw)) {
        try {
            const url = new URL(raw);
            if (url.username || url.password) return null;
            return { href: url.href, externa: url.origin !== window.location.origin };
        } catch {
            return null;
        }
    }

    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) {
        return null;
    }

    return { href: raw, externa: false };
}

function criarMeta(item) {
    const meta = document.createElement("div");
    meta.className = "article-meta";

    if (item.categoria) {
        const tag = document.createElement("span");
        tag.className = "blog-tag";
        tag.textContent = item.categoria;
        aplicarCategoriaElemento(tag, item.categoria);
        meta.appendChild(tag);
    }

    const dataFmt = formatarDataBR(item.data_publicacao);
    if (dataFmt) {
        const time = document.createElement("time");
        time.dateTime = String(item.data_publicacao).slice(0, 10);
        time.textContent = dataFmt;
        meta.appendChild(time);
    }

    const leitura = document.createElement("span");
    leitura.textContent = estimarLeitura(item.descricao);
    meta.appendChild(leitura);

    return meta;
}

function criarDestaquePrincipal(item) {
    const article = document.createElement("article");
    const urlImg = obterUrlSegura(item.imagem_url);
    article.className = urlImg ? "featured-article" : "featured-article sem-imagem";

    if (urlImg) {
        const media = document.createElement("div");
        media.className = "featured-article-media";

        const img = document.createElement("img");
        img.src = urlImg;
        img.alt = item.imagem_alt || item.titulo || "Imagem do destaque";

        img.addEventListener("error", () => {
            media.remove();
            article.classList.add("sem-imagem");
        }, { once: true });

        media.appendChild(img);
        article.appendChild(media);
    }

    const body = document.createElement("div");
    body.className = "featured-article-body";

    const top = document.createElement("div");
    top.className = "featured-article-top";

    top.appendChild(criarMeta(item));

    const titulo = document.createElement("h2");
    titulo.className = "featured-article-title";
    titulo.textContent = item.titulo || "";
    top.appendChild(titulo);

    if (item.subtitulo) {
        const sub = document.createElement("p");
        sub.className = "featured-article-subtitle";
        sub.textContent = item.subtitulo;
        top.appendChild(sub);
    }

    const resumo = document.createElement("p");
    resumo.className = "featured-article-excerpt";
    resumo.textContent = item.descricao || "";
    top.appendChild(resumo);

    body.appendChild(top);

    const actions = document.createElement("div");
    actions.className = "featured-article-actions";

    const btnLer = document.createElement("button");
    btnLer.type = "button";
    btnLer.className = "button-primary";
    btnLer.innerHTML = `Ler publicação completa <span>↗</span>`;
    btnLer.addEventListener("click", () => abrirArtigo(item));
    actions.appendChild(btnLer);

    const destino = resolverLink(item.link);
    if (destino) {
        const link = document.createElement("a");
        link.className = "button-secondary";
        link.href = destino.href;
        link.textContent = `${item.texto_botao?.trim() || "Saiba mais"} ↗`;
        if (destino.externa) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
        }
        actions.appendChild(link);
    }

    body.appendChild(actions);
    article.appendChild(body);
    return article;
}

function criarCardArtigo(item) {
    const card = document.createElement("article");
    card.className = "blog-card";

    const urlImg = obterUrlSegura(item.imagem_url);
    if (urlImg) {
        const media = document.createElement("div");
        media.className = "blog-card-media";

        const img = document.createElement("img");
        img.src = urlImg;
        img.alt = item.imagem_alt || item.titulo || "Imagem da publicação";
        img.loading = "lazy";

        img.addEventListener("error", () => media.remove(), { once: true });

        media.appendChild(img);
        card.appendChild(media);
    }

    const body = document.createElement("div");
    body.className = "blog-card-body";

    body.appendChild(criarMeta(item));

    const titulo = document.createElement("h3");
    titulo.className = "blog-card-title";
    titulo.textContent = item.titulo || "";
    body.appendChild(titulo);

    if (item.subtitulo) {
        const sub = document.createElement("p");
        sub.className = "blog-card-subtitle";
        sub.textContent = item.subtitulo;
        body.appendChild(sub);
    }

    const resumo = document.createElement("p");
    resumo.className = "blog-card-excerpt";
    resumo.textContent = item.descricao || "";
    body.appendChild(resumo);

    const footer = document.createElement("div");
    footer.className = "blog-card-footer";

    const btnLer = document.createElement("button");
    btnLer.type = "button";
    btnLer.className = "blog-read-trigger";
    btnLer.textContent = "Continuar lendo →";
    btnLer.addEventListener("click", () => abrirArtigo(item));
    footer.appendChild(btnLer);

    const destino = resolverLink(item.link);
    if (destino) {
        const link = document.createElement("a");
        link.className = "blog-card-ext";
        link.href = destino.href;
        link.textContent = `${item.texto_botao?.trim() || "Acessar"} ↗`;
        if (destino.externa) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
        }
        footer.appendChild(link);
    }

    body.appendChild(footer);
    card.appendChild(body);
    return card;
}

function abrirArtigo(item) {
    if (!el.modal) return;

    const rotuloCategoria = item.categoria || "Destaque";
    el.modalCategoria.textContent = rotuloCategoria;
    el.modalCategoria.hidden = !item.categoria;
    aplicarCategoriaElemento(el.modalCategoria, item.categoria);

    const dataFmt = formatarDataBR(item.data_publicacao);
    el.modalData.textContent = dataFmt;
    el.modalData.hidden = !dataFmt;

    el.modalLeitura.textContent = estimarLeitura(item.descricao);

    const urlImg = obterUrlSegura(item.imagem_url);
    if (urlImg) {
        el.modalImg.src = urlImg;
        el.modalImg.alt = item.imagem_alt || item.titulo || "";
        el.modalMedia.hidden = false;
    } else {
        el.modalImg.removeAttribute("src");
        el.modalMedia.hidden = true;
    }

    el.modalTitulo.textContent = item.titulo || "";

    if (item.subtitulo) {
        el.modalSubtitulo.textContent = item.subtitulo;
        el.modalSubtitulo.hidden = false;
    } else {
        el.modalSubtitulo.hidden = true;
    }

    el.modalDescricao.textContent = item.descricao || "";

    const urlArquivo = obterUrlSegura(item.arquivo_url);
    if (el.modalAnexo && el.modalArquivoLink && el.modalArquivoNome) {
        if (urlArquivo) {
            el.modalArquivoNome.textContent = item.arquivo_nome || "Documento PDF anexado";
            el.modalArquivoLink.href = urlArquivo;
            el.modalAnexo.hidden = false;
        } else {
            el.modalArquivoLink.removeAttribute("href");
            el.modalAnexo.hidden = true;
        }
    }

    const destino = resolverLink(item.link);
    if (destino) {
        el.modalLink.href = destino.href;
        el.modalLink.innerHTML = `${item.texto_botao?.trim() || "Saiba mais"} <span>↗</span>`;
        if (destino.externa) {
            el.modalLink.target = "_blank";
            el.modalLink.rel = "noopener noreferrer";
        } else {
            el.modalLink.removeAttribute("target");
            el.modalLink.removeAttribute("rel");
        }
        el.modalLink.hidden = false;
    } else {
        el.modalLink.hidden = true;
    }

    if (!el.modal.open) {
        el.modal.showModal();
    }
}

function filtrarPublicacoes() {
    const termo = normalizarTexto(el.busca?.value || "");
    const catAlvo = normalizarTexto(categoriaAtiva);

    return publicacoes.filter(item => {
        const matchCat = !catAlvo || normalizarTexto(item.categoria) === catAlvo;
        const texto = normalizarTexto([
            item.titulo,
            item.subtitulo,
            item.descricao,
            item.categoria,
            item.arquivo_nome
        ].join(" "));
        const matchBusca = !termo || texto.includes(termo);
        return matchCat && matchBusca;
    });
}

function renderizar() {
    const lista = filtrarPublicacoes();

    el.featured.innerHTML = "";
    el.grid.innerHTML = "";

    if (!lista.length) {
        el.featured.hidden = true;
        el.feedHeader.hidden = true;
        el.grid.hidden = true;
        el.status.hidden = false;
        el.statusTitulo.textContent = "Nenhuma publicação encontrada.";
        el.statusTexto.textContent = publicacoes.length
            ? "Tente selecionar outra categoria ou alterar os termos da pesquisa."
            : "Em breve compartilharemos aqui novidades, projetos e atividades do LAEF.";
        return;
    }

    el.status.hidden = true;

    const [principal, ...restante] = lista;
    el.featured.appendChild(criarDestaquePrincipal(principal));
    el.featured.hidden = false;

    if (restante.length > 0) {
        el.feedHeader.hidden = false;
        el.contador.textContent = `${restante.length} ${restante.length === 1 ? "publicação" : "publicações"}`;

        const frag = document.createDocumentFragment();
        restante.forEach(item => frag.appendChild(criarCardArtigo(item)));
        el.grid.appendChild(frag);
        el.grid.hidden = false;
    } else {
        el.feedHeader.hidden = true;
        el.grid.hidden = true;
    }
}

async function carregarDestaques() {
    const { data, error } = await supabase
        .from(TABELA)
        .select("*")
        .eq("status", "publicado")
        .order("ordem", { ascending: true })
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Erro ao carregar destaques:", error);
        el.statusTitulo.textContent = "Não foi possível carregar as publicações.";
        el.statusTexto.textContent = "Tente atualizar a página em alguns instantes.";
        return;
    }

    publicacoes = Array.isArray(data) ? data : [];
    renderizar();
}

el.categorias?.addEventListener("click", (e) => {
    const btn = e.target.closest(".blog-pill");
    if (!btn) return;

    categoriaAtiva = btn.dataset.categoria || "";
    el.categorias.querySelectorAll(".blog-pill").forEach(pill => {
        pill.classList.toggle("active", pill === btn);
    });
    renderizar();
});

el.busca?.addEventListener("input", renderizar);

el.fecharModal?.addEventListener("click", () => el.modal?.close());
el.fecharModalRodape?.addEventListener("click", () => el.modal?.close());
el.modal?.addEventListener("click", (e) => {
    if (e.target === el.modal) el.modal.close();
});

carregarDestaques();
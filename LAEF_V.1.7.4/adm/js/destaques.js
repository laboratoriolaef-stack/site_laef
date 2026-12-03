/* ==================================================
   LAEF — PAINEL ADMINISTRATIVO
   MÓDULO: DESTAQUES
================================================== */

import { supabase } from "./config.js";


/* ==================================================
   01. CONFIGURAÇÕES
================================================== */

const TABELA = "destaques";
const BUCKET = "imagens-destaques";
const BUCKET_ARQUIVOS = "arquivos-destaques";

const TAMANHO_MAXIMO = 5 * 1024 * 1024;
const TAMANHO_MAXIMO_PDF = 15 * 1024 * 1024;

const TIPOS_PERMITIDOS = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const TIPOS_PDF_PERMITIDOS = [
    "application/pdf"
];

let destaques = [];
let imagemRemovida = false;
let arquivoRemovido = false;
let previewURL = null;
let processando = false;


/* ==================================================
   02. ELEMENTOS DO HTML
================================================== */

const elementos = {

    formulario: document.getElementById("destaque-form"),

    id: document.getElementById("destaque-id"),

    titulo: document.getElementById("titulo"),
    subtitulo: document.getElementById("subtitulo"),
    categoria: document.getElementById("categoria"),
    descricao: document.getElementById("descricao"),

    dataPublicacao: document.getElementById("data_publicacao"),

    imagem: document.getElementById("imagem"),
    imagemAtual: document.getElementById("imagem-atual"),
    imagemAlt: document.getElementById("imagem_alt"),

    imagemPreview: document.getElementById("imagem-preview"),

    imagemPreviewContainer: document.getElementById(
        "imagem-preview-container"
    ),

    imagemNome: document.getElementById("imagem-nome"),

    removerImagem: document.getElementById("remover-imagem"),

    arquivo: document.getElementById("arquivo"),
    arquivoAtual: document.getElementById("arquivo-atual"),
    arquivoNomeAtual: document.getElementById("arquivo-nome-atual"),
    arquivoPreviewContainer: document.getElementById(
        "arquivo-preview-container"
    ),
    arquivoNome: document.getElementById("arquivo-nome"),
    arquivoLinkAtual: document.getElementById("arquivo-link-atual"),
    removerArquivo: document.getElementById("remover-arquivo"),

    link: document.getElementById("link"),
    textoBotao: document.getElementById("texto_botao"),

    ordem: document.getElementById("ordem"),
    status: document.getElementById("status"),

    formTitulo: document.getElementById("form-title"),
    formMensagem: document.getElementById("form-message"),

    formSection: document.getElementById("form-section"),

    salvar: document.getElementById("save-destaque"),
    cancelar: document.getElementById("cancel-edit"),
    limpar: document.getElementById("reset-form"),

    busca: document.getElementById("search-destaque"),

    filtroCategoria: document.getElementById("filter-category"),

    filtroStatus: document.getElementById("filter-status"),

    lista: document.getElementById("destaques-list"),

    listaStatus: document.getElementById("list-status"),
    listaMensagem: document.getElementById("list-message"),
    listaContador: document.getElementById("list-count"),

    total: document.getElementById("total-destaques"),

    publicados: document.getElementById("total-publicados"),

    rascunhos: document.getElementById("total-rascunhos"),

    adminNome: document.getElementById("admin-name"),

    adminInicial: document.getElementById("admin-initial"),

    logout: document.getElementById("logout-button")

};


/* ==================================================
   03. FUNÇÕES AUXILIARES
================================================== */

function escaparHTML(valor = "") {

    return String(valor ?? "")
        .replaceAll("&", "&")
        .replaceAll("<", "<")
        .replaceAll(">", ">")
        .replaceAll('-', "-")
        .replaceAll("'", "'");

}


function normalizarTexto(valor = "") {

    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

}


function formatarData(data) {

    if (!data) {
        return "—";
    }

    const partes = String(data).slice(0, 10).split("-");

    if (partes.length !== 3) {
        return "—";
    }

    return `${partes[2]}/${partes[1]}/${partes[0]}`;

}


function exibirMensagem(elemento, mensagem = "", tipo = "") {

    elemento.textContent = mensagem;

    elemento.classList.remove(
        "success",
        "error",
        "warning",
        "info"
    );

    if (tipo) {
        elemento.classList.add(tipo);
    }

}


function definirProcessamento(estado) {

    processando = estado;

    elementos.salvar.disabled = estado;
    elementos.cancelar.disabled = estado;
    elementos.limpar.disabled = estado;
    elementos.removerImagem.disabled = estado;

    if (elementos.removerArquivo) {
        elementos.removerArquivo.disabled = estado;
    }

    elementos.lista
        .querySelectorAll("button")
        .forEach(botao => {
            botao.disabled = estado;
        });

    elementos.salvar.textContent = estado
        ? "Processando..."
        : elementos.id.value
            ? "Atualizar destaque"
            : "Salvar destaque";

}


/* ==================================================
   04. AUTENTICAÇÃO
================================================== */

async function verificarAdministrador() {

    const {
        data: { user },
        error
    } = await supabase.auth.getUser();

    if (error || !user) {

        window.location.replace("login.html");

        return false;

    }

    const {
        data: autorizado,
        error: erroPermissao
    } = await supabase.rpc("is_admin");

    if (erroPermissao || autorizado !== true) {

        console.error(
            "Acesso administrativo não autorizado.",
            erroPermissao
        );

        await supabase.auth.signOut();

        window.location.replace("login.html");

        return false;

    }

    const {
        data: perfil,
        error: erroPerfil
    } = await supabase
        .from("perfis")
        .select("nome")
        .eq("id", user.id)
        .maybeSingle();

    if (erroPerfil) {
        console.warn("Não foi possível consultar o perfil.", erroPerfil);
    }

    const nome =
        perfil?.nome ||
        user.user_metadata?.nome ||
        "Administrador";

    elementos.adminNome.textContent = nome;

    elementos.adminInicial.textContent =
        nome.charAt(0).toUpperCase();

    return true;

}


/* ==================================================
   05. VALIDAÇÃO DE IMAGENS E PDF
================================================== */

function validarImagem(arquivo) {

    if (!arquivo) {
        return;
    }

    if (!TIPOS_PERMITIDOS.includes(arquivo.type)) {

        throw new Error(
            "Formato inválido. Utilize JPEG, PNG ou WebP."
        );

    }

    if (arquivo.size > TAMANHO_MAXIMO) {

        throw new Error(
            "A imagem deve possuir no máximo 5 MB."
        );

    }

}


function validarPDF(arquivo) {

    if (!arquivo) {
        return;
    }

    const tipoValido =
        TIPOS_PDF_PERMITIDOS.includes(arquivo.type) ||
        String(arquivo.name || "").toLowerCase().endsWith(".pdf");

    if (!tipoValido) {

        throw new Error(
            "Formato inválido. Envie apenas arquivos em PDF."
        );

    }

    if (arquivo.size > TAMANHO_MAXIMO_PDF) {

        throw new Error(
            "O arquivo PDF deve possuir no máximo 15 MB."
        );

    }

}


function sanitizarNomePDF(nome = "documento.pdf") {

    const limpo = String(nome)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .replace(/_+/g, "_");

    return limpo.toLowerCase().endsWith(".pdf")
        ? limpo
        : `${limpo}.pdf`;

}


/* ==================================================
   06. VALIDAÇÃO DOS LINKS
================================================== */

function validarLink(valor) {

    const link = String(valor ?? "").trim();

    if (!link) {
        return null;
    }

    if (/[\s\\]/.test(link)) {
        throw new Error("O endereço do link é inválido.");
    }

    if (/^https?:\/\//i.test(link)) {

        const url = new URL(link);

        if (url.username || url.password) {
            throw new Error("O endereço do link é inválido.");
        }

        return url.href;

    }

    if (
        /^[a-z][a-z0-9+.-]*:/i.test(link) ||
        link.startsWith("//")
    ) {

        throw new Error(
            "Utilize um endereço HTTP, HTTPS ou uma página interna."
        );

    }

    return link;

}


function imagemSegura(valor) {

    if (!valor) {
        return "";
    }

    try {

        const url = new URL(valor);

        return ["http:", "https:"].includes(url.protocol)
            ? url.href
            : "";

    } catch {

        return "";

    }

}


/* ==================================================
   07. PRÉ-VISUALIZAÇÃO DA IMAGEM E DO PDF
================================================== */

function liberarPreview() {

    if (previewURL) {

        URL.revokeObjectURL(previewURL);

        previewURL = null;

    }

}


function mostrarPreview(url, nome = "") {

    elementos.imagemPreview.src = url;

    elementos.imagemNome.textContent = nome;

    elementos.imagemPreviewContainer.hidden = false;

}


function ocultarPreview() {

    liberarPreview();

    elementos.imagemPreview.removeAttribute("src");

    elementos.imagemNome.textContent = "";

    elementos.imagemPreviewContainer.hidden = true;

}


function mostrarPreviewArquivo(nome = "", url = "") {

    if (!elementos.arquivoPreviewContainer) {
        return;
    }

    elementos.arquivoNome.textContent = nome || "Documento PDF";

    if (elementos.arquivoLinkAtual) {
        const urlSegura = imagemSegura(url);
        if (urlSegura) {
            elementos.arquivoLinkAtual.href = urlSegura;
            elementos.arquivoLinkAtual.hidden = false;
        } else {
            elementos.arquivoLinkAtual.removeAttribute("href");
            elementos.arquivoLinkAtual.hidden = true;
        }
    }

    elementos.arquivoPreviewContainer.hidden = false;

}


function ocultarPreviewArquivo() {

    if (!elementos.arquivoPreviewContainer) {
        return;
    }

    elementos.arquivoNome.textContent = "";

    if (elementos.arquivoLinkAtual) {
        elementos.arquivoLinkAtual.removeAttribute("href");
        elementos.arquivoLinkAtual.hidden = true;
    }

    elementos.arquivoPreviewContainer.hidden = true;

}


elementos.imagem.addEventListener("change", () => {

    const arquivo = elementos.imagem.files[0];

    if (!arquivo) {
        return;
    }

    try {

        validarImagem(arquivo);

        liberarPreview();

        previewURL = URL.createObjectURL(arquivo);

        imagemRemovida = false;

        mostrarPreview(previewURL, arquivo.name);

        exibirMensagem(elementos.formMensagem);

    } catch (erro) {

        elementos.imagem.value = "";

        exibirMensagem(
            elementos.formMensagem,
            erro.message,
            "error"
        );

        ocultarPreview();

        if (elementos.imagemAtual.value && !imagemRemovida) {

            mostrarPreview(
                elementos.imagemAtual.value,
                "Imagem cadastrada"
            );

        }

    }

});


elementos.removerImagem.addEventListener("click", () => {

    elementos.imagem.value = "";

    imagemRemovida = true;

    ocultarPreview();

});


elementos.arquivo?.addEventListener("change", () => {

    const pdf = elementos.arquivo.files[0];

    if (!pdf) {
        return;
    }

    try {

        validarPDF(pdf);

        arquivoRemovido = false;

        mostrarPreviewArquivo(pdf.name, "");

        exibirMensagem(elementos.formMensagem);

    } catch (erro) {

        elementos.arquivo.value = "";

        exibirMensagem(
            elementos.formMensagem,
            erro.message,
            "error"
        );

        ocultarPreviewArquivo();

        if (elementos.arquivoAtual?.value && !arquivoRemovido) {

            mostrarPreviewArquivo(
                elementos.arquivoNomeAtual?.value || "Documento PDF cadastrado",
                elementos.arquivoAtual.value
            );

        }

    }

});


elementos.removerArquivo?.addEventListener("click", () => {

    if (elementos.arquivo) {
        elementos.arquivo.value = "";
    }

    arquivoRemovido = true;

    ocultarPreviewArquivo();

});


/* ==================================================
   08. UPLOAD PARA O SUPABASE STORAGE
================================================== */

async function enviarImagem(arquivo) {

    if (!arquivo) {
        return null;
    }

    validarImagem(arquivo);

    const extensoes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
    };

    const extensao = extensoes[arquivo.type];

    const caminho =
        `destaques/${crypto.randomUUID()}.${extensao}`;

    const { error } = await supabase.storage
        .from(BUCKET)
        .upload(caminho, arquivo, {

            cacheControl: "3600",

            contentType: arquivo.type,

            upsert: false

        });

    if (error) {

        throw new Error(
            `Erro ao enviar imagem: ${error.message}`
        );

    }

    const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(caminho);

    return {

        url: data.publicUrl,

        caminho

    };

}


async function enviarArquivoPDF(arquivo) {

    if (!arquivo) {
        return null;
    }

    validarPDF(arquivo);

    const nomeSanitizado = sanitizarNomePDF(arquivo.name);
    const caminho = `destaques/${crypto.randomUUID()}-${nomeSanitizado}`;

    const { error } = await supabase.storage
        .from(BUCKET_ARQUIVOS)
        .upload(caminho, arquivo, {

            cacheControl: "3600",

            contentType: "application/pdf",

            upsert: false

        });

    if (error) {

        throw new Error(
            `Erro ao enviar PDF: ${error.message}`
        );

    }

    const { data } = supabase.storage
        .from(BUCKET_ARQUIVOS)
        .getPublicUrl(caminho);

    return {

        url: data.publicUrl,

        nome: arquivo.name,

        caminho

    };

}


/* ==================================================
   09. EXCLUSÃO DE ARQUIVOS DO STORAGE
================================================== */

async function excluirArquivoDeBucket(url, bucket, prefixo = "destaques/") {

    if (!url || !bucket) {
        return;
    }

    try {

        const endereco = new URL(url);

        const marcador =
            `/storage/v1/object/public/${bucket}/`;

        const { data } = supabase.storage
            .from(bucket)
            .getPublicUrl("verificacao");

        const origemStorage =
            new URL(data.publicUrl).origin;

        if (endereco.origin !== origemStorage) {
            return;
        }

        if (!endereco.pathname.startsWith(marcador)) {
            return;
        }

        const caminho = decodeURIComponent(
            endereco.pathname.slice(marcador.length)
        );

        if (!caminho.startsWith(prefixo)) {
            return;
        }

        const { error } = await supabase.storage
            .from(bucket)
            .remove([caminho]);

        if (error) {
            throw error;
        }

    } catch (erro) {

        console.warn(
            `Não foi possível remover o ficheiro do bucket ${bucket}.`,
            erro
        );

    }

}


async function excluirImagem(url) {

    await excluirArquivoDeBucket(url, BUCKET, "destaques/");

}


async function excluirPDF(url) {

    await excluirArquivoDeBucket(url, BUCKET_ARQUIVOS, "destaques/");

}


/* ==================================================
   10. CARREGAMENTO DOS DESTAQUES
================================================== */

async function carregarDestaques() {

    elementos.listaStatus.textContent =
        "Carregando destaques...";

    const { data, error } = await supabase
        .from(TABELA)
        .select("*")
        .order("ordem", { ascending: true })
        .order("created_at", { ascending: false });

    if (error) {

        elementos.listaStatus.textContent =
            "Erro no carregamento";

        elementos.lista.innerHTML = `
            <tr>
                <td colspan="7">
                    Não foi possível carregar os destaques.
                </td>
            </tr>
        `;

        throw new Error(error.message);

    }

    destaques = data || [];

    atualizarIndicadores();

    renderizarDestaques();

    elementos.listaStatus.textContent =
        "Dados atualizados";

}


/* ==================================================
   11. INDICADORES
================================================== */

function atualizarIndicadores() {

    const total = destaques.length;

    const publicados = destaques.filter(
        destaque => destaque.status === "publicado"
    ).length;

    const rascunhos = destaques.filter(
        destaque => destaque.status === "rascunho"
    ).length;

    elementos.total.textContent = total;

    elementos.publicados.textContent = publicados;

    elementos.rascunhos.textContent = rascunhos;

}


/* ==================================================
   12. FILTRAGEM
================================================== */

function filtrarDestaques() {

    const busca = normalizarTexto(
        elementos.busca.value
    );

    const categoria = elementos.filtroCategoria.value;

    const status = elementos.filtroStatus.value;

    return destaques.filter(destaque => {

        const texto = normalizarTexto([

            destaque.titulo,

            destaque.subtitulo,

            destaque.descricao,

            destaque.categoria,

            destaque.arquivo_nome

        ].join(" "));

        const correspondeBusca =
            !busca || texto.includes(busca);

        const correspondeCategoria =
            !categoria ||
            destaque.categoria === categoria;

        const correspondeStatus =
            !status ||
            destaque.status === status;

        return (

            correspondeBusca &&

            correspondeCategoria &&

            correspondeStatus

        );

    });

}


/* ==================================================
   13. RENDERIZAÇÃO DA TABELA
================================================== */

function renderizarDestaques() {

    const resultados = filtrarDestaques();

    elementos.listaContador.textContent =
        `${resultados.length} destaque(s) encontrado(s)`;

    if (resultados.length === 0) {

        elementos.lista.innerHTML = `
            <tr>
                <td colspan="7">
                    Nenhum destaque encontrado.
                </td>
            </tr>
        `;

        return;

    }

    elementos.lista.innerHTML = resultados.map(destaque => {

        const publicado =
            destaque.status === "publicado";

        const id = escaparHTML(destaque.id);

        const urlImagem = imagemSegura(
            destaque.imagem_url
        );

        const badgePDF = destaque.arquivo_url
            ? `
                <span class="destaque-pdf-badge">
                    PDF: ${escaparHTML(destaque.arquivo_nome || "Anexo")}
                </span>
            `
            : "";

        const imagem = urlImagem
            ? `
                <img
                    class="destaque-thumbnail"
                    src="${escaparHTML(urlImagem)}"
                    alt="${escaparHTML(
                        destaque.imagem_alt || destaque.titulo
                    )}"
                    loading="lazy"
                >
            `
            : `
                <div class="destaque-thumbnail-placeholder">
                    Sem imagem
                </div>
            `;

        return `

            <tr>

                <td>
                    ${imagem}
                </td>

                <td>

                    <strong class="destaque-table-title">
                        ${escaparHTML(destaque.titulo)}
                    </strong>

                    <small class="destaque-table-description">
                        ${escaparHTML(destaque.descricao)}
                    </small>

                    ${badgePDF}

                </td>

                <td>
                    ${escaparHTML(destaque.categoria || "—")}
                </td>

                <td>
                    ${formatarData(destaque.data_publicacao)}
                </td>

                <td>
                    ${escaparHTML(destaque.ordem ?? 0)}
                </td>

                <td>

                    <span class="destaque-status ${
                        publicado ? "publicado" : "rascunho"
                    }">

                        ${publicado ? "Publicado" : "Rascunho"}

                    </span>

                </td>

                <td>

                    <div class="destaque-table-actions">

                        <button
                            type="button"
                            class="btn-edit"
                            data-action="editar"
                            data-id="${id}"
                        >
                            Editar
                        </button>

                        <button
                            type="button"
                            class="${
                                publicado
                                    ? "btn-unpublish"
                                    : "btn-publish"
                            }"
                            data-action="status"
                            data-id="${id}"
                        >
                            ${publicado ? "Despublicar" : "Publicar"}
                        </button>

                        <button
                            type="button"
                            class="btn-delete"
                            data-action="excluir"
                            data-id="${id}"
                        >
                            Excluir
                        </button>

                    </div>

                </td>

            </tr>

        `;

    }).join("");

    elementos.lista
        .querySelectorAll(".destaque-thumbnail")
        .forEach(imagem => {

            imagem.addEventListener("error", () => {

                const substituto =
                    document.createElement("div");

                substituto.className =
                    "destaque-thumbnail-placeholder";

                substituto.textContent =
                    "Imagem indisponível";

                imagem.replaceWith(substituto);

            });

        });

}


/* ==================================================
   14. LIMPEZA DO FORMULÁRIO
================================================== */

function restaurarFormulario() {

    elementos.id.value = "";

    elementos.imagemAtual.value = "";

    elementos.imagem.value = "";

    if (elementos.arquivoAtual) {
        elementos.arquivoAtual.value = "";
    }

    if (elementos.arquivoNomeAtual) {
        elementos.arquivoNomeAtual.value = "";
    }

    if (elementos.arquivo) {
        elementos.arquivo.value = "";
    }

    imagemRemovida = false;
    arquivoRemovido = false;

    ocultarPreview();
    ocultarPreviewArquivo();

    elementos.formTitulo.textContent =
        "Novo destaque";

    elementos.salvar.textContent =
        "Salvar destaque";

    elementos.cancelar.hidden = true;

    exibirMensagem(elementos.formMensagem);

}


function limparFormulario() {

    elementos.formulario.reset();

    restaurarFormulario();

}


elementos.formulario.addEventListener("reset", () => {

    restaurarFormulario();

});


elementos.cancelar.addEventListener("click", () => {

    if (processando) {
        return;
    }

    limparFormulario();

});


/* ==================================================
   15. CADASTRO E ATUALIZAÇÃO
================================================== */

elementos.formulario.addEventListener("submit", async evento => {

    evento.preventDefault();

    if (processando) {
        return;
    }

    const id = elementos.id.value;

    const imagemAnterior = elementos.imagemAtual.value;
    const arquivoAnterior = elementos.arquivoAtual?.value || "";
    const nomeArquivoAnterior = elementos.arquivoNomeAtual?.value || "";

    let novaImagem = null;
    let novoPDF = null;

    let registroSalvo = false;

    definirProcessamento(true);

    exibirMensagem(
        elementos.formMensagem,
        "Salvando destaque...",
        "info"
    );

    try {

        const titulo = elementos.titulo.value.trim();

        const descricao = elementos.descricao.value.trim();

        const ordem = Number(elementos.ordem.value);

        if (!titulo || !descricao) {

            throw new Error(
                "Preencha o título e a descrição."
            );

        }

        if (!Number.isSafeInteger(ordem) || ordem < 0) {

            throw new Error(
                "Informe uma ordem de exibição válida."
            );

        }

        const link = validarLink(elementos.link.value);

        const arquivoImagem = elementos.imagem.files[0];
        const arquivoPDF = elementos.arquivo?.files?.[0] || null;

        let imagemURL = imagemRemovida
            ? null
            : imagemAnterior || null;

        let arquivoURL = arquivoRemovido
            ? null
            : arquivoAnterior || null;

        let arquivoNome = arquivoRemovido
            ? null
            : nomeArquivoAnterior || null;

        if (arquivoImagem) {

            novaImagem = await enviarImagem(arquivoImagem);

            imagemURL = novaImagem.url;

        }

        if (arquivoPDF) {

            novoPDF = await enviarArquivoPDF(arquivoPDF);

            arquivoURL = novoPDF.url;

            arquivoNome = novoPDF.nome;

        }

        const dados = {

            titulo,

            subtitulo:
                elementos.subtitulo.value.trim() || null,

            categoria:
                elementos.categoria.value || null,

            descricao,

            data_publicacao:
                elementos.dataPublicacao.value || null,

            imagem_url: imagemURL,

            imagem_alt: imagemURL
                ? elementos.imagemAlt.value.trim() || null
                : null,

            arquivo_url: arquivoURL,

            arquivo_nome: arquivoURL ? arquivoNome : null,

            link,

            texto_botao:
                elementos.textoBotao.value.trim() ||
                "Saiba mais",

            ordem,

            status: elementos.status.value

        };

        let resposta;

        if (id) {

            resposta = await supabase
                .from(TABELA)
                .update(dados)
                .eq("id", id)
                .select("id");

        } else {

            resposta = await supabase
                .from(TABELA)
                .insert(dados)
                .select("id");

        }

        if (resposta.error) {

            throw new Error(
                resposta.error.message
            );

        }

        if (!resposta.data?.length) {

            throw new Error(
                "Nenhum registro foi salvo. Verifique as permissões."
            );

        }

        registroSalvo = true;

        if (
            imagemAnterior &&
            imagemAnterior !== imagemURL
        ) {

            await excluirImagem(imagemAnterior);

        }

        if (
            arquivoAnterior &&
            arquivoAnterior !== arquivoURL
        ) {

            await excluirPDF(arquivoAnterior);

        }

        limparFormulario();

        exibirMensagem(

            elementos.formMensagem,

            id
                ? "Destaque atualizado com sucesso."
                : "Destaque cadastrado com sucesso.",

            "success"

        );

        await carregarDestaques();

    } catch (erro) {

        if (novaImagem && !registroSalvo) {

            await excluirImagem(novaImagem.url);

        }

        if (novoPDF && !registroSalvo) {

            await excluirPDF(novoPDF.url);

        }

        exibirMensagem(

            elementos.formMensagem,

            registroSalvo
                ? "O destaque foi salvo, mas a listagem não pôde ser atualizada."
                : `Erro ao salvar: ${erro.message}`,

            registroSalvo ? "warning" : "error"

        );

        console.error(erro);

    } finally {

        definirProcessamento(false);

    }

});


/* ==================================================
   16. EDIÇÃO DE DESTAQUES
================================================== */

function editarDestaque(id) {

    const destaque = destaques.find(
        item => String(item.id) === String(id)
    );

    if (!destaque) {
        return;
    }

    limparFormulario();

    elementos.id.value = destaque.id;

    elementos.titulo.value =
        destaque.titulo || "";

    elementos.subtitulo.value =
        destaque.subtitulo || "";

    elementos.categoria.value =
        destaque.categoria || "";

    elementos.descricao.value =
        destaque.descricao || "";

    elementos.dataPublicacao.value =
        destaque.data_publicacao?.slice(0, 10) || "";

    elementos.imagemAtual.value =
        destaque.imagem_url || "";

    elementos.imagemAlt.value =
        destaque.imagem_alt || "";

    if (elementos.arquivoAtual) {
        elementos.arquivoAtual.value =
            destaque.arquivo_url || "";
    }

    if (elementos.arquivoNomeAtual) {
        elementos.arquivoNomeAtual.value =
            destaque.arquivo_nome || "";
    }

    elementos.link.value =
        destaque.link || "";

    elementos.textoBotao.value =
        destaque.texto_botao || "Saiba mais";

    elementos.ordem.value =
        destaque.ordem ?? 0;

    elementos.status.value =
        destaque.status || "rascunho";

    imagemRemovida = false;
    arquivoRemovido = false;

    const urlImagem = imagemSegura(
        destaque.imagem_url
    );

    if (urlImagem) {

        mostrarPreview(
            urlImagem,
            "Imagem cadastrada"
        );

    }

    const urlPDF = imagemSegura(
        destaque.arquivo_url
    );

    if (urlPDF) {

        mostrarPreviewArquivo(
            destaque.arquivo_nome || "Documento PDF cadastrado",
            urlPDF
        );

    }

    elementos.formTitulo.textContent =
        "Editar destaque";

    elementos.salvar.textContent =
        "Atualizar destaque";

    elementos.cancelar.hidden = false;

    elementos.formSection.scrollIntoView({

        behavior: window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches ? "auto" : "smooth",

        block: "start"

    });

    elementos.titulo.focus({
        preventScroll: true
    });

}


/* ==================================================
   17. PUBLICAR E DESPUBLICAR
================================================== */

async function alterarStatus(id) {

    const destaque = destaques.find(
        item => String(item.id) === String(id)
    );

    if (!destaque || processando) {
        return;
    }

    const novoStatus =
        destaque.status === "publicado"
            ? "rascunho"
            : "publicado";

    definirProcessamento(true);

    exibirMensagem(elementos.listaMensagem);

    let atualizado = false;

    try {

        const { data, error } = await supabase
            .from(TABELA)
            .update({
                status: novoStatus
            })
            .eq("id", id)
            .select("id");

        if (error) {
            throw error;
        }

        if (!data?.length) {

            throw new Error(
                "Não foi possível alterar o status."
            );

        }

        atualizado = true;

        if (elementos.id.value === String(id)) {

            elementos.status.value = novoStatus;

        }

        await carregarDestaques();

        exibirMensagem(

            elementos.listaMensagem,

            novoStatus === "publicado"
                ? "Destaque publicado com sucesso."
                : "Destaque despublicado com sucesso.",

            "success"

        );

    } catch (erro) {

        exibirMensagem(

            elementos.listaMensagem,

            atualizado
                ? "Status alterado, mas a listagem não pôde ser atualizada."
                : `Erro ao alterar status: ${erro.message}`,

            atualizado ? "warning" : "error"

        );

    } finally {

        definirProcessamento(false);

    }

}


/* ==================================================
   18. EXCLUSÃO DE DESTAQUES
================================================== */

async function excluirDestaque(id) {

    const destaque = destaques.find(
        item => String(item.id) === String(id)
    );

    if (!destaque || processando) {
        return;
    }

    const confirmado = window.confirm(

        `Deseja excluir permanentemente o destaque "${destaque.titulo}"?\n\n` +

        "Esta ação não poderá ser desfeita."

    );

    if (!confirmado) {
        return;
    }

    definirProcessamento(true);

    exibirMensagem(elementos.listaMensagem);

    let excluido = false;

    try {

        const { data, error } = await supabase
            .from(TABELA)
            .delete()
            .eq("id", id)
            .select("id");

        if (error) {
            throw error;
        }

        if (!data?.length) {

            throw new Error(
                "Nenhum registro foi excluído."
            );

        }

        excluido = true;

        if (destaque.imagem_url) {

            await excluirImagem(
                destaque.imagem_url
            );

        }

        if (destaque.arquivo_url) {

            await excluirPDF(
                destaque.arquivo_url
            );

        }

        if (elementos.id.value === String(id)) {

            limparFormulario();

        }

        await carregarDestaques();

        exibirMensagem(

            elementos.listaMensagem,

            "Destaque excluído com sucesso.",

            "success"

        );

    } catch (erro) {

        exibirMensagem(

            elementos.listaMensagem,

            excluido
                ? "Destaque excluído, mas a listagem não pôde ser atualizada."
                : `Erro ao excluir: ${erro.message}`,

            excluido ? "warning" : "error"

        );

    } finally {

        definirProcessamento(false);

    }

}


/* ==================================================
   19. EVENTOS DA TABELA
================================================== */

elementos.lista.addEventListener("click", evento => {

    const botao = evento.target.closest(
        "button[data-action]"
    );

    if (!botao || processando) {
        return;
    }

    const id = botao.dataset.id;

    const acao = botao.dataset.action;

    switch (acao) {

        case "editar":

            editarDestaque(id);

            break;

        case "status":

            alterarStatus(id);

            break;

        case "excluir":

            excluirDestaque(id);

            break;

    }

});


/* ==================================================
   20. EVENTOS DOS FILTROS
================================================== */

elementos.busca.addEventListener(
    "input",
    renderizarDestaques
);

elementos.filtroCategoria.addEventListener(
    "change",
    renderizarDestaques
);

elementos.filtroStatus.addEventListener(
    "change",
    renderizarDestaques
);


/* ==================================================
   21. LOGOUT
================================================== */

elementos.logout.addEventListener("click", async () => {

    if (processando) {

        window.alert(
            "Aguarde a conclusão da operação atual."
        );

        return;

    }

    elementos.logout.disabled = true;

    const { error } = await supabase.auth.signOut();

    if (error) {

        elementos.logout.disabled = false;

        window.alert(
            "Não foi possível encerrar a sessão."
        );

        return;

    }

    window.location.replace("login.html");

});


/* ==================================================
   22. INICIALIZAÇÃO DO MÓDULO
================================================== */

async function iniciarModulo() {

    definirProcessamento(true);

    try {

        const autorizado =
            await verificarAdministrador();

        if (!autorizado) {
            return;
        }

        await carregarDestaques();

        definirProcessamento(false);

    } catch (erro) {

        console.error(
            "Erro ao iniciar módulo de destaques:",
            erro
        );

        elementos.listaStatus.textContent =
            "Erro de conexão";

        exibirMensagem(

            elementos.listaMensagem,

            `Não foi possível iniciar o módulo: ${erro.message}`,

            "error"

        );

    }

}

iniciarModulo();
import { supabase } from "./config.js";

const BUCKET_CAPAS = "capas-biblioteca";
const TAMANHO_MAX_CAPA_BYTES = 5 * 1024 * 1024; // 5 MB

let estantes = [];
let livros = [];
let removerCapaMarcado = false;

// Estantes
const formEstante = document.getElementById("form-estante");
const estCodigoInput = document.getElementById("est-codigo");
const estNomeInput = document.getElementById("est-nome");
const mensagemEstanteEl = document.getElementById("mensagem-estante");

// Livros
const formLivro = document.getElementById("form-livro");
const tituloFormLivro = document.getElementById("formulario-titulo");
const livroIdInput = document.getElementById("livro-id");
const capaAtualInput = document.getElementById("capa-atual");
const livroTituloInput = document.getElementById("livro-titulo");
const livroAutorInput = document.getElementById("livro-autor");
const livroEstanteSelect = document.getElementById("livro-estante");
const livroCddInput = document.getElementById("livro-cdd");
const livroChamadaInput = document.getElementById("livro-chamada");
const livroTomboInput = document.getElementById("livro-tombo");
const livroIsbnInput = document.getElementById("livro-isbn");
const livroEditoraInput = document.getElementById("livro-editora");
const livroEdicaoInput = document.getElementById("livro-edicao");
const livroCorInput = document.getElementById("livro-cor");
const livroCapaInput = document.getElementById("livro-capa");
const capaAtualInfo = document.getElementById("capa-atual-info");
const capaAtualNome = document.getElementById("capa-atual-nome");
const btnRemoverCapa = document.getElementById("remover-capa");
const livroAssuntosInput = document.getElementById("livro-assuntos");
const livroResumoInput = document.getElementById("livro-resumo");
const livroDisponivelCheck = document.getElementById("livro-disponivel");
const camposEmprestimo = document.getElementById("campos-emprestimo");
const livroEmprestadoParaInput = document.getElementById("livro-emprestado-para");
const livroDataDevolucaoInput = document.getElementById("livro-data-devolucao");
const btnSalvarLivro = document.getElementById("salvar-livro");
const btnCancelarEdicao = document.getElementById("cancelar-edicao");
const mensagemFormularioEl = document.getElementById("mensagem-formulario");

// Filtros e listagem
const filtroBuscaInput = document.getElementById("filtro-busca");
const filtroEstanteSelect = document.getElementById("filtro-estante");
const filtroStatusSelect = document.getElementById("filtro-status");
const tabelaAdminEl = document.getElementById("tabela-acervo-admin");
const mensagemListagemEl = document.getElementById("mensagem-listagem");

// Estatísticas e sessão
const totalLivrosEl = document.getElementById("total-livros");
const livrosDisponiveisEl = document.getElementById("livros-disponiveis");
const livrosEmprestadosEl = document.getElementById("livros-emprestados");
const adminNameEl = document.getElementById("admin-name");
const logoutButton = document.getElementById("logout-button");

function escapar(texto = "") {
    return String(texto)
        .replaceAll("&", "&")
        .replaceAll("<", "<")
        .replaceAll(">", ">")
        .replaceAll('-', "-")
        .replaceAll("'", "'");
}

function slugId(texto = "") {
    return texto
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `est-${Date.now()}`;
}

function setMensagem(el, texto = "", tipo = "") {
    if (!el) return;
    el.textContent = texto;
    el.className = tipo ? `form-message ${tipo}` : "form-message";
}

function alternarCamposEmprestimo() {
    if (!camposEmprestimo || !livroDisponivelCheck) return;
    camposEmprestimo.hidden = livroDisponivelCheck.checked;
}

function atualizarPreviewCapaAtual(url = "") {
    if (!capaAtualInfo || !capaAtualNome) return;
    if (url && !removerCapaMarcado) {
        capaAtualInfo.hidden = false;
        capaAtualNome.textContent = `Capa atual: ${url.split("/").pop()?.split("?")[0] || url}`;
    } else {
        capaAtualInfo.hidden = true;
        capaAtualNome.textContent = "";
    }
}

function extrairCaminhoStorage(urlPublica = "") {
    const marcador = `/object/public/${BUCKET_CAPAS}/`;
    const idx = urlPublica.indexOf(marcador);
    if (idx === -1) return null;
    return decodeURIComponent(urlPublica.slice(idx + marcador.length).split("?")[0]);
}

async function fazerUploadCapa(arquivo) {
    const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];
    if (!tiposPermitidos.includes(arquivo.type)) {
        throw new Error("Formato de capa inválido. Envie JPEG, PNG ou WebP.");
    }
    if (arquivo.size > TAMANHO_MAX_CAPA_BYTES) {
        throw new Error("A imagem da capa deve ter no máximo 5 MB.");
    }

    const extensao = arquivo.name.split(".").pop()?.toLowerCase() || "jpg";
    const nomeBase = arquivo.name
        .replace(/\.[^/.]+$/, "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "capa";

    const caminhoArquivo = `livros/${Date.now()}-${nomeBase}.${extensao}`;

    const { error: uploadError } = await supabase.storage
        .from(BUCKET_CAPAS)
        .upload(caminhoArquivo, arquivo, {
            cacheControl: "3600",
            upsert: false
        });

    if (uploadError) {
        throw new Error(`Erro ao enviar capa: ${uploadError.message}`);
    }

    const { data } = supabase.storage
        .from(BUCKET_CAPAS)
        .getPublicUrl(caminhoArquivo);

    return data.publicUrl;
}

async function apagarCapaAntigaSeNecessario(urlAntiga, urlNova) {
    if (!urlAntiga || urlAntiga === urlNova) return;
    const caminhoAntigo = extrairCaminhoStorage(urlAntiga);
    if (!caminhoAntigo) return;

    const { error } = await supabase.storage
        .from(BUCKET_CAPAS)
        .remove([caminhoAntigo]);

    if (error) {
        console.warn("Não foi possível remover a capa anterior:", error.message);
    }
}

function popularSelectEstantes() {
    const opcoesHtml = estantes
        .map(e => `<option value="${escapar(e.id)}">${escapar(e.codigo)} · ${escapar(e.nome)}</option>`)
        .join("");

    if (livroEstanteSelect) {
        const valorAtual = livroEstanteSelect.value;
        livroEstanteSelect.innerHTML = estantes.length
            ? opcoesHtml
            : `<option value="">Cadastre uma estante primeiro</option>`;
        if (valorAtual && estantes.some(e => e.id === valorAtual)) {
            livroEstanteSelect.value = valorAtual;
        }
    }

    if (filtroEstanteSelect) {
        const filtroAtual = filtroEstanteSelect.value;
        filtroEstanteSelect.innerHTML =
            `<option value="">Todas as estantes</option>` + opcoesHtml;
        if (filtroAtual && estantes.some(e => e.id === filtroAtual)) {
            filtroEstanteSelect.value = filtroAtual;
        }
    }
}

function atualizarEstatisticas() {
    const total = livros.length;
    const disponiveis = livros.filter(l => Boolean(l.disponivel)).length;
    const emprestados = total - disponiveis;

    if (totalLivrosEl) totalLivrosEl.textContent = String(total);
    if (livrosDisponiveisEl) livrosDisponiveisEl.textContent = String(disponiveis);
    if (livrosEmprestadosEl) livrosEmprestadosEl.textContent = String(emprestados);
}

function resetarFormLivro() {
    formLivro?.reset();
    removerCapaMarcado = false;
    if (livroIdInput) livroIdInput.value = "";
    if (capaAtualInput) capaAtualInput.value = "";
    if (livroCapaInput) livroCapaInput.value = "";
    if (livroCorInput) livroCorInput.value = "#27303f";
    if (livroDisponivelCheck) livroDisponivelCheck.checked = true;
    if (tituloFormLivro) tituloFormLivro.textContent = "Cadastrar exemplar";
    if (btnCancelarEdicao) btnCancelarEdicao.hidden = true;
    atualizarPreviewCapaAtual("");
    alternarCamposEmprestimo();
}

function preencherEdicaoLivro(livro) {
    if (!livro) return;
    removerCapaMarcado = false;

    if (livroIdInput) livroIdInput.value = livro.id;
    if (capaAtualInput) capaAtualInput.value = livro.capa_url || "";
    if (livroCapaInput) livroCapaInput.value = "";
    if (livroTituloInput) livroTituloInput.value = livro.titulo || "";
    if (livroAutorInput) livroAutorInput.value = livro.autor || "";
    if (livroEstanteSelect) livroEstanteSelect.value = livro.estante_id || "";
    if (livroCddInput) livroCddInput.value = livro.cdd || "";
    if (livroChamadaInput) livroChamadaInput.value = livro.chamada || "";
    if (livroTomboInput) livroTomboInput.value = livro.tombo || "";
    if (livroIsbnInput) livroIsbnInput.value = livro.isbn || "";
    if (livroEditoraInput) livroEditoraInput.value = livro.editora || "";
    if (livroEdicaoInput) livroEdicaoInput.value = livro.edicao || "";
    if (livroCorInput) livroCorInput.value = livro.cor_lombada || "#27303f";
    if (livroAssuntosInput) livroAssuntosInput.value = livro.assuntos || "";
    if (livroResumoInput) livroResumoInput.value = livro.resumo || "";
    if (livroDisponivelCheck) livroDisponivelCheck.checked = Boolean(livro.disponivel);
    if (livroEmprestadoParaInput) livroEmprestadoParaInput.value = livro.emprestado_para || "";
    if (livroDataDevolucaoInput) livroDataDevolucaoInput.value = livro.data_devolucao || "";

    if (tituloFormLivro) tituloFormLivro.textContent = "Editar exemplar";
    if (btnCancelarEdicao) btnCancelarEdicao.hidden = false;
    setMensagem(mensagemFormularioEl, "");
    atualizarPreviewCapaAtual(livro.capa_url || "");
    alternarCamposEmprestimo();
    formLivro?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function filtrarLivrosAdmin() {
    const termo = (filtroBuscaInput?.value || "").trim().toLowerCase();
    const estanteSel = filtroEstanteSelect?.value || "";
    const statusSel = filtroStatusSelect?.value || "";

    return livros.filter(livro => {
        const matchTexto = !termo || [
            livro.titulo,
            livro.autor,
            livro.cdd,
            livro.chamada,
            livro.tombo,
            livro.isbn,
            livro.assuntos
        ].some(campo => typeof campo === "string" && campo.toLowerCase().includes(termo));

        const matchEstante = !estanteSel || String(livro.estante_id) === String(estanteSel);
        const matchStatus =
            !statusSel ||
            (statusSel === "disponivel" && livro.disponivel) ||
            (statusSel === "emprestado" && !livro.disponivel);

        return matchTexto && matchEstante && matchStatus;
    });
}

function renderizarTabela() {
    if (!tabelaAdminEl) return;

    const filtrados = filtrarLivrosAdmin();

    if (!filtrados.length) {
        tabelaAdminEl.innerHTML = `<tr><td colspan="5">Nenhum exemplar encontrado com os filtros atuais.</td></tr>`;
        return;
    }

    const opcoesEstanteBase = estantes.map(e => ({
        id: e.id,
        rotulo: `${e.codigo} · ${e.nome}`
    }));

    tabelaAdminEl.innerHTML = filtrados.map(livro => {
        const selectEstante = `
            <select data-trocar-estante="${escapar(livro.id)}" aria-label="Estante de ${escapar(livro.titulo)}">
                ${opcoesEstanteBase.map(opt => `
                    <option value="${escapar(opt.id)}" ${opt.id === livro.estante_id ? "selected" : ""}>
                        ${escapar(opt.rotulo)}
                    </option>
                `).join("")}
            </select>
        `;

        const miniatura = livro.capa_url
            ? `<img src="${escapar(livro.capa_url)}" alt="" style="width:32px;height:44px;object-fit:cover;border-radius:2px;flex-shrink:0;">`
            : `<span style="width:32px;height:44px;border-radius:2px;background:${escapar(livro.cor_lombada || "#27303f")};display:inline-block;flex-shrink:0;"></span>`;

        const extraEmprestimo = !livro.disponivel && livro.emprestado_para
            ? `<br><small>Com: ${escapar(livro.emprestado_para)}</small>`
            : "";

        return `
            <tr>
                <td>
                    <div style="display:flex;align-items:center;gap:0.65rem;">
                        ${miniatura}
                        <div>
                            <strong>${escapar(livro.titulo)}</strong><br>
                            <small>${escapar(livro.autor)}</small>
                        </div>
                    </div>
                </td>
                <td>${selectEstante}</td>
                <td>
                    <code>${escapar(livro.cdd)}</code>
                    ${livro.tombo ? `<br><small>${escapar(livro.tombo)}</small>` : ""}
                </td>
                <td>
                    <button type="button" data-toggle-status="${escapar(livro.id)}">
                        ${livro.disponivel ? "Disponível" : "Emprestado"}
                    </button>
                    ${extraEmprestimo}
                </td>
                <td>
                    <button type="button" data-editar-id="${escapar(livro.id)}">Editar</button>
                    <button type="button" data-excluir-id="${escapar(livro.id)}">Excluir</button>
                </td>
            </tr>
        `;
    }).join("");
}

async function carregarUsuario() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return;

    let nomeExibicao = "";

    const { data: perfil, error: erroPerfil } = await supabase
        .from("perfis")
        .select("nome, cargo, ativo")
        .eq("id", user.id)
        .maybeSingle();

    if (!erroPerfil && perfil?.nome?.trim()) {
        nomeExibicao = perfil.nome.trim();
    } else {
        const meta = user.user_metadata || {};
        const candidatoMeta = [
            meta.full_name,
            meta.name,
            meta.nome,
            meta.nome_completo,
            meta.display_name
        ].find(v => typeof v === "string" && v.trim().length > 0);

        nomeExibicao = candidatoMeta ? candidatoMeta.trim() : "Administrador";
    }

    if (adminNameEl) {
        adminNameEl.textContent = nomeExibicao;
    }

    const inicialEl =
        document.getElementById("admin-initial") ||
        document.querySelector(".admin-user .user-symbol");

    if (inicialEl) {
        inicialEl.textContent = nomeExibicao.charAt(0).toUpperCase();
    }
}

async function carregarTudo() {
    const [{ data: estData, error: estErr }, { data: livData, error: livErr }] = await Promise.all([
        supabase.from("estantes_biblioteca").select("*").order("ordem", { ascending: true }),
        supabase.from("livros_biblioteca").select("*").order("created_at", { ascending: false })
    ]);

    if (estErr) {
        console.error("Erro ao carregar estantes:", estErr);
        setMensagem(mensagemEstanteEl, "Erro ao carregar estantes: " + estErr.message, "erro");
    } else {
        estantes = estData || [];
        popularSelectEstantes();
    }

    if (livErr) {
        console.error("Erro ao carregar livros:", livErr);
        setMensagem(mensagemListagemEl, "Erro ao carregar acervo: " + livErr.message, "erro");
    } else {
        livros = livData || [];
        atualizarEstatisticas();
        renderizarTabela();
    }
}

formEstante?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const codigo = (estCodigoInput?.value || "").trim().toUpperCase();
    const nome = (estNomeInput?.value || "").trim();
    if (!codigo || !nome) return;

    const id = slugId(`${codigo}-${nome}`);
    const ordem = estantes.length + 1;

    setMensagem(mensagemEstanteEl, "Salvando estante...");
    const { error } = await supabase
        .from("estantes_biblioteca")
        .upsert({ id, codigo, nome, ordem }, { onConflict: "id" });

    if (error) {
        setMensagem(mensagemEstanteEl, "Erro ao salvar estante: " + error.message, "erro");
        return;
    }

    formEstante.reset();
    setMensagem(mensagemEstanteEl, "Estante salva com sucesso.", "sucesso");
    await carregarTudo();
    if (livroEstanteSelect) livroEstanteSelect.value = id;
});

btnRemoverCapa?.addEventListener("click", () => {
    removerCapaMarcado = true;
    if (livroCapaInput) livroCapaInput.value = "";
    atualizarPreviewCapaAtual("");
});

formLivro?.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (btnSalvarLivro) btnSalvarLivro.disabled = true;
    setMensagem(mensagemFormularioEl, "Salvando exemplar...");

    try {
        const urlAnterior = (capaAtualInput?.value || "").trim() || null;
        let urlFinalCapa = removerCapaMarcado ? null : urlAnterior;
        const arquivoCapa = livroCapaInput?.files?.[0];

        if (arquivoCapa) {
            setMensagem(mensagemFormularioEl, "Enviando imagem da capa...");
            urlFinalCapa = await fazerUploadCapa(arquivoCapa);
        }

        const disponivel = Boolean(livroDisponivelCheck?.checked);
        const payload = {
            titulo: (livroTituloInput?.value || "").trim(),
            autor: (livroAutorInput?.value || "").trim(),
            estante_id: livroEstanteSelect?.value || null,
            cdd: (livroCddInput?.value || "").trim(),
            chamada: (livroChamadaInput?.value || "").trim() || null,
            tombo: (livroTomboInput?.value || "").trim() || null,
            isbn: (livroIsbnInput?.value || "").trim() || null,
            editora: (livroEditoraInput?.value || "").trim() || null,
            edicao: (livroEdicaoInput?.value || "").trim() || null,
            capa_url: urlFinalCapa,
            cor_lombada: livroCorInput?.value || "#27303f",
            assuntos: (livroAssuntosInput?.value || "").trim() || null,
            resumo: (livroResumoInput?.value || "").trim() || null,
            disponivel,
            emprestado_para: disponivel ? null : ((livroEmprestadoParaInput?.value || "").trim() || null),
            data_devolucao: disponivel ? null : (livroDataDevolucaoInput?.value || null)
        };

        const idEdicao = (livroIdInput?.value || "").trim();
        const consulta = idEdicao
            ? supabase.from("livros_biblioteca").update(payload).eq("id", idEdicao)
            : supabase.from("livros_biblioteca").insert(payload);

        const { error } = await consulta;
        if (error) {
            throw new Error("Erro ao salvar exemplar: " + error.message);
        }

        await apagarCapaAntigaSeNecessario(urlAnterior, urlFinalCapa);

        resetarFormLivro();
        setMensagem(mensagemFormularioEl, "Exemplar salvo com sucesso.", "sucesso");
        await carregarTudo();
    } catch (erro) {
        setMensagem(mensagemFormularioEl, erro.message || "Falha ao salvar exemplar.", "erro");
    } finally {
        if (btnSalvarLivro) btnSalvarLivro.disabled = false;
    }
});

tabelaAdminEl?.addEventListener("change", async (e) => {
    const select = e.target.closest("[data-trocar-estante]");
    if (!select) return;

    const id = select.dataset.trocarEstante;
    const novaEstanteId = select.value;

    const { error } = await supabase
        .from("livros_biblioteca")
        .update({ estante_id: novaEstanteId })
        .eq("id", id);

    if (error) {
        setMensagem(mensagemListagemEl, "Erro ao alterar estante: " + error.message, "erro");
        return;
    }

    setMensagem(mensagemListagemEl, "Estante atualizada.", "sucesso");
    await carregarTudo();
});

tabelaAdminEl?.addEventListener("click", async (e) => {
    const btnStatus = e.target.closest("[data-toggle-status]");
    if (btnStatus) {
        const id = btnStatus.dataset.toggleStatus;
        const livro = livros.find(item => String(item.id) === String(id));
        if (!livro) return;

        const novoStatus = !livro.disponivel;
        const { error } = await supabase
            .from("livros_biblioteca")
            .update({
                disponivel: novoStatus,
                emprestado_para: novoStatus ? null : livro.emprestado_para,
                data_devolucao: novoStatus ? null : livro.data_devolucao
            })
            .eq("id", id);

        if (error) {
            setMensagem(mensagemListagemEl, "Erro ao atualizar status: " + error.message, "erro");
            return;
        }
        setMensagem(mensagemListagemEl, "Disponibilidade atualizada.", "sucesso");
        await carregarTudo();
        return;
    }

    const btnEditar = e.target.closest("[data-editar-id]");
    if (btnEditar) {
        const livro = livros.find(item => String(item.id) === String(btnEditar.dataset.editarId));
        preencherEdicaoLivro(livro);
        return;
    }

    const btnExcluir = e.target.closest("[data-excluir-id]");
    if (btnExcluir) {
        const id = btnExcluir.dataset.excluirId;
        const livro = livros.find(item => String(item.id) === String(id));
        if (!confirm("Tem certeza que deseja excluir este exemplar do acervo?")) return;

        const { error } = await supabase
            .from("livros_biblioteca")
            .delete()
            .eq("id", id);

        if (error) {
            setMensagem(mensagemListagemEl, "Erro ao excluir exemplar: " + error.message, "erro");
            return;
        }

        if (livro?.capa_url) {
            await apagarCapaAntigaSeNecessario(livro.capa_url, null);
        }

        setMensagem(mensagemListagemEl, "Exemplar excluído.", "sucesso");
        await carregarTudo();
    }
});

logoutButton?.addEventListener("click", async () => {
    await supabase.auth.signOut();
    window.location.href = "login.html";
});

livroDisponivelCheck?.addEventListener("change", alternarCamposEmprestimo);
btnCancelarEdicao?.addEventListener("click", () => {
    resetarFormLivro();
    setMensagem(mensagemFormularioEl, "");
});

filtroBuscaInput?.addEventListener("input", renderizarTabela);
filtroEstanteSelect?.addEventListener("change", renderizarTabela);
filtroStatusSelect?.addEventListener("change", renderizarTabela);

alternarCamposEmprestimo();
await carregarUsuario();
await carregarTudo();
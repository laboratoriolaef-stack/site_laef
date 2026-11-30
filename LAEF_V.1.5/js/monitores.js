import { supabase } from "../adm/js/config.js";

// ==========================================
// LAEF — HORÁRIOS DOS MONITORES
// ==========================================

const listaMonitores = document.getElementById("monitores-lista");
const filtroDia = document.getElementById("filtro-dia");

const dias = [
    "segunda",
    "terca",
    "quarta",
    "quinta",
    "sexta",
    "sabado"
];

let monitoresCarregados = [];

// ==========================================
// AUXILIAR DE VALIDAÇÃO DE HORÁRIO
// ==========================================

function possuiHorarioNoDia(monitor, dia) {
    const valor = monitor[dia];
    if (!valor) return false;

    const texto = String(valor).trim();
    return texto !== "" && texto !== "—" && texto !== "-";
}

// ==========================================
// RENDERIZAR TABELA
// ==========================================

function renderizarMonitores(monitores) {
    const diaSelecionado = filtroDia.value;

    listaMonitores.replaceChildren();

    const monitoresFiltrados =
        diaSelecionado === "todos"
            ? monitores
            : monitores.filter((monitor) => possuiHorarioNoDia(monitor, diaSelecionado));

    if (monitoresFiltrados.length === 0) {
        const linha = document.createElement("tr");
        const celula = document.createElement("td");

        celula.colSpan = 7;
        celula.textContent =
            diaSelecionado === "todos"
                ? "Nenhum horário de monitor disponível no momento."
                : "Nenhum monitor com horário cadastrado para este dia.";

        linha.appendChild(celula);
        listaMonitores.appendChild(linha);

        return;
    }

    monitoresFiltrados.forEach((monitor) => {
        const linha = document.createElement("tr");

        const nome = document.createElement("td");
        nome.textContent = monitor.nome;
        linha.appendChild(nome);

        dias.forEach((dia) => {
            const celula = document.createElement("td");

            // Quando um dia específico está selecionado, mostra apenas a coluna desse dia
            const horario =
                diaSelecionado === "todos" || diaSelecionado === dia
                    ? monitor[dia]
                    : "";

            if (horario && String(horario).trim() !== "" && String(horario).trim() !== "—") {
                celula.textContent = horario;
                celula.classList.add("horario-disponivel");
            } else {
                celula.textContent = "—";
                celula.classList.add("horario-vazio");
            }

            linha.appendChild(celula);
        });

        listaMonitores.appendChild(linha);
    });
}

// ==========================================
// FILTRO POR DIA
// ==========================================

filtroDia.addEventListener("change", () => {
    renderizarMonitores(monitoresCarregados);
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

async function iniciar() {
    listaMonitores.innerHTML = `
        <tr>
            <td colspan="7">Carregando horários...</td>
        </tr>
    `;

    const { data, error } = await supabase
        .from("monitores")
        .select("nome, segunda, terca, quarta, quinta, sexta, sabado, ordem")
        .eq("status", "publicado")
        .order("ordem", { ascending: true })
        .order("nome", { ascending: true });

    if (error) {
        console.error("Erro ao carregar monitores:", error);

        listaMonitores.innerHTML = `
            <tr>
                <td colspan="7">
                    Não foi possível carregar os horários.
                </td>
            </tr>
        `;

        return;
    }

    monitoresCarregados = data || [];
    renderizarMonitores(monitoresCarregados);
}

iniciar();

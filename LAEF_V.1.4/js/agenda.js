
import { supabase } from "../adm/js/config.js";

// ==========================================
// LAEF — AGENDA DE EVENTOS
// ==========================================

const calendarioDias = document.getElementById("calendario-dias");
const mesAtual = document.getElementById("mes-atual");
const anoAtual = document.getElementById("ano-atual");

const eventosDia = document.getElementById("eventos-dia");
const dataSelecionada = document.getElementById("data-selecionada");

const proximosEventos = document.getElementById("proximos-eventos");

const botaoMesAnterior = document.getElementById("mes-anterior");
const botaoProximoMes = document.getElementById("proximo-mes");

let eventos = [];

const hoje = new Date();

let mesExibido = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    1
);

let dataEscolhida = formatarData(hoje);


// ==========================================
// DATAS
// ==========================================

function formatarData(data) {

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}


function converterData(data) {

    const [ano, mes, dia] = data.split("-").map(Number);

    return new Date(ano, mes - 1, dia);
}


function formatarDataCompleta(data) {

    return converterData(data).toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


function formatarDataCurta(data) {

    return converterData(data).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short"
    }).replace(".", "").toUpperCase();
}


function formatarPeriodo(dataInicio, dataFim) {

    const encerramento = dataFim || dataInicio;

    if (dataInicio === encerramento) {
        return formatarDataCurta(dataInicio);
    }

    return `${formatarDataCurta(dataInicio)} a ${formatarDataCurta(encerramento)}`;
}


function formatarHora(hora) {

    if (!hora) return "";

    return hora.slice(0, 5);
}


// Verifica se uma data está dentro do período de um evento.

function dataEstaNoPeriodo(evento, data) {

    const inicio = evento.data_evento;
    const fim = evento.data_fim || evento.data_evento;

    return data >= inicio && data <= fim;
}


// ==========================================
// CARREGAR EVENTOS
// ==========================================

async function carregarEventos() {

    proximosEventos.innerHTML = `
        <div class="agenda-empty">
            <p>Carregando eventos...</p>
        </div>
    `;

    const { data, error } = await supabase
        .from("eventos")
        .select("*")
        .eq("status", "publicado")
        .order("data_evento", { ascending: true })
        .order("hora_inicio", { ascending: true });

    if (error) {

        console.error("Erro ao carregar eventos:", error);

        calendarioDias.innerHTML = `
            <div class="calendar-loading">
                Não foi possível carregar o calendário.
            </div>
        `;

        proximosEventos.innerHTML = `
            <div class="agenda-empty">
                <p>Não foi possível carregar os eventos.</p>
            </div>
        `;

        return;
    }

    eventos = data || [];

    renderizarCalendario();
    renderizarEventosDia();
    renderizarProximosEventos();
}


// ==========================================
// CALENDÁRIO MENSAL
// ==========================================

function renderizarCalendario() {

    calendarioDias.replaceChildren();

    const ano = mesExibido.getFullYear();
    const mes = mesExibido.getMonth();

    mesAtual.textContent = mesExibido.toLocaleDateString(
        "pt-BR",
        { month: "long" }
    );

    anoAtual.textContent = ano;

    const primeiroDia = new Date(ano, mes, 1);
    const ultimoDia = new Date(ano, mes + 1, 0);

    const inicioGrade = new Date(
        ano,
        mes,
        1 - primeiroDia.getDay()
    );

    const quantidadeDias = Math.ceil(
        (primeiroDia.getDay() + ultimoDia.getDate()) / 7
    ) * 7;

    for (let i = 0; i < quantidadeDias; i++) {

        const data = new Date(inicioGrade);

        data.setDate(inicioGrade.getDate() + i);

        const dataFormatada = formatarData(data);

        // Agora considera todos os dias do evento.

        const possuiEvento = eventos.some(
            evento => dataEstaNoPeriodo(evento, dataFormatada)
        );

        const botao = document.createElement("button");

        botao.type = "button";
        botao.className = "calendar-day";
        botao.textContent = data.getDate();

        botao.setAttribute(
            "aria-label",
            formatarDataCompleta(dataFormatada)
        );

        if (data.getMonth() !== mes) {
            botao.classList.add("other-month");
        }

        if (dataFormatada === formatarData(hoje)) {
            botao.classList.add("today");
        }

        if (possuiEvento) {
            botao.classList.add("has-event");
        }

        if (dataFormatada === dataEscolhida) {
            botao.classList.add("selected");
        }

        botao.addEventListener("click", () => {

            dataEscolhida = dataFormatada;

            if (data.getMonth() !== mesExibido.getMonth()) {

                mesExibido = new Date(
                    data.getFullYear(),
                    data.getMonth(),
                    1
                );

            }

            renderizarCalendario();
            renderizarEventosDia();

        });

        calendarioDias.appendChild(botao);
    }
}


// ==========================================
// EVENTOS DA DATA SELECIONADA
// ==========================================

function renderizarEventosDia() {

    dataSelecionada.textContent =
        formatarDataCompleta(dataEscolhida);

    eventosDia.replaceChildren();

    // Exibe eventos que começaram antes, mas ainda
    // estão acontecendo na data selecionada.

    const encontrados = eventos.filter(
        evento => dataEstaNoPeriodo(evento, dataEscolhida)
    );

    if (encontrados.length === 0) {

        const vazio = document.createElement("div");

        vazio.className = "agenda-empty";

        vazio.innerHTML = `
            <span>↗</span>
            <p>Nenhum evento programado para esta data.</p>
        `;

        eventosDia.appendChild(vazio);

        return;
    }

    encontrados.forEach(evento => {

        const card = document.createElement("article");

        card.className = "day-event";

        const titulo = document.createElement("h4");
        titulo.textContent = evento.titulo;

        card.appendChild(titulo);

        // Período do evento.

        const periodo = document.createElement("p");

        periodo.className = "day-event-period";
        periodo.textContent = `Período: ${formatarPeriodo(
            evento.data_evento,
            evento.data_fim
        )}`;

        card.appendChild(periodo);

        if (evento.hora_inicio) {

            const horario = document.createElement("p");

            const inicio = formatarHora(evento.hora_inicio);
            const fim = formatarHora(evento.hora_fim);

            horario.textContent = fim
                ? `${inicio} às ${fim}`
                : inicio;

            card.appendChild(horario);
        }

        if (evento.local) {

            const local = document.createElement("p");
            local.textContent = evento.local;

            card.appendChild(local);
        }

        if (evento.descricao) {

            const descricao = document.createElement("p");
            descricao.textContent = evento.descricao;

            card.appendChild(descricao);
        }

        if (evento.categoria) {

            const categoria = document.createElement("span");

            categoria.textContent = evento.categoria;
            categoria.className = "day-event-category";

            card.appendChild(categoria);
        }

        if (evento.link) {

            try {

                const url = new URL(evento.link);

                if (
                    url.protocol === "https:" ||
                    url.protocol === "http:"
                ) {

                    const link = document.createElement("a");

                    link.href = url.href;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    link.textContent = "Saiba mais ↗";

                    card.appendChild(link);
                }

            } catch (error) {

                console.warn("Link inválido no evento:", evento.titulo);

            }
        }

        eventosDia.appendChild(card);

    });
}


// ==========================================
// PRÓXIMOS EVENTOS
// ==========================================

function renderizarProximosEventos() {

    proximosEventos.replaceChildren();

    const hojeFormatado = formatarData(hoje);

    // Inclui eventos futuros e eventos que já começaram,
    // mas cuja data de encerramento ainda não passou.

    const futuros = eventos
        .filter(evento => {
            const encerramento = evento.data_fim || evento.data_evento;

            return encerramento >= hojeFormatado;
        })
        .sort((a, b) => {

            const comparacaoData =
                a.data_evento.localeCompare(b.data_evento);

            if (comparacaoData !== 0) {
                return comparacaoData;
            }

            return (a.hora_inicio || "").localeCompare(
                b.hora_inicio || ""
            );
        })
        .slice(0, 8);

    if (futuros.length === 0) {

        const vazio = document.createElement("div");

        vazio.className = "agenda-empty";

        vazio.innerHTML = `
            <span>↗</span>
            <p>Não há próximos eventos programados.</p>
        `;

        proximosEventos.appendChild(vazio);

        return;
    }

    futuros.forEach(evento => {

        const card = document.createElement("article");

        card.className = "upcoming-event";

        // DATA

        const data = converterData(evento.data_evento);

        const blocoData = document.createElement("div");
        blocoData.className = "upcoming-date";

        const numero = document.createElement("strong");
        numero.textContent = data.getDate();

        const mes = document.createElement("span");

        mes.textContent = data.toLocaleDateString(
            "pt-BR",
            { month: "short" }
        ).replace(".", "").toUpperCase();

        blocoData.append(numero, mes);

        // INFORMAÇÕES

        const informacoes = document.createElement("div");
        informacoes.className = "upcoming-info";

        const titulo = document.createElement("h3");
        titulo.textContent = evento.titulo;

        informacoes.appendChild(titulo);

        // Mostra o período completo quando o evento
        // possui mais de um dia.

        const periodo = document.createElement("p");

        periodo.className = "upcoming-period";
        periodo.textContent = formatarPeriodo(
            evento.data_evento,
            evento.data_fim
        );

        informacoes.appendChild(periodo);

        if (evento.descricao) {

            const descricao = document.createElement("p");
            descricao.textContent = evento.descricao;

            informacoes.appendChild(descricao);
        }

        const detalhes = [];

        if (evento.hora_inicio) {

            const inicio = formatarHora(evento.hora_inicio);
            const fim = formatarHora(evento.hora_fim);

            detalhes.push(
                fim ? `${inicio} às ${fim}` : inicio
            );
        }

        if (evento.local) {
            detalhes.push(evento.local);
        }

        if (evento.categoria) {
            detalhes.push(evento.categoria);
        }

        if (detalhes.length > 0) {

            const meta = document.createElement("div");

            meta.className = "upcoming-meta";
            meta.textContent = detalhes.join(" · ");

            informacoes.appendChild(meta);
        }

        // SETA

        const seta = document.createElement("span");

        seta.className = "upcoming-arrow";
        seta.textContent = "↗";

        card.append(blocoData, informacoes, seta);

        proximosEventos.appendChild(card);

    });
}


// ==========================================
// NAVEGAÇÃO ENTRE MESES
// ==========================================

botaoMesAnterior.addEventListener("click", () => {

    mesExibido.setMonth(mesExibido.getMonth() - 1);

    renderizarCalendario();

});


botaoProximoMes.addEventListener("click", () => {

    mesExibido.setMonth(mesExibido.getMonth() + 1);

    renderizarCalendario();

});


// ==========================================
// INICIALIZAÇÃO
// ==========================================

carregarEventos();

// Consulta de itens de estudo: o filtro, a ordem e a página ficam no endereço
// (/cms-StudyItem-Q?q=...&classificacao=...), para poder atualizar, voltar e compartilhar.

const LIST_PATH = "/cms-StudyItem-Q";
const ITEMS_PER_PAGE = 25;
const STATUS_LABELS = { 1: "Ativo", 0: "Inativo" };
const LANGUAGE_LABELS = { "pt-BR": "Português", "en-US": "Inglês" };
const SORT_FIELDS = ["codigo", "nome"];
const LOCATION_LABELS = { continente: "Continente", pais: "País", regiao: "Região", estado: "Estado", cidade: "Cidade" };
const LOCATION_KEYS = Object.keys(LOCATION_LABELS);
const CLASSIFICATION_PATTERN = /^(perspectiva|nivel1|nivel2|nivel3|secao)-(\d{1,10})$/;

function text(value) {
    return typeof value === "string" ? value.trim() : "";
}

// aceita apenas os parâmetros conhecidos; valor inválido é ignorado
function parseListQuery(query) {
    const list = {};
    const q = text(query.q).slice(0, 255);
    if (q) {
        list.q = q;
    }
    if (CLASSIFICATION_PATTERN.test(text(query.classificacao))) {
        list.classificacao = text(query.classificacao);
    }
    if (["0", "1"].includes(query.status)) {
        list.status = query.status;
    }
    if (typeof query.idioma === "string" && Object.hasOwn(LANGUAGE_LABELS, query.idioma)) {
        list.idioma = query.idioma;
    }
    LOCATION_KEYS.forEach((key) => {
        if (/^\d{1,10}$/.test(text(query[key]))) {
            list[key] = text(query[key]);
        }
    });
    if (SORT_FIELDS.includes(query.ordem)) {
        list.ordem = query.ordem;
        list.sentido = query.sentido === "desc" ? "desc" : "asc";
    }
    if (/^[1-9]\d{0,5}$/.test(text(query.pagina)) && text(query.pagina) !== "1") {
        list.pagina = text(query.pagina);
    }
    return list;
}

function listUrl(list, changes = {}) {
    const params = new URLSearchParams();
    Object.entries({ ...list, ...changes }).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== "") {
            params.set(key, value);
        }
    });
    const query = params.toString();
    return LIST_PATH + (query ? "?" + query : "");
}

// endereço da lista a partir do texto recebido em "retorno": sempre a própria consulta, só com parâmetros válidos
function returnUrl(value, notice) {
    const list = parseListQuery(Object.fromEntries(new URLSearchParams(text(value))));
    return listUrl(list, { aviso: notice });
}

// cada nível da classificação vira uma opção de filtro, com o caminho acima dela
function buildClassificationFilterOptions(classifications) {
    const options = new Map();
    classifications.forEach((item) => {
        const levels = [
            ["perspectiva", item.idHistoricalPerspective, item.historicalPerspectiveName, "Perspectiva histórica"],
            ["nivel1", item.idCategoryLevel1, item.categoryLevel1Name, "Categoria nível 1"],
            ["nivel2", item.idCategoryLevel2, item.categoryLevel2Name, "Categoria nível 2"],
            ["nivel3", item.idCategoryLevel3, item.categoryLevel3Name, "Categoria nível 3"],
            ["secao", item.idSection, item.sectionName, "Seção"],
        ];
        levels.forEach(([type, id, name, levelName], index) => {
            const value = `${type}-${id}`;
            if (!options.has(value)) {
                const path = levels.slice(0, index).map((level) => level[2]).join(" › ");
                options.set(value, { value, name, path: path ? `${levelName} · ${path}` : levelName });
            }
        });
    });
    return [...options.values()];
}

// etiquetas dos filtros ativos, cada uma com o endereço da lista sem ela
function buildFilterChips(list, classificationOptions, locations) {
    const chips = [];
    const add = (label, removed) => chips.push({ label, url: listUrl(list, { ...removed, pagina: null }) });

    if (list.q) {
        add(`Busca: ${list.q}`, { q: null });
    }
    if (list.classificacao) {
        const option = classificationOptions.find((item) => item.value === list.classificacao);
        add(option ? option.name : "Classificação indisponível", { classificacao: null });
    }
    if (list.status) {
        add(STATUS_LABELS[list.status], { status: null });
    }
    if (list.idioma) {
        add(LANGUAGE_LABELS[list.idioma], { idioma: null });
    }
    locations.forEach((location, index) => {
        if (location.selected) {
            // sem um nível, os níveis abaixo dele também deixam de valer
            add(location.selected.name, Object.fromEntries(LOCATION_KEYS.slice(index).map((key) => [key, null])));
        }
    });
    return chips;
}

// primeira, última e vizinhas da página atual; null representa o intervalo omitido
function pageNumbers(current, total) {
    const pages = [];
    for (let page = 1; page <= total; page += 1) {
        if (page === 1 || page === total || Math.abs(page - current) <= 1) {
            pages.push(page);
        } else if (pages[pages.length - 1] !== null) {
            pages.push(null);
        }
    }
    return pages;
}

module.exports = {
    ITEMS_PER_PAGE,
    STATUS_LABELS,
    LANGUAGE_LABELS,
    LOCATION_LABELS,
    LOCATION_KEYS,
    parseListQuery,
    listUrl,
    returnUrl,
    buildClassificationFilterOptions,
    buildFilterChips,
    pageNumbers,
};

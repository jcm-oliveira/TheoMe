// Consulta de itens de estudo: o filtro, a ordem e a página ficam no endereço
// (/cms-StudyItem-Q?q=...&classificacao=...), para poder atualizar, voltar e compartilhar.
// São três telas com os mesmos dados: a lista (-Q), com um só campo de classificação,
// e a tabela (-T) e a hierarquia (-H), com um campo por nível.

const VIEW_PATHS = { lista: "/cms-StudyItem-Q", tabela: "/cms-StudyItem-T", hierarquia: "/cms-StudyItem-H" };
const ITEMS_PER_PAGE = 25;
const TABLE_ITEMS_PER_PAGE = 100;
const STATUS_LABELS = { 1: "Ativo", 0: "Inativo" };
const LANGUAGE_LABELS = { "pt-BR": "Português", "en-US": "Inglês" };
const SORT_FIELDS = ["codigo", "nome"];
const LOCATION_LABELS = { continente: "Continente", pais: "País", regiao: "Região", estado: "Estado", cidade: "Cidade" };
const LOCATION_KEYS = Object.keys(LOCATION_LABELS);
const CLASSIFICATION_KEYS = ["perspectiva", "nivel1", "nivel2", "nivel3", "secao"];
const CLASSIFICATION_PATTERN = /^(perspectiva|nivel1|nivel2|nivel3|secao)-(\d{1,10})$/;

function text(value) {
    return typeof value === "string" ? value.trim() : "";
}

// aceita apenas os parâmetros conhecidos; valor inválido é ignorado
function parseListQuery(query, view = "lista") {
    const list = {};
    const q = text(query.q).slice(0, 255);
    if (q) {
        list.q = q;
    }
    if (view === "lista" && CLASSIFICATION_PATTERN.test(text(query.classificacao))) {
        list.classificacao = text(query.classificacao);
    }
    if (["0", "1"].includes(query.status)) {
        list.status = query.status;
    }
    if (typeof query.idioma === "string" && Object.hasOwn(LANGUAGE_LABELS, query.idioma)) {
        list.idioma = query.idioma;
    }
    [...(view === "lista" ? [] : CLASSIFICATION_KEYS), ...LOCATION_KEYS].forEach((key) => {
        if (/^\d{1,10}$/.test(text(query[key]))) {
            list[key] = text(query[key]);
        }
    });
    // a hierarquia tem ordem própria, a da classificação
    if (view !== "hierarquia" && SORT_FIELDS.includes(query.ordem)) {
        list.ordem = query.ordem;
        list.sentido = query.sentido === "desc" ? "desc" : "asc";
    }
    if (/^[1-9]\d{0,5}$/.test(text(query.pagina)) && text(query.pagina) !== "1") {
        list.pagina = text(query.pagina);
    }
    return list;
}

function listUrl(list, changes = {}, view = "lista") {
    const params = new URLSearchParams();
    Object.entries({ ...list, ...changes }).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== "") {
            params.set(key, value);
        }
    });
    const query = params.toString();
    return VIEW_PATHS[view] + (query ? "?" + query : "");
}

// "retorno" é o filtro da tela de onde a pessoa veio; fora da lista, começa com tela=<nome>
function parseReturn(value) {
    const query = Object.fromEntries(new URLSearchParams(text(value)));
    const view = Object.hasOwn(VIEW_PATHS, query.tela) ? query.tela : "lista";
    return { view, list: parseListQuery(query, view) };
}

// texto de "retorno" para a tela e o filtro informados
function returnText(list, view) {
    return listUrl({ tela: view === "lista" ? null : view, ...list }).split("?")[1] || "";
}

function returnQuery(value) {
    const { view, list } = parseReturn(value);
    return returnText(list, view);
}

// endereço para voltar: sempre a própria consulta, só com parâmetros válidos
function returnUrl(value, notice) {
    const { view, list } = parseReturn(value);
    return listUrl(list, { aviso: notice }, view);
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
    VIEW_PATHS,
    ITEMS_PER_PAGE,
    TABLE_ITEMS_PER_PAGE,
    STATUS_LABELS,
    LANGUAGE_LABELS,
    LOCATION_LABELS,
    LOCATION_KEYS,
    parseListQuery,
    listUrl,
    returnText,
    returnQuery,
    returnUrl,
    buildClassificationFilterOptions,
    buildFilterChips,
    pageNumbers,
};

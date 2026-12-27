const StudyItem = require("../model/StudyItemModel");
const studyItemList = require("../helpers/studyItemList");

function parseCollectionJson(payload) {
    if (!payload) {
        return [];
    }

    try {
        const parsed = JSON.parse(payload);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

// código do erro de gravação mostrado na tela (só letras, números e "_", nada do erro em si)
function readSaveError(query) {
    return typeof query.erro === "string" && /^[A-Z0-9_]{1,40}$/.test(query.erro) ? query.erro : null;
}

function saveErrorQuery(error) {
    return "?erro=" + encodeURIComponent(String(error.code || "ERRO").replace(/[^A-Z0-9_]/gi, "").toUpperCase().slice(0, 40) || "ERRO");
}

// o formulário envia por fetch e espera JSON, para não perder o que foi digitado se a gravação falhar;
// um envio comum do navegador continua sendo redirecionado
function wantsJson(req) {
    return req.accepts(["html", "json"]) === "json";
}

function respondSaved(req, res) {
    let redirect = studyItemList.returnUrl(req.body.retorno, "salvo");
    if (req.body.submitAction === "saveNew") {
        const params = new URLSearchParams();
        if (/^\d+$/.test(String(req.body.id_Section || ""))) {
            params.set("secao", req.body.id_Section);
        }
        const listQuery = studyItemList.returnQuery(req.body.retorno);
        if (listQuery) {
            params.set("retorno", listQuery);
        }
        redirect = "/cms-StudyItem-C" + (params.toString() ? "?" + params : "");
    }
    return wantsJson(req) ? res.json({ redirect }) : res.redirect(redirect);
}

function respondSaveError(req, res, error, formUrl) {
    const query = saveErrorQuery(error);
    return wantsJson(req)
        ? res.status(500).json({ code: new URLSearchParams(query).get("erro") })
        : res.redirect(formUrl + query);
}

// uma opção por seção, com o caminho completo: a seção já determina os quatro níveis acima dela.
// Seções com algum nível superior inativo ou excluído ficam de fora.
function buildClassificationOptions({ historicalPerspectives, categoryLevel1List, categoryLevel2List, categoryLevel3List, sectionList }) {
    const byId = (list) => new Map(list.map((item) => [Number(item.id), item]));
    const perspectives = byId(historicalPerspectives);
    const levels1 = byId(categoryLevel1List);
    const levels2 = byId(categoryLevel2List);
    const levels3 = byId(categoryLevel3List);

    return sectionList.flatMap((section) => {
        const level3 = levels3.get(Number(section.id_category_level_3));
        const level2 = level3 && levels2.get(Number(level3.id_category_level_2));
        const level1 = level2 && levels1.get(Number(level2.id_category_level_1));
        const perspective = level1 && perspectives.get(Number(level1.id_historical_perspective));
        if (!perspective) {
            return [];
        }
        return [{
            idSection: section.id,
            sectionName: section.name,
            idHistoricalPerspective: perspective.id,
            historicalPerspectiveName: perspective.name,
            idCategoryLevel1: level1.id,
            categoryLevel1Name: level1.name,
            idCategoryLevel2: level2.id,
            categoryLevel2Name: level2.name,
            idCategoryLevel3: level3.id,
            categoryLevel3Name: level3.name,
        }];
    });
}

// dados que o script da tela usa nas buscas, só com os campos necessários
function buildPageData(dependencies, extra) {
    const typeNames = new Map(dependencies.attributeTypes.map((type) => [Number(type.id), type.name]));
    return {
        classifications: buildClassificationOptions(dependencies),
        attributes: dependencies.attributes
            .filter((item) => typeNames.has(Number(item.id_attribute_type)))
            .map((item) => ({
                idAttribute: item.id,
                attributeName: item.name,
                idAttributeType: item.id_attribute_type,
                attributeTypeName: typeNames.get(Number(item.id_attribute_type)),
            })),
        studyItems: dependencies.studyItems.map((item) => ({ id: item.id, name: item.name, idSection: item.id_section })),
        books: dependencies.books.map((book) => ({ id: book.id, name: book.name, abbreviation: book.abbreviation || null })),
        studyItemId: null,
        currentClassification: null,
        preselectedSectionId: null,
        ...extra,
    };
}

function formatChronologyDate(day, month, year, reference, dateFormat) {
    if (dateFormat === "Somente Ano") {
        return [year, reference].filter(Boolean).join(" ");
    }
    if (dateFormat === "Somente Mês e Ano") {
        return [month, year, reference].filter(Boolean).join(" ");
    }
    return [day, month, year, reference].filter(Boolean).join(" ");
}

// acrescenta as datas já formatadas (início e, para período, fim) a cada registro de cronologia
function withChronologyLabels(chronologyItems) {
    return chronologyItems.map((item) => {
        const startLabel = formatChronologyDate(
            item.startDay,
            item.startMonth,
            item.startYear,
            item.startReference,
            item.dateFormat
        );

        const endLabel = item.registerType === "Período"
            ? formatChronologyDate(
                item.endDay,
                item.endMonth,
                item.endYear,
                item.endReference,
                item.dateFormat
            )
            : null;

        return {
            ...item,
            startLabel,
            endLabel,
        };
    });
}

async function loadFormDependencies() {
    const [historicalPerspectives] = await StudyItem.filterSelectHistoricalPerspectives();
    const [categoryLevel1List] = await StudyItem.filterSelectCategoryLevel1();
    const [categoryLevel2List] = await StudyItem.filterSelectCategoryLevel2();
    const [categoryLevel3List] = await StudyItem.filterSelectCategoryLevel3();
    const [sectionList] = await StudyItem.filterSelectSection();
    const [continents] = await StudyItem.filterSelectContinents();
    const [countries] = await StudyItem.filterSelectCountries();
    const [regions] = await StudyItem.filterSelectRegions();
    const [states] = await StudyItem.filterSelectStates();
    const [cities] = await StudyItem.filterSelectCities();
    const [timelines] = await StudyItem.filterSelectTimelines();
    const [books] = await StudyItem.filterSelectBooks();
    const [studyItems] = await StudyItem.filterSelectStudyItems();
    const [attributeTypes] = await StudyItem.filterSelectAttributeTypes();
    const [attributes] = await StudyItem.filterSelectAttributes();

    return {
        historicalPerspectives,
        categoryLevel1List,
        categoryLevel2List,
        categoryLevel3List,
        sectionList,
        continents,
        countries,
        regions,
        states,
        cities,
        timelines,
        books,
        studyItems,
        attributeTypes,
        attributes,
    };
}

const LIST_NOTICES = Object.assign(Object.create(null), {
    salvo: { type: "success", text: "Item de estudo salvo." },
    excluido: { type: "success", text: "Item de estudo excluído." },
    "erro-exclusao": { type: "danger", text: "O item de estudo não foi excluído por um erro no servidor. Tente novamente." },
});

// listas de localização do filtro: cada nível só tem opções depois que o anterior é escolhido.
// Um valor que não pertence ao nível anterior sai do filtro, junto com os níveis abaixo dele.
async function loadLocationFilters(list) {
    const loaders = {
        continente: () => StudyItem.filterSelectContinents(),
        pais: (id) => StudyItem.getCountriesByContinent(id),
        regiao: (id) => StudyItem.getRegionsByCountry(id),
        estado: (id) => StudyItem.getStatesByRegion(id),
        cidade: (id) => StudyItem.getCitiesByState(id),
    };
    const locations = [];
    let parent = null;
    for (const key of studyItemList.LOCATION_KEYS) {
        const canLoad = key === "continente" || parent;
        const [options] = canLoad ? await loaders[key](parent && parent.id) : [[]];
        const selected = options.find((item) => String(item.id) === list[key]) || null;
        if (!selected) {
            delete list[key];
        }
        locations.push({ key, label: studyItemList.LOCATION_LABELS[key], options, selected });
        parent = selected;
    }
    return locations;
}

// filtros da tabela e da hierarquia: um campo por nível; a tela limita as opções de cada nível pela escolha do anterior.
// Um valor que não existe mais entre as opções sai do filtro.
async function loadFilterGroups(list) {
    const level = async (key, label, allLabel, request, parentColumn) => {
        const [rows] = await request;
        const options = rows.map((item) => ({ id: item.id, name: item.name, parentId: parentColumn ? item[parentColumn] : null }));
        if (!options.some((option) => String(option.id) === list[key])) {
            delete list[key];
        }
        return { key, label, allLabel, options };
    };
    return [
        [
            await level("perspectiva", "Perspectiva histórica", "*TODAS*", StudyItem.filterSelectHistoricalPerspectives()),
            await level("nivel1", "Categoria Nível 1", "*TODOS*", StudyItem.filterSelectCategoryLevel1(), "id_historical_perspective"),
            await level("nivel2", "Categoria Nível 2", "*TODOS*", StudyItem.filterSelectCategoryLevel2(), "id_category_level_1"),
            await level("nivel3", "Categoria Nível 3", "*TODOS*", StudyItem.filterSelectCategoryLevel3(), "id_category_level_2"),
            await level("secao", "Seção", "*TODAS*", StudyItem.filterSelectSection(), "id_category_level_3"),
        ],
        [
            await level("continente", "Continente", "*TODOS*", StudyItem.filterSelectContinents()),
            await level("pais", "País", "*TODOS*", StudyItem.filterSelectCountries(), "id_continent"),
            await level("regiao", "Região", "*TODAS*", StudyItem.filterSelectRegions(), "id_country"),
            await level("estado", "Estado", "*TODOS*", StudyItem.filterSelectStates(), "id_region"),
            await level("cidade", "Cidade", "*TODAS*", StudyItem.filterSelectCities(), "id_state"),
        ],
    ];
}

// itens da página pedida e os dados da paginação; página além do fim vira a última
async function loadListPage(list, itemsPerPage, options) {
    const total = await StudyItem.countStudyItems(list, options);
    const totalPages = Math.max(1, Math.ceil(total / itemsPerPage));
    const page = Math.min(Number(list.pagina || 1), totalPages);
    const offset = (page - 1) * itemsPerPage;
    const [items] = await StudyItem.selectStudyItems(list, itemsPerPage, offset, options);
    return { items, total, page, totalPages, firstItem: offset + 1, pages: studyItemList.pageNumbers(page, totalPages) };
}

// tabela e hierarquia: mesmo filtro em pop-up, mudando só a apresentação e a ordem dos itens
async function renderFilteredView(req, res, view, template, options) {
    const list = studyItemList.parseListQuery(req.query, view);
    const filterGroups = await loadFilterGroups(list);

    return res.render(template, {
        ...await loadListPage(list, studyItemList.TABLE_ITEMS_PER_PAGE, options),
        list,
        view,
        viewPath: studyItemList.VIEW_PATHS[view],
        filterGroups,
        activeFilters: Object.keys(list).filter((key) => !["ordem", "sentido", "pagina"].includes(key)).length,
        statusLabels: studyItemList.STATUS_LABELS,
        languageLabels: studyItemList.LANGUAGE_LABELS,
        listUrl: (changes) => studyItemList.listUrl(list, changes, view),
        clearUrl: studyItemList.listUrl({ ordem: list.ordem, sentido: list.sentido }, {}, view),
        listQuery: studyItemList.returnText(list, view),
        notice: LIST_NOTICES[req.query.aviso] || null,
    });
}

module.exports = {
    async loadShowPage(req, res) {
        const list = studyItemList.parseListQuery(req.query);

        const [historicalPerspectives] = await StudyItem.filterSelectHistoricalPerspectives();
        const [categoryLevel1List] = await StudyItem.filterSelectCategoryLevel1();
        const [categoryLevel2List] = await StudyItem.filterSelectCategoryLevel2();
        const [categoryLevel3List] = await StudyItem.filterSelectCategoryLevel3();
        const [sectionList] = await StudyItem.filterSelectSection();
        const classificationOptions = studyItemList.buildClassificationFilterOptions(buildClassificationOptions({
            historicalPerspectives, categoryLevel1List, categoryLevel2List, categoryLevel3List, sectionList,
        }));

        const locations = await loadLocationFilters(list);

        return res.render("../views/cms/cms-StudyItem-Q", {
            ...await loadListPage(list, studyItemList.ITEMS_PER_PAGE),
            list,
            classificationOptions,
            locations,
            chips: studyItemList.buildFilterChips(list, classificationOptions, locations),
            view: "lista",
            statusLabels: studyItemList.STATUS_LABELS,
            languageLabels: studyItemList.LANGUAGE_LABELS,
            listUrl: (changes) => studyItemList.listUrl(list, changes),
            listQuery: studyItemList.returnText(list, "lista"),
            notice: LIST_NOTICES[req.query.aviso] || null,
        });
    },

    // consulta em tabela tradicional, com todas as colunas
    loadTablePage(req, res) {
        return renderFilteredView(req, res, "tabela", "../views/cms/cms-StudyItem-T", { partialCode: true });
    },

    // consulta agrupada pela classificação, com os títulos dos grupos fixos ao rolar
    loadHierarchyPage(req, res) {
        return renderFilteredView(req, res, "hierarquia", "../views/cms/cms-StudyItem-H", { partialCode: true, byClassification: true });
    },

    async loadInsertPage(req, res) {
        const dependencies = await loadFormDependencies();
        const nextStudyItemCode = await StudyItem.getNextStudyItemCode();

        return res.render("../views/cms/cms-StudyItem-C", {
            ...dependencies,
            nextStudyItemCode,
            // "Salvar e Novo" volta com a seção do item anterior já escolhida
            pageData: buildPageData(dependencies, {
                preselectedSectionId: /^\d+$/.test(req.query.secao) ? Number(req.query.secao) : null,
            }),
            formMode: "create",
            formAction: "/cms-StudyItem-C",
            saveError: readSaveError(req.query),
            listQuery: studyItemList.returnQuery(req.query.retorno),
            cancelUrl: studyItemList.returnUrl(req.query.retorno),
            studyItem: null,
            initialAttributeItems: [],
            initialChronologyItems: [],
            initialAssociationItems: [],
            initialHierarchyItems: [],
            initialBibleMarkupItems: [],
        });
    },

    async loadUpdatePage(req, res) {
        const studyItemId = req.params.id;
        const dependencies = await loadFormDependencies();
        const [studyItemSelect] = await StudyItem.selectStudyItemById(studyItemId);
        const studyItem = studyItemSelect[0];

        if (!studyItem) {
            return res.redirect("/cms-StudyItem-Q");
        }

        const [initialAttributeItems] = await StudyItem.selectStudyItemAttributeItems(studyItemId);
        const [chronologyItemsRaw] = await StudyItem.selectStudyItemChronologyItems(studyItemId);
        const [initialAssociationItems] = await StudyItem.selectStudyItemAssociationItems(studyItemId);
        const [initialHierarchyItems] = await StudyItem.selectStudyItemHierarchyItems(studyItemId);
        const [initialBibleMarkupItems] = await StudyItem.selectStudyItemBibleMarkupItems(studyItemId);

        const initialChronologyItems = withChronologyLabels(chronologyItemsRaw);

        const [studyItemDetail] = await StudyItem.selectStudyItemDetailById(studyItemId);
        const detail = studyItemDetail[0] || {};
        const currentClassification = {
            idSection: studyItem.id_section,
            sectionName: detail.section,
            idHistoricalPerspective: studyItem.id_historical_perspective,
            historicalPerspectiveName: detail.historical_perspective,
            idCategoryLevel1: studyItem.id_category_level_1,
            categoryLevel1Name: detail.category_level_1,
            idCategoryLevel2: studyItem.id_category_level_2,
            categoryLevel2Name: detail.category_level_2,
            idCategoryLevel3: studyItem.id_category_level_3,
            categoryLevel3Name: detail.category_level_3,
        };

        return res.render("../views/cms/cms-StudyItem-C", {
            ...dependencies,
            nextStudyItemCode: studyItem.id,
            pageData: buildPageData(dependencies, { studyItemId: studyItem.id, currentClassification }),
            formMode: "update",
            formAction: `/cms-StudyItem-U/${studyItemId}`,
            saveError: readSaveError(req.query),
            listQuery: studyItemList.returnQuery(req.query.retorno),
            cancelUrl: studyItemList.returnUrl(req.query.retorno),
            studyItem,
            initialAttributeItems,
            initialChronologyItems,
            initialAssociationItems,
            initialHierarchyItems,
            initialBibleMarkupItems,
        });
    },

    // pop-up de visualização (somente leitura): devolve só o conteúdo do modal
    async loadViewPage(req, res) {
        try {
            const studyItemId = req.params.id;
            const [studyItemSelect] = await StudyItem.selectStudyItemDetailById(studyItemId);
            const studyItem = studyItemSelect[0];

            if (!studyItem) {
                return res.status(404).render("../views/cms/cms-StudyItem-V", { studyItem: null });
            }

            const [attributeItems] = await StudyItem.selectStudyItemAttributeItems(studyItemId);
            const [chronologyItemsRaw] = await StudyItem.selectStudyItemChronologyItems(studyItemId);
            const [associationItems] = await StudyItem.selectStudyItemAssociationItems(studyItemId);
            const [hierarchyItems] = await StudyItem.selectStudyItemHierarchyItems(studyItemId);
            const [bibleMarkupItems] = await StudyItem.selectStudyItemBibleMarkupItems(studyItemId);

            return res.render("../views/cms/cms-StudyItem-V", {
                studyItem,
                attributeItems,
                chronologyItems: withChronologyLabels(chronologyItemsRaw),
                associationItems,
                hierarchyItems,
                bibleMarkupItems,
            });
        } catch (error) {
            console.error("StudyItem.view:", error.code || "", error.message);
            return res.status(500).send("Erro ao carregar o item de estudo.");
        }
    },

    async historicalPerspectiveListener(req, res) {
        const { historicalPerspectiveId } = req.body;
        const [categoryLevel1List] = await StudyItem.getCategoryLevel1ByHistoricalPerspective(historicalPerspectiveId);
        return res.json(categoryLevel1List);
    },

    async level1Listener(req, res) {
        const { categoryLevel1Id } = req.body;
        const [categoryLevel2List] = await StudyItem.getCategoryLevel2ByLevel1(categoryLevel1Id);
        return res.json(categoryLevel2List);
    },

    async level2Listener(req, res) {
        const { categoryLevel2Id } = req.body;
        const [categoryLevel3List] = await StudyItem.getCategoryLevel3ByLevel2(categoryLevel2Id);
        return res.json(categoryLevel3List);
    },

    async level3Listener(req, res) {
        const { categoryLevel3Id } = req.body;
        const [sectionList] = await StudyItem.getSectionByLevel3(categoryLevel3Id);
        return res.json(sectionList);
    },

    async continentListener(req, res) {
        const { continentId } = req.body;
        const [countries] = await StudyItem.getCountriesByContinent(continentId);
        return res.json(countries);
    },

    async countryListener(req, res) {
        const { countryId } = req.body;
        const [regions] = await StudyItem.getRegionsByCountry(countryId);
        return res.json(regions);
    },

    async regionListener(req, res) {
        const { regionId } = req.body;
        const [states] = await StudyItem.getStatesByRegion(regionId);
        return res.json(states);
    },

    async stateListener(req, res) {
        const { stateId } = req.body;
        const [cities] = await StudyItem.getCitiesByState(stateId);
        return res.json(cities);
    },

    async attributeTypeListener(req, res) {
        const { attributeTypeId } = req.body;
        const [attributes] = await StudyItem.getAttributesByType(attributeTypeId);
        return res.json(attributes);
    },

    async associationSectionListener(req, res) {
        const { sectionId } = req.body;
        const [studyItems] = await StudyItem.getStudyItemsBySection(sectionId);
        return res.json(studyItems);
    },

    async uploadAttributeImage(req, res) {
        if (!req.file) {
            return res.status(400).json({ message: "Arquivo não enviado." });
        }

        return res.json({
            imagePath: "/uploads/study-item-attributes/" + req.file.filename,
        });
    },

    async insertStudyItemPage(req, res) {
        try {
            const optionalId = (value) => (value === undefined || value === null || value === "" ? null : value);
            const attributeItems = parseCollectionJson(req.body.attributeItemsJson);
            const chronologyItems = parseCollectionJson(req.body.chronologyItemsJson);
            const associationItems = parseCollectionJson(req.body.associationItemsJson);
            const hierarchyItems = parseCollectionJson(req.body.hierarchyItemsJson);
            const bibleMarkupItems = parseCollectionJson(req.body.bibleMarkupItemsJson);

            await StudyItem.insertStudyItem({
                status: req.body.studyItemStatus,
                language: req.body.studyItemLanguage,
                name: req.body.studyItemName,
                idHistoricalPerspective: req.body.id_HistoricalPerspective,
                idCategoryLevel1: req.body.id_CategoryLevel1,
                idCategoryLevel2: req.body.id_CategoryLevel2,
                idCategoryLevel3: req.body.id_CategoryLevel3,
                idSection: req.body.id_Section,
                idContinent: optionalId(req.body.id_Continent),
                idCountry: optionalId(req.body.id_Country),
                idRegion: optionalId(req.body.id_Region),
                idState: optionalId(req.body.id_State),
                idCity: optionalId(req.body.id_City),
                district: req.body.district ? req.body.district.trim() : null,
                attributeItems,
                chronologyItems,
                associationItems,
                hierarchyItems,
                bibleMarkupItems,
            });

            return respondSaved(req, res);
        } catch (error) {
            console.error("StudyItem.insert:", error.code || "", error.message);
            return respondSaveError(req, res, error, "/cms-StudyItem-C");
        }
    },

    async updateStudyItemPage(req, res) {
        const studyItemId = req.params.id;
        try {
            const optionalId = (value) => (value === undefined || value === null || value === "" ? null : value);
            const attributeItems = parseCollectionJson(req.body.attributeItemsJson);
            const chronologyItems = parseCollectionJson(req.body.chronologyItemsJson);
            const associationItems = parseCollectionJson(req.body.associationItemsJson);
            const hierarchyItems = parseCollectionJson(req.body.hierarchyItemsJson);
            const bibleMarkupItems = parseCollectionJson(req.body.bibleMarkupItemsJson);

            await StudyItem.updateStudyItem(studyItemId, {
                status: req.body.studyItemStatus,
                language: req.body.studyItemLanguage,
                name: req.body.studyItemName,
                idHistoricalPerspective: req.body.id_HistoricalPerspective,
                idCategoryLevel1: req.body.id_CategoryLevel1,
                idCategoryLevel2: req.body.id_CategoryLevel2,
                idCategoryLevel3: req.body.id_CategoryLevel3,
                idSection: req.body.id_Section,
                idContinent: optionalId(req.body.id_Continent),
                idCountry: optionalId(req.body.id_Country),
                idRegion: optionalId(req.body.id_Region),
                idState: optionalId(req.body.id_State),
                idCity: optionalId(req.body.id_City),
                district: req.body.district ? req.body.district.trim() : null,
                attributeItems,
                chronologyItems,
                associationItems,
                hierarchyItems,
                bibleMarkupItems,
            });

            return respondSaved(req, res);
        } catch (error) {
            console.error("StudyItem.update:", error.code || "", error.message);
            return respondSaveError(req, res, error, `/cms-StudyItem-C/${studyItemId}`);
        }
    },

    async deleteStudyItemPage(req, res) {
        const studyItemId = req.params.id;
        try {
            await StudyItem.deleteStudyItem(studyItemId);
        } catch (error) {
            console.error("StudyItem.delete:", error.code || "", error.message);
            return res.redirect(studyItemList.returnUrl(req.body.retorno, "erro-exclusao"));
        }
        return res.redirect(studyItemList.returnUrl(req.body.retorno, "excluido"));
    },
};

// Tela de cadastro e edição de item de estudo.
// As funções CheckRegisterType e DataFormat (modal de cronologia) ficam em cms-StudyItem-C.js.
document.addEventListener("DOMContentLoaded", function () {
    const byId = (id) => document.getElementById(id);
    const pageData = JSON.parse(byId("pageData").textContent);
    const form = byId("form-study-item");
    const nameInput = byId("studyItemName");

    const RECENT_KEY = "theome.studyItem.recentSections";
    const RECENT_LIMIT = 5;

    function toggle(element, visible) {
        element.classList.toggle("d-none", !visible);
    }

    function classificationPath(item) {
        return [item.historicalPerspectiveName, item.categoryLevel1Name, item.categoryLevel2Name, item.categoryLevel3Name]
            .filter(Boolean)
            .join(" › ");
    }

    //---------------------------------------------------
    //                  CLASSIFICAÇÃO
    //---------------------------------------------------

    const classifications = pageData.classifications.map((item) => ({ ...item, path: classificationPath(item) }));
    const classificationBySection = new Map(classifications.map((item) => [String(item.idSection), item]));
    const parentFields = {
        id_HistoricalPerspective: "idHistoricalPerspective",
        id_CategoryLevel1: "idCategoryLevel1",
        id_CategoryLevel2: "idCategoryLevel2",
        id_CategoryLevel3: "idCategoryLevel3",
    };

    // item em edição cuja seção foi inativada: mantém a classificação gravada como opção
    const current = pageData.currentClassification;
    const currentInTree = current && classificationBySection.get(String(current.idSection));
    if (current && !currentInTree) {
        const option = { ...current, path: classificationPath(current) };
        classifications.push(option);
        classificationBySection.set(String(option.idSection), option);
    }

    const sectionSelect = createSearch("#id_Section", {
        options: classifications,
        valueField: "idSection",
        labelField: "sectionName",
        searchField: ["sectionName", "path"],
        sortField: [{ field: "$score" }, { field: "path" }, { field: "sectionName" }],
        render: {
            option: (item, escape) => renderWithPath(item.sectionName, item.path, escape),
            item: (item, escape) => renderWithPath(item.sectionName, item.path, escape),
        },
        onChange: fillParentFields,
    });

    function fillParentFields(sectionId) {
        const item = classificationBySection.get(String(sectionId));
        Object.keys(parentFields).forEach((id) => {
            byId(id).value = item ? item[parentFields[id]] : "";
        });
        if (item) {
            sectionSelect.wrapper.classList.remove("is-invalid");
        }
    }

    if (current) {
        sectionSelect.setValue(String(current.idSection), true);
        fillParentFields(current.idSection);

        const mismatch = currentInTree
            && Object.values(parentFields).some((field) => Number(currentInTree[field]) !== Number(current[field]));
        if (mismatch) {
            const notice = byId("classificationNotice");
            notice.textContent = "A classificação gravada não combinava com a seção e foi ajustada. Antes: "
                + `${classificationPath(current)}. Confira antes de salvar.`;
            toggle(notice, true);
        }
    } else if (classificationBySection.has(String(pageData.preselectedSectionId))) {
        sectionSelect.setValue(String(pageData.preselectedSectionId));
    }

    function readRecentSections() {
        try {
            const stored = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
            return Array.isArray(stored) ? stored.map(String) : [];
        } catch (error) {
            return [];
        }
    }

    function rememberSection(sectionId) {
        try {
            const recent = [String(sectionId), ...readRecentSections().filter((id) => id !== String(sectionId))];
            localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, RECENT_LIMIT)));
        } catch (error) {
            // navegador sem armazenamento local: apenas não mostra os recentes
        }
    }

    const recentItems = readRecentSections().map((id) => classificationBySection.get(id)).filter(Boolean);
    recentItems.forEach((item) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "recent-chip";
        chip.textContent = item.sectionName;
        chip.title = item.path;
        chip.addEventListener("click", () => sectionSelect.setValue(String(item.idSection)));
        byId("recentClassifications").appendChild(chip);
    });
    toggle(byId("recentClassifications"), recentItems.length > 0);

    //---------------------------------------------------
    //      COLEÇÕES (tabela + modal de inclusão/edição)
    //---------------------------------------------------
    // read() devolve o registro montado a partir do modal ou { error, field }
    // fill(item) preenche o modal para edição; reset() limpa o modal

    function createCollection(config) {
        const input = byId(config.input);
        const tableBody = byId(config.body);
        const counter = byId(config.counter);
        const modal = byId(config.modal);
        const insertButton = byId(config.insertButton);
        const modalTitle = modal.querySelector(".modal-title");
        const insertTitle = modalTitle.textContent;
        const $modal = window.jQuery(modal);

        const errorBox = document.createElement("div");
        errorBox.className = "alert alert-danger d-none";
        errorBox.setAttribute("role", "alert");
        modal.querySelector(".modal-body").prepend(errorBox);

        let items = [];
        let editingIndex = null;
        try {
            const parsed = JSON.parse(input.value || "[]");
            items = Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            items = [];
        }

        function showError(message) {
            errorBox.textContent = message || "";
            toggle(errorBox, Boolean(message));
        }

        function resetModal() {
            editingIndex = null;
            modal.querySelector("form").reset();
            config.reset();
            showError(null);
            modalTitle.textContent = insertTitle;
            insertButton.textContent = "Inserir";
            if (config.insertAndNewButton) {
                toggle(byId(config.insertAndNewButton), true);
            }
        }

        function iconButton(icon, label, onClick) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "icon-button";
            button.title = label;
            button.setAttribute("aria-label", label);
            button.innerHTML = `<i class="fas ${icon}"></i>`;
            button.addEventListener("click", onClick);
            return button;
        }

        function render() {
            input.value = JSON.stringify(items);
            counter.textContent = items.length;
            toggle(counter, items.length > 0);

            tableBody.innerHTML = "";
            items.forEach((item, index) => {
                const row = tableBody.insertRow();
                [String(index + 1).padStart(3, "0"), ...config.columns(item)].forEach((text) => {
                    row.insertCell().textContent = text === null || text === undefined ? "" : text;
                });

                const options = row.insertCell();
                options.className = "item-option";
                options.appendChild(iconButton("fa-pen", "Editar", () => openForEdit(index)));
                options.appendChild(iconButton("fa-trash-alt", "Excluir", () => {
                    items.splice(index, 1);
                    render();
                }));
            });

            if (items.length === 0) {
                const cell = tableBody.insertRow().insertCell();
                cell.colSpan = tableBody.closest("table").querySelectorAll("th").length;
                cell.className = "text-muted text-center";
                cell.textContent = "Nenhum registro.";
            }
        }

        function openForEdit(index) {
            resetModal();
            editingIndex = index;
            config.fill(items[index]);
            modalTitle.textContent = insertTitle.replace("Inserir", "Editar");
            insertButton.textContent = "Salvar alteração";
            if (config.insertAndNewButton) {
                toggle(byId(config.insertAndNewButton), false);
            }
            $modal.modal("show");
        }

        function insert(keepOpen) {
            const item = config.read();
            if (item.error) {
                showError(item.error);
                if (item.field) {
                    item.field.focus();
                }
                return;
            }

            if (editingIndex !== null) {
                items[editingIndex] = item;
            } else {
                items.push(item);
            }
            render();

            if (keepOpen) {
                resetModal();
                config.focus();
            } else {
                $modal.modal("hide");
            }
        }

        insertButton.addEventListener("click", () => insert(false));
        if (config.insertAndNewButton) {
            byId(config.insertAndNewButton).addEventListener("click", () => insert(true));
        }

        // Enter dentro do modal não pode recarregar a página
        modal.querySelector("form").addEventListener("submit", (event) => {
            event.preventDefault();
            insert(false);
        });

        // fechar por qualquer caminho encerra a edição; sem isso, o próximo "Adicionar"
        // substituiria o registro que estava sendo editado
        $modal.on("hidden.bs.modal", resetModal);
        $modal.on("shown.bs.modal", () => config.focus());

        render();
    }

    //---------------------------------------------------
    //                    ATRIBUTOS
    //---------------------------------------------------

    const attributeSelect = createSearch("#modalAttribute", {
        options: pageData.attributes,
        optgroups: [...new Map(pageData.attributes.map((item) => [
            String(item.idAttributeType),
            { id: item.idAttributeType, name: item.attributeTypeName },
        ])).values()],
        valueField: "idAttribute",
        labelField: "attributeName",
        searchField: ["attributeName", "attributeTypeName"],
        optgroupField: "idAttributeType",
        optgroupValueField: "id",
        optgroupLabelField: "name",
        lockOptgroupOrder: true,
        render: {
            item: (item, escape) => `<div>${escape(item.attributeName || "")} <small class="option-path">${escape(item.attributeTypeName || "")}</small></div>`,
        },
    });

    const imageFile = byId("modalAttributeImageFile");
    const imageStatus = byId("modalAttributeImageStatus");
    const imagePreview = byId("modalAttributeImagePreview");
    let imagePath = null;
    let uploadToken = 0; // identifica o envio atual; respostas de envios abandonados são ignoradas
    let isUploading = false;

    function setImage(path, message) {
        imagePath = path || null;
        imageStatus.textContent = message || "";
        toggle(imagePreview, Boolean(imagePath));
        if (imagePath) {
            imagePreview.src = imagePath;
        } else {
            imagePreview.removeAttribute("src");
        }
    }

    function cancelUpload() {
        uploadToken += 1;
        isUploading = false;
        imageFile.value = "";
        setImage(null);
    }

    function mediaLayouts(key) {
        return Array.from(document.querySelectorAll(`input[name="${key}Layout"]`));
    }

    function selectedLayout(key) {
        const selected = mediaLayouts(key).find((radio) => radio.checked);
        return selected ? selected.value : null;
    }

    function toggleMedia(key, open) {
        toggle(document.querySelector(`[data-media-panel="${key}"]`), open);
        toggle(document.querySelector(`[data-media-open="${key}"]`), !open);
    }

    function removeMedia(key) {
        mediaLayouts(key).forEach((radio) => { radio.checked = false; });
        if (key === "figure") {
            cancelUpload();
        } else {
            byId("modalAttributeVideo").value = "";
        }
        toggleMedia(key, false);
    }

    document.querySelectorAll("[data-media-open]").forEach((button) => {
        button.addEventListener("click", () => {
            const key = button.dataset.mediaOpen;
            toggleMedia(key, true);
            mediaLayouts(key)[0].checked = true;
            (key === "figure" ? imageFile : byId("modalAttributeVideo")).focus();
        });
    });
    document.querySelectorAll("[data-media-remove]").forEach((button) => {
        button.addEventListener("click", () => removeMedia(button.dataset.mediaRemove));
    });

    imageFile.addEventListener("change", async function () {
        const file = imageFile.files[0];
        uploadToken += 1;
        const token = uploadToken;
        isUploading = false;
        if (!file) {
            setImage(null);
            return;
        }

        isUploading = true;
        setImage(null, "Enviando imagem...");
        const body = new FormData();
        body.append("attributeImage", file);

        let path = null;
        try {
            const response = await fetch("/cms-StudyItem-Upload-Attribute-Image", { method: "POST", body });
            path = response.ok ? (await response.json()).imagePath : null;
        } catch (error) {
            path = null;
        }
        if (token !== uploadToken) {
            return;
        }
        isUploading = false;
        if (!path) {
            imageFile.value = "";
        }
        setImage(path, path ? "Imagem enviada." : "Não foi possível enviar a imagem. Escolha o arquivo novamente.");
    });

    createCollection({
        input: "attributeItemsJson",
        body: "studyItemAttributesTableBody",
        counter: "attributeCount",
        modal: "AttributesModal",
        insertButton: "btnInsertAttribute",
        insertAndNewButton: "btnInsertAttributeAndNew",
        columns: (item) => [
            item.attributeTypeName,
            item.attributeName,
            item.description,
            [item.image && "Figura", item.videoUrl && "Vídeo"].filter(Boolean).join(", "),
        ],
        focus: () => attributeSelect.focus(),
        reset() {
            attributeSelect.clear(true);
            removeMedia("figure");
            removeMedia("video");
        },
        fill(item) {
            if (!attributeSelect.options[item.idAttribute]) {
                // atributo inativado depois de usado: continua disponível só para este registro
                attributeSelect.addOptionGroup(item.idAttributeType, { id: item.idAttributeType, name: item.attributeTypeName });
                attributeSelect.addOption({
                    idAttribute: item.idAttribute,
                    attributeName: item.attributeName,
                    idAttributeType: item.idAttributeType,
                    attributeTypeName: item.attributeTypeName,
                });
            }
            attributeSelect.setValue(String(item.idAttribute), true);
            byId("modalAttributeDescription").value = item.description || "";

            if (item.image) {
                setImage(item.image, "Imagem atual. Escolha outro arquivo para substituir.");
                toggleMedia("figure", true);
            }
            if (item.videoUrl) {
                byId("modalAttributeVideo").value = item.videoUrl;
                toggleMedia("video", true);
            }
            mediaLayouts("figure").forEach((radio) => { radio.checked = radio.value === item.figureLayout; });
            mediaLayouts("video").forEach((radio) => { radio.checked = radio.value === item.videoLayout; });
        },
        read() {
            const attribute = attributeSelect.options[attributeSelect.getValue()];
            if (!attribute) {
                return { error: "Escolha o atributo.", field: attributeSelect };
            }
            if (isUploading) {
                return { error: "Aguarde o fim do envio da imagem." };
            }
            const videoUrl = byId("modalAttributeVideo").value.trim() || null;
            return {
                idAttributeType: attribute.idAttributeType,
                attributeTypeName: attribute.attributeTypeName,
                idAttribute: attribute.idAttribute,
                attributeName: attribute.attributeName,
                description: byId("modalAttributeDescription").value || null,
                image: imagePath,
                figureLayout: imagePath ? selectedLayout("figure") : null,
                videoUrl,
                videoLayout: videoUrl ? selectedLayout("video") : null,
            };
        },
    });

    //---------------------------------------------------
    //              LOCALIZAÇÃO GEOGRÁFICA
    //---------------------------------------------------

    const locationSelects = ["id_Continent", "id_Country", "id_Region", "id_State", "id_City"].map(byId);
    const locationSteps = [
        { url: "/cms-StudyItem-X-Continent", param: "continentId" },
        { url: "/cms-StudyItem-X-Country", param: "countryId" },
        { url: "/cms-StudyItem-X-Region", param: "regionId" },
        { url: "/cms-StudyItem-X-State", param: "stateId" },
    ];

    function updateLocationCount() {
        const filled = [...locationSelects, byId("district")].filter((field) => field.value).length;
        byId("locationCount").textContent = filled;
        toggle(byId("locationCount"), filled > 0);
    }

    locationSteps.forEach((step, index) => {
        const select = locationSelects[index];
        select.addEventListener("change", async function () {
            const value = select.value;
            try {
                const response = await fetch(step.url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ [step.param]: value }),
                });
                const options = await response.json();
                if (select.value !== value) {
                    return; // a pessoa já escolheu outra opção
                }
                locationSelects.slice(index + 1).forEach((next) => { next.replaceChildren(new Option("", "")); });
                options.forEach((item) => locationSelects[index + 1].add(new Option(item.name, item.id)));
            } catch (error) {
                console.error("Erro ao carregar a localização:", error);
            }
            updateLocationCount();
        });
    });
    locationSelects[4].addEventListener("change", updateLocationCount);
    byId("district").addEventListener("input", updateLocationCount);
    updateLocationCount();

    //---------------------------------------------------
    //                    CRONOLOGIA
    //---------------------------------------------------

    const chronologyFields = {
        startDay: "chronologyStartDay",
        startMonth: "chronologyStartMonth",
        startYear: "chronologyStartYear",
        startReference: "chronologyStartReference",
        endDay: "chronologyEndDay",
        endMonth: "chronologyEndMonth",
        endYear: "chronologyEndYear",
        endReference: "chronologyEndReference",
    };

    function formatChronologyDate(day, month, year, reference, dateFormat) {
        if (dateFormat === "Somente Ano") {
            return [year, reference].filter(Boolean).join(" ");
        }
        if (dateFormat === "Somente Mês e Ano") {
            return [month, year, reference].filter(Boolean).join(" ");
        }
        return [day, month, year, reference].filter(Boolean).join(" ");
    }

    function refreshChronologyFields() {
        CheckRegisterType();
        DataFormat();
    }

    createCollection({
        input: "chronologyItemsJson",
        body: "studyItemChronologyTableBody",
        counter: "chronologyCount",
        modal: "ChronologyModal",
        insertButton: "btnInsertChronology",
        columns: (item) => [item.timelineName, item.registerType, item.barColor, item.startLabel, item.endLabel || "-"],
        focus: () => byId("chronologyTimeline").focus(),
        reset: refreshChronologyFields,
        fill(item) {
            byId("chronologyTimeline").value = item.idTimeline || "";
            byId("RegisterType").value = item.registerType || "";
            byId("chronologyBarColor").value = item.barColor || "";
            Object.keys(chronologyFields).forEach((key) => { byId(chronologyFields[key]).value = item[key] || ""; });
            document.querySelectorAll('input[name="chronologyDateFormat"]').forEach((radio) => {
                if (radio.value === item.dateFormat) {
                    radio.checked = true;
                }
            });
            refreshChronologyFields();
        },
        read() {
            const timeline = byId("chronologyTimeline");
            const registerType = byId("RegisterType");
            if (!timeline.value) {
                return { error: "Escolha a linha temporal.", field: timeline };
            }
            if (!registerType.value) {
                return { error: "Escolha o tipo de registro.", field: registerType };
            }

            const isPeriod = registerType.value === "Período";
            const dateFormat = document.querySelector('input[name="chronologyDateFormat"]:checked').value;
            const values = {};
            Object.keys(chronologyFields).forEach((key) => {
                values[key] = key.startsWith("end") && !isPeriod ? null : byId(chronologyFields[key]).value || null;
            });
            return {
                idTimeline: timeline.value,
                timelineName: timeline.options[timeline.selectedIndex].textContent,
                registerType: registerType.value,
                barColor: byId("chronologyBarColor").value || null,
                dateFormat,
                ...values,
                startLabel: formatChronologyDate(values.startDay, values.startMonth, values.startYear, values.startReference, dateFormat),
                endLabel: isPeriod
                    ? formatChronologyDate(values.endDay, values.endMonth, values.endYear, values.endReference, dateFormat)
                    : null,
            };
        },
    });

    //---------------------------------------------------
    //                    HIERARQUIA
    //---------------------------------------------------

    const hierarchyFields = [
        { select: "hierarchySuperiorItem", id: "idSuperiorStudyItem", name: "superiorStudyItemName" },
        { select: "hierarchyInferiorItem", id: "idInferiorStudyItem", name: "inferiorStudyItemName" },
        { select: "hierarchyPreviousItem", id: "idPreviousStudyItem", name: "previousStudyItemName" },
        { select: "hierarchyNextItem", id: "idNextStudyItem", name: "nextStudyItemName" },
    ];

    function updateHierarchyReference() {
        byId("hierarchyReferenceItem").value = nameInput.value;
    }

    createCollection({
        input: "hierarchyItemsJson",
        body: "studyItemHierarchyTableBody",
        counter: "hierarchyCount",
        modal: "HierarchyModal",
        insertButton: "btnInsertHierarchy",
        columns: (item) => [item.referenceItemName, ...hierarchyFields.map((field) => item[field.name] || "-")],
        focus: () => byId("hierarchySuperiorItem").focus(),
        reset: updateHierarchyReference,
        fill(item) {
            hierarchyFields.forEach((field) => { byId(field.select).value = item[field.id] || ""; });
        },
        read() {
            if (!nameInput.value.trim()) {
                return { error: "Preencha o nome do item de estudo antes de criar vínculos." };
            }
            const item = { referenceItemName: nameInput.value };
            hierarchyFields.forEach((field) => {
                const select = byId(field.select);
                item[field.id] = select.value || null;
                item[field.name] = select.value ? select.options[select.selectedIndex].textContent : null;
            });
            if (!hierarchyFields.some((field) => item[field.id])) {
                return { error: "Escolha ao menos um item vinculado." };
            }
            return item;
        },
    });

    nameInput.addEventListener("input", updateHierarchyReference);
    updateHierarchyReference();

    //---------------------------------------------------
    //               ASSOCIAÇÃO DE ITENS
    //---------------------------------------------------

    const associationSelect = createSearch("#associationStudyItem", {
        options: pageData.studyItems.flatMap((item) => {
            const classification = classificationBySection.get(String(item.idSection));
            if (!classification || String(item.id) === String(pageData.studyItemId)) {
                return [];
            }
            return [{
                ...classification,
                idAssociatedStudyItem: item.id,
                associatedStudyItemName: item.name,
                path: `${classification.path} › ${classification.sectionName}`,
            }];
        }),
        valueField: "idAssociatedStudyItem",
        labelField: "associatedStudyItemName",
        searchField: ["associatedStudyItemName", "path"],
        render: {
            option: (item, escape) => renderWithPath(item.associatedStudyItemName, item.path, escape),
            item: (item, escape) => renderWithPath(item.associatedStudyItemName, item.path, escape),
        },
    });

    createCollection({
        input: "associationItemsJson",
        body: "studyItemAssociationTableBody",
        counter: "associationCount",
        modal: "ItemAssociationModal",
        insertButton: "btnInsertAssociation",
        columns: (item) => [
            item.associatedStudyItemName,
            item.associationType,
            [classificationPath(item), item.sectionName].filter(Boolean).join(" › "),
        ],
        focus: () => associationSelect.focus(),
        reset: () => associationSelect.clear(true),
        fill(item) {
            if (!associationSelect.options[item.idAssociatedStudyItem]) {
                associationSelect.addOption({ ...item, path: [classificationPath(item), item.sectionName].filter(Boolean).join(" › ") });
            }
            associationSelect.setValue(String(item.idAssociatedStudyItem), true);
            byId("associationType").value = item.associationType || "";
        },
        read() {
            const option = associationSelect.options[associationSelect.getValue()];
            const associationType = byId("associationType").value.trim();
            if (!option) {
                return { error: "Escolha o item associado.", field: associationSelect };
            }
            if (!associationType) {
                return { error: "Informe o tipo de associação.", field: byId("associationType") };
            }
            return {
                idHistoricalPerspective: option.idHistoricalPerspective,
                historicalPerspectiveName: option.historicalPerspectiveName,
                idCategoryLevel1: option.idCategoryLevel1,
                categoryLevel1Name: option.categoryLevel1Name,
                idCategoryLevel2: option.idCategoryLevel2,
                categoryLevel2Name: option.categoryLevel2Name,
                idCategoryLevel3: option.idCategoryLevel3,
                categoryLevel3Name: option.categoryLevel3Name,
                idSection: option.idSection,
                sectionName: option.sectionName,
                associationType,
                idAssociatedStudyItem: option.idAssociatedStudyItem,
                associatedStudyItemName: option.associatedStudyItemName,
            };
        },
    });

    //---------------------------------------------------
    //                 MARCAÇÃO BÍBLICA
    //---------------------------------------------------

    const referenceInput = byId("bibleMarkupReference");
    const referencePreview = byId("bibleMarkupPreview");
    const referenceHelp = "Livro por extenso ou abreviado, capítulo e versículos.";
    let editedMarkup = null;

    function readReference() {
        // referência não alterada na edição: mantém o livro gravado, mesmo que esteja inativo
        if (editedMarkup && referenceInput.value === BibleReference.format(editedMarkup)) {
            return editedMarkup;
        }
        return BibleReference.parse(referenceInput.value, pageData.books);
    }

    function updateReferencePreview() {
        const parsed = readReference();
        referencePreview.textContent = parsed.error ? referenceHelp : `Será gravado: ${BibleReference.format(parsed)}`;
    }

    referenceInput.addEventListener("input", updateReferencePreview);

    createCollection({
        input: "bibleMarkupItemsJson",
        body: "studyItemBibleMarkupTableBody",
        counter: "bibleMarkupCount",
        modal: "BibleMarkupModal",
        insertButton: "btnInsertBibleMarkup",
        columns: (item) => [item.bookName, item.chapter, item.verseStart, item.verseEnd],
        focus: () => referenceInput.focus(),
        reset() {
            editedMarkup = null;
            updateReferencePreview();
        },
        fill(item) {
            editedMarkup = item;
            referenceInput.value = BibleReference.format(item);
            updateReferencePreview();
        },
        read() {
            const parsed = readReference();
            return parsed.error ? { error: parsed.error, field: referenceInput } : parsed;
        },
    });

    //---------------------------------------------------
    //                     GRAVAÇÃO
    //---------------------------------------------------
    // o envio é feito sem sair da página: se falhar, nada do que foi digitado se perde

    const saveButtons = document.querySelectorAll('button[form="form-study-item"][type="submit"]');
    const saveError = byId("saveError");

    function showSaveError(message) {
        saveError.textContent = `O item de estudo não foi salvo. ${message} O que você preencheu continua nesta tela.`;
        toggle(saveError, true);
        saveError.scrollIntoView({ block: "center" });
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const body = new URLSearchParams(new FormData(form));
        body.set("submitAction", event.submitter ? event.submitter.value : "save");

        toggle(saveError, false);
        saveButtons.forEach((button) => { button.disabled = true; });

        let errorMessage = null;
        try {
            const response = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body });
            const isJson = (response.headers.get("content-type") || "").includes("application/json");
            if (response.ok && isJson) {
                const { redirect } = await response.json();
                rememberSection(sectionSelect.getValue());
                window.location.assign(redirect);
                return;
            }
            if (response.redirected) {
                errorMessage = "Sua sessão terminou: entre novamente em outra aba e volte aqui para salvar.";
            } else if (response.status === 403) {
                errorMessage = "Seu usuário não tem permissão para gravar.";
            } else if (response.status === 413) {
                errorMessage = "O conteúdo passou do tamanho aceito pelo servidor.";
            } else {
                const code = isJson ? (await response.json()).code : response.status;
                errorMessage = `Houve um erro no servidor (código: ${code}).`;
            }
        } catch (error) {
            errorMessage = "Não foi possível falar com o servidor. Verifique a conexão e tente novamente.";
        }

        saveButtons.forEach((button) => { button.disabled = false; });
        showSaveError(errorMessage);
    });
});

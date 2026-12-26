// Consulta de itens de estudo: filtros e confirmação de exclusão.
(function () {
    const form = document.getElementById("studyItemFilterForm");

    // campos vazios ficam fora do endereço
    form.addEventListener("submit", () => {
        Array.from(form.elements).forEach((field) => {
            if (field.name && !field.value) {
                field.disabled = true;
            }
        });
    });

    form.querySelectorAll("[data-auto-submit]").forEach((select) => {
        select.addEventListener("change", () => form.requestSubmit());
    });

    createSearch("#filterClassification", {
        searchField: ["text", "path"],
        render: {
            option: (item, escape) => renderWithPath(item.text, item.path, escape),
        },
        onChange: () => form.requestSubmit(),
    });

    // ao voltar pelo navegador, reativa os campos desativados no envio
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            window.location.reload();
        }
    });

    // o aviso vale só para esta visita: não reaparece ao atualizar a página
    if (document.querySelector("[data-list-notice]")) {
        const url = new URL(window.location.href);
        url.searchParams.delete("aviso");
        window.history.replaceState(null, "", url);
    }

    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-study-item-delete]");
        if (!button) {
            return;
        }
        document.getElementById("deleteStudyItemForm").action = "/cms-StudyItem-D/" + encodeURIComponent(button.dataset.studyItemDelete);
        document.getElementById("deleteStudyItemName").textContent = button.dataset.name;
        window.jQuery("#DeleteStudyItemModal").modal("show");
    });
})();

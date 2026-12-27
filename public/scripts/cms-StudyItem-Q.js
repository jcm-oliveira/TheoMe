// Consulta de itens de estudo em lista: filtros aplicados ao escolher.
(function () {
    const form = document.getElementById("studyItemFilterForm");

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
})();

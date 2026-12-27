// Filtro da tabela e da hierarquia de itens de estudo: cada nível do filtro só mostra as opções do nível escolhido acima.
(function () {
    document.querySelectorAll("[data-filter-levels]").forEach((group) => {
        const selects = Array.from(group.querySelectorAll("select"));
        const allOptions = selects.map((select) => Array.from(select.options));

        function refresh() {
            let allowedParents = null; // null: nenhum nível acima foi escolhido, mostra todas
            selects.forEach((select, index) => {
                const current = select.value;
                const options = allOptions[index].filter((option) => !option.value || !allowedParents || allowedParents.has(option.dataset.parent));
                select.replaceChildren(...options);
                select.value = options.some((option) => option.value === current) ? current : "";

                if (select.value) {
                    allowedParents = new Set([select.value]);
                } else if (allowedParents) {
                    allowedParents = new Set(options.map((option) => option.value).filter(Boolean));
                }
            });
        }

        group.addEventListener("change", refresh);
        refresh();
    });

    window.jQuery("#FilterStudyItemModal").on("shown.bs.modal", () => document.getElementById("filterSearch").focus());
})();

// Comum às consultas de itens de estudo (lista, tabela e hierarquia): envio da busca e do filtro, aviso, impressão, menu de opções e confirmação de exclusão.
(function () {
    const searchForm = document.getElementById("studyItemSearchForm");
    const filterForm = document.getElementById("studyItemFilterForm");

    // filtrar leva também o texto digitado na busca, mesmo que ainda não enviado
    filterForm.addEventListener("submit", () => {
        filterForm.elements.q.value = searchForm.elements.q.value;
    });

    // campos vazios ficam fora do endereço
    [searchForm, filterForm].forEach((form) => {
        form.addEventListener("submit", () => {
            Array.from(form.elements).forEach((field) => {
                if (field.name && !field.value) {
                    field.disabled = true;
                }
            });
        });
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

    document.querySelector("[data-print]").addEventListener("click", () => window.print());

    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-study-item-delete]");
        if (!button) {
            return;
        }
        document.getElementById("deleteStudyItemForm").action = "/cms-StudyItem-D/" + encodeURIComponent(button.dataset.studyItemDelete);
        document.getElementById("deleteStudyItemName").textContent = button.dataset.name;
        window.jQuery("#DeleteStudyItemModal").modal("show");
    });

    // o menu de opções é fixo na janela, para não ser cortado pela rolagem da tabela
    let openToggle = null;
    let openTop = 0;
    let openLeft = 0;

    window.jQuery(document).on("shown.bs.dropdown", ".col-options", (event) => {
        openToggle = event.relatedTarget;
        const menu = openToggle.nextElementSibling;
        const button = openToggle.getBoundingClientRect();
        openTop = button.top;
        openLeft = button.left;
        const fitsBelow = button.bottom + menu.offsetHeight <= window.innerHeight;
        menu.style.left = Math.max(0, button.right - menu.offsetWidth) + "px";
        menu.style.top = Math.max(0, fitsBelow ? button.bottom : button.top - menu.offsetHeight) + "px";
    });

    window.jQuery(document).on("hidden.bs.dropdown", ".col-options", () => {
        openToggle = null;
    });

    function closeMenu() {
        if (openToggle) {
            openToggle.setAttribute("aria-expanded", "false");
            window.jQuery(openToggle).dropdown("hide");
        }
    }

    // fecha só se o botão saiu do lugar: a rolagem pode ser avisada logo depois de abrir
    window.addEventListener("scroll", () => {
        const button = openToggle && openToggle.getBoundingClientRect();
        if (button && (Math.abs(button.top - openTop) > 1 || Math.abs(button.left - openLeft) > 1)) {
            closeMenu();
        }
    }, true);
    window.addEventListener("resize", closeMenu);
})();

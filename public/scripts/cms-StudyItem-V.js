// Pop-up de visualização do item de estudo (tela de consulta).
// Carrega o registro ao clicar na linha ou na opção "Visualizar", sem sair da tela.
(function () {
    const modal = document.getElementById("ViewStudyItemModal");
    if (!modal || !window.jQuery) {
        return;
    }

    const dialog = modal.querySelector("[data-study-item-view-dialog]");
    const LOGIN_URL = "/cms-LoginPage";

    // sessão expirada: o servidor redireciona para o login
    function isLoginRedirect(response) {
        return response.redirected && new URL(response.url).pathname.toLowerCase() === LOGIN_URL.toLowerCase();
    }

    async function loadView(studyItemId) {
        dialog.innerHTML = '<div class="modal-content"><div class="modal-body">Carregando...</div></div>';
        try {
            const response = await fetch("/cms-StudyItem-V/" + encodeURIComponent(studyItemId), { credentials: "same-origin" });
            if (isLoginRedirect(response)) {
                window.location.href = LOGIN_URL;
                return;
            }
            if (!response.ok && response.status !== 404) {
                throw new Error("HTTP " + response.status);
            }
            dialog.innerHTML = await response.text();
            // "Editar" leva o filtro da consulta, para voltar à mesma lista
            const editLink = dialog.querySelector("[data-study-item-edit]");
            if (editLink && modal.dataset.listQuery) {
                editLink.href += "?retorno=" + encodeURIComponent(modal.dataset.listQuery);
            }
        } catch (error) {
            dialog.innerHTML = '<div class="modal-content"><div class="modal-body">'
                + '<div class="alert alert-danger mb-0">Não foi possível carregar o item de estudo. Tente novamente.</div>'
                + '</div><div class="modal-footer"><button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button></div></div>';
        }
    }

    document.addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-study-item-view]");
        if (!trigger) {
            return;
        }
        // clique na linha: a coluna de opções tem ações próprias, e selecionar um texto não abre o pop-up
        if (trigger.matches("tr") && (event.target.closest(".col-options") || String(window.getSelection()))) {
            return;
        }
        event.preventDefault();
        window.jQuery(modal).modal("show");
        loadView(trigger.getAttribute("data-study-item-view"));
    });
})();

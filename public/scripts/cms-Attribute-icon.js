// Campo "Ícone" do cadastro de atributo: mostra a prévia e confere se o ícone existe.
(function () {
    const input = document.getElementById("attributeImage");
    const preview = document.querySelector("[data-icon-preview]");
    const error = document.querySelector("[data-icon-error]");
    if (!input || !preview || !error) {
        return;
    }

    // o Font Awesome define o desenho no ::before; sem ele, o ícone não existe na biblioteca
    function hasDrawing(iconClass) {
        const probe = document.createElement("i");
        probe.className = iconClass;
        document.body.appendChild(probe);
        const content = getComputedStyle(probe, "::before").content;
        probe.remove();
        return content !== "none" && content !== "normal" && content !== "";
    }

    function check() {
        const typed = input.value.trim();
        const iconClass = normalizeIconClass(typed);
        let message = "";
        if (typed && !iconClass) {
            message = "Informe o nome de um ícone do Font Awesome. Exemplo: fas fa-book";
        } else if (iconClass && hasDrawing("fas fa-book") && !hasDrawing(iconClass)) {
            // se a biblioteca não carregou (sem internet), não há como conferir: não impede salvar
            message = "Este ícone não existe na versão do Font Awesome usada no sistema (5.11).";
        }
        preview.className = iconClass && !message ? iconClass : "";
        error.textContent = message;
        input.classList.toggle("is-invalid", Boolean(message));
        input.setCustomValidity(message);
        return message ? "" : iconClass;
    }

    input.addEventListener("input", check);
    input.addEventListener("change", () => {
        const iconClass = check();
        if (iconClass) {
            input.value = iconClass;
        }
    });
    window.addEventListener("load", check);
})();

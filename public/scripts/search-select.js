// Campo de busca usado no cadastro e na consulta de item de estudo.
// Depende de /vendor/tom-select/tom-select.complete.min.js.

// opção de busca com título em destaque e caminho embaixo
function renderWithPath(title, path, escape) {
    return `<div><div>${escape(title || "")}</div><small class="option-path">${escape(path || "")}</small></div>`;
}

// campo de busca de escolha única (Tom Select)
function createSearch(selector, settings) {
    const search = new TomSelect(selector, {
        maxOptions: 200,
        maxItems: 1,
        ...settings,
        render: {
            no_results: () => '<div class="no-results">Nenhum resultado encontrado</div>',
            ...settings.render,
        },
    });
    // clicar no texto com a lista aberta não deve fechá-la nem tirar o foco
    search.control_input.addEventListener("click", (event) => {
        if (search.isOpen) {
            event.stopPropagation();
        }
    });
    return search;
}

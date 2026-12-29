// Ícone da biblioteca Font Awesome 5 (a mesma usada nas telas do sistema).
// Usado no navegador (cadastro de atributo) e no servidor (gravação e visualização).
// Aceita "fas fa-book", "fa-book", "book" ou o código <i class="fas fa-book"></i>
// e devolve sempre "fas fa-book". Devolve "" quando o texto não é um ícone.
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.normalizeIconClass = factory();
    }
})(this, function () {
    const STYLES = {
        fas: "fas", far: "far", fab: "fab",
        "fa-solid": "fas", "fa-regular": "far", "fa-brands": "fab",
    };
    const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
    const MODIFIER = /^fa-(xs|sm|lg|fw|spin|pulse|border|inverse|\d+x)$/;

    return function normalizeIconClass(value) {
        const raw = String(value || "").trim().toLowerCase();
        const html = raw.match(/class\s*=\s*["']([^"']*)["']/);
        const tokens = (html ? html[1] : raw).split(/\s+/).filter(Boolean);
        const styleToken = tokens.find((token) => Object.hasOwn(STYLES, token));
        const names = tokens.filter((token) => token !== styleToken && !MODIFIER.test(token));

        let name = names.find((token) => token.startsWith("fa-"));
        if (!name && names.length === 1 && names[0] !== "fa") {
            name = "fa-" + names[0];
        }
        if (!name || !NAME.test(name)) {
            return "";
        }
        return (styleToken ? STYLES[styleToken] : "fas") + " " + name;
    };
});

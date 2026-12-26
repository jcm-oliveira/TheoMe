// Interpreta referências bíblicas digitadas em um campo só, como "Êx 14:21-31".
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.BibleReference = factory();
    }
})(typeof self !== "undefined" ? self : this, function () {
    // abreviação -> início do nome do livro (sem acentos nem espaços)
    const ALIASES = {
        gn: ["genesis"], ex: ["exodo"], lv: ["levitico"], nm: ["numeros"], dt: ["deuteronomio"],
        js: ["josue"], jz: ["juizes"], rt: ["rute"], ed: ["esdras"], ne: ["neemias"], et: ["ester"],
        "jó": ["jo"], sl: ["salmo"], pv: ["proverbios"], ec: ["eclesiastes"], ct: ["cantico", "cantares"],
        is: ["isaias"], jr: ["jeremias"], lm: ["lamentacoes"], ez: ["ezequiel"], dn: ["daniel"],
        os: ["oseias"], jl: ["joel"], am: ["amos"], ob: ["obadias"], jn: ["jonas"], mq: ["miqueias"],
        na: ["naum"], hc: ["habacuque"], sf: ["sofonias"], ag: ["ageu"], zc: ["zacarias"], ml: ["malaquias"],
        mt: ["mateus"], mc: ["marcos"], lc: ["lucas"], jo: ["joao"], at: ["atos"], rm: ["romanos"],
        gl: ["galatas"], ef: ["efesios"], fp: ["filipenses"], cl: ["colossenses"], tt: ["tito"],
        fm: ["filemo"], hb: ["hebreus"], tg: ["tiago"], jd: ["judas"], ap: ["apocalipse"],
    };
    const NUMBERED = { sm: "samuel", rs: "reis", cr: "cronicas", co: "corintios", ts: "tessalonicenses", tm: "timoteo", pe: "pedro", jo: "joao" };
    ["1", "2", "3"].forEach((number) => {
        Object.keys(NUMBERED).forEach((key) => {
            ALIASES[number + key] = [number + NUMBERED[key]];
        });
    });

    // minúsculas, sem espaços e pontos, "II " e "2º" viram "2"; mantém acentos ("jó" é diferente de "jo")
    function compact(text) {
        return String(text || "")
            .normalize("NFC")
            .toLowerCase()
            .trim()
            .replace(/^(i{1,3})\s+/, (match, roman) => String(roman.length))
            .replace(/^([123])\s*[ºª°]/, "$1")
            .replace(/[\s.]+/g, "");
    }

    function plain(text) {
        return compact(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function findBooks(text, books) {
        const typed = compact(text);
        const typedPlain = plain(text);
        if (!typedPlain) {
            return [];
        }

        const matching = (test) => books.filter((book) => test(book));
        const aliasTargets = ALIASES[typed] || ALIASES[typedPlain] || [];

        const attempts = [
            () => matching((book) => compact(book.name) === typed || (book.abbreviation && compact(book.abbreviation) === typed)),
            () => matching((book) => aliasTargets.includes(plain(book.name))),
            () => matching((book) => aliasTargets.some((target) => target.length > 2 && plain(book.name).startsWith(target))),
            () => matching((book) => plain(book.name) === typedPlain || (book.abbreviation && plain(book.abbreviation) === typedPlain)),
            () => matching((book) => plain(book.name).startsWith(typedPlain)),
        ];
        for (const attempt of attempts) {
            const found = attempt();
            if (found.length > 0) {
                return found;
            }
        }
        return [];
    }

    // devolve { idBook, bookName, chapter, verseStart, verseEnd } ou { error }
    function parse(text, books) {
        const value = String(text || "").trim();
        if (!value) {
            return { error: "Digite a referência, por exemplo: Êx 14:21-31." };
        }
        if (/\d\s*[-–—]\s*\d+\s*[:.,]\s*\d+$/.test(value)) {
            return { error: "O trecho passa de um capítulo para outro. Inclua uma marcação para cada capítulo." };
        }

        const match = /^(.+?)\s*(\d+)\s*[:.,]\s*(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(value);
        if (!match) {
            return { error: "Informe livro, capítulo e versículo, por exemplo: Êx 14:21-31." };
        }

        const found = findBooks(match[1], books);
        if (found.length === 0) {
            return { error: `Livro "${match[1].trim()}" não encontrado. Tente o nome completo.` };
        }
        if (found.length > 1) {
            return { error: `"${match[1].trim()}" pode ser ${found.slice(0, 4).map((book) => book.name).join(", ")}. Escreva um pouco mais do nome.` };
        }

        const chapter = Number(match[2]);
        const verseStart = Number(match[3]);
        const verseEnd = match[4] ? Number(match[4]) : verseStart;
        if (chapter < 1 || verseStart < 1) {
            return { error: "Capítulo e versículo começam em 1." };
        }
        if (verseEnd < verseStart) {
            return { error: "O versículo final não pode ser menor que o inicial." };
        }
        return { idBook: found[0].id, bookName: found[0].name, chapter, verseStart, verseEnd };
    }

    function format(item) {
        const range = String(item.verseEnd) === String(item.verseStart) ? item.verseStart : `${item.verseStart}-${item.verseEnd}`;
        return `${item.bookName} ${item.chapter}:${range}`;
    }

    return { parse, format };
});

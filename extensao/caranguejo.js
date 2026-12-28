// O caranguejo do Claude Code, em pixels. Só usa cairo, para poder ser renderizado fora do GNOME Shell.
export const COLUNAS = 18; // 16 do corpo e 1 de folga de cada lado
export const LINHAS = 12;

const CORAL = [0.85, 0.47, 0.34];
const ESCURO = [0.10, 0.07, 0.06];
export const CORES = {
    trabalhando: [0.98, 0.80, 0.18],
    terminou: [0.25, 0.60, 1.0],
    precisa: [0.95, 0.27, 0.27],
};

const CORES_DA_BOLA = [[0.93, 0.25, 0.25], [1, 1, 1], [0.20, 0.55, 0.95], [1, 1, 1], [0.98, 0.80, 0.18], [1, 1, 1]];
const QUADROS_DO_PULO = 10;

/** Sentado, cabeceando uma bola de praia. Cabe no mesmo espaço do caranguejo em pé. */
function desenharBrincadeira(cr, u, largura, altura, passo) {
    const fase = passo % QUADROS_DO_PULO / QUADROS_DO_PULO;
    const subida = 4 * fase * (1 - fase); // 0 na cabeça, 1 no alto
    const amassado = subida < 0.2 ? 1 : 0;
    const balanco = Math.round(Math.sin(passo / QUADROS_DO_PULO * Math.PI) * 1.5 * u);
    const x0 = Math.floor((largura - 16 * u) / 2) + balanco;
    const chao = Math.floor((altura + 12 * u) / 2);
    const bloco = (x, y, w, h) => {
        cr.rectangle(x0 + x * u, chao - y * u, w * u, h * u);
        cr.fill();
    };

    const topo = 6 - amassado;
    cr.setSourceRGB(...CORAL);
    bloco(2, topo, 12, topo - 1);
    bloco(0, topo + 1 - amassado, 2, 2);
    bloco(14, topo + 1 - amassado, 2, 2);
    for (const x of [3, 5, 10, 12])
        bloco(x, 1, 1, 1);
    cr.setSourceRGB(...ESCURO);
    for (const x of [4, 11]) {
        bloco(x, topo - 1, 1, 1);
        bloco(x - 1, topo - 2, 1, 1);
        bloco(x + 1, topo - 2, 1, 1);
    }

    // Bola de 5 pixels com os cantos cortados; as listras correm para parecer que gira.
    const bx = x0 + Math.round(5.5 * u);
    const by = chao - (topo + 5) * u - Math.round(subida * 1.5 * u);
    for (let l = 0; l < 5; l++) {
        for (let c = 0; c < 5; c++) {
            if ((l === 0 || l === 4) && (c === 0 || c === 4))
                continue;
            cr.setSourceRGB(...CORES_DA_BOLA[(c + Math.floor(l / 2) + passo) % CORES_DA_BOLA.length]);
            cr.rectangle(bx + c * u, by + l * u, u, u);
            cr.fill();
        }
    }
}

/** "brincando" e "cumprimentando" são só visuais, não estados de sessão.
 *  passo alterna a cada quadro da caminhada; piscando fecha os olhos */
export function desenharCaranguejo(cr, largura, altura, humor, passo = 0, piscando = false) {
    // Pixels inteiros: o desenho não fica borrado.
    const u = Math.max(1, Math.floor(Math.min(largura / COLUNAS, altura / LINHAS)));
    if (humor === 'brincando') {
        desenharBrincadeira(cr, u, largura, altura, passo);
        return;
    }
    const x0 = Math.floor((largura - 16 * u) / 2), y0 = Math.floor((altura - 10 * u) / 2);
    const bloco = (x, y, w, h) => {
        cr.rectangle(x0 + x * u, y0 + y * u, w * u, h * u);
        cr.fill();
    };
    const andando = humor === 'trabalhando';
    const balanco = andando && passo % 2 ? 1 : 0;

    cr.setSourceRGB(...CORAL);
    bloco(2, balanco, 12, 8);

    // Braços: para cima quando termina, um acenando quando precisa de você, caídos no erro.
    const esquerdo = humor === 'terminou' ? 1 : humor === 'erro' ? 6 : 4;
    const acenando = humor === 'cumprimentando' && passo % 2;
    const direito = acenando || humor === 'terminou' || humor === 'precisa' ? 1 : humor === 'erro' ? 6 : 4;
    bloco(0, esquerdo + balanco, 2, 2);
    bloco(14, direito + balanco, 2, 2);

    // Pernas: ao andar, duas de cada vez saem do chão.
    [3, 5, 10, 12].forEach((x, i) => bloco(x, 8, 1, andando && i % 2 === passo % 2 ? 1 : 2));

    cr.setSourceRGB(...ESCURO);
    const lado = andando ? [0, 1, 0, -1][Math.floor(passo / 4) % 4] : 0;
    for (const x of [4, 11]) {
        if (humor === 'terminou') { // olhos sorrindo: ^ ^
            bloco(x, 2, 1, 1);
            bloco(x - 1, 3, 1, 1);
            bloco(x + 1, 3, 1, 1);
        } else if (piscando || humor === 'erro') {
            bloco(x, 3, 1, 1);
        } else {
            bloco(x + lado, 2 + balanco, 1, 2);
        }
    }
}

/** Bolinha no canto direito, com um recorte em volta para se destacar do caranguejo. */
export function desenharBolinha(cr, largura, altura, cor, emCima = false) {
    const raio = altura * 0.16;
    const x = largura - raio, y = emCima ? raio : altura - raio;
    cr.save();
    cr.setOperator(0); // CLEAR
    cr.arc(x, y, raio * 1.35, 0, Math.PI * 2);
    cr.fill();
    cr.restore();
    cr.setSourceRGB(...cor);
    cr.arc(x, y, raio, 0, Math.PI * 2);
    cr.fill();
}

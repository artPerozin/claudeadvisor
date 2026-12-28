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

/** passo alterna a cada quadro da caminhada; piscando fecha os olhos */
export function desenharCaranguejo(cr, largura, altura, humor, passo = 0, piscando = false) {
    // Pixels inteiros: o desenho não fica borrado.
    const u = Math.max(1, Math.floor(Math.min(largura / COLUNAS, altura / LINHAS)));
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
    const direito = humor === 'terminou' || humor === 'precisa' ? 1 : humor === 'erro' ? 6 : 4;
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

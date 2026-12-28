// Regras puras, sem dependência do GNOME Shell.
export const SEGUNDOS_SORRINDO = 120;

const DESCANSO = 8;
const CICLO = 20;

/** Depois de terminar, comemora por 8 s e brinca por 12 s, em ciclos. Devolve também quanto falta para trocar. */
export function brincadeira(segundos) {
    const noCiclo = segundos % CICLO;
    return noCiclo < DESCANSO
        ? {brincando: false, falta: DESCANSO - noCiclo}
        : {brincando: true, falta: CICLO - noCiclo};
}

export const TEXTOS = {
    parado: 'Tudo tranquilo por aqui',
    trabalhando: 'Trabalhando…',
    terminou: 'Terminei!',
    precisa: 'Preciso de você',
    erro: 'Algo deu errado',
};

const TITULOS = {
    terminou: 'Terminei em',
    precisa: 'Preciso de você em',
    erro: 'Parei por um erro em',
};

export function textoDoAviso(sessao, projeto) {
    return {
        titulo: `${TITULOS[sessao.estado]} ${projeto}`,
        texto: sessao.texto || 'Clique para abrir o terminal.',
    };
}

const acabou = sessao => sessao.estado === 'terminou' || sessao.estado === 'erro';

export const naoVista = (sessao, vistoEm) => acabou(sessao) && sessao.quando > vistoEm;

/** "terminou" e "erro" ficam até você ver e depois voltam a "parado". */
export function humorDaSessao(sessao, agora, vistoEm) {
    return acabou(sessao) && !naoVista(sessao, vistoEm) && agora - sessao.quando > SEGUNDOS_SORRINDO
        ? 'parado' : sessao.estado;
}

/** O rosto mostra a sessão mais urgente. */
export function humorGeral(sessoes, agora, vistoEm) {
    const humores = sessoes.map(s => humorDaSessao(s, agora, vistoEm));
    return ['precisa', 'trabalhando', 'erro', 'terminou'].find(h => humores.includes(h)) ?? 'parado';
}

export function boasVindas(nomeCompleto) {
    const nome = nomeCompleto && nomeCompleto !== 'Unknown' ? nomeCompleto.split(' ')[0] : '';
    return {titulo: `Bem-vindo${nome && `, ${nome[0].toUpperCase()}${nome.slice(1)}`}!`, texto: 'O que vamos construir hoje?'};
}

export function deveAvisar(antes, depois) {
    return ['terminou', 'precisa', 'erro'].includes(depois.estado) &&
        (antes?.estado !== depois.estado || antes.quando !== depois.quando);
}

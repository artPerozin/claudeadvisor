// Regras puras, sem dependência do GNOME Shell.
export const SEGUNDOS_SORRINDO = 120;

export const TEXTOS = {
    parado: 'Tudo tranquilo por aqui',
    trabalhando: 'Trabalhando…',
    terminou: 'Terminei!',
    precisa: 'Preciso de você',
    erro: 'Algo deu errado',
};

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

export function deveAvisar(antes, depois) {
    return ['terminou', 'precisa', 'erro'].includes(depois.estado) &&
        (antes?.estado !== depois.estado || antes.quando !== depois.quando);
}

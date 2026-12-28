# Claude Advisor

Extensão do GNOME que coloca o caranguejo do Claude Code ao lado do relógio, mostrando o status das sessões e avisando quando uma termina.

![Caranguejo em cada estado: parado, trabalhando, terminou, brincando, precisa de você e erro](docs/previa.png)

**Stack:** GJS (GNOME Shell 46) · Cairo · Python 3 · hooks do Claude Code. Sem dependências externas.

> Projeto pessoal, não oficial. Claude e o mascote do Claude Code são da Anthropic.

## O que ele mostra

| Situação | Caranguejo | Bolinha |
| --- | --- | --- |
| **Parado** | pisca de vez em quando | nenhuma |
| **Trabalhando** | anda mexendo as pernas | amarela |
| **Terminou** | braços para cima e, depois de alguns segundos, brinca com uma bola de praia | azul, até você clicar nele |
| **Precisa de você** | acena com um braço | vermelha |
| **Erro** | braços caídos | nenhuma |

- Ao entrar na sessão do computador, ele acena e dá as boas-vindas.
- Clicar no caranguejo lista cada projeto aberto e o status dele.
- Uma notificação aparece embaixo do relógio quando uma sessão termina, dá erro ou espera sua resposta.
- A notificação resume o que foi feito ou o que está sendo pedido. Clicar nela abre o terminal daquela sessão, já na aba certa no GNOME Terminal; em outros programas, traz a janela para a frente.

## Como instalar

Pré-requisitos: GNOME 46 (padrão do Ubuntu 24.04), Python 3 e Claude Code, aberto pelo menos uma vez.

```bash
git clone https://github.com/artPerozin/claudeadvisor.git
cd claudeadvisor
python3 instalar.py
```

Depois, saia da sessão do sistema e entre de novo.

O instalador adiciona hooks em `~/.claude/settings.json`, guardando antes uma cópia do arquivo. A extensão roda a partir desta pasta: para movê-la ou apagá-la, desinstale primeiro.

```bash
python3 instalar.py --remover
```

## Testes

```bash
python3 testar.py                    # hooks e instalador
gjs -m testar.js                     # regras de status
gjs -m previa.js docs/previa.png     # redesenha a prévia e o ícone das notificações
```

## Como funciona

Os hooks do Claude Code chamam `avisar.py`, que grava o estado de cada sessão em `$XDG_RUNTIME_DIR/claude-rosto/`. A extensão observa essa pasta e atualiza o caranguejo. Nada sai do computador.

## Estrutura

```
avisar.py              hook que grava o estado da sessão
instalar.py            instala e remove a extensão e os hooks
extensao/extension.js  ícone, lista e notificações
extensao/caranguejo.js desenho e animação
extensao/estado.js     regras de status
```

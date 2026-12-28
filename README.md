# Claude Advisor

O caranguejo do Claude Code ao lado do relógio do GNOME.

Extensão do GNOME 46 que mostra o estado das sessões do Claude Code e avisa quando uma termina.

- Bolinha amarela: trabalhando. Vermelha: preciso de você. Azul: terminei e você ainda não viu.
- Clicar no caranguejo mostra o estado de cada projeto.

- `python3 instalar.py`: instala; depois saia da sessão do Ubuntu e entre de novo. Não mova esta pasta sem rodar de novo.
- `python3 instalar.py --remover`: desinstala, e deve ser rodado antes de mover ou apagar a pasta.
- `python3 testar.py` e `gjs -m testar.js`: testes. `gjs -m previa.js saida.png`: prévia e geração do ícone.

Como funciona: os hooks em `~/.claude/settings.json` chamam `avisar.py`, que grava o estado em
`$XDG_RUNTIME_DIR/claude-rosto/`. A extensão observa essa pasta.

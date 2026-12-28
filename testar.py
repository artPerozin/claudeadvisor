#!/usr/bin/env python3
from avisar import explicar, novo_estado as n, resumir
from instalar import ajustar, COMANDO

ev = lambda nome, **k: {"hook_event_name": nome, **k}
espera = {"estado": "precisa", "agente": "a"}
assert n(ev("Stop"), {}) == "terminou"
assert n(ev("Stop", background_tasks=[{"type": "shell", "status": "running"}]), {}) == "terminou"
assert n(ev("Stop", background_tasks=[{"type": "subagent", "status": "running"}]), {}) == "trabalhando"
assert n(ev("PostToolUse", agent_id="b"), espera) is None
assert n(ev("PostToolUse", agent_id="a"), espera) == "trabalhando"
assert n(ev("SessionStart", source="compact"), {"estado": "trabalhando"}) is None
assert n(ev("Interrupt"), {}) == "parado"

outro = {"hooks": [{"type": "command", "command": "outro"}]}
c = ajustar(ajustar({"model": "x", "hooks": {"Stop": [outro]}}, True), True)
assert len(c["hooks"]["Stop"]) == 2, "reinstalar não duplica"
assert ajustar(c, False) == {"model": "x", "hooks": {"Stop": [outro]}}, "remover preserva o resto"

assert resumir("## Pronto\n\nfim") == "Pronto"
assert resumir("Subi em **[site](http://x)** com `npm`.\nMais.") == "Subi em site com npm. Mais."
assert resumir("```sh\nx\n```\n\nDepois") == "Depois"
assert resumir("palavra " * 50).endswith("…") and len(resumir("palavra " * 50)) <= 161
assert resumir(None) == ""
pede = lambda ferramenta, **dados: explicar(ev("PermissionRequest", tool_name=ferramenta, tool_input=dados))
assert pede("Edit", file_path="/a/b.py") == "Posso alterar b.py?"
assert pede("Bash", command="ls", description="Lista") == "Posso rodar este comando? Lista"
assert pede("mcp__x__enviar") == "Posso usar enviar?"
assert pede("AskUserQuestion", questions=[{"question": "Qual cor?"}]) == "Qual cor?"
assert explicar(ev("StopFailure", error="novo")) == "O Claude Code parou por um erro."
print("ok")

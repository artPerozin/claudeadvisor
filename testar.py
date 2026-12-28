#!/usr/bin/env python3
from avisar import novo_estado as n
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
print("ok")

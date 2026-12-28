// gjs -m testar.js
import {deveAvisar, humorDaSessao, humorGeral, naoVista} from './extensao/estado.js';
const ok = (c, m) => { if (!c) throw new Error(m); };
const s = (estado, quando) => ({estado, quando});
ok(naoVista(s('terminou', 100), 50) && !naoVista(s('terminou', 100), 150), 'bolinha azul some ao ver');
ok(!naoVista(s('trabalhando', 100), 50), 'trabalhando não é azul');
ok(humorDaSessao(s('terminou', 100), 9999, 50) === 'terminou', 'sorri até você ver');
ok(humorDaSessao(s('terminou', 100), 9999, 150) === 'parado', 'depois acalma');
ok(humorGeral([s('trabalhando', 1), s('precisa', 1)], 2, 0) === 'precisa', 'urgência');
ok(deveAvisar(s('terminou', 1), s('terminou', 2)) && !deveAvisar(s('terminou', 1), s('terminou', 1)), 'aviso');
print('ok');

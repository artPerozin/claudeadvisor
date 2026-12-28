// gjs -m previa.js SAIDA.png  → todos os humores; também gera o ícone das notificações
import cairo from 'cairo';
import {CORES, desenharBolinha, desenharCaranguejo} from './extensao/caranguejo.js';
const humores = ['parado', 'trabalhando', 'trabalhando', 'terminou', 'brincando', 'precisa', 'erro'];
const s = new cairo.ImageSurface(cairo.Format.ARGB32, 1118, 170);
const cr = new cairo.Context(s);
cr.setSourceRGB(0.1, 0.1, 0.1); cr.paint();
humores.forEach((h, i) => {
    cr.save(); cr.translate(10 + i * 158, 5); desenharCaranguejo(cr, 144, 96, h, i); cr.restore();
    cr.save(); cr.translate(60 + i * 158, 125); cr.pushGroup(); desenharCaranguejo(cr, 36, 24, h, i);
    const cor = CORES[h === 'brincando' ? 'terminou' : h];
    if (cor) desenharBolinha(cr, 36, 24, cor, cor === CORES.terminou);
    cr.popGroupToSource(); cr.paint(); cr.restore();
});
s.writeToPNG(ARGV[0]);
const icone = new cairo.ImageSurface(cairo.Format.ARGB32, 144, 144);
desenharCaranguejo(new cairo.Context(icone), 144, 144, 'parado');
icone.writeToPNG('extensao/icone.png');

// gjs -m previa.js SAIDA.png  → todos os humores; também gera o ícone das notificações
import cairo from 'cairo';
import {CORES, desenharBolinha, desenharCaranguejo} from './extensao/caranguejo.js';
const humores = ['parado', 'trabalhando', 'trabalhando', 'terminou', 'precisa', 'erro'];
const s = new cairo.ImageSurface(cairo.Format.ARGB32, 960, 170);
const cr = new cairo.Context(s);
cr.setSourceRGB(0.1, 0.1, 0.1); cr.paint();
humores.forEach((h, i) => {
    cr.save(); cr.translate(10 + i * 158, 5); desenharCaranguejo(cr, 144, 96, h, i); cr.restore();
    cr.save(); cr.translate(60 + i * 158, 125); cr.pushGroup(); desenharCaranguejo(cr, 36, 24, h, i);
    if (CORES[h]) desenharBolinha(cr, 36, 24, CORES[h], h === 'terminou');
    cr.popGroupToSource(); cr.paint(); cr.restore();
});
s.writeToPNG(ARGV[0]);
const icone = new cairo.ImageSurface(cairo.Format.ARGB32, 144, 144);
desenharCaranguejo(new cairo.Context(icone), 144, 144, 'parado');
icone.writeToPNG('extensao/icone.png');

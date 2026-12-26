// 舊的圖（主角的兵器、道具、景物）也罩上同一套光影：內緣受光、背光面壓暗、紙紋
import { ART } from './art.js';
import { layer } from './beast.js';
const wrap = (re, o) => { for (const n in ART) if (re.test(n) && !ART[n].pol) { const a = ART[n], d = a.d; a.pol = 1; a.d = (k, f) => layer(k, q => d(q, f), { line: 0, ...o }); } };
wrap(/^(w_|deng$|yin$|hoop|maul|meteor|rocket|inkfish|spike)/, { rim: [[1.4, 1.6, 1.4, '#fffbe6', .55], [-1.4, -1.8, 2.2, '#05040a', .55]], tex: .5 });
wrap(/^(rock|bamboo|pine|dead|stele|candle|banner|spears|tan|chest)/, { rim: [[1.6, 2, 2, '#fff6d8', .5], [-2, -2.4, 3.4, '#05040a', .55]], tex: .75 });
wrap(/^portrait$/, { rim: [[3, 3.4, 3, '#fff0d0', .5], [-3, -4, 5, '#030205', .55]], tex: .5 });
wrap(/^(i_(?!bomb)|peach|orb|coin|leaf|feather|icicle|swallow|qib|qiw|link|petal)/, { rim: [[1, 1.1, 1, '#fffbe6', .5], [-1, -1.3, 1.6, '#05040a', .45]], tex: .3 });

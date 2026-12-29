// Demonstração do vídeo da sessão 40: o filtro do exemplo do guia (troca "/" por "\" e apaga "..\").
import { win32 } from 'node:path';
const filtro = (v) => v.replaceAll('/', '\\').replaceAll('..\\', '');
for (const v of ['promo.html', '../../boot.ini', '....//....//boot.ini']) console.log(v, '=>', filtro(v), '=>', win32.join('C:\\site\\arquivos', filtro(v)));

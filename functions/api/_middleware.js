/* Se alguma função falhar (a base de dados em baixo, um pedido que ninguém previu), a app recebe na mesma uma resposta que sabe ler. */
import { falha } from "../../server/lib/comum.js";

export async function onRequest({ next, request }) {
  try { return await next(); } catch (e) {
    console.error(request.method, new URL(request.url).pathname, e && e.stack || e);
    return falha(500, "O servidor teve um problema. Tenta outra vez daqui a pouco.");
  }
}

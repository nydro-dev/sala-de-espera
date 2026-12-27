/* Inclinar o telemóvel como um volante, para os jogos de conduzir (Bólide e Rali): quantos graus está rodado no plano do ecrã, seja qual for a posição em que
   se segura. Rodado para a direita, como um volante, dá sempre mais do que zero.

   Como o ecrã está virado diz-se de duas maneiras, e elas nem sempre concordam. window.orientation (90: o topo do telemóvel ficou à esquerda) está certo em todo o
   lado. screen.orientation.angle, a mais nova, vinha ao contrário no Safari 16.4 com o telemóvel deitado, e num tablet pode contar a partir de deitado: rodava-se para a
   esquerda e o carro virava para a direita. Só serve a quem não tem a outra. E, com o telemóvel deitado, quem confirma é a gravidade: se ela diz que a imagem
   está de pernas para o ar, o que está trocado é o ângulo. */
const RAD = Math.PI / 180, virado = () => typeof window.orientation === "number" ? window.orientation : screen.orientation && screen.orientation.angle || 0;

/* Devolve quem faz a conta: recebe cada aviso "deviceorientation" (beta e gamma, em graus) e responde com os graus do volante. */
export function inclinacao(ecra = virado) {
  let antes = null, troca = 1, vezes = 0;
  return e => {
    const o = ecra(), a = o * RAD, b = e.beta * RAD, g = e.gamma * RAD, cx = Math.cos(b) * Math.sin(g), cy = Math.sin(b), x = cx * Math.cos(a) + cy * Math.sin(a), pe = cy * Math.cos(a) - cx * Math.sin(a); /* x: quanto o lado direito do ecrã está para baixo; pe: quanto o cimo do ecrã está para cima */
    if (o !== antes) { antes = o; troca = 1; vezes = 0; }
    vezes = Math.abs(Math.sin(a)) > .5 && Math.abs(x) < .4 && pe * troca < -.35 ? vezes + 1 : 0; if (vezes > 12) { troca = -troca; vezes = 0; }
    return Math.asin(Math.max(-1, Math.min(1, x * troca))) / RAD;
  };
}

/* A mão que o piloto automático dá a virar, na condução mais fácil: puxa o volante das mãos (vol) quatro décimos do caminho até onde ele o poria (dele).
   Pode endireitá-lo, mas só o passa para o outro lado se as mãos quase não estiverem a virar. */
export function ajudado(vol, dele) { const v = vol + (dele - vol) * .4; return v * vol < 0 ? v * Math.max(0, 1 - Math.abs(vol) / .2) : v; }

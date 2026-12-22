-- Moderação das alcunhas do ranking online (Fase 10). Correr uma vez, ANTES de publicar o código que a usa
-- (só cria tabelas novas; não mexe nas que existem e pode repetir-se sem estragar nada):
--   npx wrangler d1 execute sala-de-espera --remote --file server/moderacao.sql
-- "nome" é sempre a alcunha sem maiúsculas, acentos nem pontuação, como em contas.nome.

-- Denúncias: uma por alcunha e por conta que denuncia. Apagadas ao fim de 90 dias, ou quando o dono decide.
CREATE TABLE IF NOT EXISTS denuncias (
  nome TEXT NOT NULL,           -- alcunha denunciada
  autor INTEGER NOT NULL,       -- conta que denunciou (para contar uma só vez e limitar abusos)
  quando TEXT NOT NULL,         -- data e hora UTC
  PRIMARY KEY (nome, autor)
);
CREATE INDEX IF NOT EXISTS denuncias_autor ON denuncias (autor, quando);

-- Alcunhas ocultadas (a conta continua) ou bloqueadas (a conta foi removida). Nenhuma se pode voltar a escolher.
CREATE TABLE IF NOT EXISTS moderacao (
  nome TEXT PRIMARY KEY,
  estado TEXT NOT NULL,         -- oculta | bloqueada
  quando TEXT NOT NULL          -- data e hora UTC
);

# AL Chess Academy

Aplicativo de aulas de xadrez com área do professor e área do aluno.

## Rodar no computador

Precisa do Node.js 20 ou mais novo.

```
npm install
npm run dev      # usa o banco de verdade (Supabase)
npm run demo     # usa alunos inventados, sem tocar no banco
```

No modo demo, entre com `Professor` / `demo` ou `Alice Prado` / `demo`.

## Publicar

```
npm run build
```

Publique a pasta `dist` como antes. O app usa as mesmas tabelas do Supabase; não é preciso criar nenhuma coluna nova.

## Proteger as senhas (faça antes de divulgar o app)

Na versão original, as senhas dos alunos ficam legíveis para quem souber procurar. O arquivo `supabase/1-seguranca.sql` corrige isso:

1. No Supabase, exporte as tabelas em CSV (Table Editor > Export).
2. Publique esta versão nova do app. A versão antiga deixa de entrar depois do script.
3. Abra o arquivo e troque `TROQUE-ESTA-SENHA` pela senha nova do professor.
4. Cole tudo em SQL Editor e clique em Run.
5. Saia do app e entre de novo. As senhas dos alunos continuam as mesmas.

Não salve a senha nova dentro do arquivo no GitHub.

Enquanto o script não for aplicado, o app entra do jeito antigo e mostra um aviso ao professor.

## Loja do boneco

Cada ponto de XP ganho em atividade vale uma moeda, e comprar não diminui o XP. A dificuldade dos preços fica em Ajustes > Loja do boneco. Os preços de base estão em `src/avatar/catalog.ts` e os multiplicadores, em `SHOP`, no mesmo arquivo.

## Configuração opcional (`.env.local`)

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_KEY=...
VITE_TEACHER_NAME=...       # só no modo antigo
VITE_TEACHER_PASSWORD=...   # só no modo antigo
```

## Onde fica cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `src/teacher` | Painel do professor |
| `src/student` | Área do aluno e estúdio do boneco |
| `src/activities` | Tipos de atividade |
| `src/board` | Tabuleiro, editor de posição, laboratório |
| `src/avatar` | Boneco 3D e catálogo de itens |
| `src/lib/bot.ts` | Robôs: personalidades, estilos e metas |
| `src/lib/openings.ts` | Aberturas que o robô sabe jogar |
| `src/data` | Banco de posições e atividades prontas |

## Licenças de terceiros

- Stockfish.js: GPL v3. Quem distribui o app precisa manter o crédito e o acesso ao código-fonte: https://github.com/nmrugg/stockfish.js
- Peças: cburnett (Colin M.L. Burnett, GPL/BSD), chessnut (Alexis Luengas, Apache 2.0), fantasy (Maurizio Monge, MIT), rhosgfx (CC0)
- three.js, chess.js, React e Lucide: licenças MIT, BSD e ISC. Fonte Lexend: OFL

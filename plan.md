# Fale Comigo — plano de implementação

## Objetivo

App móvel (Expo/React Native) para corretores e gestores imobiliários acompanharem leads
pós-visita do Contact2Sale (C2S): janelas de 7/15/30 dias por data de criação, busca por código
do imóvel, detalhe do lead e composição de feedback de visita em modo simulação.

## Arquitetura

- **Cliente (Expo Router, 4 separadores + 2 ecrãs de pilha).** Painel, Leads, Histórico e Integração;
  pilhas `lead/[id]` e `feedback/[id]`. Estado de servidor via tRPC + React Query.
- **Servidor (Express + tRPC, porta 3000).** Único ponto que fala com `api.contact2sale.com`:
  o token C2S nunca é enviado ao dispositivo, o que também resolve CORS e evita expor o CRM a
  qualquer pessoa que inspecione o bundle. Middleware opcional `x-app-access` (código da equipa).
- **Base de dados gerida (Drizzle/MySQL).** `c2s_settings` (token cifrado em repouso com AES-256-GCM
  e chave derivada de `C2S_SETTINGS_KEY`/`MANUS_JWT_SECRET`), `feedback_entries` (rascunhos,
  simulações, envios e falhas).
- **Domínio partilhado (`shared/c2s/*`).** Tipos crus e normalizados, janelas temporais,
  filtros/busca, comparação de `prop_ref`, construção do payload de feedback. O mesmo código
  normaliza a resposta real da API e o conjunto de demonstração, que imita o payload documentado.

## Decisões de integração (fonte: docs-api-leads.c2sapp.com)

| Operação | Uso | Estado |
| --- | --- | --- |
| `GET /me` | validar token e mostrar empresa/sub-empresas | documentado, usado |
| `GET /leads` (`created_gte`, `created_lt`, `perpage` ≤ 50) | janelas 7/15/30 dias | documentado, usado |
| `GET /leads/:id` | detalhe | documentado, usado |
| Filtro por `prop_ref` na listagem | não existe na documentação | **pendente** — filtro no cliente sobre os leads carregados |
| Filtro por data da visita | não existe | **pendente** — a app usa data de criação e diz isso |
| `POST /leads/:id/create_message` | gravar feedback | **bloqueado** — a resposta devolve mensagem com `recipient_type: "Customer"`, não é nota interna |
| `POST /leads/:id/create_activity` (`send_push:false`) | alternativa a validar | **bloqueado** até validação com o responsável C2S |
| Cópia do texto para colar no C2S | caminho seguro hoje | disponível |

Envio real só é possível com `C2S_ALLOW_WRITE=true` no servidor **e** confirmação explícita no
ecrã de feedback. Por omissão o servidor recusa com `WRITE_DISABLED`.

## Estrutura

```
shared/c2s/types.ts      tipos crus (payload documentado) e normalizados
shared/c2s/normalize.ts  normalização tolerante de listagem e detalhe
shared/c2s/windows.ts    janelas 7/15/30, rótulos, datas ISO
shared/c2s/search.ts     busca textual, telefone, prop_ref, estado, vendedor
shared/c2s/feedback.ts   resumo estruturado + payloads create_message/create_activity
shared/demo/leads.ts     conjunto de demonstração no formato C2S
server/c2s/client.ts     fetch com timeout, mapeamento de erros C2S
server/c2s/token.ts      resolução do token (env ou BD cifrada)
server/c2s/service.ts    listagem paginada, detalhe, simulação, envio guardado
server/c2s/router.ts     procedimentos tRPC
server/db.ts             acesso a settings e histórico
app/(tabs)/*             Painel, Leads, Histórico, Integração
app/lead/[id].tsx        detalhe do lead
app/feedback/[id].tsx    composição, pré-visualização e simulação
components/              cartões, etiquetas, carimbo, timeline, seletor de janela
```

## Design

Movimento: **editorial de campo** — caderno de obra imobiliária, papel quente, tinta verde-musgo,
numeração grande e regras finas; nada de dashboard genérico azul.

- Princípios: densidade legível a uma mão; hierarquia por tipografia, não por caixas; estado sempre
  explícito (nunca esconder que algo é simulação); honestidade visual sobre pendências.
- Cor: papel `#F7F4EC`, tinta `#15201A`, musgo `#1B5E4B` como cor de marca (confiança de terreno,
  não “tech blue”), argila `#B26A1E` para tudo o que está pendente/bloqueado, vermelho-tijolo para erro.
- Layout: cabeçalho com wordmark e data; métricas em linha com numerais grandes e regra superior;
  listas em “folhas” com separadores hairline; detalhe em blocos etiquetados (`IMÓVEL`, `CLIENTE`).
- Elementos assinatura: **carimbo** inclinado para estados de simulação/bloqueio; **trilho** vertical
  com pontos para o histórico do lead; janelas 7/15/30 como abas numeradas.
- Interação: toque com feedback háptico, transições de opacidade curtas (120–180 ms), sem
  animações decorativas que atrasem o uso em campo.
- Tipografia: títulos em serifada do sistema (`Fonts.serif`) com tracking apertado; corpo em sans
  do sistema; etiquetas em maiúsculas pequenas com `letterSpacing` 1.2.
- Essência: o caderno de visitas do corretor, ligado ao CRM sem mentir sobre o que já está validado.
- Voz: direta e operacional — “O que ficou desta visita?”, “Isto ainda não grava no C2S.”
- Wordmark: “Fale Comigo” em serifada com um balão de fala cujo rabo desenha a inclinação de um
  telhado; cor assinatura musgo `#1B5E4B`.

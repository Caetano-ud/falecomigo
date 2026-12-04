# Fale Comigo

App móvel (Expo / React Native / TypeScript) para corretores e gestores imobiliários acompanharem
leads pós-visita do Contact2Sale (C2S) e registarem o feedback da visita.

- **Painel** — janelas de 7, 15 e 30 dias por data de criação, volume por estado e leads parados.
- **Leads** — pesquisa por cliente, filtro por `prop_ref`, estado e vendedor, ordenação.
- **Detalhe** — cliente, imóvel, vendedor, propostas, atividades, mensagens e histórico.
- **Feedback** — resumo estruturado, pré-visualização do payload e modo simulação obrigatório.
- **Ditado por voz** — microfone em "Pontos positivos", "Objeções" e "Próximo passo".
- **Registos** — rascunhos, simulações, cópias e envios, com estado.
- **Integração** — contrato usado, gate de escrita e pendências explícitas.

## Arrancar

```bash
pnpm install
pnpm db:push        # cria/atualiza as tabelas (users, c2s_settings, feedback_entries)
pnpm dev            # API na 3000 + Metro/Web na 8081
```

Sem token C2S a app arranca em **modo demonstração**, com 15 leads de exemplo no formato da API.

## Variáveis de ambiente

| Variável | Default | Função |
| --- | --- | --- |
| `C2S_API_TOKEN` | — | token gerado no C2S; tem prioridade sobre o guardado na app |
| `C2S_SETTINGS_KEY` | `MANUS_JWT_SECRET` | chave da cifra do token em repouso (AES-256-GCM) |
| `C2S_ALLOW_WRITE` | `false` | ativa o envio real do feedback para o C2S |
| `APP_ACCESS_CODE` | — | código de equipa exigido no header `x-app-access` |
| `C2S_API_BASE_URL` | `https://api.contact2sale.com/integration` | ambiente alternativo |

O token pode ser configurado no ecrã **Integração** da app: viaja uma vez por HTTPS, fica cifrado
no servidor e nunca é devolvido ao dispositivo (só `•••• 1234`).

## Estrutura

```
shared/c2s/        tipos, normalização, janelas, busca, formatação e feedback (usado por app e servidor)
shared/demo/       conjunto de demonstração no formato cru do C2S
server/c2s/        cliente HTTP, token/cifra, serviço e router tRPC
server/voice/      transcrição de áudio e router de voz
components/voice/  botão de ditado
server/db.ts       configuração e histórico (Drizzle/MySQL)
app/(tabs)/        Painel, Leads, Registos, Integração
app/lead/[id]      detalhe do lead
app/feedback/[id]  composição e simulação do feedback
components/        primitivas visuais, cartões, janelas e linha temporal
docs/              contrato de integração para a equipa de desenvolvimento
```

## Ditado por voz

O botão de microfone grava no dispositivo com `expo-audio` (incluído no Expo Go, sem build próprio) e
envia o áudio ao servidor, que transcreve com o modelo Whisper através do proxy interno de modelos
(`BUILT_IN_FORGE_API_URL`/`BUILT_IN_FORGE_API_KEY`, já injetados pela plataforma). Nenhum modelo de
fala corre no telemóvel e o áudio não é guardado: o texto transcrito é acrescentado ao campo e o
corretor revê antes de gravar.

Limites: 120 s por gravação no dispositivo (paragem automática), 180 s e cerca de 8 MB no servidor,
20 transcrições por 10 minutos por IP, língua forçada a português. Sem credenciais do proxy, o
`voice.status` devolve `available: false` e o botão aparece desativado com o motivo.

Pendente de validação: qualidade em pt-PT com ruído de obra/rua, e o comportamento em iOS com o
modo silencioso (o áudio é gravado, mas o telemóvel precisa de permissão de microfone concedida).

## Integração com o C2S

O contrato completo, as decisões e as pendências estão em
[`docs/c2s-integracao.md`](docs/c2s-integracao.md). Resumo:

- `GET /me`, `GET /leads` (`created_gte`/`created_lt`, `perpage` ≤ 50) e `GET /leads/:id` são usados.
- Filtro por `prop_ref` **não existe** na listagem: a app filtra sobre os leads carregados, no servidor, depois da paginação.
- A janela é por **data de criação**, não por data da visita (não documentada).
- `POST /leads/:id/create_message` cria mensagem com `recipient_type: "Customer"`; não é nota
  interna. `create_activity` cria atividade agendada. Ambos ficam **bloqueados** até validação.

## Verificação

```bash
pnpm check   # TypeScript
pnpm lint    # Expo lint
pnpm test    # Vitest: domínio (janelas, busca, normalização, feedback) + CORS
```

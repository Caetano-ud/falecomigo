# TODO — Fale Comigo

- [x] **Conexão C2S validada no servidor.** Token guardado apenas no servidor (AES-256-GCM em
  `c2s_settings`, ou `C2S_API_TOKEN` no ambiente); a API devolve só `•••• 1234`. “Validar ligação”
  chama `GET /me` e mostra empresa, `company_id` e sub-empresas. Erros 403/`not_authorized`, timeout
  e falha de rede têm mensagem própria. Sem token, a app entra em modo demonstração e di-lo no
  Painel e na Integração. Evidência: `server/c2s/token.ts`, `server/c2s/client.ts`,
  `tests/c2s-token.test.ts`, resposta real de `c2s.status`.
- [x] **Janelas de 7, 15 e 30 dias por data de criação.** `created_gte`/`created_lt` ISO 8601,
  `perpage=50`, até 6 páginas, com `total_count`, itens carregados e aviso de truncagem. A interface
  diz que a janela é por criação, não por data da visita. Evidência: `shared/c2s/windows.ts`,
  `server/c2s/service.ts`, `tests/domain.test.ts` (3 / 6 / 11 leads nas três janelas).
- [x] **Busca por código do imóvel (prop_ref).** Campo dedicado, comparação normalizada (maiúsculas,
  sem separadores, igualdade ou prefixo), sobre os leads carregados, com aviso de que a API não documenta o filtro
  e de que só alcança os leads carregados. Evidência: `shared/c2s/search.ts`, `app/(tabs)/leads.tsx`,
  testes de `matchesPropRef`.
- [x] **Lista de leads.** Pesquisa por nome, telefone (dígitos) e email; filtros por estado e
  vendedor; ordenação por criação (asc/desc) ou atualização; cartões com código, cliente, estado,
  vendedor, preço e tempo relativo. Evidência: `filterLeads`, `countByStatus`, `listSellers`.
- [x] **Detalhe do lead.** Cliente, imóvel (código, descrição, preço, bairro, cidade), vendedor,
  canal, origem, UTM, linha temporal do log, propostas, mensagens, atividades agendadas, etiquetas,
  ações de telefonar, email e abrir feedback. Evidência: `app/lead/[id].tsx`,
  `shared/c2s/normalize.ts`.
- [x] **Composição de feedback.** Interesse, nota 1–5, pontos positivos, objeções, próximo passo e
  data, etiquetas; resumo estruturado e payload JSON pré-visualizados. Evidência:
  `app/feedback/[id].tsx`, `shared/c2s/feedback.ts`.
- [x] **Modo simulação obrigatório.** A simulação confirma o lead com `GET /leads/:id` (leitura),
  verifica conteúdo, código do imóvel, próximo passo, gate de escrita e estratégia, e grava o
  resultado no histórico. Nenhum POST é executado.
- [x] **Bloqueio de escrita.** `create_message`/`create_activity` ficam inacessíveis sem
  `C2S_ALLOW_WRITE=true`: o router responde `412 PRECONDITION_FAILED` (confirmado por chamada
  direta). A app explica o motivo (`recipient_type: "Customer"`), sugere alternativas, copia o
  payload, permite partilhá-lo e guarda o texto como rascunho/copiado. O botão de envio só ativa
  depois de uma simulação.
- [x] **Modo demonstração.** 15 leads no formato C2S com datas relativas, propostas, atividades,
  mensagens, logs e UTM; percorrem as três janelas e todos os estados. Evidência:
  `shared/demo/leads.ts`, testes de janelas.
- [x] **Contrato de integração na app.** Página com base URL, autenticação, endpoints usados, filtros,
  paginação, exemplo de resposta de `GET /leads` e as três pendências (filtro por imóvel, data da
  visita, gravação interna). Evidência: `app/(tabs)/integration.tsx`, `docs/c2s-integracao.md`.
- [x] **Histórico persistente.** Tabela `feedback_entries` com rascunho, simulado, copiado, enviado
  e falhou; lista filtrável, expansível, com data, lead, código do imóvel, estratégia e resultado.
  Evidência: `drizzle/schema.ts`, `server/db.ts`, `app/(tabs)/history.tsx`.
- [x] **Ditado por voz.** Botão de microfone em "Pontos positivos", "Objeções" e "Próximo passo":
  grava com `expo-audio` (Expo Go, sem build nativo), para no limite, cancela, mostra o tempo e
  envia para o servidor, que transcreve com Whisper no proxy interno de modelos. O texto é
  acrescentado ao campo e revisto pelo corretor; a simulação anterior é invalidada. Evidência:
  `components/voice/VoiceButton.tsx`, `server/voice/transcribe.ts`, `tests/voice.test.ts`
  (transcrição WAV e M4A testada por HTTP com áudio pt-PT).
- [ ] **Pendente de validação: voz.** Qualidade em pt-PT com ruído ambiente, limitação de 20
  transcrições/10 min por IP, e o que fazer se o proxy de modelos não estiver disponível na
  publicação (alternativa: chave OpenAI própria no servidor).

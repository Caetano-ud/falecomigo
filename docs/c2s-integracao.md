# Fale Comigo — integração C2S para desenvolvimento

Complemento à documentação de dev: substitui os exemplos ilustrativos pela especificação real
publicada em <https://docs-api-leads.c2sapp.com/docs.html> e separa o que está provado do que
continua pendente.

## 1. Autenticação e leitura de leads

```
Base:   https://api.contact2sale.com/integration
Header: Authorization: Bearer {token}
```

| Operação | Uso na app | Estado |
| --- | --- | --- |
| `GET /me` | valida o token, devolve `company_name`, `company_id` e `sub_companies` | implementado |
| `GET /leads` | listagem com `created_gte`, `created_lt`, `perpage` (máx. 50), `page`, `sort` | implementado |
| `GET /leads/:id` | detalhe pelo **ID criptografado** (`id`), não pelo `internal_id` | implementado |

Falha de autenticação devolve `403 {"error":"not_authorized"}` — a app traduz para uma mensagem
própria e mantém o token anterior intacto.

**O token nunca vai para o dispositivo.** Fica em `C2S_API_TOKEN` (ambiente) ou cifrado com
AES-256-GCM na tabela `c2s_settings`. A app só vê `•••• 1234`. Isto resolve três problemas de uma
vez: CORS, exposição do CRM no bundle e rotação de credencial sem publicar a app.

## 2. Janelas de 7, 15 e 30 dias

`created_gte` / `created_lt` são ISO 8601 e filtram pela **data de criação do lead**:

```
GET /leads?page=1&perpage=50&created_gte=2026-11-27T02:25:48.429Z&created_lt=2026-12-04T02:25:48.429Z&sort=-created_at
```

A paginação traz `pagination.total_count` e `total_pages`; a app carrega até 6 páginas (300 leads)
e sinaliza truncagem na interface.

**Limite conhecido:** não há filtro documentado pela data da visita. Um lead criado há 45 dias que
visitou ontem não aparece na janela de 7 dias. É uma decisão de produto, não um bug — está escrita
na interface.

## 3. Busca por imóvel (`prop_ref`)

A relação de parâmetros de `GET /leads` não inclui `prop_ref`. A app filtra sobre os leads já carregados (função partilhada, executada no servidor depois da
paginação), com normalização (maiúsculas, sem separadores) e comparação por igualdade ou
prefixo — `ECO-1` encontra `ECO-101`, mas `101` não encontra `ECO-1101`.

Consequências a aceitar enquanto isto não for validado com o C2S:

- só encontra imóveis dentro da janela e das páginas carregadas;
- não serve para “quem visitou este imóvel?” quando o lead é mais antigo do que a janela.

## 4. Gravação do feedback — por que continua bloqueada

`POST /leads/:id/create_message` cria uma **mensagem** no lead. O exemplo de resposta documentado
devolve `sender_type: "SysUser"` e `recipient_type: "Customer"` — ou seja, é uma mensagem dirigida
ao cliente, não uma nota interna. Colocá-la em produção como “inserir feedback no histórico” pode
comunicar ao cliente algo que era para uso interno.

`POST /leads/:id/create_activity` cria uma **atividade agendada** (`type: {activity: true}`,
`send_push: false`), visível no log e para o vendedor. É o candidato mais próximo de um registo
interno, mas ainda não foi validado: exige data, entra na agenda do vendedor e pode gerar notificação.

Até validação, o servidor recusa qualquer escrita (`412 PRECONDITION_FAILED`) e a app oferece:

1. texto estruturado copiado para a observação do lead, dentro do C2S;
2. rascunho/simulação guardados no histórico da app;
3. payload `create_message` / `create_activity` pronto para inspeção.

## 5. Ligar a escrita (só depois da validação)

```
C2S_ALLOW_WRITE=true
```

Com a flag ligada, o ecrã de feedback passa a permitir “Enviar para o C2S”, sempre depois de uma
simulação e com confirmação explícita. O estado de cada tentativa (`sent` / `failed`) fica no
histórico com a resposta do C2S.

Checklist antes de ativar:

- [ ] Confirmar com o C2S se `create_message` dispara envio ao cliente (WhatsApp/email) e com que `from`.
- [ ] Confirmar se `create_activity` com `send_push:false` fica apenas no log.
- [ ] Testar com um lead de teste, não com um cliente real.
- [ ] Definir quem pode usar a app (`APP_ACCESS_CODE`) e se o token deve ser de um utilizador dedicado.

## 6. Variáveis de ambiente

| Variável | Obrigatória | Função |
| --- | --- | --- |
| `C2S_API_TOKEN` | não | token gerado no C2S; tem prioridade sobre o guardado na app |
| `C2S_SETTINGS_KEY` | recomendada | chave da cifra do token em repouso; sem ela usa `MANUS_JWT_SECRET` |
| `C2S_ALLOW_WRITE` | não | `true` ativa o envio real (default: bloqueado) |
| `APP_ACCESS_CODE` | recomendada | código de equipa exigido em cada pedido do proxy |
| `C2S_API_BASE_URL` | não | permite apontar para um ambiente de teste |

## 7. O que ficou pendente de validação (fora da app)

- filtro por `prop_ref` no servidor;
- filtro por data da visita;
- semântica interna de `create_message` e `create_activity`;
- limites de rate limit da API de integração (não documentados);
- comportamento de `GET /leads` com mais de 300 leads numa janela de 30 dias.

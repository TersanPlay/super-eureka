# CRO — Códigos de Recuperação Offline

## Origem, alcance e decisões

Este documento registra **todo o planejamento funcional** da conversa “Planejamento de OTP offline” (10/12/2026) e sua evolução. A primeira proposta descrevia códigos diários de **6 dígitos**; a solicitação posterior tornou o **email cadastrado parte dos parâmetros criptográficos** e substituiu o formato por **8 dígitos numéricos**. Quando há conflito, a alteração posterior prevalece. Os exemplos de seis dígitos da primeira resposta são históricos, não valores válidos na aplicação.

O usuário pediu recuperação de senha sem email, SMS ou autenticador externo: o titular informa nome cadastrado, email cadastrado e o código indicado no PDF individual cuja janela de validade inclui a data atual. O servidor usa o fuso configurado (por padrão, Belém), consome o código e concede uma sessão curta para escolher nova senha. O ciclo padrão cobre um ano e pode ser configurado de um a cinco anos. Nome e email são **identificadores**, não fatores independentes; por isso o mecanismo é **recuperação offline**, e não “autenticação de dois fatores”.

O sistema atual tem campo `users.name`, mas não um `username` separado. Neste projeto, “nome de usuário” do plano significa o **nome cadastrado** até que exista uma decisão explícita para introduzir um identificador próprio. O PDF é uma credencial sensível: quem obtiver o arquivo e sua senha pode conhecer todos os códigos futuros daquele ciclo.

## 1. Regras de funcionamento consolidadas

| Regra | Decisão final |
| --- | --- |
| Mecanismo | Código de recuperação offline por data |
| Identificação | Nome e email cadastrados, mais ID interno do usuário |
| Código | Numérico, de 8 a 12 dígitos por ciclo, inclusive zeros à esquerda; o padrão para novos ciclos é oito |
| Vigência de cada código | Dias civis definidos quando o ciclo é emitido (1–7), contando a data impressa; padrão um dia, no fuso configurado (padrão `America/Belem`). O valor fica persistido no ciclo. |
| Data confiável | Apenas o relógio do servidor |
| Ciclo | Um ano a partir da emissão por padrão; configurável entre um e cinco anos |
| Chave | 256 bits aleatórios, exclusivos por ciclo |
| Reutilização | Proibida; consumo atômico no banco |
| Erros | Até cinco falhas por email normalizado e IP numa janela móvel de 30 minutos por padrão; limite global fixo de 100 pedidos na mesma janela |
| Documento | PDF A4 individual; a criptografia pode ser desativada por configuração |
| Dependência externa | Nenhuma para gerar ou validar códigos |

O intervalo de um ciclo é `[starts_on, ends_before)`: a data inicial entra e a data final é exclusiva. Por exemplo, a emissão em 10/12/2026 cobre até 09/12/2027; a renovação ocorre em 10/12/2027.

## 2. Fluxo de redefinição

1. O titular abre **Esqueci minha senha**.
2. Informa nome cadastrado, email cadastrado e o código cuja janela de validade inclui **hoje**. Com um dia, isso corresponde somente à data impressa; com valor maior, o mesmo código pode ser usado nos dias civis seguintes, até a última data válida impressa no PDF. A duração usada é a que foi gravada naquele ciclo, não a configuração atual. A interface mostra a data de referência e o fuso do servidor.
3. O backend verifica os dados e o código, registra a tentativa e aplica os limites de taxa sem revelar se uma conta existe.
4. Em caso válido, o código é consumido em transação e é criada uma sessão de redefinição de uso único com duração inicial de **cinco minutos**, configurável.
5. O titular informa e confirma a nova senha.
6. O backend consome a sessão, altera a senha e invalida todas as sessões anteriores. A aplicação pede novo login; não autentica automaticamente.

Falhas devem ter mensagem pública genérica. O bloqueio temporário atinge a **recuperação**, não o login convencional.

## 3. Interface pública

A página deve apresentar o nome cadastrado, email cadastrado, campo numérico que aceite de 8 a 12 dígitos e instrua a pessoa a usar o tamanho impresso no próprio PDF, data de referência do fuso configurado, explicação de como consultar o PDF e como a data impressa determina sua janela de validade, erros genéricos e etapa de nova senha/confirmar senha. O tamanho e a duração configurados aplicam-se a **novos ciclos**; ciclos já emitidos mantêm ambos os valores gravados quando foram criados. Os valores `codeLength` e `validityDays` enviados pela configuração pública descrevem novos ciclos e não devem ser usados para rejeitar códigos válidos de PDFs anteriores nem para exibir a duração do ciclo já emitido. O exemplo visual da primeira proposta mostrava seis dígitos; esse valor foi substituído por oito como padrão. A data enviada pelo navegador jamais seleciona o código validado: ela é apenas orientação visual. Quando a recuperação está desativada ou a configuração não pode ser consultada, o formulário de código não pode ser enviado.

## 4. Algoritmo e unicidade

Para cada data, o servidor combina, de forma **padronizada e inequívoca**, ID interno do usuário, nome cadastrado, email cadastrado, ano, mês, dia, UUID do ciclo e contador de colisão. A chave aleatória de 256 bits é a chave do **HMAC-SHA256**. A saída é convertida para inteiro decimal e preenchida à esquerda ao tamanho `N` gravado no ciclo (`8` a `12` dígitos; padrão `8`). O contador muda apenas se um código se repetir na lista; seu valor e o tamanho do código precisam persistir para o PDF reproduzir exatamente o código cujo hash foi gravado.

```text
codigo = decimal8(HMAC-SHA256(
  segredo_do_ciclo,
  serializar(ID, nome, email, ano, mes, dia, UUID_ciclo, contador)
))
```

O email e o nome **não substituem** o segredo. O gerador deve impedir duplicatas no mesmo ciclo e entre o ciclo novo e o **imediatamente anterior**. A verificação armazena somente hash protegido por chave mantida fora do banco; o segredo do ciclo é armazenado criptografado.

Exemplo histórico da conversa: emissão em 10/12/2026, usuário `usuario.exemplo`, email `usuario@exemplo.com.br`, um código diferente em cada linha do PDF, cobrindo 10/12/2026 a 09/12/2027. Os valores de exemplo nunca são códigos reais.

## 5. PDF individual

O documento implementado é A4, com **uma página por mês** e grade de quatro colunas. Cada página traz ícone de segurança, título “Códigos de recuperação de senha”, indicação “Documento individual e confidencial”, usuário, email, identificação do documento (exemplo `REC-2026-000125`), início e fim da vigência, fuso horário, data inicial e código numérico com o tamanho daquele ciclo (8–12 dígitos). Também informa até qual data civil aquele código pode ser usado: a data impressa e os dias seguintes definidos em `RECOVERY_CODE_VALIDITY_DAYS`. Com o padrão `1`, expira ao fim da data impressa; valores maiores estendem a validade pelo número total de dias configurado, inclusive a data impressa. Alterar `RECOVERY_CODE_LENGTH` afeta ciclos novos; PDFs existentes continuam mostrando e usando os códigos no tamanho com que foram emitidos. A faixa do mês usa o formato “DEZEMBRO — 2026”; o rodapé reúne as orientações de segurança e a paginação. A paleta segue o Design System do SGE: verde institucional `#0f766e`, verde escuro `#193b3a`, superfícies `#e9f1ee` e bordas `#dce7e1`. Se a criptografia estiver ativa, a senha do PDF deve ser distinta da senha da conta e guardada separadamente.

Somente uma sessão autenticada, com **confirmação recente da identidade**, pode gerar ou baixar o documento. Não há URL pública para o PDF nem armazenamento em texto puro dos códigos. Respostas do documento devem impedir cache. Quem perder ou tiver o PDF roubado deve poder revogar o ciclo imediatamente e emitir outro documento.

## 6. Ciclo anual e aviso

1. Na emissão inicial, criar segredo, ciclo, códigos e PDF individual.
2. O número de dias definido em `RECOVERY_RENEWAL_NOTICE_DAYS` antes do vencimento (padrão **30 dias**), mostrar aviso interno ao titular.
3. Permitir obter **antecipadamente** o PDF do próximo ciclo, sem cortar o acesso ao ciclo vigente antes do prazo.
4. Quando a renovação automática estiver habilitada, no vencimento ativar novo ciclo com segredo novo e disponibilizar o novo documento. A revogação explícita do ciclo anterior é controlada por `RECOVERY_REVOKE_PREVIOUS_CYCLE`; mesmo sem ela, o ciclo anterior deixa de aceitar códigos na data de vencimento original.
5. Fazer renovação e revogação em transação. A renovação manual invalida imediatamente os códigos do ciclo atual, inclusive se `RECOVERY_REVOKE_PREVIOUS_CYCLE=false`.
6. Se o servidor estiver desligado no dia, regularizar no reinício. A verificação agendada deve ocorrer **diariamente**.

O sistema não envia email. “Notificação” neste plano significa aviso dentro da aplicação. A emissão antecipada precisa diferenciar ciclo **futuro** de ciclo **ativo** no banco e no painel; baixar novamente o PDF do ciclo atual não satisfaz este requisito.

## 7. Dados

A conversa propôs quatro tabelas. O projeto também precisa de auditoria:

| Tabela | Responsabilidade |
| --- | --- |
| `recovery_cycles` | Usuário, UUID, segredo criptografado, início/fim, situação, emissão/revogação e identidade vinculada |
| `recovery_codes` | Data, hash do código, contador de colisão, marca de uso e vínculo com ciclo |
| `recovery_attempts` | Tentativas, janela de limitação, identificador e IP protegidos, sucesso/falha e motivo sem divulgar códigos |
| `password_reset_sessions` | Hash do token de redefinição, usuário/ciclo, expiração, consumo e criação |
| `recovery_audit` | Emissão, download, renovação, revogação, validação e redefinição, sem senhas ou códigos |

Os nomes físicos podem variar dos nomes ilustrativos do plano se as mesmas garantias forem preservadas. Toda migração deve preservar `apps/backend/escola.db`.

## 8. Painel de gerenciamento — requisito completo

O painel **“Segurança e recuperação de senha”** é individual e deve ficar em uma página autenticada própria (`/dashboard/recuperacao`), acessível pela navegação principal. A tela pública `/esqueci-senha` permanece separada e serve para validar os dados e o código e concluir a redefinição. O painel deve mostrar, em linguagem simples:

| Informação | Exibição esperada |
| --- | --- |
| Situação do ciclo | Ativo, próximo do vencimento, vencido, revogado ou sem documento |
| Códigos gerados | Um por data civil do ciclo vigente; 365 ou 366 no ciclo padrão de um ano |
| Códigos utilizados | Contagem real de códigos consumidos |
| Próxima renovação | Data civil do fuso configurado |
| Documento de recuperação | PDF, período do ciclo e informação de que é protegido |
| Aviso | Alerta interno quando faltar até 30 dias; necessidade de guardar o próximo PDF |

As ações são: gerar/baixar PDF protegido após confirmar senha atual; preparar/baixar antecipadamente o PDF do próximo ciclo; renovar manualmente; **revogar imediatamente** por perda ou roubo, com confirmação de identidade e aviso claro sobre a inutilização do PDF anterior; e consultar o histórico de recuperação. O histórico mostra somente tipos de evento e datas do usuário autenticado; nenhum código ou segredo aparece no painel ou na resposta de status.

O painel foi ampliado para expor contagens, aviso, estados do ciclo, revogação e documento antecipado. O rótulo da situação deriva agora do estado da API (`active`, `renewal_due`, `expired`, `revoked` ou `not_issued`), sem tratar ciclo expirado/revogado como ativo.

## 9. Controles obrigatórios

- Código único por usuário, data e ciclo, sem valor universal.
- Código em hash protegido; segredo criptografado; chave mestra fora do SQLite.
- Unicidade dentro do ciclo e frente ao ciclo imediatamente anterior.
- Limites de tentativas por conta/identidade, IP **e globalmente**; a proteção não pode derrubar o login normal. Os limites podem ser ajustados, mas não desligados por configuração.
- Consumo atômico, sessão temporária de cinco minutos e revogação de JWTs anteriores após redefinição.
- Respostas que não enumerem contas e auditoria de emissões, downloads, tentativas, trocas e revogações sem registrar segredos.
- Revogação imediata em caso de perda/roubo do PDF; a renovação manual também invalida imediatamente o ciclo anterior.
- Confirmação de identidade antes de mudar nome/email cadastrados; essas mudanças invalidam e reemitem o ciclo.
- Desativação da conta revoga códigos. Troca normal de senha preserva o ciclo, salvo suspeita de comprometimento.

Esses controles devem ser confrontados com o [guia de recuperação de senha da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), sobretudo mensagens uniformes, limitação de tentativas, consumo único e sessões anteriores.

## 10. Configuração centralizada

As regras operacionais são lidas de `apps/backend/.env` no início do backend e validadas antes de a API iniciar. Os valores abaixo são os padrões distribuídos em `.env.example`; valores inválidos ou combinações incompatíveis impedem a inicialização em vez de deixar o CRO parcialmente configurado.

| Variável | Padrão | Valores aceitos e efeito |
| --- | --- | --- |
| `OFFLINE_RECOVERY_ENABLED` | `true` | `true` ou `false`; controla a disponibilidade do CRO. Desativado, não aceita novas redefinições pelo mecanismo. |
| `RECOVERY_CODE_LENGTH` | `8` | Inteiro de `8` a `12`; define o tamanho numérico de novos ciclos, incluindo zeros à esquerda. O tamanho fica gravado em cada ciclo: PDFs e códigos já emitidos mantêm seu tamanho anterior. A tela pública aceita todo o intervalo suportado e orienta a pessoa a seguir o tamanho impresso em seu PDF. |
| `RECOVERY_CODE_VALIDITY_DAYS` | `1` | Inteiro de `1` a `7`; define a duração total em dias de cada código para novos ciclos, contando a data impressa. Valores maiores que `1` estendem a aceitação aos dias civis seguintes. A duração fica gravada no ciclo; PDFs já emitidos conservam suas datas originais de validade. |
| `RECOVERY_CYCLE_VALIDITY_YEARS` | `1` | Inteiro de `1` a `5`; duração do ciclo e da lista emitida. |
| `RECOVERY_AUTO_RENEWAL` | `true` | `true` ou `false`; habilita a preparação automática do próximo ciclo. |
| `RECOVERY_RENEWAL_NOTICE_DAYS` | `30` | Inteiro de `0` a `180`; antecedência do aviso interno no painel. |
| `RECOVERY_REVOKE_PREVIOUS_CYCLE` | `true` | `true` ou `false`; controla a revogação explícita na renovação automática. Com `false`, os códigos ainda expiram na data original do ciclo. A renovação manual invalida imediatamente os códigos antigos independentemente desta opção. |
| `RECOVERY_MAX_ATTEMPTS` | `5` | Inteiro de `1` a `100`; máximo de falhas por email normalizado e por IP na janela móvel. Ao atingir o limite, novos pedidos recebem HTTP `429` até as falhas antigas saírem da janela. O limite global de `100` pedidos na mesma janela permanece fixo no servidor. |
| `RECOVERY_LOCKOUT_MINUTES` | `30` | Inteiro de `1` a `1440`; tamanho em minutos da janela móvel usada para contar falhas por email e IP e para aplicar o limite global. |
| `RECOVERY_SESSION_MINUTES` | `5` | Inteiro de `1` a `60`; duração da sessão temporária de redefinição após validar o código. |
| `RECOVERY_TIMEZONE` | `America/Belem` | Identificador de fuso IANA válido; determina datas dos códigos, fim das janelas de validade, vencimentos, avisos e datas mostradas no painel. A alteração muda a referência de data do sistema; baixe novamente os PDFs ativos para que exibam o fuso atualizado. |
| `RECOVERY_ALGORITHM` | `HMAC-SHA256` | Somente `HMAC-SHA256` é aceito nesta versão; outros valores são rejeitados na inicialização. |
| `RECOVERY_PDF_ENABLED` | `true` | `true` ou `false`; controla geração e download do documento PDF. |
| `RECOVERY_PDF_ENCRYPTION` | `true` | `true` ou `false`; com `false`, o PDF é emitido sem senha e qualquer pessoa com o arquivo pode ler os códigos. |
| `RECOVERY_AUDIT_LOG_ENABLED` | `true` | `true` ou `false`; com `false`, os eventos do CRO deixam de ser gravados no histórico de auditoria. |

`RECOVERY_MASTER_KEY` é configurada separadamente em `apps/backend/.env`: exatamente 64 caracteres hexadecimais (256 bits). Ela é obrigatória quando o CRO está habilitado, nunca deve ser incluída no controle de versão, enviada à interface ou registrada em logs. O `.env.example` contém somente um marcador, não uma chave utilizável. A configuração pública expõe apenas os dados não secretos necessários à interface, como habilitação, parâmetros dos novos ciclos e fuso. As opções de criptografia, auditoria e revogação anterior só são retornadas na rota autenticada de situação do próprio usuário, para explicar os efeitos ativos no painel.

As variáveis históricas `RECOVERY_CODE_NUMERIC_ONLY`, `RECOVERY_INCLUDE_USER_ID`, `RECOVERY_INCLUDE_USERNAME`, `RECOVERY_INCLUDE_EMAIL`, `RECOVERY_INCLUDE_YEAR`, `RECOVERY_INCLUDE_MONTH`, `RECOVERY_INCLUDE_DAY`, `RECOVERY_SECRET_BITS`, `RECOVERY_UNIQUE_DAILY_CODES`, `RECOVERY_SINGLE_USE`, `RECOVERY_REGENERATE_ON_EMAIL_CHANGE`, `RECOVERY_REGENERATE_ON_USERNAME_CHANGE` e `RECOVERY_ROTATE_SECRET_ON_RENEWAL` não fazem parte da configuração implantada. Essas propriedades permanecem invariantes de segurança ou não se aplicam ao modelo atual; não devem ser adicionadas ao `.env` como controles suportados.

## 11. Nomenclatura do mecanismo

Nome de produto e de interface: **CRO — Códigos de Recuperação Offline**. Equivalente em inglês: **DRC — Daily Recovery Codes**. Utilizar “CRO” no título do painel, nas instruções do PDF e na documentação; na primeira menção, escrever o nome por extenso. Evitar chamar o recurso de “duplo fator”, “2FA”, “MFA” ou “TOTP”: os identificadores não são fatores independentes e o algoritmo diário é personalizado, embora use HMAC-SHA256.

## 12. Limitações e alternativa

O PDF concentra os códigos futuros do ciclo (um ano por padrão) e deve ser tratado como credencial. Oito dígitos representam **100 milhões** de valores possíveis, ou cerca de **26,6 bits**; doze dígitos representam cerca de **39,9 bits**. O [NIST SP 800-63B-4, seção Saved Recovery Codes](https://pages.nist.gov/800-63-4/sp800-63b/events/#saved-recovery-codes), exige pelo menos **64 bits aleatórios** para um código salvo de recuperação. O CRO de 8–12 dígitos é um mecanismo personalizado e **não deve ser apresentado como código salvo de recuperação conforme esse requisito**. Limitação de tentativas, guarda física segura e revogação são indispensáveis. O CRO **não é MFA**. Para contas administrativas, o planejamento recomendou ainda um PIN independente ou outro autenticador. Deve existir um procedimento institucional **presencial**, separado do fluxo online, para quem perder tanto o acesso quanto o documento; este procedimento requer definição operacional da escola.

## 13. Evolução da segunda mensagem

A segunda resposta da conversa tinha sete seções: (1) regras de geração, (2) algoritmo com nome/email, (3) exemplo de PDF, (4) invalidação por alterações cadastrais, (5) comparação 6/8 dígitos, (6) variáveis de configuração atualizadas e (7) arquitetura local. Ela **atualizou**, mas não apagou, as seções 8 a 12 da primeira resposta. Em particular, painel, nomenclatura, limites globais, auditoria, aviso de 30 dias e antecipação do PDF continuam requisitos.

## 14. Rastreamento no projeto

| Parte | Código principal | Critério de aceite |
| --- | --- | --- |
| Algoritmo, ciclo, PDF, uso único e reset | `apps/backend/src/services/offlineRecovery.js` | Teste isolado gera PDF, extrai código de hoje e redefine uma vez |
| API de recuperação, status e documento | `apps/backend/src/routes/auth.js` | Autenticada para PDF; pública sem enumeração para validação |
| Histórico individual | `apps/backend/src/routes/auth.js` e `apps/backend/src/services/offlineRecovery.js` | Somente eventos e datas do usuário autenticado; sem códigos ou segredos |
| Persistência/migrações | `apps/backend/src/database/schema.js` | Preserva banco existente e chaves |
| Invalidação de sessão | `apps/backend/src/middleware/auth.js` | JWT anterior à troca rejeitado |
| Mudanças de identidade | `apps/backend/src/routes/users.js` | Confirmação de identidade e invalidação do ciclo |
| Página autenticada de gestão | `apps/frontend/src/app/dashboard/recuperacao/page.js` | Rota própria, instruções e painel pessoal |
| Navegação | `apps/frontend/src/components/layout/Sidebar.jsx` | Acesso próprio para usuários autenticados |
| Atalho nas configurações | `apps/frontend/src/app/dashboard/configuracoes/page.js` | Direciona para a página dedicada |
| Página pública de redefinição | `apps/frontend/src/app/(auth)/esqueci-senha/page.js` | Nome, email, código de 8–12 dígitos conforme o PDF do ciclo, data do fuso configurado, nova senha |
| Painel individual | `apps/frontend/src/components/RecoveryCodesPanel.jsx` | Campos e ações de gestão definidos na seção 8 |

## 15. Implementação e verificações executadas

As funcionalidades descritas nas seções 1–14 foram implementadas nos arquivos rastreados acima. A página autenticada de gestão usa o exemplo de painel da seção 8 e acrescenta instruções em três passos alinhadas aos exemplos de fluxo e formulário da seção 3; a página pública de redefinição continua separada. A conferência incluiu testes de integração em banco temporário isolado (sem apagar nem recriar `apps/backend/escola.db`): emissão e download de PDF protegido; extração do código diário de oito dígitos; redefinição de senha com consumo do código; rejeição do JWT anterior; renovação manual; revogação emergencial; alteração de nome com confirmação da senha e invalidação da sessão/ciclo; preparação do PDF futuro dentro da janela de aviso; e simulação da transição de ciclo. Foi verificado também que o PDF abre somente com a senha definida.

Verificações de código executadas: `node --check` nos arquivos JavaScript de backend alterados, ESLint nos arquivos de interface alterados e `npm run build:frontend`. A saída PDF foi gerada em banco temporário, confirmou senha e 13 páginas A4 para o ciclo anual e teve a primeira página renderizada para revisão visual. O lint global do frontend ainda apresenta 33 erros anteriores a estas mudanças, fora dos arquivos alterados. O projeto não dispõe de framework de testes automatizados; portanto, os testes de fluxo foram executados manualmente contra instâncias temporárias. O agendador diário foi inspecionado e a renovação de fronteira foi simulada por datas no banco temporário, sem aguardar 24 horas reais.

### Atualização da configuração centralizada (10/12/2026)

A centralização foi implementada com validação no início do backend, migração compatível para armazenar tamanho e duração por ciclo, rota pública de metadados sem segredos e status autenticado para mostrar as opções de PDF, auditoria e renovação. `RECOVERY_MASTER_KEY` continua separada e obrigatória quando o CRO está ativo. As regras de faixa e os efeitos operacionais estão detalhados na seção 10.

A validação usou banco temporário isolado. Foram verificados: migração de ciclo legado para 8 dígitos e um dia; manutenção de tamanho e validade de ciclo existente após alterar o ambiente; novo ciclo com tamanho, validade e vigência configuráveis; aceitação de código na janela de três dias e consumo único; sessão de redefinição configurada; limite de tentativas com resposta `429`; renovação manual imediata; renovação automática com revogação explícita desligada; PDF com e sem criptografia; auditoria desligada sem novas gravações; emissão de PDF desligada; e CRO desligado sem chave mestra. Também passaram `node --check`, ESLint nos arquivos frontend alterados, build Next.js e as rotas locais de saúde, metadados e redefinição (`HTTP 200`). O banco local não foi usado nos testes de fluxo.

Permanecem como decisões operacionais da instituição, e não como funcionalidades prontas: um fator independente adicional para contas administrativas e o procedimento presencial de recuperação se a pessoa perder o acesso e o PDF. O CRO de 8–12 dígitos mantém as limitações de entropia já registradas na seção 12 e não deve ser apresentado como MFA ou como código salvo compatível com o requisito de 64 bits aleatórios do NIST.

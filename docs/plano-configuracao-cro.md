# Configuração centralizada do CRO

Centralizar as regras do CRO em variáveis de ambiente para que a escola possa ajustar o mecanismo com parâmetros claros e validados. O código atual permanece com **8 dígitos**, conforme a decisão mais recente do usuário.

## Em escopo

- Implementar um módulo único para ler e validar as configurações no início da API.
- Ligar as configurações ao gerador e validador de códigos, vigência dos ciclos, renovação e aviso, limites de tentativas, sessão de redefinição, fuso horário, emissão e criptografia do PDF e auditoria.
- Disponibilizar no `.env.example` os valores inicialmente definidos:

  ```env
  OFFLINE_RECOVERY_ENABLED=true
  RECOVERY_CODE_LENGTH=8
  RECOVERY_CODE_VALIDITY_DAYS=1
  RECOVERY_CYCLE_VALIDITY_YEARS=1
  RECOVERY_AUTO_RENEWAL=true
  RECOVERY_RENEWAL_NOTICE_DAYS=30
  RECOVERY_REVOKE_PREVIOUS_CYCLE=true
  RECOVERY_MAX_ATTEMPTS=5
  RECOVERY_LOCKOUT_MINUTES=30
  RECOVERY_SESSION_MINUTES=5
  RECOVERY_TIMEZONE=America/Belem
  RECOVERY_ALGORITHM=HMAC-SHA256
  RECOVERY_PDF_ENABLED=true
  RECOVERY_PDF_ENCRYPTION=true
  RECOVERY_AUDIT_LOG_ENABLED=true
  ```

- Manter `RECOVERY_MASTER_KEY` separada dessas regras operacionais, como segredo de 256 bits fora do controle de versão.
- Atualizar a documentação CRO para explicar valores aceitos, efeitos e variáveis que não podem enfraquecer garantias de segurança.
- Informar pela API os parâmetros seguros necessários à interface. A página pública aceita de 8 a 12 dígitos e orienta a pessoa a seguir o tamanho e as datas do PDF. Cada ciclo grava o tamanho e a duração de validade usados ao ser emitido; mudar as configurações afeta novos ciclos e não invalida silenciosamente documentos existentes.
- Permitir `false` para `RECOVERY_PDF_ENCRYPTION`, `RECOVERY_AUDIT_LOG_ENABLED` e `RECOVERY_REVOKE_PREVIOUS_CYCLE`; documentar os efeitos. Em renovação manual antecipada, os códigos do ciclo anterior são invalidados imediatamente, mesmo que a opção de revogação esteja desativada. Na renovação automática, desativar a opção impede a revogação explícita do ciclo anterior; seus códigos ainda deixam de ser aceitos na data de vencimento original.

## Comportamento atual

- A configuração operacional CRO é carregada e validada em `apps/backend/src/config/offlineRecovery.js`; `RECOVERY_MASTER_KEY` permanece separada e é exigida na inicialização somente quando o CRO está habilitado.
- O padrão é código numérico de 8 dígitos. O tamanho e a duração do código ficam salvos por ciclo; configurações novas se aplicam aos próximos ciclos. O esquema existente recebe colunas com padrões compatíveis com ciclos antigos (8 dígitos e 1 dia).
- Tentativas falhas são limitadas por email normalizado e IP na janela móvel configurada; há também um teto global fixo de 100 pedidos por janela.
- Renovação automática, aviso, revogação de ciclos expirados, validade anual, fuso horário e duração da sessão de redefinição passam a usar as opções validadas. A renovação manual encerra imediatamente o ciclo anterior, mesmo se a revogação explícita estiver desativada.
- Geração de PDF, criptografia e auditoria seguem suas opções; os estados desativados são informados na interface autenticada.

## Faixas aceitas

- `RECOVERY_CODE_LENGTH`: inteiro entre 8 e 12; aplica-se a novos ciclos.
- `RECOVERY_CODE_VALIDITY_DAYS`: inteiro entre 1 e 7; duração inclusiva a partir da data impressa, gravada em novos ciclos.
- `RECOVERY_CYCLE_VALIDITY_YEARS`: inteiro entre 1 e 5.
- `RECOVERY_RENEWAL_NOTICE_DAYS`: inteiro entre 0 e 180.
- `RECOVERY_MAX_ATTEMPTS`: inteiro entre 1 e 100.
- `RECOVERY_LOCKOUT_MINUTES`: inteiro entre 1 e 1440; janela móvel de contagem, não um temporizador iniciado após a última falha.
- `RECOVERY_SESSION_MINUTES`: inteiro entre 1 e 60.
- `RECOVERY_TIMEZONE`: fuso IANA válido. Mudá-lo altera a referência de data do sistema; os PDFs ativos devem ser baixados novamente após a mudança.
- `RECOVERY_ALGORITHM`: apenas `HMAC-SHA256` é aceito.
- Flags booleanas aceitam apenas `true` ou `false`. `false` em criptografia de PDF remove a senha do arquivo; em auditoria interrompe a gravação de eventos; em renovação automática desativa a preparação automática do próximo ciclo; em revogação automática deixa os ciclos anteriores expirarem pela data original.

## Decisões acordadas

- **Tamanho do código:** 8 dígitos. A lista antiga trazia 6, mas a conversa posterior mudou para 8 e o usuário confirmou 8 nesta revisão.
- **Valores iniciais:** os valores listados em “Em escopo” são os parâmetros que devem constar como configuração inicial.
- **Opções de segurança:** o usuário escolheu permitir `false` para criptografia do PDF, auditoria e revogação do ciclo anterior. Sem criptografia, o PDF não terá senha; sem auditoria, eventos de recuperação não serão registrados. Em renovação manual antecipada, o usuário decidiu invalidar o ciclo anterior imediatamente. Na renovação automática, `RECOVERY_REVOKE_PREVIOUS_CYCLE=false` impede a revogação explícita, mas os códigos antigos expiram na data já definida para o ciclo.

## Critérios de conclusão

- Todas as variáveis em escopo são carregadas de uma única fonte, têm validação de tipo e faixa e afetam o comportamento correspondente.
- Valores inválidos ou configurações incompatíveis são rejeitados com erro claro na inicialização, sem iniciar a recuperação em estado parcial.
- `RECOVERY_CODE_LENGTH=8` produz códigos novos de 8 dígitos; códigos de ciclos anteriores preservam o tamanho original, e a interface pública aceita o intervalo suportado sem rejeitar PDFs já emitidos.
- Alterar tamanho ou duração de validade não muda códigos nem validade de ciclos existentes; os novos valores passam a valer em ciclos novos.
- Alterações de validade, janela de tentativas, sessão, fuso, ciclo e aviso são refletidas no comportamento, não apenas documentadas.
- Desativar criptografia gera PDF sem senha; desativar auditoria deixa de gravar eventos; a renovação manual invalida imediatamente o ciclo anterior, e a renovação automática respeita `RECOVERY_REVOKE_PREVIOUS_CYCLE` sem permitir uso de códigos após o vencimento original.
- `.env.example` e a documentação explicam cada variável; nenhum segredo real é registrado ou versionado.
- Verificação funcional usa banco temporário isolado e preserva `apps/backend/escola.db`.

## Verificação concluída

- `node --check` passou nos módulos backend alterados; ESLint passou nos dois arquivos frontend alterados; `npm run build --workspace apps/frontend` concluiu com sucesso.
- Em banco temporário, a migração adicionou os padrões compatíveis aos ciclos legados; foram verificados o ciclo padrão de 8 dígitos, a continuidade de ciclo anterior após mudança de configuração, nova emissão com 9 dígitos/3 dias/2 anos, renovação manual, renovação automática sem revogação explícita, sessão de 2 minutos, uso único, janela de tentativas e teto `429`, PDF criptografado e sem criptografia, auditoria desligada, PDF desligado e CRO desligado sem chave mestra.
- O banco local `apps/backend/escola.db` não foi usado nos testes de fluxo.

## Fontes de implementação

- `apps/backend/src/services/offlineRecovery.js`
- `apps/backend/src/routes/auth.js`
- `apps/backend/src/server.js`
- `apps/backend/.env.example`
- `apps/frontend/src/app/(auth)/esqueci-senha/page.js`
- `docs/cro-recuperacao-offline.md`


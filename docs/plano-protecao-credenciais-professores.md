# Proteção de credenciais de professores

Separar a edição cadastral do professor das alterações de acesso, para que salvar dados pessoais, profissionais ou vínculos acadêmicos preserve a conta e as credenciais atuais. Mudanças de acesso deverão exigir uma ação explícita, confirmação e autorização no backend.

## Escopo

- O salvamento das abas Dados pessoais, Dados profissionais e Vínculos acadêmicos atualiza somente os dados do cadastro e seus vínculos.
- A conta existente mantém email de login, senha, perfil, situação, identificador e sessões ao salvar dados cadastrais.
- A aba Acesso ao sistema oferece uma ação específica **Alterar credenciais de acesso**, com confirmação clara antes de aplicar mudanças.
- Administradores podem alterar o acesso do professor pelo Drawer. O titular altera as próprias credenciais em Meu Perfil, confirmando a senha atual.
- A API aplica a separação mesmo quando chamada diretamente, sem confiar no que a interface oculta ou desabilita.
- Alterações explícitas de senha invalidam sessões anteriores; uma senha temporária exige troca no próximo acesso.

## Como funciona hoje

- O formulário do Drawer envia o formulário inteiro para `PUT /teachers/:id`. O backend atualiza os dados do cadastro e também o nome, email e situação da conta vinculada em `apps/backend/src/routes/teachers.js`.
- A rota de professores permite acesso a administrador e coordenação. O titular não usa essa rota.
- `POST /auth/change-password` já exige a senha atual, valida a nova senha e incrementa `session_version`. Meu Perfil já usa essa rota.
- `account_enabled` também pode ativar ou desativar a conta no salvamento cadastral, encerrando sessões quando desativada.

## Proposta técnica

- Separar o salvamento do cadastro de professor das operações sobre a conta de usuário. O endpoint cadastral deve aceitar campos de cadastro e não modificar email de login, hash de senha, perfil, situação de acesso, exigência de troca de senha ou versão da sessão.
- Criar uma operação protegida para mudanças de acesso, chamada somente após confirmação no Drawer. Ela deve validar o papel do solicitante, o professor e a conta vinculada, registrar a alteração e encerrar sessões quando credenciais ou estado da conta mudarem.
- Manter a troca de senha pelo titular em Meu Perfil com senha atual e confirmação da nova senha. Rejeitar alterações de conta de outro usuário por essa rota.
- Usar o mesmo email para cadastro e login. A edição cadastral comum não altera o email; a ação explícita atualiza o endereço do professor e o login da conta de forma conjunta.
- Tratar ativação e desativação como mudança de acesso explícita, fora do salvamento comum do cadastro.

## Etapas propostas

1. Definir contrato e autorização: separar os campos aceitos pela rota de cadastro da operação de acesso; permitir alterações administrativas de credenciais apenas ao administrador e mudanças próprias apenas ao titular autenticado.
2. Ajustar o Drawer: manter o email atual visível, mover sua edição para **Alterar credenciais de acesso**, e pedir confirmação antes de alterar email, senha ou situação da conta. O botão comum **Salvar cadastro** salva apenas dados cadastrais.
3. Ajustar Meu Perfil: permitir a alteração explícita do email da própria conta após confirmação da senha atual, além da troca de senha já disponível.
4. Proteger a API e sessões: rejeitar tentativas de mudar credenciais pelo endpoint cadastral; validar vínculo professor-conta e permissão em cada operação; encerrar sessões quando a senha, email ou situação de acesso mudar.
5. Verificar os fluxos: conferir edição cadastral sem mudanças de credenciais, ações explícitas autorizadas, tentativas diretas não autorizadas, troca de senha do titular e invalidação das sessões.

## Critérios de conclusão

- Salvar alterações nas três abas cadastrais preserva email de login, hash de senha, perfil, situação, `must_change_password`, `session_version` e ID da conta vinculada.
- Tentar enviar campos de credencial pelo endpoint cadastral não altera a conta.
- A ação explícita de acesso apresenta confirmação e só muda os campos aprovados após autorização no backend.
- A troca de senha pelo titular exige a senha atual; tentativas de alterar credenciais de outra conta são negadas.
- Apenas o administrador altera as credenciais de um professor pelo Drawer; coordenadores sem essa autorização são recusados pela API.
- A senha alterada deixa de autenticar e as sessões anteriores são invalidadas conforme a regra apresentada ao usuário.

## Decisão registrada

- O email de cadastro e o email de login permanecem o mesmo endereço; não serão criados campos separados.
- A troca do email pelo titular exige a senha atual, mas não exige confirmação do novo endereço por email. A alteração passa a valer imediatamente; um endereço digitado incorretamente pode impedir o próximo login.
- Alterações de email feitas pelo titular ou administrador atualizam o email do professor e o login da conta na mesma operação.

## Questões em aberto

- Nenhuma.

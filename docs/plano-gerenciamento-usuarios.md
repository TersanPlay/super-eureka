# Gerenciamento de usuários

## Implementação concluída

- Criadas as rotas de listagem, cadastro, detalhes e edição de contas, além das ações para alterar perfil/email, ativar, desativar, redefinir senha e excluir logicamente.
- A listagem inclui pesquisa, filtros por perfil e estado e data do último acesso; senha temporária é exibida uma única vez e exige troca no próximo login.
- Contas Professor são vinculadas à ficha docente existente. Contas Professor sem vínculo podem ser associadas sem duplicar senha; ao mudar o perfil para fora de Professor, o vínculo da conta é removido sem excluir a ficha ou seu histórico.
- O cadastro completo de professor permanece no módulo Professores; o atalho `?novo=1` abre seu Drawer de cadastro.
- A exclusão é lógica para impedir que as regras `ON DELETE CASCADE` removam dados de alunos, professores, responsáveis ou preferências.
- O perfil ativo Responsável foi removido dos contratos, permissões, seed e opções de cadastro. Os quatro registros existentes foram arquivados, desativados e tiveram suas sessões invalidadas. Fichas de professores, registros de responsáveis e ligações dos alunos foram preservados.
- A migração do banco local foi executada; o banco manteve 4 professores com conta, 3 fichas de responsáveis vinculadas e 10 alunos com responsável, com zero violações de chave estrangeira.
- A validação de domínio usa resolvedores DNS paralelos e oferece nova tentativa quando todos estão temporariamente indisponíveis.

Implementar um módulo próprio para administrar contas, credenciais, perfis e situação, preservando os cadastros acadêmicos e profissionais relacionados.

## Escopo

- Criar `/dashboard/usuarios`, `/dashboard/usuarios/novo`, `/dashboard/usuarios/[id]` e `/dashboard/usuarios/[id]/editar`.
- Listar, pesquisar e filtrar contas por perfil e situação; exibir o último acesso.
- Cadastrar e editar dados da conta, vincular contas Professor a cadastros docentes existentes, ativar, desativar, redefinir senha e excluir mediante confirmação.
- Manter o cadastro do professor como fonte dos dados pessoais, profissionais e acadêmicos. A aba Acesso ao sistema do Drawer continua protegendo alterações de credenciais.
- Separar as contas da configuração de permissões. A página Configurações mantém a aba Permissões para regras por perfil.
- Remover Responsável das opções e da autorização ativa. Desativar as quatro contas existentes e arquivá-las como estado interno, mantendo os registros de responsáveis e os vínculos dos dez alunos.

## Evidências do estado atual

- `users` guarda email, hash de senha, perfil, estado, versão de sessão e data de criação; não possui último acesso.
- `teachers.user_id` relaciona uma conta à ficha docente e hoje tem `ON DELETE CASCADE`, o que pode apagar a ficha se uma conta for removida sem proteção.
- `guardians.user_id` também usa cascade; os registros de responsáveis se relacionam aos alunos por `students.guardian_id`.
- Há 4 contas Responsável ativas, 3 registros de responsáveis ligados a contas, 10 alunos com vínculo a responsável e 4 professores vinculados a contas.
- O cadastro de professores já cria uma única conta Professor na mesma transação e a aba de acesso usa uma rota protegida própria.
- `users` já expõe rotas básicas, mas a listagem não filtra, não inclui último acesso e a exclusão física pode acionar cascades.

## Desenho

- A tabela `users` continua sendo a única fonte de credenciais. `teachers.user_id` permanece a ligação entre a conta Professor e a ficha profissional.
- O módulo de usuários recebe endpoints para opções de vinculação, leitura detalhada, edição administrativa da conta, alteração confirmada de acesso, redefinição temporária de senha e exclusão segura.
- A exclusão de uma conta será uma exclusão lógica: bloquear login e sessões, marcar a conta como excluída e ocultá-la da listagem padrão, sem remover dados de professor, aluno, responsável, preferências ou histórico.
- A migração arquiva as contas Responsável como `archived`, desativa e invalida suas sessões, remove suas permissões configuráveis e preserva as linhas de usuário e os registros de responsável. `archived` não será uma opção de criação nem um perfil com permissões.
- `last_login_at` será atualizado no login bem-sucedido e apresentado como “Nunca acessou” quando nulo.
- Criar usuário Professor exige vincular uma ficha docente sem conta. A tela oferecerá atalho ao cadastro completo de professores quando não houver ficha disponível.
- Contas criadas no Drawer de professores continuam vinculadas à mesma tabela e aparecem automaticamente no módulo de usuários.

## Etapas

1. Atualizar contratos de perfil, seed, autorização e esquema; criar migração compatível que preserve IDs e referências, arquive Responsável, inclua último acesso e exclusão lógica.
2. Atualizar autenticação e rotas de usuários para filtros, opções de vínculo docente, validação administrativa, ativação, redefinição de senha, exclusão lógica e proteção de acessos.
3. Criar listagem, cadastro, detalhes e edição com pesquisa, filtros, confirmação e exibição de último acesso.
4. Adicionar navegação com respeito à permissão `manage_users`, manter Configurações/Permissões separada e remover as referências funcionais ao perfil Responsável.
5. Conferir sintaxe, lint/build disponíveis, inicialização da migração e páginas/rotas alteradas sem modificar credenciais reais.

## Critérios de conclusão

- Um administrador autorizado pode listar, pesquisar, filtrar, cadastrar, visualizar, editar, ativar, desativar, redefinir senha e excluir logicamente contas.
- Apenas perfis atuais aparecem como opções de criação; contas Responsável antigas ficam sem acesso, arquivadas e sem perder vínculos.
- Criar conta de professor pelo cadastro docente ou pelo módulo de usuários resulta em uma única conta e um único vínculo.
- Desativar ou excluir conta não apaga ficha docente, histórico, vínculos acadêmicos nem registros de alunos/responsáveis.
- O perfil Responsável não é oferecido, autorizado, semeado nem configurável como permissão ativa.
- O último acesso muda após login bem-sucedido.
- A aba Permissões continua dedicada somente às permissões por perfil.

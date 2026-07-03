# Regras de Negócio - Retorna (Gestão de Devoluções)

Este documento descreve as regras de negócio associadas ao processamento de devoluções no sistema Retorna.

## 1. Fluxo e Ciclo de Vida do Registro de Devolução
- **RN-01 (Status Iniciais):** Cada novo registro de devolução deve obrigatoriamente iniciar com o status "Em análise", a menos que seja importado em lote com um status já definido.
- **RN-02 (Transições de Status):** Os únicos status finais aceitos no sistema para uma devolução são "Aprovada" ou "Rejeitada".
- **RN-03 (Imutabilidade pós-fechamento):** Uma vez que uma devolução assume o status "Aprovada" ou "Rejeitada", ela só poderá voltar a "Em análise" por ação explícita de um usuário com permissão de gerenciamento (`records.manage`).

## 2. Permissões de Usuários e Controle de Acesso
- **RN-04 (Administradores):** Usuários cadastrados sob o perfil de "Administrador" possuem acesso total e irrestrito a todas as funcionalidades do sistema, ignorando restrições de permissões específicas.
- **RN-05 (Usuários Padrão):** Usuários sob o perfil "Padrão" dependem exclusivamente das chaves de permissão atribuídas a eles (`dashboard.view`, `records.view`, `records.manage`, `import.view`, `import.manage`, `export.view`, `settings.view`).

## 3. Importação de Arquivos de Planilha
- **RN-06 (Conflito de ID):** No fluxo de importação, caso um registro possua o mesmo identificador de um registro já existente:
  - Se os dados forem idênticos, o registro deve ser ignorado (`ignored`).
  - Se houver dados novos ou modificações, o registro deve ser atualizado (`updated`).
  - Se não houver correspondente prévio, deve ser criado um novo registro (`created`).

## 4. Auditoria e Governança
- **RN-07 (Rastreabilidade das Senhas):** A ação de alterar a senha própria não exige aprovação administrativa, mas deve criar um registro de auditoria indicando o ator e a ação de alteração de credenciais.
- **RN-08 (Inativação de Usuários):** Um usuário administrador não pode inativar a própria conta de acesso para evitar o bloqueio acidental do painel de controle.
- **RN-09 (Confirmação de Senha para Exclusão):** A exclusão física de um usuário no sistema só pode ser autorizada após a digitação da senha correta do administrador logado, impossibilitando exclusões acidentais ou não auditadas.
- **RN-10 (Autoconservação do Administrador):** Um usuário administrador não pode excluir a própria conta de acesso para evitar que o sistema fique órfão de administradores.

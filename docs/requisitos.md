# Requisitos do Sistema - Retorna (Gestão de Devoluções)

Este documento detalha os requisitos funcionais e não-funcionais do sistema Retorna.

## Requisitos Funcionais (RF)

### 1. Autenticação e Gestão de Usuários
- **RF-01:** O sistema deve permitir o login de usuários cadastrados através de username e senha.
- **RF-02:** O sistema deve possuir dois tipos de perfis de acesso: Administrador e Padrão.
- **RF-03:** O usuário Administrador pode criar, editar, ativar/inativar usuários e configurar permissões individuais para usuários Padrão.
- **RF-04:** O sistema deve permitir que qualquer usuário logado altere sua própria senha de acesso.

### 2. Gestão de Devoluções (Registros)
- **RF-05:** O sistema deve permitir visualizar a listagem de registros de devoluções com filtros por busca textual, status e loja.
- **RF-06:** O sistema deve permitir criar novos registros de devoluções (com dados como plataforma, loja, status, valor, identificação do cliente e tags).
- **RF-07:** O sistema deve permitir editar e excluir registros de devoluções existentes (sujeito a permissões).

### 3. Painel de Controle (Dashboard)
- **RF-08:** O sistema deve exibir dados estatísticos consolidados sobre o volume e os status das devoluções.

### 4. Importação e Exportação de Dados
- **RF-09:** O sistema deve permitir importar planilhas/arquivos contendo múltiplos registros de devoluções.
- **RF-10:** O sistema deve registrar um histórico de logs de todas as importações executadas (indicando total de registros processados, criados, atualizados, ignorados e falhas).
- **RF-11:** O sistema deve permitir exportar dados operacionais consolidados em formato Excel (.xlsx).
- **RF-12:** O sistema deve permitir baixar o backup local completo em formato JSON.

### 5. Auditoria de Ações
- **RF-13:** O sistema deve registrar logs de auditoria automáticos para ações administrativas relevantes realizadas pelos usuários (como criação/alteração de usuários e modificação de permissões).
- **RF-14 (Exclusão Segura de Usuário):** O sistema deve permitir a exclusão de usuários na tela administrativa, exigindo a senha do administrador logado como confirmação e proteção contra exclusões acidentais ou não autorizadas.

---

## Requisitos Não-Funcionais (RNF)

- **RNF-01 (Segurança):** As senhas dos usuários devem ser armazenadas com criptografia hash no banco de dados.
- **RNF-02 (Segurança):** O sistema deve controlar o acesso às rotas da API backend e telas do frontend utilizando permissões baseadas em tokens JWT.
- **RNF-03 (Performance):** A renderização e transição entre as abas da página de configurações deve ser instantânea via gerenciamento de estado no frontend.
- **RNF-04 (Interface):** A interface deve ser responsiva e adaptável para diferentes tamanhos de tela (desktop, tablet e mobile).
- **RNF-05 (Portabilidade / Executável Único):** O sistema deve ser compilado e executado como um executável único (.exe) nativo para Windows (Gestão Danny), encapsulando o frontend, backend e o motor de banco de dados SQLite local, sem depender de Docker ou instalação manual de ferramentas pelo usuário final.

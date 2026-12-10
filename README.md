# ⚡ Giro — Plataforma de Gestão Ágil & ITSM

O **Giro** é uma aplicação web profissional de gestão de projetos ágeis, planeamento de produto e gestão de serviços de TI (ITSM), construída para combinar a riqueza funcional do Jira com velocidade instantânea, animações fluidas, suporte completo a dispositivos móveis e o sistema de design **Google Material UI (v9)**.

---

## ✨ Funcionalidades Principais

### 🗂️ Estrutura, Projetos & Hierarquia de Trabalho
- **Grupos Hierárquicos e Espaços/Projetos**: Organiza equipas em pastas/grupos aninhados e projetos configuráveis com modelos prontos (**Scrum**, **Kanban**, **Scrumban**, **Software**, **ITSM** e **Marketing**) e estilos de gestão (**Gerido pela Equipa** ou **Gerido pela Empresa**).
- **Hierarquia Completa de Itens**: Suporte nativo para **Épicos**, **Histórias**, **Tarefas**, **Funcionalidades**, **Bugs**, **Melhorias**, **Manutenção**, e itens ITSM (**Incidentes**, **Pedidos de Serviço** e **Alterações**).
- **Inspetor Completo de Tickets**: Estimativas em *story points* e controlo de horas (estimado vs. gasto), datas de início e entrega, componentes, ambientes, etiquetas, subtarefas, anexos, comentários, menções, **dependências entre itens** (*bloqueia*, *bloqueado por*, *relacionado com*, *duplica*) e **fluxo de aprovações**.
- **Fluxos de Trabalho (Workflows) Configuráveis**: Regras por projeto como aprovação obrigatória em revisão, atribuição automática ao iniciar trabalho e **limites de WIP** (Work In Progress) por coluna com alertas visuais.

### 📊 Metodologias Ágeis & 9 Vistas Integradas
1. **Triagem**: Caixa de entrada dedicada para aceitar, atribuir, priorizar ou descartar pedidos rapidamente.
2. **Quadro Kanban (Desktop & Mobile)**: Arrastar e largar fluido, **Swimlanes** (por Épico, Prioridade, Responsável ou Tipo), limites de WIP e **modo mobile nativo** com separadores por coluna e menu tátil rápido de mudança de estado.
3. **Lista**: Vista tabular de alta densidade com agrupamento dinâmico (Estado, Prioridade, Épico, Tipo, Sprint ou Responsável) e ações em lote.
4. **Cronograma (Roadmap / Gantt)**: Linha temporal com zoom por **Semanas, Meses ou Trimestres**, hierarquia colapsável por épico, marcos de lançamentos e indicadores de dependências.
5. **Calendário**: Vista mensal com entregas de tickets, início/fim de sprints e datas de lançamento (*releases*).
6. **Sprints & Backlog**: Planeamento de sprints com duração fixa, metas, gestão de backlog e controlo de execução.
7. **Painéis & Relatórios Ágeis**: Gráficos interativos de **Burndown**, **Velocidade da Equipa**, **Fluxo Cumulativo (CFD)**, **Capacidade da Equipa**, tempo de ciclo/entrega e **Radar de Riscos**.
8. **Hub de Operações**:
   - **Automações sem Código**: Regras com gatilhos (*item criado*, *estado alterado*, *prioridade urgente*), condições e ações automáticas.
   - **Gestão de Lançamentos (Releases)**: Controlo de versões planeadas, lançadas e arquivadas com progresso em tempo real.
   - **Formulários de Entrada**: Recolha estruturada de pedidos externos/internos que geram tickets automaticamente.
   - **ITSM & Base de Conhecimento**: Artigos de documentação, *runbooks* e resoluções ligados aos projetos.
   - **Rovo IA & Ecossistema**: Assistente inteligente para redigir/formatar descrições, sugerir responsáveis consoante carga, gerar relatórios executivos, traduzir linguagem natural para JQL e gerir integrações (Confluence, Slack, Figma, Loom, Git).
9. **Histórico de Auditoria**: Registo completo e pesquisável de todas as alterações efetuadas em cada projeto (tickets, sprints, lançamentos, automações, formulários, base de conhecimento, membros e workflows).

### 🔍 Pesquisa Avançada & JQL
- Motor próprio de **Jira Query Language (JQL)** com suporte para operadores `=`, `!=`, `~`, `!~`, `IN`, `NOT IN`, `IS EMPTY`, `IS NOT EMPTY`, `>`, `>=`, `<`, `<=`, `AND`, `OR`, `ORDER BY` e funções como `currentUser()`.
- Filtros rápidos pré-definidos e conversão assistida por IA de linguagem natural para JQL.

### 🎨 Personalização, Segurança & Acessibilidade
- **Paletas e Modos de Tema**: Tema Escuro e Claro, paletas de cores azuis curadas, densidade de interface (*confortável* ou *compacta*) e controlo de intensidade de animações.
- **Controlo de Acessos (RBAC)**: Perfis de *Administrador*, *Membro* e *Visualizador* por projeto, com sistema de convites por email ou código de partilha.
- **Governação**: Definições de residência de dados e política de autenticação SSO/SAML nas definições da conta.
- **Tour Guiado Sempre Disponível**: Novos utilizadores começam com um espaço de trabalho totalmente limpo (sem dados de exemplo) e recebem um tour interativo de 7 passos que pode ser reaberto em qualquer momento.

---

## 🛠️ Tecnologias Utilizadas

### Frontend
- **[React 19](https://react.dev/)** + **[TypeScript 5.8](https://www.typescriptlang.org/)** — Interface reativa fortemente tipada.
- **[Vite 6](https://vitejs.dev/)** — Bundler ultrarrápido e servidor de desenvolvimento.
- **[Material UI v9 (`@mui/material` & `@mui/icons-material`)](https://mui.com/)** + **Emotion** — Biblioteca de componentes Google Material Design moderna e responsiva.
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Utilitários de estilo complementares.
- **[Lucide React](https://lucide.dev/)** — Ícones vetoriais adicionais.

### Backend & Persistência
- **[Node.js](https://nodejs.org/) (ESM nativo)** — Servidor HTTP unificado que serve a API REST e o cliente Vite/produção na mesma porta.
- **SQLite nativo (`node:sqlite`)** — Base de dados relacional embutida em ficheiro local, sem necessidade de instalar serviços externos de base de dados.
- **Autenticação Segura** — Hashing de palavras-passe com `crypto.scryptSync` + salt aleatório, comparação em tempo constante (`timingSafeEqual`), proteção contra força bruta (*rate limiting*), sessões via cookies `HttpOnly` (`SameSite=None; Secure; Partitioned` em HTTPS) e suporte de *fallback* por token `Bearer`.

### Inteligência Artificial & Qualidade
- **[@google/genai](https://www.npmjs.com/package/@google/genai)** — Integração opcional com modelos Gemini para o assistente Rovo IA (com motor determinístico *offline* integrado caso nenhuma chave de API seja configurada).
- **Node Test Runner (`tsx --test`)** — Testes unitários para o motor de parsing/avaliação JQL e métricas ágeis.

---

## 📦 Pré-requisitos

- **Node.js 22.5 ou superior** (obrigatório devido ao módulo nativo `node:sqlite`)
- **npm** (incluído com o Node.js)

Podes confirmar a tua versão do Node.js executando:

```bash
node -v
```

---

## 🚀 Instalação e Execução

### 1. Clonar o repositório

```bash
git clone https://github.com/<teu-utilizador>/giro.git
cd giro
```

### 2. Instalar dependências

```bash
npm install
```

### 3. Variáveis de ambiente (opcional)

O Giro funciona de imediato **sem qualquer configuração adicional**. Se quiseres ativar o motor Gemini no assistente Rovo IA ou alterar a porta do servidor, podes definir estas variáveis de ambiente:

| Variável | Predefinição | Descrição |
| --- | --- | --- |
| `PORT` | `3000` | Porta onde o servidor HTTP e a interface web ficam disponíveis. |
| `NODE_ENV` | `development` | Define `production` para servir a versão compilada de `dist/`. |
| `GEMINI_API_KEY` | *(vazio)* | Opcional. Chave da API Gemini para potenciar as respostas do assistente Rovo IA (sem esta chave, o Giro usa o motor inteligente local). |

Exemplo de arranque com variáveis:

```bash
PORT=3000 GEMINI_API_KEY=a_tua_chave npm run dev
```

### 4. Iniciar em modo de desenvolvimento

```bash
npm run dev
```

Abre o navegador em **`http://localhost:3000`**.

### 5. Compilar e executar em produção

```bash
npm run build
npm start
```

---

## 👋 Primeira Utilização

1. **Cria a tua conta**: Ao abrir a aplicação pela primeira vez, clica em **Criar conta** e preenche o teu nome, email, função e palavra-passe (mínimo 8 caracteres).
2. **Espaço de trabalho limpo**: Cada nova conta inicia sem dados de exemplo para que possas estruturar os teus projetos reais de raiz.
3. **Explora o Tour Guiado**: Logo após o registo, o Giro apresenta um **Tour Interativo de 7 passos** que explica cada área da plataforma. Podes voltar a abrir este tour em qualquer altura através do botão **Tour Guiado da App** na barra lateral ou nas **Definições**.
4. **Cria o teu primeiro Grupo e Projeto**:
   - Na barra lateral, cria um **Grupo** (ex.: *Engenharia*, *Produto*, *Suporte TI*) ou diretamente um **Projeto**.
   - Escolhe o **modelo** que melhor se adapta à tua equipa (*Scrum*, *Kanban*, *Scrumban*, *ITSM*, *Marketing* ou *Software*) e configura regras de workflow.
   - *(Opcional)* Se quiseres experimentar a aplicação preenchida com tickets, sprints e épicos de demonstração, abre as **Definições** → **Espaço de Trabalho** e clica em **Carregar projeto de exemplo**.
5. **Convida a tua equipa**: No menu do projeto, abre **Gerir Equipa** para convidar colaboradores por email ou partilhar um código de convite com permissões específicas.

---

## 📖 Como Usar o Giro

### Pesquisa com JQL
Prime `Q` (ou clica no botão **JQL** na barra superior) para abrir a consola de consultas estruturadas. Alguns exemplos práticos:

```sql
assignee = currentUser() AND status NOT IN (done, canceled) ORDER BY priority DESC
```

```sql
type IN (bug, incident) AND priority IN (urgent, high)
```

```sql
type = epic ORDER BY priority DESC
```

```sql
approval = pending OR status = in_review
```

```sql
assignee IS EMPTY AND status != done
```

Podes também escrever um pedido em português normal (ex.: *"bugs urgentes sem responsável"*) e clicar no botão **Rovo IA** junto à barra JQL para o converter automaticamente numa consulta válida.

### Utilização em Telemóvel e Tablet
- A barra lateral transforma-se automaticamente numa gaveta deslizante (*drawer*) e a barra inferior oferece acesso rápido às vistas principais.
- No **Quadro Kanban Mobile**, navega entre colunas através de separadores dedicados com contagem de itens e altera rapidamente o estado de qualquer ticket através do menu tátil no próprio cartão.

### ⌨️ Atalhos de Teclado

#### Navegação & Geral
| Atalho | Ação |
| --- | --- |
| `Ctrl + K` | Abrir a Paleta de Comandos |
| `C` | Criar novo item / ticket |
| `/` | Focar a pesquisa rápida |
| `Q` | Mostrar / ocultar a barra JQL |
| `[` | Recolher / expandir a barra lateral |
| `?` | Abrir a janela de atalhos de teclado |
| `Esc` | Fechar painéis/modais ou limpar seleção |

#### Alternar Vistas
| Atalho | Vista |
| --- | --- |
| `G` depois `T` | Triagem |
| `G` depois `B` | Quadro Kanban |
| `G` depois `L` | Lista |
| `G` depois `R` | Cronograma (Roadmap) |
| `G` depois `C` | Calendário |
| `G` depois `S` | Sprints & Backlog |
| `G` depois `P` | Painéis & Relatórios |
| `G` depois `A` | Operações, Automações & Rovo IA |
| `G` depois `H` | Histórico de Alterações |

#### Ações na Lista e no Quadro
| Atalho | Ação |
| --- | --- |
| `J` / `↓` | Selecionar próximo item |
| `K` / `↑` | Selecionar item anterior |
| `Enter` | Abrir o inspetor do item focado |
| `X` | Selecionar item para ações em lote |

---

## 🧪 Scripts & Testes

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor Node.js com o middleware Vite integrado em `http://localhost:3000`. |
| `npm run build` | Compila a aplicação frontend otimizada para a pasta `dist/`. |
| `npm start` | Executa o servidor em modo de produção servindo os ficheiros compilados. |
| `npm run typecheck` | Valida todos os tipos TypeScript (`tsc --noEmit`). |
| `npx tsx --test src/utils/jql.test.ts` | Executa a suite de testes unitários do motor JQL e métricas ágeis. |
| `npm run test:e2e` | Executa o teste ponta-a-ponta do servidor e fluxos principais. |

---

## 📁 Estrutura do Projeto

```text
giro/
├── server/
│   ├── index.js              # Servidor HTTP, API REST, automações e integração Rovo IA
│   ├── db.js                 # Esquema SQLite, migrações automáticas e mappers
│   └── auth.js               # Hashing scrypt, sessões seguras (Cookie + Bearer) e rate limiting
├── src/
│   ├── App.tsx               # Orquestração principal, atalhos globais e pipeline de filtros/JQL
│   ├── api.ts                # Cliente HTTP tipado com gestão automática de sessão
│   ├── theme.ts              # Temas Material UI (Claro/Escuro, paletas, densidade e animações)
│   ├── types.ts              # Tipos partilhados, metadados de estados, tipos e workflows
│   ├── utils/
│   │   ├── jql.ts            # Parser e avaliador JQL
│   │   ├── agileMetrics.ts   # Cálculo de burndown, velocidade, CFD, capacidade e riscos
│   │   └── jql.test.ts       # Testes unitários do motor JQL e métricas
│   └── components/
│       ├── AuthScreen.tsx        # Ecrã de início de sessão e registo
│       ├── Sidebar.tsx           # Navegação hierárquica de grupos, projetos e vistas
│       ├── TopBar.tsx            # Pesquisa, barra JQL, filtros, swimlanes e ações rápidas
│       ├── BoardView.tsx         # Quadro Kanban desktop & mobile com swimlanes e limites WIP
│       ├── ListView.tsx          # Lista agrupável com ações em lote
│       ├── TriageView.tsx        # Caixa de triagem rápida
│       ├── SprintsView.tsx       # Gestão de Sprints e Backlog
│       ├── RoadmapView.tsx       # Cronograma / Gantt com dependências e lançamentos
│       ├── CalendarView.tsx      # Calendário mensal de entregas, sprints e releases
│       ├── ReportsView.tsx       # Painéis e gráficos ágeis + radar de riscos
│       ├── OperationsView.tsx    # Automações, Releases, Formulários, ITSM/KB e Rovo IA
│       ├── HistoryView.tsx       # Histórico completo de auditoria por projeto
│       ├── IssueDrawer.tsx       # Inspetor detalhado de itens, subtarefas, anexos e links
│       ├── CreateIssueModal.tsx  # Criação de tickets com apoio Rovo IA
│       ├── CommandPalette.tsx    # Paleta rápida de comandos (Ctrl+K)
│       ├── OnboardingTour.tsx    # Tour guiado de 7 passos e estado inicial limpo
│       ├── TeamModal.tsx         # Gestão de membros, papéis RBAC e convites
│       └── Modals.tsx            # Definições, modelos de projeto, grupos e atalhos
├── scripts/
│   └── e2e-test.mjs          # Script de validação E2E
├── index.html
├── package.json
└── vite.config.ts
```

---

## 📄 Licença

Este projeto está disponível para utilização e adaptação conforme a licença definida no repositório.

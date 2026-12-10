# ⚡ Giro — Plataforma de Gestão Ágil & ITSM

O **Giro** é uma aplicação web profissional de gestão de projetos ágeis, planeamento de produto e gestão de serviços de TI (ITSM), construída para combinar a riqueza funcional do Jira com velocidade instantânea, sincronização em tempo real (SSE), animações fluidas, suporte completo a dispositivos móveis e o sistema de design **Google Material UI (v9)**.

---

## ✨ Funcionalidades Principais

### 🗂️ Estrutura, Projetos & Hierarquia de Trabalho
- **Grupos Hierárquicos e Espaços/Projetos**: Organiza equipas em pastas/grupos aninhados e projetos configuráveis com modelos prontos (**Scrum**, **Kanban**, **Scrumban**, **Software**, **ITSM** e **Marketing**) e estilos de gestão (**Gerido pela Equipa** ou **Gerido pela Empresa**).
- **Hierarquia Completa de Itens**: Suporte nativo para **Épicos**, **Histórias**, **Tarefas**, **Funcionalidades**, **Bugs**, **Melhorias**, **Manutenção**, e itens ITSM (**Incidentes**, **Pedidos de Serviço** e **Alterações**).
- **Inspetor Completo de Tickets**: Estimativas em *story points* e controlo de horas (estimado vs. gasto), datas de início e entrega, componentes, ambientes, etiquetas, subtarefas, **anexos reais armazenados em disco**, comentários com **autocomplete de `@menções`**, **dependências entre itens** (*bloqueia*, *bloqueado por*, *relacionado com*, *duplica*) e **fluxo de aprovações**.
- **Workflow Estrito no Servidor**: Regras validadas no backend por projeto, incluindo matriz de transições válidas, bloqueio automático de itens concluídos, aprovação obrigatória em revisão, atribuição automática ao iniciar trabalho e **limites de WIP** (*Work In Progress*) por coluna com alertas visuais.

### 📊 Metodologias Ágeis & 9 Vistas Integradas
1. **Triagem**: Caixa de entrada dedicada para aceitar, atribuir, priorizar ou descartar pedidos rapidamente.
2. **Quadro Kanban (Desktop & Mobile)**: Arrastar e largar fluido com reordenação intra e inter-coluna persistida, criação rápida *inline*, **Swimlanes** (por Épico, Prioridade, Responsável ou Tipo), limites de WIP e **modo mobile nativo** com separadores por coluna e menu tátil rápido de mudança de estado.
3. **Lista**: Vista tabular de alta densidade com agrupamento dinâmico (Estado, Prioridade, Épico, Tipo, Sprint ou Responsável) e ações em lote.
4. **Cronograma (Roadmap / Gantt)**: Linha temporal com zoom por **Semanas, Meses ou Trimestres**, hierarquia colapsável por épico, marcos de lançamentos e indicadores de dependências.
5. **Calendário**: Vista mensal com entregas de tickets, início/fim de sprints e datas de lançamento (*releases*).
6. **Sprints & Backlog**: Planeamento de sprints com duração fixa, metas, gestão de backlog e controlo de execução.
7. **Painéis & Relatórios Executivos**: Gráficos interativos de **Burndown**, **Burnup**, **Velocidade da Equipa**, **Fluxo Cumulativo (CFD)**, **Donut interativo**, **Heatmap**, **Capacidade da Equipa**, tempo de ciclo/entrega, **Matriz/Radar de Riscos** e **exportação CSV**.
8. **Hub de Operações**:
   - **Automações sem Código & Webhooks**: Regras com gatilhos (*item criado*, *estado alterado*, *prioridade urgente*), condições e ações automáticas, incluindo disparo real de **Webhooks externos** (Slack, Discord e HTTP).
   - **Gestão de Lançamentos (Releases)**: Controlo de versões planeadas, lançadas e arquivadas com progresso em tempo real.
   - **Formulários de Entrada**: Recolha estruturada de pedidos externos/internos que geram tickets automaticamente.
   - **ITSM & Base de Conhecimento**: Artigos de documentação, *runbooks* e resoluções ligados aos projetos.
   - **Rovo IA & Ecossistema**: Assistente inteligente para redigir/formatar descrições, sugerir responsáveis consoante carga, gerar relatórios executivos, traduzir linguagem natural para JQL e gerir integrações (Confluence, Slack, Figma, Loom, Git).
9. **Histórico de Auditoria**: Registo completo e pesquisável de todas as alterações efetuadas em cada projeto (tickets, anexos, sprints, lançamentos, automações, formulários, base de conhecimento, membros e workflows).

### 🔍 Pesquisa Avançada, JQL & Vistas Guardadas
- Motor próprio de **Jira Query Language (JQL)** com validação ao vivo e suporte para operadores `=`, `!=`, `~`, `!~`, `IN`, `NOT IN`, `IS EMPTY`, `IS NOT EMPTY`, `>`, `>=`, `<`, `<=`, `AND`, `OR`, `ORDER BY` e funções como `currentUser()`.
- **Vistas Guardadas**: Guarda consultas JQL frequentes diretamente na barra lateral para acesso num clique.
- Filtros rápidos pré-definidos e conversão assistida por **Rovo IA** de linguagem natural para JQL.

### ⚡ Tempo Real, Personalização & Segurança
- **Sincronização em Tempo Real (SSE) & Notificações**: Atualizações ao vivo por *Server-Sent Events*, centro de notificações integrado e alertas instantâneos de `@menções` e convites.
- **Estúdio de Temas & Paletas**: Modo Escuro e Claro, **7 paletas curadas** (*Azul Elétrico*, *Ciano Ártico*, *Esmeralda Fluxo*, *Violeta Pulsar*, *Âmbar Cinético*, *Carmesim Ops* e *Azul Cobalto*), suporte a **cor de destaque personalizada** (com pré-visualização imediata na landing page), densidade de interface (*confortável* ou *compacta*) e controlo de animações (*dinâmicas*, *subtis* ou *reduzidas*).
- **Controlo de Acessos (RBAC) & Sessões Ativas**: Perfis de *Administrador*, *Membro* e *Visualizador* por projeto, convites por email ou código de partilha, gestão e revogação de sessões ativas por dispositivo, residência de dados e política SSO/SAML.
- **Landing Page Interativa & Tour Guiado**: Ecrã inicial com palco 3D interativo (*Scrum*, *Kanban* e *ITSM*), fluxo 2D animado, acesso rápido à conta de demonstração ou criação de conta limpa com **Tour Interativo de 7 passos** sempre disponível.

---

## 🛠️ Tecnologias Utilizadas

### Frontend
- **[React 19](https://react.dev/)** + **[TypeScript 5.8](https://www.typescriptlang.org/)** — Interface reativa fortemente tipada.
- **[Vite 6](https://vitejs.dev/)** — Bundler ultrarrápido e servidor de desenvolvimento.
- **[Material UI v9 (`@mui/material` & `@mui/icons-material`)](https://mui.com/)** + **Emotion** — Biblioteca de componentes Google Material Design moderna e responsiva.
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Utilitários de estilo complementares.
- **[Lucide React](https://lucide.dev/)** — Ícones vetoriais adicionais.

### Backend & Persistência
- **[Node.js](https://nodejs.org/) (ESM nativo)** — Servidor HTTP unificado que serve a API REST, *streams* **SSE (`/api/events`)**, *upload/download* de anexos, *healthcheck* (`/api/health`) e o cliente Vite/produção na mesma porta.
- **SQLite nativo (`node:sqlite` em modo WAL)** — Base de dados relacional embutida em ficheiro local com *Write-Ahead Logging* para leituras e escritas concorrentes rápidas, sem serviços externos.
- **Autenticação Segura** — Hashing de palavras-passe com `crypto.scryptSync` + salt aleatório, comparação em tempo constante (`timingSafeEqual`), proteção contra força bruta (*rate limiting*), controlo de sessões ativas por dispositivo, cookies `HttpOnly` (`SameSite=None; Secure; Partitioned` em HTTPS) e suporte de *fallback* por token `Bearer`.

### Inteligência Artificial & Qualidade
- **[@google/genai](https://www.npmjs.com/package/@google/genai)** — Integração opcional com modelos Gemini para o assistente Rovo IA (com motor determinístico *offline* integrado caso nenhuma chave de API seja configurada).
- **Node Test Runner (`tsx --test`)** — Testes unitários para o motor de parsing/avaliação JQL e métricas ágeis, além de testes ponta-a-ponta (`scripts/e2e-test.mjs`).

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
git clone https://github.com/17asura/giro.git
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
| `PORT` | `3000` | Porta onde o servidor HTTP, SSE e a interface web ficam disponíveis. |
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

Podes validar o estado do servidor em **`GET /api/health`**.

---

## 👋 Primeira Utilização

1. **Explora a Landing Page ou cria a tua conta**:
   - Na página inicial podes testar os modos *Scrum*, *Kanban* e *ITSM*, pré-visualizar paletas de cores e alternar entre tema escuro e claro.
   - Para começar de raiz, clica em **Criar Conta** e preenche o teu nome, email, função e palavra-passe (mínimo 8 caracteres). Cada nova conta inicia com um espaço de trabalho totalmente limpo, sem dados artificiais.
   - *(Opcional)* Se preferires testar imediatamente com um espaço completo pré-populado, clica em **Preencher** na caixa da conta de demonstração (`ines@giro.app` · `Giro2026!`) para iniciar sessão.
2. **Segue o Tour Guiado**: Logo após criar uma nova conta, o Giro apresenta um **Tour Interativo de 7 passos** que explica cada área da plataforma. Podes voltar a abrir este tour em qualquer altura através do botão **Tour Guiado da App** na barra lateral ou nas **Definições**.
3. **Cria o teu primeiro Grupo e Projeto**:
   - Na barra lateral, cria um **Grupo** (ex.: *Engenharia*, *Produto*, *Suporte TI*) ou diretamente um **Projeto**.
   - Escolhe o **modelo** que melhor se adapta à tua equipa (*Scrum*, *Kanban*, *Scrumban*, *ITSM*, *Marketing* ou *Software*) e configura regras de workflow estrito, limites WIP e aprovações.
   - *(Opcional)* Podes também carregar um projeto de demonstração numa conta nova em **Definições** → **Espaço de Trabalho** → **Carregar projeto de exemplo**.
4. **Convida a tua equipa**: No menu do projeto, abre **Equipa & Permissões** para convidar colaboradores por email ou partilhar um código de convite com funções RBAC específicas.

---

## 📖 Como Usar o Giro

### Pesquisa com JQL & Vistas Guardadas
Prime `Q` (ou clica no botão **JQL** na barra superior) para abrir a consola de consultas estruturadas e guardar as tuas vistas favoritas na barra lateral. Alguns exemplos práticos:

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
- A barra lateral transforma-se automaticamente numa gaveta deslizante (*drawer*) sempre expandida e a barra inferior oferece acesso rápido às vistas principais.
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
│   ├── index.js              # Servidor HTTP, API REST, SSE, anexos, webhooks, automações e Rovo IA
│   ├── db.js                 # Esquema SQLite (WAL), migrações automáticas e mappers
│   └── auth.js               # Hashing scrypt, sessões ativas (Cookie + Bearer) e rate limiting
├── src/
│   ├── App.tsx               # Orquestração principal, SSE, notificações, atalhos e pipeline JQL
│   ├── api.ts                # Cliente HTTP tipado com gestão automática de sessão
│   ├── theme.ts              # Temas Material UI (Claro/Escuro, 7 paletas + cor personalizada)
│   ├── types.ts              # Tipos partilhados, metadados de estados, tipos e workflows
│   ├── utils/
│   │   ├── jql.ts            # Parser e avaliador JQL
│   │   ├── agileMetrics.ts   # Cálculo de burndown, burnup, velocidade, CFD, capacidade e riscos
│   │   └── jql.test.ts       # Testes unitários do motor JQL e métricas
│   └── components/
│       ├── AuthScreen.tsx        # Landing page interativa 3D/2D + portal de autenticação
│       ├── Sidebar.tsx           # Navegação hierárquica de grupos, projetos, vistas guardadas e menu mobile
│       ├── TopBar.tsx            # Pesquisa, barra JQL, notificações, filtros, swimlanes e ações rápidas
│       ├── BoardView.tsx         # Quadro Kanban desktop & mobile com drag-and-drop, swimlanes e WIP
│       ├── ListView.tsx          # Lista agrupável com ações em lote
│       ├── TriageView.tsx        # Caixa de triagem rápida
│       ├── SprintsView.tsx       # Gestão de Sprints e Backlog
│       ├── RoadmapView.tsx       # Cronograma / Gantt com dependências e lançamentos
│       ├── CalendarView.tsx      # Calendário mensal de entregas, sprints e releases
│       ├── ReportsView.tsx       # Painéis e gráficos ágeis (Burndown/Burnup/CFD/Heatmap) + exportação CSV
│       ├── OperationsView.tsx    # Automações, Webhooks, Releases, Formulários, ITSM/KB e Rovo IA
│       ├── HistoryView.tsx       # Histórico completo de auditoria por projeto
│       ├── IssueDrawer.tsx       # Inspetor detalhado de itens, subtarefas, anexos reais, @menções e links
│       ├── CreateIssueModal.tsx  # Criação de tickets com apoio Rovo IA
│       ├── CommandPalette.tsx    # Paleta rápida de comandos (Ctrl+K)
│       ├── OnboardingTour.tsx    # Tour guiado de 7 passos e estado inicial limpo
│       ├── TeamModal.tsx         # Gestão de membros, papéis RBAC e convites
│       └── Modals.tsx            # Definições, sessões ativas, modelos de projeto, grupos e atalhos
├── scripts/
│   └── e2e-test.mjs          # Script de validação E2E
├── index.html
├── package.json
└── vite.config.ts
```

---

## 📄 Licença

Este projeto está disponível para utilização e adaptação conforme a licença definida no repositório.

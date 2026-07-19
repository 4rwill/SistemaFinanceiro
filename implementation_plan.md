w# 🏗️ Guia de Desenvolvimento — S.I.P Finance

> **Versão**: 1.0  
> **Data**: 25/06/2026  
> **Papel**: Tech Lead / Arquiteto de Software  
> **Escopo**: Planejamento completo da execução de melhorias v2.0

---

## 1. Análise de Dependências e Ordem de Implementação

### 1.1 Grafo de Dependências

```mermaid
graph TD
    subgraph "🔴 FASE 1 — Segurança Crítica"
        A1["SEC-01: escapeHTML nos renders"]
        A2["SEC-02: Firebase Security Rules"]
    end

    subgraph "🟠 FASE 2 — Estabilidade"
        B1["FIX-01: Importação months/years"]
        B2["FIX-02: payInvoice data incorreta"]
        B3["FIX-03: Busca global multi-ano"]
        B4["FIX-04: Privacidade em tooltips"]
        B5["FIX-05: CSS duplicado"]
    end

    subgraph "🟡 FASE 3 — Refatoração Estrutural"
        C1["REF-01: Dividir script.js em módulos"]
        C2["REF-02: Sistema de modais customizados"]
        C3["REF-03: Remover inline styles"]
        C4["REF-04: saveData com merge parcial"]
        C5["REF-05: Template cache strategy"]
    end

    subgraph "🟢 FASE 4 — UX Premium"
        D1["UX-01: Loading states e skeletons"]
        D2["UX-02: Estados vazios informativos"]
        D3["UX-03: Esc para fechar modais"]
        D4["UX-04: Click backdrop fecha modal"]
        D5["UX-05: Debounce na busca"]
        D6["UX-06: Navegação pelos resultados de busca"]
        D7["UX-07: Acessibilidade básica"]
        D8["UX-08: Animações fadeUp nos KPIs"]
        D9["UX-09: Seletor de ano no Dashboard"]
    end

    subgraph "🔵 FASE 5 — Novas Funcionalidades"
        E1["FEAT-01: Orçamento por categoria"]
        E2["FEAT-02: Duplicar mês anterior"]
        E3["FEAT-03: Relatório anual PDF"]
        E4["FEAT-04: Parcelas de cartão"]
        E5["FEAT-05: Transações recorrentes cross-year"]
        E6["FEAT-06: Notificações contas a vencer"]
    end

    subgraph "🟣 FASE 6 — Escala e Infraestrutura"
        F1["INFRA-01: Service Worker + cache"]
        F2["INFRA-02: Ícones PWA locais"]
        F3["INFRA-03: IndexedDB fallback"]
        F4["INFRA-04: Migrar Firestore para sub-coleções"]
        F5["INFRA-05: Dark/Light theme"]
    end

    %% Dependências entre fases
    A1 --> C1
    A1 --> C2

    B1 --> E5
    B3 --> D6

    C1 --> E1
    C1 --> E3
    C1 --> E4
    C2 --> D1
    C2 --> D2
    C4 --> F4

    D1 --> F1
    D6 --> E6

    E1 --> E6
    E4 --> E5
```

### 1.2 Classificação por Risco e Prioridade

| Tarefa | Pode ser paralela? | Exige alteração estrutural? | Risco técnico | Deve ser feita primeiro? |
|---|---|---|---|---|
| SEC-01 (escapeHTML) | ✅ Sim | Não | 🟢 Baixo | ✅ **Sim** |
| SEC-02 (Security Rules) | ✅ Sim | Não (Console Firebase) | 🟢 Baixo | ✅ **Sim** |
| FIX-01 a FIX-05 | ✅ Sim (entre si) | Não | 🟢 Baixo | ✅ **Sim** |
| REF-01 (Dividir script.js) | ❌ Não | ✅ **Sim — altera toda a arquitetura** | 🔴 **Alto** | Antes das features |
| REF-02 (Modais custom) | ❌ Não | ✅ Sim — substitui 15 pontos do código | 🟡 Médio | Antes da UX |
| REF-04 (saveData merge) | ❌ Não | ✅ Sim — altera camada de dados | 🟡 Médio | Antes de escala |
| FEAT-04 (Parcelas cartão) | ❌ Não | ✅ Sim — altera modelo de dados | 🔴 **Alto** | Depois da refatoração |
| F4 (Sub-coleções Firestore) | ❌ Não | ✅ **Sim — migração de dados** | 🔴 **Alto** | Última fase |

---

## 2. Estratégia de Branches

### 2.1 Modelo: Git Flow Simplificado

O projeto já usa `main`, `develop` e `feature_mvc`. Vamos formalizar e expandir esse modelo:

```
main          ← Código em produção. Sempre estável e deployável.
│
├── develop   ← Branch de integração. Recebe todas as features finalizadas.
│   │
│   ├── feature/sec-01-escape-html
│   ├── feature/ref-01-split-script
│   ├── feature/feat-01-budget-categories
│   │
│   ├── bugfix/fix-01-import-validation
│   ├── bugfix/fix-02-pay-invoice-date
│   │
│   └── release/v2.0.0
│
└── hotfix/critical-xss-patch   ← Apenas para emergências em produção
```

### 2.2 Convenção de Nomenclatura

| Tipo | Padrão | Exemplo | Quando criar |
|---|---|---|---|
| **Feature** | `feature/<id>-<nome-curto>` | `feature/ref-01-split-script` | Nova funcionalidade ou refatoração planejada |
| **Bugfix** | `bugfix/<id>-<nome-curto>` | `bugfix/fix-01-import-validation` | Correção de bug identificado no `develop` |
| **Hotfix** | `hotfix/<descrição>` | `hotfix/xss-escape-renders` | Correção urgente direto de `main` (produção) |
| **Release** | `release/v<X.Y.Z>` | `release/v2.0.0` | Preparação de uma versão para produção |

### 2.3 Regras de Fluxo

```mermaid
graph LR
    A["feature/*"] -->|PR para| B["develop"]
    C["bugfix/*"] -->|PR para| B
    B -->|"release/* (quando estável)"| D["release/*"]
    D -->|"PR para (após QA)"| E["main"]
    E -->|"Tag vX.Y.Z"| F["🏷️ Release Tag"]
    G["hotfix/*"] -->|PR para| E
    E -->|"merge back"| B
```

**Quando fazer merge:**
- `feature/*` → `develop` : Quando a feature está completa, testada e o PR foi revisado
- `develop` → `release/*` : Ao final de uma fase completa (checkpoint aprovado)
- `release/*` → `main` : Após testes finais na release
- `main` → `develop` : Imediatamente após cada merge na main (manter sync)

**Quando excluir branch:**
- Após o merge do PR ser confirmado e a branch não ter mais utilidade
- A branch `feature_mvc` existente pode ser excluída — seu trabalho já foi incorporado

**Quando sincronizar:**
- `develop` deve ser sincronizado com `main` após cada release
- Antes de iniciar qualquer feature nova: `git pull origin develop`
- Se `develop` avançar durante uma feature longa: fazer rebase periódico

```bash
# Antes de iniciar uma feature
git checkout develop
git pull origin develop
git checkout -b feature/sec-01-escape-html

# Sincronizar feature com develop durante desenvolvimento
git checkout feature/sec-01-escape-html
git rebase develop

# Sincronizar develop com main após release
git checkout develop
git merge main
```

### 2.4 Limpeza de Branch Legada

> [!TIP]
> A branch `feature_mvc` já foi mergeada e pode ser excluída:
> ```bash
> git branch -d feature_mvc
> git push origin --delete feature_mvc
> ```

---

## 3. Fases de Implementação

### 🔴 FASE 1 — Segurança Crítica
> **Duração estimada**: 1-2 dias  
> **Objetivo**: Eliminar vulnerabilidades ativas antes de qualquer outra mudança

| Tarefa | Branch | Escopo |
|---|---|---|
| SEC-01: Aplicar `escapeHTML()` em todos os renders | `bugfix/sec-01-escape-html` | [view.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/js/view.js) — linhas 444, 450, 497-500, 522 |
| SEC-02: Configurar Firebase Security Rules | `chore/sec-02-firestore-rules` | Console Firebase (sem código no repo, mas documentar no README) |

**Por que primeiro**: São vulnerabilidades ativas. Qualquer código novo herdaria essas falhas. Resolver antes impede que features novas nasçam inseguras.

---

### 🟠 FASE 2 — Estabilidade (Bug Fixes)
> **Duração estimada**: 2-3 dias  
> **Objetivo**: Corrigir todos os bugs conhecidos antes de refatorar

| Tarefa | Branch | Escopo |
|---|---|---|
| FIX-01: Corrigir validação de importação | `bugfix/fix-01-import-validation` | [script.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/script.js) — `handleImport()` linha 260 |
| FIX-02: Corrigir data do `payInvoice` | `bugfix/fix-02-pay-invoice-date` | [script.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/script.js) — `payInvoice()` linha 768 |
| FIX-03: Busca global multi-ano | `bugfix/fix-03-search-all-years` | [script.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/script.js) — `performGlobalSearch()` |
| FIX-04: Privacidade em tooltips do Chart | `bugfix/fix-04-privacy-tooltips` | [view.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/js/view.js) — callbacks dos Charts |
| FIX-05: CSS duplicado (table/th/td) | `bugfix/fix-05-css-duplicate-rules` | [style.css](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/style.css) — linhas 329-354 vs 1034-1063 |

**Podem ser paralelas**: Sim, todos os bugfixes são independentes entre si. Podem ser desenvolvidos e mergeados em sequência rápida.

---

### 🟡 FASE 3 — Refatoração Estrutural
> **Duração estimada**: 1-2 semanas  
> **Objetivo**: Preparar a base de código para receber novas funcionalidades com qualidade

| Tarefa | Branch | Escopo | Risco |
|---|---|---|---|
| REF-01: Dividir `script.js` em módulos | `feature/ref-01-split-script` | Extrair para `js/transactions.js`, `js/cards-controller.js`, `js/goals-controller.js`, `js/pdf-generator.js`, `js/search.js`, `js/navigation.js` | 🔴 Alto — toca em tudo |
| REF-02: Sistema de modais customizados | `feature/ref-02-custom-modals` | Criar `js/modal-system.js` com funções `confirm()`, `alert()`, `prompt()` custom. Substituir 15+ chamadas nativas | 🟡 Médio |
| REF-03: Remover inline styles | `feature/ref-03-remove-inline-styles` | Templates HTML → classes CSS. ~100 ocorrências | 🟢 Baixo |
| REF-04: `saveData` com merge parcial | `feature/ref-04-partial-save` | [model.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/js/model.js) — usar `updateDoc` + `setDoc merge` | 🟡 Médio |
| REF-05: Estratégia de cache para templates | `feature/ref-05-template-cache` | [view.js](file:///c:/Users/chris/Documentos/will/Projetos%20e%20Estudos/SistemaFinanceiro/js/view.js) — remover `{ cache: 'no-cache' }` | 🟢 Baixo |

**Ordem obrigatória**:
1. **REF-01 primeiro** (todas as features novas serão adicionadas nos módulos extraídos)
2. REF-02 e REF-05 podem ser paralelas
3. REF-03 pode ser paralela a qualquer outra
4. REF-04 após REF-01 (afeta a camada de dados que será refatorada)

> [!WARNING]
> **REF-01 é o PR de maior risco do projeto inteiro.** Vai tocar em todos os arquivos JS. Recomendação: fazer em sub-PRs (primeiro extrair `pdf-generator.js`, depois `search.js`, etc.) para reduzir o blast radius de cada merge.

---

### 🟢 FASE 4 — UX Premium
> **Duração estimada**: 1-2 semanas  
> **Objetivo**: Elevar a experiência do usuário ao nível esperado de um produto premium

| Tarefa | Branch | Depende de |
|---|---|---|
| UX-01: Loading states e skeletons | `feature/ux-01-loading-states` | REF-02 (modais custom) |
| UX-02: Estados vazios informativos | `feature/ux-02-empty-states` | REF-02 (usar modais como referência de design) |
| UX-03: Esc para fechar modais | `feature/ux-03-esc-close-modals` | — |
| UX-04: Click backdrop fecha modais | `feature/ux-04-backdrop-close` | — |
| UX-05: Debounce na busca global | `feature/ux-05-search-debounce` | — |
| UX-06: Navegação pelos resultados de busca | `feature/ux-06-search-navigation` | FIX-03 (busca multi-ano) |
| UX-07: Acessibilidade básica (aria-labels) | `feature/ux-07-accessibility` | REF-03 (inline styles removidos) |
| UX-08: Animações fadeUp nos KPIs | `feature/ux-08-kpi-animations` | — |
| UX-09: Seletor de ano no Dashboard | `feature/ux-09-year-selector-dashboard` | — |

**Podem ser paralelas**: UX-03, UX-04, UX-05, UX-08, UX-09 são independentes. As demais têm dependências suaves.

---

### 🔵 FASE 5 — Novas Funcionalidades
> **Duração estimada**: 3-4 semanas  
> **Objetivo**: Adicionar funcionalidades que geram valor direto para o usuário

| Tarefa | Branch | Depende de | Risco |
|---|---|---|---|
| FEAT-01: Orçamento por categoria | `feature/feat-01-budget-categories` | REF-01 | 🟡 Médio |
| FEAT-02: Duplicar mês anterior | `feature/feat-02-duplicate-month` | — | 🟢 Baixo |
| FEAT-03: Relatório anual PDF | `feature/feat-03-annual-pdf` | REF-01 | 🟡 Médio |
| FEAT-04: Parcelas de cartão | `feature/feat-04-card-installments` | REF-01 | 🔴 Alto |
| FEAT-05: Transações recorrentes cross-year | `feature/feat-05-recurring-transactions` | FEAT-04 | 🔴 Alto |
| FEAT-06: Notificações contas a vencer | `feature/feat-06-due-notifications` | FEAT-01, UX-06 | 🟡 Médio |

**Ordem recomendada**: FEAT-02 → FEAT-01 → FEAT-03 → FEAT-04 → FEAT-05 → FEAT-06

---

### 🟣 FASE 6 — Escala e Infraestrutura
> **Duração estimada**: 3-4 semanas  
> **Objetivo**: Preparar o app para crescimento e uso offline

| Tarefa | Branch | Depende de | Risco |
|---|---|---|---|
| INFRA-01: Service Worker + cache de assets | `feature/infra-01-service-worker` | UX-01 | 🟡 Médio |
| INFRA-02: Ícones PWA locais | `chore/infra-02-local-pwa-icons` | — | 🟢 Baixo |
| INFRA-03: IndexedDB como cache local | `feature/infra-03-indexeddb-cache` | REF-04 | 🔴 Alto |
| INFRA-04: Migrar Firestore para sub-coleções | `feature/infra-04-firestore-subcollections` | REF-04 | 🔴 **Muito Alto** |
| INFRA-05: Dark/Light theme toggle | `feature/infra-05-theme-toggle` | REF-03 | 🟡 Médio |

---

## 4. Padrão de Commits — Conventional Commits

### 4.1 Formato

```
<tipo>(<escopo>): <descrição curta em português>

[corpo opcional — explica O QUE e POR QUÊ]

[rodapé opcional — refs, breaking changes]
```

### 4.2 Tipos e Exemplos Contextualizados

| Tipo | Quando usar | Exemplo para este projeto |
|---|---|---|
| `feat` | Nova funcionalidade visível ao usuário | `feat(budget): adiciona orçamento mensal por categoria com alertas visuais` |
| `fix` | Correção de bug | `fix(import): aceitar estrutura years além de months na importação de backup` |
| `refactor` | Mudança de código sem alterar comportamento | `refactor(script): extrair lógica de PDF para js/pdf-generator.js` |
| `security` | Correção de vulnerabilidade | `security(view): aplicar escapeHTML em todas as renderizações de dados do usuário` |
| `style` | Mudança visual (CSS/HTML) sem lógica | `style(css): unificar regras duplicadas de table/th/td` |
| `perf` | Melhoria de performance | `perf(model): usar updateDoc com merge parcial em vez de setDoc completo` |
| `docs` | Documentação | `docs(readme): adicionar instruções de Firebase Security Rules` |
| `chore` | Tarefas de manutenção | `chore(pwa): migrar ícones do manifest para assets locais` |
| `test` | Testes | `test(import): adicionar cenários de importação legacy e current` |
| `ux` | Melhoria de experiência do usuário | `ux(modals): fechar modais com Esc e click no backdrop` |

### 4.3 Regras

- **Descrição no imperativo**: "adiciona", "corrige", "remove" (não "adicionando", "corrigido")
- **Máximo 72 caracteres** na primeira linha
- **Escopo** = área afetada: `view`, `model`, `script`, `css`, `import`, `search`, `pdf`, `cards`, `goals`, `budget`
- **Corpo** obrigatório para mudanças complexas — explique a decisão, não o código
- **Um commit por mudança lógica** — não misturar bugfix com feature no mesmo commit

### 4.4 Exemplos de Sequência Real

```bash
# Bom — commits atômicos e claros
security(view): aplicar escapeHTML nos renders de tabela fixa e variável
fix(search): expandir busca global para todos os anos disponíveis no db
refactor(script): extrair performGlobalSearch para js/search.js
ux(modals): implementar sistema de confirmação customizado
style(templates): migrar inline styles do monthly.html para classes CSS

# Ruim — commits vagos ou misturados
fix: correções diversas                      ← Vago, não diz o quê
feat: melhorias de UX e correção de busca    ← Mistura feat com fix
update: atualiza script.js                   ← Não informativo
```

---

## 5. Estratégia de Pull Requests

### 5.1 Quando Abrir um PR

- **Sempre** que uma branch estiver pronta para merge em `develop`
- Um PR = **uma unidade lógica de trabalho** (uma feature, um bugfix, uma refatoração)
- Abrir PR como **Draft** se quiser feedback antecipado antes de finalizar

### 5.2 Tamanho Ideal

| Tamanho | Linhas alteradas | Tempo de review | Recomendação |
|---|---|---|---|
| 🟢 Ideal | até 200 linhas | ~15 min | Preferir sempre este tamanho |
| 🟡 Aceitável | 200-400 linhas | ~30 min | Para refatorações inevitáveis |
| 🔴 Evitar | 400+ linhas | 1h+ | Dividir em sub-PRs |

### 5.3 Estratégia para PRs Grandes

O **REF-01** (dividir `script.js`) é inevitavelmente grande. Estratégia de sub-PRs:

```
feature/ref-01-split-script          ← Branch principal (acumula os sub-merges)
  ├── feature/ref-01a-extract-pdf     ← Sub-PR 1: Extrair pdf-generator.js (~100 linhas)
  ├── feature/ref-01b-extract-search  ← Sub-PR 2: Extrair search.js (~130 linhas)
  ├── feature/ref-01c-extract-cards   ← Sub-PR 3: Extrair cards-controller.js (~70 linhas)
  ├── feature/ref-01d-extract-goals   ← Sub-PR 4: Extrair goals-controller.js (~50 linhas)
  └── feature/ref-01e-extract-nav     ← Sub-PR 5: Extrair navigation.js + cleanup (~100 linhas)
```

Cada sub-PR é mergeado em `feature/ref-01-split-script`. Quando todos os sub-PRs forem concluídos, o PR principal vai para `develop`.

### 5.4 Checklist de Validação antes do Merge

```markdown
## Checklist do PR

### Funcional
- [ ] A funcionalidade/correção funciona como esperado
- [ ] Testado no navegador desktop (Chrome)
- [ ] Testado no navegador mobile (Chrome DevTools ou dispositivo)
- [ ] Não introduz regressões nas funcionalidades existentes

### Código
- [ ] Commits seguem Conventional Commits
- [ ] Sem `console.log` de debug remanescente
- [ ] Sem `// TODO` sem contexto
- [ ] Dados do usuário são renderizados com escapeHTML()
- [ ] Sem inline styles novos (usar classes CSS)

### Integração
- [ ] Branch está atualizada com `develop` (rebase feito)
- [ ] Sem conflitos de merge
- [ ] Build/deploy não quebra (app carrega e navega normalmente)
```

### 5.5 Template de Descrição do PR

```markdown
## O que foi feito
Descreva a mudança em 2-3 frases.

## Por que foi feito
Qual problema resolve ou qual melhoria traz.

## Como testar
Passos para verificar que a mudança funciona:
1. Abrir o app
2. Navegar para...
3. Verificar que...

## Screenshots/GIFs (se visual)
Antes | Depois

## Checklist
(copiar checklist acima)
```

---

## 6. Checkpoints Técnicos por Fase

### Checkpoint Fase 1 (Segurança) ✅
- [ ] Inserir `<script>alert(1)</script>` como descrição de transação → deve ser renderizado como texto, não executado
- [ ] Firestore Security Rules: tentar acessar dados de outro uid via API → deve retornar `permission-denied`
- [ ] App funciona normalmente após as mudanças (regressão zero)

### Checkpoint Fase 2 (Estabilidade) ✅
- [ ] Importar backup com estrutura `{ months: {...} }` (legacy) → funciona
- [ ] Importar backup com estrutura `{ years: {...} }` (atual) → funciona
- [ ] Pagar fatura em mês diferente do atual → data do lançamento corresponde ao mês visualizado
- [ ] Buscar uma transação que existe em 2025 enquanto visualiza 2026 → aparece nos resultados
- [ ] Ativar modo privacidade → tooltips dos gráficos não mostram valores reais
- [ ] CSS de tabelas consistente (sem sobreposição de regras)

### Checkpoint Fase 3 (Refatoração) ✅
- [ ] `script.js` reduzido para < 300 linhas (apenas orquestração e window.*)
- [ ] Cada módulo extraído funciona corretamente ao navegar nas telas correspondentes
- [ ] `confirm()` e `alert()` nativos: zero ocorrências no código (substituídos por modais custom)
- [ ] `saveData` faz apenas 1 write parcial (verificar no Firebase Console → Usage)
- [ ] Templates carregam do cache HTTP em navegações subsequentes (verificar Network tab)
- [ ] Nenhum inline style novo adicionado aos templates

### Checkpoint Fase 4 (UX) ✅
- [ ] Skeleton/loading visível durante carregamento inicial da nuvem
- [ ] Estado vazio bonito ao acessar Metas, Cartões e Gestão Mensal sem dados
- [ ] Tecla `Esc` fecha qualquer modal aberto
- [ ] Click no backdrop (fundo escuro) fecha modais
- [ ] Busca global com debounce: digitar rápido não trava o app
- [ ] Clicar em resultado da busca → navega para o mês/transação correspondente
- [ ] Botões de ícone têm `title` para tooltip
- [ ] KPIs no Dashboard animam com fadeUp ao aparecer

### Checkpoint Fase 5 (Funcionalidades) ✅
- [ ] Orçamento por categoria: definir limite de R$ 500 para ALIMENTAÇÃO → barra de progresso aparece, alerta visual ao atingir 80%
- [ ] Duplicar mês: clicar "Duplicar Mês Anterior" → estrutura de fixas e entradas copiada para o mês atual
- [ ] Relatório anual: gerar PDF com dados de 12 meses consolidados
- [ ] Parcelas: cadastrar compra de R$ 1.200 em 12x → R$ 100 aparece em cada fatura dos próximos 12 meses
- [ ] Recorrência cross-year: despesa fixa marcada como recorrente aparece automaticamente em Janeiro do próximo ano

### Checkpoint Fase 6 (Escala) ✅
- [ ] App funciona offline (Service Worker ativo, assets em cache)
- [ ] Ícone do PWA carrega mesmo sem internet
- [ ] Dados sobrevivem a perda de conexão (IndexedDB) e sincronizam quando online
- [ ] Usuário com 5+ anos de dados: carregamento em < 3s (sub-coleções)
- [ ] Toggle de tema: dark ↔ light sem glitches visuais

---

## 7. Backlog Completo de Desenvolvimento

### 🔴 Prioridade CRÍTICA

| ID | Tarefa | Objetivo | Dependências | Complexidade | Branch | Critério de Conclusão |
|---|---|---|---|---|---|---|
| SEC-01 | Aplicar `escapeHTML()` nos renders | Eliminar XSS | Nenhuma | 🟢 Baixa | `bugfix/sec-01-escape-html` | Zero rendering via innerHTML sem escape para dados do usuário |
| SEC-02 | Configurar Firebase Security Rules | Proteger dados de acesso não-autorizado | Nenhuma | 🟢 Baixa | `chore/sec-02-firestore-rules` | Rule `allow read, write: if request.auth.uid == userId` ativa |

### 🟠 Prioridade ALTA

| ID | Tarefa | Objetivo | Dependências | Complexidade | Branch | Critério de Conclusão |
|---|---|---|---|---|---|---|
| FIX-01 | Corrigir importação de backup | Aceitar formatos `months` e `years` | Nenhuma | 🟢 Baixa | `bugfix/fix-01-import-validation` | Importar backup v1 e v2 sem erro |
| FIX-02 | Corrigir data do `payInvoice` | Data coerente com mês selecionado | Nenhuma | 🟢 Baixa | `bugfix/fix-02-pay-invoice-date` | Data do lançamento = dia válido dentro do mês visualizado |
| FIX-03 | Busca global multi-ano | Pesquisar em todos os anos do banco | Nenhuma | 🟢 Baixa | `bugfix/fix-03-search-all-years` | Resultados incluem transações de qualquer ano |
| FIX-04 | Privacidade em tooltips | Mascarar valores nos tooltips dos Charts | Nenhuma | 🟢 Baixa | `bugfix/fix-04-privacy-tooltips` | Tooltip mostra "R$ •••••" com privacidade ativa |
| FIX-05 | Resolver CSS duplicado | Unificar regras conflitantes de tabela | Nenhuma | 🟢 Baixa | `bugfix/fix-05-css-duplicate-rules` | Apenas um bloco de `table/th/td` no CSS |
| REF-01 | Dividir `script.js` em módulos | Manutenibilidade e separação de concerns | SEC-01 | 🔴 Alta | `feature/ref-01-split-script` | `script.js` < 300 linhas; 6+ módulos separados |
| REF-02 | Sistema de modais customizados | Substituir `alert()`/`confirm()` nativos | SEC-01 | 🟡 Média | `feature/ref-02-custom-modals` | Zero `confirm()`/`alert()` nativos no código |
| REF-04 | `saveData` com merge parcial | Reduzir writes no Firestore | REF-01 | 🟡 Média | `feature/ref-04-partial-save` | `saveData` usa `updateDoc` ou `setDoc merge:true` |

### 🟡 Prioridade MÉDIA

| ID | Tarefa | Objetivo | Dependências | Complexidade | Branch | Critério de Conclusão |
|---|---|---|---|---|---|---|
| REF-03 | Remover inline styles | Código HTML limpo, styles em CSS | Nenhuma | 🟡 Média | `feature/ref-03-remove-inline-styles` | Zero `style="..."` nos templates (exceto dinâmicos) |
| REF-05 | Cache de templates | Evitar re-fetch desnecessário | Nenhuma | 🟢 Baixa | `feature/ref-05-template-cache` | `{ cache: 'no-cache' }` removido; templates servidos do cache HTTP |
| UX-01 | Loading states e skeletons | Feedback visual de carregamento | REF-02 | 🟡 Média | `feature/ux-01-loading-states` | Skeleton visível durante load da nuvem |
| UX-02 | Estados vazios informativos | UX empática para telas sem dados | REF-02 | 🟢 Baixa | `feature/ux-02-empty-states` | Ícone + texto + CTA em cada tela vazia |
| UX-03 | Esc fecha modais | UX desktop profissional | Nenhuma | 🟢 Baixa | `feature/ux-03-esc-close-modals` | Tecla Esc fecha qualquer modal aberto |
| UX-04 | Backdrop fecha modais | Padrão de UX esperado | Nenhuma | 🟢 Baixa | `feature/ux-04-backdrop-close` | Click no overlay escuro fecha o modal |
| UX-05 | Debounce na busca | Evitar processamento a cada tecla | Nenhuma | 🟢 Baixa | `feature/ux-05-search-debounce` | 300ms de debounce antes de executar busca |
| UX-06 | Navegação resultados busca | Clicar resultado → ir para transação | FIX-03 | 🟡 Média | `feature/ux-06-search-navigation` | Click navega para mês e destaca a transação |
| UX-07 | Acessibilidade básica | Inclusão e WCAG | REF-03 | 🟡 Média | `feature/ux-07-accessibility` | aria-labels em botões-ícone, roles em modais |
| UX-08 | Animações fadeUp KPIs | Impacto visual premium | Nenhuma | 🟢 Baixa | `feature/ux-08-kpi-animations` | Cards do Dashboard animam ao entrar na tela |
| UX-09 | Seletor de ano no Dashboard | Troca de ano sem sair do Dashboard | Nenhuma | 🟢 Baixa | `feature/ux-09-year-selector-dashboard` | Dropdown de ano visível no header do Dashboard |
| FEAT-01 | Orçamento por categoria | Controle proativo de gastos | REF-01 | 🟡 Média | `feature/feat-01-budget-categories` | Limites definíveis, barra de progresso, alertas |
| FEAT-02 | Duplicar mês anterior | Automatizar setup mensal | Nenhuma | 🟢 Baixa | `feature/feat-02-duplicate-month` | Botão copia fixas + entradas do mês anterior |
| FEAT-03 | Relatório anual PDF | Visão macro das finanças | REF-01 | 🟡 Média | `feature/feat-03-annual-pdf` | PDF com 12 meses consolidados, gráficos, KPIs |

### 🟢 Prioridade BAIXA

| ID | Tarefa | Objetivo | Dependências | Complexidade | Branch | Critério de Conclusão |
|---|---|---|---|---|---|---|
| FEAT-04 | Parcelas de cartão | Compras parceladas automáticas | REF-01 | 🔴 Alta | `feature/feat-04-card-installments` | Cadastrar 1x, dividir em N meses nas faturas |
| FEAT-05 | Recorrência cross-year | Fixas propagam entre anos | FEAT-04 | 🔴 Alta | `feature/feat-05-recurring-transactions` | Fixas aparecem automaticamente no próximo ano |
| FEAT-06 | Notificações de vencimento | Lembrete de contas pendentes | FEAT-01, UX-06 | 🟡 Média | `feature/feat-06-due-notifications` | Notification API dispara lembrete de contas pendentes |
| INFRA-01 | Service Worker | App funciona offline | UX-01 | 🟡 Média | `feature/infra-01-service-worker` | Assets em cache, app carrega sem internet |
| INFRA-02 | Ícones PWA locais | Identidade visual offline | Nenhuma | 🟢 Baixa | `chore/infra-02-local-pwa-icons` | Ícones servidos do próprio repositório |
| INFRA-03 | IndexedDB fallback | Resiliência de dados | REF-04 | 🔴 Alta | `feature/infra-03-indexeddb-cache` | Dados persistem localmente e sincronizam com Firestore |
| INFRA-04 | Sub-coleções Firestore | Escalabilidade de dados | REF-04 | 🔴 Muito Alta | `feature/infra-04-firestore-subcollections` | Dados segmentados por ano, carregamento incremental |
| INFRA-05 | Dark/Light theme | Preferência visual do usuário | REF-03 | 🟡 Média | `feature/infra-05-theme-toggle` | Toggle funcional, sem glitches, persiste preferência |

---

## 8. Estratégia para Manter o Projeto Organizado

### 8.1 Frequência de Commits

| Momento | Ação |
|---|---|
| A cada mudança lógica completa | Commit com mensagem descritiva |
| Nunca no final do dia com "WIP" | Se precisar pausar, use `git stash` |
| Antes de testar uma abordagem diferente | Commit do estado atual para poder voltar |

**Regra de ouro**: Se você precisar explicar o commit com "e também...", divida em dois commits.

### 8.2 Quando Sincronizar com `develop`

```bash
# ANTES de iniciar qualquer branch nova
git checkout develop && git pull origin develop

# DURANTE uma feature longa (a cada 2-3 dias)
git fetch origin
git rebase origin/develop

# Se o rebase gerar conflitos complexos, use merge pontual
git merge origin/develop
```

### 8.3 Como Evitar Conflitos de Merge

| Prática | Por quê |
|---|---|
| **Branches curtas** (2-5 dias max) | Menos divergência = menos conflitos |
| **Um arquivo por responsabilidade** | REF-01 resolve isso — hoje `script.js` é editado por todos |
| **Rebase frequente** de `develop` na feature | Detecta conflitos cedo, quando são pequenos |
| **Nunca editar `main` diretamente** | Toda mudança via PR preserva histórico linear |
| **Não tocar em CSS "global"** sem necessidade** | CSS é a maior fonte de conflitos em projetos front-end |

### 8.4 Como Lidar com Mudanças de Escopo

| Cenário | Ação |
|---|---|
| "Achei um bug enquanto fazia a feature" | Criar branch `bugfix/*` separada. Não misturar no commit da feature |
| "O escopo da feature cresceu" | Dividir em v1 (MVP) e v2 (melhorias). Entregar v1 primeiro |
| "Preciso refatorar algo para a feature funcionar" | Se a refatoração afeta outros módulos, fazer PR separado antes |
| "Descobri que a abordagem não funciona" | `git stash`, criar nova branch com abordagem alternativa. Se a antiga servir de referência, manter como branch morta temporária |

### 8.5 Como Dividir Funcionalidades Complexas

Exemplo: **FEAT-04 (Parcelas de cartão)**

```
feature/feat-04-card-installments       ← Branch principal

  Entrega 1: Modelo de dados
  ├── Adicionar campo `installments` no schema da transação
  ├── Migração para dados existentes (sem parcelas = null)
  └── Commit: feat(model): adicionar suporte a parcelas no schema de transações

  Entrega 2: UI do modal
  ├── Campo "Número de parcelas" no modal de transação (quando método = cartão)
  ├── Preview visual: "12x de R$ 100,00"
  └── Commit: feat(transactions): adicionar campo de parcelas no modal de gasto variável

  Entrega 3: Lógica de distribuição
  ├── Ao salvar, criar N itens distribuídos nos próximos N meses
  ├── Cada item referencia o ID original (para agrupar)
  └── Commit: feat(transactions): distribuir parcelas automaticamente nos meses subsequentes

  Entrega 4: Visualização no cartão
  ├── Fatura do cartão agrupa parcelas: "Notebook 3/12 — R$ 100"
  ├── Cálculo de fatura atualizado
  └── Commit: feat(cards): exibir parcelas agrupadas na fatura do cartão
```

### 8.6 Releases e Versionamento

Adotar **Semantic Versioning** (SemVer):

```
v2.0.0   ← Fase 1-3 completas (segurança + estabilidade + refatoração)
v2.1.0   ← Fase 4 (UX Premium)
v2.2.0   ← Fase 5 (novas funcionalidades - parte 1: orçamento, duplicar mês, PDF anual)
v2.3.0   ← Fase 5 (novas funcionalidades - parte 2: parcelas, recorrência, notificações)
v3.0.0   ← Fase 6 (infraestrutura - breaking changes na estrutura do Firestore)
```

| Componente | Quando incrementar |
|---|---|
| **MAJOR** (X.0.0) | Mudanças que quebram compatibilidade (migração de dados, nova estrutura Firestore) |
| **MINOR** (2.X.0) | Novas funcionalidades retrocompatíveis |
| **PATCH** (2.0.X) | Bugfixes e correções de segurança |

---

## Resumo Visual do Fluxo de Trabalho

```mermaid
graph TD
    A["📋 Selecionar tarefa do Backlog"] --> B["🌿 Criar branch seguindo convenção"]
    B --> C["💻 Desenvolver com commits atômicos"]
    C --> D["🔄 Rebase com develop"]
    D --> E["✅ Rodar checklist de validação"]
    E --> F{"Passou no checklist?"}
    F -->|Sim| G["📝 Abrir PR com template"]
    F -->|Não| C
    G --> H["👀 Auto-revisão do código"]
    H --> I["🔀 Merge para develop"]
    I --> J{"Fase completa?"}
    J -->|Sim| K["🏷️ Criar release branch"]
    J -->|Não| A
    K --> L["🧪 Rodar checkpoint da fase"]
    L --> M["🚀 Merge para main + tag de versão"]
    M --> N["🔄 Sync develop com main"]
    N --> A
```

---

> [!IMPORTANT]
> Este guia é um documento vivo. À medida que o projeto evolui, as prioridades podem mudar. O importante é manter a disciplina de: **branch por tarefa → commits atômicos → PR com checklist → checkpoint por fase → release controlada**.

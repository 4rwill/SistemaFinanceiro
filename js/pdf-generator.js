import { isExternalInvoicePayment, monthlySummary } from './finance.js';
// pdf-generator.js — Módulo responsável pela geração de relatórios PDF
import { db, MONTHS, selectedYear, getSessionRevision } from './model.js';
import { confirmUnmaskedExport, formatCurrency } from './privacy.js';
import { loadExternalScript } from './external-script.js';

const jsPdfScript = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const autoTableScript = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.1/jspdf.plugin.autotable.min.js';

// --- GERAÇÃO DE RELATÓRIO PDF CORPORATIVO (DESIGN PREMIUM) ---
export async function generatePDF() {
    const btn = document.getElementById('btn-export-pdf');
    if (btn.disabled) return;
    if (!confirmUnmaskedExport('relatório PDF')) return;
    const revision = getSessionRevision();
    const year = selectedYear;
    const currentMonth = document.getElementById('month-select').value;
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gerando Relatório...';
    btn.disabled = true;

    try {
        await loadExternalScript(jsPdfScript);
        await loadExternalScript(autoTableScript);
        if (revision !== getSessionRevision()) return;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const mesCapitalizado = currentMonth === 'marco' ? 'Março' : currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1);
        const data = db.years[year].months[currentMonth];

        // --- CÁLCULOS DO RESUMO (Com Histórico e Cartões) ---
        const currentIndex = MONTHS.indexOf(currentMonth);
        const totals = monthlySummary(db, year, currentIndex);
        const previousBalanceReal = totals.previousBalance;
        const currentInc = totals.income;
        const currentExpPaid = totals.cashExpenses;
        const balanceReal = totals.balance;
        // ==========================================
        // 🎨 INÍCIO DO DESIGN DO PDF
        // ==========================================

        // --- 1. CABEÇALHO ESCURO PREMIUM ---
        doc.setFillColor(15, 23, 42); // Fundo Slate 900 (Cor do App)
        doc.rect(0, 0, 210, 40, 'F'); // Barra superior de ponta a ponta

        // Nome do App (Dourado)
        doc.setFontSize(24);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(251, 191, 36);
        doc.text("S.I.P Finance", 14, 20);

        // Subtítulo e Datas (Branco)
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(255, 255, 255);
        doc.text(`Relatório de Gestão - ${mesCapitalizado}`, 14, 28);
        doc.text(`Emitido em: ${new Date().toLocaleDateString('pt-BR')}`, 14, 34);

        // --- 2. MINI-DASHBOARD (GRID DE RESUMO) ---
        // Transformamos o resumo de texto em uma tabela limpa e alinhada
        doc.autoTable({
            startY: 50,
            head: [['Saldo Anterior', 'Receitas', 'Despesas Pagas', 'Saldo em Caixa']],
            body: [[
                formatCurrency(previousBalanceReal),
                formatCurrency(currentInc),
                formatCurrency(currentExpPaid),
                formatCurrency(balanceReal)
            ]],
            theme: 'grid',
            headStyles: {
                fillColor: [241, 245, 249], // Fundo cinza bem clarinho
                textColor: [100, 116, 139], // Texto cinza chumbo
                halign: 'center',
                fontSize: 10,
                lineColor: [226, 232, 240], // Borda suave
                lineWidth: 0.1
            },
            bodyStyles: {
                halign: 'center',
                fontSize: 13,
                fontStyle: 'bold',
                textColor: [15, 23, 42],
                lineColor: [226, 232, 240],
                lineWidth: 0.1
            },
            columnStyles: {
                3: { textColor: balanceReal >= 0 ? [34, 197, 94] : [239, 68, 68] } // Colore o saldo final de verde ou vermelho
            },
            margin: { left: 14, right: 14 }
        });

        let currentY = doc.lastAutoTable.finalY + 6;

        // Aviso do saldo comprometido mais discreto embaixo do painel
        doc.setFontSize(10);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(100, 116, 139);
        doc.text(`* Saldo Comprometido (Considerando fixas pendentes do mês e saldo de cartões): ${formatCurrency(totals.projectedBalance)}`, 14, currentY);

        currentY += 15;

        // --- 3. DESIGN DAS TABELAS DE DADOS ---
        const tableOptions = {
            theme: 'plain', // Tira o estilo pesado padrão
            styles: {
                fontSize: 10,
                cellPadding: 4,
                lineColor: [226, 232, 240],
                lineWidth: { bottom: 0.5 } // Apenas uma linha fina separando as linhas
            },
            margin: { left: 14, right: 14 }
        };

        // TABELA 1: RECEITAS
        if (data.income.length > 0) {
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [['RECEITAS / ENTRADAS', 'Valor']],
                body: data.income.map(item => [item.desc, formatCurrency(item.val)]),
                headStyles: { fillColor: [255, 255, 255], textColor: [52, 211, 153], fontStyle: 'bold', fontSize: 11 }
            });
            currentY = doc.lastAutoTable.finalY + 10;
        }

        // TABELA 2: DESPESAS FIXAS
        if (data.fixed.length > 0) {
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [['DESPESAS FIXAS', 'Categoria', 'Status', 'Valor']],
                body: data.fixed.map(item => [
                    item.desc,
                    item.cat || 'GERAL',
                    item.paid ? 'Pago' : 'Pendente',
                    formatCurrency(item.val)
                ]),
                headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 11 },
                columnStyles: { 2: { fontStyle: 'italic' } }
            });
            currentY = doc.lastAutoTable.finalY + 10;
        }

        const variableSections = [
            ['GASTOS VARIÁVEIS', data.variable.filter(item => !isExternalInvoicePayment(item))],
            ['FATURAS PAGAS POR FORA DO APP', data.variable.filter(isExternalInvoicePayment)],
        ];
        for (const [heading, rows] of variableSections) {
            if (!rows.length) continue;
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [[heading, 'Data', 'Categoria', 'Valor']],
                body: rows.map(item => [
                    item.desc,
                    item.date ? new Date(item.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-',
                    item.cat || 'GERAL',
                    formatCurrency(item.val)
                ]),
                headStyles: { fillColor: [255, 255, 255], textColor: [251, 191, 36], fontStyle: 'bold', fontSize: 11 }
            });
            currentY = doc.lastAutoTable.finalY + 10;
        }

        // --- RODAPÉ ---
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(9);
            doc.setTextColor(150);
            doc.text(`Página ${i} de ${pageCount} • Gerado por S.I.P Finance`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
        }

        // Salva
        doc.save(`Relatorio_Financeiro_${currentMonth}_${year}.pdf`);

        const t = document.getElementById('toast');
        if (t) {
            t.innerHTML = '<i class="fas fa-check-circle" style="color: var(--success);"></i> Relatório Gerado!';
            t.classList.add('show');
            setTimeout(() => t.classList.remove('show'), 2000);
        }

    } catch (error) {
        console.error("Erro ao gerar PDF:", error);
        if (revision === getSessionRevision()) {
            alert('Não foi possível gerar o relatório. Confira a conexão e tente novamente.');
        }
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

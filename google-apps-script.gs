/**
 * Google Apps Script para salvar e consultar propostas em uma aba "Propostas"
 * da mesma planilha que já contém as modalidades de shows.
 *
 * COMO ATIVAR:
 * 1. Abra a planilha no Google Sheets.
 * 2. Vá em Extensões → Apps Script.
 * 3. Cole todo este código no arquivo Code.gs e salve.
 * 4. Clique em Implantar → Nova implantação → Tipo: App da Web.
 *    - Executar como: Eu (sua conta)
 *    - Quem pode acessar: Qualquer pessoa
 * 5. Copie a URL gerada e cole na constante APPS_SCRIPT_URL no index.html.
 */

const ABA_NOME = 'Propostas';
const CABECALHO = [
  'id',
  'nomeCliente',
  'tempoShow',
  'tipo',
  'entregas',
  'investimento',
  'dataEvento',
  'localEvento',
  'observacao',
  'dataEmissao',
  'dataValidade',
  'status',
  'nomeArquivo'
];

function obterAba() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(ABA_NOME);
  if (!aba) {
    aba = ss.insertSheet(ABA_NOME);
    aba.appendRow(CABECALHO);
    aba.setFrozenRows(1);
  }
  return aba;
}

function doGet() {
  const aba = obterAba();
  const valores = aba.getDataRange().getValues();
  if (valores.length <= 1) {
    return respostaJson({ ok: true, propostas: [] });
  }
  const headers = valores[0];
  const propostas = valores.slice(1).map((linha) => {
    const obj = {};
    headers.forEach((h, i) => {
      if (h === 'entregas') {
        try {
          obj[h] = JSON.parse(linha[i] || '[]');
        } catch {
          obj[h] = linha[i] ? [String(linha[i])] : [];
        }
      } else {
        obj[h] = linha[i] !== undefined && linha[i] !== null ? String(linha[i]) : '';
      }
    });
    return obj;
  }).reverse();

  return respostaJson({ ok: true, propostas });
}

function doPost(e) {
  const aba = obterAba();
  const body = JSON.parse((e.postData && e.postData.contents) || '{}');
  const acao = body.acao || 'salvar';

  if (acao === 'salvar' && body.proposta) {
    const p = body.proposta;
    const linha = CABECALHO.map((col) => {
      if (col === 'entregas') return JSON.stringify(p.entregas || []);
      return p[col] !== undefined && p[col] !== null ? String(p[col]) : '';
    });
    aba.appendRow(linha);
    return respostaJson({ ok: true });
  }

  if (acao === 'atualizar' && body.proposta && body.proposta.id) {
    const p = body.proposta;
    const valores = aba.getDataRange().getValues();
    for (let i = 1; i < valores.length; i++) {
      if (String(valores[i][0]) === String(p.id)) {
        const linha = CABECALHO.map((col) => {
          if (col === 'entregas') return JSON.stringify(p.entregas || []);
          return p[col] !== undefined && p[col] !== null ? String(p[col]) : '';
        });
        aba.getRange(i + 1, 1, 1, CABECALHO.length).setValues([linha]);
        return respostaJson({ ok: true });
      }
    }
    return respostaJson({ ok: false, erro: 'Proposta não encontrada' });
  }

  if (acao === 'status' && body.id && body.status) {
    const valores = aba.getDataRange().getValues();
    const colStatus = CABECALHO.indexOf('status') + 1;
    for (let i = 1; i < valores.length; i++) {
      if (String(valores[i][0]) === String(body.id)) {
        aba.getRange(i + 1, colStatus).setValue(body.status);
        return respostaJson({ ok: true });
      }
    }
    return respostaJson({ ok: false, erro: 'Proposta não encontrada' });
  }

  if (acao === 'excluir' && body.id) {
    const valores = aba.getDataRange().getValues();
    for (let i = 1; i < valores.length; i++) {
      if (String(valores[i][0]) === String(body.id)) {
        aba.deleteRow(i + 1);
        return respostaJson({ ok: true });
      }
    }
    return respostaJson({ ok: false, erro: 'Proposta não encontrada' });
  }

  return respostaJson({ ok: false, erro: 'Ação inválida' });
}

function respostaJson(dados) {
  return ContentService
    .createTextOutput(JSON.stringify(dados))
    .setMimeType(ContentService.MimeType.JSON);
}

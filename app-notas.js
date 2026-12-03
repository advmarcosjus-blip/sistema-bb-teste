/* ---------- NOTAS FISCAIS ---------- */
// Reúne as notas emitidas (pelo sistema ou informadas à mão) e as receitas que ainda esperam nota.
const NF = { sit:'todas', per:'mes', busca:'' };
let nfEmis = []; // emissões feitas pelo sistema (tabela nfse_emissoes)

VIEWS.notas = async () => {
  $('#view').innerHTML = '<div class="card empty">Carregando notas...</div>';
  const { data } = await sb.from('nfse_emissoes').select('*').eq('status','emitida').order('created_at',{ascending:false});
  nfEmis = data || [];
  if(S.view==='notas') pintarNotas();
};

function linhasNotas(){
  const emisDe = id => nfEmis.find(e=>e.lancamento_id===id);
  const R = lancE().filter(l=>l.tipo==='receita' && l.escopo==='escritorio');
  const linhas = [];
  R.forEach(l=>{
    const e = emisDe(l.id), canc = e && e.cancel_status==='cancelada';
    if(l.nf_emitida || e){
      linhas.push({ l, e, sit: canc?'cancelada':'emitida', numero: (e&&e.numero) || l.nf_numero || '',
        data: e ? (e.created_at||'').slice(0,10) : (l.data_pagamento||l.data) });
      if(canc && nfPendente(l)) linhas.push({ l, sit:'pendente', numero:'', data: l.data_pagamento||l.data });
    } else if(nfPendente(l)){
      linhas.push({ l, sit:'pendente', numero:'', data: l.data_pagamento||l.data });
    }
  });
  return linhas;
}

function pintarNotas(){
  const ano = S.mes.slice(0,4);
  const noPer = d => NF.per==='tudo' || (d && (NF.per==='mes' ? ym(d)===S.mes : d.slice(0,4)===ano));
  const todas = linhasNotas().filter(x=>noPer(x.data));
  const b = NF.busca.trim().toLowerCase();
  const L = todas.filter(x => (NF.sit==='todas' || x.sit===NF.sit) &&
    (!b || String(x.numero).toLowerCase().includes(b) || nomeCli(x.l.cliente_id).toLowerCase().includes(b) || (x.l.descricao||'').toLowerCase().includes(b)))
    .sort((a,c)=> (a.sit==='pendente')-(c.sit==='pendente') || (c.data||'').localeCompare(a.data||'') || (Number(c.numero)||0)-(Number(a.numero)||0));
  const soma = s => todas.filter(x=>x.sit===s).reduce((t,x)=>t+Number(x.l.valor),0);
  const qtd = s => todas.filter(x=>x.sit===s).length;
  const temCanc = qtd('cancelada')>0;
  const perTxt = NF.per==='mes' ? 'no mês' : NF.per==='ano' ? 'em '+ano : 'no total';
  const segBtn = (grupo,v,t) => `<button class="${NF[grupo]===v?'on':''}" onclick="NF.${grupo}='${v}';pintarNotas()">${t}</button>`;
  const pill = x => x.sit==='emitida' ? '<span class="pill ok">Emitida</span>' : x.sit==='cancelada' ? '<span class="pill late">Cancelada</span>' : '<span class="pill" style="background:#fff4e0;color:#9a5b00">Pendente</span>';
  const acoes = x => {
    const l = x.l, bts = [];
    if(x.e && x.e.nfse_xml) bts.push(`<button class="btn sm" onclick="baixarDanfse('${l.id}')">Baixar nota</button>`);
    if(x.sit==='pendente' && ehDono()) bts.push(`<button class="btn sm pri" onclick="emitirNfse('${l.id}')">Emitir</button>`);
    bts.push(`<button class="btn sm" onclick="formLanc('${l.id}')">Lançamento</button>`);
    return bts.join(' ');
  };
  const origem = x => x.sit==='pendente' ? '' : x.e ? (x.e.ambiente==='restrita' ? ' <span class="pill neu" title="Nota de teste do governo, sem valor">teste</span>' : '') : ' <span class="muted" style="font-size:11px" title="Número informado no lançamento; a nota foi emitida fora do sistema">emitida fora</span>';

  $('#view').innerHTML = `
  <div class="filters">
    <div class="seg">${segBtn('per','mes','Mês')}${segBtn('per','ano','Ano '+ano)}${segBtn('per','tudo','Tudo')}</div>
    <div class="seg">${segBtn('sit','todas','Todas')}${segBtn('sit','emitida','Emitidas')}${segBtn('sit','pendente','Pendentes')}${temCanc?segBtn('sit','cancelada','Canceladas'):''}</div>
    <input id="nfBusca" placeholder="Buscar nº da nota, cliente ou descrição..." style="min-width:260px" value="${esc(NF.busca)}">
  </div>
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">Notas emitidas ${perTxt}</div><div class="val">${brl(soma('emitida'))}</div><div class="sub">${qtd('emitida')} nota(s)</div></div>
    <div class="card kpi"><div class="lbl">Recebido sem nota ${perTxt}</div><div class="val ${qtd('pendente')?'neg':''}">${brl(soma('pendente'))}</div><div class="sub">${qtd('pendente')} receita(s) declarada(s) aguardando nota</div></div>
    ${temCanc?`<div class="card kpi"><div class="lbl">Canceladas ${perTxt}</div><div class="val">${brl(soma('cancelada'))}</div><div class="sub">${qtd('cancelada')} nota(s)</div></div>`:''}
  </div>
  <div class="card" style="padding:0"><div class="tbl-wrap"><table><thead><tr><th>Nº da nota</th><th>Data</th><th>Cliente</th><th>Descrição</th><th>Situação</th><th class="num">Valor</th><th></th></tr></thead><tbody>
  ${L.map(x=>`<tr><td><b>${esc(String(x.numero||'—'))}</b>${origem(x)}</td><td>${fdata(x.data)}</td><td>${esc(nomeCli(x.l.cliente_id))}</td><td>${esc(x.l.descricao||'')}</td><td>${pill(x)}</td><td class="num">${brl(x.l.valor)}</td><td class="num" style="white-space:nowrap">${acoes(x)}</td></tr>`).join('')
    || `<tr><td colspan="7" class="empty">Nenhuma nota ${NF.sit==='pendente'?'pendente':NF.sit==='cancelada'?'cancelada':NF.sit==='emitida'?'emitida':'nem pendência'} ${perTxt}.</td></tr>`}
  </tbody></table></div></div>
  <p class="muted" style="font-size:12px;margin-top:8px">Pendentes: receitas do escritório marcadas como declaradas, já recebidas e sem nota informada. "Emitida fora" indica nota cujo número foi digitado no lançamento.</p>`;
  const inp = $('#nfBusca');
  inp.oninput = () => { NF.busca = inp.value; const p = inp.selectionStart; pintarNotas(); const n=$('#nfBusca'); n.focus(); n.setSelectionRange(p,p); };
}

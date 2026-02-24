// Variáveis globais para guardar a última pesquisa na memória
let ultimosDadosAge = [];
let ultimosDadosLink = [];
let ultimosDadosI10 = [];

// --- CONTROLE DA BARRA LATERAL ---
function toggleSidebar() {
    const sidebar = document.getElementById("sidebar");
    sidebar.classList.toggle("collapsed");
}

// 1. Controle de abrir/fechar o menu flutuante
function toggleFiltros() {
    document.getElementById("menuFiltros").classList.toggle("show");
}

// Fecha o menu se o usuário clicar em qualquer outro lugar da tela
window.onclick = function(event) {
    if (!event.target.closest('#btnFiltros') && !event.target.closest('#menuFiltros')) {
        const menu = document.getElementById("menuFiltros");
        if (menu.classList.contains('show')) {
            menu.classList.remove('show');
        }
    }
}

// 2. Permite pesquisar apertando Enter
function verificarEnter(event) {
    if (event.key === "Enter") {
        buscarCliente();
    }
}

// 3. Função Principal de Busca na API
async function buscarCliente() {
    document.title = "Buscando...";
    const input = document.getElementById("inputBusca");
    const termo = input.value.trim();
    
    const colAge = document.getElementById("col-age");
    const colLink = document.getElementById("col-link");
    const colI10 = document.getElementById("col-i10");

    if (!termo) {
        alert("Por favor, digite o nome ou CPF do cliente.");
        return;
    }

    const loadingHTML = `<div class="msg-vazia"><i class="ph ph-spinner ph-spin" style="font-size: 32px;"></i><p>Buscando...</p></div>`;
    colAge.innerHTML = loadingHTML;
    colLink.innerHTML = loadingHTML;
    colI10.innerHTML = loadingHTML;

    try {
        const resposta = await fetch(`/api/buscar/${termo}`);
        const json = await resposta.json();

        if (json.dados && json.dados.length > 0) {
            // Salva na memória do navegador
            ultimosDadosAge = json.dados.filter(c => c.origem_banco === "Age Fibra");
            ultimosDadosLink = json.dados.filter(c => c.origem_banco === "Link Net");
            ultimosDadosI10 = json.dados.filter(c => c.origem_banco === "I10 Telecom");
        } else {
            // Zera a memória se não achar nada
            ultimosDadosAge = [];
            ultimosDadosLink = [];
            ultimosDadosI10 = [];
        }

        // Chama a função que desenha na tela
        atualizarCards();

        document.title = "Resultados para: " + termo;

        if (json.dados && json.dados.length > 0) {
                document.getElementById("btnExportar").style.display = "flex";
            } else {
                document.getElementById("btnExportar").style.display = "none";
            }

    } catch (erro) {
        console.error("Erro na API:", erro);
        const erroHTML = `<div class="msg-vazia" style="color: #dc2626;">Erro de conexão com a API.</div>`;
        colAge.innerHTML = erroHTML;
        colLink.innerHTML = erroHTML;
        colI10.innerHTML = erroHTML;
    }
}

// 4. Função que atualiza a tela baseada nos checkboxes
function atualizarCards() {
    const colAge = document.getElementById("col-age");
    const colLink = document.getElementById("col-link");
    const colI10 = document.getElementById("col-i10");
    
    const msgVaziaHTML = `
        <div class="card msg-vazia" style="padding: 20px;">
            <span style='font-size: 32px;'>📭</span>
            <p style='margin-top: 10px; font-weight: 500;'>Cliente não possui contrato</p>
        </div>
    `;

    colAge.innerHTML = ultimosDadosAge.length > 0 ? ultimosDadosAge.map(criarCardHTML).join('') : msgVaziaHTML;
    colLink.innerHTML = ultimosDadosLink.length > 0 ? ultimosDadosLink.map(criarCardHTML).join('') : msgVaziaHTML;
    colI10.innerHTML = ultimosDadosI10.length > 0 ? ultimosDadosI10.map(criarCardHTML).join('') : msgVaziaHTML;
}

// 5. Função que monta cada Card HTML verificando os filtros
function criarCardHTML(cliente) {
    const nome = cliente.nome_cliente || "Sem Nome";
    const inicial = nome.charAt(0).toUpperCase();
    
    let corStatus = "#eab308";
    const statusLimpo = (cliente.status_contrato || "").toLowerCase().trim();
    if (statusLimpo === "cancelado") corStatus = "#dc2626";
    else if (statusLimpo === "normal" || statusLimpo === "serviço habilitado" || statusLimpo === "servico habilitado") corStatus = "#1bad07";

    const formatarData = (dataSQL) => {
        if (!dataSQL) return "-";
        const partes = dataSQL.split("-");
        return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataSQL;
    };

    // Pega o estado atual de cada caixinha de filtro do HTML
    const mostrarContrato = document.querySelector('input[value="contrato"]').checked;
    const mostrarDocumento = document.querySelector('input[value="documento"]').checked;
    const mostrarCadastro = document.querySelector('input[value="cadastro"]').checked;
    const mostrarAprovacao = document.querySelector('input[value="aprovacao"]').checked;
    const mostrarSituacao = document.querySelector('input[value="situacao"]').checked;
    const mostrarDataCancel = document.querySelector('input[value="data_cancelamento"]').checked;
    const mostrarTipoCancel = document.querySelector('input[value="tipo_cancelamento"]').checked;
    const mostrarCidade = document.querySelector('input[value="cidade"]').checked;

    // Constrói apenas as linhas que estão marcadas como "true"
    let linhasHTML = '';
    
    if (mostrarContrato) linhasHTML += `<div class="card-linha"><span>Contrato:</span> <span>${cliente.contrato_id || "-"}</span></div>`;
    if (mostrarDocumento) linhasHTML += `<div class="card-linha"><span>Documento:</span> <span>${cliente.cpf || "-"}</span></div>`;
    if (mostrarCadastro) linhasHTML += `<div class="card-linha"><span>Data Cadastro:</span> <span>${formatarData(cliente.data_cadastro)}</span></div>`;
    if (mostrarAprovacao) linhasHTML += `<div class="card-linha"><span>Data Aprovação:</span> <span>${formatarData(cliente.data_aprovacao)}</span></div>`;
    if (mostrarSituacao) linhasHTML += `<div class="card-linha"><span>Situação:</span> <span style="color: ${corStatus}; font-weight: bold;">${cliente.status_contrato || "-"}</span></div>`;
    if (mostrarDataCancel) linhasHTML += `<div class="card-linha"><span>Data Cancelamento:</span> <span>${formatarData(cliente.data_cancelamento)}</span></div>`;
    if (mostrarTipoCancel) linhasHTML += `<div class="card-linha"><span>Motivo Cancelamento:</span> <span>${cliente.motivo_cancelamento || "-"}</span></div>`;
    if (mostrarCidade) linhasHTML += `<div class="card-linha"><span>Cidade:</span> <span>${cliente.cidade || "-"}</span></div>`;

    return `
        <div class="card">
            <div class="card-header">
                <div class="avatar">${inicial}</div>
                <div>
                    <div class="card-title">${nome}</div>
                </div>
            </div>
            ${linhasHTML}
            <button class="btn-card">Abrir Perfil</button>
        </div>
    `;
}

function exportarParaExcel() {
    // 1. Recupera o último ID salvo ou começa em 0 se for a primeira vez
    let contagemAtual = localStorage.getItem('contador_relatorios') || 0;
    
    // 2. Incrementa o contador
    contagemAtual = parseInt(contagemAtual) + 1;
    
    // 3. Salva o novo valor de volta no navegador para o próximo uso
    localStorage.setItem('contador_relatorios', contagemAtual);

    // Unificamos todos os dados da memória em uma única lista
    const todosResultados = [...ultimosDadosAge, ...ultimosDadosLink, ...ultimosDadosI10];

    if (todosResultados.length === 0) return;

    const planilha = XLSX.utils.json_to_sheet(todosResultados);
    const livro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(livro, planilha, "Resultados Blacklist");

    const termoBusca = document.getElementById("inputBusca").value;
    
    // 4. Aplica o ID de contagem no nome do arquivo (ex: relatorio_001_Matheus.xlsx)
    const idFormatado = String(contagemAtual).padStart(3, '0'); // Deixa como 001, 002...
    XLSX.writeFile(livro, `relatorio_${idFormatado}.xlsx`);
    
    console.log(`Relatório #${idFormatado} gerado com sucesso.`);
}
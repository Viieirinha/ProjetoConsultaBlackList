from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import psycopg2
import psycopg2.extras
import re

app = FastAPI(title="Beyond UI API", description="API de Consulta Multi-Banco")

# Libera o acesso para o seu futuro Frontend (HTML/JS) conversar com esta API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Substitua aqui pelas credenciais reais que estavam no seu st.secrets
CREDENCIAIS_BANCOS = {
    "banco_voalle_age": {"host": "144.22.173.101", "port": "5432", "dbname": "dbemp00489", "user": "cliente_matheus_fagundes", "password": "YzkwMTE5YzYxY2Q5"},
    "banco_hubsoft_link": {"host": "networkisp.hubsoft.com.br", "port": "9432", "dbname": "hubsoft", "user": "age_leitura", "password": "c581989519d757a3ca52f24ad5462f31d343d0ee"},
    "banco_hubsoft_i10": {"host": "i10telecom.hubsoft.com.br", "port": "9432", "dbname": "hubsoft", "user": "planejamento_age", "password": "c8fcbe60e97783a6586180a7c4421bd9841d7976"}
}

QUERIES_CONFIG = {
    "banco_voalle_age": {
        "origem": "Age Fibra",
        "sql": """
            select
                c.id as contrato_id,
                p.name as nome_cliente,
                p.tx_id as cpf,
                date(c.created) as data_cadastro,
                c.approval_date as data_aprovacao,
                c.cancellation_date as data_cancelamento,
                c.v_status as status_contrato,
                case
                    WHEN c.cancellation_motive is null THEN ''
                    WHEN c.cancellation_motive ilike '%%inad%%' THEN 'INVOL'
                    WHEN c.cancellation_motive ilike '%%modem já recolhido%%' THEN 'INVOL'
                    WHEN c.cancellation_motive ilike '%%Migrado%%' THEN 'MIGRADO'
                    WHEN c.cancellation_motive ilike '%%cliente realizou assinatura do termo%%' THEN 'INVOL'
                    -- Nos sinais de igual (=) não precisa mudar nada
                    WHEN c.cancellation_motive = 'Cancelamento Efetivo - Cancelamento Automático' THEN 'INVOL'
                    WHEN c.cancellation_motive = 'Cancelamento Efetivo - Inadimplência' THEN 'INVOL'
                    WHEN c.cancellation_motive = 'Cancelamento Efetivo - Inviabilidade Técnica Mudança de Endereço' THEN 'VOL'
                    WHEN c.cancellation_motive = 'Desistiu da alteração de plano.' THEN 'INVOL'
                    WHEN c.cancellation_motive = 'Desistiu de fazer a instalação' THEN 'INVOL'
                    WHEN c.cancellation_motive = 'INCORRETOS NO IXC' THEN '-'
                    WHEN c.cancellation_motive = 'Logins Cancelados IXC' THEN '-'
                    WHEN c.cancellation_motive = 'Mudança de Serviço' THEN '-'
                    WHEN c.cancellation_motive = 'Teste cleirrander' THEN 'TESTE'
                    WHEN c.cancellation_motive = 'Troca de Titularidade' THEN 'INVOL'
                    else 'VOL'
                end as motivo_cancelamento,
                pa.neighborhood as cidade
            from contracts c
            inner join erp.people p on p.id = c.client_id
            inner join people_addresses pa on pa.id = c.people_address_id
            WHERE p.name ILIKE %(t)s OR REGEXP_REPLACE(p.tx_id, '\\\\D', '', 'g') ILIKE %(tc)s
        """
    },
    "banco_hubsoft_link": {
        "origem": "Link Net",
        "sql": """
            select
                cs.id_cliente_servico as contrato_id,
                c.nome_razaosocial AS nome_cliente,
                c.cpf_cnpj as cpf,
                date(cs.data_cadastro) as data_cadastro,
                date(cs.data_habilitacao) as data_aprovacao,
                ss.descricao as status_contrato,
                mc.descricao as motivo_cancelamento,
                en.bairro as cidade
            FROM cliente_servico cs
            INNER JOIN cliente c ON c.id_cliente = cs.id_cliente
            INNER JOIN servico_status ss ON ss.id_servico_status = cs.id_servico_status
            left join motivo_cancelamento mc ON mc.id_motivo_cancelamento = cs.id_motivo_cancelamento
            inner join cliente_endereco_numero cen ON cen.id_cliente = c.id_cliente
            inner join endereco_numero en ON en.id_endereco_numero = cen.id_endereco_numero
            WHERE c.nome_razaosocial ILIKE %(t)s OR REGEXP_REPLACE(c.cpf_cnpj, '\\\\D', '', 'g') ILIKE %(tc)s
        """
    },
    "banco_hubsoft_i10": {
        "origem": "I10 Telecom",
        "sql": """
            select
                cs.id_cliente_servico as contrato_id,
                c.nome_razaosocial AS nome_cliente,
                c.cpf_cnpj as cpf,
                date(cs.data_cadastro) as data_cadastro,
                date(cs.data_habilitacao) as data_aprovacao,
                ss.descricao as status_contrato,
                mc.descricao as motivo_cancelamento,
                en.bairro as cidade
            FROM cliente_servico cs
            INNER JOIN cliente c ON c.id_cliente = cs.id_cliente
            INNER JOIN servico_status ss ON ss.id_servico_status = cs.id_servico_status
            left join motivo_cancelamento mc ON mc.id_motivo_cancelamento = cs.id_motivo_cancelamento
            inner join cliente_endereco_numero cen ON cen.id_cliente = c.id_cliente
            inner join endereco_numero en ON en.id_endereco_numero = cen.id_endereco_numero
            WHERE c.nome_razaosocial ILIKE %(t)s OR REGEXP_REPLACE(c.cpf_cnpj, '\\\\D', '', 'g') ILIKE %(tc)s
        """
    }
}

@app.get("/api/buscar/{termo}")
def buscar_cliente(termo: str):
    resultados_finais = []
    termo_limpo = re.sub(r'\D', '', termo)
    params = {"t": f"%{termo}%", "tc": f"%{termo_limpo if termo_limpo else termo}%"}

    for chave_banco, config in QUERIES_CONFIG.items():
        try:
            credenciais = CREDENCIAIS_BANCOS[chave_banco]
            conexao = psycopg2.connect(**credenciais)
            
            # RealDictCursor é o segredo para o Python devolver nomes das colunas junto com os valores
            cursor = conexao.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
            cursor.execute(config['sql'], params)
            
            linhas = cursor.fetchall()
            
            # Adicionamos a origem (qual banco) para o frontend saber renderizar o título do card
            for linha in linhas:
                linha['origem_banco'] = config['origem']
                resultados_finais.append(linha)

            cursor.close()
            conexao.close()
        except Exception as e:
            print(f"Erro no banco {chave_banco}: {e}")
            # Em vez de quebrar a API inteira, apenas ignoramos o banco que falhou e seguimos para o próximo
            continue

    return {"status": "sucesso", "total_encontrado": len(resultados_finais), "dados": resultados_finais}

# Coloque isso bem no final do arquivo api.py
app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")
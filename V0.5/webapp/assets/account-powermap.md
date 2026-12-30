# Skill: account-powermap

Use esta skill no seu assistente de IA para gerar o organograma completo de uma empresa.

## Como usar

No assistente, peça:
> "Use a skill account-powermap para mapear os stakeholders da empresa [NOME DA EMPRESA]"

O assistente irá pesquisar automaticamente, montar o organograma e gerar uma
tabela no formato abaixo. Copie o output completo e cole no botão
"Importar Powermap" do app.

## Formato de output

O output gerado pela skill segue este formato:

```markdown
# Powermap {Nome da Empresa}

> **Empresa:** {Nome da Empresa}

## Tabela Principal

| id | parent_id | nome | cargo_curto | cargo_completo | nivel | area | email | telefone | linkedin_url | foto_url | confianca |
|----|-----------|------|-------------|----------------|-------|------|-------|----------|--------------|----------|-----------|
| 1 | 0 | Nome Sobrenome | CEO | Chief Executive Officer | 1 | Executivo | email@empresa.com | | | | HIGH |
| 2 | 1 | Nome Sobrenome | CFO | Chief Financial Officer | 2 | Finanças | | | | | MED |
```

## Campos

- **id**: número sequencial (1, 2, 3...)
- **parent_id**: id do gestor direto (0 = raiz/CEO)
- **nome**: nome completo
- **cargo_curto**: título curto (ex: CEO, CFO, Dir. TI)
- **cargo_completo**: título por extenso
- **nivel**: profundidade na hierarquia (1 = C-level)
- **area**: departamento ou área
- **email, telefone, linkedin_url, foto_url**: contato (opcional)
- **confianca**: HIGH | MED | LOW (qualidade da informação pesquisada)

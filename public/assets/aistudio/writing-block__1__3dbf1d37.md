# ESPECIFICAÇÃO TÉCNICA PARA IMPLEMENTAÇÃO
## Módulo de consulta e acompanhamento dos Projetos de Lei do Congresso Nacional (PLNs)

**Versão:** 2.0, revisada em 05/11/2026  
**Destinatário:** IA programadora com atribuições de engenharia de software sênior  
**Arquitetura:** APIs oficiais do Senado, extração determinística de dados, Firebase e armazenamento local  
**Restrição obrigatória:** nenhuma utilização de APIs, modelos ou serviços de inteligência artificial durante a execução do módulo.

### 1. Objetivo e escopo

Desenvolva e integre ao aplicativo existente um módulo para consulta, acompanhamento e filtragem de todos os Projetos de Lei do Congresso Nacional (PLNs), organizados por ano de apresentação.

A implementação deve permitir consultar os projetos encaminhados pelo Poder Executivo, identificar sua natureza orçamentária, obter valores de créditos adicionais, discriminar os recursos por órgão e unidade orçamentária e acompanhar a tramitação até seu encerramento.

O módulo deve funcionar integralmente por programação convencional. A obtenção, transformação, classificação, validação, atualização e apresentação dos dados não poderão depender de qualquer modelo de IA.

**São expressamente proibidos no ambiente de execução:**

- Chamadas a APIs de modelos de linguagem, ferramentas de IA generativa ou serviços de inferência.
- Classificação automática por LLMs, embeddings ou modelos de linguagem locais.
- Extração de tabelas baseada em modelos de IA.
- Geração de resumos por IA.
- Dependência de respostas previamente produzidas por IA como fonte de informação.
- Utilização do conteúdo da seção "Entenda a proposta" do portal do Congresso, pois essa seção pode conter explicações produzidas por IA.

Utilize exclusivamente dados oficiais, funções determinísticas, regras de negócio explícitas e bibliotecas convencionais de processamento de dados.

Preserve a estrutura, a autenticação, as funcionalidades e a configuração Firebase do aplicativo existente.

### 2. Fontes e responsabilidades

Implemente conectores independentes, com responsabilidade definida para cada fonte.

| Fonte | Dados | Prioridade |
|---|---|---|
| API Legislativa do Senado | Identificação, ementa, autoria, datas, situação, relatoria, documentos e tramitação | Primária para dados legislativos |
| Portal de Propostas Orçamentárias do Senado | Tipo de crédito, valor total, órgão e unidade orçamentária beneficiados, valor por unidade | Primária para valores da proposta |
| Ficha individual da matéria no Congresso | Dados da matéria e tabela de unidades orçamentárias | Alternativa e conferência |
| Documentos originais do PLN | Quadros de aplicação e cancelamento, classificações e histórico de versões | Complementar e auditoria |
| SIOP Dados Abertos | Cadastros orçamentários e alterações registradas por unidade | Enriquecimento e validação posterior |

Fontes:

API do Senado:
https://legis.senado.leg.br/dadosabertos/api-docs/swagger-ui/index.html

Propostas Orçamentárias:
https://www.congressonacional.leg.br/web/orcamento/acompanhe/propostas

Ficha individual:
https://www.congressonacional.leg.br/materias/pesquisa

Dados Abertos do SIOP:
https://www1.siop.planejamento.gov.br/siopdoc/doku.php?id=acesso_publico:dados_abertos

**Regra de precedência:** a API legislativa define a identidade e a tramitação do PLN. Os registros orçamentários oficiais definem a destinação e os valores. Nenhuma fonte isolada deverá sobrescrever campos de natureza diferente.

O sistema deverá registrar a origem individual de cada informação, permitindo saber qual fonte e qual versão produziram determinado campo.

### 3. Arquitetura obrigatória

Organize o módulo em seis componentes:

1. `SenateLegislativeClient`: cliente para as APIs legislativas do Senado.
2. `SenateBudgetClient`: cliente para dados orçamentários publicados pelo Senado.
3. `BudgetDocumentParser`: extrator determinístico de anexos, utilizado apenas quando necessário.
4. `PLNNormalizerValidator`: normalização, relacionamento, classificação e validação dos registros.
5. `PLNSyncService`: sincronização entre fontes oficiais, Firebase e cache local.
6. `PLNModule`: interface de consulta, filtros, listagem e detalhes.

Todos os componentes devem ter interfaces tipadas, tratamento de falhas, testes automatizados e logs estruturados.

A obtenção de dados externos e o processamento de documentos deverão ocorrer no backend. O frontend deverá consumir dados normalizados do Firebase.

Não implemente chamadas repetitivas às fontes oficiais diretamente no navegador dos usuários.

### 4. Consulta à API Legislativa do Senado

#### 4.1. Descoberta dos projetos

Utilize a API REST:

`https://legis.senado.leg.br/dadosabertos/`

Como ponto de entrada, utilize a pesquisa básica:

`GET /materia/pesquisa/lista.json?sigla=PLN&ano=2026`

O ano deverá ser um parâmetro dinâmico.

Antes da implementação definitiva, valide no Swagger oficial a disponibilidade, os parâmetros e a estrutura de resposta de cada serviço.

A rotina deverá:

1. Consultar todas as matérias com sigla PLN do ano selecionado.
2. Incluir projetos em tramitação e projetos com tramitação encerrada.
3. Percorrer completamente os resultados quando houver paginação.
4. Identificar o código interno da matéria retornado pelo Senado.
5. Utilizar esse código para obter os detalhes legislativos.
6. Armazenar a identificação e a autoria do projeto.
7. Registrar projetos novos e atualizar os existentes.

Não aplique filtro exclusivo de matérias em tramitação, pois isso excluiria projetos aprovados, sancionados ou encerrados.

#### 4.2. Detalhamento

Utilize os serviços oficiais correspondentes a:

- Detalhamento da matéria.
- Tramitação e movimentações.
- Relatorias.
- Documentos e textos integrais.
- Atualizações recentes.
- Normas jurídicas resultantes.

Entre as rotas disponíveis para investigação e validação estão:

`GET /materia/{codigo}.json`

`GET /materia/movimentacoes/{codigo}.json`

`GET /materia/textos/{codigo}.json`

`GET /materia/atualizadas.json?numdias=7`

Não implemente endpoints adicionais por suposição. Descubra os nomes e parâmetros válidos no Swagger, faça requisições de teste e mantenha testes de contrato para cada integração.

O `codigoMateria` é a chave técnica fornecida pelo Senado. A identificação pública, como PLN 27/2026, será uma chave de negócio composta por tipo, número e ano.

#### 4.3. Relacionamento lógico entre os registros

Adote a seguinte estrutura:

**PLN → código da matéria → tramitações → relatorias → documentos → situação → norma resultante.**

Uma matéria possui diversas movimentações, vários documentos e pode ter relatorias sucessivas. Portanto, esses componentes não devem ser reduzidos a um único campo textual.

Guarde o histórico integral recuperado e derive dele o estado legislativo consolidado.

Para a data de envio ao Congresso, priorize o recebimento registrado na movimentação inicial e na documentação da Mensagem Presidencial. Preserve separadamente a data oficial de apresentação da matéria.

### 5. Obtenção estruturada dos valores por unidade orçamentária

**Este é o principal ajuste em relação à especificação anterior.**

A pesquisa confirmou que o portal do Senado contém valores discriminados por unidade orçamentária para PLNs, inclusive antes da aprovação legislativa.

Não é necessário recorrer inicialmente à leitura dos anexos em PDF.

#### 5.1. Fonte principal

Acesse:

https://www.congressonacional.leg.br/web/orcamento/acompanhe/propostas

A interface disponibiliza:

- Ano de apresentação.
- Tipo de proposta.
- Unidade orçamentária.
- Identificação do PLN.
- Resumo.
- Valor total.
- Órgãos beneficiados.
- Unidades orçamentárias.
- Valores individuais.
- Relatoria e situação legislativa.

A interface também apresenta uma opção de exportação identificada como "Baixar".

#### 5.2. Descoberta do serviço de dados

Antes de implementar qualquer extração HTML:

1. Inspecione o tráfego de rede da página com ferramentas de desenvolvimento.
2. Identifique as requisições realizadas ao carregar a tabela, selecionar um ano e alterar filtros.
3. Verifique se existe endpoint público que entregue JSON, XML, CSV ou outro formato estruturado.
4. Investigue também o arquivo disponibilizado pela opção "Baixar".
5. Documente URL, método, parâmetros, formato, autenticação, paginação, limitações e exemplo de resposta.
6. Verifique se o serviço pode ser consumido diretamente pelo backend sem autenticação de usuário.
7. Priorize o formato estruturado publicamente acessível quando estiver disponível.

Não confunda chamadas internas do portal com uma API pública estável. Serviços não documentados devem ser encapsulados em adaptadores versionados e submetidos a testes de compatibilidade.

Não utilize credenciais privadas do portal nem técnicas para contornar controles de acesso.

#### 5.3. Alternativa por HTML estruturado

Se não houver serviço público de dados adequado, implemente extração determinística do HTML oficial.

Use um parser DOM, como Cheerio ou equivalente, em vez de expressões regulares aplicadas à página inteira.

Procedimento:

1. Obtenha a página oficial.
2. Identifique as linhas correspondentes a PLNs, excluindo MPVs.
3. Localize cada registro pela identificação `PLN número/ano`.
4. Extraia os campos da linha principal.
5. Identifique a tabela subordinada de unidades orçamentárias.
6. Extraia órgão, unidade e valor de cada linha.
7. Associe todos os registros ao PLN correspondente.
8. Normalize os dados e execute a validação financeira.
9. Registre o endereço da página, data de obtenção e hash do conteúdo.

Utilize seletores estruturais específicos. Se os elementos HTML mudarem e o parser deixar de reconhecer a tabela, a sincronização deverá sinalizar erro de contrato, sem publicar registros incompletos.

Se o conteúdo depender de JavaScript, investigue primeiro a requisição que o alimenta. Um navegador automatizado sem IA poderá ser empregado apenas como alternativa técnica, desde que o acesso seja público e não dependa da evasão de controles.

#### 5.4. Consulta à página individual

Cada PLN possui uma ficha legislativa no portal do Congresso.

Exemplo:

https://www.congressonacional.leg.br/materias/pesquisa/-/materia/175941

A ficha do PLN 27/2026 contém uma seção denominada **"Unidades Orçamentárias"**, com a discriminação de órgão, unidade e valor.

Implemente um extrator para essa seção e utilize-o como alternativa ou conferência da página consolidada.

O identificador numérico da URL é o código interno da matéria, que deve ser obtido dos registros legislativos. Nunca construa esse identificador por cálculo ou sequência numérica.

#### 5.5. Exemplo de relacionamento

Para o PLN 27/2026:

| Órgão | Unidade orçamentária | Valor |
|---|---|---:|
| Educação | Fundo Nacional de Desenvolvimento da Educação | R$ 10.000.000 |
| Justiça e Segurança Pública | Fundo Penitenciário Nacional | R$ 6.000.000 |
| Justiça e Segurança Pública | Fundo Nacional de Segurança Pública | R$ 63.000.000 |
| Saúde | Fundo Nacional de Saúde | R$ 36.000.000 |
| **Total** | | **R$ 115.000.000** |

Cada linha é uma destinação orçamentária e deve ser armazenada independentemente.

O PLN é uma entidade legislativa. A unidade orçamentária é uma entidade orçamentária. A relação entre elas é de muitos para muitos e deve possuir atributos próprios, incluindo valor, exercício, versão, natureza da movimentação e fonte.

### 6. Integração complementar com o SIOP

O SIOP mantém uma base estruturada de alterações orçamentárias, disponível em CSV por exercício.

Utilize o conjunto denominado:

**Alterações Orçamentárias, Créditos.**

O dicionário oficial contempla, entre outros, os seguintes campos:

| Campo no CSV | Significado |
|---|---|
| `ano` | Exercício financeiro |
| `classificacao_alteracao` | Classificação da alteração |
| `tipo_instrumento_legal` | Instrumento legal |
| `numero_documento` | Número do ato ou documento da alteração |
| `data_publicacao_instrumento_legal` | Data de publicação |
| `orgao` | Órgão orçamentário |
| `unidade` | Unidade orçamentária |
| `funcao` | Função |
| `subfuncao` | Subfunção |
| `programa` | Programa |
| `acao` | Ação |
| `localizador` | Localizador |
| `plano_orcamentario` | Plano orçamentário |
| `tipo_credito` | Indicador do tipo de crédito no sistema orçamentário |
| `val_acrescimo` | Valor da suplementação |
| `val_reducao` | Valor do cancelamento |

Dicionário:

https://www1.siop.planejamento.gov.br/siopdoc/lib/exe/fetch.php/acesso_publico:dados_abertos:dicionariodadosatosalteracoesorcamentarias.pdf

Atenção às diferenças conceituais:

1. `numero_documento` não deve ser interpretado automaticamente como número do PLN. Esse campo identifica o ato ou documento da alteração orçamentária.
2. `tipo_credito` é um indicador orçamentário, não necessariamente a mesma classificação legislativa utilizada pelo Congresso.
3. Os valores registrados nas alterações orçamentárias não representam, necessariamente, a proposta ainda pendente de aprovação.
4. `val_acrescimo` e `val_reducao` devem ser preservados como duas dimensões distintas.
5. Os registros somente poderão ser vinculados a um PLN mediante correspondência documental ou normativa comprovada.

O SIOP servirá principalmente para enriquecer os códigos orçamentários e conferir os valores de alterações efetivadas.

**Nunca substitua o valor proposto de um PLN pelo valor de alterações executadas ou registradas no SIOP sem demonstrar a relação entre ambos.**

#### 6.1. Cadastro de ações e identificação das UOs

Utilize adicionalmente os arquivos anuais do Cadastro de Ações do SIOP para obter códigos e descrições das unidades orçamentárias.

Preserve códigos com zeros à esquerda como texto.

Para vincular um nome de unidade obtido do portal do Senado a um código do SIOP:

1. Verifique se o próprio registro já fornece código.
2. Caso contrário, procure correspondência exata após normalização de acentuação, espaços e abreviações padronizadas.
3. Considere conjuntamente exercício, órgão e unidade.
4. Exija correspondência única.
5. Em caso de múltiplos candidatos, não atribua código automaticamente.

Uma correspondência exclusivamente por semelhança textual não poderá produzir vínculo definitivo.

### 7. Extração determinística de documentos não estruturados

Esse mecanismo será subsidiário.

Utilize-o quando o portal do Senado não disponibilizar a discriminação necessária ou quando for indispensável verificar versões alteradas da proposta.

#### 7.1. Formatos estruturados

Para CSV, XLSX e XML, utilize bibliotecas convencionais:

- CSV: parser compatível com RFC 4180.
- XLSX: ExcelJS, SheetJS ou equivalente.
- XML: parser com validação de estrutura.

As planilhas devem ser interpretadas por nomes de colunas, códigos e estrutura dos registros, não apenas pela posição física das células.

#### 7.2. Documentos PDF textuais

Para PDFs que contenham texto recuperável, utilize bibliotecas de extração textual e posicionamento, como pdfplumber, PyMuPDF ou equivalentes.

Implemente um parser orientado à estrutura habitual dos anexos orçamentários.

Reconheça os delimitadores:

- `ÓRGÃO:`
- `UNIDADE:`
- `ANEXO I`
- `ANEXO II`
- `PROGRAMA DE TRABALHO`
- `APLICAÇÃO`
- `CANCELAMENTO`
- `TOTAL - FISCAL`
- `TOTAL - SEGURIDADE`
- `TOTAL - GERAL`

A extração deve manter o contexto corrente do órgão, da unidade, do tipo de anexo e da natureza da movimentação.

**ANEXO I, aplicação:** recursos destinados à programação.

**ANEXO II, cancelamento:** dotações anuladas para financiar o crédito.

Não some as duas categorias para obter o valor do projeto.

Quando for necessário extrair valores de programações individuais, considere as posições dos elementos na tabela. Não some simultaneamente os subtotais de programa, ação, subtítulo e o total da unidade, pois isso produziria duplicações.

Para apurar o valor por unidade, priorize o total oficial da unidade em cada anexo validado.

Se o documento estiver digitalizado como imagem e não possuir texto recuperável, marque `EXTRACTION_UNAVAILABLE`.

Não utilize OCR baseado em IA ou serviços externos de interpretação visual. A ausência de dados legíveis não autoriza inferência ou preenchimento estimado.

#### 7.3. Versionamento dos documentos

Um PLN pode receber mensagens modificativas, substitutivos ou alterações durante a tramitação.

Mantenha:

- Valor originalmente apresentado.
- Valores de versões modificadas.
- Valor da versão legislativa vigente, quando identificado.
- Valor aprovado pelo Congresso, quando aplicável.
- Norma jurídica resultante.

Não misture valores de versões distintas.

Associe cada conjunto de dados ao documento, data, hash e etapa legislativa correspondente.

### 8. Modelo de dados

Implemente uma estrutura normalizada que permita relacionar projetos, destinações, fontes e eventos legislativos.

#### 8.1. Entidade PLN

Coleção Firestore: `plns`

Chave: `PLN-2026-0027`

Campos principais:

| Campo | Tipo |
|---|---|
| `id` | String |
| `codigoMateria` | String |
| `numero` | Integer |
| `anoApresentacao` | Integer |
| `exercicioOrcamentario` | Integer ou null |
| `autor` | String |
| `dataApresentacao` | Date |
| `dataRecebimentoCongresso` | Date |
| `ementa` | String |
| `resumoCurto` | String |
| `tipoProposicao` | Enum |
| `tipoCredito` | Enum ou null |
| `valorOriginalCentavos` | String decimal ou null |
| `valorVigenteCentavos` | String decimal ou null |
| `statusOficial` | String |
| `statusNormalizado` | Enum |
| `aprovadoCMO` | Boolean |
| `aprovadoCongresso` | Boolean |
| `convertidoLei` | Boolean |
| `temas` | Array de códigos |
| `uoCodes` | Array de códigos |
| `sourceUrls` | Array |
| `validationStatus` | Enum |
| `sourceUpdatedAt` | Timestamp |
| `syncedAt` | Timestamp |

Os campos `aprovadoCMO`, `aprovadoCongresso` e `convertidoLei` representam acontecimentos distintos e não podem ser inferidos simplesmente pela descrição genérica de tramitação.

Armazene valores monetários em centavos inteiros, com representação decimal exata. Evite operações com ponto flutuante.

Não utilize `null` e zero como sinônimos. Zero é um valor conhecido. `null` representa dado não informado ou não aplicável, conforme campo auxiliar de motivo.

#### 8.2. Destinações orçamentárias

Subcoleção:

`plns/{id}/allocations/{allocationId}`

Campos:

- `orgaoCodigo`
- `orgaoNome`
- `uoCodigo`
- `uoNome`
- `exercicioOrcamentario`
- `esfera`
- `programa`
- `acao`
- `subtitulo`
- `valorCentavos`
- `tipoMovimento`
- `versaoProposta`
- `documentoOrigem`
- `paginaOrigem`
- `extractionMethod`
- `validationStatus`

Quando um código não estiver disponível na origem e não puder ser relacionado com segurança, mantenha o código nulo e preserve o nome oficial.

#### 8.3. Histórico

Crie coleções ou subcoleções para:

`pln_events`

`pln_documents`

`pln_versions`

`pln_sync_jobs`

As entidades devem permitir reconstruir quando um projeto foi apresentado, modificado, relatado, aprovado, transformado em lei ou encerrado.

Não substitua o histórico por um resumo da última situação.

### 9. Classificação dos tipos de PLN

Implemente classificações independentes:

**Natureza da proposição:**

- Crédito adicional.
- LDO.
- LOA.
- Alteração da LDO.
- Alteração da LOA.
- Outros.

**Tipo de crédito adicional:**

- Suplementar.
- Especial.
- Extraordinário, somente quando juridicamente cabível e comprovado.
- Não aplicável.
- Não identificado.

A classificação deverá priorizar os códigos e assuntos oficiais da matéria legislativa, complementados por regras determinísticas sobre a ementa.

Mantenha regras versionadas e testes para expressões como "crédito suplementar", "crédito especial", "diretrizes orçamentárias" e "estima a receita e fixa a despesa".

Não classifique automaticamente um PLN não monetário como crédito adicional.

Para LDO e LOA, distinga expressamente o ano de apresentação da matéria e o exercício orçamentário ao qual o texto se refere.

### 10. Classificação temática

Implemente uma taxonomia configurável de temas:

Saúde, Educação, Segurança Pública, Assistência Social, Previdência, Infraestrutura, Transportes, Agricultura, Ciência e Tecnologia, Meio Ambiente, Cultura, Desenvolvimento Regional, Administração e outros.

Estabeleça a seguinte prioridade:

1. Classificação funcional orçamentária oficial, quando disponível e pertinente.
2. Assuntos e classificações oficiais da matéria.
3. Programa e ação orçamentária.
4. Dicionário controlado de termos presentes na ementa e no destino dos recursos.

Um PLN poderá possuir vários temas.

Não utilize a identificação do ministério como único critério, pois a classificação institucional não equivale necessariamente à finalidade funcional da despesa.

Registre a regra responsável pela classificação e a fonte utilizada.

Permita que classificações sem evidência suficiente permaneçam como `NAO_CLASSIFICADO`.

O campo de resumo deverá utilizar preferencialmente o resumo breve já publicado no módulo de Propostas Orçamentárias do Senado. Na ausência desse texto, utilize uma composição determinística baseada em tipo de crédito, órgãos beneficiados e finalidade explicitamente registrada.

Não gere descrições interpretativas ou explicações de mérito.

### 11. Processamento da situação legislativa

A situação normalizada deve ser derivada dos registros oficiais.

Mantenha pelo menos os seguintes estados:

- `APRESENTADO`
- `EM_TRAMITACAO_CMO`
- `PARECER_APROVADO_CMO`
- `PRONTO_PLENARIO`
- `APROVADO_CONGRESSO`
- `CONVERTIDO_LEI`
- `REJEITADO`
- `ARQUIVADO`
- `ENCERRADO_OUTRO`
- `SITUACAO_INDETERMINADA`

A máquina de estados deverá preservar os eventos anteriores, mesmo quando a situação atual evoluir.

Exemplo:

Um PLN cujo parecer foi aprovado na CMO, mas ainda não foi votado no Congresso, deve apresentar:

`aprovadoCMO = true`

`aprovadoCongresso = false`

`convertidoLei = false`

Não utilize expressões como "pronto para deliberação" ou "encaminhado ao Plenário" como prova de aprovação.

Verifique deliberações, resultados e normas geradas.

### 12. Normalização e validação dos valores

Implemente verificações automáticas obrigatórias antes de publicar dados financeiros.

#### 12.1. Conciliação

Para um PLN de crédito adicional, a regra básica é:

**Valor total da aplicação = soma dos valores destinados às unidades orçamentárias, na mesma versão da proposta.**

O total dos cancelamentos deverá ser calculado separadamente.

Os cancelamentos não reduzem o valor bruto do crédito aberto. Eles identificam parte ou toda a origem dos recursos.

Para o PLN 27/2026, a aplicação corresponde a R$ 115 milhões. Os cancelamentos indicados no anexo de financiamento não transformam esse crédito em um projeto de valor zero.

#### 12.2. Regras de integridade

Valide:

1. Identidade única do PLN.
2. Correspondência entre código da matéria, número e ano.
3. Ausência de duplicação de unidades e parcelas.
4. Conversão correta de números no formato brasileiro.
5. Identificação correta da moeda e da unidade de escala.
6. Soma dos valores individuais.
7. Separação entre aplicação e cancelamento.
8. Compatibilidade do exercício orçamentário.
9. Compatibilidade da versão documental.
10. Correspondência entre os códigos e os nomes oficiais.

Se os valores não fecharem, marque o registro como `DIVERGENCIA_VALORES`.

Não ajuste valores por arredondamento para forçar a conciliação. Diferenças de escala ou arredondamento somente poderão ser aceitas mediante regra explícita e documentada.

Não publique uma nova distribuição não conciliada como se estivesse validada.

### 13. Sincronização automática com Firebase

#### 13.1. Princípio operacional

O Firebase será a fonte consolidada para todos os usuários.

O navegador manterá uma réplica local dos dados necessários à consulta.

A atualização da base consolidada será executada no backend, preferencialmente por Firebase Cloud Functions.

#### 13.2. Fluxo de entrada no módulo

Quando o usuário acessar PLNs, execute automaticamente:

1. Identificar o ano de apresentação selecionado.
2. Ler a réplica desse ano no localStorage.
3. Renderizar imediatamente os dados locais disponíveis.
4. Inscrever-se nas atualizações da base Firebase.
5. Ler a versão consolidada existente no Firebase.
6. Verificar a validade temporal da última sincronização.
7. Acionar a função de sincronização caso os dados estejam vencidos.
8. Consultar os serviços do Senado somente quando necessário.
9. Normalizar e validar os registros recebidos.
10. Publicar no Firebase uma nova versão consistente.
11. Notificar os clientes sobre a atualização.
12. Atualizar a réplica local.
13. Recalcular os filtros ativos e atualizar a interface.

**Nenhum botão deverá ser necessário para iniciar esse processo.**

O processo deverá ser não bloqueante. O usuário poderá navegar enquanto a atualização ocorre.

#### 13.3. Políticas de atualização

Utilize inicialmente:

- Ano corrente: intervalo mínimo de 30 minutos.
- Exercícios anteriores com projetos ainda em tramitação: intervalo configurável de 1 hora.
- Exercícios históricos inteiramente encerrados: intervalo de 24 horas.

Os intervalos devem ser configuráveis e não podem substituir a verificação por hash ou identificador de versão quando disponível.

O acesso ao módulo deverá sempre iniciar a conferência de atualização, mas não deverá provocar chamadas redundantes às fontes públicas.

#### 13.4. Controle de concorrência

Implemente um bloqueio transacional por ano.

Exemplo:

`pln_sync_jobs/2026`

Campos:

- `status`
- `startedAt`
- `leaseExpiresAt`
- `ownerId`
- `lastSuccessAt`
- `lastError`
- `sourceVersion`
- `recordCount`

Se dois usuários entrarem simultaneamente no módulo, ambos deverão receber a mesma atualização em andamento.

Não execute duas coletas completas do mesmo exercício sem necessidade.

Utilize controle de concorrência, timeouts, tentativas com backoff exponencial e limite de chamadas às APIs.

#### 13.5. Publicação consistente

Grave os resultados processados em uma versão temporária.

Somente após a validação deverá ocorrer a publicação da nova versão.

A referência para a versão ativa deve ser atualizada atomicamente, evitando que usuários recebam parte da base nova e parte da antiga.

Na ocorrência de falha, preserve a última versão validada.

Não apague registros que desaparecerem temporariamente de uma consulta sem antes executar verificação específica.

### 14. Réplica local

Utilize localStorage para armazenar os dados compactos de cada ano.

Exemplos de chaves:

`plns:2026:data`

`plns:2026:version`

`plns:2026:updatedAt`

`plns:2026:syncStatus`

Salve apenas o necessário à consulta:

- Identificação.
- Ementa e resumo breve.
- Tipo e situação.
- Valores.
- Órgãos e unidades beneficiadas.
- Temas.
- Links oficiais.
- Metadados de atualização.

Não armazene PDFs ou grandes históricos integrais no localStorage.

Se o volume ultrapassar os limites práticos do navegador, utilize IndexedDB mantendo a mesma interface de repositório local.

Implemente escrita atômica ou mecanismo equivalente de versão, para evitar que uma falha de armazenamento substitua a última réplica válida.

Se o usuário estiver offline, mostre os registros locais e a data da última sincronização.

### 15. Interface do módulo PLNs

A interface deverá ser minimalista e voltada à consulta rápida.

#### 15.1. Filtros

Implemente:

- **Exercício:** ano de apresentação, selecionado inicialmente pelo ano corrente.
- **Tipo de crédito:** suplementar, especial e demais tipos.
- **Unidade orçamentária:** pesquisa por código e nome.
- **Tema:** classificação temática.
- **Situação:** tramitação, aprovado na CMO, aprovado pelo Congresso, convertido em lei, encerrado.
- **Busca textual:** número do PLN, ementa e palavras-chave.

Ofereça em filtro avançado o exercício orçamentário, que pode ser diferente do ano da proposição.

Os filtros devem funcionar conjuntamente.

O filtro de unidade orçamentária deverá utilizar a relação de destinações, e não somente palavras presentes na ementa.

#### 15.2. Cartões compactos

Cada PLN deverá ser representado por um cartão.

Exemplo:

**PLN 27/2026**  
Crédito especial

**R$ 115 milhões**

Educação: R$ 10 milhões  
Justiça e Segurança Pública: R$ 69 milhões  
Saúde: R$ 36 milhões

Situação: pronto para deliberação do Congresso Nacional.

A apresentação deve enfatizar:

1. Número e ano do PLN.
2. Valor total.
3. Destino dos recursos.
4. Tipo de crédito.
5. Situação legislativa.

Mostre valores abreviados na listagem e valores completos nos detalhes.

Não apresente ementas extensas nos cartões.

Projetos sem valor definido devem exibir "Não aplicável" ou "Valor não identificado", conforme o caso. Não apresente zero artificial.

#### 15.3. Detalhes

Ao selecionar um cartão, abra um painel com:

- Ementa.
- Data de apresentação e recebimento.
- Tipo de proposição.
- Resumo.
- Valor original e vigente.
- Tabela das unidades orçamentárias.
- Temas.
- Relatoria.
- Situação e histórico legislativo.
- Alterações da proposta.
- Documentos e fontes oficiais.
- Resultado da validação financeira.
- Data da última atualização.

Separe claramente os blocos de aplicação e cancelamento quando os dados de ambos estiverem disponíveis.

A interface também deverá diferenciar valores **propostos, aprovados e efetivados**, sem apresentar essas categorias como equivalentes.

### 16. Testes automatizados obrigatórios

Implemente testes unitários, de integração, de contrato e de ponta a ponta.

#### 16.1. Testes legislativos

Verifique:

- Consulta de todos os PLNs do ano.
- Inclusão de projetos encerrados.
- Identidade correta por número e ano.
- Relatoria atual e anterior.
- Histórico completo de tramitação.
- Aprovação na CMO sem aprovação do Congresso.
- Conversão em lei.
- Mudanças de situação entre sincronizações.

#### 16.2. Testes orçamentários

Utilize, no mínimo, os seguintes casos reais:

**PLN 27/2026:** quatro unidades orçamentárias, com soma de R$ 115 milhões.

**PLN 23/2026:** crédito suplementar de R$ 185.555.629.364,00, com destinações à Previdência e à Assistência Social.

**PLN 16/2026:** crédito de R$ 45.369,00, com distribuição para instituições federais de ensino.

**PLN 17/2026:** crédito de R$ 13.271.323.000,00, destinado a diferentes órgãos e operações oficiais de crédito.

**PLN 24/2026:** proposta orçamentária anual, que não deve ser tratada como crédito adicional comum.

Esses casos deverão ser tratados como testes de regressão com versões de fonte identificadas, não como valores fixos para todos os momentos futuros.

Acrescente testes de:

- Falta de unidade orçamentária.
- Código da UO inexistente.
- Valores com diferentes escalas.
- Documentos modificativos.
- Divergência de soma.
- Duplicação de registros.
- Aplicação e cancelamento em anexos distintos.
- Modificação da estrutura HTML.
- Falha de API ou indisponibilidade do portal.
- Resposta parcial.
- Concorrência entre sincronizações.
- Ausência de conectividade do navegador.

#### 16.3. Validação de completude

Compare a quantidade de PLNs identificados nas APIs com a lista disponível no portal de propostas do Senado para o mesmo período.

Registre as diferenças em relatório de sincronização.

A ausência de uma matéria em uma fonte não autoriza exclusão automática do banco.

### 17. Segurança, observabilidade e manutenção

Implemente:

- Regras de segurança do Firestore que permitam gravação da base consolidada somente pelo backend autorizado.
- Validação de URLs externas e lista de domínios oficiais permitidos.
- Limites de tamanho e tempo de processamento de arquivos.
- Logs estruturados com identificador da sincronização e do PLN.
- Métricas de tempo de coleta, falhas, divergências e quantidade de registros processados.
- Alertas para mudanças de esquema das fontes.
- Versionamento dos adaptadores e parsers.
- Testes de contrato periódicos.
- Registro de proveniência por campo.
- Política de preservação dos últimos conjuntos de dados validados.

Nenhum erro de coleta poderá apagar silenciosamente dados históricos.

A indisponibilidade de um serviço deverá produzir uma situação técnica identificável, com manutenção da última informação validada e indicação da data de referência ao usuário.

### 18. Sequência obrigatória de implementação

Execute o trabalho nesta ordem:

1. Audite a arquitetura existente do aplicativo e a configuração Firebase.
2. Valide os endpoints legislativos oficiais e documente suas respostas.
3. Investigue o serviço de dados e a exportação da página de Propostas Orçamentárias.
4. Implemente o cliente dos dados orçamentários, priorizando formato estruturado.
5. Implemente a extração HTML como alternativa, caso necessário.
6. Integre a tabela de unidades orçamentárias das fichas individuais.
7. Implemente normalização, classificação e modelo de dados.
8. Implemente o enriquecimento opcional com cadastros do SIOP.
9. Desenvolva o extrator determinístico de anexos apenas para os casos não atendidos.
10. Implemente regras de validação e conciliação financeira.
11. Configure a sincronização e o versionamento no Firebase.
12. Implemente a réplica e a atualização automática do armazenamento local.
13. Desenvolva os filtros, cartões e painel de detalhes.
14. Execute os testes com dados reais de diferentes anos.
15. Verifique o funcionamento offline, a sincronização concorrente e a recuperação após falhas.
16. Documente a implementação, as fontes e as limitações identificadas.

Não substitua a implementação por um protótipo, uma simulação ou uma demonstração com dados estáticos.

### 19. Critérios de aceite

A implementação somente estará concluída quando atender simultaneamente aos seguintes requisitos:

- Todos os PLNs do ano selecionado são consultados, inclusive os encerrados.
- A consulta é realizada automaticamente ao abrir o módulo.
- A lista inicial é renderizada rapidamente a partir da réplica local, quando disponível.
- A sincronização com o Firebase ocorre sem intervenção do usuário.
- Os dados legislativos são atualizados a partir das APIs oficiais do Senado.
- Os valores por unidade orçamentária são obtidos de fontes oficiais e verificáveis.
- Não existe chamada a API de IA nem processamento dependente de modelos de IA.
- Os valores financeiros são conciliados e apresentam rastreabilidade.
- Os filtros de exercício, tipo, unidade orçamentária e tema funcionam corretamente.
- A classificação da situação distingue CMO, Congresso e conversão em lei.
- A interface apresenta número, ano, destino e valores de forma clara e compacta.
- A última versão válida permanece acessível em caso de falha.
- Todas as operações estão integradas ao aplicativo existente e cobertas por testes.

### 20. Diretriz final para a IA programadora

Implemente uma solução de engenharia de dados convencional, determinística, auditável e independente de inteligência artificial.

A arquitetura deverá separar rigorosamente os fatos legislativos, os valores propostos, as dotações aprovadas e as alterações orçamentárias efetivadas.

Priorize as informações estruturadas já disponibilizadas pelo Senado. Utilize extração convencional do HTML quando necessária e recorra aos documentos originais apenas para complementar ou conferir dados não obtidos por outras fontes.

Todas as informações exibidas ao usuário devem possuir origem identificável, estado de validação e data de atualização.

**O módulo deve funcionar integralmente sem intervenção manual, sem importação de planilhas e sem qualquer dependência de APIs ou modelos de inteligência artificial.**